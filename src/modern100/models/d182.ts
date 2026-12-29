// 182 부풀면 당기는 공기 근육 — 옆모습(x 오른쪽 = 당기는 방향). 설계표 182.md · 식 k182.ts. 소리 없음.
// 왼쪽 끝이 받침대에 고정된 그물 관이 부풀면(r 증가) 짧아지고(L 감소), 케이블로 무게추를 당긴다.
// 그물 감은 선 두 가닥은 쉼 크기로 만들어 두고 근육과 같은 비율로 늘리고 줄인다(메모 ①).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k182';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private dir: number) {
    super();
  }
  getPoint(t: number): THREE.Vector3 {
    const ang = this.dir * t * Math.PI * 18;
    return new THREE.Vector3(-0.19 + t * 0.38, 0.058 * Math.cos(ang), 0.058 * Math.sin(ang));
  }
}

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

export default function buildD182(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matMuscle = paint(0x3c4650, { roughness: 0.45, metalness: 0.1 });
  const matDark = paint(0x2f2f38, { roughness: 0.6, metalness: 0.05 });

  // ───────────── 고정 부품(노트판 · 레일 · 받침대 · 호스) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.22, 0.22), matBase), 'base');
  const rail = named(mesh(boxGeo(0.02, 0.4, 0.25, 0.28, -0.05, 0.05), matSteel), 'rail');
  // 받침대는 근육 끝면만 받치면 되므로 근육 축(0.42) 아래까지 — 공기 화살표(아래면 0.426)가 위로 지나간다
  const bracket = named(mesh(boxGeo(-0.36, -0.28, 0.25, 0.41, -0.04, 0.04), matSteel), 'bracket');
  // 호스 끝을 근육 왼쪽 면 안으로 0.005 꽂아 공기 길을 잇는다
  const hose = named(mesh(cylGeo('x', 0.014, -0.085, 0.09), matSteel), 'hose');
  hose.position.set(-0.365, 0.42, 0);
  fixedG.add(base, rail, bracket, hose);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 근육(쉼 최대 크기로 만들고 비율로 늘리고 줄인다) ─────────────
  const muscle = named(mesh(cylGeo('x', K.R_MAX, -0.19, 0.19), matMuscle), 'muscle');
  muscle.position.y = 0.42;
  g.add(muscle);
  const braidA = named(mesh(new THREE.TubeGeometry(new HelixCurve(1), 72, 0.006, 6), matSteel), 'braidA');
  const braidB = named(mesh(new THREE.TubeGeometry(new HelixCurve(-1), 72, 0.006, 6), matSteel), 'braidB');
  g.add(braidA, braidB);

  // ───────────── 무게추(레일 위) ─────────────
  const weight = named(mesh(boxGeo(-0.05, 0.05, -0.06, 0.06, -0.05, 0.05), matMuscle), 'weight');
  weight.position.set(K.W_REST, 0.34, 0);
  g.add(weight);

  // ───────────── 케이블(근육 끝 → 무게추 고리) ─────────────
  const cable = named(mesh(boxGeo(-0.5, 0.5, -0.005, 0.005, -0.005, 0.005), matDark), 'cable');
  g.add(cable);

  // ───────────── 공기 화살표 2(호스 위를 따라 근육 왼쪽 끝 면까지 흐른다) ─────────────
  const arrows: THREE.Group[] = [];
  for (let k = 0; k < 2; k++) {
    const a = named(new THREE.Group(), `airArrow${k}`);
    a.add(mesh(boxGeo(-0.012, 0.012, -0.007, 0.007, -0.007, 0.007), glow(0xffd24a, 0.9)));
    const tip = mesh(new THREE.ConeGeometry(0.014, 0.03, 12), glow(0xffd24a, 0.9));
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.0235;
    a.add(tip);
    a.position.set(-0.4, 0.44, 0);
    a.visible = false;
    g.add(a);
    arrows.push(a);
  }

  // ───────────── 지시선 끝 표식(근육·그물은 매 프레임 표면 위로 옮긴다) ─────────────
  const tMuscle = addTip('t_muscle', g, -0.15, 0.478, 0);
  const tBraid = addTip('t_braid', g, 0.05, 0.484, 0);
  const tCable = addTip('t_cable', cable, 0, 0, 0);
  const tWeight = addTip('t_weight', weight, 0, 0.07, 0.051);
  const tHose = addTip('t_hose', hose, 0, 0.015, 0);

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
    { st: 0, text: '근육', target: tMuscle, k: 0.5, x: -0.4, y: 0.6, z: 0.3 },
    { st: 0, text: '무게추', target: tWeight, k: 0.5, x: 0.35, y: 0.44, z: 0.3 },
    { st: 0, text: '공기 호스', target: tHose, k: 0.5, x: -0.45, y: 0.3, z: 0.3 },
    { st: 1, text: '근육', target: tMuscle, k: 0.34, x: -0.2, y: 0.575, z: 0.3 },
    { st: 1, text: '그물 관', target: tBraid, k: 0.34, x: -0.05, y: 0.575, z: 0.3 },
    { st: 2, text: '케이블', target: tCable, k: 0.38, x: -0.2, y: 0.5, z: 0.3 },
    { st: 2, text: '무게추', target: tWeight, k: 0.38, x: 0.17, y: 0.43, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader182');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let airV = 0;
  let manual = false;

  const apply = (): void => {
    const u = manual ? airV / 100 : K.uOf(tm);
    const p = K.state182(u);
    // 근육: 왼쪽 끝 고정, 오른쪽만 줄어든다 — 최대 크기 기하를 비율로 늘리고 줄인다(축 y 0.42는 position)
    muscle.scale.set(p.L / K.L_REST, p.r / K.R_MAX, p.r / K.R_MAX);
    muscle.position.x = K.X_FIX + p.L / 2;
    muscle.position.y = 0.42;
    braidA.scale.set(p.L / K.L_REST, p.r / K.R_MAX, p.r / K.R_MAX);
    braidB.scale.set(p.L / K.L_REST, p.r / K.R_MAX, p.r / K.R_MAX);
    braidA.position.x = muscle.position.x;
    braidB.position.x = muscle.position.x;
    braidA.position.y = 0.42;
    braidB.position.y = 0.42;
    // 무게추 · 케이블
    weight.position.x = p.weightX;
    const a: [number, number] = [p.endX, 0.42];
    const b: [number, number] = [p.weightX, 0.38];
    cable.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    cable.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    cable.scale.x = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // 공기 화살표
    arrows.forEach((ar, k) => {
      ar.visible = p.u > 0.05;
      ar.position.x = K.airArrowX(tm, k);
    });
    // 지시선 끝(근육·그물 표면 위)
    tMuscle.position.set(-0.15, 0.42 + p.r + 0.005, 0);
    tBraid.position.set(0.05, 0.42 + (p.r + 0.006) * 0.72, (p.r + 0.006) * 0.72);
    // 케이블 이름표가 케이블 중간 위를 따라간다(390 폭 캔버스 안에 있게 중간 바로 위)
    wraps[5]!.position.set((a[0] + b[0]) / 2 - 0.02, (a[1] + b[1]) / 2 + 0.16, 0.3);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = manual ? airV / 100 : K.uOf(tm);
    const p = K.state182(u);
    const out: MovementNote[] = [];
    out.push({ label: '근육 길이', value: `${p.L.toFixed(3)}칸` });
    out.push({ label: '굵기', value: `${p.r.toFixed(3)}칸` });
    out.push({ label: '당긴 거리', value: `${(K.PULL * p.u).toFixed(3)}칸` });
    out.push({ label: '공기', value: `${(p.u * 100).toFixed(0)}%` });
    const principle = [
      '공기가 들어오면 근육이 부풀어 짧아져요.',
      '그물 관이 굵어지며 짧아져요.',
      '짧아진 만큼 무게추를 당겨요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '그물 관을 두 가닥 감은 선으로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '부풀음을 과장해 그렸어요(실제는 조금만 굵어져요).' });
    out.push({ label: '메모', value: '무게추를 상자 하나로 줄여 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '공기가 들어오면 근육이 부풀어 짧아져요.', view: { pos: [0, 0.45, 1.4], target: [-0.05, 0.42, 0] } },
      { id: 'muscle', label: '그물 관', hint: '그물 관이 굵어지며 짧아져요.', view: { pos: [-0.1, 0.52, 0.5], target: [-0.08, 0.42, 0] } },
      { id: 'pull', label: '힘', hint: '짧아진 만큼 무게추를 당겨요.', view: { pos: [0.3, 0.45, 0.55], target: [0.08, 0.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'air', label: '공기', min: 0, max: 100, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '꺼짐', values: { air: 0 } },
      { label: '절반', values: { air: 50 } },
      { label: '가득', values: { air: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'air') return;
      manual = true;
      airV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      manual = false;
      airV = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      if (!manual) tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.45, 1.4], target: [-0.05, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
