(() => {
    const target=document.getElementById("repo-list"), status=document.getElementById("github-status");
    const initial=target.cloneNode(true);
    const user="FiddenFast";
    let list;
    function render(){
        if(!list)return;
        target.replaceChildren(...list.map(repo=>{
            const row=initial.firstElementChild.cloneNode(true), a=row.querySelector("a");
            a.href="https://github.com/"+user+"/"+repo.name;
            a.lastChild.textContent=repo.name;
            const meta=document.createElement("span");
            meta.textContent=[repo.language,new Date(repo.pushed_at).toLocaleDateString(FH.en?"en-GB":"de-CH",{day:"numeric",month:"short",year:"numeric"})].filter(Boolean).join(" · ");
            row.append(meta);
            return row;
        }));
        status.textContent=FH.text("Öffentliche Repositories von GitHub","Public repositories from GitHub");
    }
    FH.language(render);
    async function refresh(){
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
        try{
            const res=await fetch("https://api.github.com/users/"+user+"/repos?sort=pushed&direction=desc&per_page=100",{credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
            if(!res.ok)return;
            const data=await res.json();
            const recent=data.filter(r=>!r.fork&&!r.archived&&!r.private&&r.size>0&&r.owner.login===user&&/^[A-Za-z0-9_.-]+$/.test(r.name)&&Number.isFinite(Date.parse(r.pushed_at))).slice(0,5);
            if(recent.length){list=recent;render()}
        }catch{ /* Keep the hand-picked links if GitHub is offline. */ }
        finally{clearTimeout(timer)}
    }
    refresh();
})();
