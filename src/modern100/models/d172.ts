// 172 가위 모양 차 받침 — 옆모습. 크랭크가 나사를 돌리면 미끄럼이 모여 가위 팔이 펴지고
// 받침대(차)가 올라간다. 교차 핀은 고정. 설계표 172.md · 식 k172.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k172';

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

export default function buildD172(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matArm = paint(0x8a95a0, { roughness: 0.45, metalness: 0.2 });
  const matSlide = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matDark = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matBrass = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.22, -0.02, 0.16), matBase), 'base');
  const saddleL = named(mesh(boxGeo(-0.31, -0.29, 0.22, 0.31, 0.03, 0.11), matSteel), 'saddleL');
  const saddleR = named(mesh(boxGeo(0.29, 0.31, 0.22, 0.31, 0.03, 0.11), matSteel), 'saddleR');
  fixedG.add(base, saddleL, saddleR);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 가위 묶음(나사·미끄럼·팔·교차 핀 — 나사가 미끄럼을 감싸는 의도 겹침 면제) ─────────────
  const armG = named(new THREE.Group(), 'armG');
  const screw = named(mesh(cylGeo('x', 0.008, -0.31, 0.32), matBrass), 'screw');
  screw.position.set(0, 0.294, 0.07);
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(0.32, 0.294, 0.07);
  const crank = named(mesh(boxGeo(0, 0.012, 0, 0.06, -0.006, 0.006), matBrass), 'crank');
  const crankKnob = named(mesh(cylGeo('z', 0.012, -0.012, 0.012, 0.006, 0.06), matBrass), 'crankKnob');
  crankG.add(crank, crankKnob);
  const mark = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), paint(0xfff2b0, { roughness: 0.4 })), 'mark');
  mark.position.set(-0.2, 0.014, 0);
  screw.add(mark);
  const sliderL = named(mesh(boxGeo(-0.03, 0.03, -0.03, 0.03, 0.04, 0.1), matSlide), 'sliderL');
  const sliderR = named(mesh(boxGeo(-0.03, 0.03, -0.03, 0.03, 0.04, 0.1), matSlide), 'sliderR');
  const armA = named(mesh(boxGeo(-0.28, 0.28, -0.015, 0.015, -0.015, 0.015), matArm), 'armA');
  const armB = named(mesh(boxGeo(-0.28, 0.28, -0.015, 0.015, -0.015, 0.015), matArm), 'armB');
  const pinC = named(mesh(cylGeo('z', 0.012, -0.02, 0.02), matBrass), 'pinC');
  armG.add(screw, crankG, sliderL, sliderR, armA, armB, pinC);
  setMM(armG, { kind: 'lever' });
  g.add(armG);

  // ───────────── 받침대 + 차(위 미끄럼 위, y만 움직임) ─────────────
  const platG = named(new THREE.Group(), 'platG');
  const plat = named(mesh(boxGeo(-0.26, 0.26, 0, 0.02, -0.05, 0.15), matSteel), 'plat');
  const carBody = named(mesh(boxGeo(-0.3, 0.3, 0.11, 0.17, -0.03, 0.13), matDark), 'carBody');
  const wheelL = named(mesh(cylGeo('z', 0.045, 0.02, 0.11, -0.18, 0.065), matDark), 'wheelL');
  const wheelR = named(mesh(cylGeo('z', 0.045, 0.02, 0.11, 0.18, 0.065), matDark), 'wheelR');
  platG.add(plat, carBody, wheelL, wheelR);
  setMM(platG, { kind: 'lever' });
  g.add(platG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tCrank = addTip('t_crank', crankKnob, 0, 0, 0);
  const tArm = addTip('t_arm', armA, 0, 0.015, 0.015);
  const tPlat = addTip('t_plat', plat, -0.2, 0.01, 0.1);
  const tScrew = addTip('t_screw', armG, 0, 0.294, 0.078);
  const tPin = addTip('t_pin', pinC, 0, 0, 0.02);
  const tSlide = addTip('t_slide', sliderR, 0, 0, 0.1);
  const tCar = addTip('t_car', carBody, 0.25, 0.14, 0.1);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    onArm: boolean;
    parent?: 'plat';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '크랭크', target: tCrank, k: 0.5, x: 0.4, y: 0.47, z: 0.3, onArm: false },
    { st: 0, text: '가위 팔', target: tArm, k: 0.5, x: -0.25, y: 0.39, z: 0.3, onArm: false },
    { st: 0, text: '받침대', target: tPlat, k: 0.5, x: -0.3, y: 0.14, z: 0.3, onArm: false, parent: 'plat' },
    { st: 1, text: '나사', target: tScrew, k: 0.5, x: -0.35, y: 0.25, z: 0.3, onArm: false },
    { st: 1, text: '교차 핀', target: tPin, k: 0.5, x: 0.18, y: 0.47, z: 0.3, onArm: false },
    { st: 1, text: '미끄럼', target: tSlide, k: 0.5, x: 0.38, y: 0.3, z: 0.3, onArm: false },
    { st: 2, text: '받침대', target: tPlat, k: 0.5, x: -0.3, y: 0.14, z: 0.3, onArm: false, parent: 'plat' },
    { st: 2, text: '차', target: tCar, k: 0.5, x: 0.32, y: 0.14, z: 0.3, onArm: false, parent: 'plat' }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader172');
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
    (d.onArm ? armG : d.parent === 'plat' ? platG : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let crankV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curP = 0;

  const apply = (): void => {
    let p: number;
    if (manual) {
      p = crankV / 100;
    } else if (blend === null) {
      p = K.crank(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        p = K.crank(tm);
      } else {
        p = K.crank(tm) + (blend.p - K.crank(tm)) * (1 - k);
      }
    }
    curP = p;
    const sx = K.sliderX(p);
    const y = K.platY(p);
    const py = K.pinY(p);

    const th = K.thRad(p);
    armA.position.set(0, py, 0.06);
    armA.rotation.z = th;
    armB.position.set(0, py, 0.06);
    armB.rotation.z = -th;
    sliderL.position.set(-sx, 0.32, 0);
    sliderR.position.set(sx, 0.32, 0);
    pinC.position.set(0, py, 0.06);
    screw.rotation.x = 2 * Math.PI * K.turns(p);
    crankG.rotation.x = 2 * Math.PI * K.turns(p);
    platG.position.y = y;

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
    out.push({ label: '받침대 높이', value: `${(K.platY(curP) - K.Y0).toFixed(2)}칸` });
    out.push({ label: '팔 각', value: `${(K.TH0 + (K.TH1 - K.TH0) * curP).toFixed(1)}°` });
    out.push({ label: '미끄럼', value: `${(0.254 - K.sliderX(curP)).toFixed(3)}칸` });
    const phase = manual
      ? '크랭크 조절 중'
      : c < 2.5
        ? '올리는 중'
        : c < 3.5
          ? '들어 올린 채'
          : c < 6 - 1e-9
            ? '내리는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '크랭크를 돌리면 가위가 펴지며 차가 올라가요.',
      '나사가 돌면 미끄럼이 모여 팔이 펴져요.',
      '받침대가 차를 들어 올려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '팔을 2개로 줄였어요(실물은 4개가 교차해요).' });
    out.push({ label: '메모', value: '차는 판과 바퀴 실루엣으로 줄였어요.' });
    out.push({ label: '메모', value: '나사의 산은 표식 점이 도는 것으로 보였어요.' });
    out.push({ label: '메모', value: '구멍은 생략하고 부품이 겹치는 것으로 맞물림을 보였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '크랭크를 돌리면 가위가 펴지며 차가 올라가요.', view: { pos: [0, 0.5, 1.5], target: [0, 0.5, 0] } },
      { id: 'scissor', label: '가위', hint: '나사가 돌면 미끄럼이 모여 팔이 펴져요.', view: { pos: [0, 0.42, 0.6], target: [0, 0.42, 0] } },
      { id: 'top', label: '받침대', hint: '받침대가 차를 들어 올려요.', view: { pos: [0, 0.9, 0.7], target: [0, 0.85, 0] } }
    ],
    setStage,
    controls: [{ id: 'crank', label: '크랭크', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내림', values: { crank: 0 } },
      { label: '반', values: { crank: 50 } },
      { label: '올림', values: { crank: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'crank') return;
      manual = true;
      blend = null;
      crankV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: crankV / 100, t0: tm };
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
    view: { pos: [0, 0.5, 1.5], target: [0, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
