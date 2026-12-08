// Recursos reais com APIs isoladas; também aceita Apache descartável em loopback.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createFixture}=require('./support/design_fixture.cjs');
const root=path.resolve(__dirname,'..'),pub=path.join(root,'public'),out=path.join(root,'dist/graphic-audit');fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.html':'text/html'};
let checks=0;const results=[];function ok(value,label){assert.ok(value,label);checks++;results.push(label);}
function exact(file){let current=pub;for(const part of path.relative(pub,file).split(path.sep)){if(!fs.readdirSync(current).includes(part))return false;current=path.join(current,part);}return true;}
const server=http.createServer((req,res)=>{
    const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/(?:hydroponex|instalacoes\/hydroponex)\//,'/');
    const file=path.resolve(pub,'.'+(relative==='/'?'/index.html':relative));
    if(!file.startsWith(pub+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()||!exact(file)){res.writeHead(404);res.end();return;}
    if(!mime[path.extname(file)]){res.writeHead(403);res.end();return;}
    res.setHeader('Content-Type',mime[path.extname(file)]);res.end(fs.readFileSync(file));
});
(async()=>{
    const external=process.env.HYDROPONEX_GRAPHICS_URL;
    if(external)assert.ok(['127.0.0.1','localhost'].includes(new URL(external).hostname),'Servidor de teste deve estar em loopback.');
    if(!external)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin=external?new URL(external).origin:'http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        for(const prefix of ['/hydroponex/','/instalacoes/hydroponex/']){
            const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
            const fixture=createFixture(),page=await context.newPage(),errors=[],bad=[],unexpected=[],requests=[],consoleMessages=[];
            page.on('pageerror',e=>errors.push(e.message));
            page.on('console',message=>{if(['warning','error'].includes(message.type()))consoleMessages.push({type:message.type(),text:message.text()});});
            page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)bad.push([r.status(),r.url()]);});
            await context.route('**/*',async route=>{
                const req=route.request(),url=new URL(req.url());
                if(url.hostname==='images.example.test'){
                    requests.push({path:url.pathname,referrer:req.headers().referer});
                    if(url.pathname.includes('valid'))return route.fulfill({contentType:'image/svg+xml',body:fs.readFileSync(path.join(pub,'assets/images/avatar-placeholder.svg'))});
                    return route.fulfill({status:url.pathname.includes('html')?200:404,contentType:'text/html',body:'Imagem ausente'});
                }
                if(url.origin!==origin){unexpected.push(url.href);return route.abort();}
                if(url.pathname.includes('/php/api/'))return fixture.route(route);
                if(url.pathname.endsWith('ImagemLogoSite.png'))await new Promise(resolve=>setTimeout(resolve,180));
                return route.continue();
            });
            const settle=()=>page.waitForTimeout(120);
            await page.goto(origin+prefix+'#dashboard');await page.waitForFunction(()=>authReady&&selectedHorta);
            ok(await page.evaluate(()=>Chart.version==='4.6.2'&&typeof lucide.createIcons==='function'&&!!tailwind.config),'bibliotecas locais carregadas '+prefix);
            ok(await page.evaluate(()=>chartConsumoDash===null&&document.querySelector('#chart-dash-consumo').hidden),'consumo ausente não vira série de zeros '+prefix);
            ok(await page.locator('#chart-dash-consumo').locator('..').getByRole('status').isVisible(),'estado vazio visível '+prefix);
            for(const theme of ['light','dark']){
                await page.evaluate(theme=>setTheme(theme),theme);
                for(const width of [320,768,1440]){
                    await page.setViewportSize({width,height:1000});await settle();
                    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem transbordamento '+prefix+theme+width);
                    ok(await page.evaluate(()=>[...document.querySelectorAll('svg use')].filter(n=>n.getBoundingClientRect().width).every(n=>n.getBBox().width>0)),'sprites realmente renderizados '+prefix+theme+width);
                    const missing=await page.evaluate(()=>[...document.images].filter(n=>n.getBoundingClientRect().width).some(n=>!n.complete||!n.naturalWidth));
                    ok(!missing,'imagens visíveis decodificadas '+prefix+theme+width);
                }
            }
            await page.setViewportSize({width:1200,height:1000});
            await page.evaluate(()=>{const button=document.createElement('button');button.id='dynamic-graphic-test';button.innerHTML='<i data-lucide="sprout"></i> Ícone dinâmico';document.getElementById('view-dashboard').append(button);});
            await page.waitForSelector('#dynamic-graphic-test svg.lucide');
            ok(await page.locator('#dynamic-graphic-test svg').evaluate(n=>n.getBBox().width>0),'Lucide após inserção no DOM '+prefix);
            await page.evaluate(()=>navigateTo('perfil'));await settle();
            for(const url of ['https://images.example.test/missing.png','https://images.example.test/html.png']){
                await page.evaluate(url=>updateProfileAvatarPreview(url),url);
                await page.waitForFunction(()=>document.getElementById('profile-avatar-preview').src.endsWith('avatar-placeholder.svg'));
                await page.locator('#profile-avatar-preview').evaluate(n=>n.decode());
                ok(await page.locator('#profile-avatar-preview').evaluate(n=>n.naturalWidth===96&&!n.hidden),'fallback de avatar 404/MIME incorreto '+prefix+url);
            }
            const count=requests.length;
            for(const value of ['http://images.example.test/insecure.png','javascript:alert(1)','data:image/svg+xml,broken','file:///etc/passwd','https://user:password@images.example.test/image.png'])await page.evaluate(value=>updateProfileAvatarPreview(value),value);
            await settle();ok(requests.length===count,'endereços inseguros não geram requisição '+prefix);
            await page.evaluate(()=>updateProfileAvatarPreview('https://images.example.test/valid.svg'));await page.locator('#profile-avatar-preview').evaluate(n=>n.decode());
            ok(requests.every(r=>!r.referrer),'avatar externo sem Referer '+prefix);
            // A fresh context avoids the already decoded placeholder in the image cache.
            const failedContext=await browser.newContext(),failedPage=await failedContext.newPage();let fallbackRequests=0;
            await failedContext.route('**/*',route=>{
                const url=new URL(route.request().url());
                if(url.pathname.endsWith('avatar-placeholder.svg')){fallbackRequests++;return route.fulfill({status:404,body:'ausente'});}
                if(url.pathname.includes('/php/api/'))return fixture.route(route);
                if(url.origin!==origin)return route.fulfill({contentType:'image/svg+xml',body:fs.readFileSync(path.join(pub,'assets/images/avatar-placeholder.svg'))});
                return route.continue();
            });
            await failedPage.goto(origin+prefix+'#perfil');await failedPage.waitForFunction(()=>authReady&&currentUser);await failedPage.waitForSelector('#view-perfil .media-unavailable');
            ok(await failedPage.locator('#profile-avatar-preview').evaluate(n=>n.hidden&&n.dataset.mediaFallback==='failed'),'fallback ausente vira texto '+prefix);
            const attempts=fallbackRequests;await failedPage.waitForTimeout(200);ok(fallbackRequests===attempts&&attempts<=2,'fallback sem tentativas infinitas '+prefix);
            await failedPage.evaluate(()=>updateProfileAvatarPreview('https://images.example.test/valid-again.svg'));await failedPage.locator('#profile-avatar-preview').evaluate(n=>n.decode());
            ok(await failedPage.locator('#profile-avatar-preview').isVisible(),'avatar pode recuperar após falha '+prefix);await failedContext.close();
            // Empty graphs, real zero and missing values have distinct semantics.
            await page.evaluate(()=>navigateTo('dashboard'));await settle();
            await page.evaluate(()=>{chartConsumoDash?.destroy();chartConsumoDash=monitoringPlot('chart-dash-consumo',['A','B','C'],[{label:'Teste de valores',data:[0,null,1.25],uiTone:'blue',borderColor:HydroUI.color('chart-blue')}]);});
            for(const theme of ['light','dark']){
                await page.evaluate(theme=>setTheme(theme),theme);await settle();
                ok(await page.evaluate(()=>JSON.stringify(chartConsumoDash.data.datasets[0].data)==='[0,null,1.25]'&&chartConsumoDash.width>0),'tema preserva zero/lacuna/valor '+prefix+theme);
            }
            await page.evaluate(()=>navigateTo('monitoramento'));await page.waitForFunction(()=>monitoringSensors.length===1);
            await page.locator('#monitor-filter-sensor').selectOption('1');await page.evaluate(()=>renderMonitoringChart());
            for(const width of [320,1440]){
                await page.setViewportSize({width,height:1000});await settle();
                ok(await page.evaluate(()=>monitoringChart.width>0&&monitoringChart.height>0&&Chart.getChart(document.getElementById('chart-monitor-history'))===monitoringChart),'canvas redimensiona com instância única '+prefix+width);
                ok(await page.evaluate(()=>monitoringChart.data.datasets.some(d=>d.data.includes(7))&&monitoringChart.data.datasets.some(d=>d.borderDash.length)),'valores e simulação preservados '+prefix+width);
            }
            for(const area of ['agricultor','tecnica','administrativa']){await page.evaluate(area=>switchWorkspace(area),area);await page.waitForFunction(()=>!workspaceSwitching);await settle();ok(await page.evaluate(()=>Object.values(Chart.instances).length<=4),'sem acúmulo de gráficos '+prefix+area);}
            await page.evaluate(()=>clearAuthentication());ok(await page.evaluate(()=>Object.keys(Chart.instances).length===0),'logout destrói gráficos '+prefix);
            fixture.setUser(null);await page.goto(origin+prefix+'#landing');await page.waitForFunction(()=>authReady);
            const hero=page.locator('#view-landing img');await hero.evaluate(n=>n.decode());
            ok(await hero.evaluate(n=>n.naturalWidth===1078&&getComputedStyle(n).objectFit==='contain'),'imagem principal local e sem distorção '+prefix);
            for(const kind of ['plant','garden','equipment']){
                await page.evaluate(kind=>{const image=document.createElement('img');image.id='generic-'+kind;image.dataset.mediaKind=kind;image.src='https://images.example.test/'+kind+'.png';document.getElementById('view-landing').append(image);},kind);
                await page.waitForFunction(kind=>document.getElementById('generic-'+kind).src.endsWith(kind+'-placeholder.svg'),kind);
                await page.locator('#generic-'+kind).evaluate(n=>n.decode());
                ok(await page.locator('#generic-'+kind).getAttribute('alt')==='Ilustração genérica: imagem indisponível','fallback identificado como ilustração '+prefix+kind);
            }
            ok(!unexpected.length,'nenhuma dependência externa essencial '+prefix+unexpected.join(','));
            // A single local fallback was intentionally made unavailable above.
            ok(bad.every(([,u])=>u.endsWith('avatar-placeholder.svg')),'sem 404/403 inesperado '+prefix+JSON.stringify(bad));
            ok(!errors.length,'sem erros JavaScript '+prefix+errors.join(';'));
            await page.screenshot({path:path.join(out,(external?'apache':'static')+'-'+prefix.split('/').filter(Boolean).join('-')+'.png'),fullPage:true});
            await page.goto(origin+prefix+'convite.html#'+'a'.repeat(64));await page.waitForSelector('#invite-login:visible');
            await page.locator('.brand img').evaluate(n=>n.decode());
            ok(await page.locator('.brand img').evaluate(n=>n.naturalWidth===1078&&getComputedStyle(n).objectFit==='contain'),'logotipo do convite renderizado sob CSP '+prefix);
            ok(!errors.length&&!unexpected.length,'convite sem erro de execução/dependência externa '+prefix);
            fs.writeFileSync(path.join(out,(external?'apache':'static')+'-'+prefix.split('/').filter(Boolean).join('-')+'-console.json'),JSON.stringify(consoleMessages,null,2));
            await context.close();
        }
        fs.writeFileSync(path.join(out,(external?'apache':'static')+'-results.json'),JSON.stringify({checks,results},null,2));
        console.log(checks+' verificações gráficas aprovadas ('+(external?'Apache':'HTTP com capitalização estrita')+').');
    }finally{await browser.close();if(!external)await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
