// 188 알약 세는 원판 — 정면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 188.md · 식 k188.ts. 소리 없음.
// 구멍 원판이 깔때기 밑에서 알약 한 알을 실어 나르다 아래에서 내리는 통으로 접시에 떨어뜨린다.
// 원판(구멍·구멍 속 알약)은 시계 방향 72°/초, 실음/배출 알약은 위상 u의 세계 좌표 낙하.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { circlePath, circlePts, extrude, mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k188';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

function capsule(r: number, len: number, mat: THREE.Material, name: string): THREE.Mesh {
  const c = named(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), mat), name);
  c.castShadow = true;
  c.receiveShadow = true;
  return c;
}

export default function buildD188(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDrum = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matPill = paint(0xf5f0e6, { roughness: 0.45, metalness: 0 });

  // ───────────── 고정 부품(노트판 · 뒷기둥 · 축 · 깔때기 · 내리는 통 · 접시) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.18, 0.18), matBase), 'base');
  const post = named(mesh(boxGeo(-0.12, -0.08, 0.25, 0.74, -0.06, -0.03), matSteel), 'post');
  const axle = named(mesh(cylGeo('z', 0.015, -0.06, 0.06, -0.1, 0), matDrum), 'axle');
  const hopL = named(mesh(extrude(shapeFrom([[-0.15, 0.76], [-0.13, 0.66], [-0.122, 0.66], [-0.142, 0.76]]), 0.06), matSteel), 'hopL');
  const hopR = named(mesh(extrude(shapeFrom([[-0.05, 0.76], [-0.07, 0.66], [-0.078, 0.66], [-0.058, 0.76]]), 0.06), matSteel), 'hopR');
  const chute = named(mesh(boxGeo(-0.155, 0.155, -0.005, 0.005, -0.03, 0.03), matSteel), 'chute');
  chute.position.set(0.065, 0.315, 0.05);
  chute.rotation.z = -7 * DEG;
  const trayBottom = named(mesh(boxGeo(0.23, 0.37, 0.25, 0.258, -0.05, 0.05), matSteel), 'trayBottom');
  const trayBack = named(mesh(boxGeo(0.23, 0.37, 0.25, 0.29, -0.05, -0.042), matSteel), 'trayBack');
  const trayLeft = named(mesh(boxGeo(0.23, 0.238, 0.25, 0.29, -0.05, 0.05), matSteel), 'trayLeft');
  const trayRight = named(mesh(boxGeo(0.362, 0.37, 0.25, 0.29, -0.05, 0.05), matSteel), 'trayRight');
  fixedG.add(base, post, axle, hopL, hopR, chute, trayBottom, trayBack, trayLeft, trayRight);
  const hopPill1 = capsule(0.02, 0.02, matPill, 'hopPill1');
  hopPill1.rotation.z = Math.PI / 2;
  hopPill1.position.set(-0.1, 0.715, 0);
  const hopPill2 = capsule(0.02, 0.02, matPill, 'hopPill2');
  hopPill2.rotation.z = Math.PI / 2;
  hopPill2.position.set(K.PILL_SEAT[0], K.PILL_SEAT[1], 0);
  fixedG.add(hopPill1, hopPill2);
  const trayPill1 = capsule(0.02, 0.02, matPill, 'trayPill1');
  trayPill1.rotation.z = Math.PI / 2;
  trayPill1.position.set(0.2685, 0.278, 0);
  const trayPill2 = capsule(0.02, 0.02, matPill, 'trayPill2');
  trayPill2.rotation.z = Math.PI / 2;
  trayPill2.position.set(0.3315, 0.278, 0);
  fixedG.add(trayPill1, trayPill2);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 도는 원판(축 두레 rotation.z = −θ) + 구멍 속 알약 ─────────────
  const discG = named(new THREE.Group(), 'disc');
  discG.position.set(K.DISC_C[0], K.DISC_C[1], 0);
  setMM(discG, { kind: 'wheel', axis: 'z' });
  const discShape = shapeFrom(circlePts(K.R_DISC, 48));
  discShape.holes.push(circlePath(0, K.RIDE_R, K.HOLE_R));
  discG.add(mesh(extrude(discShape, 0.03), matDrum));
  const pillRide = capsule(0.02, 0.02, matPill, 'pillRide');
  pillRide.position.set(0, K.RIDE_R, 0.016);
  discG.add(pillRide);
  g.add(discG);

  // ───────────── 배출 알약(세계 좌표, 위상마다 자리) ─────────────
  const pillDrop = capsule(0.02, 0.02, matPill, 'pillDrop');
  pillDrop.rotation.z = Math.PI / 2;
  pillDrop.visible = false;
  g.add(pillDrop);

  // ───────────── 지시선 끝 표식 ─────────────
  const tDisc = addTip('t_disc', discG, 0.1, 0.11, 0.02);
  const tHole = addTip('t_hole', discG, 0, K.RIDE_R, 0.02);
  const tPill = addTip('t_pill', pillRide, 0, 0, 0.022);
  const tHopper = addTip('t_hopper', fixedG, -0.1, 0.72, 0.031);
  const tChute = addTip('t_chute', chute, 0.04, 0.006, 0.031);
  const tTray = addTip('t_tray', trayBottom, 0.3, 0.28, 0.051);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '도는 원판', target: tDisc, k: 0.5, x: -0.38, y: 0.7, z: 0.3 },
    { st: 0, text: '깔때기', target: tHopper, k: 0.5, x: 0.1, y: 0.8, z: 0.3 },
    { st: 0, text: '받는 접시', target: tTray, k: 0.5, x: 0.38, y: 0.3, z: 0.3 },
    { st: 1, text: '구멍', target: tHole, k: 0.5, x: -0.36, y: 0.7, z: 0.3 },
    { st: 1, text: '알약', target: tPill, k: 0.5, x: 0.17, y: 0.66, z: 0.3 },
    { st: 1, text: '깔때기', target: tHopper, k: 0.5, x: -0.36, y: 0.8, z: 0.3 },
    { st: 2, text: '내리는 통', target: tChute, k: 0.5, x: 0.45, y: 0.44, z: 0.3 },
    { st: 2, text: '받는 접시', target: tTray, k: 0.5, x: 0.45, y: 0.28, z: 0.3 },
    { st: 2, text: '도는 원판', target: tDisc, k: 0.5, x: -0.15, y: 0.56, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader188');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let auto = true;   // 처음 = 자동 시연(72°/초), resetControls로 돌아옴
  let spinV = 50;    // 슬라이더 값(0 정지 ~ 200 빠르게, 50 = 자동과 같은 속도)
  let thDeg = 0;     // 누적 각(도)

  const apply = (dt: number): void => {
    const speedDeg = auto ? K.SPEED : K.speedOf(spinV);
    thDeg += speedDeg * dt;
    discG.rotation.z = -thDeg * DEG;
    const p = ((thDeg % 360) + 360) % 360;
    if (p < K.LOAD_END) {
      const u = p / K.LOAD_END;
      const hole = K.holePos(thDeg);
      hopPill2.position.set(
        K.PILL_SEAT[0] + (hole[0] - K.PILL_SEAT[0]) * u,
        K.PILL_SEAT[1] + (hole[1] - K.PILL_SEAT[1]) * u,
        0.016 * u
      );
      hopPill2.rotation.z = (Math.PI / 2) * (1 - u) + -p * DEG * u;
    } else {
      hopPill2.position.set(K.PILL_SEAT[0], K.PILL_SEAT[1], 0);
      hopPill2.rotation.z = Math.PI / 2;
    }
    pillRide.visible = p >= K.LOAD_END && p < K.REL_START;
    if (p >= K.REL_START && p < K.REL_END) {
      const u = (p - K.REL_START) / (K.REL_END - K.REL_START);
      const d = K.dropPos(u);
      pillDrop.visible = true;
      pillDrop.position.set(d[0], d[1], d[2]);
      pillDrop.rotation.z = (Math.PI / 2) * Math.min(1, u / 0.3);
    } else {
      pillDrop.visible = false;
    }
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = ((thDeg % 360) + 360) % 360;
    const phase = K.phaseOf(p);
    const out: MovementNote[] = [];
    out.push({ label: '원판 각', value: `${Math.round(p)}°` });
    out.push({ label: '나온 알', value: `${K.pillCount(tm)}알` });
    out.push({ label: '구멍', value: phase });
    out.push({ label: '단계', value: phase });
    const principle = [
      '원판이 돌면 구멍이 알약을 한 알씩 실어요.',
      '구멍 하나에 알약 한 알만 들어가요.',
      '원판 아래에서 알약이 통으로 미끄러져 접시에 떨어져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '구멍이 알약을 끝까지 실어 나르는 것으로 그렸어요(실제는 덮개 판이 지켜요).' });
    out.push({ label: '메모', value: '깔때기 속 알약을 두 알로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '세어 나온 알약을 접시 위 두 알로 그렸어요(실제는 병에 쌓여요).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '원판이 돌면 구멍이 알약을 한 알씩 실어요.', view: { pos: [0, 0.58, 1.5], target: [0, 0.45, 0] } },
      { id: 'hole', label: '구멍과 알약', hint: '구멍 하나에 알약 한 알만 들어가요.', view: { pos: [-0.1, 0.56, 0.7], target: [-0.1, 0.52, 0] } },
      { id: 'drop', label: '내보내기', hint: '원판 아래에서 알약이 통으로 미끄러져 접시에 떨어져요.', view: { pos: [0.3, 0.42, 0.65], target: [0.16, 0.3, 0] } }
    ],
    setStage,
    controls: [{ id: 'spin', label: '돌림', min: 0, max: 200, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { spin: 0 } },
      { label: '빠르게', values: { spin: 150 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'spin') return;
      auto = false;
      spinV = K.clamp(v, 0, 200);
      apply(0);
    },
    resetControls(): void {
      auto = true;
      spinV = 50;
      apply(0);
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      tm += d;
      apply(d);
    },
    view: { pos: [0, 0.58, 1.5], target: [0, 0.45, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
