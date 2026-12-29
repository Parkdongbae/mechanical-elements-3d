// 185 돌 깨는 턱 분쇄기 — 옆모습(x 오른쪽 = 고정 턱). 설계표 185.md · 식 k185.ts. 소리 없음.
// 편심 디스크가 돌면(φ) 연결봉이 움직이는 턱의 아래끝을 밀어 턱이 흔들리고(θ),
// 두 턱 사이의 돌이 조각으로 바뀌어 받침대로 떨어진다(입구에서 새 돌).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k185';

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

export default function buildD185(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matJaw = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matStone = paint(0x6b7280, { roughness: 0.7, metalness: 0 });

  // ───────────── 고정 부품(노트판 · 프레임 · 고정 턱 · 축 받침 · 받침대 · 피급부) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.22, 0.22), matBase), 'base');
  const frameCol = named(mesh(boxGeo(-0.36, -0.28, 0.25, 0.72, -0.045, 0.045), matSteel), 'frameCol');
  const frameBeam = named(mesh(boxGeo(-0.36, 0.18, 0.72, 0.78, -0.045, 0.045), matSteel), 'frameBeam');
  const fixJaw = named(mesh(boxGeo(0.1, 0.15, 0.28, 0.62, -0.04, 0.04), matJaw), 'fixJaw');
  const shaftBracket = named(mesh(boxGeo(-0.37, -0.33, 0.25, 0.34, 0.05, 0.09), matSteel), 'eccPost');
  const tray = named(mesh(boxGeo(0.0, 0.2, 0.25, 0.3, -0.1, 0.1), matSteel), 'tray');
  const hopL = named(mesh(boxGeo(-0.34, -0.2, 0.68, 0.78, -0.02, 0.02), matSteel), 'hopperL');
  const hopR = named(mesh(boxGeo(0.06, 0.16, 0.68, 0.78, -0.02, 0.02), matSteel), 'hopperR');
  fixedG.add(base, frameCol, frameBeam, fixJaw, shaftBracket, tray, hopL, hopR);
  const frag = named(new THREE.Group(), 'frag');
  for (let i = 0; i < 4; i++) {
    const f = named(mesh(boxGeo(-0.01, 0.01, -0.01, 0.01, -0.01, 0.01), matStone), `frag${i}`);
    f.position.set(0.04 + i * 0.03, 0.315, (i % 2) * 0.02 - 0.01);
    frag.add(f);
  }
  fixedG.add(frag);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 움직이는 턱(피벗 두레, rotation.z = −(15°+θ)) ─────────────
  const movG = named(new THREE.Group(), 'movJaw');
  movG.position.set(-0.18, 0.64, 0);
  setMM(movG, { kind: 'lever' });
  const movPlate = named(mesh(boxGeo(-0.02, 0.02, 0, 0.4, -0.02, 0.02), matJaw), 'movPlate');
  const jawPin = named(mesh(cylGeo('z', 0.012, -0.03, 0.075), matSteel), 'jawPin');
  movG.add(movPlate, jawPin);
  g.add(movG);

  // ───────────── 편심 디스크(축 받침 위, rotation.z = φ) ─────────────
  const ecc = named(new THREE.Group(), 'ecc');
  ecc.position.set(-0.26, 0.31, 0.07);
  setMM(ecc, { kind: 'wheel', axis: 'z' });
  ecc.add(mesh(cylGeo('z', 0.055, -0.015, 0.015), matSteel));
  ecc.add(mesh(cylGeo('z', 0.014, -0.018, 0.018, 0.03, 0), matJaw)); // 어긋난 구멍(편심)
  const marker = named(mesh(boxGeo(0.045, 0.062, -0.008, 0.008, -0.006, 0.006), glow(0xe0392e, 0.9)), `eccMarker`);
  ecc.add(marker);
  g.add(ecc);
  // 스트랩(원판 둘레를 감싸는 고정 테 — 연결봉이 여기서 시작, 원판과 겹침 없음)
  const strap = named(mesh(new THREE.TorusGeometry(0.066, 0.009, 12, 40), matSteel), 'strap');
  strap.position.set(-0.26, 0.31, 0.07);
  g.add(strap);

  // ───────────── 연결봉(편심 핀 → 턱 아래끝, 매 프레임 두 점, 양끝 0.012씩 여유) ─────────────
  const rod = named(mesh(boxGeo(-0.5, 0.5, -0.01, 0.01, -0.01, 0.01), matSteel), 'rod');
  rod.position.z = 0.0725;
  g.add(rod);

  // ───────────── 돌 세 개 + 조각 여섯 ─────────────
  const stones: THREE.Mesh[] = [];
  const fragPieces: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const s = named(mesh(rboxGeo(-0.025, 0.025, -0.025, 0.025, -0.025, 0.025, 0.008), matStone), `stone${k}`);
    g.add(s);
    stones.push(s);
    for (let j = 0; j < 2; j++) {
      const f = named(mesh(rboxGeo(-0.012, 0.012, -0.012, 0.012, -0.012, 0.012, 0.004), matStone), `stone${k}frag${j}`);
      f.visible = false;
      g.add(f);
      fragPieces.push(f);
    }
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tMov = addTip('t_mov', movPlate, 0, 0.38, 0.023);
  const tFix = addTip('t_fix', fixJaw, 0.125, 0.45, 0.05);
  const tEcc = addTip('t_ecc', ecc, -0.03, -0.03, 0.02);
  const tRod = addTip('t_rod', rod, 0, 0, 0.012);
  const tStone = addTip('t_stone', g, 0.02, 0.5, 0);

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
    { st: 0, text: '움직이는 턱', target: tMov, k: 0.5, x: -0.45, y: 0.68, z: 0.3 },
    { st: 0, text: '고정 턱', target: tFix, k: 0.5, x: 0.35, y: 0.6, z: 0.3 },
    { st: 0, text: '돌', target: tStone, k: 0.5, x: -0.42, y: 0.32, z: 0.3 },
    { st: 1, text: '움직이는 턱', target: tMov, k: 0.5, x: -0.45, y: 0.6, z: 0.3 },
    { st: 1, text: '고정 턱', target: tFix, k: 0.5, x: 0.4, y: 0.48, z: 0.3 },
    { st: 2, text: '편심 축', target: tEcc, k: 0.5, x: -0.45, y: 0.42, z: 0.3 },
    { st: 2, text: '연결봉', target: tRod, k: 0.5, x: -0.28, y: 0.18, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader185');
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
  let jawV = 50;

  const apply = (): void => {
    const u = K.uOf(tm);
    const p = K.state185(u, jawV);
    movG.rotation.z = ((K.REST + p.th) - 180) * DEG;
    ecc.rotation.z = p.phi;
    // 연결봉: 스트랩 가장자리(원판 중심 + 0.075) → 턱 아래끝(0.012 여유)
    const dx = p.jawEnd[0] + 0.26;
    const dy = p.jawEnd[1] - 0.31;
    const dl = Math.hypot(dx, dy);
    const ux = dx / dl, uy = dy / dl;
    const sx = -0.26 + ux * 0.075, sy = 0.31 + uy * 0.075;
    const ex = p.jawEnd[0] - ux * 0.012, ey = p.jawEnd[1] - uy * 0.012;
    rod.position.set((sx + ex) / 2, (sy + ey) / 2, 0.07);
    rod.rotation.z = Math.atan2(ey - sy, ex - sx);
    rod.scale.x = Math.hypot(ex - sx, ey - sy);
    // 돌: travel 0~3 큰 돌 하강, 3~4 조각 낙하
    p.stones.forEach((s, k) => {
      stones[k]!.visible = s.big;
      stones[k]!.position.set(s.x, s.y, 0);
      fragPieces[k * 2]!.visible = !s.big;
      fragPieces[k * 2 + 1]!.visible = !s.big;
      if (!s.big) {
        const dy = 0.32 - s.y;
        fragPieces[k * 2]!.position.set(s.x - 0.012, s.y + 0.01, 0);
        fragPieces[k * 2 + 1]!.position.set(s.x + 0.012, s.y - dy * 0.4, 0);
      }
    });
    // 조각 더미: 닫힐 때 살짝 부풀음
    const closed = 0.5 - 0.5 * Math.sin(p.phi);
    frag.scale.setScalar(1 + 0.15 * closed);
    // 지시선 끝(돌 표면 위)
    const s0 = p.stones[0]!;
    tStone.position.set(s0.x, s0.y + (s0.big ? 0.027 : 0.014), 0);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = K.uOf(tm);
    const p = K.state185(u, jawV);
    const thDeg = p.th;
    const out: MovementNote[] = [];
    out.push({ label: '턱 각', value: `${thDeg.toFixed(1)}°` });
    out.push({ label: '편심', value: `${K.E.toFixed(2)}칸` });
    out.push({ label: '분쇄압', value: thDeg < 1.5 ? '닫힘' : '열림' });
    out.push({ label: '돌', value: '3개' });
    const principle = [
      '편심 축이 돌면 턱이 흔들려요.',
      '두 턱 사이에서 돌이 깨져요.',
      '치우친 축이 연결봉을 밀어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '연결봉 길이가 조금 변하게 그렸어요(실제는 강체 연결이에요).' });
    out.push({ label: '메모', value: '돌이 깨지는 순간을 조각으로 바뀌는 것으로 줄였어요.' });
    out.push({ label: '메모', value: '피급부(입구 깔때기)를 두 판으로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '편심 축이 돌면 턱이 흔들려요.', view: { pos: [0, 0.6, 1.5], target: [-0.05, 0.45, 0] } },
      { id: 'jaw', label: '턱', hint: '두 턱 사이에서 돌이 깨져요.', view: { pos: [0.05, 0.5, 0.6], target: [0, 0.42, 0] } },
      { id: 'ecc', label: '편심 축', hint: '치우친 축이 연결봉을 밀어요.', view: { pos: [-0.5, 0.45, 0.6], target: [-0.25, 0.32, 0] } }
    ],
    setStage,
    controls: [{ id: 'jaw', label: '턱', min: 0, max: 100, step: 10, value: 50, unit: '%' }],
    presets: [
      { label: '닫힘', values: { jaw: 0 } },
      { label: '보통', values: { jaw: 50 } },
      { label: '활짝', values: { jaw: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'jaw') return;
      jawV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      jawV = 50;
      apply();
    },
    isManual: () => false,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.6, 1.5], target: [-0.05, 0.45, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
