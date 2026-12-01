// 480 가운데 관식 가스 저장 탱크 — 통 A 에 고정된 관 a 가 탱크 한가운데의 고정 관 b 를 감싸 미끄러져,
// 통이 기울지 않고 똑바로만 오르내린다. 가스가 들어오면 올라가고 나가면 내려간다(판화 480번, 설계표 docs/mm507-sheets/480.md).
// 사용자 요청: 479 와 같은 손잡이 밸브를 두 관에 보충(원문·판화에 없음). 오른쪽이 들어오는 쪽이다.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { VX479 as VX, gasValve479, valveOpen479 } from '../kit/k479';
import { flowArrow480 } from '../kit/k480';
import { setMM } from '../kit/mm';
import { copper, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const Y_LOW = 1.69; // 맨 아래 어깨 높이
const LIFT = 0.72; // 통 오르내림

/** 지붕 원호(통 그룹 좌표): 가운데 점 (0, −0.7875), 바깥 반지름² 1.055756 · 안쪽 1.015056 */
const yo = (r: number): number => -0.7875 + Math.sqrt(1.055756 - r * r);
const yi = (r: number): number => -0.7875 + Math.sqrt(1.015056 - r * r);
const frac = (x: number): number => x - Math.floor(x);
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** x0~x1, y0~y1, z0~z1 상자 지오메트리 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 두께 없는 사각 판(z 고정) — 물 */
function plane(x0: number, x1: number, y0: number, y1: number, z: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  return mesh(geo, glass(0x2f86e0, 0.65));
}

/** 닫힌 식 운동: tc = t mod 10, g(s) = s − sin(2πs)/(2π) */
const g01 = (s: number): number => s - (Math.sin(2 * Math.PI * s)) / (2 * Math.PI);

interface S480 {
  tc: number;
  U: number;
  ys: number;
  /** 밸브가 열린 정도 · 지금까지 들어온/나간 양(통 한 번 채우는 양 = 1) */
  vIn: number;
  vOut: number;
  qIn: number;
  qOut: number;
}

function state480(t: number): S480 {
  const tc = ((t % 10) + 10) % 10;
  const U = tc < 4 ? g01(tc / 4) : tc < 5 ? 1 : tc < 9 ? 1 - g01((tc - 5) / 4) : 0;
  const ys = Y_LOW + LIFT * U;
  const n = Math.floor(t / 10);
  return {
    tc,
    U,
    ys,
    vIn: valveOpen479(tc, 0),
    vOut: valveOpen479(tc, 5),
    qIn: n + (tc < 4 ? g01(tc / 4) : 1),
    qOut: n + (tc < 5 ? 0 : tc < 9 ? g01((tc - 5) / 4) : 1)
  };
}

export default function buildM480(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 바닥(돌빛, 한 메시): 뒤 덩이 + 앞 아래 턱(좌우) + 앞 위 조각 넷 — 가스관 틈과 턱 사이 홈
  const floorSlab = mesh(
    merge([
      box(-1.10, 1.10, 0.18, 0.40, -0.25, 0.30),
      box(-1.50, -1.10, 0.18, 0.40, -0.25, 0.25), // 양 끝은 밸브 자리만큼 앞을 비운다
      box(1.10, 1.50, 0.18, 0.40, -0.25, 0.25),
      box(0.09, 1.10, 0.18, 0.22, 0.30, 0.45),
      box(-1.10, -0.09, 0.18, 0.22, 0.30, 0.45),
      box(0.382, 1.10, 0.32, 0.40, 0.30, 0.45),
      box(0.09, 0.278, 0.32, 0.40, 0.30, 0.45),
      box(-0.278, -0.09, 0.32, 0.40, 0.30, 0.45),
      box(-1.10, -0.382, 0.32, 0.40, 0.30, 0.45)
    ]),
    paint(0x8d8170)
  );
  floorSlab.name = 'floorSlab';
  g.add(floorSlab);

  // 탱크 B 벽(벽돌색, 한 메시): 옆벽·바깥 단(좌우) + 뒤벽
  const tankB = mesh(
    merge([
      box(0.76, 0.96, 0.40, 1.50, -0.25, 0.45),
      box(-0.96, -0.76, 0.40, 1.50, -0.25, 0.45),
      box(0.96, 1.50, 1.36, 1.50, -0.25, 0.45),
      box(-1.50, -0.96, 1.36, 1.50, -0.25, 0.45),
      box(-0.76, 0.76, 0.40, 1.50, -0.25, -0.23)
    ]),
    paint(0xa4523a)
  );
  tankB.name = 'tankB';
  g.add(tankB);

  // 벽돌 줄눈(한 메시, 좌우)
  const brickGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (let k = 0; k <= 6; k++) {
      const yc = 0.54 + 0.14 * k;
      brickGeos.push(box(sx < 0 ? -0.95 : 0.77, sx < 0 ? -0.77 : 0.95, yc - 0.006, yc + 0.006, 0.449, 0.453));
    }
  }
  const brickLines = mesh(merge(brickGeos), paint(0xd8c8b0));
  brickLines.name = 'brickLines';
  g.add(brickLines);

  // 고정 관 b(밝은 강철, 통짜 — 위가 막힘, 받침까지 내려가 바닥에 박힘) + 발
  const tubeBGeo = lathe(rodProfile(0.09, 0.18, 3.05), 48);
  tubeBGeo.translate(0, 0, 0.45);
  const tubeB = mesh(tubeBGeo, steel());
  tubeB.name = 'tubeB';
  const footGeo = lathe(rodProfile(0.20, 0.18, 0.215), 48);
  footGeo.translate(0, 0, 0.45);
  const tubeBFoot = mesh(footGeo, darkSteel());
  tubeBFoot.name = 'tubeBFoot';
  g.add(tubeB, tubeBFoot);

  // 물(두께 없는 판, 좌우): 안쪽이 가스에 눌려 바깥보다 0.06 낮다
  const waterInnerR = plane(0.12, 0.64, 0.40, 1.28, 0.44);
  waterInnerR.name = 'waterInnerR';
  const waterInnerL = plane(-0.64, -0.12, 0.40, 1.28, 0.44);
  waterInnerL.name = 'waterInnerL';
  const waterOuterR = plane(0.64, 0.76, 0.40, 1.34, 0.44);
  waterOuterR.name = 'waterOuterR';
  const waterOuterL = plane(-0.76, -0.64, 0.40, 1.34, 0.44);
  waterOuterL.name = 'waterOuterL';
  const waterGapR = plane(0.09, 0.12, 0.40, 1.34, 0.44);
  waterGapR.name = 'waterGapR';
  const waterGapL = plane(-0.12, -0.09, 0.40, 1.34, 0.44);
  waterGapL.name = 'waterGapL';
  g.add(waterInnerR, waterInnerL, waterOuterR, waterOuterL, waterGapR, waterGapL);

  // 물 면 줄(한 메시): 안쪽 1.28, 바깥 1.34(좌우)
  const levelLines = mesh(
    merge([
      box(0.125, 0.635, 1.276, 1.284, 0.4405, 0.4425),
      box(-0.635, -0.125, 1.276, 1.284, 0.4405, 0.4425),
      box(0.665, 0.755, 1.336, 1.344, 0.4405, 0.4425),
      box(-0.755, -0.665, 1.336, 1.344, 0.4405, 0.4425)
    ]),
    paint(0xeaf6ff)
  );
  levelLines.name = 'levelLines';
  g.add(levelLines);

  // 통 A 묶음(어깨가 그룹 y 0)
  const vesselGroup = new THREE.Group();
  vesselGroup.name = 'vesselGroup';
  g.add(vesselGroup);

  // 몸: 뒤 반쪽 라테 — 바깥벽→지붕 바깥 원호→지붕 안쪽 원호→안벽 닫힌 단면, z 0.448
  const prof: V2[] = [[0.64, -1.25], [0.66, -1.25], [0.66, 0]];
  for (let k = 1; k <= 12; k++) {
    const r = 0.66 - 0.045 * k;
    prof.push([r, yo(r)]);
  }
  for (let k = 0; k <= 12; k++) {
    const r = 0.12 + (0.52 * k) / 12;
    prof.push([r, yi(r)]);
  }
  prof.push([0.64, -1.25]);
  const vesselGeo = lathe(prof, 72, Math.PI / 2, Math.PI);
  vesselGeo.translate(0, 0, 0.448);
  const vesselA = mesh(vesselGeo, paint(0x3d7f8f));
  vesselA.name = 'vesselA';
  vesselGroup.add(vesselA);

  // 자른 면(주황): 오른쪽 = 위 profile 그대로, 왼쪽 = x 부호 바꾸고 차례 뒤집음, z 0.446~0.456
  const cutL = prof.slice().reverse().map(([x, y]) => [-x, y] as V2);
  const cutGeo = extrude([shapeFrom(prof), shapeFrom(cutL)], 0.01);
  cutGeo.translate(0, 0, 0.451);
  const vesselCut = mesh(cutGeo, paint(0xf08c1e));
  vesselCut.name = 'vesselCut';
  vesselGroup.add(vesselCut);

  // 관 a(빨강): 뒤 반쪽 라테(안 0.093 · 바깥 0.12, y −1.25 ~ 0.26), z 0.448
  const tubeAGeo = lathe(tubeProfile(0.093, 0.12, -1.25, 0.26), 48, Math.PI / 2, Math.PI);
  tubeAGeo.translate(0, 0, 0.448);
  const tubeA = mesh(tubeAGeo, paint(0xd8432f));
  tubeA.name = 'tubeA';
  vesselGroup.add(tubeA);

  // 관 a 자른 면(노랑 사각, 좌우)
  const tubeACut = mesh(
    merge([
      box(0.093, 0.12, -1.25, 0.26, 0.446, 0.456),
      box(-0.12, -0.093, -1.25, 0.26, 0.446, 0.456)
    ]),
    paint(0xffd23e)
  );
  tubeACut.name = 'tubeACut';
  vesselGroup.add(tubeACut);

  // 지침 팔 + 지침 — 통에 붙어 오르내리며 오른쪽 눈금자를 가리킨다
  const pointerArm = mesh(box(0.65, 1.00, -0.04, -0.02, 0.36, 0.40), darkSteel());
  pointerArm.name = 'pointerArm';
  vesselGroup.add(pointerArm);
  const pointerGeo = extrude(shapeFrom([[1.0, -0.06], [1.09, -0.03], [1.0, 0]]), 0.04);
  pointerGeo.translate(0, 0, 0.38);
  const pointer = mesh(pointerGeo, paint(0xd8261c));
  pointer.name = 'pointer';
  vesselGroup.add(pointer);

  // 지붕 가스(노랑, 두께 없는 판): 안쪽 물 면 −0.0094 와 안 지붕 사이(좌우)
  const domeR: V2[] = [[0.12, -0.0094], [0.64, -0.0094]];
  for (let k = 0; k <= 12; k++) {
    const x = 0.64 - (0.52 * k) / 12;
    domeR.push([x, yi(x)]);
  }
  const domeGeoR = new THREE.ShapeGeometry(shapeFrom(domeR));
  domeGeoR.translate(0, 0, 0.437);
  const gasDomeR = mesh(domeGeoR, glass(0xf6c93a, 0.4));
  gasDomeR.name = 'gasDomeR';
  vesselGroup.add(gasDomeR);
  const domeGeoL = new THREE.ShapeGeometry(shapeFrom(domeR.slice().reverse().map(([x, y]) => [-x, y] as V2)));
  domeGeoL.translate(0, 0, 0.437);
  const gasDomeL = mesh(domeGeoL, glass(0xf6c93a, 0.4));
  gasDomeL.name = 'gasDomeL';
  vesselGroup.add(gasDomeL);

  // 통 속 가스 판(좌우): 아래 안쪽 물 면 1.28, 위 y_s − 0.0094 — scale.y 로 늘어난다
  const gasBodyR = mesh(new THREE.PlaneGeometry(0.52, 1), glass(0xf6c93a, 0.4));
  gasBodyR.name = 'gasBodyR';
  gasBodyR.position.set(0.38, 0, 0.437);
  const gasBodyL = mesh(new THREE.PlaneGeometry(0.52, 1), glass(0xf6c93a, 0.4));
  gasBodyL.name = 'gasBodyL';
  gasBodyL.position.set(-0.38, 0, 0.437);
  g.add(gasBodyR, gasBodyL);

  // 가스관 둘(반투명 구리 — 속 가스 점이 보임): 오른쪽 들어옴 pipeIn, 왼쪽 나감 pipeOut(479 와 좌우 반대)
  const pipeMat = copper();
  pipeMat.transparent = true;
  pipeMat.opacity = 0.62;
  pipeMat.depthWrite = false;
  const gasPipe = (side: 1 | -1): THREE.Mesh => {
    // 가로 관 x 0.33~1.62 는 밸브 자리(|x| 1.24 ~ 1.40)에서 끊긴다
    const horizPart = (x0: number, x1: number): THREE.BufferGeometry => {
      const h = new THREE.CylinderGeometry(0.05, 0.05, x1 - x0, 24, 1, true);
      h.rotateZ(Math.PI / 2);
      h.translate((side * (x0 + x1)) / 2, 0.27, 0.36);
      return h;
    };
    const bend = new THREE.SphereGeometry(0.05, 16, 12); // 꺾이는 곳
    bend.translate(side * 0.33, 0.27, 0.36);
    const vert = new THREE.CylinderGeometry(0.05, 0.05, 1.19, 24, 1, true); // 세로 y 0.27~1.46
    vert.translate(side * 0.33, 0.865, 0.36);
    const p = mesh(merge([horizPart(0.33, VX - 0.08), horizPart(VX + 0.08, 1.62), bend, vert]), pipeMat);
    p.name = side > 0 ? 'pipeIn' : 'pipeOut';
    return p;
  };
  g.add(gasPipe(1), gasPipe(-1));

  // 관 바깥 끝 테(좌우): x 1.60~1.64. 가스가 지나가게 가운데가 뚫린 고리
  const flangeGeo = (side: 1 | -1): THREE.BufferGeometry => {
    const geo = lathe(tubeProfile(0.052, 0.08, 0, 0.04, 0.006), 36);
    geo.rotateZ(side * -Math.PI / 2);
    geo.translate(side * 1.60, 0.27, 0.36);
    return geo;
  };
  const pipeFlanges = mesh(merge([flangeGeo(1), flangeGeo(-1)]), darkSteel());
  pipeFlanges.name = 'pipeFlanges';
  g.add(pipeFlanges);

  // 밸브 둘(보충): 479 와 같은 손잡이 밸브. 오른쪽이 들어옴
  const valveIn = gasValve479(1, 'In');
  const valveOut = gasValve479(-1, 'Out');
  g.add(valveIn.group, valveOut.group);

  // 눈금자(판화에 없는 보충): 오른쪽 단 위에 섬 + 눈금 다섯
  const ruler = mesh(box(1.10, 1.24, 1.50, 2.62, 0.34, 0.40), wood(0xe6d3a3));
  ruler.name = 'ruler';
  g.add(ruler);
  const markGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 4; k++) {
    const ym = 1.66 + 0.18 * k;
    markGeos.push(box(1.10, 1.18, ym - 0.007, ym + 0.007, 0.399, 0.403));
  }
  const rulerMarks = mesh(merge(markGeos), paint(0x1a1a1a));
  rulerMarks.name = 'rulerMarks';
  g.add(rulerMarks);

  // 가스 점(구 r 0.02, 주황): 들어옴 18 · 나감 18 · 통 속 40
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

  // 들어오는·나가는 가스 점의 길(호장 2.6546)
  const inPath = [v3(1.62, 0.27, 0.36), v3(0.33, 0.27, 0.36), v3(0.33, 1.46, 0.36), v3(0.40, 1.62, 0.36)];
  const outPath = [v3(-0.40, 1.62, 0.36), v3(-0.33, 1.46, 0.36), v3(-0.33, 0.27, 0.36), v3(-1.62, 0.27, 0.36)];
  const PATH_LEN = 1.29 + 1.19 + Math.hypot(0.07, 0.16);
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
  const arrowIn = flowArrow480([v3(1.95, 0.27, 0.40), v3(1.68, 0.27, 0.40)], 0x2fae5a);
  arrowIn.name = 'arrowIn';
  const arrowInTop = flowArrow480([v3(0.33, 1.49, 0.46), v3(0.38, 1.64, 0.46)], 0x2fae5a);
  arrowInTop.name = 'arrowInTop';
  const arrowOut = flowArrow480([v3(-1.68, 0.27, 0.40), v3(-1.95, 0.27, 0.40)], 0xd8432f);
  arrowOut.name = 'arrowOut';
  const arrowOutTop = flowArrow480([v3(-0.40, 1.64, 0.46), v3(-0.33, 1.49, 0.46)], 0xd8432f);
  arrowOutTop.name = 'arrowOutTop';
  g.add(arrowIn, arrowInTop, arrowOut, arrowOutTop);

  // 이름표 10(모두 leaderTo)
  g.add(
    leaderTo(tag('A 통', v3(-1.35, 1.98, 0.6)), 'vesselCut'),
    leaderTo(tag('B 물탱크', v3(-1.78, 1.2, 0.6)), 'tankB'),
    leaderTo(tag('a 움직이는 관', v3(1.05, 2.88, 0.6)), 'tubeACut'),
    leaderTo(tag('b 고정 관', v3(-0.88, 2.98, 0.6)), 'tubeB'),
    leaderTo(tag('가스 들어오는 관', v3(1.8, 0.82, 0.7)), 'pipeIn'),
    leaderTo(tag('가스 나가는 관', v3(-1.8, 0.82, 0.7)), 'pipeOut'),
    leaderTo(tag('탱크 물', v3(1.78, 1.2, 0.6)), 'waterOuterR'),
    leaderTo(tag('눈금자', v3(1.80, 2.05, 0.6)), 'ruler'),
    leaderTo(tag('들어오는 밸브', v3(1.15, 0.03, 0.9)), 'valveLeverIn'),
    leaderTo(tag('나가는 밸브', v3(-1.15, 0.03, 0.9)), 'valveLeverOut')
  );

  /** 모든 자세를 t의 닫힌 식으로 다시 계산 */
  const apply = (): void => {
    const st = state480(t);
    vesselGroup.position.y = st.ys;
    const gasH = st.ys - 0.0094 - 1.28;
    gasBodyR.scale.y = gasH;
    gasBodyR.position.y = 1.28 + gasH / 2;
    gasBodyL.scale.y = gasH;
    gasBodyL.position.y = 1.28 + gasH / 2;
    // 밸브: 닫히면 손잡이가 위로 선다
    valveIn.plug.rotation.z = -(1 - st.vIn) * (Math.PI / 2);
    valveOut.plug.rotation.z = (1 - st.vOut) * (Math.PI / 2);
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
    pipeDots(dotsIn, inPath, st.qIn, 1, st.vIn);
    pipeDots(dotsOut, outPath, st.qOut, -1, st.vOut);
    dotsGas.children.forEach((d, i) => {
      const dsgn = i % 2 === 0 ? 1 : -1;
      d.position.set(
        dsgn * (0.17 + 0.42 * frac(0.618034 * i)) + 0.015 * Math.sin(1.3 * t + i),
        1.32 + (1.06 * (i + 0.5)) / 40,
        0.442
      );
      d.visible = d.position.y < st.ys - 0.03;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.80, 6.1], target: [0.0, 1.62, 0.3] },
    notes: () => {
      const st = state480(t);
      return [
        { label: '지금', value: st.tc < 4 ? '가스가 들어와 통이 올라감' : st.tc < 5 ? '가득 참' : st.tc < 9 ? '가스가 나가 통이 내려감' : '가스가 적음' },
        { label: '들어오는 밸브', value: st.vIn > 0.99 ? '열림' : st.vIn < 0.01 ? '닫힘' : '돌리는 중' },
        { label: '나가는 밸브', value: st.vOut > 0.99 ? '열림' : st.vOut < 0.01 ? '닫힘' : '돌리는 중' },
        { label: '올라간 높이', value: (100 * st.U).toFixed(0) + ' 퍼센트' },
        { label: '관 a', value: '관 b 를 따라 ' + (0.72 * st.U).toFixed(2) + ' 미끄러져 올라감' },
        { label: '메모', value: '통에 고정된 관 a 가 탱크에 고정된 관 b 를 감싸고 미끄러져, 통이 기울지 않고 똑바로만 오르내린다' },
        { label: '메모', value: '통과 관 a 의 아래 끝이 늘 물에 잠겨 있어서 가스가 바깥으로도 관 b 쪽으로도 새지 않는다. 눈금자는 판화에 없는 보충' },
        { label: '메모', value: '밸브는 가스의 흐름을 여닫는다. 들어오는 가스가 나가는 가스보다 많으면 통이 올라가고, 적으면 내려간다' },
        { label: '메모', value: '원문과 판화에는 밸브가 없다. 가스를 넣고 빼는 것을 조절하는 모습을 보이려고 보충했고, 알아보기 쉽게 두 밸브를 번갈아 연다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
