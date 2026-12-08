// Apresentação compartilhada. Não lê sessão, não chama APIs nem concede permissões.
window.HydroUI=(()=>{
    const ns='http://www.w3.org/2000/svg';
    const sprite=new URL('../images/ui-icons.svg',document.currentScript.src).href;
    const states={info:'info',success:'circle-check',warning:'triangle-alert',error:'circle-alert',empty:'inbox',loading:'loader-circle'};
    const iconNames=new Set(['monitor','leaf','sprout','layout-dashboard','activity','warehouse','users-round','clipboard-list','list-todo','radio','wrench','history','file-chart-column','droplets','user-round','settings','log-out','arrow-left-right','menu','x','sun','moon','triangle-alert','circle-alert','circle-check','info','inbox','loader-circle','arrow-right','arrow-left','plus','pencil','trash-2','eye','download','refresh-cw','search','save','copy','unlink','shield-check','database','clock3','circle-help','key-round','mail','lock-keyhole','calendar-days']);
    function icon(name){
        const node=document.createElementNS(ns,'svg');node.classList.add('ui-icon');node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
        const use=document.createElementNS(ns,'use');use.setAttribute('href',sprite+'#'+(iconNames.has(name)?name:'info'));node.append(use);return node;
    }
    function color(name){return getComputedStyle(document.documentElement).getPropertyValue('--ui-'+name).trim();}
    function palette(names){return names.map(name=>color('chart-'+name));}
    const accents=new Set(['cultivation','water','success','warning','error','neutral']);
    function symbol(glyph,accent='cultivation'){
        const node=document.createElement('span');node.className='ui-symbol';node.dataset.accent=accents.has(accent)?accent:'neutral';node.setAttribute('aria-hidden','true');node.append(icon(glyph));return node;
    }
    function workspace(area){
        const areas={administrativa:['Área administrativa','layout-dashboard'],agricultor:['Área do agricultor','sprout'],tecnica:['Área técnica','wrench']};
        document.documentElement.dataset.workspace=Object.hasOwn(areas,area)?area:'public';
        for(const label of document.querySelectorAll('[data-workspace-label]')){
            label.hidden=!Object.hasOwn(areas,area);
            if(!label.hidden&&label.dataset.workspace!==area){label.dataset.workspace=area;label.replaceChildren(icon(areas[area][1]),document.createTextNode(areas[area][0]));}
        }
    }
    function metricValue(node,value){node.dataset.valueKind=typeof value==='number'||(typeof value==='string'&&/^\d+(?:[.,]\d+)?$/.test(value))?'number':'text';}
    function metric(node,label,value,descriptor={}){
        node.classList.add('ui-stat-card');node.dataset.accent=descriptor.accent||'neutral';
        const head=document.createElement('div');head.className='ui-stat-head';const title=document.createElement('h3');title.className='ui-stat-label';title.textContent=label;
        head.append(title,symbol(descriptor.icon||'activity',descriptor.accent||'neutral'));
        const number=document.createElement('p');number.className='ui-stat-value ui-metric-value';number.dataset.metricValue='';number.textContent=value;metricValue(number,value);node.append(head,number);
    }
    function resource(card){
        card.classList.add('ui-resource');
        const title=card.querySelector('h2,h3');
        if(title&&!title.querySelector('.ui-symbol')){const text=document.createElement('span');text.className='ui-resource-name';text.append(...title.childNodes);title.replaceChildren(symbol(card.dataset.resourceIcon,card.dataset.accent),text);title.classList.add('ui-resource-heading');}
    }
    function stateFor(message){
        if(/^(Carregando|Consultando|Enviando|Aguarde|Atualizando|Gerando)/i.test(message))return 'loading';
        if(/^(Nenhum|Nenhuma|Você ainda não|Sem registros?)/i.test(message))return 'empty';
        return 'info';
    }
    function feedback(node,message,kind){
        if(!node)return;
        node.textContent=message??'';
        if(node.matches('[data-metric-value],.ui-metric-value'))metricValue(node,message);
        if(node.id==='stat-estado-geral'){badge(node,'neutral');return;}
        if(!node.matches('[role="status"],[role="alert"],[id$="feedback"]'))return;
        const text=String(message??'');kind=Object.hasOwn(states,kind)?kind:stateFor(text);
        node.classList.add('ui-notice');node.dataset.uiState=kind;node.dataset.uiMessage=text;
        node.setAttribute('role',kind==='error'?'alert':'status');node.setAttribute('aria-live',kind==='error'?'assertive':'polite');
        node.setAttribute('aria-busy',String(kind==='loading'));
        if(text){
            if(kind==='empty'&&['hortas-feedback','plantas-feedback','monitor-feedback','op-feedback','technical-feedback','team-load-feedback','reports-gardens-state'].includes(node.id)){
                const art=document.createElement('span');art.className='ui-empty-art';art.setAttribute('aria-hidden','true');art.append(icon(node.id==='monitor-feedback'||node.id==='technical-feedback'?'radio':'sprout'),icon('droplets'));node.prepend(art);
            }else node.prepend(icon(states[kind]));
        }
    }
    function actionIcon(label){
        const rules=[[/^(Excluir|Remover)/i,'trash-2'],[/^Revogar/i,'shield-check'],[/^(Fechar|Cancelar)$/i,'x'],[/^(Salvar|Aplicar)/i,'save'],[/^(Cadastrar|Criar|Novo|Nova|Adicionar|Registrar)/i,'plus'],[/^Editar/i,'pencil'],[/^(Detalhes|Visualizar|Consultar|Ver)/i,'eye'],[/^(Atualizar|Recarregar|Tentar)/i,'refresh-cw'],[/(relatório PDF|Baixar|Download)/i,'download'],[/^(Filtrar|Buscar|Pesquisar)/i,'search'],[/^(Reenviar|Enviar)/i,'mail'],[/^Copiar/i,'copy'],[/^Desvincular/i,'unlink'],[/Alternar visão/i,'arrow-left-right'],[/^(Aceitar|Confirmar|Concluir|Aprovar|Selecionar todas)/i,'circle-check'],[/^(Próxim|Avançar|Entrar)/i,'arrow-right'],[/^(Anterior|Voltar)/i,'arrow-left']];
        return rules.find(([pattern])=>pattern.test(label))?.[1]||null;
    }
    function button(node,variant){
        if(node.matches('.ui-brand,[data-ui-nav]'))return;
        const text=node.textContent.trim(),classes=node.className||'';
        if(!node.dataset.variant){
            const danger=/(?:bg|text)-(?:red|rose)-/.test(classes)||/^(Excluir|Remover|Revogar|Desvincular)/i.test(text);
            node.dataset.variant=variant||(danger?(/bg-(?:red|rose)-/.test(classes)?'danger-solid':'danger'):/bg-water-/.test(classes)?'info':(node.type==='submit'&&node.form)||/bg-hydro-/.test(classes)?'primary':/border|secondary/.test(classes)?'secondary':'tertiary');
        }
        node.classList.add('ui-button');
        const glyph=node.dataset.uiIcon||(!node.querySelector('svg,i[data-lucide]')?actionIcon(text):null);
        if(glyph&&!node.querySelector(':scope>.ui-icon'))node.prepend(icon(glyph));
        if(!text&&node.getAttribute('aria-label')&&node.querySelector('svg,i[data-lucide]'))node.dataset.uiIconOnly='true';
        if(node.dataset.uiIconOnly==='true')node.classList.add('ui-icon-button');
    }
    function control(node){
        if(node.type==='hidden')return;
        if(['checkbox','radio'].includes(node.type))node.classList.add('ui-check');
        else{node.classList.add('ui-input');node.setAttribute('data-ui-control','');}
        if(node.parentElement?.classList.contains('relative')&&node.parentElement.querySelector('svg.lucide,i[data-lucide]'))node.setAttribute('data-ui-leading','');
        for(const label of node.labels||[]){
            label.classList.add('ui-label');
            if(node.name==='perfis'&&label.closest('#register-individual,#register-multifuncional')){
                label.dataset.profile=node.value;
                if(!label.querySelector('.ui-symbol'))node.after(symbol(({administrador:'layout-dashboard',agricultor:'sprout',tecnico:'wrench'})[node.value],node.value==='tecnico'?'water':'cultivation'));
            }
            if(['checkbox','radio'].includes(node.type)&&label.closest('fieldset')&&!label.closest('#team-gardens'))label.classList.add('ui-choice');
            if(node.required&&!['checkbox','radio'].includes(node.type)&&!label.querySelector('.ui-required')){
                const mark=document.createElement('span');mark.className='ui-required';mark.setAttribute('aria-hidden','true');mark.textContent=' *';
                if(label.contains(node))label.insertBefore(mark,node);else label.append(mark);
            }
        }
    }
    function badge(node,state){
        state=['success','warning','error','info','neutral'].includes(state)?state:'neutral';
        node.classList.add('ui-badge');node.dataset.uiStatus=state;
        const prior=node.querySelector(':scope>.ui-icon');if(prior)prior.remove();
        node.prepend(icon(states[state]||'info'));
    }
    function metrics(node,items,descriptors=[]){
        node.replaceChildren();node.classList.add('ui-metrics');
        for(const [index,[label,value]] of items.entries()){const card=document.createElement('div');card.className='op-card';metric(card,label,value,descriptors[index]);node.append(card);}
    }
    function chartState(canvas,available,message){
        if(!canvas)return;
        let note=canvas.parentElement.querySelector('[data-chart-empty]');
        if(!note){note=document.createElement('p');note.dataset.chartEmpty='';note.className='ui-graph-empty';note.setAttribute('role','status');canvas.parentElement.append(note);}
        note.hidden=available;canvas.hidden=!available;
        if(!available){note.dataset.uiMessage=message;note.replaceChildren(icon('file-chart-column'),document.createTextNode(message));}
    }
    function loading(node,busy){if(node)node.setAttribute('aria-busy',String(busy));}
    function updateNavigation(page){
        for(const node of document.querySelectorAll('[data-ui-nav]')){
            const [kind,target]=node.dataset.uiNav.split(':');
            const active=kind==='page'?page===target:kind==='operation'?page==='operacao'&&typeof operationalMode!=='undefined'&&operationalMode===target:kind==='technical'&&typeof technicalMode!=='undefined'&&technicalMode===target&&page===(['sensores','monitoramento'].includes(target)?'monitoramento':'tecnica');
            if(active&&!node.hidden&&!node.classList.contains('hidden'))node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
        }
    }
    function decorate(root=document){
        if(typeof lucide!=='undefined'){
            const pending=[...(root.matches?.('i[data-lucide]')?[root]:[]),...root.querySelectorAll('i[data-lucide]')];
            for(const source of pending){
                const holder=document.createElement('span');source.replaceWith(holder);holder.append(source);lucide.createIcons({root:holder});
                const rendered=holder.querySelector('svg')||icon('info');rendered.removeAttribute('data-lucide');rendered.setAttribute('aria-hidden','true');rendered.setAttribute('focusable','false');holder.replaceWith(rendered);
            }
        }
        const selector='button,input,select,textarea,table,dialog,.op-card,[data-resource-icon],[data-ui-status],[role="status"],[role="alert"]';
        const nodes=[...(root.nodeType===1&&root.matches(selector)?[root]:[]),...root.querySelectorAll(selector)];
        for(const node of nodes){
            if(node.matches('[data-resource-icon]'))resource(node);
            if(node.tagName==='BUTTON')button(node);
            else if(['INPUT','SELECT','TEXTAREA'].includes(node.tagName))control(node);
            else if(node.tagName==='DIALOG')node.classList.add('ui-dialog');
            else if(node.tagName==='TABLE'){
                node.classList.add('ui-table');
                if(!node.caption){const caption=node.createCaption();caption.className='ui-sr-only';caption.textContent=node.closest('.view-page')?.querySelector('h1')?.textContent||'Dados da horta';}
            }
            if(node.matches('[data-ui-status]')&&!node.querySelector(':scope>.ui-icon'))badge(node,node.dataset.uiStatus);
            if(node.matches('[role="status"],[role="alert"]')&&node.dataset.uiMessage!==node.textContent)feedback(node,node.textContent,node.getAttribute('role')==='alert'?'error':undefined);
        }
    }
    function chartTooltip(){return {backgroundColor:color('chart-tooltip-bg'),titleColor:color('chart-tooltip-text'),bodyColor:color('chart-tooltip-text'),footerColor:color('chart-tooltip-text'),borderColor:color('control-border'),borderWidth:1};}
    function refreshTheme(){
        decorate();
        if(typeof Chart==='undefined')return;
        const tooltip=chartTooltip();
        Chart.defaults.font.family=color('font');Chart.defaults.color=color('chart-text');Chart.defaults.borderColor=color('chart-grid');
        Object.assign(Chart.defaults.plugins.tooltip,tooltip);
        for(const chart of Object.values(Chart.instances))styleChart(chart);
    }
    function styleChart(chart){
        const tooltip=chartTooltip();
        if(chart.options.plugins?.legend?.labels)chart.options.plugins.legend.labels.color=color('chart-text');
        if(chart.options.plugins?.tooltip)Object.assign(chart.options.plugins.tooltip,tooltip);
        for(const name of ['title','subtitle'])if(chart.options.plugins?.[name])chart.options.plugins[name].color=color('chart-text');
        for(const scale of Object.values(chart.options.scales||{})){
            if(scale.ticks)scale.ticks.color=color('chart-text');if(scale.grid)scale.grid.color=color('chart-grid');
            if(scale.border)scale.border.color=color('chart-grid');if(scale.title)scale.title.color=color('chart-text');
        }
        for(const dataset of chart.data.datasets){
            if(dataset.uiTones){dataset.backgroundColor=palette(dataset.uiTones);dataset.borderColor=color('surface');}
            if(dataset.uiTone){
                const tone=color('chart-'+dataset.uiTone);
                dataset.borderColor=tone;
                if(chart.config.type==='bar')dataset.backgroundColor=tone;
                else{dataset.pointBackgroundColor=tone;dataset.pointBorderColor=color('surface');dataset.pointHoverBackgroundColor=tone;}
            }
        }
        chart.update('none');
        // O Chart.js conserva as cores dos itens de um tooltip já aberto.
        if(chart.tooltip?.getActiveElements().length){chart.tooltip.update(true);chart.draw();}
    }
    function init(){
        window.addEventListener('hydroponex:themechange',refreshTheme);
        refreshTheme();
        const observer=new MutationObserver(records=>{
            const roots=new Set();
            for(const record of records){
                if(record.target.nodeType===1&&record.target.matches('button,[role="status"],[role="alert"]'))roots.add(record.target);
                for(const node of record.addedNodes)if(node.nodeType===1&&!node.matches('.ui-icon,.ui-required'))roots.add(node);
            }
            for(const node of roots)if(node.isConnected)decorate(node);
        });
        observer.observe(document.body,{childList:true,subtree:true});
        document.addEventListener('invalid',event=>{if(event.target.matches('input,select,textarea'))event.target.setAttribute('aria-invalid','true');},true);
        document.addEventListener('input',event=>{if(event.target.validity?.valid)event.target.removeAttribute('aria-invalid');});
        const menu=document.getElementById('mobile-sidebar');
        if(!menu)return;
        let previous=null,opened=false;
        const others=[document.querySelector('main'),document.getElementById('app-sidebar'),document.getElementById('app-header')].filter(Boolean);
        new MutationObserver(()=>{
            const open=!menu.classList.contains('hidden');if(open===opened)return;opened=open;
            document.getElementById('mobile-menu-btn').setAttribute('aria-expanded',String(open));
            for(const node of others)node.inert=open;
            if(open){previous=document.activeElement;document.getElementById('close-mobile-menu').focus();}else previous?.focus();
        }).observe(menu,{attributes:true,attributeFilter:['class']});
        menu.addEventListener('keydown',event=>{
            if(event.key==='Escape'){document.getElementById('close-mobile-menu').click();return;}
            if(event.key!=='Tab')return;
            const focusable=[...menu.querySelectorAll('button,a,input,select,[tabindex]')].filter(node=>!node.disabled&&node.getBoundingClientRect().height>0);
            const first=focusable[0],last=focusable.at(-1);
            if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
            else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
        });
        menu.addEventListener('click',event=>{if(event.target===menu)document.getElementById('close-mobile-menu').click();});
        matchMedia('(min-width:768px)').addEventListener('change',event=>{if(event.matches)menu.classList.add('hidden');});
    }
    document.addEventListener('DOMContentLoaded',init);
    return Object.freeze({icon,symbol,workspace,metric,button,feedback,badge,metrics,chartState,loading,color,palette,decorate,refreshTheme,styleChart,updateNavigation});
})();
