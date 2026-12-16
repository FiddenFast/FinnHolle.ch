(() => {
    const {text:T}=FH, $=id=>document.getElementById(id);
    const storageKey="finnholle:journal:v1";
    const form=$("entry-form"), title=$("entry-title"), body=$("entry-body"), day=$("day"), filter=$("filter-notes");
    const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
    const uid=()=>crypto.randomUUID?.()||Date.now()+"-"+Math.random();
    let notes=[],editing=null,removed=null;
    day.value=today();
    try{
        const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");
        notes=saved.filter(e=>e&&["id","day","title","body"].every(k=>typeof e[k]==="string")&&/^\d{4}-\d\d-\d\d$/.test(e.day)&&Number.isFinite(Date.parse(e.day)));
    }catch{$("entry-storage").hidden=false}
    function save(message){
        try{localStorage.setItem(storageKey,JSON.stringify(notes));$("entry-storage").hidden=true}
        catch{$("entry-storage").hidden=false}
        $("entry-status").textContent=message;
        render();
    }
    function node(tag,text){
        const n=document.createElement(tag);
        n.textContent=text;
        return n;
    }
    function action(label,handler){
        const b=node("button",label);
        b.type="button";
        b.className="text-link";
        b.addEventListener("click",handler);
        return b;
    }
    function reset(){
        form.reset();day.value=today();editing=null;
    }
    function show(entry){
        const article=document.createElement("article");
        const heading=node("h3",entry.title);
        const timestamp=node("time",new Intl.DateTimeFormat(T("de-CH","en-GB"),{dateStyle:"medium",timeZone:"UTC"}).format(new Date(entry.day+"T12:00:00Z")));
        timestamp.dateTime=entry.day;
        const controls=document.createElement("div");
        controls.className="banner-actions";
        controls.append(action(T("Bearbeiten","Edit"),()=>{
            editing=entry.id;title.value=entry.title;body.value=entry.body;day.value=entry.day;
            render();title.focus();
        }),action(T("Löschen","Delete"),()=>{
            removed=entry;notes=notes.filter(n=>n.id!==entry.id);
            if(editing===entry.id)reset();
            save(T("Eintrag entfernt.","Entry removed."));$("undo-entry").focus();
        }));
        article.append(timestamp,heading,node("p",entry.body),controls);
        return article;
    }
    function render(){
        const q=filter.value.toLocaleLowerCase().trim();
        const visible=notes.filter(n=>[n.title,n.body,n.day].some(s=>s.toLocaleLowerCase().includes(q))).sort((a,b)=>b.day.localeCompare(a.day));
        $("note-total").textContent=q?visible.length+" / "+notes.length:notes.length;
        $("note-list").replaceChildren(...visible.map(show));
        $("undo-entry").hidden=!removed;
        $("notes-empty").hidden=!!visible.length;
        $("sample-notes").hidden=!!notes.length||!!removed;
        $("empty-label").textContent=notes.length?T("Keine passenden Einträge.","No matching entries."):T("Dein erster Eintrag erscheint hier.","Your first entry will appear here.");
        $("export-notes").disabled=!notes.length;
        $("edit-label").textContent=editing?T("Eintrag bearbeiten","Edit entry"):T("Neuer Eintrag","New entry");
        $("cancel-entry").hidden=!editing;
    }
    form.addEventListener("submit",e=>{
        e.preventDefault();
        if(!title.value.trim()||!body.value.trim()){
            $("entry-status").textContent=T("Bitte gib einen Titel und Text ein.","Enter a title and a note.");return;
        }
        const note={id:editing||uid(),title:title.value.trim(),body:body.value.trim(),day:day.value};
        notes=[note,...notes.filter(n=>n.id!==note.id)];
        reset();filter.value="";save(T("Eintrag gespeichert.","Entry saved."));
    });
    $("cancel-entry").addEventListener("click",()=>{reset();render()});
    $("undo-entry").addEventListener("click",()=>{if(!removed)return;notes.unshift(removed);removed=null;filter.value="";save(T("Wiederhergestellt.","Restored."))});
    $("sample-notes").addEventListener("click",()=>{
        if(notes.length)return;
        notes=[{id:uid(),title:T("Beispiel · Feierabendrunde","Example · Evening ride"),body:T("Auf dem letzten Anstieg noch einmal tief durchgeatmet. Oben war der ganze See zu sehen.","I took a deep breath on the final climb. I could see the whole lake from the top."),day:today()}];
        filter.value="";save(T("Beispiel geladen.","Example loaded."));
    });
    $("export-notes").addEventListener("click",()=>FH.download("journal.txt",notes.map(n=>n.day+" · "+n.title+"\n"+n.body).join("\n\n")));
    filter.addEventListener("input",render);
    FH.language(()=>{$("entry-status").textContent="";render()});
    render();
})();
