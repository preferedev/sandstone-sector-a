import * as T from "three";
import {
  world,
  camera,
  V,
  elevation,
  clamp,
  surface,
  sites,
  equipment,
  motion,
  flash,
  tickDust,
  first,
} from "./world";
import { play } from "./audio";

function softTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d")!;
  const gradient = g.createRadialGradient(64, 64, 3, 64, 64, 64);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.39, "#ffffff85");
  gradient.addColorStop(1, "#fff0");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
const soft = softTexture();
const light = new T.Sprite(
  new T.SpriteMaterial({
    map: soft,
    color: 0xffb564,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
flash.add(light);
const casing = new T.Mesh(
  new T.CylinderGeometry(0.008, 0.008, 0.041, 12),
  new T.MeshStandardMaterial({
    color: 0xb78b42,
    roughness: 0.27,
    metalness: 0.71,
  }),
);
const debris = new T.Mesh(
  new T.DodecahedronGeometry(0.012),
  new T.MeshBasicMaterial({ color: 0xffc26e }),
);
const motes: {
  object: T.Object3D;
  v: T.Vector3;
  life: number;
  kind: string;
}[] = [];
const marks: T.Mesh[] = [];
const streakGeometry = new T.CylinderGeometry(0.003, 0.009, 1, 6);
const streakMaterial = new T.MeshBasicMaterial({
  color: 0xffcc86,
  transparent: true,
  opacity: 0.59,
  depthWrite: false,
  blending: T.AdditiveBlending,
});
const tracers: {
  mesh: T.Mesh;
  start: T.Vector3;
  travel: T.Vector3;
  age: number;
}[] = [];
export function trace(start: T.Vector3, end: T.Vector3) {
  const travel = end.clone().sub(start);
  const mesh = new T.Mesh(streakGeometry, streakMaterial);
  mesh.position.copy(start);
  mesh.scale.y = 0;
  mesh.quaternion.setFromUnitVectors(
    new V(0, 1, 0),
    travel.clone().normalize(),
  );
  world.add(mesh);
  tracers.push({ mesh, start, travel, age: 0 });
}
const holes = new T.CircleGeometry(0.049, 11);
const markMat = new T.MeshBasicMaterial({
  color: 0x281910,
  transparent: true,
  opacity: 0.86,
  polygonOffset: true,
  polygonOffsetFactor: -3,
});
function mist(pos: T.Vector3, v: T.Vector3, shade: number) {
  const puff = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color: shade,
      transparent: true,
      opacity: 0.33,
      depthWrite: false,
    }),
  );
  puff.position.copy(pos);
  puff.scale.setScalar(0.076);
  world.add(puff);
  motes.push({ object: puff, v, life: 0.63, kind: "dust" });
}
export function impact(p: T.Vector3, hit?: T.Intersection) {
  if (hit?.face) {
    const normal = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    const mark = new T.Mesh(holes, markMat);
    mark.position.copy(p).addScaledVector(normal, 0.006);
    mark.lookAt(p.clone().add(normal));
    marks.push(mark);
    world.add(mark);
    if (marks.length > 52) marks.shift()!.removeFromParent();
    const wood = /cedar|timber/.test(
      (hit.object as T.Mesh<T.BufferGeometry, T.Material>).material.name,
    );
    for (let i = 0; i < 5; i++)
      mist(
        p,
        new V()
          .randomDirection()
          .addScaledVector(normal, 1.25)
          .multiplyScalar(0.8 + Math.random()),
        wood ? 0xaa7952 : 0xe6c29a,
      );
  }
  for (let i = 0; i < 9; i++) {
    const spark = debris.clone();
    spark.position.copy(p);
    spark.scale.set(0.56, 1 + Math.random() * 2.6, 0.56);
    world.add(spark);
    motes.push({
      object: spark,
      v: new V().randomDirection().multiplyScalar(4),
      life: 0.12,
      kind: "spark",
    });
  }
}
export function fireFx(index: number, end: T.Vector3) {
  const tip = motion(index).muzzle.getWorldPosition(new V());
  flash.position.copy(tip);
  flash.intensity = index === 1 ? 0.23 : 2.8;
  light.scale.setScalar(index === 1 ? 0.067 : 0.24);
  light.visible = true;
  const dir = tip
    .clone()
    .project(first)
    .unproject(camera)
    .sub(camera.position)
    .normalize();
  const origin = camera.position.clone().addScaledVector(dir, 0.84);
  trace(origin, end);
  mist(origin, new V(0.13, 0.32, 0), 0xb5afa7);
  const shell = casing.clone();
  shell.position.set(0.21, -0.08, -0.52).applyMatrix4(camera.matrixWorld);
  world.add(shell);
  motes.push({
    object: shell,
    v: new V(1.4, 1.6, -0.3).applyQuaternion(camera.quaternion),
    life: 2,
    kind: "case",
  });
}
export const ring = new T.Mesh(
  new T.RingGeometry(1.3, 1.39, 96),
  new T.MeshBasicMaterial({ color: 0xf5bd59, side: T.DoubleSide }),
);
ring.rotation.x = -Math.PI / 2;
world.add(ring);
export const arc = new T.Line(
  new T.BufferGeometry(),
  new T.LineDashedMaterial({ color: 0xffce77, dashSize: 0.18, gapSize: 0.13 }),
);
world.add(arc);
export function target(i: number) {
  const [, x, n] = sites[i];
  ring.position.set(x, elevation(x, -n) + 0.04, -n);
}
const dt = 1 / 60;
export function trajectory() {
  const dir = camera.getWorldDirection(new V());
  const pos = camera.position.clone();
  const v = dir.multiplyScalar(16);
  v.y += 3.15;
  const points = [pos.clone()];
  const bounces = new Set<number>();
  for (let i = 1; i < 145; i++) {
    v.y -= 15 * dt;
    const distance = v.length() * dt;
    const move = v.clone().normalize();
    const hit = surface(pos, move, distance + 0.069);
    if (hit?.face) {
      const normal = hit.face.normal
        .clone()
        .transformDirection(hit.object.matrixWorld);
      pos.copy(hit.point).addScaledVector(normal, 0.074);
      v.reflect(normal).multiplyScalar(0.49);
      bounces.add(i);
      if (v.length() < 1.75 && normal.y > 0.6) {
        points.push(pos.clone());
        break;
      }
    } else pos.addScaledVector(v, dt);
    points.push(pos.clone());
  }
  return { points, bounces };
}
export function preview() {
  const { points } = trajectory();
  arc.geometry.dispose();
  arc.geometry = new T.BufferGeometry().setFromPoints(points);
  arc.computeLineDistances();
}
export let flying:
  | {
      path: ReturnType<typeof trajectory>;
      model: T.Group;
      step: number;
      land: (score: number) => void;
    }
  | undefined;
export function toss(land: (score: number) => void) {
  if (flying) return false;
  const model = new T.Group();
  const item = equipment[4].children[0].clone();
  model.add(item);
  model.visible = true;
  item.position.sub(new T.Box3().setFromObject(item, true).getCenter(new V()));
  const path = trajectory();
  model.position.copy(path.points[0]);
  flying = { path, model, step: 0, land };
  world.add(model);
  play("click");
  return true;
}

// View-aligned slices sample the same world-space density field as the cloud moves.
const data = new Uint8Array(64 ** 3);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 256;
const field = new T.Data3DTexture(data, 64, 64, 64);
field.format = T.RedFormat;
field.minFilter = field.magFilter = T.LinearFilter;
field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping;
field.needsUpdate = true;
const sheets = new T.InstancedBufferGeometry();
const plane = new T.PlaneGeometry(2, 2);
sheets.index = plane.index;
sheets.attributes = plane.attributes;
sheets.instanceCount = 26;
function cloudMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      field: { value: field },
      age: { value: 0 },
      line: { value: new V() },
      way: { value: new V() },
      gap: { value: 0 },
    },
    vertexShader: `
 varying vec3 spot;
 void main(){
 vec3 offset=vec3(position.xy,float(gl_InstanceID)/12.5-1.);
 spot=mat3(transpose(viewMatrix))*offset;
 gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(offset*length(modelMatrix[0].xyz),0.));
 }`,
    fragmentShader: `
 precision highp sampler3D;
 uniform sampler3D field;
 uniform vec3 line,way;
 uniform float age,gap;
 varying vec3 spot;
 float noise3(vec3 p){return texture(field,p/64.).r;}
 void main(){
 vec3 p=spot*4.4-vec3(age*.27,age*.44,0.);
 p+=vec3(noise3(p+5.),noise3(p+2.),noise3(p-4.))*.76;
 float f=noise3(p)*.54+noise3(p*2.3)*.26+noise3(p*5.6)*.14+noise3(p*13.)*.06;
 float d=length(spot*vec3(1.,1.13,1.))+.98*(.5-f);
 float density=(1.-smoothstep(.56,.91,d))*min(1.,(9.-age)*.7);
 density*=1.-gap*(1.-smoothstep(.035,.16,length(cross(spot-line,way))));
 vec3 lightDir=vec3(-.53,.8,.32);
 float shade=noise3(p+lightDir*.55);
 float sun=clamp(.37+.56*dot(spot,lightDir)+1.46*(f-.5)-.63*(shade-.5),0.,1.);
 gl_FragColor=vec4(mix(vec3(.083,.09,.11),vec3(.85,.77,.67),sun),density*.64);
 }`,
  });
}
export const clouds: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>[] = [];
export function bloom(where: T.Vector3, age = 0) {
  const mesh = new T.Mesh(sheets, cloudMaterial());
  mesh.frustumCulled = false;
  mesh.position.copy(where);
  mesh.position.y += 1.1;
  mesh.material.uniforms.age.value = age;
  clouds.push(mesh);
  world.add(mesh);
  play("hiss", 0, where);
}
export function partSmoke(pos: T.Vector3, dir: T.Vector3) {
  for (const m of clouds) {
    const u = m.material.uniforms;
    u.line.value.copy(pos).sub(m.position).divideScalar(m.scale.x);
    u.way.value.copy(dir);
    u.gap.value = 1;
  }
}
export function resetFx() {
  for (const { mesh } of tracers.splice(0)) mesh.removeFromParent();
  flying?.model.removeFromParent();
  flying = undefined;
  for (const m of clouds.splice(0)) {
    m.removeFromParent();
    m.material.dispose();
  }
  for (const m of motes.splice(0)) {
    m.object.removeFromParent();
    if (m.object instanceof T.Sprite) m.object.material.dispose();
  }
  for (const mark of marks.splice(0)) mark.removeFromParent();
  flash.intensity = 0;
  light.visible = false;
}
export function tickEffects(delta: number) {
  tickDust(delta);
  for (let i = tracers.length - 1; i >= 0; i--) {
    const path = tracers[i];
    const t = path.age / 0.047;
    if (t >= 1) {
      path.mesh.removeFromParent();
      tracers.splice(i, 1);
      continue;
    }
    const head = Math.min(1, t + 0.38);
    path.mesh.scale.y = path.travel.length() * (head - t);
    path.mesh.position
      .copy(path.start)
      .addScaledVector(path.travel, (head + t) * 0.5);
    path.age += delta;
  }
  flash.intensity = Math.max(0, flash.intensity - 64 * delta);
  light.visible = flash.intensity > 0;
  for (const m of [...clouds]) {
    const u = m.material.uniforms;
    u.age.value += delta;
    u.gap.value = Math.max(0, u.gap.value - delta * 2.7);
    m.scale.setScalar(3.55 * (1 - Math.exp(-u.age.value * 3)));
    if (u.age.value >= 9) {
      m.removeFromParent();
      m.material.dispose();
      clouds.splice(clouds.indexOf(m), 1);
    }
  }
  if (flying) {
    const f = flying;
    const i = Math.floor(f.step);
    f.step += delta / dt;
    const next = Math.min(Math.floor(f.step), f.path.points.length - 1);
    for (let j = i + 1; j <= next; j++)
      if (f.path.bounces.has(j)) play("bounce", 0, f.path.points[j]);
    f.model.position.copy(f.path.points[next]);
    f.model.rotation.x += delta * 11;
    if (next === f.path.points.length - 1) {
      bloom(f.model.position);
      f.model.removeFromParent();
      const d = f.model.position.distanceTo(ring.position);
      f.land(Math.round(100 * clamp((3.8 - d) / 2.7, 0, 1)));
      flying = undefined;
    }
  }
  for (let i = motes.length - 1; i >= 0; i--) {
    const item = motes[i],
      o = item.object;
    item.life -= delta;
    o.position.addScaledVector(item.v, delta);
    if (o instanceof T.Sprite) {
      o.scale.addScalar(delta * 0.94);
      o.material.opacity = item.life * 0.53;
    } else {
      item.v.y -= delta * 12;
      o.rotation.z += delta * 18;
      const h = elevation(o.position.x, o.position.z, o.position.y) + 0.02;
      if (o.position.y < h && item.kind === "case") {
        if (item.v.y < -1.3) play("case", 0, o.position);
        o.position.y = h;
        item.v.y = Math.abs(item.v.y) * 0.41;
        item.v.multiplyScalar(0.77);
      }
    }
    if (item.life <= 0) {
      o.removeFromParent();
      if (o instanceof T.Sprite) o.material.dispose();
      motes.splice(i, 1);
    }
  }
}
