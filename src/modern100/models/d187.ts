// 187 레미콘 차의 도는 통 — 옆모습(x 오른쪽 = 배출구, 낮은 쪽). 설계표 187.md · 식 k187.ts. 소리 없음.
// 반 관(위가 트인 통)은 고정하고 테·나선 날개만 축 두레로 돈다. 재료 덩어리는 통 안 낮은 면에 고정.
// 자동 시연: 섞기 5초(+60°/s) → 내보내기 5초(−90°/s) 반복. 슬라이더로 방향·속도 고정.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, named } from '../kit/k001b';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k187';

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

export default function buildD187(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDrum = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matMix = paint(0x8a95a0, { roughness: 0.7, metalness: 0 });

  // ───────────── 고정 부품(노트판 · 받침 대 · 구동 장치 · 받이 · 방향 화살표) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.2, 0.2), matBase), 'base');
  // 받침 대: 윗면 네 점이 통 밑면 기울기(−0.213) 위 — calc v2의 본 숫자
  const saddleA = named(mesh(extrude(shapeFrom([[-0.11, 0.25], [-0.07, 0.25], [-0.07, 0.45], [-0.11, 0.458]]), 0.16), matSteel), 'saddleA');
  const saddleB = named(mesh(extrude(shapeFrom([[0.1, 0.25], [0.14, 0.25], [0.14, 0.405], [0.1, 0.4135]]), 0.16), matSteel), 'saddleB');
  const motorBox = named(mesh(boxGeo(-0.42, -0.3, 0.6, 0.72, -0.05, 0.05), matDrum), 'motorBox');
  const shaft = named(mesh(boxGeo(-0.3, -0.17, 0.6, 0.64, -0.02, 0.02), matSteel), 'shaft');
  const hopper = named(mesh(boxGeo(0.32, 0.46, 0.25, 0.3, -0.1, 0.1), matSteel), 'hopper');
  fixedG.add(base, saddleA, saddleB, motorBox, shaft, hopper);
  const arrowMix = named(new THREE.Group(), 'arrowMix');
  arrowMix.add(mesh(boxGeo(-0.06, 0.06, -0.008, 0.008, -0.008, 0.008), glow(0xffd24a, 0.9)));
  const tipM = mesh(new THREE.ConeGeometry(0.018, 0.05, 12), glow(0xffd24a, 0.9));
  tipM.rotation.z = -Math.PI / 2;
  tipM.position.x = 0.08;
  arrowMix.add(tipM);
  arrowMix.position.set(0.06, 0.82, 0);
  const arrowOut = named(new THREE.Group(), 'arrowOut');
  arrowOut.add(mesh(boxGeo(-0.06, 0.06, -0.008, 0.008, -0.008, 0.008), glow(0xffd24a, 0.9)));
  const tipO = mesh(new THREE.ConeGeometry(0.018, 0.05, 12), glow(0xffd24a, 0.9));
  tipO.rotation.z = Math.PI / 2;
  tipO.position.x = -0.08;
  arrowOut.add(tipO);
  arrowOut.position.set(0.06, 0.82, 0);
  arrowOut.visible = false;
  fixedG.add(arrowMix, arrowOut);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 도는 통(틀: 축 기움 z) — 반 관 몸통은 고정, 테·나선은 spinG가 축 두레 회전 ─────────────
  const drumG = named(new THREE.Group(), 'drum');
  drumG.position.set(-0.15, 0.62, 0);
  drumG.rotation.z = K.AXIS_ANG * DEG;
  // 반 관: 아래쪽 반원(180°→360°) 단면을 길이 0.5로 압출 — 트인 면이 위로
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (180 + i * 11.25) * DEG;
    pts.push([0.15 * Math.cos(a), 0.15 * Math.sin(a)]);
  }
  for (let i = 16; i >= 0; i--) {
    const a = (180 + i * 11.25) * DEG;
    pts.push([0.13 * Math.cos(a), 0.13 * Math.sin(a)]);
  }
  const shell = mesh(extrude(shapeFrom(pts), 0.5), matDrum);
  shell.rotation.y = Math.PI / 2;
  shell.position.x = 0.25;
  drumG.add(shell);
  const spinG = named(new THREE.Group(), 'spin');
  setMM(spinG, { kind: 'wheel', axis: 'x' });
  drumG.add(spinG);
  for (const xx of [0, 0.5]) {
    const rim = named(mesh(new THREE.TorusGeometry(0.155, 0.012, 10, 36), matSteel), `rim${xx}`);
    rim.position.x = xx;
    rim.rotation.y = Math.PI / 2;
    spinG.add(rim);
  }
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number): THREE.Vector3 {
      const a = t * Math.PI * 6;
      return v3(t * 0.5, 0.085 * Math.cos(a), 0.085 * Math.sin(a));
    }
  }
  spinG.add(mesh(new THREE.TubeGeometry(new Helix(), 72, 0.007, 8), matSteel));
  g.add(drumG);

  // ───────────── 재료 덩어리(통 안 낮은 면에 고정 — 세계 좌표) ─────────────
  // 낮은 면 단위벡터 = (sin 축각, −cos 축각) — calc v2와 같은 부호
  const downX = Math.sin(K.AXIS_ANG * DEG);
  const downY = -Math.cos(K.AXIS_ANG * DEG);
  const BLOB_S = [0.3, 0.5, 0.7];
  const blobs: THREE.Mesh[] = [];
  BLOB_S.forEach((s, i) => {
    const a = K.axisPoint(s);
    const b = named(mesh(boxGeo(-0.04, 0.04, -0.04, 0.04, -0.04, 0.04), matMix), `mix${i}`);
    b.position.set(a[0] + 0.08 * downX, a[1] + 0.08 * downY, 0);
    g.add(b);
    blobs.push(b);
  });

  // ───────────── 지시선 끝 표식 ─────────────
  const tDrum = addTip('t_drum', fixedG, -0.08, 0.72, 0.06);
  const tHopper = addTip('t_hopper', hopper, 0.39, 0.3, 0.102);
  const tMotor = addTip('t_motor', motorBox, -0.36, 0.66, 0.052);
  const tBlade = addTip('t_blade', drumG, 0.25, -0.1, 0.05);
  const tBlob = addTip('t_blob', blobs[1]!, 0, 0.042, 0.042);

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
    { st: 0, text: '도는 통', target: tDrum, k: 0.5, x: -0.45, y: 0.8, z: 0.3 },
    { st: 0, text: '받이', target: tHopper, k: 0.5, x: 0.45, y: 0.3, z: 0.3 },
    { st: 0, text: '구동 장치', target: tMotor, k: 0.5, x: -0.45, y: 0.68, z: 0.3 },
    { st: 1, text: '나선 날개', target: tBlade, k: 0.5, x: -0.45, y: 0.75, z: 0.3 },
    { st: 1, text: '재료', target: tBlob, k: 0.5, x: 0.2, y: 0.4, z: 0.3 },
    { st: 2, text: '받이', target: tHopper, k: 0.5, x: 0.45, y: 0.32, z: 0.3 },
    { st: 2, text: '도는 통', target: tDrum, k: 0.5, x: -0.28, y: 0.78, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader187');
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
  let auto = true;   // 처음 = 자동 시연(섞기·내보내기 반복), resetControls로 돌아옴
  let dirV = 50;     // 슬라이더 값(−100 내보내기 ~ +100 섞기, 속도 비례)
  let angle = 0;     // 누적 회전 각(라디안)

  const apply = (dt: number): void => {
    const ph = tm % K.T;
    const speedDeg = auto ? (ph <= 5 ? K.SPEED_MIX : -K.SPEED_OUT) : K.speedOf(dirV);
    angle += speedDeg * DEG * dt;
    spinG.rotation.x = angle;
    arrowMix.visible = speedDeg > 0;
    arrowOut.visible = speedDeg < 0;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const ph = tm % K.T;
    const speedDeg = auto ? (ph <= 5 ? K.SPEED_MIX : -K.SPEED_OUT) : K.speedOf(dirV);
    const state = speedDeg > 0 ? '섞기' : speedDeg < 0 ? '내보내기' : '정지';
    const out: MovementNote[] = [];
    out.push({ label: '회전', value: state });
    out.push({ label: '통 각', value: `${Math.round((((angle / DEG) % 360) + 360) % 360)}°` });
    out.push({ label: '재료', value: '3덩어리' });
    out.push({ label: '단계', value: state });
    const principle = [
      '통이 돌면 재료가 뒤섞여요.',
      '나선 날개가 재료를 안쪽으로 끌어당겨요.',
      '반대로 돌면 재료가 밀려 나와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '통을 위가 트인 반 관으로 그렸어요(실제는 둥근 통 전체).' });
    out.push({ label: '메모', value: '반 관은 고정하고 나선 날개의 회전으로 돌아감을 보여요.' });
    out.push({ label: '메모', value: '재료 덩어리를 세 개로 줄여 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '통이 돌면 재료가 뒤섞여요.', view: { pos: [0, 0.8, 1.5], target: [0, 0.55, 0] } },
      { id: 'blade', label: '나선 날개', hint: '나선 날개가 재료를 안쪽으로 끌어당겨요.', view: { pos: [-0.05, 0.85, 0.6], target: [-0.1, 0.55, 0] } },
      { id: 'out', label: '내보내기', hint: '반대로 돌면 재료가 밀려 나와요.', view: { pos: [0.45, 0.55, 0.6], target: [0.35, 0.45, 0] } }
    ],
    setStage,
    controls: [{ id: 'dir', label: '방향', min: -100, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '내보내기', values: { dir: -100 } },
      { label: '섞기', values: { dir: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'dir') return;
      auto = false;
      dirV = K.clamp(v, -100, 100);
      apply(0);
    },
    resetControls(): void {
      auto = true;
      dirV = 50;
      apply(0);
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      tm += d;
      apply(d);
    },
    view: { pos: [0, 0.8, 1.5], target: [0, 0.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
