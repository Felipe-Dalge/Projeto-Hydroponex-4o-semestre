<?php
declare(strict_types=1);

/** Normalização única de disponibilidade para prévia e PDF, sem novas consultas. */
function reports_indicator(array $scope, string $category, string $series, string $metric = 'registros', ?array $group = null): array
{
    $source = $scope['categorias'][$category]['series'][$series] ?? null;
    if ($source === null) return ['valor'=>null,'status'=>'nao_selecionado','natureza'=>null];
    $current = $source['natureza'] === 'estado_atual';
    if ($source['status'] === 'sem_registros') {
        return ['valor'=>$current?0:null,'status'=>$current?'disponivel':'sem_registros','natureza'=>$source['natureza']];
    }
    if ($group === null && $metric === 'registros') $value = $source['registros'];
    else {
        $rows = $group === null ? $source['linhas'] : array_values(array_filter($source['linhas'],
            static fn(array $row): bool => ($row[$group[0]] ?? null) === $group[1]));
        $value = $rows ? ($rows[0][$metric] ?? null) : 0;
    }
    return ['valor'=>$value,'status'=>$value===null?'indisponivel':'disponivel','natureza'=>$source['natureza']];
}

function reports_indicators(array $scope): array
{
    $definitions = [
        'plantas_ativas'=>['Plantas ativas · estado atual','resumo_geral','plantas','plantas_ativas',null],
        'plantas_alerta'=>['Plantas em alerta · estado atual','plantas_alerta','plantas','registros',['status_planta','Alerta']],
        'medicoes'=>['Leituras registradas · período, inclui simulações','monitoramento','leituras','registros',null],
        'tarefas'=>['Tarefas · estado atual','tarefas','situacao_atual','registros',null],
        'intervencoes_horta'=>['Intervenções da horta · data do registro','registros_operacionais','registros_horta','registros',['tipo','intervencao']],
        'intervencoes_tarefas'=>['Intervenções em tarefas · data da realização','registros_operacionais','trabalho_tarefas','registros',['tipo','intervencao']],
    ];
    $result = [];
    foreach ($definitions as $key=>[$label,$category,$series,$metric,$group]) {
        $result[$key] = ['rotulo'=>$label,...reports_indicator($scope,$category,$series,$metric,$group)];
    }
    return $result;
}
