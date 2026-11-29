const byId = (id) => document.getElementById(id);
const title = byId("title");
const artist = byId("artist");
const art = byId("art");
const progress = byId("progress");
const play = byId("play");

window.lumenMini?.onState((state) => {
  title.textContent = state.title || "LUMEN";
  artist.textContent = state.artist || "Музыка";
  art.style.backgroundImage = state.cover ? 'url("' + state.cover.replace(/["\\\\]/g, "") + '")' : "";
  progress.style.width = state.duration
    ? Math.min(100, state.currentTime / state.duration * 100) + "%"
    : "0%";
  play.textContent = state.playing ? "Ⅱ" : "▶";
  play.setAttribute("aria-label", state.playing ? "Пауза" : "Воспроизвести");
});

document.querySelectorAll("[data-command]").forEach((button) => {
  button.addEventListener("click", () => window.lumenMini?.command(button.dataset.command));
});
