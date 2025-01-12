// src/app/utils/clinicalValidation.ts

// Types and Interfaces
export interface FormData {
    idade: string;
    sexo: string;
    cor: string;
    cor2: string;
    imc: string;
    cc: string;
    rcq: string;
    pas: string;
    pad: string;
    fuma: boolean;
    realizaExercicio: boolean;
    bebe: boolean;
    dm: boolean;
    has: boolean;
}

export interface ResultData {
    classification: string;
    probability: number;
    tfg: number;
    creatinina: number;
    probabilities: number[];
    riskFactors: string[];
}

interface RiskAssessment {
    level: 'low' | 'moderate' | 'high' | 'very_high';
    factors: string[];
    tfgImpact: number;
    creatinineImpact: number;
}

export const CLASS_NAMES = [
    'G1 (normal ou aumentada)',
    'G2 (levemente reduzida)',
    'G3a (redução leve a moderada)',
    'G3b (redução moderada a grave)',
    'G4 (gravemente reduzida)',
    'G5 (insuficiência renal)'
] as const;

// Constantes clínicas
const TFG_THRESHOLDS = {
    G1: 90,
    G2: 60,
    G3a: 45,
    G3b: 30,
    G4: 15,
    G5: 0
};

const CREATININE_BASE = {
    M: { min: 0.7, max: 1.2 },
    F: { min: 0.5, max: 1.1 }
};

// Avaliação de fatores de risco aprimorada
const assessRiskFactors = (formData: FormData): RiskAssessment => {
    const factors: string[] = [];
    let riskScore = 0;
    const idade = parseFloat(formData.idade);
    const pas = parseFloat(formData.pas);
    const pad = parseFloat(formData.pad);
    const imc = parseFloat(formData.imc);
    const cc = parseFloat(formData.cc);
    const rcq = parseFloat(formData.rcq);

    // Comorbidades principais
    if (formData.dm && formData.has) {
        factors.push("Diabetes + Hipertensão");
        riskScore += 4.5; // ok
    } else {
        if (formData.dm) {
            factors.push("Diabetes");
            riskScore += 2;
        }
        if (formData.has) {
            factors.push("Hipertensão");
            riskScore += 2;
        }
    }

    // Pressão arterial
    if (pas >= 180 || pad >= 110) {
        factors.push("Hipertensão grave");
        riskScore += 2.5;
    } else if (pas >= 160 || pad >= 100) {
        factors.push("Hipertensão moderada-grave");
        riskScore += 1.5;
    } else if (pas >= 140 || pad >= 90) {
        factors.push("Hipertensão leve");
        riskScore += 1;
    }

    // Idade
    if (idade >= 75) {
        factors.push("Idade ≥ 75 anos");
        riskScore += 2.5;
    } else if (idade >= 65) {
        factors.push("Idade ≥ 65 anos");
        riskScore += 2.5;
    } else if (idade >= 55) {
        factors.push("Idade ≥ 55 anos");
        riskScore += 1;
    }

    // Fatores antropométricos
    // Obesidade central
    const ccElevada = formData.sexo === "F" ? cc > 88 : cc > 102;
    if (ccElevada) {
        factors.push("Obesidade central");
        riskScore += 1.5;
    }

    // RCQ elevada
    const rcqElevada = formData.sexo === "F" ? rcq > 0.85 : rcq > 0.9;
    if (rcqElevada) {
        factors.push("RCQ elevada");
        riskScore += 1.5;
    }

    // IMC
    if (imc >= 35) {
        factors.push("Obesidade grave");
        riskScore += 1.5;
    } else if (imc >= 30) {
        factors.push("Obesidade");
        riskScore += 1.5;
    } else if (imc < 18.5) {
        factors.push("Baixo peso");
        riskScore += 1.5;
    }

    // Hábitos de vida
    if (formData.fuma) {
        factors.push("Tabagismo");
        riskScore += 1.5;
    }

    if (formData.bebe) {
        factors.push("Etilismo");
        riskScore += 3;
    }

    if (!formData.realizaExercicio) {
        factors.push("Sedentarismo");
        riskScore += 2;
    }

    // Determinar nível de risco e impactos
    let level: RiskAssessment['level'];
    let tfgImpact: number;
    let creatinineImpact: number;

    if (riskScore >= 12) {
        level = 'very_high';
        tfgImpact = 0.5;
        creatinineImpact = 1.6;
    } else if (riskScore >= 8) {
        level = 'high';
        tfgImpact = 0.7;
        creatinineImpact = 1.4;
    } else if (riskScore >= 5) {
        level = 'moderate';
        tfgImpact = 0.85;
        creatinineImpact = 1.2;
    } else {
        level = 'low';
        tfgImpact = 1;
        creatinineImpact = 1;
    }

    return { level, factors, tfgImpact, creatinineImpact };
};

// Cálculo aprimorado da TFG usando CKD-EPI
const calculateTFG = (scr: number, idade: number, sexo: string, raca: string): number => {
    const k = sexo === "F" ? 0.7 : 0.9;
    const a = sexo === "F" ?
        (scr <= 0.7 ? -0.329 : -1.209) :
        (scr <= 0.9 ? -0.411 : -1.209);
    const racaFator = raca === "negro" ? 1.159 : 1;

    const result = 141 *
           Math.min(scr/k, 1)**a *
           Math.max(scr/k, 1)**-1.209 *
           0.993**idade *
           racaFator;

    // Limitar resultados a valores clinicamente plausíveis
    return Math.max(2, Math.min(150, result));
};

// Classificação baseada na TFG
const getClassFromTFG = (tfg: number): number => {
    if (tfg >= TFG_THRESHOLDS.G1) return 0;
    if (tfg >= TFG_THRESHOLDS.G2) return 1;
    if (tfg >= TFG_THRESHOLDS.G3a) return 2;
    if (tfg >= TFG_THRESHOLDS.G3b) return 3;
    if (tfg >= TFG_THRESHOLDS.G4) return 4;
    return 5;
};

// Cálculo aprimorado da creatinina
const calculateCreatinine = (
    sexo: string,
    idade: number,
    imc: number,
    riskAssessment: RiskAssessment
): number => {
    const baseRange = CREATININE_BASE[sexo as keyof typeof CREATININE_BASE];
    let baseValue = (baseRange.min + baseRange.max) / 2;

    // Ajustes por idade
    const idadeAdjust = idade > 70 ? 0.9 :
                       idade > 60 ? 0.95 : 1;

    // Ajuste por IMC
    const imcAdjust = imc > 30 ? 1.1 :
                     imc < 18.5 ? 0.9 : 1;

    // Ajuste por fatores de risco
    const riskImpact = riskAssessment.creatinineImpact;

    // Cálculo final com limites clínicos
    const calculatedValue = baseValue * idadeAdjust * imcAdjust * riskImpact;

    return Math.max(
        baseRange.min * 0.8,
        Math.min(baseRange.max * 1.5, calculatedValue)
    );
};

// Ajuste aprimorado das probabilidades
const adjustProbabilities = (
    modelProbs: number[],
    clinicalClass: number,
    riskLevel: RiskAssessment['level'],
    tfg: number
): number[] => {
    // Normalização inicial
    let adjustedProbs = modelProbs.map(p => p / modelProbs.reduce((a, b) => a + b, 0));

    // Ajuste baseado na TFG real
    const tfgClass = getClassFromTFG(tfg);
    const tfgWeight = 0.7; // Peso para TFG real vs modelo

    // Ajuste inicial baseado na TFG
    adjustedProbs = adjustedProbs.map((p, i) => {
        if (i === tfgClass) {
            return p * (1 + tfgWeight);
        }
        return p * (1 - tfgWeight/adjustedProbs.length);
    });

    // Ajuste adicional baseado no nível de risco
    const riskWeights = {
        'very_high': 0.8,
        'high': 0.6,
        'moderate': 0.4,
        'low': 0.2
    };

    const riskWeight = riskWeights[riskLevel];
    adjustedProbs = adjustedProbs.map((p, i) => {
        if (i === clinicalClass) {
            return p * (1 + riskWeight);
        }
        return p * (1 - riskWeight/adjustedProbs.length);
    });

    // Normalização final
    return adjustedProbs.map(p => p / adjustedProbs.reduce((a, b) => a + b, 0));
};

// Função principal de análise
export const analyzePatientData = (formData: FormData, modelProbabilities: number[]): ResultData => {
    // 1. Avaliação de risco
    const riskAssessment = assessRiskFactors(formData);

    // 2. Cálculo inicial da creatinina baseado no risco
    const initialCreatinine = calculateCreatinine(
        formData.sexo,
        parseFloat(formData.idade),
        parseFloat(formData.imc),
        riskAssessment
    );

    // 3. Cálculo da TFG considerando fatores de risco
    const baselineTFG = calculateTFG(
        initialCreatinine,
        parseFloat(formData.idade),
        formData.sexo,
        formData.cor === "2" ? "negro" : "nao-negro"
    );

    const adjustedTFG = baselineTFG * riskAssessment.tfgImpact;
    const clinicalClass = getClassFromTFG(adjustedTFG);

    // 4. Ajustar probabilidades considerando classe clínica, nível de risco e TFG
    const adjustedProbabilities = adjustProbabilities(
        modelProbabilities,
        clinicalClass,
        riskAssessment.level,
        adjustedTFG
    );

    // 5. Determinação da classe final
    const modelClass = adjustedProbabilities.indexOf(Math.max(...adjustedProbabilities));
    const finalClass = riskAssessment.level === 'very_high' || riskAssessment.level === 'high'
        ? Math.max(modelClass, clinicalClass)
        : modelClass;

    // 6. Recalcular creatinina final
    const finalCreatinine = initialCreatinine *
        (1 + (finalClass * 0.2)) *
        riskAssessment.creatinineImpact;

    // 7. TFG final
    const finalTFG = calculateTFG(
        finalCreatinine,
        parseFloat(formData.idade),
        formData.sexo,
        formData.cor === "2" ? "negro" : "nao-negro"
    );

    return {
        classification: CLASS_NAMES[finalClass],
        probability: adjustedProbabilities[finalClass],
        tfg: finalTFG,
        creatinina: finalCreatinine,
        probabilities: adjustedProbabilities,
        riskFactors: riskAssessment.factors
    };
};