<?php
declare(strict_types=1);
require_once __DIR__ . '/../services/report_pdf.php';
auth_api(['POST'], function (): void {
    require_authenticated_user();
    require_csrf();
    if ($_GET !== []) auth_error(422,'Esta rota não aceita parâmetros na URL.');
    $result = report_pdf_generate(auth_body(['hortas','data_inicial','data_final','categorias']));
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="'.$result['filename'].'"');
    header('Cache-Control: private, no-store, no-cache, max-age=0');
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');
    header('Content-Security-Policy: sandbox');
    echo $result['bytes'];
    exit;
});
