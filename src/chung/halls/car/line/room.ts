// 방 안 큰 라인 모형(실물에 가까운 크기): 컨베이어 위에 공정이 다른 포니 네 대
// ① 용접 지그 속 맨 철 차체 → ② 도장 부스 속 칠한 차체 → ③ 의장(엔진·차축·좌석·유리, 문·바퀴는 곁에) → ④ 검사 조명 틀 속 완성 차.
// 작업자 인형(얼굴 없음)·매단 용접 집게·체인 호이스트·작업대·부품 선반. 공정 간판과 바닥 흐름 화살표.

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../mergePanels';
import { Particles } from '../../../../musk/kit/fx';
import { textPlane } from '../../../../musk/kit/text';
import { LINE_TEXT } from './data';
import { LineCar } from './linecar';
import type { PonyRig } from './pony';
import {
  LineMats, worker, poseWorker, conveyorFrame, conveyorSlats, overheadBeam, weldGun, weldJig, paintBooth,   chainHoist, workbench, rack, tireGeo, inspectArch, stepSignTex, arrowStripTex, SLAT_Y, CONV_W, type Worker
} from './props';

const R = LINE_TEXT.room;

export interface RoomLine {
  group: THREE.Group;
  /** 충돌·지도에 쓸 바깥 상자 [x0, z0, x1, z1] */
  box: [number, number, number, number];
  update(dt: number, t: number): void;
  dispose(): void;
}

/** 공정 자리(방 x) */
export const ROOM_ST = [0.4, 5.7, 11.1, 16.4];

/** 같은 모양 재질(색·금속·거칠기·발광·투명이 같은 것)을 하나로 바꾼다 — 바꿔서 쓰이지 않게 된 재질을 돌려준다 */
function shareMaterials(root: THREE.Object3D): THREE.Material[] {
  const canon = new Map<string, THREE.Material>();
  const used = new Set<THREE.Material>();
  const all = new Set<THREE.Material>();
  const key = (m: THREE.Material): string => {
    const s = m as THREE.MeshPhysicalMaterial;
    return [m.type, s.color?.getHex(), s.emissive?.getHex(), s.emissiveIntensity, s.metalness, s.roughness, m.opacity, m.transparent, m.side, s.clearcoat ?? 0, s.map?.uuid ?? '', s.roughnessMap ? 1 : 0].join('|');
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const m = mesh.material;
    all.add(m);
    const k = key(m);
    let c = canon.get(k);
    if (!c) canon.set(k, (c = m));
    mesh.material = c;
    used.add(c);
  });
  return [...all].filter((m) => !used.has(m));
}

export function buildRoomLine(opts: { x0: number; x1: number; z: number; color: number; makeRig: (color: number) => PonyRig; paint: number }): RoomLine {
  const m = new LineMats();
  const g = new THREE.Group();
  g.name = 'line-room';
  const { x0, x1, z } = opts;
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const stat = new THREE.Group();
  g.add(stat);

  // 컨베이어
  const fr = conveyorFrame(m, len);
  fr.position.set(cx, 0, z);
  stat.add(fr);
  const slats = conveyorSlats(len);
  slats.mesh.position.x = cx;
  slats.mesh.position.z = z;
  g.add(slats.mesh);

  // 차 네 대(공정별)
  const cars: LineCar[] = [];
  const stages: ((c: LineCar) => void)[] = [
    (c) => c.finish('weld'),
    (c) => {
      c.finish('weld');
      c.finish('paint', opts.paint);
    },
    (c) => {
      for (const s of ['weld', 'engine', 'axle', 'seat', 'glass'] as const) c.finish(s);
      c.finish('paint', opts.paint);
    },
    (c) => {
      for (const s of ['weld', 'engine', 'axle', 'seat', 'glass', 'door', 'wheel'] as const) c.finish(s);
      c.finish('paint', opts.paint);
      c.setLowered(1);
      c.lights(true, false);
    }
  ];
  const carsG = new THREE.Group();
  carsG.name = 'line-room-cars';
  g.add(carsG);
  ROOM_ST.forEach((sx, i) => {
    const c = new LineCar(m, opts.makeRig(opts.paint));
    c.root.position.set(sx, SLAT_Y, z);
    stages[i]!(c);
    carsG.add(c.root);
    cars.push(c);
  });

  // 머리 위 들보(앞 쪽) + 공정 간판
  const beamY = 4.3;
  stat.add(overheadBeam(m, len, beamY, z));
  for (const sx of [x0 + 0.6, cx, x1 - 0.6]) {
    const hang = new THREE.Mesh(new THREE.BoxGeometry(0.08, 7 - beamY - 0.15, 0.08), m.frame);
    hang.position.set(sx, (7 + beamY + 0.15) / 2, z);
    stat.add(hang);
  }
  const signMats: THREE.Material[] = [];
  const col = '#' + opts.color.toString(16).padStart(6, '0');
  ROOM_ST.forEach((sx, i) => {
    const tex = stepSignTex(R.groups[i]!.slice(0, 1), R.groups[i]!.slice(2), R.groupNotes[i]!, col);
    const sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    sm.color.setScalar(0.9);
    signMats.push(sm);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.9), sm);
    sign.position.set(sx, beamY - 0.75, z + 0.06);
    g.add(sign);
    for (const dx of [-0.9, 0.9]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 4), m.cable);
      w.position.set(sx + dx, beamY - 0.12 - 0.19 + 0.02, z);
      stat.add(w);
    }
  });

  // ① 용접: 지그 + 매단 집게 둘 + 작업자 둘
  const s0 = ROOM_ST[0]!;
  const jig = weldJig(m);
  jig.position.set(s0, SLAT_Y, z);
  stat.add(jig);
  for (const [dx, dz] of [
    [-0.6, 1.0],
    [0.8, -1.0]
  ] as const) {
    const gun = weldGun(m, beamY - 2.0);
    gun.position.set(s0 + dx, beamY - 0.15, z + dz);
    stat.add(gun);
  }
  const workers: { w: Worker; k: number; ph: number }[] = [];
  const addWorker = (x: number, zz: number, yaw: number, k: number, alt = false): Worker => {
    const w = worker(m, alt);
    w.group.position.set(x, 0, zz);
    w.group.rotation.y = yaw;
    g.add(w.group);
    workers.push({ w, k, ph: workers.length * 1.7 });
    return w;
  };
  addWorker(s0 - 0.6, z + 1.65, Math.PI, 1);
  addWorker(s0 + 0.8, z - 1.65, 0, 1, true);
  const sparks = new Particles({ kind: 'glow', count: 120, rate: 80, life: [0.15, 0.5], size: [0.09, 0.02], velocity: [0, 1.4, 0], spread: 2.6, gravity: -9.8, drag: 0.3, radius: 0.04, opacity: 1, color: 0xffb347 });
  sparks.position.set(s0 - 0.6, 1.1, z + 0.78);
  g.add(sparks);

  // ② 도장 부스 + 작업자(분무 총) + 안개
  const s1 = ROOM_ST[1]!;
  const booth = paintBooth(m, 4.8, 3.6, 3.1);
  booth.position.set(s1, 0, z);
  stat.add(booth);
  addWorker(s1 + 0.4, z - 1.3, 0, 0.7, true);
  const mist = new Particles({ kind: 'smoke', count: 90, rate: 26, life: [0.6, 1.4], size: [0.15, 0.7], velocity: [0, 0.2, 0.9], spread: 0.35, gravity: 0.05, drag: 1.2, radius: 0.06, opacity: 0.35, color: opts.paint });
  mist.position.set(s1 + 0.45, 1.2, z - 0.85);
  g.add(mist);
  const gunP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.22), m.dark);
  gunP.position.set(s1 + 0.45, 1.18, z - 0.95);
  stat.add(gunP);

  // ③ 의장: 승강대(차 아래), 문 선반, 타이어 더미, 체인 호이스트에 매단 엔진, 작업대, 작업자 둘
  const s2 = ROOM_ST[2]!;
  const dr = rack(m, 1.8, 1.4, 0.5);
  dr.position.set(s2 - 0.6, 0, z - 2.1);
  stat.add(dr);
  // 문 판(선반에 기대 세운 칠한 문 넷)
  const doorMat = new THREE.MeshStandardMaterial({ color: opts.paint, metalness: 0.35, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.04), doorMat);
    d.position.set(s2 - 1.2 + i * 0.4, 0.95 + (i % 2) * 0.02, z - 2.1 + 0.05 * (i % 2));
    d.rotation.y = 0.0;
    d.rotation.x = -0.12;
    stat.add(d);
  }
  const tg = tireGeo();
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(tg, m.rubber);
    t.rotation.z = Math.PI / 2;
    t.position.set(s2 + 1.5, 0.09 + i * 0.18, z - 2.2);
    stat.add(t);
  }
  // 엔진 대기 자리: 호이스트에 매단 엔진·변속기
  const hoistBeam = overheadBeam(m, 3.2, 3.6, z - 3.4);
  hoistBeam.position.x = s2 - 1.4;
  stat.add(hoistBeam);
  for (const dx of [-1.5, 1.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.45, 0.12), m.yellow);
    leg.position.set(s2 - 1.4 + dx, 1.725, z - 3.4);
    stat.add(leg);
  }
  const hoist = chainHoist(m, 1.3);
  hoist.group.position.set(s2 - 1.6, 3.45, z - 3.4);
  stat.add(hoist.group);
  const eng = new THREE.Group();
  const blk = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.42), m.engine);
  blk.position.y = -0.3;
  eng.add(blk);
  const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.6, 14), m.engine);
  gb.rotation.z = Math.PI / 2;
  gb.position.set(0.55, -0.36, 0);
  eng.add(gb);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.36), m.dark);
  hd.position.y = -0.04;
  eng.add(hd);
  eng.position.set(s2 - 1.6, 3.45 - 0.45 - 1.3 - 0.15, z - 3.4);
  stat.add(eng);
  const bench = workbench(m, 1.6);
  bench.position.set(s2 - 3.0, 0, z - 2.0);
  stat.add(bench);
  addWorker(s2 + 0.2, z - 1.35, 0, 0.8);
  addWorker(s2 - 1.1, z + 1.45, Math.PI, 0.6, true);

  // ④ 검사: 조명 틀 + 작업자(점검)
  const s3 = ROOM_ST[3]!;
  const arch = inspectArch(m, 3.0, 2.5);
  arch.position.set(s3 + 0.9, SLAT_Y, z);
  stat.add(arch);
  const chk = addWorker(s3 - 1.3, z + 1.55, Math.PI * 0.85, 0.25);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.02), m.wood);
  board.position.set(0, -0.5, 0.1);
  chk.armR.add(board);

  // 바닥 흐름 화살표 띠(라인 앞쪽, 차 흐르는 방향 +x)
  const at = arrowStripTex();
  at.repeat.set(len / 1.0, 1);
  const arrowMat = new THREE.MeshBasicMaterial({ map: at, transparent: true, depthWrite: false });
  const arrows = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), arrowMat);
  arrows.rotation.x = -Math.PI / 2;
  arrows.position.set(cx, 0.014, z + CONV_W / 2 + 0.75);
  arrows.renderOrder = 1;
  g.add(arrows);
  const flow = textPlane(`${R.flow} →`, 0.22, { color: '#1d232b', bg: 'rgba(232,178,31,0.95)', weight: 900, size: 56 });
  flow.rotation.x = -Math.PI / 2;
  flow.position.set(x0 + 1.2, 0.016, z + CONV_W / 2 + 1.35);
  g.add(flow);
  // 「단순하게 나타냈어요」 받침 판(라인 끝)
  // 들보 앞면 글 띠: 왼쪽 = 이름, 오른쪽 = 「단순하게 나타냈어요」
  const title = textPlane(`${R.title} · ${R.real}`, 0.24, { color: '#ffffff', bg: 'rgba(14,18,24,0.92)', weight: 800, size: 52 });
  title.position.set(x0 + 4.2, beamY + 0.02, z + 0.115);
  g.add(title);
  const simple = textPlane(R.simple, 0.22, { color: '#ffd9a8', bg: 'rgba(14,18,24,0.92)', weight: 700, size: 48 });
  simple.position.set(x1 - 4.6, beamY + 0.02, z + 0.115);
  g.add(simple);

  mergeStatic(stat);
  collapseStatics(stat); // 색·거칠기만 다른 재질끼리 한 메시로(그리기 호출 줄이기, 겉모습 같음)
  // 작업자: 다리·몸통은 자세가 늘 같다(팔만 움직임) — 한 번 자세를 잡고 모두 한 메시로 합친다(팔 묶음은 그대로 남김)
  {
    const wg = new THREE.Group();
    wg.name = 'line-workers';
    g.add(wg);
    for (const { w, k, ph } of workers) {
      poseWorker(w, k, 0, ph);
      wg.add(w.group);
    }
    mergeStatic(
      wg,
      workers.flatMap(({ w }) => [w.armL, w.armR])
    );
    // 멀리서는 작업자를 숨긴다(자동차관 index 의 거리 단순화 목록에 넣음)
    const list = (g.userData.carLod ??= []) as { objs: THREE.Object3D[]; x: number; z: number; r: number }[];
    list.push({ objs: [wg], x: cx, z, r: 32 });
  }
  // 네 대의 같은 재질을 하나로 모은 뒤 재질별로 합친다(움직이지 않는 방 안 모형 — 그리기 호출 줄이기)
  // 숨긴 부품(아직 붙지 않은 것)은 합치기 전에 뺀다 — mergeStatic 은 부모가 숨었는지 보지 않는다
  const hidden: THREE.Object3D[] = [];
  carsG.traverse((o) => {
    if (!o.visible) hidden.push(o);
  });
  for (const o of hidden) o.removeFromParent();
  const dropMats = shareMaterials(carsG);
  mergeStatic(carsG);
  collapseStatics(carsG); // 색·거칠기만 다른 재질끼리 한 메시로(그리기 호출 줄이기, 겉모습 같음)

  let gunT = 0;
  return {
    group: g,
    box: [x0 - 0.2, z - 3.8, x1 + 0.2, z + 3.8],
    update(dt: number, t: number) {
      for (const { w, k, ph } of workers) poseWorker(w, k, t, ph);
      gunT += dt;
      // 용접 불꽃: 2초마다 1초씩
      sparks.emitting = gunT % 2.4 < 1.1;
      sparks.update(dt);
      mist.update(dt);
    },
    dispose() {
      for (const c of cars) c.dispose();
      dropMats.forEach((x) => x.dispose());
      m.dispose();
      signMats.forEach((s) => s.dispose());
      doorMat.dispose();
      arrowMat.dispose();
    }
  };
}
