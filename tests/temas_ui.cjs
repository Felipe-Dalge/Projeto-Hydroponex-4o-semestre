const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const{createFixture,garden}=require('./support/design_fixture.cjs');
const{inspectThemeContrast}=require('./support/theme_contrast.cjs');
const root=path.resolve(__dirname,'..'),pub=path.join(root,'public'),before=process.argv.includes('--before'),out=path.join(root,'dist/theme-audit',before?'before':'after');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),file=path.resolve(pub,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!file.startsWith(pub+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));});
let checks=0;const measurements=[],results=[];const ok=(value,label)=>{assert.ok(value,label);checks++;results.push(label);};
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        const context=await browser.newContext({viewport:{width:1440,height:1100},colorScheme:'dark',reducedMotion:'reduce'}),fixture=createFixture(),page=await context.newPage(),errors=[];
        page.on('pageerror',e=>errors.push(e.message));await context.route('**/php/api/**',fixture.route);
        await page.goto(url+'/#dashboard');await page.waitForFunction(()=>authReady&&selectedHorta);
        const settle=()=>page.waitForTimeout(100);
        if(!before){
            ok(await page.evaluate(()=>HydroTheme.preference==='system'&&HydroTheme.resolved==='dark'&&localStorage.getItem('hydro_theme')===null),'sem preferência respeita sistema escuro sem gravar escolha');
        }
        async function inspect(name){await settle();const data=await page.evaluate(inspectThemeContrast);measurements.push({name,...data});if(!before)ok(!data.failures.length,'contraste '+name+': '+JSON.stringify(data.failures.slice(0,3)));}
        for(const theme of ['light','dark']){
            await page.evaluate(theme=>setTheme(theme),theme);
            for(const view of ['dashboard','hortas','plantas','infraestrutura','monitoramento','equipe','tarefas','colaboracao','consumo','relatorios','perfil','configuracoes']){await page.evaluate(view=>navigateTo(view),view);await inspect(theme+'-'+view);}
            await page.evaluate(()=>openHortaForm());await inspect(theme+'-dialog-horta');await page.evaluate(()=>document.getElementById('modal-horta').close());
            await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForFunction(()=>monitoringSensors.length===1);await page.evaluate(()=>openSensorForm(monitoringSensors[0]));await inspect(theme+'-dialog-sensor');await page.evaluate(()=>document.getElementById('monitor-dialog').close());
            await page.evaluate(()=>openViewSelector());await inspect(theme+'-dialog-visao');await page.evaluate(()=>document.getElementById('view-dialog').close());
            if(!before){
                await page.evaluate(()=>navigateTo('infraestrutura'));await settle();
                for(const tab of ['culturas','reservatorios','estruturas','nutrientes']){
                    await page.evaluate(tab=>showInfrastructure(tab),tab);await inspect(theme+'-infra-'+tab);
                    await page.evaluate(()=>openInfrastructureForm());await page.waitForSelector('#infra-dialog[open]');await inspect(theme+'-form-'+tab);await page.evaluate(()=>document.getElementById('infra-dialog').close());
                }
                await page.evaluate(()=>openPlantForm());await page.waitForSelector('#modal-planta:visible');await inspect(theme+'-form-planta');await page.evaluate(()=>closeModalNovaPlanta());
                const dialogs=await page.locator('dialog').evaluateAll(nodes=>nodes.map(node=>node.id));
                for(const id of dialogs){await page.evaluate(id=>document.getElementById(id).showModal(),id);ok(await page.locator('#'+id).evaluate(node=>getComputedStyle(node).backgroundColor===getComputedStyle(document.getElementById('app-header')).backgroundColor),'superfície do diálogo '+theme+' '+id);await page.evaluate(id=>document.getElementById(id).close(),id);}
                await page.evaluate(()=>{const box=document.createElement('div');box.id='theme-status-fixtures';for(const state of ['info','loading','empty','success','warning','error']){const p=document.createElement('p');p.setAttribute('role','status');HydroUI.feedback(p,'Estado de teste: '+state,state);box.append(p);}document.querySelector('.view-page:not(.hidden)').append(box);});
                await inspect(theme+'-feedback-dinamico');await page.locator('#theme-status-fixtures').evaluate(node=>node.remove());
            }
            for(const area of ['agricultor','tecnica']){await page.evaluate(area=>switchWorkspace(area),area);await page.waitForFunction(()=>!workspaceSwitching);await inspect(theme+'-'+area);}
            await page.evaluate(()=>switchWorkspace('administrativa'));await page.waitForFunction(()=>!workspaceSwitching);
            await page.screenshot({path:path.join(out,theme+'-administracao.png')});
        }
        fixture.setUser(null);await page.reload();await page.waitForFunction(()=>authReady);
        for(const theme of ['light','dark']){await page.evaluate(theme=>setTheme(theme),theme);for(const view of ['login','cadastro','recuperar-senha','landing']){await page.evaluate(view=>navigateTo(view),view);await inspect(theme+'-'+view);}}
        if(!before){
            await page.evaluate(()=>navigateTo('landing'));
            for(const width of [320,375,768,1440]){
                await page.setViewportSize({width,height:1000});await settle();
                ok(await page.locator('#view-landing>nav').evaluate(nav=>[...nav.querySelectorAll('button,select')].filter(node=>node.getBoundingClientRect().width>0).every(node=>{const r=node.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})),'controles públicos sem recorte '+width);
            }
            await page.setViewportSize({width:1440,height:1100});
            // All state, authentication and filters must survive a visual preference.
            await page.evaluate(()=>{localStorage.setItem('another_application_setting','keep');});
            await page.evaluate(()=>navigateTo('login'));await page.locator('#theme-login').selectOption('system');
            await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>HydroTheme.resolved==='light');
            ok(await page.evaluate(()=>HydroTheme.preference==='system'),'Sistema segue alteração do sistema operacional');
            await page.evaluate(()=>setTheme('dark'));await page.emulateMedia({colorScheme:'light'});await settle();
            ok(await page.evaluate(()=>HydroTheme.resolved==='dark'),'preferência explícita ignora sistema');
            await page.reload();await page.waitForFunction(()=>authReady);
            ok(await page.evaluate(()=>HydroTheme.preference==='dark'&&document.documentElement.classList.contains('dark')),'preferência explícita sobrevive ao reload');
            const second=await context.newPage();await second.goto(url+'/#login');await second.waitForFunction(()=>authReady);
            await page.evaluate(()=>setTheme('light'));await second.waitForFunction(()=>HydroTheme.preference==='light');
            ok(await second.evaluate(()=>!document.documentElement.classList.contains('dark')),'tema sincronizado entre abas');
            await second.evaluate(()=>setTheme('system'));await page.waitForFunction(()=>HydroTheme.preference==='system');
            ok(await page.evaluate(()=>localStorage.getItem('another_application_setting')==='keep'),'preferência de outro aplicativo preservada');
            await page.evaluate(()=>setTheme('dark'));await second.waitForFunction(()=>HydroTheme.preference==='dark');
            await page.evaluate(()=>localStorage.removeItem('hydro_theme'));await second.waitForFunction(()=>HydroTheme.preference==='system');
            ok(await second.evaluate(()=>HydroTheme.preference==='system'),'remoção da preferência em outra aba retorna ao sistema');
            await second.close();await page.evaluate(()=>setTheme('system'));
            ok(await page.evaluate(()=>HydroTheme.setPreference('invalid')===false&&HydroTheme.preference==='system'),'valor inválido não muda tema');
            fixture.setUser({id:1,nome:'Pessoa de teste',email:'theme@example.test',perfis:['administrador','agricultor','tecnico'],areas:['administrativa','agricultor','tecnica'],area:'administrativa',hortas:[garden],hortas_visao:[garden],visao_revisao:0,pode_criar_horta:true});
            // Restore a complete user using the public fixture's existing garden.
            await page.evaluate(()=>setTheme('dark'));await page.reload();await page.waitForFunction(()=>authReady&&selectedHorta);
            await page.evaluate(()=>navigateTo('perfil'));await page.locator('#profile-name').fill('Nome ainda não salvo');
            const identity=await page.evaluate(()=>({id:currentUser.id,csrf:csrfToken})),calls=fixture.calls.length;
            await page.evaluate(()=>setTheme('light'));await settle();
            ok(await page.locator('#profile-name').inputValue()==='Nome ainda não salvo','tema preserva formulário não salvo');
            ok(await page.evaluate(identity=>currentUser.id===identity.id&&csrfToken===identity.csrf,identity),'tema preserva identidade e CSRF');
            ok(fixture.calls.length===calls,'trocar tema não chama APIs nem autentica novamente');
            for(const area of ['agricultor','tecnica','administrativa']){
                await page.evaluate(area=>switchWorkspace(area),area);await page.waitForFunction(()=>!workspaceSwitching);
                ok(await page.evaluate(()=>HydroTheme.preference==='light'&&!document.documentElement.classList.contains('dark')),'preferência preservada na visão '+area);
            }
            await page.evaluate(()=>navigateTo('configuracoes'));await page.locator('#theme-btn-system').click();
            ok(await page.locator('#theme-btn-system').getAttribute('aria-pressed')==='true'&&await page.locator('#theme-btn-light').getAttribute('aria-pressed')==='false','opção ativa representa preferência, não apenas cor resolvida');
            await page.locator('#theme-btn-dark').click();await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForFunction(()=>monitoringSensors.length===1);
            await page.locator('#monitor-filter-sensor').selectOption('1');await page.evaluate(()=>renderMonitoringChart());
            const chart=await page.evaluate(()=>({id:monitoringChart.id,data:JSON.stringify(monitoringChart.data.datasets.map(d=>d.data)),labels:JSON.stringify(monitoringChart.data.labels)}));
            for(const theme of ['light','dark']){
                await page.evaluate(theme=>setTheme(theme),theme);await settle();
                ok(await page.evaluate(chart=>monitoringChart.id===chart.id&&JSON.stringify(monitoringChart.data.datasets.map(d=>d.data))===chart.data&&JSON.stringify(monitoringChart.data.labels)===chart.labels,chart),'gráfico mantém instância, dados e datas '+theme);
                ok(await page.evaluate(()=>monitoringChart.options.plugins.legend.labels.color===HydroUI.color('chart-text')&&monitoringChart.options.scales.x.ticks.color===HydroUI.color('chart-text')&&monitoringChart.options.scales.y.grid.color===HydroUI.color('chart-grid')),'legendas/eixos/grade adaptados '+theme);
                ok(await page.evaluate(()=>monitoringChart.options.plugins.tooltip.backgroundColor===HydroUI.color('chart-tooltip-bg')&&monitoringChart.options.plugins.tooltip.bodyColor===HydroUI.color('chart-tooltip-text')),'tooltip adaptado '+theme);
                await page.evaluate(()=>{const list=monitoringChart.data.datasets,idx=list.findIndex(d=>d.data.some(v=>v!==null));monitoringChart.tooltip.setActiveElements([{datasetIndex:idx,index:0}],{x:80,y:80});monitoringChart.update('none');});
                ok(await page.evaluate(()=>monitoringChart.tooltip.labelTextColors.every(color=>color===HydroUI.color('chart-tooltip-text'))),'texto efetivo do tooltip acompanha tema '+theme);
                await page.locator('#chart-monitor-history').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,theme+'-tooltip.png')});
                await page.evaluate(()=>openSensorForm(monitoringSensors[0]));await inspect(theme+'-dynamic-dialog');
                ok(await page.locator('#monitor-dialog').evaluate(node=>getComputedStyle(node).backgroundColor===getComputedStyle(document.getElementById('app-header')).backgroundColor),'diálogo dinâmico segue superfície '+theme);
                await page.evaluate(()=>document.getElementById('monitor-dialog').close());
            }
            for(const width of [320,375,768,1440]){
                await page.setViewportSize({width,height:1000});await settle();
                ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'seletor responsivo '+width);
            }
            await page.evaluate(()=>navigateTo('configuracoes'));await page.setViewportSize({width:320,height:1000});await settle();
            ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'três opções de configuração cabem no celular');
            await page.evaluate(()=>setTheme('dark'));await page.screenshot({path:path.join(out,'configuracoes-mobile-dark.png')});
            // Non-text contrast and gradients, independently of the plain-text scanner.
            for(const theme of ['light','dark']){
                await page.evaluate(theme=>setTheme(theme),theme);
                const palette=await page.evaluate(()=>{
                    const rgb=s=>{if(s.startsWith('#')){let h=s.slice(1);if(h.length===3)h=h.split('').map(v=>v+v).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}return s.match(/[\d.]+/g).slice(0,3).map(Number);};
                    const lum=c=>{const v=rgb(c).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
                    const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
                    return {focus:ratio(HydroUI.color('focus'),HydroUI.color('surface')),border:ratio(HydroUI.color('control-border'),HydroUI.color('control-bg')),tooltip:ratio(HydroUI.color('chart-tooltip-bg'),HydroUI.color('chart-tooltip-text')),gradient:Math.min(ratio(HydroUI.color('gradient-start'),HydroUI.color('background')),ratio(HydroUI.color('gradient-end'),HydroUI.color('background')))};
                });
                ok(palette.focus>=3&&palette.border>=3,'foco e borda com contraste mínimo '+theme);
                ok(palette.tooltip>=4.5&&palette.gradient>=3,'contraste tooltip/gradiente '+theme);
            }
            // Invitation uses the same state and preference, including strict CSP.
            await page.goto(url+'/convite.html#'+'a'.repeat(64));await page.waitForSelector('#invite-offer:visible');
            ok(await page.evaluate(()=>HydroTheme.preference==='dark'&&document.documentElement.classList.contains('dark')),'convite compartilha preferência');
            await page.locator('#theme-convite').selectOption('light');await inspect('convite-light');
            await page.locator('#theme-convite').selectOption('dark');await inspect('convite-dark');
            ok(await page.evaluate(()=>getComputedStyle(document.querySelector('main')).colorScheme==='dark'),'controles nativos seguem color-scheme');
            await page.screenshot({path:path.join(out,'convite-dark.png')});
            ok(await page.evaluate(()=>[...document.images].every(image=>getComputedStyle(image).filter==='none')),'fotografias e logotipos sem inversão');
            ok(await page.evaluate(()=>{const node=document.createElement('span');node.style.animation='ui-spin 1s linear infinite';document.body.append(node);const duration=parseFloat(getComputedStyle(node).animationDuration);node.remove();return duration<=.001;}),'movimento reduzido respeitado');
            // Apply before the first stylesheet becomes available, even on a slow load.
            const early=await browser.newContext({colorScheme:'light'});await early.addInitScript(()=>localStorage.setItem('hydro_theme','dark'));await early.route('**/php/api/**',createFixture().route);
            let release;const held=new Promise(resolve=>release=resolve);await early.route('**/tokens.css',async route=>{await held;return route.continue();});
            const earlyPage=await early.newPage(),navigation=earlyPage.goto(url+'/#login');await earlyPage.waitForFunction(()=>typeof HydroTheme!=='undefined');
            ok(await earlyPage.evaluate(()=>document.documentElement.classList.contains('dark')&&document.readyState==='loading'),'preferência aplicada antes do CSS e DOM prontos');release();await navigation;await early.close();
            // Blocked storage must not break theme or authentication.
            const blocked=await browser.newContext({colorScheme:'dark'});await blocked.addInitScript(()=>{for(const method of ['getItem','setItem','removeItem'])Storage.prototype[method]=()=>{throw new DOMException('Bloqueado','SecurityError');};});await blocked.route('**/php/api/**',createFixture().route);
            const blockedPage=await blocked.newPage();await blockedPage.goto(url+'/#configuracoes');await blockedPage.waitForFunction(()=>authReady&&currentUser);
            await blockedPage.evaluate(()=>setTheme('light'));ok(await blockedPage.evaluate(()=>HydroTheme.resolved==='light'&&!HydroTheme.persistent&&!!currentUser),'armazenamento bloqueado conserva tema em memória e sessão');
            ok(await blockedPage.locator('[data-theme-status]').innerText()!=='','limitação de persistência informada');await blocked.close();
            // Saved preferences are restored by an actual browser-profile reopening.
            const profile=fs.mkdtempSync(path.join(root,'dist/theme-audit/browser-profile-'));
            let persistent=await chromium.launchPersistentContext(profile,{channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true,colorScheme:'light'});
            await persistent.route('**/php/api/**',createFixture().route);let persistentPage=await persistent.newPage();await persistentPage.goto(url+'/#login');await persistentPage.evaluate(()=>HydroTheme.setPreference('dark'));await persistent.close();
            persistent=await chromium.launchPersistentContext(profile,{channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true,colorScheme:'light'});await persistent.route('**/php/api/**',createFixture().route);persistentPage=await persistent.newPage();await persistentPage.goto(url+'/#login');
            ok(await persistentPage.evaluate(()=>HydroTheme.preference==='dark'&&HydroTheme.resolved==='dark'),'fechar/reabrir perfil do navegador preserva preferência');await persistent.close();
            const ownedProfiles=path.resolve(root,'dist/theme-audit');assert.ok(path.resolve(profile).startsWith(ownedProfiles+path.sep)&&path.basename(profile).startsWith('browser-profile-'));fs.rmSync(profile,{recursive:true,force:true});
            ok(!errors.length,'sem erros de execução: '+errors.join(';'));
        }

        if(!before){ok(!errors.length,'sem erros de execução: '+errors.join(';'));}
        fs.writeFileSync(path.join(out,'contrast.json'),JSON.stringify({checks,results,measurements,errors},null,2));
        console.log((before?'Diagnóstico anterior':'Temas')+': '+checks+' verificações, '+measurements.length+' estados; '+measurements.reduce((sum,m)=>sum+m.failures.length,0)+' ocorrências de contraste insuficiente.');
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
