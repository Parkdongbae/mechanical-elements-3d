// 155 문 닫힘 장치 — 문을 열면 클로저 속 용수철이 눌리고, 손을 떼면 용수철이 펴지며 오일 저항을 받아 천천히 닫힌다.
// 설계표 docs/modern100-sheets/155.md · 식은 kit/k155.ts. 자동 T = 6초, 조작 문 열기는 모든 단계에서 자세만 바꾼다.
// 덮개와 문의 자물쇠는 설계표대로 뺐다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { coilSpring } from '../kit/spring';
import { darkSteel, glow, paint } from '../../models/materials';
import { mesh, extrude, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k155';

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

export default function buildD155(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.0));

  // ───────────── 재질 ─────────────
  const matDoor = paint(0x8a7a68, { roughness: 0.6, metalness: 0 });
  const matFrame = paint(0x4a4f55, { roughness: 0.55, metalness: 0 });
  const matDark = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matBody = paint(0xd9d4c8, { roughness: 0.6, metalness: 0 });
  const matRod = darkSteel({ color: 0x58626d });
  const matOil = paint(0xb8860b, { roughness: 0.35, metalness: 0.1 });
  const matAxle = darkSteel({ color: 0x6f7a84 });

  // ───────────── 경첩 축 둘(고정) ─────────────
  const hinge1 = named(mesh(cylGeo('y', 0.04, 0.18, 0.44, K.H[0], K.H[1] - 0.12), matAxle), 'hinge1');
  const hinge2 = named(mesh(cylGeo('y', 0.04, 0.18, 0.44, K.H[0], K.H[1] + 0.12), matAxle), 'hinge2');
  g.add(hinge1, hinge2);

  // ───────────── 문틀 벽 · 스톱 띠 · 팔 브래킷 · 팔 핀(고정) ─────────────
  const frameWall = named(mesh(boxGeo(0.50, 0.80, 0.18, 0.26, 0.30, 1.20), matFrame), 'frameWall');
  const frameStop = named(mesh(boxGeo(0.48, 0.50, 0.18, 0.28, 0.30, 1.20), matDark), 'frameStop');
  const frameBracket = named(mesh(boxGeo(0.62, 0.78, 0.18, 0.30, 0.88, 1.02), matFrame), 'frameBracket');
  const framePin = named(mesh(cylGeo('y', 0.02, 0.30, 0.42, K.F[0], K.F[1]), matAxle), 'framePin');
  g.add(frameWall, frameStop, frameBracket, framePin);

  // ───────────── 문짝 묶음(경첩 둘레 rotation.y — 문과 함께 도는 것 전부의 어머니) ─────────────
  const leafG = named(new THREE.Group(), 'leafG');
  leafG.position.set(K.H[0], 0, K.H[1]);
  // +z 끝 모서리를 스윙 호(반지름 1.98) 안으로 깎는다 — 안 깎으면 열림 초반에 모서리가 스톱 띠를 스친다(실물 래치 모서리 라운딩)
  const leafBarGeo = extrude(shapeFrom([[0, 0.2], [1.98, 0.2], [1.98, 0], [1.96987, -0.2], [0, -0.2]]), 0.05);
  const leafEdgeGeo = extrude(shapeFrom([[1.88, 0.2], [1.98, 0.2], [1.98, 0], [1.96987, -0.2], [1.88, -0.2]]), 0.065);
  leafBarGeo.rotateX(-Math.PI / 2);
  leafBarGeo.translate(0, 0.205, 0);
  leafEdgeGeo.rotateX(-Math.PI / 2);
  leafEdgeGeo.translate(0, 0.2125, 0);
  const leafBar = named(mesh(leafBarGeo, matDoor), 'doorLeaf');
  const leafEdge = named(mesh(leafEdgeGeo, matDoor), 'leafEdge');
  const knob = named(mesh(cylGeo('y', 0.035, 0.23, 0.30, K.LEAF - 0.12, 0), matRod), 'knob');
  leafG.add(leafBar, leafEdge, knob);
  g.add(leafG);

  // ───────────── 클로저 본체(문짝 자식 — 문과 함께 돈다) ─────────────
  const sideWallL = named(mesh(boxGeo(0.95, 1.60, 0.23, 0.37, -0.15, -0.12), matBody), 'bodySideL');
  const sideWallR = named(mesh(boxGeo(0.95, 1.60, 0.23, 0.37, 0.12, 0.15), matBody), 'bodySideR');
  const endWallR = named(mesh(boxGeo(1.54, 1.60, 0.23, 0.37, -0.15, 0.15), matBody), 'bodyEndR');
  const endHalfL1 = named(mesh(boxGeo(0.95, 1.01, 0.23, 0.37, -0.12, -0.055), matBody), 'bodyEndHalfL1');
  const endHalfL2 = named(mesh(boxGeo(0.95, 1.01, 0.23, 0.37, 0.055, 0.12), matBody), 'bodyEndHalfL2');
  leafG.add(sideWallL, sideWallR, endWallR, endHalfL1, endHalfL2);

  // ───────────── 피스톤 · 오일 · 용수철(문짝 자식 — 본체 안에서 x 로 움직인다) ─────────────
  const piston = named(mesh(cylGeo('x', 0.052, 0, 0.05, 0.305, 0), matRod), 'piston');
  const oil = named(mesh(cylGeo('x', 0.024, 0, 1, 0.305, 0), matOil), 'oil');
  const spring = coilSpring('spring', 10, 0.032, 0.006, 0x2fae5a);
  leafG.add(piston, oil, spring.group);

  // ───────────── 본체 핀 · 조절 나사 둘(문짝 자식, 고정) ─────────────
  const studPin = named(mesh(cylGeo('y', 0.02, 0.34, 0.46, K.STUD[0], K.STUD[1]), matAxle), 'studPin');
  const valveA = named(mesh(cylGeo('x', 0.012, 1.60, 1.64, 0.28, -0.06), matDark), 'valveA');
  const valveB = named(mesh(cylGeo('x', 0.012, 1.60, 1.64, 0.28, 0.06), matDark), 'valveB');
  leafG.add(studPin, valveA, valveB);

  // ───────────── 팔 둘 + 팔꿈치 핀(문틀 핀 ↔ 본체 핀, 평면에서 눕는다) ─────────────
  const armMat = paint(0x2f7fd8, { roughness: 0.5, metalness: 0.1 });
  const armMain = named(mesh(cylGeo('x', 0.015, 0, K.ARM, 0, 0), armMat), 'armMain');
  const armElbow = named(mesh(cylGeo('x', 0.015, 0, K.ARM, 0, 0), armMat), 'armElbow');
  const elbowPin = named(mesh(cylGeo('y', 0.02, 0.34, 0.46, 0, 0), matAxle), 'elbowPin');
  g.add(armMain, armElbow, elbowPin);

  // ───────────── 힘 화살표 ─────────────
  const handArrow = makeArrow('handArrow', 0x7a4fd0); // 문을 여는 손(문 끝단 위, −z)
  handArrow.rotation.x = -Math.PI / 2;
  handArrow.position.set(K.LEAF - 0.28, 0.42, 0.26);
  setArrow(handArrow, 0.16);
  leafG.add(handArrow);
  const springArrow = makeArrow('springArrow', 0x2fae5a); // 용수철이 미는 힘(피스톤 왼면에서 −x)
  springArrow.rotation.z = Math.PI / 2;
  setArrow(springArrow, 0.12);
  leafG.add(springArrow);
  const oilArrow = makeArrow('oilArrow', 0xe03a2e); // 오일 저항(피스톤 오른면에서 움직임의 반대 방향)
  setArrow(oilArrow, 0.1);
  leafG.add(oilArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tLeaf0 = addTip('t_leaf0', leafG, 0.9, 0.24, 0.05);
  const tFrame0 = addTip('t_frame0', g, 0.65, 0.27, 1.05);
  const tCloser0 = addTip('t_closer0', leafG, 1.27, 0.38, 0);
  const tArm0 = addTip('t_arm0', armMain, 0.6, 0.05, 0);
  const tPiston1 = addTip('t_piston1', piston, 0.025, 0.37, 0);
  const tSpring1 = addTip('t_spring1', spring.group, 0.3, 0.05, 0);
  const tOil1 = addTip('t_oil1', oil, 0.5, 0.03, 0.03);
  const tValve1 = addTip('t_valve1', leafG, 1.63, 0.31, 0.06);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 화살표와 함께 보이는 이름표 */
    arrow?: 'hand' | 'spr' | 'oil';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '문짝', target: tLeaf0, k: 0.6, x: -0.6, y: 0.45, z: 1.4 },
    { st: 0, text: '문틀', target: tFrame0, k: 0.6, x: 1.1, y: 0.45, z: 1.3 },
    { st: 0, text: '클로저', target: tCloser0, k: 0.6, x: 0.6, y: 0.45, z: 0.6 },
    { st: 0, text: '팔', target: tArm0, k: 0.6, x: 1.0, y: 0.45, z: 0.3 },
    { st: 1, text: '피스톤', target: tPiston1, k: 0.5, x: 0.7, y: 0.45, z: 0.3 },
    { st: 1, text: '용수철', target: tSpring1, k: 0.5, x: 0.2, y: 0.45, z: 0.3 },
    { st: 1, text: '오일', target: tOil1, k: 0.5, x: 0.9, y: 0.45, z: 0.3 },
    { st: 1, text: '조절 나사', target: tValve1, k: 0.5, x: 1.9, y: 0.45, z: 0.1 },
    { st: 2, text: '문 여는 손', target: null, k: 0.44, x: 0.15, y: 0.55, z: 0.45, arrow: 'hand' },
    { st: 2, text: '용수철이 미는 힘', target: null, k: 0.44, x: -0.75, y: 0.55, z: 0.5, arrow: 'spr' },
    { st: 2, text: '오일 저항', target: null, k: 0.44, x: -0.3, y: 0.55, z: 0.62, arrow: 'oil' }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader155');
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
  let open = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let prevU = 0;
  let lastDu = 0; // notes 가 읽는 마지막 apply 의 진행 방향(apply 뒤 prevU = u 라 notes 에서 다시 계산하면 0 이 된다)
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
      u = open / 100;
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
    curU = u;
    const du = u - prevU;
    prevU = u;
    lastDu = du;
    const pose = K.poseOf(u);

    leafG.rotation.y = -pose.phi * (Math.PI / 180);
    piston.position.x = pose.piston;
    oil.scale.x = pose.oilLen;
    oil.position.x = pose.piston + 0.05;
    spring.group.position.set(pose.piston + 0.05, 0.305, 0);
    spring.set(pose.springLen);
    armMain.position.set(K.F[0], 0.4, K.F[1]);
    armMain.rotation.y = -Math.atan2(pose.E![1] - K.F[1], pose.E![0] - K.F[0]);
    armElbow.position.set(pose.E![0], 0.4, pose.E![1]);
    armElbow.rotation.y = -Math.atan2(pose.stud[1] - pose.E![1], pose.stud[0] - pose.E![0]);
    elbowPin.position.set(pose.E![0], 0, pose.E![1]);

    const opening = du > 1e-4;
    const closing = du < -1e-4;
    handArrow.visible = opening && u < 0.9;
    springArrow.visible = u > 0.05 && u < 1;
    if (springArrow.visible) {
      setArrow(springArrow, 0.1 + 0.25 * u);
      springArrow.position.set(pose.piston - 0.005, 0.31, 0);
    }
    oilArrow.visible = (opening || closing) && u > 0.02 && u < 0.98;
    if (oilArrow.visible) {
      oilArrow.rotation.z = closing ? -Math.PI / 2 : Math.PI / 2;
      setArrow(oilArrow, 0.1 + 0.15 * (1 - u));
      oilArrow.position.set(pose.piston + 0.055, 0.31, 0);
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'hand') vis = handArrow.visible;
      if (vis && d.arrow === 'spr') vis = springArrow.visible;
      if (vis && d.arrow === 'oil') vis = oilArrow.visible;
      wraps[i]!.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const pose = K.poseOf(curU);
    const out: MovementNote[] = [];
    out.push({ label: '문 각', value: `${Math.abs(pose.phi).toFixed(0)}°/70°` });
    out.push({ label: '피스톤 위치', value: (pose.piston - K.PISTON0).toFixed(3) });
    out.push({ label: '용수철 길이', value: pose.springLen.toFixed(3) });
    const atEnd = curU <= 0.001 || curU >= 0.999;
    out.push({ label: '단계', value: atEnd ? '멈춤' : lastDu > 1e-4 ? '열리는 중' : lastDu < -1e-4 ? '닫히는 중' : '멈춤' });
    const principle = [
      '문을 열면 클로저 속 용수철이 눌려 에너지가 저장돼요.',
      '손을 떼면 용수철이 펴지면서 피스톤을 밀어 문을 닫아요.',
      '오일이 좁은 길을 지날 때 저항이 생겨 문이 천천히 닫혀요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '클로저 덮개와 문의 자물쇠를 뺐어요.' });
    out.push({ label: '메모', value: '오일이 좁은 길을 지나는 모습 대신, 오일 기둥이 짧아지는 것과 저항 화살표로 보였어요.' });
    out.push({ label: '메모', value: '당김과 닫히는 시간은 모형 값이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '문을 열면 클로저 안 용수철이 눌려요. 손을 떼면 용수철이 문을 천천히 닫아요.', view: { pos: [0.45, 2.75, 3.1], target: [-0.3, 0.15, 0.15] } },
      { id: 'body', label: '클로저 속', hint: '피스톤이 오일이 든 칸을 밀면, 오일이 좁은 길을 지느러 천천히 움직여요.', view: { pos: [0.15, 1.45, 1.95], target: [-0.6, 0.25, 0.25] } },
      { id: 'force', label: '힘과 저항', hint: '초록 화살은 용수철이 미는 힘, 빨강은 오일이 늦추는 저항이에요.', view: { pos: [0.1, 1.5, 1.9], target: [-0.55, 0.2, 0.15] } }
    ],
    setStage,
    controls: [{ id: 'open', label: '문 열기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '닫기', values: { open: 0 } },
      { label: '반', values: { open: 50 } },
      { label: '열기', values: { open: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'open') return;
      manual = true;
      blend = null;
      open = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: open / 100, t0: tm };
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
    view: { pos: [0.45, 2.75, 3.1], target: [-0.3, 0.15, 0.15] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
