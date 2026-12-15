// 전시대 xble-shoulder: 실물 크기 사람 인형이 팔을 들어 일하는 자세. 어깨에 입는 무동력 착용 로봇(링크·스프링·볼 조인트)이
// 팔 무게의 일부를 대신 든다. 팔 각도 슬라이더 ↔ 어깨가 내는 힘 막대(착용 전/후). % 숫자는 쓰지 않는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Bag, C, HUMAN, vcMat, humanTorso, humanArm, springGeometry, aim, tag, disposeTree, type Display, focusFit } from './parts';
import { OTHERS, kickerOf } from './data';

const T = OTHERS.shoulder;
const SH = HUMAN.shoulderY;
const SX = HUMAN.shoulderX;

/** 팔 무게가 어깨를 돌리려는 정도(0~1): 수평일 때 가장 크다 */
export const torqueBefore = (deg: number): number => Math.sin((deg * Math.PI) / 180);
/** 착용 후 어깨 근육이 내는 힘(모양만): 스프링이 일부를 대신 든다 */
export const torqueAfter = (deg: number): number => {
  const s = Math.sin((deg * Math.PI) / 180);
  return Math.max(0, s - 0.52 * Math.pow(s, 1.25));
};

export class ShoulderModel {
  readonly object = new THREE.Group();
  private fig = new THREE.Group();
  private arms: THREE.Group[] = [];
  private springs: THREE.Mesh[] = [];
  private anchors: THREE.Vector3[] = [];
  private bLocal = new THREE.Vector3(0, -0.02, -0.1);
  /** 팔 각도(도). 체험에서 사용자가 정한다 */
  angle = 20;
  manual = false;
  private t = 0;

  constructor() {
    const g = this.object;
    g.add(this.fig);
    this.fig.rotation.y = -Math.PI / 2; // 인형은 서쪽(-x)을 본다
    const mat = vcMat(0.4, 0.1);

    // 몸 + 조끼 + 안전모 + 받침 원판
    const b = new Bag();
    humanTorso(b, true);
    for (const s of [-1, 1]) b.sphere(0.052, s * SX, SH, 0, C.skin2);
    b.rbox(0.34, 0.3, 0.07, 0.04, 0, 1.27, 0.125, C.shell); // 조끼 앞
    b.rbox(0.36, 0.5, 0.08, 0.05, 0, 1.24, -0.135, C.shell); // 등판
    b.rbox(0.46, 0.05, 0.3, 0.02, 0, 1.46, 0, C.shell2); // 어깨끈 판
    b.rbox(0.3, 0.06, 0.26, 0.03, 0, 0.99, 0, C.joint); // 허리띠
    for (const s of [-1, 1]) {
      b.rbox(0.1, 0.17, 0.11, 0.035, s * SX, SH - 0.012, -0.105, C.accent); // 어깨 모듈
      b.sphere(0.036, s * SX, SH, -0.075, C.dark); // 볼 조인트
      b.rbox(0.06, 0.06, 0.07, 0.02, s * SX, 1.04, -0.17, C.joint); // 스프링 아래 고정점
    }
    b.sphere(0.12, 0, SH + 0.265, 0.01, C.warn, 1, 0.82, 1.05, 18); // 안전모
    b.rbox(0.25, 0.012, 0.09, 0.005, 0, SH + 0.215, 0.115, C.warn);
    b.cyl(0.5, 0.03, 'y', 0, 0.015, 0, C.shell2, 40);
    const body = b.mesh(mat)!;
    this.fig.add(body);

    // 팔(어깨 원점, 아래로 늘어짐) + 팔에 붙은 커프·막대
    for (const s of [-1, 1]) {
      const ab = new Bag();
      humanArm(ab, s, 0.28);
      ab.cyl(0.063, 0.1, 'y', s * 0.012, -0.17, 0, C.shell, 20); // 위팔 커프
      ab.cyl(0.066, 0.02, 'y', s * 0.012, -0.12, 0, C.accent, 20);
      ab.link([0, 0.0, -0.08], [0, -0.17, -0.07], 0.014, C.joint); // 링크
      ab.rbox(0.04, 0.05, 0.05, 0.012, s * 0.012, -0.17, -0.06, C.joint);
      const arm = new THREE.Group();
      arm.position.set(s * SX, SH, 0);
      arm.add(ab.mesh(mat)!);
      this.fig.add(arm);
      this.arms.push(arm);
      const sp = new THREE.Mesh(springGeometry(0.02, 0.0045, 9), new THREE.MeshStandardMaterial({ color: C.warn, roughness: 0.3, metalness: 0.55 }));
      sp.castShadow = true;
      this.fig.add(sp);
      this.springs.push(sp);
      this.anchors.push(new THREE.Vector3(s * SX, 1.07, -0.165));
    }

    // 일하는 자리(머리 위 작업물): 기둥 둘 + 판 + 나사
    const rig = new Bag();
    rig.rbox(1.5, 0.1, 1.0, 0.03, -0.35, 2.28, 0, C.shell2);
    rig.rbox(1.5, 0.04, 1.0, 0.02, -0.35, 2.22, 0, C.accent);
    for (const pz of [-0.45, 0.45]) rig.cyl(0.035, 2.3, 'y', 0.62, 1.15, pz, C.joint, 10);
    rig.rbox(0.1, 0.08, 1.0, 0.02, 0.62, 2.27, 0, C.joint);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rig.cyl(0.028, 0.07, 'y', -0.8 + i * 0.3, 2.14, -0.33 + j * 0.33, C.dark, 6);
    g.add(rig.mesh(mat)!);
    this.apply(this.angle);
  }

  /** 팔 각도(도)를 몸에 맞춘다 */
  apply(deg: number): void {
    const a = (deg * Math.PI) / 180;
    this.angle = deg;
    const bw = new THREE.Vector3();
    for (let i = 0; i < 2; i++) {
      const arm = this.arms[i]!;
      arm.rotation.x = -a;
      arm.updateMatrix();
      bw.copy(this.bLocal);
      bw.applyMatrix4(arm.matrix);
      aim(this.springs[i]!, this.anchors[i]!, bw);
    }
  }

  /** 팔 올림·내림 자동 시범(체험 중에는 멈춤) */
  update(dt: number): void {
    this.t += dt;
    if (!this.manual) this.apply(95 + 78 * Math.sin(this.t * 0.55));
  }

  /** 어깨 위치(세계 좌표) */
  shoulderWorld(out: THREE.Vector3): THREE.Vector3 {
    this.object.updateWorldMatrix(true, false);
    return out.set(0, SH, 0).applyMatrix4(this.fig.matrixWorld);
  }
}

class ShoulderExp implements Experience {
  private tags = new THREE.Group();
  private mB: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mA: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private last = -1;

  constructor(private m: ShoulderModel, private origin: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    x.panel.title(T.title, kickerOf(T.area));
    x.panel.text(T.intro[0]!);
    this.card = x.panel.card();
    x.panel.slider({
      label: T.slider,
      min: 0,
      max: 180,
      step: 1,
      value: 0,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: T.angle,
      onInput: (v) => {
        this.m.manual = true;
        this.m.apply(v);
        this.refresh();
      }
    });
    this.mB = x.panel.meter(T.before);
    this.mA = x.panel.meter(T.after);
    x.panel.text(T.intro[1]!);
    x.panel.text(T.principle);
    x.panel.text(T.battery);
    x.panel.text(T.note, 'mk-exp-note');
    this.m.manual = true;
    this.m.apply(0);
    x.kit.root.add(this.tags);
    const o = this.origin;
    const mk = (s: string, px: number, py: number, pz: number): void => {
      const sp = tag(s, 0.15);
      sp.position.set(o.x + px, o.y + py, o.z + pz);
      this.tags.add(sp);
    };
    mk(T.tags[0]!, 0.3, 1.68, 0.5);
    mk(T.tags[1]!, 0.5, 0.95, 0.5);
    mk(T.tags[3]!, -0.5, 2.55, -0.5);
    focusFit(x, [o.x - 3.1, o.y + 1.65, o.z + 3.6], [o.x - 0.1, o.y + 1.35, o.z]);
    x.setOrbitLimits(1.6, 7);
    this.last = -1;
    this.refresh();
  }

  private refresh(): void {
    const a = this.m.angle;
    this.mB?.set(torqueBefore(a));
    this.mA?.set(torqueAfter(a), a > 8 ? T.helps : '');
    const s = a < 12 ? 0 : a < 78 ? 1 : a <= 102 ? 2 : 3;
    if (s !== this.last) {
      this.last = s;
      this.card?.set(`${Math.round(a)}°`, T.stateTitle, T.states[s]!);
    } else {
      const big = this.card?.el.querySelector('strong');
      if (big) big.textContent = `${Math.round(a)}°`;
    }
  }

  update(): void {}

  exit(): void {
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.m.manual = false;
  }
}

export function buildShoulder(origin: THREE.Vector3): Display {
  const m = new ShoulderModel();
  return { object: m.object, experience: new ShoulderExp(m, origin), update: (dt) => m.update(dt), dispose: () => undefined };
}
