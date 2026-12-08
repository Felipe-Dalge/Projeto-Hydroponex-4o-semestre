// Frontend completo em navegador real; respostas HTTP controladas, sem alegar teste do banco.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),publicRoot=path.join(root,'public');
const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(publicRoot,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(publicRoot+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':file.endsWith('.svg')?'image/svg+xml':'text/html');res.end(fs.readFileSync(file));
});
let checks=0;
function ok(value,label){assert.ok(value,label);checks++;console.log('OK:',label);}
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER||'msedge',headless:true});
    try{
        const context=await browser.newContext(),page=await context.newPage(),errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        let user={id:1,nome:'Conta de teste',email:'roles@example.test',perfis:['administrador','agricultor','tecnico'],areas:['administrativa','agricultor','tecnica'],area:'administrativa',hortas:[],pode_criar_horta:true},registered=null;
        await context.route('**/php/api/**',async route=>{
            const request=route.request(),endpoint=new URL(request.url()).pathname.split('/php/api/')[1];
            const reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
            if(endpoint==='session.php')return reply({success:true,csrfToken:'test-csrf'});
            if(endpoint==='auth/me.php')return user?reply({success:true,data:user}):reply({success:false,message:'Autenticação necessária.'},401);
            if(endpoint==='auth/area.php'){
                const data=request.postDataJSON();
                assert.equal(request.headers()['x-csrf-token'],'test-csrf');
                if(!user.areas.includes(data.area))return reply({success:false,message:'Área não autorizada.'},403);
                user={...user,area:data.area};return reply({success:true,data:user});
            }
            if(endpoint==='hortas.php')return reply({success:true,data:[],meta:{pagina:1,total:0}});
            if(endpoint==='auth/cadastro.php'){
                registered=request.postDataJSON();
                if(!registered.perfis.length)return reply({success:false,message:'Selecione de uma a três funções para a conta.'},422);
                return reply({success:true,message:'Solicitação processada.'},202);
            }
            return reply({success:true,data:[]});
        });
        const url='http://127.0.0.1:'+server.address().port;
        await page.goto(url+'/#tecnica');
        await page.waitForFunction(()=>document.getElementById('area-selector').options.length===3);
        ok(await page.locator('#view-dashboard').isVisible(),'visão técnica não selecionada não abre pela URL');
        await page.locator('#area-selector').selectOption('tecnica');
        await page.waitForFunction(()=>location.hash==='#tecnica');
        ok(await page.locator('#view-tecnica').isVisible(),'alternância abre a base da área técnica');
        ok(await page.locator('[data-reports-nav]').first().isHidden(),'relatórios ocultos na visão técnica');
        ok(await page.locator('[data-operation-nav]').first().isHidden(),'painel do agricultor não aparece na visão técnica');
        ok(await page.locator('[data-technical-nav]').first().isVisible(),'navegação técnica disponível');
        await page.evaluate(()=>navigateTo('relatorios'));
        ok(await page.evaluate(()=>location.hash==='#tecnica'),'rota administrativa não atravessa a visão técnica');
        await page.reload();await page.waitForFunction(()=>document.getElementById('area-selector').value==='tecnica');
        ok(await page.locator('#view-tecnica').isVisible(),'recarregar usa visão retornada pelo servidor');
        await page.setViewportSize({width:375,height:900});
        ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'área técnica sem transbordamento em celular');
        await page.locator('#mobile-menu-btn').click();
        ok(await page.locator('#mobile-sidebar [data-technical-nav]').count()===5 && (await Promise.all((await page.locator('#mobile-sidebar [data-technical-nav]').all()).map(node=>node.isVisible()))).every(Boolean),'menu móvel contém as cinco opções técnicas');
        await page.locator('#close-mobile-menu').click();
        await page.locator('#area-selector').selectOption('administrativa');await page.waitForFunction(()=>location.hash==='#dashboard');
        ok(await page.locator('[data-reports-nav]').first().evaluate(el=>!el.classList.contains('hidden')),'retorno administrativo preserva menu de relatórios');
        user={...user,perfis:['tecnico'],areas:['tecnica'],area:'tecnica',pode_criar_horta:false};
        await page.reload();await page.waitForFunction(()=>document.getElementById('area-selector').options.length===1);
        ok(await page.locator('#area-selector').isDisabled(),'conta com uma função não oferece alternância fictícia');
        user=null;await page.goto(url+'/#cadastro');await page.waitForFunction(()=>authReady);
        await page.locator('input[name=modalidade][value=multifuncional]').check();
        ok(await page.locator('input[name=perfis]:enabled').count()===3,'cadastro oferece as três funções');
        for(const input of await page.locator('input[name=perfis]:enabled').all())await input.uncheck();
        await page.locator('#register-name').fill('Conta de apresentação');await page.locator('#register-email').fill('multi@example.test');await page.locator('#register-password').fill('Senha-somente-de-teste-2026');
        await page.locator('#view-cadastro button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('register-feedback').textContent.includes('funções'));
        ok(registered===null && await page.locator('#view-cadastro').isVisible(),'ausência de funções é bloqueada antes do envio');
        for(const input of await page.locator('input[name=perfis]:enabled').all())await input.check();
        await page.locator('#register-password').fill('Senha-somente-de-teste-2026');
        await page.locator('#view-cadastro button[type=submit]').click();await page.waitForFunction(()=>location.hash==='#login');
        ok(JSON.stringify(registered.perfis)===JSON.stringify(['administrador','agricultor','tecnico']),'cadastro envia lista de funções sem duplicar conta');
        ok(!Object.hasOwn(registered,'perfil_entrada'),'frontend usa contrato multifuncional');
        ok(await page.locator('#register-password').inputValue()==='','senha removida do formulário após envio');
        ok(await page.evaluate(()=>Object.keys(localStorage).every(key=>key==='hydro_theme')),'funções e sessão não persistidas em localStorage');
        ok(errors.length===0,'nenhum erro JavaScript: '+errors.join('; '));
        console.log(checks+' verificações de interface de perfis aprovadas.');
    }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
