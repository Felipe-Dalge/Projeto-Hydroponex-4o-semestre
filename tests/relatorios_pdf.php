<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$sessions = sys_get_temp_dir().'/hx-pdf-test-'.bin2hex(random_bytes(6));
mkdir($sessions,0700);
session_save_path($sessions);
register_shutdown_function(static function () use ($sessions): void {
    if (session_status()===PHP_SESSION_ACTIVE) session_destroy();
    foreach(glob($sessions.'/*') as $file) unlink($file);
    rmdir($sessions);
});
require_once __DIR__.'/../public/php/services/report_pdf.php';
$checks=0;
function pdf_check(bool $value,string $name): void {
    global $checks;
    if(!$value) throw new RuntimeException($name);
    $checks++; echo "OK: $name\n";
}
$report = [
    'contrato'=>'hydroponex.relatorios.v1', 'responsavel'=>['nome'=>'Administrador de demonstração'],
    'emitido_em'=>'2026-12-01T12:30:00Z',
    'filtros'=>['data_inicial'=>'2026-11-01','data_final'=>'2026-11-30'],
    'consolidado'=>['categorias'=>[]], 'hortas'=>[],
    'notas'=>['Exemplo fictício para validação visual; não representa inspeções reais.',
        'Estado atual não é estado histórico. Histórico de alterações de plantas indisponível.',
        'Registros insuficientes não comprovam ausência de ocorrências.'],
];
$categorySet=[];
foreach(reports_sources() as $category=>$sources) {
    foreach($sources as $name=>$source) $categorySet[$category]['series'][$name]=reports_series($source,[]);
}
$categorySet['alteracoes_plantas']=['status'=>'indisponivel','motivo'=>'Histórico indisponível: não existe auditoria de alterações, exclusões e transferências das plantas.'];
$categorySet['resumo_geral']['series']['plantas']=reports_series(['natureza'=>'estado_atual'],[
    ['registros'=>12,'plantas_ativas'=>10,'plantas_arquivadas'=>2]]);
$categorySet['plantas_alerta']['series']['plantas']=reports_series(['natureza'=>'estado_atual'],[
    ['status_planta'=>'Alerta','registros'=>2]]);
$categorySet['monitoramento']['series']['leituras']=reports_series(['natureza'=>'historico_registrado','time'=>'m.data_hora'],[
    ['tipo_medicao'=>'ph','unidade'=>'pH','origem'=>'manual','registros'=>3,'media'=>'6.250000','minimo'=>'5.500000','maximo'=>'7.000000','fora_limites'=>1,'com_limites'=>2],
    ['tipo_medicao'=>'temperatura','unidade'=>'°C','origem'=>'simulacao','registros'=>1,'media'=>'24.000000','fora_limites'=>0,'com_limites'=>0]]);
$categorySet['consumo_agua']['series']['consumos']=reports_series(['natureza'=>'historico_registrado','time'=>'c.data_consumo'],[
    ['origem'=>'manual','registros'=>2,'volume_l'=>'12.500'],['origem'=>'simulacao','registros'=>1,'volume_l'=>'3.250']]);
$categorySet['tarefas']['series']['eventos']=reports_series(['natureza'=>'historico_registrado','time'=>'th.criado_em'],[
    ['evento'=>'aprovacao','registros'=>3,'tarefas_distintas'=>2]]);
$categorySet['tarefas']['series']['situacao_atual']=reports_series(['natureza'=>'estado_atual'],[
    ['estado'=>'pendente','registros'=>4]]);
$categorySet['registros_operacionais']['series']['registros_horta']=reports_series(['natureza'=>'historico_registrado','time'=>'r.criado_em'],[
    ['tipo'=>'intervencao','registros'=>3]]);
$report['consolidado']['categorias']=$categorySet;
foreach([1,2] as $id)$report['hortas'][]=['id_horta'=>$id,'nome_atual'=>'Horta São João '.$id.' - demonstração','categorias'=>$categorySet];
$hostile=$report;
$hostile['hortas'][0]['nome_atual']='<img src="https://example.invalid/segredo"> <?php echo "não executar"; ?> '.str_repeat('Extenso',28);
$html=report_pdf_html($hostile);
pdf_check(!str_contains($html,'<img src="https://')&&!str_contains($html,'<?php echo'), 'nomes escapados sem HTML/PHP executável');
pdf_check(str_contains($html,'&lt;img')&&str_contains($html,'Aplicações de nutrientes'), 'conteúdo literal e categorias presentes');
$summary=report_pdf_summary($report['consolidado'],2);
pdf_check($summary['Tarefas com aprovação registrada no período · distintas']==='2','conclusões usam tarefas distintas do serviço, não quantidade de ações');
pdf_check(str_contains($summary['Consumo registrado de água (L) · período, por origem'],'manual')&&str_contains($summary['Consumo registrado de água (L) · período, por origem'],'simulacao'),'origens não somadas no resumo');
pdf_check($summary['Plantas em alerta · estado atual']===(string)reports_indicators($report['consolidado'])['plantas_alerta']['valor'],'PDF e contrato compartilham o indicador de alerta');
pdf_check(str_contains($summary['Medições fora dos limites · período, por origem e unidade'],'Não disponível: sem limites registrados'),'leituras sem limites não são apresentadas como zero alertas');
pdf_check(report_pdf_indicator(['categorias'=>['plantas_alerta'=>['series'=>['plantas'=>reports_series(['natureza'=>'estado_atual'],[])]]]],'plantas_alerta','plantas','registros')==='0','inventário vazio consistente entre PDF e prévia');
pdf_check(str_contains(report_pdf_html($report),'Não há registros desta fonte no período.'),'categorias vazias com aviso explícito');
pdf_check(str_contains($html,'&#32;'),'quebra de nomes extensos sem corte horizontal');
$long=implode('; ',array_fill(0,100,'6 (outro / unidade fictícia / simulacao)'));
$chunks=report_pdf_chunks($long);
pdf_check(implode('',$chunks)===$long && max(array_map(static fn(string $v): int=>mb_strlen($v,'UTF-8'),$chunks))<=220,'resumos extensos divididos em linhas sem perder conteúdo');
try {report_pdf_generate([]);throw new RuntimeException('Visitante aceito.');}
catch(AuthApiException $error){pdf_check($error->status===401,'gerador exige autenticação por conta própria');}
$large=$report;
$large['consolidado']['categorias']['resumo_geral']['series']['plantas']['linhas']=array_fill(0,201,['registros'=>1]);
try {report_pdf_render($large);throw new RuntimeException('Volume aceito.');}
catch(AuthApiException $error){pdf_check($error->status===413,'limite de volume antes de renderizar');}
putenv('HYDROPONEX_REPORT_PDF_ROWS=201');
try {report_pdf_render($report);throw new RuntimeException('Teto de segurança desrespeitado.');}
catch(AuthApiException $error){pdf_check($error->status===503,'configuração não amplia PDF além do teto validado');}
putenv('HYDROPONEX_REPORT_PDF_ROWS');
$before=glob(sys_get_temp_dir().'/hydroponex-pdf-*');
report_pdf_autoload();
$options=report_pdf_options(sys_get_temp_dir());
pdf_check(!$options->getIsRemoteEnabled()&&!$options->getIsPhpEnabled()&&!$options->getIsJavascriptEnabled(),'renderizador desativa rede e execução de PHP/JavaScript');
pdf_check(array_keys($options->getAllowedProtocols())===['data://'],'renderizador rejeita protocolos de arquivos locais e URLs HTTP');
// Tentativas reais de acesso: o servidor canário externo registra qualquer conexão indevida.
$canary = getenv('HYDROPONEX_TEST_CANARY') ?: 'http://127.0.0.1:1/nao-acessar';
$probe = new \Dompdf\Dompdf($options);
$GLOBALS['_dompdf_warnings']=[];
$localCanary=tempnam(sys_get_temp_dir(),'hx-pdf-canary-');
file_put_contents($localCanary,'Conteúdo privado que não deve ser lido.');
$localUrl='file://'.str_replace('\\','/',$localCanary);
try {
    $probe->loadHtml('<img src="'.htmlspecialchars($canary,ENT_QUOTES).'"> <img src="'.htmlspecialchars($localUrl,ENT_QUOTES).'">');
    $probe->render();
} finally {unlink($localCanary);}
$warnings = implode(' ', $GLOBALS['_dompdf_warnings'] ?? []);
pdf_check(substr_count($warnings,'not supported')>=2,'requisições HTTP e arquivo local realmente rejeitadas pelo renderizador');
unset($probe);
$bytes=report_pdf_render($report);
pdf_check(str_starts_with($bytes,'%PDF-')&&str_contains(substr($bytes,-100),'%%EOF'),'PDF válido em memória');
pdf_check(glob(sys_get_temp_dir().'/hydroponex-pdf-*')===$before,'temporários removidos');
$crashFolder=sys_get_temp_dir().'/hydroponex-pdf-'.bin2hex(random_bytes(16));
mkdir($crashFolder,0700);file_put_contents($crashFolder.'/cache.dat','cache de fonte fictício');
$child='session_save_path('.var_export(sys_get_temp_dir(),true).');require '.var_export(__DIR__.'/../public/php/services/report_pdf.php',true).';'
    .'register_shutdown_function("report_pdf_cleanup",'.var_export($crashFolder,true).');'
    .'register_shutdown_function(static function(){session_destroy();});trigger_error("Falha intencional de teste",E_USER_ERROR);';
try {
    $process=proc_open([PHP_BINARY,'-r',$child],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
    if(!is_resource($process))throw new RuntimeException('Processo de teste indisponível.');
    fclose($pipes[0]);stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);
    $exit=proc_close($process);
    pdf_check($exit!==0&&!is_dir($crashFolder),'limpeza no encerramento PHP depois de falha fatal');
} finally {report_pdf_cleanup($crashFolder);}
if(in_array('--carga',$argv,true)) {
    $stress=$report;$stress['hortas'][]=['id_horta'=>3,'nome_atual'=>'Horta de carga 3','categorias'=>[]];
    $rows=[];
    for($i=0;$i<100;$i++)$rows[]=['tipo_medicao'=>'outro','unidade'=>'grupo'.$i,'origem'=>'simulacao',
        'registros'=>1,'coletas'=>1,'sensores'=>1,'minimo'=>'6.000000','maximo'=>'6.000000','media'=>'6.000000',
        'com_limites'=>1,'fora_limites'=>0,'primeira_medicao'=>'2026-11-01 00:00:00','ultima_medicao'=>'2026-11-01 00:00:00'];
    $stress['consolidado']=['categorias'=>['monitoramento'=>['series'=>['leituras'=>reports_series(['natureza'=>'historico_registrado'],$rows)]]]];
    foreach(array_chunk($rows,34) as $i=>$part)$stress['hortas'][$i]['categorias']=['monitoramento'=>['series'=>['leituras'=>reports_series(['natureza'=>'historico_registrado'],$part)]]];
    $start=microtime(true);$loaded=report_pdf_render($stress);
    pdf_check(str_starts_with($loaded,'%PDF-')&&glob(sys_get_temp_dir().'/hydroponex-pdf-*')===$before,'PDF válido com 200 grupos, três hortas e limpeza');
    if(isset($argv[2]))file_put_contents($argv[2].'/carga.pdf',$loaded);
    echo 'MÉTRICA PDF 200 grupos: '.round(microtime(true)-$start,3).' s; '.strlen($loaded).' bytes; pico PHP '.round(memory_get_peak_usage(true)/1048576,1)." MiB\n";
}
if(isset($argv[1]) && $argv[1]!=='--carga') {
    if(!is_dir($argv[1]))mkdir($argv[1],0700,true);
    file_put_contents($argv[1].'/multiplas.pdf',$bytes);
    $single=$report;$single['hortas']=[$report['hortas'][0]];
    file_put_contents($argv[1].'/uma.pdf',report_pdf_render($single));
    $empty=$single;$empty['consolidado']['categorias']=['consumo_agua'=>['series'=>['consumos'=>reports_series(['natureza'=>'historico_registrado'],[])]]];
    $empty['hortas'][0]['categorias']=$empty['consolidado']['categorias'];
    file_put_contents($argv[1].'/vazia.pdf',report_pdf_render($empty));
    file_put_contents($argv[1].'/extensa.pdf',report_pdf_render($hostile));
}
echo "$checks verificações de PDF aprovadas.\n";
