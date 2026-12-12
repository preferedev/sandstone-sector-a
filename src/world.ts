import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
export const V = T.Vector3;
export const clamp = T.MathUtils.clamp;
export const models = [
  "vanguard_rifle",
  "whisper_carbine",
  "longshot_bolt",
  "heavy_sidearm",
  "smoke_canister",
];
export const sites = [
  ["Mid Crate", 1.35, 1],
  ["Underpass Cross", -9.96, -2.2],
  ["Long Cross", 5.14, -4.3],
] as const;

export function elevation(x: number, z: number, current = 0) {
  const n = -z;
  if (x < -8) {
    if (n >= -16 && n < -8) return (1 + Math.floor((n + 16) / 0.471)) * 0.2;
    if (n >= -8 && n <= 8 && current > 2.65) return 3.4;
    if (x < -10 && n > 8 && n < 16) return (16 - n) * 0.425;
  }
  if (Math.abs(x) <= 10 && n >= 10) return 2;
  if (x >= 4 && x <= 10 && n >= 2 && n <= 10) return (n - 2) / 4;
  if (x > 10 && n >= -7 && n < 2) return -0.72 * clamp((n + 7) / 3, 0, 1);
  return 0;
}
export function place(x: number, n: number, height = 0) {
  return new V(x, elevation(x, -n, height), -n);
}
export const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.autoClear = false;
document.body.prepend(renderer.domElement);
export const camera = new T.PerspectiveCamera(68, 1, 0.04, 155);
export const first = new T.PerspectiveCamera(57, 1, 0.015, 4);
export const world = new T.Scene();
export const view = new T.Scene();
export const arms = new T.Group();
view.add(arms);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  for (const cam of [camera, first]) {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
}
resize();
window.addEventListener("resize", resize);
export const sun = new T.DirectionalLight(0xffe2b8, 3.82);
sun.position.set(-23.1, 30, -13.8);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, {
  left: -28,
  right: 28,
  bottom: -28,
  top: 28,
  near: 0.4,
  far: 86,
});
sun.shadow.normalBias = 0.024;
sun.shadow.bias = -0.00012;
sun.shadow.radius = 1.52;
world.add(sun, new T.HemisphereLight(0xc1dbff, 0xf2b681, 0.86));
world.fog = new T.FogExp2(0xf1d3ac, 0.0102);
const key = new T.DirectionalLight(0xffebcf, 2.5);
key.position.set(-2, 4, 1);
view.add(key, new T.HemisphereLight(0xdde8ff, 0xffcc99, 1.14));
export const flash = new T.PointLight(0xffaa52, 0, 2);
view.add(flash);
export const avatars: T.Group[] = [];
export const equipment: T.Group[] = [];
export const walls: T.Box3[] = [];
export let arena: T.Group;

export async function load(update: (v: number) => void) {
  T.Cache.enabled = true;
  const draco = new DRACOLoader().setDecoderPath("/draco/");
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const paths = [
    "sector_a_arena",
    "avatar_slate",
    "avatar_olive",
    ...models.map((m) => m + "_vm"),
  ];
  let done = 0;
  const [scenes, sky, lightmap, boxes] = await Promise.all([
    Promise.all(
      paths.map(async (name) => {
        const model = await loader.loadAsync("/assets/models/" + name + ".glb");
        update(++done / 10);
        return model.scene;
      }),
    ),
    new RGBELoader().loadAsync("/assets/textures/goegap_sky.hdr"),
    new T.TextureLoader().loadAsync("/assets/textures/sector_a_lightmap.webp"),
    fetch("/assets/models/collision.json").then(
      (r) => r.json() as Promise<number[][]>,
    ),
  ]);
  draco.dispose();
  for (const [x, n, h, width, depth, height] of boxes) {
    walls.push(
      new T.Box3().setFromCenterAndSize(
        new V(x, h, -n),
        new V(width, height, depth),
      ),
    );
  }
  sky.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(sky);
  pmrem.dispose();
  world.background = sky;
  world.backgroundIntensity = 0.56;
  world.environment = view.environment = env.texture;
  world.environmentIntensity = 0.38;
  view.environmentIntensity = 0.68;
  lightmap.flipY = false;
  lightmap.channel = 1;
  lightmap.anisotropy = 4;
  arena = scenes[0];
  avatars.push(...scenes.slice(1, 3));
  equipment.push(...scenes.slice(3));
  arms.add(...equipment);
  world.add(arena);
  const textures = new Map<string, T.Texture>();
  for (const scene of scenes) {
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const mat = obj.material as T.MeshStandardMaterial;
      for (const key of [
        "map",
        "normalMap",
        "metalnessMap",
        "roughnessMap",
      ] as const) {
        const tex = mat[key];
        if (!tex) continue;
        tex.anisotropy = 4;
        const url = tex.image.src;
        if (!textures.has(url)) textures.set(url, tex);
        mat[key] = textures.get(url)!;
      }
      if (scene === arena) {
        if (obj.geometry.attributes.uv1) {
          obj.material = mat.clone();
          obj.material.lightMap = lightmap;
          obj.material.lightMapIntensity = 2.05;
        }
        if (["leaf", "date"].includes(mat.name)) mat.side = T.DoubleSide;
        computeBoundsTree.call(obj.geometry);
        obj.raycast = acceleratedRaycast;
      }
      obj.receiveShadow = obj.castShadow =
        scene === arena || avatars.includes(scene);
    });
  }
  arena.updateMatrixWorld();
  update(0.94);
  await renderer.compileAsync(world, camera);
  await renderer.compileAsync(view, first);
  update(1);
}

const raycast = new T.Raycaster();
raycast.firstHitOnly = true;
export function surface(from: T.Vector3, dir: T.Vector3, range = 120) {
  raycast.set(from, dir);
  raycast.far = range;
  return raycast.intersectObject(arena, true)[0];
}
export function canMove(p: T.Vector3, height: number, r = 0.31) {
  if (Math.abs(p.x) > 15.38 || Math.abs(p.z) > 19.4) return false;
  return !walls.some(
    ({ min, max }) =>
      p.x > min.x - r &&
      p.x < max.x + r &&
      p.z > min.z - r &&
      p.z < max.z + r &&
      p.y + height > min.y + 0.01 &&
      p.y + 0.22 < max.y,
  );
}
export function draw(showHands: boolean) {
  renderer.clear();
  renderer.render(world, camera);
  if (showHands) {
    renderer.clearDepth();
    renderer.render(view, first);
  }
}
