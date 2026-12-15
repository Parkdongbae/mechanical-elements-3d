// 정주영 박물관 — 자동차관. 방 62×30×7, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역: 그때(x −31~−3, 주인: pony/ — 수리 공장·조립과 고유 모델·포니·디자인과 프레스·4행정 엔진·수출 지도·독자 엔진, 연표·퀴즈)
//       / 조립 라인(line/, x −3~19) / 지금의 현대자동차(now/, x 19~31).
// x = 19 바닥에 「2001 → 지금」 띠와 구역 입구 패널(주인). 조명: 그때 따뜻한 색, 지금 밝고 차가운 색.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLine } from './line';
import { buildNow } from './now';
import type { Zone } from './zone';
import { TEXT } from './data';
import { makeCtx, CAR_COLOR, SKY } from './common';
import { buildRoomDecor, guidePanel, W, D, H } from './room';
import { buildTurntable } from './pony/turntable';
import { buildRepair } from './pony/repair';
import { buildAssembly } from './pony/assembly';
import { buildDesign } from './pony/design';
import { buildEngine4 } from './pony/engine4';
import { buildExportMap } from './pony/exportMap';
import { buildOwnEngine } from './pony/ownEngine';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  let lods: { objs: THREE.Object3D[]; x: number; z: number; r: number }[] = [];
  let lodT = 0;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'car',
    name: TEXT.name,
    color: CAR_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: CAR_COLOR,
        color2: SKY,
        pillarEvery: 6,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역 — 전시 하나가 짓다가 멈춰도 나머지는 선다
      const own = (f: () => { update(dt: number, t: number): void } | void, name: string): void => {
        try {
          const r = f();
          if (r) updaters.push((dt, t) => r.update(dt, t));
        } catch (e) {
          console.error(`[car] ${name} 전시를 짓지 못했어요`, e);
        }
      };
      own(() => buildTurntable(c), 'pony');
      own(() => buildRepair(c), 'repair');
      own(() => buildAssembly(c), 'assembly');
      own(() => buildDesign(c), 'design');
      own(() => buildEngine4(c), 'engine');
      own(() => buildExportMap(c), 'export');
      own(() => buildOwnEngine(c), 'own-engine');
      own(() => buildRoomDecor(c), 'room');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      // 다른 작업자 구역 — 한 구역이 짓다가 오류를 내도 관은 열린다(오류는 콘솔에 남긴다)
      const safe = (f: (k: HallKit) => Zone, name: string): Zone => {
        try {
          return f(kit);
        } catch (e) {
          console.error(`[car] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildLine, 'line'), safe(buildNow, 'now')];
      // 안내도는 모든 구역의 전시대 자리를 찍으므로 구역을 다 지은 뒤에
      try {
        const g = { ...c, statics: new THREE.Group() };
        kit.root.add(g.statics);
        guidePanel(g);
        mergeStatic(g.statics);
      } catch (e) {
        console.error('[car] 안내도를 짓지 못했어요', e);
      }
      trimDrawCalls(kit.root);
      mergePedestals(kit.root, 'car:pedestals');
      mergeKitPanels(kit.root, 'car:panels');
      updaters.push(mergeStationPools(kit.root, 'car:pools'));
      // 거리 단순화 목록(주인 구역은 kit.root, 조립 라인 방은 line-room 묶음에 적어 둠)
      lods = [];
      kit.root.traverse((o) => {
        const l = o.userData.carLod as typeof lods | undefined;
        if (l) lods.push(...l);
      });
      kit.spawn(0, 12.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __carkit?: HallKit }).__carkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      // 거리 단순화: 0.2초마다 카메라와 먼(엔진 24~26 m, 작업자 32 m 넘게) 작은 부품을 숨긴다 — 걸을 때 덜 튀어 보이게 처음(20~22 m)보다 멀리서
      lodT -= dt;
      if (myKit && lodT <= 0) {
        lodT = 0.2;
        const cam = myKit.camera.position;
        for (const e of lods) {
          const on = Math.hypot(cam.x - e.x, cam.z - e.z) < e.r;
          for (const o of e.objs) o.visible = on;
        }
      }
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      lods = [];
      updaters.length = 0;
      const w = window as unknown as { __carkit?: HallKit };
      if (import.meta.env.DEV && w.__carkit === myKit) delete w.__carkit;
    }
  };
}

void D;

/**
 * 관을 다 지은 뒤 그리기 호출 줄이기(관 전체가 보이는 시점에서 300 이하 목표):
 * ① 키트 벽 패널의 뒤판(같은 색 상자)과 뒤 후광(색이 같은 가산 판)을 재질 하나로 모아 한 메시로 합친다 — 패널은 움직이지 않는다.
 * ② 양면 반투명 재질은 한 번에 그린다(three 는 양면 반투명을 뒷면·앞면 두 번 그린다). 유리·덮개·바닥 그림이 대부분이다.
 */
function trimDrawCalls(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const grp of root.children) {
    // 키트 패널 묶음(이름 없는 묶음, 자식 3개 이하, 글 판 = 발광 지도를 쓴 평면)만 본다 — 전시대·체험 묶음은 건드리지 않음
    if (grp.name || grp.children.length > 3) continue;
    const hasFace = grp.children.some((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry' && !!((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveMap);
    if (!hasFace) continue;
    for (const o of grp.children) {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) continue;
      const mat = m.material as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
      let key = '';
      if (m.geometry.type === 'BoxGeometry' && mat.type === 'MeshStandardMaterial' && !mat.map && mat.color.getHex() === 0x111418 && mat.metalness === 0.8) key = 'back';
      else if (mat.type === 'MeshBasicMaterial' && mat.blending === THREE.AdditiveBlending && mat.map?.userData.keep) key = `halo:${mat.color.getHex()}:${mat.opacity}`;
      if (!key) continue;
      const list = buckets.get(key) ?? [];
      list.push(m);
      buckets.set(key, list);
    }
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const first = list[0]!;
    const one = new THREE.Mesh(merged, first.material);
    one.renderOrder = first.renderOrder;
    one.receiveShadow = first.receiveShadow;
    one.name = 'car:panelMerged';
    root.add(one);
    list.forEach((m, i) => {
      m.removeFromParent();
      m.geometry.dispose();
      if (i > 0) (m.material as THREE.Material).dispose();
    });
  }
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material;
    if (!mm) return;
    for (const m of Array.isArray(mm) ? mm : [mm]) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    }
  });
}
