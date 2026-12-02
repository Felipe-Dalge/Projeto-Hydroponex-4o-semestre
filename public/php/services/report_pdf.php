<?php
declare(strict_types=1);
require_once __DIR__ . '/reports.php';

const REPORT_PDF_MAX_GARDENS = 10;
const REPORT_PDF_MAX_ROWS = 200;
const REPORT_PDF_LABELS = [
    'resumo_geral'=>'Resumo geral', 'alteracoes_plantas'=>'Alterações nas plantas',
    'plantas_alerta'=>'Plantas em alerta', 'monitoramento'=>'Monitoramento e medições',
    'consumo_agua'=>'Consumo de água', 'aplicacoes_nutrientes'=>'Aplicações de nutrientes',
    'infraestrutura'=>'Infraestrutura', 'tarefas'=>'Tarefas', 'registros_operacionais'=>'Intervenções e registros operacionais',
    'hortas'=>'Hortas', 'plantas'=>'Plantas', 'leituras'=>'Leituras', 'consumos'=>'Consumos',
    'aplicacoes'=>'Aplicações', 'reservatorios'=>'Reservatórios', 'estruturas'=>'Estruturas', 'sensores'=>'Sensores',
    'criadas'=>'Criações registradas', 'eventos'=>'Eventos auditados', 'marcos_migracao'=>'Marcos de migração',
    'situacao_atual'=>'Situação atual', 'registros_horta'=>'Registros da horta', 'trabalho_tarefas'=>'Trabalho nas tarefas',
    'estado_atual'=>'Estado atual na emissão', 'historico_registrado'=>'Registros do período',
    'marco_migracao'=>'Marco técnico no período', 'registros'=>'Registros',
    'plantas_ativas'=>'Plantas ativas', 'plantas_arquivadas'=>'Plantas arquivadas',
    'areas_conhecidas'=>'Hortas com área informada', 'area_informada_m2'=>'Área informada (m²)',
    'status_planta'=>'Condição atual', 'tipo_medicao'=>'Parâmetro', 'unidade'=>'Unidade', 'origem'=>'Origem',
    'coletas'=>'Coletas distintas', 'minimo'=>'Mínimo', 'maximo'=>'Máximo', 'media'=>'Média',
    'com_limites'=>'Leituras com limites registrados', 'fora_limites'=>'Leituras fora dos limites da coleta',
    'primeira_medicao'=>'Primeira medição (UTC)', 'ultima_medicao'=>'Última medição (UTC)',
    'dias_com_registro'=>'Dias distintos com registro', 'volume_l'=>'Volume registrado (L)',
    'id_nutriente'=>'Identificador do nutriente', 'nome'=>'Nome atual', 'quantidade'=>'Quantidade na unidade indicada',
    'capacidade_l'=>'Capacidade atual (L)', 'niveis_conhecidos'=>'Níveis informados',
    'nivel_informado_l'=>'Soma dos níveis conhecidos (L)', 'unidades'=>'Unidades de estrutura',
    'status'=>'Estado atual', 'estado'=>'Estado atual', 'evento'=>'Evento auditado', 'tipo'=>'Tipo de registro',
    'tarefas_distintas'=>'Tarefas distintas neste evento',
];

function report_pdf_escape(mixed $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function report_pdf_label(string $key): string { return REPORT_PDF_LABELS[$key] ?? $key; }

function report_pdf_value(mixed $value): string
{
    if ($value === null) return 'Não disponível';
    // Espaços de apresentação em palavras muito longas: o Dompdf não quebra U+200B fora de tabelas.
    $parts = preg_split('/(\s+)/u',(string)$value,-1,PREG_SPLIT_DELIM_CAPTURE);
    return implode('',array_map(static function (string $part): string {
        if (mb_strlen($part,'UTF-8')<16) return report_pdf_escape($part);
        return implode('&#32;',array_map('report_pdf_escape',mb_str_split($part,8,'UTF-8')));
    },$parts));
}

function report_pdf_series(array $scope, string $category, string $series): ?array
{
    return $scope['categorias'][$category]['series'][$series] ?? null;
}

function report_pdf_indicator(array $scope, string $category, string $series, string $metric, ?array $match = null): string
{
    $data = report_pdf_series($scope, $category, $series);
    if ($data === null) return 'Categoria não selecionada';
    if ($data['status'] === 'sem_registros') return $data['natureza']==='estado_atual'?'0':'Sem registros no período';
    $values = [];
    foreach ($data['linhas'] as $row) {
        if ($match !== null && ($row[$match[0]] ?? null) !== $match[1]) continue;
        $suffix = [];
        foreach (['tipo_medicao','unidade','origem'] as $dimension) {
            if (isset($row[$dimension])) $suffix[] = $row[$dimension];
        }
        $value = $row[$metric] ?? null;
        $values[] = ($metric==='fora_limites' && (int)($row['com_limites']??0)===0 ? 'Não disponível: sem limites registrados' : ($value === null ? 'Não disponível' : (string)$value))
            . ($suffix ? ' (' . implode(' / ', $suffix) . ')' : '');
    }
    return $values ? implode('; ', $values) : '0';
}

function report_pdf_summary(array $scope, int $gardens): array
{
    $changes = $scope['categorias']['alteracoes_plantas'] ?? null;
    $unavailable = $changes === null ? 'Categoria não selecionada' : 'Histórico indisponível; consulte as limitações.';
    $shared = [];
    foreach ($scope['indicadores'] ?? reports_indicators($scope) as $indicator) {
        $shared[$indicator['rotulo']] = match ($indicator['status']) {
            'disponivel'=>(string)$indicator['valor'],
            'nao_selecionado'=>'Categoria não selecionada',
            'sem_registros'=>'Sem registros no período',
            default=>'Não disponível',
        };
    }
    return [
        'Hortas selecionadas' => (string)$gardens,
        ...$shared,
        'Plantas cadastradas no período' => $unavailable,
        'Plantas removidas ou transferidas no período' => $unavailable,
        'Medições fora dos limites · período, por origem e unidade' => report_pdf_indicator($scope,'monitoramento','leituras','fora_limites'),
        'Consumo registrado de água (L) · período, por origem' => report_pdf_indicator($scope,'consumo_agua','consumos','volume_l'),
        'Tarefas com aprovação registrada no período · distintas' => report_pdf_indicator($scope,'tarefas','eventos','tarefas_distintas',['evento','aprovacao']),
        'Tarefas pendentes · estado atual' => report_pdf_indicator($scope,'tarefas','situacao_atual','registros',['estado','pendente']),
    ];
}

/** Linhas de tabela não se dividem no Dompdf: valores extensos precisam de várias linhas. */
function report_pdf_chunks(string $value): array
{
    $chunks=[];$current='';
    foreach(preg_split('/(?<=; )/u',$value) as $part) {
        if(mb_strlen($current.$part,'UTF-8')>220 && $current!=='') {$chunks[]=$current;$current='';}
        while(mb_strlen($part,'UTF-8')>220) {
            $chunks[]=mb_substr($part,0,220,'UTF-8');$part=mb_substr($part,220,null,'UTF-8');
        }
        $current.=$part;
    }
    if($current!=='' || !$chunks)$chunks[]=$current;
    return $chunks;
}

function report_pdf_autoload(): void
{
    foreach (['dom','mbstring','gd'] as $extension) {
        if (!extension_loaded($extension)) auth_error(503, 'Geração PDF indisponível. Confira as extensões PHP no guia de instalação.');
    }
    $autoload = hydroponex_setting('HYDROPONEX_PDF_AUTOLOAD') ?: (getenv('HYDROPONEX_PDF_AUTOLOAD')
        ?: (hydroponex_setting('HYDROPONEX_MAIL_AUTOLOAD') ?: (getenv('HYDROPONEX_MAIL_AUTOLOAD') ?: dirname(__DIR__,3).'/vendor/autoload.php')));
    $path = realpath($autoload);
    $public = realpath(dirname(__DIR__,2));
    if (!$path || !$public || strncasecmp($path,$public.DIRECTORY_SEPARATOR,strlen($public)+1)===0) {
        auth_error(503, 'Dependências PDF indisponíveis. Confira a instalação Composer.');
    }
    require_once $path;
    if (!class_exists(\Dompdf\Dompdf::class)) auth_error(503, 'Dependências PDF indisponíveis. Atualize a instalação Composer.');
}

/** Template fixo, somente dados do contrato; sem consultas, recursos remotos ou HTML do cliente. */
function report_pdf_html(array $report): string
{
    $logo = file_get_contents(dirname(__DIR__,2).'/assets/images/ImagemLogoSite.png');
    if ($logo === false) throw new RuntimeException('Identidade visual indisponível.');
    $logo = 'data:image/png;base64,'.base64_encode($logo);
    $css = file_get_contents(__DIR__.'/../templates/reports/report.css');
    ob_start();
    try { require __DIR__.'/../templates/reports/report.php'; return (string)ob_get_contents(); }
    finally { ob_end_clean(); }
}

function report_pdf_render(array $report): string
{
    $rows = 0;
    foreach ([$report['consolidado'], ...$report['hortas']] as $scope) {
        foreach ($scope['categorias'] as $category) {
            foreach ($category['series'] ?? [] as $series) $rows += count($series['linhas']);
        }
    }
    if ($rows > reports_limit('HYDROPONEX_REPORT_PDF_ROWS',REPORT_PDF_MAX_ROWS,1,REPORT_PDF_MAX_ROWS)) auth_error(413, 'Relatório muito extenso para PDF. Reduza as hortas, categorias ou o período.');
    report_pdf_autoload();
    $html = report_pdf_html($report);
    if (strlen($html)>3*1024*1024) auth_error(413, 'Relatório muito extenso para PDF.');
    $temporary = sys_get_temp_dir().'/hydroponex-pdf-'.bin2hex(random_bytes(16));
    $public = realpath(dirname(__DIR__,2));
    $tempRoot = realpath(sys_get_temp_dir());
    if (!$tempRoot || strncasecmp($tempRoot,$public,strlen($public))===0 || preg_match('~(?:^|/)htdocs(?:/|$)~i',str_replace('\\','/',$tempRoot))) auth_error(503,'Configure temporários PDF fora da pasta pública.');
    if (!mkdir($temporary,0700)) auth_error(503,'Diretório temporário de PDF indisponível.');
    // O encerramento normal/erro usa finally; shutdown também cobre timeout PHP.
    // Interrupção forçada do processo pelo SO não permite garantir esta limpeza.
    register_shutdown_function('report_pdf_cleanup',$temporary);
    try {
        $options = report_pdf_options($temporary);
        $pdf = new \Dompdf\Dompdf($options);
        $pdf->setPaper('A4','portrait');
        $pdf->loadHtml($html,'UTF-8');
        $pdf->render();
        $canvas = $pdf->getCanvas();
        $font = $pdf->getFontMetrics()->getFont('DejaVu Sans','normal');
        $date = (new DateTimeImmutable($report['emitido_em']))->format('d/m/Y H:i').' UTC';
        $canvas->page_text(43,805,'Hydroponex | '.$date.' | Página {PAGE_NUM} de {PAGE_COUNT}',$font,8,[.25,.3,.35]);
        $bytes = $pdf->output();
        if (!str_starts_with($bytes,'%PDF-') || strlen($bytes)>8*1024*1024) auth_error(413,'Documento excedeu o limite de saída PDF.');
        return $bytes;
    } finally {
        unset($pdf);
        // Pasta aleatória criada por esta requisição; o PDF só existiu em memória.
        report_pdf_cleanup($temporary);
    }
}

/** Exclusivamente a pasta aleatória privada criada por esta requisição. */
function report_pdf_cleanup(string $temporary): void
{
    if (!is_dir($temporary)) return;
    foreach (glob($temporary.'/*') as $file) if (is_file($file)) unlink($file);
    rmdir($temporary);
}

function report_pdf_options(string $temporary): \Dompdf\Options
{
    $options = new \Dompdf\Options();
    $options->setIsRemoteEnabled(false);
    $options->setIsPhpEnabled(false);
    $options->setIsJavascriptEnabled(false);
    $options->setAllowedProtocols(['data://']);
    $options->setChroot([$temporary]);
    $options->setTempDir($temporary);
    $options->setFontCache($temporary);
    $options->setDefaultFont('DejaVu Sans');
    return $options;
}

function report_pdf_generate(array $input): array
{
    require_authenticated_user();
    $filter = reports_filters($input);
    if (count($filter['hortas'])>REPORT_PDF_MAX_GARDENS) auth_error(413,'Selecione no máximo 10 hortas por PDF.');
    return reports_guard('pdf',static function () use ($input,$filter): array {
        set_time_limit(60);
        $report = reports_generate($input);
        $bytes = report_pdf_render($report);
        // Revalidação depois do trabalho de renderização, fora da transação de leitura.
        reports_authorized_gardens($filter['hortas']);
        return ['bytes'=>$bytes,
            'filename'=>'hydroponex_relatorio_'.$filter['data_inicial'].'_'.$filter['data_final'].'.pdf'];
    });
}
