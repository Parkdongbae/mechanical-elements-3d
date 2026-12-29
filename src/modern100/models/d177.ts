// 177 돌아서는 배 추진기 — 옆모습(축 방향 x). 엔진 가로축의 회전을 베벌 두 쌍으로 두 번
// 꺾어 세로축→프로펠러축으로 전하고, 아래유닛(하우징+베벨 E·F+축+날개)이 조종축 두레 좌우로
// 통째로 돌아 추진 방향을 바꾼다(베벨 E도 유닛과 함께 돈다). 설계표 177.md · 식 k177.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { bevelGear } from '../../mm507/kit/gear';
import { paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k177';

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

/** 구멍 난 원형 관을 y축 방향으로 세운다(소매) */
function tubeAlongY(rIn: number, rOut: number, y0: number, y1: number, cx: number): THREE.BufferGeometry {
  const shape = shapeFrom([
    [rOut, -rOut],
    [rOut, rOut],
    [-rOut, rOut],
    [-rOut, -rOut]
  ]);
  shape.holes.push(new THREE.Path().absarc(0, 0, rIn, 0, Math.PI * 2, true));
  const geo = extrude(shape, y1 - y0, 0, 24);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, (y0 + y1) / 2, 0);
  return geo;
}

/** 아래유닛 윗판: 축선 (0, 0)에 세로축 구멍이 열린 판 */
function holedTopWall(): THREE.BufferGeometry {
  const shape = shapeFrom([
    [-0.03, -0.125],
    [0.26, -0.125],
    [0.26, 0.12],
    [-0.03, 0.12]
  ]);
  shape.holes.push(new THREE.Path().absarc(0, 0, 0.026, 0, Math.PI * 2, true));
  const geo = extrude(shape, 0.012, 0, 16);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.58, 0); // 0.58~0.592 — 소매 밑면(0.592)에 닿게
  return geo;
}

/** 아래유닛 오른팈: 프로펠러축 구멍(축선 모양 좌표 (0, 0.442))이 열린 판 */
function holedRightWall(): THREE.BufferGeometry {
  const shape = shapeFrom([
    [-0.113, 0.32],
    [0.12, 0.32],
    [0.12, 0.592],
    [-0.113, 0.592]
  ]);
  shape.holes.push(new THREE.Path().absarc(0, 0.442, 0.026, 0, Math.PI * 2, true));
  const geo = extrude(shape, 0.012, 0, 16);
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.31, 0, 0);
  return geo;
}

export default function buildD177(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBlade = paint(0x2f7fd8, { roughness: 0.45, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.15, 0.2), matBase), 'base');
  const engine = named(mesh(boxGeo(-0.3, -0.16, 0.85, 1.15, -0.07, 0.07), matBody), 'engine');
  const enginePost = named(mesh(boxGeo(-0.28, -0.16, 0.25, 0.85, -0.07, 0.07), matBody), 'enginePost');
  const postL = named(mesh(boxGeo(-0.09, -0.05, 0.25, 1.01, 0.09, 0.11), matBody), 'framePostL');
  const postR = named(mesh(boxGeo(0.19, 0.27, 0.25, 1.01, 0.26, 0.34), matBody), 'framePostR');
  const beam = named(mesh(boxGeo(-0.09, 0.32, 1.01, 1.07, -0.11, 0.34), matBody), 'frameBeam');
  const sleeve = named(mesh(tubeAlongY(0.022, 0.05, 0.592, 0.66, 0.05), matSteel), 'sleeve');
  const hanger = named(mesh(boxGeo(0.03, 0.07, 0.66, 1.015, 0.09, 0.11), matBody), 'hanger');
  fixedG.add(base, engine, enginePost, postL, postR, beam, sleeve, hanger);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 가로 입력축(엔진 → 베벨 H, rotation.x = Θ_in) ─────────────
  const inputG = named(new THREE.Group(), 'inputG');
  inputG.position.set(0, 0.87, 0);
  const inputShaft = named(mesh(cylGeo('x', 0.016, -0.165, -0.045, 0, 0), matSteel), 'inputShaft');
  const bevelH = named(bevelGear(8, 0.018, { width: 0.04 }), 'bevelH');
  bevelH.rotation.y = Math.PI / 2;
  bevelH.position.set(-0.022, 0, 0);
  inputG.add(inputShaft, bevelH);
  setMM(inputG, { kind: 'lever' });
  g.add(inputG);

  // ───────────── 세로축(베벨 V, rotation.y = +Θ_in — 1쌍 굴림 방향) ─────────────
  const shaftV = named(new THREE.Group(), 'shaftV');
  shaftV.position.set(0.05, 0, 0);
  const vShaft = named(mesh(cylGeo('y', 0.02, 0.484, 0.942, 0, 0), matSteel), 'vShaft');
  const bevelV = named(bevelGear(8, 0.018, { width: 0.05 }), 'bevelV');
  bevelV.rotation.x = Math.PI / 2;
  bevelV.rotation.z = Math.PI / 8; // 맞물림 위상: 반 피치 어긋냄
  bevelV.position.set(0, 0.942, 0);
  shaftV.add(vShaft, bevelV);
  setMM(shaftV, { kind: 'lever' });
  g.add(shaftV);

  // ───────────── 아래유닛(조종축 (0.05, ·) 두레 rotation.y = ψ) ─────────────
  const swivelG = named(new THREE.Group(), 'swivelG');
  swivelG.position.set(0.05, 0, 0);
  const housingBack = named(mesh(boxGeo(-0.03, 0.26, 0.32, 0.592, -0.125, -0.113), matBody), 'housingBack');
  const housingLeft = named(mesh(boxGeo(-0.03, -0.018, 0.32, 0.496, -0.125, 0.12), matBody), 'housingLeft');
  const housingRight = named(mesh(holedRightWall(), matBody), 'housingRight');
  const housingBottom = named(mesh(boxGeo(-0.03, 0.26, 0.32, 0.332, -0.113, 0.12), matBody), 'housingBottom');
  const housingTop = named(mesh(holedTopWall(), matBody), 'housingTop');
  swivelG.add(housingBack, housingLeft, housingRight, housingBottom, housingTop);
  const bevelF = named(bevelGear(8, 0.022, { width: 0.05 }), 'bevelF');
  bevelF.rotation.y = -Math.PI / 2;
  bevelF.position.set(0.088, 0.442, 0);
  swivelG.add(bevelF);
  // 베벨 E(세로축 아래 이) — 유닛과 함께 조종축 두레 돌아야 조종 중에도 E·F 맞물림이 유지된다
  const bevelE = named(bevelGear(8, 0.022, { width: 0.04 }), 'bevelE');
  bevelE.rotation.x = Math.PI / 2;
  bevelE.position.set(0, 0.53, 0); // 꼭짓점 (0.05, 0.442) = 조종축 위
  swivelG.add(bevelE);
  const propShaftG = named(new THREE.Group(), 'propShaftG');
  propShaftG.position.set(0.088, 0.442, 0);
  const propShaft = named(mesh(cylGeo('x', 0.016, 0, 0.19, 0, 0), matSteel), 'propShaft');
  for (let b = 0; b < 3; b++) {
    const blade = named(mesh(boxGeo(0.015, 0.045, -0.08, -0.02, -0.018, 0.018), matBlade), `blade${b}`);
    blade.position.x = 0.167; // 축 끝면(0.19)에 0.008 물림
    blade.rotation.x = (b * 120 * Math.PI) / 180;
    propShaftG.add(blade);
  }
  propShaftG.add(propShaft);
  setMM(propShaftG, { kind: 'lever' });
  swivelG.add(propShaftG);
  setMM(swivelG, { kind: 'lever' });
  g.add(swivelG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBlade = addTip('t_blade', propShaftG, 0.19, -0.06, 0);
  const tEngine = addTip('t_engine', engine, -0.23, 1.05, 0);
  const tShaftV = addTip('t_shaftV', shaftV, 0, 0.7, 0);
  const tGears = addTip('t_gears', bevelV, 0, 0, 0);
  const tInput = addTip('t_input', inputShaft, -0.1, 0, 0);
  const tUnit = addTip('t_unit', housingBack, 0.1, 0.5, -0.112);
  const tSteer = addTip('t_steer', shaftV, 0, 0.5, 0); // 세로축 막대(0.484~0.942) 위
  void tGears;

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
    { st: 0, text: '프로펠러', target: tBlade, k: 0.5, x: 0.42, y: 0.42, z: 0.3 },
    { st: 0, text: '엔진', target: tEngine, k: 0.5, x: -0.32, y: 1.05, z: 0.3 },
    { st: 0, text: '세로축', target: tShaftV, k: 0.5, x: -0.12, y: 0.85, z: 0.3 },
    { st: 1, text: '꺾인 기어', target: tGears, k: 0.5, x: 0.24, y: 0.98, z: 0.3 },
    { st: 1, text: '가로축', target: tInput, k: 0.5, x: -0.35, y: 0.94, z: 0.3 },
    { st: 1, text: '세로축', target: tShaftV, k: 0.5, x: -0.12, y: 0.6, z: 0.3 },
    { st: 2, text: '조종축', target: tSteer, k: 0.3, x: 0, y: 0.52, z: 0.3 },
    { st: 2, text: '아래유닛', target: tUnit, k: 0.3, x: 0.34, y: 0.62, z: 0.3 },
    { st: 2, text: '프로펠러', target: tBlade, k: 0.3, x: 0.34, y: 0.47, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader177');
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
  let steerV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curPsi = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = steerV / 100;
    } else if (blend === null) {
      u = K.swU(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.swU(tm);
      } else {
        u = K.swU(tm) + (blend.u - K.swU(tm)) * (1 - k);
      }
    }
    curPsi = u * K.SWIVEL_MAX * DEG;
    const thetaIn = K.thetaIn(tm);
    inputG.rotation.x = thetaIn;
    shaftV.rotation.y = thetaIn;               // 1쌍: 90° 굴림(회전 벡터 +x → +y)
    swivelG.rotation.y = curPsi;
    bevelE.rotation.z = Math.PI / 8 - thetaIn; // 2쌍 스핀(−Θ) + 반 피치 위상
    bevelF.rotation.z = thetaIn;               // 2쌍: E와 맞물리는 스핀(+Θ)
    propShaftG.rotation.x = -thetaIn;          // F·축·날개 한 몸(입력축과 반대 부호)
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
    out.push({ label: '조종각', value: `${curPsi / DEG > 0 ? '+' : ''}${(curPsi / DEG).toFixed(1)}°` });
    out.push({ label: '프로펠러', value: `${(K.IN_SPD * 9.55).toFixed(0)} rpm(모형)` });
    out.push({ label: '방향', value: curPsi / DEG < -5 ? '좌회전' : curPsi / DEG > 5 ? '우회전' : '직진' });
    const phase = manual
      ? '조종 중'
      : Math.abs(curPsi / DEG) > 5
        ? '돌아서는 중'
        : '직진';
    out.push({ label: '단계', value: phase });
    const principle = [
      '아래유닛이 통째로 돌아 프로펠러 방향이 바뀌어요.',
      '꺾인 기어 두 쌍이 회전을 두 번 꺾어 전해요.',
      '세로축 아래 이가 도는 축의 이를 물어 함께 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '아래유닛 앞면을 잘라 베벌이 보이게 그렸어요.' });
    out.push({ label: '메모', value: '베벌의 이 모양을 단순하게 줄였어요.' });
    out.push({ label: '메모', value: '회전 속도를 아주 느리게 그렸어요(실물은 엔진으로 빠르게 돌아요).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '아래유닛이 통째로 돌아 프로펠러 방향이 바뀌어요.', view: { pos: [0.05, 0.7, 1.5], target: [0.1, 0.7, 0] } },
      { id: 'gears', label: '꺾인 기어', hint: '꺾인 기어 두 쌍이 회전을 두 번 꺾어 전해요.', view: { pos: [-0.24, 0.77, 1.03], target: [0.1, 0.72, 0] } },
      { id: 'steer', label: '조종', hint: '세로축 아래 이가 도는 축의 이를 물어 함께 돌아요.', view: { pos: [0.2, 0.67, 0.61], target: [0.18, 0.55, 0] } }
    ],
    setStage,
    controls: [{ id: 'steer', label: '조종', min: -100, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '좌회전', values: { steer: -100 } },
      { label: '직진', values: { steer: 0 } },
      { label: '우회전', values: { steer: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'steer') return;
      manual = true;
      blend = null;
      steerV = Math.max(-100, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: steerV / 100, t0: tm };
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
    view: { pos: [0.05, 0.7, 1.5], target: [0.1, 0.7, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
