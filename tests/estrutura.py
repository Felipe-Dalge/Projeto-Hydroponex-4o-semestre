"""Valida referencias locais dos HTMLs e preservacao dos modulos do Hydroponex."""
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote,urlsplit

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'public'
references=[]
class Resources(HTMLParser):
    def handle_starttag(self,tag,attrs):
        for name,value in attrs:
            if name in ('href','src') and value:references.append((self.file,value))

parser=Resources()
for file in PUBLIC.rglob('*.html'):
    parser.file=file;parser.feed(file.read_text(encoding='utf-8'))
checked=0
for origin,reference in references:
    url=urlsplit(reference)
    if url.scheme or url.netloc or not url.path:continue
    path=unquote(url.path)
    target=((PUBLIC/path.lstrip('/')) if path.startswith('/') else (origin.parent/path)).resolve()
    assert target.is_relative_to(PUBLIC.resolve()),(origin,reference,'fora da pasta publica')
    if target==PUBLIC.resolve():target=target/'index.html'
    assert target.is_file(),(origin,reference,'arquivo local ausente')
    checked+=1
for file in (PUBLIC/'assets/css').rglob('*.css'):
    for reference in re.findall(r'url\(\s*[\'"]?([^\'"\)\s]+)',file.read_text(encoding='utf-8')):
        url=urlsplit(reference)
        if url.scheme or url.netloc or not url.path:continue
        target=(file.parent/unquote(url.path)).resolve()
        assert target.is_relative_to(PUBLIC.resolve()) and target.is_file(),(file,reference)
        checked+=1
required=['auth/login.php','auth/cadastro.php','hortas.php','plantas.php','culturas.php',
          'reservatorios.php','estruturas.php','nutrientes.php','sensores.php','monitoramentos.php',
          'dashboard.php','equipe.php','operacional.php','tarefas.php','relatorios.php','relatorios_pdf.php']
for route in required:
    assert (PUBLIC/'php/api'/route).is_file(),('API preservada ausente',route)
retired=re.compile(r'pi_diario_campo|di[aá]rio[ _-]*de[ _-]*campo|diario[_-]?campo|diarioCampo|SIF072',re.I)
assert not (PUBLIC/'pi_diario_campo').exists(),'diretorio descontinuado voltou a ser publicado'
for directory in [PUBLIC,ROOT/'scripts',ROOT/'database']:
    for file in directory.rglob('*'):
        if file.is_file() and file.suffix.lower() in ['.html','.js','.css','.php','.json','.ps1','.sql'] and '.local.' not in file.name:
            assert not retired.search(file.read_text(encoding='utf-8-sig')),('referencia ativa ao modulo descontinuado',file)
for file in (PUBLIC/'assets/js').glob('*.js'):
    assert not re.search(r'localStorage\s*\.\s*clear\s*\(',file.read_text(encoding='utf-8')),('limpeza global de armazenamento',file)
print(f'{checked} referencias locais e {len(required)} APIs verificadas; sem modulo descontinuado ou limpeza global do armazenamento.')
