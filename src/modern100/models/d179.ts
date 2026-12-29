// 179 배의 흔들림 줄이는 지느러미 — 정면(받침 핀 축 z). 파도에 선체가 기울면 물 아래
// 지느러미가 반대 각으로 열리고, 그 물 힘(화살표)이 선체를 밀어 기울기를 바로잡는다.
// 설계표 179.md · 식 k179.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k179';

const DEG = Math.PI / 180;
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

export default function buildD179(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matWater = paint(0x2f7fd8, { roughness: 0.4, metalness: 0.1 });
  const matForce = glow(0xffd24a, 0.9);

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.15, 0.2), matBase), 'base');
  const pin = named(mesh(cylGeo('z', 0.014, -0.16, 0.16, 0, 0.75), matSteel), 'pin');
  const waterStrip = named(mesh(boxGeo(-0.35, 0.35, 0.62, 0.645, 0.12, 0.145), matWater), 'waterStrip');
  const waterBack = named(mesh(boxGeo(-0.42, 0.42, 0.18, 0.66, -0.17, -0.15), matWater), 'waterBack'); // 노트판 뒷면(z −0.15)에 세움
  fixedG.add(base, pin, waterStrip, waterBack);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 선체(받침 핀 두레 rotation.z = roll) ─────────────
  const hullG = named(new THREE.Group(), 'hullG');
  hullG.position.set(0, 0.75, 0);
  const deck = named(mesh(boxGeo(-0.28, 0.28, 0.1, 0.22, -0.12, 0.12), matBody), 'deck');
  const sideL = named(mesh(boxGeo(-0.28, -0.24, -0.3, 0.1, -0.12, -0.1), matBody), 'sideL');
  const sideR = named(mesh(boxGeo(0.24, 0.28, -0.3, 0.1, -0.12, -0.1), matBody), 'sideR');
  const sideLF = named(mesh(boxGeo(-0.28, -0.24, -0.3, 0.1, 0.1, 0.12), matBody), 'sideLF');
  const sideRF = named(mesh(boxGeo(0.24, 0.28, -0.3, 0.1, 0.1, 0.12), matBody), 'sideRF');
  const hullBottom = named(mesh(boxGeo(-0.24, 0.24, -0.3, -0.28, -0.1, 0.1), matBody), 'hullBottom');
  const frontShape = shapeFrom([
    [-0.24, -0.3],
    [0.24, -0.3],
    [0.24, 0.1],
    [-0.24, 0.1]
  ]);
  frontShape.holes.push(new THREE.Path().absarc(0, 0, 0.02, 0, Math.PI * 2, true));
  const hullFront = named(mesh(extrude(frontShape, 0.02, 0, 16), matBody), 'hullFront');
  hullFront.position.z = 0.11; // 앞판 z 0.10~0.12 — extrude 중심 정렬 보정(설계표 값)
  const bossShape = shapeFrom([
    [-0.045, -0.06],
    [0.045, -0.06],
    [0.045, 0.06],
    [-0.045, 0.06]
  ]);
  bossShape.holes.push(new THREE.Path().absarc(0, 0, 0.012, 0, Math.PI * 2, true));
  const bossGeo = extrude(bossShape, 0.1, 0, 16);
  const pinBoss = named(mesh(bossGeo, matSteel), 'pinBoss');
  pinBoss.position.z = 0.05; // 부싱 z 0~0.1 — 앞판 뒷면(0.10)에 닿게(설계표 값)
  const gyro = named(mesh(boxGeo(-0.06, 0.02, 0.22, 0.3, -0.05, 0.05), matSteel), 'gyro');
  hullG.add(deck, sideL, sideR, sideLF, sideRF, hullBottom, hullFront, pinBoss, gyro);
  setMM(hullG, { kind: 'lever' });
  g.add(hullG);

  // ───────────── 지느러미(선체 밑 오른쪽, hullG 안에서 상대 각) ─────────────
  const finG = named(new THREE.Group(), 'finG');
  finG.position.set(0.2, -0.28, 0);
  const finBlade = named(mesh(boxGeo(0.02, 0.16, -0.055, 0.055, -0.012, 0.012), matSteel), 'finBlade');
  finG.add(finBlade);
  const finForce = named(mesh(boxGeo(0.09, 0.21, -0.014, 0.014, 0.012, 0.026), matForce), 'finForce');
  finG.add(finForce);
  setMM(finG, { kind: 'lever' });
  hullG.add(finG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tHull = addTip('t_hull', deck, -0.2, 0.16, 0.1);
  const tHullR = addTip('t_hull_r', deck, 0.1, 0.16, 0.1);
  const tFin = addTip('t_fin', finBlade, 0.14, 0, 0);
  const tWater = addTip('t_water', waterStrip, -0.25, 0.632, 0.13);
  const tForce = addTip('t_force', finForce, 0.15, 0, 0.02);
  const tPin = addTip('t_pin', pin, 0, 0.75, 0.155);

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
    { st: 0, text: '선체', target: tHull, k: 0.5, x: -0.4, y: 0.82, z: 0.3 },
    { st: 0, text: '지느러미', target: tFin, k: 0.5, x: 0.48, y: 0.38, z: 0.3 },
    { st: 0, text: '물결선', target: tWater, k: 0.5, x: -0.4, y: 0.64, z: 0.3 },
    { st: 1, text: '지느러미', target: tFin, k: 0.5, x: 0.42, y: 0.4, z: 0.3 },
    { st: 1, text: '물 힘', target: tForce, k: 0.5, x: 0.13, y: 0.52, z: 0.3 },
    { st: 1, text: '선체', target: tHullR, k: 0.5, x: 0.08, y: 0.7, z: 0.3 },
    { st: 2, text: '물 힘', target: tForce, k: 0.5, x: 0.13, y: 0.52, z: 0.3 },
    { st: 2, text: '선체 각', target: tHullR, k: 0.5, x: 0.12, y: 0.68, z: 0.3 },
    { st: 2, text: '받침 핀', target: tPin, k: 0.5, x: 0.12, y: 0.44, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader179');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let waveV = 50;
  let curRoll = 0;
  let curFin = 0;

  const apply = (): void => {
    const amp = (waveV / 100) * 16; // 파도 50 → 기본 진폭 8°
    curRoll = K.rollOf(tm, amp);
    curFin = K.finOf(curRoll);
    hullG.rotation.z = curRoll * DEG;
    finG.rotation.z = curFin * DEG;
    finForce.position.y = curFin >= 0 ? -0.03 : 0.03;
    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '선체 각', value: `${curRoll.toFixed(1)}°` });
    out.push({ label: '지느러미 각', value: `${curFin.toFixed(1)}°` });
    out.push({ label: '물 힘', value: curFin < 0 ? '우회전 방향' : curFin > 0 ? '좌회전 방향' : '없음' });
    out.push({ label: '단계', value: Math.abs(curRoll) > 4 ? '기울어짐' : '바로잡힘' });
    const principle = [
      '선체가 파도에 기울면 지느러미가 반대로 열려요.',
      '기울어진 지느러미에 물 힘이 몰려요.',
      '물 힘이 선체를 밀어 기울기를 바로잡아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파도를 시간 식으로 줄여 그렸어요(실제 파도는 불규칙해요).' });
    out.push({ label: '메모', value: '물 힘을 화살표 한 개로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '선체를 단면 하나로 줄여 그렸어요(핀의 고정 받침은 생략).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '선체가 파도에 기울면 지느러미가 반대로 열려요.', view: { pos: [0, 0.72, 1.4], target: [0.05, 0.7, 0] } },
      { id: 'fin', label: '지느러미', hint: '기울어진 지느러미에 물 힘이 몰려요.', view: { pos: [0.32, 0.64, 0.65], target: [0.22, 0.55, 0] } },
      { id: 'force', label: '물 힘', hint: '물 힘이 선체를 밀어 기울기를 바로잡아요.', view: { pos: [0.27, 0.63, 0.59], target: [0.2, 0.5, 0] } }
    ],
    setStage,
    controls: [{ id: 'wave', label: '파도', min: 0, max: 100, step: 10, value: 50, unit: '%' }],
    presets: [
      { label: '잔잔', values: { wave: 0 } },
      { label: '보통', values: { wave: 50 } },
      { label: '큰 파도', values: { wave: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wave') return;
      waveV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      waveV = 50;
      apply();
    },
    isManual: () => false,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.72, 1.4], target: [0.05, 0.7, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
