<?php
declare(strict_types=1);
$sessionDirectory = sys_get_temp_dir() . '/hx-reports-unit-' . bin2hex(random_bytes(6));
if (!mkdir($sessionDirectory, 0700)) throw new RuntimeException('Pasta de sessão de teste indisponível.');
session_save_path($sessionDirectory);
register_shutdown_function(static function () use ($sessionDirectory): void {
    if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
    foreach (glob($sessionDirectory . '/*') as $file) unlink($file);
    rmdir($sessionDirectory);
});
require_once __DIR__ . '/../public/php/services/reports.php';
$checks = 0;
function check_report(bool $condition, string $label): void {
    global $checks;
    if (!$condition) throw new RuntimeException($label);
    $checks++;
    echo "OK: $label\n";
}
$valid = ['hortas' => [2, '1'], 'data_inicial' => '2024-02-01', 'data_final' => '2024-02-29', 'categorias' => REPORT_CATEGORIES];
$filter = reports_filters($valid);
check_report($filter['hortas'] === [1,2] && $filter['dias'] === 29, 'IDs normalizados e ano bissexto');
check_report($filter['fim_exclusivo_utc'] === '2024-03-01 00:00:00', 'último dia inclusivo por limite exclusivo');
check_report(reports_filters(array_replace($valid, ['data_inicial'=>'2024-01-01','data_final'=>'2024-12-31']))['dias'] === 366, 'limite de 366 dias');
$cases = [
    ['hortas'=>[]], ['hortas'=>range(1,51)], ['hortas'=>[1,'1']], ['hortas'=>[true]], ['hortas'=>[0]],
    ['hortas'=>['1 OR 1=1']], ['hortas'=>['4294967296']], ['hortas'=>['a'=>1]], ['hortas'=>'1'],
    ['categorias'=>[]], ['categorias'=>['tarefas','tarefas']], ['categorias'=>[[]]], ['categorias'=>['sql']],
    ['categorias'=>'tarefas'], ['data_final'=>'2024-02-30'], ['data_final'=>'2023-02-29'],
    ['data_inicial'=>'2024-03-01'], ['data_final'=>'2025-02-01'], ['data_inicial'=>null],
    ['data_inicial'=>'2024-2-01'], ['data_final'=>'2024-02-29T12:00:00Z'], ['id_usuario'=>1],
];
foreach ($cases as $case) {
    try { reports_filters(array_replace($valid,$case)); throw new RuntimeException('Entrada inválida aceita.'); }
    catch (AuthApiException $error) { check_report($error->status === 422, 'entrada inválida rejeitada: '.implode(',',array_keys($case))); }
}
$source = ['natureza'=>'historico_registrado','time'=>'c.data_consumo'];
$empty = reports_series($source, [['registros'=>0,'volume_l'=>null]]);
check_report($empty['status']==='sem_registros' && $empty['linhas']===[], 'ausência não produz soma zero');
$zero = reports_series($source, [['registros'=>1,'volume_l'=>'0.000']]);
check_report($zero['status']==='com_registros' && $zero['linhas'][0]['volume_l']==='0.000', 'zero registrado preservado com precisão decimal');
check_report(horta_allows('gestor','relatorios.emitir') && !horta_allows('agricultor','relatorios.emitir') && !horta_allows('leitor','relatorios.emitir'), 'permissão administrativa por vínculo');
$scope = ['categorias'=>['consumo_agua'=>['series'=>['consumos'=>$empty]],
    'resumo_geral'=>['series'=>['plantas'=>reports_series(['natureza'=>'estado_atual'],[])]],
    'plantas_alerta'=>['series'=>['plantas'=>reports_series(['natureza'=>'estado_atual'],[
        ['status_planta'=>'Atenção','registros'=>3],['status_planta'=>'Alerta','registros'=>2]])]]]];
check_report(reports_indicator($scope,'consumo_agua','consumos','volume_l')['valor']===null,'indicador histórico vazio não vira zero');
check_report(reports_indicators($scope)['plantas_ativas']['valor']===0,'inventário atual vazio apresenta zero verificável');
check_report(reports_indicators($scope)['plantas_alerta']['valor']===2,'alerta não inclui atenção no indicador compartilhado');
check_report(reports_indicators($scope)['medicoes']['status']==='nao_selecionado','categoria omitida não vira zero');
putenv('HYDROPONEX_REPORT_MAX_GROUPS=abc');
try {reports_limit('HYDROPONEX_REPORT_MAX_GROUPS',1000,1,5000);throw new RuntimeException('Configuração aceita.');}
catch(AuthApiException $error){check_report($error->status===503,'limite administrativo inválido falha fechado');}
putenv('HYDROPONEX_REPORT_MAX_GROUPS');
foreach ([static fn() => reports_generate([]), static fn() => reports_gardens()] as $operation) {
    try { $operation(); throw new RuntimeException('Serviço aceitou visitante.'); }
    catch (AuthApiException $error) { check_report($error->status === 401, 'serviço também exige autenticação sem passar pela API'); }
}
echo "$checks verificações unitárias aprovadas.\n";
