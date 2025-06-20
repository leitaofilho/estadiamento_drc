#!/usr/bin/env python3
"""
Vercel API Route - DRC Prediction
Endpoint principal para predições no Vercel (Serverless)
"""

from http.server import BaseHTTPRequestHandler
import json
import sys
import os
import io

# Adicionar path do projeto para Vercel
project_root = os.path.join(os.path.dirname(__file__), '..', '..', '..')
sys.path.insert(0, os.path.join(project_root, 'src'))
sys.path.insert(0, '/var/task')  # Vercel specific path

# Cache global para o modelo (reutilização entre invocações)
_cached_api = None

def get_or_create_api():
    """Singleton pattern para cache do modelo"""
    global _cached_api
    if _cached_api is None:
        try:
            # Tentar importar API otimizada primeiro
            try:
                from optimized_prediction_api import OptimizedDRCPredictionAPI
                _cached_api = OptimizedDRCPredictionAPI()
                print("✅ jaliRNA API otimizada inicializada e cached")
            except ImportError:
                # Fallback para API original
                from api.prediction_api import DRCPredictionAPI
                _cached_api = DRCPredictionAPI()
                print("✅ jaliRNA API padrão inicializada e cached")
        except Exception as e:
            print(f"❌ Erro ao inicializar API: {e}")
            print(f"Traceback: {e.__class__.__name__}: {str(e)}")
            _cached_api = None
    return _cached_api

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        """Endpoint principal de predição"""
        try:
            # Obter API (cached)
            drc_api = get_or_create_api()
            if drc_api is None:
                self.send_error_response(500, 'API não inicializada')
                return
            
            # Ler dados da requisição
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                data = json.loads(post_data.decode('utf-8'))
            except json.JSONDecodeError:
                self.send_error_response(400, 'JSON inválido')
                return
            
            if not data:
                self.send_error_response(400, 'Dados não fornecidos')
                return
            
            print(f"📥 Recebendo requisição: {data}")
            
            # Validar entrada
            is_valid, validation_message = drc_api.validate_user_input(data)
            if not is_valid:
                print(f"❌ Validação falhou: {validation_message}")
                self.send_error_response(400, validation_message)
                return
            
            # Fazer predição
            result = drc_api.predict_single_user(data)
            
            print(f"✅ Predição realizada: {result['classNames'][result['prediction']]}")
            
            # Enviar resposta de sucesso
            self.send_success_response(result)
            
        except Exception as e:
            print(f"❌ Erro na predição: {e}")
            self.send_error_response(500, str(e))
    
    def do_OPTIONS(self):
        """Handle CORS preflight"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
    
    def send_success_response(self, data):
        """Enviar resposta de sucesso"""
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        
        response_json = json.dumps(data, ensure_ascii=False, indent=2)
        self.wfile.write(response_json.encode('utf-8'))
    
    def send_error_response(self, status_code, message):
        """Enviar resposta de erro"""
        error_data = {
            'error': message,
            'status': status_code,
            'platform': 'vercel-serverless'
        }
        
        self.send_response(status_code)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        
        self.wfile.write(json.dumps(error_data).encode('utf-8'))