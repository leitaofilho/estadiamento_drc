// src/app/utils/modelParameters.ts corrigido
import { debugLog } from './debug';

// Tipos base
type NumericArray = Float64Array<ArrayBuffer>;

// Interfaces para parâmetros do modelo
interface LayerParameters {
    weight: NumericArray;
    bias: NumericArray;
}

interface BatchNormParameters {
    weight: NumericArray;
    bias: NumericArray;
    running_mean: NumericArray;
    running_var: NumericArray;
}

interface LinearLayerParameters {
    parameters: LayerParameters;
}

interface BatchNormLayerParameters {
    parameters: BatchNormParameters;
}

interface ResidualBlockParameters {
    fc: LinearLayerParameters;
    bn: BatchNormLayerParameters;
}

interface ModelArchitecture {
    input_layer: LinearLayerParameters;
    bn1: BatchNormLayerParameters;
    res1: ResidualBlockParameters;
    res2: ResidualBlockParameters;
    fc1: LinearLayerParameters;
    bn2: BatchNormLayerParameters;
    output_layer: LinearLayerParameters;
}

class ModelParameters {
    private static instance: ModelParameters | null = null;
    private modelArchitecture: ModelArchitecture | null = null;
    private loadPromise: Promise<void> | null = null;
    private isLoading: boolean = false;

    private constructor() { }

    public static getInstance(): ModelParameters {
        if (!ModelParameters.instance) {
            ModelParameters.instance = new ModelParameters();
        }
        return ModelParameters.instance;
    }

    private convertToNumericArray(data: number[]): NumericArray {
        if (!Array.isArray(data)) {
            debugLog('ConvertToNumericArray', 'Dados inválidos', {
                type: typeof data,
                dataPreview: data
            });
            throw new Error('Dados inválidos para conversão em NumericArray');
        }

        const flatData = data.flat();
        if (flatData.length === 0) {
            throw new Error('Array vazio não pode ser convertido');
        }

        debugLog('ConvertToNumericArray', 'Convertendo array', {
            originalLength: data.length,
            flatLength: flatData.length,
            sample: flatData.slice(0, 5)
        });

        return new Float64Array(flatData) as NumericArray;
    }

    private processLinearLayer(prefix: string, rawParams: any): LinearLayerParameters {
        debugLog('ProcessLinearLayer', `Processando camada ${prefix}`, {
            hasWeightData: !!rawParams[`${prefix}.weight`],
            hasBiasData: !!rawParams[`${prefix}.bias`],
            weightShape: rawParams[`${prefix}.weight`]?.length,
            biasShape: rawParams[`${prefix}.bias`]?.length
        });

        const weightData = rawParams[`${prefix}.weight`];
        const biasData = rawParams[`${prefix}.bias`];

        if (!Array.isArray(weightData) || !Array.isArray(biasData)) {
            throw new Error(`Dados ausentes ou inválidos para camada linear: ${prefix}`);
        }

        const weight = this.convertToNumericArray(weightData);
        const bias = this.convertToNumericArray(biasData);

        debugLog('ProcessLinearLayer', `Dimensões finais de ${prefix}`, {
            weightLength: weight.length,
            biasLength: bias.length
        });

        if (weight.length === 0 || bias.length === 0) {
            throw new Error(`Dimensões inválidas na camada ${prefix}`);
        }

        return {
            parameters: {
                weight,
                bias
            }
        };
    }

    private processBatchNorm(prefix: string, rawParams: any, numFeatures: number): BatchNormLayerParameters {
        debugLog('ProcessBatchNorm', `Processando ${prefix}`, {
            hasWeightData: !!rawParams[`${prefix}.weight`],
            hasBiasData: !!rawParams[`${prefix}.bias`],
            numFeatures
        });

        const weightData = rawParams[`${prefix}.weight`] || Array(numFeatures).fill(1);
        const biasData = rawParams[`${prefix}.bias`] || Array(numFeatures).fill(0);

        const weight = this.convertToNumericArray(Array.isArray(weightData) ? weightData : []);
        const bias = this.convertToNumericArray(Array.isArray(biasData) ? biasData : []);
        const running_mean = this.convertToNumericArray(Array(numFeatures).fill(0));
        const running_var = this.convertToNumericArray(Array(numFeatures).fill(1));

        if (weight.length !== numFeatures || bias.length !== numFeatures) {
            throw new Error(`Dimensões incorretas no BatchNorm ${prefix}`);
        }

        return {
            parameters: {
                weight,
                bias,
                running_mean,
                running_var
            }
        };
    }

    private async loadFromNetwork(path: string): Promise<any> {
        const response = await fetch(path);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const text = await response.text();
        try {
            return JSON.parse(text);
        } catch (error) {
            debugLog('LoadFromNetwork', 'Erro ao parsear JSON', {
                error: error instanceof Error ? error.message : 'Erro desconhecido',
                textPreview: text.substring(0, 100)
            });
            throw new Error('Erro ao parsear parâmetros do modelo');
        }
    }

    private restructureRawParams(rawParams: any): ModelArchitecture {
        debugLog('RestructureParams', 'Parâmetros brutos recebidos', {
            availableKeys: Object.keys(rawParams),
            sampleWeights: rawParams['input_layer.weight']?.slice(0, 5)
        });

        try {
            const architecture: ModelArchitecture = {
                input_layer: this.processLinearLayer('input_layer', rawParams),
                bn1: this.processBatchNorm('bn1', rawParams, 128),
                res1: {
                    fc: this.processLinearLayer('res1_fc', rawParams),
                    bn: this.processBatchNorm('res1_bn', rawParams, 128)
                },
                res2: {
                    fc: this.processLinearLayer('res2_fc', rawParams),
                    bn: this.processBatchNorm('res2_bn', rawParams, 128)
                },
                fc1: this.processLinearLayer('fc1', rawParams),
                bn2: this.processBatchNorm('bn2', rawParams, 64),
                output_layer: this.processLinearLayer('output_layer', rawParams)
            };

            this.validateArchitecture(architecture);
            return architecture;

        } catch (error: unknown) {
            debugLog('RestructureParams', 'Erro ao reestruturar parâmetros', {
                error: error instanceof Error ? error.message : String(error),
                stack: error instanceof Error ? error.stack : 'No stack trace available'
            });
            throw error;
        }
    }

    private validateArchitecture(arch: ModelArchitecture): void {
        const validateLayer = (layer: LinearLayerParameters, name: string) => {
            if (!layer?.parameters?.weight || !layer?.parameters?.bias) {
                throw new Error(`Camada ${name} inválida`);
            }
            if (layer.parameters.weight.length === 0 || layer.parameters.bias.length === 0) {
                throw new Error(`Dimensões inválidas na camada ${name}`);
            }
        };

        validateLayer(arch.input_layer, 'input_layer');
        validateLayer(arch.fc1, 'fc1');
        validateLayer(arch.output_layer, 'output_layer');

        debugLog('ValidateArchitecture', 'Arquitetura validada', {
            inputLayerShape: {
                weight: arch.input_layer.parameters.weight.length,
                bias: arch.input_layer.parameters.bias.length
            },
            outputLayerShape: {
                weight: arch.output_layer.parameters.weight.length,
                bias: arch.output_layer.parameters.bias.length
            }
        });
    }

    public async loadParameters(path: string = '/model_parameters.json'): Promise<void> {
        debugLog('LoadParameters', 'Iniciando carregamento', {
            hasLoadPromise: !!this.loadPromise,
            isLoading: this.isLoading,
            hasArchitecture: !!this.modelArchitecture
        });

        if (this.modelArchitecture) {
            return Promise.resolve();
        }

        if (this.loadPromise) {
            return this.loadPromise;
        }

        this.isLoading = true;
        this.loadPromise = new Promise(async (resolve, reject) => {
            try {
                if (await this.loadFromCache()) {
                    this.isLoading = false;
                    resolve();
                    return;
                }

                const rawParams = await this.loadFromNetwork(path);
                this.modelArchitecture = this.restructureRawParams(rawParams);
                await this.cacheParameters();
                resolve();

            } catch (error) {
                debugLog('LoadParameters', 'Erro no carregamento', {
                    error: error instanceof Error ? error.message : String(error),
                    stack: error instanceof Error ? error.stack : 'No stack trace available'
                });
                this.modelArchitecture = null;
                reject(error);
            } finally {
                this.isLoading = false;
                this.loadPromise = null;
            }
        });

        return this.loadPromise;
    }

    private async loadFromCache(): Promise<boolean> {
        try {
            const cached = localStorage.getItem('modelParameters');
            if (!cached) return false;

            const { parameters, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp > 24 * 60 * 60 * 1000) {
                localStorage.removeItem('modelParameters');
                return false;
            }

            const reconstructArray = (data: any): NumericArray => {
                return new Float64Array(data) as NumericArray;
            };

            const reconstructLinearLayer = (layer: any): LinearLayerParameters => {
                if (!layer?.parameters?.weight || !layer?.parameters?.bias) {
                    throw new Error('Estrutura inválida na camada linear do cache');
                }
                return {
                    parameters: {
                        weight: reconstructArray(layer.parameters.weight),
                        bias: reconstructArray(layer.parameters.bias)
                    }
                };
            };

            const reconstructBatchNorm = (bn: any): BatchNormLayerParameters => {
                if (!bn?.parameters) {
                    throw new Error('Estrutura inválida no BatchNorm do cache');
                }
                return {
                    parameters: {
                        weight: reconstructArray(bn.parameters.weight),
                        bias: reconstructArray(bn.parameters.bias),
                        running_mean: reconstructArray(bn.parameters.running_mean),
                        running_var: reconstructArray(bn.parameters.running_var)
                    }
                };
            };

            const architecture: ModelArchitecture = {
                input_layer: reconstructLinearLayer(parameters.input_layer),
                bn1: reconstructBatchNorm(parameters.bn1),
                res1: {
                    fc: reconstructLinearLayer(parameters.res1.fc),
                    bn: reconstructBatchNorm(parameters.res1.bn)
                },
                res2: {
                    fc: reconstructLinearLayer(parameters.res2.fc),
                    bn: reconstructBatchNorm(parameters.res2.bn)
                },
                fc1: reconstructLinearLayer(parameters.fc1),
                bn2: reconstructBatchNorm(parameters.bn2),
                output_layer: reconstructLinearLayer(parameters.output_layer)
            };

            this.validateArchitecture(architecture);
            this.modelArchitecture = architecture;
            return true;

        } catch (error) {
            debugLog('LoadFromCache', 'Erro ao carregar do cache', {
                error: error instanceof Error ? error.message : String(error),
                stack: error instanceof Error ? error.stack : 'No stack trace available'
            });
            localStorage.removeItem('modelParameters');
            return false;
        }
    }

    private async cacheParameters() {
        if (!this.modelArchitecture) return;

        try {
            const cache = {
                parameters: this.modelArchitecture,
                timestamp: Date.now()
            };

            localStorage.setItem('modelParameters', JSON.stringify(cache));
            debugLog('CacheParameters', 'Parâmetros cacheados com sucesso');

        } catch (error) {
            debugLog('CacheParameters', 'Erro ao cachear parâmetros', {
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    public getModelArchitecture(): ModelArchitecture | null {
        const arch = this.modelArchitecture;

        debugLog('GetModelArchitecture', 'Retornando arquitetura', {
            hasArchitecture: !!arch,
            hasInputLayer: !!arch?.input_layer?.parameters,
            inputLayerShape: arch?.input_layer?.parameters ? {
                weight: arch.input_layer.parameters.weight.length,
                bias: arch.input_layer.parameters.bias.length
            } : null
        });

        return arch;
    }
}

export default ModelParameters.getInstance();