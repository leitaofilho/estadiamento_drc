import json
import numpy as np


def analyze_model_weights(weights):
    """
    Analisa os pesos do modelo e gera uma estrutura esquemática com detalhes
    sobre os tamanhos das matrizes e vetores.

    :param weights: Dicionário com os pesos do modelo.
    :return: Estrutura do modelo detalhada em formato de dicionário.
    """
    structure = {}

    for param_name, param_value in weights.items():
        parts = param_name.split(".")
        layer_name = parts[0]
        param_type = parts[1]

        # Determina as dimensões dos parâmetros
        if isinstance(param_value, np.ndarray):  # Para matrizes ou vetores
            size = param_value.shape
        elif isinstance(param_value, list):  # Para listas aninhadas
            if isinstance(param_value[0], list):
                size = (len(param_value), len(param_value[0]))
            else:
                size = (len(param_value),)
        else:
            size = None  # Caso o valor não seja esperado

        # Inicializa a camada se não existir
        if layer_name not in structure:
            structure[layer_name] = {
                "type": "residual_block" if "res" in layer_name else "layer",
                "parameters": {}
            }

        # Adiciona os detalhes do parâmetro
        structure[layer_name]["parameters"][param_type] = {
            "type": "weight_matrix" if param_type == "weight" else "bias_vector",
            "size": size
        }

    return structure


# Carrega os pesos do modelo (exemplo fictício ou carregado de arquivo)
# Substitua "weights_file" com o caminho para o arquivo de pesos (se aplicável)
def load_weights_from_file(weights_file):
    """
    Carrega os pesos do modelo de um arquivo JSON, simulando pesos reais.
    """
    with open(weights_file, "r") as f:
        weights = json.load(f)
    # Converte listas para arrays NumPy para facilitar a manipulação
    for key in weights:
        weights[key] = np.array(weights[key])
    return weights


# Exemplo programático para análise de pesos
if __name__ == "__main__":
    # Suponha que você carregue os pesos de um arquivo JSON
    # Exemplo: 'weights.json' contém os pesos reais
    weights_file = "model_parameters.json"  # Nome do arquivo com os pesos
    weights = load_weights_from_file(weights_file)

    # Analisa a estrutura dos pesos
    model_structure = analyze_model_weights(weights)

    # Salva a estrutura em um arquivo JSON
    output_file = "model_structure_with_sizes.json"
    with open(output_file, "w") as f:
        json.dump(model_structure, f, indent=4)

    print(f"Estrutura do modelo salva em '{output_file}'.")