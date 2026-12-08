<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
$sessionDirectory=sys_get_temp_dir().'/hx-profiles-unit-'.bin2hex(random_bytes(8));
mkdir($sessionDirectory,0700);
session_save_path($sessionDirectory);
register_shutdown_function(static function() use ($sessionDirectory):void {
    if(session_status()===PHP_SESSION_ACTIVE) session_write_close();
    foreach(glob($sessionDirectory.'/sess_*')?:[] as $file) unlink($file);
    rmdir($sessionDirectory);
});
require_once __DIR__.'/../public/php/config/auth.php';
$checks=0;
function profile_check(bool $value,string $label): void {global $checks;if(!$value)throw new RuntimeException($label);$checks++;}
foreach ([['administrador'],['agricultor'],['tecnico'],['administrador','agricultor'],['administrador','tecnico'],['agricultor','tecnico'],ACCOUNT_PROFILES] as $roles) {
    profile_check(account_validate_profiles(array_reverse($roles))===$roles,'Combinação normalizada');
    profile_check(account_can_create_garden(['perfis'=>$roles])===in_array('administrador',$roles,true),'Criação depende da função administrativa persistida');
}
foreach ([null,[],true,'tecnico',new stdClass(),[null],['multifuncional'],['tecnico','tecnico'],['root'],['tecnico',1],['a'=>'tecnico'],["tecnico' OR 1=1 --"],['administrador','agricultor','tecnico','tecnico']] as $value) {
    try{account_validate_profiles($value);throw new RuntimeException('Aceitou funções inválidas');}
    catch(AuthApiException $e){profile_check($e->status===422,'Entrada inválida recusada');}
}
// Matriz anterior explícita: acrescentar técnico não altera os quatro papéis anteriores.
$legacy=[
 'horta.consultar'=>HORTA_LEGACY_ROLES, 'horta.editar'=>['proprietario','gestor'], 'horta.excluir'=>['proprietario'],
 'membros.gerenciar'=>['proprietario'], 'plantas.gerenciar'=>['proprietario','gestor'], 'culturas.vincular'=>['proprietario','gestor'],
 'infraestrutura.gerenciar'=>['proprietario','gestor'], 'sensores.gerenciar'=>['proprietario','gestor'],
 'monitoramento.registrar'=>['proprietario','gestor'], 'nutrientes.gerenciar'=>['proprietario','gestor'],
 'tarefas.gerenciar'=>['proprietario','gestor'], 'relatorios.emitir'=>['proprietario','gestor'],
 'tarefas.proprias'=>['proprietario','gestor','agricultor'], 'registros.consultar'=>HORTA_LEGACY_ROLES,
 'registros.criar'=>['proprietario','gestor','agricultor'],
];
foreach($legacy as $action=>$allowed)foreach(HORTA_LEGACY_ROLES as $role)profile_check(horta_allows($role,$action)===in_array($role,$allowed,true),'Permissão anterior preservada: '.$role.'/'.$action);
foreach(array_keys($legacy) as $action)if(!in_array($action,['horta.consultar','registros.consultar'],true))profile_check(!horta_allows('tecnico',$action),'Técnico sem privilégio administrativo/agrícola');
foreach(['sensores.consultar','monitoramento.consultar','diagnosticos.consultar','ocorrencias.consultar','inspecoes.registrar','manutencoes.registrar','calibracoes.registrar','ocorrencias.atualizar'] as $action)profile_check(horta_allows('tecnico',$action),'Capacidade técnica explícita');
foreach(HORTA_TECHNICAL_GRANTS as $action){
    profile_check(!horta_access_allows(['papel'=>'tecnico'],$action),'Técnico sem concessão adicional');
    profile_check(horta_access_allows(['papel'=>'tecnico','tecnico_parametros'=>1,'tecnico_estado'=>1],$action),'Concessão adicional por vínculo');
    profile_check(!horta_access_allows(['papel'=>'leitor','tecnico_parametros'=>1,'tecnico_estado'=>1],$action),'Flags não elevam leitor');
}
profile_check(!horta_access_allows(['papel'=>'tecnico','tecnico_parametros'=>1,'tecnico_estado'=>1],'membros.gerenciar'),'Concessões não concedem gestão de equipe');
profile_check(!account_can_create_garden(['perfil_entrada'=>'administrador','perfis'=>['tecnico']]),'Campo legado não autoriza criação');
profile_check(account_areas(['perfis'=>['agricultor']],[['papel'=>'gestor']])===['administrativa','agricultor'],'Gestor mantém visão administrativa sem promoção global');
profile_check(account_areas(['perfis'=>['tecnico']],[])===['tecnica'],'Técnico sem vínculo tem apenas visão técnica');
profile_check(account_areas(['perfis'=>ACCOUNT_PROFILES],[])===['administrativa','agricultor','tecnica'],'Conta tripla tem três visões');
profile_check(account_areas(['perfis'=>['agricultor']],[['papel'=>'tecnico']])===['agricultor','tecnica'],'Vínculo técnico não concede função administrativa');
foreach(['root',[],null,'administrativa'] as $area){
    try{auth_choose_area(['tecnica'],$area);throw new RuntimeException('Aceitou visão não autorizada');}
    catch(AuthApiException $e){profile_check($e->status===($area==='administrativa'?403:422),'Visão validada no servidor');}
}
profile_check(auth_choose_area(['tecnica'],'tecnica')==='tecnica','Visão técnica disponível');
echo "$checks verificações unitárias de funções/permissões aprovadas.\n";
