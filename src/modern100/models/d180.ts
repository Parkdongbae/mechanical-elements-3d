// 180 턱 넘는 여섯 바퀴 로봇 — 옆모습(x 오른쪽 = 앞). 설계표 180.md · 식 k180.ts. 소리 없음.
// 바퀴 축은 쉼 상대 x를 유지하며 지면을 정확히 따르고, 연결(흔들 팔·바퀴 틀)은 축 사이를
// 잇는 막대(접힐 때 길이가 조금 변함 — 메모 ①)로 그린다. 뒤 바퀴를 따라 몸체가 뜸한다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { merge, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k180';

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

export default function buildD180(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matTire = paint(0x2f2f38, { roughness: 0.6, metalness: 0.05 });

  // ───────────── 고정 부품(노트판 · 턱) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.3, 0.95, 0.18, 0.25, -0.24, 0.24), matBase), 'base');
  const step = named(mesh(boxGeo(0.4, 0.92, 0.25, 0.31, -0.2, 0.2), matSteel), 'step');
  fixedG.add(base, step);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 로봇 묶음(x = 주행 d) ─────────────
  const robotG = named(new THREE.Group(), 'robotG');
  setMM(robotG, { kind: 'lever' });
  g.add(robotG);

  const bodyG = named(new THREE.Group(), 'bodyG'); // 몸체 뜸 dy
  const body = named(mesh(boxGeo(-0.1, 0.1, 0.5, 0.62, -0.05, 0.05), matBody), 'body');
  bodyG.add(body);
  robotG.add(bodyG);

  // ───────────── 연결 막대(좌우 5개씩 — 매 프레임 두 점을 잇는다) ─────────────
  const barGeo = boxGeo(-0.5, 0.5, -0.009, 0.009, -0.007, 0.007);
  const mkBar = (name: string, z: number): THREE.Mesh => {
    const m = named(mesh(barGeo, matSteel), name);
    m.position.z = z;
    robotG.add(m);
    return m;
  };
  const sides = [0.062, -0.062] as const;
  const arms = {
    frontArm: [] as THREE.Mesh[],
    rearStub: [] as THREE.Mesh[],
    midArm: [] as THREE.Mesh[],
    rearArm: [] as THREE.Mesh[],
    tieBar: [] as THREE.Mesh[],
  };
  for (const z of sides) {
    arms.frontArm.push(mkBar('frontArm', z));
    arms.rearStub.push(mkBar('rearStub', z));
    arms.midArm.push(mkBar('midArm', z));
    arms.rearArm.push(mkBar('rearArm', z));
    arms.tieBar.push(mkBar('tieBar', z));
  }
  const setBar = (m: THREE.Mesh, a: [number, number], b: [number, number]): void => {
    m.position.x = (a[0] + b[0]) / 2;
    m.position.y = (a[1] + b[1]) / 2;
    m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    m.scale.x = Math.hypot(b[0] - a[0], b[1] - a[1]);
  };

  // ───────────── 축 핀(돌지 않는 어미 — 좌 바퀴를 잇고 지시선 끝이 여기 붙는다) ─────────────
  const mkAxle = (name: string): THREE.Group => {
    const a = named(new THREE.Group(), name);
    a.add(mesh(cylGeo('z', 0.012, -0.135, 0.135), matSteel));
    robotG.add(a);
    return a;
  };
  const axleF = mkAxle('axleF');
  const axleM = mkAxle('axleM');
  const axleR = mkAxle('axleR');

  // ───────────── 바퀴 여섯(통통: 탐 + 삼개 살 + 두께 돌기) ─────────────
  const mkWheel = (name: string, x: number, z: number): THREE.Group => {
    const w = named(new THREE.Group(), name);
    const spokeGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const b = boxGeo(0.0, 0.062, -0.009, 0.009, -0.024, 0.024);
      b.rotateZ(k * 120 * DEG);
      spokeGeos.push(b);
    }
    w.add(mesh(merge([cylGeo('z', 0.07, -0.0175, 0.0175)]), matTire));
    w.add(mesh(merge(spokeGeos), matSteel));
    w.add(mesh(cylGeo('z', 0.022, -0.025, 0.025), matBody));
    w.position.set(x, K.REST_Y, z);
    setMM(w, { kind: 'wheel', axis: 'z' });
    robotG.add(w);
    return w;
  };
  const wheels: THREE.Group[] = [
    mkWheel('wheelF_L', 0.2, 0.115), mkWheel('wheelF_R', 0.2, -0.115),
    mkWheel('wheelM_L', 0, 0.115), mkWheel('wheelM_R', 0, -0.115),
    mkWheel('wheelR_L', -0.2, 0.115), mkWheel('wheelR_R', -0.2, -0.115),
  ];

  // ───────────── 지시선 끝 표식 ─────────────
  const tAxleF = addTip('t_axleF', axleF, 0, 0, 0.135);
  const tAxleM = addTip('t_axleM', axleM, 0, 0, 0.135);
  const tAxleR = addTip('t_axleR', axleR, 0, 0, 0.135);
  const tRocker = addTip('t_rocker', arms.frontArm[0]!, 0.35, 0, 0);
  const tTie = addTip('t_tie', arms.tieBar[0]!, 0, 0, 0);
  const tBody = addTip('t_body', body, -0.05, 0.62, 0.055);
  const tStep = addTip('t_step', step, 0.45, 0.31, 0.15);

  // ───────────── 이름표(로봇 부품은 로봇과 함께 움직인다, 턱만 고정) ─────────────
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
    { st: 0, text: '앞바퀴', target: tAxleF, k: 0.5, x: 0.42, y: 0.33, z: 0.28 },
    { st: 0, text: '흔들 팔', target: tRocker, k: 0.5, x: -0.18, y: 0.74, z: 0.28 },
    { st: 0, text: '바퀴 틀', target: tTie, k: 0.5, x: -0.42, y: 0.5, z: 0.28 },
    { st: 0, text: '턱', target: tStep, k: 0.5, x: 0.78, y: 0.42, z: 0.2 },
    { st: 1, text: '흔들 팔', target: tRocker, k: 0.5, x: -0.1, y: 0.76, z: 0.28 },
    { st: 1, text: '앞바퀴', target: tAxleF, k: 0.5, x: 0.46, y: 0.42, z: 0.28 },
    { st: 1, text: '몸체', target: tBody, k: 0.5, x: -0.24, y: 0.68, z: 0.28 },
    { st: 2, text: '바퀴 틀', target: tTie, k: 0.5, x: -0.3, y: 0.5, z: 0.28 },
    { st: 2, text: '중간 바퀴', target: tAxleM, k: 0.5, x: 0.18, y: 0.42, z: 0.28 },
    { st: 2, text: '뒤 바퀴', target: tAxleR, k: 0.5, x: -0.34, y: 0.42, z: 0.28 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader180');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const parent = td.text === '턱' ? g : robotG;
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    parent.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let driveV = 0;
  let manual = false;
  const curD = (): number => (manual ? (K.D_MAX * driveV) / 100 : K.driveOf(tm));

  const apply = (): void => {
    const d = curD();
    const p = K.state180(d);
    robotG.position.x = d;
    bodyG.position.y = p.dy;
    // 뒤 바퀴를 따라 몸체가 뜬다. 축은 지면 높이보다 0.002 낮아 접촉 검사가 잡는다.
    axleF.position.set(0.2, p.yF - 0.002, 0);
    axleM.position.set(0, p.yM - 0.002, 0);
    axleR.position.set(-0.2, p.yR - 0.002, 0);
    const F: [number, number] = [0.2, axleF.position.y];
    const M: [number, number] = [0, axleM.position.y];
    const Rr: [number, number] = [-0.2, axleR.position.y];
    const pR: [number, number] = [0.06, 0.55 + p.dy];
    sides.forEach((_, i) => {
      setBar(arms.frontArm[i]!, pR, F);
      setBar(arms.rearStub[i]!, pR, p.pB);
      setBar(arms.midArm[i]!, p.pB, M);
      setBar(arms.rearArm[i]!, p.pB, Rr);
      setBar(arms.tieBar[i]!, M, Rr);
    });
    const spin = -d / K.R;
    for (let i = 0; i < 6; i++) wheels[i]!.rotation.z = spin;
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i]!;
      w.position.y = [p.yF, p.yF, p.yM, p.yM, p.yR, p.yR][i]! - 0.002;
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
    const d = curD();
    const p = K.state180(d);
    const out: MovementNote[] = [];
    out.push({ label: '접촉 바퀴', value: '6개' });
    out.push({ label: '몸체', value: `${p.dy.toFixed(3)}칸` });
    out.push({ label: '흔들 팔 각', value: `${(p.thF / DEG).toFixed(1)}°` });
    out.push({ label: '주행', value: `${d.toFixed(2)}칸` });
    const principle = [
      '바퀴 여섯이 턱을 넘어도 모두 땅에 붙아요.',
      '앞바퀴가 오르면 흔들 팔이 젖혀져요.',
      '바퀴 틀이 젖혀져 중간·뒤 바퀴를 땅에 붙여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '연결 팔이 접힐 때 조금 늘어나고 줄어들게 줄여 그렸어요(실제는 강체 팔이에요).' });
    out.push({ label: '메모', value: '차동 레버를 생략해 몸체를 수평 뜸으로 단순화했어요.' });
    out.push({ label: '메모', value: '바퀴 여섯을 통 통 하나로 줄여 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '바퀴 여섯이 턱을 넘어도 모두 땅에 붙아요.', view: { pos: [0.32, 0.78, 2], target: [0.3, 0.4, 0] } },
      { id: 'arm', label: '흔들 팔', hint: '앞바퀴가 오르면 흔들 팔이 젖혀져요.', view: { pos: [0.43, 0.79, 1.06], target: [0.1, 0.48, 0] } },
      { id: 'bogie', label: '바퀴 틀', hint: '바퀴 틀이 젖혀져 중간·뒤 바퀴를 땅에 붙여요.', view: { pos: [0.08, 0.63, 0.86], target: [-0.09, 0.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'drive', label: '주행', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    // 접사 단계(1·2)에서는 카메라가 로봇(x = d)을 따라간다 — 단계 view 는 로봇이 원점일 때의 구도
    followPoint(): readonly [number, number, number] | null {
      return stage === 0 ? null : [curD(), 0, 0];
    },
    presets: [
      { label: '시작', values: { drive: 0 } },
      { label: '턱 앞', values: { drive: 35 } },
      { label: '올라간 뒤', values: { drive: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'drive') return;
      manual = true;
      driveV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      manual = false;
      driveV = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      if (!manual) tm += dt * speed;
      apply();
    },
    view: { pos: [0.32, 0.78, 2], target: [0.3, 0.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
