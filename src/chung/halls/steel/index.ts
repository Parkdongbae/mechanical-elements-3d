// 정주영 박물관 — 제철관. 방 44×28×10, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 11.5].
// 구역: 전시(x −22~6, 주인: room.ts·works/) / 쇳물에서 자동차 문짝까지(mill/, x 6~22).
// x = −17.2 바닥에 「2001 → 지금」 띠와 구역 입구 패널(주인). 조명: 그때 따뜻한 색, 지금 밝고 차가운 색.
// 이 관은 대부분이 「지금」(정주영 회장이 세상을 떠난 뒤의 일)이고, 「그때」는 서쪽 띠의 인천제철 인수 전시대 하나다.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMill } from './mill';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H } from './zone';
import { TEXT } from './data';
import { makeCtx, STEEL_COLOR, STEEL_COLOR2 } from './common';
import { buildRoomDecor } from './room';
import { buildWorks } from './works';
import { mergeStationPools } from '../mergePanels';

/**
 * 그리기 호출 줄이기: three.js 는 양면(DoubleSide) 반투명 재질을 뒷면·앞면 두 번 그린다.
 * 판(이름표·글자·그림처럼 평평한 것)은 두 번 그릴 까닭이 없어 한 번에 그리게 한다(겉모습은 같다).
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
 * 그리기 호출 줄이기: 제자리에 붙은 글자 판(이름표 묶음·글자 판 — 캔버스 그림을 쓴 반투명 판)은 판마다 그림이 달라 따로 그려진다.
 * 관을 다 지은 뒤 그림들을 큰 그림 한 장(아틀라스)에 옮겨 그리고 판들을 하나로 합친다(겉모습은 같다).
 * 대상: 관 뿌리에 바로 붙은 판만 — 움직이는 묶음 속 글자는 건드리지 않는다.
 */
function mergeLabels(root: THREE.Object3D): void {
  type Item = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cv: HTMLCanvasElement };
  const buckets = new Map<string, Item[]>();
  root.updateMatrixWorld(true);
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.visible || m.children.length) continue;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (Array.isArray(mat) || mat.type !== 'MeshBasicMaterial' || !mat.transparent || mat.polygonOffset || mat.vertexColors || !mat.map || !m.geometry.attributes.uv) continue;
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
    mesh.name = 'steel:labels';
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
  let mill: Zone | null = null;
  let works: { dispose(): void } | null = null;
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'steel',
    name: TEXT.name,
    color: STEEL_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: STEEL_COLOR,
        color2: STEEL_COLOR2,
        pillarEvery: 6,
        reflect: 0.45,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      const safe = <T>(f: () => T, name: string, fallback: T): T => {
        try {
          return f();
        } catch (e) {
          console.error(`[steel] ${name} 을(를) 짓지 못했어요`, e);
          return fallback;
        }
      };
      const decor = safe(() => buildRoomDecor(c), 'room', { stations: 0, update() {} });
      const wk = safe(() => buildWorks(c), 'works', { stations: 0, update() {}, dispose() {} });
      works = wk;
      updaters.push(decor.update, wk.update);
      mergeStatic(c.statics);
      // 전시대 바닥 빛(숨 쉬듯 밝아짐)은 이름표 아틀라스에 들어가면 움직임이 멈추므로 따로 합친다
      updaters.push(mergeStationPools(kit.root, 'steel:pools'));
      mergeLabels(kit.root);
      singlePassFlat(kit.root);
      // 다른 작업자 구역은 내 것을 합친 뒤에 지어서, 그 구역의 글자 판·움직이는 것을 건드리지 않는다
      mill = safe<Zone>(() => buildMill(kit), 'mill', { stations: 0, update() {}, dispose() {} });
      kit.spawn(0, 11.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __steelkit?: HallKit }).__steelkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      mill?.update(dt, t);
    },
    dispose() {
      mill?.dispose();
      mill = null;
      works?.dispose();
      works = null;
      updaters.length = 0;
      const w = window as unknown as { __steelkit?: HallKit };
      if (import.meta.env.DEV && w.__steelkit === myKit) delete w.__steelkit;
    }
  };
}
