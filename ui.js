(() => {
    const html = document.documentElement;
    const base = html.dataset.base;
    const byId = id => document.getElementById(id);
    const lang = byId("language");
    const storeKey = "finnholle:language";
    const initial = new URLSearchParams(location.search).get("lang");
    let en = initial === "en";
    if (!initial) {
        try { en = localStorage.getItem(storeKey) === "en"; } catch { /* Optional preference. */ }
    }
    const text = (de, english) => en ? english : de;
    const languageEvents = new Set();
    const original = new WeakMap();
    function translate() {
        html.lang = text("de-CH", "en");
        for (const [selector, attribute] of [["data-en",null],["data-aria-en","aria-label"],["data-placeholder-en","placeholder"],["data-description-en","content"],["data-art-en","src"],["data-file-en","href"]]) {
            document.querySelectorAll("[" + selector + "]").forEach(node => {
                if (!original.has(node)) original.set(node, {});
                const fields = original.get(node);
                fields[selector] ??= attribute ? node.getAttribute(attribute) : node.textContent;
                const value = text(fields[selector], node.getAttribute(selector));
                if (attribute) node.setAttribute(attribute,value);
                else node.textContent = value;
            });
        }
        lang.textContent = text("EN","DE");
        lang.lang = text("en","de");
        lang.setAttribute("aria-label", text("Switch to English","Auf Deutsch wechseln"));
        lang.title = lang.getAttribute("aria-label");
        document.querySelectorAll("a[href]").forEach(a => {
            const url = new URL(a.href,location.href);
            if (a.hasAttribute("download") || url.origin !== location.origin || a.getAttribute("href").startsWith("#")) return;
            if (en) url.searchParams.set("lang", "en");
            else url.searchParams.delete("lang");
            a.href = url.href;
        });
        languageEvents.forEach(fn => fn());
    }
    lang.hidden = false;
    lang.addEventListener("click", () => {
        en = !en;
        const url = new URL(location.href);
        if (en) url.searchParams.set("lang","en");
        else url.searchParams.delete("lang");
        try { history.replaceState(null,"",url.href); } catch {}
        try { localStorage.setItem(storeKey, text("de","en")); } catch {}
        translate();
    });
    window.FH = {
        text,
        language(fn) { languageEvents.add(fn); },
        get en() { return en; },
        number(n, decimals=0) { return Number(n).toLocaleString(text("de-CH","en-GB"),{minimumFractionDigits:decimals,maximumFractionDigits:decimals}).replaceAll("'","’"); },
        download(name, content, type="text/plain") {
            const a=document.createElement("a");
            a.href=URL.createObjectURL(new Blob([content],{type:type+";charset=utf-8"}));
            a.download=name;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }
    };
    translate();

    const pages = [
        ["Start","Home","index.html","Finn Holle"],
        ["Projekte","Projects","projects.html","Portfolio GitHub Code"],
        ["Passfahrt","Pass ride","projekte/passfahrt/","GPX Strava Velo Radsport Ski Cycling 3D Tour"],
        ["Homelab","Home lab","projekte/homelab/","NAS VLAN Netzwerk Network Switch"],
        ["Lernplaner","Study planner","projekte/lernplaner/","ICS Woche Kalender Calendar"],
        ["Tagebuch","Journal","projekte/tagebuch/","Flask Python Notes Notizen"],
        ["Pizza-Analyse","Pizza analytics","projekte/datenanalyse/","Datenanalyse pandas dashboard statistics"],
        ["Skills","Skills","index.html#skills","Entwicklung development"],
        ["Über mich","About me","about.html","Praktikum Profil Sport Ausbildung Lebenslauf CV PDF resume internship profile"],
        ["Kontakt","Contact","contact.html","Email LinkedIn"],
    ];
    const dialog=byId("search-dialog"), search=byId("search"), results=byId("results"), find=byId("find");
    find.hidden=false;
    const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?"⌘ K":"Ctrl K";
    find.querySelector("kbd").textContent=shortcut;
    find.title=shortcut;
    const normal=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    function match(){
        const term=normal(search.value.trim());
        const hits=pages.filter(row=>term.split(/\s+/).every(token=>normal(row.join(" ")).includes(token)));
        results.replaceChildren();
        for(const [de,eng,path] of hits){
            const item=document.createElement("li");
            const a=document.createElement("a");
            const url=new URL(base+path,location.href);
            if(en) url.searchParams.set("lang","en");
            a.href=url.href;
            a.textContent=text(de,eng);
            a.addEventListener("click",()=>dialog.close());
            item.append(a);
            results.append(item);
        }
        byId("empty-results").hidden=!!hits.length;
    }
    function openSearch(){
        if(dialog.open){ dialog.close(); return; }
        search.value="";
        match();
        dialog.showModal();
        search.focus();
    }
    document.addEventListener("keydown",event=>{
        if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
            event.preventDefault();
            openSearch();
        }
    });
    find.addEventListener("click",openSearch);
    byId("close-search").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
    search.addEventListener("input",match);
    dialog.addEventListener("keydown",e=>{
        const links=[...results.querySelectorAll("a")];
        if(!links.length)return;
        if(e.key==="Enter"&&e.target===search){e.preventDefault();links[0].click()}
        if(e.key==="ArrowDown"||e.key==="ArrowUp"){
            e.preventDefault();
            const idx=links.indexOf(document.activeElement);
            const next=idx+(e.key==="ArrowDown"?1:-1);
            if(next<0||next>=links.length)search.focus();else links[next].focus();
        }
    });
})();
