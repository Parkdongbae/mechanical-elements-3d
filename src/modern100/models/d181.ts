// 181 줄 넷에 매달린 카메라 — 정면(x 오른쪽, y 높이, z 옆). 설계표 181.md · 식 k181.ts. 소리 없음.
// 기둥 넷 윗면 감개가 줄을 감아 길이를 바꾸면, 팽팽한 줄 넷이 받침판·카메라 자리를 옮겨준다.
// 줄은 감개 안 점→받침 모서리를 잇는 막대(매 프레임 두 점), 카메라 묶음은 (px, py)를 따라 움직인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { merge, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k181';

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

export default function buildD181(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDrum = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matDark = paint(0x2f2f38, { roughness: 0.6, metalness: 0.05 });
  const matCam = paint(0x2a3138, { roughness: 0.45, metalness: 0.1 });
  const matDot = glow(0xe0392e, 0.9);

  // ───────────── 고정 부품(노트판 · 기둥 넷) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.3, 0.3), matBase), 'base');
  fixedG.add(base);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);
  const postsG = named(new THREE.Group(), 'postsG');
  const postTips: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = named(mesh(boxGeo(0.38 * sx - 0.02, 0.38 * sx + 0.02, 0.25, 0.9, 0.26 * sz - 0.02, 0.26 * sz + 0.02), matSteel), `post_${sx}_${sz}`);
      postsG.add(post);
      postTips.push(post);
    }
  }
  setMM(postsG, { kind: 'block' });
  g.add(postsG);

  // ───────────── 감개 넷(기둥 윗면, rotation.y = φ) + 축 핀(돌지 않음) ─────────────
  const spools: THREE.Group[] = [];
  let spoolTip: THREE.Mesh | null = null;
  let postTip: THREE.Mesh | null = null;
  for (let k = 0; k < 4; k++) {
    const c = K.CABLE_START[k]!;
    const px = Math.sign(c[0]) * 0.38;
    const pz = Math.sign(c[2]) * 0.26;
    const w = named(new THREE.Group(), `spool${k}`);
    w.position.set(px, 0.925, pz);
    const dot = boxGeo(0.028, 0.046, 0.026, 0.03, -0.007, 0.007);
    w.add(mesh(merge([cylGeo('y', 0.045, -0.025, 0.025), dot]), matDrum));
    const marker = named(mesh(boxGeo(0.03, 0.046, 0.017, 0.025, -0.03, -0.017), matDot), `spoolMarker${k}`);
    w.add(marker);
    setMM(w, { kind: 'wheel', axis: 'y' });
    g.add(w);
    spools.push(w);
    const pin = named(mesh(cylGeo('y', 0.006, 0.925, 0.975, px, pz), matSteel), `spoolPin${k}`);
    g.add(pin);
    if (k === 3) {
      spoolTip = addTip('t_spool', pin, 0.38, 0.975, 0.26); // 핀 기하에 자리가 구워졌다 — 절대 좌표
      postTip = addTip('t_post', postTips[3]!, 0.38, 0.6, 0.281);
    }
  }

  // ───────────── 줄 넷(감개 안 점→받침 모서리, 매 프레임 두 점) ─────────────
  const barGeo = boxGeo(-0.5, 0.5, -0.004, 0.004, -0.004, 0.004);
  const cables: THREE.Mesh[] = [];
  let cableTip: THREE.Mesh | null = null;
  for (let k = 0; k < 4; k++) {
    const m = named(mesh(barGeo, matDark), `cable${k}`);
    g.add(m);
    cables.push(m);
    if (k === 0) cableTip = addTip('t_cable', m, 0, 0, 0);
  }
  const setBar = (m: THREE.Mesh, a: [number, number, number], b: [number, number, number]): void => {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.quaternion.setFromUnitVectors(v3(1, 0, 0), dir.normalize());
    m.scale.x = len;
  };

  // ───────────── 카메라 묶음(받침판 · 카메라) ─────────────
  const camG = named(new THREE.Group(), 'camG');
  setMM(camG, { kind: 'lever' });
  const plate = named(mesh(boxGeo(-0.06, 0.06, 0, 0.03, -0.06, 0.06), matDrum), 'plate');
  const camBody = named(mesh(boxGeo(-0.045, 0.045, -0.06, 0, -0.025, 0.025), matCam), 'camBody');
  const lens = named(mesh(cylGeo('z', 0.025, -0.03, 0.03, 0, -0.04), matBase), 'lens');
  camG.add(plate, camBody, lens);
  g.add(camG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tPlate = addTip('t_plate', plate, 0.05, 0.03, 0.05);
  const tCam = addTip('t_cam', camBody, -0.045, -0.03, 0.026);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    follow?: THREE.Object3D;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '감개', target: spoolTip, k: 0.5, x: -0.5, y: 1.06, z: 0.3 },
    { st: 0, text: '줄', target: cableTip, k: 0.5, x: 0.44, y: 0.8, z: 0.3 },
    { st: 0, text: '카메라', target: tCam, k: 0.5, x: -0.32, y: -0.12, z: 0.3, follow: camG },
    { st: 0, text: '기둥', target: postTip, k: 0.5, x: 0.5, y: 0.5, z: 0.3 },
    { st: 1, text: '감개', target: spoolTip, k: 0.5, x: -0.55, y: 1.08, z: 0.3 },
    { st: 1, text: '기둥', target: postTip, k: 0.5, x: -0.55, y: 0.6, z: 0.3 },
    { st: 2, text: '줄', target: cableTip, k: 0.5, x: 0.44, y: 0.8, z: 0.3 },
    { st: 2, text: '카메라', target: tCam, k: 0.5, x: -0.32, y: -0.12, z: 0.3, follow: camG },
    { st: 2, text: '받침판', target: tPlate, k: 0.5, x: 0.35, y: 0.05, z: 0.3, follow: camG },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader181');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    (td.follow ?? g).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let posV = 50;
  let manual = false;

  const apply = (): void => {
    const u = manual ? posV / 100 : K.uOf(tm);
    const p = K.state181(u);
    camG.position.set(p.px, p.py, 0);
    for (let k = 0; k < 4; k++) {
      spools[k]!.rotation.y = p.phi[k]!;
      const a = K.CABLE_START[k]!;
      const b = K.attachAt(p.px, p.py, k);
      setBar(cables[k]!, [a[0], a[1], a[2]], [b[0], b[1], b[2]]);
    }
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = manual ? posV / 100 : K.uOf(tm);
    const p = K.state181(u);
    const out: MovementNote[] = [];
    out.push({ label: '카메라 x', value: `${p.px.toFixed(2)}칸` });
    out.push({ label: '받침 높이', value: `${(p.py - 0.54).toFixed(3)}칸` });
    out.push({ label: '왼쪽 줄', value: `${p.lens[0]!.toFixed(3)}칸` });
    out.push({ label: '오른쪽 줄', value: `${p.lens[1]!.toFixed(3)}칸` });
    const principle = [
      '네 줄의 길이가 카메라 자리를 정해요.',
      '감개가 줄을 감으면 카메라가 그 쪽으로 옮겨가요.',
      '줄은 카메라 무게로 항상 팽팽해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '줄을 한 가닥 선으로 줄여 그렸어요(실제는 감개에 여러 바퀴 감긴다).' });
    out.push({ label: '메모', value: '카메라 경로를 시간 식으로 줄여 그렸어요(실제는 감개 넷이 서로 맞춰 돌아요).' });
    out.push({ label: '메모', value: '카메라를 상자와 렌즈 하나로 줄여 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '네 줄의 길이가 카메라 자리를 정해요.', view: { pos: [0, 0.62, 1.7], target: [0, 0.62, 0] } },
      { id: 'spool', label: '감개', hint: '감개가 줄을 감으면 카메라가 그 쪽으로 옮겨가요.', view: { pos: [0.52, 1.06, 0.58], target: [0.38, 0.925, 0.26] } },
      { id: 'line', label: '줄', hint: '줄은 카메라 무게로 항상 팽팽해요.', view: { pos: [0.15, 0.6, 0.7], target: [0, 0.5, 0] } }
    ],
    setStage,
    controls: [{ id: 'pos', label: '자리', min: 0, max: 100, step: 5, value: 50, unit: '%' }],
    presets: [
      { label: '왼쪽', values: { pos: 0 } },
      { label: '가운데', values: { pos: 50 } },
      { label: '오른쪽', values: { pos: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pos') return;
      manual = true;
      posV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      manual = false;
      posV = 50;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      if (!manual) tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.62, 1.7], target: [0, 0.62, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
