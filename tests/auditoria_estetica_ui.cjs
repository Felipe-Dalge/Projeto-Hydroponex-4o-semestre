// Matriz final: navegador real, somente contas e APIs de teste, sem banco pessoal.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const playwright=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createFixture}=require('./support/design_fixture.cjs');
const {inspectThemeContrast}=require('./support/theme_contrast.cjs');
const pub=path.resolve(__dirname,'../public'),engine=process.env.HYDROPONEX_AUDIT_ENGINE||'chromium',channel=process.env.HYDROPONEX_TEST_BROWSER||'msedge';
const out=path.resolve(process.env.HYDROPONEX_AUDIT_OUTPUT||'dist/final-audit/'+(engine==='chromium'?channel:engine));
fs.mkdirSync(out,{recursive:true});
const sizes=[[1920,1080],[1366,768],[1024,768],[768,1024],[390,844]],themes=['light','dark'];
const adminPages=['dashboard','hortas','plantas','infraestrutura','monitoramento','equipe','tarefas','colaboracao','consumo','relatorios','perfil','configuracoes'];
const profiles=[
    {name:'administrador',roles:['administrador'],areas:['administrativa'],area:'administrativa',pages:adminPages},
    {name:'agricultor',roles:['agricultor'],areas:['agricultor'],area:'agricultor',pages:['op:inicio','op:hortas','op:problemas','op:tarefas','perfil','configuracoes'],restricted:true},
    {name:'tecnico',roles:['tecnico'],areas:['tecnica'],area:'tecnica',pages:['tech:inicio','tech:sensores','tech:monitoramento','tech:manutencao','tech:historico','perfil','configuracoes'],restricted:true},
    {name:'multifuncional',roles:['administrador','agricultor','tecnico'],areas:['administrativa','agricultor','tecnica'],area:'administrativa',pages:['area:administrativa','area:agricultor','area:tecnica','dialog:visoes']}
];
const server=http.createServer((req,res)=>{
    const file=path.resolve(pub,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname)));
    if(!file.startsWith(pub+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.html':'text/html'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
let checks=0;const screens=[],errors=[],network=[];
function ok(condition,label){assert.ok(condition,label);checks++;}
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
    const browser=await playwright[engine].launch(engine==='chromium'?{channel,headless:true}:{headless:true});
    try{
        for(const profile of profiles){
            const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1366,height:768}}),page=await context.newPage();
            const fixture=createFixture({garden:profile.restricted?{papel:profile.name,pode_editar:false,pode_excluir:false,pode_gerenciar_membros:false,pode_gerenciar_tarefas:false,pode_registrar:true}:{}});
            fixture.setUser({...fixture.user,perfis:profile.roles,areas:profile.areas,area:profile.area,pode_criar_horta:!profile.restricted});
            await context.route('**/*',route=>{
                const u=new URL(route.request().url());
                if(u.origin!==origin){network.push(u.origin);return route.abort();}
                if(u.pathname.includes('/php/api/'))return fixture.route(route);
                return route.continue();
            });
            page.on('pageerror',e=>errors.push(profile.name+': '+e.message));
            page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/php/api/'))errors.push('HTTP '+r.status()+' '+r.url());});
            await page.goto(origin+'/#dashboard');await page.waitForFunction(()=>authReady&&currentUser&&selectedHorta);
            async function capture(label){
                await page.waitForTimeout(100);
                const geometry=await page.evaluate(()=>{
                    const visible=n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
                    const inViewport=n=>{const r=n.getBoundingClientRect();return visible(n)&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
                    const main=document.querySelector('main');
                    return {root:document.documentElement.scrollWidth<=innerWidth+1,main:!main||main.scrollWidth<=main.clientWidth+1,
                        images:[...document.images].filter(visible).filter(n=>!n.complete||!n.naturalWidth).map(n=>n.src),
                        icons:[...document.querySelectorAll('svg.ui-icon')].filter(inViewport).filter(n=>{try{return !n.getBBox().width;}catch{return true;}}).map(n=>n.outerHTML),
                        filters:[...document.querySelectorAll('#op-filters>label')].filter(visible).map(n=>({width:n.getBoundingClientRect().width,minimum:Math.min(240,n.parentElement.clientWidth)})),
                        dialogs:[...document.querySelectorAll('dialog[open]')].map(n=>{const r=n.getBoundingClientRect();return {id:n.id,inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};})};
                });
                const contrast=await page.evaluate(inspectThemeContrast),size=page.viewportSize(),name=profile.name+'-'+label+'-'+size.width+'x'+size.height;
                const file=name.replaceAll(':','-')+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});
                screens.push({name,file,geometry,contrast});
                fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify({engine,channel,checks,screens,errors,network},null,2));
                ok(geometry.root&&geometry.main,'sem transbordamento '+name+': '+JSON.stringify(geometry));
                ok(!geometry.images.length&&!geometry.icons.length,'imagens e ícones íntegros '+name+': '+JSON.stringify(geometry));
                ok(geometry.dialogs.every(d=>d.inside),'diálogos dentro da tela '+name);
                ok(geometry.filters.every(f=>f.width>=f.minimum-1),'filtros operacionais legíveis '+name);
                ok(!contrast.failures.length,'contraste '+name+': '+JSON.stringify(contrast.failures.slice(0,2)));
            }
            for(const [width,height]of sizes){await page.setViewportSize({width,height});for(const theme of themes){
                await page.evaluate(theme=>setTheme(theme),theme);
                for(const target of profile.pages){
                    await page.evaluate(async target=>{
                        const [kind,arg]=target.split(':');
                        if(kind==='op')openOperational(arg);else if(kind==='tech')openTechnical(arg);
                        else if(kind==='area'){if(currentUser.area!==arg)await switchWorkspace(arg);else navigateTo(arg==='administrativa'?'dashboard':arg==='agricultor'?'operacional':'tecnica');}
                        else if(kind==='dialog')await openViewSelector();else navigateTo(target);
                    },target);
                    await capture(theme+'-'+target);
                    await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
                }
                if(profile.name==='administrador'){
                    await page.evaluate(()=>navigateTo('infraestrutura'));await page.waitForTimeout(100);
                    for(const tab of ['culturas','reservatorios','estruturas','nutrientes']){
                        await page.evaluate(tab=>showInfrastructure(tab),tab);await page.waitForTimeout(80);
                        const presentation=await page.locator('[data-infra-tab]').evaluateAll(nodes=>nodes.map(n=>({active:n.getAttribute('aria-pressed')==='true',background:getComputedStyle(n).backgroundColor})));
                        ok(presentation.filter(n=>n.active).length===1&&presentation.some(n=>!n.active&&n.background!==presentation.find(a=>a.active).background),'aba ativa de infraestrutura distinguível: '+tab+' '+theme);
                    }
                    await page.evaluate(()=>openInfrastructureForm());await page.waitForSelector('#infra-dialog[open]');await capture(theme+'-dialog-infra');await page.evaluate(()=>document.getElementById('infra-dialog').close());
                    await page.evaluate(()=>openHortaForm());await capture(theme+'-dialog-horta');await page.evaluate(()=>document.getElementById('modal-horta').close());
                }
            }}
            if(profile.name==='administrador'){
                fixture.setUser(null);await page.reload();await page.waitForFunction(()=>authReady);
                for(const [width,height]of sizes){await page.setViewportSize({width,height});for(const theme of themes){await page.evaluate(theme=>setTheme(theme),theme);for(const view of ['login','cadastro','recuperar-senha','landing']){await page.evaluate(view=>navigateTo(view),view);await capture(theme+'-publico-'+view);}}}
                // Falha de inicialização: usa o caminho real do catch, com sessão indisponível.
                await context.route('**/php/api/session.php',route=>route.fulfill({status:503,contentType:'application/json',body:'{"success":false,"message":"Indisponível no teste"}'}));
                await page.goto(origin+'/#login');await page.reload();await page.waitForFunction(()=>document.getElementById('login-feedback').textContent.includes('conectar'));
                ok(await page.locator('#login-feedback').getAttribute('data-ui-state')==='error','falha inicial apresenta estado error');
            }
            await context.close();console.log('Matriz concluída: '+profile.name);
        }
        ok(!errors.length,'sem erro JS ou HTTP de assets: '+errors.join('; '));ok(!network.length,'sem dependências de rede externa');
        fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify({engine,channel,checks,screens,errors,network},null,2));
        fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Evidências da auditoria</title><style>body{font:16px system-ui;max-width:1100px;margin:auto;padding:2rem}img{max-width:100%;height:auto}figure{margin:3rem 0}figcaption{font-weight:bold}</style><h1>Contas e dados exclusivamente de teste</h1>'+screens.map(s=>'<figure><figcaption>'+s.name+'</figcaption><a href="'+s.file+'"><img loading="lazy" src="'+s.file+'" alt="'+s.name+'"></a></figure>').join(''));
        console.log(checks+' verificações; '+screens.length+' capturas em '+out);
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
