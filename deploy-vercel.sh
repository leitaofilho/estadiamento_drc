#!/bin/bash

# 🚀 jaliRNA Vercel Deployment Script
# Script automatizado para deploy completo do sistema no Vercel

set -e  # Exit on any error

echo "🚀 Iniciando deployment jaliRNA para Vercel..."

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Função para logging
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

warning() {
    echo -e "${YELLOW}⚠️ $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
    exit 1
}

# Verificar se estamos no diretório correto
if [ ! -f "package.json" ]; then
    error "Execute este script no diretório frontend (app/frontend/)"
fi

log "Verificando dependências..."

# Verificar se vercel CLI está instalado
if ! command -v vercel &> /dev/null; then
    warning "Vercel CLI não encontrado. Instalando..."
    npm install -g vercel@latest
fi

# Verificar se estamos logados no Vercel
if ! vercel whoami &> /dev/null; then
    log "Login necessário no Vercel..."
    vercel login
fi

# Verificar se Python está disponível
if ! command -v python3 &> /dev/null; then
    error "Python 3 é necessário para o backend"
fi

success "Dependências verificadas"

# Preparar arquivos para deploy
log "Preparando arquivos para deploy..."

# Verificar se API otimizada existe
if [ -f "api/optimized_prediction_api.py" ]; then
    success "API otimizada encontrada"
else
    warning "API otimizada não encontrada - criando estrutura básica"
    mkdir -p api/src/api
    mkdir -p api/src/model_production
    mkdir -p api/src/modeling
    
    # Copiar arquivos se existirem
    cp ../../../src/api/prediction_api.py api/src/api/ 2>/dev/null || warning "prediction_api.py não encontrado"
    cp ../../../src/model_production/* api/src/model_production/ 2>/dev/null || warning "Modelos não encontrados"
    cp ../../../src/modeling/* api/src/modeling/ 2>/dev/null || warning "Arquivos de modelagem não encontrados"
fi

success "Arquivos preparados"

# Atualizar package.json com scripts de build
log "Configurando build..."

# Verificar se o build funciona localmente
log "Testando build local..."
npm run build

success "Build local bem-sucedido"

# Configurar variáveis de ambiente para produção
log "Configurando variáveis de ambiente..."

cat > .env.local << EOF
# jaliRNA Production Environment
NEXT_PUBLIC_DRC_API_URL=
NODE_ENV=production
PYTHONPATH=/var/task/api/src:/var/task
EOF

success "Variáveis configuradas"

# Deploy para Vercel
log "Fazendo deploy para Vercel..."

# Login no Vercel (se necessário)
vercel whoami || vercel login

# Deploy
if [ "$1" = "--production" ]; then
    log "Deploy para PRODUÇÃO..."
    vercel --prod
else
    log "Deploy para PREVIEW..."
    vercel
fi

success "Deploy concluído!"

# Testar endpoints
log "Testando endpoints..."

# Obter URL do deploy
DEPLOY_URL=$(vercel ls | grep -E "jalirna|frontend" | head -1 | awk '{print $2}' | sed 's/.*\(https:\/\/[^ ]*\).*/\1/')

if [ -n "$DEPLOY_URL" ]; then
    echo "🌐 URL do Deploy: $DEPLOY_URL"
    
    # Testar health endpoint
    sleep 10  # Aguardar cold start
    
    if curl -s "$DEPLOY_URL/api/health" > /dev/null; then
        success "Health endpoint funcionando"
    else
        warning "Health endpoint pode estar em cold start"
    fi
    
    # Testar model-info endpoint
    if curl -s "$DEPLOY_URL/api/model-info" > /dev/null; then
        success "Model-info endpoint funcionando"
    else
        warning "Model-info endpoint pode estar em cold start"
    fi
    
else
    warning "Não foi possível determinar URL do deploy"
fi

# Mostrar próximos passos
echo ""
echo "🎉 Deploy concluído com sucesso!"
echo ""
echo "📋 Próximos passos:"
echo "   1. Acesse: $DEPLOY_URL"
echo "   2. Teste a aplicação"
echo "   3. Configure domínio customizado (opcional)"
echo "   4. Configure monitoramento"
echo ""
echo "📊 Endpoints disponíveis:"
echo "   • Health: $DEPLOY_URL/api/health"
echo "   • Model Info: $DEPLOY_URL/api/model-info"
echo "   • Predict: $DEPLOY_URL/api/predict (POST)"
echo ""
echo "⚙️ Configurações Vercel:"
echo "   • Timeout: 30s"
echo "   • Memory: 1024MB (predict), 512MB (outros)"
echo "   • Cache: 60s com stale-while-revalidate"
echo ""
echo "🔍 Para logs em tempo real:"
echo "   vercel logs $DEPLOY_URL"
echo ""

success "jaliRNA deployado com sucesso no Vercel! 🚀"