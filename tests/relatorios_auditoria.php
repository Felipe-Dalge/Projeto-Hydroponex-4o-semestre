<?php
declare(strict_types=1);
// Somente banco descartável sem usuários, nunca instalação real.
if (PHP_SAPI!=='cli' || !in_array('--executar',$argv,true)) exit("Use PHP CLI com --executar e banco vazio terminado em _test/_tests.\n");
ob_start();
$sessions=sys_get_temp_dir().'/hx-report-audit-'.bin2hex(random_bytes(6));
mkdir($sessions,0700);session_save_path($sessions);
require_once __DIR__.'/../public/php/services/report_pdf.php';
$pdo=database_connection();
$name=(string)$pdo->query('SELECT DATABASE()')->fetchColumn();
if (!preg_match('/_tests?$/D',$name) || $pdo->query('SELECT 1 FROM usuario LIMIT 1')->fetchColumn() || isset($GLOBALS['hydroponex_private_settings'])) {
    throw new RuntimeException('Use configuração por ambiente de banco de teste exclusivo sem usuários.');
}
$checks=0;$ids=[];$uid=null;
function audit_check(bool $condition,string $label):void {
    global $checks;if(!$condition)throw new RuntimeException($label);
    $checks++;echo "OK: $label\n";
}
function audit_error(callable $operation,int $status,string $label):void {
    try {$operation();throw new RuntimeException('Operação indevidamente aceita: '.$label);}
    catch(AuthApiException $e){audit_check($e->status===$status,$label);}
}
function audit_queries(PDO $pdo):int {return (int)$pdo->query("SHOW SESSION STATUS LIKE 'Questions'")->fetch()['Value'];}
try {
    $s=$pdo->prepare("INSERT INTO usuario(nome,email,senha_hash,perfil_entrada,ativo) VALUES ('Auditoria',? ,?,'administrador',1)");
    $s->execute(['audit-'.bin2hex(random_bytes(8)).'@example.test',password_hash(bin2hex(random_bytes(24)),PASSWORD_DEFAULT)]);
    $uid=(int)$pdo->lastInsertId();
    $user=$pdo->query('SELECT * FROM usuario WHERE id_usuario='.$uid)->fetch();auth_establish($user);
    for($i=0;$i<10;$i++){
        $pdo->exec("INSERT INTO horta(nome) VALUES ('Auditoria de carga')");$ids[]=(int)$pdo->lastInsertId();
        $s=$pdo->prepare("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'proprietario')");$s->execute([$uid,end($ids)]);
    }
    $input=['hortas'=>$ids,'categorias'=>['resumo_geral'],'data_inicial'=>'2026-11-01','data_final'=>'2026-11-30'];
    $filter=reports_filters($input);
    $otherConfig=database_configuration();
    $other=new PDO($otherConfig['dsn'],$otherConfig['user'],$otherConfig['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
    foreach(['data','pdf'] as $kind){
        $lock=reports_lock_name($pdo,$kind,$uid);
        audit_check(strlen($lock)<=64,'nome de trava compatível com MariaDB: '.$kind);
        $s=$other->prepare('SELECT GET_LOCK(?,0)');$s->execute([$lock]);
        audit_error($kind==='data'?fn()=>reports_generate($input):fn()=>report_pdf_generate($input),409,'concorrência entre conexões bloqueada: '.$kind);
        $s=$other->prepare('SELECT RELEASE_LOCK(?)');$s->execute([$lock]);
    }
    putenv('HYDROPONEX_REPORT_DATA_REQUESTS=1');
    reports_generate($input);
    audit_error(fn()=>reports_generate($input),429,'limitação de chamadas persiste no banco');
    $s=$other->prepare('SELECT IS_FREE_LOCK(?)');$s->execute([reports_lock_name($pdo,'data',$uid)]);
    audit_check((int)$s->fetchColumn()===1&&!$pdo->inTransaction(),'limite libera trava e transação');
    putenv('HYDROPONEX_REPORT_DATA_REQUESTS=1000');
    putenv('HYDROPONEX_REPORT_MAX_GROUPS=1');
    audit_error(fn()=>reports_generate($input),413,'excesso de grupos rejeita integralmente antes de fetch sem limite');
    audit_check(!$pdo->inTransaction(),'excesso de volume desfaz snapshot');
    putenv('HYDROPONEX_REPORT_MAX_GROUPS=1000');
    audit_check(count(reports_generate($input)['hortas'])===10,'nova coleta funciona depois de rejeição');
    putenv('HYDROPONEX_REPORT_QUERY_SECONDS=1');
    $source=['from'=>'horta h','horta'=>'h.id_horta','metrics'=>'COUNT(*) registros,SLEEP(2) probe'];
    $start=microtime(true);
    try {reports_rows($pdo,$source,$filter,false);throw new RuntimeException('Consulta sem limite de tempo.');}
    catch(PDOException $error){audit_check(in_array((int)($error->errorInfo[1]??0),[1969,3024],true)&&microtime(true)-$start<1.8,'limite de consulta realmente interrompe MariaDB');}
    putenv('HYDROPONEX_REPORT_QUERY_SECONDS=5');
    $s=$pdo->prepare('DELETE FROM usuario_horta WHERE id_usuario=? AND id_horta=?');$s->execute([$uid,$ids[0]]);
    audit_error(fn()=>reports_authorized_gardens($ids),404,'revalidação final rejeita revogação sem resultado parcial');
    $s=$pdo->prepare("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'proprietario')");$s->execute([$uid,$ids[0]]);
    // Mesmo número de consultas para uma e dez hortas, com todas as categorias.
    $full=array_replace($input,['categorias'=>REPORT_CATEGORIES]);
    $before=audit_queries($pdo);reports_generate(array_replace($full,['hortas'=>[$ids[0]]]));$one=audit_queries($pdo)-$before;
    $before=audit_queries($pdo);reports_generate($full);$ten=audit_queries($pdo)-$before;
    audit_check($one===$ten,'ausência de N+1: '.$one.' consultas para 1 e '.$ten.' para 10 hortas');
    // 10.000 plantas atuais; volume da base cresce, saída permanece agregada.
    $digits='(SELECT 0 n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9)';
    $insert=$pdo->prepare("INSERT INTO planta(id_horta,nome,localizacao) SELECT ?,CONCAT('Carga ',a.n,b.n,c.n),'B1' FROM $digits a CROSS JOIN $digits b CROSS JOIN $digits c");
    $pdo->beginTransaction();foreach($ids as $id)$insert->execute([$id]);$pdo->commit();
    $start=microtime(true);$large=reports_generate($full);$elapsed=microtime(true)-$start;
    audit_check($large['consolidado']['indicadores']['plantas_ativas']['valor']===10000,'10.000 plantas agregadas sem perda nem truncamento');
    echo 'MÉTRICA: coleta com 10 hortas/10.000 plantas = '.round($elapsed,3).' s; pico PHP = '.round(memory_get_peak_usage(true)/1048576,1)." MiB\n";
    $plan=$pdo->query('EXPLAIN SELECT id_horta,COUNT(*) FROM planta WHERE id_horta IN ('.implode(',',$ids).') GROUP BY id_horta')->fetchAll();
    echo 'PLANO: '.json_encode($plan,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)."\n";
    putenv('HYDROPONEX_REPORT_PDF_REQUESTS=1');
    $pdfInput=array_replace($input,['hortas'=>[$ids[0]],'categorias'=>['resumo_geral']]);
    $start=microtime(true);$pdf=report_pdf_generate($pdfInput);
    audit_check(str_starts_with($pdf['bytes'],'%PDF-'),'geração PDF completa sob controle de recursos');
    echo 'MÉTRICA: PDF de resumo = '.round(microtime(true)-$start,3).' s; '.strlen($pdf['bytes']).' bytes; pico PHP = '.round(memory_get_peak_usage(true)/1048576,1)." MiB\n";
    audit_error(fn()=>report_pdf_generate($pdfInput),429,'cota de PDF independente da cota de coleta');
    echo "$checks verificações de auditoria aprovadas.\n";
} finally {
    if($pdo->inTransaction())$pdo->rollBack();
    if($ids){$marks=implode(',',array_fill(0,count($ids),'?'));
        foreach(['planta','usuario_horta','horta'] as $table){$s=$pdo->prepare("DELETE FROM $table WHERE id_horta IN ($marks)");$s->execute($ids);}}
    if($uid){$s=$pdo->prepare('DELETE FROM usuario WHERE id_usuario=?');$s->execute([$uid]);}
    if(session_status()===PHP_SESSION_ACTIVE)session_destroy();
    foreach(glob($sessions.'/*') as $file)unlink($file);rmdir($sessions);
}
