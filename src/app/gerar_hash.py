import hashlib
import os
from datetime import datetime


def calculate_file_hash(file_path):
    """Calcula o hash SHA-256 de um arquivo"""
    try:
        sha256_hash = hashlib.sha256()
        with open(file_path, 'rb') as file:
            # Lê o arquivo em blocos para lidar com arquivos grandes
            for byte_block in iter(lambda: file.read(4096), b""):
                sha256_hash.update(byte_block)
        return sha256_hash.hexdigest()
    except Exception as e:
        print(f"Erro ao calcular hash do arquivo {file_path}: {str(e)}")
        return None


def generate_program_hash(app_dir):
    """Gera hash dos arquivos principais do programa"""
    # Lista de extensões relevantes
    extensions = ['.tsx', '.ts', '.css']

    # Dicionário para armazenar os hashes
    file_hashes = {}

    # Verifica se o diretório existe
    if not os.path.exists(app_dir):
        raise FileNotFoundError(f"Diretório {app_dir} não encontrado!")

    print("\nProcessando arquivos:")
    # Percorre o diretório e subdiretórios
    for root, _, files in os.walk(app_dir):
        for file in files:
            if any(file.endswith(ext) for ext in extensions):
                file_path = os.path.join(root, file)
                print(f"Calculando hash de: {file_path}")

                # Calcula o hash do arquivo
                file_hash = calculate_file_hash(file_path)
                if file_hash:
                    # Armazena o caminho relativo e o hash
                    rel_path = os.path.relpath(file_path, app_dir)
                    file_hashes[rel_path] = file_hash
                    print(f"Hash calculado: {file_hash}")

    if not file_hashes:
        raise ValueError("Nenhum arquivo válido encontrado para gerar hash!")

    return file_hashes


def save_hash_report(hashes, output_dir):
    """Salva o relatório de hashes em um arquivo"""
    # Cria o diretório de documentação se não existir
    os.makedirs(output_dir, exist_ok=True)

    # Nome do arquivo com data atual
    date_str = datetime.now().strftime('%Y%m%d_%H%M%S')
    output_file = os.path.join(output_dir, f'hash_registro_software_{date_str}.txt')

    # Calcula o hash geral de todos os arquivos combinados
    combined_hash = hashlib.sha256()
    for file_path in sorted(hashes.keys()):
        combined_hash.update(hashes[file_path].encode())

    # Salva o relatório
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write("=== Relatório de Hash para Registro de Software ===\n")
        f.write(f"Data de geração: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}\n")
        f.write("Algoritmo utilizado: SHA-256\n\n")

        f.write("Hash geral do programa (combinação de todos os arquivos):\n")
        f.write(f"{combined_hash.hexdigest()}\n\n")

        f.write("Hash individual dos arquivos:\n")
        for file_path, file_hash in sorted(hashes.items()):
            f.write(f"{file_path}: {file_hash}\n")

    return output_file


if __name__ == "__main__":
    # Diretório do seu programa
    APP_DIR = os.path.abspath("./")

    # Diretório para salvar o relatório
    OUTPUT_DIR = os.path.abspath("./docs/registro_software")

    try:
        print(f"\nDiretório do programa: {APP_DIR}")
        print(f"Diretório de saída: {OUTPUT_DIR}")

        print("\nGerando hashes dos arquivos...")
        hashes = generate_program_hash(APP_DIR)

        print("\nSalvando relatório...")
        output_file = save_hash_report(hashes, OUTPUT_DIR)

        print(f"\nRelatório gerado com sucesso em: {output_file}")
        print("\nPara o registro de software, use o hash geral do programa que está no início do relatório.")

    except Exception as e:
        print(f"\nERRO: {str(e)}")
        print("\nVerifique se:")
        print("1. O caminho do diretório 'src/app' está correto")
        print("2. Você tem permissão para ler os arquivos")
        print("3. Você tem permissão para criar o diretório de saída")