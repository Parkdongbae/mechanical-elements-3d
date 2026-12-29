// 154 현관 도어락의 빗장 — 모터의 회전이 기어 3:1 로 감속되고, 캠 핀이 빗장 홈(스카치 요크)을 밀어 빗장을 문틀로 내보낸다.
// 설계표 docs/modern100-sheets/154.md · 식은 kit/k154.ts. 자동 T = 6초, 조작 잠그기는 모든 단계에서 위치만으로 그린다.
// 덮개는 설계표대로 뺐다(설치 구멍으로 기구가 보인다). 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, rotArrow, setMM, tag, spurGear } from '../../mm507/kit';
import { darkSteel, glow, paint } from '../../models/materials';
import { extrude, mesh, roundedRect, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k154';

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

export default function buildD154(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matDoor = paint(0x8a7a68, { roughness: 0.6, metalness: 0 });
  const matFrame = paint(0x4a4f55, { roughness: 0.55, metalness: 0 });
  const matTray = paint(0x4a4f55, { roughness: 0.6, metalness: 0 });
  const matDark = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matMotor = paint(0x4d5a64, { roughness: 0.45, metalness: 0.3 });
  const matBolt = paint(0x9fb3bd, { roughness: 0.5, metalness: 0 });
  const matAxle = darkSteel({ color: 0x6f7a84 });

  // ───────────── 문 단면(고정, 설치 구멍 x −0.35~0.30 · y 1.05~1.95 로 기구가 보인다) ─────────────
  const doorLeft = named(mesh(boxGeo(-2.0, -0.35, 0.5, 2.9, -0.28, -0.2), matDoor), 'doorLeft');
  const doorTopMid = named(mesh(boxGeo(-0.35, 0.3, 1.95, 2.9, -0.28, -0.2), matDoor), 'doorTopMid');
  const doorBotMid = named(mesh(boxGeo(-0.35, 0.3, 0.5, 1.05, -0.28, -0.2), matDoor), 'doorBotMid');
  // 바닥 띄 두 쪽 — 가운데 모터 자리(포켓)를 비운다. 기어·빗장 끝단이 앞면(−0.24)에 앉는다
  const trayFloorL = named(mesh(boxGeo(-0.35, K.M_C[0] - 0.06, 1.4, 1.6, -0.28, -0.24), matTray), 'trayFloorL');
  const trayFloorR = named(mesh(boxGeo(K.M_C[0] + 0.06, 0.3, 1.4, 1.6, -0.28, -0.24), matTray), 'trayFloorR');
  g.add(doorLeft, doorTopMid, doorBotMid, trayFloorL, trayFloorR);

  // ───────────── 문틀(고정) · 걸쇠 홈 ─────────────
  const frameLow = named(mesh(boxGeo(0.5, 0.8, 0.5, 1.42, -0.28, -0.1), matFrame), 'frameLow');
  const frameUp = named(mesh(boxGeo(0.5, 0.8, 1.58, 2.9, -0.28, -0.1), matFrame), 'frameUp');
  const frameBack = named(mesh(boxGeo(0.72, 0.8, 1.42, 1.58, -0.28, -0.1), matFrame), 'frameBack');
  const strikeDark = named(mesh(boxGeo(0.5, 0.72, 1.42, 1.58, -0.27, -0.26), matDark), 'strikeDark');
  g.add(frameLow, frameUp, frameBack, strikeDark);

  // ───────────── 모터 · 핀기어 · 큰 기어(+캠 핀) · 기어 축(고정) ─────────────
  const motor = named(mesh(cylGeo('z', 0.06, -0.28, -0.24, K.M_C[0], K.M_C[1]), matMotor), 'motor');
  // spurGear 몸통은 로컬 z ±w/2 — 세계 −0.24~−0.205 에 앉히려면 중심 −0.2225
  const GEAR_Z = -0.24 + 0.035 / 2;
  /** 노란 표시점 제거(d014 방식) — 빗장 판 z 띄(−0.20~−0.17)와 겹쳐 회전마다 박힘 */
  const dropMark = (gr: THREE.Group): void => {
    const mark = gr.children[1];
    if (!mark) return;
    gr.remove(mark);
    const me = mark as THREE.Mesh;
    me.geometry.dispose();
    const mats = Array.isArray(me.material) ? me.material : [me.material];
    for (const m of mats) m.dispose();
  };
  const pinion = spurGear(10, 0.01, { width: 0.035, spokes: 0 });
  dropMark(pinion);
  pinion.position.set(K.M_C[0], K.M_C[1], GEAR_Z);
  const gearOut = spurGear(30, 0.01, { width: 0.035, spokes: 0 });
  dropMark(gearOut);
  gearOut.position.set(K.G[0], K.G[1], GEAR_Z);
  const camPin = named(mesh(cylGeo('z', K.PIN_D, 0.035 / 2, 0.035 / 2 + 0.04, K.PIN_R, 0), matAxle), 'camPin');
  gearOut.add(camPin);
  const axleMotor = named(mesh(cylGeo('z', 0.02, -0.24, -0.205, K.M_C[0], K.M_C[1]), matAxle), 'axleMotor');
  const axleGear = named(mesh(cylGeo('z', 0.02, -0.24, -0.205, K.G[0], K.G[1]), matAxle), 'axleGear');
  g.add(motor, pinion, gearOut, axleMotor, axleGear);

  // ───────────── 빗장(움직임: 모양 로컬 x 0~0.65, position.x = 빗장 원점 boltX) ─────────────
  const boltG = named(new THREE.Group(), 'boltG');
  // 홈 부분 y 1.34~1.66 — 홈(1.35~1.65)과 끝이 딱 닿지 않게 0.01 여유
  const boltSh = shapeFrom([
    [0, 1.44], [0.11, 1.44], [0.11, 1.34], [0.41, 1.34], [0.41, 1.44], [0.65, 1.44],
    [0.65, 1.56], [0.41, 1.56], [0.41, 1.66], [0.11, 1.66], [0.11, 1.56], [0, 1.56]
  ]);
  boltSh.holes.push(roundedRect(0.14, 1.35, 0.2, 1.65, 0.03));
  // extrude 는 z 0 중심으로 나온다 — 판 세계 z −0.20~−0.17 (기어 앞면 −0.205 와 0.005 틈)
  const boltPlate = named(mesh(extrude(boltSh, 0.03, 0, 12).translate(0, 0, (K.BOLT_Z0 + K.BOLT_Z1) / 2), matBolt), 'bolt');
  const tipBlock = named(mesh(boxGeo(0.5, 0.65, 1.44, 1.56, K.TIP_Z0, K.TIP_Z1), matBolt), 'tipBlock');
  boltG.add(boltPlate, tipBlock);
  g.add(boltG);

  // ───────────── 힘 화살표 ─────────────
  const rotA = rotArrow(0.1, true); // 모터 회전 방향(잠글 때 반시계, 열 때 뒤집는다)
  rotA.position.set(K.M_C[0], K.M_C[1], -0.2);
  g.add(rotA);
  const boltArrow = makeArrow('boltArrow', 0x2f7fd8); // 빗장 밀리는 힘(잠글 때 +x, 열 때 −x)
  boltArrow.rotation.z = -Math.PI / 2;
  g.add(boltArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const t_door0 = addTip('t_door0', g, -0.5, 2.5, -0.24);
  const t_frame0 = addTip('t_frame0', g, 0.65, 2.5, -0.24);
  const tBolt0 = addTip('t_bolt0', boltG, 0.575, 1.5, -0.22);
  const tGear0 = addTip('t_gear0', gearOut, 0, 0, 0);
  const t_motor1 = addTip('t_motor1', g, K.M_C[0], K.M_C[1], -0.25);
  const t_pinion1 = addTip('t_pinion1', g, -0.265, K.M_C[1], -0.2);
  const tGear1 = addTip('t_gear1', g, -0.186, 1.437, -0.203); // 기어·핀기어 맞물림 자리(빗장 판에 가려지지 않는 쪽)
  const tBolt1 = addTip('t_bolt1', boltG, 0.26, 1.5, -0.19);
  const t_strike1 = addTip('t_strike1', g, 0.61, 1.5, -0.265);
  const tCam2 = addTip('t_cam2', gearOut, K.PIN_R, 0, 0.0525);
  const tBoltSlot2 = addTip('t_boltSlot2', boltG, 0.17, 1.5, -0.19);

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
    arrow?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '문(단면)', target: t_door0, k: 0.62, x: -1.4, y: 2.4, z: 0.1 },
    { st: 0, text: '문틀', target: t_frame0, k: 0.62, x: 1.15, y: 2.4, z: 0.1 },
    { st: 0, text: '빗장', target: tBolt0, k: 0.62, x: 0.75, y: 1.75, z: 0.2 },
    { st: 0, text: '도어락 기구', target: tGear0, k: 0.62, x: -0.6, y: 1.15, z: 0.25 },
    { st: 1, text: '모터', target: t_motor1, k: 0.5, x: -0.4, y: 1.15, z: 0.3 },
    { st: 1, text: '핀기어', target: t_pinion1, k: 0.5, x: -0.35, y: 1.7, z: 0.3 },
    { st: 1, text: '큰 기어(캠)', target: tGear1, k: 0.5, x: 0.5, y: 1.85, z: 0.3 },
    { st: 1, text: '빗장(홈 판)', target: tBolt1, k: 0.5, x: -0.5, y: 1.62, z: 0.3 },
    { st: 1, text: '걸쇠 홈', target: t_strike1, k: 0.5, x: 0.85, y: 1.3, z: 0.3 },
    { st: 2, text: '모터 회전 힘', target: null, k: 0.44, x: -0.45, y: 1.75, z: 0.3, arrow: true },
    { st: 2, text: '빗장 밀리는 힘', target: null, k: 0.44, x: 0.72, y: 1.28, z: 0.3, arrow: true },
    { st: 2, text: '캠 핀', target: tCam2, k: 0.44, x: 0.35, y: 1.85, z: 0.3 },
    { st: 2, text: '빗장 홈', target: tBoltSlot2, k: 0.44, x: -0.25, y: 1.35, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader154');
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
  let lock = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let prevU = -1;
  let lockDir = 1; // 1 잠금(+x·핀기어 반시계), −1 열림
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
      u = lock / 100;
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
    if (prevU >= 0 && Math.abs(u - prevU) > 1e-9) lockDir = u > prevU ? 1 : -1;
    prevU = u;
    const pose = K.poseOf(u);

    gearOut.rotation.z = pose.gearTh * (Math.PI / 180);
    pinion.rotation.z = pose.pinionTh * (Math.PI / 180);
    boltG.position.x = pose.boltX;

    const moving = u > 0.02 && u < 0.98;
    const pushing = u > 0.05 && u < 0.95;
    rotA.visible = moving;
    rotA.rotation.z = lockDir < 0 ? Math.PI : 0; // 열 때는 시계 방향 화살표
    boltArrow.visible = pushing;
    if (boltArrow.visible) {
      const len = 0.1 + 0.2 * u;
      setArrow(boltArrow, len);
      boltArrow.rotation.z = lockDir > 0 ? -Math.PI / 2 : Math.PI / 2;
      boltArrow.position.set(pose.tip, 1.5, -0.14);
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === true) vis = moving;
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
    out.push({ label: '잠그기', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '큰 기어 각', value: `${(180 - pose.th).toFixed(0)}°/180°` });
    out.push({ label: '빗장 나간 거리', value: (pose.tip - K.TIP0).toFixed(3) });
    out.push({ label: '잇수비', value: '3:1(감속)' });
    out.push({ label: '끝단-걸쇠 홈', value: pose.tip > 0.5 ? `들어감 ${(pose.tip - 0.5).toFixed(2)}` : '안 들어감' });
    const principle = [
      '모터가 돌면 기어가 빗장을 밀어 문틀로 내보내요.',
      '핀기어가 큰 기어를 3:1 로 돌려 토크를 키워요. 작은 모터로도 빗장을 밀 수 있어요.',
      '큰 기어 면의 핀이 빗장 홈 안을 위아래로 지나면서 빗장을 좌우로 밀어요(스카치 요크).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '도어락 덮개를 뺐어요. 실제는 덮개 속에 기구가 있어요.' });
    out.push({ label: '메모', value: '기어 톱니와 회전 속도는 보기 좋게 크게 그렸어요.' });
    out.push({ label: '메모', value: '실제는 기어 둘 이상이 쓰이기도 하고, 빗장 대신 후크(걸쇠)가 달린 제품도 있어요.' });
    out.push({ label: '메모', value: '모형의 빗장 판은 캠 핀에 매달려 바닥 위 0.04 로 떠 있어요(끝단 블록 바닥은 바닥에 닿아요).' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '단추를 누르면 모터가 돌아 빗장이 문틀로 들어가 문이 잠겨요.', view: { pos: [-0.15, 1.55, 3.4], target: [-0.15, 1.55, 0] } },
      { id: 'gear', label: '기어와 핀', hint: '핀기어가 큰 기어를 3:1 로 돌리고, 그 면의 핀이 빗장 홈을 통과해요. 판 뒤에서 기어가 돕니다.', view: { pos: [0.1, 1.6, 1.7], target: [-0.05, 1.5, 0] } },
      { id: 'yoke', label: '요크와 걸쇠', hint: '핀이 홈 안을 위아래로 지나면서 빗장을 좌우로 밀어요. 잠기면 끝단이 문틀 홈에 들어가요.', view: { pos: [0.45, 1.68, 1.05], target: [0.2, 1.54, 0] } }
    ],
    setStage,
    controls: [{ id: 'lock', label: '잠그기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { lock: 0 } },
      { label: '반', values: { lock: 50 } },
      { label: '잠금', values: { lock: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lock') return;
      manual = true;
      blend = null;
      lock = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: lock / 100, t0: tm };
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
    view: { pos: [-0.15, 1.55, 3.4], target: [-0.15, 1.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
