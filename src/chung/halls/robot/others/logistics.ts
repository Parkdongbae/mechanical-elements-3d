// 전시대 logistics-robot: 실물 크기 물류 로봇(바퀴 달린 몸체 + 돌아가는 탑 + 늘어나는 팔 + 흡착 판).
// 상자 더미에서 상자를 집어 컨베이어에 올린다. 공기 빼기 세기와 상자 무게에 따라 붙거나 떨어진다(압력 화살표).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag, C, vcMat, arrowGeos, tag, disposeTree, sampleKeys, type Display, type Key, focusFit } from './parts';
import { OTHERS, kickerOf } from './data';

const T = OTHERS.logistics;

// 모양 치수(m) — 모델 좌표(원점 = 로봇 몸체 가운데, 바닥 y = 0)
const PALLET_X = -2.92;
const STACK_FACE = -2.45; // 더미 앞면(로봇 쪽) x
const CONV_X0 = 2.05;
const CONV_X1 = 5.15;
const BELT_Y = 0.8;
const H1 = 0.94; // 더미 맨 위 앞 상자 가운데 높이
const H2 = 0.96; // 컨베이어 시작 위 상자 가운데 높이
const E1 = 0.9; // 더미에서 팔 늘림
const E2 = 1.16; // 컨베이어에서 팔 늘림
const PLATE_FACE = 1.55; // 팔 끝(e = 0) 판 앞면 x(탑 좌표)
const T_LOOP = 11;
const T_GRIP = 2.3;
const T_CHECK = 2.75;
const T_RELEASE = 7.9;
const BELT_V = 0.7;

interface BoxKind {
  w: number;
  dx: number;
  dy: number;
  dz: number;
  color: number;
}
const KINDS: BoxKind[] = [
  { w: 0.25, dx: 0.4, dy: 0.28, dz: 0.34, color: 0xdcb985 },
  { w: 0.55, dx: 0.46, dy: 0.32, dz: 0.4, color: 0xc99a62 },
  { w: 0.9, dx: 0.5, dy: 0.34, dz: 0.46, color: 0xa87440 }
];

// [ψ(탑 돌림), e(팔 늘림), h(상자 높이), s(공기 빼기 0~1)]
const OK: Key[] = [
  { t: 0, v: [Math.PI, 0.05, H1, 0] },
  { t: 1.4, v: [Math.PI, E1, H1, 0] },
  { t: T_GRIP, v: [Math.PI, E1, H1, 1] },
  { t: 3.2, v: [Math.PI, E1, H1 + 0.26, 1] },
  { t: 4.3, v: [Math.PI, 0.1, H1 + 0.26, 1] },
  { t: 5.9, v: [0, 0.1, H1 + 0.26, 1] },
  { t: 7.1, v: [0, E2, H2, 1] },
  { t: T_RELEASE, v: [0, E2, H2, 0] },
  { t: 8.9, v: [0, 0.1, H2 + 0.12, 0] },
  { t: 10.4, v: [Math.PI, 0.05, H1, 0] },
  { t: T_LOOP, v: [Math.PI, 0.05, H1, 0] }
];
const FAIL: Key[] = [
  ...OK.filter((k) => k.t < T_CHECK),
  { t: T_CHECK, v: sampleKeys(OK, T_CHECK) },
  { t: 4.4, v: [Math.PI, 0.5, H1 + 0.02, 0] },
  { t: 6.0, v: [Math.PI, 0.05, H1, 0] },
  { t: T_LOOP, v: [Math.PI, 0.05, H1, 0] }
];

export class LogisticsModel {
  readonly object = new THREE.Group();
  readonly turret = new THREE.Group();
  private carriage = new THREE.Group();
  private seg2: THREE.Mesh;
  private plateGroup = new THREE.Group();
  private box: THREE.Mesh;
  private boxMat: THREE.MeshStandardMaterial;
  private beltTex: THREE.CanvasTexture;
  private arrowShaft: THREE.InstancedMesh;
  private arrowHead: THREE.InstancedMesh;

  /** 공기 빼기 세기 0~1(사용자) */
  level = 0.72;
  kind = 1;
  /** 지금 붙드는 힘 0~1 */
  hold = 0;
  state: 'idle' | 'lift' | 'drop' | 'release' = 'idle';
  private t = 0;
  private dropped = false;
  private checked = false;
  private fall = new THREE.Vector3();
  private fv = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private sc = new THREE.Vector3();

  constructor() {
    const g = this.object;
    const mat = vcMat(0.34, 0.16);

    // ── 바닥 몸체(고정): 둥근 외장 + 바퀴 4 + 센서 띠 ──
    const base = new Bag();
    base.rbox(1.34, 0.4, 1.06, 0.1, 0, 0.3, 0, C.shell);
    base.rbox(1.38, 0.1, 1.1, 0.04, 0, 0.14, 0, C.dark);
    base.rbox(0.5, 0.06, 0.04, 0.02, 0.69, 0.33, 0.54, C.accent);
    base.rbox(0.5, 0.06, 0.04, 0.02, 0.69, 0.33, -0.54, C.accent);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        base.cyl(0.15, 0.2, 'z', sx * 0.46, 0.15, sz * 0.6, C.rubber, 20);
        base.cyl(0.075, 0.22, 'z', sx * 0.46, 0.15, sz * 0.6, C.shell2, 12);
      }
    base.cyl(0.42, 0.06, 'y', 0, 0.52, 0, C.joint, 32);
    g.add(base.mesh(mat)!);

    // ── 탑(돌아감): 턴테이블 + 기둥 + 뒤 무게추 ──
    g.add(this.turret);
    const tw = new Bag();
    tw.cyl(0.4, 0.08, 'y', 0, 0.59, 0, C.shell2, 32);
    tw.rbox(0.3, 1.62, 0.5, 0.06, -0.16, 1.4, 0, C.shell);
    tw.rbox(0.26, 0.5, 0.5, 0.06, -0.33, 0.9, 0, C.shell2);
    tw.rbox(0.05, 1.5, 0.08, 0.02, 0.0, 1.38, 0.2, C.joint);
    tw.rbox(0.05, 1.5, 0.08, 0.02, 0.0, 1.38, -0.2, C.joint);
    tw.rbox(0.34, 0.12, 0.54, 0.05, -0.16, 2.26, 0, C.accent);
    this.turret.add(tw.mesh(mat)!);

    // 캐리지 + 첫 마디(높이 h 에 따라 오르내림, 원점 = 상자 가운데 높이)
    this.turret.add(this.carriage);
    const cg = new Bag();
    cg.rbox(0.3, 0.46, 0.5, 0.06, 0.14, 0, 0, C.shell);
    cg.rbox(1.2, 0.2, 0.26, 0.05, 0.75, 0.22, 0, C.shell);
    cg.rbox(1.2, 0.04, 0.2, 0.02, 0.75, 0.115, 0, C.accent);
    this.carriage.add(cg.mesh(mat)!);
    const s2 = new Bag();
    s2.rbox(1.2, 0.17, 0.22, 0.04, 0.75, 0.22, 0, C.shell2);
    this.seg2 = s2.mesh(mat)!;
    this.carriage.add(this.seg2);

    // 셋째 마디 + 손목 + 흡착 판 + 호스(팔 끝, e 만큼 늘어남)
    const s3 = new Bag();
    s3.rbox(1.2, 0.14, 0.18, 0.04, 0.75, 0.22, 0, C.shell);
    s3.rbox(0.12, 0.3, 0.14, 0.04, 1.4, 0.15, 0, C.joint);
    s3.rbox(0.07, 0.42, 0.56, 0.05, 1.48, 0.0, 0, C.shell2);
    s3.rbox(0.04, 0.4, 0.54, 0.03, 1.53, 0.0, 0, C.rubber);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) s3.cyl(0.024, 0.02, 'x', 1.552, -0.12 + i * 0.12, -0.2 + j * 0.133, 0x06080a, 12);
    s3.sphere(0.04, 1.4, 0.3, 0, C.accent);
    s3.tube([new THREE.Vector3(1.46, 0.1, 0.17), new THREE.Vector3(1.3, 0.3, 0.24), new THREE.Vector3(0.9, 0.4, 0.28), new THREE.Vector3(0.4, 0.38, 0.2)], 0.022, 0x1c2a3a);
    this.plateGroup.add(s3.mesh(mat)!);
    this.carriage.add(this.plateGroup);

    // ── 상자 더미(팔레트 + 상자 층층, 집을 자리 하나 비움) ──
    const pal = new Bag();
    pal.rbox(1.05, 0.14, 1.25, 0.02, PALLET_X, 0.07, 0, 0x6b4f33);
    for (let ly = 0; ly < 3; ly++)
      for (let ix = 0; ix < 2; ix++)
        for (let iz = 0; iz < 3; iz++) {
          if (ly === 2 && ix === 1 && iz === 1) continue;
          const bx = PALLET_X + (ix - 0.5) * 0.48;
          const bz = (iz - 1) * 0.42;
          const by = 0.14 + 0.16 + ly * 0.321;
          pal.rbox(0.46, 0.32, 0.4, 0.015, bx, by, bz, ly % 2 ? 0xc99a62 : 0xd2a46e);
          pal.box(0.465, 0.02, 0.05, bx, by + 0.155, bz, 0xeadfc8);
        }
    g.add(pal.mesh(vcMat(0.8, 0))!);

    // 집는 상자(하나)
    this.boxMat = new THREE.MeshStandardMaterial({ color: 0xc99a62, roughness: 0.8, metalness: 0 });
    this.box = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.06), this.boxMat);
    this.box.castShadow = true;
    g.add(this.box);

    // ── 컨베이어: 틀 + 다리 + 롤러 + 후드 / 벨트(줄무늬 흐름) ──
    const cv = new Bag();
    const len = CONV_X1 - CONV_X0;
    const cx = (CONV_X0 + CONV_X1) / 2;
    cv.rbox(len, 0.08, 0.1, 0.02, cx, BELT_Y - 0.1, 0.4, C.shell2);
    cv.rbox(len, 0.08, 0.1, 0.02, cx, BELT_Y - 0.1, -0.4, C.shell2);
    cv.rbox(len, 0.14, 0.04, 0.01, cx, BELT_Y + 0.04, 0.46, C.shell);
    cv.rbox(len, 0.14, 0.04, 0.01, cx, BELT_Y + 0.04, -0.46, C.shell);
    for (let i = 0; i <= 3; i++) for (const sz of [-1, 1]) cv.cyl(0.035, BELT_Y - 0.14, 'y', CONV_X0 + 0.15 + (i * (len - 0.3)) / 3, (BELT_Y - 0.14) / 2, sz * 0.4, C.joint, 10);
    cv.cyl(0.07, 0.86, 'z', CONV_X0, BELT_Y - 0.06, 0, C.joint, 14);
    cv.cyl(0.07, 0.86, 'z', CONV_X1, BELT_Y - 0.06, 0, C.joint, 14);
    cv.rbox(0.9, 0.08, 1.04, 0.03, CONV_X1 - 0.35, BELT_Y + 0.56, 0, C.shell);
    cv.rbox(0.9, 0.5, 0.06, 0.02, CONV_X1 - 0.35, BELT_Y + 0.3, 0.5, C.shell);
    cv.rbox(0.9, 0.5, 0.06, 0.02, CONV_X1 - 0.35, BELT_Y + 0.3, -0.5, C.shell);
    cv.rbox(0.06, 0.5, 1.04, 0.02, CONV_X1 + 0.08, BELT_Y + 0.3, 0, C.shell2);
    cv.rbox(0.9, 0.04, 1.06, 0.02, CONV_X1 - 0.35, BELT_Y + 0.6, 0, C.accent);
    g.add(cv.mesh(mat)!);

    const bc = document.createElement('canvas');
    bc.width = 128;
    bc.height = 32;
    const bg = bc.getContext('2d')!;
    bg.fillStyle = '#2b3138';
    bg.fillRect(0, 0, 128, 32);
    bg.fillStyle = '#4a535e';
    for (let i = 0; i < 8; i++) bg.fillRect(i * 16, 0, 6, 32);
    this.beltTex = new THREE.CanvasTexture(bc);
    this.beltTex.wrapS = THREE.RepeatWrapping;
    this.beltTex.repeat.set(len / 0.9, 1);
    this.beltTex.colorSpace = THREE.SRGBColorSpace;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.82), new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.75 }));
    belt.position.set(cx, BELT_Y - 0.02, 0);
    belt.receiveShadow = true;
    g.add(belt);

    // ── 압력 화살표 ──
    const ar = arrowGeos(0.012);
    const am = new THREE.MeshBasicMaterial({ color: 0x1f8cff, toneMapped: false });
    this.arrowShaft = new THREE.InstancedMesh(ar.shaft, am, 8);
    this.arrowHead = new THREE.InstancedMesh(ar.head, am, 8);
    this.arrowShaft.frustumCulled = this.arrowHead.frustumCulled = false;
    this.arrowShaft.visible = this.arrowHead.visible = false;
    this.plateGroup.add(this.arrowShaft, this.arrowHead);
    this.setBox(1);
    this.update(0);
  }

  setBox(i: number): void {
    this.kind = i;
    const k = KINDS[i]!;
    this.boxMat.color.setHex(k.color);
    this.box.scale.set(k.dx, k.dy, k.dz);
    this.restart();
  }

  restart(): void {
    this.t = 0;
    this.dropped = false;
    this.checked = false;
    this.state = 'idle';
  }

  get weight(): number {
    return KINDS[this.kind]!.w;
  }

  get time(): number {
    return this.t;
  }

  /** 판 가운데의 세계 좌표(이름표용) */
  plateWorld(out: THREE.Vector3): THREE.Vector3 {
    this.plateGroup.updateWorldMatrix(true, false);
    return out.set(PLATE_FACE, 0, 0).applyMatrix4(this.plateGroup.matrixWorld);
  }

  /** 팔 끝에 붙은 상자 가운데(모델 좌표) */
  private attached(psi: number, e: number, h: number, out: THREE.Vector3): THREE.Vector3 {
    const k = KINDS[this.kind]!;
    const lx = PLATE_FACE + e + k.dx / 2 - 0.01;
    return out.set(lx * Math.cos(psi), h, -lx * Math.sin(psi));
  }

  update(dt: number): void {
    this.t += dt;
    if (this.t >= T_LOOP) this.restart();
    const t = this.t;
    const k = KINDS[this.kind]!;
    if (!this.checked && t >= T_CHECK) {
      this.checked = true;
      if (this.level < k.w) {
        this.dropped = true;
        const [psi, e, h] = sampleKeys(OK, T_CHECK) as [number, number, number];
        this.attached(psi, e, h, this.fall);
        this.fv.set(1.3, 0, 0);
        sfx('wrong', 0.35);
      }
    }
    const [psi, e, h, s] = sampleKeys(this.dropped ? FAIL : OK, t) as [number, number, number, number];
    this.turret.rotation.y = psi;
    this.carriage.position.y = h;
    this.seg2.position.x = 0.5 * e;
    this.plateGroup.position.x = e;
    this.hold = s * this.level;

    // 상자
    const b = this.box;
    b.rotation.set(0, 0, 0);
    if (t < T_GRIP) {
      b.position.set(STACK_FACE - k.dx / 2, H1, 0);
    } else if (this.dropped && t >= T_CHECK) {
      this.fv.y -= 9.8 * dt;
      this.fall.addScaledVector(this.fv, dt);
      const rest = k.dy / 2;
      if (this.fall.y < rest) {
        this.fall.y = rest;
        this.fv.y = 0;
        this.fv.x = 0;
      }
      if (this.fall.y <= rest) this.fv.x = 0;
      b.position.copy(this.fall);
      b.rotation.z = Math.min(0.3, (this.fall.y - rest) * 0.4) * -1;
    } else if (t < T_RELEASE) {
      this.attached(psi, e, h, b.position);
    } else {
      const x0 = PLATE_FACE + E2 + k.dx / 2 - 0.01;
      const x = x0 + BELT_V * (t - T_RELEASE);
      b.position.set(x, BELT_Y + k.dy / 2, 0);
      b.visible = x < CONV_X1 - 0.2;
    }
    if (t < T_RELEASE || this.dropped) b.visible = true;

    // 상태 글
    if (this.dropped && t >= T_CHECK) this.state = 'drop';
    else if (t >= T_GRIP && t < T_RELEASE - 0.7) this.state = 'lift';
    else if (t >= T_RELEASE - 0.7 && t < T_RELEASE + 0.9) this.state = 'release';
    else this.state = 'idle';

    this.layArrows(s, k);
    this.beltTex.offset.x -= (dt * BELT_V) / 0.9;
  }

  /** 압력 화살표: 판 뒤 4개는 상자 쪽으로, 상자 건너편 4개는 판 쪽으로. 길이는 붙드는 힘에 따라 */
  private layArrows(s: number, k: BoxKind): void {
    const amt = this.dropped && this.t >= T_CHECK ? 0 : s * this.level;
    const vis = amt > 0.04;
    this.arrowShaft.visible = this.arrowHead.visible = vis;
    if (!vis) return;
    const L = 0.1 + 0.2 * amt;
    const shaft = Math.max(0.01, L - 0.072);
    let n = 0;
    const ys = [-0.12, 0.12];
    const zs = [-0.2, 0.2];
    for (const side of [1, -1]) {
      for (const yy of ys)
        for (const zz of zs) {
          const dirX = side; // +1: 판 뒤에서 상자 쪽(+x), -1: 상자 건너편에서 판 쪽(-x)
          const startX = side === 1 ? 1.42 - L : PLATE_FACE + k.dx + 0.0 + L + 0.02;
          this.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -dirX * Math.PI / 2);
          this.p.set(startX, yy, zz);
          this.sc.set(1, shaft, 1);
          this.m4.compose(this.p, this.q, this.sc);
          this.arrowShaft.setMatrixAt(n, this.m4);
          this.p.set(startX + dirX * shaft, yy, zz);
          this.sc.set(1, 1, 1);
          this.m4.compose(this.p, this.q, this.sc);
          this.arrowHead.setMatrixAt(n, this.m4);
          n++;
        }
    }
    this.arrowShaft.instanceMatrix.needsUpdate = true;
    this.arrowHead.instanceMatrix.needsUpdate = true;
  }
}

class LogisticsExp implements Experience {
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private mHold: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mW: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private plateTag: THREE.Sprite | null = null;
  private last = '';
  private tmp = new THREE.Vector3();

  constructor(private m: LogisticsModel, private origin: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    x.panel.choices(T.boxes, (i) => this.m.setBox(i), this.m.kind);
    this.card = x.panel.card();
    x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.m.level * 100),
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => (v < 5 ? '거의 안 뺌' : v < 35 ? '약하게' : v < 70 ? '중간' : v > 95 ? '끝까지' : '세게'),
      onInput: (v) => (this.m.level = v / 100)
    });
    this.mHold = x.panel.meter(T.meterHold);
    this.mW = x.panel.meter(T.meterWeight);
    x.panel.text(T.intro[1]!);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const o = this.origin;
    const mk = (s: string, px: number, py: number, pz: number): THREE.Sprite => {
      const sp = tag(s, 0.18);
      sp.position.set(o.x + px, o.y + py, o.z + pz);
      this.tags.add(sp);
      return sp;
    };
    mk(T.tags[3]!, PALLET_X, 1.65, 0);
    mk(T.tags[2]!, 3.5, 1.9, 0);
    this.plateTag = mk(T.tags[0]!, 0, 2, 0);
    focusFit(x, [o.x - 2.2, o.y + 3.7, o.z + 7.2], [o.x + 1.5, o.y + 0.9, o.z - 0.5]);
    x.setOrbitLimits(3, 13);
    this.m.restart();
    this.last = '';
  }

  update(): void {
    const m = this.m;
    this.mHold?.set(m.hold);
    this.mW?.set(m.weight);
    if (this.plateTag) {
      m.plateWorld(this.tmp);
      this.plateTag.position.set(this.tmp.x, this.tmp.y + 0.55, this.tmp.z);
    }
    if (m.state !== this.last) {
      this.last = m.state;
      const s = T.states[m.state];
      this.card?.set(m.state === 'drop' ? '✕' : m.state === 'lift' ? '●' : m.state === 'release' ? '○' : '…', T.stateTitle, m.state === 'drop' ? `${s} ${T.tryAgain}` : s);
    }
  }

  exit(): void {
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.m.level = 0.72;
    this.m.setBox(1);
  }
}

export function buildLogistics(origin: THREE.Vector3): Display {
  const model = new LogisticsModel();
  return {
    object: model.object,
    experience: new LogisticsExp(model, origin),
    update: (dt) => model.update(dt),
    dispose: () => undefined
  };
}
