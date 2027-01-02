// 자동차 구동방식 — 플러그인 하이브리드(PHEV): 구동 계통은 HEV 와 같고(엔진 — 모터 — 변속기 → 앞바퀴),
// 전지가 훨씬 크고 충전구가 있어 충전한 전기로 먼저 달린다. 충전구와 주유구가 둘 다 있다.
// 미션: 구동축 → 차축. 완성하면 충전 → 전기로 달리기 → 엔진 + 모터 → 감속이 되풀이된다.

import * as THREE from 'three';
import { HybridCar, LEAD, type Situation } from './drivetrainHybrid';

export class DrivetrainPHEV extends HybridCar {
  readonly id = 'phev';
  protected readonly facts = { drive: '엔진 + 모터(앞바퀴 굴림)', engine: '바퀴 굴리기 + 충전', plug: '가능(주유도 함께)' };
  protected readonly situations: Situation[] = [
    { name: '충전 — 멈춘 차', dur: 4, engine: false, motor: 'off', flows: { charge: 1 }, speed: 0, ramp: 0.5, charge: 1 },
    { name: '전기로 달리기 — 모터만', dur: 7, engine: false, motor: 'drive', flows: { motor: 1 }, speed: 3, ramp: 2.5, charge: 0.3 },
    { name: '전지가 줄면 엔진 + 모터', dur: 4, engine: true, motor: 'drive', flows: { motor: 1, fuel: 1 }, speed: 4.4, ramp: 2, charge: 0.2 },
    { name: '감속 — 회생 제동', dur: 4, engine: false, motor: 'generate', flows: { motor: -1 }, speed: 0, ramp: 4, charge: 0.3 }
  ];

  constructor() {
    super();
    this.answerParts = [this.parallelDriveShaft(), this.rearAxle()];
    this.buildSlots(0.32);

    this.addHybridBody(LEAD + 4.3);
    const { inverterPort, fuelTo } = this.addParallelDrive();
    const battery = this.buildBattery({ halfW: 0.34, z0: -0.16, z1: 0.3, y0: 0.035, y1: 0.168, rows: 3, hangerZs: [-0.08, 0.2], gauge: { x: -0.08, z: -0.07, w: 0.26 } });
    this.addRailCable(battery, inverterPort, new THREE.Vector3(0.2, 0.19, -0.07));
    const inlet = this.addCharging(battery, new THREE.Vector3(0.2, 0.19, 0.16));
    this.addPart(battery, LEAD + 2.1);
    const cap = this.addFuel(0.28, fuelTo, LEAD + 2.1);
    this.addHybridWheels(LEAD + 2.8);

    this.addParallelLabels();
    this.addTag('전지', '#7fa8e0', new THREE.Vector3(-0.1, 0.17, 0.08), new THREE.Vector3(-0.75, 0.75, 0.15));
    this.addTag('충전구', '#ffab5e', inlet, new THREE.Vector3(1.1, 0.85, 0.37), 0.52);
    this.addTag('연료통', '#6fd3da', new THREE.Vector3(-0.1, 0.24, 0.9), new THREE.Vector3(-0.45, 0.75, 1.05), 0.55);
    this.addTag('주유구', '#6fd3da', cap, new THREE.Vector3(1.1, 0.72, 1.0), 0.48);
    this.finishSetup();
    this.reset();
  }
}
