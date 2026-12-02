"""Protecao HTTP de scripts/arquivos internos no router real, sem banco ou XAMPP Linux."""
import argparse
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--php',default='php');args=parser.parse_args()
with tempfile.TemporaryDirectory(prefix='hx-linux-http-') as directory:
    temp=Path(directory);app=temp/'public';sessions=temp/'sessions';sessions.mkdir()
    shutil.copytree(ROOT/'public',app,ignore=shutil.ignore_patterns('*.local.*'))
    (app/'assets/debug.sh').write_text('#!/bin/bash\necho nao-publicar-script',encoding='utf-8')
    with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    with (temp/'http.log').open('wb') as log:
        process=subprocess.Popen([args.php,'-d','session.save_path="'+str(sessions)+'"','-S',f'127.0.0.1:{port}','server/router.php'],cwd=app,stdout=log,stderr=log)
        try:
            def call(path):
                try:response=urllib.request.urlopen(f'http://127.0.0.1:{port}'+path,timeout=10)
                except urllib.error.HTTPError as error:response=error
                with response:return response.status,response.read()
            for _ in range(50):
                try:call('/');break
                except urllib.error.URLError:time.sleep(.1)
            else:raise RuntimeError('Servidor PHP de testes indisponivel.')
            checks=0
            for path in ['/assets/debug.sh','/php/config/database.php','/php/services/mail.php','/php/templates/reports/report.php','/.env','/scripts/linux/runtime.php']:
                status,body=call(path);assert status==404 and b'nao-publicar-script' not in body,(path,status)
                checks+=1;print('OK: bloqueio HTTP',path)
            status,body=call('/');assert status==200 and b'Hydroponex' in body
            checks+=1;print('OK: pagina inicial preservada')
            assert call('/php/api/auth/me.php')[0]==401
            checks+=1;print('OK: API privada exige autenticacao')
            print(checks,'verificacoes HTTP aprovadas; router real, sem instalacao Linux.')
        finally:process.terminate();process.wait(timeout=10)
