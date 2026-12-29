// 198 박자기 — 앞면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 198.md · 식 k198.ts. 소리 없음.
// 태엽(감는 키)이 흔들을 똑딱 밀고, 추 높이가 똑딱 빠르기(60→200박/분)를 바꾼다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { DEG, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k198';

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

export default function buildD198(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matWood = paint(0x9a6a3f, { roughness: 0.6, metalness: 0.05 });
  const matRod = paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });
  const matWeight = paint(0xd8a844, { roughness: 0.35, metalness: 0.4 });

  // ───────────── 고정 부품(받침대 · 몸통 · 눈금 호) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.32), matBase), 'stand');
  stand.position.set(0, 0.21, 0);
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.lineTo(0.22, 0);
  shape.lineTo(0.14, 0.44);
  shape.lineTo(-0.14, 0.44);
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: false });
  bodyGeo.translate(0, 0.24, -0.055);
  const body = named(mesh(bodyGeo, matWood), 'body');
  const arc = mesh(new THREE.TorusGeometry(0.15, 0.004, 6, 24, (60 * Math.PI) / 180), matBase);
  arc.position.set(0, 0.56, 0.056);
  arc.rotation.z = (-30 * Math.PI) / 180;
  const scaleG = named(new THREE.Group(), 'scale');
  scaleG.add(arc);
  for (let i = 0; i < 5; i++) {
    const a = ((-30 + 15 * i) * Math.PI) / 180;
    const tick = mesh(new THREE.BoxGeometry(0.01, 0.016, 0.006), matBase);
    tick.position.set(0.148 * Math.cos(a), 0.56 + 0.148 * Math.sin(a), 0.056);
    tick.rotation.z = a;
    scaleG.add(tick);
  }
  fixedG.add(stand, body, scaleG);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 감는 키(축 두레 rotation.z = 36°/초) ─────────────
  const keyG = named(new THREE.Group(), 'keyG');
  keyG.position.set(0.24, 0.36, 0.055);
  setMM(keyG, { kind: 'wheel', axis: 'z' });
  keyG.add(mesh(cylGeo('z', 0.025, 0, 0.02, 0, 0), matSteel));
  const keyWing = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.008), matSteel);
  keyWing.position.set(0, 0, 0.01);
  keyG.add(keyWing);
  g.add(keyG);

  // ───────────── 흔들이(축 두레 rotation.z = ±24°·sin: 막대·추·추감·눈 링) ─────────────
  const pendG = named(new THREE.Group(), 'pendG');
  pendG.position.set(0, 0.56, 0.07);
  setMM(pendG, { kind: 'wheel', axis: 'z' });
  pendG.add(mesh(cylGeo('y', 0.01, -0.3, 0.04, 0, 0), matRod));
  const weight = named(mesh(new THREE.BoxGeometry(0.05, 0.06, 0.02), matWeight), 'weight');
  pendG.add(weight);
  const topWeight = mesh(new THREE.BoxGeometry(0.03, 0.04, 0.02), matWeight);
  topWeight.position.set(0, 0.03, 0);
  pendG.add(topWeight);
  const ring = mesh(new THREE.TorusGeometry(0.3, 0.002, 6, 32), new THREE.MeshBasicMaterial({ visible: false }));
  pendG.add(ring);
  g.add(pendG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tPend = addTip('t_pend', pendG, 0, -0.3, 0);
  const tWeight = addTip('t_weight', weight, 0, 0.03, 0.011);
  const tKey = addTip('t_key', keyG, 0, 0, 0.021);
  const tBody = addTip('t_body', body, 0.18, 0.3, 0.056);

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
    { st: 0, text: '흔들이', target: tPend, k: 0.5, x: -0.34, y: 0.62, z: 0.3 },
    { st: 0, text: '감는 키', target: tKey, k: 0.5, x: 0.4, y: 0.4, z: 0.3 },
    { st: 0, text: '몸통', target: tBody, k: 0.5, x: -0.38, y: 0.3, z: 0.3 },
    { st: 1, text: '흔들이', target: tPend, k: 0.5, x: -0.24, y: 0.7, z: 0.3 },
    { st: 1, text: '추', target: tWeight, k: 0.5, x: 0.22, y: 0.5, z: 0.3 },
    { st: 1, text: '감는 키', target: tKey, k: 0.5, x: 0.26, y: 0.34, z: 0.3 },
    { st: 2, text: '감는 키', target: tKey, k: 0.5, x: 0.46, y: 0.44, z: 0.3 },
    { st: 2, text: '흔들이', target: tPend, k: 0.5, x: 0.05, y: 0.52, z: 0.3 },
    { st: 2, text: '몸통', target: tBody, k: 0.5, x: 0.1, y: 0.3, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader198');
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
  let weightV = 50;  // 슬라이더 값(50 자동 시연 · 0 느리게 · 100 빠르게)
  let phiAcc = 0;    // 수동 누적 위상(바퀴)

  const apply = (dt: number): void => {
    tm += dt;
    const manual = weightV !== 50;
    const u = manual ? weightV / 100 : K.uOf(tm);
    if (manual) phiAcc += (K.bpmOf(u) / 60) * dt;
    else phiAcc = K.phaseTurn(tm);
    pendG.rotation.z = K.AMP * Math.sin(phiAcc * 2 * Math.PI) * DEG;
    weight.position.y = K.weightY(u) - 0.56;
    keyG.rotation.z = K.keyDeg(tm) * DEG;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = weightV !== 50 ? weightV / 100 : K.uOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '빠르기', value: `${Math.round(K.bpmOf(u))}박/분` });
    out.push({ label: '추 높이', value: `${K.weightY(u).toFixed(2)}칸` });
    out.push({ label: '흔들이 각', value: `${Math.round(K.AMP * Math.sin(phiAcc * 2 * Math.PI))}°` });
    out.push({ label: '단계', value: '똑딱' });
    const principle = [
      '추를 위로 올리면 똑딱이 빨라져요.',
      '추가 흔들이의 어디에 있느냐가 빠르기를 정해요.',
      '태엽이 흔들을 계속 밀어 똑딱이 멈추지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '태엽 기어 장치를 뺐어요(감는 키만 그렸어요).' });
    out.push({ label: '메모', value: '똑딱 소리 대신 흔들이로 보여요.' });
    out.push({ label: '메모', value: '눈금을 5칸만 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '추를 위로 올리면 똑딱이 빨라져요.', view: { pos: [0, 0.45, 1.4], target: [0, 0.44, 0] } },
      { id: 'swing', label: '흔들이', hint: '추가 흔들이의 어디에 있느냐가 빠르기를 정해요.', view: { pos: [0, 0.6, 0.75], target: [0, 0.48, 0] } },
      { id: 'key', label: '태엽 키', hint: '태엽이 흔들을 계속 밀어 똑딱이 멈추지 않아요.', view: { pos: [0.45, 0.52, 0.75], target: [0.24, 0.38, 0] } }
    ],
    setStage,
    controls: [{ id: 'weight', label: '추', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '느리게', values: { weight: 0 } },
      { label: '빠르게', values: { weight: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'weight') return;
      weightV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      weightV = 50;
      phiAcc = 0;
      apply(0);
    },
    isManual: () => weightV !== 50,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.45, 1.4], target: [0, 0.44, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
