// 175 날개 각을 바꾸는 프로펠러 — 옆모습(축 방향 x). 밀대가 앞뒤로 움직이면 기울어진
// 홈 벽 넷이 뿌리의 핀 끝을 밀어 두 날개의 각을 함께 비틴다. 허브는 앞쪽 절반을 잘라 안을 보임.
// 설계표 175.md · 식 k175.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { annularSector, extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k175';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const AXY = 0.85;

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

/** 구멍 난 사각 판을 x축 방향으로 눕힌다(밀대축이 지나는 구멍) */
function holedPlateAlongX(half: number, holeR: number, thick: number, cx: number, cy: number): THREE.BufferGeometry {
  const shape = shapeFrom([
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half]
  ]);
  shape.holes.push(new THREE.Path().absarc(0, 0, holeR, 0, Math.PI * 2, true));
  const geo = extrude(shape, thick, 0, 16);
  geo.rotateY(Math.PI / 2);
  geo.translate(cx, cy, 0);
  return geo;
}

/** 반지름 띠(안·바깥 원)를 x축 방향 관으로 눕힌다 */
function tubeAlongX(rIn: number, rOut: number, x0: number, x1: number, cy: number): THREE.BufferGeometry {
  const shape = shapeFrom([
    [rOut, -rOut],
    [rOut, rOut],
    [-rOut, rOut],
    [-rOut, -rOut]
  ]);
  shape.holes.push(new THREE.Path().absarc(0, 0, rIn, 0, Math.PI * 2, true));
  const geo = extrude(shape, x1 - x0, 0, 32);
  geo.rotateY(Math.PI / 2);
  geo.translate((x0 + x1) / 2, cy, 0);
  return geo;
}

export default function buildD175(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBlade = paint(0x2f7fd8, { roughness: 0.45, metalness: 0.1 });
  const matWall = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.15, 0.2), matBase), 'base');
  const pylonL = named(mesh(boxGeo(-0.28, -0.2, 0.18, 0.9, 0.05, 0.11), matBody), 'pylonL');
  const pylonR = named(mesh(boxGeo(-0.28, -0.2, 0.18, 0.9, -0.11, -0.05), matBody), 'pylonR');
  const pylonTop = named(mesh(boxGeo(-0.28, -0.2, 0.9, 0.96, -0.11, 0.11), matBody), 'pylonTop');
  const leg = named(mesh(boxGeo(-0.2, -0.16, 0.18, 0.815, -0.045, 0.045), matBody), 'leg');
  const saddle = named(mesh(boxGeo(-0.2, -0.16, 0.815, 0.822, -0.05, 0.05), matSteel), 'saddle');
  const shaftTube = named(mesh(tubeAlongX(0.028, 0.032, -0.21, -0.04, AXY), matSteel), 'shaftTube');
  const mountPlate = named(mesh(holedPlateAlongX(0.13, 0.026, 0.02, -0.22, AXY), matSteel), 'mountPlate');
  const bracket = named(mesh(boxGeo(-0.2, -0.04, AXY - 0.03, AXY + 0.03, -0.135, -0.09), matSteel), 'bracket');
  const hubShape = annularSector(0.05, 0.135, (-90 * Math.PI) / 180, (90 * Math.PI) / 180);
  const hubGeo = extrude(hubShape, 0.24, 0, 24);
  hubGeo.rotateY(Math.PI / 2);
  hubGeo.translate(0.08, AXY, 0);
  const hub = named(mesh(hubGeo, matSteel), 'hub');
  fixedG.add(base, pylonL, pylonR, pylonTop, leg, saddle, shaftTube, mountPlate, bracket, hub);
  let pivotPinB: THREE.Mesh | null = null;
  for (const sy of [1, -1] as const) {
    const tag2 = sy > 0 ? 'T' : 'B';
    const [b0, b1] = sy > 0 ? [AXY + 0.055, AXY + 0.085] : [AXY - 0.085, AXY - 0.055];
    fixedG.add(named(mesh(boxGeo(0.14, 0.18, b0, b1, 0, 0.05), matSteel), `rootPost${tag2}`));
    const [pi0, pi1] = sy > 0 ? [AXY + 0.06, AXY + 0.15] : [AXY - 0.15, AXY - 0.06];
    const pivotPin = named(mesh(cylGeo('y', 0.008, pi0, pi1, 0.156, 0.04), matSteel), `pivotPin${tag2}`);
    fixedG.add(pivotPin);
    if (sy < 0) pivotPinB = pivotPin;
  }
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 요크 묶음 둘(도는 축 (0.156, ±0.12, 0.04) 두레 +τ) ─────────────
  const yokeGs: THREE.Group[] = [];
  for (const sy of [1, -1] as const) {
    const yokeG = named(new THREE.Group(), `yokeG${sy > 0 ? 'T' : 'B'}`);
    yokeG.position.set(0.156, AXY + sy * 0.12, 0.04);
    const yoke = named(mesh(boxGeo(0.01, 0.03, -0.022, 0.022, -0.008, 0.02), matSteel), `yoke${sy > 0 ? 'T' : 'B'}`);
    const blade = named(
      mesh(boxGeo(-0.05, 0.05, sy > 0 ? 0.022 : -0.43, sy > 0 ? 0.43 : -0.022, -0.007, 0.007), matBlade),
      `blade${sy > 0 ? 'T' : 'B'}`
    );
    const pitchPin = named(mesh(cylGeo('x', 0.014, -K.L, 0, 0, 0), matWall), `pitchPin${sy > 0 ? 'T' : 'B'}`);
    yokeG.add(yoke, blade, pitchPin);
    setMM(yokeG, { kind: 'lever' });
    g.add(yokeG);
    yokeGs.push(yokeG);
  }

  // ───────────── 밀대 묶음(앞뒤로 슬라이드) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  const rodShaft = named(mesh(cylGeo('x', 0.02, -0.34, 0.06, AXY, 0), matSteel), 'rodShaft');
  const riser = named(mesh(boxGeo(0.02, 0.1, AXY - 0.06, AXY + 0.06, 0, 0.105), matSteel), 'rodRiser');
  const rodHead = named(mesh(boxGeo(0.02, 0.155, AXY - 0.045, AXY + 0.045, 0.105, 0.14), matSteel), 'rodTopBar');
  rodG.add(rodShaft, riser, rodHead);
  const tanA = Math.tan(K.ALPHA * DEG);
  const lineZ = (x: number): number => K.Z00 + tanA * (K.XF0 - x);
  const midX = (K.WALL_X0 + K.WALL_X1) / 2;
  const midZ = lineZ(midX);
  const offZ = Math.cos(K.ALPHA * DEG) * 0.033;
  const offX = Math.sin(K.ALPHA * DEG) * 0.033;
  const wallLen = (K.WALL_X1 - K.WALL_X0) / Math.cos(K.ALPHA * DEG);
  /** 홈 벽 넷 — 핀 높이(±0.12)마다 한 쌍, α 로 기울어진 좁은 판(밀대와 함께 슬라이드) */
  const mkWall = (sy: number, sign: number, nm: string): THREE.Mesh => {
    const w = named(mesh(boxGeo(-wallLen / 2, wallLen / 2, -0.021, 0.021, -0.006, 0.006), matWall), nm);
    w.position.set(midX + sign * offX, AXY + sy * 0.12, midZ + sign * offZ);
    w.rotation.y = K.ALPHA * DEG;
    return w;
  };
  const wallA = mkWall(1, 1, 'grooveWallAT');
  const wallB = mkWall(1, -1, 'grooveWallBT');
  const wallC = mkWall(-1, 1, 'grooveWallAB');
  const wallD = mkWall(-1, -1, 'grooveWallBB');
  const knob = named(mesh(boxGeo(-0.37, -0.32, AXY - 0.05, AXY + 0.05, -0.02, 0.02), matSteel), 'rodKnob');
  rodG.add(wallA, wallB, wallC, wallD, knob);
  setMM(rodG, { kind: 'lever' });
  g.add(rodG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBlade = addTip('t_blade', yokeGs[0]!, 0.02, 0.3, 0);
  const tHub = addTip('t_hub', hub, -0.10, AXY - 0.095, -0.095);
  const tKnob = addTip('t_knob', knob, -0.33, AXY, 0);
  const tYokeT = addTip('t_yokeT', yokeGs[0]!, 0.02, -0.01, 0.01);
  const tYokeB = addTip('t_yokeB', yokeGs[1]!, 0.02, 0.01, 0.01);
  const tPinT = addTip('t_pinT', yokeGs[0]!, -0.025, 0, 0);
  const tWall = addTip('t_wall', wallA, 0, 0, 0);
  const tHead = addTip('t_head', rodHead, 0.08, AXY + 0.045, 0.14);
  const tAxis = addTip('t_axis', pivotPinB!, 0.156, AXY - 0.12, 0.04);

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
    { st: 0, text: '날개', target: tBlade, k: 0.5, x: 0.32, y: 1.15, z: 0.3 },
    { st: 0, text: '허브', target: tHub, k: 0.5, x: -0.32, y: 0.72, z: 0.3 },
    { st: 0, text: '밀대', target: tKnob, k: 0.5, x: -0.35, y: 0.98, z: 0.3 },
    { st: 1, text: '뿌리', target: tYokeT, k: 0.5, x: 0.35, y: 1.08, z: 0.3 },
    { st: 1, text: '도는 축', target: tAxis, k: 0.5, x: -0.12, y: 0.7, z: 0.3 },
    { st: 1, text: '요크', target: tYokeB, k: 0.5, x: 0.4, y: 0.74, z: 0.3 },
    { st: 2, text: '홈 벽', target: tWall, k: 0.5, x: 0.3, y: 1.02, z: 0.35 },
    { st: 2, text: '핀', target: tPinT, k: 0.5, x: -0.05, y: 0.86, z: 0.32 },
    { st: 2, text: '밀대', target: tHead, k: 0.5, x: -0.15, y: 0.82, z: 0.38 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader175');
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
  let pitchV = 0;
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
      u = pitchV / 100;
    } else if (blend === null) {
      u = K.rodU(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.rodU(tm);
      } else {
        u = K.rodU(tm) + (blend.u - K.rodU(tm)) * (1 - k);
      }
    }
    curU = u;
    const s = K.rodS(u);
    const tau = K.tauOf(s);
    rodG.position.x = s;
    yokeGs[0]!.rotation.y = tau;
    yokeGs[1]!.rotation.y = tau;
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
    const tau = K.tauOf(K.rodS(curU));
    out.push({ label: '피치 각', value: `${(tau / DEG).toFixed(1)}°` });
    out.push({ label: '밀대', value: `${(curU * 100).toFixed(0)}%` });
    out.push({ label: '밀대 이동', value: `${K.rodS(curU).toFixed(2)}칸` });
    const phase = manual
      ? '피치 조절 중'
      : c < K.T / 2
        ? '굵게 하는 중'
        : '잘게로';
    out.push({ label: '단계', value: phase });
    const principle = [
      '밀대가 앞뒤로 움직이며 두 날개의 각을 함께 바꿔요.',
      '날개 뿌리가 도는 축을 두레 돌아요.',
      '기울어진 홈 벽이 핀을 밀어 비틀어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '허브를 앞쪽 절반 잘라 안이 보이게 그렸어요(실물은 둥근 통 안에 숨어 있어요).' });
    out.push({ label: '메모', value: '프로펠러가 돌아가는 모습은 생략하고 날개 각이 바뀌는 장치만 그렸어요.' });
    out.push({ label: '메모', value: '실물은 유압·전기로 밀지만 모형은 밀대 하나로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '밀대가 앞뒤로 움직이며 두 날개의 각을 함께 바꿔요.', view: { pos: [0, 0.85, 1.9], target: [-0.05, 0.85, 0] } },
      { id: 'root', label: '뿌리', hint: '날개 뿌리가 도는 축을 두레 돌아요.', view: { pos: [0.16, 1.0, 1.05], target: [0.1, 0.88, 0.02] } },
      { id: 'cam', label: '홈', hint: '기울어진 홈 벽이 핀을 밀어 비틀어요.', view: { pos: [0.4, 1.8, 0.75], target: [0.1, 0.95, 0.05] } }
    ],
    setStage,
    controls: [{ id: 'pitch', label: '피치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '잘게', values: { pitch: 0 } },
      { label: '중간', values: { pitch: 50 } },
      { label: '굵게', values: { pitch: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pitch') return;
      manual = true;
      blend = null;
      pitchV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: pitchV / 100, t0: tm };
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
    view: { pos: [0, 0.85, 1.9], target: [-0.05, 0.85, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
