// 199 무게 쌓기 운동 기구 — 옆모습(x 오른쪽 = 탑, y 높이, z 카메라 쪽). 설계표 199.md · 식 k199.ts. 소리 없음.
// 손잡이를 당기면 줄이 두 도르래를 지나 핀으로 고른 위쪽 추판 3장을 들어 올린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k199';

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

function ringGeo(outer: number, inner: number, th: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -th / 2);
  return geo;
}

export default function buildD199(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matLift = paint(0xd8a844, { roughness: 0.35, metalness: 0.4 });

  // ───────────── 고정 부품(받침대 · 탑 · 추 받침 · 축대 · 핀 · 아래 추판 · 앞 팔 · 자루대) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.32), matBase), 'stand');
  stand.position.set(-0.05, 0.21, 0);
  const tower = named(mesh(new THREE.BoxGeometry(0.16, 0.48, 0.1), matBody), 'tower');
  tower.position.set(0.22, 0.48, 0);
  const base = named(mesh(new THREE.BoxGeometry(0.11, 0.06, 0.11), matBase), 'base');
  base.position.set(0.22, 0.27, 0.065);
  const rod = named(mesh(cylGeo('y', 0.006, 0.28, 0.64, 0.22, 0.065), matSteel), 'rod');
  const pin = named(mesh(cylGeo('z', 0.005, 0.078, 0.096, 0.22, 0.372), glow(0xe0392e, 0.9)), 'pin');
  const pinArm = mesh(new THREE.BoxGeometry(0.04, 0.016, 0.048), matBase);
  pinArm.position.set(0.22, 0.372, 0.072);
  fixedG.add(pinArm);
  const pinBracket = mesh(new THREE.BoxGeometry(0.04, 0.016, 0.02), matBase);
  pinBracket.position.set(0.22, 0.372, 0.088);
  fixedG.add(pinBracket);
  const plateMat = matSteel;
  const plates: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const p = mesh(ringGeo(0.055, 0.016, 0.024), plateMat);
    p.position.set(0.22, 0.312 + 0.024 * i, 0.065);
    plates.push(p);
    fixedG.add(p);
  }
  const arm = named(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.02), matBase), 'arm');
  arm.position.set(-0.01, 0.62, 0.04);
  const guide = named(mesh(cylGeo('y', 0.006, 0.24, 0.44, -0.3, 0.075), matSteel), 'guide');
  fixedG.add(stand, tower, base, rod, pin, arm, guide);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 위 추판 3장+뚜껑(매 프레임 y = 제자리 + 0.12·s) ─────────────
  const liftG = named(new THREE.Group(), 'liftG');
  for (let i = 0; i < 3; i++) {
    const p = mesh(ringGeo(0.055, 0.016, 0.024), matLift);
    p.position.set(0.22, 0.384 + 0.024 * i, 0.065);
    liftG.add(p);
  }
  const cap = mesh(ringGeo(0.055, 0.016, 0.024), matLift);
  cap.position.set(0.22, 0.46, 0.065);
  liftG.add(cap);
  g.add(liftG);

  // ───────────── 도르래 2(위·앞, 축 두레 rotation.z) ─────────────
  const pulleyT = named(new THREE.Group(), 'pulleyT');
  pulleyT.position.set(0.22, 0.755, 0.065);
  setMM(pulleyT, { kind: 'wheel', axis: 'z' });
  pulleyT.add(mesh(cylGeo('z', 0.035, -0.015, 0.015, 0, 0), matSteel));
  const pulleyDot = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 10), glow(0xe0392e, 0.9));
  pulleyDot.rotation.x = Math.PI / 2;
  pulleyDot.position.set(0.02, 0, 0.016);
  pulleyT.add(pulleyDot);
  g.add(pulleyT);
  const pulleyF = named(new THREE.Group(), 'pulleyF');
  pulleyF.position.set(-0.12, 0.62, 0.065);
  setMM(pulleyF, { kind: 'wheel', axis: 'z' });
  pulleyF.add(mesh(cylGeo('z', 0.03, -0.012, 0.012, 0, 0), matSteel));
  g.add(pulleyF);

  // ───────────── 손잡이(매 프레임 y = 0.40 − 0.12·s) ─────────────
  const handleG = named(new THREE.Group(), 'handleG');
  const bar = mesh(new THREE.BoxGeometry(0.12, 0.014, 0.02), matBody);
  bar.position.set(-0.3, 0, 0.065);
  handleG.add(bar);
  const strap = mesh(new THREE.BoxGeometry(0.008, 0.04, 0.008), matSteel);
  strap.position.set(-0.3, 0.02, 0.065);
  handleG.add(strap);
  g.add(handleG);

  // ───────────── 줄(rope kind, 경로 4점, 매 프레임) ─────────────
  const ropeG = named(new THREE.Group(), 'ropeG');
  const ropeSegs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const seg = mesh(cylGeo('y', 0.004, -0.5, 0.5, 0, 0), matSteel);
    ropeSegs.push(seg);
    ropeG.add(seg);
  }
  setMM(ropeG, {
    kind: 'rope',
    path: [
      { x: 0.22, y: K.CAP_Y, z: 0.065 },
      { x: K.ROPE_TOP.x, y: K.ROPE_TOP.y, z: 0.065 },
      { x: K.ROPE_MID.x, y: K.ROPE_MID.y, z: 0.065 },
      { x: -0.3, y: K.HANDLE_Y, z: 0.065 }
    ],
    radius: 0.004
  });
  g.add(ropeG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tStack = addTip('t_stack', cap, 0.05, 0, 0);
  const tHandle = addTip('t_handle', bar, 0, 0.007, 0.011);
  const tPulley = addTip('t_pulley', pulleyT, 0.02, 0.02, 0.016);
  const tPin = addTip('t_pin', pin, 0.22, 0.378, 0.087);
  const tTower = addTip('t_tower', tower, 0, 0.2, 0.051);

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
    { st: 0, text: '추', target: tStack, k: 0.5, x: 0.42, y: 0.5, z: 0.3 },
    { st: 0, text: '손잡이', target: tHandle, k: 0.5, x: -0.42, y: 0.3, z: 0.3 },
    { st: 0, text: '도르래', target: tPulley, k: 0.5, x: -0.15, y: 0.75, z: 0.3 },
    { st: 1, text: '추', target: tStack, k: 0.5, x: 0.44, y: 0.52, z: 0.3 },
    { st: 1, text: '핀', target: tPin, k: 0.5, x: -0.02, y: 0.42, z: 0.3 },
    { st: 1, text: '기둥', target: tTower, k: 0.5, x: 0.44, y: 0.66, z: 0.3 },
    { st: 2, text: '손잡이', target: tHandle, k: 0.5, x: -0.46, y: 0.34, z: 0.3 },
    { st: 2, text: '줄', target: tRibbon0(), k: 0.5, x: -0.16, y: 0.56, z: 0.3 },
    { st: 2, text: '추', target: tStack, k: 0.5, x: -0.44, y: 0.56, z: 0.3 },
  ];
  function tRibbon0(): THREE.Mesh {
    return addTip('t_ribbon', ropeG, -0.18, 0.5, 0);
  }
  const noLeader = named(new THREE.Group(), 'noLeader199');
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
  let pullV = 0; // 슬라이더 값(0 자동 시연 ~ 100 다 당김)

  const apply = (dt: number): void => {
    tm += dt;
    const s = pullV !== 0 ? pullV / 100 : K.sOf(tm);
    const lift = K.liftOf(s);
    liftG.position.y = lift;
    handleG.position.y = K.HANDLE_Y - lift;
    const cap = K.capY(s);
    const hy = K.handleY(s);
    const pts: Array<[number, number]> = [
      [0.22, cap],
      [K.ROPE_TOP.x, K.ROPE_TOP.y],
      [K.ROPE_MID.x, K.ROPE_MID.y],
      [-0.3, hy + 0.008]
    ];
    for (let i = 0; i < ropeSegs.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.max(0.02, Math.hypot(dx, dy));
      ropeSegs[i]!.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.065);
      ropeSegs[i]!.scale.y = len;
      ropeSegs[i]!.rotation.z = Math.atan2(-dx, dy);
    }
    const path = ropeG.userData.mm.path as Array<{ x: number; y: number; z: number }>;
    for (let i = 0; i < 4; i++) {
      path[i]!.x = pts[i]![0];
      path[i]!.y = pts[i]![1];
      path[i]!.z = 0.065;
    }
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const s = pullV !== 0 ? pullV / 100 : K.sOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '들어올림', value: `${K.liftOf(s).toFixed(2)}칸` });
    out.push({ label: '손잡이', value: `${K.liftOf(s).toFixed(2)}칸 내려감` });
    out.push({ label: '고른 추', value: '위 3칸' });
    out.push({ label: '단계', value: pullV !== 0 ? (s > 0 ? '당기는 중' : '기다림') : K.phaseOf(tm) });
    const principle = [
      '손잡이를 당기면 고른 추가 쏙 올라가요.',
      '핀이 있는 자리 위의 추판만 같이 올라가요.',
      '손을 놓으면 추 무게가 손잡이를 다시 올려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '고른 추 수를 위 3칸으로 고정했어요.' });
    out.push({ label: '메모', value: '래칫·케이블 잠금을 뺐어요.' });
    out.push({ label: '메모', value: '추판을 6장으로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 당기면 고른 추가 쏙 올라가요.', view: { pos: [0, 0.5, 1.5], target: [-0.05, 0.45, 0] } },
      { id: 'stack', label: '추', hint: '핀이 있는 자리 위의 추판만 같이 올라가요.', view: { pos: [0.22, 0.55, 0.7], target: [0.22, 0.42, 0] } },
      { id: 'handle', label: '손잡이', hint: '손을 놓으면 추 무게가 손잡이를 다시 올려요.', view: { pos: [-0.3, 0.55, 0.6], target: [-0.3, 0.38, 0] } }
    ],
    setStage,
    controls: [{ id: 'pull', label: '당김', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '놓음', values: { pull: 0 } },
      { label: '완전히', values: { pull: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull') return;
      pullV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      pullV = 0;
      apply(0);
    },
    isManual: () => pullV !== 0,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.5, 1.5], target: [-0.05, 0.45, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
