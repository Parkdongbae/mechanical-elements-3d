// 178 공기 방석 배 — 정면(물 위). 갑판 뒤의 덕트 선풍이 공기를 구멍으로 밀어 내려
// 치마 속에 갇힌 공기가 배를 띄운다. 뜸에 따라 선체가 뜨고 치마 밑 틈이 생긴다.
// 설계표 178.md · 식 k178.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k178';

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

/** 갑판: 구멍 난 판(구멍은 덕트 자리) — 두께 0.07, 아래면이 y 0 */
function deckPlate(): THREE.BufferGeometry {
  const shape = shapeFrom([
    [-0.35, -0.16],
    [0.35, -0.16],
    [0.35, 0.16],
    [-0.35, 0.16]
  ]);
  shape.holes.push(new THREE.Path().absarc(0.15, 0, 0.065, 0, Math.PI * 2, true));
  const geo = extrude(shape, 0.07, 0, 24);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.035, 0);
  return geo;
}

/** 구멍 난 원형 관을 y축 방향으로 세운다(덕트) */
function tubeAlongY(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz: number): THREE.BufferGeometry {
  const shape = new THREE.Shape().absarc(0, 0, rOut, 0, Math.PI * 2, false);
  shape.holes.push(new THREE.Path().absarc(0, 0, rIn, 0, Math.PI * 2, true));
  const geo = extrude(shape, y1 - y0, 0, 32);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, (y0 + y1) / 2, cz);
  return geo;
}

export default function buildD178(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBlade = paint(0x2f7fd8, { roughness: 0.45, metalness: 0.1 });
  const matAir = glow(0xffd24a, 0.9);

  // ───────────── 고정 부품(물 = 노트판) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.155, 0.2), matBase), 'base');
  fixedG.add(base);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 선체 묶음(뜸에 따라 뜬다) ─────────────
  const hullG = named(new THREE.Group(), 'hullG');
  const deck = named(mesh(deckPlate(), matBody), 'deck');
  const skirtF = named(mesh(boxGeo(-0.325, 0.325, -0.09, 0.005, 0.14, 0.155), matSteel), 'skirtF');
  const skirtB = named(mesh(boxGeo(-0.325, 0.325, -0.09, 0.005, -0.155, -0.14), matSteel), 'skirtB');
  const skirtL = named(mesh(boxGeo(-0.325, -0.31, -0.09, 0.005, -0.14, 0.14), matSteel), 'skirtL');
  const skirtR = named(mesh(boxGeo(0.31, 0.325, -0.09, 0.005, -0.14, 0.14), matSteel), 'skirtR');
  const skirtAir = named(mesh(boxGeo(-0.29, 0.29, -0.085, -0.005, -0.13, 0.13), matAir), 'skirtAir');
  const console0 = named(mesh(boxGeo(-0.3, -0.18, 0.07, 0.13, -0.06, 0.06), matSteel), 'console');
  hullG.add(deck, skirtF, skirtB, skirtL, skirtR, skirtAir, console0);
  const duct = named(mesh(tubeAlongY(0.075, 0.095, 0.07, 0.21, 0.15, 0), matSteel), 'duct');
  hullG.add(duct);
  const hub = named(mesh(cylGeo('y', 0.03, 0.07, 0.13, 0.15, 0, 24), matSteel), 'hub');
  hullG.add(hub);
  const fanG = named(new THREE.Group(), 'fanG');
  fanG.position.set(0.15, 0.1, 0);
  for (let b = 0; b < 4; b++) {
    // 끝 반지름 0.07 · 모서리 0.0716 — 덕트 안 0.075 안에 들고, 안쪽 끝은 허브(r 0.03)에 묻힌다
    const blade = named(mesh(boxGeo(-0.015, 0.015, -0.005, 0.005, 0.02, 0.07), matBlade), `blade${b}`);
    blade.rotation.y = (b * 90 * Math.PI) / 180;
    fanG.add(blade);
  }
  hullG.add(fanG);
  for (let b = 0; b < 3; b++) {
    // 본 끝이 덕트 림(안 0.075~바깥 0.095) 위에 닿게 본별 길이를 맞춘다
    const half = b === 1 ? 0.094 : 0.072;
    const bar = named(mesh(boxGeo(-half, half, -0.006, 0.006, -0.006, 0.006), matSteel), `grille${b}`);
    bar.position.set(0.15, 0.216 + b * 0.03, [-0.055, 0, 0.055][b] ?? 0);
    hullG.add(bar);
  }
  setMM(hullG, { kind: 'lever' });
  g.add(hullG);

  // ───────────── 에어 화살표 둘(구멍을 내려가는 공기) ─────────────
  const airG = named(new THREE.Group(), 'airG');
  hullG.add(airG);
  const airBoxes: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    // 축 양옆 0.03 차선 — 격자 3본(z ±0.055·0) 사이를 지나간다
    const a = named(mesh(boxGeo(-0.015, 0.015, -0.025, 0.025, -0.015, 0.015), matAir), `air${i}`);
    airBoxes.push(a);
    airG.add(a);
  }
  setMM(airG, { kind: 'arrow' });

  // ───────────── 지시선 끝 표식 ─────────────
  const tDeck = addTip('t_deck', hullG, -0.2, 0.05, 0.1);
  const tFan = addTip('t_fan', fanG, 0, 0, 0);
  const tSkirt = addTip('t_skirt', hullG, -0.318, -0.05, 0.1);
  const tGap = addTip('t_gap', skirtR, 0.318, -0.08, 0.1);
  const tDuct = addTip('t_duct', duct, 0.15, 0.19, 0.085);
  const tHole = addTip('t_hole', hullG, 0.15, 0.035, 0.045);
  const tAir = addTip('t_air', skirtAir, 0.2, -0.02, 0.13);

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
    { st: 0, text: '선체', target: tDeck, k: 0.5, x: -0.42, y: 0.42, z: 0.3 },
    { st: 0, text: '선풍', target: tFan, k: 0.5, x: 0.4, y: 0.62, z: 0.3 },
    { st: 0, text: '치마', target: tSkirt, k: 0.5, x: -0.42, y: 0.3, z: 0.3 },
    // 단계 1·2는 화면이 좁다(390 폭) — 이름표를 작게, 덕트 축 근처에 둔다
    { st: 1, text: '덕트', target: tDuct, k: 0.32, x: 0.21, y: 0.66, z: 0.22 },
    { st: 1, text: '날개', target: tFan, k: 0.32, x: 0.055, y: 0.54, z: 0.22 },
    { st: 1, text: '구멍', target: tHole, k: 0.32, x: 0.25, y: 0.42, z: 0.22 },
    { st: 2, text: '치마 벽', target: tSkirt, k: 0.3, x: -0.19, y: 0.39, z: 0.3 },
    { st: 2, text: '갇힌 공기', target: tAir, k: 0.3, x: 0.17, y: 0.47, z: 0.3 },
    { st: 2, text: '치마 밑', target: tGap, k: 0.3, x: 0.17, y: 0.29, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader178');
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
  let manual = false;
  let liftV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = liftV / 100;
    } else if (blend === null) {
      u = K.liftU(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.liftU(tm);
      } else {
        u = K.liftU(tm) + (blend.u - K.liftU(tm)) * (1 - k);
      }
    }
    curU = u;
    const h = K.hullH(u);
    hullG.position.y = h;
    const stretch = (h - 0.25) / 0.09; // 치마가 늘어나 바닥에 닿은 채 유지된다
    skirtF.scale.y = stretch;
    skirtB.scale.y = stretch;
    skirtL.scale.y = stretch;
    skirtR.scale.y = stretch;
    skirtAir.scale.y = stretch;
    skirtF.visible = stage !== 2; // 치마 단계에서는 앞 벽을 숨겨 속을 보인다
    fanG.rotation.y = K.fanTheta(tm);
    const airY = 0.235 - ((K.fanTheta(tm) * 0.25) % 0.22);
    airBoxes[0]!.position.set(0.15, airY, -0.03);
    airBoxes[1]!.position.set(0.15, airY - 0.08, 0.03);
    for (let i = 0; i < 2; i++) airBoxes[i]!.visible = u > 0.05 && airBoxes[i]!.position.y > 0.02;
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
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    const h = K.hullH(curU);
    out.push({ label: '부상', value: `${(h - K.H0).toFixed(2)}칸` });
    out.push({ label: '선풍', value: `${(curU * 100).toFixed(0)}%` });
    out.push({ label: '선체', value: `${h.toFixed(2)}칸` });
    const phase = manual
      ? '선풍 조절 중'
      : c < 2.5
        ? '뜨는 중'
        : c < 3.5
          ? '뜸'
          : '내려오는 중';
    out.push({ label: '단계', value: phase });
    const principle = [
      '선풍이 공기를 치마 속에 넣으면 배가 떠요.',
      '덕트 날개가 공기를 갑판 구멍으로 밀어 내려요.',
      '치마 밑 틈으로 공기가 새면서 압력이 유지돼요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '공기를 노란 화살표 몇 개로 줄여 그렸어요.' });
    out.push({
      label: '메모',
      value: stage === 2
        ? '치마 주머니를 각진 벽으로 단순하게 그리고 앞 벽은 숨겨 속을 보여요. 치마 밑은 물에 닿은 채로 그렸어요.'
        : '치마 주머니를 각진 벽 네 장으로 단순하게 그렸어요.'
    });
    out.push({ label: '메모', value: '높이 변화를 실물보다 크게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '선풍이 공기를 치마 속에 넣으면 배가 떠요.', view: { pos: [0, 0.45, 1.4], target: [0, 0.4, 0] } },
      { id: 'fan', label: '선풍', hint: '덕트 날개가 공기를 갑판 구멍으로 밀어 내려요.', view: { pos: [0.15, 1.3, 0.28], target: [0.15, 0.4, 0] } },
      { id: 'skirt', label: '치마', hint: '치마 밑 틈으로 공기가 새면서 압력이 유지돼요.', view: { pos: [0.14, 0.43, 0.68], target: [0, 0.33, 0] } }
    ],
    setStage,
    controls: [{ id: 'lift', label: '선풍', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내려', values: { lift: 0 } },
      { label: '중간', values: { lift: 50 } },
      { label: '뜸', values: { lift: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lift') return;
      manual = true;
      blend = null;
      liftV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: liftV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.45, 1.4], target: [0, 0.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
