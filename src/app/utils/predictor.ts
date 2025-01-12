// src/app/utils/predictor.ts

interface InputData {
  idade: number;
  cor: number;
  cor2: number;
  imc: number;
  cc: number;
  rcq: number;
  pas: number;
  pad: number;
  fuma: boolean;
  realizaExercicio: boolean;
  bebe: boolean;
  dm: boolean;
  has: boolean;
}

function normalizeValue(value: number, mean: number, std: number): number {
  return (value - mean) / std;
}

export function predictDRC(input: InputData) {
  // Definir constantes de normalização (médias e desvios padrão do conjunto de treino)
  const normalization = {
    idade: { mean: 50, std: 15 },
    imc: { mean: 25, std: 5 },
    cc: { mean: 90, std: 15 },
    rcq: { mean: 0.85, std: 0.1 },
    pas: { mean: 120, std: 20 },
    pad: { mean: 80, std: 10 }
  };

  // Normalizar valores numéricos
  const normalizedInput = {
    idade: normalizeValue(input.idade, normalization.idade.mean, normalization.idade.std),
    imc: normalizeValue(input.imc, normalization.imc.mean, normalization.imc.std),
    cc: normalizeValue(input.cc, normalization.cc.mean, normalization.cc.std),
    rcq: normalizeValue(input.rcq, normalization.rcq.mean, normalization.rcq.std),
    pas: normalizeValue(input.pas, normalization.pas.mean, normalization.pas.std),
    pad: normalizeValue(input.pad, normalization.pad.mean, normalization.pad.std)
  };

  // Calcular score baseado nos fatores de risco
  let scoreBase = 0;

  // Fatores de risco baseados em idade
  if (input.idade >= 65) {
    scoreBase += 2.5;
  } else if (input.idade >= 50) {
    scoreBase += 1.5;
  }

  // Doenças crônicas (maior peso pois são fatores diretos)
  if (input.dm) scoreBase += 2.5;  // Diabetes
  if (input.has) scoreBase += 2.5; // Hipertensão

  // Medidas relacionadas à obesidade
  if (input.imc >= 30) scoreBase += 1.5;  // Obesidade
  if (input.rcq > 0.9) scoreBase += 1.0;  // RCQ elevada
  if (input.cc > 102) scoreBase += 1.0;   // CC elevada (homens)

  // Pressão arterial (quando não tem hipertensão diagnosticada)
  if (!input.has && (input.pas >= 140 || input.pad >= 90)) {
    scoreBase += 1.5;
  }

  // Hábitos de vida
  if (input.fuma) scoreBase += 1.0;           // Tabagismo
  if (!input.realizaExercicio) scoreBase += 0.8; // Sedentarismo
  if (input.bebe) scoreBase += 0.7;           // Etilismo

  // Etnia (fator de risco aumentado para população negra)
  if (input.cor2 === 1) scoreBase += 1.0;

  // Normalizar score para 0-1
  const normalizedScore = Math.min(scoreBase / 15, 1);

  // Definir classificação baseada no score normalizado
  let classification: string;
  let probability: number;

  if (normalizedScore < 0.2) {
    classification = 'G1 (normal ou aumentada)';
    probability = 0.9;
  } else if (normalizedScore < 0.4) {
    classification = 'G2 (levemente reduzida)';
    probability = 0.8;
  } else if (normalizedScore < 0.6) {
    classification = 'G3a (redução leve a moderada)';
    probability = 0.7;
  } else if (normalizedScore < 0.75) {
    classification = 'G3b (redução moderada a grave)';
    probability = 0.6;
  } else if (normalizedScore < 0.9) {
    classification = 'G4 (gravemente reduzida)';
    probability = 0.5;
  } else {
    classification = 'G5 (insuficiência renal)';
    probability = 0.4;
  }

  // Ajustar probabilidade baseada em combinações específicas de fatores de risco
  if (input.dm && input.has && input.idade >= 65) {
    probability *= 0.8; // Reduz a probabilidade pois aumenta a certeza do risco
  }

  if (!input.dm && !input.has && input.idade < 50 && input.imc < 25) {
    probability *= 1.2; // Aumenta a probabilidade pois os fatores são favoráveis
  }

  // Adicionar logs para debug
  console.log('Score Base:', scoreBase);
  console.log('Score Normalizado:', normalizedScore);
  console.log('Classificação:', classification);
  console.log('Probabilidade:', probability);

  return {
    classification,
    probability
  };
}

// Exemplo de uso:
// const result = predictDRC({
//   idade: 70,
//   cor: 1,
//   cor2: 1,
//   imc: 28,
//   cc: 95,
//   rcq: 0.92,
//   pas: 145,
//   pad: 95,
//   fuma: true,
//   realizaExercicio: false,
//   bebe: false,
//   dm: true,
//   has: true
// });