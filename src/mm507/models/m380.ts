// 380 휴대용 클램프 드릴(축이 나사 속) — C 자 틀 위팔 끝 암나사 덩이에 속 빈 이송 나사가 꿰어 있고
// 그 속을 드릴 축이 지난다. 날개 손잡이(크랭크의 절반 빠르기)로 나사를 돌리면 나사가 내려가
// 물림쇠를 눌러 드릴·크랭크를 함께 내려 보내고, 드릴 축은 크랭크로 나사 속에서 따로 돈다.
// 설계표 docs/mm507-sheets/380.md · 키트 kit/k380.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K380, frame380, state380, threadHelix380, type State380 } from '../kit/k380';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const XA = K380.XA; // 축선 x
const ZC = K380.ZC; // 도는 부품 축 z
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
};

/** 드릴 날 표면의 비스듬한 검은 띠(부분 나선 관, 축에서 30° 기울기) */
function drillStripe(): THREE.Mesh {
  const r = 0.021;
  const y0 = 0.79;
  const rise = 0.2;
  const dphi = (rise * Math.tan(30 * DEG)) / r;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const f = i / 32;
    const phi = dphi * f;
    pts.push(new THREE.Vector3(r * Math.cos(phi), y0 + rise * f, -r * Math.sin(phi)));
  }
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.003, 8, false), darkSteel());
}

export default function buildM380(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(frame380());

  // ── 이송 나사 그룹: 위치 (XA, Δy, ZC), rotation.y = −θ/2 ──
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(XA, 0, ZC);
  // 속 빈 이송 나사: 관(안 0.04 바깥 0.062) + 나사산(나선 관, 바깥 0.07 = 암나사 구멍)
  const feedScrew = named(new THREE.Group(), 'feedScrew');
  feedScrew.add(
    named(mesh(lathe(tubeProfile(0.04, 0.062, 1.2, 2.08, 0.003), 48), steel()), 'feedScrewTube'),
    threadHelix380(0.062, 1.24, 2.0, K380.PITCH)
  );
  // 날개 손잡이: 허브 + 가로대 + 양 끝 볼록(구를 x 로 2배 → 끝 ±0.47)
  const bar = new THREE.CylinderGeometry(0.025, 0.025, 0.8, 24);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, 2.03, 0);
  const bulgeL = new THREE.SphereGeometry(0.05, 24, 16);
  bulgeL.scale(2, 1, 1);
  bulgeL.translate(-0.37, 2.03, 0);
  const bulgeR = new THREE.SphereGeometry(0.05, 24, 16);
  bulgeR.scale(2, 1, 1);
  bulgeR.translate(0.37, 2.03, 0);
  const wingHandle = named(mesh(merge([lathe(rodProfile(0.09, 1.98, 2.08, 0, 0.004), 48), bar, bulgeL, bulgeR]), brass()), 'wingHandle');
  screwG.add(feedScrew, wingHandle);

  // ── 드릴 축 그룹: 위치 (XA, Δy, ZC), rotation.y = −θ ──
  const spindleG = named(new THREE.Group(), 'spindleG');
  spindleG.position.set(XA, 0, ZC);
  const spindle = named(mesh(lathe(rodProfile(0.035, 1.02, 2.3), 32), steel()), 'spindle');
  const spindleCollar = named(mesh(lathe(rodProfile(0.055, 2.08, 2.12, 0, 0.004), 32), steel()), 'spindleCollar'); // 나사 위 끝에 얹힘
  const chuck = named(mesh(lathe(rodProfile(0.1, 1.02, 1.2, 0.004, 0.004), 40), steel()), 'chuck'); // 윗면이 나사 아래 끝에 닿음
  const chuckMark = mesh(new THREE.BoxGeometry(0.012, 0.14, 0.012), paint(0xf2b619)); // 노란 표시줄(회전이 보이게)
  chuckMark.position.set(0.1, 1.11, 0);
  chuck.add(chuckMark);
  // 드릴 날: 몸통 + 끝 원뿔(0.705~0.765, 끝이 아래) + 비스듬한 검은 띠 둘
  const tip = new THREE.ConeGeometry(0.02, 0.06, 24);
  tip.rotateX(Math.PI);
  tip.translate(0, 0.735, 0);
  const drillBit = named(mesh(merge([lathe(rodProfile(0.02, 0.765, 1.02), 32), tip]), steel({ roughness: 0.2 })), 'drillBit');
  const stripeB = drillStripe();
  stripeB.rotation.y = Math.PI;
  drillBit.add(drillStripe(), stripeB);
  // 크랭크: 허브 + 팔(θ = 0 에서 손잡이가 왼쪽 — 판화와 같음)
  const crankArm = named(
    mesh(
      merge([lathe(rodProfile(0.07, 2.2, 2.3), 40), box(-0.5, 0, 2.21, 2.29, -0.04, 0.04)]),
      paint(0xc8553d)
    ),
    'crankArm'
  );
  // 손잡이: 자루 + 머리(구를 y 로 2.5배)
  const grip = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 20);
  grip.translate(-0.47, 2.33, 0);
  const head = new THREE.SphereGeometry(0.04, 24, 16);
  head.scale(1, 2.5, 1);
  head.translate(-0.47, 2.47, 0);
  const crankHandle = named(mesh(merge([grip, head]), wood(0x7a4a2a)), 'crankHandle');
  spindleG.add(spindle, spindleCollar, chuck, drillBit, crankArm, crankHandle);

  // ── 공작물(고정): 받침 덩이 위 나무판, 미리 뚫은 구멍 + 바닥 짙은 원판 ──
  const wpShape = shapeFrom([
    [0, 0.07],
    [0.6, 0.07],
    [0.6, 0.47],
    [0, 0.47]
  ]);
  wpShape.holes.push(circlePath(0.3, 0.27, 0.024)); // 뚫린 자리(안은 아래 짙은 벽·바닥·마개가 채움)
  const wpGeo = extrude(wpShape, 0.1, 0.004, 32); // (x, z평면) 모양, 두께 0.1
  wpGeo.rotateX(Math.PI / 2); // y 0.56~0.66 로 눕힘
  wpGeo.translate(0, 0.61, 0);
  const workpiece = named(mesh(wpGeo, wood(0xc9a46a)), 'workpiece');
  // 구멍 표현(359 처럼): 마개(남은 나무) + 짙은 바닥 원판 + 짙은 벽(깊이만큼 늘어남) + 둘레 톱밥 — 세계 좌표(공작물은 고정)
  const holeCol = paint(0x2a1d12);
  const HX = 0.3;
  const plug = named(mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 1, 32).translate(0, 0.5, 0), wood(0xc9a46a)), 'holePlug');
  plug.position.set(HX, 0, ZC);
  const holeFloor = named(mesh(new THREE.CylinderGeometry(0.0222, 0.0222, 0.002, 32).translate(0, 0.001, 0), holeCol), 'holeFloor');
  holeFloor.position.set(HX, 0, ZC);
  const wallGeo = lathe(
    [
      [0.0225, 0],
      [0.0255, 0],
      [0.0255, 1],
      [0.0225, 1],
      [0.0225, 0]
    ],
    40,
    0,
    2 * Math.PI,
    60
  );
  const holeWall = named(mesh(wallGeo, holeCol), 'holeWall');
  holeWall.position.set(HX, 0, ZC);
  const sawdust = named(mesh(new THREE.BufferGeometry(), wood(0xe0c590)), 'sawdust');
  sawdust.position.set(HX, 0.66, ZC);
  let sawK = -1;
  const buildSawdust = (k: number): void => {
    const r0 = 0.0255;
    const r1 = r0 + 0.006 + 0.02 * k;
    const yt = 0.006 + 0.007 * k;
    const prof: [number, number][] = [
      [r0, -0.003],
      [r1, -0.003],
      [r1 - 0.002, 0.002],
      [r0 + (r1 - r0) * 0.4, yt],
      [r0, yt - 0.002],
      [r0, -0.003]
    ];
    sawdust.geometry.dispose();
    sawdust.geometry = lathe(prof, 36, 0, 2 * Math.PI, 60);
  };
  g.add(screwG, spindleG, workpiece, plug, holeFloor, holeWall, sawdust);

  // ── 표시: 회전 화살표(위에서 보아 시계, 수평) · 이송 화살표(노란 아래 화살표) ──
  const arrow = rotArrow(0.2, false); // 크랭크(뚫는 중)
  arrow.rotation.x = -Math.PI / 2;
  const handleArrowIn = rotArrow(0.2, false); // 날개 손잡이(다가감 — 위에서 보아 시계)
  handleArrowIn.rotation.x = -Math.PI / 2;
  const handleArrowOut = rotArrow(0.2, true); // 날개 손잡이(물러남 — 반시계)
  handleArrowOut.rotation.x = -Math.PI / 2;
  g.add(arrow, handleArrowIn, handleArrowOut);
  const feedArrow = named(new THREE.Group(), 'feedArrow');
  const faShaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 12), paint(0xf2b619));
  faShaft.position.y = -0.055;
  const faHead = new THREE.ConeGeometry(0.03, 0.04, 16);
  faHead.rotateX(Math.PI); // 아래를 향함
  const faHeadMesh = mesh(faHead, paint(0xf2b619));
  faHeadMesh.position.y = -0.13;
  feedArrow.add(faShaft, faHeadMesh);
  feedArrow.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(feedArrow, { kind: 'arrow' });
  feedArrow.position.set(0.52, 1.1, ZC);
  feedArrow.visible = false;
  g.add(feedArrow);

  // ── 이름표 8(이름표 표의 자리·대상) ──
  g.add(
    leaderTo(tag('크랭크', v(-0.93, 2.62, 0.5)), 'crankArm'),
    leaderTo(tag('날개 손잡이', v(-1.22, 2.08, 0.5)), 'wingHandle'),
    leaderTo(tag('C자 틀', v(-1.59, 1.5, 0.5)), 'frame'),
    leaderTo(tag('속 빈 나사', v(-1.77, 0.95, 0.5)), 'feedScrew'),
    leaderTo(tag('드릴 축', v(1.49, 2.62, 0.5)), 'spindle'),
    leaderTo(tag('암나사', v(1.3, 1.62, 0.5)), 'nutBoss'),
    leaderTo(tag('드릴 날', v(1.35, 1.0, 0.5)), 'drillBit'),
    leaderTo(tag('공작물', v(1.34, 0.45, 0.5)), 'workpiece')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State380 = state380(0);
  const apply = (): void => {
    st = state380(t);
    screwG.position.y = st.dy;
    screwG.rotation.y = -st.psi;
    spindleG.position.y = st.dy;
    spindleG.rotation.y = -st.theta;
    arrow.position.set(XA, 2.66 + st.dy, ZC);
    feedArrow.position.y = 1.1 + st.dy;
    feedArrow.visible = st.phase < 2;
    arrow.visible = st.phase === 1;
    handleArrowIn.visible = st.phase === 0;
    handleArrowOut.visible = st.phase === 2;
    handleArrowIn.position.set(XA, 2.11 + st.dy, ZC);
    handleArrowOut.position.set(XA, 2.11 + st.dy, ZC);
    // 구멍: 마개 윗면 P = 공작물 윗면 − 구멍 깊이 − 0.0025, 바닥 원판은 그 위 0.002(날 끝은 원판 위 0.0005)
    const top = K380.WORK_TOP;
    const has = st.hole > 0.0005;
    const P = has ? top - st.hole - 0.0025 : top;
    const bottom = top - 0.0995;
    plug.position.y = bottom;
    plug.scale.y = P - bottom;
    holeFloor.visible = has;
    holeFloor.position.y = P;
    const wallH = top - 0.001 - (P + 0.0005);
    holeWall.visible = has && wallH > 0.001;
    holeWall.position.y = P + 0.0005;
    holeWall.scale.y = Math.max(wallH, 0.0001);
    sawdust.visible = has;
    const k = Math.min(1, st.hole / 0.08);
    if (Math.abs(k - sawK) > 0.004) {
      buildSawdust(k);
      sawK = k;
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [1.7, 2.35, 4.75], target: [0, 1.42, 0.27] },
    notes: () => [
      { label: '단계', value: ['이송 나사로 다가감', '크랭크로 뚫는 중', '이송 나사로 물러남'][st.phase]! },
      { label: '크랭크', value: '뚫는 동안 세 바퀴' },
      { label: '이송', value: '나사 한 바퀴에 0.08(피치)' },
      { label: '구멍 깊이', value: st.hole.toFixed(3) },
      { label: '메모', value: '380 은 드릴 축이 속 빈 이송 나사 가운데를 지난다. 먼저 날개 손잡이로 나사를 돌려 드릴을 공작물 위까지 내려 보낸 뒤, 크랭크를 돌려 드릴로 뚫으며 나사를 조금씩 더 돌리고, 끝나면 나사를 거꾸로 돌려 올린다. 드릴 축은 나사 속에서 크랭크로 따로 돈다' },
      { label: '메모', value: '379 와 비교: 379 는 나사가 드릴 맞은편에서 공작물을 밀어 올리고, 380 은 공작물이 가만히 있고 드릴이 나사와 함께 내려온다. 판화보다 크랭크와 날개 손잡이를 짧게 해 전시 깊이 안에 넣었다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
