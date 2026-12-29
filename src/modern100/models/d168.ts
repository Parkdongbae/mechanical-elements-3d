// 168 스캐너의 읽는 막대 — 옆모습. 모터가 돌린 도르래·벨트가 읽는 막대를 종이 아래로 끌고,
// 막대의 불빛이 종이를 비추며 그림 띠가 자란다. 설계표 168.md · 식 k168.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k168';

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

export default function buildD168(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matWall = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matPaper = paint(0xf2f0e8, { roughness: 0.9, metalness: 0 });
  const matGlass = paint(0xb8c5ce, { roughness: 0.2, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBrass = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matDark = paint(0x2c343c, { roughness: 0.45, metalness: 0.2 });
  const matMark = paint(0xfff2b0, { roughness: 0.4 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.5, 0.5, 0.21, 0.3, -0.02, 0.14), matBase), 'base');
  const wallL = named(mesh(boxGeo(-0.5, -0.46, 0.3, 0.45, -0.02, 0.14), matWall), 'wallL');
  const wallR = named(mesh(boxGeo(0.46, 0.5, 0.3, 0.45, -0.02, 0.14), matWall), 'wallR');
  const glass = named(mesh(boxGeo(-0.46, 0.46, 0.474, 0.484, -0.02, 0.12), matGlass), 'glass');
  const paper = named(mesh(boxGeo(-0.46, 0.46, 0.45, 0.458, -0.01, 0.13), matPaper), 'paper');
  const postL = named(mesh(boxGeo(-0.42, -0.38, 0.3, 0.318, 0.045, 0.055), matSteel), 'postL');
  const motor = named(mesh(boxGeo(0.3, 0.46, 0.3, 0.318, 0.045, 0.055), matWall), 'motor');
  const beltTop = named(mesh(boxGeo(-0.4, 0.4, 0.398, 0.402, 0.045, 0.055), matDark), 'beltTop');
  const beltBot = named(mesh(boxGeo(-0.4, 0.4, 0.318, 0.322, 0.045, 0.055), matDark), 'beltBot');
  fixedG.add(base, wallL, wallR, paper, glass, postL, motor, beltTop, beltBot);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 도르래 둘(회전자는 홀더 안에서 z축 두레) ─────────────
  const mkPulley = (name: string, x: number): { holder: THREE.Group; rotor: THREE.Group; mark: THREE.Mesh } => {
    const holder = named(new THREE.Group(), `${name}Holder`);
    holder.position.set(x, 0.36, 0);
    const rotor = named(new THREE.Group(), name);
    const disc = named(mesh(cylGeo('z', 0.04, 0.03, 0.07), matBrass), `${name}Disc`);
    const mark = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), matMark), `${name}Mark`);
    mark.position.set(0.025, 0, 0.072);
    rotor.add(disc, mark);
    holder.add(rotor);
    g.add(holder);
    return { holder, rotor, mark };
  };
  const pL = mkPulley('pulleyL', -0.4);
  const pR = mkPulley('pulleyR', 0.4);
  setMM(pL.holder, { kind: 'lever' });
  setMM(pR.holder, { kind: 'lever' });

  // 회전 방향 화살표(오른쪽 도르래 앞) — 읽을 때 시계, 돌아올 때 반시계. 멈춰 있으면 숨김
  const matDir = glow(0xd8362f, 0.85);
  const mkDir = (name: string, endDeg: number, headDeg: number): THREE.Group => {
    const a = new THREE.Group();
    a.name = name;
    const rad = Math.PI / 180;
    a.add(mesh(new THREE.RingGeometry(0.049, 0.054, 40, 1, -60 * rad, 250 * rad), matDir));
    const head = new THREE.ConeGeometry(0.008, 0.022, 10);
    head.rotateZ(headDeg * rad - Math.PI / 2);
    head.translate(Math.cos(endDeg * rad) * 0.0515, Math.sin(endDeg * rad) * 0.0515, 0);
    a.add(mesh(head, matDir));
    a.position.set(0.4, 0.36, 0.088);
    setMM(a, { kind: 'arrow' });
    g.add(a);
    return a;
  };
  const dirCW = mkDir('dirCW', -60, -150);
  const dirCCW = mkDir('dirCCW', 190, 280);

  // ───────────── 읽는 막대 + 불빛(원점 x −0.3) ─────────────
  const barG = named(new THREE.Group(), 'barG');
  barG.position.set(0, 0, 0);
  const inner = named(new THREE.Group(), 'barInner');
  inner.position.x = K.XA;
  barG.add(inner);
  const bar = named(mesh(boxGeo(-0.02, 0.02, 0.325, 0.401, 0.03, 0.07), matDark), 'bar');
  const barFront = named(mesh(boxGeo(-0.02, 0.02, 0.31, 0.34, 0.056, 0.086), matDark), 'barFront');
  const barBack = named(mesh(boxGeo(-0.02, 0.02, 0.31, 0.34, 0.014, 0.044), matDark), 'barBack');
  const lamp = named(mesh(boxGeo(-0.004, 0.004, 0.4, 0.45, 0.048, 0.052), glow(0xd8362f, 1)), 'lamp');
  inner.add(bar, barFront, barBack, lamp);
  setMM(barG, { kind: 'lever' });
  g.add(barG);

  // ───────────── 벨트 점(윗줄 왼→오 · 아랫줄 오→왼) ─────────────
  const dotG = named(new THREE.Group(), 'dotG');
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), glow(0xfff2b0, 1)), `beltDot${i}`);
    dots.push(d);
    dotG.add(d);
  }
  setMM(dotG, { kind: 'arrow' });
  g.add(dotG);

  // ───────────── 그림 띠(막대 시작 자리 −0.3 고정, 막대가 간 만큼 자람) ─────────────
  const stripG = named(new THREE.Group(), 'stripG');
  const strip = named(mesh(boxGeo(0, 1, 0.458, 0.474, 0.0, 0.142), glow(0xd8362f, 1)), 'strip');
  strip.position.x = K.XA;
  strip.scale.x = 0.001;
  stripG.add(strip);
  setMM(stripG, { kind: 'arrow' });
  g.add(stripG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBar = addTip('t_bar', bar, 0, 0.36, 0.07);
  const tPaper = addTip('t_paper', paper, -0.44, 0.454, 0.131);
  const tGlass = addTip('t_glass', glass, 0.3, 0.479, 0.121);
  const tBelt = addTip('t_belt', beltBot, -0.2, 0.32, 0.056);
  const tPulley = addTip('t_pulley', pR.mark, 0, 0, 0);
  const tMotor = addTip('t_motor', motor, 0.38, 0.314, 0.056);
  const tStrip = addTip('t_strip', strip, 0.5, 0.474, 0.143);
  const tLamp = addTip('t_lamp', lamp, 0, 0.446, 0.053);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    parent: 'tag' | 'bar' | 'pulleyR';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '읽는 막대', target: tBar, k: 0.5, x: 0, y: 0.62, z: 0.3, parent: 'bar' },
    { st: 0, text: '종이', target: tPaper, k: 0.5, x: -0.4, y: 0.52, z: 0.3, parent: 'tag' },
    { st: 0, text: '유리판', target: tGlass, k: 0.5, x: 0.4, y: 0.54, z: 0.3, parent: 'tag' },
    { st: 1, text: '벨트', target: tBelt, k: 0.5, x: -0.32, y: 0.27, z: 0.3, parent: 'tag' },
    { st: 1, text: '도르래', target: tPulley, k: 0.5, x: -0.04, y: 0.14, z: 0.3, parent: 'pulleyR' },
    { st: 1, text: '모터', target: tMotor, k: 0.5, x: 0.38, y: 0.24, z: 0.3, parent: 'tag' },
    { st: 2, text: '읽힌 그림', target: tStrip, k: 0.5, x: -0.05, y: 0.63, z: 0.3, parent: 'bar' },
    { st: 2, text: '불빛', target: tLamp, k: 0.5, x: -0.04, y: 0.515, z: 0.3, parent: 'bar' }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader168');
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
    (d.parent === 'bar' ? inner : d.parent === 'pulleyR' ? pR.holder : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let barV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    x: number;
    w: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curX = K.XA;

  const apply = (): void => {
    let x: number;
    let w: number;
    const xa = K.barX(tm);
    const wa = K.stripAuto(K.mod(tm, K.T));
    if (manual) {
      x = K.XA + K.TRAVEL * (barV / 100);
      w = K.stripManual(barV);
    } else if (blend === null) {
      x = xa;
      w = wa;
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        x = xa;
        w = wa;
      } else {
        x = xa + (blend.x - xa) * (1 - k);
        w = wa + (blend.w - wa) * (1 - k);
      }
    }
    curX = x;
    barG.position.x = x - K.XA;
    pL.rotor.rotation.z = -K.pulleyAngle(x);
    pR.rotor.rotation.z = -K.pulleyAngle(x);
    strip.scale.x = w;
    const s = K.beltS(x);
    for (let i = 0; i < 4; i++) {
      const u = K.mod(s + (i % 2) / 2 + i * 0.13, 1);
      dots[i]!.position.set(i < 2 ? -0.4 + u * 0.8 : 0.4 - u * 0.8, i < 2 ? 0.4 : 0.32, 0.061);
    }

    // 자동 움직임의 방향(막대가 오른쪽으로 가면 도르래는 시계)
    const d = manual ? 0 : K.barX(tm + 0.004) - K.barX(tm);
    dirCW.visible = d > 1e-9;
    dirCCW.visible = d < -1e-9;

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
    out.push({ label: '막대 자리', value: `${(curX - K.XA).toFixed(2)}칸` });
    out.push({ label: '읽힌 폭', value: `${strip.scale.x.toFixed(2)}칸` });
    const phase = manual
      ? '막대 옮기는 중'
      : c < 1.6
        ? '읽는 중'
        : c < 2
          ? '쉼'
          : c < 3.6
            ? '돌아오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '막대가 지나간 자리가 한 줄씩 읽혀요.',
      '도르래가 돌면 벨트가 막대를 끌어요.',
      '막대의 빛이 종이를 비추고 그 줄이 그림이 돼요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '빛과 읽힌 그림은 보기 쉽게 빨간색으로 그렸어요(실물 빛은 흰색에 가까워요).' });
    out.push({ label: '메모', value: '벨트가 도르래에 감기는 모습은 빼고 윗줄·아랫줄만 그렸어요.' });
    out.push({ label: '메모', value: '유리판은 반투명 대신 옅은 판으로 그렸어요.' });
    out.push({ label: '메모', value: '도르래 앞의 빨간 화살은 도르래가 도는 방향이에요(읽을 때 시계, 돌아올 때 반시계).' });
    out.push({ label: '메모', value: '읽힌 그림은 실제로는 눈에 보이지 않지만, 종이 위에 빨간 띠로 그렸어요. 막대가 돌아올 때도 그대로이고 새 바퀴가 시작하면 지워져 다시 읽어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '막대가 지나간 자리가 한 줄씩 읽혀요.', view: { pos: [0, 0.37, 1.15], target: [0, 0.37, 0] } },
      { id: 'belt', label: '벨트', hint: '도르래가 돌면 벨트가 막대를 끌어요.', view: { pos: [0.06, 0.37, 1.05], target: [0.06, 0.37, 0] } },
      { id: 'read', label: '읽기', hint: '막대의 빛이 종이를 비추고 그 줄이 그림이 돼요.', view: { pos: [0, 0.47, 1.1], target: [0, 0.46, 0] } }
    ],
    setStage,
    controls: [{ id: 'bar', label: '막대', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '왼쪽', values: { bar: 0 } },
      { label: '가운데', values: { bar: 50 } },
      { label: '오른쪽', values: { bar: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'bar') return;
      manual = true;
      blend = null;
      barV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { x: K.XA + K.TRAVEL * (barV / 100), w: K.stripManual(barV), t0: tm };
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
    view: { pos: [0, 0.37, 1.15], target: [0, 0.37, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
