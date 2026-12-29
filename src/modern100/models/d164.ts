// 164 노트북 자판의 가위 받침 — 옆모습. 글쇠를 누르면 X 모양 두 팔이 눕혀지며 글쇠가 수평으로
// 내려오고, 팔 끝 돌기가 글쇠 아래 홈을 바깥으로 미끄러진다. 손을 떼면 고무 돌기가 글쇠를
// 밀어 올린다. 설계표 164.md · 식 k164.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k164';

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

export default function buildD164(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matCap = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matArm = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matPin = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matDome = paint(0xd8362f, { roughness: 0.6, metalness: 0 });

  // ───────────── 노트판 + 고정 핀 둘(고정) ─────────────
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.28, -0.02, 0.14), matBase), 'base');
  // 고정 핀 둘은 금속색(base의 setMM 묶음 안 — 딸려 다닌다)
  const footA = named(mesh(boxGeo(-0.172, -0.148, 0.28, 0.2845, 0.045, 0.075), matPin), 'footA');
  const footB = named(mesh(boxGeo(0.148, 0.172, 0.28, 0.2845, 0.085, 0.115), matPin), 'footB');
  base.add(footA, footB);
  g.add(base);
  setMM(base, { kind: 'block' });

  // ───────────── 글쇠(움직임: 문질러 내려옴) ─────────────
  const capG = named(new THREE.Group(), 'capG');
  capG.position.y = 0;
  const capBody = named(
    mesh(
      merge([
        boxGeo(-0.3, -0.19, 0.5, 0.53, -0.02, 0.14),
        boxGeo(-0.07, 0.07, 0.5, 0.53, -0.02, 0.14),
        boxGeo(0.19, 0.3, 0.5, 0.53, -0.02, 0.14),
        boxGeo(-0.3, 0.3, 0.53, 0.56, -0.02, 0.14)
      ]),
      matCap
    ),
    'cap'
  );
  capG.add(capBody);
  setMM(capG, { kind: 'block' });
  g.add(capG);

  // ───────────── 왼팔(아래 고정 핀 두레 눕혀짐) ─────────────
  const armA = named(new THREE.Group(), 'armA');
  armA.position.set(-0.16, K.PIV, 0.06);
  const plateA = named(mesh(boxGeo(0, 0.34, -0.015, 0.015, -0.02, 0.02), matArm), 'plateA');
  // 돌기 몸통(0.02×0.019)은 판 끝 위 — 홈 천장(0.004 안)·옆벽과 안 부딪치게 잰 자리(recheck.mjs)
  const pinA = named(mesh(boxGeo(0.33, 0.35, 0.0105, 0.0295, -0.015, 0.015), matPin), 'pinA');
  armA.add(plateA, pinA);
  g.add(armA);

  // ───────────── 오른팔(대칭, 도는 핀은 이쪽 딸) ─────────────
  const armB = named(new THREE.Group(), 'armB');
  armB.position.set(0.16, K.PIV, 0.1);
  const plateB = named(mesh(boxGeo(0, 0.34, -0.015, 0.015, -0.02, 0.02), matArm), 'plateB');
  const pinB = named(mesh(boxGeo(0.33, 0.35, -0.0295, -0.0105, -0.015, 0.015), matPin), 'pinB');
  const pivotPin = named(mesh(cylGeo('z', 0.014, -0.04, 0.04, 0, 0), matPin), 'pivotPin');
  armB.add(plateB, pinB, pivotPin);
  g.add(armB);
  const scissorG = named(new THREE.Group(), 'scissorG');
  scissorG.add(armA, armB);
  setMM(scissorG, { kind: 'lever' });
  g.add(scissorG);

  // ───────────── 고무 돌기(되돌림, 누르면 납작) ─────────────
  const dome = named(mesh(cylGeo('y', 0.05, 0, 1, 0, 0), matDome), 'dome');
  dome.scale.set(1, 0.225, 0.4);
  dome.position.y = 0.277;
  setMM(dome, { kind: 'lever' });
  g.add(dome);

  // ───────────── 지시선 끝 표식 ─────────────
  const tCap = addTip('t_cap', capBody, 0, 0.545, 0.07);
  const tBase = addTip('t_base', base, -0.35, 0.24, 0.06);
  const tArmA = addTip('t_armA', plateA, 0.17, 0.02, 0.02);
  const tPivot = addTip('t_pivot', pivotPin, 0, 0, 0);
  const tSlide = addTip('t_slide', pinA, 0.34, 0.025, 0);
  const tDome = addTip('t_dome', dome, 0, 0.3, 0);
  const tFix = addTip('t_fix', footB, 0.16, 0.282, 0.1);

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
    { st: 0, text: '글쇠', target: tCap, k: 0.5, x: -0.15, y: 0.64, z: 0.3 },
    { st: 0, text: '노트판', target: tBase, k: 0.5, x: -0.4, y: 0.14, z: 0.3 },
    { st: 1, text: 'X받침', target: tArmA, k: 0.5, x: -0.45, y: 0.42, z: 0.3 },
    { st: 1, text: '도는 핀', target: tPivot, k: 0.5, x: 0.32, y: 0.52, z: 0.3 },
    { st: 2, text: '미끄럼 돌기', target: tSlide, k: 0.5, x: 0.4, y: 0.58, z: 0.3 },
    { st: 2, text: '고무 돌기', target: tDome, k: 0.5, x: -0.38, y: 0.3, z: 0.3 },
    { st: 2, text: '고정 핀', target: tFix, k: 0.5, x: 0.42, y: 0.2, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader164');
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
  let keyV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curP = 0;
  let curDp = 0;

  const apply = (): void => {
    let p: number;
    if (manual) {
      p = keyV / 100;
    } else if (blend === null) {
      p = K.press(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        p = K.press(tm);
      } else {
        p = K.press(tm) + (blend.p - K.press(tm)) * (1 - k);
      }
    }
    curDp = p - curP;
    curP = p;
    const a = K.tiltDeg(p);

    capG.position.y = K.capBottom(p) - 0.5;
    armA.rotation.z = a * DEG;
    armB.rotation.z = (180 - a) * DEG;
    pivotPin.position.x = K.pivotPinX(p);
    dome.scale.y = Math.max(0.02, K.domeH(p));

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
    const p = curP;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '내려온 깊이', value: `${(K.STROKE * p).toFixed(2)}칸` });
    out.push({ label: '팔 각', value: `${K.tiltDeg(p).toFixed(1)}°` });
    out.push({ label: '팔 끝 이동', value: `${(K.armS(p) - K.armS(0)).toFixed(3)}칸` });
    const phase = manual
      ? curDp > 1e-4
        ? '누르는 중'
        : curDp < -1e-4
          ? '올라오는 중'
          : p > 0.98
            ? '누른 채'
            : p < 0.02
              ? '쉼'
              : '멈춤'
      : c < 1.2
        ? '누르는 중'
        : c < 2
          ? '누른 채'
          : c < 3.2
            ? '올라오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '글쇠를 누르면 X 받침이 접히며 글쇠가 곧게 내려와요.',
      '두 팔이 도는 핀을 중심으로 눕혀지며 글쇠를 내려요.',
      '팔 끝이 홈을 미끄러지기 때문에 글쇠가 기울지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '팔 각과 스트로크는 보기 쉽게 크게 그렸어요. 실물은 작동 부분이 글쇠에 덮여 안 보여요.' });
    out.push({ label: '메모', value: '고무 돌기가 글쇠를 밀어 올리는 힘이에요.' });
    out.push({ label: '메모', value: '실물의 널 판과 걸쇠는 뺐어요.' });
    out.push({ label: '메모', value: '실물 가위 받침은 프레임 두 겹이 맞물리지만, 모형은 X 한 겹으로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '글쇠를 누르면 X 받침이 접히며 글쇠가 곧게 내려와요.', view: { pos: [0, 0.42, 1.5], target: [0, 0.4, 0] } },
      { id: 'x', label: 'X 연결', hint: '두 팔이 도는 핀을 중심으로 눕혀지며 글쇠를 내려요.', view: { pos: [0, 0.42, 0.7], target: [0, 0.4, 0.03] } },
      { id: 'slide', label: '홈 미끄럼', hint: '팔 끝이 홈을 미끄러지기 때문에 글쇠가 기울지 않아요.', view: { pos: [0.12, 0.47, 0.5], target: [0.1, 0.45, 0] } }
    ],
    setStage,
    controls: [{ id: 'key', label: '글쇠', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '올림', values: { key: 0 } },
      { label: '반', values: { key: 50 } },
      { label: '누름', values: { key: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'key') return;
      manual = true;
      blend = null;
      keyV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: keyV / 100, t0: tm };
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
    view: { pos: [0, 0.42, 1.5], target: [0, 0.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
