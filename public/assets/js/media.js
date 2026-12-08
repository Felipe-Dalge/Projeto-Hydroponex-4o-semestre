// Recursos visuais locais e avatares HTTPS. Nenhum download/proxy é feito pelo servidor.
window.HydroMedia=(()=>{
    const assets=new URL('../',document.currentScript.src);
    const placeholders={avatar:'avatar-placeholder.svg',plant:'plant-placeholder.svg',garden:'garden-placeholder.svg',equipment:'equipment-placeholder.svg'};
    const local=kind=>new URL('images/'+(placeholders[kind]||placeholders.equipment),assets).href;
    function avatar(node,value){
        if(!node)return;
        node.dataset.mediaKind='avatar';node.referrerPolicy='no-referrer';node.decoding='async';
        let source=local('avatar');
        if(value){try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password)source=url.href;}catch{/* Mantém o fallback local. */}}
        // Uma falha já conhecida não é repetida a cada atualização dos indicadores.
        if(node.dataset.mediaFailed===source)source=local('avatar');
        if(node.src!==source){node.hidden=false;if(node.nextElementSibling?.matches('.media-unavailable'))node.nextElementSibling.remove();node.dataset.mediaFallback='';node.src=source;}
    }
    function failed(node){
        if(!(node instanceof HTMLImageElement))return;
        const kind=node.dataset.mediaKind;if(!kind)return;
        if(node.dataset.mediaFallback==='failed')return;
        const fallback=local(kind);
        if(node.dataset.mediaFallback==='true'||node.src===fallback){
            node.dataset.mediaFallback='failed';node.hidden=true;
            const text=document.createElement('span');text.className='media-unavailable';text.textContent=kind==='avatar'?'Perfil':'Imagem indisponível';text.setAttribute('role','img');text.setAttribute('aria-label',text.textContent);node.after(text);return;
        }
        node.dataset.mediaFailed=node.currentSrc||node.src;node.dataset.mediaFallback='true';node.src=fallback;
        if(kind!=='avatar')node.alt='Ilustração genérica: imagem indisponível';
    }
    document.addEventListener('error',event=>failed(event.target),true);
    document.addEventListener('DOMContentLoaded',()=>{
        for(const image of document.querySelectorAll('img[data-media-kind]')){
            if(image.dataset.mediaKind==='avatar')avatar(image,null);
            else if(image.complete&&!image.naturalWidth)failed(image);
        }
    });
    return Object.freeze({avatar,local});
})();
