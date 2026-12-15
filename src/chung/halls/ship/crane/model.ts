// 골리앗 크레인 모델(실제 크기, 1 = 1 m). 방 안 모형은 이것을 1/10 로 줄여 쓴다.
// 좌표(크레인 자리): x = 레일 방향(주행), z = 가로 방향(횡행, 두 다리가 z = ±SPAN/2), y = 위.
// 구성: 트러스 거더 두 줄, A 자 트러스 다리 둘, 아래 들보(실 빔)와 바퀴 대차, 레일, 계단탑, 난간 통로,
// 위 트롤리(감는 통·활차·운전실), 아래 트롤리, 갈고리 뭉치 둘, 줄(활차 → 갈고리 4가닥씩). 글자·로고 없음.

import * as THREE from 'three';
import { Members, Lines } from './geom';
import { emissive, glass } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../mergePanels';

export const SPAN = 124;
export const RAIL_Z = SPAN / 2;
export const GIRDER_BOT = 84;
export const GIRDER_TOP = 92;
/** 위 트롤리 활차(줄 받침점) 높이 */
export const PIVOT_Y = 92;
/** 아래 트롤리 활차 높이 */
export const PIVOT2_Y = 81.5;
/** 갈고리가 올라갈 수 있는 가장 높은 곳(지상 80 m — 값 표 S08) */
export const HOOK_MAX_Y = 80;
const GX = 6; // 거더 두 줄의 x
const LEG_BOT_X = 15; // 다리 아래 벌어짐
const LEG_TOP_Y = GIRDER_BOT;
const LEG_BOT_Y = 5.2;
/** 갈고리 뭉치: 갈고리 고리점 → 위 활차 바퀴 높이 */
export const HOOK_TOP = 4.2;

export interface CraneModel {
  root: THREE.Group;
  gantry: THREE.Group;
  trolley: THREE.Group;
  trolley2: THREE.Group;
  hook: THREE.Group;
  hook2: THREE.Group;
  /** 이 크레인 자리 기준으로 포즈 정하기: 주행 x, 위 트롤리 z, 갈고리 자리(크레인 자리 좌표), 아래 트롤리 z·줄 길이 */
  setPose(gx: number, tz: number, hook: THREE.Vector3, t2z: number, L2: number, hookTilt?: { x: number; z: number }): void;
  /** 움직이는 바퀴 돌리기(주행 거리) */
  wheels: THREE.InstancedMesh;
  lamps: THREE.Object3D[];
}

export interface CraneOpts {
  /** 레일 길이(x 범위) */
  railFrom: number;
  railTo: number;
  /** 줄 굵기(멀리서 보는 체험은 굵게) */
  ropeR?: number;
  color?: number;
  /** 낮은 품질: 계단 디딤판·난간 생략 */
  lite?: boolean;
}

export function buildCraneModel(o: CraneOpts): CraneModel {
  const root = new THREE.Group();
  root.name = 'goliath';
  const paint = new THREE.MeshStandardMaterial({ color: o.color ?? 0xe9a92b, metalness: 0.35, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.7, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: 0.6, roughness: 0.5 });
  const machine = new THREE.MeshStandardMaterial({ color: 0xd9dde1, metalness: 0.2, roughness: 0.55 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.8, roughness: 0.35 });

  // ── 레일(고정) ──
  const rails = new Members();
  const len = o.railTo - o.railFrom;
  const mid = (o.railTo + o.railFrom) / 2;
  for (const z of [-RAIL_Z, RAIL_Z]) {
    rails.box([mid, 0.2, z], [len, 0.4, 0.45]);
    rails.box([mid, 0.06, z], [len, 0.12, 2.6]);
  }
  const railMesh = rails.build(steel);
  railMesh.name = 'rails';
  root.add(railMesh);

  // ── 움직이는 문틀(gantry) ──
  const gantry = new THREE.Group();
  gantry.name = 'gantry';
  root.add(gantry);
  const truss = new Members();
  // 거더(위·아래 현재, 세로재, 사재) — 두 줄
  const zEnd = RAIL_Z + 5;
  const panel = 6.2;
  const nP = Math.round((2 * zEnd) / panel);
  for (const x of [-GX, GX]) {
    truss.add([x, GIRDER_TOP, -zEnd], [x, GIRDER_TOP, zEnd], 1.3, 1.1);
    truss.add([x, GIRDER_BOT, -zEnd], [x, GIRDER_BOT, zEnd], 1.3, 1.1);
    for (let i = 0; i <= nP; i++) {
      const z = -zEnd + (2 * zEnd * i) / nP;
      truss.add([x, GIRDER_BOT, z], [x, GIRDER_TOP, z], 0.6);
      if (i < nP) {
        const z2 = -zEnd + (2 * zEnd * (i + 1)) / nP;
        if (i % 2) truss.add([x, GIRDER_BOT, z], [x, GIRDER_TOP, z2], 0.55);
        else truss.add([x, GIRDER_TOP, z], [x, GIRDER_BOT, z2], 0.55);
      }
    }
  }
  // 거더 끝 묶음(다리 위)과 바깥 끝: 두 거더를 잇는 가로재 — 가운데는 줄이 지나가니 비운다
  for (const zs of [-1, 1]) {
    for (const z of [zs * zEnd, zs * (RAIL_Z - 1.2), zs * (RAIL_Z + 1.2)]) {
      truss.add([-GX, GIRDER_TOP, z], [GX, GIRDER_TOP, z], 0.7);
      truss.add([-GX, GIRDER_BOT, z], [GX, GIRDER_BOT, z], 0.9);
    }
    truss.add([-GX, GIRDER_TOP, zs * zEnd], [GX, GIRDER_TOP, zs * (RAIL_Z + 1.2)], 0.45);
    truss.add([-GX, GIRDER_BOT, zs * zEnd], [GX, GIRDER_BOT, zs * (RAIL_Z - 1.2)], 0.45);
  }
  // 다리: A 자 두 기둥(4현 트러스 탑) + 가로 묶음
  const col = (x0: number, z0: number): void => {
    // 기둥 가운데 선: (x0 바깥 → 위로 갈수록 GX)
    const s = 1.3; // 반 너비
    const N = 16;
    const at = (k: number): [number, number] => {
      const y = LEG_BOT_Y + ((LEG_TOP_Y - LEG_BOT_Y) * k) / N;
      const x = x0 + ((Math.sign(x0) * GX - x0) * k) / N;
      return [x, y];
    };
    const corners: [number, number][] = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s]
    ];
    for (const [cx, cz] of corners) {
      const [xa, ya] = at(0);
      const [xb, yb] = at(N);
      truss.add([xa + cx, ya, z0 + cz], [xb + cx, yb, z0 + cz], 0.55);
    }
    for (let k = 0; k <= N; k++) {
      const [x, y] = at(k);
      for (let c = 0; c < 4; c++) {
        const [ax, az] = corners[c]!;
        const [bx, bz] = corners[(c + 1) % 4]!;
        truss.add([x + ax, y, z0 + az], [x + bx, y, z0 + bz], 0.3);
      }
      if (k < N) {
        const [x2, y2] = at(k + 1);
        for (let c = 0; c < 4; c++) {
          const [ax, az] = corners[c]!;
          const [bx, bz] = corners[(c + 1) % 4]!;
          if ((k + c) % 2) truss.add([x + ax, y, z0 + az], [x2 + bx, y2, z0 + bz], 0.26);
          else truss.add([x + bx, y, z0 + bz], [x2 + ax, y2, z0 + az], 0.26);
        }
      }
    }
  };
  for (const zs of [-1, 1]) {
    const z0 = zs * RAIL_Z;
    col(-LEG_BOT_X, z0);
    col(LEG_BOT_X, z0);
    // 두 기둥을 잇는 가로 트러스(세 곳)
    for (const k of [0.36, 0.68]) {
      const y = LEG_BOT_Y + (LEG_TOP_Y - LEG_BOT_Y) * k;
      const xw = LEG_BOT_X + (GX - LEG_BOT_X) * k;
      truss.add([-xw, y, z0], [xw, y, z0], 0.7);
      truss.add([-xw, y + 2.6, z0], [xw, y + 2.6, z0], 0.5);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const xa = -xw + (2 * xw * i) / n;
        const xb = -xw + (2 * xw * (i + 1)) / n;
        if (i % 2) truss.add([xa, y, z0], [xb, y + 2.6, z0], 0.3);
        else truss.add([xa, y + 2.6, z0], [xb, y, z0], 0.3);
      }
    }
  }
  const trussMesh = truss.build(paint);
  trussMesh.name = 'truss';
  gantry.add(trussMesh);

  // 다리 아래 들보(실 빔)·대차·바퀴, 거더 위 레일, 다리 위 머리 상자
  const solid = new THREE.Group();
  gantry.add(solid);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    solid.add(b);
    return b;
  };
  const wheelMembers: [number, number, number][] = [];
  for (const zs of [-1, 1]) {
    const z0 = zs * RAIL_Z;
    box(2 * LEG_BOT_X + 6, 2.6, 3.2, 0, LEG_BOT_Y - 1.0, z0, paint);
    // 들보 끝 덮개(밝은 끝면이 들보 몸통 끝면과 겹치지 않게 조금 안쪽)
    for (const xs of [-1, 1]) {
      const bx = xs * (LEG_BOT_X + 1.5);
      // 대차: 균형 빔 + 바퀴 4개
      box(7.6, 1.4, 1.6, bx, 2.3, z0, dark);
      for (const dx of [-2.7, -0.9, 0.9, 2.7]) wheelMembers.push([bx + dx, 1.25, z0]);
      // 기둥 발판
      box(3.4, 0.6, 3.4, xs * LEG_BOT_X, LEG_BOT_Y + 0.5, z0, paint);
    }
    // 다리 위 머리(거더와 만나는 곳)
    box(2 * GX + 3.2, 3.2, 3.6, 0, LEG_TOP_Y - 1.4, z0, paint);
  }
  // 트롤리 레일(거더 위)
  for (const x of [-GX, GX]) box(0.5, 0.6, 2 * zEnd, x, GIRDER_TOP + 0.85, 0, steel);
  // 아래 트롤리 레일(거더 아래 안쪽)
  for (const x of [-GX + 1.0, GX - 1.0]) box(0.5, 0.5, 2 * RAIL_Z - 8, x, GIRDER_BOT - 0.95, 0, steel);
  // 기계실(+z 끝 거더 위)
  box(15, 5.2, 9, 0, GIRDER_TOP + 3.3, RAIL_Z - 3, machine);
  box(15.6, 0.5, 9.6, 0, GIRDER_TOP + 6.15, RAIL_Z - 3, dark);
  // 통로 바닥(거더 바깥쪽)
  for (const xs of [-1, 1]) box(1.7, 0.18, 2 * zEnd, xs * (GX + 1.45), GIRDER_TOP + 0.5, 0, dark);

  // 바퀴(인스턴스 — 주행할 때 돈다)
  const wheelGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.7, 20);
  wheelGeo.rotateX(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelGeo, dark, wheelMembers.length);
  wheelMembers.forEach((p, i) => wheels.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p)));
  wheels.castShadow = true;
  gantry.add(wheels);

  // 계단탑(-z 다리 두 기둥 사이) · 난간
  const stairs = new Members();
  if (!o.lite) {
    const z0 = -RAIL_Z;
    const tw = 3.6; // 계단탑 폭(x)
    const td = 2.6; // 깊이(z)
    const lift = 4.0; // 한 층
    const floors = Math.floor((LEG_TOP_Y - 2) / lift);
    for (const [cx, cz] of [
      [-tw / 2, -td / 2],
      [tw / 2, -td / 2],
      [tw / 2, td / 2],
      [-tw / 2, td / 2]
    ] as const)
      stairs.add([cx, 0.5, z0 + cz], [cx, LEG_TOP_Y - 1, z0 + cz], 0.22);
    for (let f = 0; f < floors; f++) {
      const y0 = 1 + f * lift;
      const dir = f % 2 ? -1 : 1;
      // 층참
      stairs.box([dir * (tw / 2 - 0.55), y0 + lift, z0], [1.1, 0.12, td]);
      // 디딤판 14개(한 줄, 안쪽 반)
      const n = 14;
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const x = -dir * (tw / 2 - 1.1) + dir * (tw - 2.2) * k;
        stairs.box([x, y0 + lift * k, z0 - td / 4], [0.24, 0.07, td / 2 - 0.1]);
      }
      // 손잡이 비탈
      stairs.add([-dir * (tw / 2 - 1.1), y0 + 1.0, z0 - td / 2 + 0.05], [dir * (tw / 2 - 1.1), y0 + lift + 1.0, z0 - td / 2 + 0.05], 0.06);
      // 가로 묶음
      stairs.add([-tw / 2, y0 + lift, z0 - td / 2], [tw / 2, y0 + lift, z0 - td / 2], 0.14);
      stairs.add([-tw / 2, y0 + lift, z0 + td / 2], [tw / 2, y0 + lift, z0 + td / 2], 0.14);
    }
    // 통로 난간(거더 바깥) — 기둥 + 두 줄
    for (const xs of [-1, 1]) {
      const x = xs * (GX + 2.3);
      for (let z = -zEnd; z <= zEnd + 0.01; z += 3) stairs.add([x, GIRDER_TOP + 0.6, z], [x, GIRDER_TOP + 1.7, z], 0.07);
      stairs.add([x, GIRDER_TOP + 1.7, -zEnd], [x, GIRDER_TOP + 1.7, zEnd], 0.07);
      stairs.add([x, GIRDER_TOP + 1.15, -zEnd], [x, GIRDER_TOP + 1.15, zEnd], 0.05);
    }
  }
  const stairMesh = stairs.build(steel);
  stairMesh.name = 'stairs';
  gantry.add(stairMesh);

  // 꼭대기 항공 장애등
  const lamps: THREE.Object3D[] = [];
  const lampMat = emissive(0xff2a1a, 4);
  for (const z of [-zEnd + 1, zEnd - 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), lampMat);
    l.position.set(0, GIRDER_TOP + 6.9, z);
    solid.add(l);
    lamps.push(l);
  }

  // ── 위 트롤리 ──
  const trolley = new THREE.Group();
  trolley.name = 'trolley';
  gantry.add(trolley);
  const tb = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent = trolley): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    parent.add(b);
    return b;
  };
  const TY = GIRDER_TOP + 1.15; // 트롤리 레일 윗면
  for (const xs of [-1, 1]) {
    tb(1.6, 1.4, 11, xs * GX, TY + 1.25, 0, paint); // 옆 들보(바퀴 상자)
    for (const zs of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 16), dark);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(xs * GX, TY + 0.55, zs * 4.2);
      trolley.add(wh);
    }
  }
  for (const zs of [-1, 1]) tb(2 * GX + 1.6, 1.2, 1.4, 0, TY + 1.35, zs * 4.8, paint); // 앞뒤 가로 들보
  // 감는 통 두 개 + 기어 상자 + 전동기
  for (const zs of [-1, 1]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 8.6, 24), steel);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, TY + 3.0, zs * 2.2);
    drum.castShadow = true;
    trolley.add(drum);
    // 통의 홈(감긴 줄 띠)
    for (const dx of [-2.6, 0, 2.6]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.12, 6, 24), dark);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(dx, TY + 3.0, zs * 2.2);
      trolley.add(ring);
    }
    tb(1.8, 2.2, 2.0, GX - 0.4, TY + 3.0, zs * 2.2, machine);
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.2, 16), dark);
    mot.rotation.z = Math.PI / 2;
    mot.position.set(GX + 1.5, TY + 3.0, zs * 2.2);
    trolley.add(mot);
  }
  // 지붕 집(기계를 덮는 지붕, 앞뒤는 트임)
  tb(2 * GX + 2.6, 0.35, 11.4, 0, TY + 5.5, 0, machine);
  for (const xs of [-1, 1]) tb(0.3, 3.4, 11.4, xs * (GX + 1.15), TY + 3.75, 0, machine);
  // 활차(줄 받침) — 거더 사이로 내려간 활차 틀
  const sheaveGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.35, 22);
  sheaveGeo.rotateZ(Math.PI / 2);
  for (const zs of [-1, 1]) {
    tb(4.2, 2.6, 0.35, 0, PIVOT_Y + 0.6, zs * 1.45, dark);
    for (const xs of [-1, 1]) {
      const s = new THREE.Mesh(sheaveGeo, steel);
      s.position.set(xs * 1.2, PIVOT_Y + 0.4, zs * 1.0);
      trolley.add(s);
    }
  }
  // 운전실(트롤리 옆에 매달림)
  const cab = new THREE.Group();
  cab.position.set(GX + 4.0, GIRDER_BOT - 5.2, 0);
  trolley.add(cab);
  tb(3.4, 3.2, 3.6, 0, 0, 0, machine, cab);
  tb(3.6, 0.3, 3.8, 0, 1.75, 0, dark, cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.46, 1.5, 3.66), glass(0x6f8aa0, 0.55));
  win.position.y = 0.45;
  cab.add(win);
  const hanger = new Members();
  for (const zs of [-1, 1]) {
    hanger.add([GX + 3.0, GIRDER_BOT - 3.6, zs * 1.4], [GX + 1.9, TY + 0.2, zs * 1.4], 0.25);
    hanger.add([GX + 5.0, GIRDER_BOT - 3.6, zs * 1.4], [GX + 1.9, TY + 0.2, zs * 1.6], 0.2);
  }
  trolley.add(hanger.build(paint));

  // ── 아래 트롤리(거더 아래 레일에 매달림) ──
  const trolley2 = new THREE.Group();
  trolley2.name = 'trolley2';
  gantry.add(trolley2);
  for (const xs of [-1, 1]) tb(1.0, 1.6, 7.6, xs * (GX - 1.0), GIRDER_BOT - 2.05, 0, paint, trolley2);
  tb(2 * GX - 1.0, 1.4, 6.6, 0, GIRDER_BOT - 3.2, 0, paint, trolley2);
  const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 6.4, 20), steel);
  drum2.rotation.z = Math.PI / 2;
  drum2.position.set(0, GIRDER_BOT - 2.0, 0);
  trolley2.add(drum2);
  for (const xs of [-1, 1]) {
    const s = new THREE.Mesh(sheaveGeo, steel);
    s.position.set(xs * 1.0, PIVOT2_Y + 0.6, 0);
    trolley2.add(s);
  }

  // ── 갈고리 뭉치 ──
  const mkHook = (scale: number): THREE.Group => {
    const g = new THREE.Group();
    const add = (m: THREE.Mesh): void => {
      m.castShadow = true;
      g.add(m);
    };
    // 옆판 두 장 + 사이 활차 바퀴
    for (const zs of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 0.3), paint);
      p.position.set(0, HOOK_TOP - 1.7, zs * 0.75);
      add(p);
    }
    for (const xs of [-1, 1]) {
      const s = new THREE.Mesh(sheaveGeo, steel);
      s.position.set(xs * 1.2, HOOK_TOP - 0.6, 0);
      add(s);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.2), steel);
    cross.position.y = 0.95;
    add(cross);
    // 갈고리: 굽은 고리(토러스 일부) + 자루
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.0, 12), steel);
    shank.position.y = 0.3;
    add(shank);
    const hk = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.26, 10, 20, Math.PI * 1.45), steel);
    hk.rotation.z = Math.PI * 0.95;
    hk.position.set(0.15, -0.55, 0);
    add(hk);
    g.scale.setScalar(scale);
    return g;
  };
  const hook = mkHook(1);
  hook.name = 'hook';
  gantry.add(hook);
  const hook2 = mkHook(0.75);
  gantry.add(hook2);

  // 줄: 위 트롤리 4가닥 + 아래 트롤리 2가닥
  const ropes = new Lines(6, o.ropeR ?? 0.12, rope);
  gantry.add(ropes.mesh);

  // 움직이지 않는 문틀 부분 합치기(트롤리·갈고리·줄·바퀴·인스턴스는 그대로)
  mergeStatic(solid);
  for (const g of [trolley, trolley2, hook, hook2]) mergeStatic(g);
  // 색·거칠기만 다른 재질끼리 한 번 더 합친다(그리기 호출 줄이기, 겉모습 같음)
  for (const g of [solid, trolley, trolley2, hook, hook2]) collapseStatics(g);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const setPose = (gx: number, tz: number, hp: THREE.Vector3, t2z: number, L2: number, tilt?: { x: number; z: number }): void => {
    gantry.position.x = gx;
    trolley.position.z = tz;
    trolley2.position.z = t2z;
    // 갈고리(크레인 자리 좌표 → 문틀 좌표)
    hook.position.set(hp.x - gx, hp.y, hp.z);
    hook.rotation.set(-(tilt?.z ?? 0), 0, tilt?.x ?? 0);
    hook.updateMatrix();
    let i = 0;
    for (const zs of [-1, 1]) {
      for (const xs of [-1, 1]) {
        a.set(xs * 1.2, PIVOT_Y + 0.4, tz + zs * 1.0);
        b.set(xs * 1.2, HOOK_TOP - 0.6, 0).applyMatrix4(hook.matrix);
        ropes.set(i++, a, b);
      }
    }
    hook2.position.set(0, PIVOT2_Y - L2, t2z);
    for (const xs of [-1, 1]) {
      a.set(xs * 1.0, PIVOT2_Y + 0.6, t2z);
      b.set(xs * 0.9, PIVOT2_Y - L2 + HOOK_TOP * 0.75 - 0.4, t2z);
      ropes.set(i++, a, b);
    }
  };
  setPose(0, 0, new THREE.Vector3(0, 60, 0), -RAIL_Z + 12, 8);
  return { root, gantry, trolley, trolley2, hook, hook2, setPose, wheels, lamps };
}
