#!/usr/bin/env python3
"""
Vercel API Route - Health Check
Endpoint para verificar saúde da API no Vercel
"""

from http.server import BaseHTTPRequestHandler
import json
import sys
import os

# Adicionar path do projeto
project_root = os.path.join(os.path.dirname(__file__), '..', '..', '..')
sys.path.append(os.path.join(project_root, 'src'))

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        """Health check endpoint"""
        try:
            # Verificar se conseguimos importar as dependências
            from api.prediction_api import DRCPredictionAPI
            
            health_status = {
                'status': 'healthy',
                'message': 'jaliRNA API funcionando no Vercel',
                'version': '1.0',
                'platform': 'vercel-serverless',
                'dependencies_loaded': True
            }
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.end_headers()
            
            self.wfile.write(json.dumps(health_status).encode())
            
        except Exception as e:
            error_response = {
                'status': 'error',
                'message': f'Erro na inicialização: {str(e)}',
                'version': '1.0',
                'platform': 'vercel-serverless'
            }
            
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            
            self.wfile.write(json.dumps(error_response).encode())
    
    def do_OPTIONS(self):
        """Handle CORS preflight"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()