// 200 깜짝 상자 — 앞면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 200.md · 식 k200.ts. 소리 없음.
// 손잡이를 돌려 태엽을 감다 걸쇠가 풀리면 뚜껑이 열리고 용수철 인형이 튀어나온다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { DEG, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k200';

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

export default function buildD200(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matWood = paint(0x9a6a3f, { roughness: 0.6, metalness: 0.05 });
  const matRed = paint(0xe0392e, { roughness: 0.5, metalness: 0.1 });
  const matSkin = paint(0xd8cfc0, { roughness: 0.7, metalness: 0.0 });
  const matBlue = paint(0x4a8fd8, { roughness: 0.5, metalness: 0.1 });

  // ───────────── 고정 부품(받침대 · 상자 네 벽 · 손잡이 축대) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.32), matBase), 'stand');
  stand.position.set(0, 0.21, 0);
  const wallF = named(mesh(new THREE.BoxGeometry(0.36, 0.36, 0.02), matWood), 'wallF');
  wallF.position.set(0, 0.42, 0.17);
  const wallB = named(mesh(new THREE.BoxGeometry(0.36, 0.36, 0.02), matWood), 'wallB');
  wallB.position.set(0, 0.42, -0.17);
  const wallL = named(mesh(new THREE.BoxGeometry(0.02, 0.36, 0.36), matWood), 'wallL');
  wallL.position.set(-0.17, 0.42, 0);
  const wallR = named(mesh(new THREE.BoxGeometry(0.02, 0.36, 0.36), matWood), 'wallR');
  wallR.position.set(0.17, 0.42, 0);
  const crankShaft = mesh(cylGeo('z', 0.006, 0.18, 0.2, 0.14, 0.34), matSteel);
  const backPost = named(mesh(new THREE.BoxGeometry(0.01, 0.61, 0.01), matBase), 'backPost');
  backPost.position.set(-0.05, 0.545, -0.05);
  fixedG.add(stand, wallF, wallB, wallL, wallR, crankShaft, backPost);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 뚜껑(경첩 두레 rotation.x = −80°·열림) ─────────────
  const lidG = named(new THREE.Group(), 'lidG');
  lidG.position.set(0, 0.6, -0.15);
  setMM(lidG, { kind: 'wheel', axis: 'x' });
  const lid = named(mesh(new THREE.BoxGeometry(0.36, 0.02, 0.34), matWood), 'lid');
  lid.position.set(0, 0.01, 0.17);
  lidG.add(lid);
  g.add(lidG);

  // ───────────── 손잡이(축 두레 rotation.z = 720°·감음) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(0.14, 0.34, 0.2);
  setMM(crankG, { kind: 'wheel', axis: 'z' });
  crankG.add(mesh(cylGeo('z', 0.03, -0.0075, 0.0075, 0, 0), matSteel));
  const knob = named(mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), matRed), 'knob');
  knob.position.set(0.03, 0, 0);
  crankG.add(knob);
  g.add(crankG);

  // ───────────── 걸쇠(축 두레 rotation.z = −50°·열림) ─────────────
  const latchG = named(new THREE.Group(), 'latchG');
  latchG.position.set(0.1, 0.55, 0.19);
  const latch = named(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.012), matRed), 'latch');
  latchG.add(latch);
  g.add(latchG);

  // ───────────── 용수철 인형(매 프레임 y = 0.30 + 뜸) ─────────────
  const figureG = named(new THREE.Group(), 'figureG');
  figureG.position.set(0, 0.3, 0);
  const spring: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const coil = mesh(new THREE.TorusGeometry(0.04, 0.005, 8, 20), matRed);
    coil.rotation.x = Math.PI / 2;
    spring.push(coil);
    figureG.add(coil);
  }
  const bodyCone = mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.11, 14), matSkin);
  bodyCone.position.set(0, 0.075, 0);
  figureG.add(bodyCone);
  const head = named(mesh(new THREE.SphereGeometry(0.055, 16, 12), matSkin), 'head');
  head.position.set(0, 0.175, 0);
  figureG.add(head);
  const bowtie = mesh(new THREE.BoxGeometry(0.03, 0.01, 0.012), matRed);
  bowtie.position.set(0, 0.125, 0.024);
  figureG.add(bowtie);
  const hat = mesh(new THREE.CylinderGeometry(0.005, 0.045, 0.05, 14), matBlue);
  hat.position.set(0, 0.225, 0);
  figureG.add(hat);
  g.add(figureG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tFig = addTip('t_fig', head, 0, 0.056, 0);
  const tLid = addTip('t_lid', lid, 0.14, 0.011, 0.17);
  const tBox = addTip('t_box', wallF, 0.1, 0.08, 0.011);
  const tCrank = addTip('t_crank', crankG, 0.03, 0.02, 0.008);
  const tLatch = addTip('t_latch', latch, 0.015, 0.008, 0.006);
  const tSpring = addTip('t_spring', figureG, 0, 0.12, 0.041);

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
    { st: 0, text: '인형', target: tFig, k: 0.5, x: -0.34, y: 0.72, z: 0.3 },
    { st: 0, text: '뚜껑', target: tLid, k: 0.5, x: 0.34, y: 0.74, z: 0.3 },
    { st: 0, text: '상자', target: tBox, k: 0.5, x: -0.36, y: 0.32, z: 0.3 },
    { st: 1, text: '인형', target: tFig, k: 0.5, x: -0.22, y: 0.78, z: 0.3 },
    { st: 1, text: '뚜껑', target: tLid, k: 0.5, x: 0.26, y: 0.76, z: 0.3 },
    { st: 1, text: '용수철', target: tSpring, k: 0.5, x: -0.2, y: 0.5, z: 0.3 },
    { st: 2, text: '손잡이', target: tCrank, k: 0.5, x: 0.42, y: 0.42, z: 0.3 },
    { st: 2, text: '걸쇠', target: tLatch, k: 0.5, x: 0.1, y: 0.34, z: 0.3 },
    { st: 2, text: '상자', target: tBox, k: 0.5, x: 0.1, y: 0.52, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader200');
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
  let windV = 0; // 슬라이더 값(0 자동 시연 ~ 100 다 감음)

  const apply = (dt: number): void => {
    tm += dt;
    const manual = windV !== 0;
    const crank = manual ? K.CRANK_MAX * (windV / 100) : K.crankDeg(tm);
    const out = manual ? windV >= 100 : tm % K.T >= 4.5;
    const latch = manual ? (out ? -K.LATCH_DEG : 0) : K.latchDeg(tm);
    const lid = manual ? (out ? -K.LID_DEG : 0) : K.lidDeg(tm);
    const pop = manual ? (out ? K.POP : 0) : K.popY(tm);
    crankG.rotation.z = crank * DEG;
    latchG.rotation.z = latch * DEG;
    lidG.rotation.x = lid * DEG;
    figureG.position.y = K.FIG_BASE + pop;
    const frac = pop / K.POP;
    for (let i = 0; i < spring.length; i++) spring[i]!.position.y = 0.02 + (0.012 + 0.028 * frac) * i;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const manual = windV !== 0;
    const crank = manual ? K.CRANK_MAX * (windV / 100) : K.crankDeg(tm);
    const lid = manual ? (windV >= 100 ? -K.LID_DEG : 0) : K.lidDeg(tm);
    const pop = manual ? (windV >= 100 ? K.POP : 0) : K.popY(tm);
    const phase = manual ? (windV >= 100 ? '튀어나옴' : '감기는 중') : K.phaseOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '감은 각', value: `${Math.round(crank)}°` });
    out.push({ label: '뚜껑', value: lid < -5 ? '열림' : '닫힘' });
    out.push({ label: '인형', value: pop > 0.02 ? '밖' : '안' });
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 돌리다 걸쇠가 풀리면 인형이 튀어나와요.',
      '감은 용수철이 펴지는 힘이 인형을 들어 올려요.',
      '뚜껑은 경첩으로 뒤로 힙 열려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '태엽 기어 장치를 뺐어요(손잡이만 그렸어요).' });
    out.push({ label: '메모', value: '인형을 머리·몸통·나비넥타이로 줄였어요.' });
    out.push({ label: '메모', value: '용수철을 5겹 나선으로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 돌리다 걸쇠가 풀리면 인형이 튀어나와요.', view: { pos: [0, 0.5, 1.4], target: [0, 0.45, 0] } },
      { id: 'pop', label: '인형', hint: '감은 용수철이 펴지는 힘이 인형을 들어 올려요.', view: { pos: [0, 0.75, 0.7], target: [0, 0.6, 0] } },
      { id: 'crank', label: '손잡이', hint: '뚜껑은 경첩으로 뒤로 힙 열려요.', view: { pos: [0.35, 0.45, 0.55], target: [0.14, 0.36, 0] } }
    ],
    setStage,
    controls: [{ id: 'wind', label: '감기', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '놓음', values: { wind: 0 } },
      { label: '완전히', values: { wind: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wind') return;
      windV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      windV = 0;
      apply(0);
    },
    isManual: () => windV !== 0,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.5, 1.4], target: [0, 0.45, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
