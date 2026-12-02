<?php
declare(strict_types=1);
require_once __DIR__ . '/../services/report_pdf.php';

auth_api(['GET', 'POST'], function (): void {
    require_authenticated_user();
    if ($_GET !== []) auth_error(422, 'Esta rota não aceita parâmetros na URL.');
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        send_json(['success' => true, 'data' => reports_gardens(), 'categorias' => REPORT_CATEGORIES,
            'limites' => ['dias'=>REPORT_MAX_DAYS,'hortas'=>REPORT_MAX_GARDENS,
                'hortas_pdf'=>REPORT_PDF_MAX_GARDENS,'data_min'=>REPORT_DATE_MIN,'data_max'=>REPORT_DATE_MAX]]);
    }
    require_csrf();
    $input = auth_body(['hortas', 'data_inicial', 'data_final', 'categorias']);
    send_json(['success' => true, 'data' => reports_generate($input)]);
});
