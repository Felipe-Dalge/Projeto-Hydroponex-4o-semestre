"""Bash -n e testes de funções com fixtures; não simulam uma instalação XAMPP bem-sucedida."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[1]
if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--bash',default=shutil.which('bash'))
args=parser.parse_args()
if not args.bash:parser.error('Informe --bash; WSL/XAMPP Linux não são instalados por esta suíte.')
checks=0
def ok(condition,label):
    global checks
    assert condition,label
    checks+=1;print('OK:',label,flush=True)
def bash(*command,cwd=ROOT):
    return subprocess.run([args.bash,*map(str,command)],cwd=cwd,capture_output=True,text=True,encoding='utf-8',timeout=20)
scripts=[*ROOT.glob('*.sh'),*(ROOT/'scripts/linux').glob('*.sh')]
for script in scripts:
    ok(bash('-n',script.as_posix()).returncode==0,'bash -n: '+script.name)
    ok(b'\r' not in script.read_bytes(),'LF: '+script.name)
with tempfile.TemporaryDirectory(prefix='hx-linux-shell-') as temp:
    for name in ['INSTALAR_HYDROPONEX.sh','ATUALIZAR_HYDROPONEX.sh','DIAGNOSTICAR_HYDROPONEX.sh']:
        p=bash((ROOT/name).as_posix(),'--help',cwd=temp)
        ok(p.returncode==0 and 'XAMPP' in p.stdout,'ajuda independente do diretório atual: '+name)
    common=(ROOT/'scripts/linux/common.sh').as_posix()
    code='source "$1"; uname(){ if [[ $1 == -s ]]; then echo Linux; else echo x86_64; fi; }; HX_XAMPP=$2; hx_setup'
    p=bash('-c',code,'fixture',common,str(Path(temp)/'xampp-ausente'))
    ok(p.returncode!=0 and 'XAMPP não encontrado' in p.stderr,'XAMPP ausente interrompe com instruções (fixture Linux)')
    p=bash('-c','source "$1"; HX_XAMPP=$2; hx_binary bin/php','fixture',common,temp)
    ok(p.returncode!=0,'executável XAMPP ausente não usa PHP do sistema')
    for port,expected in [('1',True),('3306',True),('65535',True),('0',False),('65536',False),('-1',False),('1;echo segredo',False),('3e3',False)]:
        p=bash('-c','source "$1"; hx_port_number "$2"','fixture',common,port)
        ok((p.returncode==0)==expected,'validação de porta: '+port)
    for options in [['--desconhecido'],['--xampp-path'],['--maintenance-seconds','0'],['--demo']]:
        p=bash('-c','source "$1"; shift; HX_MODE=update; hx_parse "$@"','fixture',common,*options)
        ok(p.returncode!=0,'argumentos inválidos recusados: '+' '.join(options))
    for exe,kind,expected in [('/opt/lampp/sbin/mysqld','database',True),('/usr/sbin/mysqld','database',False),('/usr/sbin/apache2','apache',False),('/opt/lampp/bin/httpd','apache',True)]:
        code='source "$1"; HX_XAMPP=/opt/lampp; HX_MODE=diagnose; fixture_exe=$2; hx_root(){ if [[ $1 == ss ]]; then printf \'LISTEN users:(("fixture",pid=123,fd=1))\\n\'; else printf "%s\\n" "$fixture_exe"; fi; }; hx_check_port 3306 "$3"'
        p=bash('-c',code,'fixture',common,exe,kind)
        ok((p.returncode==0)==expected,'identificação de processo por porta (fixture): '+exe)
    code='source "$1"; HX_BUILD=$2; HX_XAMPP=/opt/lampp; HX_MODE=install; count=0; fixture_action=; hx_check_port(){ count=$((count+1)); (( count>1 )); }; hx_root(){ fixture_action=$2; }; hx_service apache 80 startapache; [[ $fixture_action == startapache && $count == 2 ]]'
    ok(bash('-c',code,'fixture',common,temp).returncode==0,'serviço parado inicia somente Apache (fixture)')
    code='source "$1"; HX_BUILD=$2; HX_MODE=diagnose; hx_check_port(){ return 1; }; hx_root(){ touch "$HX_BUILD/nao-pode-iniciar"; }; hx_service database 3306 startmysql'
    p=bash('-c',code,'fixture',common,temp)
    ok(p.returncode!=0 and not (Path(temp)/'nao-pode-iniciar').exists(),'diagnóstico não inicia MariaDB parado (fixture)')
    if os.name=='nt':
        p=bash((ROOT/'ATUALIZAR_HYDROPONEX.sh').as_posix(),'--yes',cwd=temp)
        ok(p.returncode!=0 and 'exige Linux' in p.stderr,'Windows recusado antes de qualquer operação administrativa')
shellcheck=shutil.which('shellcheck')
if shellcheck:
    p=subprocess.run([shellcheck,'-x',*map(str,scripts)],cwd=ROOT,capture_output=True,text=True)
    ok(p.returncode==0,'ShellCheck')
else:print('SKIP: ShellCheck indisponível; não declarado aprovado.')
print(checks,'verificações Bash/fixtures aprovadas. XAMPP/Linux real não executado por esta suíte.')
