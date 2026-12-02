<?php
declare(strict_types=1);
require_once __DIR__ . '/gardens.php';
require_once __DIR__ . '/report_controls.php';
require_once __DIR__ . '/report_indicators.php';

const REPORT_CATEGORIES = [
    'resumo_geral', 'alteracoes_plantas', 'plantas_alerta', 'monitoramento',
    'consumo_agua', 'aplicacoes_nutrientes', 'infraestrutura', 'tarefas', 'registros_operacionais',
];
const REPORT_MAX_GARDENS = 50;
const REPORT_MAX_DAYS = 366;
const REPORT_DATE_MIN = '1900-01-01';
const REPORT_DATE_MAX = '9998-12-31';

/** Datas civis em UTC, fim inclusivo na entrada e exclusivo nas consultas. */
function reports_filters(array $input): array
{
    if (array_diff(array_keys($input), ['hortas', 'data_inicial', 'data_final', 'categorias'])) {
        auth_error(422, 'Parâmetros de relatório não permitidos.');
    }
    $dates = [];
    foreach (['data_inicial', 'data_final'] as $field) {
        $value = $input[$field] ?? null;
        if (!is_string($value) || !preg_match('/\A[0-9]{4}-[0-9]{2}-[0-9]{2}\z/D', $value)) auth_error(422, 'Informe datas no formato AAAA-MM-DD.');
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('UTC'));
        if (!$date || $date->format('Y-m-d') !== $value || $value < REPORT_DATE_MIN || $value > REPORT_DATE_MAX) auth_error(422, 'Período com data inválida.');
        $dates[] = $date;
    }
    [$start, $end] = $dates;
    $days = (int)$start->diff($end)->format('%r%a') + 1;
    if ($days < 1 || $days > REPORT_MAX_DAYS) auth_error(422, 'Selecione um período de 1 a '.REPORT_MAX_DAYS.' dias, em ordem crescente.');
    $ids = $input['hortas'] ?? null;
    $categories = $input['categorias'] ?? null;
    if (!is_array($ids) || !array_is_list($ids) || count($ids) < 1 || count($ids) > REPORT_MAX_GARDENS) auth_error(422, 'Selecione de 1 a '.REPORT_MAX_GARDENS.' hortas.');
    $ids = array_map('garden_id', $ids);
    if (count(array_unique($ids)) !== count($ids)) auth_error(422, 'Não repita hortas na seleção.');
    sort($ids, SORT_NUMERIC);
    if (!is_array($categories) || !array_is_list($categories) || !$categories || count($categories) > count(REPORT_CATEGORIES)) auth_error(422, 'Selecione categorias válidas.');
    foreach ($categories as $category) {
        if (!is_string($category) || !in_array($category, REPORT_CATEGORIES, true)) auth_error(422, 'Categoria de relatório inválida.');
    }
    if (count(array_unique($categories)) !== count($categories)) auth_error(422, 'Não repita categorias.');
    return ['hortas' => $ids, 'categorias' => $categories, 'data_inicial' => $input['data_inicial'],
        'data_final' => $input['data_final'], 'inicio_utc' => $start->format('Y-m-d H:i:s'),
        'fim_exclusivo_utc' => $end->modify('+1 day')->format('Y-m-d H:i:s'), 'dias' => $days, 'fuso' => 'UTC'];
}

function reports_admin(): array
{
    $user = require_authenticated_user();
    $gardens = auth_accessible_gardens(database_connection(), (int)$user['id_usuario']);
    // A área administrativa é uma capacidade do perfil OU do vínculo, conforme account_areas.
    if (!in_array('administrativa', account_areas($user, $gardens), true)) auth_error(403, 'Acesso administrativo necessário.');
    return [$user, $gardens];
}

function reports_gardens(): array
{
    [, $gardens] = reports_admin();
    return array_values(array_map(static fn(array $garden): array => [
        'id_horta' => (int)$garden['id_horta'], 'nome' => $garden['nome'],
    ], array_filter($gardens, static fn(array $garden): bool => horta_allows($garden['papel'], 'relatorios.emitir'))));
}

/** A sessão e cada vínculo são relidos; nunca se aceita um subconjunto autorizado. */
function reports_authorized_gardens(array $ids): array
{
    [$user,$available] = reports_admin();
    $available = array_column($available,null,'id_horta');
    $gardens = [];
    foreach ($ids as $id) {
        $garden = $available[$id] ?? null;
        if ($garden === null) auth_error(404,'Horta não encontrada ou sem acesso.');
        if (!horta_allows($garden['papel'],'relatorios.emitir')) auth_error(403,'Você não tem permissão para esta operação.');
        $gardens[] = ['id_horta'=>$id,'nome_atual'=>$garden['nome'],'categorias'=>[]];
    }
    return [$user,$gardens];
}

/** Catálogo SQL fechado: nenhuma expressão SQL é recebida do cliente. */
function reports_sources(): array
{
    return [
        'resumo_geral' => ['hortas' => [
            'from' => 'horta h', 'horta' => 'h.id_horta', 'natureza' => 'estado_atual',
            'metrics' => 'COUNT(*) registros,COUNT(h.tamanho_m2) areas_conhecidas,SUM(h.tamanho_m2) area_informada_m2',
        ], 'plantas' => [
            'from' => 'planta p', 'horta' => 'p.id_horta', 'natureza' => 'estado_atual',
            'metrics' => "COUNT(*) registros,COUNT(CASE WHEN p.arquivada_em IS NULL THEN 1 END) plantas_ativas,
                COUNT(CASE WHEN p.arquivada_em IS NOT NULL THEN 1 END) plantas_arquivadas",
        ]],
        'plantas_alerta' => ['plantas' => [
            'from' => 'planta p', 'horta' => 'p.id_horta', 'natureza' => 'estado_atual',
            'where' => "p.arquivada_em IS NULL AND p.status_planta IN ('Atenção','Alerta')",
            'dimensions' => ['p.status_planta'], 'metrics' => 'COUNT(*) registros',
        ]],
        'monitoramento' => ['leituras' => [
            'from' => 'monitoramento m JOIN monitoramento_sensor ms ON ms.id_monitoramento=m.id_monitoramento AND ms.id_horta=m.id_horta',
            'horta' => 'm.id_horta', 'natureza' => 'historico_registrado', 'time' => 'm.data_hora',
            'dimensions' => ['ms.tipo_medicao', 'ms.unidade', 'm.origem'],
            'metrics' => "COUNT(*) registros,COUNT(DISTINCT m.id_monitoramento) coletas,
                COUNT(DISTINCT ms.id_sensor) sensores,MIN(ms.valor) minimo,MAX(ms.valor) maximo,AVG(ms.valor) media,
                COUNT(CASE WHEN ms.limite_min IS NOT NULL OR ms.limite_max IS NOT NULL THEN 1 END) com_limites,
                COUNT(CASE WHEN ms.valor<ms.limite_min OR ms.valor>ms.limite_max THEN 1 END) fora_limites,
                MIN(m.data_hora) primeira_medicao,MAX(m.data_hora) ultima_medicao",
        ]],
        'consumo_agua' => ['consumos' => [
            'from' => 'consumo_agua c', 'horta' => 'c.id_horta', 'natureza' => 'historico_registrado', 'time' => 'c.data_consumo',
            'dimensions' => ['c.origem'], 'metrics' => 'COUNT(*) registros,COUNT(DISTINCT c.data_consumo) dias_com_registro,SUM(c.volume_l) volume_l',
        ]],
        'aplicacoes_nutrientes' => ['aplicacoes' => [
            'from' => 'reservatorio_nutriente a JOIN reservatorio r ON r.id_reservatorio=a.id_reservatorio JOIN nutriente n ON n.id_nutriente=a.id_nutriente',
            'horta' => 'r.id_horta', 'natureza' => 'historico_registrado', 'time' => 'a.aplicado_em',
            'dimensions' => ['a.id_nutriente', 'n.nome', 'a.unidade'],
            'metrics' => 'COUNT(*) registros,SUM(a.quantidade) quantidade',
        ]],
        'infraestrutura' => [
            'reservatorios' => ['from' => 'reservatorio r', 'horta' => 'r.id_horta', 'natureza' => 'estado_atual',
                'metrics' => 'COUNT(*) registros,SUM(r.capacidade_l) capacidade_l,COUNT(r.nivel_atual_l) niveis_conhecidos,SUM(r.nivel_atual_l) nivel_informado_l'],
            'estruturas' => ['from' => 'estrutura e', 'horta' => 'e.id_horta', 'natureza' => 'estado_atual',
                'metrics' => 'COUNT(*) registros,SUM(e.qnt_unidade) unidades'],
            'sensores' => ['from' => 'sensor s', 'horta' => 's.id_horta', 'natureza' => 'estado_atual',
                'dimensions' => ['s.status'], 'metrics' => 'COUNT(*) registros'],
        ],
        'tarefas' => [
            'criadas' => ['from' => 'horta_tarefa t', 'horta' => 't.id_horta', 'natureza' => 'historico_registrado',
                'time' => 't.criado_em', 'metrics' => 'COUNT(*) registros'],
            'eventos' => ['from' => 'tarefa_historico th', 'horta' => 'th.id_horta', 'natureza' => 'historico_registrado',
                'time' => 'th.criado_em', 'where' => "th.evento<>'migracao'", 'dimensions' => ['th.evento'], 'metrics' => 'COUNT(*) registros,COUNT(DISTINCT th.id_tarefa) tarefas_distintas'],
            'marcos_migracao' => ['from' => 'tarefa_historico th', 'horta' => 'th.id_horta', 'natureza' => 'marco_migracao',
                'time' => 'th.criado_em', 'where' => "th.evento='migracao'", 'metrics' => 'COUNT(*) registros'],
            'situacao_atual' => ['from' => 'horta_tarefa t', 'horta' => 't.id_horta', 'natureza' => 'estado_atual',
                'dimensions' => ['t.estado'], 'metrics' => 'COUNT(*) registros'],
        ],
        'registros_operacionais' => [
            'registros_horta' => ['from' => 'horta_registro r', 'horta' => 'r.id_horta', 'natureza' => 'historico_registrado',
                'time' => 'r.criado_em', 'dimensions' => ['r.tipo'], 'metrics' => 'COUNT(*) registros'],
            'trabalho_tarefas' => ['from' => 'tarefa_intervencao i', 'horta' => 'i.id_horta', 'natureza' => 'historico_registrado',
                'time' => 'i.realizada_em', 'dimensions' => ['i.tipo'], 'metrics' => 'COUNT(*) registros'],
        ],
    ];
}

function reports_rows(PDO $pdo, array $source, array $filter, bool $individual, int $remaining = 1000): array
{
    $garden = $source['horta'];
    $dimensions = $source['dimensions'] ?? [];
    $group = $individual ? [$garden, ...$dimensions] : $dimensions;
    $select = ($individual ? "$garden AS id_horta," : '')
        . ($dimensions ? implode(',', $dimensions) . ',' : '') . $source['metrics'];
    $marks = implode(',', array_fill(0, count($filter['hortas']), '?'));
    $sql = 'SELECT ' . $select . ' FROM ' . $source['from'] . " WHERE $garden IN ($marks)";
    $params = $filter['hortas'];
    if (isset($source['where'])) $sql .= ' AND (' . $source['where'] . ')';
    if (isset($source['time'])) {
        $sql .= ' AND ' . $source['time'] . '>=? AND ' . $source['time'] . '<?';
        array_push($params, $filter['inicio_utc'], $filter['fim_exclusivo_utc']);
    }
    if ($group) $sql .= ' GROUP BY ' . implode(',', $group) . ' ORDER BY ' . implode(',', $group);
    // Limite + sentinela permite rejeitar integralmente, sem truncar um relatório.
    $sql .= ' LIMIT ' . ($remaining + 1);
    $seconds = reports_limit('HYDROPONEX_REPORT_QUERY_SECONDS',5,1,30);
    if (stripos((string)$pdo->getAttribute(PDO::ATTR_SERVER_VERSION),'MariaDB') !== false) {
        $sql = 'SET STATEMENT max_statement_time='.$seconds.' FOR '.$sql;
    } else {
        $sql = 'SELECT /*+ MAX_EXECUTION_TIME('.($seconds*1000).') */'.substr($sql,6);
    }
    $statement = $pdo->prepare($sql);
    $statement->execute($params);
    $rows = $statement->fetchAll();
    if (count($rows)===1 && (int)$rows[0]['registros']===0) $rows = [];
    if (count($rows)>$remaining) auth_error(413,'O relatório excedeu o limite de grupos. Reduza o período, hortas ou categorias. Nenhum resultado foi truncado.');
    return $rows;
}

function reports_series(array $source, array $rows): array
{
    $count = array_sum(array_map(static fn(array $row): int => (int)$row['registros'], $rows));
    if ($count === 0) $rows = []; // Uniformiza GROUP BY sem linhas e agregação global vazia.
    foreach ($rows as &$row) {
        unset($row['id_horta']);
        // DECIMAL (inclusive SUM/AVG) permanece string para consumidores não perderem precisão.
        foreach (['registros', 'tarefas_distintas', 'coletas', 'sensores', 'com_limites', 'fora_limites', 'dias_com_registro', 'niveis_conhecidos', 'areas_conhecidas', 'plantas_ativas', 'plantas_arquivadas'] as $field) {
            if (array_key_exists($field, $row)) $row[$field] = (int)$row[$field];
        }
    }
    unset($row);
    return ['natureza' => $source['natureza'], 'status' => $count ? 'com_registros' : 'sem_registros',
        'base_temporal' => $source['time'] ?? null, 'registros' => $count, 'linhas' => $rows];
}

/**
 * Entrada segura reutilizável por JSON, futura prévia e PDF. Identidade vem da sessão.
 * Snapshot único: autorizações e todas as consultas refletem a mesma leitura consistente.
 */
function reports_generate(array $input): array
{
    require_authenticated_user();
    $filter = reports_filters($input);
    return reports_guard('data',static fn(): array => reports_collect($filter));
}

/** Recebe exclusivamente filtros normalizados por reports_filters. */
function reports_collect(array $filter): array
{
    $pdo = database_connection();
    if ($pdo->inTransaction()) throw new LogicException('Relatório requer transação própria.');
    $pdo->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    $pdo->beginTransaction();
    try {
        [$user,$gardens] = reports_authorized_gardens($filter['hortas']);
        $result = [
            'contrato' => 'hydroponex.relatorios.v1',
            'responsavel' => ['nome' => $user['nome']],
            'emitido_em' => (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u\Z'),
            'filtros' => $filter, 'consolidado' => ['total_hortas' => count($gardens), 'categorias' => []], 'hortas' => $gardens,
            'notas' => [
                'Estado atual não é filtrado pelo período e não representa o estado em datas passadas.',
                'Sem registros significa ausência na base consultada; não comprova ausência de ocorrências reais.',
                'Origens de medições e consumos são separadas; simulações não representam medições reais.',
                'Não há garantia de cobertura completa do período nem auditoria geral contra alterações diretas no banco.',
                'Nomes de hortas e nutrientes são rótulos atuais, não snapshots históricos.',
                'Os registros de horta usam criado_em; o trabalho em tarefas usa realizada_em. Não somar as duas fontes como trabalhos únicos.',
                'Eventos de tarefas contam ações, não tarefas distintas; reaberturas e marcos de migração não equivalem a novas tarefas.',
                'Importações antigas podem ter criado_em preenchido na importação; este campo não comprova o início do cultivo.',
            ],
        ];
        $sources = reports_sources();
        $remaining = reports_limit('HYDROPONEX_REPORT_MAX_GROUPS',1000,1,5000);
        foreach ($filter['categorias'] as $category) {
            if ($category === 'alteracoes_plantas') {
                $section = ['status' => 'indisponivel', 'natureza' => 'historico_indisponivel', 'registros' => null,
                    'motivo' => 'Não existe auditoria de edições, transferências e estados anteriores das plantas. atualizado_em e arquivada_em não reconstroem esse histórico.'];
                $result['consolidado']['categorias'][$category] = $section;
                foreach ($result['hortas'] as &$garden) $garden['categorias'][$category] = $section;
                unset($garden);
                continue;
            }
            $result['consolidado']['categorias'][$category] = ['series' => []];
            foreach ($result['hortas'] as &$garden) $garden['categorias'][$category] = ['series' => []];
            unset($garden);
            foreach ($sources[$category] as $name => $source) {
                $individual = reports_rows($pdo, $source, $filter, true,$remaining);
                $remaining -= count($individual);
                $consolidated = reports_rows($pdo,$source,$filter,false,$remaining);
                $remaining -= count($consolidated);
                $result['consolidado']['categorias'][$category]['series'][$name] = reports_series($source,$consolidated);
                foreach ($result['hortas'] as &$garden) {
                    $rows = array_values(array_filter($individual, static fn(array $row): bool => (int)$row['id_horta'] === $garden['id_horta']));
                    $garden['categorias'][$category]['series'][$name] = reports_series($source, $rows);
                }
                unset($garden);
            }
        }
        $result['consolidado']['indicadores'] = reports_indicators($result['consolidado']);
        foreach ($result['hortas'] as &$garden) $garden['indicadores'] = reports_indicators($garden);
        unset($garden);
        $pdo->commit();
        // Fora do snapshot: revogação durante a coleta impede a entrega.
        reports_authorized_gardens($filter['hortas']);
        return $result;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ($error instanceof PDOException && in_array((int)($error->errorInfo[1]??0),[1969,3024],true)) {
            auth_error(503,'A consulta do relatório excedeu o tempo permitido. Reduza o escopo e tente novamente.');
        }
        throw $error;
    }
}
