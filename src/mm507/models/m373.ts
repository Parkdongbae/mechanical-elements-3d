// 373 로버츠의 마찰 실험 장치 — 짐 실은 수레를 큰 바퀴 테 위에 얹고 연결 막대→줄→나선 용수철 감개로 붙들어 둔다.
// 큰 바퀴가 빨라졌다 느려졌다 해도 바늘은 늘 50° — 굴림 마찰은 빠르기가 아니라 짐 무게에만 비례(설계표 docs/mm507-sheets/373.md).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, Rope, arcPoints, displayStand, leaderTo, openBeltPath, planar, pulley, rod, rotArrow, shaftZ, tag } from '../kit';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const C: [number, number] = [-0.25, 1.3]; // 큰 바퀴·작은 풀리 축
const DRIVER: [number, number] = [-1.7, 2.7]; // 구동 풀리 축
const K_DRV = 1.35398; // 구동 풀리 = θ·0.306/0.226(벨트 피치 반지름 비)
const K_WGN = -6.66667; // 수레바퀴 = −θ·0.80/0.12
const RB = 0.306; // 벨트 중심 반지름(작은 풀리 쪽, 림 0.30 + 두께 절반 0.006)
const ZB = 0.22; // 벨트 면 z
const WX = [-0.52725, 0.02725]; // 수레바퀴 축 x 둘
const WY = 2.17933; // 수레바퀴 축 높이(둘 같은 선상)
const RING: [number, number] = [0.14, 2.36]; // 수레 고리 = 연결 막대 시작
const CORD_P: [number, number] = [0.95, 2.366]; // 줄 시작 = 막대 끝 고리
const DRUM: [number, number] = [1.1, 2.31]; // 감개·지시판 중심

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z축 둘레 원기둥(모따기) */
const zRod = (r: number, z0: number, z1: number, mat: THREE.Material, c = 0, segs = 24): THREE.Mesh => {
  const geo = lathe(rodProfile(r, z0, z1, c, c), segs);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
};

/** 상자 하나를 지정 자리에 */
const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, name?: string): THREE.Mesh => {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (name !== undefined) m.name = name;
  return m;
};

export default function buildM373(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const woodF = wood(0x7a5a3a); // 받침 틀·기둥
  const woodB = wood(0x9a7448); // 수레·축 받이

  // ── 받침 틀: 가로 들보 + 큰 바퀴 축 받이 + X 자 다리 둘 ──
  const frame = new THREE.Group();
  frame.name = 'frame';
  frame.add(box(2.85, 0.12, 0.12, 0.125, 0.92, -0.24, woodF));
  frame.add(box(0.3, 0.3, 0.14, C[0]!, 1.3, -0.23, woodF));
  const leg = (x0: number, y0: number, x1: number, y1: number): THREE.Mesh => {
    const m = box(0.08, Math.hypot(x1 - x0, y1 - y0), 0.12, (x0 + x1) / 2, (y0 + y1) / 2, -0.24, woodF);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    return m;
  };
  frame.add(leg(-0.95, 0.18, -0.36, 1.15), leg(0.45, 0.18, -0.14, 1.15));
  g.add(frame);

  // ── 큰 바퀴(테 + 바퀴살 여섯 + 허브 + 흰 표시) ──
  const wheelMat = paint(0x5a6470);
  const bigWheelG = new THREE.Group();
  bigWheelG.name = 'bigWheelG';
  bigWheelG.position.set(C[0]!, C[1]!, 0);
  const rimGeo = lathe(tubeProfile(0.72, 0.8, -0.12, 0.12, 0.01), 64);
  rimGeo.rotateX(Math.PI / 2);
  const bigWheel = mesh(rimGeo, wheelMat);
  bigWheel.name = 'bigWheel';
  bigWheelG.add(bigWheel);
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.BoxGeometry(0.64, 0.06, 0.05);
    b.translate(0.41, 0, 0);
    b.rotateZ(i * 60 * DEG);
    spokeGeos.push(b);
  }
  const bigSpokes = mesh(merge(spokeGeos), wheelMat);
  bigSpokes.name = 'bigSpokes';
  bigWheelG.add(bigSpokes);
  const hubGeo = lathe(tubeProfile(0.05, 0.1, -0.14, 0.14, 0.008), 40);
  hubGeo.rotateX(Math.PI / 2);
  const bigHub = mesh(hubGeo, wheelMat);
  bigHub.name = 'bigHub';
  bigWheelG.add(bigHub);
  bigWheelG.add(box(0.1, 0.04, 0.01, 0, 0.76, 0.125, paint(0xf4f1e6))); // 테 앞면 흰 표시(그룹 각 90°, 반지름 0.76)
  g.add(bigWheelG);

  // ── 큰 바퀴 축 · 작은 풀리(한 축) ──
  const axle = shaftZ(C[0]!, C[1]!, 0.32, 0.05);
  axle.name = 'axle';
  const smallPulley = pulley(0.3, { flat: true, width: 0.08, spokes: 5 });
  smallPulley.name = 'smallPulley';
  smallPulley.position.set(C[0]!, C[1]!, 0.22);
  g.add(axle, smallPulley);

  // ── 구동 풀리 + 축 + 손잡이(판화 밖 보충 — 벨트가 가는 동력원) ──
  const driverPulley = pulley(0.22, { flat: true, width: 0.08, driver: true });
  driverPulley.name = 'driverPulley';
  driverPulley.position.set(DRIVER[0]!, DRIVER[1]!, 0.22);
  const driverShaft = shaftZ(DRIVER[0]!, DRIVER[1]!, 0.3, 0.04);
  driverShaft.name = 'driverShaft';
  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(DRIVER[0]!, DRIVER[1]!, 0);
  const armGeo = new THREE.BoxGeometry(0.17, 0.04, 0.03);
  armGeo.translate(0.085, 0, 0.315);
  crank.add(mesh(armGeo, steel()));
  const hdGeo = lathe(rodProfile(0.018, 0.33, 0.45, 0.004, 0.004), 16);
  hdGeo.rotateX(Math.PI / 2);
  const handle = mesh(hdGeo, steel());
  handle.position.set(0.17, 0, 0);
  crank.add(handle);
  g.add(driverPulley, driverShaft, crank);

  // ── 벨트(평벨트, 두 풀리 앞 층 z 0.22 — 큰 바퀴 테와 다른 층) ──
  const belt = new Belt(planar(openBeltPath(DRIVER, 0.226, C, RB), ZB), { style: 'flat', width: 0.07, thickness: 0.012, closed: true });
  belt.group.name = 'belt';
  (belt.group.children[0] as THREE.Mesh).material = paint(0xe8d9a8, { roughness: 0.65 }); // 밝은 베이지(설계표 지정)
  g.add(belt.group);

  // ── 수레바퀴 넷(테 위, 반대로 급회전) + 수레 축 + 축 받이 ──
  const wheelRed = paint(0xd8432f);
  const wagonWheels: THREE.Group[] = [];
  const mkWagonWheel = (name: string, x: number, zC: number): THREE.Group => {
    const wg = new THREE.Group();
    wg.name = name;
    wg.position.set(x, WY, 0);
    const cy = zRod(0.12, -0.02, 0.02, wheelRed, 0.004, 32);
    cy.position.set(0, 0, zC);
    wg.add(cy);
    wg.add(box(0.2, 0.025, 0.006, 0, 0, zC + 0.023, paint(0xf4f1e6))); // 앞면 흰 줄(지름 방향)
    g.add(wg);
    wagonWheels.push(wg);
    return wg;
  };
  mkWagonWheel('wagonWheelL0', WX[0]!, 0.07);
  mkWagonWheel('wagonWheelL1', WX[0]!, -0.07);
  mkWagonWheel('wagonWheelR0', WX[1]!, 0.07);
  mkWagonWheel('wagonWheelR1', WX[1]!, -0.07);
  for (const x of WX) {
    const ax = zRod(0.015, -0.11, 0.11, steel(), 0.003, 16);
    ax.name = 'wagonAxle';
    ax.position.set(x, WY, 0);
    g.add(ax, box(0.06, 0.15, 0.08, x, 2.235, 0, woodB, 'axleBlock'));
  }

  // ── 수레 몸통(바닥 + 옆판 넷) + 짐 ──
  const wagonBody = new THREE.Group();
  wagonBody.name = 'wagonBody';
  wagonBody.add(box(0.74, 0.04, 0.32, -0.25, 2.33, 0, woodB));
  wagonBody.add(box(0.74, 0.12, 0.03, -0.25, 2.41, 0.145, woodB));
  wagonBody.add(box(0.74, 0.12, 0.03, -0.25, 2.41, -0.145, woodB));
  wagonBody.add(box(0.03, 0.12, 0.26, -0.605, 2.41, 0, woodB));
  wagonBody.add(box(0.03, 0.12, 0.26, 0.105, 2.41, 0, woodB));
  const load = new THREE.Group();
  load.name = 'load';
  load.add(box(0.22, 0.27, 0.24, -0.47, 2.485, 0, paint(0xd9a441)));
  load.add(box(0.22, 0.37, 0.2, -0.23, 2.535, 0, paint(0xc0703a)));
  load.add(box(0.18, 0.23, 0.24, -0.01, 2.465, 0, paint(0x8fae5a)));
  g.add(wagonBody, load);

  // ── 수레 고리 → 연결 막대 → 줄 → 감개(멈춰 있음) ──
  const ring = mesh(new THREE.TorusGeometry(0.02, 0.006, 12, 24), steel());
  ring.position.set(RING[0]!, RING[1]!, 0);
  const rodM = rod(v(RING[0]!, RING[1]!, 0), v(0.95, 2.36, 0), 0.012);
  rodM.name = 'rod';
  g.add(ring, rodM);

  const cordPts = [v(CORD_P[0]!, CORD_P[1]!, 0), v(DRUM[0]!, DRUM[1]! + 0.056, 0), ...arcPoints(DRUM, 0.056, Math.PI / 2, 0, 0)];
  const cord = new Rope(0.006);
  cord.setPath(cordPts);
  cord.group.name = 'cord';
  cord.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh === true) (o as THREE.Mesh).material = paint(0xe8d9a8); // 밝은 베이지 줄
  });
  const eye = mesh(new THREE.TorusGeometry(0.008, 0.005, 8, 16), steel()); // 막대 끝 ↔ 줄 시작 고리
  eye.position.set(CORD_P[0]!, CORD_P[1]!, 0);
  g.add(cord.group, eye);

  // ── 감개(테두리 둘, 회전 0) + 지시판(흰 판·둘레 고리·눈금 아홉) ──
  const drum = new THREE.Group();
  drum.name = 'drum';
  drum.position.set(DRUM[0]!, DRUM[1]!, 0);
  drum.add(zRod(0.05, -0.02, 0.02, brass(), 0.003, 32));
  const fl0Geo = lathe(tubeProfile(0.05, 0.075, -0.025, -0.02, 0.002), 32);
  fl0Geo.rotateX(Math.PI / 2);
  const fl1Geo = lathe(tubeProfile(0.05, 0.075, 0.02, 0.025, 0.002), 32);
  fl1Geo.rotateX(Math.PI / 2);
  drum.add(mesh(fl0Geo, brass()), mesh(fl1Geo, brass()));
  g.add(drum);

  const dial = new THREE.Group();
  dial.name = 'dialPlate';
  dial.position.set(DRUM[0]!, DRUM[1]!, 0);
  const plateGeo = lathe(rodProfile(0.24, -0.06, -0.04, 0.002, 0.002), 48);
  plateGeo.rotateX(Math.PI / 2);
  dial.add(mesh(plateGeo, paint(0xf4f1e6)));
  const dialRingGeo = lathe(tubeProfile(0.24, 0.27, -0.06, -0.02, 0.006), 48);
  dialRingGeo.rotateX(Math.PI / 2);
  dial.add(mesh(dialRingGeo, brass()));
  for (let k = 0; k < 9; k++) {
    const a = (90 + 15 * k) * DEG; // 12 시에서 반시계로 눈금 아홉
    const tick = mesh(new THREE.BoxGeometry(0.035, 0.008, 0.004), darkSteel());
    tick.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.038);
    tick.rotation.z = a;
    dial.add(tick);
  }
  g.add(dial);

  // ── 굴대 + 나선 용수철(세 바퀴) + 멈춤 핀 ──
  const gudgeon = zRod(0.012, -0.04, 0.05, steel(), 0.002, 16);
  gudgeon.position.set(DRUM[0]!, DRUM[1]!, 0);
  g.add(gudgeon);
  const spPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const u = (i / 60) * 6 * Math.PI;
    const r = 0.02 + (0.08 * u) / (6 * Math.PI);
    spPts.push(v(DRUM[0]! + Math.cos(u) * r, DRUM[1]! + Math.sin(u) * r, -0.035));
  }
  const spiralSpring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spPts), 180, 0.003, 6, false), paint(0x2f6db5));
  spiralSpring.name = 'spiralSpring';
  g.add(spiralSpring);
  const stopPin = zRod(0.008, -0.04, -0.02, steel(), 0.002, 12);
  stopPin.position.set(1.2, DRUM[1]!, 0);
  g.add(stopPin);

  // ── 바늘(늘 140° = 12 시 + 50°, 감개 앞) ──
  const needle = new THREE.Group();
  needle.name = 'needle';
  needle.position.set(DRUM[0]!, DRUM[1]!, 0);
  needle.rotation.z = 140 * DEG;
  const nMainGeo = new THREE.BoxGeometry(0.2, 0.012, 0.006);
  nMainGeo.translate(0.1, 0, 0.038);
  const nTailGeo = new THREE.BoxGeometry(0.04, 0.012, 0.006);
  nTailGeo.translate(-0.02, 0, 0.038);
  const capGeo = lathe(rodProfile(0.018, 0.03, 0.045, 0.002, 0.002), 16);
  capGeo.rotateX(Math.PI / 2);
  needle.add(mesh(nMainGeo, paint(0xd8432f)), mesh(nTailGeo, paint(0xd8432f)), mesh(capGeo, paint(0xd8432f)));
  g.add(needle);

  // ── 지시기 팔 · 기둥 ──
  g.add(box(0.35, 0.1, 0.14, 1.275, 2.31, -0.13, castIron(), 'dialArm'));
  g.add(box(0.1, 1.62, 0.1, 1.5, 1.79, -0.25, woodF, 'post'));

  // ── 회전 화살표(큰 바퀴, 늘 반시계) ──
  const arrow = rotArrow(0.2, true);
  arrow.position.set(0.85, 1.85, 0.15);
  g.add(arrow);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('짐 실은 수레', v(-0.45, 3.05, 0.3)), 'wagonBody'),
    leaderTo(tag('지시 바늘', v(1.85, 2.95, 0.3)), 'needle'),
    leaderTo(tag('연결 막대', v(0.75, 2.05, 0.3)), 'rod'),
    leaderTo(tag('구동 풀리', v(-1.7, 2.85, 0.3)), 'driverPulley'),
    leaderTo(tag('수레바퀴', v(-1.9, 2.15, 0.3)), 'wagonWheelL0'),
    leaderTo(tag('나선 용수철', v(1.8, 1.7, 0.3)), 'spiralSpring'),
    leaderTo(tag('큰 바퀴', v(0.4, 0.6, 0.3)), 'bigWheel'),
    leaderTo(tag('작은 풀리', v(-0.7, 0.6, 0.3)), 'smallPulley'),
    leaderTo(tag('벨트', v(-1.75, 1.75, 0.3)), 'belt'),
    leaderTo(tag('받침 틀', v(1.45, 0.95, 0.3)), 'frame')
  );

  // ── 자세: θ(t) 닫힌 식 하나로 모두 재계산 ──
  const apply = (): void => {
    const th = (Math.PI / 2) * t - Math.sin((Math.PI * t) / 4); // 큰 바퀴 각(반시계 +), 8 초 주기로 45↔135°/s
    bigWheelG.rotation.z = th;
    axle.rotation.z = th;
    smallPulley.rotation.z = th;
    const thD = K_DRV * th;
    driverPulley.rotation.z = thD;
    driverShaft.rotation.z = thD;
    crank.rotation.z = thD;
    const thW = K_WGN * th;
    for (const w of wagonWheels) w.rotation.z = thW;
    belt.setOffset(RB * th); // 벨트 표시가 작은 풀리 둘레 속도대로 흐른다
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.9, 6.4], target: [-0.15, 1.65, 0.0] },
    notes: () => [
      { label: '큰 바퀴 빠르기', value: (90 - 45 * Math.cos((Math.PI * t) / 4)).toFixed(0) + ' °/s' },
      { label: '지시 바늘', value: '50° — 빠르기가 바뀌어도 그대로' },
      { label: '마찰력', value: 'F = μ·W (짐 무게 W 에 비례)' },
      { label: '메모', value: '큰 바퀴가 돌면 테가 수레를 끌어가려 하고, 연결 막대와 줄이 수레를 붙들어 그 힘만큼 나선 용수철이 감겨 바늘이 선다' },
      { label: '메모(학생)', value: '바퀴를 빨리 돌려도(45 → 135 °/s) 바늘은 50° 그대로 — 굴림 마찰은 빠르기와 상관없다. 짐을 두 배로 실으면 F 가 두 배라 바늘도 두 배(100°)로 간다(이 장면에서는 짐을 바꾸지 않음)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
