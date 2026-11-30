// 486 수직축 풍차 — 축이 바닥에 곧게 서고 날개가 수평으로 돈다. 판화(위에서 본 평면도)를 바닥 틀에 눕힌 실제 모습.
// 평면 좌표 (x, y−C, z) → 세계 (x, 축 높이 + z, −(y−C)) : 그룹 plan 을 x 축으로 −90° 돌려 놓는다.
// 바퀴 각 θ(t) 하나만 시간표, 날개 각은 키트 k486 의 표(평면 운동 식 그대로).
// 설계표 docs/mm507-sheets/486.md · 키트 kit/k486.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { floorStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM, markPin } from '../kit/mm';
import { K486, DOT_ROWS, DOT_PER_ROW, DOT_ZS, state486 } from '../kit/k486';
import { bronze, brass, castIron, darkSteel, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, stadiumShape, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CY = K486.C[1];
/** 축 기준 높이(세계 y): 윗 축받이 판 윗면 0.98 에서 밀림 고리 두께만큼 위 */
const H0 = 1.0;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 축이 z 인 원기둥(원점 둘레), z0 ~ z1 (plan 좌표의 z = 위쪽) */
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

/** 가운데 축 구멍이 뚫린 네모 판(세계, 수평), 윗면 yTop, 두께 t, 반폭 hw */
function holedPlate(hw: number, yTop: number, t: number): THREE.BufferGeometry {
  const sh = roundedRect(-hw, -hw, hw, hw, 0.03);
  sh.holes.push(circlePath(0, 0, 0.062));
  const g = extrude(sh, t);
  g.rotateX(Math.PI / 2);
  g.translate(0, yTop - t / 2, 0);
  return g;
}

export default function buildM486(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  const stand = floorStand(4.6, 4.2);
  g.add(stand);

  // ── 고정: 탑(네 기둥 + 윗·아랫 축받이 판) — 판화에 없어 보충 ──
  const posts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) posts.push(boxGeo(sx * 0.25 - 0.035, sx * 0.25 + 0.035, 0.178, 0.902, sz * 0.25 - 0.035, sz * 0.25 + 0.035));
  g.add(named(mesh(merge(posts), castIron()), 'towerPosts'));
  g.add(named(mesh(holedPlate(0.3, 0.98, 0.08), darkSteel()), 'upperBearing'));
  g.add(named(mesh(holedPlate(0.217, 0.48, 0.08), darkSteel()), 'lowerBearing'));

  // ── 눕힌 평면 그룹: 안의 좌표는 판화 평면 좌표(x, y−C, 높이 z) ──
  const plan = named(new THREE.Group(), 'plan');
  plan.position.set(0, H0, 0);
  plan.rotation.x = -Math.PI / 2;
  g.add(plan);

  // ── 바퀴 묶음 ──
  const rotor = named(new THREE.Group(), 'rotor');
  plan.add(rotor);
  // 축은 탑을 지나 아래 네모 머리까지(z −0.75 ~ 0.27)
  rotor.add(named(mesh(cylZ(0.06, -0.75, 0.27), steel()), 'mainShaft'));
  rotor.add(named(mesh(cylZ(0.09, -0.018, 0.022), brass()), 'thrustRing'));
  rotor.add(named(mesh(cylZ(0.26, 0.02, 0.2), darkSteel()), 'hub'));
  const head = named(mesh(boxGeo(-0.085, 0.085, -0.085, 0.085, -0.72, -0.63), brass()), 'squareHead');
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
    const pin = named(mesh(cylZ(0.018, 0.03, 0.865), pinMat), `pivotPin${i}`);
    pin.position.set(px, py, 0);
    rotor.add(pin);
    const cap = named(mesh(cylZ(0.034, 0.86, 0.884), capMat), `pinCap${i}`);
    cap.position.set(px, py, 0);
    rotor.add(cap);
    const mark = named(new THREE.Object3D(), `armPin${i}`);
    mark.position.set(px, py, 0.3);
    markPin(mark, [0, 0, 0]);
    rotor.add(mark);
  }

  // ── 날개 묶음 여섯(핀에 매달린 세로로 선 넓은 판) ──
  const sailSet = named(new THREE.Group(), 'sails');
  plan.add(sailSet);
  const sails: THREE.Group[] = [];
  const plateMats: THREE.MeshPhysicalMaterial[] = [];
  const ORANGE = new THREE.Color(0xf28c28);
  const SKY = new THREE.Color(0x3f8fd0);
  const battenGeo = merge([boxGeo(-0.358, 0.518, 0.085, 0.093, 0.1, 0.13), boxGeo(-0.358, 0.518, 0.085, 0.093, 0.83, 0.86)]);
  const eyeGeo = (): THREE.BufferGeometry => {
    const a = lathe(tubeProfile(0.02, 0.042, 0.162, 0.212), 32);
    const b = lathe(tubeProfile(0.02, 0.042, 0.8, 0.85), 32);
    a.rotateX(Math.PI / 2);
    b.rotateX(Math.PI / 2);
    return merge([a, b]);
  };
  const jointGeo = (): THREE.BufferGeometry => merge([boxGeo(-0.025, 0.025, 0.03, 0.052, 0.162, 0.212), boxGeo(-0.025, 0.025, 0.03, 0.052, 0.8, 0.85)]);
  for (let i = 0; i < 6; i++) {
    const sg = named(new THREE.Group(), `sail${i}`);
    const pm = paint(0x3f8fd0);
    plateMats.push(pm);
    sg.add(named(mesh(boxGeo(-0.36, 0.52, 0.047, 0.087, 0.08, 0.88), pm), `sailPlate${i}`));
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

  // ── 바람 화살표(고정, 바닥과 나란히, 날개 높이, 앞 +z 에서 뒤 −z 로) ──
  // plan 좌표: 바람은 +y 쪽(세계 −z). 높이 z 0.52, 끝(꼭대기) y −1.42 = 세계 z 1.42 (날개가 쓸고 지나는 반지름 1.3 밖)
  const AZ = 0.52;
  const parts: THREE.BufferGeometry[] = [];
  const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.37, 16);
  shaft.translate(0, -1.735, AZ);
  parts.push(shaft);
  const cone = new THREE.ConeGeometry(0.06, 0.14, 24);
  cone.translate(0, -1.49, AZ);
  parts.push(cone);
  for (const y of [-1.88, -1.82, -1.76]) {
    for (const sgn of [1, -1]) {
      const b = new THREE.BoxGeometry(0.11, 0.014, 0.014);
      b.rotateZ(-sgn * 40 * DEG);
      b.translate(sgn * 0.04, y, AZ);
      parts.push(b);
    }
  }
  const windArrow = named(mesh(merge(parts), paint(0x1f4e9e)), 'windArrow');
  setMM(windArrow, { kind: 'arrow' });
  plan.add(windArrow);
  // '바람' 지시선 끝: 화살표 대 자리. 그려지지 않는 작은 표식(화살표를 꺼도 바람 점이 지나는 자리를 가리킴, 전시대의 자식)
  const windMark = named(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), 'windMark');
  windMark.position.set(0.02, H0 + AZ, 1.55);
  stand.add(windMark);
  // '둘레 고리' 지시선 끝: 두 팔 사이의 고리(날개에 덜 가림)
  const hoopMark = named(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), 'hoopMark');
  hoopMark.position.set(0.92 * Math.cos(210 * DEG), 0.92 * Math.sin(210 * DEG), 0.064);
  rotor.add(hoopMark);

  // ── 바람 점: 날개 높이의 세 층에서 수평으로 흐름 ──
  const nDots = DOT_ROWS * DOT_PER_ROW;
  const nAll = nDots * DOT_ZS.length;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.023, 12, 8), glow(0x8fd8ff, 0.7), nAll);
  dots.name = 'windDots';
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  plan.add(dots);
  const mtx = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  // ── 회전 화살표(위에서 볼 때 반시계) ──
  const rot = rotArrow(0.17, true);
  rot.position.set(0, 0, 0.45);
  plan.add(rot);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('바람', v(1.22, 1.02, 1.6)), 'windMark'),
    leaderTo(tag('바람 받는 날개', v(1.55, 2.14, 0.25)), 'sailPlate0'),
    leaderTo(tag('날개 핀', v(-1.51, 2.22, -0.42)), 'pivotPin2'),
    leaderTo(tag('팔', v(-1.6, 1.45, 0.5)), 'arm3'),
    leaderTo(tag('둘레 고리', v(-1.51, 0.94, 1.01)), 'hoopMark'),
    leaderTo(tag('수직축', v(0.17, 2.53, -0.34)), 'mainShaft'),
    leaderTo(tag('바퀴통', v(1.6, 0.94, -0.17)), 'hub'),
    leaderTo(tag('탑', v(-1.43, 0.63, 0.17)), 'towerPosts'),
    leaderTo(tag('네모 머리', v(1.51, 0.55, 0.76)), 'squareHead')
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
      sg.position.set(K486.R * Math.cos(a.theta), K486.R * Math.sin(a.theta), 0);
      sg.rotation.z = a.phi;
      plateMats[i]!.color.copy(a.pressed ? ORANGE : SKY);
      if (a.pressed) nPressed++;
    }
    for (let l = 0; l < DOT_ZS.length; l++) {
      for (let i = 0; i < nDots; i++) {
        const d = st.dots[i]!;
        const idx = l * nDots + i;
        if (d.show) {
          mtx.makeTranslation(d.x, d.y - CY, DOT_ZS[l]!);
          dots.setMatrixAt(idx, mtx);
        } else dots.setMatrixAt(idx, hidden);
      }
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
      { label: '메모', value: '축이 바닥에 곧게 서 있고 날개는 수평으로 돈다. 날개는 핀에 매달린 세로로 선 넓은 판이라, 옆에서 보면 커다란 돛처럼 보인다' },
      { label: '메모', value: '한쪽 날개는 팔에 걸려 넓은 면으로 바람을 받아 밀리고(주황), 바람 쪽으로 되돌아가는 날개는 팔이 막지 않아 옆면(가장자리)을 보이며 바람과 나란히 서서 바람을 덜 받는다(파랑). 그래서 늘 한쪽으로만 돈다' },
      { label: '메모', value: '날개가 느끼는 바람은 바람에서 날개의 움직임을 뺀 것이라, 맨 위에 오기 조금 전(약 73°)에 날개가 홱 넘어간다. 위에서 내려다보면 원문의 평면도와 같다' },
      { label: '메모', value: '아래 받침(탑)과 위·아래 축받이는 판화에 없어 보충했다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.7, 3.8, 4.2], target: [0, 1.15, 0.1] }
  };
}
