<?php
declare(strict_types=1);
require_once __DIR__ . '/../services/team_invitations.php';

auth_api(['POST'], function (): void {
    $user = require_authenticated_user();
    require_csrf();
    $data = auth_body(['token', 'acao', 'habilitar_funcao_tecnica']);
    if (array_key_exists('habilitar_funcao_tecnica',$data) && !is_bool($data['habilitar_funcao_tecnica'])) auth_error(422,'Consentimento técnico inválido.');
    $action = $data['acao'] ?? null;
    if (!in_array($action, ['consultar', 'aceitar', 'recusar'], true)) auth_error(422, 'Ação inválida.');
    $pdo = database_connection();
    auth_limit($pdo, 'team-invite-recipient', (string)$user['id_usuario'], 60);
    send_json(['success' => true, 'data' => team_respond($pdo, $data['token'] ?? null, $action, $data['habilitar_funcao_tecnica']??false)]);
});
