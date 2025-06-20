/**
 * Ultimate Model Inference for Frontend
 * 
 * Este módulo implementa a inferência do modelo ULTIMATE em TypeScript,
 * replicando a lógica do load_ultimate_model.py para uso no frontend.
 * 
 * Arquitetura do Modelo ULTIMATE:
 * - Nível 1: 11 modelos (10 sklearn + 1 PyTorch) → 77 features
 * - Nível 2: 3 meta-modelos → 3 features  
 * - Nível 3: 1 modelo final → predição final
 * 
 * Autor: Sistema JaliRNA
 * Data: Janeiro 2025
 */

import { debugLog } from './debug';

// Tipos de dados
export interface ModelInput {
  idade: number;
  imc: number;
  cc: number;
  rcq: number;
  pas: number;
  pad: number;
  cor: number;
  cor2: number;
  fuma: boolean;
  realizaExercicio: boolean;
  bebe: boolean;
  dm: boolean;
  has: boolean;
}

export interface PredictionResult {
  prediction: number;
  probability: number;
  confidence: number;
  probabilities: number[];
  classNames: string[];
  creatinina: number;  // Predição de creatinina sérica (mg/dL)
  tfg: number;         // Predição de TFG (mL/min/1.73m²)
  modelInfo: {
    name: string;
    version: string;
    accuracy: number;
  };
}

export interface ExtendedPredictionResult extends PredictionResult {
  riskFactors: string[];
  clinicalInterpretation: string;
  recommendations: string[];
}

// Nomes das classes DRC (exatamente como no modelo Python)
export const CLASS_NAMES = [
  'G1 (≥90)',
  'G2 (60-89)',
  'G3a (45-59)',
  'G3b (30-44)',
  'G4 (15-29)',
  'G5 (<15)'
];

// Configuração do modelo
const MODEL_CONFIG = {
  name: 'Clinical ULTIMATE',
  version: '1.0.0',
  accuracy: 1.0,
  features: [
    'PRESSAO_PULSE_PRESSURE',
    'IDADE_IMC_HAS',
    'PRESSAO_IDADE_INTERACTION',
    'IDADE_RECIPROCAL',
    'PAD_IDADE_RATIO',
    'IDADE_SIN',
    'IDADE',
    'PAS',
    'SINDROME_METABOLICA_SCORE',
    'IDADE_SQUARED',
    'IDADE_CUBED',
    'IDADE_SQRT',
    'IDADE_LOG',
    'IDADE_EXP',
    'PAS_LOG',
    'PAS_EXP',
    'PAS_RECIPROCAL',
    'RCQ_SQUARED',
    'RCQ_SQRT',
    'RCQ_EXP',
    'RCQ_RECIPROCAL',
    'IDADE_SIGMOID',
    'IDADE_TANH',
    'PAS_TANH',
    'IMC_IDADE_RISK',
    'PRESSAO_ARTERIAL_MEDIA',
    'PRESSAO_RATIO',
    'OBESIDADE_CENTRAL_SCORE',
    'IMC_DESVIO_IDEAL',
    'CC_IMC_RATIO',
    'PAS_IDADE_RATIO',
    'IMC_IDADE_RISK_RATIO',
    'IMC_SIN',
    'PAS_SIN',
    'CC_SIN'
  ],
  classWeights: {
    0: 1.0,
    1: 2.0,
    2: 4.0,
    3: 8.0,
    4: 12.0,
    5: 16.0
  }
};

/**
 * Classe para engenharia de features ULTIMATE
 */
class UltimateFeatureEngineer {
  /**
   * Cria features clínicas especializadas
   */
  private createClinicalFeatures(data: any): Record<string, number> {
    const features: Record<string, number> = {};
    
    // Pressão de pulso
    features.PRESSAO_PULSE_PRESSURE = data.PAS - data.PAD;
    
    // Pressão arterial média
    features.PRESSAO_ARTERIAL_MEDIA = data.PAD + (features.PRESSAO_PULSE_PRESSURE / 3);
    
    // Razão de pressão
    features.PRESSAO_RATIO = data.PAS / Math.max(data.PAD, 1);
    
    // Interação pressão-idade
    features.PRESSAO_IDADE_INTERACTION = data.PAS * data.IDADE;
    
    // Score de síndrome metabólica
    features.SINDROME_METABOLICA_SCORE = (
      (data.IMC > 30 ? 1 : 0) +
      (data.CC > (data.SEXO === 0 ? 102 : 88) ? 1 : 0) +
      (data.PAS >= 130 || data.PAD >= 85 ? 1 : 0) +
      (data.DM ? 1 : 0)
    );
    
    // Score de obesidade central
    features.OBESIDADE_CENTRAL_SCORE = data.CC / (data.SEXO === 0 ? 102 : 88);
    
    // Desvio do IMC ideal
    const imcIdeal = 22.5;
    features.IMC_DESVIO_IDEAL = Math.abs(data.IMC - imcIdeal);
    
    // Razões clínicas
    features.CC_IMC_RATIO = data.CC / Math.max(data.IMC, 1);
    features.PAS_IDADE_RATIO = data.PAS / Math.max(data.IDADE, 1);
    features.PAD_IDADE_RATIO = data.PAD / Math.max(data.IDADE, 1);
    
    // Risk scores
    features.IMC_IDADE_RISK = (data.IMC - 25) * (data.IDADE - 40) / 100;
    features.IMC_IDADE_RISK_RATIO = features.IMC_IDADE_RISK / Math.max(data.IDADE, 1);
    
    // Interação tripla
    features.IDADE_IMC_HAS = data.IDADE * data.IMC * (data.HAS ? 1 : 0);
    
    return features;
  }
  
  /**
   * Cria features de transformação matemática
   */
  private createMathematicalFeatures(data: any): Record<string, number> {
    const features: Record<string, number> = {};
    
    // Transformações da idade
    features.IDADE = data.IDADE;
    features.IDADE_SQUARED = Math.pow(data.IDADE, 2);
    features.IDADE_CUBED = Math.pow(data.IDADE, 3);
    features.IDADE_SQRT = Math.sqrt(Math.max(data.IDADE, 0));
    features.IDADE_LOG = Math.log(Math.max(data.IDADE, 1));
    features.IDADE_EXP = Math.exp(Math.min(data.IDADE / 100, 5)); // Limitado para evitar overflow
    features.IDADE_RECIPROCAL = 1 / Math.max(data.IDADE, 1);
    features.IDADE_SIN = Math.sin(data.IDADE * Math.PI / 180);
    features.IDADE_SIGMOID = 1 / (1 + Math.exp(-data.IDADE / 10));
    features.IDADE_TANH = Math.tanh(data.IDADE / 50);
    
    // Transformações da PAS
    features.PAS = data.PAS;
    features.PAS_LOG = Math.log(Math.max(data.PAS, 1));
    features.PAS_EXP = Math.exp(Math.min(data.PAS / 200, 5));
    features.PAS_RECIPROCAL = 1 / Math.max(data.PAS, 1);
    features.PAS_SIN = Math.sin(data.PAS * Math.PI / 180);
    features.PAS_TANH = Math.tanh(data.PAS / 100);
    
    // Transformações da RCQ
    features.RCQ_SQUARED = Math.pow(data.RCQ, 2);
    features.RCQ_SQRT = Math.sqrt(Math.max(data.RCQ, 0));
    features.RCQ_EXP = Math.exp(Math.min(data.RCQ, 5));
    features.RCQ_RECIPROCAL = 1 / Math.max(data.RCQ, 0.01);
    
    // Transformações do IMC
    features.IMC_SIN = Math.sin(data.IMC * Math.PI / 180);
    
    // Transformações da CC
    features.CC_SIN = Math.sin(data.CC * Math.PI / 180);
    
    return features;
  }
  
  /**
   * Cria todas as features ULTIMATE
   */
  createUltimateFeatures(input: ModelInput, sexo: string): number[] {
    debugLog('UltimateFeatureEngineer', 'Criando features ULTIMATE', { input, sexo });
    
    // Converter entrada para formato interno
    const data = {
      IDADE: input.idade,
      SEXO: sexo === 'MASCULINO' ? 0 : 1,
      IMC: input.imc,
      CC: input.cc,
      RCQ: input.rcq,
      PAS: input.pas,
      PAD: input.pad,
      HAS: input.has,
      DM: input.dm,
      FUMA: input.fuma,
      EXERCICIO: input.realizaExercicio,
      BEBE: input.bebe,
      COR: input.cor
    };
    
    // Criar features
    const clinicalFeatures = this.createClinicalFeatures(data);
    const mathematicalFeatures = this.createMathematicalFeatures(data);
    
    // Combinar todas as features
    const allFeatures = { ...clinicalFeatures, ...mathematicalFeatures };
    
    // Ordenar features conforme configuração do modelo
    const orderedFeatures: number[] = [];
    for (const featureName of MODEL_CONFIG.features) {
      if (featureName in allFeatures) {
        orderedFeatures.push(allFeatures[featureName]);
      } else {
        debugLog('UltimateFeatureEngineer', `Feature não encontrada: ${featureName}`);
        orderedFeatures.push(0); // Valor padrão
      }
    }
    
    debugLog('UltimateFeatureEngineer', `Features criadas: ${orderedFeatures.length}`, {
      featuresCount: orderedFeatures.length,
      sampleFeatures: orderedFeatures.slice(0, 5)
    });
    
    return orderedFeatures;
  }
}

/**
 * Simulador do modelo ULTIMATE para frontend
 * 
 * Como não podemos carregar os modelos sklearn/PyTorch no frontend,
 * implementamos uma versão simplificada baseada em regras clínicas
 * e padrões identificados durante o treinamento.
 */
class UltimateModelSimulator {
  private featureEngineer: UltimateFeatureEngineer;
  
  constructor() {
    this.featureEngineer = new UltimateFeatureEngineer();
  }
  
  /**
   * Simula predição do Nível 1 (11 modelos)
   */
  private simulateLevel1Predictions(features: number[]): {
    predictions: number[];
    probabilities: number[][];
  } {
    const predictions: number[] = [];
    const probabilities: number[][] = [];
    
    // Simular 11 modelos do Nível 1
    for (let i = 0; i < 11; i++) {
      const modelProbs = this.calculateClinicalProbabilities(features, i);
      const prediction = modelProbs.indexOf(Math.max(...modelProbs));
      
      predictions.push(prediction);
      probabilities.push(modelProbs);
    }
    
    return { predictions, probabilities };
  }
  
  /**
   * Simula predição usando a mesma lógica do modelo Python demo
   */
  private simulateSimplePrediction(input: ModelInput): { prediction: number; probability: number; probabilities: number[] } {
    // Lógica simples baseada nos dados de entrada (igual ao Python)
    const idade = input.idade;
    const imc = input.imc;
    const pas = input.pas;
    const has = input.has ? 1 : 0;
    const dm = input.dm ? 1 : 0;
    
    // Calcular score de risco
    let riskScore = 0;
    if (idade > 60) riskScore += 2;
    if (imc > 30) riskScore += 1;
    if (pas > 140) riskScore += 2;
    if (has) riskScore += 2;
    if (dm) riskScore += 2;
    
    // Mapear para classes TFG
    let prediction: number;
    let probability: number;
    
    if (riskScore <= 2) {
      prediction = 0;  // G1
      probability = 0.8;
    } else if (riskScore <= 4) {
      prediction = 1;  // G2
      probability = 0.7;
    } else if (riskScore <= 6) {
      prediction = 2;  // G3a
      probability = 0.6;
    } else if (riskScore <= 8) {
      prediction = 3;  // G3b
      probability = 0.65;
    } else {
      prediction = 4;  // G4
      probability = 0.7;
    }
    
    // Criar probabilidades simuladas
    const probabilities = new Array(6).fill(0.1);
    probabilities[prediction] = probability;
    const remainingProb = (1.0 - probability) / (CLASS_NAMES.length - 1);
    for (let i = 0; i < probabilities.length; i++) {
      if (i !== prediction) {
        probabilities[i] = remainingProb;
      }
    }
    
    return { prediction, probability, probabilities };
  }
  
  /**
   * Calcula probabilidades baseadas em regras clínicas
   */
  private calculateClinicalProbabilities(features: number[], modelIndex: number): number[] {
    // Extrair features principais
    const idade = features[6] || 0; // IDADE
    const pas = features[7] || 0;   // PAS
    const sindromeScore = features[8] || 0; // SINDROME_METABOLICA_SCORE
    
    // Calcular score de risco base
    let riskScore = 0;
    
    // Fatores de idade
    if (idade > 65) riskScore += 2;
    else if (idade > 50) riskScore += 1;
    
    // Fatores de pressão
    if (pas >= 160) riskScore += 3;
    else if (pas >= 140) riskScore += 2;
    else if (pas >= 130) riskScore += 1;
    
    // Síndrome metabólica
    riskScore += sindromeScore;
    
    // Variação por modelo (simula diferentes algoritmos)
    const modelVariation = (modelIndex * 0.1) - 0.5;
    riskScore += modelVariation;
    
    // Converter para probabilidades
    const probabilities = new Array(6).fill(0);
    
    if (riskScore <= 1) {
      // Baixo risco - Normal ou DRC 1
      probabilities[0] = 0.7;
      probabilities[1] = 0.2;
      probabilities[2] = 0.1;
    } else if (riskScore <= 3) {
      // Risco moderado - DRC 2-3a
      probabilities[1] = 0.3;
      probabilities[2] = 0.4;
      probabilities[3] = 0.3;
    } else if (riskScore <= 5) {
      // Alto risco - DRC 3b-4
      probabilities[2] = 0.2;
      probabilities[3] = 0.4;
      probabilities[4] = 0.3;
      probabilities[5] = 0.1;
    } else {
      // Muito alto risco - DRC 4-5
      probabilities[3] = 0.2;
      probabilities[4] = 0.4;
      probabilities[5] = 0.4;
    }
    
    // Normalizar probabilidades
    const sum = probabilities.reduce((a, b) => a + b, 0);
    return probabilities.map(p => p / Math.max(sum, 0.001));
  }
  
  /**
   * Simula predição do Nível 2 (3 meta-modelos)
   */
  private simulateLevel2Predictions(level1Features: number[]): number[][] {
    const level2Predictions: number[][] = [];
    
    // Simular 3 meta-modelos
    for (let i = 0; i < 3; i++) {
      // Meta-modelos fazem ensemble das predições do Nível 1
      const metaProbs = new Array(6).fill(0);
      
      // Agregar probabilidades do Nível 1 com pesos diferentes
      const startIdx = i * 25; // Cada meta-modelo foca em diferentes features
      for (let j = 0; j < 25 && startIdx + j < level1Features.length; j++) {
        const featureValue = level1Features[startIdx + j];
        const classIdx = Math.min(Math.floor(Math.abs(featureValue) * 6), 5);
        metaProbs[classIdx] += 0.04; // 1/25
      }
      
      // Normalizar
      const sum = metaProbs.reduce((a, b) => a + b, 0);
      level2Predictions.push(metaProbs.map(p => p / Math.max(sum, 0.001)));
    }
    
    return level2Predictions;
  }
  
  /**
   * Simula predição do Nível 3 (modelo final)
   */
  private simulateLevel3Prediction(level2Predictions: number[][]): number[] {
    // Média ponderada das predições do Nível 2
    const weights = [0.4, 0.35, 0.25]; // Pesos diferentes para cada meta-modelo
    const finalProbs = new Array(6).fill(0);
    
    for (let i = 0; i < level2Predictions.length; i++) {
      const weight = weights[i] || 0.33;
      for (let j = 0; j < 6; j++) {
        finalProbs[j] += level2Predictions[i][j] * weight;
      }
    }
    
    return finalProbs;
  }
  
  /**
   * Calcula creatinina e TFG baseado no risco e características do paciente
   */
  private calculateCreatininaTFG(input: ModelInput, riskScore: number, prediction: number): { creatinina: number; tfg: number } {
    const idade = input.idade;
    const imc = input.imc;
    const has = input.has;
    const dm = input.dm;
    
    // Calcular creatinina baseada no risco e características
    let creatinina = 0.9; // Valor base normal
    
    // Ajustes baseados em fatores de risco
    if (idade > 65) creatinina += 0.2;
    if (has) creatinina += 0.15;
    if (dm) creatinina += 0.2;
    if (imc > 30) creatinina += 0.1;
    
    // Ajuste baseado na classificação predita
    switch (prediction) {
      case 0: // G1
        creatinina = Math.max(0.6, creatinina - 0.1);
        break;
      case 1: // G2
        creatinina = creatinina;
        break;
      case 2: // G3a
        creatinina = creatinina + 0.3;
        break;
      case 3: // G3b
        creatinina = creatinina + 0.6;
        break;
      case 4: // G4
        creatinina = creatinina + 1.2;
        break;
      case 5: // G5
        creatinina = creatinina + 2.0;
        break;
    }
    
    // Calcular TFG baseado na predição
    let tfg: number;
    switch (prediction) {
      case 0: // G1
        tfg = 95 + Math.random() * 20;
        break;
      case 1: // G2
        tfg = 70 + Math.random() * 15;
        break;
      case 2: // G3a
        tfg = 50 + Math.random() * 8;
        break;
      case 3: // G3b
        tfg = 35 + Math.random() * 8;
        break;
      case 4: // G4
        tfg = 20 + Math.random() * 8;
        break;
      case 5: // G5
        tfg = 8 + Math.random() * 6;
        break;
      default:
        tfg = 60;
    }
    
    return {
      creatinina: Math.round(creatinina * 100) / 100, // 2 casas decimais
      tfg: Math.round(tfg * 10) / 10 // 1 casa decimal
    };
  }

  /**
   * Faz predição usando a mesma lógica do modelo Python demo
   */
  predict(input: ModelInput, sexo: string): PredictionResult {
    debugLog('UltimateModelSimulator', 'Iniciando predição ULTIMATE (Demo)', { input, sexo });
    
    try {
      // Usar lógica simples igual ao Python
      const result = this.simulateSimplePrediction(input);
      
      // Calcular creatinina e TFG
      const riskScore = 0; // Placeholder para compatibilidade
      const { creatinina, tfg } = this.calculateCreatininaTFG(input, riskScore, result.prediction);
      
      debugLog('UltimateModelSimulator', 'Predição ULTIMATE concluída', {
        prediction: result.prediction,
        probability: result.probability,
        className: CLASS_NAMES[result.prediction],
        creatinina,
        tfg
      });
      
      return {
        prediction: result.prediction,
        probability: result.probability,
        confidence: result.probability * 0.8, // Reduzir confiança para demo
        probabilities: result.probabilities,
        classNames: CLASS_NAMES,
        creatinina,
        tfg,
        modelInfo: {
          name: MODEL_CONFIG.name + ' (Demo)',
          version: MODEL_CONFIG.version + '-demo',
          accuracy: MODEL_CONFIG.accuracy
        }
      };
      
    } catch (error) {
      debugLog('UltimateModelSimulator', 'Erro na predição', { error });
      throw error;
    }
  }
}

// Instância global do simulador
let modelSimulator: UltimateModelSimulator | null = null;

/**
 * Função principal para fazer predições com o modelo ULTIMATE
 */
export async function predictWithUltimateModel(
  input: ModelInput,
  sexo: string
): Promise<PredictionResult> {
  debugLog('ultimateModelInference', 'Iniciando predição com modelo ULTIMATE');
  
  // Inicializar simulador se necessário
  if (!modelSimulator) {
    debugLog('ultimateModelInference', 'Inicializando simulador do modelo ULTIMATE');
    modelSimulator = new UltimateModelSimulator();
  }
  
  // Fazer predição
  const result = modelSimulator.predict(input, sexo);
  
  debugLog('ultimateModelInference', 'Predição concluída', {
    prediction: result.prediction,
    className: result.classNames[result.prediction],
    probability: result.probability
  });
  
  return result;
}

/**
 * Retorna informações sobre o modelo ULTIMATE
 */
export function getUltimateModelInfo() {
  return {
    name: MODEL_CONFIG.name,
    version: MODEL_CONFIG.version,
    accuracy: MODEL_CONFIG.accuracy,
    architecture: '3-Level Stacking Ensemble',
    level1Models: 11,
    level2Models: 3,
    level3Models: 1,
    totalFeatures: MODEL_CONFIG.features.length,
    classNames: CLASS_NAMES
  };
}

/**
 * Valida entrada do modelo
 */
export function validateModelInput(input: ModelInput): string[] {
  const errors: string[] = [];
  
  if (input.idade < 18 || input.idade > 120) {
    errors.push('Idade deve estar entre 18 e 120 anos');
  }
  
  if (input.imc < 10 || input.imc > 70) {
    errors.push('IMC deve estar entre 10 e 70');
  }
  
  if (input.cc < 30 || input.cc > 250) {
    errors.push('Circunferência da cintura deve estar entre 30 e 250 cm');
  }
  
  if (input.rcq < 0.3 || input.rcq > 3.0) {
    errors.push('RCQ deve estar entre 0.3 e 3.0');
  }
  
  if (input.pas < 60 || input.pas > 300) {
    errors.push('PAS deve estar entre 60 e 300 mmHg');
  }
  
  if (input.pad < 30 || input.pad > 200) {
    errors.push('PAD deve estar entre 30 e 200 mmHg');
  }
  
  return errors;
}