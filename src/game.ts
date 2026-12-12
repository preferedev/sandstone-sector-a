import * as T from "three";
import {
  V,
  clamp,
  camera,
  world,
  arms,
  cloneAvatar,
  motion,
  sun,
  walls as wallList,
  equipment,
  canMove,
  surface,
  place,
  elevation,
  draw,
  sites,
} from "./world";
import * as fx from "./effects";
import * as audio from "./audio";

export const names = [
  "Vanguard Rifle",
  "Whisper Carbine",
  "Longshot Bolt",
  "Heavy Sidearm",
  "Smoke Canister",
];
export const zones = ["Crown", "Upper torso", "Lower torso", "Limbs"];
export const holds = [
  "Sedan",
  "Corner Alcove",
  "Platform Crates",
  "Catwalk",
  "Sunken Pit",
  "Underpass",
];
const defenders = [
  [6.74, 0.5],
  [-5.3, 12],
  [5.86, 13],
  [-9.8, 1, 3.4],
  [11.3, -1],
  [-10.5, -4],
];
const starts = [
  [1.78, -10.6],
  [3, -11.9],
  [4.3, -10.36],
  [-8.99, -5],
];
const route = [
  [3, -10],
  [3, -6],
  [2, -2],
  [3, 2],
  [6, 4],
  [6, 8],
  [6, 12],
];
const capacity = [30, 25, 5, 9, 1];
const interval = [0.107, 0.083, 1.15, 0.29, 0.92];
const patterns = [
  [0, -0.16, 0.1, 0.39, 0.44, 0.31, -0.27, -0.57, -0.42, -0.1],
  [0, 0.06, -0.09, -0.13, 0.05, 0.17],
  [0],
  [0],
];
const recoil = [0.48, 0.28, 2.7, 1.12];
export const options = {
  sens: 1.7,
  dpi: 800,
  yaw: 0.022,
  gap: 4,
  length: 7,
  thickness: 2,
  color: "#f9f5db",
  outline: true,
  dot: false,
  dynamic: false,
  arc: true,
};
try {
  Object.assign(options, JSON.parse(localStorage.sectorSettings || "{}"));
} catch {
  localStorage.removeItem("sectorSettings");
}
export function save() {
  localStorage.sectorSettings = JSON.stringify(options);
}
class Actor {
  hp = 100;
  armor = 100;
  pos = new V();
  constructor(
    public name: string,
    public team: number,
  ) {}
}
class Bot extends Actor {
  model: T.Group;
  origin: T.Vector3;
  delay = 0;
  next = 0;
  seen = -1;
  step = 0;
  course = 0;
  hearing = 0;
  constructor(name: string, team: number, location: number[]) {
    super(name, team);
    this.pos = place(location[0], location[1], location[2]);
    this.origin = this.pos.clone();
    this.model = cloneAvatar(team);
    this.model.visible = true;
    this.model.position.copy(this.pos);
    this.model.rotation.set(0, team ? Math.PI : 0, 0);
    this.course = team ? route.length - 2 : 0;
    world.add(this.model);
  }
  remove() {
    this.model.removeFromParent();
    this.model.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    });
  }
  reskin() {
    const next = cloneAvatar(this.team);
    next.position.copy(this.model.position);
    next.rotation.copy(this.model.rotation);
    next.visible = this.model.visible;
    this.remove();
    this.model = next;
    world.add(next);
    next.updateMatrixWorld();
  }
  animate(speed: number) {
    this.step += speed * 5.3;
    for (const [name, side] of [
      ["LegL", 1],
      ["LegR", -1],
    ] as const) {
      const leg = this.model.getObjectByName(name);
      if (!leg) continue;
      const angle = side * Math.sin(this.step) * 0.39 * (speed > 0 ? 1 : 0);
      leg.rotation.x = angle;
    }
    this.model.position.copy(this.pos);
    this.model.updateMatrixWorld();
  }
}
function ground(p: T.Vector3) {
  let h = elevation(p.x, p.z, p.y);
  for (const { min, max } of wallList) {
    if (
      p.x > min.x - 0.18 &&
      p.x < max.x + 0.18 &&
      p.z > min.z - 0.18 &&
      p.z < max.z + 0.18 &&
      p.y + 0.225 >= max.y
    )
      h = Math.max(h, max.y);
  }
  return h;
}
const eye = (a: Actor) => a.pos.clone().add(new V(0, 1.57, 0));
function obscured(a: T.Vector3, b: T.Vector3) {
  const line = new T.Line3(a, b);
  return fx.clouds.some(
    (c) =>
      line
        .closestPointToPoint(c.position, true, new V())
        .distanceTo(c.position) <
      c.scale.x * 0.76,
  );
}
function visible(a: T.Vector3, b: T.Vector3) {
  const dir = b.clone().sub(a);
  const d = dir.length();
  return !obscured(a, b) && !surface(a, dir.normalize(), d - 0.12);
}
function advance(p: T.Vector3, axis: "x" | "z", d: number, height: number) {
  const q = p.clone();
  q[axis] += d;
  const h = ground(q);
  if (h > p.y + 0.23) return;
  q.y = Math.max(p.y, h);
  if (canMove(q, height)) p.copy(q);
}
export class Match {
  player = new Actor("You", 0);
  bots: Bot[] = [];
  keys = new Set<string>();
  mode = 0;
  score = [0, 0];
  round = 1;
  playing = false;
  paused = false;
  finished = "";
  nextRound = 0;
  time = 0;
  timer = 105;
  slot = 0;
  ammo = capacity.slice();
  reserve = capacity.map((n) => n * 3);
  yaw = 0;
  pitch = 0;
  zoom = 0;
  velocity = new V();
  crouch = 0;
  sway = new T.Vector2();
  swayVelocity = new T.Vector2();
  stride = 0;
  walk = 0;
  fire = false;
  kick = 0;
  sequence = 0;
  last = -1;
  reload = 0;
  equip = 0;
  inspect = 0;
  recoilOffset = new T.Vector2();
  target = 0;
  coverage = -1;
  throws = 0;
  shots = 0;
  hits = 0;
  stops = 0;
  clean = 0;
  crits = 0;
  kills = 0;
  reaction: number[] = [];
  feed: { from: string; to: string; crit: boolean; at: number }[] = [];
  hitTime = -1;
  dmgTime = -1;
  zone = "";
  botTick = 0;
  previewAt = 0;
  stopAt = -1;
  spawn(mode: number, again = false) {
    sun.shadow.needsUpdate = true;
    this.mode = mode;
    this.player = new Actor("You", 0);
    this.player.pos = mode === 2 ? place(3, -6) : place(2.58, -15.88);
    for (const b of this.bots) b.remove();
    this.bots = [];
    fx.resetFx();
    if (!again) {
      this.score = [0, 0];
      this.round = 1;
    }
    this.time =
      this.zoom =
      this.reload =
      this.sequence =
      this.inspect =
      this.kick =
      this.yaw =
      this.crouch =
      this.walk =
      this.nextRound =
      this.botTick =
      this.previewAt =
        0;
    this.shots =
      this.hits =
      this.crits =
      this.stops =
      this.clean =
      this.kills =
      this.throws =
      this.target =
        0;
    this.last = this.hitTime = this.dmgTime = this.coverage = this.stopAt = -1;
    this.reaction = [];
    this.feed = [];
    this.finished = "";
    this.pitch = -0.014;
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.sway.set(0, 0);
    this.swayVelocity.set(0, 0);
    this.stride = 0;
    this.recoilOffset.set(0, 0);
    this.ammo = capacity.slice();
    this.reserve = capacity.map((n) => n * 3);
    this.timer = 105;
    this.playing = true;
    this.paused = this.fire = false;
    this.select(mode === 2 ? 4 : 0);
    if (mode === 0)
      this.bots = defenders.map((p, i) => new Bot(holds[i], 1, p));
    if (mode === 1) {
      this.bots = starts.map(
        (p, i) => new Bot(["Ash", "Mica", "Vale", "Dune"][i], 0, p),
      );
      for (const [i, p] of [
        [6.6, 0.6],
        [3.08, 2.9],
        [5.75, 11.6],
        [-5.1, 12],
        [-10, -2],
      ].entries())
        this.bots.push(
          new Bot(["Cedar", "Rook", "Onyx", "Flint", "Sage"][i], 1, p),
        );
    }
    fx.target(0);
    fx.ring.visible = mode === 2;
    fx.arc.visible = false;
    this.pose(0);
  }
  get alive() {
    return [this.player, ...this.bots].filter((a) => a.hp > 0);
  }
  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }
  get critical() {
    return this.hits ? Math.round((100 * this.crits) / this.hits) : 0;
  }
  get accuracy() {
    return this.stops ? Math.round((100 * this.clean) / this.stops) : 0;
  }
  get reactionMs() {
    return this.reaction.length
      ? Math.round(
          (1000 * this.reaction.reduce((a, b) => a + b, 0)) /
            this.reaction.length,
        )
      : 0;
  }
  select(i: number) {
    if (this.mode === 2 && i !== 4) return;
    this.slot = i;
    this.reload = this.zoom = this.inspect = this.sequence = 0;
    this.equip = 0.32;
    this.fire = false;
    equipment.forEach((model, j) => {
      model.visible = i === j;
    });
    audio.play("click");
  }
  mouse(dx: number, dy: number) {
    const scale =
      ((options.sens * options.yaw * Math.PI) / 180) *
      (this.zoom === 1 ? 0.41 : this.zoom === 2 ? 0.18 : 1);
    this.yaw -= dx * scale;
    this.pitch = clamp(this.pitch - dy * scale, -1.49, 1.49);
    this.swayVelocity.x = clamp(this.swayVelocity.x + dx * 0.003, -0.72, 0.72);
    this.swayVelocity.y = clamp(this.swayVelocity.y + dy * 0.003, -0.72, 0.72);
  }
  key(code: string) {
    this.keys.add(code);
    const i = Number(code.replace("Digit", "")) - 1;
    if (i >= 0 && i < 5) this.select(i);
    if (code === "KeyF" && !this.reload) this.inspect = 1.78;
    if (
      code === "KeyR" &&
      this.slot < 4 &&
      this.ammo[this.slot] < capacity[this.slot] &&
      this.reserve[this.slot] &&
      !this.reload
    ) {
      this.reload = 1.75;
      this.inspect = this.zoom = 0;
      audio.play("click");
    }
    if (code === "KeyT" && this.mode === 2 && !fx.flying) {
      this.target = (this.target + 1) % sites.length;
      this.coverage = -1;
      fx.target(this.target);
    }
    if (code === "KeyV") {
      options.arc = !options.arc;
      save();
    }
  }
  move(dt: number) {
    const p = this.player.pos;
    const down = (key: string) => Number(this.keys.has(key));
    const crouched = down("ControlLeft") || down("KeyC");
    this.crouch = T.MathUtils.damp(this.crouch, crouched, 18, dt);
    const silent = down("ShiftLeft") || crouched;
    const desired = new V(
      down("KeyD") - down("KeyA"),
      0,
      down("KeyS") - down("KeyW"),
    )
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), this.yaw);
    const onGround = p.y <= ground(p) + 0.012;
    const speed = crouched ? 1.9 : silent ? 2.45 : 5.6;
    const vel = this.velocity;
    const reversing = onGround && vel.dot(desired) < -0.4;
    if (onGround) {
      const old = this.speed;
      if (reversing) {
        vel.x = vel.z = 0;
        this.stopAt = this.time;
      } else {
        vel.x *= Math.exp(-11 * dt);
        vel.z *= Math.exp(-11 * dt);
        if (!desired.lengthSq() && old >= 0.48 && this.speed < 0.48)
          this.stopAt = this.time;
      }
      vel.y = down("Space") ? 5.85 : 0;
    }
    const gain = Math.min(
      (onGround ? 80 : 9) * dt,
      Math.max(0, speed - vel.dot(desired)),
    );
    // A direction change cancels momentum for this frame, across all substeps.
    if (this.stopAt !== this.time) vel.addScaledVector(desired, gain);
    const height = 1.8 - this.crouch * 0.55;
    advance(p, "x", vel.x * dt, height);
    advance(p, "z", vel.z * dt, height);
    vel.y -= 16 * dt;
    const floor = ground(p);
    p.y = Math.max(floor, p.y + vel.y * dt);
    if (!canMove(p, height) && vel.y > 0) {
      p.y -= vel.y * dt;
      vel.y = 0;
    }
    if (p.y === floor) vel.y = 0;
    if (onGround) {
      const before = this.walk;
      this.walk += this.speed * dt * 2.1;
      if (
        !silent &&
        Math.floor(before / Math.PI) !== Math.floor(this.walk / Math.PI)
      ) {
        audio.play("step", p.y > 3 ? 2 : p.y > 1.86 ? 1 : 0);
        for (const b of this.bots)
          if (b.team && p.distanceTo(b.pos) < 13) b.hearing = this.time + 1.34;
      }
    }
  }
  pose(dt: number) {
    // Closed-form critically damped spring keeps sway independent of event rate.
    const frequency = 19;
    const decay = Math.exp(-frequency * dt);
    for (const axis of ["x", "y"] as const) {
      const impulse = this.swayVelocity[axis] + frequency * this.sway[axis];
      this.sway[axis] = (this.sway[axis] + dt * impulse) * decay;
      this.swayVelocity[axis] =
        (this.swayVelocity[axis] - dt * frequency * impulse) * decay;
    }
    this.stride = T.MathUtils.damp(
      this.stride,
      Math.min(1, this.speed / 5.6),
      14,
      dt,
    );
    const bob = this.stride;
    const scoped = this.zoom > 0;
    camera.position.copy(this.player.pos);
    camera.position.y +=
      1.62 - this.crouch * 0.55 + Math.sin(this.walk * 2) * 0.011 * bob;
    const drift = scoped ? 0.0009 + 0.008 * bob : 0;
    camera.rotation.set(
      this.pitch + this.recoilOffset.y + Math.sin(this.time * 2.3) * drift,
      this.yaw + this.recoilOffset.x + Math.sin(this.time * 1.75) * drift,
      0,
      "YXZ",
    );
    camera.fov = this.zoom === 1 ? 28 : this.zoom === 2 ? 12 : 68;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const ease = T.MathUtils.smoothstep;
    const rig = motion(this.slot);
    rig.pose(this.reload, this.inspect);
    const progress = 1 - this.inspect / 1.78;
    const inspect =
      (rig.inspect ? 0.41 : this.slot === 4 ? 0.53 : 1) *
      ease(progress, 0, 0.3) *
      (1 - ease(progress, 0.69, 1));
    const turn = inspect * Math.sin(progress * Math.PI * 2);
    const phase = 1 - this.reload / 1.75;
    const blend = ease(phase, 0, 0.24) * (1 - ease(phase, 0.72, 1));
    const loading = rig.reload ? 0 : blend;
    const lift = rig.reload && this.slot < 3 ? blend : 0;
    const settle = Math.sin(Math.PI * ease(phase, 0.69, 0.96));
    const drop = loading * 0.054 + this.equip * 0.8 - settle * 0.016;
    const short = this.slot === 3;
    const utility = this.slot === 4;
    arms.position.set(
      (utility ? 0.192 : short ? 0.152 : 0.173) +
        Math.sin(this.walk) * bob * 0.009 -
        this.sway.x -
        0.068 * inspect -
        0.047 * loading,
      (utility ? -0.153 : short ? -0.163 : -0.166) -
        drop +
        this.kick * 0.013 +
        this.sway.y +
        Math.cos(this.walk * 2) * bob * 0.006 +
        0.054 * inspect +
        0.008 * turn +
        lift * 0.032,
      -(utility ? 0.504 : short ? 0.459 : 0.472) +
        this.kick * 0.063 -
        0.12 * inspect -
        lift * 0.056,
    );
    arms.rotation.set(
      0.061 +
        this.kick * 0.113 -
        drop -
        0.095 * inspect +
        0.17 * loading -
        0.076 * settle,
      0.113 + inspect * 0.84 + turn * 0.16 + 0.23 * loading,
      -0.042 +
        lift * 0.33 -
        0.84 * loading +
        0.37 * inspect -
        0.38 * turn +
        0.012 * bob * Math.sin(this.walk),
      "YXZ",
    );
    arms.updateMatrixWorld();
  }
  damage(a: Actor, by: Actor, amount: number, zone = 1) {
    const absorbed = Math.min(a.armor, amount * 0.22);
    a.armor -= absorbed;
    a.hp = Math.max(0, a.hp - amount + absorbed);
    if (a === this.player) this.dmgTime = this.time;
    if (a.hp > 0) return;
    if (a instanceof Bot) {
      a.model.visible = false;
      sun.shadow.needsUpdate = true;
    }
    if (by === this.player) this.kills++;
    this.feed.unshift({
      from: by.name,
      to: a.name,
      crit: zone === 0,
      at: this.time,
    });
    this.feed.length = Math.min(4, this.feed.length);
  }
  shoot() {
    const i = this.slot;
    if (
      this.equip > 0 ||
      this.reload > 0 ||
      this.time - this.last < interval[i] ||
      !this.ammo[i]
    )
      return;
    this.inspect = 0;
    if (i === 4) {
      const mode = this.mode;
      if (
        fx.toss((score) => {
          if (mode === 2) {
            this.coverage = score;
            this.throws++;
          }
        })
      ) {
        this.last = this.time;
        this.fire = false;
        this.equip = 0.54;
        if (mode !== 2) {
          this.ammo[4] = 0;
          this.select(0);
        }
      }
      return;
    }
    if (i >= 2) this.fire = false;
    if (this.time - this.last > 0.31) this.sequence = 0;
    this.shots++;
    this.ammo[i]--;
    this.last = this.time;
    const stationary = this.speed < 0.48 && Math.abs(this.velocity.y) < 0.05;
    const stopping = this.time - this.stopAt < 0.31 || !stationary;
    if (stopping) this.stops++;
    const dir = camera.getWorldDirection(new V());
    if (!stationary) {
      const spread =
        (i === 2 ? 0.054 : 0.019) *
        Math.min(1, this.speed / 4 + Math.abs(this.velocity.y) / 5);
      dir
        .add(
          new V(Math.sin(3.4 * this.shots), Math.cos(8.4 * this.shots), 0)
            .applyQuaternion(camera.quaternion)
            .multiplyScalar(spread),
        )
        .normalize();
    }
    const pos = camera.position;
    const wall = surface(pos, dir);
    const ray = new T.Raycaster(pos, dir, 0.04, wall?.distance ?? 100);
    ray.firstHitOnly = true;
    let victim: Bot | undefined, point: T.Vector3 | undefined;
    for (const bot of this.bots) {
      if (!bot.hp) continue;
      const hit = ray.intersectObject(bot.model, true)[0];
      if (hit && hit.distance < ray.far) {
        ray.far = hit.distance;
        victim = bot;
        point = hit.point;
      }
    }
    if (victim && victim.team && point) {
      const local = victim.model.worldToLocal(point.clone());
      const zone =
        local.y >= 1.535 && Math.abs(local.x) < 0.167
          ? 0
          : Math.abs(local.x) > 0.205 || local.y < 0.86
            ? 3
            : local.y > 1.17
              ? 1
              : 2;
      this.hits++;
      if (!zone) this.crits++;
      if (stopping && stationary) this.clean++;
      if (victim.seen >= 0) {
        this.reaction.push(this.time - victim.seen);
        victim.seen = -2;
      }
      this.hitTime = this.time;
      this.zone = zones[zone];
      this.damage(
        victim,
        this.player,
        [46, 39, 141, 65][i] * [3.5, 1, 0.88, 0.68][zone],
        zone,
      );
      fx.impact(point);
      audio.play(zone === 0 ? "ping" : "tag");
    } else if (!victim && wall) fx.impact(wall.point, wall);
    fx.partSmoke(pos, dir);
    fx.fireFx(
      i,
      point ?? wall?.point ?? dir.clone().multiplyScalar(75).add(pos),
    );
    audio.play("shot", i);
    this.kick = 1;
    const pattern = patterns[i];
    this.recoilOffset.x += pattern[this.sequence % pattern.length] * 0.01745;
    this.recoilOffset.y += recoil[i] * 0.01745;
    this.sequence++;
  }
  think() {
    if (this.mode === 1) sun.shadow.needsUpdate = true;
    const living = this.alive;
    for (const bot of this.bots) {
      if (!bot.hp) continue;
      const eyes = eye(bot);
      if (this.mode === 0) {
        if (bot.seen === -1) {
          const screen = eyes.clone().project(camera);
          if (
            Math.abs(screen.x) < 1 &&
            Math.abs(screen.y) < 1 &&
            screen.z < 1 &&
            visible(camera.position, eyes)
          )
            bot.seen = this.time;
        }
        bot.model.rotation.y = Math.atan2(
          bot.pos.x - this.player.pos.x,
          bot.pos.z - this.player.pos.z,
        );
        continue;
      }
      const targets = living
        .filter((a) => a.team !== bot.team)
        .sort(
          (a, b) =>
            bot.pos.distanceToSquared(a.pos) - bot.pos.distanceToSquared(b.pos),
        );
      const enemy = targets.find((a) =>
        visible(eyes, a === this.player ? camera.position : eye(a)),
      );
      const hears = bot.hearing > this.time && this.player.hp > 0;
      let goal = bot.origin.clone();
      if (enemy) {
        bot.delay += 0.095;
        goal.x += Math.sin(this.time * 3.42 + bot.origin.z) * 0.88;
        if (bot.pos.distanceTo(goal) > 2.8) bot.origin.copy(bot.pos);
        if (bot.delay > 0.46 && this.time > bot.next) {
          bot.next = this.time + 0.39 + Math.random() * 0.41;
          audio.play("shot", bot.team, eyes);
          const start = eyes.clone().lerp(eye(enemy), 0.08);
          start.y -= 0.16;
          fx.trace(start, eye(enemy).add(new V(0, -0.26, 0)));
          if (Math.random() < 0.52)
            this.damage(enemy, bot, 18 + Math.random() * 18);
        }
      } else {
        bot.delay = 0;
        if (hears) goal.copy(this.player.pos);
        else if (bot.team === 0 || this.time > 10) {
          const [x, n] = route[bot.course];
          goal = place(x, n);
          if (bot.pos.distanceTo(goal) < 1.4)
            bot.course = clamp(
              bot.course + (bot.team ? -1 : 1),
              0,
              route.length - 1,
            );
          if (this.time > 20 && targets[0]) goal.copy(targets[0].pos);
        }
      }
      const target = enemy?.pos ?? goal;
      bot.model.rotation.y = Math.atan2(
        bot.pos.x - target.x,
        bot.pos.z - target.z,
      );
      const delta = goal.sub(bot.pos);
      delta.y = 0;
      const length = Math.min(delta.length(), enemy ? 0.137 : 0.29);
      delta.setLength(length);
      const previous = bot.pos.clone();
      advance(bot.pos, "x", delta.x, 1.8);
      advance(bot.pos, "z", delta.z, 1.8);
      bot.pos.y = ground(bot.pos);
      const moved = previous.distanceTo(bot.pos);
      const last = bot.step;
      bot.animate(moved);
      if (Math.floor(bot.step / 7) !== Math.floor(last / 7))
        audio.play("step", 0, bot.pos);
    }
  }
  frame(dt: number) {
    if (!this.playing || this.paused) return;
    if (this.finished) {
      fx.tickEffects(dt);
      if (this.nextRound && (this.nextRound -= dt) <= 0) {
        this.round++;
        this.spawn(1, true);
      }
      return;
    }
    this.time += dt;
    this.equip = Math.max(0, this.equip - dt);
    this.inspect = Math.max(0, this.inspect - dt);
    this.kick *= Math.exp(-dt * 17);
    if (this.time - this.last > 0.135)
      this.recoilOffset.multiplyScalar(Math.exp(-dt * 13));
    if (this.reload > 0) {
      const previous = this.reload;
      this.reload = Math.max(0, this.reload - dt);
      if (
        (previous > 1.21 && this.reload <= 1.21) ||
        (previous > 0.54 && this.reload <= 0.54)
      )
        audio.play("click");
      if (!this.reload) {
        const refill = Math.min(
          capacity[this.slot] - this.ammo[this.slot],
          this.reserve[this.slot],
        );
        this.reserve[this.slot] -= refill;
        this.ammo[this.slot] += refill;
        audio.play("click");
      }
    }
    if (this.player.hp) {
      for (let i = 0, n = Math.ceil(dt * 120); i < n; i++) this.move(dt / n);
      this.pose(dt);
      if (this.fire) this.shoot();
    }
    fx.arc.visible = this.mode === 2 && options.arc;
    if (fx.arc.visible && this.time >= this.previewAt) {
      fx.preview();
      this.previewAt = this.time + 0.045;
    }
    fx.tickEffects(dt);
    if (this.time >= this.botTick) {
      this.think();
      this.botTick = this.time + 0.095;
    }
    if (this.mode === 0 && this.kills === 6) this.finished = "Sector cleared";
    if (this.mode === 1) {
      this.timer = Math.max(0, 105 - this.time);
      const living = this.alive;
      if (
        !this.timer ||
        !living.some((a) => a.team === 1) ||
        !living.some((a) => a.team === 0)
      ) {
        const slate = living.filter((a) => !a.team).length;
        const winner = slate > living.length - slate ? 0 : 1;
        this.score[winner]++;
        this.finished =
          (winner ? "Olive" : "Slate") +
          (this.score[winner] === 3 ? " wins the match" : " wins the round");
        if (this.score[winner] < 3) this.nextRound = 3;
      }
    }
  }
  render() {
    draw(!this.zoom && this.player.hp > 0);
  }
}
