const byId=(id)=>document.getElementById(id);
const title=byId("title"),artist=byId("artist"),art=byId("art"),progress=byId("progress"),play=byId("play");
window.lumenMini?.onState((state)=>{
 title.textContent=state.title||"LUMEN"; artist.textContent=state.artist||"Музыка";
 art.style.backgroundImage=state.cover?\x60url("\x24{state.cover}")\x60:"";
 byId("progress").style.width=state.duration?\x60\x24{Math.min(100,state.currentTime/state.duration*100)}%\x60:"0%";
 play.textContent=state.playing?"Ⅱ":"▶"; play.setAttribute("aria-label",state.playing?"Пауза":"Воспроизвести");
});
document.querySelectorAll("[data-command]").forEach((button)=>button.addEventListener("click",()=>window.lumenMini?.command(button.dataset.command)));
