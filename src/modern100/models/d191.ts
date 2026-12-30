// 191 감아 올리는 가게 문(셔터) — 정면(x 오른쪽, y 높이, z 거리 쪽). 모형 1 = 실물 1 m. 설계표 191.md · 식 kit/k191.ts.
// 단추 → 모터 → 체인 → 통이 돌면, 갈고리로 이어진 살 37장이 통에 나선으로 감긴다. 통 속 비틀림 용수철의 한 끝은 멈춘 축,
// 다른 끝은 통에 붙어 있어 문이 내려오면 감기고 올라가면 풀리며 통을 돕는다. 자동 T = 14초, 조작 lift 는 모든 단계에서.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { castIron, darkSteel, glow, paint, plastic, rubber, steel, wood } from '../../models/materials';
import { chainLinkGeometry, chainMaterial } from '../../models/parts/chain';
import { sprocketOutline } from '../../models/parts/gears';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, roundedRect, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k191';

const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도구 ─────────────
/** (z, y) 윤곽을 x0 ~ x1 로 밀어낸다 */
function exX(shape: THREE.Shape, x0: number, x1: number, c = 0, curve = 24): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, curve);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** (r, x) 프로파일의 회전체 — 축 x, 가운데 (y, z) */
function latheX(p: V2[], y: number, z: number, segs = 40, phi0 = 0, phiL = TAU): THREE.BufferGeometry {
  const g = lathe(p, segs, phi0, phiL);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, z);
  return g;
}
/** 꺾은선에 두께를 준 띠의 윤곽(접은 철판) */
function band(pts: V2[], th: number): THREE.Shape {
  const L: V2[] = [];
  const R: V2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const p = pts[i]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const d0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const d1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    let tx = i === 0 ? 0 : (p[0] - a[0]) / d0;
    let ty = i === 0 ? 0 : (p[1] - a[1]) / d0;
    const ux = i === n - 1 ? tx : (b[0] - p[0]) / d1;
    const uy = i === n - 1 ? ty : (b[1] - p[1]) / d1;
    if (i === 0) {
      tx = ux;
      ty = uy;
    }
    const mx = tx + ux;
    const my = ty + uy;
    const m = Math.hypot(mx, my) || 1;
    const cos = Math.max(0.4, (mx * ux + my * uy) / m);
    const nx = (-my / m / cos) * (th / 2);
    const ny = (mx / m / cos) * (th / 2);
    L.push([p[0] + nx, p[1] + ny]);
    R.push([p[0] - nx, p[1] - ny]);
  }
  return shapeFrom([...L, ...R.reverse()]);
}

/** 살 한 장의 단면 (z, y): 위 = 아래로 굽은 갈고리, 아래 = 위로 굽은 갈고리. 원점 = 위 이음, (0, −PITCH) = 아래 이음 */
const SHEET = 0.003;
function hookTop(): V2[] {
  const p: V2[] = [[0, -0.003]];
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI * i) / 8;
    p.push([-0.006 + 0.006 * Math.cos(a), 0.003 + 0.006 * Math.sin(a)]);
  }
  return p;
}
function slatShape(): THREE.Shape {
  const pts = hookTop();
  const c = new THREE.CubicBezierCurve(new THREE.Vector2(-0.012, -0.004), new THREE.Vector2(-0.012, -0.032), new THREE.Vector2(0.026, -0.04), new THREE.Vector2(0.006, -K.PITCH));
  for (const q of c.getPoints(12)) pts.push([q.x, q.y]);
  for (let i = 1; i <= 8; i++) {
    const a = (-Math.PI * i) / 8;
    pts.push([0.006 * Math.cos(a), -K.PITCH + 0.006 * Math.sin(a)]);
  }
  pts.push([-0.006, -K.PITCH + 0.005]);
  return band(pts, SHEET);
}
/** 맨 아래 살(바닥 막대) 단면: 위 갈고리 + 속 찬 막대 */
function barShape(): THREE.Shape {
  return shapeFrom([
    [0.0015, -0.003], [0.0015, 0.003], [-0.0005, 0.0083], [-0.006, 0.0105], [-0.0115, 0.0083], [-0.0135, 0.003], [-0.0135, -0.012],
    [-0.018, -0.016], [-0.018, -0.066], [-0.014, -0.07], [0.014, -0.07], [0.018, -0.066], [0.018, -0.02], [0.014, -0.016],
    [-0.0105, -0.012], [-0.0105, 0.003], [-0.0092, 0.0062], [-0.006, 0.0075], [-0.0028, 0.0062], [-0.0015, 0.003], [-0.0015, -0.003]
  ]);
}

function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

function overlay(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.castShadow = false;
    c.receiveShadow = false;
    c.renderOrder = 8;
    c.layers.set(1);
    c.userData.noAO = true;
  });
  setMM(o, { kind: 'arrow' });
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.75);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}

const INST = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
};

export default function buildD191(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.3, 1.5);
  stand.position.z = -0.35;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matStone = paint(0xd8cdb9, { roughness: 0.85, metalness: 0 });
  matStone.clearcoat = 0;
  const matHood = paint(0x8496a4, { roughness: 0.5, metalness: 0.25 });
  const matHoodIn = paint(0xcdd5da, { roughness: 0.75, metalness: 0.1 });
  matHoodIn.clearcoat = 0;
  const matRail = steel({ color: 0x8f9aa5, roughness: 0.4, metalness: 0.8 });
  const matSlat = paint(0x5f9fc4, { roughness: 0.42, metalness: 0.3 });
  const matBar = paint(0x55656f, { roughness: 0.45, metalness: 0.3 });
  const matRub = rubber();
  const matBarrel = steel({ color: 0x7c8794, roughness: 0.42, metalness: 0.85 });
  const matShaft = steel({ color: 0xd4dbe2 });
  const matDark = darkSteel({ color: 0x59646f });
  const matCast = castIron({ color: 0x596673 });
  const matSpring = paint(0xf08c1e, { roughness: 0.35, metalness: 0.25 });
  const matMotor = paint(0x3f8a6c, { roughness: 0.5, metalness: 0.15 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0, });
  matCut.clearcoat = 0;
  matCut.side = THREE.DoubleSide;
  const matWood = wood(0xa9794a);

  const m4 = new THREE.Matrix4();
  const put = (im: THREE.InstancedMesh, list: [number, number, number][]): THREE.InstancedMesh => {
    list.forEach(([x, y, z], i) => im.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    return im;
  };
  /** 앞을 보는 육각 볼트 머리(축 z) */
  const boltZ = (af: number, h: number): THREE.BufferGeometry => {
    const b = hexPrism(af, h, false, true);
    b.rotateX(Math.PI / 2);
    return b;
  };
  const boltX = (af: number, h: number): THREE.BufferGeometry => {
    const b = hexPrism(af, h, false, true);
    b.rotateZ(-Math.PI / 2);
    return b;
  };

  // ───────────── 가게 입구: 돌기둥 둘 · 문턱 · 진열대 ─────────────
  const shop = named(new THREE.Group(), 'shop');
  g.add(shop);
  {
    const N = 6;
    const h = (2.3 - 0.18) / N;
    const blk = rboxGeo(-0.175, 0.175, -h / 2, h / 2, -0.22, 0.22, 0.012, 0.01);
    const list: [number, number, number][] = [];
    for (const x of [-1.325, 1.325]) for (let i = 0; i < N; i++) list.push([x, 0.18 + h * (i + 0.5) - 1, -0.14]);
    const pil = put(INST(blk, matStone, list.length, 'pillars'), list);
    pil.position.y = 1;
    shop.add(pil);
    shop.add(named(mesh(rboxGeo(-1.15, 1.15, 0.18, K.SILL, -0.1, 0.1, 0.01, 0.004), matDark), 'sill'));
    // 진열대와 과일 상자
    const tbl = [rboxGeo(-0.8, 0.8, 0.6, 0.64, -0.98, -0.56, 0.02, 0.006), rboxGeo(-0.74, 0.74, 0.34, 0.365, -0.94, -0.6, 0.01, 0.004)];
    for (const x of [-0.74, 0.74]) for (const z of [-0.93, -0.61]) tbl.push(rboxGeo(x - 0.025, x + 0.025, 0.18, 0.61, z - 0.025, z + 0.025, 0.008, 0.003));
    shop.add(named(mesh(merge(tbl), matWood), 'table'));
    const crate: THREE.BufferGeometry[] = [];
    for (const cx of [-0.52, 0, 0.52]) {
      crate.push(rboxGeo(cx - 0.21, cx + 0.21, 0.638, 0.655, -0.93, -0.61, 0.005, 0.002));
      for (const y of [0.665, 0.715]) {
        crate.push(rboxGeo(cx - 0.21, cx + 0.21, y, y + 0.038, -0.622, -0.61, 0.003, 0.002), rboxGeo(cx - 0.21, cx + 0.21, y, y + 0.038, -0.93, -0.918, 0.003, 0.002));
        crate.push(rboxGeo(cx - 0.21, cx - 0.198, y, y + 0.038, -0.93, -0.61, 0.003, 0.002), rboxGeo(cx + 0.198, cx + 0.21, y, y + 0.038, -0.93, -0.61, 0.003, 0.002));
      }
      for (const sx of [-1, 1]) for (const z of [-0.915, -0.63]) crate.push(rboxGeo(cx + sx * 0.196 - 0.006, cx + sx * 0.196 + 0.006, 0.65, 0.753, z - 0.006, z + 0.006, 0.002, 0.001));
    }
    shop.add(named(mesh(merge(crate), wood(0xc79a63)), 'crates'));
    const ball = new THREE.SphereGeometry(0.044, 16, 12);
    [0xc9473c, 0xe39a35, 0x7fa650].forEach((c, k) => {
      const l: [number, number, number][] = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) l.push([(k - 1) * 0.52 - 0.141 + i * 0.094, 0.035 + ((i + j) % 2) * 0.006, -0.144 + j * 0.094]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) l.push([(k - 1) * 0.52 - 0.141 + i * 0.094, -0.003, -0.144 + j * 0.094]);
      const fr = put(INST(ball, plastic(c, { roughness: 0.45 }), l.length, `fruit${k}`), l);
      fr.position.set(0, 0.7, -0.72);
      shop.add(fr);
    });
  }

  // ───────────── 옆 레일(ㄷ 자 홈) ─────────────
  {
    const z = K.ZG;
    for (const s of [-1, 1]) {
      // (x, z) 윤곽을 세로로 — 입술이 안으로 살짝 굽은 ㄷ 자. 위 끝은 입이 벌어진다
      const sec: V2[] = [
        [1.06, z + 0.0235], [1.147, z + 0.0235], [1.147, z - 0.0235], [1.06, z - 0.0235]
      ];
      const sh = band(sec.map(([x, zz]) => [x * s, -zz] as V2), 0.006);
      const geo = extrude(sh, 2.12, 0);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0.18 + 1.06, 0);
      const parts = [geo];
      for (const q of [-1, 1]) {
        const flare = extrude(band([[z + q * 0.0235, 2.299], [z + q * 0.027, 2.318], [z + q * 0.042, 2.338]], 0.005), 0.085, 0);
        flare.rotateY(-Math.PI / 2);
        flare.translate(s * 1.1035, 0, 0);
        parts.push(flare);
      }
      g.add(named(mesh(merge(parts), matRail), s < 0 ? 'guideL' : 'guideR'));
    }
  }

  // ───────────── 셔터 상자(앞·위 뚜껑은 속 보기에서 뗀다) ─────────────
  const hoodBack = named(mesh(exX(band([[K.ZG - 0.06, 2.3035], [-0.3715, 2.3035], [-0.3715, 2.797]], 0.007), -1.5, 1.5), matHoodIn), 'hoodBack');
  g.add(hoodBack);
  const hoodLip = named(mesh(exX(band([[K.ZG + 0.052, 2.3035], [0.117, 2.3035]], 0.007), -1.5, 1.5), matHoodIn), 'hoodLip');
  g.add(hoodLip);
  const cover = named(new THREE.Group(), 'hoodCover');
  g.add(cover);
  {
    const arc: V2[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (Math.PI / 2) * (i / 8);
      arc.push([0.0665 + 0.055 * Math.cos(a), 2.7455 + 0.055 * Math.sin(a)]);
    }
    const pts: V2[] = [[0.1215, 2.29], [0.1215, 2.38], [0.1275, 2.392], [0.1275, 2.418], [0.1215, 2.43], [0.1215, 2.65], [0.1275, 2.662], [0.1275, 2.688], [0.1215, 2.7], ...arc, [-0.378, 2.8005], [-0.378, 2.77]];
    cover.add(named(mesh(exX(band(pts, 0.006), -1.5, 1.5), matHood), 'hoodSkin'));
    // 점검 뚜껑과 나사
    const pl = extrude(roundedRect(0.98, 2.44, 1.44, 2.64, 0.015), 0.006, 0.002);
    pl.translate(0, 0, 0.1275);
    cover.add(named(mesh(pl, matHoodIn), 'hatch'));
    const sc: [number, number, number][] = [];
    for (const x of [1.0, 1.42]) for (const y of [2.46, 2.62]) sc.push([x, y, 0.1325]);
    for (let i = 0; i < 7; i++) sc.push([-1.44 + i * 0.4, 2.34, 0.1265], [-1.44 + i * 0.4, 2.74, 0.1265]);
    cover.add(put(INST(boltZ(0.016, 0.006), matDark, sc.length, 'hoodScrews'), sc));
  }
  const endShape = (): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-0.382, 2.288);
    s.lineTo(0.128, 2.288);
    s.lineTo(0.128, 2.75);
    s.absarc(0.07, 2.748, 0.058, 0, Math.PI / 2, false);
    s.lineTo(-0.382, 2.806);
    s.closePath();
    return s;
  };
  const endL = named(mesh(exX(endShape(), -1.512, -1.4995, 0.003), matHood), 'hoodEndL');
  const endR = named(mesh(exX(endShape(), 1.4995, 1.512, 0.003), matHood), 'hoodEndR');
  g.add(endL, endR);

  // ───────────── 통을 받치는 옆판 · 멈춘 축 ─────────────
  const bracketGeo = (s: number): THREE.BufferGeometry => {
    const sh = shapeFrom([[-0.33, 2.307], [0.07, 2.307], [0.07, 2.47], [0.0, 2.68], [-0.05, 2.735], [-0.22, 2.735], [-0.27, 2.68], [-0.33, 2.47]]);
    if (s > 0) sh.holes.push(circlePath(K.ZC, K.YC, 0.04));
    const pl = exX(sh, s > 0 ? 1.154 : -1.166, s > 0 ? 1.166 : -1.154, 0.002);
    const fl = rboxGeo(s > 0 ? 1.16 : -1.25, s > 0 ? 1.18 : -1.16, 2.307, 2.319, -0.33, 0.07, 0.004, 0.002);
    return merge([pl, fl]);
  };
  const leftIn = named(new THREE.Group(), 'leftIn');
  const rightIn = named(new THREE.Group(), 'rightIn');
  g.add(leftIn, rightIn);
  leftIn.add(named(mesh(bracketGeo(-1), matCast), 'bracketL'));
  rightIn.add(named(mesh(bracketGeo(1), matCast), 'bracketR'));
  // 왼쪽: 축을 꽉 잡는 물림쇠(돌지 않는다)
  leftIn.add(named(mesh(latheX([[0.02, -1.215], [0.05, -1.215], [0.054, -1.211], [0.054, -1.182], [0.085, -1.182], [0.088, -1.179], [0.088, -1.166], [0.02, -1.166], [0.02, -1.215]], K.YC, K.ZC), matDark), 'shaftClamp'));
  {
    const l: [number, number, number][] = [];
    for (let i = 0; i < 4; i++) l.push([-1.186, K.YC + 0.071 * Math.sin((i + 0.5) * Math.PI / 2), K.ZC + 0.071 * Math.cos((i + 0.5) * Math.PI / 2)]);
    leftIn.add(put(INST(boltX(0.018, 0.01), matShaft, 4, 'clampBolts'), l));
  }
  leftIn.add(named(mesh(latheX(rodProfile(0.02, -1.235, 0, 0.004, 0), K.YC, K.ZC, 28), matShaft), 'shaftL'));
  rightIn.add(named(mesh(latheX(rodProfile(0.02, 0, 1.072, 0, 0), K.YC, K.ZC, 28), matShaft), 'shaftR'));
  // 오른쪽: 통의 속 빈 목을 받치는 베어링
  rightIn.add(named(mesh(latheX([[0.0365, 1.134], [0.06, 1.134], [0.064, 1.138], [0.064, 1.147], [0.08, 1.147], [0.083, 1.15], [0.083, 1.155], [0.0365, 1.155], [0.0365, 1.134]], K.YC, K.ZC), matDark), 'bearing'));

  // 멈춘 축에 조인 고리(용수철의 멈춘 끝)
  rightIn.add(named(mesh(latheX([[0.0195, 0.075], [0.036, 0.075], [0.039, 0.078], [0.039, 0.138], [0.066, 0.138], [0.069, 0.141], [0.069, 0.157], [0.066, 0.16], [0.0195, 0.16], [0.0195, 0.075]], K.YC, K.ZC), matDark), 'fixCollar'));
  {
    const b = hexPrism(0.022, 0.012, false, true);
    b.translate(0.108, K.YC + 0.0445, K.ZC);
    const c = hexPrism(0.022, 0.012, false, true);
    c.rotateX(Math.PI / 2);
    c.translate(0.108, K.YC, K.ZC + 0.0445);
    rightIn.add(named(mesh(merge([b, c]), matShaft), 'setScrews'));
  }

  // ───────────── 통(왼쪽 반은 온전, 오른쪽 반은 앞을 잘라 낸 껍질) ─────────────
  const barrel = named(new THREE.Group(), 'barrel');
  barrel.position.set(0, K.YC, K.ZC);
  setMM(barrel, { kind: 'wheel', axis: 'x' });
  g.add(barrel);
  const ri = 0.082;
  barrel.add(named(mesh(latheX(tubeProfile(ri, K.BARREL_R, -1.1, 0, 0), 0, 0, 56), matBarrel), 'barrelTube'));
  barrel.add(named(mesh(latheX([[0.021, -1.098], [0.05, -1.098], [0.05, -1.08], [ri + 0.001, -1.08], [ri + 0.001, -1.068], [0.021, -1.068], [0.021, -1.098]], 0, 0), matDark), 'barrelEndL'));
  const cutRing = named(mesh(latheX([[ri, 0.0005], [K.BARREL_R, 0.0005]], 0, 0, 56), matCut), 'cutRing');
  barrel.add(cutRing);
  const shaftCut = named(mesh(latheX([[0, 0.0008], [0.02, 0.0008]], K.YC, K.ZC, 28), matCut), 'shaftCut');
  g.add(shaftCut);
  // 붙은 끝: 첫 살을 통에 조인 쇠띠
  {
    const s = new THREE.Group();
    s.rotation.x = -K.ATT0;
    const strips = [-0.9, -0.55, -0.2].map((x) => {
      const q = extrude(roundedRect(x - 0.04, -0.018, x + 0.04, 0.022, 0.006), 0.012, 0.002);
      q.translate(0, 0, K.BARREL_R + 0.0055);
      return q;
    });
    s.add(named(mesh(merge(strips), matDark), 'attachClips'));
    barrel.add(s);
  }
  // 오른쪽: 통과 함께 도는 끝판·속 빈 목
  const barrelR = named(new THREE.Group(), 'barrelR');
  barrel.add(barrelR);
  barrelR.add(
    named(
      mesh(
        latheX([[0.0225, 1.048], [0.063, 1.048], [0.065, 1.05], [0.065, 1.056], [ri - 0.004, 1.056], [ri - 0.0008, 1.06], [ri - 0.0008, 1.082], [0.036, 1.082], [0.036, 1.24], [0.033, 1.243], [0.0225, 1.243], [0.0225, 1.048]], 0, 0),
        matDark
      ),
      'driveEnd'
    )
  );
  {
    const l: [number, number, number][] = [];
    for (let i = 0; i < 4; i++) l.push([1.0535, 0.0735 * Math.sin((i * Math.PI) / 2), 0.0735 * Math.cos((i * Math.PI) / 2)]);
    const im = put(INST(boltX(0.013, 0.009), matShaft, 4, 'endBolts'), l);
    barrelR.add(im);
  }
  // 용수철 양 끝을 무는 쇠: 왼쪽은 멈춘 고리에, 오른쪽은 통의 끝판에(통과 함께 돈다)
  const biteGeo = (x0: number, x1: number): THREE.BufferGeometry => {
    const b = hexPrism(0.014, 0.008, false, true);
    b.rotateX(Math.PI / 2);
    b.translate((x0 + x1) / 2, 0, 0.0695);
    return merge([rboxGeo(x0, x1, -0.014, 0.014, 0.04, 0.066, 0.004, 0.002), b]);
  };
  {
    const l = named(new THREE.Group(), 'biteFixed');
    l.position.set(0, K.YC, K.ZC);
    l.rotation.x = -0.9;
    l.add(mesh(biteGeo(0.156, 0.18), matShaft));
    rightIn.add(l);
    const r = named(new THREE.Group(), 'biteMoving');
    r.rotation.x = -0.9;
    r.add(mesh(biteGeo(1.028, 1.052), matShaft));
    barrelR.add(r);
  }
  // 큰 체인 바퀴
  const SPX = 1.205;
  const sprocket = (z: number, ph: number, bore: number, holes: boolean): THREE.BufferGeometry => {
    const sh = shapeFrom(sprocketOutline(z, 2 * (z === K.Z1 ? K.RC1 : K.RC2) * Math.sin(Math.PI / z), K.CP * 0.31, ph));
    sh.holes.push(circlePath(0, 0, bore));
    if (holes) for (let i = 0; i < 6; i++) sh.holes.push(circlePath(0.075 * Math.cos((i * TAU) / 6), 0.075 * Math.sin((i * TAU) / 6), 0.02));
    return exX(sh, SPX - 0.0035, SPX + 0.0035, 0.0008, 20);
  };
  barrelR.add(named(mesh(merge([sprocket(K.Z1, K.PH1, 0.0355, true), latheX(tubeProfile(0.0355, 0.05, SPX + 0.003, SPX + 0.026, 0.003), 0, 0)]), matShaft), 'bigSprocket'));
  // 잘린 껍질(회전체라 돌아도 모양이 같다 — 잘린 자리만 앞에 두고 멈춰 둔다)
  const shell = named(new THREE.Group(), 'barrelShell');
  g.add(shell);
  {
    const A0 = (118 * Math.PI) / 180;
    const A1 = (300 * Math.PI) / 180;
    shell.add(named(mesh(latheX(tubeProfile(ri, K.BARREL_R, 0, 1.08, 0), K.YC, K.ZC, 40, -A1, A1 - A0), matBarrel), 'shellBack'));
    const pos: number[] = [];
    for (const a of [A0, A1]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const p = (x: number, r: number): number[] => [x, K.YC + r * s, K.ZC + r * c];
      pos.push(...p(0, ri), ...p(1.08, ri), ...p(1.08, K.BARREL_R), ...p(0, ri), ...p(1.08, K.BARREL_R), ...p(0, K.BARREL_R));
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    eg.computeVertexNormals();
    shell.add(named(mesh(eg, matCut), 'shellCut'));
  }

  // ───────────── 용수철(한 끝 = 멈춘 고리, 다른 끝 = 통의 끝판) ─────────────
  const WIRE = 0.0068;
  const SX0 = 0.16 + WIRE * 0.8;
  const SX1 = 1.048 - WIRE * 0.8;
  const SEG = 330;
  const RAD = 7;
  const sPos = new Float32Array((SEG + 1) * (RAD + 1) * 3);
  const sNor = new Float32Array(sPos.length);
  const springGeo = new THREE.BufferGeometry();
  {
    const idx: number[] = [];
    for (let i = 0; i < SEG; i++)
      for (let j = 0; j < RAD; j++) {
        const a = i * (RAD + 1) + j;
        const b = a + RAD + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    springGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    springGeo.setAttribute('normal', new THREE.BufferAttribute(sNor, 3));
    springGeo.setIndex(idx);
  }
  const spring = named(mesh(springGeo, matSpring), 'spring');
  spring.frustumCulled = false;
  rightIn.add(spring);
  let springU = -1;
  const setSpring = (u: number): void => {
    if (Math.abs(u - springU) < 1e-5) return;
    springU = u;
    const r = K.springR(u);
    const w = TAU * K.springTurns(u);
    const dx = (SX1 - SX0) / w;
    const L = Math.hypot(r, dx);
    for (let i = 0; i <= SEG; i++) {
      const q = (i / SEG) * w;
      const a = 0.9 - q; // 멈춘 끝에서 시작, 다른 끝은 통과 같은 각으로 돈다
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = SX0 + dx * q;
      // 접선 T = (dx, −r c, r s)/L (y, z), 반지름 N = (0, s, c), B = T × N
      const ty = (-r * c) / L;
      const tz = (r * s) / L;
      const tx = dx / L;
      const bx = ty * c - tz * s;
      const by = -tx * c;
      const bz = tx * s;
      for (let j = 0; j <= RAD; j++) {
        const v = (j / RAD) * TAU;
        const cv = Math.cos(v);
        const sv = Math.sin(v);
        const nx = sv * bx;
        const ny = cv * s + sv * by;
        const nz = cv * c + sv * bz;
        const o = (i * (RAD + 1) + j) * 3;
        sNor[o] = nx;
        sNor[o + 1] = ny;
        sNor[o + 2] = nz;
        sPos[o] = x + WIRE * nx;
        sPos[o + 1] = K.YC + r * s + WIRE * ny;
        sPos[o + 2] = K.ZC + r * c + WIRE * nz;
      }
    }
    springGeo.getAttribute('position').needsUpdate = true;
    springGeo.getAttribute('normal').needsUpdate = true;
  };
  setSpring(0);
  springGeo.computeBoundingBox();
  springGeo.computeBoundingSphere();

  // ───────────── 모터(통 앞쪽 아래, 기둥 위에 볼트로) ─────────────
  {
    const y = K.MY;
    const z = K.MZ;
    const body = [
      latheX([[0, 1.278], [0.056, 1.278], [0.062, 1.284], [0.062, 1.405], [0, 1.405]], y, z, 40),
      latheX([[0, 1.404], [0.064, 1.404], [0.066, 1.407], [0.066, 1.43], [0.05, 1.452], [0.02, 1.456], [0, 1.456]], y, z, 40)
    ];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const f = rboxGeo(1.288, 1.4, -0.0022, 0.0022, 0.06, 0.0685, 0.0015, 0.0008);
      f.rotateX(-a);
      f.translate(0, y, z);
      if (Math.sin(a) > -0.8) body.push(f);
    }
    rightIn.add(named(mesh(merge(body), matMotor), 'motor'));
    // 감속 기어 상자
    const gb = exX(roundedRect(z - 0.066, y - 0.066, z + 0.066, y + 0.066, 0.02), 1.228, 1.279, 0.004);
    rightIn.add(named(mesh(gb, matCast), 'gearCase'));
    // 발판(기둥 위 상자 바닥에 볼트)
    const foot = [
      rboxGeo(1.225, 1.45, 2.307, 2.32, z - 0.075, z + 0.075, 0.008, 0.002),
      rboxGeo(1.235, 1.27, 2.318, y - 0.06, z - 0.05, z + 0.05, 0.004, 0.002),
      rboxGeo(1.33, 1.39, 2.318, y - 0.054, z - 0.04, z + 0.04, 0.004, 0.002)
    ];
    rightIn.add(named(mesh(merge(foot), matCast), 'motorFoot'));
    const l: [number, number, number][] = [];
    for (const x of [1.3, 1.435]) for (const q of [-1, 1]) l.push([x, 2.325, z + q * 0.058]);
    rightIn.add(put(INST(hexPrism(0.018, 0.011, false, true), matShaft, 4, 'footBolts'), l));
    // 전선 상자와 단추로 내려가는 관(기둥 앞면)
    rightIn.add(named(mesh(merge([rboxGeo(1.32, 1.39, y + 0.055, y + 0.094, z - 0.03, z + 0.03, 0.006, 0.003)]), matDark), 'wireBox'));
    const cur = new THREE.CatmullRomCurve3([v3(1.355, y + 0.085, z + 0.028), v3(1.355, y + 0.08, z + 0.06), v3(1.36, y + 0.0, z + 0.088), v3(1.36, 2.36, 0.1), v3(1.36, 2.3, 0.1)]);
    rightIn.add(named(mesh(new THREE.TubeGeometry(cur, 32, 0.006, 8), matRub), 'motorWire'));
  }
  const smallSp = named(new THREE.Group(), 'smallSprocket');
  smallSp.position.set(0, K.MY, K.MZ);
  setMM(smallSp, { kind: 'wheel', axis: 'x' });
  smallSp.add(mesh(merge([sprocket(K.Z2, K.PH2, 0.0115, false), latheX([[0, 1.188], [0.01, 1.188], [0.012, 1.19], [0.012, 1.235], [0, 1.235]], 0, 0, 24), latheX(tubeProfile(0.0115, 0.022, SPX + 0.003, SPX + 0.018, 0.002), 0, 0, 28)]), matShaft));
  rightIn.add(smallSp);
  // 체인
  const chG = named(new THREE.Group(), 'chain');
  rightIn.add(chG);
  const chMat = chainMaterial();
  const chIn = INST(chainLinkGeometry(K.CP, true), chMat, K.CHAIN_N / 2, 'chainInner');
  const chOut = INST(chainLinkGeometry(K.CP, false), chMat, K.CHAIN_N / 2, 'chainOuter');
  chG.add(chIn, chOut);

  // ───────────── 단추 상자(오른쪽 기둥 앞) ─────────────
  const sw = named(new THREE.Group(), 'switchBox');
  sw.position.set(1.33, 1.36, 0.08);
  g.add(sw);
  {
    const c = extrude(roundedRect(-0.07, -0.165, 0.07, 0.165, 0.018), 0.05, 0.006);
    c.translate(0, 0, 0.0245);
    const pipe = [
      lathe(rodProfile(0.012, 0.16, 0.945, 0, 0), 20),
      lathe(rodProfile(0.02, 0.158, 0.19, 0.003, 0.003), 24)
    ];
    for (const p of pipe) p.translate(0.03, 0, 0.02);
    sw.add(named(mesh(c, plastic(0xe9e4d6, { roughness: 0.5 })), 'switchCase'));
    sw.add(named(mesh(merge(pipe), matRail), 'conduit'));
    const clamp2 = [0.42, 0.75].map((y) => rboxGeo(-0.002, 0.062, y - 0.012, y + 0.012, 0, 0.036, 0.008, 0.002));
    sw.add(named(mesh(merge(clamp2), matDark), 'conduitClips'));
  }
  const btn = (y: number, color: number, tri: number): { g: THREE.Group; m: THREE.MeshStandardMaterial } => {
    const q = new THREE.Group();
    q.position.set(0, y, 0);
    const bez = lathe([[0.032, 0.044], [0.043, 0.044], [0.044, 0.05], [0.041, 0.056], [0.034, 0.056], [0.032, 0.054], [0.032, 0.044]], 36);
    bez.rotateX(Math.PI / 2);
    sw.add(mesh(bez, matDark));
    sw.children[sw.children.length - 1]!.position.y = y;
    const cap = lathe([[0, 0.046], [0.031, 0.046], [0.031, 0.069], [0.028, 0.073], [0, 0.074]], 36);
    cap.rotateX(Math.PI / 2);
    const m = plastic(color, { roughness: 0.4, grain: false });
    m.emissive = new THREE.Color(color);
    m.emissiveIntensity = 0;
    q.add(mesh(cap, m));
    const mark = tri === 0 ? roundedRect(-0.011, -0.011, 0.011, 0.011, 0.002) : shapeFrom([[-0.015, -0.01 * tri], [0.015, -0.01 * tri], [0, 0.015 * tri]]);
    const mg = extrude(mark, 0.003, 0);
    mg.translate(0, 0, 0.0752);
    q.add(mesh(mg, plastic(0xffffff)));
    sw.add(q);
    return { g: q, m };
  };
  const bUp = btn(0.1, 0x2f9e4f, 1);
  btn(0, 0xc9473c, 0);
  const bDn = btn(-0.1, 0x2f9e4f, -1);

  // ───────────── 문: 살 37장 + 바닥 막대 ─────────────
  const CY = 1.3; // 문 그룹의 기준 높이(살의 행렬은 여기서 잰다)
  const slat = slatShape();
  const slatFull = INST(exX(slat, -K.HALF_W, K.HALF_W), matSlat, K.SLAT_N, 'slatsFull');
  const slatHalf = INST(exX(slat, -K.HALF_W, 0), matSlat, K.SLAT_N, 'slatsHalf');
  const capGeo = new THREE.ShapeGeometry(slat);
  capGeo.rotateY(-Math.PI / 2);
  capGeo.translate(0.0006, 0, 0);
  const slatCap = INST(capGeo, matCut, K.SLAT_N, 'slatsCut');
  slatHalf.instanceMatrix = slatFull.instanceMatrix;
  slatCap.instanceMatrix = slatFull.instanceMatrix;
  slatFull.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const curtain = named(new THREE.Group(), 'curtain');
  curtain.add(slatFull, slatHalf, slatCap);
  curtain.position.y = CY;
  g.add(curtain);
  const bar = named(new THREE.Group(), 'bottomBar');
  g.add(bar);
  const rubShape = roundedRect(-0.013, -K.BAR_H, 0.013, -0.068, 0.005);
  const barFull = new THREE.Group();
  barFull.add(named(mesh(exX(barShape(), -1.05, 1.05), matBar), 'barBody'), named(mesh(exX(rubShape, -1.05, 1.05), matRub), 'barRubber'));
  const barHalf = new THREE.Group();
  barHalf.add(named(mesh(exX(barShape(), -1.05, 0), matBar), 'barBodyH'), named(mesh(exX(rubShape, -1.05, 0), matRub), 'barRubberH'));
  {
    const c = new THREE.ShapeGeometry(barShape());
    c.rotateY(-Math.PI / 2);
    c.translate(0.0006, 0, 0);
    barHalf.add(named(mesh(c, matCut), 'barCut'));
  }
  bar.add(barFull, barHalf);

  // ───────────── 화살표 ─────────────
  const press = named(new THREE.Group(), 'pressArrow');
  {
    const m = arrowMat(0x7a4fd0);
    const s = new THREE.CylinderGeometry(0.017, 0.017, 0.16, 14);
    s.translate(0, -0.15, 0);
    const h = new THREE.ConeGeometry(0.043, 0.08, 20);
    h.translate(0, -0.04, 0);
    press.add(mesh(s, m), mesh(h, m));
    press.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(-0.62, 0.42, -0.66).normalize());
    overlay(press);
    g.add(press);
  }
  const weight = named(new THREE.Group(), 'weightArrow');
  const wShaft = mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 14).translate(0, -0.5, 0), arrowMat(0x2f6fd0));
  const wHead = mesh(new THREE.ConeGeometry(0.04, 0.075, 20).rotateX(Math.PI).translate(0, -0.0375, 0), arrowMat(0x2f6fd0));
  weight.add(wShaft, wHead);
  weight.position.set(-0.2, 2.24, 0.07);
  overlay(weight);
  g.add(weight);
  const twist = named(new THREE.Group(), 'springArrow');
  {
    const m = arrowMat(0xe2620c);
    const R = 0.14;
    const a0 = -0.95;
    const a1 = 1.15;
    const t = new THREE.TorusGeometry(R, 0.0095, 10, 40, a1 - a0);
    t.rotateZ(a0);
    const h = new THREE.ConeGeometry(0.03, 0.062, 20);
    h.rotateZ(a1);
    h.translate(R * Math.cos(a1) - 0.028 * Math.sin(a1), R * Math.sin(a1) + 0.028 * Math.cos(a1), 0);
    twist.add(mesh(t, m), mesh(h, m));
    twist.rotation.y = -Math.PI / 2; // 평면 (X, Y) → (z, y)
    twist.position.set(0.72, K.YC, K.ZC);
    overlay(twist);
    g.add(twist);
  }

  // ───────────── 지시선 끝 · 이름표 ─────────────
  const tSlatMove = addTip('t_door', g, 0.4, 1.55, K.ZG + 0.015);
  const tBar = addTip('t_bar', bar, -0.4, -0.04, 0.019);
  const tBox = addTip('t_box', g, -0.45, 2.55, 0.125);
  const tBtn = addTip('t_btn', sw, 0.068, -0.02, 0.05);
  const tGuide = addTip('t_guide', g, -1.09, 1.0, K.ZG + 0.027);
  const tBarrel = addTip('t_barrel', g, 0.42, K.YC - 0.076, K.ZC + 0.046);
  const tSpring = addTip('t_spring', g, 0.52, K.YC + 0.05, K.ZC + 0.026);
  const tFix = addTip('t_fix', g, 0.045, K.YC + 0.015, K.ZC + 0.014);
  const tMotor = addTip('t_motor', g, 1.36, K.MY + 0.02, K.MZ + 0.064);
  const tChain = addTip('t_chain', g, SPX, K.YC + 0.115, K.ZC + 0.04);
  const tCoil = addTip('t_coil', g, 0, K.YC + 0.09, K.ZC + 0.055);
  const tHook = addTip('t_hook', g, 0, 2.1, K.ZG);
  const tSec = addTip('t_sec', g, 0, 2.0, K.ZG + 0.008);
  const tTube = addTip('t_tube', g, 0, K.YC + 0.03, K.ZC - 0.081);
  const tWeight = addTip('t_weight', g, -0.2, 2.18, 0.08);
  const tTwist = addTip('t_twist', g, 0.72, K.YC + 0.05, K.ZC + 0.11);

  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '감아 올리는 문', target: tSlatMove, k: 0.72, pos: [0.3, 1.8, 0.35] },
    { st: 0, text: '셔터 상자', target: tBox, k: 0.72, pos: [-0.75, 2.98, 0.1] },
    { st: 0, text: '아래 레일', target: tBar, k: 0.72, pos: [-0.42, 0.42, 0.35] },
    { st: 0, text: '옆 레일', target: tGuide, k: 0.72, pos: [-1.38, 1.12, 0.3] },
    { st: 0, text: '단추', target: tBtn, k: 0.72, pos: [1.42, 1.02, 0.3] },
    { st: 1, text: '용수철 통', target: tBarrel, k: 0.4, pos: [0.42, 2.33, 0.12] },
    { st: 1, text: '용수철', target: tSpring, k: 0.4, pos: [0.5, 2.88, 0] },
    { st: 1, text: '멈춘 축', target: tFix, k: 0.4, pos: [0.1, 2.88, 0] },
    { st: 1, text: '모터', target: tMotor, k: 0.4, pos: [1.36, 2.24, 0.2] },
    { st: 1, text: '체인', target: tChain, k: 0.4, pos: [1.22, 2.88, 0] },
    { st: 1, text: '문 무게', target: tWeight, k: 0.4, pos: [-0.38, 2.1, 0.1] },
    { st: 1, text: '용수철이 돌리는 힘', target: tTwist, k: 0.4, pos: [0.86, 2.8, 0.1] },
    { st: 2, text: '문 살', target: tSec, k: 0.36, pos: [0.13, 2.17, -0.13] },
    { st: 2, text: '갈고리 이음', target: tHook, k: 0.36, pos: [0.13, 2.29, -0.17] },
    { st: 2, text: '용수철 통', target: tTube, k: 0.36, pos: [0.13, 2.6, -0.44] },
    { st: 2, text: '감긴 문', target: tCoil, k: 0.36, pos: [0.05, 2.86, -0.06] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let goal = 0; // 조작 목표(감김 정도 u)
  let cur = 0;
  let dir = 0;
  let back = false; // 조작 → 자동으로 돌아가는 중
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed === 0 || performance.now() - lastUpd > 250;

  const p0: [number, number] = [0, 0];
  const p1: [number, number] = [0, 0];
  const cp: [number, number, number] = [0, 0, 0];
  const bx = v3(1, 0, 0);
  const by = v3(0, 1, 0);
  const bz = v3(0, 0, 1);
  const negX = v3(-1, 0, 0);
  const mc = new THREE.Matrix4();

  const pose = (): void => {
    const u = cur;
    for (let i = 0; i < K.SLAT_N; i++) {
      K.pinAt(i * K.PITCH, u, p0);
      K.pinAt((i + 1) * K.PITCH, u, p1);
      const dz = p0[0] - p1[0];
      const dy = p0[1] - p1[1];
      const l = Math.hypot(dz, dy);
      by.set(0, dy / l, dz / l);
      bz.set(0, -dz / l, dy / l);
      mc.makeBasis(bx, by, bz);
      mc.setPosition(0, p0[1] - CY, p0[0]);
      slatFull.setMatrixAt(i, mc);
    }
    slatFull.instanceMatrix.needsUpdate = true;
    K.pinAt(K.LEN, u, p1);
    bar.position.set(0, p1[1], p1[0]);

    const A = K.barrelAngle(u);
    barrel.rotation.x = -A;
    smallSp.rotation.x = (-A * K.Z1) / K.Z2;
    const off = -A * K.RC1;
    for (let i = 0; i < K.CHAIN_N; i++) {
      K.chainAt(i * K.CP + off, cp);
      // 링크: 길이 방향 = 길, 너비 방향 = x
      by.set(0, Math.sin(cp[2]), Math.cos(cp[2]));
      bz.set(0, Math.cos(cp[2]), -Math.sin(cp[2]));
      mc.makeBasis(by, bz, negX);
      mc.setPosition(SPX, cp[1], cp[0]);
      (i % 2 === 0 ? chIn : chOut).setMatrixAt(i >> 1, mc);
    }
    chIn.instanceMatrix.needsUpdate = true;
    chOut.instanceMatrix.needsUpdate = true;
    if (stage === 1) setSpring(u);

    const auto = !manual && !back;
    const pu = auto ? K.pressAt(tm, 1) : 0;
    const pd = auto ? K.pressAt(tm, -1) : 0;
    bUp.g.position.z = -0.013 * pu;
    bDn.g.position.z = -0.013 * pd;
    bUp.m.emissiveIntensity = dir > 0 ? 0.9 : 0;
    bDn.m.emissiveIntensity = dir < 0 ? 0.9 : 0;
    const hu = auto && K.handAt(tm, 1);
    const hd = auto && K.handAt(tm, -1);
    press.visible = stage === 0 && (hu || hd);
    press.position.set(1.33, 1.36 + (hu ? 0.1 : -0.1), 0.156 - 0.013 * Math.max(pu, pd));

    // 매달린 문이 짧아지면 무게 화살표도 짧아진다
    const wl = 0.05 + 0.2 * (1 - K.openOf(u));
    wShaft.scale.y = wl;
    wHead.position.y = -wl;
    weight.visible = stage === 1;
    twist.visible = stage === 1;

    cover.visible = stage === 0;
    hoodLip.visible = stage === 0;
    endR.visible = stage === 0;
    rightIn.visible = stage !== 2;
    barrelR.visible = stage !== 2;
    shell.visible = stage !== 2;
    shaftCut.visible = stage === 2;
    slatFull.visible = stage === 0;
    slatHalf.visible = stage !== 0;
    slatCap.visible = stage !== 0;
    barFull.visible = stage === 0;
    barHalf.visible = stage !== 0;

    // 문이 지나가 버린 자리를 가리키지 않게, 가리키는 점을 문의 아래 끝 위로 둔다
    const lowPin = p1[1];
    tSlatMove.position.y = Math.max(1.55, Math.min(2.26, lowPin + 0.05));
    tHook.position.y = Math.max(2.235, lowPin);
    tSec.position.y = Math.max(2.16, lowPin + 0.0375);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
    wraps[2]!.position.y = 0.42 + 1.5 * K.openOf(u);
  };

  const auto = (): void => {
    cur = K.uAt(tm);
    dir = K.dirAt(tm);
  };
  /** dt 초 동안 목표로 — 모터 빠르기의 두 배까지 */
  const toward = (target: number, d: number): boolean => {
    const step = (Math.abs(d) * 2) / (K.UP1 - K.UP0);
    const e = target - cur;
    dir = Math.abs(e) < 1e-6 ? 0 : Math.sign(e);
    if (Math.abs(e) <= step) {
      cur = target;
      return true;
    }
    cur += Math.sign(e) * step;
    return false;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    pose();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const o = K.openOf(cur);
    const phase = dir > 0 ? '열리는 중' : dir < 0 ? '닫히는 중' : o > 0.98 ? '열림' : o < 0.02 ? '닫힘' : '멈춤';
    const out: MovementNote[] = [
      { label: '문', value: phase },
      { label: '열림 정도', value: `${Math.round(o * 100)}%` },
      { label: '통 각', value: `${Math.round((K.barrelAngle(cur) * 180) / Math.PI)}°` },
      { label: '용수철', value: dir > 0 ? '풀리면서 통을 돌려 줘요' : dir < 0 ? '문 무게에 다시 감겨요' : o > 0.98 ? '조금만 감겨 있어요' : o < 0.02 ? '가장 많이 감겨 있어요' : '감긴 채 문을 받쳐요' }
    ];
    const principle = [
      '통이 돌면 문이 감겨 올라가요.',
      '통 속 용수철이 문 무게를 덜어 줘요.',
      '살이 이어진 문이 하나로 감겨 올라가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 1) {
      out.push({ label: '메모', value: '용수철의 왼쪽 끝은 멈춘 축에, 오른쪽 끝은 통에 붙어 있어요. 주황 화살표는 용수철이 통을 돌리는 힘, 파랑 화살표는 매달린 문의 무게예요.' });
      out.push({ label: '메모', value: '속을 보이려고 상자 앞을 떼고, 오른쪽 반은 문을 치우고 통의 앞쪽을 잘라 냈어요. 살구색이 잘린 면이에요.' });
    } else if (stage === 2) {
      out.push({ label: '메모', value: '문의 가운데를 잘라 옆에서 봐요. 살구색이 잘린 면이고, 오른쪽 반과 모터는 치웠어요.' });
      out.push({ label: '메모', value: '살의 철판은 잘 보이게 실제보다 두껍게 그렸어요.' });
    } else {
      out.push({ label: '메모', value: '초록 단추를 누르면 상자 속 모터가 돌아요. 문이 끝까지 가면 모터가 저절로 멈춰요.' });
      out.push({ label: '메모', value: '손이나 크랭크로 돌리는 문도 있어요. 여기서는 모터로 돌리는 문을 그렸고, 움직이는 시간은 짧게 줄였어요.' });
    }
    return out;
  };

  const VIEW0 = { pos: [1.18, 1.9, 4.45] as [number, number, number], target: [0.02, 1.47, -0.1] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '통이 돌면 문이 감겨 올라가요.', view: VIEW0 },
      { id: 'drum', label: '통과 용수철', hint: '통 속 용수철이 문 무게를 덜어 줘요.', view: { pos: [1.4, 3.0, 1.62], target: [0.6, 2.46, -0.05] } },
      { id: 'slats', label: '문 살', hint: '살이 이어진 문이 하나로 감겨 올라가요.', view: { pos: [0.88, 2.72, 0.52], target: [-0.03, 2.45, -0.06] } }
    ],
    setStage,
    controls: [{ id: 'lift', label: '문', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '닫힘', values: { lift: 0 } },
      { label: '열림', values: { lift: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lift') return;
      manual = true;
      back = false;
      goal = K.uOfOpen(K.clamp(v, 0, 100) / 100);
      if (stopped()) {
        cur = goal;
        dir = 0;
      }
      pose();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      back = !stopped();
      if (!back) auto();
      pose();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      if (manual) toward(goal, d);
      else {
        tm += d;
        if (back) back = !toward(K.uAt(tm), d);
        if (!back) auto();
      }
      pose();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const im of [slatFull, slatHalf, slatCap, chIn, chOut]) im.dispose();
    }
  };
}
