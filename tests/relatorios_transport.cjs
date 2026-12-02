const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,'../public/assets/js/script.js'),'utf8');
let clears=0, options=null, release;
const context=vm.createContext({
    currentUser:{id:1}, csrfToken:'token', TextDecoder,
    refreshCsrf:async()=>{context.csrfToken='new-token';},
    fetch:async(_path,args)=>{options=args;return new Promise(resolve=>{release=resolve;});},
    clearAuthentication:()=>{clears++;},navigateTo:()=>{}
});
vm.runInContext(source.slice(source.indexOf('async function backendRequest('),source.indexOf('async function initializeApi(')),context);
async function request(response,change) {
    release=null;
    const pending=context.backendRequest('php/api/relatorios_pdf.php','POST',{hortas:[1]},'pdf').then(value=>({value}),error=>({error}));
    for(let i=0;i<10&&!release;i++)await new Promise(setImmediate);
    assert.ok(release,'Requisição deve alcançar o transporte.');
    change?.();release(response);return pending;
}
const watchdog=setTimeout(()=>{console.error('Teste de transporte não concluiu.');process.exit(1);},5000);
(async()=>{
    let count=0;
    const check=(condition,message)=>{assert.ok(condition,message);count++;};
    const pdf=()=>new Response('%PDF-1.7\n%%EOF',{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="hydroponex_relatorio_2026-01-01_2026-01-31.pdf"'}});
    let result=await request(pdf());
    check(result.value.filename==='hydroponex_relatorio_2026-01-01_2026-01-31.pdf','nome validado');
    check(options.credentials==='same-origin' && options.cache==='no-store' && options.headers['X-CSRF-Token']==='token','cookies, CSRF e cache preservados');
    result=await request(new Response('{"success":false,"message":"Sem acesso."}',{status:403,headers:{'Content-Type':'application/json'}}));
    check(result.error.status===403 && result.error.message==='Sem acesso.','erro JSON preservado, sem download');
    result=await request(new Response('{"success":true}',{headers:{'Content-Type':'application/json'}}));
    check(result.error.message.includes('JSON em vez'),'JSON de sucesso não vira PDF');
    result=await request(new Response('erro',{headers:{'Content-Type':'application/pdf'}}));
    check(result.error.message.includes('PDF válido'),'assinatura inválida recusada');
    result=await request(new Response('%PDF-1.7\nincompleto',{headers:{'Content-Type':'application/pdf'}}));
    check(result.error.message.includes('PDF válido'),'PDF truncado sem marcador final recusado');
    result=await request(new Response('<html>Erro</html>',{status:500,headers:{'Content-Type':'text/html'}}));
    check(result.error.message.includes('resposta inválida'),'HTML não vira PDF');
    result=await request(new Response('{"success":false,"message":"Autenticação necessária."}',{status:401,headers:{'Content-Type':'application/json'}}),()=>{context.currentUser={id:2};context.csrfToken='new';});
    check(clears===0,'401 atrasado não encerra outra conta');
    context.csrfToken='';
    result=await request(pdf());
    check(result.value && options.headers['X-CSRF-Token']==='new-token','CSRF vazio renovado antes do download');
    result=await request(new Response('%PDF-1.7\n%%EOF',{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="../../privado.pdf"'}}));
    check(result.value.filename==='hydroponex_relatorio.pdf','nome arbitrário rejeitado');
    console.log(count+' verificações de transporte PDF aprovadas.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>clearTimeout(watchdog));
