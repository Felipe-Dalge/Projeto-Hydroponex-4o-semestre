<?php
declare(strict_types=1);
require_once __DIR__ . '/../services/team_invitations.php';

auth_api(['GET', 'PATCH', 'DELETE'], function (): void {
    $user = require_authenticated_user();
    $pdo = database_connection();
    $gardenId = garden_id($_GET['horta'] ?? null);
    $userId = (int)$user['id_usuario'];
    $method = $_SERVER['REQUEST_METHOD'];
    if ($method === 'GET') {
        garden_access($pdo, $gardenId, $userId, 'membros.gerenciar');
        $s = $pdo->prepare('SELECT u.id_usuario,u.nome,u.email,uh.papel,uh.tecnico_parametros,uh.tecnico_estado FROM usuario_horta uh
            JOIN usuario u ON u.id_usuario=uh.id_usuario WHERE uh.id_horta=? AND u.ativo=1 AND u.excluido_em IS NULL ORDER BY u.nome,u.id_usuario');
        $s->execute([$gardenId]);
        send_json(['success' => true, 'data' => $s->fetchAll()]);
    }
    require_csrf();
    $data = auth_body($method === 'PATCH' ? ['id_usuario', 'papel', 'permissoes_tecnicas'] : ['id_usuario']);
    collaboration_write($pdo, function () use ($pdo, $gardenId, $userId, $method, $data): array {
        garden_access($pdo, $gardenId, $userId, 'membros.gerenciar', true);
        $memberId = garden_id($data['id_usuario'] ?? null);
        $s = $pdo->prepare('SELECT papel,tecnico_parametros,tecnico_estado FROM usuario_horta WHERE id_horta=? AND id_usuario=? FOR UPDATE');
        $s->execute([$gardenId, $memberId]);
        $member = $s->fetch();
        if (!$member) auth_error(404, 'Membro não encontrado nesta horta.');
        $role = $member['papel'];
        if ($role === 'proprietario') auth_error(403, 'A propriedade da horta é protegida nesta operação.');
        if ($method === 'PATCH') {
            $newRole = collaboration_role($data['papel'] ?? $role);
            if ($newRole==='tecnico' && $role!=='tecnico') {
                $target=$pdo->prepare("SELECT 1 FROM usuario_perfil WHERE id_usuario=? AND perfil='tecnico'");$target->execute([$memberId]);
                if (!$target->fetchColumn()) auth_error(409,'A conta precisa da função Técnico. Utilize um convite técnico com aceite da pessoa.');
            }
            $grants = $data['permissoes_tecnicas'] ?? null;
            if (array_key_exists('permissoes_tecnicas', $data)) {
                if (!is_array($grants) || !array_is_list($grants) || count($grants)>2) auth_error(422, 'Permissões técnicas inválidas.');
                foreach ($grants as $grant) if (!is_string($grant) || !in_array($grant, HORTA_TECHNICAL_GRANTS, true)) auth_error(422, 'Permissão técnica desconhecida.');
                if (count(array_unique($grants))!==count($grants) || ($newRole!=='tecnico' && $grants)) auth_error(422, 'Permissões técnicas exigem vínculo técnico e não podem se repetir.');
            } else {
                $grants = $newRole===$role ? array_values(array_filter(HORTA_TECHNICAL_GRANTS, static fn(string $grant): bool => horta_access_allows($member,$grant))) : [];
            }
            $s = $pdo->prepare('UPDATE usuario_horta SET papel=?,tecnico_parametros=?,tecnico_estado=? WHERE id_horta=? AND id_usuario=?');
            $s->execute([$newRole, $newRole==='tecnico' && in_array('sensores.parametros',$grants,true) ? 1:0,
                $newRole==='tecnico' && in_array('sensores.estado',$grants,true) ? 1:0, $gardenId, $memberId]);
        } else {
            $s = $pdo->prepare('DELETE FROM usuario_horta WHERE id_horta=? AND id_usuario=?');
            $s->execute([$gardenId, $memberId]);
        }
        // Revogar códigos pendentes para que o acesso antigo não possa ser reaberto.
        $s = $pdo->prepare('UPDATE horta_convite c JOIN usuario u ON u.email=c.email
            SET c.revogado_em=UTC_TIMESTAMP(6) WHERE c.id_horta=? AND u.id_usuario=?
            AND c.aceito_em IS NULL AND c.revogado_em IS NULL');
        $s->execute([$gardenId, $memberId]);
        team_cancel_for_member($pdo, $gardenId, $memberId);
        return [];
    });
    send_json(['success' => true]);
});
