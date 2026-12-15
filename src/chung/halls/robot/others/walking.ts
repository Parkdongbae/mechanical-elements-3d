// 전시대 walking-assist(생명기술): 러닝머신 위에서 걷는 실물 크기 사람 인형과 다리에 입는 착용 로봇.
// 걷는 박자에 맞춰 엉덩 관절·무릎 관절 모터가 다리를 밀어 주는 일반 원리를 보인다(특정 제품 아님).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Bag, C, HUMAN, vcMat, humanTorso, humanArm, tag, disposeTree, type Display, focusFit } from './parts';
import { OTHERS, kickerOf } from './data';

const T = OTHERS.walking;
const HIP_Y = HUMAN.hipY;
const BELT_Y = 0.12;
const THIGH = HUMAN.thigh;
const SHIN = HUMAN.shin;
const FREQ = 0.7;

const hipAngle = (p: number): number => 0.34 * Math.cos(p);
const kneeFlex = (p: number): number => 0.1 + 0.95 * Math.pow(Math.max(0, -Math.sin(p)), 1.5);

/** YZ 평면의 둥근 화살표(관절 둘레, a 는 −y 축에서 +z 쪽으로 잰 각) */
function arcArrow(b: Bag, cx: number, cy: number, cz: number, R: number, a0: number, a1: number, hex: number): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = a0 + ((a1 - a0) * i) / 14;
    pts.push(new THREE.Vector3(cx, cy - R * Math.cos(a), cz + R * Math.sin(a)));
  }
  b.tube(pts, 0.011, hex, 16);
  const dirA = Math.sign(a1 - a0);
  const tan = new THREE.Vector3(0, R * Math.sin(a1) * dirA, R * Math.cos(a1) * dirA).normalize();
  const end = pts[pts.length - 1]!;
  const cone = new THREE.ConeGeometry(0.03, 0.07, 10);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  b.geo(cone, hex, new THREE.Matrix4().compose(end.clone().addScaledVector(tan, 0.03), q, new THREE.Vector3(1, 1, 1)));
}

class Leg {
  hip = new THREE.Group();
  knee = new THREE.Group();
  hipArrow: THREE.Mesh;
  kneeArrow: THREE.Mesh;
  constructor(public side: number, mat: THREE.Material) {
    const ox = side * 0.135; // 바깥쪽 착용 막대 위치
    const th = new Bag();
    th.capsule([0, 0, 0], [0, -THIGH, 0.01], 0.076, C.skin, 0.058);
    th.rbox(0.045, 0.36, 0.05, 0.015, ox, -0.21, 0, C.shell); // 허벅지 막대
    th.cyl(0.092, 0.07, 'y', 0, -0.12, 0.003, C.shell2, 20); // 허벅지 띠
    th.cyl(0.075, 0.07, 'y', 0, -0.32, 0.006, C.shell2, 20);
    th.cyl(0.07, 0.07, 'x', ox + side * 0.02, 0, 0, C.accent, 20); // 엉덩 관절 모터
    th.sphere(0.04, ox, -THIGH, 0, C.dark);
    th.cyl(0.062, 0.07, 'x', ox + side * 0.02, -THIGH, 0, C.accent, 20); // 무릎 관절 모터
    this.hip.add(th.mesh(mat)!);
    this.knee.position.set(0, -THIGH, 0.01);
    this.hip.add(this.knee);
    const sh = new Bag();
    sh.capsule([0, 0, 0], [0, -SHIN + 0.04, -0.01], 0.056, C.skin, 0.042);
    sh.rbox(0.04, 0.34, 0.045, 0.015, ox, -0.2, 0, C.shell);
    sh.cyl(0.066, 0.07, 'y', 0, -0.12, 0, C.shell2, 20);
    sh.cyl(0.052, 0.07, 'y', 0, -0.3, 0, C.shell2, 20);
    sh.rbox(0.095, 0.07, 0.25, 0.03, 0, -SHIN + 0.0, 0.06, C.skin2); // 발
    sh.rbox(0.05, 0.04, 0.12, 0.015, ox, -SHIN + 0.0, 0.0, C.shell); // 발 보조판
    this.knee.add(sh.mesh(mat)!);
    const ha = new Bag();
    arcArrow(ha, ox + side * 0.09, 0, 0, 0.14, -1.0, 0.7, 0x35c8ff);
    this.hipArrow = ha.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false)!;
    this.hip.add(this.hipArrow);
    const ka = new Bag();
    arcArrow(ka, ox + side * 0.09, 0, 0, 0.13, 0.9, -0.6, 0x35c8ff);
    this.kneeArrow = ka.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false)!;
    this.kneeArrow.position.y = -THIGH;
    this.hip.add(this.kneeArrow);
  }
}

export class WalkingModel {
  readonly object = new THREE.Group();
  private fig = new THREE.Group();
  private body = new THREE.Group();
  private legs: Leg[] = [];
  private arms: THREE.Group[] = [];
  private beltTex: THREE.CanvasTexture;
  assist = true;
  private phase = 0;
  /** 기준 다리(가까운 쪽, side=+1)의 단계: 0 = 앞으로 올림(엉덩), 1 = 딛고 일어섬(무릎) */
  stage = 0;

  constructor() {
    const g = this.object;
    const mat = vcMat(0.4, 0.1);
    g.add(this.fig);
    this.fig.rotation.y = -Math.PI / 2;
    this.fig.position.y = BELT_Y;

    // 몸통(골반·가슴·머리·팔) — 걸음에 맞춰 위아래로 조금 움직임
    this.fig.add(this.body);
    const b = new Bag();
    humanTorso(b, false);
    b.rbox(0.36, 0.09, 0.3, 0.035, 0, HIP_Y + 0.06, 0, C.shell2); // 허리 벨트
    b.rbox(0.2, 0.26, 0.1, 0.03, 0, HIP_Y + 0.2, -0.17, C.shell); // 제어 상자
    b.rbox(0.07, 0.07, 0.1, 0.02, 0.2, HIP_Y + 0.02, 0, C.accent);
    b.rbox(0.07, 0.07, 0.1, 0.02, -0.2, HIP_Y + 0.02, 0, C.accent);
    b.rbox(0.34, 0.24, 0.07, 0.04, 0, 1.28, 0.125, C.shell2);
    this.body.add(b.mesh(mat)!);
    for (const s of [-1, 1]) {
      const ab = new Bag();
      humanArm(ab, s, 0.3);
      const arm = new THREE.Group();
      arm.position.set(s * HUMAN.shoulderX, HUMAN.shoulderY, 0);
      arm.add(ab.mesh(mat)!);
      this.body.add(arm);
      this.arms.push(arm);
    }
    // 다리 둘
    for (const s of [-1, 1]) {
      const leg = new Leg(s, mat);
      leg.hip.position.set(s * HUMAN.hipX, HIP_Y, 0);
      this.fig.add(leg.hip);
      this.legs.push(leg);
    }

    // 러닝머신: 틀 + 손잡이 / 벨트(줄무늬가 뒤로 흐름)
    const tm = new Bag();
    tm.rbox(2.1, 0.1, 0.9, 0.03, 0, 0.05, 0, C.dark);
    tm.rbox(2.1, 0.05, 0.08, 0.02, 0, 0.1, 0.46, C.shell);
    tm.rbox(2.1, 0.05, 0.08, 0.02, 0, 0.1, -0.46, C.shell);
    tm.cyl(0.07, 0.8, 'z', -1.05, 0.08, 0, C.joint, 14);
    tm.cyl(0.07, 0.8, 'z', 1.05, 0.08, 0, C.joint, 14);
    // 손잡이는 뒤쪽(−z)만: 앞쪽을 비워 몸이 잘 보이게
    tm.cyl(0.025, 1.0, 'y', -0.95, 0.55, -0.5, C.joint, 8);
    tm.cyl(0.025, 1.0, 'y', 0.95, 0.55, -0.5, C.joint, 8);
    tm.cyl(0.022, 1.9, 'x', 0, 1.05, -0.5, C.shell2, 8);
    tm.rbox(0.3, 0.2, 0.5, 0.04, -1.1, 1.05, 0, C.shell); // 앞 화면
    g.add(tm.mesh(mat)!);
    const bc = document.createElement('canvas');
    bc.width = 128;
    bc.height = 32;
    const bg = bc.getContext('2d')!;
    bg.fillStyle = '#2b3138';
    bg.fillRect(0, 0, 128, 32);
    bg.fillStyle = '#4a535e';
    for (let i = 0; i < 8; i++) bg.fillRect(i * 16, 0, 5, 32);
    this.beltTex = new THREE.CanvasTexture(bc);
    this.beltTex.wrapS = THREE.RepeatWrapping;
    this.beltTex.repeat.set(2, 1);
    this.beltTex.colorSpace = THREE.SRGBColorSpace;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.03, 0.72), new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.8 }));
    belt.position.set(0, BELT_Y - 0.015, 0);
    belt.receiveShadow = true;
    g.add(belt);
    this.pose(0);
  }

  setAssist(on: boolean): void {
    this.assist = on;
  }

  private pose(p: number): void {
    let top = 0;
    const st: { a: number; k: number }[] = [];
    this.legs.forEach((leg, i) => {
      const ph = p + (leg.side === 1 ? 0 : Math.PI);
      const a = hipAngle(ph);
      const k = kneeFlex(ph);
      st.push({ a, k });
      leg.hip.rotation.x = -a;
      leg.knee.rotation.x = k;
      top = Math.max(top, THIGH * Math.cos(a) + SHIN * Math.cos(a - k));
      // 화살표: 엉덩 관절은 다리를 앞으로 올리는 때(swing 앞쪽), 무릎은 딛고 일어서는 때
      const swing = Math.sin(ph) < 0 && Math.cos(ph) < 0.55;
      const stand = Math.sin(ph) > 0 && ph % (Math.PI * 2) < Math.PI * 0.62;
      leg.hipArrow.visible = this.assist && swing;
      leg.kneeArrow.visible = this.assist && stand;
      if (leg.side === 1) this.stage = swing ? 0 : 1;
      void i;
    });
    // 골반 높이: 가장 곧게 선 다리가 바닥에 닿게
    const pelvis = top + 0.04;
    this.body.position.y = pelvis - HIP_Y;
    this.legs.forEach((l) => (l.hip.position.y = pelvis));
    // 팔은 반대쪽 다리와 함께 흔들림
    this.arms.forEach((arm, i) => {
      const s = i === 0 ? -1 : 1;
      const opp = st[s === 1 ? 0 : 1]!;
      arm.rotation.x = -opp.a * 1.1;
    });
  }

  update(dt: number): void {
    this.phase += dt * FREQ * Math.PI * 2;
    this.pose(this.phase);
    this.beltTex.offset.x += dt * 0.78 / 0.975;
  }
}

class WalkExp implements Experience {
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private last = '';

  constructor(private m: WalkingModel, private origin: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    x.panel.choices(T.toggle, (i) => {
      this.m.setAssist(i === 1);
      this.last = '';
    }, this.m.assist ? 1 : 0);
    this.card = x.panel.card();
    x.panel.text(T.intro[1]!);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const o = this.origin;
    const mk = (s: string, px: number, py: number, pz: number): void => {
      const sp = tag(s, 0.15);
      sp.position.set(o.x + px, o.y + py, o.z + pz);
      this.tags.add(sp);
    };
    mk(T.tags[1]!, 0.55, 1.2, 0.7);
    mk(T.tags[2]!, 0.55, 0.62, 0.7);
    mk(T.tags[0]!, -0.5, 1.75, 0.5);
    focusFit(x, [o.x - 0.8, o.y + 1.5, o.z + 3.0], [o.x + 0.3, o.y + 0.95, o.z]);
    x.setOrbitLimits(1.6, 7);
    this.last = '';
  }

  update(): void {
    const key = `${this.m.assist}-${this.m.stage}`;
    if (key === this.last) return;
    this.last = key;
    this.card?.set(this.m.assist ? (this.m.stage === 0 ? '↻' : '▲') : '·', T.phaseTitle, this.m.assist ? `${T.phase[this.m.stage]!} ${T.on}` : T.off);
  }

  exit(): void {
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.m.setAssist(true);
  }
}

export function buildWalking(origin: THREE.Vector3): Display {
  const m = new WalkingModel();
  return { object: m.object, experience: new WalkExp(m, origin), update: (dt) => m.update(dt), dispose: () => undefined };
}
