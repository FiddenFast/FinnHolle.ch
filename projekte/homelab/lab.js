(() => {
    const {text:T}=FH;
    const names = {
        internet:["Internetanschluss","Internet connection","Verbindung zum Anbieter","Provider connection","Ohne den externen Anschluss bleiben lokale Dienste und Dateien erreichbar. Probiere den Ausfall aus.","Local services and files still work when the internet connection drops. Try disconnecting it."],
        gateway:["Router","Router","Übergang ins Internet","Internet gateway","Der Router verbindet verschiedene Netze. Geräte im gleichen VLAN können sich über den Switch auch ohne Router erreichen.","The router connects separate networks. Devices in the same VLAN can still reach one another via the switch."],
        switch:["Switch","Switch","Lokales Netz","Local network","Der Switch verbindet WLAN, Server und Speicher per Kabel. Fällt er aus, ist der Weg vom Access Point zu allen Zielen unterbrochen.","The switch connects Wi-Fi, servers and storage by cable. If it fails, the access point loses its path to all destinations."],
        wifi:["Access Point","Access point","Drahtloser Zugang","Wireless access","Der Access Point verbindet das WLAN mit dem Switch. Die kabelgebundenen Geräte arbeiten auch bei einem WLAN-Ausfall weiter.","The access point links Wi-Fi to the switch. Wired devices keep working if Wi-Fi fails."],
        server:["Lokale Dienste","Local services","Server","Server","Hier laufen Anwendungen in Containern. Sie sind unabhängig vom Internet. Ein Ausfall betrifft hier nur die lokalen Apps.","Apps run in containers on this server. They work offline. In this example, a server failure affects only local apps."],
        nas:["Dateispeicher","File storage","NAS","NAS","Der Netzwerkspeicher stellt Dateien im Heimnetz bereit. Ohne ihn bleiben Internet und lokale Apps verfügbar, sofern ihre Verbindungen funktionieren.","Network storage serves files to devices on the home network. Disconnecting it does not affect internet access or local apps."],
    };
    const $=id=>document.getElementById(id);
    const buttons=document.querySelectorAll("[data-node]");
    const off=new Set();
    let current="internet";
    function render(){
        const on=key=>!off.has(key);
        const local=on("wifi")&&on("switch");
        const states={internet:local&&on("internet")&&on("gateway"),server:local&&on("server"),nas:local&&on("nas")};
        const item=names[current];
        $("node-area").textContent=T(item[2],item[3]);
        $("node-name").textContent=T(item[0],item[1]);
        $("node-description").textContent=T(item[4],item[5]);
        $("disconnect").textContent=on(current)?T("Verbindung trennen","Disconnect"):T("Wieder verbinden","Reconnect");
        $("reset-lab").disabled=off.size===0&&current==="internet";
        for(const b of buttons){
            const id=b.dataset.node;
            b.setAttribute("aria-pressed",String(current===id));
            b.classList.toggle("disconnected",!on(id));
            b.querySelector("small").textContent=on(id)?T("Aktiv","On"):T("Getrennt","Off");
        }
        document.querySelectorAll("[data-wire]").forEach(w=>w.classList.toggle("cut",!on(w.dataset.wire)||!on(w.dataset.wire==="internet"?"gateway":"switch")));
        document.querySelector(".children").classList.toggle("cut",!on("switch"));
        const rows=[["internet","Internet","Internet"],["server","Lokale Apps","Local apps"],["nas","Dateien","Files"]];
        $("availability").replaceChildren(...rows.map(([id,de,en])=>{
            const row=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
            dt.textContent=T(de,en);
            dd.textContent=states[id]?T("Erreichbar","Available"):T("Offline","Offline");
            dd.className=states[id]?"positive":"negative";
            row.append(dt,dd);
            return row;
        }));
        const count=Object.values(states).filter(Boolean).length;
        const label=!on("wifi")?T("Der WLAN-Zugang ist unterbrochen.","The wireless link is down."):!on("switch")?T("Der Switch verbindet keine Geräte mehr.","The switch cannot connect any devices."):T(count+" von 3 Zielen sind erreichbar.",count+" of 3 destinations reachable.");
        $("network-summary").textContent=label;
    }
    for(const b of buttons)b.addEventListener("click",()=>{current=b.dataset.node;render()});
    $("disconnect").addEventListener("click",()=>{if(off.has(current))off.delete(current);else off.add(current);render()});
    $("reset-lab").addEventListener("click",()=>{off.clear();current="internet";render()});
    FH.language(render);render();
})();
