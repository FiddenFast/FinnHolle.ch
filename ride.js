/* Route samples and GPX files stay in this tab. The surrounding landscape is synthetic. */
(() => {
const {text:T,number:fmt}=FH;
const root=document.getElementById("ride");
const el=s=>root.querySelector(s);
const terrain=el(".land"),trail=el(".trail"),profile=el(".profile canvas"),range=el(".profile input"),key=el("#play");
const status=document.getElementById("gpx-status"), input=document.getElementById("gpx"), angle=document.getElementById("angle");
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
let route,path,last,ground,position=.515,mode="3d",speed=1,sampleIndex=0;
let playing=false,animation,from,start,turn=0;
const outline=[[.061,.846],[.135,.818],[.179,.77],[.241,.771],[.315,.725],[.286,.67],[.194,.642],[.178,.594],[.24,.569],[.353,.581],[.419,.558],[.439,.511],[.394,.477],[.328,.475],[.312,.438],[.37,.412],[.484,.417],[.554,.478],[.61,.48],[.645,.432],[.63,.366],[.55,.315],[.539,.275],[.617,.265],[.687,.313],[.765,.353],[.814,.329],[.866,.236],[.912,.221]];
function spring(a,b,c,d,t){return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))}
function sample(index){
    const loop=[[.19,.76],[.084,.55],[.15,.34],[.29,.4],[.37,.21],[.53,.265],[.62,.13],[.76,.19],[.9,.5],[.79,.81],[.64,.71],[.565,.495],[.436,.53],[.45,.83],[.31,.74],[.19,.76]];
    const nodes=index?loop:outline, length=index?23600:12400;
    const pts=[];
    for(let i=0;i<nodes.length-1;i++){
        const a=nodes[Math.max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(i+2,nodes.length-1)];
        for(let k=0;k<(i===nodes.length-2?17:16);k++){
            const x=spring(a[0],b[0],c[0],d[0],k/16),z=spring(a[1],b[1],c[1],d[1],k/16);
            const prev=pts.at(-1);
            pts.push({x:(x-.5)*1.92,z:z-.5,m:prev?prev.m+Math.hypot((x-.5)*1.92-prev.x,z-.5-prev.z):0});
        }
    }
    const all=pts.at(-1).m;
    for (const p of pts){
        const u=p.m/all,v=u*Math.PI;
        p.m=u*length;
        p.ele=index?555-118*Math.cos(4*v)+69*Math.sin(6*v)+22*Math.sin(10*v):
            1180+824*u-13*Math.sin(2*v)-30*Math.sin(6*v)-5*Math.sin(14*v)+2*Math.sin(22*v);
        p.power=Math.round(210+33*Math.sin(10*v)+12*Math.cos(40*v)+23*Math.sin(3*v));
    }
    return prepare(pts,length);
}

function prepare(pts,length){
    let low=Infinity,high=-Infinity,ascent=0;
    for(let i=0;i<pts.length;i++){
        const p=pts[i];p.u=p.m/length;
        if(p.ele===null)continue;
        low=Math.min(low,p.ele);high=Math.max(high,p.ele);
        if(i&&!p.split&&pts[i-1].ele!==null)ascent+=Math.max(0,p.ele-pts[i-1].ele);
    }
    if(!Number.isFinite(low))low=high=0;
    return {pts,length,low,high,ascent,hasHeight:pts.some(p=>p.ele!==null),hasPower:pts.some(p=>p.power!==null)};
}

// Only GPX track/route points are used. Never bridge separate track segments.
function parseGPX(xml){
    if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("format");
    const doc=new DOMParser().parseFromString(xml,"application/xml");
    if(doc.documentElement.localName!=="gpx"||doc.querySelector("parsererror"))throw Error("format");
    let groups=[...doc.getElementsByTagNameNS("*","trkseg")], tag="trkpt";
    if(!groups.length){groups=[...doc.getElementsByTagNameNS("*","rte")];tag="rtept"}
    let pts=[],length=0,ref;
    const rad=Math.PI/180;
    const read=(p,attr)=>{
        const value=attr?p.getAttribute(attr):p.textContent;
        return value?.trim() && Number.isFinite(+value)?+value:null;
    };
    for(const group of groups){
        let prev;
        const first=pts.length;
        for(const node of group.getElementsByTagNameNS("*",tag)){
            if(pts.length>=100000)throw Error("large");
            const lat=read(node,"lat"),lon=read(node,"lon");
            if(lat===null||lon===null||Math.abs(lat)>90||Math.abs(lon)>180)throw Error("format");
            ref??={lat,lon};
            if(prev){
                const hav=Math.sin((lat-prev.lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(prev.lat*rad)*Math.sin((lon-prev.lon)*rad/2)**2;
                const metres=12742000*Math.asin(Math.sqrt(clamp(hav)));
                if(metres<.01)continue;
                length+=metres;
            }
            const child=k=>node.getElementsByTagNameNS("*",k)[0];
            const e=child("ele"),w=child("power")||child("PowerInWatts")||child("watts");
            const ele=e?read(e):null,power=w?read(w):null;
            const x=((lon-ref.lon+540)%360-180)*Math.cos(ref.lat*rad);
            pts.push({x,z:ref.lat-lat,m:length,ele:Math.abs(ele)<=15000?ele:null,power:power>=0&&power<10000?power:null,split:!prev&&first>0});
            prev={lat,lon};
        }
        if(pts.length===first+1)pts.pop();
    }
    if(pts.length<2||length<1)throw Error("empty");
    for(const key of ["x","z"]){
        let min=Infinity,max=-Infinity;
        for(const p of pts){min=Math.min(p[key],min);max=Math.max(p[key],max)}
        for(const p of pts)p[key]-=(max+min)/2;
    }
    return prepare(pts,length);
}

function at(points,t){
    let a=0,b=points.length-1;
    while(b-a>1){const m=(a+b)>>1;if(points[m].u<=t)a=m;else b=m}
    const p=points[a],q=points[b];
    const f=q.split?0:clamp((t-p.u)/(q.u-p.u||1));
    const value=key=>f===0?p[key]:f===1?q[key]:p[key]==null||q[key]==null?null:lerp(p[key],q[key],f);
    return {x:value("x"),y:value("y"),ele:value("ele"),power:value("power"),i:a};
}
function relative(e){return e===null?.11:.05+.234*(e-route.low)/Math.max(15,route.high-route.low)}
function project(){
    const theta=turn*Math.PI/180,ct=Math.cos(theta),st=Math.sin(theta);
    const stride=Math.max(1,Math.ceil(route.pts.length/2200));
    const pts=route.pts.filter((p,i)=>i%stride===0||i===route.pts.length-1||p.split||route.pts[i+1]?.split);
    path=pts.map(p=>({...p,x:p.x*ct-p.z*st,z:p.x*st+p.z*ct}));
    const ratio=routeCtx.w/routeCtx.h;
    let maxX=.00000001,maxZ=.00000001;
    for(const p of path){maxX=Math.max(maxX,Math.abs(p.x));maxZ=Math.max(maxZ,Math.abs(p.z))}
    const flat=mode==="2d",factor=flat?Math.min(.42*ratio/maxX,.39/maxZ):Math.min(.84/maxX,.409/maxZ);
    for(const p of path){
        p.x=.5+p.x*factor/(flat?ratio:1.92);
        p.z=.5+p.z*factor;
        p.h=relative(p.ele);
        p.y=flat?p.z:.49+.49*p.z-p.h;
    }
    last=path.at(-1);
    const flag=el(".pass-flag");
    flag.hidden=last.ele===null||sampleIndex===1||mode==="2d";
    if(!flag.hidden){
        flag.lastElementChild.textContent=fmt(Math.round(last.ele))+" m";
        const labelWidth=flag.offsetWidth;
        flag.style.left=clamp(last.x*routeCtx.w-labelWidth/2,8,routeCtx.w-labelWidth-8)+"px";
        flag.style.top=Math.max(3,last.y*routeCtx.h-40)+"px";
    }
}
function hash(x,z){
 let a=Math.imul(x,76391)^Math.imul(z,133951);
 a=Math.imul(a^(a>>>15),0x2c1b3c6d);a=Math.imul(a^(a>>>12),0x297a2d39);
 return ((a^(a>>>15))>>>0)/4294967295;
}
function noise(x,z){
 let i=Math.floor(x),j=Math.floor(z),s=x-i,t=z-j;
 s=s*s*(3-2*s);t=t*t*(3-2*t);
 return lerp(lerp(hash(i,j),hash(i+1,j),s),lerp(hash(i,j+1),hash(i+1,j+1),s),t);
}
const peaks=[[-.025,.18,.233,.36],[.148,.11,.30,.32],[.295,.02,.246,.32],[.451,.135,.331,.39],[.51,.126,.286,.33],[.706,.105,.24,.30],[.881,.018,.201,.35],[1.03,.198,.27,.32],[.078,.49,.15,.31],[.5,.742,.143,.32],[.73,.86,.232,.45],[.963,.691,.248,.39],[.327,1.06,.122,.42]];
function mountain(x,z){
 let dist=10, base=0;
 for(let i=0;i<path.length;i+=Math.ceil(path.length/240)){
   const p=path[i];
   const dx=(x-p.x)*1.9,dz=z-p.z,d=dx*dx+dz*dz;
   if(d<dist){dist=d;base=p.h}
 }
 dist=Math.sqrt(dist);
 let weight=clamp((dist-.004)/.155);
 weight=weight*weight*(3-2*weight);
 let rock=0;
 for(const [cx,cz,h,w] of peaks){
   const r=Math.hypot((x-cx)*1.82,z-cz);
   rock=Math.max(rock,h*clamp(1-r/w));
 }
 let q=0,amp=.075,fr=4.2;
 for(let k=0;k<6;k++){
   q+=amp*(.5-Math.abs(2*noise(x*fr*1.93+1.2,z*fr+4.3)-1));
   amp*=.48;fr*=2.1;
 }
 const mass=.203*(1-z)+.077*x+.031+rock*(.91-.16*clamp((z-.36)/.16))+q-.26*clamp((.245-z)/.235);
 return lerp(base,mass,weight)+clamp(dist*28)*.006*(noise(x*54,z*25)-.5);
}
let rotating=false;
function mesh(){
 const nx=rotating?56:112,nz=rotating?32:64,points=[];
 for(let j=0;j<=nz;j++){
   for(let i=0;i<=nx;i++){
     const x=(i+(i===0||i===nx?0:(hash(i,j)-.5)*.76))/nx;
     const z=-.12+1.54*(j+(hash(i+3,j+9)-.5)*.78)/nz;
     const h=mountain(x,z);
     points.push({x,z,h,y:.49+.49*z-h});
   }
 }
 return {points,nx,nz};
}

function size(canvas){
 const parent=canvas.parentElement, w=parent.clientWidth,h=parent.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const ctx=canvas.getContext("2d");
 ctx.setTransform(dpr,0,0,dpr,0,0);
 return {ctx,w,h};
}
const option = name => getComputedStyle(root).getPropertyValue("--fc-"+name).trim();
function colors(){
 const test=document.createElement("span");test.hidden=true;root.appendChild(test);
 const read=name=>{test.style.color=option(name);const v=getComputedStyle(test).color;return v.match(/[0-9.]+/g).slice(0,3).map(Number)};
 const result={};for(const name of ["paper","midrock","darkrock","snow","ink","sky","mist","blue","route","done","halo","dim","border"])result[name]=read(name);
 test.remove();return result;
}
let C,routeCtx,profileCtx;
const shade=(a,b,t)=>a.map((v,i)=>Math.round(lerp(v,b[i],clamp(t))));
const rgb=v=>"rgb("+v.join(",")+")";
function land(){
 const {ctx,w,h}=size(terrain);
 const sky=ctx.createLinearGradient(0,0,0,h*.55);
 sky.addColorStop(0,rgb(C.sky));sky.addColorStop(1,rgb(C.mist));ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 if(mode==="2d"){
   ctx.strokeStyle=rgb(shade(C.ink,C.sky,.9));ctx.lineWidth=1;
   for(let x=0;x<w;x+=30){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
   for(let y=0;y<h;y+=30){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
   ctx.fillStyle=rgb(C.ink);ctx.font="bold 15px Inter,sans-serif";ctx.fillText("N",14,24);
   return;
 }
 const {nx,nz,points}=ground??=mesh();
 function triangle(a,b,c){
   const ax=(b.x-a.x)*1.92,az=b.z-a.z,ay=b.h-a.h,bx=(c.x-a.x)*1.92,bz=c.z-a.z,by=c.h-a.h;
   const s=ax*bz-az*bx;
   const gx=(ay*bz-az*by)/s,gz=(ax*by-ay*bx)/s;
   const slope=Math.hypot(gx,gz);
   const light=clamp((.5+.60*gx-.16*gz)/Math.sqrt(1+slope*slope)*.82+.27);
   const elevation=(a.h+b.h+c.h)/3,depth=(a.z+b.z+c.z)/3;
   const snow=clamp((elevation-.29)*5.5+.2-slope*.11);
   const v=clamp(.59*light+.075+.22*snow+.19*elevation-.095*depth);
   const tone=v<.5?shade(C.darkrock,C.midrock,v*2):shade(C.midrock,C.snow,2*v-1);
   const color=shade(tone,C.mist,clamp(.19-depth*.55,0,.26));
   ctx.fillStyle=ctx.strokeStyle=rgb(color);
   ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);ctx.lineTo(c.x*w,c.y*h);ctx.closePath();ctx.stroke();ctx.fill();
 }
 ctx.lineWidth=.75;ctx.lineJoin="round";
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const u=j*(nx+1)+i,a=points[u],b=points[u+1],c=points[u+nx+1],d=points[u+nx+2];
   if(hash(i,j)>.5){triangle(a,b,c);triangle(c,b,d)}else{triangle(a,b,d);triangle(a,d,c)}
 }
}
function dot(ctx,x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()}
function drawPath(u){
 const {ctx,w,h}=routeCtx,p=at(path,u),scale=clamp(w/620,.77,1.18);
 ctx.clearRect(0,0,w,h);ctx.lineCap="round";ctx.lineJoin="round";
 function line(stop,width,color){
   ctx.strokeStyle=rgb(color);ctx.lineWidth=width*scale;ctx.beginPath();
   for(let i=0;i<=stop.i;i++){
     const q=path[i];
     if(i===0||q.split)ctx.moveTo(q.x*w,q.y*h);else ctx.lineTo(q.x*w,q.y*h);
   }
   ctx.lineTo(stop.x*w,stop.y*h);ctx.stroke();
 }
 const end=at(path,1);
 ctx.shadowColor="rgba(18,33,79,.2)";ctx.shadowBlur=4;ctx.shadowOffsetY=1;
 line(end,6.3,C.halo);ctx.shadowColor="transparent";
 line(end,3.4,shade(C.route,C.halo,.44));line(p,3.7,C.done);
 for(const q of [path[0],last]){
   dot(ctx,q.x*w,q.y*h,6*scale,rgb(C.halo));dot(ctx,q.x*w,q.y*h,3.9*scale,rgb(C.done));
 }
 const x=p.x*w,y=p.y*h;
 ctx.globalAlpha=.22;dot(ctx,x,y,14*scale,rgb(C.done));ctx.globalAlpha=1;
 dot(ctx,x,y,8*scale,rgb(C.halo));dot(ctx,x,y,5.4*scale,rgb(C.done));
}
function drawProfile(u){
 const {ctx,w,h}=profileCtx;
 ctx.clearRect(0,0,w,h);
 const base=h-6,px=f=>7+(w-14)*f,py=f=>{
  const e=at(route.pts,f).ele;
  return e===null?h/2:base-4-(e-route.low)/Math.max(10,route.high-route.low)*(h-19);
 };
 const x=px(u);
 function fill(to,ink,area){
   ctx.beginPath();ctx.moveTo(px(0),py(0));for(let k=1;k<Math.ceil(to*240);k++)ctx.lineTo(px(k/240),py(k/240));
   ctx.lineTo(px(to),py(to));ctx.lineWidth=2;ctx.strokeStyle=rgb(ink);ctx.stroke();
   ctx.lineTo(px(to),base);ctx.lineTo(px(0),base);ctx.closePath();ctx.fillStyle=rgb(area);ctx.fill();
 }
 fill(1,shade(C.dim,C.paper,.32),shade(C.border,C.paper,.35));fill(u,C.blue,shade(C.blue,C.paper,.78));
 ctx.lineWidth=1.5;ctx.strokeStyle=rgb(C.blue);ctx.beginPath();ctx.moveTo(x,py(u));ctx.lineTo(x,base);ctx.stroke();
 dot(ctx,x,py(u),6,rgb(C.paper));dot(ctx,x,py(u),4.3,rgb(C.blue));
}
function update(){
    const u=position,span=Math.min(.04,50/route.length);
    const l=Math.max(0,u-span),r=Math.min(1,u+span);
    const left=at(route.pts,l),right=at(route.pts,r),pt=at(route.pts,u);
    const gap=left.i!==right.i&&route.pts.slice(left.i+1,right.i+1).some(p=>p.split);
    const grade=left.ele===null||right.ele===null||gap?null:100*(right.ele-left.ele)/((r-l)*route.length);
    const km=fmt(u*route.length/1000,route.length<1000?2:1);
    const ele=pt.ele===null?"–":fmt(pt.ele);
    const slope=grade===null?"–":(grade>.05?"+":"")+fmt(grade,1);
    el('[data-value="km"]').textContent=km;
    el('[data-value="ele"]').textContent=ele;
    el('[data-value="grade"]').textContent=slope;
    if(input)el('[data-value="power"]').textContent=pt.power===null?"–":fmt(pt.power);
    range.value=Math.round(u*10000);
    range.setAttribute("aria-valuetext",km+" km, "+ele+" m, "+slope+" %");
    drawPath(u);drawProfile(u);
}
function syncStatus(){
    if(!status?.dataset.kind)return;
    const messages={
        loaded:T("Tour geladen. Die Datei bleibt lokal.","Ride loaded. The file stays local."),flat:T("Tour ohne Höhenangaben geladen.","Ride loaded without elevation data."),
        large:T("Bitte wähle eine GPX-Datei bis 10 MB und 100’000 Punkte.","Choose a GPX file up to 10 MB and 100,000 points."),error:T("Keine gültige GPX-Strecke gefunden. Die bisherige Tour bleibt aktiv.","No valid GPX track found. Your previous ride is still active.")
    };
    status.textContent=messages[status.dataset.kind]||"";
}
function sync(){
    syncStatus();
    if(input){
        const sample=sampleIndex===0?T("Alpenpass","Alpine pass"):T("Hügelrunde","Hill circuit");
        el("#route-title").textContent=sampleIndex===-1?T("Eigene Tour","Your ride"):sample;
        el("#source").textContent=sampleIndex===-1?T("Lokale GPX-Datei","Local GPX file"):T("Beispieldaten","Sample data");
        el("[data-power]").hidden=!route.hasPower;
        el(".ride-readout").classList.toggle("with-power",route.hasPower);
        document.getElementById("distance").textContent=fmt(route.length/1000,2)+" km";
        document.getElementById("ascent").textContent=route.hasHeight?fmt(route.ascent)+" m":"–";
        document.getElementById("maxele").textContent=route.hasHeight?fmt(route.high)+" m":"–";
        document.querySelectorAll("[data-sample]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.sample===sampleIndex)));
        document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
        document.getElementById("angle-label").hidden=mode==="2d";
    }
    key.setAttribute("aria-label",playing?T("Fahrt pausieren","Pause ride"):position>=1?T("Fahrt wiederholen","Replay ride"):T("Fahrt abspielen","Play ride"));
}
function refresh(){
    if(!trail.parentElement.clientWidth)return;
    C=colors();routeCtx=size(trail);profileCtx=size(profile);
    project();ground=null;land();update();sync();
}
function playback(active){
    playing=active;
    el("[data-play]").hidden=active;el("[data-pause]").hidden=!active;
    if(!active&&animation)cancelAnimationFrame(animation);
    sync();
}
function animate(time){
    if(!playing)return;
    position=clamp(from+(time-start)*speed/24000);
    update();
    if(position<1)animation=requestAnimationFrame(animate);
    else {playback(false);el("#play-status").textContent=T("Ziel erreicht","Finish reached")}
}
key.addEventListener("click",()=>{
    if(playing){playback(false);return}
    from=position>=1?0:position; start=performance.now();playback(true);
    animation=requestAnimationFrame(animate);
});
range.addEventListener("input",()=>{position=+range.value/10000;playback(false);update()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)playback(false)});
let ticket=0;
function load(data,index){
    route=data;sampleIndex=index;position=0;turn=0;angle.value=0;mode=route.hasHeight?"3d":"2d";
    playback(false);refresh();
    if(root.getBoundingClientRect().bottom<innerHeight*.42)root.scrollIntoView({block:"start"});
}
async function openFile(file){
    if(!file)return;
    const current=++ticket;
    try{
        if(file.size>10000000)throw Error("large");
        const xml=await file.text();
        if(current!==ticket)return;
        const data=parseGPX(xml);
        load(data,-1);
        status.dataset.kind=data.hasHeight?"loaded":"flat";
        syncStatus();
    }catch(e){
        status.dataset.kind=e.message==="large"?"large":"error";
        syncStatus();
    }
    input.value="";
}
if(input){
    input.addEventListener("change",()=>openFile(input.files[0]));
    const zone=input.closest("label");
    for(const event of ["dragover","dragleave","drop"]){
        zone.addEventListener(event,e=>{
            e.preventDefault();
            zone.classList.toggle("over",event==="dragover");
            if(event==="drop")openFile(e.dataTransfer.files[0]);
        });
    }
    document.querySelectorAll("[data-sample]").forEach(b=>b.addEventListener("click",()=>{
        ticket++;delete status.dataset.kind;status.textContent="";load(sample(+b.dataset.sample),+b.dataset.sample);
    }));
    el("#speed").addEventListener("click",e=>{
        from=position;start=performance.now();speed=speed===4?1:speed*2;
        e.currentTarget.textContent=speed+"×";
    });
    el(".ride-mode").addEventListener("click",e=>{
        if(!e.target.dataset.mode)return;
        mode=e.target.dataset.mode;turn=mode==="2d"?0:+angle.value;refresh();
    });
    let request=0,finishTurn;
    angle.addEventListener("input",()=>{
        turn=+angle.value;
        rotating=true;
        cancelAnimationFrame(request);
        request=requestAnimationFrame(refresh);
        clearTimeout(finishTurn);
        finishTurn=setTimeout(()=>{rotating=false;refresh()},145);
    });
}
route=sample(0);
let ready=false;
function boot(){
    if(ready)return;
    ready=true;
    const obs=new ResizeObserver(refresh);obs.observe(trail.parentElement);
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
    FH.language(refresh);
    refresh();
}
if(input||!("IntersectionObserver" in window))boot();
else {
    const observer=new IntersectionObserver(([e])=>{if(e.isIntersecting){boot();observer.disconnect()}},{rootMargin:"420px"});
    observer.observe(root);
    root.addEventListener("pointerdown",boot,{once:true});
    root.addEventListener("focusin",boot,{once:true});
}
})();
