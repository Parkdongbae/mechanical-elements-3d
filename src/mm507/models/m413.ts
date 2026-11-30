// 413 하울렛의 조절식 마찰 바퀴 — 설계표 docs/mm507-sheets/413.md 그대로
// 위 바퀴 A: V 끝 고무 원판을 두 금속판 사이에 끼고 너트 B 로 조인 상태(고무가 판보다 0.0315 부풺).
// 아래 V 홈 바퀴가 몰면 고무 V 가장자리가 홈 두 경사면에 끼어 마찰 구름 — A 는 반대 방향 1.86444 배.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, mesh, tubeProfile, type V2 } from '../../models/parts/geom';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';

const OM = 0.785398; // 아래 바퀴 각속도 rad/s (45°/s, 반시계 +)
const RATIO = -1.86444; // θ_A/θ_L — 구름 조건 ω_L·0.92427 = ω_A·0.49573
const CL = 1.21; // 아래 바퀴 중심 y
const CA = 2.63; // 위 바퀴 A 중심 y

/** (r, u) 프로파일을 z축 회전체로 (로컬 y → z) */
function latheZ(profile: V2[], segs = 96): THREE.BufferGeometry {
  const geo = lathe(profile, segs);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** z축 원기둥 — 지오메트리가 로컬 z0~z1 을 차지(메시 위치는 x·y 만) */
function cylZ(r: number, z0: number, z1: number, mat: THREE.Material, segs = 32): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

const vv = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM413(): MovementModel {
  const g = new THREE.Group();
  let t = 0;

  g.add(displayStand());

  // ── 축 받이 둘 (뒤판 고정, z −0.30~−0.18) ──
  for (const [nm, y] of [
    ['bossL', CL],
    ['bossA', CA]
  ] as const) {
    const boss = cylZ(0.11, -0.3, -0.18, castIron());
    boss.name = nm;
    boss.position.set(0, y, 0);
    boss.add(cylZ(0.047, -0.18, -0.178, darkSteel(), 24)); // 앞면 가운데 구멍(짙은 원판)
    g.add(boss);
  }

  // ── 아래 V 홈 바퀴 그룹 ──
  const lowerG = new THREE.Group();
  lowerG.name = 'lowerG';
  lowerG.position.set(0, CL, 0);
  // 아래 축 — 바퀴와 함께 돎 (뒤 끝은 받이 속으로)
  const shaftL = cylZ(0.045, -0.24, 0.2, steel());
  shaftL.name = 'shaftL';
  lowerG.add(shaftL);
  // 바퀴 몸통: 가운데 V 홈(반각 35°, 바닥 r 0.857), 양옆 테 r 0.9855
  const lowerWheel = mesh(
    latheZ([
      [0.045, -0.13],
      [0.9855, -0.13],
      [0.9855, -0.09],
      [0.857, 0],
      [0.9855, 0.09],
      [0.9855, 0.13],
      [0.045, 0.13],
      [0.045, -0.13]
    ]),
    paint(0x5f7d95)
  );
  lowerWheel.name = 'lowerWheel';
  lowerG.add(lowerWheel);
  // 허브 앞뒤
  lowerG.add(cylZ(0.12, 0.13, 0.17, darkSteel()));
  lowerG.add(cylZ(0.12, -0.17, -0.13, darkSteel()));
  // 흰 표시 셋 — 돌아가는 것이 보이게 (그룹 각 90°·210°·330°)
  const markGeo = new THREE.BoxGeometry(0.45, 0.04, 0.006);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const mk = mesh(markGeo, paint(0xf4f1e6));
    mk.position.set(Math.cos(a) * 0.475, Math.sin(a) * 0.475, 0.133);
    mk.rotation.z = a;
    lowerG.add(mk);
  }
  // 크랭크 팔 (아래 축 앞 끝, z 0.17~0.21)
  const crankArm = new THREE.Group();
  crankArm.name = 'crankArm';
  const armBar = mesh(new THREE.BoxGeometry(0.34, 0.06, 0.04), steel());
  armBar.position.set(0.17, 0, 0.19);
  crankArm.add(armBar);
  crankArm.add(cylZ(0.05, 0.17, 0.21, steel())); // 안쪽 끝 둥근 덮개
  // 손잡이 (크랭크 팔 끝, z 0.21~0.36)
  const handle = cylZ(0.035, 0.21, 0.36, wood(0x7a4a2a), 20);
  handle.name = 'handle';
  handle.position.set(0.34, 0, 0);
  crankArm.add(handle);
  lowerG.add(crankArm);
  g.add(lowerG);

  // ── 위 바퀴 A 그룹 ──
  const wheelA = new THREE.Group();
  wheelA.name = 'wheelA';
  wheelA.position.set(0, CA, 0);
  // 위 축 — 앞 끝(0.21~0.25)이 곧 너트 B 앞의 축 나사
  const shaftA = cylZ(0.045, -0.24, 0.25, steel());
  shaftA.name = 'shaftA';
  wheelA.add(shaftA);
  // 고무 원판 — V 경사면 r = 0.56 − 1.42815·|u|, 끝은 r 0.545 에서 납작
  const rubberDisc = mesh(
    latheZ([
      [0.06, -0.09],
      [0.4315, -0.09],
      [0.545, -0.0105],
      [0.545, 0.0105],
      [0.4315, 0.09],
      [0.06, 0.09],
      [0.06, -0.09]
    ]),
    paint(0xe0632a, { roughness: 0.85 })
  );
  rubberDisc.name = 'rubberDisc';
  wheelA.add(rubberDisc);
  // 앞·뒤 금속판 — 고무 옆면(0.09)에 0.002 묻힘, 고무가 0.0315 부푼 띠가 판 사이로 보임
  const plateF = cylZ(0.4, 0.088, 0.13, steel({ roughness: 0.25 }));
  plateF.name = 'plateF';
  const plateB = cylZ(0.4, -0.13, -0.088, steel());
  plateB.name = 'plateB';
  wheelA.add(plateF, plateB);
  // 조임 볼트 여섯 (반지름 0.30, 머리가 판 바깥으로 0.01)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const bolt = cylZ(0.022, -0.14, 0.14, darkSteel(), 16);
    bolt.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
    wheelA.add(bolt);
  }
  // 흰 표시 (그룹 각 90°, 앞판 위)
  const wm = mesh(new THREE.BoxGeometry(0.22, 0.035, 0.006), paint(0xf4f1e6));
  wm.position.set(0, 0.23, 0.133);
  wm.rotation.z = Math.PI / 2;
  wheelA.add(wm);
  // 와셔 (구멍 0.046) — 너트 B 뒷면과 0.14 에 맞닿음
  wheelA.add(mesh(latheZ(tubeProfile(0.046, 0.12, 0.13, 0.14), 48), steel()));
  // 너트 B — 육각 황동, z 0.14~0.21 (앞 축 나사는 shaftA 끝이 그대로 담당)
  const nutGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 6);
  nutGeo.rotateX(Math.PI / 2);
  nutGeo.translate(0, 0, 0.175);
  const nutB = mesh(nutGeo, brass({ roughness: 0.25 }));
  nutB.name = 'nutB';
  wheelA.add(nutB);
  // 뒤 고리
  wheelA.add(cylZ(0.12, -0.17, -0.13, castIron()));
  g.add(wheelA);

  // ── 회전 화살표 둘 ──
  const aL = rotArrow(0.14, true); // 아래 바퀴 반시계
  aL.position.set(-1.15, CL, 0.2);
  const aA = rotArrow(0.12, false); // A 시계
  aA.position.set(-0.85, CA, 0.2);
  g.add(aL, aA);

  // ── 이름표 여섯 (이름표 표 자리 그대로) ──
  g.add(
    leaderTo(tag('A 위 바퀴', vv(-1.25, 3.05, 0.3)), 'plateF'),
    leaderTo(tag('B 너트', vv(0.95, 2.92, 0.3)), 'nutB'),
    leaderTo(tag('고무 원판', vv(-1.55, 2.35, 0.3)), 'rubberDisc'),
    leaderTo(tag('V 홈 바퀴', vv(-1.65, 0.95, 0.3)), 'lowerWheel'),
    leaderTo(tag('손잡이', vv(1.15, 0.62, 0.3)), 'handle'),
    leaderTo(tag('축 받이', vv(-1.4, 0.3, 0.3)), 'bossL')
  );

  // ── 동작: 절대 자세(닫힌 식) — 역회전·누적 오차 없음 ──
  const apply = (): void => {
    const thL = OM * t;
    lowerG.rotation.z = thL;
    wheelA.rotation.z = RATIO * thL;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '아래 바퀴', value: '45°/s' },
      { label: '위 바퀴 A', value: `${(45 * 1.86444).toFixed(1)}°/s (반대로)` },
      { label: '구름 조건', value: 'ω_L·0.924 = ω_A·0.496' },
      {
        label: '메모',
        value:
          '손잡이로 아래 바퀴를 돌리면 위 바퀴 A 의 고무 V 가장자리가 아래 바퀴의 V 홈 두 경사면에 끼어 마찰로 미끄러지지 않고 반대 방향으로 구른다. 반지름이 작은 A 가 1.86 배 빨리 돈다'
      },
      {
        label: '메모',
        value:
          '너트 B 를 조이면 두 금속판이 고무를 눌러 고무가 바깥(지름 방향)으로 부풀고, 홈을 더 세게 눌러 끄는 힘이 커진다 — 45 번 마찰 홈 바퀴를 고친 것. 이 장면은 너트를 이미 조인 상태다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [1.5, 2.75, 4.25], target: [0.05, 1.72, 0] }
  };
}
