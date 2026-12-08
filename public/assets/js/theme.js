// Única fonte do tema. Carregado no <head>, antes dos estilos; sem dados de sessão.
window.HydroTheme=(()=>{
    const key='hydro_theme',choices=['light','dark','system'],root=document.documentElement;
    const media=matchMedia('(prefers-color-scheme: dark)');
    const valid=value=>choices.includes(value)?value:'system';
    let preference='system',resolved='',persistent=true,frame;
    try{preference=valid(localStorage.getItem(key));}catch{persistent=false;}
    function controls(){
        for(const select of document.querySelectorAll('[data-theme-select]')){select.value=preference;select.title='Tema: '+({light:'Claro',dark:'Escuro',system:'Sistema'})[preference];}
        for(const button of document.querySelectorAll('[data-theme-choice]'))button.setAttribute('aria-pressed',String(button.dataset.themeChoice===preference));
        for(const status of document.querySelectorAll('[data-theme-status]')){const message=persistent?'':'Tema aplicado nesta aba. Não foi possível salvar a preferência neste navegador.';if(status.textContent!==message)status.textContent=message;}
    }
    function apply(){
        const next=preference==='system'?(media.matches?'dark':'light'):preference;
        const changed=next!==resolved||root.dataset.themePreference!==preference;
        if(!changed){controls();return;}
        root.classList.add('theme-switching');
        resolved=next;root.classList.toggle('dark',resolved==='dark');
        root.dataset.themePreference=preference;root.dataset.theme=resolved;
        controls();
        cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>root.classList.remove('theme-switching'));});
        window.dispatchEvent(new CustomEvent('hydroponex:themechange',{detail:{preference,resolved}}));
    }
    function setPreference(value){
        if(!choices.includes(value))return false;
        preference=value;
        try{localStorage.setItem(key,value);persistent=true;}catch{persistent=false;}
        apply();return true;
    }
    media.addEventListener('change',()=>{if(preference==='system')apply();});
    window.addEventListener('storage',event=>{
        if(event.key!==key&&event.key!==null)return;
        preference=valid(event.key===null?null:event.newValue);persistent=true;apply();
    });
    document.addEventListener('change',event=>{if(event.target.matches('[data-theme-select]'))setPreference(event.target.value);});
    document.addEventListener('click',event=>{const button=event.target.closest('[data-theme-choice]');if(button)setPreference(button.dataset.themeChoice);});
    document.addEventListener('DOMContentLoaded',controls);
    apply();
    return Object.freeze({get preference(){return preference;},get resolved(){return resolved;},get persistent(){return persistent;},setPreference,syncControls:controls});
})();
