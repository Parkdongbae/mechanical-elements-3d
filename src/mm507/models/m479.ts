// 479 가스 저장 탱크 — 바닥 열린 통 A가 물탱크 B의 물에 엎어져 뜨고, 가스가 들어오면 추 C·C를 눌러 올라가고
// 나가면 내려온다. 줄 둘이 도르래를 넘어 통 어깨 귀와 추 고리를 잇는다(판화 479번, 설계표 docs/mm507-sheets/479.md).
// 사용자 질문: 가스가 드나드는 것을 무엇이 조절하는지 안 보였다 → 두 관에 손잡이 밸브를 보충(원문·판화에 없음). 열린 만큼만 가스가 흐르고 닫히면 멈춘다.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, pulley, ropeAround, shaftZ, tag } from '../kit';
import { flowArrow479 } from '../kit/k479';
import { copper, darkSteel, glass, glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { setMM } from '../kit/mm';

const ZC = 0.45; // 기구 가운데 깊이(자른 면)
const PULLEY_Y = 2.95; // 도르래 축 높이
const RC = 0.18; // 줄이 V 홈 두 벽에 얹히는 중심 반지름
const Y_LOW = 1.62; // 맨 아래 어깨 높이
const LIFT = 0.70; // 통 오르내림
const DOME_CY = -0.82091; // 지붕 원호 중심 y(통 그룹 좌표)
const DOME_O = 1.04091; // 지붕 바깥 원호 반지름
const DOME_I = 1.02091; // 지붕 안쪽 원호 반지름

const yo = (r: number): number => DOME_CY + Math.sqrt(DOME_O * DOME_O - r * r);
const yi = (r: number): number => DOME_CY + Math.sqrt(DOME_I * DOME_I - r * r);
const frac = (x: number): number => x - Math.floor(x);
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** x0~x1, y0~y1, z0~z1 상자 지오메트리 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 두께 없는 사각 판(z 고정) */
function plane(x0: number, x1: number, y0: number, y1: number, z: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  return mesh(geo, glass(0x2f86e0, 0.65));
}

/** 닫힌 식 운동: tc = t mod 10, g(s) = s − sin(2πs)/(2π) */
const g01 = (s: number): number => s - (Math.sin(2 * Math.PI * s)) / (2 * Math.PI);

/** 밸브 가운데 |x| · 여닫는 데 걸리는 시간 */
const VX = 1.32;
const TV = 0.5;
const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** 시작 시각 t0 부터 4 초 동안 일하는 밸브의 열린 정도(0 닫힘 ~ 1 열림) */
const valveOpen = (tc: number, t0: number): number => ease((tc - t0) / TV) * (1 - ease((tc - t0 - 4 + TV) / TV));

interface S479 {
  tc: number;
  U: number;
  ys: number;
  yc: number;
  th: number;
  /** 밸브가 열린 정도 · 지금까지 들어온/나간 양(통 한 번 채우는 양 = 1) */
  vIn: number;
  vOut: number;
  qIn: number;
  qOut: number;
}

function state479(t: number): S479 {
  const tc = ((t % 10) + 10) % 10;
  const U = tc < 4 ? g01(tc / 4) : tc < 5 ? 1 : tc < 9 ? 1 - g01((tc - 5) / 4) : 0;
  const ys = Y_LOW + LIFT * U;
  const n = Math.floor(t / 10);
  return {
    tc,
    U,
    ys,
    yc: 4.21 - ys,
    th: (ys - Y_LOW) / RC,
    vIn: valveOpen(tc, 0),
    vOut: valveOpen(tc, 5),
    qIn: n + (tc < 4 ? g01(tc / 4) : 1),
    qOut: n + (tc < 5 ? 0 : tc < 9 ? g01((tc - 5) / 4) : 1)
  };
}

export default function buildM479(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 바닥(돌빛, 한 메시): 뒤 덩이 + 앞 아래 턱 + 앞 위 조각 셋(가스관 틈)
  const floorSlab = mesh(
    merge([
      box(-1.10, 1.10, 0.18, 0.36, -0.25, 0.30),
      box(-1.50, -1.10, 0.18, 0.36, -0.25, 0.25), // 양 끝은 밸브 자리만큼 앞을 비운다
      box(1.10, 1.50, 0.18, 0.36, -0.25, 0.25),
      box(-1.10, 1.10, 0.18, 0.22, 0.30, 0.45),
      box(-1.10, -0.182, 0.32, 0.36, 0.30, 0.45),
      box(-0.078, 0.078, 0.32, 0.36, 0.30, 0.45),
      box(0.182, 1.10, 0.32, 0.36, 0.30, 0.45)
    ]),
    paint(0x8d8170)
  );
  floorSlab.name = 'floorSlab';
  g.add(floorSlab);

  // 탱크 B 벽(벽돌색, 한 메시): 옆벽·바깥 단(좌우) + 뒤벽
  const tankB = mesh(
    merge([
      box(0.72, 0.92, 0.36, 1.50, -0.25, 0.45),
      box(-0.92, -0.72, 0.36, 1.50, -0.25, 0.45),
      box(0.92, 1.50, 1.36, 1.50, -0.25, 0.45),
      box(-1.50, -0.92, 1.36, 1.50, -0.25, 0.45),
      box(-0.72, 0.72, 0.36, 1.50, -0.25, -0.21)
    ]),
    paint(0xa4523a)
  );
  tankB.name = 'tankB';
  g.add(tankB);

  // 벽돌 줄눈(한 메시, 좌우)
  const brickGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (let k = 0; k <= 6; k++) {
      const yc = 0.50 + 0.14 * k;
      brickGeos.push(box(sx < 0 ? -0.91 : 0.73, sx < 0 ? -0.73 : 0.91, yc - 0.006, yc + 0.006, 0.449, 0.453));
    }
  }
  const brickLines = mesh(merge(brickGeos), paint(0xd8c8b0));
  brickLines.name = 'brickLines';
  g.add(brickLines);

  // 물(두께 없는 판): 안쪽은 가스에 눌려 0.06 낮다
  const waterInner = plane(-0.62, 0.62, 0.36, 1.24, 0.44);
  waterInner.name = 'waterInner';
  const waterOuterR = plane(0.62, 0.72, 0.36, 1.30, 0.44);
  waterOuterR.name = 'waterOuterR';
  const waterOuterL = plane(-0.72, -0.62, 0.36, 1.30, 0.44);
  waterOuterL.name = 'waterOuterL';
  g.add(waterInner, waterOuterR, waterOuterL);

  // 물 면 줄(한 메시): 안쪽 1.24, 바깥 1.30
  const levelLines = mesh(
    merge([
      box(-0.615, 0.615, 1.236, 1.244, 0.4405, 0.4425),
      box(0.645, 0.715, 1.296, 1.304, 0.4405, 0.4425),
      box(-0.715, -0.645, 1.296, 1.304, 0.4405, 0.4425)
    ]),
    paint(0xeaf6ff)
  );
  levelLines.name = 'levelLines';
  g.add(levelLines);

  // 통 A 묶음(어깨가 0)
  const vesselGroup = new THREE.Group();
  vesselGroup.name = 'vesselGroup';
  g.add(vesselGroup);

  // 몸: 뒤 반쪽 라테(바깥벽→지붕→안벽 닫힌 단면), 자른 면 z 0.448
  const prof: V2[] = [[0.62, -1.22], [0.64, -1.22], [0.64, 0]];
  for (let k = 1; k <= 12; k++) {
    const r = 0.64 * (1 - k / 12);
    prof.push([r, yo(r)]);
  }
  for (let k = 0; k <= 12; k++) {
    const r = 0.62 * (k / 12);
    prof.push([r, yi(r)]);
  }
  prof.push([0.62, -1.22]);
  const vesselGeo = lathe(prof, 72, Math.PI / 2, Math.PI);
  vesselGeo.translate(0, 0, 0.448);
  const vesselA = mesh(vesselGeo, paint(0x3d7f8f));
  vesselA.name = 'vesselA';
  vesselGroup.add(vesselA);

  // 자른 면(주황): 벽 단면 다각형, z 0.446~0.456
  const cutPts: V2[] = [[-0.64, -1.22], [-0.64, 0]];
  for (let k = 0; k <= 24; k++) {
    const x = -0.64 + (1.28 * k) / 24;
    cutPts.push([x, yo(Math.abs(x))]);
  }
  cutPts.push([0.64, -1.22], [0.62, -1.22]);
  for (let k = 0; k <= 24; k++) {
    const x = 0.62 - (1.24 * k) / 24;
    cutPts.push([x, yi(Math.abs(x))]);
  }
  cutPts.push([-0.62, -1.22]);
  const cutGeo = extrude(shapeFrom(cutPts), 0.01);
  cutGeo.translate(0, 0, 0.451);
  const vesselCut = mesh(cutGeo, paint(0xf08c1e));
  vesselCut.name = 'vesselCut';
  vesselGroup.add(vesselCut);

  // 귀 둘: 줄 끝 자리 (±0.66, 0, 0.45)
  const lugGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  lugGeo.translate(0.655, -0.03, ZC);
  const lugR = mesh(lugGeo, darkSteel());
  lugR.name = 'lugR';
  const lugGeoL = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  lugGeoL.translate(-0.655, -0.03, ZC);
  const lugL = mesh(lugGeoL, darkSteel());
  lugL.name = 'lugL';
  vesselGroup.add(lugR, lugL);

  // 지붕 가스(노랑): 안 지붕과 밑동 사이
  const domePts: V2[] = [[-0.62, -0.0098], [0.62, -0.0098]];
  for (let k = 0; k <= 24; k++) {
    const x = 0.62 - (1.24 * k) / 24;
    domePts.push([x, yi(Math.abs(x))]);
  }
  const domeGeo = new THREE.ShapeGeometry(shapeFrom(domePts));
  domeGeo.translate(0, 0, 0.437);
  const gasDome = mesh(domeGeo, glass(0xf6c93a, 0.4));
  gasDome.name = 'gasDome';
  vesselGroup.add(gasDome);

  // 통 속 가스 판: 밑은 안쪽 물 면 1.24, 위는 y_s − 0.0098
  const gasBody = mesh(new THREE.PlaneGeometry(1.24, 1), glass(0xf6c93a, 0.4));
  gasBody.name = 'gasBody';
  gasBody.position.z = 0.437;
  g.add(gasBody);

  // 가스관 둘(반투명 구리): 가로 + 굽은 구 + 세로를 한 메시로
  const pipeMat = copper();
  pipeMat.transparent = true;
  pipeMat.opacity = 0.62;
  pipeMat.depthWrite = false;
  const gasPipe = (side: 1 | -1): THREE.Mesh => {
    // 가로 관은 밸브 자리(|x| 1.24 ~ 1.40)에서 끊긴다
    const horizPart = (x0: number, x1: number): THREE.BufferGeometry => {
      const h = new THREE.CylinderGeometry(0.05, 0.05, x1 - x0, 24, 1, true);
      h.rotateZ(Math.PI / 2);
      h.translate((side * (x0 + x1)) / 2, 0.27, 0.36);
      return h;
    };
    const bend = new THREE.SphereGeometry(0.05, 16, 12);
    bend.translate(side * 0.13, 0.27, 0.36);
    const vert = new THREE.CylinderGeometry(0.05, 0.05, 1.11, 24, 1, true);
    vert.translate(side * 0.13, 0.825, 0.36);
    const p = mesh(merge([horizPart(0.13, VX - 0.08), horizPart(VX + 0.08, 1.62), bend, vert]), pipeMat);
    p.name = side < 0 ? 'pipeIn' : 'pipeOut';
    return p;
  };
  g.add(gasPipe(-1), gasPipe(1));

  // 관 바깥 끝 테(좌우): 관 끝에 씌우는 고리(안을 비워 관에 박히지 않게)
  const flangeRing = (side: 1 | -1): THREE.BufferGeometry => {
    const geo = lathe(tubeProfile(0.052, 0.08, 0, 0.04, 0.006), 36);
    geo.rotateZ(side * -Math.PI / 2);
    geo.translate(side * 1.60, 0.27, 0.36);
    return geo;
  };
  const pipeFlanges = mesh(merge([flangeRing(1), flangeRing(-1)]), darkSteel());
  pipeFlanges.name = 'pipeFlanges';
  g.add(pipeFlanges);

  // ── 밸브 둘(보충): 앞을 잘라 속이 보이는 몸통 + 홈 뚫린 마개 + 손잡이 ──
  // 마개의 홈이 관과 나란하면 열림, 90° 돌면 마개가 관을 막는다. 손잡이는 홈과 나란하다
  const arcShape = (a0: number, a1: number, r0: number, r1: number): THREE.Shape => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, r1, a0, a1, false);
    sh.absarc(0, 0, r0, a1, a0, true);
    sh.closePath();
    return sh;
  };
  const discZ = (r: number, z0: number, z1: number): THREE.BufferGeometry => {
    const c = new THREE.CylinderGeometry(r, r, z1 - z0, 48);
    c.rotateX(Math.PI / 2);
    c.translate(0, 0, (z0 + z1) / 2);
    return c;
  };
  const exZ = (sh: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry => {
    const e = extrude(sh, z1 - z0, 0, 32);
    e.translate(0, 0, (z0 + z1) / 2);
    return e;
  };
  const mkValve = (side: 1 | -1): THREE.Group => {
    const tagName = side < 0 ? 'In' : 'Out';
    const grp = new THREE.Group();
    grp.name = `valve${tagName}`;
    grp.position.set(side * VX, 0.27, 0);
    const gap = (42 * Math.PI) / 180; // 관이 드나드는 틈
    const body = mesh(
      merge([
        exZ(arcShape(gap, Math.PI - gap, 0.082, 0.108), 0.3, 0.42),
        exZ(arcShape(Math.PI + gap, 2 * Math.PI - gap, 0.082, 0.108), 0.3, 0.42),
        discZ(0.108, 0.288, 0.302),
        box(-0.06, 0.06, -0.092, -0.075, 0.3, 0.418).translate(0, -0.012, 0)
      ]),
      darkSteel()
    );
    body.name = `valveBody${tagName}`;
    const plug = new THREE.Group();
    plug.name = `valvePlug${tagName}`;
    const cut = Math.asin(0.036 / 0.077);
    const seg = (up: 1 | -1): THREE.Shape => {
      const sh = new THREE.Shape();
      const a0 = up > 0 ? cut : Math.PI + cut;
      sh.absarc(0, 0, 0.077, a0, a0 + Math.PI - 2 * cut, false);
      sh.closePath();
      return sh;
    };
    const plugMesh = mesh(merge([exZ(seg(1), 0.31, 0.414), exZ(seg(-1), 0.31, 0.414)]), paint(0xf2d23c));
    plugMesh.name = `valveCock${tagName}`;
    // 홈 뒤판은 짙은 색이라 홈이 또렷하다
    const plugBack = mesh(discZ(0.077, 0.304, 0.313), paint(0x5a3a20));
    plugBack.name = `valveBack${tagName}`;
    // 열렸을 때 손잡이는 탱크 쪽으로 눕는다
    const d = -side;
    const lever = mesh(
      merge([
        box(-0.014, 0.014, 0.042, 0.07, 0.41, 0.462),
        box(Math.min(-0.016 * d, 0.26 * d), Math.max(-0.016 * d, 0.26 * d), 0.036, 0.076, 0.458, 0.486)
      ]),
      paint(side < 0 ? 0x2fae5a : 0xd8432f)
    );
    lever.name = `valveLever${tagName}`;
    plug.add(plugMesh, plugBack, lever);
    grp.add(body, plug);
    g.add(grp);
    return plug;
  };
  const plugIn = mkValve(-1);
  const plugOut = mkValve(1);

  // 도르래 축 둘(뒤판에서 나옴) + 도르래 둘
  const axleL = shaftZ(-0.84, PULLEY_Y, 0.56, 0.026);
  axleL.name = 'axleL';
  const axleR = shaftZ(0.84, PULLEY_Y, 0.56, 0.026);
  axleR.name = 'axleR';
  g.add(axleL, axleR);
  const pulleyL = pulley(0.175, { width: 0.10, grooved: true, spokes: 0, hub: 0.028 });
  pulleyL.name = 'pulleyL';
  pulleyL.position.set(-0.84, PULLEY_Y, ZC);
  const pulleyR = pulley(0.175, { width: 0.10, grooved: true, spokes: 0, hub: 0.028 });
  pulleyR.name = 'pulleyR';
  pulleyR.position.set(0.84, PULLEY_Y, ZC);
  g.add(pulleyL, pulleyR);

  // 줄 둘(매 프레임 setPath)
  const ropeL = new Rope(0.016);
  ropeL.group.name = 'ropeL';
  const ropeR = new Rope(0.016);
  ropeR.group.name = 'ropeR';
  g.add(ropeL.group, ropeR.group);

  // 추 C 둘: 공 + 고리 + 노란 띠
  const mkWeight = (side: 1 | -1): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = side < 0 ? 'weightL' : 'weightR';
    const ball = mesh(new THREE.SphereGeometry(0.15, 28, 20), paint(0x3a3f47));
    ball.name = side < 0 ? 'ballL' : 'ballR';
    const ring = mesh(new THREE.TorusGeometry(0.025, 0.008, 10, 24), steel());
    ring.name = side < 0 ? 'ringL' : 'ringR';
    ring.position.y = 0.167;
    const band = mesh(new THREE.TorusGeometry(0.148, 0.008, 8, 40), paint(0xf2b619));
    band.rotation.x = Math.PI / 2;
    grp.add(ball, ring, band);
    grp.position.set(side * 1.02, 0, ZC);
    return grp;
  };
  const weightL = mkWeight(-1);
  const weightR = mkWeight(1);
  g.add(weightL, weightR);

  // 가스 점(구 r 0.02, 주황): 들어옴 18 / 나감 18 / 통 속 40
  const dotGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const dotMat = glow(0xffa21f, 0.8);
  const mkDots = (name: string, n: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = name;
    setMM(grp, { kind: 'flow' }); // 흐름 표시 점 — 부품 검사에서 뺀다(m431 과 같은 방식)
    for (let i = 0; i < n; i++) grp.add(mesh(dotGeo, dotMat));
    g.add(grp);
    return grp;
  };
  const dotsIn = mkDots('dotsIn', 18);
  const dotsOut = mkDots('dotsOut', 18);
  const dotsGas = mkDots('dotsGas', 40);

  // 들어오는·나가는 가스 점의 길(호장 2.8193)
  const inPath = [v3(-1.62, 0.27, 0.36), v3(-0.13, 0.27, 0.36), v3(-0.13, 1.38, 0.36), v3(-0.22, 1.58, 0.36)];
  const outPath = [v3(0.22, 1.58, 0.36), v3(0.13, 1.38, 0.36), v3(0.13, 0.27, 0.36), v3(1.62, 0.27, 0.36)];
  const PATH_LEN = 1.49 + 1.11 + Math.hypot(0.09, 0.2);
  /** 다각선 따라 호장 s(순환)의 점 */
  const walk = (path: THREE.Vector3[], s: number): THREE.Vector3 => {
    let d = s % PATH_LEN;
    if (d < 0) d += PATH_LEN;
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1]!;
      const b = path[k]!;
      const len = a.distanceTo(b);
      if (d <= len) return a.clone().lerp(b, d / len);
      d -= len;
    }
    return path[path.length - 1]!.clone();
  };

  // 흐름 화살표: 들어옴(초록, tc<4) · 나감(빨강, 5≤tc<9)
  const arrowIn = flowArrow479([v3(-1.95, 0.27, 0.40), v3(-1.68, 0.27, 0.40)], 0x2fae5a);
  arrowIn.name = 'arrowIn';
  const arrowInTop = flowArrow479([v3(-0.13, 1.42, 0.46), v3(-0.22, 1.60, 0.46)], 0x2fae5a);
  arrowInTop.name = 'arrowInTop';
  const arrowOut = flowArrow479([v3(1.68, 0.27, 0.40), v3(1.95, 0.27, 0.40)], 0xd8432f);
  arrowOut.name = 'arrowOut';
  const arrowOutTop = flowArrow479([v3(0.16, 1.62, 0.46), v3(0.13, 1.42, 0.46)], 0xd8432f);
  arrowOutTop.name = 'arrowOutTop';
  g.add(arrowIn, arrowInTop, arrowOut, arrowOutTop);

  // 이름표 11
  g.add(
    leaderTo(tag('A 통', v3(0.0, 2.92, 0.6)), 'vesselCut'),
    leaderTo(tag('B 물탱크', v3(-1.80, 1.2, 0.6)), 'tankB'),
    leaderTo(tag('C 왼쪽 추', v3(-1.94, 2.15, 0.6)), 'ballL'),
    leaderTo(tag('C 오른쪽 추', v3(1.91, 2.15, 0.6)), 'ballR'),
    leaderTo(tag('도르래', v3(1.70, 2.98, 0.6)), 'pulleyR'),
    leaderTo(tag('줄', v3(-1.65, 2.75, 0.6)), 'ropeL'),
    leaderTo(tag('가스 들어오는 관', v3(-1.8, 0.82, 0.7)), 'pipeIn'),
    leaderTo(tag('가스 나가는 관', v3(1.8, 0.82, 0.7)), 'pipeOut'),
    leaderTo(tag('탱크 물', v3(1.80, 1.2, 0.6)), 'waterOuterR'),
    leaderTo(tag('들어오는 밸브', v3(-1.15, 0.03, 0.9)), 'valveLeverIn'),
    leaderTo(tag('나가는 밸브', v3(1.15, 0.03, 0.9)), 'valveLeverOut')
  );

  /** 모든 자세를 t의 닫힌 식으로 다시 계산 */
  const apply = (): void => {
    const st = state479(t);
    vesselGroup.position.y = st.ys;
    weightL.position.y = st.yc - 0.20;
    weightR.position.y = st.yc - 0.20;
    pulleyR.rotation.z = -st.th;
    pulleyL.rotation.z = st.th;
    ropeL.setPath(ropeAround({ p: [-1.02, st.yc], w: ZC }, [{ c: [-0.84, PULLEY_Y], r: RC, ccw: false, w: ZC }], { p: [-0.66, st.ys], w: ZC }));
    ropeR.setPath(ropeAround({ p: [0.66, st.ys], w: ZC }, [{ c: [0.84, PULLEY_Y], r: RC, ccw: false, w: ZC }], { p: [1.02, st.yc], w: ZC }));
    const gasH = st.ys - 0.0098 - 1.24;
    gasBody.scale.y = gasH;
    gasBody.position.y = 1.24 + gasH / 2;
    // 밸브: 닫히면 손잡이가 위로 선다
    plugIn.rotation.z = (1 - st.vIn) * (Math.PI / 2);
    plugOut.rotation.z = -(1 - st.vOut) * (Math.PI / 2);
    const inPhase = st.vIn > 0.3;
    const outPhase = st.vOut > 0.3;
    arrowIn.visible = arrowInTop.visible = inPhase;
    arrowOut.visible = arrowOutTop.visible = outPhase;
    // 관 속 가스 점: 흘러간 양만큼만 나아가므로 밸브가 닫히면 멈춰 있다. 마개에 막힌 자리의 점은 숨긴다
    const pipeDots = (grp: THREE.Group, path: THREE.Vector3[], q: number, side: 1 | -1, vOpen: number): void => {
      grp.children.forEach((d, j) => {
        d.position.copy(walk(path, (PATH_LEN * j) / 18 + 2 * q));
        d.visible = !(vOpen < 0.75 && d.position.y < 0.4 && Math.abs(d.position.x - side * VX) < 0.1);
      });
    };
    pipeDots(dotsIn, inPath, st.qIn, -1, st.vIn);
    pipeDots(dotsOut, outPath, st.qOut, 1, st.vOut);
    dotsGas.children.forEach((d, i) => {
      d.position.set(-0.55 + 1.10 * frac(0.618034 * i) + 0.02 * Math.sin(1.3 * t + i), 1.28 + (1.04 * (i + 0.5)) / 40, 0.442);
      d.visible = d.position.y < st.ys - 0.03;
    });
  };
  apply();

  // 첫 setPath 뒤 줄 색을 밝은 삼베색으로
  for (const r of [ropeL, ropeR]) {
    r.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh === true && m.material instanceof THREE.MeshStandardMaterial) m.material.color.set(0xf0e2b8);
    });
  }

  return {
    group: g,
    view: { pos: [0.0, 1.85, 6.3], target: [0.0, 1.66, 0.3] },
    notes: () => {
      const st = state479(t);
      return [
        { label: '지금', value: st.tc < 4 ? '가스가 들어와 통이 올라감' : st.tc < 5 ? '가득 참' : st.tc < 9 ? '가스가 나가 통이 내려감' : '가스가 적음' },
        { label: '들어오는 밸브', value: st.vIn > 0.99 ? '열림' : st.vIn < 0.01 ? '닫힘' : '돌리는 중' },
        { label: '나가는 밸브', value: st.vOut > 0.99 ? '열림' : st.vOut < 0.01 ? '닫힘' : '돌리는 중' },
        { label: '저장한 가스', value: ((100 * (st.ys - 1.24)) / 1.08).toFixed(0) + ' 퍼센트' },
        { label: '가스를 누르는 무게', value: '30 킬로그램(통 100 빼기 추 두 개 70)' },
        { label: '메모', value: '추를 더하면 누르는 무게가 줄어 압력이 낮아지고, 추를 줄이면 압력이 높아진다' },
        { label: '메모', value: '통 아래 끝이 늘 물에 잠겨 있어서 가스가 새지 않는다. 가스가 물을 눌러 통 안쪽 물 면이 바깥보다 낮다' },
        { label: '메모', value: '밸브는 가스의 흐름을 여닫고, 추는 가스의 압력을 정한다. 들어오는 가스가 나가는 가스보다 많으면 통이 올라가고, 적으면 내려간다' },
        { label: '메모', value: '원문과 판화에는 밸브가 없다. 가스를 넣고 빼는 것을 조절하는 모습을 보이려고 보충했고, 알아보기 쉽게 두 밸브를 번갈아 연다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
