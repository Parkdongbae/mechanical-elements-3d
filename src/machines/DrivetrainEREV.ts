// 자동차 구동방식 — 주행거리 연장형 전기차(EREV): 바퀴는 모터만 굴린다.
// 작은 엔진은 발전기와 한 몸으로 프레임 가로 막대 위에 따로 얹혀 있고, 엔진·발전기에서 바퀴로 가는 축은 없다
// — 이어진 것은 발전기 → 전지의 주황 전선뿐이다. 구동 모터·감속기·차동기어는 싱글 모터 전기차와 같은 부품.
// 미션: 구동축(모터에서 앞바퀴로 가는 반축) → 차축. 완성하면 충전 → 전기로 달리기 → 엔진이 발전 → 감속이 되풀이된다.

import * as THREE from 'three';
import { buildEvHalfShaftPair, EvAnswerPart, HV_ORANGE, placeEvDifferential, placeEvMotorUnit } from './drivetrainEvParts';
import { CAR, MeshBatch, rbox } from './drivetrainParts';
import { buildCradle, buildInlineMotor, buildJunctionBox } from './drivetrainHevParts';
import { FRONT, HybridCar, LEAD, type Situation } from './drivetrainHybrid';
import { plastic } from '../models/materials';

// 구동 모터 유닛 치수 — DrivetrainEVSingle 과 같은 설계 좌표·축척
const UNIT_SCALE = 0.6;
const CASE_X0 = -0.3;
const CASE_X1 = -0.1;
const DIFF_OUT_L = -0.36;
const DIFF_OUT_R = 0.26;
const RAIL_BOTTOM = (CAR.railY - 0.036 - CAR.axleY) / UNIT_SCALE;
const RAIL_X = (CAR.railX - 0.02) / UNIT_SCALE;

// 발전용 작은 엔진: HEV 엔진을 통째로 줄인 것. 바닥이 프레임 가로 막대보다 위에 있다
const ENGINE = { length: 0.38, width: 0.44, height: 0.375 };
const ENGINE_SCALE = 0.68;
const ENGINE_AT = new THREE.Vector3(-0.29, 0.435, -0.53);
const CRANK_Y = ENGINE_AT.y + (-ENGINE.height / 2 + 0.12 * (ENGINE.height / 0.38)) * ENGINE_SCALE;
const GEN = { x0: ENGINE_AT.x + 0.126, x1: ENGINE_AT.x + 0.256, r: 0.078 };

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export class DrivetrainEREV extends HybridCar {
  readonly id = 'erev';
  protected readonly facts = { drive: '주행거리 연장형(모터만 구동)', engine: '발전 전용', plug: '가능(주유도 함께)' };
  protected readonly situations: Situation[] = [
    { name: '충전 — 멈춘 차', dur: 4, engine: false, motor: 'off', flows: { charge: 1 }, speed: 0, ramp: 0.5, charge: 1 },
    { name: '전기로 달리기 — 엔진 멈춤', dur: 5, engine: false, motor: 'drive', flows: { motor: 1 }, speed: 3.4, ramp: 2.5, charge: 0.3 },
    { name: '엔진은 발전, 바퀴는 모터', dur: 6, engine: true, motor: 'drive', flows: { generator: 1, motor: 1, fuel: 1 }, speed: 3.4, ramp: 1, charge: 0.5 },
    { name: '감속 — 회생 제동', dur: 4, engine: false, motor: 'generate', flows: { motor: -1 }, speed: 0, ramp: 4, charge: 0.6 }
  ];

  constructor() {
    super();
    this.answerParts = [
      new EvAnswerPart(FRONT.clone(), FRONT.clone(), () => buildEvHalfShaftPair(DIFF_OUT_L * UNIT_SCALE, DIFF_OUT_R * UNIT_SCALE)),
      this.rearAxle()
    ];
    this.buildSlots(0.32);
    this.addHybridBody(LEAD + 5.0);

    // 구동 모터 + 감속기 + 차동기어(앞 차축)
    const unit = placeEvMotorUnit(FRONT, UNIT_SCALE, {
      motorY: 0.14,
      motorZ: -0.4,
      motorR: 0.18,
      motorX0: CASE_X1,
      motorX1: 0.4,
      caseX0: CASE_X0,
      caseX1: CASE_X1,
      mounts: { leftX: -RAIL_X, rightX: RAIL_X, y: RAIL_BOTTOM },
      portOffsets: [0.07]
    });
    this.setMotorParts([unit.group]); // 빛나는 것은 모터 유닛만(차동기어는 제 색 그대로)
    unit.group.add(placeEvDifferential(FRONT, UNIT_SCALE, { caseX0: CASE_X0, outLeftX: DIFF_OUT_L, outRightX: DIFF_OUT_R, r: 0.2 }));
    this.addPart(unit.group, LEAD);

    // 발전용 엔진과 발전기 — 프레임 가로 막대 위에 따로 얹힌다
    this.addEngine(ENGINE, ENGINE_AT, ENGINE_SCALE, LEAD + 0.7);
    const gen = new THREE.Group();
    const genBody = buildInlineMotor(GEN.x0, GEN.x1, CRANK_Y, ENGINE_AT.z, GEN.r);
    const genX = (GEN.x0 + GEN.x1) / 2;
    const b = new MeshBatch();
    b.add(plastic(0x22262b, { roughness: 0.5 }), rbox(0.07, 0.04, 0.07, 0.007).translate(genX, CRANK_Y + GEN.r + 0.012, ENGINE_AT.z));
    b.add(plastic(HV_ORANGE, { roughness: 0.65 }), new THREE.CylinderGeometry(0.019, 0.019, 0.028, 20).rotateX(Math.PI / 2).translate(genX, CRANK_Y + GEN.r + 0.014, ENGINE_AT.z + 0.045));
    b.flush(genBody);
    this.setGeneratorParts([genBody]);
    gen.add(genBody, buildCradle(ENGINE_AT.z, 0.105, [
      { x: ENGINE_AT.x - 0.07, y: CRANK_Y + 0.005, dz: 0.068 },
      { x: genX, y: CRANK_Y - 0.02, dz: GEN.r - 0.008 }
    ]));
    this.addPart(gen, LEAD + 1.4);

    // 바닥의 큰 전지와 주황 선 세 갈래(모터 / 발전기 / 충전구)
    const battery = this.buildBattery({ halfW: 0.42, z0: -0.34, z1: 0.27, y0: 0.022, y1: 0.168, rows: 4, hangerZs: [-0.24, -0.04, 0.18], gauge: { x: -0.12, z: -0.07, w: 0.3 } });
    const mBox = buildJunctionBox(v(0.16, 0.19, -0.22), '-z');
    const gBox = buildJunctionBox(v(-0.1, 0.19, -0.22), '-z');
    battery.add(mBox.group, gBox.group);
    const port = unit.hvPorts[0]!.pos;
    this.addLine('motor', battery, [mBox.socket, v(0.16, 0.195, -0.31), v(0.165, 0.3, -0.38), v(0.165, 0.385, -0.48), v(0.155, 0.39, -0.62), v(port.x, port.y + 0.005, port.z + 0.05), port]);
    const gTop = v(genX, CRANK_Y + GEN.r + 0.014, ENGINE_AT.z + 0.056);
    this.addLine('generator', battery, [gTop, v(genX, gTop.y, gTop.z + 0.04), v(-0.1, 0.36, -0.37), v(-0.1, 0.22, -0.335), v(-0.1, 0.192, -0.3), gBox.socket]);
    const inlet = this.addCharging(battery, v(0.28, 0.19, 0.16));
    this.addPart(battery, LEAD + 2.1);

    const cap = this.addFuel(0.24, [v(-0.5, 0.36, -0.34), v(-0.41, 0.45, -0.4), v(-0.375, 0.487, -0.455)], LEAD + 2.8);
    this.addHybridWheels(LEAD + 3.5);

    this.addEndLabels();
    this.addTag('엔진(발전용)', '#7fd1ff', v(-0.29, 0.56, -0.53), v(-0.55, 0.78, -0.75), 0.85);
    this.addTag('발전기', '#7fb6ff', v(genX, CRANK_Y + 0.07, ENGINE_AT.z), v(0.05, 0.78, -0.7));
    this.addTag('구동 모터', '#8ee08e', v(0.14, 0.28, -0.89), v(0.6, 0.72, -0.8));
    this.addTag('전지', '#7fa8e0', v(-0.1, 0.17, 0.08), v(-0.75, 0.75, 0.15));
    this.addTag('충전구', '#ffab5e', inlet, v(1.1, 0.85, 0.37), 0.52);
    this.addTag('주유구', '#6fd3da', cap, v(1.1, 0.72, 1.0), 0.48);
    this.finishSetup();
    this.reset();
  }
}
