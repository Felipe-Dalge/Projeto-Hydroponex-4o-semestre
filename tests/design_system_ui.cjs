// Auditoria de apresentação com navegador real/APIs controladas. Não cria dados no Hydroponex.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createFixture}=require('./support/design_fixture.cjs');
const root=path.resolve(__dirname,'..'),publicRoot=path.join(root,'public'),before=process.argv.includes('--before');
const out=process.env.HYDROPONEX_DESIGN_OUTPUT?path.resolve(process.env.HYDROPONEX_DESIGN_OUTPUT):path.join(root,'dist/design-system',before?'before':'after');fs.mkdirSync(out,{recursive:true});
let checks=0;const audit=[];
function ok(value,label){assert.ok(value,label);checks++;}
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname;const file=path.resolve(publicRoot,'.'+(name==='/'?'/index.html':decodeURIComponent(name)));if(!file.startsWith(publicRoot+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.png')?'image/png':'text/html');res.end(fs.readFileSync(file));});
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        const context=await browser.newContext({viewport:{width:1440,height:1100},reducedMotion:'reduce'}),page=await context.newPage(),fixture=createFixture(),errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await context.route('**/php/api/**',fixture.route);
        const url='http://127.0.0.1:'+server.address().port;
        await page.goto(url+'/#dashboard');await page.waitForFunction(()=>authReady&&selectedHorta);
        async function settle(){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.waitForTimeout(80);}
        async function screen(name){
            await settle();
            const data=await page.evaluate(()=>{const visible=el=>el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0;return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,unlabeled:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(visible).filter(el=>!el.labels?.length&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')).map(el=>el.id||el.name),buttons:[...document.querySelectorAll('button')].filter(visible).map(el=>({text:el.textContent.trim().slice(0,50),height:el.getBoundingClientRect().height,bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color,icon:!!el.querySelector('svg,i[data-lucide]'),variant:el.dataset.variant})),navigation:[...document.querySelectorAll('#app-sidebar nav button')].filter(visible).map(el=>({text:el.textContent.trim(),icon:!!el.querySelector('svg'),active:el.getAttribute('aria-current')}))};});
            audit.push({name,...data});
            if(!before){ok(!data.overflow,'sem transbordamento: '+name);ok(data.navigation.every(el=>el.icon),'ícones consistentes: '+name);ok(!data.unlabeled.length,'rótulos associados: '+name+' '+data.unlabeled.join(','));ok(data.buttons.every(b=>b.height>=44),'alvos de interação: '+name);}
            await page.screenshot({path:path.join(out,name+'.png')});
        }
        for(const theme of ['light','dark']){
            await page.evaluate(theme=>setTheme(theme),theme);
            for(const view of ['dashboard','hortas','plantas','infraestrutura','monitoramento','equipe','tarefas','colaboracao','consumo','relatorios','perfil','configuracoes']){
                await page.evaluate(view=>navigateTo(view),view);await page.waitForSelector('#view-'+view+':visible');await screen(theme+'-'+view);
            }
            await page.evaluate(()=>openHortaForm());await page.waitForSelector('#modal-horta[open]');await screen(theme+'-modal-horta');await page.evaluate(()=>document.getElementById('modal-horta').close());
            await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForFunction(()=>monitoringSensors.length===1);
            await page.evaluate(()=>openSensorForm(monitoringSensors[0]));await page.waitForSelector('#monitor-dialog[open]');await screen(theme+'-modal-sensor');await page.evaluate(()=>document.getElementById('monitor-dialog').close());
            await page.evaluate(()=>openViewSelector());await page.waitForSelector('#view-dialog[open]');await screen(theme+'-modal-visao');await page.evaluate(()=>document.getElementById('view-dialog').close());
            for(const area of ['agricultor','tecnica']){
                await page.evaluate(area=>switchWorkspace(area),area);await page.waitForFunction(area=>currentUser.area===area&&!workspaceSwitching,area);await screen(theme+'-'+area);
            }
            await page.evaluate(()=>switchWorkspace('administrativa'));await page.waitForFunction(()=>!workspaceSwitching&&currentUser.area==='administrativa');
        }
        for(const width of [320,375,768]){
            await page.setViewportSize({width,height:900});await page.evaluate(()=>navigateTo('plantas'));await screen('mobile-'+width+'-plantas');
        }
        await page.setViewportSize({width:375,height:900});await page.locator('#mobile-menu-btn').click();await screen('mobile-menu');await page.locator('#close-mobile-menu').click();
        if(!before){
            // Exercise real presentation helpers without changing business data.
            await page.setViewportSize({width:1440,height:1100});
            for(const theme of ['light','dark']){
                await page.evaluate(theme=>setTheme(theme),theme);await settle();
                const contrasts=await page.evaluate(()=>{
                    const channel=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
                    const luminance=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(Number).map(channel);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
                    return ['primary','secondary','tertiary','info','danger','danger-solid'].map(variant=>{
                        const b=document.createElement('button');b.type='button';b.textContent='Ação de teste';HydroUI.button(b,variant);document.body.append(b);
                        const css=getComputedStyle(b),fg=luminance(css.color),bg=luminance(css.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(document.documentElement).backgroundColor:css.backgroundColor);b.remove();
                        return {variant,ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)};
                    });
                });
                for(const contrast of contrasts)ok(contrast.ratio>=4.5,'contraste '+theme+' '+contrast.variant+': '+contrast.ratio.toFixed(2));
            }
            await page.evaluate(()=>navigateTo('monitoramento'));await settle();
            await page.locator('#monitor-filter-sensor').selectOption('1');await page.evaluate(()=>renderMonitoringChart());
            const plot=await page.evaluate(()=>({data:JSON.stringify(monitoringChart.data.datasets.map(d=>d.data)),labels:JSON.stringify(monitoringChart.data.labels),color:monitoringChart.data.datasets[0].borderColor}));
            await page.evaluate(()=>setTheme('light'));await settle();
            ok(await page.evaluate(plot=>plot.data===JSON.stringify(monitoringChart.data.datasets.map(d=>d.data))&&plot.labels===JSON.stringify(monitoringChart.data.labels)&&plot.color!==monitoringChart.data.datasets[0].borderColor,plot),'tema muda cores do histórico sem mudar medições');
            await page.setViewportSize({width:375,height:900});
            await page.locator('#mobile-menu-btn').focus();await page.keyboard.press('Enter');await settle();
            ok(await page.locator('#close-mobile-menu').evaluate(el=>el===document.activeElement),'menu recebe foco');
            ok(await page.locator('main').evaluate(el=>el.inert),'conteúdo de fundo inerte durante menu');
            await page.keyboard.press('Shift+Tab');
            ok(await page.locator('#mobile-sidebar button').last().evaluate(el=>el===document.activeElement),'Tab reverso permanece no menu');
            await page.keyboard.press('Tab');
            ok(await page.locator('#close-mobile-menu').evaluate(el=>el===document.activeElement),'Tab avança dentro do menu');
            await page.keyboard.press('Escape');await settle();
            ok(await page.locator('#mobile-menu-btn').evaluate(el=>el===document.activeElement&&el.getAttribute('aria-expanded')==='false'),'Escape fecha menu e restaura foco');
            ok(await page.locator('#mobile-menu-btn').evaluate(el=>parseFloat(getComputedStyle(el).outlineWidth)>=3),'foco por teclado visível');
            for(const mode of ['inicio','sensores','monitoramento','manutencao','historico']){
                await page.evaluate(async mode=>{if(currentUser.area!=='tecnica')await switchWorkspace('tecnica');openTechnical(mode);},mode);await settle();
                const current=await page.locator('#mobile-sidebar [aria-current="page"]').getAttribute('data-ui-nav');
                ok(current==='technical:'+mode,'estado ativo técnico '+mode);
            }
            await page.evaluate(()=>switchWorkspace('administrativa'));await settle();
            await page.evaluate(()=>openHortaForm());await settle();
            await page.locator('#horta-nome').fill('');
            await page.locator('#horta-nome').evaluate(el=>el.reportValidity());
            ok(await page.locator('#horta-nome').getAttribute('aria-invalid')==='true','erro de validação acessível');
            await page.locator('#horta-nome').fill('Nome de teste');
            ok(await page.locator('#horta-nome').getAttribute('aria-invalid')===null,'campo corrigido remove erro');
            await page.evaluate(()=>document.getElementById('modal-horta').close());
            const calls=fixture.calls.length;
            const states=await page.evaluate(()=>{
                const n=document.createElement('p');n.setAttribute('role','status');document.body.append(n);
                const result=[];
                for(const state of ['loading','empty','success','warning','error']){HydroUI.feedback(n,'<img src=x onerror=alert(1)>',state);result.push(n.dataset.uiState===state&&!!n.querySelector('svg')&&!n.querySelector('img')&&n.textContent==='<img src=x onerror=alert(1)>');}
                n.remove();const b=document.createElement('button');b.type='button';b.textContent='Salvar';HydroUI.button(b,'primary');document.body.append(b);HydroUI.loading(b,true);result.push(b.getAttribute('aria-busy')==='true'&&getComputedStyle(b,'::after').animationName==='ui-spin');HydroUI.loading(b,false);result.push(b.getAttribute('aria-busy')==='false');b.remove();return result;
            });
            states.forEach((pass,i)=>ok(pass,'estado compartilhado seguro '+i));
            ok(fixture.calls.length===calls,'componentes visuais não fazem requisições à API');
        }
        fixture.setEmpty(true);await page.evaluate(()=>navigateTo('hortas'));await screen('estado-vazio');
        fixture.setFailure(true);await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForFunction(()=>document.getElementById('monitor-feedback').textContent.includes('Falha'));await screen('estado-erro');fixture.setFailure(false);
        fixture.setUser(null);await page.reload();await page.waitForFunction(()=>authReady);
        for(const view of ['login','cadastro','recuperar-senha','landing']){await page.evaluate(view=>navigateTo(view),view);await screen('publico-'+view);}
        if(!before){
            await page.evaluate(()=>setTheme('system'));
            for(const theme of ['light','dark']){
                await page.emulateMedia({colorScheme:theme});await page.goto(url+'/convite.html#'+'a'.repeat(64));await page.waitForSelector('#invite-login:visible');await screen(theme+'-convite-login');
                await page.locator('#show-register').click();await screen(theme+'-convite-cadastro');
                fixture.setUser({id:1,email:'visual@example.test',perfis:['administrador']});
                await page.goto(url+'/convite.html#'+'a'.repeat(64));await page.waitForSelector('#invite-offer:visible');await screen(theme+'-convite-oferta');
                fixture.setUser(null);
            }
        }
        fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify({before,checks,errors,screens:audit},null,2));
        ok(errors.length===0,'sem erro JS: '+errors.join('; '));
        console.log((before?'Auditoria anterior: ':'Design System: ')+checks+' verificações; '+audit.length+' capturas em '+out+'.');
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
