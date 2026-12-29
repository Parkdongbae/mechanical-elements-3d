// 183 관절 각도 읽는 구멍 원판 — 수평 턴테이블(위에서 내려다보는 자리). 설계표 183.md · 식 k183.ts. 소리 없음.
// 팔이 돌면 구멍 원판이 함께 돌고, 구멍으로 빛이 내려올 때마다 두 센서가 켜진다(겹슬릿 — 15° 어긋남).
// 구멍 뚫린 판은 shape(y = −world z)를 extrude한 뒤 rotation.x = −π/2로 눕힌다(158 패턴).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k183';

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

// 구멍 뚫린 수평 원판: 모양 점 (sx, sy) → 세계 (sx, y, −sy)
function discGeo(holes: [number, number, number][]): THREE.Mesh {
  const pts: [number, number][] = [];
  for (let i = 0; i < 48; i++) pts.push([0.15 * Math.cos((i * 7.5) * DEG), 0.15 * Math.sin((i * 7.5) * DEG)]);
  const shape = shapeFrom(pts);
  for (const [hx, hy, hr] of holes) shape.holes.push(new THREE.Path().absarc(hx, hy, hr, 0, Math.PI * 2, true));
  const m = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), matDisc());
  m.rotation.x = -Math.PI / 2;
  return m;
}
function matDisc(): THREE.Material {
  return paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
}

export default function buildD183(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDark = paint(0x2f2f38, { roughness: 0.6, metalness: 0.05 });

  // ───────────── 고정 부품(노트판 · 축 기둥 · 축 핀 · 전구 팔 · 센서 받침) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.32, 0.32), matBase), 'base');
  const axisPost = named(mesh(cylGeo('y', 0.035, 0.25, 0.42), matSteel), 'axisPost');
  axisPost.position.set(0, 0, 0);
  const axisPin = named(mesh(cylGeo('y', 0.018, 0.42, 0.475), matSteel), 'axisPin');
  fixedG.add(base, axisPost, axisPin);
  const lampArm = named(new THREE.Group(), 'lampArm');
  const lampPost = named(mesh(boxGeo(-0.22, -0.18, 0.25, 0.62, -0.14, -0.1), matSteel), 'lampPost');
  const armBar = named(mesh(boxGeo(-0.06, 0.06, -0.02, 0.02, -0.02, 0.02), matSteel), 'armBar');
  lampArm.add(lampPost, armBar);
  g.add(fixedG, lampArm);

  // ───────────── 구멍 원판 + 관절 팔(한 몸 두레, rotation.y = θ) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(0, 0.45, 0);
  setMM(leverG, { kind: 'wheel', axis: 'y' });
  const disc = discGeo([
    [0, 0, 0.02],
    ...Array.from({ length: 12 }, (_, i) => [0.12 * Math.cos(i * 30 * DEG), -0.12 * Math.sin(i * 30 * DEG), 0.016] as [number, number, number]),
    ...Array.from({ length: 12 }, (_, i) => [0.08 * Math.cos(i * 30 * DEG), -0.08 * Math.sin(i * 30 * DEG), 0.016] as [number, number, number]),
  ]);
  disc.position.y = -0.01;
  const arm = named(mesh(boxGeo(0.025, 0.28, -0.012, 0.012, -0.012, 0.012), matSteel), 'arm');
  const handle = named(mesh(cylGeo('y', 0.02, 0, 0.05), matSteel), 'handle');
  handle.position.set(0.26, 0.007, 0); // 팔 위에 0.005 묻혀 서 있다(뜨지 않게)
  leverG.add(disc, arm, handle);
  g.add(leverG);

  // ───────────── 센서 받침(판 아래) + 전구 · 센서 · 빛 두 곳 ─────────────
  const sensorPlate = named(mesh(boxGeo(-0.16, -0.05, 0.4, 0.42, -0.12, 0.02), matSteel), 'sensorPlate');
  const plateLeg = named(mesh(boxGeo(-0.16, -0.14, 0.25, 0.4, -0.11, -0.07), matSteel), 'plateLeg');
  fixedG.add(sensorPlate, plateLeg);
  const lampY = 0.475, beamY0 = 0.425, beamY1 = 0.48; // 빛 윗단 0.005 는 전구에 묻힘
  const POS: [number, number][] = [[-0.113, -0.041], [-0.0655, -0.0459]]; // A(200°, r 0.12) · B(215°, r 0.08)
  const lamps: THREE.Mesh[] = [];
  const beams: { on: THREE.Mesh; stubTop: THREE.Mesh; stubBot: THREE.Mesh }[] = [];
  let lightTip: THREE.Mesh | null = null;
  POS.forEach(([lx, lz], k) => {
    lamps.push(named(mesh(boxGeo(lx - 0.01, lx + 0.01, lampY, lampY + 0.02, lz - 0.01, lz + 0.01), glow(0xe0392e, 0.9)), `lamp${k}`));
    const stem = named(mesh(boxGeo(lx - 0.004, lx + 0.004, 0.475, 0.51, lz - 0.004, lz + 0.004), matSteel), `lampStem${k}`);
    g.add(lamps[k]!, stem);
    const on = named(mesh(cylGeo('y', 0.01, beamY0, beamY1, lx, lz), glow(0xffd24a, 0.9)), `beamOn${k}`);
    const stubTop = named(mesh(cylGeo('y', 0.01, 0.455, beamY1, lx, lz), matDark), `beamStubT${k}`);
    const stubBot = named(mesh(cylGeo('y', 0.01, beamY0, 0.445, lx, lz), matDark), `beamStubB${k}`);
    on.visible = false;
    g.add(on, stubTop, stubBot);
    beams.push({ on, stubTop, stubBot });
    if (k === 0) lightTip = addTip('t_light', on, lx, 0.45, lz); // 빈 기하에 자리가 구워졌다 — 절대 좌표
  });
  g.add(lamps[0]!, lamps[1]!);
  const sens = (p: [number, number], nm: string): THREE.Mesh =>
    named(mesh(boxGeo(p[0] - 0.01, p[0] + 0.01, 0.415, 0.435, p[1] - 0.01, p[1] + 0.01), matSteel), nm);
  g.add(sens(POS[0]!, 'sensorA'), sens(POS[1]!, 'sensorB'));
  // 전구 팔을 A·B 위로: 팔 막대 자리 맞춤(뒷기둥 윗면 → 두 전구 사이 위, 전구 윗면과 0.01 틈)
  armBar.position.set(-0.1446, 0.525, -0.0817);
  armBar.rotation.y = -Math.atan2(0.0766, 0.1108);
  armBar.scale.x = Math.hypot(0.1108, 0.0766) / 0.12;

  // ───────────── 지시선 끝 표식 ─────────────
  const tArm = addTip('t_arm', arm, 0.22, 0.013, 0.013);
  const tDisc = addTip('t_disc', leverG, 0.05, 0.012, 0.07);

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
    { st: 0, text: '관절 팔', target: tArm, k: 0.5, x: 0.42, y: 0.62, z: 0.3 },
    { st: 0, text: '구멍 원판', target: tDisc, k: 0.5, x: -0.42, y: 0.72, z: 0.3 },
    { st: 0, text: '빛', target: lightTip, k: 0.5, x: -0.35, y: 0.28, z: 0.3 },
    { st: 1, text: '구멍 원판', target: tDisc, k: 0.5, x: -0.24, y: 0.72, z: 0.12 },
    { st: 1, text: '빛', target: lightTip, k: 0.5, x: -0.3, y: 0.3, z: 0.26 },
    { st: 1, text: '관절 팔', target: tArm, k: 0.5, x: 0.26, y: 0.6, z: 0.1 },
    { st: 2, text: '빛', target: lightTip, k: 0.5, x: -0.42, y: 0.7, z: 0.3 },
    { st: 2, text: '관절 팔', target: tArm, k: 0.5, x: 0.14, y: 0.55, z: 0.12 },
    { st: 2, text: '구멍 원판', target: tDisc, k: 0.5, x: 0.08, y: 0.72, z: 0.15 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader183');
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
  let jointV = 0;
  let manual = false;

  const apply = (): void => {
    const u = manual ? jointV / 100 : Math.sin((2 * Math.PI * K.mod(tm, K.T)) / K.T);
    const dirSign = manual ? 0 : Math.cos((2 * Math.PI * K.mod(tm, K.T)) / K.T);
    const p = K.state183(u, dirSign);
    leverG.rotation.y = p.th * DEG;
    beams.forEach((b, k) => {
      const lit = k === 0 ? p.onA : p.onB;
      b.on.visible = lit;
      b.stubTop.visible = !lit;
      b.stubBot.visible = !lit;
    });
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = manual ? jointV / 100 : Math.sin((2 * Math.PI * K.mod(tm, K.T)) / K.T);
    const dirSign = manual ? 0 : Math.cos((2 * Math.PI * K.mod(tm, K.T)) / K.T);
    const p = K.state183(u, dirSign);
    const out: MovementNote[] = [];
    out.push({ label: '관절 각', value: `${p.th.toFixed(1)}°` });
    out.push({ label: '빛 A', value: p.onA ? '켬' : '꺼짐' });
    out.push({ label: '빛 B', value: p.onB ? '켬' : '꺼짐' });
    out.push({ label: '방향', value: p.dir });
    const principle = [
      '팔이 돌면 구멍이 빛 아래를 지나가요.',
      '구멍을 지날 때마다 빛이 켜져 각도를 세어요.',
      '두 빛 중 먼저 켜지는 쪽으로 방향을 알아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '구멍을 24개(12+12)로 줄여 그렸어요(실제는 수백 개 슬릿이에요).' });
    out.push({ label: '메모', value: '빛을 전구와 선 하나로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '관절 팔을 막대 하나로 줄여 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '팔이 돌면 구멍이 빛 아래를 지나가요.', view: { pos: [0.3, 1.15, 1.35], target: [0, 0.45, 0] } },
      { id: 'disc', label: '구멍 원판', hint: '구멍을 지날 때마다 빛이 켜져 각도를 세어요.', view: { pos: [0.05, 0.95, 0.7], target: [0, 0.45, 0] } },
      { id: 'dir', label: '방향', hint: '두 빛 중 먼저 켜지는 쪽으로 방향을 알아요.', view: { pos: [-0.3, 0.95, 0.65], target: [-0.1, 0.45, -0.05] } }
    ],
    setStage,
    controls: [{ id: 'joint', label: '관절', min: -100, max: 100, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '반시계', values: { joint: 100 } },
      { label: '가운데', values: { joint: 0 } },
      { label: '시계', values: { joint: -100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'joint') return;
      manual = true;
      jointV = K.clamp(v, -100, 100);
      apply();
    },
    resetControls(): void {
      manual = false;
      jointV = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      if (!manual) tm += dt * speed;
      apply();
    },
    view: { pos: [0.3, 1.15, 1.35], target: [0, 0.45, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
