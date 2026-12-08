const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/assets/js/visoes.js','utf8');let initialGarden;
const context=vm.createContext({BroadcastChannel:undefined,currentUser:{id:1,hortas:[{id_horta:2,papel:'tecnico'}]},selectedHortaId:2,
    window:{addEventListener(){}},document:{addEventListener(){},querySelectorAll(){return [];}},resetReports(){},clearGardens(){context.selectedHortaId=null;},updateUserUI(){},
    initializeGardens:async()=>{initialGarden=context.selectedHortaId;if(!initialGarden)context.selectedHortaId=context.currentUser.hortas_visao[0]?.id_horta||null;},
    navigateTo(){},workspaceHome:()=>'',location:{hash:'#tecnica'}});
vm.runInContext(source,context);
(async()=>{
    await context.applyWorkspaceUser({id:1,hortas_visao:[{id_horta:2}]});assert.equal(initialGarden,2);
    await context.applyWorkspaceUser({id:1,hortas_visao:[{id_horta:3}]});assert.equal(initialGarden,null);assert.equal(context.selectedHortaId,3);
    const js=fs.readFileSync('public/assets/js/script.js','utf8');let release;
    const transport=vm.createContext({currentUser:{id:1},csrfToken:'token',workspaceEpoch:0,fetch:()=>new Promise(resolve=>release=resolve),refreshCsrf:async()=>{}});
    vm.runInContext(js.slice(js.indexOf('async function backendRequest('),js.indexOf('async function initializeApi(')),transport);
    const pending=transport.backendRequest('php/api/sensores.php?horta=2').catch(error=>error);
    transport.workspaceEpoch=1;release({ok:true,status:200,json:async()=>({success:true,data:[{nome:'Resposta da visão anterior'}]})});
    assert.match((await pending).message,/visão mudou/);
    context.currentUser={id:1,area:'tecnica',visao_revisao:4};context.csrfToken='token';context.workspaceSwitching=false;
    context.backendRequest=async()=>({data:{id:1,area:'administrativa',visao_revisao:3}});
    await context.synchronizeWorkspace();assert.equal(context.currentUser.area,'tecnica');
    context.workspaceSwitching=true;await context.synchronizeWorkspace();assert.equal(vm.runInContext('workspaceRefreshPending',context),true);
    context.workspaceSwitching=false;context.backendRequest=async()=>{context.csrfToken='renewed';return {csrfToken:'renewed',data:{id:2,area:'tecnica',visao_revisao:0,hortas_visao:[]}};};
    await context.synchronizeWorkspace();assert.equal(context.currentUser.id,2);assert.equal(context.selectedHortaId,null);
    console.log('8 verificações de contexto, revisões, troca de identidade e respostas antigas aprovadas.');
})().catch(error=>{console.error(error);process.exitCode=1;});
