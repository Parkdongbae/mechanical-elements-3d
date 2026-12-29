// 173 자동차 경적 — 옆모습(몸통 앞면을 잘라 속을 보임). 스위치를 켜면 코일의 전자석이 진동판을
// 끌어당기고(화면용 느린 떨림), 접점의 붉은 스파크가 깜빡이며, 나팔 오른쪽으로 소리 막이 나간다.
// 설계표 173.md · 식 k173.ts. 소리 없음(받는 소리는 파란 막).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k173';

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

export default function buildD173(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matDark = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matCopper = paint(0xb0622e, { roughness: 0.5, metalness: 0.15 });
  const matIron = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matGold = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matGlass = paint(0xb8c5ce, { roughness: 0.2, metalness: 0.1 });
  const matWire = paint(0x2c343c, { roughness: 0.5, metalness: 0.1 });
  const matPlate = paint(0x2c343c, { roughness: 0.5, metalness: 0.1 });
  const matSpark = glow(0xd8362f, 1);
  const matCur = glow(0x4a8fd8, 1);
  const matWave = glow(0x4a8fd8, 0.9);

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.02, 0.14), matBase), 'base');
  const core = named(mesh(boxGeo(0.02, 0.08, 0.36, 0.46, 0.045, 0.115), matIron), 'core');
  const coil = named(mesh(boxGeo(0.03, 0.07, 0.35, 0.47, 0.035, 0.125), matCopper), 'coil');
  const studBlock = named(mesh(boxGeo(-0.01, 0.01, 0.47, 0.53, 0.045, 0.115), matSteel), 'studBlock');
  const studMetal = named(mesh(boxGeo(-0.02, -0.01, 0.44, 0.47, 0.05, 0.11), matGold), 'studMetal');
  const horn = named(mesh(cylGeo('x', 0.03, 0.14, 0.44, 0.43, 0.07, 24, 0.1), matGlass), 'horn');
  const hornPost = named(mesh(boxGeo(0.25, 0.29, 0.25, 0.37, 0, 0.04), matSteel), 'hornPost');
  const battery = named(mesh(boxGeo(0.3, 0.38, 0.25, 0.33, 0.05, 0.11), matDark), 'battery');
  const magFoot = named(mesh(boxGeo(0.04, 0.06, 0.25, 0.36, 0.045, 0.115), matSteel), 'magFoot');
  const studArm = named(mesh(boxGeo(-0.005, 0.045, 0.468, 0.49, 0.05, 0.11), matSteel), 'studArm');
  const wireV = named(mesh(boxGeo(0.335, 0.347, 0.33, 0.42, 0.105, 0.117), matWire), 'wireV');
  const wireH = named(mesh(boxGeo(0.05, 0.347, 0.42, 0.432, 0.105, 0.117), matWire), 'wireH');
  fixedG.add(base, core, coil, magFoot, studBlock, studArm, studMetal, horn, hornPost, battery, wireV, wireH);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 진동판 묶음(x로 떨림) ─────────────
  const plateG = named(new THREE.Group(), 'plateG');
  const plate = named(mesh(boxGeo(-0.026, -0.014, 0.36, 0.46, 0.045, 0.115), matPlate), 'plate');
  plateG.add(plate);
  setMM(plateG, { kind: 'lever' });
  g.add(plateG);

  // ───────────── 스파크(부품 앞면보다 앞에 뜨는 붉은 번쩍임 — 접점 열림·닫힘 표시) ─────────────
  const spark = named(mesh(boxGeo(0, 0.03, 0.435, 0.465, 0.118, 0.13), matSpark), 'spark');
  spark.visible = false;
  setMM(spark, { kind: 'arrow' });
  g.add(spark);

  // ───────────── 전류 점 셋(가로 전선 앞면을 따라 — 전선 안에 묻히지 않게) ─────────────
  const curG = named(new THREE.Group(), 'curG');
  const curDots: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), matCur), `curDot${i}`);
    d.visible = false;
    curDots.push(d);
    curG.add(d);
  }
  setMM(curG, { kind: 'arrow' });
  g.add(curG);

  // ───────────── 소리 막 셋(나팔 입 오른쪽) ─────────────
  const waveG = named(new THREE.Group(), 'waveG');
  const waveHeights = [0.12, 0.08, 0.1];
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const h = waveHeights[i]!;
    const bar = named(mesh(boxGeo(-0.005, 0.005, -h / 2, h / 2, 0.06, 0.08), matWave), `soundBar${i}`);
    bar.visible = false;
    bars.push(bar);
    waveG.add(bar);
  }
  setMM(waveG, { kind: 'arrow' });
  g.add(waveG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tWave = addTip('t_wave', bars[1]!, 0, 0.05, 0);
  const tPlate = addTip('t_plate', plate, -0.02, 0.42, 0.08);
  const tHorn = addTip('t_horn', horn, 0.42, 0.43, 0.07);
  const tCoil = addTip('t_coil', coil, 0.05, 0.41, 0.125);
  const tStud = addTip('t_stud', studMetal, -0.012, 0.466, 0.08);
  const tCore = addTip('t_core', core, 0.075, 0.41, 0.115);
  const tDot = addTip('t_dot', curDots[0]!, 0, 0, 0);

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
    { st: 0, text: '소리', target: tWave, k: 0.5, x: 0.55, y: 0.56, z: 0.3 },
    { st: 0, text: '진동판', target: tPlate, k: 0.5, x: -0.15, y: 0.56, z: 0.3 },
    { st: 0, text: '나팔', target: tHorn, k: 0.5, x: 0.36, y: 0.56, z: 0.3 },
    { st: 1, text: '코일', target: tCoil, k: 0.5, x: -0.24, y: 0.3, z: 0.3 },
    { st: 1, text: '접점', target: tStud, k: 0.5, x: -0.06, y: 0.56, z: 0.3 },
    { st: 1, text: '쇠심', target: tCore, k: 0.5, x: 0.2, y: 0.3, z: 0.3 },
    { st: 2, text: '전류 점', target: tDot, k: 0.5, x: -0.15, y: 0.56, z: 0.3 },
    { st: 2, text: '나팔', target: tHorn, k: 0.5, x: 0.36, y: 0.56, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader173');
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
  let sndV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    e: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curE = 0;

  const apply = (): void => {
    let e: number;
    if (manual) {
      e = sndV / 100;
    } else if (blend === null) {
      e = K.env(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        e = K.env(tm);
      } else {
        e = K.env(tm) + (blend.e - K.env(tm)) * (1 - k);
      }
    }
    curE = e;

    plateG.position.x = K.vibX(e, tm);
    const on = K.signalOn(e);
    const blink = Math.sin(2 * Math.PI * 48 * tm) > 0;
    spark.visible = on && blink;
    for (let i = 0; i < 3; i++) {
      const d = curDots[i]!;
      d.visible = on;
      if (on) d.position.set(0.347 - K.mod(tm * 0.6 + i / 3, 1) * 0.3, 0.426, 0.123);
    }
    for (let i = 0; i < 3; i++) {
      const bar = bars[i]!;
      bar.visible = on;
      if (on) bar.position.set(0.48 + K.mod(tm * (0.3 + 0.4 * e) + i * 0.13, 0.14), 0.43, 0);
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
    out.push({ label: '소리 세기', value: `${(curE * 100).toFixed(0)}%` });
    out.push({ label: '떨림', value: `${(K.JITTER * curE * Math.sin(2 * Math.PI * K.FREQ * tm)).toFixed(3)}칸` });
    out.push({ label: '전류', value: curE > 0.05 ? '지나감' : '끊김' });
    const phase = manual
      ? '소리 조절 중'
      : c < 0.3
        ? '커지는 중'
        : c < 2.1
          ? '소리 남'
          : c < 2.4
            ? '작아지는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '스위치를 켜면 코일이 전자석이 되어 진동판을 끌어요.',
      '붙는 순간 접점이 열려 전류가 끊기고, 판은 다시 돌아와요 — 이것이 반복돼요.',
      '떨리는 판이 나팔의 공기를 흔들어 큰 소리가 나요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '떨림을 화면에서 볼 수 있게 아주 천천히 크게 그렸어요(실물은 초당 수백 번이에요).' });
    out.push({ label: '메모', value: '접점의 열림·닫힘은 판이 접점에서 떨어졌다 붙는 모습과 붉은 번쩍임으로 나타냈어요.' });
    out.push({ label: '메모', value: '실물에서는 전자석·접점이 나팔 몸통 안에 들어 있지만, 모형에서는 몸통 밖에 따로 놓아 속이 보이게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '스위치를 켜면 코일이 전자석이 되어 진동판을 끌어요.', view: { pos: [0.1, 0.43, 1.4], target: [0.1, 0.43, 0] } },
      { id: 'plate', label: '진동판', hint: '붙는 순간 접점이 열려 전류가 끊기고, 판은 다시 돌아와요 — 이것이 반복돼요.', view: { pos: [0, 0.46, 0.5], target: [0, 0.45, 0] } },
      { id: 'horn', label: '나팔', hint: '떨리는 판이 나팔의 공기를 흔들어 큰 소리가 나요.', view: { pos: [0.35, 0.43, 0.5], target: [0.35, 0.43, 0] } }
    ],
    setStage,
    controls: [{ id: 'sound', label: '소리', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '조용', values: { sound: 0 } },
      { label: '보통', values: { sound: 50 } },
      { label: '크게', values: { sound: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'sound') return;
      manual = true;
      blend = null;
      sndV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { e: sndV / 100, t0: tm };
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
    view: { pos: [0.1, 0.43, 1.4], target: [0.1, 0.43, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
