import {
  createIcons,
  Keyboard,
  Settings2,
  Volume2,
  VolumeX,
  X,
  CloudFog,
  Crosshair,
  Swords,
  MapPin,
  ChevronsRight,
  Shield,
  Plus,
} from "lucide";
import { Match, names, options, save } from "./game";
import { walls, sites, clamp } from "./world";
import * as audio from "./audio";

export const el = (id: string) => document.getElementById(id)!;
const icons = {
  Keyboard,
  Settings2,
  Volume2,
  VolumeX,
  X,
  CloudFog,
  Crosshair,
  Swords,
  MapPin,
  ChevronsRight,
  Shield,
  Plus,
};
const panel = el("panel") as HTMLDialogElement;
const prefs = el("prefs");
const start = el("start") as HTMLButtonElement;
const choices = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".choice"),
);
let selected = 0;
function soundIcon() {
  el("sound").innerHTML =
    '<i data-lucide="' + (audio.muted ? "volume-x" : "volume-2") + '"></i>';
  createIcons({ icons });
}
function crosshair(c: HTMLElement, gap = 0) {
  const style = c.style;
  style.setProperty("--gap", options.gap + gap + "px");
  style.setProperty("--length", options.length + "px");
  style.setProperty("--width", options.thickness + "px");
  style.setProperty("--edge", options.outline ? "0 0 0 1px #000a" : "none");
  style.setProperty("--color", options.color);
  c.querySelector("b")!.hidden = !options.dot;
}
function settings() {
  panel.querySelector("h2")!.textContent = "Settings";
  prefs.innerHTML = "<h3>Mouse input</h3>";
  function input(
    key: keyof typeof options,
    label: string,
    min = 0,
    max = 1,
    step = 1,
  ) {
    const value = options[key];
    const row = document.createElement("label");
    row.textContent = label;
    const field = document.createElement("input");
    field.type =
      typeof value === "boolean"
        ? "checkbox"
        : typeof value === "string"
          ? "color"
          : "number";
    field.checked = !!value;
    field.value = String(value);
    field.min = String(min);
    field.max = String(max);
    field.step = String(step);
    field.oninput = () => {
      if (field.value === "") return;
      Object.assign(options, {
        [key]:
          field.type === "checkbox"
            ? field.checked
            : field.type === "color"
              ? field.value
              : clamp(+field.value, min, max),
      });
      refresh();
    };
    field.onchange = () => {
      if (field.type === "number") field.value = String(options[key]);
    };
    row.append(field);
    prefs.append(row);
  }
  input("sens", "Sensitivity", 0.01, 20, 0.01);
  input("dpi", "Mouse DPI", 50, 40000, 50);
  input("yaw", "Yaw (° / count)", 0.001, 0.25, 0.001);
  const output = document.createElement("output");
  prefs.append(output);
  prefs.insertAdjacentHTML(
    "beforeend",
    '<h3>Crosshair</h3><div id="sample"><div>' +
      el("cross").innerHTML +
      "</div></div>",
  );
  input("gap", "Gap", 0, 24);
  input("length", "Length", 1, 30);
  input("thickness", "Thickness", 1, 10);
  input("color", "Color");
  input("outline", "Outline");
  input("dot", "Center dot");
  input("dynamic", "Dynamic spread");
  input("arc", "Smoke arc preview");
  function refresh() {
    const edpi = options.dpi * options.sens;
    output.textContent =
      edpi.toFixed(0) +
      " eDPI / " +
      (914.4 / (edpi * options.yaw)).toFixed(2) +
      " cm per 360°";
    crosshair(el("sample").firstElementChild as HTMLElement);
    crosshair(el("cross"));
    save();
  }
  refresh();
  panel.showModal();
}
function controls() {
  panel.querySelector("h2")!.textContent = "Controls";
  prefs.innerHTML = [
    ["Move / Jump", "WASD · Space"],
    ["Silent walk / Crouch", "Shift · Ctrl or C"],
    ["Fire / Throw", "Left click"],
    ["Cycle Longshot zoom", "Right click"],
    ["Equipment / Smoke", "1 – 4 · 5"],
    ["Reload / Inspect", "R · F"],
    ["Next smoke target / Arc", "T · V"],
    ["Restart / Pause", "N · Esc"],
  ]
    .map(([label, key]) => "<p>" + label + "<em>" + key + "</em></p>")
    .join("");
  panel.showModal();
}
export function menu(game: Match, begin: (i: number, resume: boolean) => void) {
  el("health").innerHTML =
    '<i data-lucide="plus"></i><b></b><span></span><i data-lucide="shield"></i><b></b>';
  soundIcon();
  crosshair(el("cross"));
  el("sound").onclick = () => {
    audio.toggle();
    soundIcon();
  };
  el("settings").onclick = settings;
  el("controls").onclick = controls;
  el("close").onclick = () => panel.close();
  function refresh() {
    const paused = game.paused && selected === game.mode;
    start.querySelector("span")!.textContent = paused
      ? "Resume"
      : "Start session";
    el("restart").hidden = !paused;
  }
  choices.forEach(
    (button, i) =>
      (button.onclick = () => {
        selected = i;
        choices.forEach((c, j) => c.classList.toggle("active", i === j));
        if (!start.disabled) refresh();
      }),
  );
  start.onclick = () => begin(selected, game.paused && selected === game.mode);
  el("restart").onclick = () => begin(selected, false);
  document.addEventListener("keydown", (e) => {
    if (panel.open || el("menu").hidden) return;
    if (e.key === "Enter") {
      e.preventDefault();
      start.click();
    }
    if (["1", "2", "3"].includes(e.key)) choices[+e.key - 1].click();
  });
  return {
    ready() {
      start.disabled = false;
      refresh();
    },
    refresh,
  };
}
const radar = (el("radar") as HTMLCanvasElement).getContext("2d")!;
function map(game: Match) {
  const g = radar;
  g.clearRect(0, 0, 320, 320);
  g.save();
  g.translate(160, 160);
  g.rotate(game.yaw);
  const p = game.player.pos;
  g.scale(8.3, 8.3);
  g.translate(-p.x, -p.z);
  g.fillStyle = "#ffffff12";
  g.fillRect(-16, -20, 32, 40);
  for (const { min, max } of walls) {
    g.fillStyle = max.y > 4 ? "#bdb5a488" : "#c9bfa642";
    g.fillRect(min.x, min.z, max.x - min.x, max.z - min.z);
  }
  g.font = "bold 3px sans-serif";
  g.fillStyle = "#ffc05d";
  g.fillText("A", -0.5, -12);
  for (const b of game.bots) {
    if (!b.hp || (b.team && game.mode === 1 && b.pos.distanceTo(p) > 8))
      continue;
    g.fillStyle = b.team ? "#e98153" : "#91b4d2";
    g.beginPath();
    g.arc(b.pos.x, b.pos.z, 0.75, 0, Math.PI * 2);
    g.fill();
  }
  if (game.mode === 2) {
    const [, x, n] = sites[game.target];
    g.strokeStyle = "#ffc05d";
    g.lineWidth = 0.3;
    g.beginPath();
    g.arc(x, -n, 1.39, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.moveTo(160, 146);
  g.lineTo(171, 171);
  g.lineTo(160, 166);
  g.lineTo(149, 171);
  g.closePath();
  g.fillStyle = "white";
  g.fill();
  el("location").textContent =
    p.x < -8
      ? p.y > 2
        ? "Catwalk"
        : "Underpass"
      : p.z < -9
        ? "Platform A"
        : p.x > 10
          ? "Sunken Pit"
          : p.z > 7
            ? "Long Entry"
            : "Courtyard";
}
const old: Record<string, string> = {};
function html(id: string, value: string) {
  if (old[id] === value) return;
  old[id] = value;
  el(id).innerHTML = value;
}
export function hud(g: Match) {
  map(g);
  const [health, armor] = el("health").querySelectorAll("b");
  health.textContent = String(Math.ceil(g.player.hp));
  armor.textContent = String(Math.ceil(g.player.armor));
  const practice = g.mode === 0,
    smoke = g.mode === 2;
  const t = Math.floor(g.mode === 1 ? g.timer : g.time);
  const clock = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  const players = (team: number) =>
    "<i></i>".repeat(g.alive.filter((b) => b.team === team).length);
  html(
    "clock",
    g.mode === 1
      ? "<b>" +
          players(0) +
          " " +
          g.score[0] +
          "</b>" +
          clock +
          "<b>" +
          g.score[1] +
          " " +
          players(1) +
          "</b>"
      : "<b>" +
          (practice ? "ANGLE CLEAR" : "SMOKE") +
          "</b>" +
          clock +
          "<b>" +
          (practice
            ? g.kills + " / 6"
            : g.throws === 1
              ? "1 THROW"
              : g.throws + " THROWS") +
          "</b>",
  );
  html(
    "stats",
    practice
      ? "REACTION &nbsp; <em>" +
          (g.reactionMs ? g.reactionMs + " ms" : "—") +
          "</em><br>CRITICAL &nbsp; <em>" +
          g.critical +
          "%</em><br>STOP SHOT &nbsp;<em>" +
          (g.stops ? g.accuracy + "%" : "—") +
          "</em>"
      : smoke
        ? "<em>" +
          sites[g.target][0] +
          "</em><br>Coverage &nbsp; " +
          (g.coverage < 0 ? "—" : g.coverage + "%") +
          "<br>[T] Next &nbsp; [V] Arc"
        : "",
  );
  html(
    "feed",
    g.feed
      .filter((a) => g.time - a.at < 5)
      .map(
        (a) =>
          "<p>" +
          a.from +
          " <em>" +
          (a.crit ? "◆ CRIT" : "›") +
          "</em> " +
          a.to +
          "</p>",
      )
      .join(""),
  );
  html(
    "loadout",
    "<strong>" +
      names[g.slot] +
      "</strong>" +
      (smoke
        ? "∞"
        : g.reload
          ? "…"
          : g.ammo[g.slot] +
            "<em> / " +
            (g.slot === 4 ? 0 : g.reserve[g.slot]) +
            "</em>") +
      "<small>" +
      (smoke
        ? "LMB &nbsp; THROW"
        : "[1–4] EQUIP &nbsp; [5] SMOKE × " + g.ammo[4]) +
      "</small>",
  );
  el("cross").hidden = !!g.zoom;
  el("scope").hidden = !g.zoom;
  el("damage").hidden = g.time - g.dmgTime > 0.28;
  html("confirm", g.time - g.hitTime < 0.49 ? g.zone : "");
  html("hit", g.time - g.hitTime < 0.14 ? "×" : "");
  const paused = g.finished || (!g.player.hp ? "Eliminated" : "");
  el("message").hidden = !paused;
  if (paused)
    html(
      "message",
      paused +
        "<small>" +
        (practice
          ? g.time.toFixed(2) +
            " s &nbsp; / &nbsp; " +
            g.critical +
            "% critical<br>"
          : "") +
        (g.nextRound
          ? "Next round in " + Math.ceil(g.nextRound)
          : g.finished
            ? "[N] Restart &nbsp; [ESC] Menu"
            : "Round in progress") +
        "</small>",
    );
  if (options.dynamic) crosshair(el("cross"), g.speed * 1.8 + g.kick * 7);
}
