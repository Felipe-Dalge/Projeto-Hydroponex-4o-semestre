<?php
declare(strict_types=1);
require_once __DIR__ . '/../../config/auth.php';
auth_api(['POST'], function (): void {
    require_csrf();
    $data = auth_body(['nome','email','senha','perfil_entrada','perfis','modalidade']);
    $profiles = account_registration_profiles($data);
    $profile = $profiles[0];
    $name = auth_string($data,'nome',100); $email = auth_email($data); $password = auth_password($data,'senha',true);
    $pdo = database_connection();
    auth_limit($pdo,'register-ip',auth_ip(),20,3600);
    $hash = auth_hash($password);
    $pdo->beginTransaction();
    try {
        $s = $pdo->prepare('INSERT INTO usuario (nome,email,senha_hash,ativo,perfil_entrada) VALUES (?,?,?,1,?)');
        $s->execute([$name,$email,$hash,$profile]);
        $id = (int)$pdo->lastInsertId();
        // O trigger garante a primeira função também para INSERTs de ferramentas legadas.
        $s = $pdo->prepare('INSERT INTO usuario_perfil (id_usuario,perfil) VALUES (?,?)');
        foreach (array_slice($profiles, 1) as $function) $s->execute([$id,$function]);
        $pdo->commit();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ((int)($e->errorInfo[1] ?? 0) !== 1062) throw $e;
        // Mesma resposta para cadastro novo e e-mail já registrado.
    }
    send_json(['success'=>true,'message'=>'Solicitação processada. Se os dados estiverem disponíveis, você poderá entrar com o e-mail e a senha informados.'],202);
});
