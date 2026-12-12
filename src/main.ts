import "./style.css";
import {
  V,
  world,
  avatars,
  camera,
  draw,
  load,
  renderer,
  place,
  first,
} from "./world";
import { Match } from "./game";
import * as fx from "./effects";
import { enable } from "./audio";
import { menu, hud, el } from "./interface";

const game = new Match();
const canvas = renderer.domElement;
const menuUI = menu(game, begin);
let ready = false;
let last = 0;
let capture = 0;
const fixture = Number(new URLSearchParams(location.search).get("capture"));
function begin(mode: number, resume: boolean) {
  if (!ready) return;
  enable();
  avatars[1].visible = false;
  if (!resume) game.spawn(mode);
  game.paused = false;
  el("menu").hidden = true;
  el("hud").hidden = false;
  canvas.requestPointerLock()?.catch(() => pause());
}
function pause() {
  if (!game.playing || game.paused) return;
  game.paused = true;
  game.keys.clear();
  game.fire = false;
  el("hud").hidden = true;
  el("menu").hidden = false;
  menuUI.refresh();
}
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement) pause();
});
document.addEventListener("pointerlockerror", pause);
window.addEventListener("blur", () => {
  if (document.pointerLockElement) document.exitPointerLock();
  game.keys.clear();
  game.fire = false;
});
window.addEventListener("keydown", (e) => {
  if (!document.pointerLockElement || e.repeat) return;
  e.preventDefault();
  if (e.code === "KeyN") {
    game.spawn(game.mode);
    return;
  }
  game.key(e.code);
});
window.addEventListener("keyup", (e) => game.keys.delete(e.code));
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onmousedown = (e) => {
  if (!document.pointerLockElement) return;
  if (e.button === 0) game.fire = true;
  if (e.button === 2 && game.slot === 2 && !game.reload)
    game.zoom = (game.zoom + 1) % 3;
};
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) game.fire = false;
});
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement) game.mouse(e.movementX, e.movementY);
});
function showcase() {
  const hero = avatars[1];
  hero.visible = true;
  world.add(hero);
  hero.position.copy(place(5.15, -5.14));
  hero.rotation.y = 2.44;
  camera.position.set(4.18, 1.24, 7.01);
  camera.lookAt(3.51, 1.21, 4);
  camera.fov = 47;
  camera.updateProjectionMatrix();
  draw(false);
}
function setupCapture(i: number) {
  capture = i;
  if (i === 6) return;
  avatars[1].visible = false;
  game.spawn(i === 5 ? 2 : 0);
  el("menu").hidden = true;
  el("hud").hidden = false;
  const p = game.player.pos;
  let aim = new V(2.5, 1.56, -4);
  if (i === 2) {
    p.copy(place(7.87, 12.65));
    aim.set(-4, 3.41, -11.91);
    game.select(1);
  }
  if (i === 3) {
    game.select(2);
    game.zoom = 1;
    p.copy(place(3, -6.41));
    aim.set(5.86, 3.65, -13);
  }
  if (i === 4) {
    p.copy(place(5.98, -1.97));
    aim.set(6.74, 1.23, -0.5);
  }
  if (i === 5) {
    aim.set(1, 1.23, -2);
    fx.bloom(new V(1.35, 0, -1), 2);
    fx.tickEffects(0.016);
  }
  const delta = aim.sub(p).sub(new V(0, 1.62, 0));
  game.yaw = Math.atan2(-delta.x, -delta.z);
  game.pitch = Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
  game.equip = 0;
  game.pose(0);
  game.think();
  if (i === 5) game.coverage = 100;
}
let hudAt = 0;
function animate(now: number) {
  const elapsed = Math.min(0.075, (now - last) / 1000);
  last = now;
  if (!game.playing || game.paused) {
    if (capture === 6) draw(false);
    return;
  }
  if (!capture) game.frame(elapsed);
  if (now >= hudAt) {
    hud(game);
    hudAt = now + 32;
  }
  game.render();
}
window.addEventListener("resize", () => {
  if (ready && !game.playing) showcase();
  else if (game.paused) game.render();
});
async function boot() {
  await load((v) => el("start").style.setProperty("--load", v * 100 + "%"));
  showcase();
  // Warm up render variants before the session starts.
  first.updateProjectionMatrix();
  ready = true;
  menuUI.ready();
  if (fixture >= 1 && fixture <= 6) setupCapture(fixture);
  renderer.setAnimationLoop(animate);
  document.body.dataset.ready = "true";
}
boot().catch((error) => {
  console.error(error);
  el("start").textContent = "Load failed • Refresh to retry";
});
