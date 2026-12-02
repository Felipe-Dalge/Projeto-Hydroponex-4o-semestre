// Navegador real, frontend completo e APIs simuladas. A suíte PHP cobre o banco separadamente.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), publicRoot = path.join(root, 'public');
const assets = process.env.HYDROPONEX_TEST_ASSETS || path.join(root, 'dist/reports-ui-assets');
for (const name of ['tailwind','chart','lucide']) assert.ok(fs.existsSync(path.join(assets,name+'.js')),'Prepare as cópias CDN de teste: '+name);
const pdf = fs.readFileSync(process.env.HYDROPONEX_TEST_PDF || path.join(root,'dist/pdf-tests/uma.pdf'));
assert.ok(pdf.subarray(0,5).equals(Buffer.from('%PDF-')),'Prepare um PDF real de teste.');
let checks = 0;
function ok(condition,label) { assert.ok(condition,label); checks++; console.log('OK: '+label); }
const server = http.createServer((req,res) => {
    const name = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = path.resolve(publicRoot,'.'+(name==='/'?'/index.html':name));
    if (!file.startsWith(publicRoot+path.sep) || !/\.(html|js|css|png)$/.test(file) || !fs.existsSync(file)) { res.writeHead(404);res.end();return; }
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html');
    res.end(fs.readFileSync(file));
});
const categories = ['resumo_geral','alteracoes_plantas','plantas_alerta','monitoramento','consumo_agua','aplicacoes_nutrientes','infraestrutura','tarefas','registros_operacionais'];
const limits = {dias:366,hortas:50,hortas_pdf:10,data_min:'1900-01-01',data_max:'9998-12-31'};
const owner = {id:1,nome:'Admin de teste',email:'teste@example.test',perfil_entrada:'administrador',pode_criar_horta:true,area:'administrativa',areas:['administrativa','agricultor'],hortas:[]};
const initialGardens = [{id_horta:1,nome:'Horta São João'},{id_horta:2,nome:'Horta <img src=x onerror=alert(1)>'},{id_horta:3,nome:'Estufa sem registros'}];
function report(body,empty=false) {
    function source(natureza,linhas) { return {natureza,linhas,registros:linhas.reduce((a,b)=>a+b.registros,0),status:linhas.length?'com_registros':'sem_registros'}; }
    const all = {
        resumo_geral:{series:{plantas:source('estado_atual',[{registros:4,plantas_ativas:3}])}},
        plantas_alerta:{series:{plantas:source('estado_atual',[{status_planta:'Alerta',registros:1}])}},
        monitoramento:{series:{leituras:source('historico_registrado',empty?[]:[{registros:2}])}},
        tarefas:{series:{situacao_atual:source('estado_atual',[{estado:'pendente',registros:2}])}},
        registros_operacionais:{series:{registros_horta:source('historico_registrado',empty?[]:[{tipo:'intervencao',registros:1}]),trabalho_tarefas:source('historico_registrado',[])}},
        alteracoes_plantas:{status:'indisponivel',motivo:'Histórico não registrado. Não inferir a partir do estado atual.'}
    };
    const selected = Object.fromEntries(body.categorias.map(key=>[key,all[key] || {series:{}}]));
    // Fixture do contrato público, calculada explicitamente no servidor simulado.
    const definitions=[['plantas_ativas','Plantas ativas · estado atual','resumo_geral',3],['plantas_alerta','Plantas em alerta · estado atual','plantas_alerta',1],['medicoes','Leituras registradas · período, inclui simulações','monitoramento',empty?null:2],['tarefas','Tarefas · estado atual','tarefas',2],['intervencoes_horta','Intervenções da horta · data do registro','registros_operacionais',empty?null:1],['intervencoes_tarefas','Intervenções em tarefas · data da realização','registros_operacionais',null]];
    const indicadores=Object.fromEntries(definitions.map(([key,rotulo,category,valor])=>[key,{rotulo,valor:body.categorias.includes(category)?valor:null,status:!body.categorias.includes(category)?'nao_selecionado':valor===null?'sem_registros':'disponivel'}]));
    return {contrato:'hydroponex.relatorios.v1',filtros:body,emitido_em:'2026-03-01T01:30:00Z',consolidado:{total_hortas:body.hortas.length,categorias:selected,indicadores},hortas:body.hortas.map(id=>({id_horta:id,nome_atual:initialGardens.find(g=>g.id_horta===id)?.nome || 'Horta',categorias:selected,indicadores})),notas:['Dados fictícios para testes da interface.']};
}
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({channel:process.env.HYDROPONEX_TEST_BROWSER || 'msedge',headless:true});
    const context=await browser.newContext({timezoneId:'America/Sao_Paulo',acceptDownloads:true});
    const page=await context.newPage();
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    let gardens=[...initialGardens],user={...owner},mode='valid',metadataError=false,previewEmpty=false,pdfRequests=0,previewRequests=0,lastPayload=null,releasePdf=null,releasePreview=null;
    await context.route(/https:\/\/(cdn\.tailwindcss\.com|cdn\.jsdelivr\.net|unpkg\.com)/,route=>{
        const name=route.request().url().includes('tailwind')?'tailwind':route.request().url().includes('chart.js')?'chart':'lucide';
        return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(assets,name+'.js'))});
    });
    await context.route('**/php/api/**',async route=>{
        const request=route.request(),endpoint=new URL(request.url()).pathname.split('/php/api/')[1];
        const respond=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
        if(endpoint==='session.php') return respond({success:true,csrfToken:'token'});
        if(endpoint==='auth/me.php') return respond({success:true,data:user});
        if(endpoint==='hortas.php') return respond({success:true,data:[],meta:{pagina:1,total:0}});
        if(endpoint==='auth/logout.php') return respond({success:true});
        if(endpoint==='relatorios.php' && request.method()==='GET') return metadataError?respond({success:false,message:'Serviço indisponível.'},503):respond({success:true,data:gardens,categorias:categories,limites:limits});
        if(endpoint==='relatorios.php') {
            previewRequests++; lastPayload=request.postDataJSON();
            const body=lastPayload,empty=previewEmpty;
            if(mode==='delay-preview') await new Promise(resolve=>{releasePreview=resolve;});
            try { return await respond({success:true,data:report(body,empty)}); } catch (_) { return; }
        }
        if(endpoint==='relatorios_pdf.php') {
            pdfRequests++; lastPayload=request.postDataJSON();
            if(mode==='delay-pdf') await new Promise(resolve=>{releasePdf=resolve;});
            try {
                if(mode==='network') return await route.abort('failed');
                if(mode==='json') return await respond({success:false,message:'PDF indisponível. Habilite GD.'},503);
                if(mode==='fake-pdf') return await route.fulfill({contentType:'application/pdf',body:'{"erro":"não é PDF"}'});
                if(mode==='json-success') return await respond({success:true,data:[]});
                if(mode==='forbidden') return await respond({success:false,message:'Você não tem permissão para esta operação.'},403);
                if(mode==='expired') return await respond({success:false,message:'Autenticação necessária.'},401);
                return await route.fulfill({contentType:'application/pdf',headers:{'Content-Disposition':'attachment; filename="hydroponex_relatorio_2026-02-01_2026-02-28.pdf"'},body:pdf});
            } catch (_) { return; }
        }
        if(endpoint.startsWith('operacional.php')) return respond({success:true,data:[],hortas:[],meta:{pagina:1,total:0},indicadores:{}});
        return respond({success:true,data:[]});
    });
    try {
        await page.clock.install({time:new Date('2026-03-01T01:30:00Z')});
        await page.goto(url+'/#relatorios');
        await page.waitForFunction(()=>document.querySelectorAll('#reports-gardens input').length===3);
        ok(await page.locator('#view-relatorios').isVisible(),'rota administrativa abre a Central');
        ok(await page.locator('[data-reports-nav]').first().evaluate(el=>!el.classList.contains('hidden')),'menu disponível no contexto administrativo');
        ok(await page.locator('#horta-context').isHidden(),'seleção global não interfere em seleção múltipla');
        ok(await page.locator('#reports-categories input:checked').count()===9,'todas as categorias inicialmente selecionadas');
        ok(await page.locator('#reports-start').inputValue()==='2026-01-30' && await page.locator('#reports-end').inputValue()==='2026-02-28','últimos 30 dias usa dia local, não dia UTC');
        await page.locator('#reports-preset').selectOption('7');
        ok(await page.locator('#reports-start').inputValue()==='2026-02-22','atalho últimos 7 dias inclusivo');
        await page.locator('#reports-preset').selectOption('month');
        ok(await page.locator('#reports-start').inputValue()==='2026-02-01','mês atual usa calendário local');
        await page.locator('#reports-preset').selectOption('previous');
        ok(await page.locator('#reports-start').inputValue()==='2026-01-01' && await page.locator('#reports-end').inputValue()==='2026-01-31','mês anterior respeita mudança de mês');
        await page.locator('#reports-preset').selectOption('custom');
        ok(await page.locator('#reports-end').inputValue()==='2026-01-31','personalizado preserva as datas');
        ok(await page.locator('#reports-pdf-button').isDisabled(),'PDF desabilitado sem hortas');
        await page.locator('#report-garden-1').check();
        await page.locator('#reports-search').fill('São');
        ok(await page.locator('#reports-gardens input').count()===1,'pesquisa por nome');
        await page.locator('#reports-all-gardens').click();
        ok((await page.locator('#reports-selected-count').textContent()).startsWith('3 de 3'),'selecionar todas inclui itens fora da pesquisa');
        await page.locator('#reports-search').fill('não existe');
        ok(await page.locator('#reports-no-results').isVisible(),'estado vazio da pesquisa');
        await page.locator('#reports-search').fill('');
        ok(await page.locator('#reports-gardens input:checked').count()===3,'pesquisa preserva seleção');
        ok(await page.locator('#reports-gardens img').count()===0,'nome hostil é texto, sem HTML inserido');
        await page.locator('#reports-no-gardens').click();
        ok(await page.locator('#reports-gardens input:checked').count()===0,'desmarcar todas as hortas');
        await page.locator('#report-garden-1').check(); await page.locator('#report-garden-2').check();
        await page.locator('#reports-no-categories').click();
        ok(await page.locator('#reports-pdf-button').isDisabled() && (await page.locator('#reports-validation').textContent()).includes('categoria'),'bloqueio sem categorias');
        await page.locator('#reports-all-categories').click();
        await page.locator('#reports-start').fill('2026-03-02'); await page.locator('#reports-end').fill('2026-03-01');
        ok(await page.locator('#reports-preview-button').isDisabled() && (await page.locator('#reports-validation').textContent()).includes('posterior'),'datas invertidas bloqueadas');
        await page.locator('#reports-start').fill('2020-01-01');
        ok((await page.locator('#reports-validation').textContent()).includes('366'),'período maior que limite informado é bloqueado');
        await page.locator('#reports-start').fill('');
        ok((await page.locator('#reports-validation').textContent()).includes('Informe'),'data ausente bloqueada');
        await page.locator('#reports-start').fill('2026-02-01'); await page.locator('#reports-end').fill('2026-02-28');
        await page.locator('#reports-preview-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-preview-state').textContent.startsWith('Prévia atualizada'));
        ok(lastPayload.hortas.join(',')==='1,2' && lastPayload.categorias.length===9,'prévia envia os filtros ao serviço');
        ok((await page.locator('#reports-summary').textContent()).includes('3') && await page.locator('#reports-individual article').count()===2,'indicadores consolidados e individuais');
        const provided=await page.evaluate(()=>reportsIndicators({categorias:{},indicadores:{teste:{rotulo:'Valor calculado pelo serviço',valor:913,status:'disponivel'}}}));
        ok(provided[0][1]==='913','prévia apresenta o contrato do servidor sem recalcular os indicadores');
        ok((await page.locator('#reports-notes').textContent()).includes('Histórico não registrado'),'histórico indisponível é sinalizado');
        await page.locator('#report-category-infraestrutura').uncheck();
        ok(await page.locator('#reports-preview').getAttribute('data-stale')==='true','filtros alterados marcam prévia desatualizada');
        mode='delay-preview';await page.locator('#reports-preview-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-preview').getAttribute('aria-busy')==='true');
        await page.locator('#reports-end').fill('2026-02-27');
        releasePreview?.(); mode='valid';
        ok(await page.locator('#reports-preview').getAttribute('data-stale')==='true','resposta atrasada de filtros anteriores não valida a prévia');
        previewEmpty=true; await page.locator('#reports-preview-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-preview-state').textContent.startsWith('Prévia atualizada'));
        ok((await page.locator('#reports-notes').textContent()).includes('Nenhum registro histórico'),'período sem histórico tem mensagem explícita');
        mode='delay-pdf';
        await page.locator('#reports-pdf-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-form').getAttribute('aria-busy')==='true');
        ok(await page.locator('#reports-pdf-button').isDisabled() && await page.locator('#reports-start').isDisabled(),'PDF bloqueia botão e preserva filtros durante geração');
        const before=pdfRequests; await page.evaluate(()=>reportsGeneratePdf());
        ok(pdfRequests===before,'solicitação duplicada impedida');
        const downloadPromise=page.waitForEvent('download');releasePdf(); mode='valid';
        const download=await downloadPromise;
        ok(download.suggestedFilename()==='hydroponex_relatorio_2026-02-01_2026-02-28.pdf','download sem pop-up e com nome validado');
        ok(await page.locator('#reports-start').inputValue()==='2026-02-01' && await page.locator('#reports-end').inputValue()==='2026-02-27','filtros preservados após download');
        await page.waitForFunction(()=>!document.getElementById('reports-pdf-button').disabled);
        for (const [response,message] of [['json','Habilite GD'],['fake-pdf','PDF válido'],['json-success','JSON em vez'],['network','comunicação']]) {
            mode=response;
            await page.locator('#reports-pdf-button').click();
            await page.waitForFunction(text=>document.getElementById('reports-generation-status').textContent.includes(text),message);
            ok((await page.locator('#reports-generation-status').textContent()).includes(message),'erro não é baixado como PDF: '+response);
        }
        mode='forbidden';await page.locator('#reports-pdf-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-generation-status').textContent.includes('permissão'));
        ok(await page.locator('#reports-summary').textContent()==='' && await page.locator('#reports-pdf-button').isDisabled(),'revogação limpa a prévia e exige recarregar permissões');
        mode='valid';gardens=[];await page.locator('#reports-reload').click();
        await page.waitForFunction(()=>document.getElementById('reports-feedback').textContent.includes('Nenhuma horta'));
        ok(await page.locator('#reports-pdf-button').isDisabled(),'estado sem hortas autorizadas');
        metadataError=true;await page.locator('#reports-reload').click();
        await page.waitForFunction(()=>document.getElementById('reports-feedback').textContent.includes('Não foi possível'));
        ok(await page.locator('#reports-feedback').getAttribute('role')==='alert','erro inicial oferece mensagem acessível e recuperação');
        metadataError=false;gardens=[...initialGardens];await page.locator('#reports-reload').click();
        await page.waitForFunction(()=>document.querySelectorAll('#reports-gardens input').length===3);
        await page.locator('#report-garden-1').check();
        gardens=Array.from({length:12},(_,index)=>({id_horta:index+1,nome:'Horta '+(index+1)}));
        await page.locator('#reports-reload').click();
        await page.waitForFunction(()=>document.querySelectorAll('#reports-gardens input').length===12);
        await page.locator('#reports-all-gardens').click();
        ok(await page.locator('#reports-pdf-button').isDisabled() && !await page.locator('#reports-preview-button').isDisabled()
            && (await page.locator('#reports-validation').textContent()).includes('10'),'limite PDF do backend não impede prévia de seleção maior');
        gardens=[...initialGardens];await page.locator('#reports-reload').click();
        await page.waitForFunction(()=>document.querySelectorAll('#reports-gardens input').length===3);
        await page.locator('#reports-no-gardens').click();await page.locator('#report-garden-1').check();
        for (const width of [320,375,768,1024,1440]) {
            await page.setViewportSize({width,height:900});
            ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem horizontal em '+width+'px');
        }
        const labels=await page.locator('#view-relatorios').evaluate(root=>[...root.querySelectorAll('input,select')].every(input=>input.labels.length>0));
        ok(labels,'todos os campos e checkboxes com rótulos associados');
        await page.locator('#reports-start').focus();
        for(let i=0;i<8;i++) {
            await page.keyboard.press('Tab');
            if(await page.locator('#reports-end').evaluate(el=>document.activeElement===el))break;
        }
        ok(await page.locator('#reports-end').evaluate(el=>document.activeElement===el),'navegação por teclado entre datas');
        const screenshot=process.env.HYDROPONEX_REPORTS_SCREENSHOT;
        if(screenshot) {
            await page.locator('#reports-preview-button').click();
            await page.waitForFunction(()=>document.getElementById('reports-preview-state').textContent.startsWith('Prévia atualizada'));
            await page.setViewportSize({width:1440,height:3000});
            await page.locator('main').evaluate(el=>el.scrollTop=0);
            await page.screenshot({path:screenshot});
            await page.setViewportSize({width:375,height:900});
            await page.locator('main').evaluate(el=>el.scrollTop=0);
            await page.screenshot({path:screenshot.replace(/\.png$/, '-mobile.png')});
            await page.setViewportSize({width:1440,height:900});
        }
        mode='delay-pdf';await page.locator('#reports-pdf-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-form').getAttribute('aria-busy')==='true');
        await page.evaluate(()=>clearAuthentication());
        releasePdf?.();mode='valid';
        ok(await page.locator('#reports-gardens').textContent()==='' && await page.locator('#reports-summary').textContent()==='','logout limpa dados e invalida download pendente');
        await page.evaluate(user=>{currentUser={...user,area:'agricultor'};updateUserUI();navigateTo('relatorios');},owner);
        ok(await page.locator('[data-reports-nav]').first().evaluate(el=>el.classList.contains('hidden')) && await page.evaluate(()=>location.hash==='#operacao'),'área operacional não oferece Central nem permite acesso pela rota');
        ok(errors.length===0,'sem erros inesperados de JavaScript: '+errors.join('; '));
        console.log(checks+' verificações de interface de relatórios aprovadas.');
    } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
