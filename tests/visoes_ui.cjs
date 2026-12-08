// Duas abas reais e BroadcastChannel; APIs controladas. Banco e SMTP em visoes.py.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),publicRoot=path.join(root,'public');
const server=http.createServer((req,res)=>{const file=path.resolve(publicRoot,'.'+(req.url==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(publicRoot+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':file.endsWith('.svg')?'image/svg+xml':'text/html');res.end(fs.readFileSync(file));});
let checks=0;
function ok(value,label){assert.ok(value,label);checks++;console.log('OK:',label);}
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        const context=await browser.newContext();const page=await context.newPage(),tab=await context.newPage(),errors=[];
        for(const p of [page,tab])p.on('pageerror',e=>errors.push(e.message));
        let user={id:7,nome:'Multifuncional',email:'views@example.test',perfis:['administrador','agricultor','tecnico'],modalidade:'multifuncional',area:'administrativa',areas:['administrativa','agricultor','tecnica'],hortas:[],hortas_visao:[],visao_revisao:0,pode_criar_horta:true},registered=null,needsTechnical=true,consent=null;
        await context.route('**/php/api/**',async route=>{
            const request=route.request(),endpoint=new URL(request.url()).pathname.split('/php/api/')[1];const reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
            if(endpoint==='session.php')return reply({success:true,csrfToken:'csrf'});
            if(endpoint==='auth/me.php')return user?reply({success:true,data:user}):reply({success:false,message:'Autenticação necessária.'},401);
            if(endpoint==='auth/area.php'){
                const area=request.postDataJSON().area;if(!user.areas.includes(area))return reply({success:false,message:'Visão não autorizada.'},403);
                user={...user,area,visao_revisao:user.visao_revisao+1};return reply({success:true,data:user});
            }
            if(endpoint==='auth/logout.php'){user=null;return reply({success:true});}
            if(endpoint==='auth/cadastro.php'){registered=request.postDataJSON();return reply({success:true,message:'Solicitação processada.'},202);}
            if(endpoint==='convite_email.php'){
                const body=request.postDataJSON();
                if(body.acao==='consultar')return reply({success:true,data:{hortas:[{nome:'Estufa de teste'}],papel:'tecnico',requer_funcao_tecnica:needsTechnical}});
                consent=body.habilitar_funcao_tecnica;
                if(needsTechnical&&!consent)return reply({success:false,message:'Confirme a ativação da função Técnico.'},409);
                return reply({success:true,data:{estado:'aceito'}});
            }
            if(endpoint==='hortas.php')return reply({success:true,data:[],meta:{pagina:1,total:0}});
            if(endpoint.startsWith('operacional.php'))return reply({success:true,data:{hortas:[],resumo:{},itens:[],tipos:[]}});
            return reply({success:true,data:[]});
        });
        const url='http://127.0.0.1:'+server.address().port;
        await page.goto(url+'/#dashboard');await page.waitForFunction(()=>authReady&&currentUser);
        await tab.goto(url+'/#dashboard');await tab.waitForFunction(()=>authReady&&currentUser);
        await page.bringToFront();await page.locator('#switch-view-button').click();
        await page.waitForSelector('#view-dialog:visible');
        ok(await page.locator('#view-dialog').isVisible(),'botão Alternar visão abre diálogo acessível');
        ok(await page.locator('#view-options button').count()===3,'somente três visões autorizadas');
        ok(await page.locator('#view-options button[aria-pressed=true]').textContent()==='Área administrativa · Ativa','visão atual destacada');
        await page.getByRole('button',{name:'Área técnica',exact:true}).click();
        await page.waitForFunction(()=>currentUser.area==='tecnica'&&location.hash==='#tecnica');
        await tab.waitForFunction(()=>currentUser.area==='tecnica'&&location.hash==='#tecnica');
        ok(await tab.locator('#view-tecnica').isVisible(),'BroadcastChannel sincroniza outra aba sem recarregar');
        ok(await page.locator('#view-dialog').isHidden(),'seleção fecha diálogo após resposta válida');
        ok(await page.locator('#technical-feedback').textContent().then(text=>text.includes('Nenhuma horta')),'visão técnica sem hortas tem estado vazio');
        for(const [mode,label] of [['sensores','Sensores'],['monitoramento','Medições e alertas'],['manutencao','Manutenção e inspeções'],['historico','Histórico técnico']]){
            await page.evaluate(mode=>openTechnical(mode),mode);
            ok(await page.evaluate(mode=>location.hash===(['sensores','monitoramento'].includes(mode)?'#monitoramento':'#tecnica'),mode),'navegação técnica reutiliza módulo: '+label);
        }
        await page.evaluate(()=>navigateTo('perfil'));
        ok((await page.locator('#profile-functions').textContent()).includes('Administrador · Agricultor · Técnico'),'perfil apresenta funções sem controles de promoção');
        ok(await page.locator('#switch-view-button').isVisible(),'Alternar visão permanece no perfil');
        await page.locator('#switch-view-button').click();await page.waitForSelector('#view-dialog:visible');await page.getByRole('button',{name:'Área do agricultor',exact:true}).click();
        await tab.waitForFunction(()=>currentUser.area==='agricultor');
        ok(await page.locator('[data-technical-nav]').first().isHidden(),'troca para agricultor remove menu técnico');
        ok(await page.locator('[data-operation-only]').first().isVisible(),'menu operacional disponível');
        for(const width of [320,375,768]){await page.setViewportSize({width,height:900});ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem transbordamento em '+width+'px');}
        await page.evaluate(()=>logout());await tab.waitForFunction(()=>currentUser===null);
        ok(await tab.locator('#view-login').isVisible(),'logout é sincronizado entre abas');
        await page.goto(url+'/#cadastro');await page.waitForFunction(()=>authReady);
        ok(await page.locator('#register-individual').isVisible()&&await page.locator('#register-multifuncional').isHidden(),'cadastro começa na modalidade individual');
        await page.locator('#register-name').fill('Técnico');await page.locator('#register-email').fill('new@example.test');await page.locator('#register-password').fill('Somente-teste-2026');
        await page.locator('#register-individual input[value=tecnico]').check();await page.locator('#view-cadastro button[type=submit]').click();await page.waitForFunction(()=>location.hash==='#login');
        ok(registered.modalidade==='individual'&&JSON.stringify(registered.perfis)==='["tecnico"]','cadastro individual envia exatamente uma função');
        await page.evaluate(()=>navigateTo('cadastro'));await page.locator('input[name=modalidade][value=multifuncional]').check();
        await page.locator('#register-password').fill('Somente-teste-2026');await page.locator('#view-cadastro button[type=submit]').click();
        ok((await page.locator('#register-feedback').textContent()).includes('duas ou três'),'multifuncional com uma função é bloqueado');
        await page.locator('#register-multifuncional input[value=tecnico]').check();await page.locator('#register-password').fill('Somente-teste-2026');await page.locator('#view-cadastro button[type=submit]').click();await page.waitForFunction(()=>location.hash==='#login');
        ok(registered.modalidade==='multifuncional'&&registered.perfis.length===2,'cadastro multifuncional envia duas funções');
        ok(await page.evaluate(()=>Object.keys(localStorage).every(key=>key==='hydro_theme')),'sincronização não grava perfis/sessão no localStorage');
        user={id:9,email:'invite@example.test'};
        await page.goto(url+'/convite.html#'+'a'.repeat(64));await page.waitForSelector('#invite-offer:visible');
        ok((await page.locator('#invite-offer-role').textContent()).includes('acesso técnico'),'oferta descreve o papel técnico');
        ok(await page.locator('#invite-enable-technical-label').isVisible(),'convite pede consentimento para nova função');
        await page.locator('#invite-accept').click();await page.waitForFunction(()=>document.getElementById('invite-status').textContent.includes('Confirme'));
        ok(consent===false&&await page.locator('#invite-offer').isVisible(),'recusa sem consentimento conserva oferta e token');
        await page.locator('#invite-enable-technical').check();await page.locator('#invite-accept').click();await page.waitForSelector('#invite-done:visible');
        ok(consent===true,'aceite envia consentimento explícito');
        needsTechnical=false;await page.goto(url+'/convite.html#'+'b'.repeat(64));await page.waitForSelector('#invite-offer:visible');
        ok(await page.locator('#invite-enable-technical-label').isHidden(),'função já disponível não apresenta consentimento desnecessário');
        ok(errors.length===0,'sem erros JavaScript: '+errors.join('; '));
        console.log(checks+' verificações de modalidades e visões em navegador aprovadas.');
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
