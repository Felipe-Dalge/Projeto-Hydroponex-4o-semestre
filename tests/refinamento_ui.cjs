// Identidade visual e preservação dos dados: somente APIs/contas de fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const{createFixture,sensor,reading}=require('./support/design_fixture.cjs');
const root=path.resolve(__dirname,'..'),pub=path.join(root,'public'),out=path.join(root,'dist/refinement');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const file=path.resolve(pub,'.'+(req.url==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(pub+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.html':'text/html'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));});
let checks=0;const results=[];function ok(pass,label){assert.ok(pass,label);checks++;results.push(label);}
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        const context=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'reduce'}),page=await context.newPage(),fixture=createFixture(),errors=[];
        let mode='empty';page.on('pageerror',error=>errors.push(error.message));
        await context.route('**/php/api/**',route=>{
            if(new URL(route.request().url()).pathname.endsWith('/dashboard.php')){
                const measured=mode==='empty'?null:{...reading,valor:mode==='alert'?'7.0':'6.0',limite_min:mode==='limits'?null:'5.5',limite_max:mode==='limits'?null:'6.5',origem:'manual',antiga:mode==='old',estado:mode==='limits'?'sem_limites':mode==='alert'?'alerta':'normal'};
                return route.fulfill({contentType:'application/json',body:JSON.stringify({success:true,data:{total_plantas:2,plantas:{Normal:1,'Atenção':0,Alerta:1},consumo_hoje_l:null,data_consumo_hoje:'2026-12-07',consumo_diario:[],consumo_mensal:[],sensores:[{...sensor,ultima_medicao:measured,ultima_simulacao:null}],alertas_medicoes:mode==='alert'?1:0}})});
            }
            return fixture.route(route);
        });
        const settle=()=>page.waitForTimeout(120);
        await page.goto(url+'/#dashboard');await page.waitForFunction(()=>authReady&&selectedHorta&&document.getElementById('stat-total').textContent==='2');
        ok(await page.locator('.ui-stat-grid .ui-stat-card').count()===6,'seis indicadores com os IDs existentes');
        ok(await page.locator('#stat-total').innerText()==='2'&&await page.locator('#stat-normal').innerText()==='1'&&await page.locator('#stat-atencao').innerText()==='0'&&await page.locator('#stat-alerta').innerText()==='1','contagens reais da resposta preservadas');
        ok(await page.locator('#stat-consumo').innerText()==='Sem registro','ausência de consumo não vira zero');
        ok(await page.locator('.ui-stat-grid .ui-symbol').count()===6,'ícones contextualizam todos os indicadores');
        const states={empty:['Sem medições','neutral'],old:['Dados antigos','warning'],limits:['Limites pendentes','neutral'],alert:['1 alerta(s)','error'],normal:['Dentro dos limites','success']};
        for(const [key,[label,state]]of Object.entries(states)){
            mode=key;await page.evaluate(()=>renderMonitoringDashboard());
            ok(await page.locator('#stat-estado-geral').innerText()===label,'rótulo do estado preservado: '+key);
            ok(await page.locator('#stat-estado-geral').getAttribute('data-ui-status')===state,'cor semântica fiel ao estado: '+key);
        }
        for(const theme of ['light','dark']){
            await page.evaluate(theme=>setTheme(theme),theme);
            let commonButton;
            for(const area of ['administrativa','agricultor','tecnica']){
                await page.evaluate(area=>switchWorkspace(area),area);await page.waitForFunction(()=>!workspaceSwitching);await settle();
                ok(await page.evaluate(area=>document.documentElement.dataset.workspace===area,area),'identidade da visão '+theme+' '+area);
                ok(await page.locator('#app-sidebar [data-workspace-label]').isVisible(),'visão identificada no menu '+area);
                const ink=await page.evaluate(()=>HydroUI.color('workspace-ink'));
                ok(await page.evaluate(({ink,area})=>ink===HydroUI.color(area==='tecnica'?'water-ink':'cultivation-ink'),{ink,area}),'azul técnico/verde de cultivo '+area);
                const nav=page.locator('#app-sidebar [aria-current="page"]');
                ok(await nav.count()===1,'um item ativo na visão '+area);
                ok(await nav.evaluate(node=>getComputedStyle(node,'::before').content==='""'&&parseFloat(getComputedStyle(node,'::before').width)===3),'marcador discreto de navegação '+area);
                await page.evaluate(()=>navigateTo('perfil'));await settle();
                const bg=await page.locator('#view-perfil button[type="submit"]').first().evaluate(node=>getComputedStyle(node).backgroundColor);
                if(commonButton)ok(bg===commonButton,'botão primário compartilhado entre visões '+area);else commonButton=bg;
            }
        }
        await page.evaluate(()=>switchWorkspace('administrativa'));await page.waitForFunction(()=>!workspaceSwitching);
        await page.evaluate(()=>navigateTo('hortas'));await page.waitForSelector('#hortas-list .ui-resource');
        ok(await page.locator('#hortas-list h2 .ui-symbol').count()===1,'horta com ícone local de cultivo');
        ok(await page.locator('#hortas-list h2 .ui-resource-name').innerText()==='Horta de teste visual','nome da horta preservado');
        ok(await page.locator('#hortas-list button').count()===3,'ações de consultar, editar e excluir preservadas');
        await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForSelector('#monitor-sensors .ui-resource');
        ok(await page.locator('#monitor-sensors [data-accent="water"] .ui-icon').count()>0,'sensor com identidade azul');
        ok(await page.locator('#monitor-sensors button[data-variant="danger"]').count()===1,'ação destrutiva mantém aparência própria');
        await page.evaluate(()=>navigateTo('infraestrutura'));await settle();
        for(const tab of ['culturas','reservatorios','estruturas','nutrientes']){
            await page.evaluate(tab=>showInfrastructure(tab),tab);await settle();
            ok(await page.locator('#infra-list .ui-resource-heading .ui-icon').count()>0,'recurso contextualizado: '+tab);
        }
        for(const width of [320,375,768,1366,1920]){
            await page.setViewportSize({width,height:900});await page.evaluate(()=>navigateTo('dashboard'));await settle();
            ok(await page.evaluate(()=>[...document.querySelectorAll('.ui-stat-grid .ui-stat-card')].every(node=>{const r=node.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&node.scrollWidth<=node.clientWidth+1;})),'indicadores íntegros em '+width);
            if(width===1366){await page.locator('#app-sidebar button').last().scrollIntoViewIfNeeded();ok(await page.locator('#app-sidebar button').last().evaluate(node=>node.getBoundingClientRect().bottom<=innerHeight),'navegação inferior acessível no notebook');}
        }
        await page.setViewportSize({width:1366,height:768});await settle();
        await page.locator('#app-sidebar nav [data-ui-nav="page:configuracoes"]').scrollIntoViewIfNeeded();
        ok(await page.locator('#app-sidebar nav').evaluate(nav=>nav.getBoundingClientRect().bottom<=nav.nextElementSibling.getBoundingClientRect().top),'navegação não fica coberta pelo rodapé no notebook');
        ok(await page.locator('#app-sidebar nav [data-ui-nav="page:configuracoes"]').evaluate(node=>node.getBoundingClientRect().bottom<=node.closest('nav').getBoundingClientRect().bottom+1),'último item de navegação acessível por rolagem');
        await page.evaluate(()=>switchWorkspace('tecnica'));await page.waitForFunction(()=>!workspaceSwitching);await settle();
        ok(await page.locator('#app-sidebar nav').evaluate(nav=>nav.getBoundingClientRect().top-document.querySelector('#app-sidebar [data-workspace-label]').getBoundingClientRect().bottom<60),'navegação técnica próxima da identificação da visão');
        await page.screenshot({path:path.join(out,'tecnica-notebook.png')});
        fixture.setUser(null);await page.reload();await page.waitForFunction(()=>authReady);await page.evaluate(()=>navigateTo('cadastro'));
        for(const width of [320,375,768]){
            await page.setViewportSize({width,height:1000});await settle();
            ok(await page.locator('.ui-account-mode label').evaluateAll(nodes=>nodes.every(node=>{const r=node.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth&&node.scrollWidth<=node.clientWidth+1;})),'modalidade da conta sem recorte em '+width);
            ok(await page.locator('#register-individual label .ui-symbol').count()===3,'ícones das funções presentes em '+width);
        }
        await page.locator('input[name="modalidade"][value="multifuncional"]').check();
        ok(await page.locator('#register-individual').isHidden()&&await page.locator('#register-multifuncional').isVisible(),'modalidade mantém comportamento original');
        await page.locator('#register-multifuncional input[value="tecnico"]').check();
        const selection=await page.evaluate(()=>registrationSelection(document.querySelector('#view-cadastro form')));
        ok(selection.modalidade==='multifuncional'&&selection.perfis.join(',')==='administrador,tecnico','seleção funcional preservada sem alterar regras');
        ok(await page.locator('#register-multifuncional [data-profile="tecnico"] .ui-symbol').getAttribute('data-accent')==='water','identidade técnica no cadastro');
        await page.screenshot({path:path.join(out,'cadastro-multifuncional.png')});
        ok(!errors.length,'sem erros JavaScript: '+errors.join(';'));
        fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({checks,results},null,2));console.log(checks+' verificações do refinamento visual aprovadas.');
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
