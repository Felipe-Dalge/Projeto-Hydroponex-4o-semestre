<?php
declare(strict_types=1);

require_once __DIR__ . '/profiles.php';

const HORTA_LEGACY_ROLES = ['proprietario', 'gestor', 'agricultor', 'leitor'];
const HORTA_ROLES = ['proprietario', 'gestor', 'agricultor', 'leitor', 'tecnico'];
const HORTA_MANAGED_ROLES = ['gestor', 'agricultor', 'leitor', 'tecnico'];
const HORTA_ADMIN_ROLES = ['proprietario', 'gestor'];
const HORTA_OPERATIONAL_ROLES = ['proprietario', 'gestor', 'agricultor'];
const HORTA_TECHNICAL_ROLES = ['proprietario', 'gestor', 'tecnico'];
const HORTA_TECHNICAL_GRANTS = ['sensores.parametros', 'sensores.estado'];

const HORTA_PERMISSIONS = [
    'horta.consultar' => HORTA_ROLES,
    'horta.editar' => HORTA_ADMIN_ROLES,
    'horta.excluir' => ['proprietario'],
    'membros.gerenciar' => ['proprietario'],
    'plantas.gerenciar' => HORTA_ADMIN_ROLES,
    'culturas.vincular' => HORTA_ADMIN_ROLES,
    'infraestrutura.gerenciar' => HORTA_ADMIN_ROLES,
    'sensores.gerenciar' => HORTA_ADMIN_ROLES,
    'sensores.consultar' => HORTA_ROLES,
    'monitoramento.consultar' => HORTA_ROLES,
    'diagnosticos.consultar' => HORTA_TECHNICAL_ROLES,
    'ocorrencias.consultar' => HORTA_TECHNICAL_ROLES,
    'inspecoes.registrar' => HORTA_TECHNICAL_ROLES,
    'manutencoes.registrar' => HORTA_TECHNICAL_ROLES,
    'calibracoes.registrar' => HORTA_TECHNICAL_ROLES,
    // Reservada para o futuro módulo de ocorrências; não libera tarefas existentes.
    'ocorrencias.atualizar' => HORTA_TECHNICAL_ROLES,
    'sensores.parametros' => HORTA_ADMIN_ROLES,
    'sensores.estado' => HORTA_ADMIN_ROLES,
    'monitoramento.registrar' => HORTA_ADMIN_ROLES,
    'nutrientes.gerenciar' => HORTA_ADMIN_ROLES,
    'tarefas.gerenciar' => HORTA_ADMIN_ROLES,
    'relatorios.emitir' => HORTA_ADMIN_ROLES,
    'tarefas.proprias' => HORTA_OPERATIONAL_ROLES,
    'registros.consultar' => HORTA_ROLES,
    'registros.criar' => HORTA_OPERATIONAL_ROLES,
];

function horta_allows(string $role, string $action): bool
{
    return in_array($role, HORTA_PERMISSIONS[$action] ?? [], true);
}

function account_can_create_garden(array $user): bool
{
    return in_array('administrador', $user['perfis'] ?? [], true);
}

/** As exceções são específicas do vínculo; perfil técnico global não basta. */
function horta_access_allows(array $access, string $action): bool
{
    if (horta_allows($access['papel'], $action)) return true;
    if ($access['papel'] !== 'tecnico') return false;
    $field = ['sensores.parametros'=>'tecnico_parametros', 'sensores.estado'=>'tecnico_estado'][$action] ?? null;
    return $field !== null && (int)($access[$field] ?? 0) === 1;
}

function account_areas(array $user, array $gardens): array
{
    $areas = [];
    if (account_can_create_garden($user) || array_intersect(HORTA_ADMIN_ROLES, array_column($gardens, 'papel'))) {
        $areas[] = 'administrativa';
    }
    if (in_array('agricultor', $user['perfis'] ?? [], true) || array_intersect(HORTA_LEGACY_ROLES, array_column($gardens, 'papel'))) {
        $areas[] = 'agricultor';
    }
    if (in_array('tecnico', $user['perfis'] ?? [], true) || in_array('tecnico', array_column($gardens, 'papel'), true)) $areas[] = 'tecnica';
    return $areas;
}
