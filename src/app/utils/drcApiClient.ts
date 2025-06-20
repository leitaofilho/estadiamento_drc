/**
 * DRC API Client - Integração com Backend Neural
 * 
 * Cliente para comunicação com a API DRC desenvolvida em Python
 * Utiliza o modelo neural multi-task treinado para predições médicas
 * 
 * Autor: Sistema JaliRNA
 * Data: Junho 2025
 */

import { debugLog } from './debug';

// Tipos de dados compatíveis com a API backend
export interface DRCApiInput {
  idade: number;
  sexo: string;           // "MASCULINO" | "FEMININO" 
  cor2: number;           // 0 | 1 (derivado automaticamente)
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

export interface DRCApiResponse {
  prediction: number;                // Índice da classe [0-5]
  probability: number;               // Probabilidade [0-1]
  confidence: number;                // Confiança global [0-1]
  probabilities: number[];           // Probabilidades de todas as classes
  classNames: string[];              // Nomes das classes DRC
  creatinina: number;               // Predição mg/dL
  tfg: number;                      // Predição mL/min/1.73m²
  modelInfo: {
    name: string;
    version: string;
    accuracy: number;
  };
  error?: string;                   // Erro, se houver
}

// Configuração da API - Externa (Railway Backend)
const API_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_DRC_API_URL || 'http://localhost:5001', // URL externa do backend
  endpoints: {
    predict: '/api/predict',
    health: '/api/health',
    info: '/api/model-info'
  },
  timeout: 60000, // 60 segundos para backend externo (PyTorch precisa de mais tempo)
  retries: 3 // Mais retries para conectividade externa
};

// DEBUG: Log da configuração
console.log('🔧 API CONFIG DEBUG:', {
  baseUrl: API_CONFIG.baseUrl,
  env: process.env.NEXT_PUBLIC_DRC_API_URL,
  healthUrl: `${API_CONFIG.baseUrl}${API_CONFIG.endpoints.health}`
});

/**
 * Cliente para comunicação com a API DRC
 */
export class DRCApiClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || API_CONFIG.baseUrl;
  }

  /**
   * Deriva COR2 automaticamente a partir de COR
   * Lógica: COR=0 (Branca) → COR2=0, COR≠0 → COR2=1
   */
  private deriveCor2(cor: number): number {
    return cor === 0 ? 0 : 1;
  }

  /**
   * Converte entrada do frontend para formato da API
   */
  private convertToApiFormat(input: {
    idade: number;
    sexo: string;
    cor: number;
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
  }): DRCApiInput {
    return {
      idade: input.idade,
      sexo: input.sexo,
      cor2: this.deriveCor2(input.cor), // Derivação automática
      imc: input.imc,
      cc: input.cc,
      rcq: input.rcq,
      pas: input.pas,
      pad: input.pad,
      fuma: input.fuma,
      realizaExercicio: input.realizaExercicio,
      bebe: input.bebe,
      dm: input.dm,
      has: input.has
    };
  }

  /**
   * Valida entrada antes do envio
   */
  private validateInput(input: DRCApiInput): string[] {
    const errors: string[] = [];

    // Validar ranges numéricos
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

    // Validar campos categóricos
    if (!['MASCULINO', 'FEMININO'].includes(input.sexo)) {
      errors.push('Sexo deve ser MASCULINO ou FEMININO');
    }

    if (![0, 1].includes(input.cor2)) {
      errors.push('COR2 deve ser 0 ou 1');
    }

    return errors;
  }

  /**
   * Faz requisição para a API com retry automático
   */
  private async makeRequest<T>(
    endpoint: string, 
    data?: any, 
    method: 'GET' | 'POST' = 'GET'
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    let lastError: Error | null = null;

    // DEBUG: Log detalhado da URL
    console.log('🌐 FAZENDO REQUEST:', {
      baseUrl: this.baseUrl,
      endpoint,
      fullUrl: url,
      method,
      attempt: 1
    });

    for (let attempt = 1; attempt <= API_CONFIG.retries; attempt++) {
      try {
        debugLog('DRCApiClient', `Tentativa ${attempt} - ${method} ${url}`, { data });

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);

        const response = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: method === 'POST' ? JSON.stringify(data) : undefined,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        
        debugLog('DRCApiClient', `Sucesso na tentativa ${attempt}`, { result });
        return result;

      } catch (error: any) {
        lastError = error;
        debugLog('DRCApiClient', `Erro na tentativa ${attempt}`, { 
          error: error.message,
          attempt,
          maxRetries: API_CONFIG.retries
        });

        // Se não é a última tentativa, aguardar antes de tentar novamente
        if (attempt < API_CONFIG.retries) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000); // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Falha na comunicação com a API');
  }

  /**
   * Verifica se a API está disponível
   */
  async checkHealth(): Promise<boolean> {
    try {
      // Health check com timeout reduzido para ser mais rápido
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000); // 45s para health check
      
      const url = `${this.baseUrl}${API_CONFIG.endpoints.health}`;
      console.log('🔍 Health check URL:', url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Health check sucesso:', result);
        return true;
      } else {
        console.log('❌ Health check falhou - status:', response.status);
        return false;
      }
    } catch (error: any) {
      console.log('❌ Health check erro:', error.message);
      debugLog('DRCApiClient', 'Health check falhou', { error });
      return false;
    }
  }

  /**
   * Obtém informações do modelo
   */
  async getModelInfo(): Promise<any> {
    return await this.makeRequest(API_CONFIG.endpoints.info);
  }

  /**
   * Faz predição usando a API neural
   */
  async predict(input: {
    idade: number;
    sexo: string;
    cor: number;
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
  }): Promise<DRCApiResponse> {
    debugLog('DRCApiClient', 'Iniciando predição', { input });

    // Converter para formato da API
    const apiInput = this.convertToApiFormat(input);
    
    debugLog('DRCApiClient', 'Dados convertidos para API', { 
      original: input,
      converted: apiInput,
      cor2Derived: `COR ${input.cor} → COR2 ${apiInput.cor2}`
    });

    // Validar entrada
    const validationErrors = this.validateInput(apiInput);
    if (validationErrors.length > 0) {
      throw new Error(`Validação falhou: ${validationErrors.join(', ')}`);
    }

    // Fazer predição
    try {
      const result = await this.makeRequest<DRCApiResponse>(
        API_CONFIG.endpoints.predict,
        apiInput,
        'POST'
      );

      // Verificar se há erro na resposta
      if (result.error) {
        throw new Error(result.error);
      }

      debugLog('DRCApiClient', 'Predição concluída com sucesso', {
        prediction: result.prediction,
        className: result.classNames[result.prediction],
        probability: result.probability,
        confidence: result.confidence,
        creatinina: result.creatinina,
        tfg: result.tfg
      });

      return result;

    } catch (error: any) {
      debugLog('DRCApiClient', 'Erro na predição', { error: error.message });
      throw new Error(`Erro na predição: ${error.message}`);
    }
  }
}

// Instância global do cliente
let apiClient: DRCApiClient | null = null;

/**
 * Obtém instância do cliente API (singleton)
 */
export function getDRCApiClient(): DRCApiClient {
  if (!apiClient) {
    apiClient = new DRCApiClient();
  }
  return apiClient;
}

/**
 * Função conveniente para fazer predições
 */
export async function predictWithDRCApi(input: {
  idade: number;
  sexo: string;
  cor: number;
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
}): Promise<DRCApiResponse> {
  const client = getDRCApiClient();
  return await client.predict(input);
}

/**
 * Verifica se a API está disponível
 */
export async function checkDRCApiHealth(): Promise<boolean> {
  const client = getDRCApiClient();
  return await client.checkHealth();
}

/**
 * Obtém informações do modelo neural
 */
export async function getDRCModelInfo(): Promise<any> {
  const client = getDRCApiClient();
  return await client.getModelInfo();
}