// A paleta vem dos tokens CSS; a leitura preserva os modificadores de opacidade do Tailwind.
(()=>{
    const tokens=getComputedStyle(document.documentElement);
    const palette=(name,shades)=>Object.fromEntries(shades.map(shade=>[shade,tokens.getPropertyValue('--'+name+'-'+shade).trim()]));
    tailwind.config={darkMode:'class',theme:{extend:{
        colors:{hydro:palette('hydro',[50,100,200,300,400,500,600,700,800,900,950]),water:palette('water',[50,100,200,300,400,500,600,700,800,900,950]),darkbg:palette('darkbg',[700,800,900])},
        fontFamily:{sans:['var(--ui-font)']}
    }}};
})();
