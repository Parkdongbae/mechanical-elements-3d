// 발명 박물관 — 지식재산의 관. 방 40×22×6.5, 가운데 [0,0]. 발명 이야기의 관 문은 서쪽 벽 가운데(그 관이 닫혀 있으면 로비),
// 동쪽 벽 가운데 문은 박물관 로비(나가는 길). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −20~−17) → A 권리의 갈래 a/(x −17~−5) → B 가려내고 놓아 봐요 b/ + ★ 출원 창구 star/(x −5~8)
//   → C 찾고 지켜요 c/(x 8~20, 퀴즈 포함). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 약속은 README.md.
// 구역마다 try/catch 로 감싸 하나가 멈춰도 관은 열린다. 정적 묶음은 재질 모음을 함께 써서 끝에 한 번에 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isInvHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, RI_COLOR, RI_2 } from './common';
import { buildRoom } from './room';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { buildZoneC } from './c';

/** 그리기 호출 줄이기: 판(글자·그림처럼 평평한 것)은 양면 반투명이라도 한 번에 그리게 한다 */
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
 * 대신 켜 두는 빈 점 조명(기계와 공장의 관 lampKeeper 와 같음) — 체험을 열면 키트가 걷는 사람(보조 점 조명 하나를 단다)을 숨겨
 * 장면의 점 조명 수가 바뀌고, 모든 재질의 셰이더를 다시 엮느라 처음 연 체험에서 화면이 몇 초 멈췄다.
 * 매 장면 그리기 전에(관 update) 숨은 점 조명 수만큼 세기 0 인 조명을 켜 두어 수를 그대로 둔다. 퀴즈 창에도 듣는다.
 */
function lampKeeper(root: THREE.Object3D): () => void {
  const ghost = new THREE.PointLight(0xffffff, 0, 5, 2);
  ghost.name = 'ir:ghostLamp';
  ghost.position.set(0, -50, 0);
  ghost.visible = false;
  root.add(ghost);
  let watched: THREE.Object3D[] = [];
  let tries = 0;
  const shown = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const inRoot = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
    return false;
  };
  return () => {
    if (!watched.length && tries++ % 30 === 0) {
      let s: THREE.Object3D = root;
      while (s.parent) s = s.parent;
      if (s !== root) {
        const found: THREE.Object3D[] = [];
        s.traverse((o) => {
          if ((o as THREE.PointLight).isPointLight && !inRoot(o)) found.push(o);
        });
        watched = found;
      }
    }
    let hidden = false;
    for (const o of watched) if (!shown(o)) hidden = true;
    ghost.visible = hidden;
  };
}

/**
 * 미리 짓기 — 관이 장면에 붙은 뒤 첫 update(아직 들어오는 막이 덮여 있는 동안)에 한 번만 한다.
 * 시야 밖이거나 숨은 것(★ 돌림판의 다른 물건 셋, 깃발, 판 그림)은 처음 보일 때 그림·꼭짓점이 올라가느라 화면이 멈췄다.
 * 모든 그림을 올리고, 숨은 것까지 모두 보이게 해 작은 그림판에 한 번 그린 뒤 되돌린다(화면에는 보이지 않는다).
 * 조명의 보임은 건드리지 않는다(조명 수가 바뀌면 셰이더를 다시 엮는다).
 */
function warmOnce(kit: HallKit): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const r = kit.renderer;
    const shown: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    // 화면 그리기(후처리)와 같은 꼴의 그림판이어야 같은 그림 프로그램을 쓴다
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const prev = r.getRenderTarget();
    try {
      kit.root.traverse((o) => {
        if ((o as THREE.Light).isLight) return;
        if (!o.visible) {
          o.visible = true;
          shown.push(o);
        }
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          const { map, emissiveMap } = m as THREE.MeshStandardMaterial;
          for (const tx of [map, emissiveMap]) if (tx?.image) r.initTexture(tx);
        }
      });
      r.setRenderTarget(rt);
      r.render(kit.scene, kit.camera);
    } catch (e) {
      console.warn('[right] warm', e);
    } finally {
      for (const o of shown) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
      r.setRenderTarget(prev);
      rt.dispose();
    }
  };
}

const EMPTY: Zone ={ stations: 0, update() {}, dispose() {} };

export default function createHall(): Hall {
  const zones: Zone[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'right',
    name: TEXT.name,
    color: RI_COLOR,
    build(kit: HallKit) {
      const prevOpen = isInvHallOpen('story');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: RI_COLOR,
        color2: RI_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xeeeaf2,
        brightFloor: 0xd6d0c4,
        doors: [
          prevOpen
            ? { to: 'story', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2f9e8f }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: RI_COLOR },
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: RI_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[right] build failed', name, e);
          return EMPTY;
        }
      };
      const c = makeCtx(kit, 'ir:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildZoneA(c), 'A'), safe(() => buildZoneB(c), 'B'), safe(() => buildZoneC(c), 'C'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'ir:panels');
      mergePedestals(kit.root, 'ir:pedestals');
      updaters.push(mergeStationPools(kit.root, 'ir:pools'));
      updaters.push(ceilingHider(kit, ROOM_H));
      updaters.push(lampKeeper(kit.root));
      singlePassFlat(kit.root);
      updaters.push(warmOnce(kit)); // 맨 끝: 앞의 update 들이 조명·천장 보임을 정한 뒤
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __irkit?: HallKit }).__irkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __irkit?: HallKit };
      if (import.meta.env.DEV && w.__irkit === myKit) delete w.__irkit;
    }
  };
}
