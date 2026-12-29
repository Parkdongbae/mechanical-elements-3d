// 197 줄 당기는 팽이 발사기 — 앞 3/4(x 오른쪽 = 발사기, y 높이, z 카메라 쪽). 설계표 197.md · 식 k197.ts. 소리 없음.
// 톱니 줄을 휙 당기면 작은 기어가 물려 팽이가 빨리 돌고, 발사로 훨 떠올라 감쇠하며 빙빙 돈다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k197';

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

export default function buildD197(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matTooth = paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });
  const matSkin = paint(0xd8cfc0, { roughness: 0.7, metalness: 0.0 });

  // ───────────── 고정 부품(받침대 · 몸통 · 손잡이 · 받침 팔 · 팽이 기둥 · 기어 축) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.32), matBase), 'stand');
  stand.position.set(-0.05, 0.21, 0);
  const body = named(mesh(new THREE.BoxGeometry(0.16, 0.36, 0.11), matBody), 'body');
  body.position.set(0.26, 0.42, 0);
  const grip = named(mesh(new THREE.BoxGeometry(0.06, 0.12, 0.05), matBase), 'grip');
  grip.position.set(0.37, 0.4, 0);
  const gripDot = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 10), glow(0xe0392e, 0.9));
  gripDot.rotation.x = Math.PI / 2;
  gripDot.position.set(0.37, 0.44, 0.026);
  grip.add(gripDot);
  const strut = named(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.07), matBase), 'strut');
  strut.position.set(0.11, 0.42, -0.105);
  const strut2 = named(mesh(new THREE.BoxGeometry(0.04, 0.32, 0.07), matBase), 'strut2');
  strut2.position.set(0.04, 0.56, -0.105);
  const gearAxle = mesh(cylGeo('z', 0.008, -0.075, -0.025, 0.1, 0.442), matSteel);
  fixedG.add(stand, body, grip, strut, strut2, gearAxle);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 작은 기어(축 두레 rotation.z: 원판+이빨 10+빨간 점) ─────────────
  const gearAG = named(new THREE.Group(), 'gearAG');
  gearAG.position.set(0.1, 0.442, 0);
  setMM(gearAG, { kind: 'wheel', axis: 'z' });
  gearAG.add(mesh(cylGeo('z', 0.065, -0.02, 0.02, 0, 0), matSteel));
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    const tooth = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.04), matSteel);
    tooth.position.set(0.0695 * Math.cos(a), 0.0695 * Math.sin(a), 0);
    tooth.rotation.z = a;
    gearAG.add(tooth);
  }
  const gearDot = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 10), glow(0xe0392e, 0.9));
  gearDot.rotation.x = Math.PI / 2;
  gearDot.position.set(0.032, 0.02, 0.021);
  gearAG.add(gearDot);
  g.add(gearAG);

  // ───────────── 팽이(축 두레 rotation.z: 원판+테 이빨 12+무늬+축대+단추) ─────────────
  const spinG = named(new THREE.Group(), 'spinG');
  spinG.position.set(0.04, 0.6075, 0);
  setMM(spinG, { kind: 'wheel', axis: 'z' });
  spinG.add(mesh(cylGeo('z', 0.09, -0.02, 0.02, 0, 0), matSkin));
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const tooth = mesh(new THREE.BoxGeometry(0.012, 0.012, 0.04), matSteel);
    tooth.position.set(0.094 * Math.cos(a), 0.094 * Math.sin(a), 0);
    tooth.rotation.z = a;
    spinG.add(tooth);
  }
  const mark = named(mesh(new THREE.BoxGeometry(0.08, 0.014, 0.012), glow(0xe0392e, 0.85)), 'mark');
  mark.position.set(0.03, 0, -0.015);
  spinG.add(mark);
  spinG.add(mesh(cylGeo('z', 0.008, -0.065, 0.02, 0, 0), matSteel));
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 14), matSteel);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, 0, 0.035);
  spinG.add(stem);
  g.add(spinG);

  // ───────────── 줄(띠+이빨 6+빨간 끝, 매 프레임) ─────────────
  const ribbonG = named(new THREE.Group(), 'ribbonG');
  const strip = mesh(new THREE.BoxGeometry(1, 0.016, 0.016), matSteel);
  ribbonG.add(strip);
  const teeth: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const tooth = mesh(new THREE.BoxGeometry(0.014, 0.008, 0.016), matTooth);
    teeth.push(tooth);
    ribbonG.add(tooth);
  }
  const ribTip = named(mesh(new THREE.BoxGeometry(0.014, 0.016, 0.018), glow(0xe0392e, 0.85)), 'ribTip');
  ribbonG.add(ribTip);
  g.add(ribbonG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tSpin = addTip('t_spin', spinG, 0, -0.088, 0.02);
  const tGear = addTip('t_gear', gearAG, 0.05, -0.05, 0.02);
  const tRibbon = addTip('t_ribbon', ribbonG, 0.0, 0.371, 0);
  const tBody = addTip('t_body', body, 0, 0.08, 0.056);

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
    { st: 0, text: '팽이', target: tSpin, k: 0.5, x: -0.34, y: 0.68, z: 0.3 },
    { st: 0, text: '줄', target: tRibbon, k: 0.5, x: -0.34, y: 0.28, z: 0.3 },
    { st: 0, text: '발사기', target: tBody, k: 0.5, x: 0.38, y: 0.62, z: 0.3 },
    { st: 1, text: '줄', target: tRibbon, k: 0.5, x: 0.3, y: 0.6, z: 0.3 },
    { st: 1, text: '작은 기어', target: tGear, k: 0.5, x: 0.28, y: 0.5, z: 0.3 },
    { st: 1, text: '팽이', target: tSpin, k: 0.5, x: -0.18, y: 0.64, z: 0.3 },
    { st: 2, text: '팽이', target: tSpin, k: 0.5, x: -0.32, y: 0.78, z: 0.3 },
    { st: 2, text: '작은 기어', target: tGear, k: 0.5, x: 0.24, y: 0.5, z: 0.3 },
    { st: 2, text: '줄', target: tRibbon, k: 0.5, x: -0.3, y: 0.44, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader197');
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
  let pullV = 0; // 슬라이더 값(0 자동 시연 ~ 100 다 당김)

  const apply = (dt: number): void => {
    tm += dt;
    const manual = pullV !== 0;
    const s = manual ? pullV / 100 : K.sOf(tm);
    const spin = manual ? K.gearDeg(s) : K.spinDeg(tm);
    const hop = manual ? 0 : K.hopY(tm);
    gearAG.rotation.z = K.gearDeg(s) * DEG;
    spinG.rotation.z = spin * DEG;
    spinG.position.y = 0.6075 + hop;
    const len = 0.18 + K.ribbonOut(s);
    strip.scale.x = len;
    strip.position.x = 0.18 - len / 2;
    strip.position.y = 0.367;
    for (let i = 0; i < teeth.length; i++) teeth[i]!.position.set(0.155 - 0.03 * i - 0.4 * s, 0.379, 0);
    ribTip.position.x = 0.18 - len + 0.007;
    ribTip.position.y = 0.367;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const manual = pullV !== 0;
    const s = manual ? pullV / 100 : K.sOf(tm);
    const spin = manual ? K.gearDeg(s) : K.spinDeg(tm);
    const w = manual ? K.W0 * s : K.spinW(tm);
    const phase = manual ? (s > 0 ? '당기는 중' : '기다림') : K.phaseOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '줄 나온 길이', value: `${K.ribbonOut(s).toFixed(2)}칸` });
    out.push({ label: '팽이 각', value: `${Math.round(spin)}°` });
    out.push({ label: '빠르기', value: `${Math.round(w)}°/초` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '줄을 휙 당기면 팽이가 빨리 돌아 발사돼요.',
      '줄 이빨이 작은 기어를 물고, 기어가 팽이 테를 물아요.',
      '팽이는 한번 빨라지면 관성으로 한참 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '팽이를 떼어 던지는 장면을 뺐어요(제자리에서 떠올라 발사).' });
    out.push({ label: '메모', value: '래칫(딸깍) 장치를 뺐어요.' });
    out.push({ label: '메모', value: '줄 이빨을 6개만 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '줄을 휙 당기면 팽이가 빨리 돌아 발사돼요.', view: { pos: [0, 0.5, 1.5], target: [0, 0.42, 0] } },
      { id: 'gear', label: '줄과 기어', hint: '줄 이빨이 작은 기어를 물고, 기어가 팽이 테를 물아요.', view: { pos: [0.1, 0.62, 0.7], target: [0.05, 0.44, 0] } },
      { id: 'spin', label: '팽이', hint: '팽이는 한번 빨라지면 관성으로 한참 돌아요.', view: { pos: [-0.1, 0.64, 0.8], target: [0.04, 0.61, 0] } }
    ],
    setStage,
    controls: [{ id: 'pull', label: '당김', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '놓음', values: { pull: 0 } },
      { label: '완전히', values: { pull: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull') return;
      pullV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      pullV = 0;
      apply(0);
    },
    isManual: () => pullV !== 0,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.5, 1.5], target: [0, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
