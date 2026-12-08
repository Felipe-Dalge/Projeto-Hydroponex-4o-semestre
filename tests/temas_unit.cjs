// Regressões do bootstrap anterior ao DOM: preferência, armazenamento e eventos.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../public/assets/js/theme.js'),'utf8');let checks=0;
function ok(value,label){assert.ok(value,label);checks++;}
function boot(value,dark=false,blocked=false){
    const values=new Map(value===undefined?[]:[['hydro_theme',value]]),events={},mediaEvents={},classes=new Set(),dataset={};let writes=0;
    const root={dataset,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),toggle:(n,on)=>on?classes.add(n):classes.delete(n)}};
    const media={matches:dark,addEventListener:(name,fn)=>mediaEvents[name]=fn};
    const window={addEventListener:(name,fn)=>events[name]=fn,dispatchEvent:()=>{}};
    const context=vm.createContext({window,document:{documentElement:root,querySelectorAll:()=>[],addEventListener:()=>{}},matchMedia:()=>media,
        localStorage:{getItem:key=>{if(blocked)throw Error('bloqueado');return values.get(key)??null;},setItem:(key,v)=>{if(blocked)throw Error('bloqueado');writes++;values.set(key,v);}},
        requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},CustomEvent:class{constructor(name,options){this.type=name;this.detail=options.detail;}}});
    vm.runInContext(source,context);return{theme:window.HydroTheme,values,classes,dataset,media,events,mediaEvents,get writes(){return writes;}};
}
for(const dark of [false,true]){
    const state=boot(undefined,dark);ok(state.theme.preference==='system','ausência de preferência usa sistema');ok(state.theme.resolved===(dark?'dark':'light'),'sistema determina cor inicial');ok(state.writes===0,'bootstrap não grava escolha implícita');
    state.media.matches=!dark;state.mediaEvents.change();ok(state.theme.resolved===(dark?'light':'dark'),'mudança do sistema acompanhada');
}
for(const preference of ['light','dark','system']){
    const state=boot(preference,true);ok(state.theme.preference===preference,'preferência existente preservada');ok(state.writes===0,'não regrava valor ao iniciar');
    state.theme.setPreference('light');ok(state.values.get('hydro_theme')==='light'&&!state.classes.has('dark'),'seleção grava somente a preferência');
    state.media.matches=true;state.mediaEvents.change();ok(state.theme.resolved==='light','modo explícito ignora sistema');
    const writes=state.writes;ok(!state.theme.setPreference('unknown')&&state.writes===writes,'opção desconhecida rejeitada');
}
const invalid=boot('<script>invalid</script>',true);ok(invalid.theme.preference==='system'&&invalid.classes.has('dark'),'preferência inválida usa fallback sem executar conteúdo');
const storage=boot('dark',false);storage.events.storage({key:'another_app',newValue:'light'});ok(storage.theme.resolved==='dark','outra chave não altera tema');storage.events.storage({key:'hydro_theme',newValue:'light'});ok(storage.theme.resolved==='light'&&storage.writes===0,'evento de outra aba não gera loop de escrita');storage.events.storage({key:'hydro_theme',newValue:null});ok(storage.theme.preference==='system','remoção em outra aba retorna ao sistema');storage.events.storage({key:null});ok(storage.theme.preference==='system','limpeza externa tem fallback seguro');
const blocked=boot(undefined,true,true);ok(blocked.theme.resolved==='dark'&&!blocked.theme.persistent,'leitura bloqueada preserva tema do sistema');ok(blocked.theme.setPreference('light')&&blocked.theme.resolved==='light'&&!blocked.theme.persistent,'gravação bloqueada conserva preferência em memória');
console.log(checks+' verificações unitárias de tema aprovadas.');
