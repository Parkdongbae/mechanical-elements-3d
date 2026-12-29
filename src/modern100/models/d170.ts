// 170 연료 분사기 — 옆모습(몸통 앞면을 잘라 속을 보임). 코일 전류가 바늘을 들어 올리는 동안만
// 연료가 노즐로 뿜어진다. 설계표 170.md · 식 k170.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, extrude, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k170';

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

/** y축 고리(압출 두께 depth, 중심 높이 y) */
function ringY(name: string, r0: number, r1: number, y: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const m = named(mesh(extrude(annularSector(r0, r1, 0, Math.PI * 2), depth), mat), name);
  m.rotation.x = Math.PI / 2;
  m.position.set(0, y, 0.07);
  return m;
}

export default function buildD170(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matCopper = paint(0xb0622e, { roughness: 0.5, metalness: 0.15 });
  const matIron = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matNeedle = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matFuel = glow(0xffd24a, 1);
  const matCur = glow(0x4a8fd8, 1);

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.02, 0.14), matBase), 'base');
  const plateL = named(mesh(boxGeo(-0.1, -0.06, 0.25, 0.6, 0.03, 0.11), matBody), 'plateL');
  const plateR = named(mesh(boxGeo(0.06, 0.1, 0.25, 0.6, 0.03, 0.11), matBody), 'plateR');
  const cap = named(mesh(boxGeo(-0.1, 0.1, 0.62, 0.66, 0.03, 0.11), matBody), 'cap');
  const coil = ringY('coil', 0.02, 0.045, 0.44, 0.12, matCopper);
  const nozzle = ringY('nozzle', 0.012, 0.045, 0.36, 0.04, matSteel);
  const pipeM = named(mesh(cylGeo('x', 0.015, -0.3, -0.1), matSteel), 'pipe');
  pipeM.position.set(0, 0.47, 0.07);
  fixedG.add(base, plateL, plateR, cap, coil, nozzle, pipeM);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 바늘 묶음(바늘 + 아마추어 + 용수철, y = 들림) ─────────────
  const needleG = named(new THREE.Group(), 'needleG');
  const needleM = named(mesh(cylGeo('y', 0.008, 0.37, 0.56, 0, 0.07), matNeedle), 'needle');
  const armature = named(mesh(cylGeo('y', 0.03, 0.56, 0.58, 0, 0.07), matIron), 'armature');
  const springG = named(new THREE.Group(), 'springG');
  springG.position.set(0, 0.58, 0.07);
  const springM = named(mesh(cylGeo('y', 0.012, 0, 1, 0, 0), matSteel), 'spring');
  springM.scale.y = K.SPRING;
  springG.add(springM);
  needleG.add(needleM, armature, springG);
  setMM(needleG, { kind: 'lever' });
  g.add(needleG);

  // ───────────── 연료 점(관 위) · 전류 점(코일 앞) · 물방울(노즐 아래) ─────────────
  const flowG = named(new THREE.Group(), 'flowG');
  const fuelDots: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.008, 10, 8), matFuel), `fuelDot${i}`);
    fuelDots.push(d);
    flowG.add(d);
  }
  const curDots: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), matCur), `curDot${i}`);
    curDots.push(d);
    flowG.add(d);
  }
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), matFuel), `drop${i}`);
    d.visible = false;
    drops.push(d);
    flowG.add(d);
  }
  setMM(flowG, { kind: 'arrow' });
  g.add(flowG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tNozzle = addTip('t_nozzle', nozzle, -0.0285, 0, 0.02);
  const tNeedle = addTip('t_needle', needleM, 0.008, 0.5, 0);
  const tPipe = addTip('t_pipe', pipeM, -0.2, 0.015, 0);
  const tCoil = addTip('t_coil', coil, 0.04, 0.05, 0);
  const tSpring = addTip('t_spring', springM, 0, 0.5, 0);
  const tDrop = addTip('t_drop', drops[0]!, 0, 0, 0);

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
    { st: 0, text: '노즐', target: tNozzle, k: 0.5, x: -0.22, y: 0.3, z: 0.3 },
    { st: 0, text: '바늘', target: tNeedle, k: 0.5, x: 0.2, y: 0.5, z: 0.3 },
    { st: 0, text: '연료 관', target: tPipe, k: 0.5, x: -0.3, y: 0.56, z: 0.3 },
    { st: 1, text: '코일', target: tCoil, k: 0.5, x: -0.24, y: 0.46, z: 0.3 },
    { st: 1, text: '용수철', target: tSpring, k: 0.5, x: 0.22, y: 0.6, z: 0.3 },
    { st: 2, text: '분사', target: tDrop, k: 0.5, x: 0.2, y: 0.3, z: 0.3 },
    { st: 2, text: '노즐', target: tNozzle, k: 0.5, x: -0.22, y: 0.3, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader170');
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
  let injV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let fuelU = 0;   // 연료 점 진행(분사 중에만 늘어난다)
  let lastTm = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curP = 0;
  let curH = 0;

  const apply = (): void => {
    let p: number;
    if (manual) {
      p = injV / 100;
    } else if (blend === null) {
      p = K.cur(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        p = K.cur(tm);
      } else {
        p = K.cur(tm) + (blend.p - K.cur(tm)) * (1 - k);
      }
    }
    curP = p;
    const h = K.lift(p);
    curH = h;

    needleG.position.y = h;
    springM.scale.y = K.SPRING * K.springK(h);

    const spray = K.spraying(curH);
    if (spray && tm > lastTm) fuelU += (tm - lastTm) * 0.6;
    lastTm = tm;
    for (let i = 0; i < 3; i++) {
      fuelDots[i]!.position.set(-0.3 + K.mod(fuelU + i / 3, 1) * 0.2, 0.47, 0.089);
    }
    const cOn = p > 0.05;
    for (let i = 0; i < 3; i++) {
      const d = curDots[i]!;
      d.visible = cOn;
      if (cOn) {
        const a = K.mod(tm * 1.2 + i / 3, 1) * Math.PI * 2;
        d.position.set(0.033 * Math.cos(a), 0.44 + 0.033 * Math.sin(a), 0.125);
      }
    }
    for (let i = 0; i < 6; i++) {
      const d = drops[i]!;
      d.visible = spray;
      if (spray) {
        const u = K.mod(tm * 1.5 + i / 6, 1);
        const ang = (i - 2.5) * 0.14;
        d.position.set(u * 0.09 * Math.sin(ang), 0.34 - u * 0.08, 0.07 + u * 0.02 * Math.cos(ang));
      }
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '분사' || spray);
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
    out.push({ label: '전류', value: `${(curP * 100).toFixed(0)}%` });
    out.push({ label: '바늘 들림', value: `${(curH * 1000).toFixed(0)}` });
    out.push({ label: '분사', value: K.spraying(curH) ? '함' : '멈춤' });
    const phase = manual
      ? '분사 조절 중'
      : c < 0.5
        ? '켜지는 중'
        : c < 2
          ? '분사 중'
          : c < 2.5
            ? '꺼지는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '전자석이 바늘을 들어 올리는 동안만 연료가 뿜어져요.',
      '코일에 전기가 흐르면 아마추어가 들려 용수철이 눌려요.',
      '바늘이 노즐 구멍을 열면 연료가 물방울로 뿜어져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '바늘 들림과 물방울 크기는 보기 쉽게 크게 그렸어요(실물 들림은 0.1mm 안팎이에요).' });
    out.push({ label: '메모', value: '몸통은 앞면을 잘라 내 속을 보였어요.' });
    out.push({ label: '메모', value: '분무 부채꼴은 물방울 여섯으로 줄였어요.' });
    out.push({ label: '메모', value: '코일과 용수철은 굵은 고리·원기둥으로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '전류 점이 도는 방향은 실제 감김과 무관한 보기용이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '전자석이 바늘을 들어 올리는 동안만 연료가 뿜어져요.', view: { pos: [0, 0.44, 1.4], target: [0, 0.44, 0] } },
      { id: 'coil', label: '코일', hint: '코일에 전기가 흐르면 아마추어가 들려 용수철이 눌려요.', view: { pos: [0, 0.56, 0.55], target: [0, 0.55, 0] } },
      { id: 'spray', label: '분사', hint: '바늘이 노즐 구멍을 열면 연료가 물방울로 뿜어져요.', view: { pos: [0, 0.36, 0.45], target: [0, 0.33, 0] } }
    ],
    setStage,
    controls: [{ id: 'inj', label: '분사', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '멈춤', values: { inj: 0 } },
      { label: '반', values: { inj: 50 } },
      { label: '분사', values: { inj: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'inj') return;
      manual = true;
      blend = null;
      injV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: injV / 100, t0: tm };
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
    view: { pos: [0, 0.44, 1.4], target: [0, 0.44, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
