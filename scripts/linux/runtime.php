<?php
declare(strict_types=1);
// CLI apenas. Senhas nunca são argumentos nem fazem parte da saída pública.
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
ini_set('display_errors','0');
require_once __DIR__.'/../../public/php/config/database.php';
require_once __DIR__.'/../lib/database_schema.php';

function linux_path(string $path): string {
    $real=realpath($path);
    if($real===false)throw new RuntimeException('Caminho necessário não encontrado.');
    return str_replace('\\','/',$real);
}
function linux_write(string $path,string $data,int $mode=0600): void {
    if(is_link($path))throw new RuntimeException('Arquivo vinculado recusado.');
    $tmp=$path.'.'.bin2hex(random_bytes(6)).'.tmp';
    if(file_put_contents($tmp,$data,LOCK_EX)===false || !chmod($tmp,$mode))throw new RuntimeException('Não foi possível gravar arquivo privado.');
    linux_mode($tmp,$mode);
    if(!rename($tmp,$path))throw new RuntimeException('Não foi possível concluir gravação privada.');
}
function linux_mode(string $path,int $mode): void {
    clearstatcache(true,$path);
    if(PHP_OS_FAMILY==='Linux'&&(fileperms($path)&0777)!==$mode)throw new RuntimeException('Filesystem não preserva as permissões POSIX necessárias; instalação interrompida.');
}
function linux_json(string $path): array {
    if(is_link($path)||!is_file($path))throw new RuntimeException('Arquivo JSON ausente ou vinculado.');
    $value=json_decode((string)file_get_contents($path),true,32,JSON_THROW_ON_ERROR);
    if(!is_array($value))throw new RuntimeException('Configuração JSON inválida.');
    return $value;
}
function linux_job(string $path): array {
    $j=linux_json($path);
    foreach(['xampp','source'] as $key)if(linux_path($j[$key])!==$j[$key])throw new RuntimeException('Caminho da instalação mudou.');
    if(is_link($j['private'])||is_link($j['target'])||linux_path($j['xampp'].'/htdocs')!==$j['xampp'].'/htdocs'
        ||$j['private']!==$j['xampp'].'/hydroponex-private'||$j['target']!==$j['xampp'].'/htdocs/hydroponex'
        ||str_starts_with($j['source'].'/',$j['xampp'].'/htdocs/'))throw new RuntimeException('Destino de publicação inválido.');
    if(isset($j['work']) && (!str_starts_with($j['work'],$j['private'].'/update-') || is_link($j['work'])))throw new RuntimeException('Pasta privada de trabalho inválida.');
    return $j;
}
function linux_save(string $path,array $j): void {
    // Mantém o dono do arquivo de trabalho do usuário (sem segredos no job).
    if(file_put_contents($path,json_encode($j,JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT),LOCK_EX)===false)throw new RuntimeException('Falha ao atualizar progresso.');
}
function linux_state(array $j,array $change=[]): array {
    $path=$j['work'].'/state.json';$old=is_file($path)?linux_json($path):[];
    if($change)linux_write($path,json_encode(array_replace($old,$change),JSON_THROW_ON_ERROR));
    return array_replace($old,$change);
}
function linux_settings(array $j): ?array {
    $path=$j['private'].'/config.local.json';
    if(!file_exists($path))return null;
    $settings=linux_json($path);
    foreach(['HYDROPONEX_DB_HOST','HYDROPONEX_DB_PORT','HYDROPONEX_DB_NAME','HYDROPONEX_DB_USER','HYDROPONEX_DB_PASSWORD','HYDROPONEX_AUTH_KEY'] as $key)
        if(!isset($settings[$key])||!is_string($settings[$key]))throw new RuntimeException('Configuração privada incompleta; restaure seu backup.');
    if(!preg_match('/\A[a-f0-9]{64}\z/i',$settings['HYDROPONEX_AUTH_KEY']) || $settings['HYDROPONEX_DB_HOST']!=='127.0.0.1'
        || (int)$settings['HYDROPONEX_DB_PORT']!==(int)$j['db_port'] || !preg_match('/\A[a-zA-Z0-9_]{1,64}\z/',$settings['HYDROPONEX_DB_NAME']))
        throw new RuntimeException('Configuração existente incompatível com a porta local; chave/credenciais não foram alteradas.');
    return $settings;
}
function linux_credentials(array $j): array {
    $path=dirname($j['job']).'/admin.json';$c=linux_json($path);
    foreach(['admin','password','appPassword','demoPassword'] as $key)if(!isset($c[$key])||!is_string($c[$key]))throw new RuntimeException('Arquivo de credenciais inválido.');
    if($c['admin']===''||preg_match('/[\x00-\x1f\x7f]/',$c['admin']))throw new RuntimeException('Usuário administrativo inválido.');
    return $c;
}
function linux_smtp(array $j): array {
    if(($j['smtp_file']??'')==='')return [];
    $path=$j['smtp_file'];$real=linux_path($path);clearstatcache(true,$path);
    if(is_link($path)||(fileperms($path)&0077)!==0||str_contains($real,'/htdocs/')||str_starts_with($real,$j['source'].'/public/')||filesize($path)>8192)throw new RuntimeException('SMTP exige arquivo JSON privado 0600 fora de htdocs/public.');
    $s=linux_json($path);$allowed=['HYDROPONEX_SMTP_HOST','HYDROPONEX_SMTP_PORT','HYDROPONEX_SMTP_SECURITY','HYDROPONEX_SMTP_USER','HYDROPONEX_SMTP_PASSWORD','HYDROPONEX_SMTP_FROM','HYDROPONEX_SMTP_FROM_NAME'];
    if(array_diff(array_keys($s),$allowed))throw new RuntimeException('Campo SMTP não permitido.');
    $s=array_replace(['HYDROPONEX_SMTP_USER'=>'','HYDROPONEX_SMTP_PASSWORD'=>'','HYDROPONEX_SMTP_FROM_NAME'=>'Hydroponex'],$s);
    foreach($s as $value)if(!is_string($value)||strlen($value)>2048||preg_match('/[\x00-\x1f\x7f]/',$value))throw new RuntimeException('Valor SMTP inválido.');
    if(!preg_match('/\A(?:[a-z0-9.-]+|\[::1\])\z/i',$s['HYDROPONEX_SMTP_HOST']??'')||!filter_var($s['HYDROPONEX_SMTP_PORT']??'',FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>65535]])
        ||!in_array($s['HYDROPONEX_SMTP_SECURITY']??'',['tls','smtps','none'],true)||!filter_var($s['HYDROPONEX_SMTP_FROM']??'',FILTER_VALIDATE_EMAIL)
        ||(($s['HYDROPONEX_SMTP_USER']==='')!==($s['HYDROPONEX_SMTP_PASSWORD']===''))
        ||($s['HYDROPONEX_SMTP_SECURITY']==='none'&&(!in_array($s['HYDROPONEX_SMTP_HOST'],['localhost','127.0.0.1','[::1]'],true)||$s['HYDROPONEX_SMTP_USER']!=='')))throw new RuntimeException('Configuração SMTP inválida ou insegura.');
    return $s;
}
function linux_pdo(array $j,bool $admin=true): PDO {
    $s=$admin?linux_credentials($j):linux_settings($j);
    if(!$s)throw new RuntimeException('Instalação ainda não configurada.');
    $p=new PDO('mysql:host=127.0.0.1;port='.$j['db_port'].';charset=utf8mb4',
        $admin?$s['admin']:$s['HYDROPONEX_DB_USER'],$admin?$s['password']:$s['HYDROPONEX_DB_PASSWORD'],
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::MYSQL_ATTR_MULTI_STATEMENTS=>false,PDO::ATTR_TIMEOUT=>5]);
    $version=(string)$p->getAttribute(PDO::ATTR_SERVER_VERSION);
    try{$profile=database_server_profile($version);}catch(DatabaseConnectionException){throw new RuntimeException('Servidor encontrado: '.preg_replace('/[^a-zA-Z0-9_.+-]/','',$version).'. Exige MariaDB 10.4.32 homologado; outras versões dependem de validação.');}
    if($profile['driver']!=='mariadb')throw new RuntimeException('Este instalador exige MariaDB homologado.');
    $p->exec("SET SESSION time_zone='+00:00'");$p->exec('SET SESSION foreign_key_checks=ON');$p->exec('SET SESSION check_constraint_checks=ON');
    return $p;
}
function linux_delegate(string $script,array $payload): array {
    $p=proc_open([PHP_BINARY,$script],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
    if(!is_resource($p))throw new RuntimeException('Não foi possível iniciar o componente PHP oficial.');
    fwrite($pipes[0],json_encode($payload,JSON_THROW_ON_ERROR));fclose($pipes[0]);
    $raw=stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);$exit=proc_close($p);
    $result=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
    if($exit!==0||!($result['success']??false))throw new RuntimeException('Etapa de banco recusada. Confira credenciais, integridade, versão e diário de migração; dados não foram descartados.');
    return $result;
}
function linux_migration(array $j,string $mode): array {
    $c=linux_credentials($j);$settings=linux_settings($j)??[
        'HYDROPONEX_DB_HOST'=>'127.0.0.1','HYDROPONEX_DB_PORT'=>$j['db_port'],
        'HYDROPONEX_DB_NAME'=>$j['database'],'HYDROPONEX_DB_USER'=>$c['admin'],'HYDROPONEX_DB_PASSWORD'=>$c['password']];
    return linux_delegate($j['source'].'/scripts/update-database.php',['mode'=>$mode,'settings'=>$settings,'admin'=>$c['admin'],'password'=>$c['password'],
        'source'=>$j['source'],'journal'=>$j['private'].'/update-migrations.json']);
}
function linux_publishable(string $relative): bool {
    $parts=explode('/',$relative);
    if(in_array($parts[0],['.git','vendor','backups','database','docs','dist','scripts','tests'],true))return false;
    foreach($parts as $name)if(str_contains($name,'.local.')||str_starts_with($name,'.env'))return false;
    return !preg_match('/\.(?:sql|zip|bak|log|ini|cnf|sh|ps1|bat)$/i',end($parts));
}
function linux_tree(string $source,string $target,?string $group=null,bool $public=false,string $relative=''): void {
    if(is_link($source)||is_link($target)||!is_dir($source))throw new RuntimeException('Árvore ausente ou com links simbólicos.');
    if(!is_dir($target)&&!mkdir($target,0750,true))throw new RuntimeException('Não foi possível preparar diretório.');
    if(!chmod($target,0750)||($group!==null&&!chgrp($target,$group)))throw new RuntimeException('Permissão/grupo da publicação não pôde ser configurado.');linux_mode($target,0750);
    foreach(new DirectoryIterator($source) as $file) {
        if($file->isDot())continue;
        if($file->isLink())throw new RuntimeException('Links simbólicos não são publicados.');
        $name=$file->getFilename();
        $next=$relative===''?$name:$relative.'/'.$name;
        if($public&&!linux_publishable($next))continue;
        $to=$target.'/'.$name;
        if($file->isDir())linux_tree($file->getPathname(),$to,$group,$public,$next);
        else {
            if(!copy($file->getPathname(),$to)||hash_file('sha256',$to)!==hash_file('sha256',$file->getPathname()))throw new RuntimeException('Cópia não foi verificada.');
            if(!chmod($to,0640)||($group!==null&&!chgrp($to,$group)))throw new RuntimeException('Permissão/grupo de arquivo não pôde ser configurado.');linux_mode($to,0640);
        }
    }
}
function linux_manifest(string $directory): array {
    $result=[];
    foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($directory,FilesystemIterator::SKIP_DOTS)) as $file) {
        if($file->isLink())throw new RuntimeException('Link simbólico em backup recusado.');
        if($file->isFile())$result[substr(str_replace('\\','/',$file->getPathname()),strlen($directory)+1)]=hash_file('sha256',$file->getPathname());
    }
    ksort($result);return $result;
}
function linux_current(array $j): bool {
    if($j['migrations']||!is_dir($j['target']))return false;
    $s=linux_settings($j);
    if(!$s||!is_file($s['HYDROPONEX_PDF_AUTOLOAD']??''))return false;
    $dedicated=$j['xampp'].'/etc/extra/hydroponex.conf';
    if(!is_file($dedicated)||(string)file_get_contents($dedicated)!==linux_apache_body($j)
        ||!linux_included((string)file_get_contents($j['xampp'].'/etc/httpd.conf'),$dedicated,$j['xampp']))return false;
    $runtime=dirname($s['HYDROPONEX_PDF_AUTOLOAD'],2);
    if(!is_file($runtime.'/composer.lock')||hash_file('sha256',$runtime.'/composer.lock')!==hash_file('sha256',$j['source'].'/composer.lock'))return false;
    $source=linux_manifest($j['source'].'/public');$target=linux_manifest($j['target']);
    foreach($source as $name=>$hash){
        if(!linux_publishable($name))continue;
        if($name==='.htaccess'){
            if(!isset($target[$name])||!str_contains((string)file_get_contents($j['target'].'/.htaccess'),trim((string)file_get_contents($j['source'].'/public/.htaccess'))))return false;
        }elseif(($target[$name]??null)!==$hash)return false;
    }
    foreach($target as $name=>$hash)if($name!=='php/config/installation.local.php'&&(!isset($source[$name])||!linux_publishable($name)))return false;
    return true;
}
function linux_included(string $main,string $dedicated,string $xampp): bool {
    preg_match_all('/^\s*Include(?:Optional)?\s+"?([^"\r\n]+)"?\s*$/m',$main,$matches);
    foreach($matches[1] as $include){$include=trim($include);if(!str_starts_with($include,'/'))$include=$xampp.'/'.$include;if(fnmatch($include,$dedicated))return true;}
    return false;
}
function linux_apache_body(array $j): string {
    return "# HYDROPONEX LINUX MANAGED\n<Directory \"".$j['target']."\">\nOptions -Indexes\nAllowOverride All\nDirectoryIndex index.html\nRequire local\n<IfModule php_module>\nphp_admin_value session.save_path \"".$j['private']."/sessions\"\nphp_admin_value sys_temp_dir \"".$j['private']."/tmp\"\nphp_admin_value upload_tmp_dir \"".$j['private']."/tmp\"\n</IfModule>\n</Directory>\n";
}
function linux_gate(): string {
    return "# HYDROPONEX LINUX MAINTENANCE\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteRule ^ - [R=503,L]\n</IfModule>\n<IfModule !mod_rewrite.c>\nRequire all denied\n</IfModule>\n";
}
function linux_restore_apache(array $j): void {
    $metadata=is_file($j['work'].'/apache-before/metadata.json')?linux_json($j['work'].'/apache-before/metadata.json'):[];
    foreach(['httpd.conf'=>$j['xampp'].'/etc/httpd.conf','hydroponex.conf'=>$j['xampp'].'/etc/extra/hydroponex.conf'] as $name=>$destination) {
        $saved=$j['work'].'/apache-before/'.$name;
        if(is_file($saved)){
            linux_write($destination,(string)file_get_contents($saved),$metadata[$name]['mode']??0644);
            if(PHP_OS_FAMILY==='Linux'&&isset($metadata[$name])){chown($destination,$metadata[$name]['owner']);chgrp($destination,$metadata[$name]['group']);}
        }
        elseif($name==='hydroponex.conf'&&is_file($j['work'].'/apache-before/no-dedicated')){if(is_file($destination)&&!is_link($destination))unlink($destination);}
    }
}
function linux_unprobe(array $j): void {
    if(isset($j['probe'])&&preg_match('/\Ahx-check-[a-f0-9]{32}\.php\z/',$j['probe'])){
        $path=$j['target'].'/'.$j['probe'];if(is_file($path)&&!is_link($path)&&!unlink($path))throw new RuntimeException('Não foi possível retirar a verificação temporária.');
    }
}
function linux_probe_source(array $j,string $autoload): string {
    $healthlib=dirname($autoload,2).'/healthlib';
    return '<?php declare(strict_types=1); if(($_SERVER["REQUEST_METHOD"]??"")!=="GET"||!in_array($_SERVER["REMOTE_ADDR"]??"",["127.0.0.1","::1"],true)||!hash_equals('.var_export($j['nonce'],true).',$_SERVER["HTTP_X_HYDROPONEX_CHECK"]??"")){http_response_code(404);exit;} header("Content-Type: application/json");header("Cache-Control: no-store");try{'
        .'require __DIR__."/php/services/report_pdf.php";require '.var_export($healthlib.'/database_schema.php',true).';'
        .'$p=database_connection();install_validate($p,(string)file_get_contents('.var_export($healthlib.'/schema.sql',true).'),'.var_export($j['schema'],true).',true);'
        .'$b=report_pdf_render(["responsavel"=>["nome"=>"Verificação local"],"emitido_em"=>gmdate("c"),"filtros"=>["data_inicial"=>gmdate("Y-m-d"),"data_final"=>gmdate("Y-m-d")],"consolidado"=>["categorias"=>[]],"hortas"=>[],"notas"=>["Teste técnico sem dados de cultivo."]]);'
        .'echo json_encode(["success"=>true,"nonce"=>'.var_export($j['nonce'],true).',"php"=>PHP_VERSION,"pdo_mysql"=>in_array("mysql",PDO::getAvailableDrivers(),true),"native"=>!$p->getAttribute(PDO::ATTR_EMULATE_PREPARES),"pdf"=>str_starts_with($b,"%PDF-")&&str_contains(substr($b,-100),"%%EOF"),'
        .'"private_runtime"=>session_save_path()==='.var_export($j['private'].'/sessions',true).'&&sys_get_temp_dir()==='.var_export($j['private'].'/tmp',true).'&&is_writable(session_save_path())&&is_writable(sys_get_temp_dir()),'
        .'"xampp_php"=>PHP_SAPI==="apache2handler"&&str_starts_with((string)realpath(php_ini_loaded_file()?:""),'.var_export($j['xampp'].'/',true).')]);'
        .'}catch(Throwable){http_response_code(503);echo json_encode(["success"=>false,"message"=>"PHP/PDO/esquema/PDF indisponível; consulte diagnóstico privado."]);}';
}
function linux_logs(array $j): void {
    $files=array_merge(glob($j['xampp'].'/var/mysql/*.err')?:[],[$j['xampp'].'/logs/error_log']);
    foreach($files as $path)if(is_file($path)&&!is_link($path)){
        $handle=fopen($path,'rb');fseek($handle,max(0,filesize($path)-16384));$tail=stream_get_contents($handle);fclose($handle);
        $found=[];
        foreach(['InnoDB','Aria','permission denied','Address already in use','plugin','pid','cannot open','syntax error'] as $term)if(stripos($tail,$term)!==false)$found[]=$term;
        echo '[INFO] Log '.basename($path).': '.($found?'sinais de '.implode(', ',$found):'sem categorias conhecidas nas últimas entradas').". Conteúdo bruto omitido para proteger dados.\n";
    }
}

function linux_run(array $argv): void {
    $command=$argv[1]??'';
    if($command==='composer-file'){
        $path=$argv[2]??'';$prefix=@file_get_contents($path,false,null,0,4096);
        if(!is_string($prefix)||!str_contains($prefix,'<?php'))throw new RuntimeException('Composer deve ser um arquivo PHAR ou script PHP, não um wrapper de outro interpretador.');return;
    }
    if($command==='requirements') {
        echo '[INFO] PHP XAMPP '.PHP_VERSION."\n";
        if(PHP_VERSION_ID<80100)throw new RuntimeException('PHP 8.1+ necessário.');
        $missing=array_filter(['pdo_mysql','session','json','dom','mbstring','gd','openssl','fileinfo','ctype','filter','hash','iconv'],static fn($e)=>!extension_loaded($e));
        if($missing)throw new RuntimeException('Extensões ausentes: '.implode(', ',$missing).'. Habilite-as no php.ini do XAMPP.');
        echo "[OK] Extensões necessárias disponíveis.\n";return;
    }
    if($command==='job') {
        [$file,$xampp,$source,$http,$db,$mode,$demo,$smtp,$pid]=array_slice($argv,2);
        $xampp=linux_path($xampp);$source=linux_path($source);
        if(preg_match('/[\r\n"\\\\$]/',$xampp.$source))throw new RuntimeException('Caminho contém caracteres incompatíveis com configuração Apache.');
        $j=['job'=>$file,'xampp'=>$xampp,'source'=>$source,'private'=>$xampp.'/hydroponex-private','target'=>$xampp.'/htdocs/hydroponex',
            'http_port'=>$http,'db_port'=>$db,'mode'=>$mode,'demo'=>$demo==='1','smtp_file'=>$smtp,'pid'=>(int)$pid,'token'=>bin2hex(random_bytes(16))];
        $version=linux_json($source.'/public/version.json');$manifest=linux_json($source.'/database/mariadb/migrations/manifest.json');
        if(($version['application']??'')!=='Hydroponex'||($version['schema']??null)!==($manifest['target']??null)||!preg_match('/\A\d+\.\d+\.\d+\z/',$manifest['target']))throw new RuntimeException('Versões do pacote são inconsistentes.');
        $j['schema']=$manifest['target'];
        linux_write($file,json_encode($j,JSON_THROW_ON_ERROR));return;
    }
    if($command==='log-path') {
        $path=$argv[2];$parent=linux_path(dirname($path));$xampp=linux_path($argv[3]);$source=linux_path($argv[4]);
        if(file_exists($path)||is_link($path)||str_starts_with($parent.'/',$xampp.'/htdocs/')||str_starts_with($parent.'/',$source.'/public/'))throw new RuntimeException('O log deve ser um arquivo novo fora de htdocs/public, sem links simbólicos.');return;
    }
    $jobPath=$argv[2]??'';$j=linux_job($jobPath);$config=$j['private'].'/config.local.json';
    if($command==='get') {
        $allowed=['http_port','db_port','ssl_port','work','database','existing_database','up_to_date','maintenance'];$field=$argv[3]??'';
        if(!in_array($field,$allowed,true))throw new RuntimeException('Campo de saída não permitido.');
        $value=$j[$field]??'';echo is_bool($value)?($value?'yes':'no'):(string)$value;return;
    }
    if($command==='credentials'||$command==='credentials-file') {
        if($command==='credentials'){
            $fields=explode("\0",stream_get_contents(STDIN));if(count($fields)!==4)throw new RuntimeException('Credenciais incompletas.');
            $c=array_combine(['admin','password','appPassword','demoPassword'],$fields);
        } else {
            $path=$argv[3];$real=linux_path($path);
            if(is_link($path)||!is_file($path)||(fileperms($path)&0077)!==0||str_contains($real,'/htdocs/')||str_starts_with($real,$j['source'].'/public/')||filesize($path)>8192)throw new RuntimeException('Credenciais exigem arquivo privado 0600, fora de htdocs/public e até 8 KiB.');
            $c=array_replace(['admin'=>'root','password'=>'','appPassword'=>'','demoPassword'=>''],linux_json($path));
        }
        linux_write(dirname($jobPath).'/admin.json',json_encode($c,JSON_THROW_ON_ERROR));linux_credentials($j);return;
    }
    if($command==='apache-info') {
        $conf=$j['xampp'].'/etc/httpd.conf';
        $p=proc_open([$j['xampp'].'/bin/httpd','-f',$conf,'-t','-D','DUMP_RUN_CFG'],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
        if(!is_resource($p))throw new RuntimeException('Apache não pôde ser inspecionado.');
        fclose($pipes[0]);$text=stream_get_contents($pipes[1]);fclose($pipes[1]);$text.=stream_get_contents($pipes[2]);fclose($pipes[2]);
        if(proc_close($p)!==0)throw new RuntimeException('Configuração Apache inválida.');
        if(!preg_match('/Main DocumentRoot: "([^"]+)"/',$text,$doc)||linux_path($doc[1])!==$j['xampp'].'/htdocs')throw new RuntimeException('DocumentRoot personalizado: ajuste o mapeamento local antes de instalar.');
        $p=proc_open([$j['xampp'].'/bin/httpd','-f',$conf,'-M'],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
        if(!is_resource($p))throw new RuntimeException('Não foi possível verificar módulos Apache.');
        fclose($pipes[0]);$modules=stream_get_contents($pipes[1]);fclose($pipes[1]);$modules.=stream_get_contents($pipes[2]);fclose($pipes[2]);
        if(proc_close($p)!==0)throw new RuntimeException('Módulos Apache indisponíveis.');
        foreach(['php_module','rewrite_module','authz_core_module','authz_host_module','env_module','dir_module'] as $module)if(!str_contains($modules,$module))throw new RuntimeException('Módulo Apache necessário ausente: '.$module);
        foreach(['user'=>'User','group'=>'Group'] as $key=>$label){if(!preg_match('/'.$label.': name="([a-zA-Z0-9_-]+)"/',$text,$m))throw new RuntimeException('Não foi possível determinar o usuário/grupo efetivo do Apache.');$j[$key]=$m[1];}
        if($j['user']==='root'||$j['group']==='root')throw new RuntimeException('Workers Apache não devem executar como root.');
        $main=(string)file_get_contents($conf);preg_match_all('/^\s*Listen\s+(?:[^\s:]+:)?(\d+)\s*$/m',$main,$ports);
        if(!$ports[1])throw new RuntimeException('Porta HTTP não identificada no httpd.conf; configuração complexa exige diagnóstico manual.');
        if($j['http_port']==='')$j['http_port']=$ports[1][0];
        if(!in_array((string)$j['http_port'],$ports[1],true))throw new RuntimeException('A porta HTTP solicitada não corresponde a Listen. Configure o XAMPP primeiro.');
        $ini=(string)file_get_contents($j['xampp'].'/etc/my.cnf');
        if(!preg_match('/^\[mysqld\](.*?)(?=^\[|\z)/ms',$ini,$section)||!preg_match('/^\s*port\s*=\s*(\d+)/m',$section[1],$db))throw new RuntimeException('Porta mysqld não identificada. Verifique my.cnf do XAMPP.');
        if($j['db_port']==='')$j['db_port']=$db[1];
        if((int)$j['db_port']!==(int)$db[1])throw new RuntimeException('Porta MariaDB divergente do my.cnf. Configure servidor e phpMyAdmin antes de prosseguir.');
        $j['ssl_port']='';$ssl=$j['xampp'].'/etc/extra/httpd-ssl.conf';
        if(preg_match('/^\s*Include\s+.*httpd-ssl\.conf/m',$main)&&is_file($ssl)&&preg_match('/^\s*Listen\s+(\d+)/m',(string)file_get_contents($ssl),$m))$j['ssl_port']=$m[1];
        linux_save($jobPath,$j);return;
    }
    if($command==='prepare') {
        if(is_link($j['private'])||is_link($j['target']))throw new RuntimeException('Diretório vinculado recusado.');
        if(!is_dir($j['private'])&&!mkdir($j['private'],0750))throw new RuntimeException('Permissão insuficiente para a pasta privada.');
        if(!chown($j['private'],0)||!chmod($j['private'],0750)||!chgrp($j['private'],$j['group']))throw new RuntimeException('Não foi possível proteger a pasta privada para root e Apache.');
        linux_mode($j['private'],0750);
        $lock=$j['private'].'/.linux-install-lock';
        if(!@mkdir($lock,0700))throw new RuntimeException('Outro instalador ou bloqueio interrompido existe. Verifique o PID e o diagnóstico antes de remover o bloqueio.');
        linux_write($lock.'/owner.json',json_encode(['token'=>$j['token'],'pid'=>$j['pid'],'started'=>gmdate('c')],JSON_THROW_ON_ERROR));
        $j['work']=$j['private'].'/update-'.gmdate('Ymd-His').'-'.$j['token'];mkdir($j['work'],0700);linux_save($jobPath,$j);
        linux_state($j,['phase'=>'prepared','database_started'=>false]);return;
    }
    if($command==='plan') {
        linux_smtp($j);
        $s=linux_settings($j);$j['database']=$s['HYDROPONEX_DB_NAME']??'hydroponex';
        $p=linux_pdo($j);$q=$p->prepare('SELECT 1 FROM information_schema.schemata WHERE schema_name=?');$q->execute([$j['database']]);
        $j['existing_database']=(bool)$q->fetchColumn();$j['migrations']=[];$j['configured']=$s!==null;
        if($j['mode']==='update'&&$s===null)throw new RuntimeException('Atualização exige a configuração privada existente; não serão adivinhadas credenciais.');
        if(is_dir($j['target'])&&count(scandir($j['target']))>2 && (!is_file($j['target'].'/php/api/session.php')||!is_file($j['target'].'/index.html')))throw new RuntimeException('Pasta publicada não reconhecida como Hydroponex.');
        if(is_file($j['target'].'/version.json')){
            $installed=linux_json($j['target'].'/version.json');$new=linux_json($j['source'].'/public/version.json');
            if(($installed['application']??'')!=='Hydroponex'||version_compare($installed['version'],$new['version'],'>'))throw new RuntimeException('Pacote não reconhecido ou mais antigo que a instalação.');
        }
        if($j['existing_database']){
            $p->exec('USE `'.$j['database'].'`');$tables=$p->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
            if($tables){if(!in_array('schema_version',$tables,true))throw new RuntimeException('Banco existente sem versão conhecida. Faça backup e migração assistida.');linux_save($jobPath,$j);$plan=linux_migration($j,'inspect');$j['migrations']=$plan['migrations'];}
        }
        if(is_file($j['private'].'/update-migrations.json')&&(linux_json($j['private'].'/update-migrations.json')['status']??'')==='executing')throw new RuntimeException('Migração interrompida: consulte diário/backup antes de tentar novamente.');
        $q=$p->prepare('SELECT COALESCE(SUM(data_length+index_length),0) FROM information_schema.tables WHERE table_schema=?');$q->execute([$j['database']]);
        $data=(float)$q->fetchColumn();$publicBytes=0;
        foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($j['source'].'/public',FilesystemIterator::SKIP_DOTS)) as $file)if($file->isFile())$publicBytes+=$file->getSize();
        if(disk_free_space($j['private'])<max(512*1024*1024,2*($data+$publicBytes)+256*1024*1024))throw new RuntimeException('Espaço insuficiente para publicação e estimativa de backups.');
        $j['up_to_date']=($j['smtp_file']??'')===''&&linux_current($j);
        linux_save($jobPath,$j);echo '[INFO] MariaDB homologado. Banco '.($j['existing_database']?'existente':'novo').'; migrações pendentes: '.count($j['migrations']).".\n";return;
    }
    if($command==='maintenance') {
        if(is_dir($j['target'])){
            $access=$j['target'].'/.htaccess';$original=is_file($access)?(string)file_get_contents($access):'';
            linux_write($j['work'].'/original.htaccess',$original);linux_write($access,linux_gate().$original,0640);chgrp($access,$j['group']);
            linux_state($j,['maintenance'=>true]);$j['maintenance']=true;linux_save($jobPath,$j);
        }
        return;
    }
    if($command==='backup') {
        $backup=$j['work'].'/backup';mkdir($backup,0700);
        if(is_dir($j['target'])){linux_tree($j['target'],$backup.'/public');linux_write($backup.'/public/.htaccess',(string)file_get_contents($j['work'].'/original.htaccess'));}
        if(is_file($config))linux_write($backup.'/config.local.json',(string)file_get_contents($config));
        if($j['existing_database']){
            $c=linux_credentials($j);$escape=static fn(string $v):string=>'"'.str_replace(["\\","\"","\r","\n"],["\\\\","\\\"","\\r","\\n"],$v).'"';
            linux_write($j['work'].'/client.cnf',"[client]\nhost=127.0.0.1\nport=".$j['db_port']."\nuser=".$escape($c['admin'])."\npassword=".$escape($c['password'])."\n");
        }
        return;
    }
    if($command==='seal-backup') {
        if($j['existing_database']&&(!is_file($j['work'].'/backup/database.sql')||filesize($j['work'].'/backup/database.sql')<100))throw new RuntimeException('Backup SQL incompleto. Banco não será migrado.');
        $manifest=linux_manifest($j['work'].'/backup');linux_write($j['work'].'/backup-manifest.json',json_encode($manifest,JSON_THROW_ON_ERROR));
        foreach($manifest as $file=>$hash)if(hash_file('sha256',$j['work'].'/backup/'.$file)!==$hash)throw new RuntimeException('Checksum de backup divergente.');
        if(is_file($j['work'].'/client.cnf'))unlink($j['work'].'/client.cnf');linux_state($j,['phase'=>'backed-up']);return;
    }
    if($command==='database') {
        linux_state($j,['phase'=>'database','database_started'=>true]);
        if($j['migrations'])linux_migration($j,'migrate');
        $s=linux_settings($j);
        if($s===null||($j['mode']==='install'&&$j['database']==='hydroponex')){
            $c=linux_credentials($j);$result=linux_delegate($j['source'].'/scripts/install-database.php',['port'=>(int)$j['db_port'],'admin'=>$c['admin'],'password'=>$c['password'],
                'appPassword'=>$c['appPassword'],'prior'=>$s,'demo'=>$j['demo'],'demoPassword'=>$c['demoPassword'],'privatePath'=>$config]);
            linux_write($config,json_encode($result['settings'],JSON_THROW_ON_ERROR),0640);chgrp($config,$j['group']);
        }
        linux_migration($j,'validate');linux_pdo($j,false);linux_state($j,['phase'=>'database-ready']);return;
    }
    if($command==='stage') {
        $runtime=$j['private'].'/runtime-'.$j['token'];linux_tree(dirname($jobPath).'/runtime',$runtime,$j['group']);
        mkdir($runtime.'/healthlib',0750);chgrp($runtime.'/healthlib',$j['group']);
        foreach(['database_schema.php'=>$j['source'].'/scripts/lib/database_schema.php','schema.sql'=>$j['source'].'/database/mariadb/hydroponex_mariadb.sql'] as $name=>$from){copy($from,$runtime.'/healthlib/'.$name);chmod($runtime.'/healthlib/'.$name,0640);chgrp($runtime.'/healthlib/'.$name,$j['group']);}
        $s=linux_settings($j);if(!$s)throw new RuntimeException('Configuração privada ausente.');$s=array_replace($s,linux_smtp($j));
        $s['HYDROPONEX_MAIL_AUTOLOAD']=$s['HYDROPONEX_PDF_AUTOLOAD']=$runtime.'/vendor/autoload.php';
        $s['HYDROPONEX_PUBLIC_URL']='http://localhost'.($j['http_port']==='80'?'':':'.$j['http_port']).'/hydroponex';
        linux_write($config,json_encode($s,JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR),0640);chgrp($config,$j['group']);
        $stage=$j['work'].'/stage';linux_tree($j['source'].'/public',$stage,$j['group'],true);
        linux_write($stage.'/php/config/installation.local.php','<?php return '.var_export($config,true).';',0640);chgrp($stage.'/php/config/installation.local.php',$j['group']);
        foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($stage,FilesystemIterator::SKIP_DOTS)) as $file)if($file->isFile()&&$file->getExtension()==='php'){
            $p=proc_open([PHP_BINARY,'-l',$file->getPathname()],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
            if(!is_resource($p))throw new RuntimeException('Verificação sintática PHP indisponível.');fclose($pipes[0]);stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);
            if(proc_close($p)!==0)throw new RuntimeException('Sintaxe PHP inválida na publicação; arquivos antigos preservados.');
        }
        $original=is_file($j['work'].'/original.htaccess')?(string)file_get_contents($j['work'].'/original.htaccess'):'';
        preg_match_all('/^\s*(?:Require local|SetEnv HYDROPONEX_[^\r\n]+)\s*$/m',$original,$local);
        linux_write($stage.'/.htaccess',"Require local\n".implode("\n",$local[0])."\n".(string)file_get_contents($stage.'/.htaccess'),0640);chgrp($stage.'/.htaccess',$j['group']);
        foreach(['sessions','tmp'] as $directory){$path=$j['private'].'/'.$directory;if(is_link($path))throw new RuntimeException('Pasta de execução vinculada recusada.');if(!is_dir($path))mkdir($path,0700);chmod($path,0700);chown($path,$j['user']);chgrp($path,$j['group']);}
        $j['runtime']=$runtime;linux_save($jobPath,$j);linux_state($j,['phase'=>'staged']);return;
    }
    if($command==='apache') {
        $main=$j['xampp'].'/etc/httpd.conf';$dedicated=$j['xampp'].'/etc/extra/hydroponex.conf';
        if(is_link($main)||is_link($dedicated))throw new RuntimeException('Configuração Apache vinculada recusada.');
        mkdir($j['work'].'/apache-before',0700);copy($main,$j['work'].'/apache-before/httpd.conf');
        $metadata=[];
        foreach(['httpd.conf'=>$main,'hydroponex.conf'=>$dedicated] as $name=>$path)if(is_file($path))$metadata[$name]=['mode'=>fileperms($path)&0777,'owner'=>fileowner($path),'group'=>filegroup($path)];
        linux_write($j['work'].'/apache-before/metadata.json',json_encode($metadata,JSON_THROW_ON_ERROR));
        if(is_file($dedicated))copy($dedicated,$j['work'].'/apache-before/hydroponex.conf');else linux_write($j['work'].'/apache-before/no-dedicated','1');
        $body=linux_apache_body($j);
        linux_write($dedicated,$body,$metadata['hydroponex.conf']['mode']??0644);$mainText=(string)file_get_contents($main);
        // Detecta includes explícitos ou globais que já abrangem nosso arquivo.
        $included=linux_included($mainText,$dedicated,$j['xampp']);
        if(!$included)linux_write($main,$mainText."\n# HYDROPONEX LINUX INCLUDE\nInclude \"$dedicated\"\n",$metadata['httpd.conf']['mode']);
        if(PHP_OS_FAMILY==='Linux')foreach(['httpd.conf'=>$main,'hydroponex.conf'=>$dedicated] as $name=>$path)if(isset($metadata[$name])){chown($path,$metadata[$name]['owner']);chgrp($path,$metadata[$name]['group']);}
        linux_state($j,['apache_changed'=>true]);return;
    }
    if($command==='restore-apache'){linux_restore_apache($j);linux_state($j,['apache_changed'=>false]);return;}
    if($command==='publish') {
        linux_state($j,['apache_validated'=>true]);$previous=$j['work'].'/previous-public';
        if(is_dir($j['target'])&&!rename($j['target'],$previous))throw new RuntimeException('Não foi possível preservar a pasta antiga.');
        if(!rename($j['work'].'/stage',$j['target'])){if(is_dir($previous))rename($previous,$j['target']);throw new RuntimeException('Publicação falhou; pasta anterior restaurada.');}
        linux_state($j,['phase'=>'published']);return;
    }
    if($command==='probe') {
        $s=linux_settings($j);if(!$s||!is_file($s['HYDROPONEX_PDF_AUTOLOAD']??''))throw new RuntimeException('Dependências privadas ausentes.');
        $j['probe']='hx-check-'.bin2hex(random_bytes(16)).'.php';$j['nonce']=bin2hex(random_bytes(32));
        $body=linux_probe_source($j,$s['HYDROPONEX_PDF_AUTOLOAD']);
        linux_save($jobPath,$j);linux_write($j['target'].'/'.$j['probe'],$body,0640);chgrp($j['target'].'/'.$j['probe'],$j['group']);
        linux_write($j['work'].'/curl.conf','url = "http://127.0.0.1:'.$j['http_port'].'/hydroponex/'.$j['probe']."\"\nheader = \"X-Hydroponex-Check: ".$j['nonce']."\"\n");return;
    }
    if($command==='verify') {
        $v=linux_json($j['work'].'/health.json');
        if(($v['nonce']??'')!==$j['nonce']||!($v['success']??false)||!($v['pdo_mysql']??false)||!($v['native']??false)||!($v['pdf']??false)||!($v['private_runtime']??false)||!($v['xampp_php']??false))throw new RuntimeException('A resposta HTTP não comprovou PHP/PDO/esquema/PDF e diretórios privados do XAMPP.');
        echo "[OK] PHP executado no Apache, PDO nativo, integridade do esquema e PDF validados.\n";return;
    }
    if($command==='unprobe'){linux_unprobe($j);return;}
    if($command==='verify-pages') {
        $session=linux_json($j['work'].'/session.json');$html=(string)file_get_contents($j['work'].'/index.html');
        if(!($session['success']??false)||!preg_match('/\A[a-f0-9]{64}\z/',$session['csrfToken']??'')||!str_contains($html,'Hydroponex'))throw new RuntimeException('Página ou sessão/CSRF não validada através do Apache.');
        return;
    }
    if($command==='finish') {
        linux_unprobe($j);linux_state($j,['phase'=>'complete']);
        linux_write($j['private'].'/installed-version.json',json_encode(['version'=>linux_json($j['source'].'/public/version.json')['version'],'schema'=>$j['schema'],'updated'=>gmdate('c'),'backup'=>$j['work'].'/backup'],JSON_THROW_ON_ERROR));return;
    }
    if($command==='unchanged'){linux_state($j,['phase'=>'complete','unchanged'=>true]);return;}
    if($command==='dependencies'){
        require dirname($jobPath).'/runtime/vendor/autoload.php';
        if(!class_exists(\PHPMailer\PHPMailer\PHPMailer::class)||!class_exists(\Dompdf\Dompdf::class))throw new RuntimeException('Classes de e-mail/PDF não puderam ser carregadas.');return;
    }
    if($command==='failed') {
        if(!isset($j['work']))return;
        linux_unprobe($j);$state=linux_state($j);
        if(($state['apache_changed']??false)&&!($state['apache_validated']??false))linux_restore_apache($j);
        if(is_file($j['work'].'/client.cnf'))unlink($j['work'].'/client.cnf');
        if(is_dir($j['target'])){
            if(!($state['database_started']??false)&&is_file($j['work'].'/original.htaccess'))linux_write($j['target'].'/.htaccess',(string)file_get_contents($j['work'].'/original.htaccess'),0640);
            elseif($state['database_started']??false){$access=$j['target'].'/.htaccess';linux_write($access,linux_gate().(is_file($access)?(string)file_get_contents($access):''),0640);}
            if(is_file($j['target'].'/.htaccess'))chgrp($j['target'].'/.htaccess',$j['group']);
        }
        echo '[AVISO] Consulte o estado em '.$j['work']." e, se já criado, seu backup. Nenhuma restauração SQL automática foi feita.\n";return;
    }
    if($command==='unlock') {
        linux_unprobe($j);$path=$j['private'].'/.linux-install-lock';
        if(is_file($path.'/owner.json')&&(linux_json($path.'/owner.json')['token']??'')===$j['token']){unlink($path.'/owner.json');rmdir($path);}return;
    }
    if($command==='logs'){linux_logs($j);return;}
    if($command==='diagnosis') {
        echo '[INFO] PHP '.PHP_VERSION.'. Apache: '.$j['xampp']."/bin/httpd.\n";
        echo '[INFO] Portas HTTP/MariaDB: '.$j['http_port'].'/'.$j['db_port'].".\n";
        $s=linux_settings($j);if($s){
            try{$p=linux_pdo($j,false);echo '[OK] Conexão com a conta privada; servidor '.preg_replace('/[^a-zA-Z0-9_.+-]/','',(string)$p->getAttribute(PDO::ATTR_SERVER_VERSION))." homologado.\n";}
            catch(PDOException){echo "[AVISO] Conexão CLI não comprovada. Os serviços e a prova HTTP/PDO serão conferidos a seguir; credenciais não foram exibidas.\n";}
            catch(RuntimeException $error){echo '[AVISO] '.$error->getMessage()."\n";}
        }
        else echo "[AVISO] Configuração privada ausente; execute o instalador.\n";
        linux_logs($j);return;
    }
    if($command==='diagnose-prepare') {
        if(!linux_settings($j)||!is_file($j['target'].'/index.html'))throw new RuntimeException('Ambiente ainda não instalado: diagnóstico funcional incompleto.');
        $j['work']=$j['private'].'/update-diagnostic-'.$j['token'];mkdir($j['work'],0700);linux_save($jobPath,$j);return;
    }
    if($command==='diagnose-finish') {
        linux_unprobe($j);
        if(isset($j['work'])&&str_starts_with($j['work'],$j['private'].'/update-diagnostic-')){
            foreach(['curl.conf','health.json','index.html','session.json'] as $file)if(is_file($j['work'].'/'.$file))unlink($j['work'].'/'.$file);
            if(is_dir($j['work']))rmdir($j['work']);
        }return;
    }
    throw new RuntimeException('Operação CLI desconhecida.');
}
if(!defined('HYDROPONEX_LINUX_LIBRARY')){
    try{linux_run($argv);}catch(Throwable $error){
        $message=$error instanceof PDOException?'Conexão/SQL recusado. Confira credenciais, serviço, porta, integridade e backup; detalhes SQL omitidos.':
            ($error instanceof DatabaseConnectionException?'MariaDB não homologado: exige 10.4.32. Outras versões precisam de validação, inclusive no Linux.':
            ($error instanceof JsonException?'Arquivo JSON ou resposta de componente inválida.':$error->getMessage()));
        fwrite(STDERR,'[ERRO] '.$message."\n");exit(1);
    }
}
