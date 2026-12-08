"""Referências exatas, PNG/SVG íntegros e proveniência das bibliotecas locais."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import hashlib,json,re,struct,zlib,xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1];PUBLIC=ROOT/'public';checks=0
def check(value,label):
    global checks
    assert value,label
    checks+=1
def exact(target):
    current=PUBLIC
    for part in target.relative_to(PUBLIC).parts:
        if part not in [p.name for p in current.iterdir()]:return False
        current=current/part
    return current.is_file()
class References(HTMLParser):
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        for name in ['src','href']:
            if a.get(name):
                url=urlsplit(a[name])
                if url.scheme or url.netloc:
                    check(tag not in ['img','script','link'],'Dependência externa essencial: '+a[name]);continue
                if not url.path:continue
                check(not url.path.startswith('/'),'Caminho incompatível com subpastas: '+a[name])
                file=PUBLIC/unquote(url.path)
                if file==PUBLIC:file=file/'index.html'
                check(exact(file),'Caminho/capitalização inválidos: '+a[name])
        if tag=='img':check('alt' in a,'Imagem sem alt');check('...' not in a,'Atributo inválido de imagem')
for file in PUBLIC.glob('*.html'):References().feed(file.read_text(encoding='utf-8'))
for file in (PUBLIC/'assets/images').iterdir():
    if file.suffix=='.svg':
        tree=ET.parse(file);check(tree.getroot().tag.endswith('svg'),'SVG inválido: '+file.name)
        check(not any(n.tag.endswith('script') for n in tree.iter()),'Script em SVG: '+file.name)
    if file.suffix=='.png':
        data=file.read_bytes();check(data[:8]==b'\x89PNG\r\n\x1a\n','Assinatura PNG inválida');pos=8;compressed=b'';ended=False
        while pos<len(data):
            size=struct.unpack('>I',data[pos:pos+4])[0];kind=data[pos+4:pos+8];payload=data[pos+8:pos+8+size];crc=struct.unpack('>I',data[pos+8+size:pos+12+size])[0]
            check(zlib.crc32(kind+payload)&0xffffffff==crc,'PNG corrompido: '+file.name)
            if kind==b'IDAT':compressed+=payload
            if kind==b'IEND':ended=True
            pos+=size+12
        check(ended and bool(zlib.decompress(compressed)),'PNG incompleto')
svg=ET.parse(PUBLIC/'assets/images/ui-icons.svg');ids={node.attrib.get('id') for node in svg.iter()}
ui=(PUBLIC/'assets/js/ui.js').read_text(encoding='utf-8')
declared=re.search(r'const iconNames=new Set\(\[([^\]]+)\]\)',ui)
check(declared is not None,'Lista explícita de ícones compartilhados encontrada')
for name in re.findall(r"'([^']+)'",declared.group(1)):
    check(name in ids,'Ícone dinâmico inexistente no sprite: '+name)
for file in PUBLIC.glob('*.html'):
    for symbol in re.findall(r'ui-icons\.svg#([^"\s]+)',file.read_text(encoding='utf-8')):check(symbol in ids,'Símbolo inexistente: '+symbol)
manifest=json.loads((PUBLIC/'assets/vendor/manifest.json').read_text(encoding='utf-8'))
for row in manifest:
    file=PUBLIC/'assets/vendor'/row['file'];data=file.read_bytes()
    check(hashlib.sha256(data).hexdigest()==row['sha256'],'Hash de biblioteca divergente: '+file.name)
    check(row['version'].encode() in data,'Versão de biblioteca divergente')
    check((file.parent/row['license_file']).is_file(),'Licença ausente')
    check(b'sourceMappingURL=' not in data,'Mapa externo não publicado')
print(str(checks)+' verificações estáticas de recursos/capitalização/integridade/licenças aprovadas.')
