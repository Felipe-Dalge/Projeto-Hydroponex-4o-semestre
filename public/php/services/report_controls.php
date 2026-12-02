<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/auth.php';

/** Configuração administrativa, nunca parâmetros HTTP. Valores inválidos falham fechados. */
function reports_limit(string $name, int $default, int $minimum, int $maximum): int
{
    $value = hydroponex_setting($name);
    if ($value === false || $value === '') return $default;
    if (!is_string($value) || !ctype_digit($value) || strlen($value)>8 || (int)$value<$minimum || (int)$value>$maximum) {
        auth_error(503, 'Configuração de limites de relatórios indisponível.');
    }
    return (int)$value;
}

function reports_lock_name(PDO $pdo, string $kind, int $user): string
{
    return 'hx-report-' . substr(hash('sha256', $pdo->query('SELECT DATABASE()')->fetchColumn() . ':' . $kind . ':' . $user),0,48);
}

/** Trava entre processos/sessões; PDF mantém a sua trava até a emissão acabar. */
function reports_guard(string $kind, callable $operation): mixed
{
    $user = require_authenticated_user();
    $pdo = database_connection();
    $name = reports_lock_name($pdo, $kind, (int)$user['id_usuario']);
    $statement = $pdo->prepare('SELECT GET_LOCK(?,0)');
    $statement->execute([$name]);
    if ((int)$statement->fetchColumn() !== 1) auth_error(409, 'Já existe um relatório desta conta em processamento. Aguarde.');
    try {
        $pdf = $kind === 'pdf';
        $limit = reports_limit($pdf?'HYDROPONEX_REPORT_PDF_REQUESTS':'HYDROPONEX_REPORT_DATA_REQUESTS',$pdf?10:60,1,1000);
        auth_limit($pdo,'reports-'.$kind,(string)$user['id_usuario'],$limit,300);
        return $operation();
    } finally {
        $statement = $pdo->prepare('SELECT RELEASE_LOCK(?)');
        $statement->execute([$name]);
    }
}
