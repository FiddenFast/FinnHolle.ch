(() => {
    const hero=document.querySelector(".hero"), art=hero.querySelector(".portrait");
    const hover=matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
    hero.addEventListener("pointermove",e=>{
        if(!hover.matches)return;
        const rect=hero.getBoundingClientRect();
        art.style.setProperty("--mx",((e.clientX-rect.left)/rect.width-.5)*20+"px");
        art.style.setProperty("--my",((e.clientY-rect.top)/rect.height-.5)*16+"px");
    });
    hero.addEventListener("pointerleave",()=>{
        art.style.removeProperty("--mx");art.style.removeProperty("--my");
    });
})();
