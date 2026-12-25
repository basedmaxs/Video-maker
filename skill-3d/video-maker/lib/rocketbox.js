// lib/clips.ts
import { AnimationClip, Matrix4, PropertyBinding, Quaternion, Vector3 } from "three";
import { MeshoptDecoder as MeshoptDecoder2 } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader as GLTFLoader2 } from "three/addons/loaders/GLTFLoader.js";

// lib/avatar.ts
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

// lib/dispose.ts
var SharedResources = class _SharedResources {
  geometries = /* @__PURE__ */ new Set();
  materials = /* @__PURE__ */ new Set();
  textures = /* @__PURE__ */ new Set();
  users = 0;
  freed = false;
  static collect(root) {
    const res = new _SharedResources();
    root.traverse((object) => {
      const { geometry, material } = object;
      if (geometry?.isBufferGeometry) res.geometries.add(geometry);
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        res.materials.add(m);
        for (const texture of texturesOf(m)) res.textures.add(texture);
      }
    });
    return res;
  }
  /** Counts one more handle that uses these resources. */
  retain() {
    if (this.freed) throw new Error("rocketbox-threejs: these avatar resources were already disposed");
    this.users += 1;
    return this;
  }
  /** Lets go of one handle; frees everything when it was the last. */
  release() {
    if (this.freed || this.users === 0) return;
    this.users -= 1;
    if (this.users > 0) return;
    this.freed = true;
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) {
      t.dispose();
      closeBitmap(t);
    }
  }
  get disposed() {
    return this.freed;
  }
};
function closeBitmap(texture) {
  const data = texture.source?.data ?? texture.image;
  if (data && typeof data.close === "function") data.close();
}
function texturesOf(material) {
  const found = [];
  const visit = (value) => {
    if (value && typeof value === "object" && value.isTexture) found.push(value);
  };
  for (const value of Object.values(material)) visit(value);
  const uniforms = material.uniforms;
  if (uniforms) for (const u of Object.values(uniforms)) visit(u?.value);
  return found;
}

// lib/names.ts
function boneKey(name) {
  const bare = name.replace(/^.*[|:]/, "");
  return bare.trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

// lib/asset-url.ts
function joinAssetUrl(base, file) {
  const suffix = base.search(/[?#]/);
  const path = suffix < 0 ? base : base.slice(0, suffix);
  const separator = path === "" || path.endsWith("/") ? "" : "/";
  return path + separator + file + base.slice(path.length);
}

// lib/avatar.ts
var HAIR_DEFAULTS = { alphaTest: 0.02, renderOrder: 1 };
function applyHair(scene, hair) {
  const { alphaTest, renderOrder } = { ...HAIR_DEFAULTS, ...hair };
  scene.traverse((object) => {
    const mesh = object;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const blended = materials.filter((m) => m.transparent);
    if (!blended.length) return;
    mesh.renderOrder = renderOrder;
    for (const material of blended) {
      if (material.alphaTest === alphaTest) continue;
      material.alphaTest = alphaTest;
      material.needsUpdate = true;
    }
  });
}
var LEVELS = ["high", "mid", "low", "full"];
function avatarUrl(ref) {
  if (!ref.id) throw new Error("rocketbox-threejs: avatar id must not be empty");
  const lod = ref.lod ?? "mid";
  if (!LEVELS.includes(lod)) {
    throw new Error(`rocketbox-threejs: unknown level ${JSON.stringify(lod)}; expected ${LEVELS.join(", ")}`);
  }
  const file = `${encodeURIComponent(ref.id)}.${lod}.glb`;
  return joinAssetUrl(ref.baseUrl ?? "", file);
}
var sharedLoader;
function defaultAvatarLoader() {
  sharedLoader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return sharedLoader;
}
function loadFailure(url, cause) {
  const message = cause instanceof Error ? cause.message : String(cause);
  let hint = "";
  if (/setMeshoptDecoder|meshopt decoder/i.test(message)) {
    hint = " The loader has no meshopt decoder: call loader.setMeshoptDecoder(MeshoptDecoder) on it, or leave the loader out to use the default one.";
  } else if (/responded with \d{3}\b/.test(message)) {
    hint = " Check the path: the server answered with an error, not a glTF file.";
  } else if (cause instanceof SyntaxError || /unexpected token|not valid JSON|<!doctype|<html/i.test(message)) {
    hint = " Check the path: the response may be HTML, not a glTF file.";
  }
  return new Error(`rocketbox-threejs: could not load ${url}.${hint}`, { cause });
}
async function loadAvatar(source, options = {}) {
  const url = typeof source === "string" ? source : avatarUrl(source);
  if (!url) throw new Error("rocketbox-threejs: avatar URL must not be empty");
  const loader = options.loader ?? defaultAvatarLoader();
  let gltf;
  try {
    gltf = await loader.loadAsync(url, options.onProgress);
  } catch (cause) {
    throw loadFailure(url, cause);
  }
  let hasMesh = false;
  gltf.scene?.traverse((object) => {
    if (object.isMesh) hasMesh = true;
  });
  if (!hasMesh) {
    throw new Error(
      `rocketbox-threejs: ${url} contains no meshes, so it is not an avatar file. Check the path: it may be a clip set.`
    );
  }
  return avatarFromGltf(gltf, options);
}
function cloneScene(source) {
  const clone = cloneSkinned(source);
  const sourceMeshes = [];
  const clonedMeshes = [];
  source.traverse((o) => {
    if (o.isSkinnedMesh) sourceMeshes.push(o);
  });
  clone.traverse((o) => {
    if (o.isSkinnedMesh) clonedMeshes.push(o);
  });
  if (sourceMeshes.length !== clonedMeshes.length) return clone;
  const shared = /* @__PURE__ */ new Map();
  sourceMeshes.forEach((sourceMesh, i) => {
    const mesh = clonedMeshes[i];
    if (!mesh) return;
    const skeleton = shared.get(sourceMesh.skeleton);
    if (skeleton) mesh.bind(skeleton, mesh.bindMatrix);
    else shared.set(sourceMesh.skeleton, mesh.skeleton);
  });
  return clone;
}
var owners = /* @__PURE__ */ new WeakMap();
var sceneHandles = /* @__PURE__ */ new WeakMap();
function avatarFromGltf(gltf, options = {}) {
  const { scene } = gltf;
  if (options.castShadow !== void 0 || options.receiveShadow !== void 0) {
    scene.traverse((object) => {
      if (!object.isMesh) return;
      if (options.castShadow !== void 0) object.castShadow = options.castShadow;
      if (options.receiveShadow !== void 0) object.receiveShadow = options.receiveShadow;
    });
  }
  if (options.hair !== false) applyHair(scene, options.hair ?? {});
  let resources = owners.get(scene);
  if (!resources || resources.disposed) {
    resources = SharedResources.collect(scene);
    owners.set(scene, resources);
  }
  return createAvatar(scene, gltf.animations ?? [], resources.retain());
}
var Avatar = class {
  /** The avatar's root object. */
  scene;
  /** The body's skeleton (the first skinned mesh's); null when the file has no skin. */
  skeleton;
  /**
   * Every skinned mesh, all on one set of bones: one per material, usually
   * the body (no face shapes), the head and the hair/eyelashes. Profession
   * avatars add their equipment; Female_Adult_16 has a single material.
   */
  skinnedMeshes;
  /** Face shapes by name. One shape can live on several meshes (head, hair/eyelashes); `setMorph` sets them all. */
  morphs;
  /** Clips stored in the file itself, if any. */
  animations;
  bones = /* @__PURE__ */ new Map();
  resources;
  released = false;
  /** Not for use: create avatars with `loadAvatar`, `avatarFromGltf` or `clone`. */
  constructor(scene, animations) {
    const resources = handoff;
    if (!resources) throw new Error("rocketbox-threejs: create avatars with loadAvatar, avatarFromGltf or clone");
    handoff = null;
    this.scene = scene;
    this.animations = animations;
    this.resources = resources;
    const skinned = [];
    const morphs = /* @__PURE__ */ new Map();
    scene.traverse((object) => {
      if (object.isBone) {
        const key = boneKey(object.name);
        if (!this.bones.has(key)) this.bones.set(key, object);
      }
      if (object.isSkinnedMesh) skinned.push(object);
      const mesh = object;
      if (mesh.isMesh && mesh.morphTargetDictionary) {
        for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
          let list = morphs.get(name);
          if (!list) morphs.set(name, list = []);
          list.push({ mesh, index });
        }
      }
    });
    this.skinnedMeshes = skinned;
    this.skeleton = skinned[0]?.skeleton ?? null;
    this.morphs = morphs;
    sceneHandles.set(scene, (sceneHandles.get(scene) ?? 0) + 1);
  }
  /**
   * The bone of that name; spaces and underscores count alike ("Bip01 Head" =
   * "Bip01_Head"). Undefined when the rig has no such bone: some rigs lack the
   * face bones (Female_Adult_16 has 53 bones, Police_Female_01 and
   * Police_Male_02 64, without `Bip01 MNose`).
   *
   * `getBone('Bip01')` is undefined too: in the converted files `Bip01` is the
   * root node, a plain `Object3D`, not a bone. Get it with
   * `avatar.scene.getObjectByName('Bip01')`.
   */
  getBone(name) {
    return this.bones.get(boneKey(name));
  }
  /** Sets a face shape on every mesh that has it. Returns false when no mesh has it. */
  setMorph(name, weight) {
    const bindings = this.morphs.get(name);
    if (!bindings || this.released) return false;
    for (const { mesh, index } of bindings) {
      const influences = mesh.morphTargetInfluences;
      if (influences) influences[index] = weight;
    }
    return true;
  }
  /** A face shape's weight (from the first mesh that has it), or undefined. */
  getMorph(name) {
    const first = this.morphs.get(name)?.[0];
    return first ? first.mesh.morphTargetInfluences?.[first.index] : void 0;
  }
  /** Sets every face shape back to 0. */
  resetMorphs() {
    for (const name of this.morphs.keys()) this.setMorph(name, 0);
  }
  /**
   * A second copy of this avatar with its own bones and face weights
   * (SkeletonUtils.clone). Geometry, materials and textures are shared; they
   * are freed when the last copy is disposed.
   */
  clone() {
    if (this.released) throw new Error("rocketbox-threejs: cannot clone a disposed avatar");
    return createAvatar(cloneScene(this.scene), this.animations, this.resources.retain());
  }
  /**
   * Removes the avatar from its parent and frees its skeleton textures. Its
   * geometries, materials and textures are freed too, unless a clone still
   * uses them. When another handle shares this scene, the scene stays in
   * place with its skeletons until that handle is disposed too. Safe to
   * call twice.
   */
  dispose() {
    if (this.released) return;
    this.released = true;
    const handles = (sceneHandles.get(this.scene) ?? 1) - 1;
    sceneHandles.set(this.scene, handles);
    if (handles === 0) {
      this.scene.removeFromParent();
      const skeletons = /* @__PURE__ */ new Set();
      for (const mesh of this.skinnedMeshes) skeletons.add(mesh.skeleton);
      for (const skeleton of skeletons) skeleton.dispose();
    }
    this.resources.release();
  }
  get disposed() {
    return this.released;
  }
};
var handoff = null;
var AvatarHandle = class extends Avatar {
  constructor(scene, animations) {
    super(scene, animations);
  }
};
function createAvatar(scene, animations, resources) {
  handoff = resources;
  try {
    return new AvatarHandle(scene, animations);
  } finally {
    handoff = null;
  }
}

// lib/avatar-target.ts
function isObject3D(target) {
  return target.isObject3D === true;
}
function avatarScene(target) {
  return isObject3D(target) ? target : target.scene;
}

// lib/tracks.ts
function isGltfCubicSpline(track) {
  return track.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline === true;
}
function copyTrack(track, name, values = track.values) {
  const Track = track.constructor;
  const copy = new Track(name, track.times, values, track.getInterpolation());
  copy.createInterpolant = track.createInterpolant;
  return copy;
}

// lib/clips.ts
var PELVIS = boneKey("Bip01 Pelvis");
var FOOT = boneKey("Bip01 L Foot");
var TOE = boneKey("Bip01 L Toe0");
function clipSetUrl(skeleton, baseUrl = "./animations/") {
  return joinAssetUrl(baseUrl, `rocketbox-anims-${skeleton}.glb`);
}
function userDataOf(clip) {
  return clip.userData ?? {};
}
function clipInfo(clip) {
  const data = userDataOf(clip);
  if (typeof data.category !== "string") return null;
  return {
    category: data.category,
    loop: data.loop !== false,
    rootMotion: data.rootMotion === "xy" || data.rootMotion === "xyz" ? data.rootMotion : "none",
    speed: typeof data.speed === "number" ? data.speed : null,
    source: typeof data.source === "string" ? data.source : ""
  };
}
var UP = new Vector3(0, 1, 0);
function measure(pelvisRotation, footInPelvis, toeInPelvis) {
  const up = UP.clone().applyQuaternion(pelvisRotation.clone().invert());
  return { legLength: footInPelvis.length(), hipHeight: -toeInPelvis.dot(up) };
}
function restMeasures(target) {
  const root = avatarScene(target);
  let found = null;
  root.traverse((object) => {
    if (found) return;
    const skeleton = object.isSkinnedMesh ? object.skeleton : null;
    if (!skeleton) return;
    const inverse = (key) => skeleton.boneInverses[skeleton.bones.findIndex((b) => boneKey(b.name) === key)];
    const pelvis = inverse(PELVIS);
    const foot = inverse(FOOT);
    const toe = inverse(TOE);
    if (!pelvis || !foot || !toe) return;
    const inPelvis = (bone) => new Vector3().setFromMatrixPosition(new Matrix4().copy(pelvis).multiply(new Matrix4().copy(bone).invert()));
    const rotation = new Quaternion();
    new Matrix4().copy(pelvis).invert().decompose(new Vector3(), rotation, new Vector3());
    found = measure(rotation, inPelvis(foot), inPelvis(toe));
  });
  return found;
}
function nodeMeasures(root) {
  const nodes = /* @__PURE__ */ new Map();
  root.traverse((o) => {
    const key = boneKey(o.name);
    if (!nodes.has(key)) nodes.set(key, o);
  });
  const pelvis = nodes.get(PELVIS);
  const foot = nodes.get(FOOT);
  const toe = nodes.get(TOE);
  if (!pelvis || !foot || !toe) return null;
  root.updateWorldMatrix(true, true);
  const inPelvis = (o) => pelvis.worldToLocal(o.getWorldPosition(new Vector3()));
  return measure(pelvis.getWorldQuaternion(new Quaternion()), inPelvis(foot), inPelvis(toe));
}
var CLIP_RIG_LEG_LENGTHS = { female: 0.8344, male: 0.8023 };
function clipSkeletonFor(avatar) {
  const legs = restMeasures(avatar)?.legLength;
  if (!legs) return null;
  for (const skeleton of ["female", "male"]) {
    if (Math.abs(legs / CLIP_RIG_LEG_LENGTHS[skeleton] - 1) < 5e-3) return skeleton;
  }
  return null;
}
function scaleRootMotion(clip, scale) {
  if (Math.abs(scale - 1) < 1e-6) return clip;
  const tracks = clip.tracks.map((track) => {
    const parsed = PropertyBinding.parseTrackName(track.name);
    if (parsed.propertyName !== "position" || boneKey(parsed.nodeName) !== PELVIS) return track;
    return copyTrack(
      track,
      track.name,
      track.values.map((v) => v * scale)
    );
  });
  const copy = new AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
  const data = { ...userDataOf(clip) };
  if (typeof data["speed"] === "number") data["speed"] *= scale;
  copy.userData = data;
  return copy;
}
var ClipSet = class {
  /** `female` or `male`, as the build wrote it (null for a file from elsewhere). */
  skeleton;
  /** Rest pelvis height of the rig the clips were transferred onto, in metres. */
  restPelvisHeight;
  /** That rig's rest measures (see `restMeasures`); null when the file has no such bones. */
  rest;
  /** The clips by name (`idle`, `walk`, `sit_down_chair`, …). */
  clips;
  fitted = /* @__PURE__ */ new Map();
  constructor(clips, restPelvisHeight, rest, skeleton = null) {
    this.clips = new Map(clips.map((c) => [c.name, c]));
    this.restPelvisHeight = restPelvisHeight;
    this.rest = rest;
    this.skeleton = skeleton;
  }
  /** Clip names in file order. */
  get names() {
    return [...this.clips.keys()];
  }
  /** A clip as stored, or undefined. */
  get(name) {
    return this.clips.get(name);
  }
  /** The info stored with a clip, or null. */
  info(name) {
    const clip = this.clips.get(name);
    return clip ? clipInfo(clip) : null;
  }
  /**
   * How much the pelvis track must be scaled for this avatar: its hip height
   * (pelvis above the toes) over the clips' rig's, so the feet meet the
   * ground as they did on the rig. 1 when either is unknown.
   */
  scaleFor(avatar) {
    const hips = restMeasures(avatar)?.hipHeight;
    const own = this.rest?.hipHeight;
    if (!hips || !own) return 1;
    const scale = hips / own;
    return Math.abs(scale - 1) < 5e-3 ? 1 : scale;
  }
  /**
   * The clip fitted to an avatar: the pelvis translation scaled to its body
   * (see `scaleFor`), so a child's hips are not lifted to an adult's height.
   * Cached per clip and scale, so `AvatarAnimator`'s own cache keeps working.
   */
  clipFor(name, avatar) {
    const clip = this.clips.get(name);
    if (!clip) return void 0;
    const scale = this.scaleFor(avatar);
    if (scale === 1) return clip;
    const key = `${name}@${scale.toFixed(4)}`;
    let fitted = this.fitted.get(key);
    if (!fitted) this.fitted.set(key, fitted = scaleRootMotion(clip, scale));
    return fitted;
  }
};
function restoreClipExtras(gltf) {
  const stored = gltf.parser?.json?.animations;
  if (!stored) return;
  const nameAt = (index) => stored[index]?.name ?? `animation_${index}`;
  gltf.animations.forEach((clip, place) => {
    const index = nameAt(place) === clip.name ? place : stored.findIndex((_, i) => nameAt(i) === clip.name);
    const extras = stored[index]?.extras;
    if (!extras || typeof extras !== "object" || clipInfo(clip)) return;
    clip.userData = { ...extras, ...userDataOf(clip) };
  });
}
function clipSetFromGltf(gltf) {
  restoreClipExtras(gltf);
  const extras = gltf.scene.userData.rocketbox;
  let height = typeof extras?.restPelvisHeight === "number" ? extras.restPelvisHeight : null;
  if (height === null) {
    let pelvis;
    gltf.scene.traverse((o) => {
      if (!pelvis && boneKey(o.name) === PELVIS) pelvis = o;
    });
    height = pelvis ? pelvis.position.y : 0;
  }
  const skeleton = extras?.skeleton === "female" || extras?.skeleton === "male" ? extras.skeleton : null;
  return new ClipSet(gltf.animations, height, nodeMeasures(gltf.scene), skeleton);
}
var sharedLoader2;
var clipSets = /* @__PURE__ */ new WeakMap();
function clearClipSetCache(url, options = {}) {
  const loader = options.loader ?? sharedLoader2;
  if (loader) clipSets.get(loader)?.delete(url);
}
async function loadClipSet(url, options = {}) {
  if (!url) throw new Error("rocketbox-threejs: clip set URL must not be empty");
  const loader = options.loader ?? (sharedLoader2 ??= new GLTFLoader2().setMeshoptDecoder(MeshoptDecoder2));
  let cache = clipSets.get(loader);
  if (!cache) clipSets.set(loader, cache = /* @__PURE__ */ new Map());
  const existing = cache.get(url);
  if (existing) return existing;
  const pending = parseClipSet(url, loader);
  cache.set(url, pending);
  try {
    return await pending;
  } catch (cause) {
    if (cache.get(url) === pending) cache.delete(url);
    throw cause;
  }
}
async function parseClipSet(url, loader) {
  let gltf;
  try {
    gltf = await loader.loadAsync(url);
  } catch (cause) {
    throw loadFailure(url, cause);
  }
  if (!gltf.animations?.length) {
    throw new Error(
      `rocketbox-threejs: ${url} contains no clips, so it is not a clip set. Check the path: it may be an avatar file.`
    );
  }
  return clipSetFromGltf(gltf);
}

// lib/animator.ts
import {
  AnimationClip as AnimationClip2,
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  PropertyBinding as PropertyBinding2,
  Quaternion as Quaternion3,
  Vector3 as Vector33
} from "three";

// lib/skin-bounds.ts
import {
  Matrix4 as Matrix42,
  Quaternion as Quaternion2,
  Sphere,
  Vector3 as Vector32
} from "three";
var MARGIN = 1.05;
var reaches = /* @__PURE__ */ new WeakMap();
var point = new Vector32();
var local = new Vector32();
var scratch = new Matrix42();
var conjugate = new Quaternion2();
function pathTo(root, object) {
  const path = [];
  for (let node = object; node !== root; node = node.parent) {
    if (!node) return null;
    path.push(node);
  }
  return path;
}
function pathScale(path) {
  let product = 1;
  let largest = 0;
  for (let i = path.length - 1; i >= 0; i--) {
    const s = path[i]?.scale;
    if (s) product *= Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
    largest = Math.max(largest, product);
  }
  return largest || 1;
}
function usableReach(reach, mesh) {
  return Number.isFinite(reach) && (reach > 0 || !mesh.geometry.getAttribute("position")?.count);
}
function collapsedScale(node) {
  const { x, y, z } = node.scale;
  return !x || !y || !z || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z);
}
function measureReach(mesh, root, anchor) {
  const { skeleton, geometry } = mesh;
  const position = geometry.getAttribute("position");
  const skinIndex = geometry.getAttribute("skinIndex");
  const skinWeight = geometry.getAttribute("skinWeight");
  const relative = /* @__PURE__ */ new Map();
  const relativeMatrix = (node) => {
    let matrix = relative.get(node);
    if (matrix) return matrix;
    const path = [];
    for (let n = node; n && n !== root; n = n.parent) path.push(n);
    matrix = new Matrix42();
    for (let i = path.length - 1; i >= 0; i--) {
      const step = path[i];
      if (step) matrix.multiply(step.matrix);
    }
    relative.set(node, matrix);
    return matrix;
  };
  const place = (node, target) => target.setFromMatrixPosition(relativeMatrix(node));
  const above = /* @__PURE__ */ new Map();
  const anchorPlace = place(anchor, new Vector32());
  let walked = 0;
  const from = anchorPlace.clone();
  const to = new Vector32();
  for (let node = anchor; node; node = node.parent) {
    place(node, to);
    walked += from.distanceTo(to);
    above.set(node, walked);
    from.copy(to);
    if (node === root) break;
  }
  const chains = [];
  const binds = [];
  const scales = [];
  skeleton.bones.forEach((bone, index) => {
    let chain = 0;
    let node = bone;
    place(bone, from);
    while (node && !above.has(node)) {
      node = node.parent;
      if (!node) break;
      place(node, to);
      chain += from.distanceTo(to);
      from.copy(to);
    }
    chain = node ? chain + (above.get(node) ?? 0) : place(bone, from).distanceTo(anchorPlace);
    chains.push(chain);
    const inverse = skeleton.boneInverses[index];
    if (!inverse) {
      binds.push(new Vector32());
      scales.push(1);
      return;
    }
    binds.push(new Vector32().setFromMatrixPosition(scratch.copy(inverse).invert()));
    scales.push(scratch.multiplyMatrices(relativeMatrix(bone), inverse).getMaxScaleOnAxis());
  });
  let reach = 0;
  if (!position || !skinIndex || !skinWeight) return Math.max(0, ...chains);
  for (let i = 0; i < position.count; i++) {
    local.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
    for (let k = 0; k < skinIndex.itemSize; k++) {
      if (skinWeight.getComponent(i, k) <= 0) continue;
      const bone = skinIndex.getComponent(i, k);
      const bind = binds[bone];
      if (!bind) continue;
      const distance = (chains[bone] ?? 0) + local.distanceTo(bind) * (scales[bone] ?? 1);
      if (distance > reach) reach = distance;
    }
  }
  return reach;
}
var BodyBounds = class {
  /**
   * @param root the avatar's root; local matrices below it must be up to date
   * @param anchor the bone the spheres follow: the pelvis
   */
  constructor(root, anchor) {
    this.root = root;
    this.anchor = anchor;
    this.anchorPath = pathTo(root, anchor) ?? [];
    root.traverse((object) => {
      const mesh = object;
      if (!mesh.isSkinnedMesh || mesh.bindMode !== "attached") return;
      const path = pathTo(root, mesh);
      if (!path) return;
      let known = reaches.get(mesh.geometry);
      if (!known) reaches.set(mesh.geometry, known = /* @__PURE__ */ new Map());
      const key = `${anchor.name}/${mesh.skeleton.bones.length}`;
      let reach = known.get(key);
      let pending = null;
      if (reach === void 0) {
        reach = this.collapsed() ? NaN : measureReach(mesh, root, anchor) * MARGIN / pathScale(this.anchorPath);
        if (usableReach(reach, mesh)) known.set(key, reach);
        else {
          reach = Infinity;
          pending = key;
        }
      }
      this.tracked.push({ mesh, sphere: new Sphere(), reach, key: pending, chain: path.reverse() });
    });
    this.update();
  }
  root;
  anchor;
  /** The nodes from the anchor up to below the root. */
  anchorPath;
  tracked = [];
  /** Whether a scale between the root and the anchor collapses the measure. */
  collapsed() {
    return this.anchorPath.some(collapsedScale);
  }
  /** Measures the reaches that could not be measured when this was made, once the scale allows it. */
  measurePending() {
    let pending = false;
    for (const tracked of this.tracked) {
      if (tracked.key === null) continue;
      const known = reaches.get(tracked.mesh.geometry)?.get(tracked.key);
      if (known === void 0) pending = true;
      else {
        tracked.reach = known;
        tracked.key = null;
      }
    }
    if (!pending || this.collapsed()) return;
    this.root.updateWorldMatrix(true, true);
    for (const tracked of this.tracked) {
      if (tracked.key === null) continue;
      const reach = measureReach(tracked.mesh, this.root, this.anchor) * MARGIN / pathScale(this.anchorPath);
      if (!usableReach(reach, tracked.mesh)) continue;
      let known = reaches.get(tracked.mesh.geometry);
      if (!known) reaches.set(tracked.mesh.geometry, known = /* @__PURE__ */ new Map());
      known.set(tracked.key, reach);
      tracked.reach = reach;
      tracked.key = null;
    }
  }
  /** Moves every sphere to where the anchor bone is now. Reads positions, rotations and scales, not matrices. */
  update() {
    if (this.tracked.some(({ key }) => key !== null)) this.measurePending();
    point.set(0, 0, 0);
    for (const node of this.anchorPath) point.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
    const stretch = pathScale(this.anchorPath);
    for (const { mesh, sphere, reach, chain } of this.tracked) {
      local.copy(point);
      let scale = 1;
      for (const node of chain) {
        const s = node.scale;
        local.sub(node.position).applyQuaternion(conjugate.copy(node.quaternion).conjugate()).divide(s);
        scale *= Math.min(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
      }
      sphere.center.copy(local);
      sphere.radius = scale > 0 ? reach * stretch / scale : Infinity;
      mesh.boundingSphere = sphere;
      if (mesh.boundingBox !== null) mesh.boundingBox = null;
    }
  }
  /** Gives the spheres back to three: it computes them again, in the pose of the next frame drawn. */
  dispose() {
    for (const { mesh, sphere } of this.tracked) {
      if (mesh.boundingSphere === sphere) mesh.boundingSphere = null;
    }
    this.tracked.length = 0;
  }
};

// lib/animator.ts
function assertClip(clip) {
  if (Array.isArray(clip?.tracks)) return;
  if (typeof clip === "string") {
    throw new TypeError(
      `rocketbox-threejs: expected an AnimationClip, got the string "${clip}". Pass the clip itself, not its name: get it with clipFor(name, avatar) of a ClipSet; ClipSet.names lists the names it has.`
    );
  }
  const got = clip === null ? "null" : typeof clip === "object" ? "an object without tracks" : typeof clip;
  throw new TypeError(
    `rocketbox-threejs: expected an AnimationClip, got ${got}. ClipSet.get and ClipSet.clipFor return undefined for a name the set does not have: check the spelling against ClipSet.names.`
  );
}
var FAINT = 0.05;
function trackNodeName(node) {
  return /[[\].:/]/.test(node.name) ? node.uuid : node.name;
}
var AvatarAnimator = class {
  mixer;
  root;
  options;
  /** The meshes' bounding spheres, kept around the pelvis; null when `bounds` is false or the target has no bones. */
  bounds;
  /** Bones (and the root node) by `boneKey`. */
  nodes = /* @__PURE__ */ new Map();
  /** Nodes whose position tracks carry the travel: the root node and the top bone(s). */
  motionNodes = /* @__PURE__ */ new Set();
  /** Each motion node's "up", in its parent's space, captured at rest in the constructor. */
  restUp = /* @__PURE__ */ new Map();
  bound = /* @__PURE__ */ new WeakMap();
  /**
   * A bound clip and its copies (the same tracks under another clip object).
   * The mixer keeps one action per clip, and an action cannot fade into its
   * own first frame: a restart plays a copy and fades the old run out.
   */
  copies = /* @__PURE__ */ new WeakMap();
  /**
   * Runs that fade out under a new run of the same clip. `update` holds one
   * where it is before it would end or wrap, so the mixer's `finished` and
   * `loop` events come from the new run only.
   */
  superseded = /* @__PURE__ */ new Set();
  /** Weight ramps run by `update`: crossfades and fade-outs. */
  ramps = /* @__PURE__ */ new Map();
  active = null;
  constructor(target, options = {}) {
    this.root = avatarScene(target);
    this.mixer = new AnimationMixer(this.root);
    this.options = {
      inPlace: options.inPlace ?? false,
      fade: options.fade ?? 0.3,
      rootPositionOnly: options.rootPositionOnly ?? true
    };
    this.root.traverse((object) => {
      if (!object.isBone) return;
      const key = boneKey(object.name);
      if (!this.nodes.has(key)) this.nodes.set(key, object);
      if (!object.parent?.isBone) this.motionNodes.add(object);
    });
    const rootKey = boneKey(options.rootBone ?? "Bip01");
    let rootNode = this.nodes.get(rootKey);
    if (!rootNode) {
      this.root.traverse((object) => {
        if (!rootNode && object !== this.root && boneKey(object.name) === rootKey) rootNode = object;
      });
      if (rootNode) this.nodes.set(rootKey, rootNode);
    }
    if (rootNode) this.motionNodes.add(rootNode);
    this.root.updateWorldMatrix(true, true);
    const rootQ = this.root.getWorldQuaternion(new Quaternion3());
    for (const node of this.motionNodes) {
      const up = new Vector33(0, 1, 0);
      if (node.parent) {
        const parentQ = node.parent.getWorldQuaternion(new Quaternion3());
        const relative = rootQ.clone().invert().multiply(parentQ);
        up.applyQuaternion(relative.invert()).normalize();
      }
      this.restUp.set(node, up);
    }
    const anchor = this.nodes.get(boneKey("Bip01 Pelvis")) ?? [...this.motionNodes].find((node) => node.isBone);
    this.bounds = options.bounds !== false && anchor ? new BodyBounds(this.root, anchor) : null;
  }
  /** The action playing now (or fading in), if any. */
  get current() {
    return this.active;
  }
  /**
   * The clip rewritten for this avatar: track names point at its bones,
   * tracks for bones it lacks are dropped, position tracks are kept only on
   * the root nodes (see `rootPositionOnly`), and with `inPlace` their
   * horizontal travel is held at the first frame (vertical bob kept).
   * Cached per clip. Throws when it is not given a clip.
   */
  bind(clip, inPlace = this.options.inPlace) {
    assertClip(clip);
    let entry = this.bound.get(clip);
    if (!entry) this.bound.set(clip, entry = {});
    const slot = inPlace ? "inPlace" : "normal";
    const cached = entry[slot];
    if (cached) return cached;
    const tracks = [];
    for (const track of clip.tracks) {
      const parsed = PropertyBinding2.parseTrackName(track.name);
      const nodeName = parsed.nodeName ?? "";
      if (nodeName === "") {
        tracks.push(copyTrack(track, track.name));
        continue;
      }
      const bone = this.nodes.get(boneKey(nodeName));
      if (!bone) {
        if (this.root.getObjectByName(nodeName)) tracks.push(copyTrack(track, track.name));
        continue;
      }
      const isRoot = this.motionNodes.has(bone);
      if (parsed.propertyName === "position" && !isRoot && this.options.rootPositionOnly) continue;
      const index = parsed.propertyIndex === void 0 ? "" : `[${parsed.propertyIndex}]`;
      const name = `${trackNodeName(bone)}.${parsed.propertyName}${index}`;
      if (inPlace && isRoot && parsed.propertyName === "position") {
        const copy = copyTrack(track, name, track.values.slice());
        this.holdHorizontal(copy, bone);
        tracks.push(copy);
      } else {
        tracks.push(copyTrack(track, name));
      }
    }
    const out = new AnimationClip2(clip.name, clip.duration, tracks, clip.blendMode);
    out.userData = { ...clip.userData };
    entry[slot] = out;
    return out;
  }
  /**
   * Plays a clip, crossfading from what plays now. A crossfade that
   * interrupts another starts from the weights each action has at that
   * moment, so nothing snaps; a clip that is still fading out is taken back
   * where it is, without starting over. Playing the clip that is already
   * playing changes nothing (not even `loop` or `timeScale`) unless
   * `restart` is set.
   *
   * A restart, and playing a play-once clip again after it has finished,
   * crossfade too: from the pose the clip is in to its first frame. The new
   * run is a second action on the same clip, so the action returned (and
   * `current`) is not always the one an earlier `play` of this clip gave.
   */
  play(clip, options = {}) {
    const fade = Math.max(0, options.fade ?? this.options.fade);
    const bound = this.bind(clip, options.inPlace ?? this.options.inPlace);
    const action = this.actionFor(bound, fade > 0, options.restart === true);
    const previous = this.active;
    if (previous === action && action.isRunning() && !options.restart) return action;
    const loop = options.loop ?? clipInfo(clip)?.loop ?? true;
    action.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    action.clampWhenFinished = !loop;
    action.timeScale = options.timeScale ?? 1;
    const takeBack = !options.restart && this.ramps.has(action) && action.isRunning();
    const others = [];
    for (const other of [...this.playing()]) {
      if (other === action) continue;
      if (other.getEffectiveWeight() <= 0) this.halt(other);
      else others.push(other);
    }
    this.superseded.delete(action);
    if (!takeBack) {
      action.reset();
      action.setEffectiveWeight(fade > 0 && others.length ? 0 : 1);
      action.play();
      for (const other of others) if (this.copies.get(bound)?.includes(other.getClip())) this.superseded.add(other);
    }
    if (fade > 0) {
      this.rampTo(action, 1, fade);
      for (const other of others) this.rampTo(other, 0, fade);
    } else {
      this.ramps.delete(action);
      action.setEffectiveWeight(1);
      for (const other of others) this.halt(other);
    }
    this.active = action;
    return action;
  }
  /** Fades the current clip out (or stops it at once with 0). */
  stop(fade = this.options.fade) {
    const action = this.active;
    this.active = null;
    if (!action) return;
    if (fade > 0) this.rampTo(action, 0, fade);
    else this.halt(action);
  }
  /**
   * Advances the animation; call once per frame with seconds since the last.
   * Runs the crossfades too, stops an action once it has faded out, and
   * moves the meshes' bounding spheres to where the pelvis is now (see the
   * `bounds` option). Fade durations use the magnitude of `mixer.timeScale`:
   * zero pauses a fade, at half speed a fade takes twice as long, and reverse
   * playback still fades toward the target weight.
   */
  update(delta) {
    for (const action of this.superseded) {
      const next = action.time + delta * action.getEffectiveTimeScale() * this.mixer.timeScale;
      if (next >= action.getClip().duration || next < 0) action.paused = true;
    }
    const fadeDelta = delta * Math.abs(this.mixer.timeScale);
    for (const [action, ramp] of this.ramps) {
      ramp.elapsed += fadeDelta;
      const t = ramp.duration > 0 ? Math.min(1, ramp.elapsed / ramp.duration) : 1;
      action.setEffectiveWeight(ramp.from + (ramp.to - ramp.from) * t);
      if (t < 1) continue;
      this.ramps.delete(action);
      if (ramp.to === 0) this.halt(action);
    }
    this.mixer.update(delta);
    this.bounds?.update();
  }
  /**
   * Stops everything and frees the mixer's cached bindings. The avatar itself
   * is untouched, but for its bounding spheres: three computes them again
   * when it next draws the avatar.
   */
  dispose() {
    this.bounds?.dispose();
    this.ramps.clear();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.active = null;
    this.superseded.clear();
  }
  /**
   * The action `play` uses for a bound clip. Without `restart`, the run that
   * is going on: the current action, or one that is fading out (it is taken
   * back). Otherwise an action that can start from the first frame. With a
   * fade that must be one that holds no part of the pose now, so the runs
   * that do can fade out under it: the clip's own action when it is free,
   * else a copy of the clip (made once, then reused).
   */
  actionFor(bound, fading, restart) {
    let copies = this.copies.get(bound);
    if (!copies) this.copies.set(bound, copies = [bound]);
    const busy = new Set(this.playing());
    if (!restart) {
      let running = null;
      for (const action of busy) {
        if (!copies.includes(action.getClip()) || !action.isRunning()) continue;
        if (action === this.active) return action;
        if (this.ramps.has(action) && (!running || action.getEffectiveWeight() > running.getEffectiveWeight())) {
          running = action;
        }
      }
      if (running) return running;
    }
    if (!fading) return this.mixer.clipAction(bound);
    let faintest = null;
    let heaviest = null;
    for (const copy2 of copies) {
      const action = this.mixer.clipAction(copy2);
      if (!busy.has(action)) return action;
      if (!faintest || action.getEffectiveWeight() < faintest.getEffectiveWeight()) faintest = action;
    }
    if (faintest && faintest.getEffectiveWeight() <= FAINT) {
      for (const action of busy) {
        if (action !== faintest && (!heaviest || action.getEffectiveWeight() > heaviest.getEffectiveWeight())) {
          heaviest = action;
        }
      }
      if (heaviest) {
        heaviest.setEffectiveWeight(heaviest.getEffectiveWeight() + faintest.getEffectiveWeight());
        this.halt(faintest);
        return faintest;
      }
    }
    const copy = new AnimationClip2(bound.name, bound.duration, bound.tracks, bound.blendMode);
    copy.userData = { ...bound.userData };
    copies.push(copy);
    return this.mixer.clipAction(copy);
  }
  /**
   * Actions that hold part of the pose now, or are about to: one that has
   * just been started fades in from weight 0, and counts.
   */
  *playing() {
    const seen = /* @__PURE__ */ new Set();
    if (this.active) seen.add(this.active);
    for (const action of this.ramps.keys()) seen.add(action);
    for (const action of seen) {
      if (action.isScheduled() && (action.getEffectiveWeight() > 0 || this.ramps.has(action))) yield action;
    }
  }
  rampTo(action, to, duration) {
    action.stopFading();
    this.ramps.set(action, { from: action.getEffectiveWeight(), to, duration, elapsed: 0 });
  }
  halt(action) {
    this.ramps.delete(action);
    this.superseded.delete(action);
    action.setEffectiveWeight(0);
    action.stop();
  }
  /**
   * Holds the horizontal part of a root position track at its first value.
   * "Up" is the avatar's up axis expressed in the root bone's parent space at
   * rest, so a Biped rig under a rotated armature (Z up in Max) still works.
   */
  holdHorizontal(track, bone) {
    const values = track.values;
    if (values.length < 3) return;
    const up = this.restUp.get(bone) ?? new Vector33(0, 1, 0);
    const cubic = isGltfCubicSpline(track);
    const firstValue = cubic ? 3 : 0;
    const x0 = values[firstValue] ?? 0;
    const y0 = values[firstValue + 1] ?? 0;
    const z0 = values[firstValue + 2] ?? 0;
    for (let i = 0; i + 2 < values.length; i += 3) {
      const tangent = cubic && i % 9 !== 3;
      const x = tangent ? 0 : x0;
      const y = tangent ? 0 : y0;
      const z = tangent ? 0 : z0;
      const dx = (values[i] ?? 0) - x;
      const dy = (values[i + 1] ?? 0) - y;
      const dz = (values[i + 2] ?? 0) - z;
      const rise = dx * up.x + dy * up.y + dz * up.z;
      values[i] = x + rise * up.x;
      values[i + 1] = y + rise * up.y;
      values[i + 2] = z + rise * up.z;
    }
  }
};

// lib/lod.ts
import { Vector3 as Vector34 } from "three";
var MAX_HYSTERESIS = 0.9;
var cameraPosition = new Vector34();
var anchorPosition = new Vector34();
function avatarLod(camera, avatar, levels, distances) {
  const { low: threshold, hysteresis = 0.1 } = typeof distances === "number" ? { low: distances } : distances;
  if (!(threshold >= 0))
    throw new RangeError(`rocketbox-threejs: avatarLod distance must be 0 or more, got ${threshold}`);
  const mid = avatarScene(levels.mid);
  const low = avatarScene(levels.low);
  camera.getWorldPosition(cameraPosition);
  avatarScene(avatar).getWorldPosition(anchorPosition);
  const distance = cameraPosition.distanceTo(anchorPosition);
  const showingLow = low.visible && !mid.visible;
  const band = Math.min(MAX_HYSTERESIS, Math.max(0, hysteresis || 0)) * threshold;
  const useLow = showingLow ? distance > threshold - band : distance > threshold + band;
  mid.visible = !useLow;
  low.visible = useLow;
  return useLow ? "low" : "mid";
}
export {
  Avatar,
  AvatarAnimator,
  CLIP_RIG_LEG_LENGTHS,
  ClipSet,
  avatarFromGltf,
  avatarLod,
  avatarUrl,
  boneKey,
  clearClipSetCache,
  clipInfo,
  clipSetFromGltf,
  clipSetUrl,
  clipSkeletonFor,
  defaultAvatarLoader,
  loadAvatar,
  loadClipSet,
  restMeasures,
  scaleRootMotion
};
