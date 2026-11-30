// 379 휴대용 클램프 드릴(맞은편 나사) — C 자 틀 위 팔 끝 축받이의 드릴 축이 크랭크로 돌고,
// 맞은편 아래 팔 암나사를 꿰는 이송 나사가 크랭크의 절반 빠르기로 돌아 받침판·공작물을
// 드릴 날 쪽으로 밀어 올린다(드릴은 제자리에서 돌기만 한다).
// 설계표 docs/mm507-sheets/379.md · 키트 kit/k379.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K379, frame379, state379, threadHelix379, type State379 } from '../kit/k379';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const XA = K379.XA; // 축선 x
const ZC = K379.ZC; // 도는 부품 축 z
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

/** 드릴 날의 비스듬한 검은 띠(부분 나선 관, 축에서 30° 기울기 — 나선 홈 표시) */
function drillStripe(): THREE.Mesh {
  const r = 0.021;
  const y0 = 1.435;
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

export default function buildM379(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(frame379());

  // ── 드릴 축 그룹: 위치 (XA, 0, ZC), rotation.y = −θ ──
  const spindleG = named(new THREE.Group(), 'spindleG');
  spindleG.position.set(XA, 0, ZC);
  const spindle = named(mesh(lathe(rodProfile(0.035, 1.65, 2.34), 32), steel()), 'spindle');
  const collar = named(mesh(lathe(rodProfile(0.06, 2.15, 2.19, 0.004, 0.004), 32), steel()), 'collar'); // 축받이 윗면에 얹힘
  const chuck = named(mesh(lathe(rodProfile(0.06, 1.65, 1.77, 0.004, 0.004), 32), steel()), 'chuck'); // 윗면이 축받이 밑면에 닿음
  const chuckMark = mesh(new THREE.BoxGeometry(0.012, 0.1, 0.012), paint(0xf2b619)); // 노란 표시줄(돎이 보이게)
  chuckMark.position.set(0.06, 1.71, 0);
  chuck.add(chuckMark);
  // 드릴 날: 몸통 + 끝 원뿔(1.37~1.43, 끝 y 1.37) + 비스듬한 검은 띠 둘
  const tip = new THREE.ConeGeometry(0.02, 0.06, 24);
  tip.rotateX(Math.PI);
  tip.translate(0, 1.4, 0);
  const drillBit = named(mesh(merge([lathe(rodProfile(0.02, 1.43, 1.65), 32), tip]), steel({ roughness: 0.2 })), 'drillBit');
  const stripeB = drillStripe();
  stripeB.rotation.y = Math.PI;
  drillBit.add(drillStripe(), stripeB);
  // 크랭크: 허브 + 팔(θ = 0 에서 손잡이가 왼쪽 — 판화와 같음)
  const crankArm = named(
    mesh(merge([lathe(rodProfile(0.07, 2.26, 2.34), 40), box(-0.5, 0, 2.27, 2.33, -0.04, 0.04)]), paint(0xc8553d)),
    'crankArm'
  );
  // 손잡이: 자루(−0.47, 2.33~2.41) + 머리(구를 y 로 2.75배, 2.41~2.63)
  const grip = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 20);
  grip.translate(-0.47, 2.37, 0);
  const head = new THREE.SphereGeometry(0.04, 24, 16);
  head.scale(1, 2.75, 1);
  head.translate(-0.47, 2.52, 0);
  const crankHandle = named(mesh(merge([grip, head]), wood(0x7a4a2a)), 'crankHandle');
  spindleG.add(spindle, collar, chuck, drillBit, crankArm, crankHandle);

  // ── 이송 나사 그룹: 위치 (XA, Δy, ZC), rotation.y = +θ/2 ──
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(XA, 0, ZC);
  const feedScrew = named(new THREE.Group(), 'feedScrew');
  feedScrew.add(
    named(mesh(lathe(rodProfile(0.042, 0.41, 1.13), 32), steel()), 'feedScrewCore'),
    threadHelix379(0.042, 0.45, 1.11, K379.PITCH) // 나사산(바깥 0.05 = 암나사 구멍, 오른나사)
  );
  // T 손잡이: 가운데 공 + 가로대 + 양 끝 공 + 노란 띠(돎이 보이게)
  const bar = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 24);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, 0.41, 0);
  const ballC = new THREE.SphereGeometry(0.07, 24, 16);
  ballC.translate(0, 0.41, 0);
  const ballL = new THREE.SphereGeometry(0.06, 20, 14);
  ballL.translate(-0.44, 0.41, 0);
  const ballR = new THREE.SphereGeometry(0.06, 20, 14);
  ballR.translate(0.44, 0.41, 0);
  const tHandle = named(new THREE.Group(), 'tHandle');
  tHandle.add(named(mesh(merge([ballC, bar, ballL, ballR]), steel()), 'tHandleBody'));
  const band = new THREE.CylinderGeometry(0.034, 0.034, 0.04, 20);
  band.rotateZ(Math.PI / 2);
  const bandMesh = mesh(band, paint(0xf2b619));
  bandMesh.position.set(0.22, 0.41, 0);
  tHandle.add(bandMesh);
  screwG.add(feedScrew, tHandle);

  // ── 받침판(돌지 않음 — 나사 위 끝에 얹힌 회전 받침): 반지름 0.16, y 1.13~1.21 ──
  const padGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 48);
  padGeo.translate(XA, 1.17, ZC);
  const pad = named(mesh(padGeo, castIron()), 'pad');

  // ── 공작물(받침판 위 나무판): 미리 뚫은 구멍(반지름 0.03 통구멍) + 구멍 바닥 짙은 원판 ──
  const wpShape = shapeFrom([
    [-0.02, 0.07],
    [0.58, 0.07],
    [0.58, 0.47],
    [-0.02, 0.47]
  ]);
  wpShape.holes.push(circlePath(XA, ZC, 0.024)); // 뚫린 자리(안은 아래 짙은 벽·바닥·마개가 채움)
  const wpGeo = extrude(wpShape, 0.12, 0.004, 32); // (x, z평면) 모양, 두께 0.12
  wpGeo.rotateX(Math.PI / 2); // 눕힘
  wpGeo.translate(0, 1.27, 0); // y 1.21~1.33
  const workpiece = named(mesh(wpGeo, wood(0xc9a46a)), 'workpiece');
  // 구멍 표현(359 처럼): 마개(남은 나무, 윗면 P) + 짙은 바닥 원판 + 짙은 벽(깊이만큼 늘어남) + 둘레 톱밥 — 모두 세계 좌표
  const holeCol = paint(0x2a1d12);
  const plug = named(mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 1, 32).translate(0, 0.5, 0), wood(0xc9a46a)), 'holePlug');
  plug.position.set(XA, 0, ZC);
  const holeFloor = named(mesh(new THREE.CylinderGeometry(0.0222, 0.0222, 0.002, 32).translate(0, 0.001, 0), holeCol), 'holeFloor');
  holeFloor.position.set(XA, 0, ZC);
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
  holeWall.position.set(XA, 0, ZC);
  const sawdust = named(mesh(new THREE.BufferGeometry(), wood(0xe0c590)), 'sawdust');
  sawdust.position.set(XA, 0, ZC);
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
  g.add(screwG, spindleG, pad, workpiece, plug, holeFloor, holeWall, sawdust);

  // ── 표시: 회전 화살표(위에서 보아 시계, 수평) · 이송 화살표(노란 위 화살표, 1~13 초만) ──
  const arrow = rotArrow(0.2, false); // 크랭크(뚫는 중)
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(XA, 2.7, ZC);
  const handleArrowIn = rotArrow(0.2, true); // 손잡이(다가감 — 위에서 보아 반시계)
  handleArrowIn.rotation.x = -Math.PI / 2;
  const handleArrowOut = rotArrow(0.2, false); // 손잡이(물러남 — 시계)
  handleArrowOut.rotation.x = -Math.PI / 2;
  g.add(arrow, handleArrowIn, handleArrowOut);
  const feedArrow = named(new THREE.Group(), 'feedArrow');
  const faShaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 12), paint(0xf2b619));
  const faHeadMesh = mesh(new THREE.ConeGeometry(0.03, 0.04, 16), paint(0xf2b619)); // 위를 향한 화살촉
  faHeadMesh.position.y = 0.075;
  feedArrow.add(faShaft, faHeadMesh);
  feedArrow.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(feedArrow, { kind: 'arrow' });
  feedArrow.position.set(0.66, 1.3, ZC);
  feedArrow.visible = false;
  g.add(feedArrow);

  // ── 이름표 8(이름표 표의 자리·대상 그대로) ──
  g.add(
    leaderTo(tag('크랭크', v(-1.06, 2.62, 0.5)), 'crankArm'),
    leaderTo(tag('C자 틀', v(-1.37, 2.0, 0.5)), 'frame'),
    leaderTo(tag('받침판', v(-1.32, 1.3, 0.5)), 'pad'),
    leaderTo(tag('나사 손잡이', v(-0.93, 0.3, 0.5)), 'tHandle'),
    leaderTo(tag('드릴 축', v(1.35, 2.4, 0.5)), 'spindle'),
    leaderTo(tag('드릴 날', v(1.37, 1.7, 0.5)), 'drillBit'),
    leaderTo(tag('공작물', v(1.32, 1.15, 0.5)), 'workpiece'),
    leaderTo(tag('이송 나사', v(1.6, 0.7, 0.5)), 'feedScrew')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State379 = state379(0);
  const apply = (): void => {
    st = state379(t);
    spindleG.rotation.y = -st.theta;
    screwG.position.y = st.dy;
    screwG.rotation.y = st.psi;
    pad.position.y = st.dy;
    workpiece.position.y = st.dy;
    feedArrow.position.y = 1.3 + st.dy;
    feedArrow.visible = st.phase < 2;
    arrow.visible = st.phase === 1;
    handleArrowIn.visible = st.phase === 0;
    handleArrowOut.visible = st.phase === 2;
    handleArrowIn.position.set(XA, 0.54 + st.dy, ZC);
    handleArrowOut.position.set(XA, 0.54 + st.dy, ZC);
    // 구멍: 마개 윗면 P = 윗면 − 구멍 깊이 − 0.0025, 바닥 원판은 그 위 0.002(날 끝은 원판 위 0.0005)
    const top = K379.WORK_TOP0 + st.dy;
    const has = st.hole > 0.0005;
    plug.visible = true;
    const P = has ? top - st.hole - 0.0025 : top;
    const bottom = top - 0.1195;
    plug.position.y = bottom;
    plug.scale.y = P - bottom;
    holeFloor.visible = has;
    holeFloor.position.y = P;
    const wallH = top - 0.001 - (P + 0.0005);
    holeWall.visible = has && wallH > 0.001;
    holeWall.position.y = P + 0.0005;
    holeWall.scale.y = Math.max(wallH, 0.0001);
    sawdust.visible = has;
    sawdust.position.y = top;
    const k = Math.min(1, st.hole / 0.08);
    if (Math.abs(k - sawK) > 0.004) {
      buildSawdust(k);
      sawK = k;
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [1.7, 2.4, 4.75], target: [0, 1.47, 0.27] },
    notes: () => [
      { label: '단계', value: ['이송 나사로 다가감', '크랭크로 뚫는 중', '이송 나사로 물러남'][st.phase]! },
      { label: '크랭크', value: '뚫는 동안 세 바퀴' },
      { label: '이송', value: '나사 한 바퀴에 0.08(피치)' },
      { label: '구멍 깊이', value: st.hole.toFixed(3) },
      {
        label: '메모',
        value: '379 는 C 자 틀 위쪽에 드릴, 맞은편 아래쪽에 이송 나사가 있다. 먼저 이송 나사 손잡이를 돌려 공작물을 날 끝까지 올린 뒤, 크랭크를 돌려 드릴로 뚫으며 나사를 조금씩 더 돌려 밀어 올리고, 끝나면 나사를 거꾸로 돌려 내린다'
      },
      {
        label: '메모',
        value: '380 과 비교: 380 은 드릴 축이 속 빈 이송 나사 가운데를 지나, 공작물은 가만히 있고 드릴이 나사와 함께 내려간다. 판화보다 크랭크와 T 손잡이를 짧게 해 전시 깊이 안에 넣었다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
