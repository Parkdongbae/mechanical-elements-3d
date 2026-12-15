// 전시대 mobed: 경사로 위의 바퀴 이동 플랫폼. 바퀴마다 편심 회전축(반경 100 mm)에 달려 있어 돌리면 높이가 바뀐다.
// 경사로 각도와 바퀴 높이를 맞춰 위에 올린 컵이 쏟아지지 않게 하는 체험(제품이 그렇게 한다는 말이 아니라 원리 체험).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag, C, vcMat, tag, disposeTree, type Display, focusFit } from './parts';
import { OTHERS, kickerOf } from './data';

const T = OTHERS.mobed;
const R_WHEEL = 0.1;
const ECC = 0.1; // 편심 반경 100 mm
const D_AXIS = 0.2; // 바퀴 축 높이(몸통 가운데 아래)
const HINGE = new THREE.Vector3(-1.3, 0.12, 0);
const RAMP_LEN = 2.6;
const PLAT_U = 1.3; // 경사로 위 위치(경사로 좌표)
// 바퀴 자리(몸통 좌표): FL, FR, RL, RR (앞 = +x 오르막 쪽)
const WX = [0.34, 0.34, -0.34, -0.34];
const WZ = [-0.42, 0.42, -0.42, 0.42];

export class MobedModel {
  readonly object = new THREE.Group();
  private ramp = new THREE.Group();
  private plat = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private strut: THREE.Mesh;
  private liquid: THREE.Mesh;
  private puddle: THREE.Mesh;
  private cup: THREE.Mesh;
  /** 램프 각도(도), 바퀴 들림 0~1(0 = 가장 낮음, 1 = 가장 높음) */
  rampDeg = 0;
  lift = [0.5, 0.5, 0.5, 0.5];
  auto = false;
  /** 컵에서 쏟아진 정도 0~1 */
  spill = 0;
  /** 몸통이 수평에서 기운 각도(도) */
  tilt = 0;
  private q = new THREE.Quaternion();
  private qi = new THREE.Quaternion();

  constructor() {
    const g = this.object;
    const mat = vcMat(0.45, 0.1);

    // 경사로(힌지 쪽이 낮고 반대쪽이 들림)
    g.add(this.ramp);
    this.ramp.position.copy(HINGE);
    const rb = new Bag();
    rb.rbox(RAMP_LEN, 0.1, 1.3, 0.03, RAMP_LEN / 2, -0.05, 0, 0xaeb6c0);
    rb.rbox(RAMP_LEN, 0.035, 0.07, 0.012, RAMP_LEN / 2, 0.012, 0.62, C.warn);
    rb.rbox(RAMP_LEN, 0.035, 0.07, 0.012, RAMP_LEN / 2, 0.012, -0.62, C.warn);
    for (let i = 0; i < 10; i++) rb.rbox(0.18, 0.004, 1.1, 0.001, 0.25 + i * 0.23, 0.002, 0, i % 2 ? 0xc3cad3 : 0xb4bcc6);
    this.ramp.add(rb.mesh(mat)!);
    const hb = new Bag();
    hb.rbox(0.3, 0.16, 1.34, 0.03, HINGE.x - 0.05, 0.05, 0, C.shell2);
    hb.cyl(0.05, 1.36, 'z', HINGE.x, HINGE.y - 0.02, 0, C.joint, 14);
    g.add(hb.mesh(mat)!);
    const sb = new Bag();
    for (const sz of [-1, 1]) sb.cyl(0.045, 1, 'y', 0, 0.5, sz * 0.5, C.joint, 12);
    this.strut = sb.mesh(mat)!;
    g.add(this.strut);

    // 몸통(플랫폼) — 경사로 좌표에 놓는다
    this.ramp.add(this.plat);
    const pb = new Bag();
    pb.rbox(0.95, 0.1, 0.62, 0.05, 0, 0, 0, C.shell);
    pb.rbox(0.8, 0.03, 0.5, 0.02, 0, 0.055, 0, C.shell2);
    pb.rbox(0.05, 0.05, 0.4, 0.02, 0.48, 0.0, 0, C.accent); // 앞 센서 띠
    pb.rbox(0.05, 0.04, 0.4, 0.02, -0.48, 0.0, 0, C.dark);
    pb.sphere(0.05, 0.38, 0.085, 0, C.dark, 1, 0.6, 1, 12); // 센서 돔
    for (let i = 0; i < 4; i++) {
      const x = WX[i]!;
      const z = WZ[i]! > 0 ? 1 : -1;
      pb.rbox(0.12, 0.2, 0.05, 0.02, x, -0.1, z * 0.335, C.shell2); // 브래킷
      pb.cyl(0.02, 0.14, 'z', x, -D_AXIS, z * 0.4, C.dark, 10); // 회전축 핀
    }
    this.plat.add(pb.mesh(mat)!);
    for (let i = 0; i < 4; i++) {
      const z = WZ[i]! > 0 ? 1 : -1;
      const wb = new Bag();
      wb.cyl(R_WHEEL, 0.07, 'z', 0, -ECC, 0, C.rubber, 24);
      wb.cyl(R_WHEEL * 0.55, 0.075, 'z', 0, -ECC, 0, C.shell2, 16);
      wb.cyl(0.02, 0.08, 'z', 0, -ECC, 0, C.accent, 8);
      wb.link([0, 0, 0.0], [0, -ECC, 0.0], 0.018, C.dark);
      wb.cyl(0.075, 0.028, 'z', 0, 0, z * 0.06, C.accent, 24); // 편심 원판(바깥쪽)
      wb.cyl(0.02, 0.03, 'z', 0, 0, z * 0.07, C.dark, 10);
      wb.cyl(0.012, 0.03, 'z', 0, 0.045, z * 0.062, C.warn, 8); // 방향 표시
      const m = wb.mesh(mat)!;
      m.position.set(WX[i]!, -D_AXIS, WZ[i]!);
      this.plat.add(m);
      this.wheels.push(m);
    }

    // 컵(몸통 가운데)과 물, 쏟은 자국
    const cb = new Bag();
    cb.geo(new THREE.CylinderGeometry(0.05, 0.036, 0.11, 24, 1, true), 0xf4f6f8, new THREE.Matrix4().makeTranslation(0, 0.11 / 2 + 0.06, 0));
    cb.cyl(0.036, 0.012, 'y', 0, 0.066, 0, 0xf4f6f8, 20);
    cb.torus(0.05, 0.005, 'x', 0, 0.115, 0, 0xf4f6f8, 20);
    this.cup = cb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: THREE.DoubleSide }))!;
    this.plat.add(this.cup);
    this.liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.037, 1, 20), new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.2, metalness: 0.0 }));
    this.liquid.castShadow = false;
    this.plat.add(this.liquid);
    this.puddle = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.003, 24), new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.15 }));
    this.puddle.position.set(0.06, 0.059, 0.04);
    this.plat.add(this.puddle);
    this.layout();
  }

  /** 자동 맞춤: 몸통을 수평으로 두는 바퀴 높이 */
  autoLifts(): number[] {
    const a = (this.rampDeg * Math.PI) / 180;
    const out = [0.5, 0.5, 0.5, 0.5];
    for (let i = 0; i < 4; i++) {
      // cos φ = −α·x / 0.1 (작은 각 근사), 앞바퀴는 올리고 뒷바퀴는 내린다
      const c = THREE.MathUtils.clamp((-Math.tan(a) * WX[i]!) / ECC, -1, 1);
      out[i] = Math.acos(c) / Math.PI;
      // acos(−) = 올림. 부호를 lift 정의(0 낮음 → 1 높음)에 맞춤
      out[i] = Math.acos(c) / Math.PI;
    }
    return out;
  }

  /** 지금 바퀴 높이로 몸통 자세를 푼다(바퀴 바닥이 경사로에 닿도록 최소제곱) */
  private solve(): { h: number; beta: number; gamma: number } {
    // 행 [1, x, −z] · [h, β, γ] = r − cy
    let a00 = 0, a01 = 0, a02 = 0, a11 = 0, a12 = 0, a22 = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < 4; i++) {
      const phi = this.lift[i]! * Math.PI;
      const x = WX[i]! + ECC * Math.sin(phi);
      const z = WZ[i]!;
      const cy = -D_AXIS - ECC * Math.cos(phi);
      const r = R_WHEEL - cy;
      const row = [1, x, -z];
      a00 += row[0]! * row[0]!;
      a01 += row[0]! * row[1]!;
      a02 += row[0]! * row[2]!;
      a11 += row[1]! * row[1]!;
      a12 += row[1]! * row[2]!;
      a22 += row[2]! * row[2]!;
      b0 += row[0]! * r;
      b1 += row[1]! * r;
      b2 += row[2]! * r;
    }
    const m = new THREE.Matrix3().set(a00, a01, a02, a01, a11, a12, a02, a12, a22);
    const inv = m.clone().invert();
    const v = new THREE.Vector3(b0, b1, b2).applyMatrix3(inv);
    return { h: v.x, beta: v.y, gamma: v.z };
  }

  layout(): void {
    const al = (this.rampDeg * Math.PI) / 180;
    this.ramp.rotation.z = al;
    if (this.auto) this.lift = this.autoLifts();
    for (let i = 0; i < 4; i++) this.wheels[i]!.rotation.z = this.lift[i]! * Math.PI * (WZ[i]! > 0 ? 1 : 1);
    const { h, beta, gamma } = this.solve();
    this.plat.position.set(PLAT_U, h, 0);
    this.plat.rotation.set(gamma, 0, beta, 'ZXY');
    // 받침 막대: 들린 쪽 끝 아래
    const lift = HINGE.y + (RAMP_LEN - 0.2) * Math.sin(al) - 0.1;
    this.strut.visible = lift > 0.02;
    this.strut.scale.y = Math.max(0.001, lift);
    this.strut.position.set(HINGE.x + (RAMP_LEN - 0.2) * Math.cos(al), 0, 0);
    // 몸통이 수평에서 기운 각도
    this.q.setFromEuler(new THREE.Euler(0, 0, al, 'XYZ')).multiply(this.plat.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q);
    this.tilt = (Math.acos(THREE.MathUtils.clamp(up.y, -1, 1)) * 180) / Math.PI;
    // 물 표면은 늘 수평
    this.qi.copy(this.q).invert();
    const fill = 0.075 * (1 - this.spill);
    this.liquid.visible = fill > 0.003;
    this.liquid.scale.set(1, Math.max(0.001, fill), 1);
    this.liquid.quaternion.copy(this.qi);
    this.liquid.position.set(0, 0.066 + 0.01 + fill / 2, 0);
    this.puddle.visible = this.spill > 0.04;
    this.puddle.scale.set(0.03 + 0.2 * this.spill, 1, 0.03 + 0.2 * this.spill);
  }

  update(dt: number): void {
    if (this.tilt > 9) this.spill = Math.min(1, this.spill + dt * (this.tilt - 9) * 0.12);
    this.layout();
  }

  refill(): void {
    this.spill = 0;
  }

  get cupState(): number {
    return this.spill > 0.05 ? 2 : this.tilt < 2 ? 0 : 1;
  }
}

class MobedExp implements Experience {
  private tags = new THREE.Group();
  private sliders: ReturnType<ExperienceCtx['panel']['slider']>[] = [];
  private tiltCard: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private cupCard: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private last = '';
  private wasSpill = false;

  constructor(private m: MobedModel, private origin: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const m = this.m;
    x.panel.title(T.title, kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    x.panel.text(T.goal, 'mk-exp-goal');
    x.panel.slider({
      label: T.ramp,
      min: 0,
      max: 15,
      step: 1,
      value: 0,
      ends: [T.rampEnds[0]!, T.rampEnds[1]!],
      format: T.deg,
      onInput: (v) => {
        m.rampDeg = v;
        m.layout();
      }
    });
    x.panel.choices(T.mode, (i) => {
      m.auto = i === 1;
      m.layout();
      this.syncSliders();
    });
    this.tiltCard = x.panel.card();
    this.cupCard = x.panel.card();
    x.panel.button(T.refill, () => {
      m.refill();
      sfx('blip', 0.4);
    });
    this.sliders = T.wheel.map((label, i) =>
      x.panel.slider({
        label,
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(m.lift[i]! * 100),
        ends: [T.wheelEnds[0]!, T.wheelEnds[1]!],
        format: (v) => `${Math.round(v)}%`,
        onInput: (v) => {
          if (m.auto) return;
          m.lift[i] = v / 100;
          m.layout();
        }
      })
    );
    x.panel.text(T.intro[1]!);
    x.panel.text(T.hint);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const o = this.origin;
    const mk = (s: string, px: number, py: number, pz: number): void => {
      const sp = tag(s, 0.15);
      sp.position.set(o.x + px, o.y + py, o.z + pz);
      this.tags.add(sp);
    };
    mk(T.tags[0]!, 0.45, 0.2, 0.62);
    mk(T.tags[2]!, 0.0, 1.0, 0);
    focusFit(x, [o.x - 0.2, o.y + 1.35, o.z + 3.5], [o.x, o.y + 0.42, o.z]);
    x.setOrbitLimits(1.4, 6);
    m.rampDeg = 0;
    m.lift = [0.5, 0.5, 0.5, 0.5];
    m.auto = false;
    m.refill();
    m.layout();
    this.last = '';
  }

  private syncSliders(): void {
    this.sliders.forEach((s, i) => s.set(Math.round(this.m.lift[i]! * 100)));
  }

  update(): void {
    const m = this.m;
    if (m.auto) this.syncSliders();
    const key = `${m.cupState}-${Math.round(m.tilt)}`;
    if (key !== this.last) {
      this.last = key;
      this.tiltCard?.set(`${m.tilt.toFixed(0)}°`, T.tilt, T.tiltText(m.tilt));
      this.cupCard?.set(m.cupState === 2 ? '✕' : m.cupState === 1 ? '≈' : '○', T.cupTitle, T.cup[m.cupState]!);
    }
    const sp = m.spill > 0.05;
    if (sp && !this.wasSpill) sfx('wrong', 0.35);
    this.wasSpill = sp;
  }

  exit(): void {
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.m.rampDeg = 0;
    this.m.auto = false;
    this.m.lift = [0.5, 0.5, 0.5, 0.5];
    this.m.refill();
    this.m.layout();
  }
}

export function buildMobed(origin: THREE.Vector3): Display {
  const m = new MobedModel();
  return { object: m.object, experience: new MobedExp(m, origin), update: (dt) => m.update(dt), dispose: () => undefined };
}
