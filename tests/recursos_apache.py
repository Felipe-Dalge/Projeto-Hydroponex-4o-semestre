"""Apache temporário para validar recursos estáticos, subpastas e bloqueios HTTP."""
import argparse, os, shutil, socket, subprocess, tempfile, time, urllib.request, urllib.error
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--httpd',default='C:/xampp/apache/bin/httpd.exe')
parser.add_argument('--server-root',default='C:/xampp/apache')
parser.add_argument('--module-dir',help='Linux XAMPP: normalmente /opt/lampp/modules ou libexec')
args=parser.parse_args()
server_root=Path(args.server_root).resolve()
modules=Path(args.module_dir).resolve() if args.module_dir else server_root/'modules'
output=ROOT/'dist/graphic-audit';output.mkdir(parents=True,exist_ok=True)
checks=0
with tempfile.TemporaryDirectory(prefix='apache-',dir=output) as folder:
    work=Path(folder).resolve();www=work/'htdocs';www.mkdir()
    for prefix in ['hydroponex','instalacoes/hydroponex']:
        shutil.copytree(ROOT/'public',www/prefix,ignore=shutil.ignore_patterns('*.local.*'))
    with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    def quoted(p):
        value=Path(p).as_posix();assert '"' not in value and '\n' not in value
        return '"'+value+'"'
    config=work/'httpd.conf'
    lines=['ServerRoot '+quoted(server_root),'Listen 127.0.0.1:'+str(port),'ServerName localhost',
           'PidFile '+quoted(work/'httpd.pid'),'ErrorLog '+quoted(work/'error.log'),
           'DocumentRoot '+quoted(www),'TypesConfig '+quoted(server_root/'conf/mime.types')]
    for name in ['authz_core','authz_host','access_compat','mime','dir','headers','rewrite']:
        module=modules/('mod_'+name+'.so');assert module.is_file(),str(module)
        lines.append('LoadModule '+name+'_module '+quoted(module))
    lines+=['<Directory />','AllowOverride None','Require all denied','</Directory>','DirectoryIndex index.html','<Directory '+quoted(www)+'>','AllowOverride All','Require local','</Directory>']
    config.write_text('\n'.join(lines)+'\n',encoding='utf-8')
    subprocess.run([args.httpd,'-t','-f',str(config)],check=True,capture_output=True)
    with (work/'console.log').open('wb') as log:
        process=subprocess.Popen([args.httpd,'-X','-f',str(config)],stdout=log,stderr=log)
        try:
            for _ in range(100):
                try:
                    with urllib.request.urlopen('http://127.0.0.1:'+str(port)+'/hydroponex/',timeout=.5):break
                except (urllib.error.URLError,TimeoutError):time.sleep(.1)
            else:raise RuntimeError('Apache temporário não iniciou; consulte dist/graphic-audit.')
            origin='http://127.0.0.1:'+str(port)
            for prefix in ['/hydroponex/','/instalacoes/hydroponex/']:
                for resource,mime in [('assets/images/ImagemLogoSite.png','image/png'),('assets/images/ui-icons.svg','image/svg+xml'),('assets/images/favicon.svg','image/svg+xml'),('assets/vendor/chart-4.6.2.umd.min.js','javascript')]:
                    with urllib.request.urlopen(origin+prefix+resource) as response:
                        assert response.status==200 and mime in response.headers['Content-Type'],(resource,response.headers['Content-Type'])
                        assert response.read(),resource
                    checks+=1
                for resource in ['.env','php/config/config.php','php/services/report_pdf.php','php/storage/plantas.json','server/router.php']:
                    try:urllib.request.urlopen(origin+prefix+resource);raise AssertionError('Recurso privado exposto: '+resource)
                    except urllib.error.HTTPError as error:assert error.code in [403,404],resource
                    checks+=1
            env=dict(os.environ,HYDROPONEX_GRAPHICS_URL=origin)
            result=subprocess.run(['node','tests/recursos_graficos_ui.cjs'],cwd=ROOT,env=env,capture_output=True,text=True,encoding='utf-8',timeout=180)
            (output/'apache-browser.log').write_text(result.stdout+'\n'+result.stderr,encoding='utf-8')
            print(result.stdout)
            assert result.returncode==0,result.stderr
            print(str(checks)+' verificações HTTP de recursos/MIME/bloqueios Apache aprovadas. Não representa instalação completa.')
        finally:
            process.terminate()
            try:process.wait(timeout=10)
            except subprocess.TimeoutExpired:process.kill();process.wait(timeout=5)
            for file in ['error.log','console.log']:
                if (work/file).exists():shutil.copyfile(work/file,output/('apache-'+file))
