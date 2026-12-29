// 195 자전거 벨 — 앞 3/4(x 오른쪽, y 높이, z 카메라 쪽). 설계표 195.md · 식 k195.ts. 소리 없음.
// 누름마다 손잡이가 35° 내려가고 돔이 휙 돌며, 돔 안의 추가 반대로 흔들려 돔 안면을 두드린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k195';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

export default function buildD195(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matBell = paint(0xd8dee6, { roughness: 0.25, metalness: 0.5 });

  // ───────────── 고정 부품(받침대 · 기둥 · 핸들바 · 축 받침 · 스프링) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(boxGeo(-0.42, 0.34, 0.18, 0.24, -0.16, 0.16), matBase), 'stand');
  const post = named(mesh(cylGeo('y', 0.028, 0.24, 0.78, -0.32, 0), matSteel), 'post');
  const bar = named(mesh(boxGeo(-0.292, 0.16, 0.72, 0.78, -0.025, 0.025), matSteel), 'bar');
  const bracket = named(mesh(boxGeo(-0.065, -0.035, 0.565, 0.715, -0.215, -0.165), matSteel), 'bracket');
  const bracketArm = named(mesh(boxGeo(-0.055, -0.045, 0.7, 0.715, -0.165, 0.02), matSteel), 'bracketArm');
  const leverArm = named(mesh(boxGeo(0.2, 0.24, 0.635, 0.72, 0.025, 0.1), matBody), 'leverArm');
  const ringG = named(new THREE.Group(), 'spring');
  for (let i = 0; i < 3; i++) {
    const coil = mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 20), matSteel);
    coil.position.set(0.26, 0.6 + i * 0.018, 0.1);
    ringG.add(coil);
  }
  const stem = mesh(boxGeo(0.25, 0.27, 0.636, 0.715, 0.095, 0.105), matSteel);
  ringG.add(stem);
  fixedG.add(stand, post, bar, bracket, bracketArm, leverArm, ringG);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 벨 돔(축 두레 rotation.z) + 안의 추(반대 절반) ─────────────
  const bellG = named(new THREE.Group(), 'bellG');
  bellG.position.set(-0.05, 0.55, 0);
  setMM(bellG, { kind: 'wheel', axis: 'z' });
  const dish = named(mesh(cylGeo('z', 0.14, -0.045, -0.025, 0, 0), matBell), 'dish');
  bellG.add(dish);
  const dome = named(
    new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), matBell),
    'dome'
  );
  dome.rotation.x = -Math.PI / 2;
  dome.position.z = -0.02;
  bellG.add(dome);
  const hub = named(mesh(cylGeo('z', 0.012, -0.165, -0.215, 0, 0), matSteel), 'hub');
  bellG.add(hub);
  const mark = named(mesh(boxGeo(0.08, 0.135, -0.012, 0.012, -0.025, -0.003), glow(0xe0392e, 0.85)), 'mark');
  bellG.add(mark);
  const bobG = named(new THREE.Group(), 'bobG');
  const arm = mesh(cylGeo('y', 0.006, -0.1, 0, 0, 0), matBody);
  bobG.add(arm);
  const bob = named(mesh(new THREE.SphereGeometry(0.025, 12, 10), matBody), 'bob');
  bob.position.set(0, -0.1, -0.005);
  bobG.add(bob);
  bobG.position.set(0, 0, -0.005);
  bellG.add(bobG);
  g.add(bellG);

  // ───────────── 손잡이 레버(받침 두레 rotation.z = −35°·p) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(0.22, 0.62, 0.1);
  const mount = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), matBody);
  mount.rotation.x = Math.PI / 2;
  leverG.add(mount);
  const panel = named(mesh(boxGeo(-0.022, 0.022, -0.13, -0.02, -0.015, 0.015), matBody), 'panel');
  leverG.add(panel);
  const grip = named(mesh(new THREE.SphereGeometry(0.024, 12, 10), paint(0xe0392e, { roughness: 0.5, metalness: 0.1 })), 'grip');
  grip.position.set(0, -0.135, 0);
  leverG.add(grip);
  g.add(leverG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tDome = addTip('t_dome', dish, 0.05, 0.05, -0.028);
  const tBob = addTip('t_bob', bob, 0, 0.026, 0);
  const tPost = addTip('t_post', post, 0, 0.5, 0.028);
  const tBar = addTip('t_bar', bar, -0.06, 0.75, 0.025);
  const tLever = addTip('t_lever', panel, 0, -0.11, 0.015);
  const tSpring = addTip('t_spring', ringG, 0.26, 0.675, 0.105);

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
    { st: 0, text: '벨 돔', target: tDome, k: 0.5, x: 0.25, y: 0.92, z: 0.3 },
    { st: 0, text: '손잡이', target: tLever, k: 0.5, x: 0.4, y: 0.56, z: 0.3 },
    { st: 0, text: '핸들바 기둥', target: tPost, k: 0.5, x: -0.42, y: 0.5, z: 0.3 },
    { st: 1, text: '벨 돔', target: tDome, k: 0.5, x: 0.26, y: 0.85, z: 0.3 },
    { st: 1, text: '추', target: tBob, k: 0.5, x: -0.36, y: 0.62, z: 0.3 },
    { st: 1, text: '핸들바', target: tBar, k: 0.5, x: -0.42, y: 0.44, z: 0.3 },
    { st: 2, text: '손잡이', target: tLever, k: 0.5, x: 0.42, y: 0.52, z: 0.3 },
    { st: 2, text: '스프링', target: tSpring, k: 0.5, x: 0.05, y: 0.7, z: 0.3 },
    { st: 2, text: '핸들바', target: tBar, k: 0.5, x: -0.05, y: 0.82, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader195');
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
  let pressV = 0; // 슬라이더 값(0 자동 시연 ~ 100 계속 누름)
  let domAcc = 0; // 수동 누름 중 돔 누적 각(도)

  const apply = (dt: number): void => {
    tm += dt;
    const manual = pressV !== 0;
    const p = manual ? pressV / 100 : K.pressOf(tm);
    if (manual) domAcc += dt * K.DOM_SPEED * p;
    const dom = manual ? domAcc : K.domDeg(tm);
    leverG.rotation.z = -K.leverDeg(p) * DEG;
    bellG.rotation.z = dom * DEG;
    bobG.rotation.z = -1.5 * dom * DEG;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const manual = pressV !== 0;
    const p = manual ? pressV / 100 : K.pressOf(tm);
    const dom = manual ? domAcc : K.domDeg(tm);
    const phase = manual ? (p > 0 ? '누르는 중' : '기다림') : K.phaseOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 각', value: `${Math.round(K.leverDeg(p))}°` });
    out.push({ label: '돔 각', value: `${Math.round(dom)}°` });
    out.push({ label: '추 흔들림', value: `${Math.round(-0.5 * dom)}°` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 누르면 벨이 띠링 울려요.',
      '돔이 돌 때 추가 반대로 흔들려 돔을 두드려요.',
      '손을 떼면 스프링이 손잡이를 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '랙 기어 물림을 레버-돔 연결로 줄였어요.' });
    out.push({ label: '메모', value: '추를 매단 공 하나로 줄였어요.' });
    out.push({ label: '메모', value: '핸들바를 기둥 하나로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 누르면 벨이 띠링 울려요.', view: { pos: [0, 0.65, 1.5], target: [-0.02, 0.6, 0] } },
      { id: 'bell', label: '벨 확대', hint: '돔이 돌 때 추가 반대로 흔들려 돔을 두드려요.', view: { pos: [-0.05, 0.74, 0.9], target: [-0.05, 0.56, 0] } },
      { id: 'lever', label: '손잡이', hint: '손을 떼면 스프링이 손잡이를 되돌려요.', view: { pos: [0.45, 0.72, 0.9], target: [0.2, 0.58, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '뗌', values: { press: 0 } },
      { label: '누름', values: { press: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      const next = K.clamp(v, 0, 100);
      if (next === 0) domAcc = 0;
      pressV = next;
      apply(0);
    },
    resetControls(): void {
      pressV = 0;
      domAcc = 0;
      apply(0);
    },
    isManual: () => pressV !== 0,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.65, 1.5], target: [-0.02, 0.6, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
