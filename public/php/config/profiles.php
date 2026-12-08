<?php
declare(strict_types=1);

const ACCOUNT_PROFILES = ['administrador', 'agricultor', 'tecnico'];

/** Entrada declarativa somente no cadastro; nunca modifica vínculos de uma horta. */
function account_validate_profiles(mixed $profiles): array
{
    if (!is_array($profiles) || !array_is_list($profiles) || !$profiles || count($profiles) > 3) {
        auth_error(422, 'Selecione de uma a três funções para a conta.');
    }
    foreach ($profiles as $profile) {
        if (!is_string($profile) || !in_array($profile, ACCOUNT_PROFILES, true)) auth_error(422, 'Função da conta inválida.');
    }
    if (count(array_unique($profiles)) !== count($profiles)) auth_error(422, 'Não repita funções da conta.');
    return array_values(array_intersect(ACCOUNT_PROFILES, $profiles));
}

/** Lê novamente o banco: funções nunca vêm da sessão ou do navegador. */
function account_load_profiles(PDO $pdo, array $user): array
{
    $s = $pdo->prepare('SELECT perfil FROM usuario_perfil WHERE id_usuario=? ORDER BY perfil');
    $s->execute([$user['id_usuario']]);
    $profiles = $s->fetchAll(PDO::FETCH_COLUMN);
    if (!$profiles || array_diff($profiles, ACCOUNT_PROFILES)) auth_error(403, 'Conta sem funções válidas. Solicite a revisão de seus acessos.');
    $user['perfis'] = array_values(array_intersect(ACCOUNT_PROFILES, $profiles));
    return $user;
}

function account_registration_profiles(array $data): array
{
    if (array_key_exists('perfis',$data) && array_key_exists('perfil_entrada',$data)) auth_error(422,'Envie perfis ou perfil_entrada, sem combinar os contratos.');
    $profiles=account_validate_profiles(array_key_exists('perfis',$data)?$data['perfis']:[array_key_exists('perfil_entrada',$data)?$data['perfil_entrada']:'administrador']);
    // Ausência mantém clientes anteriores; modalidade é derivável e não cria outro perfil.
    if (array_key_exists('modalidade',$data)) {
        $mode=$data['modalidade'];
        if (!in_array($mode,['individual','multifuncional'],true)) auth_error(422,'Modalidade de conta inválida.');
        if (($mode==='individual' && count($profiles)!==1) || ($mode==='multifuncional' && count($profiles)<2)) auth_error(422,'Conta individual exige uma função; multifuncional exige duas ou três.');
    }
    return $profiles;
}

function account_gardens_for_area(array $gardens,string $area): array
{
    $roles=match($area){'tecnica'=>HORTA_TECHNICAL_ROLES,'agricultor'=>HORTA_LEGACY_ROLES,default=>HORTA_ROLES};
    return array_values(array_filter($gardens,static fn(array $h):bool=>in_array($h['papel'],$roles,true)));
}
