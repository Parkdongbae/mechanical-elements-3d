// 157 종이 구멍 뚫개 — 손잡이를 누르면 지레가 돌아 둥근 칼이 내려와 종이에 구멍을 내고, 용수철이 지레를 올린다.
// 설계표 docs/modern100-sheets/157.md · 식은 kit/k157.ts. 자동 T = 6초, 조작 누르기는 모든 단계에서 자세만 바꾼다.
// 종이 조각은 이미 뚫려 패 구멍 안에 있는 것으로 그렸다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { coilSpring } from '../kit/spring';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k157';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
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

/** 힘 화살표(몸통·촉을 따로 두고 길이를 scale 로 정한다) */
function makeArrow(name: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

export default function buildD157(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBody = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matSteel = paint(0x9fb3bd, { roughness: 0.45, metalness: 0.3 });
  const matLever = paint(0x4d5a64, { roughness: 0.5, metalness: 0.2 });
  const matPad = paint(0xd9d4c8, { roughness: 0.6, metalness: 0 });
  const matPaper = paint(0xf4f4ec, { roughness: 0.7, metalness: 0 });
  const matAxle = paint(0x6f7a84, { roughness: 0.45, metalness: 0.3 });

  // ───────────── 몸통 · 기둥 · 받침점 핀(고정) ─────────────
  const base = named(mesh(boxGeo(-0.95, 0.9, 0.18, 0.3, -0.22, 0.22), matBody), 'base');
  const column = named(mesh(boxGeo(-0.95, -0.28, 0.3, 0.76, -0.22, 0.22), matBody), 'column');
  const pivotPin = named(mesh(cylGeo('z', 0.02, -0.16, 0.16, K.P[0], K.P[1]), matAxle), 'pivotPin');
  g.add(base, column, pivotPin);

  // ───────────── 받침 판(구멍 뚫린 압출 — x-z 평면으로 눕힌다) · 종이(구멍 뚫림) · 조각 ─────────────
  const padSh = shapeFrom([[0.342, -0.16], [0.642, -0.16], [0.642, 0.16], [0.342, 0.16]]);
  padSh.holes.push(circlePath(K.HOLE_X, 0, 0.077));
  const pad = named(mesh(extrude(padSh, 0.045), matPad), 'pad');
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.3225;
  const paperSh = shapeFrom([[0.36, -0.145], [0.63, -0.145], [0.63, 0.145], [0.36, 0.145]]);
  paperSh.holes.push(circlePath(K.HOLE_X, 0, 0.0755));
  const paper1 = named(mesh(extrude(paperSh, 0.008), matPaper), 'paper1');
  paper1.rotation.x = -Math.PI / 2;
  paper1.position.y = 0.349;
  const paper2 = named(mesh(extrude(paperSh, 0.008), matPaper), 'paper2');
  paper2.rotation.x = -Math.PI / 2;
  paper2.position.y = 0.357;
  const scrap = named(mesh(cylGeo('y', 0.072, 0.3, K.SCRAP_TOP, K.HOLE_X, 0), matPaper), 'scrap');
  g.add(pad, paper1, paper2, scrap);

  // ───────────── 지레 묶음(leverG — 받침점 두레 rotation.z) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.P[0], K.P[1], 0);
  const leverSh = shapeFrom([
    [-0.08, 0.02], [-0.01, -0.008], [0.05, -0.02], [1.44, -0.02], [1.44, 0.1], [1.42, 0.16], [1.22, 0.16], [1.2, 0.1], [-0.01, 0.1]
  ]);
  const lever = named(mesh(extrude(leverSh, 0.05, 0.004, 8), matLever), 'lever');
  leverG.add(lever);
  g.add(leverG);

  // ───────────── 둥근 칼(세로 슬라이드 — 패 구멍이 안내, x 고정) ─────────────
  const tube = named(mesh(cylGeo('y', 0.075, -K.TUBE_LEN / 2, K.TUBE_LEN / 2, 0, 0), matSteel), 'tube');
  tube.position.set(K.HOLE_X, K.tubeBottomY(0) + K.TUBE_LEN / 2, 0);
  g.add(tube);

  // ───────────── 용수철(길이 변함 — 아랫면 받침대 0.30 고정, 세워 세운다) ─────────────
  const spring = coilSpring('spring', 12, 0.032, 0.006, 0x2fae5a);
  spring.group.rotation.z = Math.PI / 2;
  spring.group.position.set(0.037, 0.3, 0);
  g.add(spring.group);

  // ───────────── 힘 화살표 ─────────────
  const pressArrow = makeArrow('pressArrow', 0x2f7fd8); // 손잡이를 누르는 힘(−y)
  pressArrow.rotation.z = Math.PI;
  setArrow(pressArrow, 0.16);
  g.add(pressArrow);
  const returnArrow = makeArrow('returnArrow', 0x2fae5a); // 용수철이 올리는 힘(+y)
  setArrow(returnArrow, 0.14);
  g.add(returnArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tHandle = addTip('t_handle', leverG, 1.33, 0.14, 0.026);
  const tTube = addTip('t_tube', tube, 0, -0.05, 0.078);
  const tLever = addTip('t_lever', leverG, 0.6, 0.06, 0.026);
  // 용수철 묶음은 rotation.z = π/2 로 세웠다 — 로컬 +x 가 위로. (0.2, 0, 0.038) → 세계 (0.037, 0.5, 0.038) 코일 겉면
  const tSpring = addTip('t_spring', spring.group, 0.2, 0, 0.038);  addTip('t_pivot', g, K.P[0], 0.8, 0.05);
  addTip('t_pad', g, 0.58, 0.35, -0.12);
  const tPaper = addTip('t_paper', g, 0.45, 0.365, 0.1);
  addTip('t_hole', g, K.HOLE_X, 0.345, -0.02);
  const tScrap = addTip('t_scrap', g, K.HOLE_X, 0.312, 0.055); // 조각 겉면(눌려도 관 아랫면 0.318 아래)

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
    { st: 0, text: '손잡이', target: tHandle, k: 0.6, x: 1.06, y: 1.22, z: 0.45 },
    { st: 0, text: '둥근 칼', target: tTube, k: 0.6, x: 0.75, y: 1.05, z: 0.35 },
    { st: 0, text: '받침 판', target: null, k: 0.6, x: 0.75, y: 0.6, z: -0.4 },
    { st: 0, text: '용수철', target: tSpring, k: 0.6, x: -0.15, y: 1.0, z: 0.4 },
    { st: 1, text: '받침점', target: null, k: 0.5, x: -0.7, y: 1.05, z: -0.3 },
    { st: 1, text: '지레', target: tLever, k: 0.5, x: 0.5, y: 1.25, z: 0.45 },
    { st: 1, text: '용수철', target: tSpring, k: 0.5, x: -0.5, y: 0.95, z: 0.45 },
    { st: 1, text: '손잡이', target: tHandle, k: 0.5, x: 0.85, y: 1.42, z: 0.45 },
    { st: 2, text: '둥근 칼', target: tTube, k: 0.44, x: 0.35, y: 0.95, z: 0.4 },
    { st: 2, text: '종이', target: tPaper, k: 0.44, x: 0.15, y: 0.75, z: 0.45 },
    { st: 2, text: '구멍', target: null, k: 0.44, x: 0.85, y: 0.6, z: -0.4 },
    { st: 2, text: '종이 조각', target: tScrap, k: 0.44, x: 0.8, y: 0.55, z: 0.4 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader157');
  g.add(noLeader);
  const padTip = addTip('t_padTag', g, 0.55, 0.35, -0.14);
  for (const d of TAGS) {
    if (d.text === '받침 판') d.target = padTip;
    if (d.text === '받침점') d.target = g.getObjectByName('pivotPin') ?? noLeader;
    if (d.text === '구멍') d.target = padTip;
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let press = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let curDu = 0;
  const gripRestY = K.gripTop(0)[1];
  const tubeRestY = K.tubeBottomY(0);

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = press / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curDu = u - curU;
    curU = u;
    const a = K.leverAngle(u);
    leverG.rotation.z = a * K.DEG;
    tube.position.y = K.tubeBottomY(u) + K.TUBE_LEN / 2;
    const slen = K.springLen(u);
    spring.set(slen);

    const grip = K.gripTop(u);
    pressArrow.visible = curDu > 1e-4;
    if (pressArrow.visible) {
      const len = 0.12 + 0.08 * u;
      setArrow(pressArrow, len);
      pressArrow.position.set(grip[0], grip[1] + len, 0); // 촉이 그립 윗면에 닿는다(d107 방식)
    }
    returnArrow.visible = curDu < -1e-4;
    if (returnArrow.visible) {
      setArrow(returnArrow, 0.1 + 0.1 * (1 - u));
      returnArrow.position.set(0.037, 0.3 + slen + 0.02, 0);
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const wraps: THREE.Group[] = [];
  {
    let i = 0;
    for (const child of tagRoot.children) {
      wraps.push(child as THREE.Group);
      i++;
    }
  }

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 내려온 거리', value: (gripRestY - K.gripTop(u)[1]).toFixed(3) });
    out.push({ label: '칼 내려온 거리', value: (tubeRestY - K.tubeBottomY(u)).toFixed(3) });
    out.push({ label: '지레 비', value: '1.51:1 (칼의 힘)' });
    out.push({ label: '용수철 길이', value: K.springLen(u).toFixed(3) });
    const phase = manual
      ? curDu > 1e-4
        ? '누르는 중'
        : curDu < -1e-4
          ? '돌아오는 중'
          : u > 0.98
            ? '누른 상태'
            : u < 0.02
              ? '쉼'
              : '멈춤'
      : c < 1.2
        ? '누르는 중'
        : c < 2.2
          ? '누른 상태'
          : c < 3.4
            ? '돌아오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 누르면 지레가 받침점 두레 돌아 둥근 칼을 내려요.',
      '칼이 받침점에서 가까워서 칼이 누르는 힘은 손의 1.51배예요.',
      '손을 떼면 용수철이 지레를 밀어 올려 처음 자리로 돌아와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '종이 조각은 이미 뚫려 구멍 안에 있는 것으로 그렸어요.' });
    out.push({ label: '메모', value: '용수철을 실물보다 굵고 길게 그렸어요. 초록은 용수철이에요.' });
    out.push({ label: '메모', value: '종이 두 장만 깔았어요. 한 구멍 뚫개를 골랐어요. 각도와 용수철 길이는 모형 값이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 누르면 지레가 돌아 둥근 칼이 내려와 종이에 구멍을 내요.', view: { pos: [0.5, 1.5, 2.9], target: [0.05, 0.58, 0] } },
      { id: 'lever', label: '지레', hint: '손잡이가 받침점에서 칼보다 멀어요. 그래서 칼이 누르는 힘이 손보다 1.51배 커져요.', view: { pos: [0.05, 1.42, 2.6], target: [0.2, 0.72, 0] } },
      { id: 'cut', label: '칼과 종이', hint: '손을 떼면 용수철이 지레를 밀어 올리고, 따낸 조각은 패 구멍 안에 쌓여요.', view: { pos: [0.95, 1.05, 1.45], target: [0.42, 0.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누르기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '놓기', values: { press: 0 } },
      { label: '반', values: { press: 50 } },
      { label: '끝까지', values: { press: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      manual = true;
      blend = null;
      press = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: press / 100, t0: tm };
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
    view: { pos: [0.5, 1.5, 2.9], target: [0.05, 0.58, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
