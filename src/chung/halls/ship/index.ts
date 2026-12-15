// 정주영 박물관 — 조선관. 방 66×32×14, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 13.5].
// 구역: 그때(x −33~6, 주인: story/·yard/·연표·퀴즈) / 골리앗 크레인(crane/, x 6~21) / 지금의 조선소(now/, x 21~33).
// x = 21 바닥에 「2001 → 지금」 띠와 구역 입구 패널(주인). 조명: 그때 따뜻한 색, 지금 밝고 차가운 색.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCrane } from './crane';
import { buildNow } from './now';
import type { Zone } from './zone';
import { TEXT } from './data';
import { makeCtx, SHIP_COLOR, RUST } from './common';
import { buildSection } from './yard/section';
import { buildRoomDecor } from './room';
import { buildShowcase } from './showcase';
import { buildStory } from './story';
import { buildYard } from './yard';

export const W = 66;
export const D = 32;
export const H = 14;
/** 「그때」와 「지금」 경계(x) */
export const NOW_X = 21;

/**
 * 그리기 호출 줄이기: three.js 는 양면(DoubleSide) 반투명 재질을 뒷면·앞면 두 번 그린다.
 * 판(이름표·글자·그림처럼 평평한 것)은 두 번 그릴 까닭이 없어 한 번에 그리게 한다(겉모습은 같다).
 * 상자·구·원기둥처럼 닫힌 반투명 물체(유리 통 등)는 앞뒤 순서가 필요해 그대로 둔다.
 */
function singlePassFlat(root: THREE.Object3D): void {
  const flat = new Set(['PlaneGeometry', 'ShapeGeometry', 'BufferGeometry', 'CircleGeometry', 'RingGeometry']);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !flat.has(m.geometry.type)) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
    }
  });
}

/**
 * 그리기 호출 줄이기: 키트가 만든 전시대 받침(둥근 받침 = 돌림체·윗판·빛 고리 둘, 네모 받침 = 몸통·발·빛 줄 넷·윗판)은
 * 전시대마다 재질을 새로 만들어 따로 그려진다. 받침은 움직이지 않으므로 겉모습(재질 값)이 같은 것끼리 관 전체에서 하나로 합친다.
 */
function mergePedestals(root: THREE.Object3D): void {
  const round = ['LatheGeometry', 'CircleGeometry', 'TorusGeometry', 'TorusGeometry'];
  const square = ['BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'PlaneGeometry'];
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
  const sig = (m: THREE.Material): string => {
    const s = m as THREE.MeshPhysicalMaterial;
    return [m.type, s.color?.getHex(), s.emissive?.getHex(), s.emissiveIntensity, s.roughness, s.metalness, s.clearcoat ?? 0, s.map ? s.map.uuid : ''].join('/');
  };
  root.updateMatrixWorld(true);
  for (const st of root.children) {
    if (!st.name.startsWith('station:')) continue;
    const ped = st.children[0];
    if (!ped || ped.type !== 'Group' || st.children.length < 2) continue;
    const types = ped.children.map((c) => (c as THREE.Mesh).geometry?.type);
    const same = (want: string[]): boolean => types.length === want.length && types.every((t, i) => t === want[i]);
    if (!same(round) && !same(square)) continue;
    for (const c of [...ped.children]) {
      const m = c as THREE.Mesh;
      const mat = m.material as THREE.Material;
      const k = sig(mat);
      const b = buckets.get(k) ?? { mat, geos: [], cast: false };
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      b.geos.push(g);
      b.cast ||= m.castShadow;
      buckets.set(k, b);
      m.removeFromParent();
      m.geometry.dispose();
      if (b.mat !== mat) mat.dispose();
    }
  }
  const out = new THREE.Group();
  out.name = 'ship:pedestals';
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  root.add(out);
}

/**
 * 그리기 호출 줄이기: 제자리에 붙은 글자 판(이름표 묶음·글자 판·안내판 — 캔버스 그림을 쓴 반투명 판)은 판마다 그림이 달라
 * 따로 그려진다. 관을 다 지은 뒤 그림들을 큰 그림 한 장(아틀라스)에 옮겨 그리고 판들을 하나로 합친다(겉모습은 같다).
 * 대상: 관 뿌리(또는 움직이지 않는 crane-zone 묶음)에 바로 붙은 판만 — 움직이는 묶음 속 글자는 건드리지 않는다.
 */
function mergeLabels(root: THREE.Object3D): void {
  type Item = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cv: HTMLCanvasElement };
  const buckets = new Map<string, Item[]>();
  const parents = new Set<THREE.Object3D>([root, ...root.children.filter((c) => c.name === 'crane-zone')]);
  root.updateMatrixWorld(true);
  for (const par of parents)
    for (const o of par.children) {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.visible || m.children.length) continue;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (Array.isArray(mat) || mat.type !== 'MeshBasicMaterial' || !mat.transparent || mat.polygonOffset || !mat.map || !m.geometry.attributes.uv) continue;
      const cv = mat.map.image as HTMLCanvasElement;
      if (!(cv instanceof HTMLCanvasElement) || cv.width > 2048 || cv.height > 1024) continue;
      if (mat.map.repeat.x !== 1 || mat.map.repeat.y !== 1 || mat.map.offset.x !== 0 || mat.map.offset.y !== 0) continue;
      const k = [mat.depthWrite, mat.toneMapped, mat.side, mat.color.getHex(), mat.opacity, mat.fog, m.renderOrder, mat.blending].join('/');
      const list = buckets.get(k) ?? [];
      list.push({ mesh: m, mat, cv });
      buckets.set(k, list);
    }
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    // 선반 쌓기(넓이 2048, 틈 4 px)
    const AW = 2048;
    const pad = 4;
    let x = 0;
    let y = 0;
    let rowH = 0;
    const place: { x: number; y: number }[] = [];
    for (const it of [...list].sort((a, b) => b.cv.height - a.cv.height)) {
      if (x + it.cv.width + pad > AW) {
        x = 0;
        y += rowH + pad;
        rowH = 0;
      }
      place[list.indexOf(it)] = { x, y };
      x += it.cv.width + pad;
      rowH = Math.max(rowH, it.cv.height);
    }
    const AH = 1 << Math.ceil(Math.log2(y + rowH));
    if (AH > 4096) continue;
    const atlas = document.createElement('canvas');
    atlas.width = AW;
    atlas.height = AH;
    const g = atlas.getContext('2d')!;
    const geos: THREE.BufferGeometry[] = [];
    list.forEach((it, i) => {
      const p = place[i]!;
      g.drawImage(it.cv, p.x, p.y);
      const geo = it.mesh.geometry.clone();
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * it.cv.width) / AW, 1 - (p.y + (1 - uv.getY(k)) * it.cv.height) / AH);
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, it.mesh.matrixWorld));
      geos.push(geo.index ? geo.toNonIndexed() : geo);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((gg) => gg.dispose());
    if (!merged) continue;
    const tex = new THREE.CanvasTexture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m0 = list[0]!.mat;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: m0.depthWrite, side: m0.side, toneMapped: m0.toneMapped, fog: m0.fog, opacity: m0.opacity, color: m0.color, blending: m0.blending });
    mat.forceSinglePass = true;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'ship:labels';
    mesh.renderOrder = list[0]!.mesh.renderOrder;
    mesh.userData.noAO = true;
    root.add(mesh);
    for (const it of list) {
      it.mesh.removeFromParent();
      it.mesh.geometry.dispose();
      it.mat.map?.dispose();
      it.mat.dispose();
    }
  }
}

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'ship',
    name: TEXT.name,
    color: SHIP_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: SHIP_COLOR,
        color2: RUST,
        pillarEvery: 6,
        reflect: 0.45,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역(그림자 조명은 유조선 단면 하나만 쓴다 — 나머지는 크레인·지금 구역 몫)
      const sec = buildSection(c, [-1.5, -11.2]);
      updaters.push((dt, t) => sec.update(dt, t));
      const story = buildStory(c);
      const yard = buildYard(c);
      const decor = buildRoomDecor(c);
      const show = buildShowcase(c);
      updaters.push(story.update, yard.update, decor.update, show.update);
      mergeStatic(c.statics);
      kit.root.userData.ownerStations = story.stations + yard.stations + decor.stations + 1;
      // 다른 작업자 구역
      // 한 구역이 짓다가 멈춰도 관 전체가 열리지 않는 일이 없게(오류는 콘솔에 남긴다)
      const safe = (f: (k: HallKit) => Zone, name: string): Zone => {
        try {
          return f(kit);
        } catch (e) {
          console.error(`[ship] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildCrane, 'crane')];
      zones.push(safe(buildNow, 'now'));
      mergePedestals(kit.root);
      mergeLabels(kit.root);
      singlePassFlat(kit.root);
      kit.spawn(0, 13.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __shipkit?: HallKit }).__shipkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      updaters.length = 0;
      const w = window as unknown as { __shipkit?: HallKit };
      if (import.meta.env.DEV && w.__shipkit === myKit) delete w.__shipkit;
    }
  };
}

