// 198 박자기(태엽 메트로놈) — 나무 몸통 앞의 흔들이가 똑딱이고, 흔들이에 끼운 추의 높이가 빠르기를 정한다.
// 태엽이 든 큰 기어 → 작은 기어 → 두 줄 톱니바퀴 → 흔들이 축의 홈 파인 원판(비탈 날개)을 번갈아 민다.
// 설계표 docs/modern100-sheets/198.md 「업그레이드 결과」 · 식 kit/k198.ts.
// 좌표: x 오른쪽(태엽 키 쪽), y 위, z 앞(카메라). 기계는 moveG 로컬(흔들이 축이 원점, 앞면 기울기만큼 뒤로 누움).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, chrome, darkSteel, glow, paint, rubber, steel, wood } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import {
  circlePath,
  circlePts,
  creased,
  extrude,
  lathe,
  loft,
  merge,
  mesh,
  rodProfile,
  shapeFrom,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { MdTone } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k198';

const RAD = K.RAD;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];

// ───────────── 몸통(위로 갈수록 좁은 네모 뿔) ─────────────
const TAN = 0.163; //            벽의 기울기
const AL = Math.atan(TAN);
const CA = Math.cos(AL);
const SA = Math.sin(AL);
const Y0 = 0.31; //              벽 아래(받침 윗면)
const YT = 2.8; //               벽 위
const YF = 1.33; //              앞판 윗선
const W = 0.045; //              벽 두께
const PY = 1.17; //              흔들이 축 높이
const Z_FACE = 0.14; //          축에서 앞판 겉면까지(moveG z)
const Z_PANEL = -0.05; //        축에서 눈금 벽 면까지
/** 높이 y 에서 몸통 반폭 */
const H = (y: number): number => 0.7 - TAN * (y - 0.23);
const RECESS = (Z_FACE - Z_PANEL) / CA;
const PZ = H(PY) - Z_FACE / CA;

// 기계(moveG 로컬). 옆에서 본 모양은 (a, b) = (−z, y)
const DISC_A = 0.26; //          홈 파인 원판의 뒷면
const ESC: V2 = [DISC_A, -(K.RHO + K.R_ESC - K.DIP)];
const BAR: V2 = [ESC[0] + Math.sqrt(K.CD * K.CD - 0.01), ESC[1] - 0.1];
const KEY_X = 0.72;

/** 겹친 점 없는 둥근 사각형 */
function rrPts(w: number, h: number, r: number, n = 6): V2[] {
  const pts: V2[] = [];
  for (const [sx, sy, a0] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]] as [number, number, number][])
    for (let k = 0; k <= n; k++) {
      const [x, y] = pol(r, a0 + (90 / n) * k);
      pts.push([sx * (w / 2 - r) + x, sy * (h / 2 - r) + y]);
    }
  return pts;
}

/** 옆에서 본 윤곽(a = −z, b = y)을 x0~x1 두께로 */
function side(shape: THREE.Shape | THREE.Shape[], x0: number, x1: number, c = 0.003, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, segs);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** 축이 x 인 회전체(단면 (r, x)) */
function latheX(p: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** 축이 z 인 회전체(단면 (r, z)) */
function latheZ(p: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
/** 옆에서 본 평기어 */
function gearX(z: number, bore: number, phase: number, x0: number, x1: number): THREE.BufferGeometry {
  const rp = (K.M * z) / 2;
  const h = x1 - x0;
  const g = loft(involuteOutline(z, rp + K.M, rp - 1.25 * K.M, phase * RAD), [circlePts(bore, 40)], [
    { z: -h / 2, s: 1 },
    { z: h / 2, s: 1 }
  ]);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** 꼭짓점 8개(아래 넷 + 위 넷, 같은 차례)로 된 덩어리 */
function hexa(p: [number, number, number][]): THREE.BufferGeometry {
  const f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const c = v3(0, 0, 0);
  for (const q of p) c.add(v3(...q).multiplyScalar(1 / 8));
  const pos: number[] = [];
  for (const q of f) {
    const [a, b, d, e] = q.map((i) => v3(...p[i]!)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const n = b.clone().sub(a).cross(d.clone().sub(a));
    const out = n.dot(a.clone().sub(c)) > 0;
    for (const v of out ? [a, b, d, a, d, e] : [a, d, b, a, e, d]) pos.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 20);
}
/** 두 점 사이 띠(양 끝을 r0, r1 만큼 비움) */
function link(p: V2, q: V2, w: number, r0 = 0, r1 = 0): THREE.Shape {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const u: V2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  const at = (s: number, n: number): V2 => [p[0] + u[0] * s - u[1] * n, p[1] + u[1] * s + u[0] * n];
  return shapeFrom([at(r0, -w), at(L - r1, -w), at(L - r1, w), at(r0, w)]);
}

function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 벽 한 장: 윤곽(가로, 높이 y)을 기운 면에 세운다. outer: 높이 y0 에서 겉면의 자리 */
function wall(pts: V2[], face: 'front' | 'back' | 'left' | 'right', recess = 0, hole?: { x: number; y: number; r: number }, th = W): THREE.BufferGeometry {
  const s = shapeFrom(pts.map(([x, y]) => [x, (y - Y0) / CA] as V2));
  if (hole) s.holes.push(circlePath(hole.x, (hole.y - Y0) / CA, hole.r));
  const g = extrude(s, th, 0.006, 32, 1);
  g.translate(0, 0, -th / 2);
  const d = H(Y0) - recess;
  const B: Record<string, [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = {
    front: [v3(1, 0, 0), v3(0, CA, -SA), v3(0, SA, CA), v3(0, Y0, d)],
    back: [v3(-1, 0, 0), v3(0, CA, SA), v3(0, SA, -CA), v3(0, Y0, -d)],
    right: [v3(0, 0, -1), v3(-SA, CA, 0), v3(CA, SA, 0), v3(d, Y0, 0)],
    left: [v3(0, 0, 1), v3(SA, CA, 0), v3(-CA, SA, 0), v3(-d, Y0, 0)]
  };
  const [ex, ey, ez, o] = B[face]!;
  g.applyMatrix4(new THREE.Matrix4().makeBasis(ex, ey, ez).setPosition(o));
  return g;
}

/** 눈금판 그림(위가 느림). 추의 윗선이 가리키는 자리에 줄과 수를 적는다 */
const PL_W = 0.4;
const PL_Y0 = 0.3;
const PL_Y1 = 1.61;
const EDGE = 0.09; // 추 가운데에서 윗선까지
function scaleTexture(): THREE.CanvasTexture {
  const S = 900;
  const cv = document.createElement('canvas');
  cv.width = PL_W * S;
  cv.height = Math.round((PL_Y1 - PL_Y0) * S);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#f6edd6';
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#2b2622';
  c.textBaseline = 'middle';
  c.font = `700 ${0.062 * S}px Arial, sans-serif`;
  K.MARKS.forEach((b, i) => {
    const y = cv.height - (K.dOf(b) * K.CM + EDGE - PL_Y0) * S;
    const left = i % 2 === 0;
    c.fillRect(left ? 0.135 * S : 0.205 * S, y - 3, 0.06 * S, 6);
    c.textAlign = left ? 'right' : 'left';
    c.fillText(String(b), left ? 0.122 * S : 0.273 * S, y);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 태엽: 가운데 축에서 통 안벽까지 감긴 납작한 쇠띠. set(축 각, 통 각)이면 버퍼만 고친다 */
function buildSpring(mat: THREE.Material, x0: number, x1: number, r0: number, r1: number): { m: THREE.Mesh; set: (inner: number, outer: number) => void } {
  const N = 260;
  const th = 0.0055;
  const pos = new Float32Array((N + 1) * 8 * 3);
  const nor = new Float32Array(pos.length);
  const idx: number[] = [];
  // 점 차례: 바깥면 2, 안쪽면 2, 앞 모서리 2, 뒤 모서리 2
  for (let i = 0; i < N; i++) {
    const a = i * 8;
    const b = a + 8;
    for (const [p, q] of [[0, 1], [2, 3], [4, 5], [6, 7]] as [number, number][]) idx.push(a + p, b + p, a + q, b + p, b + q, a + q);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  mat.side = THREE.DoubleSide;
  const m = mesh(geo, mat);
  m.frustumCulled = false;
  let last = NaN;
  const set = (inner: number, outer: number): void => {
    if (inner + outer * 1.7 === last) return;
    last = inner + outer * 1.7;
    const turns = (outer - inner) / (2 * Math.PI);
    const w = K.clamp((turns - 4.4) / 0.6, 0, 1); // 감길수록 가운데로 모인다
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const r = r0 + (r1 - r0) * (u * (1 - 0.55 * w) + 0.55 * w * u * u * u * u);
      const a = inner + (outer - inner) * u;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const put = (k: number, x: number, rr: number, nx: number, nr: number): void => {
        const o = (i * 8 + k) * 3;
        pos[o] = x;
        pos[o + 1] = rr * sa;
        pos[o + 2] = -rr * ca;
        nor[o] = nx;
        nor[o + 1] = nr * sa;
        nor[o + 2] = -nr * ca;
      };
      put(0, x0, r + th / 2, 0, 1);
      put(1, x1, r + th / 2, 0, 1);
      put(2, x1, r - th / 2, 0, -1);
      put(3, x0, r - th / 2, 0, -1);
      put(4, x1, r + th / 2, 1, 0);
      put(5, x1, r - th / 2, 1, 0);
      put(6, x0, r - th / 2, -1, 0);
      put(7, x0, r + th / 2, -1, 0);
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.getAttribute('normal').needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
  return { m, set };
}

/** 곧은 화살표(+y 로 len, 끝이 원점) */
function arrowGeo(len: number): THREE.BufferGeometry {
  return merge([
    new THREE.CylinderGeometry(0.018, 0.018, len - 0.09, 16).translate(0, -0.09 - (len - 0.09) / 2, 0),
    new THREE.ConeGeometry(0.05, 0.1, 24).translate(0, -0.05, 0)
  ]);
}
function overlay(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.castShadow = false;
    c.receiveShadow = false;
    c.layers.set(1);
    c.userData.noAO = true;
  });
  setMM(o, { kind: 'arrow' });
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
  still?: boolean;
}

export default function buildD198(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.1, 1.75));

  // ───────────── 재질 ─────────────
  const matWood = wood(0x7c3f22, { roughness: 0.42 });
  const matTrim = wood(0x5a2c18, { roughness: 0.42 });
  const matPanel = wood(0x9a5a34, { roughness: 0.55 });
  const matBrass = brass();
  const matFrame = steel({ color: 0xaeb8c2, roughness: 0.45 });
  const matAxle = steel();
  const matEsc = paint(0x2f7fd8, { roughness: 0.32, metalness: 0.3 });
  const matDisc = paint(0xf08c1e, { roughness: 0.32, metalness: 0.3 });

  // ───────────── 몸통 ─────────────
  const caseG = named(new THREE.Group(), 'caseG');
  setMM(caseG, { kind: 'block' });
  g.add(caseG);
  {
    const slab = (w: number, y0: number, y1: number, c: number, r = 0.05): THREE.BufferGeometry => {
      const s = extrude(shapeFrom(rrPts(w, w, r)), y1 - y0, c, 12, 3);
      s.rotateX(-Math.PI / 2);
      s.translate(0, (y0 + y1) / 2, 0);
      return s;
    };
    caseG.add(named(mesh(merge([slab(1.52, 0.225, 0.29, 0.02), slab(1.44, 0.285, Y0, 0.008)]), matTrim), 'plinth'));
    caseG.add(named(mesh(merge([slab(0.66, YT - 0.002, YT + 0.045, 0.014), slab(0.5, YT + 0.04, YT + 0.085, 0.02)]), matTrim), 'topCap'));
    const feet: THREE.BufferGeometry[] = [];
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) feet.push(lathe([[0, 0.18], [0.05, 0.18], [0.065, 0.19], [0.065, 0.226], [0, 0.226]], 28).translate(x, 0, z));
    caseG.add(named(mesh(merge(feet), rubber()), 'feet'));
  }
  const iw = (y: number): number => H(y) - W / CA - 0.001;
  const quad = (y0: number, y1: number): V2[] => [[-iw(y0), y0], [iw(y0), y0], [iw(y1), y1], [-iw(y1), y1]];
  const sidePts = (sg: number): V2[] => {
    // 앞쪽은 앞판 높이까지만 두껍고, 그 위는 흔들이가 지나가게 물러나 있다(sg: 가로축이 −z 면 −1)
    const p: V2[] = [[-H(Y0), Y0], [H(Y0), Y0], [H(YF), YF], [H(YF) - RECESS, YF], [H(YT) - RECESS, YT], [-H(YT), YT]];
    return sg > 0 ? p : p.map(([x, y]) => [-x, y] as V2).reverse();
  };
  // 태엽 축의 세계 자리
  const keyY = PY + CA * BAR[1] - SA * BAR[0];
  const keyZ = PZ - SA * BAR[1] - CA * BAR[0];
  const wallL = named(mesh(wall(sidePts(1), 'left'), matWood), 'wallLeft');
  const wallR = named(mesh(wall(sidePts(-1), 'right', 0, { x: -keyZ, y: keyY, r: 0.055 }), matWood), 'wallRight');
  const wallB = named(mesh(wall(quad(Y0, YT), 'back'), matWood), 'wallBack');
  const fascia = named(mesh(wall(quad(Y0, YF), 'front'), matWood), 'body');
  {
    // 앞판 윗선의 둥근 테
    const lip = extrude(shapeFrom(rrPts(2 * H(YF), 0.05, 0.02)), 0.066, 0.012, 8, 3);
    lip.rotateX(-AL);
    lip.translate(0, YF + 0.004, H(YF) - 0.021);
    fascia.add(named(mesh(lip, matTrim), 'fasciaLip'));
  }
  const pBot = PY + 0.06;
  const panel = named(mesh(wall(quad(pBot, YT), 'front', RECESS, undefined, 0.03), matPanel), 'scalePanel');
  caseG.add(wallL, wallR, wallB, fascia, panel);
  // 키 구멍의 놋쇠 테
  {
    const ring = latheX(tubeProfile(0.036, 0.075, -0.012, 0.012, 0.004), 40);
    ring.rotateZ(AL);
    const x = H(keyY) + 0.012;
    ring.translate(x, keyY, keyZ);
    wallR.add(named(mesh(ring, matBrass), 'keyRing'));
  }

  // ───────────── 기계(앞면 기울기만큼 누움) ─────────────
  const moveG = named(new THREE.Group(), 'moveG');
  moveG.position.set(0, PY, PZ);
  moveG.rotation.x = -AL;
  g.add(moveG);

  // 눈금판
  const scaleTex = scaleTexture();
  const scaleG = named(new THREE.Group(), 'scale');
  {
    const mid = (PL_Y0 + PL_Y1) / 2;
    const plate = extrude(shapeFrom(rrPts(PL_W + 0.02, PL_Y1 - PL_Y0 + 0.02, 0.02)), 0.005, 0.001);
    plate.translate(0, mid, Z_PANEL + 0.0025);
    const matScale = paint(0xffffff, { roughness: 0.6, metalness: 0 });
    matScale.map = scaleTex;
    matScale.clearcoat = 0;
    const face = new THREE.PlaneGeometry(PL_W, PL_Y1 - PL_Y0);
    face.translate(0, mid, Z_PANEL + 0.0056);
    scaleG.add(named(mesh(plate, matBrass), 'scaleFrame'), named(mesh(face, matScale), 'scaleFace'));
    setMM(scaleG, { kind: 'block' });
    moveG.add(scaleG);
  }

  // 틀: 옆판 둘 + 흔들이 축을 받치는 가로대 둘
  {
    const frameG = named(new THREE.Group(), 'frameG');
    setMM(frameG, { kind: 'block' });
    const FA = 0.15; // 앞다리·앞 가로대
    const RA = 0.45; // 뒤 가로대
    const footB = (a: number): number => (Y0 - 0.004 - PY + SA * a) / CA;
    const parts: THREE.BufferGeometry[] = [];
    for (const x of [-0.325, 0.3]) {
      const x1 = x + 0.025;
      const add = (s: THREE.Shape): void => void parts.push(side(s, x, x1, 0.002));
      // 앞다리는 왼쪽에만 둔다(오른쪽은 톱니바퀴와 원판이 보이게 틔운다)
      if (x < 0) {
        add(link([FA, 0.03], [FA, footB(FA)], 0.026));
        add(link([FA, ESC[1]], ESC, 0.02, 0, 0.026));
      }
      add(link([FA - 0.013, 0.022], [RA + 0.013, 0.022], 0.013));
      add(link([RA, 0.03], BAR, 0.024, 0, 0.045));
      add(link(BAR, [BAR[0], footB(BAR[0])], 0.026, 0.045));
      add(link(ESC, BAR, 0.02, 0.026, 0.045));
      parts.push(latheX(tubeProfile(0.019, 0.042, x - 0.004, x1 + 0.004, 0.003), 32).translate(0, ESC[1], -ESC[0]));
      parts.push(latheX(tubeProfile(0.0315, 0.062, x - 0.004, x1 + 0.004, 0.003), 32).translate(0, BAR[1], -BAR[0]));
    }
    for (const a of [FA, RA]) {
      const s = shapeFrom(rrPts(0.604, 0.06, 0.01));
      s.holes.push(circlePath(0, 0, 0.0155));
      parts.push(extrude(s, 0.026, 0.003, 32).translate(0, 0, -a));
    }
    frameG.add(named(mesh(merge(parts), matFrame), 'frame'));
    moveG.add(frameG);
  }

  // ───────────── 흔들이: 막대 + 아래 무거운 추 + 축 + 홈 파인 원판 ─────────────
  const pendG = named(new THREE.Group(), 'pendG');
  setMM(pendG, { kind: 'lever', axis: 'z' });
  moveG.add(pendG);
  const BOB = -K.L_CM * K.CM;
  {
    // 납작한 막대: 오른쪽 모서리에 눈금 자리마다 작은 홈
    const hw = 0.0125;
    const pts: V2[] = [[-hw, BOB + 0.02], [hw, BOB + 0.02]];
    for (const b of [...K.MARKS].reverse()) {
      const y = K.dOf(b) * K.CM;
      pts.push([hw, y - 0.007], [hw - 0.005, y], [hw, y + 0.007]);
    }
    pts.push([hw, 1.59], [0.006, 1.605], [-0.006, 1.605], [-hw, 1.59]);
    const rod = named(mesh(extrude(shapeFrom(pts), 0.012, 0.001), chrome({ roughness: 0.2 })), 'rod');
    const hub = latheZ(tubeProfile(0.013, 0.038, -0.03, 0.026, 0.004), 40);
    const hubNut = latheZ([[0, 0.02], [0.022, 0.02], [0.022, 0.036], [0.014, 0.042], [0, 0.042]], 32);
    pendG.add(rod, named(mesh(merge([hub, hubNut]), matBrass), 'rodHub'));
    const bp: V2[] = [[0, -0.062], [0.06, -0.06], [0.105, -0.045], [0.128, -0.022], [0.13, 0], [0.128, 0.022], [0.105, 0.045], [0.06, 0.06], [0, 0.062]];
    const bob = latheZ(bp, 56);
    bob.translate(0, BOB, 0);
    pendG.add(named(mesh(bob, darkSteel({ color: 0x4c5560, roughness: 0.5 })), 'lowBob'));
    pendG.add(named(mesh(latheZ(rodProfile(0.0145, -0.49, 0.022, 0.003, 0), 28), matAxle), 'pendAxle'));

    // 원판: 아래에 홈, 홈 양쪽에서 앞으로 굽은 비탈 날개
    const e = (K.NOTCH_E / K.RC) / RAD;
    const f = ((K.NOTCH_E - K.FLAP_F) / K.RC) / RAD;
    const rIn = 0.106;
    const op: V2[] = [];
    for (let i = 0; i <= 60; i++) op.push(pol(K.RHO, -90 + e + ((360 - 2 * e) * i) / 60));
    for (let i = 0; i <= 8; i++) op.push(pol(rIn, -90 - e + (2 * e * i) / 8));
    const s = shapeFrom(op);
    s.holes.push(circlePath(0, 0, 0.0145));
    const plate = extrude(s, 0.008, 0, 4).translate(0, 0, -DISC_A + 0.004);
    const flaps = [-1, 1].map((sg) => {
      const P = (r: number, deg: number, z: number): [number, number, number] => {
        const [x, y] = pol(r, -90 + sg * deg);
        return [x, y, -DISC_A + z];
      };
      const ra = 0.111;
      const rb = K.RHO - 0.001;
      const t = 0.0075;
      return hexa([P(ra, e, 0), P(rb, e, 0), P(rb, f, K.FLAP_H), P(ra, f, K.FLAP_H), P(ra, e, t), P(rb, e, t), P(rb, f, K.FLAP_H + t), P(ra, f, K.FLAP_H + t)]);
    });
    const collar = latheZ(tubeProfile(0.0145, 0.034, -DISC_A + 0.008, -DISC_A + 0.034, 0.003), 32);
    pendG.add(named(mesh(merge([plate, ...flaps, collar]), matDisc), 'notchDisc'));
  }
  // 끼워 옮기는 추(막대가 지나는 네모 구멍)
  const weight = named(new THREE.Group(), 'weight');
  {
    const lo = loft(rrPts(0.24, 0.074, 0.014), [[[-0.0135, -0.0072], [0.0135, -0.0072], [0.0135, 0.0072], [-0.0135, 0.0072]]], [
      { z: -EDGE, s: 0.7, hs: 1 },
      { z: -EDGE + 0.008, s: 0.76, hs: 1 },
      { z: EDGE - 0.008, s: 1, hs: 1 },
      { z: EDGE, s: 0.95, hs: 1 }
    ]);
    lo.rotateX(-Math.PI / 2);
    weight.add(named(mesh(lo, brass({ color: 0xe6b03c, roughness: 0.22 })), 'weightBody'));
    // 앞면의 손끝 홈 띠
    const grip = [-0.02, 0, 0.02].map((y) => extrude(shapeFrom(rrPts(0.12, 0.009, 0.004)), 0.007, 0.001).translate(0, y, 0.0335));
    weight.add(named(mesh(merge(grip), darkSteel()), 'weightGrip'));
    pendG.add(weight);
  }

  // ───────────── 두 줄 톱니바퀴 + 작은 기어 ─────────────
  const escG = named(new THREE.Group(), 'escG');
  escG.position.set(0, ESC[1], -ESC[0]);
  moveG.add(escG);
  const dirGE = Math.atan2(ESC[1] - BAR[1], ESC[0] - BAR[0]) / RAD; // 큰 기어에서 본 작은 기어 쪽
  {
    const parts: THREE.BufferGeometry[] = [];
    const rim = 0.128;
    for (const row of [0, 1]) {
      // 이의 앞면(도는 쪽)은 곧고 뒤는 비스듬하다. 오른쪽 줄(+x)이 먼저 걸려 있다
      const pts: V2[] = [];
      for (let k = 0; k < K.N_ESC; k++) {
        const a = 90 - 0.3 + k * 2 * K.STEP - (row === 0 ? K.STEP : 0);
        pts.push(pol(rim, a - 27), pol(rim, a - 17), pol(K.R_ESC, a - 2.5), pol(K.R_ESC, a), pol(rim, a), pol(rim, a + 9));
      }
      const s = shapeFrom(pts);
      s.holes.push(circlePath(0, 0, 0.03));
      const win = 5;
      for (let i = 0; i < win; i++) {
        const [cx, cy] = pol(0.083, i * 72);
        s.holes.push(circlePath(cx, cy, 0.026));
      }
      const x = (row === 0 ? -1 : 1) * K.ROW_X;
      parts.push(side(s, x - K.TOOTH_W / 2, x + K.TOOTH_W / 2, 0, 24));
    }
    parts.push(latheX(tubeProfile(0.0185, 0.04, -0.075, 0.075, 0.003), 36));
    escG.add(named(mesh(merge(parts), matEsc), 'escWheel'));
    escG.add(named(mesh(latheX(rodProfile(0.0185, -0.34, 0.34, 0.003, 0.003), 28), matAxle), 'escShaft'));
    const pin = named(mesh(gearX(K.Z_SMALL, 0.0185, dirGE + 180 + 180 / K.Z_SMALL, 0.12, 0.18), matEsc), 'smallGear');
    setMM(pin, { kind: 'gear', axis: 'x', teeth: K.Z_SMALL, module: K.M, rp: (K.M * K.Z_SMALL) / 2, ra: (K.M * K.Z_SMALL) / 2 + K.M, rf: (K.M * K.Z_SMALL) / 2 - 1.25 * K.M, width: 0.06 });
    escG.add(pin);
  }

  // ───────────── 태엽 통 = 큰 기어 ─────────────
  const drumG = named(new THREE.Group(), 'drumG');
  drumG.position.set(0, BAR[1], -BAR[0]);
  moveG.add(drumG);
  const R_IN = 0.252;
  {
    const big = named(mesh(gearX(K.Z_BIG, 0.031, dirGE, 0.13, 0.17), matBrass), 'bigGear');
    const rp = (K.M * K.Z_BIG) / 2;
    setMM(big, { kind: 'gear', axis: 'x', teeth: K.Z_BIG, module: K.M, rp, ra: rp + K.M, rf: rp - 1.25 * K.M, width: 0.04 });
    drumG.add(big);
    drumG.add(named(mesh(latheX(tubeProfile(R_IN, 0.266, 0.168, 0.275, 0.003), 72), matBrass), 'drumWall'));
    // 태엽 바깥 끝을 통에 잡는 못
    const riv = latheX([[0, 0.17], [0.011, 0.17], [0.011, 0.278], [0, 0.284]], 20);
    riv.translate(0, 0, -(R_IN - 0.012));
    drumG.add(named(mesh(riv, darkSteel()), 'springRivet'));
  }
  const spring = buildSpring(paint(0x3fa37a, { roughness: 0.35, metalness: 0.3 }), 0.182, 0.268, 0.0335, R_IN - 0.004);
  spring.m.name = 'mainspring';
  const springG = named(new THREE.Group(), 'springG');
  springG.position.copy(drumG.position);
  springG.add(spring.m);
  moveG.add(springG);

  // ───────────── 태엽 축 + 되풀림 막이 톱니 + 키 ─────────────
  const keyG = named(new THREE.Group(), 'keyG');
  keyG.position.copy(drumG.position);
  moveG.add(keyG);
  const N_R = 12;
  const R_R = 0.1;
  const R_R0 = 0.08;
  const R_OFF = 87; // 골이 시작하는 각
  {
    keyG.add(named(mesh(latheX(rodProfile(0.031, -0.34, 0.62, 0.004, 0), 36), matAxle), 'keyShaft'));
    // 감는 쪽(오른쪽에서 볼 때 시계 방향)으로만 미끄러지는 톱니
    const pts: V2[] = [];
    for (let k = 0; k < N_R; k++) for (let j = 0; j <= 4; j++) pts.push(pol(R_R0 + ((R_R - R_R0) * j) / 4, R_OFF + (360 / N_R) * (k + j / 4)));
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 0, 0.031));
    keyG.add(named(mesh(side(s, 0.335, 0.362, 0.001), darkSteel({ color: 0x6a7480 })), 'ratchet'));
    // 나비 모양 키: 목 + 날개 두 짝(고리)
    const neck = latheX([[0, 0.6], [0.034, 0.6], [0.034, KEY_X], [0.042, KEY_X + 0.012], [0.042, KEY_X + 0.05], [0.02, KEY_X + 0.09], [0, KEY_X + 0.09]], 36);
    const half: V2[] = [[0.0, -0.06], [0.05, -0.045]];
    for (let i = 0; i <= 20; i++) half.push([0.125 + 0.075 * Math.cos((-130 + 13 * i) * RAD), 0.018 + 0.078 * Math.sin((-130 + 13 * i) * RAD)]);
    half.push([0.045, 0.05], [0, 0.03]);
    const wing = shapeFrom([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y] as V2)]);
    for (const sg of [-1, 1]) wing.holes.push(circlePath(sg * 0.127, 0.02, 0.04));
    const wg = extrude(wing, 0.026, 0.006, 24, 3);
    wg.rotateZ(-Math.PI / 2); // 모양의 +y 가 바깥(+x)
    wg.translate(KEY_X + 0.075, 0, 0);
    keyG.add(named(mesh(merge([neck, wg]), brass({ color: 0xd9b25a, roughness: 0.24 })), 'key'));
  }
  // 톱니를 막는 멈춤쇠(틀의 핀에 걸림)
  const pawlG = named(new THREE.Group(), 'pawlG');
  const PAWL: V2 = [BAR[0] - 0.112, BAR[1] + 0.12];
  pawlG.position.set(0, PAWL[1], -PAWL[0]);
  moveG.add(pawlG);
  {
    // 핀은 옆판에 붙인 작은 팔이 받친다
    const arm = side(link(BAR, PAWL, 0.02, 0.055, -0.012), 0.302, 0.324, 0.002);
    const pin = latheX(rodProfile(0.013, 0.31, 0.375, 0, 0.003), 24).translate(0, PAWL[1], -PAWL[0]);
    moveG.add(named(mesh(merge([arm, pin]), matFrame), 'pawlPin'));
  }
  const pawlLen = 0.115;
  {
    const s = shapeFrom([...circlePts(0.024, 32).filter(([x]) => x <= 0.004).sort((p, q) => (Math.atan2(p[1], p[0]) + 2 * Math.PI) % (2 * Math.PI) - ((Math.atan2(q[1], q[0]) + 2 * Math.PI) % (2 * Math.PI))), [0.05, -0.008], [pawlLen, -0.006], [pawlLen, 0.008], [0.05, 0.018]]);
    s.holes.push(circlePath(0, 0, 0.0132));
    pawlG.add(named(mesh(side(s, 0.336, 0.36, 0.001), matDisc), 'pawl'));
  }

  // ───────────── 손의 힘(보라) ─────────────
  const matHand = glow(PURPLE, 0.9);
  const keyArrow = named(new THREE.Group(), 'keyForce');
  {
    const r = 0.27;
    const arc = new THREE.TorusGeometry(r, 0.016, 12, 40, 120 * RAD);
    arc.rotateZ(35 * RAD);
    const [cx, cy] = pol(r, 27);
    const cone = new THREE.ConeGeometry(0.048, 0.1, 24);
    cone.rotateZ((27 - 180) * RAD);
    cone.translate(cx, cy, 0);
    const a = merge([arc, cone]);
    a.rotateY(Math.PI / 2);
    a.translate(KEY_X + 0.08, 0, 0);
    keyArrow.add(mesh(a, matHand));
    keyArrow.position.copy(drumG.position);
    overlay(keyArrow);
    moveG.add(keyArrow);
  }
  const pushArrow = named(new THREE.Group(), 'pushForce');
  pushArrow.add(mesh(arrowGeo(0.32), matHand));
  overlay(pushArrow);
  pendG.add(pushArrow);
  const slideArrow = named(new THREE.Group(), 'slideForce');
  slideArrow.add(mesh(arrowGeo(0.3).translate(0, 0.15, 0), matHand));
  slideArrow.position.set(0.2, 0, 0.03);
  overlay(slideArrow);
  weight.add(slideArrow);

  // ───────────── 지시선 끝 ─────────────
  const tBody = tip('tipBody', g, -0.35, 0.75, H(0.75) + 0.002);
  const tKey = tip('tipKey', keyG, KEY_X + 0.08, 0, 0.0);
  const tWeight = tip('tipWeight', weight, 0.09, 0.05, 0.036);
  const tRod = tip('tipRod', pendG, 0, 0.27, 0.007);
  const tRodTop = tip('tipRodTop', pendG, 0, 1.55, 0.007);
  const tScale = tip('tipScale', moveG, -0.17, 0.5, Z_PANEL + 0.007);
  const tBob = tip('tipBob', pendG, 0, BOB - 0.03, 0.062);
  const tAxle = tip('tipAxle', pendG, 0, 0, 0.042);
  const tSpring = tip('tipSpring', springG, 0.269, -0.13, 0.05);
  const tBig = tip('tipBig', drumG, 0.171, 0.0, 0.281);
  const tSmall = tip('tipSmall', escG, 0.181, 0, 0);
  const tEsc = tip('tipEsc', escG, K.ROW_X + 0.01, 0, 0);
  const tDisc = tip('tipDisc', pendG, 0.06, 0.09, -DISC_A + 0.009);
  // 도는 바퀴를 가리키는 점은 돌지 않게 바깥 그룹에 둔다
  for (const [t, y, z] of [[tBig, BAR[1] + 0.2, -BAR[0] + 0.197], [tEsc, ESC[1] - 0.08, -ESC[0] + 0.07], [tSmall, ESC[1] - 0.05, -ESC[0] + 0.02]] as [THREE.Mesh, number, number][]) {
    const x = t.position.x;
    moveG.add(t);
    t.position.set(x, y, z);
  }

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '추', target: tWeight, k: 0.66, p: [1.12, 2.2, 0.4] },
    { st: 0, text: '흔들이', target: tRodTop, k: 0.66, p: [-0.72, 2.85, 0.2] },
    { st: 0, text: '눈금', target: tScale, k: 0.66, p: [-0.86, 1.85, 0.4] },
    { st: 0, text: '몸통', target: tBody, k: 0.66, p: [-1.05, 0.85, 0.75] },
    { st: 0, text: '감는 키', target: tKey, k: 0.66, p: [1.2, 1.12, -0.1] },
    { st: 1, text: '추', target: tWeight, k: 0.62, p: [1.12, 2.2, 0.4] },
    { st: 1, text: '흔들이', target: tRod, k: 0.62, p: [0.86, 1.62, 0.5] },
    { st: 1, text: '흔들이 축', target: tAxle, k: 0.62, p: [-0.98, 1.25, 0.6] },
    { st: 1, text: '아래쪽 무거운 추', target: tBob, k: 0.62, p: [-1.02, 0.55, 0.75] },
    { st: 2, text: '감는 키', target: tKey, k: 0.4, p: [1.0, 0.98, -0.2] },
    { st: 2, text: '태엽', target: tSpring, k: 0.4, p: [0.82, 0.45, 0.32] },
    { st: 2, text: '큰 기어', target: tBig, k: 0.4, p: [0.5, 1.22, -0.3] },
    { st: 2, text: '작은 기어', target: tSmall, k: 0.4, p: [0.38, 0.36, 0.62] },
    { st: 2, text: '톱니바퀴', target: tEsc, k: 0.4, p: [0.0, 0.5, 0.75] },
    { st: 2, text: '홈 파인 원판', target: tDisc, k: 0.4, p: [-0.25, 1.4, 0.5] }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    if (td.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, td.target));
    w.scale.set(td.k * 1.3, td.k * 1.3, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let phiOff = 0; //  자동 식에 더하는 값(조작을 끝내고 이어 붙일 때)
  let keyOff = 0;
  let phi = 0;
  let d = K.dOf(K.BPM_SLOW);
  let key = 0;
  let dTgt = d;
  let rate = 0; //    조작 중의 빠르기(똑딱/초)
  let keyTgt = 0;
  let dLag = 0; //    자동으로 돌아올 때 추가 따라가야 할 거리
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const tone = new MdTone('sine');
  let lastTick = 0;
  let toneLeft = 0;
  let pawlKey = NaN;

  const apply = (): void => {
    if (!manual) {
      const s = K.state198(tm);
      phi = s.phi + phiOff;
      d = s.d + dLag;
      key = s.key + keyOff;
    }
    pendG.rotation.z = K.thetaDeg(phi) * RAD;
    weight.position.y = d * K.CM;
    const esc = K.escDeg(phi);
    escG.rotation.x = esc * RAD;
    const drum = -(esc * K.Z_SMALL) / K.Z_BIG;
    drumG.rotation.x = drum * RAD;
    keyG.rotation.x = -key * RAD;
    // 태엽: 안쪽 끝은 축과, 바깥 끝은 통의 못과 함께 돈다(다 풀리면 4.4바퀴, 다 감기면 약 4.73바퀴)
    spring.set((-key - 0.4 * 360) * RAD, (drum + 4 * 360) * RAD);
    // 멈춤쇠: 톱니 등을 타고 들렸다가 골로 떨어진다
    if (key !== pawlKey) {
      pawlKey = key;
      pawlG.rotation.x = pawlAngle(key) * RAD;
    }

    fascia.visible = stage === 0;
    wallR.visible = stage !== 2;
    panel.visible = stage !== 2;
    scaleG.visible = stage !== 2;
    const h = manual ? 0 : K.hand(tm);
    keyArrow.visible = manual ? keyTgt - key > 0.5 : K.winding(tm);
    const sl = manual ? (Math.abs(dTgt - d) > 0.02 ? Math.sign(dTgt - d) : 0) : K.sliding(tm);
    slideArrow.visible = sl !== 0 && stage !== 2;
    slideArrow.rotation.z = sl < 0 ? Math.PI : 0;
    pushArrow.visible = h !== 0 && stage !== 2;
    if (h !== 0) {
      // 밀기: 가는 쪽으로, 잡기: 가는 쪽의 반대로. θ 가 늘면 막대 위는 −x 로 간다
      const go = -Math.sign(Math.cos(phi) || 1);
      const dir = h > 0 ? go : -go;
      pushArrow.rotation.z = (-dir * Math.PI) / 2;
      pushArrow.position.set(-dir * 0.02, 1.52, 0.0);
    }
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  /** 멈춤쇠 각: 끝이 톱니의 등(반지름)에 얹히게 푼다 */
  function pawlAngle(k: number): number {
    const at = (rot: number): number => {
      // 옆에서 본 (a, b): 멈춤쇠 끝 자리
      const c = Math.cos(rot * RAD);
      const s = Math.sin(rot * RAD);
      const x = PAWL[0] - BAR[0] + pawlLen * c + 0.006 * s;
      const y = PAWL[1] - BAR[1] + pawlLen * s - 0.006 * c;
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x) / RAD + k - R_OFF; // 톱니와 함께 도는 각
      const p = 360 / N_R;
      const u = (((a % p) + p) % p) / p;
      return r - (R_R0 + (R_R - R_R0) * u) - 0.0005;
    };
    // 들린 자세(+)에서 내려가며 처음 닿는 곳
    let r = 14;
    while (r > -32 && at(r) > 0) r -= 0.25;
    return r + 0.25;
  }

  /** 정지 중에는 update 가 오지 않으므로 조작 값으로 바로 간다 */
  const settle = (): void => {
    if (!stopped() || (!manual && dLag === 0)) return;
    if (manual && d === dTgt && key === keyTgt) return;
    if (manual) {
      d = dTgt;
      key = keyTgt;
    } else dLag = 0;
    apply();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const principle = [
      '추를 위로 올리면 똑딱이 느려지고, 아래로 내리면 빨라져요.',
      '추가 축에서 멀수록 흔들이가 돌아서는 데 오래 걸려 똑딱이 느려져요.',
      '감긴 태엽이 톱니바퀴를 돌리고, 톱니가 원판의 홈을 지날 때마다 흔들이를 톡톡 밀어 줘요.'
    ];
    const out: MovementNote[] = [
      { label: '빠르기', value: `${Math.round(K.bpmOf(d))}박/분` },
      { label: '추 높이', value: `${d.toFixed(1)}cm` },
      { label: '흔들이 각', value: `${Math.round(K.thetaDeg(phi))}°` },
      { label: '단계', value: manual ? '똑딱' : K.phaseOf(tm) },
      { label: '원리', value: principle[stage]! },
      { label: '메모', value: '보라색 화살표 = 손의 힘. 추 높이는 흔들이 축에서 잰 거리예요.' }
    ];
    if (stage === 0) out.push({ label: '메모', value: '앞 뚜껑을 떼고 쓰는 모습이에요. 추의 윗선이 가리키는 눈금이 1분에 똑딱이는 횟수예요.' });
    else if (stage === 1) out.push({ label: '메모', value: '속을 보이려고 아래 앞판을 떼어 냈어요.' });
    else out.push({ label: '메모', value: '속을 보이려고 앞판과 눈금판, 오른쪽 벽을 떼어 냈어요. 실물은 기어가 더 천천히 돌아 한 번 감으면 훨씬 오래 가요.' });
    return out;
  };

  const VIEW0 = { pos: [1.25, 2.25, 4.75] as [number, number, number], target: [0.05, 1.41, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '추를 위로 올리면 똑딱이 느려지고, 아래로 내리면 빨라져요.', view: VIEW0 },
      { id: 'swing', label: '흔들이', hint: '추가 흔들이의 어디에 있느냐가 빠르기를 정해요.', view: { pos: [0.75, 2.0, 4.7], target: [0, 1.5, 0] } },
      { id: 'key', label: '태엽 키', hint: '감긴 태엽이 톱니바퀴를 돌려 흔들이를 톡톡 밀어 주니 똑딱이 멈추지 않아요.', view: { pos: [1.95, 1.4, 1.35], target: [0.14, 0.82, 0.02] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'weight', label: '추', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '느리게', values: { weight: 100 } },
      { label: '빠르게', values: { weight: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'weight') return;
      if (!manual) {
        manual = true;
        dLag = 0;
        keyTgt = K.KEY_TURN * Math.ceil(key / K.KEY_TURN - 1e-6);
        rate = 0;
      }
      dTgt = K.D_LO + ((K.D_HI - K.D_LO) * K.clamp(v, 0, 100)) / 100;
      if (stopped()) {
        d = dTgt;
        key = keyTgt;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 지금 자세와 같은 흔들이 위상의 자동 시각으로 이어 붙인다
      const j = K.rejoin(phi);
      const s = K.state198(j.t);
      tm = j.t;
      phiOff = phi - j.phi;
      keyOff = keyTgt - s.key;
      dLag = stopped() ? 0 : d - s.d;
      manual = false;
      apply();
    },
    isManual: () => {
      settle();
      return manual;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const h = dt * speed;
      if (manual) {
        d += K.clamp(dTgt - d, -9 * Math.abs(h), 9 * Math.abs(h));
        rate += (K.bpmOf(d) / 60 - rate) * (1 - Math.exp(-6 * Math.abs(h)));
        phi += Math.PI * rate * h;
        // 16번 똑딱이면 풀린 만큼 다시 감는다
        const used = (K.escDeg(phi) * K.Z_SMALL) / K.Z_BIG;
        if (keyTgt - used < 5) keyTgt += K.KEY_TURN;
        key += K.clamp(keyTgt - key, 0, 90 * Math.abs(h));
      } else {
        tm += h;
        if (dLag !== 0) dLag -= K.clamp(dLag, -9 * Math.abs(h), 9 * Math.abs(h));
      }
      apply();
      // 똑·딱: 이가 원판에 부딪히는 순간의 짧은 소리(시각이 건너뛴 때는 내지 않는다)
      const n = K.ticks(phi);
      if (n > lastTick && h > 0 && h < 0.2) {
        tone.set(n % 2 === 0 ? 1050 : 820, 0.6);
        toneLeft = 0.25;
      } else if (toneLeft > 0) {
        tone.set(lastTick % 2 === 0 ? 1050 : 820, 0);
        toneLeft -= Math.abs(dt);
      }
      lastTick = n;
    },
    view: VIEW0,
    dispose(): void {
      tone.dispose();
      scaleTex.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
