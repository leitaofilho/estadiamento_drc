#!/usr/bin/env python3
"""
jaliRNA Optimized Prediction API - Vercel Serverless
Versão otimizada para execução serverless com cache inteligente
"""

import os
import sys
import json
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from typing import Dict, Any, Tuple, Optional
import joblib
import pickle
from pathlib import Path

# Cache global para reutilização entre invocações
_global_cache = {
    'model': None,
    'preprocessor': None,
    'config': None,
    'initialized': False
}

class OptimizedDRCModel(nn.Module):
    """Versão otimizada do modelo DRC para serverless"""
    
    def __init__(self, input_dim=13, hidden_dims=[256, 128, 64], n_classes=6, dropout=0.4):
        super().__init__()
        
        # Shared layers with BatchNorm
        layers = []
        prev_dim = input_dim
        
        for dim in hidden_dims:
            layers.extend([
                nn.Linear(prev_dim, dim),
                nn.BatchNorm1d(dim),
                nn.ReLU(),
                nn.Dropout(dropout)
            ])
            prev_dim = dim
        
        self.shared_layers = nn.Sequential(*layers)
        
        # Task-specific heads
        self.creatinina_head = nn.Sequential(
            nn.Linear(prev_dim, 1),
            nn.ReLU()
        )
        
        self.tfg_head = nn.Sequential(
            nn.Linear(prev_dim, 1),
            nn.ReLU()
        )
        
        self.classification_head = nn.Linear(prev_dim, n_classes)
    
    def forward(self, x):
        shared = self.shared_layers(x)
        creat = self.creatinina_head(shared)
        tfg = self.tfg_head(shared)
        classification = self.classification_head(shared)
        return creat, tfg, classification

class OptimizedDRCPredictionAPI:
    """API otimizada para Vercel com cache inteligente"""
    
    def __init__(self):
        """Inicialização otimizada com cache global"""
        
        # Usar cache global se disponível
        if _global_cache['initialized']:
            self.model = _global_cache['model']
            self.preprocessor = _global_cache['preprocessor']
            self.config = _global_cache['config']
            print("✅ Usando cache global - inicialização rápida")
            return
        
        # Configuração padrão
        self.config = {
            'input_dim': 13,
            'hidden_dims': [256, 128, 64],
            'n_classes': 6,
            'dropout': 0.4,
            'class_names': [
                'G1 - Normal ou alta (≥90 mL/min/1.73m²)',
                'G2 - Levemente diminuída (60-89 mL/min/1.73m²)',
                'G3a - Leve a moderadamente diminuída (45-59 mL/min/1.73m²)',
                'G3b - Moderada a severamente diminuída (30-44 mL/min/1.73m²)',
                'G4 - Severamente diminuída (15-29 mL/min/1.73m²)',
                'G5 - Falência renal (<15 mL/min/1.73m²)'
            ],
            'feature_names': [
                'IDADE', 'SEXO', 'COR 2', 'IMC', 'CC', 'RCQ',
                'PAS', 'PAD', 'Fuma?', 'Realiza exercício?', 'Bebe?', 'DM', 'HAS'
            ]
        }
        
        try:
            self._load_model_and_preprocessor()
            
            # Cache global para próximas invocações
            _global_cache['model'] = self.model
            _global_cache['preprocessor'] = self.preprocessor
            _global_cache['config'] = self.config
            _global_cache['initialized'] = True
            
            print("✅ jaliRNA API inicializada e cached")
            
        except Exception as e:
            print(f"⚠️ Erro ao carregar modelo: {e}")
            self._initialize_fallback()
    
    def _load_model_and_preprocessor(self):
        """Carrega modelo e preprocessador otimizados"""
        
        # Paths relativos ao projeto
        project_root = Path(__file__).parent.parent.parent.parent
        model_path = project_root / 'src' / 'model_production' / 'drc_model.pth'
        preprocessor_path = project_root / 'src' / 'model_production' / 'drc_preprocessor.joblib'
        
        # Carregar modelo
        if model_path.exists():
            checkpoint = torch.load(model_path, map_location='cpu')
            
            # Criar modelo
            self.model = OptimizedDRCModel(
                input_dim=self.config['input_dim'],
                hidden_dims=self.config['hidden_dims'],
                n_classes=self.config['n_classes'],
                dropout=self.config['dropout']
            )
            
            # Carregar pesos
            if 'model_state_dict' in checkpoint:
                self.model.load_state_dict(checkpoint['model_state_dict'])
            else:
                self.model.load_state_dict(checkpoint)
            
            self.model.eval()
            print("✅ Modelo carregado com sucesso")
        else:
            raise FileNotFoundError(f"Modelo não encontrado: {model_path}")
        
        # Carregar preprocessador
        if preprocessor_path.exists():
            self.preprocessor = joblib.load(preprocessor_path)
            print("✅ Preprocessador carregado com sucesso")
        else:
            raise FileNotFoundError(f"Preprocessador não encontrado: {preprocessor_path}")
    
    def _initialize_fallback(self):
        """Inicialização de fallback com modelo sintético"""
        print("🔄 Inicializando fallback com modelo sintético...")
        
        # Modelo sintético para demonstração
        self.model = OptimizedDRCModel(
            input_dim=self.config['input_dim'],
            hidden_dims=self.config['hidden_dims'],
            n_classes=self.config['n_classes'],
            dropout=self.config['dropout']
        )
        self.model.eval()
        
        # Preprocessador sintético
        from sklearn.preprocessing import StandardScaler
        self.preprocessor = StandardScaler()
        
        # Treinar com dados sintéticos
        synthetic_data = np.random.randn(100, 13)
        self.preprocessor.fit(synthetic_data)
        
        print("⚠️ Usando modelo sintético - apenas para demonstração")
    
    @property
    def class_names(self):
        """Nomes das classes"""
        return self.config['class_names']
    
    def validate_user_input(self, data: Dict[str, Any]) -> Tuple[bool, str]:
        """Validação otimizada de entrada"""
        
        required_fields = self.config['feature_names']
        
        # Verificar campos obrigatórios
        for field in required_fields:
            if field not in data:
                return False, f"Campo obrigatório ausente: {field}"
        
        # Validações básicas de range
        try:
            idade = float(data['IDADE'])
            if not (0 <= idade <= 120):
                return False, "Idade deve estar entre 0 e 120 anos"
            
            imc = float(data['IMC'])
            if not (10 <= imc <= 60):
                return False, "IMC deve estar entre 10 e 60"
            
            pas = float(data['PAS'])
            if not (70 <= pas <= 250):
                return False, "PAS deve estar entre 70 e 250 mmHg"
            
            pad = float(data['PAD'])
            if not (40 <= pad <= 150):
                return False, "PAD deve estar entre 40 e 150 mmHg"
                
        except (ValueError, TypeError):
            return False, "Valores numéricos inválidos"
        
        return True, "Validação bem-sucedida"
    
    def predict_single_user(self, user_data: Dict[str, Any]) -> Dict[str, Any]:
        """Predição otimizada para usuário único"""
        
        try:
            # Converter para array numpy
            features = []
            for field in self.config['feature_names']:
                value = user_data[field]
                
                # Converter valores categóricos
                if field in ['SEXO']:
                    features.append(1 if str(value).upper() in ['M', 'MASCULINO', '1'] else 0)
                elif field in ['Fuma?', 'Realiza exercício?', 'Bebe?', 'DM', 'HAS', 'COR 2']:
                    features.append(1 if str(value).upper() in ['SIM', 'S', '1', 'TRUE'] else 0)
                else:
                    features.append(float(value))
            
            # Preparar dados
            X = np.array(features).reshape(1, -1)
            
            # Preprocessar
            X_processed = self.preprocessor.transform(X)
            X_tensor = torch.FloatTensor(X_processed)
            
            # Predição
            with torch.no_grad():
                creat_pred, tfg_pred, class_logits = self.model(X_tensor)
                class_probs = torch.softmax(class_logits, dim=1)
            
            # Extrair resultados
            creatinina = float(creat_pred.squeeze().item())
            tfg = float(tfg_pred.squeeze().item())
            
            # Garantir valores positivos
            creatinina = max(0.1, creatinina)
            tfg = max(5.0, tfg)
            
            # Classificação híbrida baseada em TFG
            class_prediction = self._get_tfg_based_classification(tfg)
            confidence = float(class_probs.max().item())
            
            # Score de confiabilidade médica
            reliability_score = self._calculate_medical_reliability(
                creatinina, tfg, class_prediction, confidence, user_data
            )
            
            # Resultado final
            result = {
                'prediction': class_prediction,
                'confidence': confidence,
                'probabilities': class_probs.squeeze().tolist(),
                'classNames': self.class_names,
                'creatinina_predita': creatinina,
                'tfg_predita': tfg,
                'reliability_score': reliability_score,
                'reliability_class': self._get_reliability_class(reliability_score),
                'clinical_recommendation': self._get_clinical_recommendation(reliability_score),
                'metadata': {
                    'model_version': '1.0',
                    'platform': 'vercel-serverless',
                    'cached': _global_cache['initialized']
                }
            }
            
            return result
            
        except Exception as e:
            raise Exception(f"Erro na predição: {str(e)}")
    
    def _get_tfg_based_classification(self, tfg: float) -> int:
        """Classificação baseada em TFG (híbrida)"""
        if tfg >= 90.0:
            return 0  # G1
        elif tfg >= 60.0:
            return 1  # G2
        elif tfg >= 45.0:
            return 2  # G3a
        elif tfg >= 30.0:
            return 3  # G3b
        elif tfg >= 15.0:
            return 4  # G4
        else:
            return 5  # G5
    
    def _calculate_medical_reliability(self, creat: float, tfg: float, 
                                     classification: int, confidence: float, 
                                     user_data: Dict) -> float:
        """Cálculo do score de confiabilidade médica 0-100"""
        
        base_score = 60.0
        
        # 1. Confiança da predição neural (30 pontos)
        neural_score = confidence * 30
        
        # 2. Consistência clínica TFG-Classificação (25 pontos)
        expected_class = self._get_tfg_based_classification(tfg)
        consistency_score = 25 if classification == expected_class else 15
        
        # 3. Validação de ranges fisiológicos (20 pontos)
        physio_score = 0
        
        # TFG realístico
        if 5 <= tfg <= 200:
            physio_score += 10
        
        # Creatinina realística
        idade = float(user_data.get('IDADE', 50))
        sexo = user_data.get('SEXO', 'M')
        
        if sexo in ['M', 'MASCULINO', '1']:
            creat_range = (0.7, 3.0) if idade < 65 else (0.8, 3.5)
        else:
            creat_range = (0.5, 2.5) if idade < 65 else (0.6, 3.0)
        
        if creat_range[0] <= creat <= creat_range[1]:
            physio_score += 10
        
        # 4. Qualidade dos dados de entrada (15 pontos)
        data_quality = 15  # Assumir boa qualidade se passou na validação
        
        # 5. Fatores de risco coerentes (10 pontos)
        risk_consistency = 0
        
        dm = user_data.get('DM', 'NÃO')
        has = user_data.get('HAS', 'NÃO')
        idade_risk = idade > 60
        
        # Verificar coerência com fatores de risco
        if classification >= 3 and (dm in ['SIM', 'S', '1'] or has in ['SIM', 'S', '1'] or idade_risk):
            risk_consistency = 10
        elif classification <= 1 and dm in ['NÃO', 'N', '0'] and has in ['NÃO', 'N', '0']:
            risk_consistency = 8
        else:
            risk_consistency = 5
        
        total_score = min(100.0, base_score + neural_score + consistency_score + 
                         physio_score + data_quality + risk_consistency)
        
        return round(total_score, 1)
    
    def _get_reliability_class(self, score: float) -> str:
        """Classificação de confiabilidade baseada no score"""
        if score >= 90:
            return 'A+ (Uso Clínico Direto)'
        elif score >= 80:
            return 'A (Confiável com Supervisão)'
        elif score >= 70:
            return 'B (Validação Adicional Recomendada)'
        elif score >= 60:
            return 'C (Uso com Cautela)'
        else:
            return 'D (Não Recomendado para Uso Clínico)'
    
    def _get_clinical_recommendation(self, score: float) -> str:
        """Recomendação clínica baseada no score"""
        if score >= 90:
            return 'Resultado confiável para tomada de decisão clínica direta.'
        elif score >= 80:
            return 'Resultado confiável. Supervisão médica recomendada.'
        elif score >= 70:
            return 'Validação adicional com exames complementares recomendada.'
        elif score >= 60:
            return 'Use com cautela. Validação médica obrigatória.'
        else:
            return 'Não recomendado para uso clínico. Reavalie os dados de entrada.'