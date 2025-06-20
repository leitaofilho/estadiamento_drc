# 🔄 Setup de Deploy Automático - jaliRNA

## 1. 🌐 Conectar Repositório no Vercel

### Via Dashboard Web (Mais Fácil)
1. Acesse: https://vercel.com/dashboard
2. Clique em **"New Project"**
3. Escolha **"Import Git Repository"**
4. Conecte sua conta GitHub
5. Selecione o repositório **jaliRNA**
6. Configure o projeto:

```
Framework Preset: Next.js
Root Directory: app/frontend
Build Command: npm run build
Output Directory: .next
Install Command: npm install
```

### Configuração Automática
O Vercel detectará automaticamente:
- ✅ Next.js frontend
- ✅ API routes Python em `/api`
- ✅ Configurações do `vercel.json`

## 2. 🔧 Configurar Variáveis de Ambiente

No Dashboard Vercel:
1. Vá em **Settings** → **Environment Variables**
2. Adicione:

```
PYTHONPATH = /var/task
NODE_ENV = production
```

## 3. 🚀 Deploy Automático Ativo!

Agora, toda vez que você fizer:
```bash
git push origin main
```

O Vercel automaticamente:
- ✅ Detecta mudanças
- ✅ Faz build do frontend
- ✅ Prepara API routes Python
- ✅ Faz deploy em ~2-3 minutos
- ✅ Envia notificação de sucesso/erro

## 4. 📊 Monitoramento

### Preview Deploys
- Pull requests → Deploy de preview automático
- Cada commit → URL única de teste

### Logs em Tempo Real
```bash
vercel logs --follow
```

### Dashboard
- Métricas de performance
- Error tracking
- Analytics de uso

## 5. ⚙️ Configurações Avançadas

### Branch Protection
```
Production Branch: main
Preview Branches: feature/*, develop
```

### Build Settings
```
Build Command: npm run build
Output Directory: .next
Install Command: npm ci
```

### Function Configuration
Já configurado no `vercel.json`:
- Predict API: 30s timeout, 1024MB memory
- Health/Info: 10s timeout, 512MB memory