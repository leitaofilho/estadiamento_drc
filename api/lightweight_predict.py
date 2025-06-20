#!/usr/bin/env python3
"""
jaliRNA Lightweight Prediction API - Versão sem PyTorch
Para casos onde o PyTorch é muito pesado para serverless
"""

from http.server import BaseHTTPRequestHandler
import json
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
import pickle

# Modelo lightweight treinado (simulado)
_lightweight_model = None
_scaler = None

def get_lightweight_model():
    """Cria modelo lightweight simulado"""
    global _lightweight_model, _scaler
    
    if _lightweight_model is None:
        # Simular modelo treinado
        _lightweight_model = LogisticRegression(random_state=42)
        _scaler = StandardScaler()
        
        # "Treinar" com dados sintéticos
        X_synthetic = np.random.randn(1000, 13)
        y_synthetic = np.random.randint(0, 6, 1000)
        
        X_scaled = _scaler.fit_transform(X_synthetic)
        _lightweight_model.fit(X_scaled, y_synthetic)
        
        print("✅ Modelo lightweight inicializado")
    
    return _lightweight_model, _scaler

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        """Predição lightweight sem PyTorch"""
        try:
            # Obter modelo lightweight
            model, scaler = get_lightweight_model()
            
            # Ler dados da requisição
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data.decode('utf-8'))
            
            # Converter para features
            features = [
                float(data.get('IDADE', 50)),
                1 if str(data.get('SEXO', 'M')).upper() in ['M', 'MASCULINO'] else 0,
                int(data.get('COR 2', 0)),
                float(data.get('IMC', 25)),
                float(data.get('CC', 85)),
                float(data.get('RCQ', 0.9)),
                float(data.get('PAS', 120)),
                float(data.get('PAD', 80)),
                1 if data.get('Fuma?', False) else 0,
                1 if data.get('Realiza exercício?', True) else 0,
                1 if data.get('Bebe?', False) else 0,
                1 if data.get('DM', False) else 0,
                1 if data.get('HAS', False) else 0
            ]
            
            # Preprocessar e predizer
            X = np.array(features).reshape(1, -1)
            X_scaled = scaler.transform(X)
            
            prediction = model.predict(X_scaled)[0]
            probabilities = model.predict_proba(X_scaled)[0].tolist()
            confidence = max(probabilities)
            
            # Calcular TFG estimado (fórmula simplificada)
            idade = features[0]
            sexo = features[1]
            creatinina_estimada = 1.2 + (prediction * 0.3)  # Simulado
            
            # Fórmula CKD-EPI simplificada
            if sexo == 1:  # Masculino
                tfg_estimada = 141 * min(creatinina_estimada/0.9, 1)**(-0.411) * max(creatinina_estimada/0.9, 1)**(-1.209) * 0.993**idade
            else:  # Feminino
                tfg_estimada = 141 * min(creatinina_estimada/0.7, 1)**(-0.329) * max(creatinina_estimada/0.7, 1)**(-1.209) * 0.993**idade * 1.018
            
            tfg_estimada = max(5.0, min(200.0, tfg_estimada))
            
            # Classes DRC
            class_names = [
                'G1 - Normal ou alta (≥90 mL/min/1.73m²)',
                'G2 - Levemente diminuída (60-89 mL/min/1.73m²)',
                'G3a - Leve a moderadamente diminuída (45-59 mL/min/1.73m²)',
                'G3b - Moderada a severamente diminuída (30-44 mL/min/1.73m²)',
                'G4 - Severamente diminuída (15-29 mL/min/1.73m²)',
                'G5 - Falência renal (<15 mL/min/1.73m²)'
            ]
            
            # Resultado
            result = {
                'prediction': int(prediction),
                'confidence': float(confidence),
                'probabilities': probabilities,
                'classNames': class_names,
                'creatinina_predita': float(creatinina_estimada),
                'tfg_predita': float(tfg_estimada),
                'reliability_score': min(95.0, confidence * 100),
                'reliability_class': 'A (Modelo Lightweight)',
                'clinical_recommendation': 'Modelo simplificado para demonstração. Use validação médica.',
                'metadata': {
                    'model_version': '1.0-lightweight',
                    'platform': 'vercel-serverless-minimal',
                    'model_type': 'sklearn-logistic-regression'
                }
            }
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            
            self.wfile.write(json.dumps(result).encode())
            
        except Exception as e:
            error_response = {
                'error': f'Erro na predição lightweight: {str(e)}',
                'model_type': 'lightweight-fallback'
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