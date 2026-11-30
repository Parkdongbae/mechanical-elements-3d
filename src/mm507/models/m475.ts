// 475 선저 배수 이젝터 — 증기 콕을 열면 노즐이 위(배출관 쪽)로 증기를 뿜어 방 D 의 공기를 몰아내고,
// 진공이 생겨 배 밑 물이 흡입관 B 로 올라와 노즐까지 차면 증기에 밀려 배출관 C 를 지나 왼쪽 바다 통으로 쏟아진다. 움직이는 부품은 콕 손잡이뿐.
// 설계표 docs/mm507-sheets/475.md · 키트 kit/k475.ts. 콕 열림 s(t) 하나만 시간표, 물 높이·흐름·점은 모두 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt } from '../kit/k336';
import { K475, WALL475, bodyOutline475, flow475, state475, waterPoly475 } from '../kit/k475';
import { brass, castIron, copper, darkSteel, ghost, glass, glow, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const { XA } = K475;
const ZP = 0.14; // 증기관 가운데 z

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 맑은 유리·물 재질 — 번쩍임(clearcoat) 없이 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 물속 부품·점을 물보다 나중에 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

/** 꺾은선 길 */
interface Path {
  pts: V2[];
  cum: number[];
  len: number;
}
function makePath(pts: V2[]): Path {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, cum, len: cum[cum.length - 1]! };
}
function along(p: Path, d: number): V2 {
  const dd = Math.min(Math.max(d, 0), p.len);
  for (let i = 1; i < p.pts.length; i++) {
    if (dd <= p.cum[i]! + 1e-12) {
      const a = p.pts[i - 1]!;
      const b = p.pts[i]!;
      const f = (dd - p.cum[i - 1]!) / (p.cum[i]! - p.cum[i - 1]!);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
  }
  return p.pts[p.pts.length - 1]!;
}
/** 노즐 입 높이(1.94)에 닿는 길이 */
function lengthAtY(p: Path, y: number): number {
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!;
    const b = p.pts[i]!;
    if (a[1] < y && b[1] >= y) return p.cum[i - 1]! + ((p.cum[i]! - p.cum[i - 1]!) * (y - a[1])) / (b[1] - a[1]);
  }
  return p.len;
}

const W1 = makePath([
  [0.15, 0.32],
  [0.15, 1.0],
  [-0.12, 1.35],
  [-0.12, 1.7],
  [0.06, 2.0],
  [0.15, 2.2],
  [0.15, 2.74],
  [-1.25, 2.74]
]);
const W2 = makePath([
  [0.15, 0.32],
  [0.15, 1.0],
  [0.3, 1.5],
  [0.28, 1.8],
  [0.2, 2.0],
  [0.15, 2.2],
  [0.15, 2.74],
  [-1.25, 2.74]
]);
const DN1 = lengthAtY(W1, K475.YN);
const DN2 = lengthAtY(W2, K475.YN);
const AIR = makePath([
  [-0.1, 1.5],
  [0.02, 1.9],
  [0.15, 2.25],
  [0.15, 2.74],
  [-1.25, 2.74]
]);

/** 증기관 중심선 점: (1.80,1.42) … (0.55,1.42) 뒤 호 중심 (0.55,1.82) 반지름 0.40 → 끝 (0.15,1.82) */
function steamPoints(): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [v(1.8, 1.42, ZP), v(1.3, 1.42, ZP), v(0.8, 1.42, ZP), v(0.55, 1.42, ZP)];
  for (let i = 1; i <= 6; i++) {
    const b = 15 * DEG * i;
    pts.push(v(0.55 - 0.4 * Math.sin(b), 1.82 - 0.4 * Math.cos(b), ZP));
  }
  return pts;
}

/** 증기 점의 길(곧은 1.25 + 호 0.628 + 노즐 0.12 = 1.998) 위 자리 */
function steamAt(d: number): V2 {
  if (d < 1.25) return [1.8 - d, 1.42];
  if (d < 1.878) {
    const b = (d - 1.25) / 0.4;
    return [0.55 - 0.4 * Math.sin(b), 1.82 - 0.4 * Math.cos(b)];
  }
  return [XA, 1.82 + d - 1.878];
}

/** 흐름 화살표 — 원점 = 꼬리, +y 로 뻗음. 앞 유리 밖(z 0.33), 레이어 1 */
function flowArrow(len: number, color: number, name: string, x: number, y: number): THREE.Group {
  const gr = new THREE.Group();
  gr.name = name;
  const mat = glow(color, 0.9);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, len - 0.08, 12);
  shaft.translate(0, (len - 0.08) / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 16);
  head.translate(0, len - 0.04, 0);
  for (const geo of [shaft, head]) {
    const m = mesh(geo, mat, gr);
    m.castShadow = false;
    m.layers.set(1);
  }
  gr.position.set(x, y, 0.33);
  gr.userData.noAO = true;
  setMM(gr, { kind: 'arrow' });
  return gr;
}

export default function buildM475(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st = state475(0);
  g.add(displayStand());

  // ── 배 단면: 바닥·왼벽·오른벽·뒤벽(서로 다른 나무 색) + 앞 유리 ──
  g.add(
    named(mesh(boxGeo(-0.9, 1.9, 0.18, 0.21, -0.08, 0.48), wood(0x5e4630)), 'hullFloor'),
    named(mesh(boxGeo(-0.9, -0.82, 0.21, 1.55, -0.08, 0.48), wood(0x8a6a48)), 'hullWall'),
    named(mesh(boxGeo(1.87, 1.9, 0.21, 1.0, -0.08, 0.48), wood(0xa88458)), 'hullEnd'),
    named(mesh(boxGeo(-0.82, 1.87, 0.21, 1.0, -0.08, -0.05), wood(0x7a5a3a)), 'hullBack')
  );
  const hullGlass = named(mesh(boxGeo(-0.82, 1.87, 0.21, 1.0, 0.455, 0.48), clearGlass(0xcfe8ff, 0.05)), 'hullGlass');
  hullGlass.castShadow = false;
  g.add(hullGlass);

  // ── 바다 통(바닥·왼벽·뒤벽 한 메시) + 앞 유리 ──
  const seaTank = mesh(
    merge([boxGeo(-1.95, -0.902, 0.18, 0.21, -0.08, 0.48), boxGeo(-1.95, -1.92, 0.21, 1.3, -0.08, 0.48), boxGeo(-1.92, -0.902, 0.21, 1.3, -0.08, -0.05)]),
    paint(0x5f7f95)
  );
  seaTank.name = 'seaTank';
  const seaGlass = named(mesh(boxGeo(-1.92, -0.902, 0.21, 1.3, 0.455, 0.48), clearGlass(0xcfe8ff, 0.05)), 'seaGlass');
  seaGlass.castShadow = false;
  g.add(seaTank, seaGlass);

  // ── 고정 물: 몸(flow)과 수면 얇은 판(이름표 지시선이 닿는 몸통, 불투명도 0.62) ──
  const staticWater = (name: string, x0: number, x1: number, yTop: number, mat: THREE.Material, topColor: number): THREE.Group => {
    const wg = new THREE.Group();
    wg.name = name;
    const body = mesh(boxGeo(x0, x1, 0.213, yTop, -0.047, 0.452), mat);
    body.name = name + 'Body';
    body.castShadow = false;
    setMM(body, { kind: 'flow' });
    const top = mesh(boxGeo(x0, x1, yTop - 0.003, yTop + 0.001, -0.047, 0.452), clearGlass(topColor, 0.62));
    top.name = name + 'Top';
    top.castShadow = false;
    wg.add(body, top);
    return wg;
  };
  const bilgeWater = staticWater('bilgeWater', -0.817, 1.867, K475.YS, clearGlass(0x1f8f86, 0.55), 0x1f8f86);
  const seaWater = staticWater('seaWater', -1.917, -0.905, 1.15, clearGlass(0x0a86d8, 0.5), 0x0a86d8);
  g.add(bilgeWater, seaWater);

  // ── 뒤 기둥 + 팔 둘 ──
  const post = mesh(boxGeo(0.05, 0.25, 0.18, 2.5, -0.25, -0.1), wood(0x6e4a2a));
  post.name = 'post';
  const postArms = mesh(merge([boxGeo(0.05, 0.25, 1.3, 1.5, -0.1, -0.03), boxGeo(0.05, 0.25, 2.3, 2.5, -0.1, -0.03)]), castIron());
  postArms.name = 'postArms';
  g.add(post, postArms);

  // ── 뒤판 + 앞 유리(같은 다각형) ──
  const outline = bodyOutline475();
  const backPlate = mesh(zExt(shapeFrom(outline), -0.03, 0), paint(0xeef3f6));
  backPlate.name = 'backPlate';
  const frontGlass = mesh(zExt(shapeFrom(outline), 0.28, 0.29), clearGlass(0xcfe8ff, 0.05));
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;
  g.add(backPlate, frontGlass);

  // ── 방 D: 오른쪽 띠 + 왼쪽 띠(거울) + 입술 넷, 한 메시 ──
  const bandRight = (): V2[] => {
    const inner: V2[] = [[0.33, 0.95]];
    for (const [y, w] of WALL475) inner.push([XA + w, y]);
    const outer: V2[] = [[0.36, 0.95]];
    for (const [y, w] of WALL475) outer.push([XA + w + 0.03, y]);
    return [...inner, ...outer.reverse()];
  };
  const right = bandRight();
  const left = right.map(([x, y]): V2 => [2 * XA - x, y]).reverse();
  const lips = [
    boxGeo(0.36, 0.385, 0.95, 0.985, 0, 0.28),
    boxGeo(-0.085, -0.06, 0.95, 0.985, 0, 0.28),
    boxGeo(0.33, 0.355, 2.305, 2.34, 0, 0.28),
    boxGeo(-0.055, -0.03, 2.305, 2.34, 0, 0.28)
  ];
  const chamberD = mesh(merge([zExt(shapeFrom(right), 0, 0.28), zExt(shapeFrom(left), 0, 0.28), ...lips]), castIron());
  chamberD.name = 'chamberD';
  g.add(chamberD);

  // ── 흡입관 B(구리) / 배출관 C(황동) ──
  const suctionB = mesh(merge([boxGeo(-0.03, 0.0, 0.3, 1.0, 0, 0.28), boxGeo(0.3, 0.33, 0.3, 1.0, 0, 0.28)]), copper());
  suctionB.name = 'suctionB';
  const cRight = shapeFrom([
    [0.27, 2.26],
    [0.3, 2.26],
    [0.3, 2.89],
    [-1.25, 2.89],
    [-1.25, 2.86],
    [0.27, 2.86]
  ]);
  const cLeft = shapeFrom([
    [0.0, 2.26],
    [0.03, 2.26],
    [0.03, 2.59],
    [-1.25, 2.59],
    [-1.25, 2.62],
    [0.0, 2.62]
  ]);
  const dischargeC = mesh(merge([zExt(cRight, 0, 0.28), zExt(cLeft, 0, 0.28)]), brass());
  dischargeC.name = 'dischargeC';
  g.add(suctionB, dischargeC);

  // ── 증기관 A(반투명 관) + 노즐 + 바깥 끝 테 + 벽 고리 + 기둥 ──
  const steamCurve = new THREE.CatmullRomCurve3(steamPoints(), false, 'centripetal');
  const steamPipeA = mesh(new THREE.TubeGeometry(steamCurve, 80, 0.055, 16), ghost(0xc8874a, 0.6));
  steamPipeA.name = 'steamPipeA';
  steamPipeA.castShadow = false;
  const nozzleGeo = lathe(
    [
      [0.056, 1.82],
      [0.035, 1.94],
      [0.022, 1.94],
      [0.044, 1.82]
    ],
    32
  );
  nozzleGeo.translate(XA, 0, ZP);
  const nozzle = mesh(nozzleGeo, paint(0xd8432f));
  nozzle.name = 'nozzle';
  const flangeGeo = lathe(tubeProfile(0.054, 0.1, 0, 0.04), 40);
  flangeGeo.rotateZ(-Math.PI / 2);
  flangeGeo.translate(1.79, 1.42, ZP);
  const steamFlange = mesh(flangeGeo, brass());
  steamFlange.name = 'steamFlange';
  const collarGeo = lathe(tubeProfile(0.054, 0.085, 0, 0.03), 32);
  collarGeo.rotateZ(-Math.PI / 2);
  collarGeo.translate(0.655, 1.42, ZP);
  const wallCollar = mesh(collarGeo, castIron());
  wallCollar.name = 'wallCollar';
  const steamPost = mesh(boxGeo(1.66, 1.74, 0.21, 1.366, 0.1, 0.18), castIron());
  steamPost.name = 'steamPost';
  g.add(steamPipeA, nozzle, steamFlange, wallCollar, steamPost);

  // ── 증기 콕: 몸 + 손잡이(심 + 노란 막대) ──
  const cockGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.18, 40);
  cockGeo.rotateX(Math.PI / 2);
  cockGeo.translate(1.3, 1.42, 0.14);
  const cockBody = mesh(cockGeo, darkSteel());
  cockBody.name = 'cockBody';
  g.add(cockBody);
  const cockHandle = new THREE.Group();
  cockHandle.name = 'cockHandle';
  cockHandle.position.set(1.3, 1.42, 0);
  const stemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.063, 20);
  stemGeo.rotateX(Math.PI / 2);
  stemGeo.translate(0, 0, 0.2565);
  const cockStem = mesh(stemGeo, steel());
  cockStem.name = 'cockStem';
  const cockBar = mesh(boxGeo(-0.03, 0.24, -0.018, 0.018, 0.255, 0.285), paint(0xf2b619));
  cockBar.name = 'cockBar';
  cockHandle.add(cockStem, cockBar);
  g.add(cockHandle);

  // ── 움직이는 물 몸체(모두 flow) ──
  const flowMesh = (m: THREE.Mesh, name: string): THREE.Mesh => {
    m.name = name;
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const waterB = flowMesh(mesh(boxGeo(0.002, 0.298, 0.3, 1.0, 0.003, 0.277), clearGlass(0x1f8f86, 0.6)), 'waterB');
  const waterD = flowMesh(mesh(new THREE.BufferGeometry(), clearGlass(0x1f8f86, 0.6)), 'waterD');
  const mkPoly = (pts: V2[]): THREE.BufferGeometry => zExt(shapeFrom(pts), 0.003, 0.277);
  const sdRight: V2[] = [
    [0.458, 1.94],
    [0.403, 2.05],
    [0.338, 2.18],
    [0.298, 2.26],
    [0.268, 2.26],
    [0.268, 2.34]
  ];
  const sdLeft = sdRight.map(([x, y]): V2 => [2 * XA - x, y]).reverse();
  const streamD = flowMesh(mesh(mkPoly([...sdRight, ...sdLeft]), clearGlass(0x45b8b0, 1)), 'streamD');
  // 밑면(−y)은 빼서 목에 어두운 네모가 비치지 않게
  const streamCGeo = boxGeo(0.032, 0.268, 2.34, 2.858, 0.003, 0.277);
  const cIdx = Array.from(streamCGeo.getIndex()!.array);
  streamCGeo.setIndex([...cIdx.slice(0, 18), ...cIdx.slice(24)]);
  streamCGeo.clearGroups();
  const streamC = flowMesh(mesh(streamCGeo, clearGlass(0x45b8b0, 1)), 'streamC');
  const streamOut = new THREE.Group();
  streamOut.name = 'streamOut';
  const streamOutBody = flowMesh(mesh(boxGeo(-1.25, 0.03, 2.622, 2.8, 0.003, 0.277), clearGlass(0x45b8b0, 1)), 'streamOutBody');
  const streamOutTop = mesh(boxGeo(-1.25, 0.03, 2.796, 2.8, 0.003, 0.277), clearGlass(0x45b8b0, 0.62));
  streamOutTop.name = 'streamOutTop';
  streamOutTop.castShadow = false;
  streamOut.add(streamOutBody, streamOutTop);
  g.add(waterB, waterD, streamD, streamC, streamOut);

  // ── 점(모두 flow, 그림자 없음) ──
  const waterDotMat = glow(0xd8f2ff, 0.6);
  const whiteMat = glow(0xffffff, 0.9);
  const airMat = glow(0xffe680, 0.7);
  const mkDots = (n: number, r: number, mat: THREE.Material, name: string): THREE.Mesh[] => {
    const geo = new THREE.SphereGeometry(r, 12, 8);
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.name = name;
      m.castShadow = false;
      setMM(m, { kind: 'flow' });
      g.add(m);
      out.push(m);
    }
    return out;
  };
  const waterDots = mkDots(40, 0.018, waterDotMat, 'waterDots');
  // 쏟아지는 물줄기 몸체(포물선 관) — 앞 끝·뒤 끝은 흐름 시각대로 그리기 범위로 자른다
  const FALLSEG = 40;
  const fallPts = Array.from({ length: 21 }, (_, i) => {
    const tau = (0.569 * i) / 20;
    return v(-1.25 - 0.5 * tau, 2.71 - 4.83 * tau * tau, ZP);
  });
  const fallStream = flowMesh(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fallPts), FALLSEG, 0.07, 14), clearGlass(0x45b8b0, 0.7)), 'fallStream');
  g.add(fallStream);
  const fallDots = mkDots(14, 0.024, waterDotMat, 'fallDots');
  const steamDots = mkDots(18, 0.016, whiteMat, 'steamDots');
  const jetDots = mkDots(14, 0.018, whiteMat, 'jetDots');
  const airDots = mkDots(12, 0.018, airMat, 'airDots');

  // ── 흐름 화살표(진짜 화살표) ──
  const arrowUp = flowArrow(0.24, 0x2f7fd8, 'arrowUp', XA, 0.68);
  const arrowJet = flowArrow(0.16, 0xd8362f, 'arrowJet', -0.06, 1.98);
  g.add(arrowUp, arrowJet);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('C 배출관', v(-0.6, 3.1, 0.4)), 'dischargeC'),
    leaderTo(tag('D 방', v(-0.83, 1.75, 0.4)), 'chamberD'),
    leaderTo(tag('B 흡입관', v(0.98, 0.8, 0.6)), 'suctionB'),
    leaderTo(tag('A 증기관', v(1.0, 1.17, 0.6)), 'steamPipeA'),
    leaderTo(tag('노즐', v(1.0, 2.42, 0.4)), 'nozzle'),
    leaderTo(tag('증기 콕', v(1.62, 1.85, 0.6)), 'cockBody'),
    leaderTo(tag('바닷물', v(-1.45, 0.75, 0.7)), 'seaWater'),
    leaderTo(tag('배 벽', v(-1.0, 0.35, 0.75)), 'hullWall'),
    leaderTo(tag('배 밑 물', v(1.3, 0.32, 0.75)), 'bilgeWater'),
    leaderTo(tag('나온 물', v(-0.63, 2.25, 0.4)), 'streamOut')
  );

  crispInWater(g, ['nozzle', 'steamPipeA', 'waterDots', 'fallDots', 'steamDots', 'jetDots', 'airDots']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let lastYw = -1;
  const apply = (): void => {
    st = state475(t);
    const { s, v: vac, yw } = st;
    const q = st.q;

    // 콕 손잡이: 0° = 관과 나란(열림), 닫힘 90°
    cockHandle.rotation.z = 90 * DEG * (1 - s);

    // 물 몸체
    const hB = Math.min(yw, 1.0);
    waterB.scale.y = Math.max(1e-4, (hB - 0.3) / 0.7);
    waterB.position.y = 0.3 * (1 - waterB.scale.y);
    waterB.visible = hB > 0.302;
    if (yw > 1.004) {
      if (Math.abs(yw - lastYw) > 0.004) {
        waterD.geometry.dispose();
        waterD.geometry = mkPoly(waterPoly475(1.0, yw, 0.002));
        lastYw = yw;
      }
      waterD.visible = true;
    } else {
      waterD.visible = false;
    }

    // 증기 분류·흐름 몸체: 불투명도 0.55·q (늦게 닿는 만큼 지난 시각의 q)
    const fade = (m: THREE.Mesh, qq: number): void => {
      const o = 0.65 * qq;
      (m.material as THREE.Material).opacity = o;
      m.visible = o > 0.01;
    };
    fade(streamD, q);
    fade(streamC, flow475(t - 0.35));
    const qOut = flow475(t - 0.9);
    fade(streamOutBody, qOut);
    streamOutTop.visible = qOut > 0.05;

    // 증기 점: 길 위 1.2·Σ 만큼 흘러감
    const sig = st.sigma;
    steamDots.forEach((m, j) => {
      const d = (((j * 0.111 + 1.2 * sig) % 1.998) + 1.998) % 1.998;
      const p = steamAt(d);
      m.position.set(p[0], p[1], ZP);
      m.visible = !(Math.abs(p[0] - 1.3) < 0.09 || (p[0] < 1.21 && s < 0.05));
    });

    // 분류: 노즐 위로 뿜어 물에 식어 사라짐
    jetDots.forEach((m, j) => {
      const f = frac(j / 14 + t / 0.4);
      m.position.set(XA + 0.1 * f * Math.sin(2.4 * j), 1.95 + 0.42 * f, ZP + 0.06 * f * Math.cos(2.4 * j));
      m.scale.setScalar(1 - 0.6 * f);
      m.visible = s > 0.05;
    });

    // 공기 점: 방에서 C 를 지나 왼쪽 끝으로, 물 면 아래에서는 숨김
    airDots.forEach((m, j) => {
      const p = along(AIR, AIR.len * frac(j / 12 + t / 1.6));
      m.position.set(p[0], p[1], 0.24);
      m.visible = s > 0.3 && vac < 0.9 && p[1] > yw + 0.03;
    });

    // 물 입자: 앞 20 은 W1(z 0.10), 뒤 20 은 W2(z 0.235)
    waterDots.forEach((m, i) => {
      const front = i < 20;
      const path = front ? W1 : W2;
      const dN = front ? DN1 : DN2;
      const d = path.len * frac((i % 20) / 20 + (1.2 * t) / path.len);
      const p = along(path, d);
      m.position.set(p[0], p[1], front ? 0.1 : 0.235);
      m.visible = d <= dN ? q > 0.05 : flow475(t - (d - dN) / 1.2) > 0.05;
    });

    // 쏟아지는 물: C 왼쪽 끝에서 포물선으로 바닷물 면(1.15)까지
    fallDots.forEach((m, j) => {
      const tau = 0.57 * frac(j / 14 + t / 0.57);
      const y = 2.74 - 4.9 * tau * tau;
      m.position.set(-1.25 - 0.5 * tau, y, ZP + 0.05 * Math.sin(2.4 * j));
      m.visible = flow475(t - tau - 1.9) > 0.05 && y >= 1.15;
    });

    // 물줄기: 관의 각 토막(곡선 길이 u)에 물이 닿았는지 → 보이는 토막만
    let i0 = -1;
    let i1 = -1;
    for (let i = 0; i < FALLSEG; i++) {
      const tau = 0.569 * Math.sqrt((i + 0.5) / FALLSEG);
      if (flow475(t - tau - 1.9) > 0.05) {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    }
    fallStream.visible = i0 >= 0;
    if (i0 >= 0) fallStream.geometry.setDrawRange(i0 * 14 * 6, (i1 - i0 + 1) * 14 * 6);

    // 화살표
    arrowUp.visible = vac > 0.02;
    arrowJet.visible = s > 0.05;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.8, 5.4], target: [0, 1.6, 0.14] },
    notes: () => [
      { label: '증기 콕', value: st.s > 0.95 ? '열림' : st.s < 0.05 ? '닫힘' : '돌리는 중' },
      { label: '방 D 의 진공', value: (100 * st.v).toFixed(0) + '% (비교 값)' },
      {
        label: '지금',
        value: st.q > 0.05 ? '물이 고르게 흘러 나감' : st.s > 0.3 && st.v < 0.9 ? '증기가 공기를 몰아내고 물이 올라옴' : st.v > 0.02 ? '증기를 끊어 물기둥이 내려감' : '쉬는 중'
      },
      { label: '움직이는 부품', value: '없음(콕 손잡이만)' },
      {
        label: '메모',
        value: '노즐에서 빠르게 뿜는 증기가 둘레의 공기를 함께 끌고 나가 방 D 의 압력이 낮아진다. 배 밑 물은 대기압에 밀려 흡입관 B 로 올라오고, 노즐까지 차면 증기에 밀려 배출관 C 로 나간다'
      },
      { label: '메모', value: '바닷물이 배 밑 물보다 높아서 저절로는 나갈 수 없지만 이젝터가 벽 위로 넘겨 내보낸다. 증기 대신 압축 공기를 써도 된다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
