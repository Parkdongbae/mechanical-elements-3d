// 로비 그리기 호출 줄이기(기술 박물관 로비 공용): 키트의 문(src/musk/kit/room.ts buildDoor)은 문 하나를 재질별로만 합치므로
// 열린 문이 많을수록 틀·빛 테두리·통로·문짝·이름판을 문마다 따로 그린다(문 하나에 열세 번 + 그림자).
// 여기서는 방을 지은 뒤 문 여럿을 한꺼번에 모아
//  - 움직이지 않는 것(틀, 빛 테두리, 통로, 통로 끝 빛, 바닥 빛)은 종류마다 한 메시로 — 문마다 다른 색은 꼭짓점 색으로,
//  - 이름 글자는 그림 한 장으로 옮겨 한 메시로,
//  - 움직이는 문짝은 판·빛 줄 두 벌의 인스턴스로(키트가 옮기는 문짝 자리를 그대로 따라간다)
// 그린다. 모양·자리·재질 값은 그대로다. statics 로 로비의 문 옆 받침 테두리 빛·바닥 빛(움직이지 않는 것만)도 함께 넘기면 같은 메시에 들어간다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HallKit } from '../../musk/kit/hallkit';
import type { Door } from '../../musk/kit/room';

type Std = THREE.MeshStandardMaterial;
type Basic = THREE.MeshBasicMaterial;

/** 빛 재질인가: 키트 emissive() 꼴(바탕 검정, 무늬 없음) */
function isGlow(m: THREE.Material): m is Std {
  const s = m as Std;
  return s.type === 'MeshStandardMaterial' && s.color.getHex() === 0 && s.emissive.getHex() !== 0 && !s.map && !s.emissiveMap && !s.roughnessMap && !s.normalMap && !s.vertexColors && !s.transparent;
}

/** emissive() 와 같은 재질인데 발광색 × 세기를 꼭짓점(인스턴스) 색에서 받는다 */
function tintGlow(like: Std): Std {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 1, metalness: like.metalness, roughness: like.roughness });
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor;\n#endif');
  };
  mat.customProgramCacheKey = () => 'tech-lobby-tint-glow';
  return mat;
}

const glowColor = (m: Std): THREE.Color => m.emissive.clone().multiplyScalar(m.emissiveIntensity);

/** 모양을 월드 자리로 옮기고 position·normal·uv 만 남긴다 */
function baked(m: THREE.Mesh, inv: THREE.Matrix4): THREE.BufferGeometry {
  const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

/** 꼭짓점 색(투명한 것은 불투명도까지) */
function paint(g: THREE.BufferGeometry, c: THREE.Color, alpha?: number): void {
  const n = g.getAttribute('position').count;
  const size = alpha === undefined ? 3 : 4;
  const a = new Float32Array(n * size);
  for (let i = 0; i < n; i++) {
    c.toArray(a, i * size);
    if (alpha !== undefined) a[i * size + 3] = alpha;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, size));
}

interface Bucket {
  meshes: THREE.Mesh[];
  kind: 'glow' | 'basic' | 'std';
}

/** 겉모습 값이 같은(색은 달라도 되는) 재질끼리 묶는 열쇠. 다룰 수 없는 것은 null */
function keyOf(m: THREE.Mesh): { key: string; kind: Bucket['kind'] } | null {
  if (Array.isArray(m.material) || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.visible || m.children.length) return null;
  const { normal, uv } = m.geometry.attributes;
  if (!normal || !uv) return null;
  const mat = m.material as THREE.Material;
  const common = [mat.type, mat.side, mat.blending, mat.transparent, mat.depthWrite, mat.depthTest, mat.toneMapped, m.renderOrder, m.layers.mask, m.castShadow, m.receiveShadow, !!m.userData.noAO, !!m.userData.noReflect];
  if (isGlow(mat)) return { key: ['glow', ...common, mat.roughness, mat.metalness].join('/'), kind: 'glow' };
  if (mat.type === 'MeshBasicMaterial') {
    const b = mat as Basic;
    if (b.vertexColors || b.alphaMap || b.alphaTest || (!b.transparent && b.opacity !== 1)) return null;
    return { key: ['basic', ...common, b.map?.uuid ?? '', b.fog].join('/'), kind: 'basic' };
  }
  if (mat.type === 'MeshStandardMaterial') {
    const s = mat as Std;
    if (s.vertexColors || s.map || s.emissiveMap || s.normalMap || s.metalnessMap || s.transparent || s.emissive.getHex() !== 0) return null;
    if (s.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString()) return null;
    return { key: ['std', ...common, s.color.getHex(), s.roughness, s.metalness, s.roughnessMap?.uuid ?? '', s.flatShading, s.envMapIntensity].join('/'), kind: 'std' };
  }
  return null;
}

function mergeBuckets(meshes: THREE.Mesh[], out: THREE.Object3D, inv: THREE.Matrix4): void {
  const buckets = new Map<string, Bucket>();
  for (const m of meshes) {
    const k = keyOf(m);
    if (!k) continue;
    const b = buckets.get(k.key) ?? { meshes: [], kind: k.kind };
    b.meshes.push(m);
    buckets.set(k.key, b);
  }
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const m0 = b.meshes[0]!;
    const geos = b.meshes.map((m) => {
      const g = baked(m, inv);
      if (b.kind === 'glow') paint(g, glowColor(m.material as Std));
      else if (b.kind === 'basic') paint(g, (m.material as Basic).color, (m.material as Basic).transparent ? (m.material as Basic).opacity : undefined);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    let mat = m0.material as THREE.Material;
    if (b.kind === 'glow') {
      mat = tintGlow(mat as Std);
      mat.vertexColors = true;
    } else if (b.kind === 'basic') {
      const c = (mat as Basic).clone();
      c.color.setRGB(1, 1, 1);
      c.opacity = 1;
      c.vertexColors = true;
      mat = c;
    }
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = m0.castShadow;
    mesh.receiveShadow = m0.receiveShadow;
    mesh.renderOrder = m0.renderOrder;
    mesh.layers.mask = m0.layers.mask;
    if (m0.userData.noAO) mesh.userData.noAO = true;
    if (m0.userData.noReflect) mesh.userData.noReflect = true;
    out.add(mesh);
    for (const m of b.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      if (m.material !== mat) (m.material as THREE.Material).dispose();
    }
  }
}

/** 글자 판(textPlane)들을 그림 한 장으로 옮겨 한 메시로 */
function mergeTexts(texts: THREE.Mesh[], out: THREE.Object3D, inv: THREE.Matrix4): void {
  if (texts.length < 2) return;
  const PAD = 8;
  const AW = 2048;
  const at: { x: number; y: number }[] = [];
  let x = PAD;
  let y = PAD;
  let row = 0;
  for (const m of texts) {
    const cv = (m.material as Basic).map!.image as HTMLCanvasElement;
    if (x + cv.width + PAD > AW) {
      x = PAD;
      y += row + PAD;
      row = 0;
    }
    at.push({ x, y });
    x += cv.width + PAD;
    row = Math.max(row, cv.height);
  }
  const AH = y + row + PAD;
  const atlas = document.createElement('canvas');
  atlas.width = AW;
  atlas.height = AH;
  const g = atlas.getContext('2d')!;
  const geos = texts.map((m, i) => {
    const cv = (m.material as Basic).map!.image as HTMLCanvasElement;
    const p = at[i]!;
    g.drawImage(cv, p.x, p.y);
    const geo = baked(m, inv);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * cv.width) / AW, 1 - (p.y + (1 - uv.getY(k)) * cv.height) / AH);
    return geo;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((q) => q.dispose());
  if (!merged) return;
  const m0 = texts[0]!;
  const tex = new THREE.CanvasTexture(atlas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = (m0.material as Basic).map!.anisotropy;
  const mat = (m0.material as Basic).clone();
  mat.map = tex;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.renderOrder = m0.renderOrder;
  mesh.userData.noAO = true;
  out.add(mesh);
  for (const m of texts) {
    m.removeFromParent();
    m.geometry.dispose();
    (m.material as Basic).map!.dispose();
    (m.material as THREE.Material).dispose();
  }
}

/** 로비에 흩어진 움직이지 않는 글자 판(textPlane — 사진 꼬리표·출처 글 따위)을 한 메시로 */
export function mergeLobbyTexts(kit: HallKit, texts: THREE.Mesh[]): void {
  kit.root.updateMatrixWorld(true);
  mergeTexts(texts, kit.root, new THREE.Matrix4().copy(kit.root.matrixWorld).invert());
}

/** 문짝 조각 하나:문짝(leaf) 좌표에서의 자리와 크기 */
interface Part {
  door: Door;
  leaf: THREE.Object3D;
  local: THREE.Matrix4;
  color: THREE.Color;
}

/** 문짝(문 묶음 바로 아래의 작은 묶음)의 판과 빛 줄을 인스턴스 두 벌로. 문짝이 아닌 모양이 섞여 있으면 그대로 둔다 */
function mergeLeaves(kit: HallKit, doors: Door[], out: THREE.Object3D): void {
  const panels: Part[] = [];
  const seams: Part[] = [];
  const drop: THREE.Mesh[] = [];
  let panelMat: THREE.Material | null = null;
  let seamMat: Std | null = null;
  for (const door of doors) {
    for (const leaf of door.group.children) {
      if (!(leaf as THREE.Group).isGroup) continue;
      for (const c of leaf.children) {
        const m = c as THREE.Mesh;
        if (!m.isMesh || m.geometry.type !== 'BoxGeometry' || Array.isArray(m.material)) return;
        const p = (m.geometry as THREE.BoxGeometry).parameters;
        m.updateMatrix();
        const part: Part = { door, leaf, local: m.matrix.clone().scale(new THREE.Vector3(p.width, p.height, p.depth)), color: new THREE.Color(1, 1, 1) };
        if (isGlow(m.material)) {
          part.color = glowColor(m.material);
          seamMat ??= m.material;
          seams.push(part);
        } else {
          panelMat ??= m.material;
          panels.push(part);
        }
        drop.push(m);
      }
    }
  }
  if (!panelMat || !seamMat || panels.length < 2) return;
  const inv = new THREE.Matrix4().copy(out.matrixWorld).invert();
  const mk = (parts: Part[], mat: THREE.Material): THREE.InstancedMesh => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, parts.length);
    inst.frustumCulled = false; // 문은 방 둘레에 흩어져 있고 문짝은 움직인다
    geo.addEventListener('dispose', () => inst.dispose());
    out.add(inst);
    return inst;
  };
  const panelI = mk(panels, panelMat);
  panelI.castShadow = true;
  const seamI = mk(seams, tintGlow(seamMat));
  seams.forEach((s, i) => seamI.setColorAt(i, s.color));
  const mtx = new THREE.Matrix4();
  const place = (inst: THREE.InstancedMesh, parts: Part[], moved: Set<Door>): void => {
    parts.forEach((p, i) => {
      if (!moved.has(p.door)) return;
      p.leaf.updateWorldMatrix(true, false);
      inst.setMatrixAt(i, mtx.multiplyMatrices(inv, p.leaf.matrixWorld).multiply(p.local));
    });
    inst.instanceMatrix.needsUpdate = true;
  };
  const all = new Set(doors);
  place(panelI, panels, all);
  place(seamI, seams, all);
  for (const m of drop) {
    m.removeFromParent();
    m.geometry.dispose();
    if (m.material !== panelMat) (m.material as THREE.Material).dispose();
  }
  // 키트의 문 여닫기(먼저 등록됨)가 문짝을 옮긴 뒤 따라간다
  const last = new Map(doors.map((d) => [d, d.open]));
  const moved = new Set<Door>();
  kit.onUpdate(() => {
    moved.clear();
    for (const d of doors) {
      if (Math.abs(d.open - last.get(d)!) < 1e-5) continue;
      last.set(d, d.open);
      moved.add(d);
    }
    if (!moved.size) return;
    place(panelI, panels, moved);
    place(seamI, seams, moved);
  });
}

/**
 * 로비의 문들을 한꺼번에 합친다. 관을 다 지은 뒤(로비 build 끝에서) 한 번 부른다.
 * @param statics 함께 합칠 움직이지 않는 장식(문 옆 받침 테두리 빛·바닥 빛, 또는 이미 mergeStatic 한 묶음)
 */
export function mergeLobbyDoors(kit: HallKit, doors: Door[], statics: THREE.Object3D[] = []): void {
  const out = new THREE.Group();
  out.name = 'lobby:doors';
  kit.root.add(out);
  kit.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(out.matrixWorld).invert();
  mergeLeaves(kit, doors, out);
  const plain: THREE.Mesh[] = [];
  const texts: THREE.Mesh[] = [];
  for (const d of doors)
    for (const c of d.group.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh) continue;
      const b = m.material as Basic;
      const isText = b.type === 'MeshBasicMaterial' && b.transparent && m.renderOrder === 2 && b.map?.image instanceof HTMLCanvasElement && b.color.getHex() === 0xffffff && !b.map.userData.keep;
      (isText ? texts : plain).push(m);
    }
  for (const s of statics)
    s.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) plain.push(o as THREE.Mesh);
    });
  mergeTexts(texts, out, inv);
  mergeBuckets(plain, out, inv);
}
