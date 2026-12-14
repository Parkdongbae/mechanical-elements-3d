// 「액추에이터 단면」: 모터 → 감속기(톱니바퀴 한 쌍) → 나사 → 관절이 한 몸에 든 단면 모형. 속을 보이게 앞면을 열어 두었다.
// 동력 흐름: 모터가 돌고(빠르게) → 작은 톱니바퀴(12개)가 큰 톱니바퀴(36개)를 돌려(3분의 1 속도) → 큰 톱니바퀴와 한 몸인 나사가 돌아 → 너트가 직선으로 밀리고 → 연결 막대가 관절 마디를 접는다(곡괭이-미끄럼 기구).
// 이 단면은 이 전시의 모형이다(실제 옵티머스 부품이 아니다). 좌표(조립 그룹): 축 방향 +x, 위 +y, 학생 쪽 +z. 조립은 x 로 -0.65 옮겨 판 가운데에 놓는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { darkMetal, emissive, glass, stainless } from '../../kit/mats';
import { mergeStatic } from '../../kit/merge';
import { FlowDots, glowSprite } from '../../kit/fx';
import { textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { gearGeometry, threadGeometry } from './gears';
import { TEXT } from './data';

const T = TEXT.act;
const Y0 = 0.8;
const ZM = 0.16;
const ZS = -0.24;
const GEAR_X = -0.85;
const R_P = 0.1;
const R_G = 0.3;
const N_P = 12;
const N_G = 36;
const RATIO = N_G / N_P;
const SCREW_X0 = -0.8;
const SCREW_X1 = 1.05;
const LEAD = 0.14;
const HX = 1.1;
const RL = 0.38;
const LK = 0.8;
const HY = Y0 + RL;
const ZJ = ZS + 0.1;
const OX = -0.65;
const STAGES_COLOR = [0xff7a59, 0xffc34a, 0x6fd8ff, 0x7dffb0];

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 너트 위치로 관절 각도(rad)를 구한다 — 곡괭이-미끄럼 기구 */
function jointAngle(xn: number): number {
  let lo = 0;
  let hi = (95 * Math.PI) / 180;
  const nutX = (th: number): number => {
    const px = HX + RL * Math.sin(th);
    const py = HY - RL * Math.cos(th);
    return px - Math.sqrt(Math.max(0, LK * LK - (py - Y0) * (py - Y0)));
  };
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (nutX(m) < xn) lo = m;
    else hi = m;
  }
  return lo;
}
const NUT_MIN = HX - LK;
const NUT_MAX = (() => {
  const th = (88 * Math.PI) / 180;
  return HX + RL * Math.sin(th) - Math.sqrt(LK * LK - (HY - RL * Math.cos(th) - Y0) ** 2);
})();

export class ActuatorStation {
  readonly group = new THREE.Group();
  private asm = new THREE.Group();
  private rotor = new THREE.Group();
  private pinion = new THREE.Group();
  private bigGear = new THREE.Group();
  private screw = new THREE.Group();
  private nut = new THREE.Group();
  private link: THREE.Mesh;
  private shin = new THREE.Group();
  private flow: FlowDots;
  private labels: THREE.Sprite[] = [];
  private labelBase: THREE.Vector2[] = [];
  private marks: THREE.Sprite[] = [];
  private running = false;
  private dir = 1;
  private speed = 0.6;
  private w = 0; // 모터 각속도(rad/s)
  private thM = 0;
  private nutX = (NUT_MIN + NUT_MAX) / 2;
  private hl = -1;
  private atLimit = 0;
  private active = false;
  private idleT = 0;
  onState: (() => void) | null = null;

  constructor() {
    this.group.add(this.asm);
    this.asm.position.set(OX, 0, 0);
    const steel = stainless({ rough: 0.22 });
    const dk = darkMetal({ color: 0x2b3038, rough: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe2ac45, metalness: 0.7, roughness: 0.34, emissive: 0x3a2508, emissiveIntensity: 0.6 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xc8703a, metalness: 0.85, roughness: 0.3 });
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xcfd5dc, metalness: 0.6, roughness: 0.3, clearcoat: 0.5, side: THREE.DoubleSide });
    const red = new THREE.MeshStandardMaterial({ color: 0xd94242, metalness: 0.5, roughness: 0.4 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x3f6fe0, metalness: 0.5, roughness: 0.4 });

    // ── 고정 부분: 바닥판, 뒷벽, 받침대, 연결 틀 ──
    const fixed = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 1.25), dk);
    base.position.set(0.1, Y0 - 0.5, -0.1);
    fixed.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.0, 0.04), dk);
    back.position.set(0.1, Y0 + 0.0, -0.66);
    fixed.add(back);
    for (const bx of [-0.62, 0.95]) {
      const bearing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.16), dk);
      bearing.position.set(bx, Y0 - 0.26, ZS);
      fixed.add(bearing);
    }
    // 모터 받침
    for (const bx of [-0.62, -0.3]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.3), dk);
      mount.position.set(bx, Y0 - 0.3, ZM);
      fixed.add(mount);
    }
    // 안내 막대(너트가 돌지 않게)
    const guide = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.03, 0.05), steel);
    guide.position.set(0.1, Y0 - 0.16, ZS + 0.1);
    fixed.add(guide);
    // 관절 틀(위 마디: 움직이지 않는 쪽)
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, HY - (Y0 - 0.48) + 0.1, 0.06), shell);
    bracket.position.set(HX - 0.04, (HY + (Y0 - 0.48)) / 2 - 0.0, ZJ - 0.08);
    fixed.add(bracket);
    const bracket2 = bracket.clone();
    bracket2.position.z = ZJ + 0.08;
    fixed.add(bracket2);
    // 모터 단면 바깥(절반 껍데기): 뒤쪽 절반만 있어 속이 보인다
    const mshell = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.6, 40, 1, true, Math.PI, Math.PI), shell);
    mshell.rotation.z = Math.PI / 2;
    mshell.position.set(-0.48, Y0, ZM);
    fixed.add(mshell);
    // 단면 가장자리(주황 띠): 잘린 곳을 알려 준다
    const cut = emissive(0xff9b3d, 2.4);
    const cutL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.014, 0.012), cut);
    cutL.position.set(-0.48, Y0 + 0.205, ZM);
    const cutR = cutL.clone();
    cutR.position.y = Y0 - 0.205;
    fixed.add(cutL, cutR);
    // 코일(구리): 고정자 안쪽 12개, 모터 길이만큼
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.042, 0.05), copper);
      coil.position.set(-0.48, Y0 + Math.sin(a) * 0.16, ZM + Math.cos(a) * 0.16);
      coil.rotation.x = -a;
      fixed.add(coil);
    }
    mergeStatic(fixed);
    this.asm.add(fixed);

    // 앞 유리(속을 보이게, 가장자리만 주황 선)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.92), glass(0x9fd0ff, 0.05));
    pane.position.set(0.1, Y0 - 0.02, 0.5);
    this.asm.add(pane);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.014, 0.014), cut);
    frameTop.position.set(0.1, Y0 + 0.44, 0.5);
    const frameBot = frameTop.clone();
    frameBot.position.y = Y0 - 0.48;
    this.asm.add(frameTop, frameBot);

    // ── 모터 회전자(자석 8개, 빨강·파랑 번갈아) ──
    this.rotor.position.set(-0.48, Y0, ZM);
    this.asm.add(this.rotor);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.56, 32), steel);
    core.rotation.z = Math.PI / 2;
    this.rotor.add(core);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.082), i % 2 === 0 ? red : blue);
      mag.position.set(0, Math.sin(a) * 0.105, Math.cos(a) * 0.105);
      mag.rotation.x = -a;
      this.rotor.add(mag);
    }
    // 모터 끝면(왼쪽): 얼굴처럼 보이는 고정자 고리 + 회전자 원판
    const endRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 10, 48), dk);
    endRing.rotation.y = Math.PI / 2;
    endRing.position.set(-0.79, Y0, ZM);
    this.asm.add(endRing);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 18), steel);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(-0.2, 0, 0);
    this.rotor.add(shaft);
    // 작은 톱니바퀴(모터 축에 붙음): 12개
    const pg = new THREE.Mesh(gearGeometry(N_P, R_P, R_P - 0.026, 0.1, 0.025), steel);
    pg.geometry.rotateY(Math.PI / 2);
    this.pinion.add(pg);
    this.pinion.position.set(GEAR_X, Y0, ZM);
    this.asm.add(this.pinion);
    // 큰 톱니바퀴(나사와 한 축): 36개
    const gg = new THREE.Mesh(gearGeometry(N_G, R_G, R_G - 0.026, 0.1, 0.04), gold);
    gg.geometry.rotateY(Math.PI / 2);
    this.bigGear.add(gg);
    // 큰 톱니바퀴 바퀴살(속이 비어 보이게 구멍 6개 → 별 모양 살)
    this.bigGear.position.set(GEAR_X, Y0, ZS);
    this.asm.add(this.bigGear);

    // ── 나사(가운데 축 + 나사산) ──
    this.screw.position.set(0, Y0, ZS);
    this.asm.add(this.screw);
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, SCREW_X1 - SCREW_X0, 24), steel);
    sc.rotation.z = Math.PI / 2;
    sc.position.x = (SCREW_X0 + SCREW_X1) / 2;
    this.screw.add(sc);
    const th = new THREE.Mesh(threadGeometry(SCREW_X1 - SCREW_X0 - 0.1, 0.055, LEAD, 0.014), steel);
    th.position.x = (SCREW_X0 + SCREW_X1) / 2;
    this.screw.add(th);
    // 나사 위 표식(돌아가는 것이 보이게)
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), emissive(0xff6a3d, 3));
    tick.position.set(SCREW_X0 + 0.12, 0.078, 0);
    this.screw.add(tick);
    const tick2 = tick.clone();
    tick2.position.x = SCREW_X1 - 0.12;
    this.screw.add(tick2);

    // ── 너트(나사 위를 직선으로 움직인다) + 연결 막대 + 관절 마디 ──
    this.nut.position.set(this.nutX, Y0, ZS);
    this.asm.add(this.nut);
    const nutBody = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.15, 28), gold);
    nutBody.rotation.z = Math.PI / 2;
    this.nut.add(nutBody);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 28), dk);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = -0.09;
    this.nut.add(flange);
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.09), gold);
    lug.position.set(0, 0, 0.1);
    this.nut.add(lug);
    this.link = new THREE.Mesh(new THREE.BoxGeometry(1, 0.035, 0.035), dk);
    this.asm.add(this.link);
    // 관절 마디(shin): 위로 접힌다. 가는 막대 + 연결 팔
    this.shin.position.set(HX, HY, ZJ);
    this.asm.add(this.shin);
    const shinBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.8, 6, 18), new THREE.MeshPhysicalMaterial({ color: 0xd2d7de, metalness: 0.62, roughness: 0.3, clearcoat: 0.55 }));
    shinBar.rotation.z = Math.PI / 2;
    shinBar.position.set(0.46, 0, 0);
    const crank = new THREE.Mesh(new THREE.BoxGeometry(0.05, RL, 0.035), dk);
    crank.position.set(0, -RL / 2, 0.02);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 24), dk);
    hub.rotation.x = Math.PI / 2;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 14), emissive(0xff9b3d, 2.5));
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0, -RL, 0.02);
    this.shin.add(shinBar, crank, hub, pin);
    // 동력 흐름 점
    const curve = new THREE.CatmullRomCurve3(
      [
        [-0.48, Y0, ZM + 0.12],
        [-0.84, Y0 + 0.08, ZM + 0.12],
        [-0.84, Y0 + 0.14, (ZM + ZS) / 2 + 0.12],
        [-0.84, Y0 + 0.1, ZS + 0.12],
        [0.0, Y0 + 0.11, ZS + 0.12],
        [HX - 0.05, Y0 + 0.11, ZS + 0.12],
        [HX + 0.0, HY - 0.1, ZJ + 0.1],
        [HX + 0.5, HY + 0.1, ZJ + 0.1]
      ].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!))
    );
    this.flow = new FlowDots(curve, { count: 60, color: 0xffb04a, size: 0.035, speed: 0 });
    this.asm.add(this.flow);
    // 이름표와 강조 표시(모터·감속기·나사·관절)
    const anchors: [number, number, number][] = [
      [-0.48, Y0 + 0.5, ZM + 0.1],
      [-0.85, Y0 + 0.62, ZS],
      [0.3, Y0 + 0.4, ZS + 0.1],
      [HX + 0.55, HY + 0.38, ZJ]
    ];
    const css = ['#ff7a59', '#ffc34a', '#6fd8ff', '#7dffb0'];
    anchors.forEach((a, i) => {
      const lab = textSprite(T.stages[i]!, 0.15, { size: 64, weight: 800, color: '#ffffff', glow: css[i]!, bg: 'rgba(6,10,16,0.55)' });
      lab.position.set(a[0], a[1], a[2]);
      this.asm.add(lab);
      this.labels.push(lab);
      this.labelBase.push(new THREE.Vector2(lab.scale.x, lab.scale.y));
      const m = glowSprite(STAGES_COLOR[i]!, 0.9, 0);
      m.position.set(a[0], a[1] - 0.36, a[2]);
      this.asm.add(m);
      this.marks.push(m);
    });
    // 함께 도는(또는 함께 움직이는) 부품끼리 재질별로 합쳐 그리기 호출을 줄인다
    for (const g of [this.rotor, this.screw, this.nut, this.shin]) mergeStatic(g);
    this.apply();
  }

  // ───────── 바깥에서 쓰는 것 ─────────

  setActive(on: boolean): void {
    this.active = on;
    if (!on) {
      this.running = false;
      this.hl = -1;
      // 전시 모드의 오가는 움직임이 한가운데에서 다시 시작하도록
      this.nutX = (NUT_MIN + NUT_MAX) / 2;
      this.idleT = 0;
      this.w = 0;
      this.atLimit = 0;
    }
  }
  setRunning(on: boolean): void {
    this.running = on;
    if (on) this.atLimit = 0;
  }
  isRunning(): boolean {
    return this.running;
  }
  setSpeed(v: number): void {
    this.speed = v;
  }
  flip(): void {
    this.dir = -this.dir;
    this.atLimit = 0;
  }
  highlight(i: number): void {
    this.hl = i;
  }
  /** 읽기값: 모터 rpm, 나사 rpm, 너트 위치(0~1), 관절 각도(°), 끝에 닿았나 */
  readout(): { motorRpm: number; screwRpm: number; nut: number; angle: number; limit: number } {
    const rpm = (this.w * 60) / (Math.PI * 2);
    return { motorRpm: rpm, screwRpm: rpm / RATIO, nut: (this.nutX - NUT_MIN) / (NUT_MAX - NUT_MIN), angle: (jointAngle(this.nutX) * 180) / Math.PI, limit: this.atLimit };
  }
  update(dt: number, t: number): void {
    const target = this.running ? this.dir * this.speed * 22 : 0; // rad/s(모터)
    // 전시 중에는 천천히 오가며 돈다
    let tg = target;
    if (!this.active) {
      // 전시 중: 너트가 가운데에서 천천히 오가도록 모터가 앞뒤로 돈다(나사 한 바퀴 = 너트 LEAD)
      this.idleT += dt;
      tg = ((0.075 * Math.cos(this.idleT * 0.5)) * RATIO * Math.PI * 2) / LEAD;
    }
    this.w += (tg - this.w) * Math.min(1, dt * 3);
    this.thM += this.w * dt;
    // 나사 각도 = 모터 각도 ÷ 감속비(반대 방향). 나사가 1바퀴 돌면 너트가 LEAD 만큼 간다
    const dScrew = (-this.w / RATIO) * dt;
    const dx = (dScrew / (Math.PI * 2)) * LEAD * -1;
    let nx = this.nutX + dx;
    if (nx <= NUT_MIN + 0.005 || nx >= NUT_MAX - 0.005) {
      nx = clamp(nx, NUT_MIN + 0.005, NUT_MAX - 0.005);
      if (this.running && this.active) {
        this.atLimit = nx > (NUT_MIN + NUT_MAX) / 2 ? 1 : -1;
        this.running = false;
        this.onState?.();
        sfx('blip', 0.6);
      }
    }
    this.nutX = nx;
    this.apply();
    // 강조
    for (let i = 0; i < 4; i++) {
      const on = this.hl === i;
      const m = this.marks[i]!.material as THREE.SpriteMaterial;
      m.opacity += ((on ? 0.7 + 0.2 * Math.sin(t * 6) : 0) - m.opacity) * Math.min(1, dt * 8);
      const lab = this.labels[i]!;
      const k = on ? 1.25 : 1;
      lab.scale.set(this.labelBase[i]!.x * k, this.labelBase[i]!.y * k, 1);
    }
    this.flow.speed = (this.w / 22) * 1.6;
    (this.flow.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = Math.min(1, Math.abs(this.w) / 4);
    this.flow.update(dt);
  }

  private apply(): void {
    const aM = this.thM;
    this.rotor.rotation.x = aM;
    this.pinion.rotation.x = aM;
    // 맞물린 톱니: 큰 톱니바퀴는 반대로 돌고(×N_P/N_G), 처음 위상은 톱니 사이로 들어가게
    const phase = Math.PI - Math.PI / N_G;
    const aG = phase - (aM * N_P) / N_G;
    this.bigGear.rotation.x = aG;
    this.screw.rotation.x = aG;
    // 너트(돌지 않고 직선으로)
    this.nut.position.x = this.nutX;
    const th = jointAngle(this.nutX);
    this.shin.rotation.z = th;
    // 연결 막대: 너트의 귀 → 관절 팔 끝
    const p = new THREE.Vector3(HX + RL * Math.sin(th), HY - RL * Math.cos(th), ZJ + 0.02);
    const n = new THREE.Vector3(this.nutX, Y0, ZJ);
    const d = new THREE.Vector3().subVectors(p, n);
    this.link.position.copy(n).addScaledVector(d, 0.5);
    this.link.scale.set(d.length(), 1, 1);
    this.link.rotation.z = Math.atan2(d.y, d.x);
  }

  dispose(): void {
    /* kit.root 아래 것은 키트가 버린다 */
  }
}

export const ACT_RATIO = RATIO;
export const ACT_TEETH: [number, number] = [N_P, N_G];

/** 체험 */
export class ActuatorExp implements Experience {
  private btn: HTMLButtonElement | null = null;
  private meters: { set(k: number, text?: string): void }[] = [];
  private note: HTMLElement | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private msg: HTMLElement | null = null;
  private tick = 0;

  constructor(private st: ActuatorStation, private center: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const p = x.panel;
    const st = this.st;
    st.setActive(true);
    p.text(T.intro);
    this.btn = p.button(T.run, () => this.toggle(), true);
    p.button(T.reverse, () => st.flip());
    p.slider({ label: T.speed, min: 10, max: 100, step: 5, value: 60, format: T.speedFmt, onInput: (v) => st.setSpeed(v / 100) });
    this.msg = p.text('', 'mk-exp-note');
    this.card = p.card();
    this.card.set(`${ACT_RATIO} : 1`, T.gear, T.ratio(ACT_TEETH[0], ACT_TEETH[1]));
    p.text(T.ratioNote(ACT_RATIO), 'mk-exp-small');
    p.text(T.tradeoff, 'mk-exp-small');
    p.choices(T.stages, (i) => {
      st.highlight(i);
      if (this.note) this.note.textContent = T.stageNote[i]!;
    }, 0);
    this.note = p.text(T.stageNote[0]!, 'mk-exp-small');
    st.highlight(0);
    this.meters = [p.meter(T.meters[0]!), p.meter(T.meters[1]!), p.meter(T.meters[2]!), p.meter(T.meters[3]!)];
    p.text(T.link, 'mk-exp-small');
    p.text(T.linkNote, 'mk-exp-small');
    p.text(T.model, 'mk-exp-small');
    st.onState = () => this.refresh();
    x.setOrbitLimits(1.8, 7);
    const c = this.center;
    x.focus({ pos: [c.x - 1.9, c.y + 1.7, c.z + 3.5], target: [c.x + 0.3, c.y + 0.85, c.z - 0.1] }, 1.0);
    this.refresh();
  }

  private toggle(): void {
    const st = this.st;
    st.setRunning(!st.isRunning());
    sfx('blip', 0.6);
    this.refresh();
  }

  private refresh(): void {
    const st = this.st;
    if (this.btn) this.btn.textContent = st.isRunning() ? T.stop : T.run;
    const r = st.readout();
    this.meters[0]?.set(Math.min(1, Math.abs(r.motorRpm) / 210), `${Math.round(Math.abs(r.motorRpm))} rpm`);
    this.meters[1]?.set(Math.min(1, Math.abs(r.screwRpm) / 70), `${Math.round(Math.abs(r.screwRpm))} rpm`);
    this.meters[2]?.set(r.nut, `${Math.round(r.nut * 100)}%`);
    this.meters[3]?.set(r.angle / 90, `${Math.round(r.angle)}°`);
    if (this.msg) this.msg.textContent = r.limit ? T.limit : '';
  }

  update(dt: number): void {
    this.tick += dt;
    if (this.tick > 0.1) {
      this.tick = 0;
      this.refresh();
    }
  }

  exit(): void {
    this.st.onState = null;
    this.st.setActive(false);
    this.btn = null;
    this.meters = [];
  }
}
