# 🚀 jaliRNA Deploy Completo no Vercel

## Guia Completo para Deploy Full-Stack

Este guia mostra como fazer deploy completo do **jaliRNA** (frontend Next.js + backend Python) no Vercel de forma otimizada e econômica.

---

## 🏗️ **Arquitetura no Vercel**

```
🌐 Vercel Edge Network
├── 📱 Frontend (Next.js/React)
│   ├── Componentes React
│   ├── UI Chakra + Tailwind
│   └── Static Assets
└── ⚡ Backend (Serverless Functions)
    ├── /api/predict.py (Predições ML)
    ├── /api/health.py (Health Check)
    └── /api/model-info.py (Info do Modelo)
```

**Vantagens desta Arquitetura:**
- ✅ **Zero Configuração de Servidor**
- ✅ **Auto-scaling Automático**
- ✅ **Edge Caching Global**
- ✅ **Cold Start Otimizado**
- ✅ **Custo Zero para baixo volume**

---

## 📋 **Pré-requisitos**

### 1. Conta Vercel
```bash
# Criar conta em: https://vercel.com
# Conectar com GitHub (recomendado)
```

### 2. Vercel CLI
```bash
npm install -g vercel
vercel login
```

### 3. Estrutura de Arquivos
```
app/frontend/
├── api/                          # 🆕 Serverless Functions
│   ├── predict.py               # Endpoint principal
│   ├── health.py                # Health check
│   ├── model-info.py            # Info do modelo
│   └── optimized_prediction_api.py # API otimizada
├── src/                         # Frontend Next.js
├── vercel.json                  # 🆕 Config Vercel
├── requirements.txt             # 🆕 Deps Python
└── deploy-vercel.sh            # 🆕 Script deploy
```

---

## 🚀 **Deploy Automático (Recomendado)**

### Opção 1: Script Automatizado
```bash
cd app/frontend
./deploy-vercel.sh
```

### Opção 2: Deploy para Produção
```bash
cd app/frontend
./deploy-vercel.sh --production
```

---

## 🔧 **Deploy Manual (Passo a Passo)**

### 1. Preparar Ambiente
```bash
cd app/frontend

# Instalar dependências
npm install

# Verificar build local
npm run build
```

### 2. Deploy Inicial
```bash
# Login no Vercel
vercel login

# Deploy (primeira vez)
vercel

# Seguir prompts:
# - Project name: jalirna
# - Framework: Next.js
# - Build command: npm run build
# - Output directory: .next
```

### 3. Configurar Domínio (Opcional)
```bash
# Adicionar domínio customizado
vercel domains add seudominioPersonalizado.com
```

---

## ⚙️ **Configurações Importantes**

### vercel.json - Configuração Principal
```json
{
  "version": 2,
  "builds": [
    {
      "src": "next.config.js",
      "use": "@vercel/next"
    },
    {
      "src": "api/**/*.py",
      "use": "@vercel/python",
      "config": {
        "maxLambdaSize": "50mb"
      }
    }
  ],
  "functions": {
    "api/predict.py": {
      "maxDuration": 30,
      "memory": 1024
    }
  }
}
```

### Variáveis de Ambiente
```bash
# Via CLI
vercel env add PYTHONPATH
# Valor: /var/task/api/src:/var/task

vercel env add NODE_ENV
# Valor: production
```

---

## 🎯 **Endpoints Disponíveis**

Após o deploy, você terá:

### 🌐 Frontend
```
https://seu-app.vercel.app/
```

### 🔌 API Endpoints
```bash
# Health Check
GET https://seu-app.vercel.app/api/health

# Informações do Modelo
GET https://seu-app.vercel.app/api/model-info

# Predição (POST)
POST https://seu-app.vercel.app/api/predict
```

### Exemplo de Uso da API
```javascript
// Predição via API
const response = await fetch('/api/predict', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    IDADE: 45,
    SEXO: 'MASCULINO',
    'COR 2': 0,
    IMC: 25.5,
    CC: 85,
    RCQ: 0.9,
    PAS: 120,
    PAD: 80,
    'Fuma?': 0,
    'Realiza exercício?': 1,
    'Bebe?': 0,
    DM: 0,
    HAS: 0
  })
});

const result = await response.json();
console.log(result);
```

---

## 📊 **Monitoramento e Logs**

### Logs em Tempo Real
```bash
# Ver logs da aplicação
vercel logs

# Logs de uma função específica
vercel logs --function=api/predict.py
```

### Analytics
- Dashboard Vercel: https://vercel.com/dashboard
- Métricas de performance automáticas
- Alertas de erro configuráveis

---

## 💰 **Custos e Limites**

### Tier Gratuito (Hobby)
- ✅ **100GB bandwidth/mês**
- ✅ **100 deployments/dia**
- ✅ **Serverless Functions ilimitadas**
- ✅ **10s timeout** (sufficient para ML)
- ✅ **Custom domains**

### Para Produção (Pro - $20/mês)
- ✅ **1TB bandwidth/mês**
- ✅ **1000 deployments/dia**
- ✅ **30s timeout** (melhor para ML)
- ✅ **Team collaboration**
- ✅ **Priority support**

---

## 🔧 **Otimizações Implementadas**

### 1. Cache Global do Modelo
```python
# Cache entre invocações para reduzir cold start
_global_cache = {
    'model': None,
    'preprocessor': None,
    'initialized': False
}
```

### 2. PyTorch CPU-Only
```txt
# requirements.txt otimizado
torch==2.1.0 --index-url https://download.pytorch.org/whl/cpu
scikit-learn==1.3.2
pandas==2.1.4
numpy==1.24.4
```

### 3. Compressão e Minificação
- Next.js build otimizado
- Assets estáticos comprimidos
- Bundle splitting automático

### 4. Edge Caching
```json
{
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "s-maxage=60, stale-while-revalidate=300"
        }
      ]
    }
  ]
}
```

---

## 🚨 **Troubleshooting**

### Cold Start Demorado
```bash
# Verificar tamanho do bundle
vercel ls --meta

# Otimizar dependencies
pip install pipreqs
pipreqs . --force
```

### Timeout na Predição
```bash
# Aumentar timeout (Pro plan)
# vercel.json:
"functions": {
  "api/predict.py": {
    "maxDuration": 30
  }
}
```

### Erro de Import
```python
# Verificar PYTHONPATH
import sys
print(sys.path)

# Adicionar ao início do arquivo
sys.path.append('/var/task/api/src')
```

### Memory Limit
```json
{
  "functions": {
    "api/predict.py": {
      "memory": 1024
    }
  }
}
```

---

## 🔄 **Atualizações e CI/CD**

### Deploy Automático via Git
1. Conectar repositório GitHub no Vercel
2. Pushes para `main` → deploy automático
3. Pull requests → preview deploys

### Deploy via CLI
```bash
# Preview
vercel

# Produção
vercel --prod

# Com alias
vercel --prod --alias jalirna.com
```

---

## 📈 **Próximos Passos**

### 1. Domínio Personalizado
```bash
vercel domains add jalirna.com
vercel alias set <deployment-url> jalirna.com
```

### 2. Monitoramento Avançado
- Integrar Sentry para error tracking
- Configurar alertas Slack/Discord
- Dashboard customizado de métricas

### 3. Performance
- Implementar Redis para cache avançado
- Webhook para warm-up automático
- Load testing com Artillery/k6

### 4. Segurança
- Rate limiting
- API authentication
- Input sanitization

---

## 🆘 **Suporte**

### Documentação
- [Vercel Docs](https://vercel.com/docs)
- [Next.js Docs](https://nextjs.org/docs)
- [Vercel Python Runtime](https://vercel.com/docs/functions/serverless-functions/runtimes/python)

### Comunidade
- [Vercel Discord](https://vercel.com/discord)
- [Next.js GitHub](https://github.com/vercel/next.js)

---

## ✅ **Checklist de Deploy**

- [ ] Conta Vercel criada e verificada
- [ ] Vercel CLI instalado e configurado
- [ ] Build local funcionando (`npm run build`)
- [ ] Arquivos de configuração criados
- [ ] Deploy teste realizado
- [ ] Endpoints testados
- [ ] Domínio configurado (opcional)
- [ ] Monitoramento configurado
- [ ] Performance validada

---

**🎉 Parabéns! Seu jaliRNA está rodando no Vercel com:**
- ⚡ Edge Network global
- 🔄 Auto-scaling
- 💰 Custo otimizado
- 🚀 Performance máxima

**URL Final**: `https://seu-jalirna.vercel.app`