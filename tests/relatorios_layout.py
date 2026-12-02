"""Inspeciona PDFs fictícios com pdfplumber (dependência somente de testes).

Gere os arquivos com tests/relatorios_pdf.php pasta e --carga pasta.
Execute: python tests/relatorios_layout.py dist/pdf-tests
"""
import argparse
import sys
from collections import Counter
from pathlib import Path
import re
import pdfplumber
if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('pasta',type=Path)
args=parser.parse_args()
checks=0
for name in ['uma','multiplas','vazia','extensa','carga']:
    file=args.pasta/(name+'.pdf')
    if not file.is_file(): raise RuntimeError('Gere a fixture fictícia: '+str(file))
    words=[]
    with pdfplumber.open(file) as doc:
        pages=len(doc.pages)
        assert pages,'PDF sem páginas: '+name
        for page in doc.pages:
            words.append(page.extract_text() or '')
            for char in page.chars:
                assert char['x0']>=25 and char['x1']<=page.width-25,('texto fora da largura',name,char['text'])
                assert char['top']>=20 and char['bottom']<=page.height-20,('texto fora da altura',name,char['text'])
    checks+=1;print('OK:',name,'com',pages,'páginas, texto dentro da área de impressão')
    if name=='carga':
        groups=Counter(int(match) for value in words for match in re.findall(r'\bgrupo(\d+)\b',value))
        assert groups==Counter({i:3 for i in range(100)}),'Grupos ausentes/duplicados: consolidado, comparação e detalhes devem exibir todos os 100 grupos.'
        checks+=1;print('OK: os 100 grupos aparecem no consolidado, comparação e detalhes sem truncamento')
print(checks,'verificações de layout aprovadas.')
