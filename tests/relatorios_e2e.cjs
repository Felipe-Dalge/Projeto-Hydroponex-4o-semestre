// Smoke E2E: servidor/banco exclusivos preparados externamente, sem mocks de APIs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.HYDROPONEX_E2E_URL;
assert.ok(base && ['localhost','127.0.0.1'].includes(new URL(base).hostname),'Use servidor local de testes.');
assert.ok(process.env.HYDROPONEX_E2E_EMAIL && process.env.HYDROPONEX_E2E_PASSWORD,'Informe credenciais fictícias de fixture.');
const assets=process.env.HYDROPONEX_TEST_ASSETS || path.resolve(__dirname,'../dist/reports-ui-assets');
(async()=>{
    const browser=await chromium.launch({channel:'msedge',headless:true});
    const page=await browser.newPage({timezoneId:'America/Sao_Paulo',acceptDownloads:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route(/https:\/\/(cdn\.tailwindcss\.com|cdn\.jsdelivr\.net|unpkg\.com)/,route=>{
        const name=route.request().url().includes('tailwind')?'tailwind':route.request().url().includes('chart.js')?'chart':'lucide';
        return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(assets,name+'.js'))});
    });
    let checks=0;
    const ok=(condition,label)=>{assert.ok(condition,label);checks++;console.log('OK: '+label);};
    try {
        await page.goto(base+'/#login');
        await page.locator('#login-email').fill(process.env.HYDROPONEX_E2E_EMAIL);
        await page.locator('#login-password').fill(process.env.HYDROPONEX_E2E_PASSWORD);
        await page.locator('#view-login button[type="submit"]').click();
        await page.waitForFunction(()=>currentUser?.id);
        ok(await page.locator('[data-reports-nav]').first().isVisible(),'login real habilita navegação administrativa');
        await page.locator('[data-reports-nav]').first().click();
        await page.waitForFunction(()=>document.querySelectorAll('#reports-gardens input').length===2);
        ok(await page.locator('#reports-gardens input').count()===2,'hortas reais carregadas pelo endpoint autorizado');
        await page.locator('#reports-all-gardens').click();
        await page.locator('#reports-start').fill('2026-11-01');
        await page.locator('#reports-end').fill('2026-11-30');
        await page.locator('#reports-preview-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-preview-state').textContent.startsWith('Prévia atualizada'));
        ok(await page.locator('#reports-individual article').count()===2,'prévia real retorna as duas hortas');
        ok((await page.locator('#reports-summary').textContent()).includes('Plantas ativas') && (await page.locator('#reports-notes').textContent()).includes('Não existe auditoria'),'contrato histórico/estado atual integrado à tela');
        const pending=page.waitForEvent('download');
        await page.locator('#reports-pdf-button').click();
        const download=await pending;
        const file=await download.path();
        const bytes=fs.readFileSync(file);
        ok(bytes.subarray(0,5).toString()==='%PDF-' && bytes.subarray(-100).toString().includes('%%EOF'),'Dompdf real devolve PDF baixado pelo navegador');
        ok(download.suggestedFilename()==='hydroponex_relatorio_2026-11-01_2026-11-30.pdf','download real com nome padronizado');
        await page.waitForFunction(()=>!document.getElementById('reports-pdf-button').disabled);
        ok(await page.locator('#reports-gardens input:checked').count()===2,'filtros mantidos após geração real');
        await page.locator('#reports-no-categories').click();
        await page.locator('#report-category-consumo_agua').check();
        await page.locator('#reports-preview-button').click();
        await page.waitForFunction(()=>document.getElementById('reports-preview-state').textContent.startsWith('Prévia atualizada'));
        ok((await page.locator('#reports-summary').textContent()).includes('Não selecionado'),'personalização usa somente a categoria pedida');
        ok(errors.length===0,'fluxo completo sem erros de JavaScript');
        console.log(checks+' verificações E2E reais aprovadas.');
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
