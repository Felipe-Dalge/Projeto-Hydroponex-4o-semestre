<?php
declare(strict_types=1);
require_once __DIR__ . '/../services/collaboration.php';

auth_api(['GET', 'POST'], function (): void {
    $user = require_authenticated_user();
    $pdo = database_connection();
    $gardenId = garden_id($_GET['horta'] ?? null);
    $userId = (int)$user['id_usuario'];
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        garden_access($pdo, $gardenId, $userId, 'registros.consultar');
        $s = $pdo->prepare('SELECT r.id_registro,r.id_planta,r.id_sensor,r.tipo,r.descricao,r.criado_em,u.nome AS autor FROM horta_registro r
            JOIN usuario u ON u.id_usuario=r.id_autor WHERE r.id_horta=? ORDER BY r.id_registro DESC');
        $s->execute([$gardenId]);
        send_json(['success' => true, 'data' => $s->fetchAll()]);
    }
    require_csrf();
    $data = auth_body(['tipo', 'descricao', 'id_planta', 'id_sensor']);
    $result = collaboration_write($pdo, function () use ($pdo, $gardenId, $userId, $data): array {
        $type = $data['tipo'] ?? null;
        $technical = ['inspecao'=>'inspecoes.registrar','manutencao'=>'manutencoes.registrar','calibracao'=>'calibracoes.registrar'];
        if (!is_string($type) || !in_array($type, ['observacao','intervencao',...array_keys($technical)], true)) auth_error(422, 'Tipo de registro inválido.');
        garden_access($pdo, $gardenId, $userId, $technical[$type] ?? 'registros.criar', true);
    $description = auth_string($data, 'descricao', 1000, true, true);
        $plant = collaboration_plant($pdo, $gardenId, $data['id_planta'] ?? null);
        $sensor = $data['id_sensor'] ?? null;
        if ($sensor !== null) {
            if (!isset($technical[$type])) auth_error(422, 'Sensor exige um registro técnico.');
            $sensor = garden_id($sensor);
            $s = $pdo->prepare('SELECT 1 FROM sensor WHERE id_sensor=? AND id_horta=?');
            $s->execute([$sensor,$gardenId]);
            if (!$s->fetchColumn()) auth_error(422, 'Sensor não encontrado nesta horta.');
        }
        $s = $pdo->prepare('INSERT INTO horta_registro (id_horta,id_autor,tipo,descricao,id_planta,id_sensor) VALUES (?,?,?,?,?,?)');
        $s->execute([$gardenId, $userId, $type, $description, $plant, $sensor]);
        return ['id_registro' => (int)$pdo->lastInsertId()];
    });
    send_json(['success' => true, 'data' => $result], 201);
});
