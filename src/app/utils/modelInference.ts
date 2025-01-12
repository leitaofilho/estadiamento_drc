// src/app/utils/modelInference.ts
import { debugLog } from './debug';
import modelParameters from './modelParameters';

// Tipos base
type NumericArray = Float64Array<ArrayBuffer>;

// Interfaces
interface ModelInput {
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

// Constantes
const NORMALIZATION = {
    idade: { mean: 50, std: 15 },
    imc: { mean: 25, std: 5 },
    cc: { mean: 90, std: 15 },
    rcq: { mean: 0.85, std: 0.1 },
    pas: { mean: 120, std: 20 },
    pad: { mean: 80, std: 10 }
} as const;

const CLASS_NAMES = [
    'G1 (normal ou aumentada)',
    'G2 (levemente reduzida)',
    'G3a (redução leve a moderada)',
    'G3b (redução moderada a grave)',
    'G4 (gravemente reduzida)',
    'G5 (insuficiência renal)'
] as const;

// Funções auxiliares
const createArray = (size: number): NumericArray => {
    if (size <= 0) {
        throw new Error('Tamanho do array deve ser positivo');
    }
    return new Float64Array(size) as NumericArray;
};

const normalizeValue = (value: number, mean: number, std: number): number => {
    const normalized = (value - mean) / std;
    if (isNaN(normalized)) {
        debugLog('NormalizeValue', 'NaN detectado', { value, mean, std });
        return 0;
    }
    return normalized;
};

const normalizeInput = (input: ModelInput): NumericArray => {
    debugLog('NormalizeInput', 'Normalizando entrada', { input });

    const values = [
        normalizeValue(input.idade, NORMALIZATION.idade.mean, NORMALIZATION.idade.std),
        input.cor,
        input.cor2,
        normalizeValue(input.imc, NORMALIZATION.imc.mean, NORMALIZATION.imc.std),
        normalizeValue(input.cc, NORMALIZATION.cc.mean, NORMALIZATION.cc.std),
        normalizeValue(input.rcq, NORMALIZATION.rcq.mean, NORMALIZATION.rcq.std),
        normalizeValue(input.pas, NORMALIZATION.pas.mean, NORMALIZATION.pas.std),
        normalizeValue(input.pad, NORMALIZATION.pad.mean, NORMALIZATION.pad.std),
        Number(input.fuma),
        Number(input.realizaExercicio),
        Number(input.bebe),
        Number(input.dm),
        Number(input.has)
    ];

    debugLog('NormalizeInput', 'Valores normalizados', { values });
    return new Float64Array(values) as NumericArray;
};

// Funções da rede neural
const linear = (input: NumericArray, layerParams: any): NumericArray => {
    debugLog('Linear', 'Verificando parâmetros recebidos', {
        hasLayerParams: !!layerParams,
        hasParameters: !!layerParams?.parameters,
        rawParams: layerParams
    });

    if (!layerParams?.parameters?.weight || !layerParams?.parameters?.bias) {
        debugLog('Linear', 'Parâmetros inválidos na camada linear', {
            hasParameters: !!layerParams?.parameters,
            weightLength: layerParams?.parameters?.weight?.length,
            biasLength: layerParams?.parameters?.bias?.length,
            parameters: layerParams?.parameters
        });
        throw new Error('Parâmetros da camada linear inválidos');
    }

    const { weight, bias } = layerParams.parameters;
    const inputSize = input.length;
    const outputSize = bias.length;
    const weightLength = weight.length;

    debugLog('Linear', 'Dimensões da camada', {
        inputSize,
        outputSize,
        weightLength,
        weightShape: `${inputSize}x${outputSize}`,
        expectedWeightLength: inputSize * outputSize
    });

    if (outputSize === 0 || weightLength === 0) {
        debugLog('Linear', 'Dimensões inválidas', {
            inputSize,
            outputSize,
            weightLength,
            biasLength: bias.length,
            weight: Array.from(weight).slice(0, 5),
            bias: Array.from(bias).slice(0, 5)
        });
        throw new Error('Dimensões inválidas na camada linear');
    }

    if (weightLength !== inputSize * outputSize) {
        debugLog('Linear', 'Incompatibilidade de dimensões', {
            weightLength,
            expectedLength: inputSize * outputSize
        });
        throw new Error('Incompatibilidade nas dimensões da camada linear');
    }

    // Criar array de saída
    const output = createArray(outputSize);

    // Multiplicação de matriz
    for (let outIdx = 0; outIdx < outputSize; outIdx++) {
        output[outIdx] = bias[outIdx];
        for (let inIdx = 0; inIdx < inputSize; inIdx++) {
            const weightIdx = inIdx * outputSize + outIdx;
            output[outIdx] += input[inIdx] * weight[weightIdx];
        }
    }

    debugLog('Linear', 'Resultado da camada linear', {
        outputSize: output.length,
        sampleOutput: Array.from(output.slice(0, 3))
    });

    return output;
};

const batchNorm = (x: NumericArray, layerParams: any): NumericArray => {
    if (!layerParams?.parameters) {
        debugLog('BatchNorm', 'Parâmetros inválidos', { layerParams });
        throw new Error('Parâmetros do batch norm inválidos');
    }

    const { weight, bias, running_mean, running_var } = layerParams.parameters;
    const eps = 1e-5;

    if (!weight || !bias || !running_mean || !running_var) {
        throw new Error('Parâmetros do batch norm incompletos');
    }

    const output = createArray(x.length);
    for (let i = 0; i < x.length; i++) {
        const variance = Math.max(running_var[i], eps);
        const normalized = (x[i] - running_mean[i]) / Math.sqrt(variance);
        output[i] = normalized * weight[i] + bias[i];
    }

    debugLog('BatchNorm', 'Output calculado', {
        inputLength: x.length,
        outputLength: output.length,
        sampleOutput: Array.from(output.slice(0, 3))
    });

    return output;
};

const relu = (x: NumericArray): NumericArray => {
    const output = createArray(x.length);
    for (let i = 0; i < x.length; i++) {
        output[i] = Math.max(0, x[i]);
    }

    debugLog('ReLU', 'Output calculado', {
        inputLength: x.length,
        outputLength: output.length,
        sampleOutput: Array.from(output.slice(0, 3))
    });

    return output;
};

const softmax = (x: NumericArray): NumericArray => {
    if (x.length === 0) {
        throw new Error('Entrada vazia para softmax');
    }

    const maxVal = Math.max(...Array.from(x));
    const expValues = Array.from(x).map(v => Math.exp(v - maxVal));
    const sumExp = expValues.reduce((a, b) => a + b, 0);
    const output = new Float64Array(expValues.map(v => v / sumExp)) as NumericArray;

    debugLog('Softmax', 'Output calculado', {
        inputLength: x.length,
        outputLength: output.length,
        sampleOutput: Array.from(output.slice(0, 3))
    });

    return output;
};

const processResidualBlock = (x: NumericArray, blockParams: any): NumericArray => {
    if (!blockParams?.fc || !blockParams?.bn) {
        debugLog('ResidualBlock', 'Parâmetros inválidos', {
            hasFC: !!blockParams?.fc,
            hasBN: !!blockParams?.bn
        });
        throw new Error('Parâmetros do bloco residual inválidos');
    }

    const identity = new Float64Array(x) as NumericArray;

    let out = linear(x, blockParams.fc);
    out = batchNorm(out, blockParams.bn);
    out = relu(out);

    const output = createArray(out.length);
    for (let i = 0; i < out.length; i++) {
        output[i] = out[i] + identity[i];
    }

    debugLog('ResidualBlock', 'Output calculado', {
        inputLength: x.length,
        outputLength: output.length,
        sampleOutput: Array.from(output.slice(0, 3))
    });

    return output;
};

// Função principal de predição
export async function predict(input: ModelInput) {
    debugLog('Predict', 'Iniciando predição', { input });

    const params = modelParameters.getModelArchitecture();
    if (!params) {
        throw new Error('Parâmetros do modelo não carregados');
    }

    try {
        let x = normalizeInput(input);
        debugLog('Predict', 'Entrada normalizada', {
            shape: x.length,
            values: Array.from(x)
        });

        // Camadas iniciais
        x = linear(x, params.input_layer);
        x = batchNorm(x, params.bn1);
        x = relu(x);
        debugLog('Predict', 'Camadas iniciais processadas', { shape: x.length });

        // Blocos residuais
        x = processResidualBlock(x, params.res1);
        x = processResidualBlock(x, params.res2);
        debugLog('Predict', 'Blocos residuais processados', { shape: x.length });

        // Camadas finais
        x = linear(x, params.fc1);
        x = batchNorm(x, params.bn2);
        x = relu(x);
        x = linear(x, params.output_layer);
        debugLog('Predict', 'Camadas finais processadas', { shape: x.length });

        const probabilities = softmax(x);
        const probArray = Array.from(probabilities);
        debugLog('Predict', 'Probabilidades calculadas', { probabilities: probArray });

        if (probArray.every(p => isNaN(p) || p === 0)) {
            throw new Error('Probabilidades inválidas calculadas');
        }

        const maxIndex = probArray.reduce((iMax, x, i, arr) => x > arr[iMax] ? i : iMax, 0);
        return {
            classification: CLASS_NAMES[maxIndex],
            probability: probArray[maxIndex],
            probabilities: probArray
        };

    } catch (error: any) {
        debugLog('Predict', 'Erro durante a inferência', {
            error: error.message,
            stack: error.stack
        });
        throw error;
    }
}