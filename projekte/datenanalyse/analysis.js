(() => {
    const {text:T,number:N}=FH;
    const $=id=>document.getElementById(id);
    const money=cents=>"CHF "+N(cents/100,2);
    let all=false;
    function analyse(category,size,byRevenue){
        let lines=0,quantity=0,revenue=0;
        const sales=new Map();
        for(const [name,cat,sz,n,qty,cents] of SALES.rows){
            if((category&&cat!==category)||(size&&sz!==size))continue;
            lines+=n;quantity+=qty;revenue+=cents;
            sales.set(name,(sales.get(name)||0)+(byRevenue?cents:qty));
        }
        return {lines,quantity,revenue,items:[...sales].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
    }
    function show(){
        const category=$("category").value,size=$("size").value,byRevenue=$("sort-sales").value==="revenue";
        const {lines,quantity,revenue,items}=analyse(category,size,byRevenue);
        $("reset-filter").disabled=!(category||size||byRevenue||all);
        $("lines").textContent=N(lines);
        $("quantity").textContent=N(quantity);
        $("revenue").textContent=money(revenue);
        $("no-results").hidden=!!lines;
        $("ranking").replaceChildren(...items.slice(0,all?items.length:6).map(([name,value])=>{
            const li=document.createElement("li"),title=document.createElement("div");
            const number=document.createElement("strong"),bar=document.createElement("i");
            number.textContent=byRevenue?money(value):N(value);
            title.append(name,number);
            bar.style.setProperty("--size",100*value/items[0][1]+"%");
            bar.setAttribute("aria-hidden","true");
            li.append(title,bar);
            return li;
        }));
        const more=$("more-sales");
        more.textContent=all?T("Weniger anzeigen","Show less"):T("Alle "+items.length+" Sorten anzeigen","Show all "+items.length+" pizzas");
        more.hidden=items.length<=6;
        more.setAttribute("aria-expanded",String(all));
    }
    function predict(){
        const cost=Number($("unit-price").value),qty=Number($("units").value);
        const [intercept,b,c]=SALES.model;
        const predicted=Math.round((intercept+b*cost+c*qty)*100),actual=Math.round(cost*100)*qty;
        $("unit-value").textContent=money(cost*100);
        $("units-value").textContent=qty;
        $("prediction").textContent=money(predicted);
        $("actual").textContent=money(actual);
        $("error").textContent=money(Math.abs(predicted-actual));
    }
    for(const id of ["category","size","sort-sales"])$(id).onchange=()=>{all=false;show()};
    for(const id of ["unit-price","units"])$(id).oninput=predict;
    $("more-sales").onclick=()=>{
        if(all)$("ranking").parentElement.scrollIntoView({block:"start"});
        all=!all;show();
    };
    $("reset-filter").onclick=()=>{
        for(const id of ["category","size","sort-sales"])$(id).selectedIndex=0;
        all=false;show();
    };
    function render(){show();predict()}
    FH.language(render);
    render();
})();
