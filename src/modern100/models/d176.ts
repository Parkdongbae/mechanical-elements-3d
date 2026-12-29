// 176 닻 감는 장치 — 정면(바퀴 축 z). 크랭크가 홈 바퀴를 돌리면 이가 사슬을 물어 감아
// 올리고, 손을 놓으면 멈춤쇠가 이빨에 걸려 닻 무게의 뒤돌림을 막는다.
// 설계표 176.md · 식 k176.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k176';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const AXY = 0.78;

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

/** 구멍 난 원형 관을 y축 방향으로 세운다(도립관) */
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

export default function buildD176(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matGold = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.15, 0.2), matBase), 'base');
  const framePostL = named(mesh(boxGeo(-0.09, -0.05, 0.3, 0.9, 0.09, 0.11), matBody), 'framePostL');
  const framePostR = named(mesh(boxGeo(0.15, 0.19, 0.3, 0.9, 0.09, 0.11), matBody), 'framePostR');
  const frameBeam = named(mesh(boxGeo(-0.09, 0.19, 0.84, 0.9, 0.09, 0.11), matBody), 'frameBeam');
  const frameR = named(mesh(boxGeo(-0.09, 0.19, 0.3, 0.9, -0.11, -0.09), matBody), 'frameR');
  const axle = named(mesh(cylGeo('z', 0.026, -0.09, 0.135, 0.05, AXY), matSteel), 'axle');
  const postBack = named(mesh(boxGeo(0.38, 0.46, 0.25, 0.85, -0.06, -0.02), matBody), 'postBack');
  const hawse = named(mesh(tubeAlongY(0.018, 0.04, 0.85, 0.9, 0.42), matSteel), 'hawse');
  const pileA = named(mesh(boxGeo(-0.357, -0.309, 0.27, 0.296, -0.007, 0.007), matSteel), 'pileA');
  const pileB = named(mesh(boxGeo(-0.353, -0.305, 0.3, 0.326, -0.007, 0.007), matSteel), 'pileB');
  const pileC = named(mesh(boxGeo(-0.35, -0.302, 0.33, 0.356, -0.007, 0.007), matSteel), 'pileC');
  const pawlRiser = named(mesh(boxGeo(0.15, 0.19, 0.9, 1.14, 0.09, 0.11), matSteel), 'pawlRiser');
  const pawlJib = named(mesh(boxGeo(0.19, 0.36, 1.06, 1.14, 0.09, 0.11), matSteel), 'pawlJib');
  const pawlPin = named(mesh(cylGeo('z', 0.006, 0.09, 0.11, 0.34, 1.06), matSteel), 'pawlPin');
  fixedG.add(base, framePostL, framePostR, frameBeam, frameR, axle, postBack, hawse, pileA, pileB, pileC, pawlRiser, pawlJib, pawlPin);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 홈 바퀴 + 크랭크(축 두레 rotation.z = Θ) ─────────────
  const wheelG = named(new THREE.Group(), 'wheelG');
  wheelG.position.set(0.05, AXY, 0);
  const wheel = spurGear(12, 0.045, { width: 0.07, spokes: 4, driver: true });
  wheelG.add(wheel);
  setMM(wheelG, { kind: 'lever' });
  g.add(wheelG);

  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(0.05, AXY, 0.128);
  const crankArm = named(mesh(boxGeo(0, 0.15, -0.012, 0.012, 0, 0.025), matSteel), 'crankArm');
  const crankKnob = named(mesh(cylGeo('z', 0.014, 0.025, 0.06, 0.15, 0), matSteel), 'crankKnob');
  crankG.add(crankArm, crankKnob);
  setMM(crankG, { kind: 'lever' });
  g.add(crankG);

  // ───────────── 멈춤쇠(걸개 축 두레 흔들림) ─────────────
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(0.34, 1.06, 0.1);
  const pawlArm = named(mesh(boxGeo(-0.0845, 0, -0.012, 0.012, -0.01, 0.01), matGold), 'pawlArm');
  pawlG.add(pawlArm);
  setMM(pawlG, { kind: 'lever' });
  g.add(pawlG);

  // ───────────── 사슬(구경 25링크 + 늘어진 9링크) ─────────────
  const chainG = named(new THREE.Group(), 'chainG');
  const linkGeo = boxGeo(-0.024, 0.024, -0.013, 0.013, -0.007, 0.007);
  const chainLinks: THREE.Mesh[] = [];
  for (let i = 0; i < 25; i++) {
    const l = named(mesh(linkGeo, matSteel), `chain${i}`);
    chainLinks.push(l);
    chainG.add(l);
  }
  setMM(chainG, { kind: 'lever' });
  g.add(chainG);

  const anchorG = named(new THREE.Group(), 'anchorG');
  anchorG.position.set(0, 0, 0);
  const hangLinks: THREE.Mesh[] = [];
  for (let j = 0; j < 9; j++) {
    const l = named(mesh(linkGeo, matSteel), `hang${j}`);
    hangLinks.push(l);
    anchorG.add(l);
  }
  const anchorShank = named(mesh(boxGeo(0.4, 0.44, 0, 0.1, -0.01, 0.01), matSteel), 'anchorShank');
  const anchorFluke = named(mesh(boxGeo(0.34, 0.5, -0.03, 0, -0.007, 0.007), matSteel), 'anchorFluke');
  anchorG.add(anchorShank, anchorFluke);
  setMM(anchorG, { kind: 'lever' });
  g.add(anchorG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tWheel = addTip('t_wheel', wheelG, 0, 0.315, 0.04);
  const tWheelR = addTip('t_wheel_r', wheelG, 0.3043, 0.0815, 0.04);
  const tChain = addTip('t_chain', chainG, -0.286, 0.61, 0);
  const tAnchor = addTip('t_anchor', anchorG, 0.42, 0.05, 0.01);
  const tCrank = addTip('t_crank', crankG, 0.15, 0, 0.045);
  const tAxle = addTip('t_axle', axle, 0.05, AXY, 0.09);
  const tPawl = addTip('t_pawl', pawlG, -0.03, 0, 0);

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
    { st: 0, text: '홈 바퀴', target: tWheel, k: 0.5, x: -0.28, y: 1.1, z: 0.3 },
    { st: 0, text: '사슬', target: tChain, k: 0.5, x: -0.38, y: 0.55, z: 0.3 },
    { st: 0, text: '닻', target: tAnchor, k: 0.5, x: 0.55, y: 0.42, z: 0.3 },
    { st: 1, text: '크랭크', target: tCrank, k: 0.5, x: -0.18, y: 0.7, z: 0.3 },
    { st: 1, text: '축', target: tAxle, k: 0.5, x: 0.28, y: 0.66, z: 0.3 },
    { st: 1, text: '이끝', target: tWheelR, k: 0.5, x: 0.28, y: 1.04, z: 0.3 },
    { st: 2, text: '멈춤쇠', target: tPawl, k: 0.5, x: 0.42, y: 1.04, z: 0.3 },
    { st: 2, text: '이끝', target: tWheelR, k: 0.5, x: 0.1, y: 1.06, z: 0.3 },
    { st: 2, text: '닻', target: tAnchor, k: 0.5, x: 0.27, y: 0.84, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader176');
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
  let windV = 0;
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
      u = windV / 100;
    } else if (blend === null) {
      u = K.windU(K.wheelTheta(tm));
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.windU(K.wheelTheta(tm));
      } else {
        u = K.windU(K.wheelTheta(tm)) + (blend.u - K.windU(K.wheelTheta(tm))) * (1 - k);
      }
    }
    curU = u;
    const theta = u * K.THETA_MAX;
    wheelG.rotation.z = theta;
    crankG.rotation.z = theta;
    pawlG.rotation.z = K.pawlAngle(manual ? -1 : tm, theta);
    for (let i = 0; i < chainLinks.length; i++) {
      const p = K.pathPoint(i * K.PITCH - theta * K.RC);
      chainLinks[i]!.position.set(p.x, p.y, 0);
      chainLinks[i]!.rotation.z = p.a;
    }
    const h = K.anchorH(theta);
    anchorG.position.y = h;
    for (let j = 0; j < hangLinks.length; j++) {
      const y = 0.837 - j * K.PITCH - h;
      hangLinks[j]!.position.set(0.42, y, 0);
      hangLinks[j]!.visible = y > 0.12;
    }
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
    const theta = curU * K.THETA_MAX;
    const h = K.anchorH(theta);
    out.push({ label: '닻 높이', value: `${h.toFixed(2)}칸` });
    out.push({ label: '감은 양', value: `${(curU * 100).toFixed(0)}%` });
    out.push({ label: '멈춤쇠', value: manual || !K.isWinding(tm) ? '물림' : '흔들림' });
    const phase = manual
      ? '감기 조절 중'
      : c < 3
        ? '감는 중'
        : c < 4.5
          ? '멈춤쇠 버팀'
          : '버팀(떨림)';
    out.push({ label: '단계', value: phase });
    const principle = [
      '크랭크가 바퀴를 돌리면 사슬을 물어 닻을 감아 올려요.',
      '바퀴의 이가 사슬 링크를 한 칸씩 물어요.',
      '손을 놓으면 멈춤쇠가 이빨에 걸려 되돌림을 막아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '사슬을 링크 몇 개로 줄여 그렸어요(실물은 수십 미터예요).' });
    out.push({ label: '메모', value: '배 안쪽 사슬 창고는 생략하고 뭉치 하나로 그렸어요.' });
    out.push({ label: '메모', value: '바퀴가 돌아가는 속도를 아주 느리게 그렸어요(실물은 크랭크로 빠르게 돌려요).' });
    out.push({ label: '메모', value: '멈춤쇠를 바퀴 이끝 앞면에 나란히 그렸어요(실물은 이 사이에 걸어요).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '크랭크가 바퀴를 돌리면 사슬을 물어 닻을 감아 올려요.', view: { pos: [0, 0.7, 1.5], target: [0, 0.7, 0] } },
      { id: 'wheel', label: '바퀴', hint: '바퀴의 이가 사슬 링크를 한 칸씩 물어요.', view: { pos: [0.02, 0.78, 0.8], target: [0.08, 0.78, 0] } },
      { id: 'pawl', label: '멈춤쇠', hint: '손을 놓으면 멈춤쇠가 이빨에 걸려 되돌림을 막아요.', view: { pos: [0.26, 0.9, 0.6], target: [0.26, 0.88, 0.02] } }
    ],
    setStage,
    controls: [{ id: 'wind', label: '감기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내려', values: { wind: 0 } },
      { label: '중간', values: { wind: 50 } },
      { label: '감음', values: { wind: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wind') return;
      manual = true;
      blend = null;
      windV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: windV / 100, t0: tm };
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
    view: { pos: [0, 0.7, 1.5], target: [0, 0.7, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
