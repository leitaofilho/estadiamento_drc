#!/usr/bin/env python3
"""
Vercel API Route - Model Information
Endpoint para informações do modelo jaliRNA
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
        """Retorna informações detalhadas do modelo jaliRNA"""
        try:
            from api.prediction_api import DRCPredictionAPI
            
            # Informações estáticas do modelo (para evitar cold start)
            model_info = {
                'name': 'jaliRNA - DRC Multi-Task Neural Network',
                'version': '1.0',
                'accuracy': 0.87,
                'architecture': 'Multi-Task Neural Network + Hybrid System',
                'features': 13,
                'classes': 6,
                'classNames': [
                    'G1 - Normal ou alta (≥90 mL/min/1.73m²)',
                    'G2 - Levemente diminuída (60-89 mL/min/1.73m²)',
                    'G3a - Leve a moderadamente diminuída (45-59 mL/min/1.73m²)',
                    'G3b - Moderada a severamente diminuída (30-44 mL/min/1.73m²)',
                    'G4 - Severamente diminuída (15-29 mL/min/1.73m²)',
                    'G5 - Falência renal (<15 mL/min/1.73m²)'
                ],
                'description': 'Sistema híbrido neural-clínico para predição de DRC',
                'platform': 'vercel-serverless',
                'features_input': [
                    'IDADE', 'SEXO', 'COR 2', 'IMC', 'CC', 'RCQ',
                    'PAS', 'PAD', 'Fuma?', 'Realiza exercício?', 'Bebe?', 'DM', 'HAS'
                ],
                'innovations': [
                    'Multi-task learning (Creatinina + TFG + Classificação)',
                    'Enhanced Medical Preprocessing adaptativo',
                    'Sistema híbrido neural-clínico',
                    'Medical Reliability Scoring (0-100)',
                    'Focal Loss com pesos médicos',
                    'Consistency Loss para relações clínicas'
                ],
                'performance_metrics': {
                    'accuracy': '87.0%',
                    'f1_score_macro': '87.0%',
                    'auc_macro': '91.2%',
                    'kappa_cohen': '0.84',
                    'clinical_concordance': '>94%',
                    'reliability_a_plus': '77%'
                },
                'technical_specs': {
                    'parameters': 12392,
                    'hidden_layers': [256, 128, 64],
                    'dropout': 0.4,
                    'optimization': 'AdamW + ReduceLROnPlateau',
                    'inference_time': '<5ms CPU, <1ms GPU'
                }
            }
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.end_headers()
            
            response_json = json.dumps(model_info, ensure_ascii=False, indent=2)
            self.wfile.write(response_json.encode('utf-8'))
            
        except Exception as e:
            error_response = {
                'error': f'Erro ao obter informações do modelo: {str(e)}',
                'status': 500,
                'platform': 'vercel-serverless'
            }
            
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            
            self.wfile.write(json.dumps(error_response).encode('utf-8'))
    
    def do_OPTIONS(self):
        """Handle CORS preflight"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()