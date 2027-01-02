// 자동차 구동방식 — 하이브리드 세 대(HEV·PHEV·EREV) 공용 기계.
// 조립 흐름(등장·정답 설치·복원·이름표)은 EvCarBase 그대로이고, 여기서는
//  (1) 완성 뒤 「달리는 상황」이 차례로 바뀌는 것 — 상황 표(Situation[]) 하나가 엔진·모터·전기 방향·바퀴 빠르기를 모두 정한다
//  (2) 세 차가 함께 쓰는 배치(전지·고전압 선·연료통·주유구·충전구, 엔진—모터—변속기 묶음)
// 를 맡는다. 세 차의 다른 점은 DrivetrainHEV/PHEV/EREV.ts 의 사양과 상황 표에만 있다.

import * as THREE from 'three';
import { type MachineDisplayItem, type MachineSim } from './types';
import { buildEvBatteryPack, EvAnswerPart, EvCarBase, HV_ORANGE } from './drivetrainEvParts';
import { barBetween, buildDiffWithHalfShafts, buildFFTransaxle, buildInline4Engine, buildStrutCorner, buildTorsionBeamAxle, CAR, MeshBatch } from './drivetrainParts';
import {
  ActivityGlow,
  buildCable,
  buildChargeGauge,
  buildChargeInlet,
  buildChargePost,
  buildEngineExtras,
  buildFuelSystem,
  buildHybridInverter,
  buildInlineMotor,
  buildJunctionBox,
  type EngineExtras,
  FlowLine,
  FUEL_COLOR
} from './drivetrainHevParts';
import { darkSteel } from '../models/materials';
import { makeCalloutLine } from './stlShared';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export const FRONT = v(0, CAR.axleY, CAR.frontZ);
export const REAR = v(0, CAR.axleY, CAR.rearZ);
/** 부품 등장: 프레임이 먼저 깔린 뒤 이 시간부터 0.7초 간격(기존 전기차와 같은 규칙) */
export const LEAD = 0.6;

// ─────────────────────────── 상황 표 ───────────────────────────

/** 에너지가 흐르는 길. 값 +1 = 이름 차례대로, -1 = 거꾸로 */
export type FlowId =
  | 'motor' // 전지 → 모터
  | 'generator' // 발전기 → 전지
  | 'charge' // 충전구 → 전지
  | 'fuel'; // 연료통 → 엔진

export interface Situation {
  name: string;
  /** 이어지는 시간(s) */
  dur: number;
  engine: boolean;
  /** 바퀴와 이어진 모터의 노릇 */
  motor: 'drive' | 'generate' | 'off';
  flows: Partial<Record<FlowId, 1 | -1>>;
  /** 이 상황이 끝날 때의 바퀴 빠르기(rad/s)와 거기까지 걸리는 시간(s) */
  speed: number;
  ramp: number;
  /** 이 상황이 끝날 때 전지에 남은 전기(0~1) */
  charge: number;
}

const FLOW_TEXT: Record<Exclude<FlowId, 'fuel'>, [string, string]> = {
  motor: ['전지', '모터'],
  generator: ['발전기', '전지'],
  charge: ['충전구', '전지']
};

const TINT_DRIVE = 0x2fd06c; // 모터가 바퀴를 굴림
const TINT_GENERATE = 0x2f95ff; // 모터·발전기가 전기를 만듦
const TINT_ENGINE = 0xff5a26;

export interface HybridBattery {
  halfW: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
  rows: number;
  hangerZs: number[];
  gauge: { x: number; z: number; w: number };
}

export abstract class HybridCar extends EvCarBase {
  readonly stepCount = 2;
  protected abstract readonly situations: Situation[];
  protected abstract readonly facts: { drive: string; engine: string; plug: string };

  private flows: { id: FlowId; line: FlowLine }[] = [];
  private engineGlow: ActivityGlow | null = null;
  private motorGlow: ActivityGlow | null = null;
  private generatorGlow: ActivityGlow | null = null;
  private extras: EngineExtras | null = null;
  private gauge: { group: THREE.Group; set(soc: number): void } | null = null;
  private chargePost: THREE.Group | null = null;
  private time = 0;
  private crank = 0;
  private omega = 0;

  // ── 완성 뒤 움직임 ──

  /** 한 바퀴 되풀이되는 시간에서 지금 상황과 그 안에서 지난 시간 */
  private now(): { s: Situation; prev: Situation; t: number } {
    const list = this.situations;
    let t = this.time % list.reduce((a, s) => a + s.dur, 0);
    let i = 0;
    while (i < list.length - 1 && t >= list[i]!.dur) t -= list[i++]!.dur;
    return { s: list[i]!, prev: list[(i + list.length - 1) % list.length]!, t };
  }

  createSim(): MachineSim {
    return {
      update: (dt) => this.advance(dt),
      getDisplay: () => this.display()
    };
  }

  private advance(dt: number): void {
    if (!this.spinning) return;
    this.time += dt;
    const { s, prev, t } = this.now();
    this.omega = THREE.MathUtils.lerp(prev.speed, s.speed, Math.min(1, t / s.ramp));
    this.theta += this.omega * dt;
    this.setAxleAngle(this.answerParts[0]!, -this.theta);
    for (const w of this.wheelPivots) if (w.front) w.pivot.setRotationFromAxisAngle(X_AXIS, this.theta * w.sign);

    if (s.engine) this.crank += 9 * dt;
    this.extras?.set(this.crank, s.engine);
    this.engineGlow?.update(dt, s.engine, TINT_ENGINE);
    this.motorGlow?.update(dt, s.motor !== 'off', s.motor === 'generate' ? TINT_GENERATE : TINT_DRIVE);
    this.generatorGlow?.update(dt, s.flows.generator !== undefined, TINT_GENERATE);
    for (const f of this.flows) f.line.update(dt, s.flows[f.id] ?? 0);
    if (this.chargePost) this.chargePost.visible = s.flows.charge !== undefined;
    this.gauge?.set(THREE.MathUtils.lerp(prev.charge, s.charge, t / s.dur));
  }

  private display(): MachineDisplayItem[] {
    const s = this.spinning ? this.now().s : null;
    const flow = s
      ? (Object.keys(FLOW_TEXT) as (keyof typeof FLOW_TEXT)[])
          .filter((id) => s.flows[id] !== undefined)
          .map((id) => (s.flows[id] === 1 ? FLOW_TEXT[id] : [...FLOW_TEXT[id]].reverse()).join(' → '))
          .join(', ')
      : '';
    return [
      { label: '지금', value: s ? s.name : '정지', tone: 'red' },
      { label: '전기 흐름', value: flow || '없음', tone: 'blue' },
      { label: '구동 방식', value: this.facts.drive },
      { label: '엔진', value: this.facts.engine },
      { label: '외부 충전', value: this.facts.plug }
    ];
  }

  override installStep(step: number, model: THREE.Group): void {
    super.installStep(step, model);
    if (this.spinning) this.time = 0;
  }

  override reset(): void {
    super.reset();
    this.time = 0;
    this.crank = 0;
    this.omega = 0;
    this.extras?.set(0, false);
    for (const g of [this.engineGlow, this.motorGlow, this.generatorGlow]) g?.clear();
    for (const f of this.flows) f.line.update(0, 0);
    if (this.chargePost) this.chargePost.visible = false;
    this.gauge?.set(this.situations[this.situations.length - 1]!.charge);
  }

  /** 반투명 차체·흐름 점은 그림자를 드리우지 않는다 */
  protected override enableShadows(): void {
    super.enableShadows();
    this.root.traverse((o) => {
      if (o.userData.noAO) o.castShadow = false;
    });
  }

  // ── 세 차가 함께 쓰는 구성 ──

  protected rearAxle(): EvAnswerPart {
    return new EvAnswerPart(REAR.clone(), REAR.clone(), () => buildTorsionBeamAxle());
  }

  /** 프레임 + 앞 스트럿 + 차체 셸 */
  protected addHybridBody(shellDelay: number): void {
    this.addBody(0, shellDelay);
    const struts = new THREE.Group();
    struts.add(buildStrutCorner(-1, CAR.frontZ), buildStrutCorner(1, CAR.frontZ));
    this.root.add(struts);
    this.addIntro(struts, 0);
  }

  protected addHybridWheels(delay: number): void {
    this.addWheels([
      { side: -1, front: true, delay, sign: -1, marker: true },
      { side: 1, front: true, delay: delay + 0.3, sign: -1, marker: true },
      { side: -1, front: false, delay: delay + 0.6, sign: -1, marker: false },
      { side: 1, front: false, delay: delay + 0.9, sign: -1, marker: false }
    ]);
  }

  protected addPart(obj: THREE.Object3D, delay: number): void {
    this.root.add(obj);
    this.addIntro(obj, delay);
  }

  /** 엔진(움직이는 덤 포함)을 놓는다. scale 로 통째로 줄일 수 있다 */
  protected addEngine(size: { length: number; width: number; height: number; mountX?: number }, center: THREE.Vector3, scale: number, delay: number): void {
    const holder = new THREE.Group();
    const inner = new THREE.Group();
    const engine = buildInline4Engine(size);
    this.engineGlow = new ActivityGlow([engine], 0.16);
    this.extras = buildEngineExtras(size.length, size.height);
    inner.add(engine, this.extras.group);
    inner.position.copy(center);
    inner.scale.setScalar(scale);
    holder.add(inner);
    this.addPart(holder, delay);
  }

  protected setMotorParts(objs: THREE.Object3D[]): void {
    this.motorGlow = new ActivityGlow(objs, 0.24);
  }

  protected setGeneratorParts(objs: THREE.Object3D[]): void {
    this.generatorGlow = new ActivityGlow(objs, 0.24);
  }

  protected buildBattery(b: HybridBattery): THREE.Group {
    const g = new THREE.Group();
    g.add(buildEvBatteryPack({ halfW: b.halfW, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1, cols: 2, rows: b.rows, hanger: { x: CAR.railX + 0.012, y: CAR.railY - 0.02, zs: b.hangerZs } }, []));
    this.gauge = buildChargeGauge(v(b.gauge.x, b.y1 + 0.014, b.gauge.z), b.gauge.w);
    g.add(this.gauge.group);
    return g;
  }

  /** 선 하나: 눈에 보이는 선 + 그 위를 흐르는 화살 점. 선은 into 에, 점은 root 에 단다 */
  protected addLine(id: FlowId, into: THREE.Object3D, pts: THREE.Vector3[], clips: THREE.Vector3[] = []): void {
    const fuel = id === 'fuel';
    into.add(buildCable(pts, fuel ? FUEL_COLOR : HV_ORANGE, fuel ? 0.009 : 0.014, clips));
    this.addFlow(id, pts);
  }

  protected addFlow(id: FlowId, pts: THREE.Vector3[]): void {
    const fuel = id === 'fuel';
    const line = new FlowLine(pts, fuel ? 0x59e0e8 : 0xffd21a, fuel ? 0.72 : 1);
    this.root.add(line.mesh);
    this.flows.push({ id, line });
  }

  /** 연료통·주유구 + 왼쪽 레일 위를 지나 엔진(to)까지 가는 연료관 */
  protected addFuel(halfW: number, to: THREE.Vector3[], delay: number): THREE.Vector3 {
    const cap = v(0.772, 0.5, 0.965);
    const { group, out } = buildFuelSystem(halfW, cap);
    const rail = (z: number): THREE.Vector3 => v(-0.52, 0.327, z);
    this.addLine('fuel', group, [out, v(out.x - 0.06, 0.2, out.z - 0.05), v(-0.44, 0.31, 0.67), rail(0.56), rail(0.3), rail(0), rail(-0.24), ...to], [rail(0.42), rail(0.12), rail(-0.18)]);
    this.addPart(group, delay);
    return cap;
  }

  /** 오른쪽 뒤 충전구 → 전지 위 접속 상자. 충전하는 동안만 차 밖 충전기가 나타난다 */
  protected addCharging(battery: THREE.Group, box: THREE.Vector3): THREE.Vector3 {
    const at = v(0.782, 0.47, 0.37);
    const inlet = buildChargeInlet(at);
    const jb = buildJunctionBox(box, 'x');
    battery.add(inlet.group, jb.group);
    this.addLine('charge', battery, [inlet.back, v(0.68, 0.465, 0.365), v(0.56, 0.4, 0.345), v(0.45, 0.35, 0.3), v(jb.socket.x + 0.07, box.y + 0.1, box.z + 0.03), v(jb.socket.x + 0.04, box.y + 0.01, box.z), jb.socket]);
    const post = buildChargePost(at);
    post.group.visible = false;
    this.chargePost = post.group;
    this.root.add(post.group);
    this.addFlow('charge', post.pts);
    return at;
  }

  // ── 엔진 — 모터 — 변속기가 한 줄인 병렬식(HEV·PHEV) ──

  /** 앞바퀴를 굴리는 한 줄: 엔진 | 모터 | 변속기·차동기어 */
  protected addParallelDrive(): { inverterPort: THREE.Vector3; fuelTo: THREE.Vector3[] } {
    const E = PARALLEL.engine;
    this.addEngine({ length: E.length, width: E.width, height: E.height, mountX: 0.07 }, E.center, 1, LEAD);

    const motor = new THREE.Group();
    const body = buildInlineMotor(-0.036, PARALLEL.shift - 0.029, CRANK_Y, E.center.z, 0.122);
    const inv = buildHybridInverter(v(0.1, 0.512, -0.575), 0.24, 0.075, 0.2, { x: 0.033, w: 0.085, y: CRANK_Y + 0.116, z: E.center.z });
    motor.add(body, inv.group);
    this.setMotorParts([body, inv.group]);
    this.addPart(motor, LEAD + 0.7);

    // 변속기·차동기어 하우징: 모터가 끼어든 만큼 오른쪽으로 민다. 오른쪽 레일에 받침
    const trans = new THREE.Group();
    const ta = buildFFTransaxle(CRANK_Y, E.center.z, CAR.frontZ);
    ta.position.x = PARALLEL.shift;
    trans.add(ta);
    const b = new MeshBatch();
    b.add(darkSteel({ color: 0x3d434a }), barBetween(v(0.35, CAR.railY + 0.02, -0.5), v(0.515, CAR.railY + 0.02, -0.5), 0.016, 0.075, 0.005));
    b.flush(trans);
    this.addPart(trans, LEAD + 1.4);

    return { inverterPort: inv.port, fuelTo: [v(-0.5, 0.36, -0.34), v(-0.4, 0.43, -0.4), v(-0.35, 0.428, -0.455)] };
  }

  protected parallelDriveShaft(): EvAnswerPart {
    return new EvAnswerPart(FRONT.clone(), FRONT.clone(), () => {
      const g = buildDiffWithHalfShafts(CAR.frontZ, 0.04 + PARALLEL.shift, false);
      g.position.copy(FRONT).negate();
      const outer = new THREE.Group();
      outer.add(g);
      return outer;
    });
  }

  /** 인버터 단자 → 오른쪽 레일 위 → 전지 접속 상자. 점 차례는 전지 → 모터 */
  protected addRailCable(battery: THREE.Group, port: THREE.Vector3, box: THREE.Vector3): void {
    const jb = buildJunctionBox(box, 'x');
    battery.add(jb.group);
    const rail = (z: number): THREE.Vector3 => v(0.522, 0.331, z);
    const leave = box.z - 0.06;
    const pts = [
      jb.socket,
      v(jb.socket.x + 0.05, box.y + 0.005, box.z),
      v(0.42, 0.3, box.z - 0.03),
      rail(leave - 0.05),
      rail((leave - 0.3) / 2),
      rail(-0.27),
      v(0.44, 0.4, -0.35),
      v(port.x + 0.06, port.y - 0.01, port.z + 0.07),
      v(port.x, port.y, port.z + 0.04),
      port
    ];
    this.addLine('motor', battery, pts, [rail(leave - 0.08), rail(-0.24)]);
  }

  protected addEndLabels(): void {
    this.addLabel('앞 FRONT', '#7fd1ff', v(0.72, 0.02, -1.35));
    this.addLabel('뒤 REAR', '#ffd479', v(0.1, 0.0, 1.5), 0.6, 0.24);
  }

  /** 지시선 달린 이름표 — 카메라에 가까운 것은 w 를 줄여 부품을 가리지 않게 */
  protected addTag(text: string, color: string, part: THREE.Vector3, at: THREE.Vector3, w = 0.68): void {
    this.addLabel(text, color, at, w, w * 0.4);
    this.root.add(makeCalloutLine(part, at, color));
  }

  protected addParallelLabels(): void {
    this.addEndLabels();
    this.addTag('엔진', '#7fd1ff', v(-0.22, 0.5, -0.57), v(-0.55, 0.78, -0.75));
    this.addTag('모터', '#8ee08e', v(0.033, CRANK_Y + 0.1, -0.47), v(0.03, 0.78, -0.7));
    this.addTag('변속기', '#ffb37a', v(0.3, 0.38, -0.52), v(0.55, 0.74, -0.7));
  }
}

const PARALLEL = {
  /** 모터 두께만큼 변속기를 오른쪽으로 민 거리 */
  shift: 0.13,
  engine: { length: 0.38, width: 0.48, height: 0.375, center: v(-0.22, 0.3475, -0.57) }
} as const;
const CRANK_Y = PARALLEL.engine.center.y - PARALLEL.engine.height / 2 + 0.12 * (PARALLEL.engine.height / 0.38);
