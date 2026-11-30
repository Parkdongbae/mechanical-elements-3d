// 486 수직축 풍차(평면) — 바퀴가 반시계로 돌고, 핀에 달린 날개는 오른쪽에서 팔에 눌려 활짝 바람을 받고
// 73° 를 지나 홱 넘어가 왼쪽에서는 바람과 나란히 선다. 바퀴 각 θ(t) 하나만 시간표, 날개 각은 키트 k486 의 표.
// 설계표 docs/mm507-sheets/486.md · 키트 kit/k486.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM, markPin } from '../kit/mm';
import { K486, DOT_ROWS, DOT_PER_ROW, DOT_Z, state486 } from '../kit/k486';
import { brass, bronze, castIron, darkSteel, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, stadiumShape, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [CX, CY] = K486.C;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 축이 z 인 원기둥(원점 둘레), z0 ~ z1 */
function cylZ(r: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 48);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export default function buildM486(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  const stand = displayStand();
  g.add(stand);

  // ── 고정: 축받이 통(뒤판에 붙음) ──
  const boss = merge([cylZ(0.14, -0.27, -0.02), cylZ(0.22, -0.3, -0.25)]);
  const bossM = named(mesh(boss, castIron()), 'backBoss');
  bossM.position.set(CX, CY, 0);
  g.add(bossM);

  // ── 바퀴 묶음 ──
  const rotor = named(new THREE.Group(), 'rotor');
  rotor.position.set(CX, CY, 0);
  g.add(rotor);
  rotor.add(named(mesh(cylZ(0.06, -0.28, 0.31), steel()), 'mainShaft'));
  rotor.add(named(mesh(cylZ(0.09, -0.018, 0.022), brass()), 'thrustRing'));
  rotor.add(named(mesh(cylZ(0.26, 0.02, 0.2), darkSteel()), 'hub'));
  const head = named(mesh(boxGeo(-0.085, 0.085, -0.085, 0.085, 0.19, 0.28), brass()), 'squareHead');
  head.rotation.z = 35 * DEG;
  rotor.add(head);

  // 둘레 고리
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, 0.935, 0, Math.PI * 2, false);
  ringShape.holes.push(circlePath(0, 0, 0.905));
  const ring = named(mesh(extrude(ringShape, 0.045), steel()), 'rimHoop');
  ring.position.z = 0.0425;
  rotor.add(ring);

  const woodMat = wood(0x6b4a2e);
  const capMat = darkSteel();
  const pinMat = steel();
  for (let i = 0; i < 6; i++) {
    const a = 60 * i * DEG;
    const s = stadiumShape(0.2, 0, 0.92, 0, 0.045);
    s.holes.push(circlePath(0.92, 0, 0.017));
    const arm = named(mesh(extrude(s, 0.1), woodMat), `arm${i}`);
    arm.position.z = 0.11;
    arm.rotation.z = a;
    rotor.add(arm);

    const px = 0.92 * Math.cos(a);
    const py = 0.92 * Math.sin(a);
    const pin = named(mesh(cylZ(0.018, 0.03, 0.585), pinMat), `pivotPin${i}`);
    pin.position.set(px, py, 0);
    rotor.add(pin);
    const cap = named(mesh(cylZ(0.034, 0.58, 0.604), capMat), `pinCap${i}`);
    cap.position.set(px, py, 0);
    rotor.add(cap);
    const mark = named(new THREE.Object3D(), `armPin${i}`);
    mark.position.set(px, py, 0.3);
    markPin(mark, [0, 0, 0]);
    rotor.add(mark);
  }

  // ── 날개 묶음 여섯 ──
  const sailSet = named(new THREE.Group(), 'sails');
  g.add(sailSet);
  const sails: THREE.Group[] = [];
  const plateMats: THREE.MeshPhysicalMaterial[] = [];
  const ORANGE = new THREE.Color(0xf28c28);
  const SKY = new THREE.Color(0x3f8fd0);
  const battenGeo = merge([boxGeo(-0.358, 0.518, 0.085, 0.093, 0.1, 0.13), boxGeo(-0.358, 0.518, 0.085, 0.093, 0.55, 0.58)]);
  const eyeGeo = (): THREE.BufferGeometry => {
    const a = lathe(tubeProfile(0.02, 0.042, 0.162, 0.212), 32);
    const b = lathe(tubeProfile(0.02, 0.042, 0.52, 0.57), 32);
    a.rotateX(Math.PI / 2);
    b.rotateX(Math.PI / 2);
    return merge([a, b]);
  };
  const jointGeo = (): THREE.BufferGeometry => merge([boxGeo(-0.025, 0.025, 0.03, 0.052, 0.162, 0.212), boxGeo(-0.025, 0.025, 0.03, 0.052, 0.52, 0.57)]);
  for (let i = 0; i < 6; i++) {
    const sg = named(new THREE.Group(), `sail${i}`);
    const pm = paint(0x3f8fd0);
    plateMats.push(pm);
    sg.add(named(mesh(boxGeo(-0.36, 0.52, 0.047, 0.087, 0.08, 0.6), pm), `sailPlate${i}`));
    sg.add(named(mesh(battenGeo.clone(), paint(0x2b2f36)), `sailBattens${i}`));
    sg.add(named(mesh(eyeGeo(), bronze()), `sailEyeRings${i}`));
    sg.add(named(mesh(jointGeo(), bronze()), `sailJoints${i}`));
    const eye = named(new THREE.Object3D(), `sailEye${i}`);
    eye.position.set(0, 0, 0.3);
    markPin(eye, [0, 0, 0]);
    sg.add(eye);
    sailSet.add(sg);
    sails.push(sg);
  }

  // ── 바람 화살표(고정, 한 메시) ──
  const parts: THREE.BufferGeometry[] = [];
  const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.61, 16);
  shaft.translate(0, 0.565, 0.68);
  parts.push(shaft);
  const cone = new THREE.ConeGeometry(0.06, 0.14, 24);
  cone.translate(0, 0.93, 0.68);
  parts.push(cone);
  for (const y of [0.28, 0.34, 0.4]) {
    for (const sgn of [1, -1]) {
      const b = new THREE.BoxGeometry(0.11, 0.014, 0.014);
      b.rotateZ(-sgn * 40 * DEG);
      b.translate(sgn * 0.04, y, 0.68);
      parts.push(b);
    }
  }
  const windArrow = named(mesh(merge(parts), paint(0x1f4e9e)), 'windArrow');
  setMM(windArrow, { kind: 'arrow' });
  g.add(windArrow);
  // '바람' 지시선 끝: 화살표 대 자리. 그려지지 않는 작은 표식(화살표를 꺼도 바람 점이 지나는 자리를 가리킴, 전시대의 자식)
  const windMark = named(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), 'windMark');
  windMark.position.set(0.02, 0.76, 0.68);
  stand.add(windMark);
  // '둘레 고리' 지시선 끝: 두 팔 사이의 고리(날개에 덜 가림)
  const hoopMark = named(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), 'hoopMark');
  hoopMark.position.set(0.92 * Math.cos(210 * DEG), 0.92 * Math.sin(210 * DEG), 0.064);
  rotor.add(hoopMark);

  // ── 바람 점 ──
  const nDots = DOT_ROWS * DOT_PER_ROW;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.023, 12, 8), glow(0x8fd8ff, 0.7), nDots);
  dots.name = 'windDots';
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  // ── 회전 화살표 ──
  const rot = rotArrow(0.17, true);
  rot.position.set(CX, CY, 0.42);
  g.add(rot);

  // ── 이름표 7 ──
  g.add(
    leaderTo(tag('바람', v(1.05, 0.32, 0.7)), 'windMark'),
    leaderTo(tag('날개', v(1.75, 2.55, 0.5)), 'sailPlate0'),
    leaderTo(tag('날개 핀', v(-1.45, 2.75, 0.5)), 'pivotPin2'),
    leaderTo(tag('팔', v(-1.6, 1.55, 0.5)), 'arm3'),
    leaderTo(tag('둘레 고리', v(-1.45, 0.75, 0.4)), 'hoopMark'),
    leaderTo(tag('수직축', v(1.8, 1.15, 0.4)), 'squareHead'),
    leaderTo(tag('바퀴통', v(1.75, 0.75, 0.4)), 'hub')
  );

  let theta = 0;
  let nPressed = 0;
  const apply = (): void => {
    const st = state486(tm);
    theta = st.theta;
    rotor.rotation.z = theta;
    nPressed = 0;
    for (let i = 0; i < 6; i++) {
      const a = st.arms[i]!;
      const sg = sails[i]!;
      sg.position.set(CX + K486.R * Math.cos(a.theta), CY + K486.R * Math.sin(a.theta), 0);
      sg.rotation.z = a.phi;
      plateMats[i]!.color.copy(a.pressed ? ORANGE : SKY);
      if (a.pressed) nPressed++;
    }
    for (let i = 0; i < nDots; i++) {
      const d = st.dots[i]!;
      if (d.show) {
        mtx.makeTranslation(d.x, d.y, DOT_Z);
        dots.setMatrixAt(i, mtx);
      } else dots.setMatrixAt(i, hidden);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: (((((theta / DEG) % 360) + 360) % 360)).toFixed(0) + '°' },
      { label: '바람에 밀리는 날개', value: nPressed + ' (주황 날개)' },
      { label: '바람과 나란한 날개', value: 6 - nPressed + ' (파란 날개)' },
      { label: '메모', value: '날개는 핀에서 긴 쪽이 풍향계처럼 바람을 따라가려고 한다. 오른쪽에서는 팔이 긴 쪽을 막아 날개가 활짝 편 채 밀리고, 왼쪽으로 되돌아올 때는 막는 것이 없어 바람과 나란히 서서 거의 밀리지 않는다' },
      { label: '메모', value: '날개가 느끼는 바람은 바람에서 날개의 움직임을 뺀 것이라, 맨 위에 오기 조금 전(약 73°)에 날개가 홱 넘어간다. 실제 풍차는 축이 땅에 곧게 서 있고, 이 그림은 위에서 본 모습이다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.55, 2.15, 5.5], target: [0.1, 1.68, 0.2] }
  };
}
