// Visão é preferência de sessão; todas as permissões continuam sendo verificadas nas APIs.
let workspaceEpoch=0, workspaceSync=null,workspaceRefreshPending=false;
const profileLabels={administrador:'Administrador',agricultor:'Agricultor',tecnico:'Técnico'};
const viewChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('hydroponex-visoes'):null;
function workspaceGardens(){return currentUser?.hortas_visao ?? currentUser?.hortas ?? [];}
function announceWorkspace(){viewChannel?.postMessage({type:'atualizar-visao'});}

function registrationModeChanged(){
    const mode=document.querySelector('input[name=modalidade]:checked')?.value;
    for(const kind of ['individual','multifuncional']){
        const fieldset=document.getElementById('register-'+kind);fieldset.hidden=mode!==kind;fieldset.disabled=mode!==kind;
    }
    setFeedback('register-feedback','');
}
function registrationSelection(form){
    const mode=new FormData(form).get('modalidade');
    const profiles=Array.from(form.querySelectorAll('input[name=perfis]:enabled:checked'),input=>input.value);
    if(!['individual','multifuncional'].includes(mode)||profiles.some(p=>!Object.hasOwn(profileLabels,p))||new Set(profiles).size!==profiles.length)
        throw Error('Selecione uma modalidade e funções válidas.');
    if((mode==='individual'&&profiles.length!==1)||(mode==='multifuncional'&&(profiles.length<2||profiles.length>3)))
        throw Error('Conta individual exige uma função; multifuncional exige duas ou três funções.');
    return {modalidade:mode,perfis:profiles};
}
function renderViewChoices(){
    const button=document.getElementById('switch-view-button');button.hidden=!currentUser||currentUser.areas.length<2;
    const list=document.getElementById('view-options');list.replaceChildren();
    for(const area of currentUser?.areas||[]){
        const option=document.createElement('button');option.type='button';option.className='ui-tab p-4 rounded-xl border text-left focus:ring-2 focus:ring-hydro-500';
        option.textContent=workspaceLabels[area]+(area===currentUser.area?' · Ativa':'');option.setAttribute('aria-pressed',String(area===currentUser.area));
        if(area===currentUser.area)option.classList.add('border-hydro-500','bg-hydro-50','dark:bg-hydro-950');
        if(typeof HydroUI!=='undefined')option.prepend(HydroUI.icon(({administrativa:'layout-dashboard',agricultor:'sprout',tecnica:'wrench'})[area]));
        option.disabled=workspaceSwitching;option.onclick=()=>switchWorkspace(area);list.append(option);
    }
}
async function openViewSelector(){
    await synchronizeWorkspace();if(!currentUser)return;
    renderViewChoices();document.getElementById('view-dialog').showModal();
}
async function applyWorkspaceUser(user,goHome=true){
    const preferred=selectedHortaId;
    if(currentUser?.id!==user.id)document.querySelectorAll('#view-perfil input').forEach(input=>{input.value='';});
    workspaceEpoch++;resetReports();clearGardens();currentUser=user;updateUserUI();
    selectedHortaId=workspaceGardens().some(h=>Number(h.id_horta)===Number(preferred))?Number(preferred):null;
    await initializeGardens();
    if(user.area==='agricultor'&&selectedHortaId){
        const garden=workspaceGardens().find(h=>Number(h.id_horta)===selectedHortaId),select=document.getElementById('op-garden');
        if(garden&&!Array.from(select.options).some(o=>o.value===String(selectedHortaId)))select.add(new Option(garden.nome,String(selectedHortaId)));
        select.value=String(selectedHortaId);
    }
    if(goHome)navigateTo(workspaceHome());else navigateTo(location.hash.slice(1)||workspaceHome());
}
async function synchronizeWorkspace(){
    if(!currentUser)return;
    if(workspaceSwitching){workspaceRefreshPending=true;return;}
    if(workspaceSync)return workspaceSync;
    const id=currentUser.id,token=csrfToken;
    workspaceSync=(async()=>{
        try{
            const response=await backendRequest('php/api/auth/me.php');
            if(currentUser?.id!==id||(csrfToken!==token&&response.csrfToken!==csrfToken))return;
            const identityChanged=response.data.id!==currentUser.id||csrfToken!==token;
            if(!identityChanged&&(response.data.visao_revisao??0)<(currentUser.visao_revisao??0))return;
            const changed=identityChanged||currentUser.area!==response.data.area;
            const scopes=JSON.stringify([currentUser.perfis,currentUser.hortas])!==JSON.stringify([response.data.perfis,response.data.hortas]);
            if(changed||scopes)await applyWorkspaceUser(response.data,changed);
            else{currentUser=response.data;updateUserUI();}
        }catch(error){if(currentUser)setFeedback('area-feedback', error.message, 'error');}
        finally{workspaceSync=null;}
    })();
    return workspaceSync;
}
viewChannel?.addEventListener('message',event=>{if(event.data?.type==='atualizar-visao')synchronizeWorkspace();});
window.addEventListener('focus',()=>synchronizeWorkspace());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)synchronizeWorkspace();});
document.addEventListener('DOMContentLoaded',registrationModeChanged);
