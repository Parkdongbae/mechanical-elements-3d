// 자동차 구동방식 — 일반 하이브리드(HEV, 병렬식 앞바퀴 굴림): 엔진 — 모터 — 변속기가 한 줄로 앞바퀴를 굴린다.
// 전지는 작고(뒷자리 아래) 충전구가 없다 — 달리면서 엔진과 회생 제동으로만 채운다.
// 미션: 구동축(차동기어 + 앞 반축) → 차축(뒤 토션빔). 완성하면 아래 상황 표대로 네 상황이 되풀이된다.

import * as THREE from 'three';
import { HybridCar, LEAD, type Situation } from './drivetrainHybrid';

export class DrivetrainHEV extends HybridCar {
  readonly id = 'hev';
  protected readonly facts = { drive: '하이브리드(병렬식, 앞바퀴 굴림)', engine: '바퀴 굴리기 + 충전', plug: '불가능(주유만)' };
  protected readonly situations: Situation[] = [
    { name: '출발 — 모터만', dur: 4, engine: false, motor: 'drive', flows: { motor: 1 }, speed: 1.5, ramp: 2, charge: 0.45 },
    { name: '가속 — 엔진 + 모터', dur: 4, engine: true, motor: 'drive', flows: { motor: 1, fuel: 1 }, speed: 4.4, ramp: 2.5, charge: 0.3 },
    { name: '정속 — 엔진 + 충전', dur: 4, engine: true, motor: 'generate', flows: { motor: -1, fuel: 1 }, speed: 3.6, ramp: 1, charge: 0.5 },
    { name: '감속 — 회생 제동', dur: 4, engine: false, motor: 'generate', flows: { motor: -1 }, speed: 0, ramp: 4, charge: 0.6 }
  ];

  constructor() {
    super();
    this.answerParts = [this.parallelDriveShaft(), this.rearAxle()];
    this.buildSlots(0.32);

    this.addHybridBody(LEAD + 4.3);
    const { inverterPort, fuelTo } = this.addParallelDrive();
    const battery = this.buildBattery({ halfW: 0.2, z0: 0.12, z1: 0.38, y0: 0.05, y1: 0.165, rows: 2, hangerZs: [0.17, 0.34], gauge: { x: 0, z: 0.325, w: 0.2 } });
    this.addRailCable(battery, inverterPort, new THREE.Vector3(0.11, 0.187, 0.175));
    this.addPart(battery, LEAD + 2.1);
    const cap = this.addFuel(0.28, fuelTo, LEAD + 2.1);
    this.addHybridWheels(LEAD + 2.8);

    this.addParallelLabels();
    this.addTag('전지', '#7fa8e0', new THREE.Vector3(-0.14, 0.17, 0.33), new THREE.Vector3(-0.75, 0.75, 0.15));
    this.addTag('연료통', '#6fd3da', new THREE.Vector3(-0.1, 0.24, 0.9), new THREE.Vector3(-0.45, 0.75, 1.05), 0.55);
    this.addTag('주유구', '#6fd3da', cap, new THREE.Vector3(1.1, 0.72, 1.0), 0.48);
    this.finishSetup();
    this.reset();
  }
}
