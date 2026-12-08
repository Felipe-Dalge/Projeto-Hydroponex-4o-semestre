<?php
declare(strict_types=1);
require_once __DIR__ . '/../../config/auth.php';
auth_api(['POST'], function (): void {
    require_csrf();
    $data = auth_body(['email','senha','area']);
    $email = auth_email($data); $password = auth_password($data,'senha');
    $pdo = database_connection();
    auth_limit($pdo,'login-ip',auth_ip(),30);
    auth_limit($pdo,'login-email',$email,5);
    $s = $pdo->prepare('SELECT * FROM usuario WHERE email=?'); $s->execute([$email]); $user = $s->fetch();
    // Hash fictício com o mesmo custo dos cadastros: e-mail inexistente também verifica senha.
    $dummy = '$2y$12$LQz4EzIdo5pnO9MTaeEgI.bSle6yB9h5Qu.ti.hdFsRrQ.FlnKFS2';
    $valid = password_verify($password, $user['senha_hash'] ?? $dummy);
    if (!$valid || !$user || !(int)$user['ativo'] || $user['excluido_em'] !== null) auth_error(401,'E-mail ou senha inválidos.');
    $profile = auth_public_user($user);
    if (array_key_exists('area', $data)) $profile['area'] = auth_choose_area($profile['areas'], $data['area']);
    if (password_needs_rehash($user['senha_hash'],PASSWORD_BCRYPT,['cost'=>12])) {
        $s = $pdo->prepare('UPDATE usuario SET senha_hash=? WHERE id_usuario=? AND senha_hash=? AND ativo=1 AND excluido_em IS NULL');
        $s->execute([auth_hash($password),$user['id_usuario'],$user['senha_hash']]);
    }
    auth_establish($user);
    $needsSelection=!array_key_exists('area',$data) && $profile['selecionar_visao'];
    $profile=auth_activate_area($user,$profile['area']);
    $profile['selecionar_visao']=$needsSelection;
    send_json(['success'=>true,'data'=>$profile,'csrfToken'=>auth_csrf_token()]);
});
