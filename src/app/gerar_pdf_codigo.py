from fpdf import FPDF
import os
from datetime import datetime


class CodePDF(FPDF):
    def __init__(self):
        super().__init__(orientation='P', unit='mm', format='A4')
        self.add_font('DejaVu', '', 'DejaVuSansCondensed.ttf', uni=True)
        self.add_font('DejaVu', 'B', 'DejaVuSansCondensed-Bold.ttf', uni=True)

    def header(self):
        self.set_font('DejaVu', 'B', 12)
        self.cell(0, 10, 'Código-Fonte - Calculadora de Estadiamento da DRC', 0, 1, 'C')
        self.ln(5)

    def footer(self):
        self.set_y(-15)
        self.set_font('DejaVu', '', 8)
        self.cell(0, 10, f'Página {self.page_no()}', 0, 0, 'C')


def create_source_code_pdf(app_dir, output_file):
    # Lista de arquivos a serem incluídos
    files_to_include = [
        'components/DRCForm.tsx',
        'theme/index.ts',
        'utils/clinicalValidation.ts',
        'utils/modelInference.ts',
        'utils/modelParameters.ts',
        'utils/debug.ts',
        'globals.css',
        'layout.tsx',
        'page.tsx'
    ]

    # Configuração inicial do PDF
    pdf = FPDF()
    pdf.add_page()

    # Adiciona data e hora de geração
    pdf.set_font('Arial', '', 10)
    pdf.cell(0, 10, f'Gerado em: {datetime.now().strftime("%d/%m/%Y %H:%M:%S")}', 0, 1)
    pdf.ln(5)

    # Para cada arquivo na lista
    for file_path in files_to_include:
        full_path = os.path.join(app_dir, file_path)

        try:
            # Adiciona o nome do arquivo como cabeçalho
            pdf.set_font('Arial', 'B', 12)
            pdf.cell(0, 10, f'Arquivo: {file_path}', 0, 1)
            pdf.ln(2)

            # Tenta ler o arquivo
            with open(full_path, 'r', encoding='utf-8') as file:
                content = file.read()

            # Adiciona o conteúdo do arquivo
            pdf.set_font('Courier', '', 9)

            # Divide o conteúdo em linhas e adiciona número de linha
            lines = content.split('\n')
            for i, line in enumerate(lines, 1):
                # Converte caracteres especiais para seus equivalentes ASCII
                line = line.replace('≥', '>=')
                line = line.replace('≤', '<=')
                line = line.replace('→', '->')
                line = line.replace('←', '<-')
                line = line.replace('"', '"')
                line = line.replace('"', '"')
                line = line.replace(''', "'")
                line = line.replace(''', "'")
                line = line.replace('–', '-')
                line = line.replace('—', '-')

                # Número da linha
                line_num = f"{i:4d} | "
                pdf.cell(20, 5, line_num, 0, 0)

                # Conteúdo da linha
                # Substitui tabs por espaços para melhor formatação
                line = line.replace('\t', '    ')
                pdf.multi_cell(0, 5, line)

            pdf.ln(10)

        except FileNotFoundError:
            pdf.set_text_color(255, 0, 0)
            pdf.multi_cell(0, 5, f'ARQUIVO NAO ENCONTRADO: {file_path}')
            pdf.set_text_color(0, 0, 0)
            pdf.ln(5)
        except Exception as e:
            pdf.set_text_color(255, 0, 0)
            pdf.multi_cell(0, 5, f'ERRO AO LER ARQUIVO {file_path}: {str(e)}')
            pdf.set_text_color(0, 0, 0)
            pdf.ln(5)

    # Salva o PDF
    try:
        pdf.output(output_file)
        return True
    except Exception as e:
        print(f"Erro ao salvar o PDF: {str(e)}")
        return False


if __name__ == "__main__":
    # Configurações
    APP_DIR = "./"  # Diretório dos arquivos fonte
    OUTPUT_DIR = "./docs/codigo_fonte"  # Diretório para salvar o PDF

    # Cria o diretório de saída se não existir
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    # Nome do arquivo de saída com timestamp
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_file = os.path.join(OUTPUT_DIR, f"codigo_fonte_{timestamp}.pdf")

    print(f"Gerando PDF do código-fonte...")

    if create_source_code_pdf(APP_DIR, output_file):
        print(f"PDF gerado com sucesso: {output_file}")
    else:
        print("Erro ao gerar o PDF!")