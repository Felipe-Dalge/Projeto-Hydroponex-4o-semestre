// Cores computadas e extremos de gradientes CSS. Imagens de fundo exigem revisão visual.
function inspectThemeContrast(){
    const rgb=value=>{const v=value.match(/[\d.]+/g)?.map(Number);return v&&v.length>=3?[...v.slice(0,3),v[3]??1]:[0,0,0,0];};
    const over=(a,b)=>a.slice(0,3).map((c,i)=>c*a[3]+b[i]*(1-a[3]));
    const lum=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return .2126*v[0]+.7152*v[1]+.0722*v[2];};
    const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
    function background(element){
        const chain=[];let review=false;
        for(let n=element;n;n=n.parentElement){const css=getComputedStyle(n);chain.unshift({color:rgb(css.backgroundColor),image:css.backgroundClip==='text'?'none':css.backgroundImage});}
        let colors=[[255,255,255]];
        for(const layer of chain){
            colors=colors.map(base=>over(layer.color,base));
            if(layer.image.includes('gradient(')){
                const stops=layer.image.match(/rgba?\([^)]+\)/g)||[];
                if(stops.length)colors=colors.flatMap(base=>stops.map(stop=>over(rgb(stop),base)));else review=true;
            }else if(layer.image!=='none')review=true;
        }
        return{colors,review};
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),failures=[],review=[];let checked=0;
    while(walker.nextNode()){
        const text=walker.currentNode,element=text.parentElement,content=text.textContent.trim();
        if(!content||!element||element.closest('script,style,svg,option,.ui-sr-only,.sr-only,:disabled'))continue;
        const range=document.createRange();range.selectNodeContents(text);const rect=range.getBoundingClientRect();
        if(rect.width<2||rect.height<2)continue;
        const css=getComputedStyle(element);if(css.visibility!=='visible')continue;
        const bg=background(element);
        if(bg.review){review.push({text:content.slice(0,70),classes:element.className});continue;}
        let opacity=1;for(let n=element;n;n=n.parentElement)opacity*=Number(getComputedStyle(n).opacity);
        const foregrounds=css.backgroundClip==='text'?(css.backgroundImage.match(/rgba?\([^)]+\)/g)||[]).map(rgb):[rgb(css.color)];
        if(!foregrounds.length){review.push({text:content.slice(0,70),classes:element.className});continue;}
        for(const foreground of foregrounds)foreground[3]*=opacity;
        const size=parseFloat(css.fontSize),weight=parseFloat(css.fontWeight),minimum=size>=24||(size>=18.666666&&weight>=700)?3:4.5;
        const contrast=Math.min(...bg.colors.flatMap(bg=>foregrounds.map(foreground=>ratio(over(foreground,bg),bg))));checked++;
        if(contrast<minimum)failures.push({text:content.slice(0,100),tag:element.tagName,id:element.id,classes:element.className,foreground:css.color,background:bg.colors,ratio:contrast,minimum});
    }
    return{checked,failures,review};
}
module.exports={inspectThemeContrast};
