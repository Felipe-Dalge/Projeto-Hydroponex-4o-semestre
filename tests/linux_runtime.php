<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit;
define('HYDROPONEX_LINUX_LIBRARY',true);
require_once __DIR__.'/../scripts/linux/runtime.php';
require_once __DIR__.'/../public/php/services/mail.php';
$testRoot=sys_get_temp_dir().'/hx-linux-unit-'.bin2hex(random_bytes(8));mkdir($testRoot,0700);
$checks=0;$skips=0;
function lx_check(bool $value,string $label): void {global $checks;if(!$value)throw new RuntimeException($label);$checks++;echo "OK: $label\n";}
function lx_reject(callable $fn,string $label): void {try{$fn();throw new LogicException('Entrada aceita: '.$label);}catch(RuntimeException|JsonException $e){lx_check(true,$label);}}
function lx_clean(string $path): void {foreach(new DirectoryIterator($path) as $f){if($f->isDot())continue;if($f->isDir()&&!$f->isLink())lx_clean($f->getPathname());else{chmod($f->getPathname(),0600);unlink($f->getPathname());}}rmdir($path);}
try {
    foreach(['lampp/htdocs','lampp/etc/extra','lampp/hydroponex-private','project/public','project/database/mariadb/migrations','build'] as $dir)mkdir($testRoot.'/'.$dir,0750,true);
    $project=linux_path($testRoot.'/project');$xampp=linux_path($testRoot.'/lampp');$job=$testRoot.'/build/job.json';
    linux_write($project.'/public/version.json','{"application":"Hydroponex","version":"1.7.1","schema":"1.7.0"}');
    linux_write($project.'/database/mariadb/migrations/manifest.json','{"target":"1.7.0"}');
    linux_write($project.'/public/index.html','Hydroponex');linux_write($project.'/public/.htaccess',"Options -Indexes\n");linux_write($project.'/composer.lock','lock fixture');
    linux_run(['runtime','job',$job,$xampp,$project,'8080','3306','install','0','','42']);$j=linux_job($job);
    lx_check($j['schema']==='1.7.0'&&$j['target']===$xampp.'/htdocs/hydroponex','caminhos e esquema derivados do pacote real');
    lx_reject(fn()=>linux_run(['runtime','log-path',$project.'/public/diagnostic.log',$xampp,$project]),'diagnóstico não pode salvar log na origem pública');
    linux_write($testRoot.'/existente.log','preservar');
    lx_reject(fn()=>linux_run(['runtime','log-path',$testRoot.'/existente.log',$xampp,$project]),'diagnóstico não sobrescreve arquivos existentes');
    lx_check(file_get_contents($testRoot.'/existente.log')==='preservar','log recusado preserva conteúdo original');
    lx_check(!linux_publishable('vendor/autoload.php')&&!linux_publishable('.git/config')&&!linux_publishable('assets/setup.sh')&&linux_publishable('assets/js/relatorios.js'),'dependências privadas, scripts e metadados não são publicados');
    lx_check(linux_settings($j)===null,'configuração ausente não inventa credenciais');
    $settings=['HYDROPONEX_DB_HOST'=>'127.0.0.1','HYDROPONEX_DB_PORT'=>'3306','HYDROPONEX_DB_NAME'=>'hydroponex','HYDROPONEX_DB_USER'=>'hydroponex_app',
        'HYDROPONEX_DB_PASSWORD'=>bin2hex(random_bytes(16)),'HYDROPONEX_AUTH_KEY'=>bin2hex(random_bytes(32)),'demo'=>false];
    $config=$j['private'].'/config.local.json';linux_write($config,json_encode($settings));
    lx_check(linux_settings($j)===$settings,'chave e credenciais existentes preservadas');
    $before=hash_file('sha256',$config);$invalid=$j;$invalid['db_port']='13306';
    lx_reject(fn()=>linux_settings($invalid),'porta divergente bloqueada sem reconfigurar servidor');
    lx_check(hash_file('sha256',$config)===$before,'recusa não modifica configuração privada');
    $bad=$settings;$bad['HYDROPONEX_AUTH_KEY']='invalid';linux_write($config,json_encode($bad));
    lx_reject(fn()=>linux_settings($j),'chave inválida não é regenerada');linux_write($config,json_encode($settings));
    $bad=$j;$bad['target']=$xampp.'/htdocs/outro-projeto';linux_write($job,json_encode($bad));
    lx_reject(fn()=>linux_job($job),'publicação em outra aplicação bloqueada');linux_write($job,json_encode($j));
    lx_check(linux_included("Include etc/extra/hydroponex.conf\n",$xampp.'/etc/extra/hydroponex.conf',$xampp),'include relativo reconhecido');
    lx_check(linux_included('Include "/opt/lampp/etc/extra/hydroponex.conf"','/opt/lampp/etc/extra/hydroponex.conf','/opt/lampp'),'include absoluto Linux reconhecido');
    lx_check(linux_included("IncludeOptional etc/extra/*.conf\n",$xampp.'/etc/extra/hydroponex.conf',$xampp),'include curinga evita diretiva duplicada');
    lx_check(!linux_included("# Include etc/extra/hydroponex.conf\n",$xampp.'/etc/extra/hydroponex.conf',$xampp),'include comentado não produz falso positivo');
    $apache=linux_apache_body($j);
    lx_check(str_contains($apache,'Require local')&&!str_contains($apache,'Require all granted'),'aplicação restrita ao computador local');
    lx_check(str_contains($apache,'php_admin_value session.save_path')&&str_contains($apache,$j['private'].'/tmp'),'sessões e temporários privados por aplicação');
    $source=$project.'/public';$target=$j['target'];linux_tree($source,$target,null,true);
    lx_check(is_file($target.'/.htaccess')&&file_get_contents($target.'/index.html')==='Hydroponex','publicação conserva arquivos ocultos e conteúdos');
    linux_write($source.'/secrets.local.php','privado');linux_write($source.'/.env','privado');linux_write($source.'/backup.sql','privado');
    $filtered=$testRoot.'/filtered';linux_tree($source,$filtered,null,true);
    lx_check(!file_exists($filtered.'/.env')&&!file_exists($filtered.'/backup.sql')&&!file_exists($filtered.'/secrets.local.php'),'segredos e dumps não são publicados');
    foreach(['secrets.local.php','.env','backup.sql'] as $f)unlink($source.'/'.$f);
    $manifest=linux_manifest($target);lx_check($manifest['index.html']===hash('sha256','Hydroponex'),'manifesto SHA-256 verificável');
    linux_write($target.'/index.html','modificado');lx_check($manifest!==linux_manifest($target),'backup alterado detectável por checksum');linux_write($target.'/index.html','Hydroponex');
    $runtime=$j['private'].'/runtime-fixture';mkdir($runtime.'/vendor',0750,true);linux_write($runtime.'/vendor/autoload.php','<?php');linux_write($runtime.'/composer.lock','lock fixture');
    $settings['HYDROPONEX_PDF_AUTOLOAD']=$runtime.'/vendor/autoload.php';linux_write($config,json_encode($settings));
    linux_write($xampp.'/etc/extra/hydroponex.conf',$apache);linux_write($xampp.'/etc/httpd.conf',"Include etc/extra/hydroponex.conf\n");$j['migrations']=[];
    lx_check(linux_current($j),'mesma versão sem migração reconhecida');
    linux_write($target.'/obsoleto.html','antigo');lx_check(!linux_current($j),'arquivos obsoletos exigem publicação completa');unlink($target.'/obsoleto.html');
    $missing=$j;$missing['migrations']=[['file'=>'pending.sql']];lx_check(!linux_current($missing),'migração pendente impede falso estado atualizado');
    unlink($runtime.'/vendor/autoload.php');lx_check(!linux_current($j),'dependência ausente exige preparação');linux_write($runtime.'/vendor/autoload.php','<?php');
    $j['work']=$j['private'].'/update-unit';mkdir($j['work'],0700);mkdir($j['work'].'/apache-before',0700);
    linux_write($j['work'].'/apache-before/httpd.conf','config anterior');linux_write($j['work'].'/apache-before/no-dedicated','1');linux_restore_apache($j);
    lx_check(file_get_contents($xampp.'/etc/httpd.conf')==='config anterior'&&!is_file($xampp.'/etc/extra/hydroponex.conf'),'configuração Apache restaurada após falha');
    $j['nonce']=bin2hex(random_bytes(32));linux_save($job,$j);
    linux_write($j['work'].'/health.json','{"success":true,"nonce":"invalido","pdo_mysql":true,"native":true,"pdf":true}');
    lx_reject(fn()=>linux_run(['runtime','verify',$job]),'HTTP 200 com prova inválida rejeitado');
    linux_write($j['work'].'/health.json','<?php echo "nao executado";');
    lx_reject(fn()=>linux_run(['runtime','verify',$job]),'PHP servido como texto não comprova execução');
    linux_write($j['work'].'/health.json',json_encode(['success'=>true,'nonce'=>$j['nonce'],'pdo_mysql'=>true,'native'=>true,'pdf'=>false]));
    lx_reject(fn()=>linux_run(['runtime','verify',$job]),'falha PDF impede confirmação de instalação');
    linux_write($j['work'].'/health.json',json_encode(['success'=>true,'nonce'=>$j['nonce'],'pdo_mysql'=>true,'native'=>true,'pdf'=>true,'private_runtime'=>false,'xampp_php'=>true]));
    lx_reject(fn()=>linux_run(['runtime','verify',$job]),'temporários/sessões globais impedem confirmação');
    linux_write($j['work'].'/health.json',json_encode(['success'=>true,'nonce'=>$j['nonce'],'pdo_mysql'=>true,'native'=>true,'pdf'=>true,'private_runtime'=>true,'xampp_php'=>false]));
    lx_reject(fn()=>linux_run(['runtime','verify',$job]),'PHP fora do XAMPP impede confirmação');
    $probe=$testRoot.'/probe.php';linux_write($probe,linux_probe_source($j,$runtime.'/vendor/autoload.php'));
    $p=proc_open([PHP_BINARY,'-l',$probe],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);fclose($pipes[0]);stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);
    lx_check(proc_close($p)===0,'código PHP temporário gerado possui sintaxe válida');
    $p=proc_open([PHP_BINARY,$probe],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);fclose($pipes[0]);$out=stream_get_contents($pipes[1]);fclose($pipes[1]);$err=stream_get_contents($pipes[2]);fclose($pipes[2]);
    lx_check(proc_close($p)===0&&$out===''&&$err==='','verificação temporária recusa acesso sem token antes de carregar dados');
    $p=proc_open([PHP_BINARY,'-n',__DIR__.'/../scripts/linux/runtime.php','requirements'],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);fclose($pipes[0]);$out=stream_get_contents($pipes[1]);fclose($pipes[1]);$err=stream_get_contents($pipes[2]);fclose($pipes[2]);
    lx_check(proc_close($p)!==0&&str_contains($err,'Extensões ausentes'),'PHP sem extensões recusa instalação de forma controlada');
    ob_start();try{lx_reject(fn()=>linux_run(['runtime','get',$job,'password']),'saída pública não permite consultar senha');$text=ob_get_contents();}finally{ob_end_clean();}
    lx_check(!str_contains($text,$settings['HYDROPONEX_DB_PASSWORD']),'credenciais não expostas em mensagens');
    $fake=$testRoot.'/delegate.php';linux_write($fake,'<?php $v=json_decode(stream_get_contents(STDIN),true);echo json_encode(["success"=>false,"message"=>$v["password"]]);exit(1);');
    try{linux_delegate($fake,['password'=>$settings['HYDROPONEX_DB_PASSWORD']]);throw new LogicException('Falha aceita.');}
    catch(RuntimeException $e){lx_check(!str_contains($e->getMessage(),$settings['HYDROPONEX_DB_PASSWORD']),'falha de importação/migração não reproduz segredos do componente');}
    putenv('HYDROPONEX_SMTP_HOST=ambiente.example.test');
    lx_check(mail_setting('HYDROPONEX_SMTP_HOST')==='ambiente.example.test','configuração SMTP por ambiente preservada');
    $GLOBALS['hydroponex_private_settings']=['HYDROPONEX_SMTP_HOST'=>'privado.example.test'];
    lx_check(mail_setting('HYDROPONEX_SMTP_HOST')==='privado.example.test','SMTP privado utilizado quando configurado');
    unset($GLOBALS['hydroponex_private_settings']);putenv('HYDROPONEX_SMTP_HOST');
    if(PHP_OS_FAMILY==='Linux'){
        $smtp=$testRoot.'/smtp.local.json';linux_write($smtp,json_encode(['HYDROPONEX_SMTP_HOST'=>'127.0.0.1','HYDROPONEX_SMTP_PORT'=>'1025','HYDROPONEX_SMTP_SECURITY'=>'none','HYDROPONEX_SMTP_FROM'=>'convites@example.test']));
        $j['smtp_file']=$smtp;lx_check(linux_smtp($j)['HYDROPONEX_SMTP_USER']==='','SMTP local sem senha permitido somente em loopback');
        chmod($smtp,0644);lx_reject(fn()=>linux_smtp($j),'arquivo SMTP acessível a outros usuários recusado');
    }else{$skips+=2;echo "SKIP: duas verificações POSIX de permissão SMTP exigem Linux.\n";}
    echo "$checks verificações unitárias Linux/PHP aprovadas; $skips verificações não executadas. Não representa instalação Linux real.\n";
}finally{lx_clean($testRoot);}
