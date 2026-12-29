// 189 찍어 누르는 프레스 — 정면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 189.md · 식 k189.ts. 소리 없음.
// 무거운 바퀴(크랭크축 뒤)가 돈 θ가 크랭크 핀 → 연결봉(0.28 고정) → 누름대 왕복으로 이어지고,
// 누름대 아래면이 물건에 닿는 순간 물건이 눌린다. C형 몸통(등뼈·팔)·하판 몰드대·안내 띠는 고정.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { annularSector, extrude, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k189';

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

export default function buildD189(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matBrass = paint(0xc9964e, { roughness: 0.4, metalness: 0.4 });

  // ───────────── 고정 부품(노트판 · C 몸통 · 하판 · 안내 띠 · 몰드 · 축) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.42, 0.34, 0.18, 0.25, -0.18, 0.18), matBase), 'base');
  const backbone = named(mesh(boxGeo(-0.34, -0.24, 0.25, 0.9, -0.05, 0.05), matBody), 'backbone');
  const topArm = named(mesh(boxGeo(-0.34, 0.16, 0.8, 0.88, -0.05, 0.05), matBody), 'topArm');
  const table = named(mesh(boxGeo(-0.34, 0.2, 0.25, 0.31, -0.05, 0.05), matSteel), 'table');
  const guide = named(mesh(boxGeo(-0.24, -0.22, 0.35, 0.72, -0.03, 0.03), matSteel), 'guide');
  const die = named(mesh(boxGeo(0, 0.12, 0.31, 0.33, -0.04, 0.04), matSteel), 'die');
  const shaftX = named(mesh(cylGeo('x', 0.012, 0.03, 0.3, 0.72, 0), matSteel), 'shaftX');
  const shaftZ = named(mesh(cylGeo('z', 0.012, -0.08, 0, 0.3, 0.72), matSteel), 'shaftZ');
  const bearing = named(mesh(boxGeo(0.12, 0.18, 0.68, 0.76, -0.03, 0.03), matSteel), 'bearing');
  fixedG.add(base, backbone, topArm, table, guide, die, shaftX, shaftZ, bearing);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 무거운 바퀴(축 끝, 팔 밖) — 축 두레 −θ ─────────────
  const flyG = named(new THREE.Group(), 'flywheel');
  flyG.position.set(0.3, 0.72, -0.08);
  setMM(flyG, { kind: 'wheel', axis: 'z' });
  flyG.add(mesh(extrude(annularSector(0.095, 0.13, 0, Math.PI * 2), 0.05), matSteel));
  for (let k = 0; k < 4; k++) {
    const spoke = mesh(boxGeo(-0.012, 0.012, 0.02, 0.1, -0.015, 0.015), matBody);
    spoke.rotation.z = (k * Math.PI) / 2;
    flyG.add(spoke);
  }
  flyG.add(mesh(cylGeo('z', 0.03, -0.025, 0.025, 0, 0), matSteel));
  g.add(flyG);

  // ───────────── 크랭크 웹·핀(크랭크축 앞, 바퀴와 같은 각 −θ) ─────────────
  const crankG = named(new THREE.Group(), 'crank');
  crankG.position.set(K.CRANK_C[0], K.CRANK_C[1], 0);
  crankG.add(mesh(boxGeo(-0.015, 0.015, -0.01, 0.05, 0.005, 0.035), matBody));
  crankG.add(named(mesh(cylGeo('z', 0.008, 0.02, 0.036, 0, K.RC), glow(0xe0392e, 0.9)), 'crankPin'));
  g.add(crankG);

  // ───────────── 연결봉(매 프레임 중앙·기움) ─────────────
  const rod = named(mesh(boxGeo(-0.012, 0.012, -0.14, 0.14, -0.012, 0.012), matSteel), 'rod');
  g.add(rod);

  // ───────────── 누름대(매 프레임 y) + 물건(눌림) ─────────────
  const ramG = named(new THREE.Group(), 'ram');
  ramG.add(mesh(boxGeo(-0.02, 0.14, -0.04, 0, -0.04, 0.04), matBody));
  ramG.add(mesh(boxGeo(0.045, 0.075, 0, 0.03, -0.015, 0.015), matBody));
  ramG.add(mesh(boxGeo(-0.225, -0.02, -0.015, 0.015, -0.02, 0.02), matBody));
  g.add(ramG);
  const work = named(mesh(boxGeo(0, 0.12, 0, 1, -0.04, 0.04), matBrass), 'work');
  work.position.y = 0.33;
  work.scale.y = 0.03;
  g.add(work);

  // ───────────── 지시선 끝 표식 ─────────────
  const tFly = addTip('t_fly', flyG, 0.09, 0.09, 0.03);
  const tPin = addTip('t_pin', fixedG, 0.06, 0.72, 0.04);
  const tRod = addTip('t_rod', rod, 0, 0, 0.013);
  const tRam = addTip('t_ram', ramG, 0.06, -0.04, 0.041);
  const tTable = addTip('t_table', table, 0.1, 0.31, 0.051);
  const tWork = addTip('t_work', work, 0.06, 0.9, 0.041);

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
    { st: 0, text: '도는 바퀴', target: tFly, k: 0.5, x: 0.34, y: 0.86, z: 0.3 },
    { st: 0, text: '누름대', target: tRam, k: 0.5, x: -0.36, y: 0.54, z: 0.3 },
    { st: 0, text: '하판 몰드', target: tTable, k: 0.5, x: 0.34, y: 0.28, z: 0.3 },
    { st: 1, text: '도는 바퀴', target: tFly, k: 0.5, x: 0.3, y: 0.88, z: 0.3 },
    { st: 1, text: '크랭크 핀', target: tPin, k: 0.5, x: -0.2, y: 0.62, z: 0.3 },
    { st: 1, text: '연결봉', target: tRod, k: 0.5, x: 0.32, y: 0.46, z: 0.3 },
    { st: 2, text: '누름대', target: tRam, k: 0.5, x: 0.32, y: 0.48, z: 0.3 },
    { st: 2, text: '물건', target: tWork, k: 0.5, x: -0.15, y: 0.3, z: 0.3 },
    { st: 2, text: '하판 몰드', target: tTable, k: 0.5, x: 0.3, y: 0.24, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader189');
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
  let thDeg = 0;     // 바퀴 누적 각(도)

  const apply = (dt: number): void => {
    const speedDeg = auto ? K.SPEED : K.speedOf(spinV);
    thDeg += speedDeg * dt;
    flyG.rotation.z = -thDeg * DEG;
    crankG.rotation.z = -thDeg * DEG;
    ramG.position.y = K.yRam(thDeg);
    const pose = K.rodPose(thDeg);
    rod.position.set(pose.x, pose.y, pose.z);
    rod.rotation.z = pose.rot;
    work.scale.y = K.workH(thDeg);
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
    const phase = K.phaseOf(thDeg);
    const out: MovementNote[] = [];
    out.push({ label: '바퀴', value: `${Math.round(p)}°` });
    out.push({ label: '누름대 아래', value: `${K.ramBottom(thDeg).toFixed(3)}칸` });
    out.push({ label: '프레스', value: phase });
    out.push({ label: '단계', value: phase });
    const principle = [
      '무거운 바퀴가 돌면 크랭크가 누름대를 내리찍어요.',
      '바퀴에 모인 힘이 한순간에 쓰여요.',
      '내리찍은 누름대가 물건을 눌러 만들어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실제는 모터와 벨트가 바퀴를 돌려요(모형은 바퀴가 계속 돌아요).' });
    out.push({ label: '메모', value: '누름대가 물건에 닿는 순간에만 물건이 살짝 눌려요.' });
    out.push({ label: '메모', value: '프레스 몸통을 C형 등뼈·팔로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '무거운 바퀴가 돌면 크랭크가 누름대를 내리찍어요.', view: { pos: [0, 0.62, 1.8], target: [-0.02, 0.5, 0] } },
      { id: 'wheel', label: '바퀴와 크랭크', hint: '바퀴에 모인 힘이 한순간에 쓰여요.', view: { pos: [0.06, 0.75, 0.65], target: [0.06, 0.66, 0] } },
      { id: 'press', label: '누르는 순간', hint: '내리찍은 누름대가 물건을 눌러 만들어요.', view: { pos: [0.1, 0.42, 0.7], target: [0.06, 0.36, 0] } }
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
    view: { pos: [0, 0.62, 1.8], target: [-0.02, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
