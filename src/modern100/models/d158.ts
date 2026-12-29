// 158 돌려 조이는 신발 끈 — 엄지 나사(다이얼)를 돌리면 끈이 감겨 짧아지고, 조임 레일 둘이 안쪽으로 당겨져 폭이 좁아진다.
// 설계표 docs/modern100-sheets/158.md · 식은 kit/k158.ts. 자동 T = 6초, 조작 조이기는 모든 단계에서 자세만 바꾼다.
// 라체트 이·홈과 레일 안내 홈은 위에서 보이지 않아 뺐다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom } from '../../models/parts/geom';
import { cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k158';

const DEG = Math.PI / 180;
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

export default function buildD158(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.0));

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matRail = paint(0x6a7480, { roughness: 0.5, metalness: 0.15 });
  const matDial = paint(0x8a95a0, { roughness: 0.45, metalness: 0.2 });
  const matKnob = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matLace = paint(0xd8b04a, { roughness: 0.7, metalness: 0 });

  // ───────────── 신발 입구 테(구멍 뚫린 압출) ─────────────
  const frameSh = shapeFrom([
    [-0.05, -0.44], [-0.05, 0.44], [1.32, 0.44], [1.32, -0.44]
  ]);
  const mouthSh = shapeFrom([
    [0.4, -0.36], [0.4, 0.36], [1.12, 0.36], [1.12, -0.36]
  ]);
  frameSh.holes.push(mouthSh);
  const frame = named(mesh(extrude(frameSh, 0.12), matFrame), 'frame');
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0.24;
  g.add(frame);

  // ───────────── 조임 레일 둘(움직임 — z 슬라이드, 열림 자세로 만들어 둔다) ─────────────
  const railL = named(mesh(rboxGeo(K.RAIL_X0, K.RAIL_X0 + K.RAIL_LEN, 0.18, 0.3, -0.36, -0.24, 0.02), matRail), 'railL');
  const railR = named(mesh(rboxGeo(K.RAIL_X0, K.RAIL_X0 + K.RAIL_LEN, 0.18, 0.3, 0.24, 0.36, 0.02), matRail), 'railR');
  g.add(railL, railR);

  // ───────────── 끈 고리 둘(레일 앞 끝 위, 매 프레임 따라간다) ─────────────
  const eyeGeo = cylGeo('y', 0.012, 0.3, 0.34, 0, 0);
  const eyeL = named(mesh(eyeGeo, matDial), 'eyeL');
  const eyeR = named(mesh(eyeGeo, matDial), 'eyeR');
  g.add(eyeL, eyeR);

  // ───────────── 끈 두 가닥(포트 → 고리, 매 프레임 따라간다) ─────────────
  const laceGeo = cylGeo('y', 0.009, -0.5, 0.5, 0, 0);
  const laceLWrap = new THREE.Group();
  const laceL = named(mesh(laceGeo, matLace), 'laceL');
  laceL.rotation.z = -Math.PI / 2;
  laceLWrap.add(laceL);
  laceLWrap.position.set(K.PORT[0], 0.314, K.PORT[1]);
  const laceRWrap = laceLWrap.clone();
  laceRWrap.name = 'laceRWrap';
  const laceR = laceRWrap.children[0] as THREE.Mesh;
  laceR.name = 'laceR';
  laceRWrap.position.set(K.PORT[0], 0.314, -K.PORT[1]);
  g.add(laceLWrap, laceRWrap);

  // ───────────── 앞 탭(프레임 위 층) · 끈 구멍 포스트(고정) ─────────────
  const tab = named(mesh(rboxGeo(1.12, 1.32, 0.3, 0.36, -0.14, 0.14, 0.02), matFrame), 'tab');
  const portGeo = cylGeo('y', 0.012, 0.3, 0.34, 0, 0);
  const portL = named(mesh(portGeo, matDial), 'portL');
  portL.position.set(1.16, 0, -0.16);
  const portR = named(mesh(portGeo, matDial), 'portR');
  portR.position.set(1.16, 0, 0.16);
  g.add(tab, portL, portR);

  // ───────────── 엄지 나사(다이얼 — 탭 위 층, z 축 회전) ─────────────
  const dial = named(new THREE.Group(), 'dial');
  dial.position.set(K.DIAL[0], 0, K.DIAL[1]);
  const dialHub = named(mesh(cylGeo('y', 0.05, 0.36, 0.412, 0, 0), matKnob), 'dialHub');
  const dialDisc = named(mesh(cylGeo('y', K.DIAL_R, 0.412, 0.472, 0, 0), matDial), 'dialDisc');
  dial.add(dialHub, dialDisc);
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * DEG;
    const knurl = named(mesh(new THREE.BoxGeometry(0.025, 0.052, 0.012), matKnob), `dialKnurl${k}`);
    knurl.position.set(Math.cos(a) * 0.1, 0.386, Math.sin(a) * 0.1);
    knurl.rotation.y = -a;
    dial.add(knurl);
  }
  g.add(dial);

  // ───────────── 힘 화살표 ─────────────
  const rotA = rotArrow(0.1, true); // 엄지 나사 회전 방향
  rotA.position.set(K.DIAL[0], 0.53, K.DIAL[1]);
  g.add(rotA);
  const railArrows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arr = new THREE.Group();
    arr.name = `railArrow${side}`;
    const m = glow(0x2f7fd8, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${arr.name}Shaft`);
    const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${arr.name}Head`);
    shaft.scale.set(1, 0.09, 1);
    shaft.position.set(0, 0, side * 0.045);
    shaft.rotation.x = side * Math.PI / 2;
    head.scale.set(1, 0.06, 1);
    head.position.set(0, 0, side * 0.12);
    head.rotation.x = side * Math.PI / 2;
    for (const me of [shaft, head]) {
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
      arr.add(me);
    }
    arr.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(arr, { kind: 'arrow' });
    g.add(arr);
    railArrows.push(arr);
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tFrame = addTip('t_frame', g, -0.02, 0.3, 0.44);
  const tRail = addTip('t_rail', railL, 0.2, 0.13, 0.03);
  const tDial = addTip('t_dial', dial, 0, 0.36, 0.1);
  const tLace = addTip('t_lace', g, 0.85, 0.318, 0.05);
  const tPort = addTip('t_port', g, 1.16, 0.35, -0.16);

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
    { st: 0, text: '몸통 테', target: tFrame, k: 0.6, x: -0.2, y: 0.6, z: 0.6 },
    { st: 0, text: '조임 레일', target: tRail, k: 0.6, x: 0.9, y: 0.6, z: -0.55 },
    { st: 0, text: '엄지 나사', target: tDial, k: 0.6, x: 1.3, y: 0.75, z: 0.42 },
    { st: 0, text: '끈', target: tLace, k: 0.6, x: 0.3, y: 0.7, z: 0.45 },
    { st: 1, text: '엄지 나사', target: tDial, k: 0.5, x: 1.7, y: 0.6, z: 0.35 },
    { st: 1, text: '끈 구멍', target: tPort, k: 0.5, x: 1.4, y: 0.6, z: -0.3 },
    { st: 1, text: '끈', target: tLace, k: 0.5, x: 0.75, y: 0.7, z: 0.45 },
    { st: 1, text: '조임 레일', target: tRail, k: 0.5, x: 0.3, y: 0.6, z: -0.5 },
    { st: 2, text: '조임 레일', target: tRail, k: 0.44, x: 0.6, y: 0.6, z: -0.55 },
    { st: 2, text: '끈', target: tLace, k: 0.44, x: 0.3, y: 0.7, z: 0.45 },
    { st: 2, text: '폭', target: null, k: 0.44, x: 0.85, y: 0.75, z: 0.4 },
    { st: 2, text: '몸통 테', target: tFrame, k: 0.44, x: 0.3, y: 0.5, z: 0.62 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader158');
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
  let turn = 0;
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

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = turn / 100;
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
    const half = K.railHalf(u);
    railL.position.z = 0.24 - half;
    railR.position.z = -(0.24 - half);
    eyeL.position.set(K.EYELET_X, 0, half + 0.02);
    eyeR.position.set(K.EYELET_X, 0, -(half + 0.02));
    dial.rotation.y = K.dialAngle(u) * K.DEG;

    // 끈: 포트(1.16, ±0.16) → 고리(0.62, ±(half + 0.02)) 기울어진 원기둥 — 양끝 0.012 잘라 포스트 표면에서 닿게
    for (const [wrap, sign] of [[laceLWrap, 1], [laceRWrap, -1]] as const) {
      const ax = K.PORT[0], az = sign * K.PORT[1];
      const bx = K.EYELET_X, bz = sign * (half + 0.02);
      const dx = bx - ax, dz = bz - az;
      const len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      const x0 = ax + ux * 0.012, z0 = az + uz * 0.012;
      const x1 = bx - ux * 0.012, z1 = bz - uz * 0.012;
      wrap.position.set((x0 + x1) / 2, 0.314, (z0 + z1) / 2);
      wrap.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      (wrap.children[0] as THREE.Mesh).scale.set(1, len - 0.024, 1);
    }

    // 끈 이름표 끝: 근쪽 끈(laceL, +z)의 중점을 따라간다
    tLace.position.set((K.PORT[0] + K.EYELET_X) / 2, 0.318, (K.PORT[1] + half + 0.02) / 2);

    rotA.visible = Math.abs(curDu) > 1e-4;
    for (let i = 0; i < 2; i++) {
      const arr = railArrows[i]!;
      arr.visible = Math.abs(curDu) > 1e-4;
      if (arr.visible) {
        const sign = i === 0 ? -1 : 1;
        arr.position.set(0.72, 0.36, sign * (half + 0.06));
        arr.rotation.x = curDu > 0 ? Math.PI : 0; // 조일 때 안쪽(π 로 뒤집어 안면 쪽), 벌릴 때 바깥
      }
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
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '폭', value: (K.width(u)).toFixed(3) });
    out.push({ label: '나사 각', value: `${K.dialAngle(u).toFixed(0)}°` });
    out.push({ label: '끈 길이', value: K.laceLen(u).toFixed(3) });
    const phase = manual
      ? curDu > 1e-4
        ? '조여지는 중'
        : curDu < -1e-4
          ? '풀리는 중'
          : u > 0.98
            ? '조인 상태'
            : u < 0.02
              ? '열림'
              : '멈춤'
      : c < 1.5
        ? '조여지는 중'
        : c < 3.5
          ? '조인 상태'
          : c < 5
            ? '풀리는 중'
            : '열림';
    out.push({ label: '단계', value: phase });
    const principle = [
      '다이얼을 돌리면 끈이 감겨 짧아져요.',
      '짧아진 끈이 레일 둘을 안쪽으로 당겨 폭이 좁아져요.',
      '라체트 이가 홈에 걸려 손을 떼어도 조임이 유지돼요(모형에서는 회전 정지로 보였어요).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '끈은 두 가닥만 그렸어요 — 실물은 한 줄로 여러 번 엮여요.' });
    out.push({ label: '메모', value: '라체트 이·홈은 뺐어요 — 조임 유지는 다이얼이 멈추는 것으로 보였어요.' });
    out.push({ label: '메모', value: '다이얼 감김식을 골랐어요(레버·가위식 있음). 끈 감김비는 모형 값이고, 레일 안내 홈도 뺐어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '엄지 나사를 돌리면 끈이 감겨 짧아지고, 신발 입구의 폭이 좁아져요.', view: { pos: [0.6, 1.9, 2.3], target: [0.5, 0.24, 0] } },
      { id: 'dial', label: '나사', hint: '다이얼 옆 구멍으로 끈이 나와요. 돌리면 끈이 다이얼 안에 감겨요.', view: { pos: [1.75, 1.2, 1.3], target: [1.1, 0.32, 0] } },
      { id: 'width', label: '폭', hint: '짧아진 끈이 레일 둘을 안쪽으로 당겨 폭이 좁아져요.', view: { pos: [0.85, 1.5, 1.35], target: [0.62, 0.24, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '조이기', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      manual = true;
      blend = null;
      turn = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: turn / 100, t0: tm };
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
    view: { pos: [0.6, 1.9, 2.3], target: [0.5, 0.24, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
