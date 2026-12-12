import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";

type Triple = [number, number, number];
type Entry = {
  file: string;
  rotation?: Triple;
  offset?: Triple;
  tint?: Triple;
  length?: number;
  hand?: Triple;
  muzzle?: Triple;
  boundsMaterial?: string;
  hide?: string[];
  hands?: string | false;
  held?: string;
  tiles?: Triple;
  idle?: string;
  reload?: string;
  inspect?: string;
};
const slots = [
  "vanguard_rifle",
  "whisper_carbine",
  "longshot_bolt",
  "heavy_sidearm",
  "smoke_canister",
];
const base = "/assets/models/";

export function prepareWorld(root: T.Group) {
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.castShadow = obj.receiveShadow = true;
    if (obj instanceof T.SkinnedMesh) return;
    if (!obj.geometry.boundsTree) computeBoundsTree.call(obj.geometry);
    obj.raycast = acceleratedRaycast;
  });
  return root;
}

// Keep individual rig clocks independent even when slots share a GLB.
function rig(scene: T.Group, animations: T.AnimationClip[], spec: Entry) {
  const mixer = new T.AnimationMixer(scene);
  function action(suffix?: string) {
    if (!suffix) return;
    const clip = animations.find((c) => c.name.endsWith(suffix));
    if (!clip) return;
    const act = mixer.clipAction(clip);
    act.setLoop(T.LoopOnce, 1);
    act.clampWhenFinished = true;
    return act;
  }
  const idle = action(spec.idle),
    reload = action(spec.reload),
    inspect = action(spec.inspect);
  let playing: T.AnimationAction | undefined;
  function pose(loading: number, checking: number) {
    const next =
      loading > 0 && reload ? reload : checking > 0 && inspect ? inspect : idle;
    if (playing === idle && next === idle) return;
    if (next !== playing) {
      playing?.stop();
      playing = next;
      playing?.reset().play();
    }
    if (playing) {
      const phase =
        playing === idle
          ? 0
          : playing === reload
            ? 1 - loading / 1.75
            : 1 - checking / 1.78;
      playing.time =
        T.MathUtils.clamp(phase, 0, 0.9999) * playing.getClip().duration;
      mixer.update(0);
    }
  }
  pose(0, 0);
  return { pose, reload: !!reload, inspect: !!inspect };
}

function measured(root: T.Group, material?: string) {
  root.updateMatrixWorld(true);
  const box = new T.Box3();
  const point = new T.Vector3();
  root.traverseVisible((o) => {
    if (o instanceof T.Mesh && (!material || o.material.name === material)) {
      // Include the posed vertices once, without expanding into hidden children.
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        o.getVertexPosition(i, point);
        box.expandByPoint(point.applyMatrix4(o.matrixWorld));
      }
    }
  });
  if (box.isEmpty() && material) return measured(root);
  const size = box.getSize(new T.Vector3());
  if (!Number.isFinite(size.length()) || size.length() === 0)
    throw Error("Empty or invalid model bounds");
  return box;
}

function build(
  manifest: Record<string, Entry>,
  files: Map<string, GLTF>,
  walls: T.Box3[],
) {
  function instance(key: string) {
    const spec = manifest[key];
    if (!spec) throw Error("Missing model slot " + key);
    const { scene, animations } = files.get(spec.file)!;
    const content = clone(scene) as T.Group;
    const control = rig(content, animations, spec);
    const oriented = new T.Group();
    oriented.add(content);
    const excluded: T.Object3D[] = [];
    content.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (spec.hide?.includes(o.material.name) || spec.hide?.includes(o.name)) {
        // Hands can use a hidden reference mesh as their alignment frame.
        o.visible =
          !!spec.boundsMaterial && o.material.name === spec.boundsMaterial;
        excluded.push(o);
      }
      if (spec.tint) {
        o.material = o.material.clone();
        o.material.color.multiply(new T.Color(...spec.tint));
      }
    });

    const angles = spec.rotation?.map(T.MathUtils.degToRad);
    if (angles) oriented.rotation.set(angles[0], angles[1], angles[2]);
    let box = measured(oriented, spec.boundsMaterial);
    const size = box.getSize(new T.Vector3());
    if (
      !angles &&
      slots.slice(0, 4).includes(key) &&
      Math.max(size.x, size.y) > size.z
    ) {
      if (size.x > size.y) oriented.rotation.y = Math.PI / 2;
      else oriented.rotation.x = -Math.PI / 2;
      box = measured(oriented, spec.boundsMaterial);
    }
    excluded.forEach((o) => o.removeFromParent());
    const group = new T.Group();
    group.name = key;
    group.add(oriented);
    let skinned = false;
    oriented.traverse((o) => {
      if (o instanceof T.SkinnedMesh) skinned = true;
    });
    return { spec, control, box, oriented, group, skinned };
  }
  function handheld(key: string, defaultLength: number) {
    const { spec, control, box, oriented, group, skinned } = instance(key);
    const size = box.getSize(new T.Vector3());
    const scale = (spec.length ?? defaultLength) / Math.max(...size.toArray());
    const anchor = (v: Triple) =>
      new T.Vector3(...v).multiply(size).add(box.min);
    const hand = anchor(spec.hand ?? [0.5, 0.4, 0.75]);
    oriented.position.copy(hand).negate();
    group.scale.setScalar(scale);
    group.position.fromArray(spec.offset ?? [0, 0, 0]);
    const tip = new T.Object3D();
    tip.name = "Muzzle";
    tip.position.copy(anchor(spec.muzzle ?? [0.5, 0.72, 0])).sub(hand);
    group.add(tip);
    return { group, control: { ...control, muzzle: tip }, spec, skinned };
  }
  const equipment = slots.map((key, index) => {
    const { group, control, spec, skinned } = handheld(
      key,
      [0.96, 0.9, 1, 0.21, 0.18][index],
    );
    const model = new T.Group();
    model.add(group);
    const fallback = index < 3 ? "support" : "glove";
    const pair =
      spec.hands ?? (!skinned && manifest[fallback] ? fallback : false);
    if (pair) {
      const hands = handheld(pair, 0.6).group;
      if (index < 3 && !spec.offset) group.position.set(-0.024, -0.038, 0.213);
      hands.position.add(group.position);
      model.add(hands);
    }
    return { model, control };
  });
  const avatars = ["slate", "olive"].map((key) => {
    const { group, box, oriented, spec } = instance(key);
    const center = box.getCenter(new T.Vector3());
    oriented.position.set(-center.x, -box.min.y, -center.z);
    const height = box.max.y - box.min.y;
    if (height <= 0) throw Error("Avatar needs a vertical extent");
    group.scale.setScalar((spec.length ?? 1.82) / height);
    group.position.fromArray(spec.offset ?? [0, 0, 0]);
    const actor = new T.Group();
    actor.add(group);
    if (spec.held) actor.add(handheld(spec.held, 0.86).group);
    return prepareWorld(actor);
  });

  const props = new T.Group();
  function place(key: string, center: T.Vector3, size: T.Vector3, yaw = 0) {
    const { box, oriented, group, spec } = instance(key);
    const tiles = new T.Vector3(...(spec.tiles ?? [1, 1, 1]));
    const dimensions = box.getSize(new T.Vector3());
    if (dimensions.toArray().some((n) => n <= 0))
      throw Error("Flat model for " + key);
    oriented.position.copy(box.getCenter(new T.Vector3())).negate();
    group.scale.copy(size).divide(tiles).divide(dimensions);
    const stack = new T.Group();
    for (let x = 0; x < tiles.x; x++)
      for (let y = 0; y < tiles.y; y++)
        for (let z = 0; z < tiles.z; z++) {
          const piece = stack.children.length ? clone(group) : group;
          piece.position
            .set(x + 0.5, y + 0.5, z + 0.5)
            .divide(tiles)
            .subScalar(0.5)
            .multiply(size);
          stack.add(piece);
        }
    stack.rotation.y = yaw;
    stack.position
      .copy(center)
      .add(new T.Vector3(...(spec.offset ?? [0, 0, 0])));
    props.add(stack);
  }
  // The final 18 collision volumes in the baked courtyard are the cover props.
  walls.slice(-18).forEach((wall, i) => {
    const key = i < 12 ? "crate" : i < 17 ? "drum" : "sedan";
    place(
      key,
      wall.getCenter(new T.Vector3()),
      wall.getSize(new T.Vector3()),
      i < 12 ? ((i % 4) * Math.PI) / 2 : 0,
    );
  });
  place("arch", new T.Vector3(3, 3.28, 8), new T.Vector3(8.6, 6.62, 1.46));
  place("arch", new T.Vector3(-5, 4.45, -10), new T.Vector3(5.77, 4.96, 1.46));
  for (const [x, y, z, width] of [
    [-0.79, 0, 9.04, 1.43],
    [6.76, 0, 9.32, 1.54],
    [6.87, 0, 11.32, 0.96],
    [9.01, 0, 3.26, 1.58],
    [-1.79, 0, -1, 1.5],
    [-4.18, 0, -2, 1.15],
    [6.53, 0, 14.22, 1.38],
    [-5.8, 0, -3.3, 0.97],
    [-7.8, 2, -11.33, 1.49],
    [-2.54, 2, -11.2, 1.16],
    [1.2, 2, -13.92, 1.6],
    [-12, 3.4, -1.95, 1.52],
  ])
    place(
      "rubble",
      new T.Vector3(x, y + 0.024, z),
      new T.Vector3(width, 0.14, width * 0.76),
      x,
    );
  prepareWorld(props);
  return { equipment, avatars, props };
}

function release(roots: T.Object3D[]) {
  const resources = new Set<
    T.Material | T.Texture | T.BufferGeometry | T.Skeleton
  >();
  for (const root of roots)
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      if (obj instanceof T.SkinnedMesh) resources.add(obj.skeleton);
      resources.add(obj.geometry);
      resources.add(obj.material);
      for (const v of Object.values(obj.material))
        if (v instanceof T.Texture) resources.add(v);
    });
  resources.forEach((r) => r.dispose());
}

export async function loadModels(walls: T.Box3[]) {
  const response = await fetch(base + "manifest.json", { cache: "no-store" });
  if (!response.ok) throw Error("Could not read model manifest");
  const manifest: Record<string, Entry> = await response.json();
  for (const [key, spec] of Object.entries(manifest)) {
    if (
      typeof spec.file !== "string" ||
      !spec.file.endsWith(".glb") ||
      spec.file.includes("..")
    )
      throw Error("Invalid model file for " + key);
    for (const triple of [
      spec.rotation,
      spec.tint,
      spec.offset,
      spec.hand,
      spec.muzzle,
      spec.tiles,
    ]) {
      if (
        triple !== undefined &&
        (!Array.isArray(triple) ||
          triple.length !== 3 ||
          !triple.every(Number.isFinite))
      )
        throw Error("Invalid vector for " + key);
    }
    if (
      spec.tiles?.some((n) => !Number.isInteger(n) || n < 1 || n > 4) ||
      !(Number.isFinite(spec.length ?? 1) && (spec.length ?? 1) > 0)
    )
      throw Error("Invalid model size for " + key);
  }
  const manager = new T.LoadingManager();
  let missing = "";
  manager.onError = (url) => {
    missing = url;
  };
  const draco = new DRACOLoader().setDecoderPath("/draco/");
  const loader = new GLTFLoader(manager)
    .setDRACOLoader(draco)
    .setMeshoptDecoder(MeshoptDecoder);
  const files = new Map<string, GLTF>();
  const roots: T.Group[] = [];
  const dispose = () => release(roots);
  try {
    const names = new Set(Object.values(manifest).map((s) => s.file));
    const results = await Promise.allSettled(
      Array.from(names, async (name) => {
        const url = base + "external/" + name;
        const response = await fetch(url, { cache: "no-cache" });
        if (!response.ok) throw Error("Missing " + name);
        const gltf = await loader.parseAsync(
          await response.arrayBuffer(),
          url.slice(0, url.lastIndexOf("/") + 1),
        );
        roots.push(gltf.scene);
        files.set(name, gltf);
        gltf.scene.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          const geometry = o.geometry as T.BufferGeometry;
          if (!geometry.attributes.normal) geometry.computeVertexNormals();
          const normals = geometry.attributes.normal;
          const v = new T.Vector3();
          for (let i = 0; i < normals.count; i++) {
            const length = v.fromBufferAttribute(normals, i).lengthSq();
            if (!Number.isFinite(length) || length < 0.001)
              throw Error("Invalid normals in " + name);
          }
          if (o.material.map) o.material.map.anisotropy = 4;
        });
      }),
    );
    for (const result of results)
      if (result.status === "rejected") throw result.reason;
    if (missing) throw Error("Missing model dependency " + missing);
    const pack = build(manifest, files, walls);
    roots.push(
      ...pack.avatars,
      ...pack.equipment.map((e) => e.model),
      pack.props,
    );
    return { ...pack, dispose };
  } catch (error) {
    dispose();
    throw error;
  } finally {
    draco.dispose();
  }
}
