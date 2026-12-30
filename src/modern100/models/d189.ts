// 189 찍어 누르는 프레스 — C형 몸통의 크랭크 프레스. 설계표 docs/modern100-sheets/189.md · 식은 kit/k189.ts. 소리 없음.
// 모터 → 벨트 → 무거운 바퀴 → 크랭크축(x 축) → 연결봉 → 누름대 → 위 틀이 금속판을 아래 틀에 눌러 접시 모양을 만든다.
// 금속판은 왼쪽 두루마리에서 풀려 나와, 누름대가 올라가 있는 동안 굴림대가 한 칸씩 밀어 넣고, 끝 칸은 잘려 상자로 간다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, bronze, darkSteel, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, sweepPlanar, tubeProfile, type V2 } from '../../models/parts/geom';
import { named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k189';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
type G = THREE.BufferGeometry;

/** 옆모습 윤곽(shape x = 세계 z, shape y = 세계 y)을 x0 ~ x1 두께로 */
function side(shape: THREE.Shape, x0: number, x1: number, c = 0.006, seg = 24): G {
  const g = extrude(shape, x1 - x0, c, seg);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** 위에서 본 윤곽(shape x = x, shape y = −z)을 y0 ~ y1 두께로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.003, seg = 24): G {
  const g = extrude(shape, y1 - y0, c, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** 앞에서 본 윤곽(x, y)을 z0 ~ z1 두께로 */
function front(shape: THREE.Shape, z0: number, z1: number, c = 0.006, seg = 24): G {
  const g = extrude(shape, z1 - z0, c, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** y 축 회전체를 x 축 / z 축으로 눕힌다(+y → +x / +z) */
const alongX = (g: G): G => g.rotateZ(-Math.PI / 2);
const alongZ = (g: G): G => g.rotateX(Math.PI / 2);
const at = (g: G, x: number, y: number, z: number): G => g.translate(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형 */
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

/** 육각 볼트 머리 모음 */
class Bolts {
  readonly list: G[] = [];
  add(x: number, y: number, z: number, dir: 'x' | '-x' | 'y' | 'z', af = 0.034): void {
    const h = af * 0.5;
    const g = merge([at(hexPrism(af, h, false, true), 0, h / 2 + 0.004, 0), lathe([[0, 0], [af * 0.72, 0], [af * 0.72, 0.005], [0, 0.005]], 20)]);
    if (dir === 'x') alongX(g);
    else if (dir === '-x') g.rotateZ(Math.PI / 2);
    else if (dir === 'z') alongZ(g);
    this.list.push(at(g, x, y, z));
  }
}

// ───────────────────────── 몸통 옆판(C 모양) ─────────────────────────
function cheekShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.34, 0.21);
  s.lineTo(0.36, 0.95);
  s.quadraticCurveTo(0.36, 1.0, 0.31, 1.0); // 아래 턱 앞
  s.lineTo(-0.18, 1.0);
  s.quadraticCurveTo(-0.3, 1.0, -0.3, 1.12); // 목 아래
  s.lineTo(-0.3, 1.5);
  s.quadraticCurveTo(-0.3, 1.62, -0.18, 1.62); // 목 위
  s.lineTo(0.22, 1.62);
  s.quadraticCurveTo(0.28, 1.62, 0.28, 1.68);
  s.lineTo(0.28, 2.43);
  s.quadraticCurveTo(0.28, 2.55, 0.16, 2.55); // 머리 앞 위
  s.lineTo(-0.24, 2.55);
  s.bezierCurveTo(-0.36, 2.55, -0.36, 2.4, -0.46, 2.4);
  s.lineTo(-0.82, 2.4);
  s.quadraticCurveTo(-0.86, 2.4, -0.86, 2.36);
  s.bezierCurveTo(-0.84, 1.8, -0.8, 1.2, -0.88, 0.21);
  s.lineTo(-0.6, 0.21);
  s.bezierCurveTo(-0.58, 0.4, -0.56, 0.62, -0.42, 0.62); // 두 다리 사이
  s.lineTo(-0.08, 0.62);
  s.bezierCurveTo(0.06, 0.62, 0.08, 0.4, 0.1, 0.21);
  s.closePath();
  s.holes.push(circlePath(K.CZ, K.CY, 0.083));
  return s;
}

/** 목 둘레를 따라 두른 보강 테 */
function throatRib(x0: number, x1: number): G {
  const pts: V2[] = [];
  const cur = new THREE.Path();
  cur.moveTo(0.31, 0.95);
  cur.lineTo(-0.19, 0.95);
  cur.quadraticCurveTo(-0.35, 0.95, -0.35, 1.11);
  cur.lineTo(-0.35, 1.51);
  cur.quadraticCurveTo(-0.35, 1.67, -0.19, 1.67);
  cur.lineTo(0.23, 1.67);
  for (const p of cur.getPoints(14)) pts.push([p.x, p.y]);
  const w = (x1 - x0) / 2;
  const g = sweepPlanar(pts, [[-0.02, -w], [0.02, -w], [0.02, w * 0.6], [0.012, w], [-0.012, w], [-0.02, w * 0.6]], false);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 두 원을 감는 벨트 길(z, y 평면). 큰 바퀴 R, 작은 바퀴 r */
function beltPath(): V2[] {
  const c1: V2 = [K.CZ, K.CY];
  const c2: V2 = [K.MOT_Z, K.MOT_Y];
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  const base = Math.atan2(dy, dx);
  const be = Math.acos((K.BELT_R - K.MOT_R) / d);
  const pts: V2[] = [];
  const arc = (c: V2, r: number, a0: number, a1: number, n: number): void => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
    }
  };
  arc(c1, K.BELT_R, base + be, base + K.TAU - be, 72);
  arc(c2, K.MOT_R, base - be, base + be, 24);
  return pts;
}

/** V 홈 두 줄이 있는 테의 단면(축 = y, 폭 ±w) */
function grooved(rIn: number, rOut: number, w: number, depth: number): V2[] {
  const p: V2[] = [[rIn, -w], [rOut - 0.008, -w], [rOut, -w + 0.008]];
  for (const c of [-0.032, 0.032]) p.push([rOut, c - 0.021], [rOut - depth, c - 0.0125], [rOut - depth, c + 0.0125], [rOut, c + 0.021]);
  p.push([rOut, w - 0.008], [rOut - 0.008, w], [rIn, w], [rIn, -w]);
  return p;
}

// ───────────────────────── 접시(깊이가 바뀌는 둥근 판) ─────────────────────────
const DISH_RS = [0, 0.045, 0.072, 0.083, 0.088, 0.093, 0.098, 0.103, 0.108, 0.113, K.DISH_R];
const dishS = (r: number): number => 1 - K.smooth((r - 0.083) / 0.03);

class Dish {
  readonly geo = new THREE.BufferGeometry();
  private readonly rows: { i: number; r: number; top: boolean }[] = [];
  private last = -1;
  constructor(half: boolean) {
    const nP = half ? 28 : 56;
    const a0 = half ? Math.PI : 0;
    const len = half ? Math.PI : K.TAU;
    const nR = DISH_RS.length;
    const pos: number[] = [];
    const idx: number[] = [];
    const put = (r: number, a: number, top: boolean): number => {
      const i = pos.length / 3;
      pos.push(r * Math.cos(a), top ? K.STRIP_T : 0, r * Math.sin(a));
      this.rows.push({ i, r, top });
      return i;
    };
    for (const top of [true, false]) {
      const b = pos.length / 3;
      for (let i = 0; i < nR; i++) for (let j = 0; j <= nP; j++) put(DISH_RS[i]!, a0 + (len * j) / nP, top);
      const id = (i: number, j: number): number => b + i * (nP + 1) + j;
      for (let i = 0; i < nR - 1; i++)
        for (let j = 0; j < nP; j++) {
          const q: [number, number, number, number] = [id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1)];
          if (top) idx.push(q[0], q[1], q[2], q[2], q[1], q[3]);
          else idx.push(q[0], q[2], q[1], q[2], q[3], q[1]);
        }
    }
    if (half) {
      // 잘린 면(앞쪽)
      for (const a of [Math.PI, K.TAU])
        for (let i = 0; i < nR - 1; i++) {
          const t0 = put(DISH_RS[i]!, a, true);
          const t1 = put(DISH_RS[i + 1]!, a, true);
          const b0 = put(DISH_RS[i]!, a, false);
          const b1 = put(DISH_RS[i + 1]!, a, false);
          if (a === Math.PI) idx.push(t0, t1, b0, b0, t1, b1);
          else idx.push(t0, b0, t1, b0, b1, t1);
        }
    }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    this.geo.setIndex(idx);
    this.set(0);
  }
  set(depth: number): void {
    if (Math.abs(depth - this.last) < 1e-6) return;
    this.last = depth;
    const p = this.geo.getAttribute('position') as THREE.BufferAttribute;
    for (const v of this.rows) p.setY(v.i, (v.top ? K.STRIP_T : 0) - depth * dishS(v.r));
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    this.geo.computeBoundingBox();
  }
}

/** 판 한 칸(가운데 접시 자리를 비운 네모 판, 밑면 y 0) */
function cellPlate(half: boolean): G {
  const x = K.P / 2;
  const z = K.STRIP_W / 2;
  const r = K.DISH_R - 0.0005;
  let s: THREE.Shape;
  if (half) {
    s = new THREE.Shape();
    s.moveTo(-x, 0);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    s.lineTo(x, 0);
    s.lineTo(x, z);
    s.lineTo(-x, z);
    s.closePath();
  } else {
    s = shapeFrom([[-x, -z], [x, -z], [x, z], [-x, z]]);
    s.holes.push(circlePath(0, 0, r));
  }
  return flat(s, 0, K.STRIP_T, 0, 28);
}

/** 굴림대까지 오는 긴 띠 — 앞뒤 폭은 −.5 ~ .5(메시 scale.z 로 정한다). 오른쪽 끝과 높이가 바뀐다 */
class Ribbon {
  readonly geo = new THREE.BufferGeometry();
  private readonly N = 48;
  constructor() {
    const n = this.N;
    const pos = new Float32Array(n * 8 * 3);
    const nor = new Float32Array(n * 8 * 3);
    const idx: number[] = [];
    // 줄마다 8점: 윗면(뒤·앞) 밑면(뒤·앞) 앞옆(위·아래) 뒤옆(위·아래)
    const Z = [-0.5, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5, -0.5];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 8; k++) {
        pos[(i * 8 + k) * 3 + 2] = Z[k]!;
        if (k === 4 || k === 5) nor[(i * 8 + k) * 3 + 2] = 1;
        if (k >= 6) nor[(i * 8 + k) * 3 + 2] = -1;
      }
    for (let i = 0; i < n - 1; i++) {
      const a = i * 8;
      const b = a + 8;
      idx.push(a, a + 1, b, b, a + 1, b + 1); // 윗면
      idx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3); // 밑면
      idx.push(a + 4, a + 5, b + 4, b + 4, a + 5, b + 5); // 앞
      idx.push(a + 6, b + 6, a + 7, a + 7, b + 6, b + 7); // 뒤
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 16), 2));
    this.geo.setIndex(idx);
    this.set(0, 0);
    this.geo.boundingSphere = new THREE.Sphere(v3(-0.7, 1.2, 0), 1.2);
  }
  set(s: number, lf: number): void {
    const n = this.N;
    const p = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const q = this.geo.getAttribute('normal') as THREE.BufferAttribute;
    const end = K.FORM_X - K.P / 2 + s;
    const mid = -0.36;
    const n0 = n - 12;
    for (let i = 0; i < n; i++) {
      const x = i < n0 ? K.COIL_X + ((mid - K.COIL_X) * i) / n0 : mid + ((end - mid) * (i - n0)) / (n - 1 - n0);
      const y = K.stripY(x, lf);
      const sl = (K.stripY(x + 0.004, lf) - K.stripY(x - 0.004, lf)) / 0.008;
      const l = Math.hypot(sl, 1);
      for (let k = 0; k < 8; k++) {
        const top = k < 2 || k === 4 || k === 6;
        p.setXY(i * 8 + k, x, y + (top ? K.STRIP_T : 0));
        if (k < 4) q.setXY(i * 8 + k, ((k < 2 ? -1 : 1) * sl) / l, (k < 2 ? 1 : -1) / l);
      }
    }
    p.needsUpdate = true;
    q.needsUpdate = true;
  }
}

/** 크랭크 팔 판의 윤곽: 핀 방향에서 잰 각(도) → 축에서 가장자리까지 */
const WEB_EDGE: V2[] = [[0, 0.202], [20, 0.185], [34, 0.145], [52, 0.116], [77, 0.1145], [97, 0.1415], [109, 0.19], [180, 0.19]];
/** 축 높이에서 팔 판의 앞 가장자리가 나온 거리(이름표가 늘 주황 팔의 앞을 가리키게) */
function webFront(th: number): number {
  const d = Math.abs(((((th - 90) % 360) + 540) % 360) - 180);
  let i = 0;
  while (i < WEB_EDGE.length - 2 && d > WEB_EDGE[i + 1]![0]) i++;
  const [a0, r0] = WEB_EDGE[i]!;
  const [a1, r1] = WEB_EDGE[i + 1]!;
  return r0 + ((r1 - r0) * (d - a0)) / (a1 - a0);
}

export default function buildD189(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.88, 1.53);
  stand.position.set(-0.26, 0, -0.245);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matFrame = paint(0xa3bdb3, { roughness: 0.5, metalness: 0.05 });
  const matFrameIn = paint(0x7f9a91, { roughness: 0.6, metalness: 0.05 });
  const matFly = paint(0x34506e, { roughness: 0.45, metalness: 0.2 });
  const matRim = darkSteel({ color: 0x8b96a2, roughness: 0.36 });
  const matCrank = paint(0xf08c1e, { roughness: 0.36, metalness: 0.25 });
  const matShaft = steel({ color: 0xcfd6dd, roughness: 0.3, metalness: 0.9 });
  const matRod = paint(0x2f7fd8, { roughness: 0.38, metalness: 0.2 });
  const matRodCap = paint(0x1f5fae, { roughness: 0.38, metalness: 0.2 });
  const matSlide = aluminum({ color: 0xe2e6ea, roughness: 0.42, metalness: 0.7 });
  const matUpper = darkSteel({ color: 0x6a7480, roughness: 0.4, metalness: 0.85 });
  const matLower = steel({ color: 0x9aa9b8, roughness: 0.42, metalness: 0.8 });
  const matBolt = darkSteel({ color: 0x4b545e, roughness: 0.4 });
  const matBronze = bronze({ color: 0xc08a45 });
  const matStrip = brass({ color: 0xe0ac4a, roughness: 0.34, metalness: 0.75 });
  matStrip.side = THREE.DoubleSide;
  const matBelt = rubber({ color: 0x24272c });
  const matMark = paint(0xf4f1e6, { roughness: 0.7, metalness: 0 });
  const matMotor = paint(0x5f7f9c, { roughness: 0.5, metalness: 0.15 });
  const matBox = plastic(0x5b7486, { roughness: 0.6 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });

  // ───────────── 몸통(고정) ─────────────
  const frame = named(new THREE.Group(), 'frame');
  setMM(frame, { kind: 'block' });
  g.add(frame);
  const bolts = new Bolts();
  {
    const parts: G[] = [];
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? 0.3 : -0.4;
      parts.push(side(cheekShape(), x0, x0 + 0.1, 0.012, 28));
      // 바닥에 닿는 발
      for (const [z0, z1] of [[-0.95, -0.54], [0.04, 0.42]] as V2[]) {
        parts.push(rboxGeo(s > 0 ? 0.27 : -0.48, s > 0 ? 0.48 : -0.27, 0.18, 0.225, z0, z1, 0.03, 0.006));
        for (const z of [z0 + 0.06, z1 - 0.06]) bolts.add(s * 0.44, 0.222, z, 'y', 0.042);
      }
      // 크랭크축을 받치는 둥근 혹
      parts.push(at(alongX(lathe(tubeProfile(0.082, 0.14, 0, 0.056, 0.01), 40)), s > 0 ? 0.394 : -0.45, K.CY, K.CZ));
      for (let k = 0; k < 6; k++) {
        const a = (k + 0.5) * (Math.PI / 3);
        bolts.add(s * 0.449, K.CY + 0.112 * Math.sin(a), K.CZ + 0.112 * Math.cos(a), s > 0 ? 'x' : '-x', 0.022);
      }
    }
    parts.push(throatRib(0.398, 0.424));
    parts.push(throatRib(-0.424, -0.398));
    frame.add(named(mesh(merge(parts), matFrame), 'cheeks'));
    // 두 옆판을 잇는 판들
    frame.add(
      named(
        mesh(
          merge([
            rboxGeo(-0.302, 0.302, 1.64, 2.5, -0.27, -0.21, 0.01),
            rboxGeo(-0.302, 0.302, 0.66, 0.95, -0.78, -0.72, 0.01),
            rboxGeo(-0.302, 0.302, 0.9, 0.998, -0.26, 0.31, 0.01),
            front(roundedRect(-0.302, 0.62, 0.302, 0.97, 0.03), 0.29, 0.335)
          ]),
          matFrameIn
        ),
        'ties'
      )
    );
    // 받침판(볼스터)
    frame.add(named(mesh(rboxGeo(-0.4, 0.4, 1.0, 1.07, -0.2, 0.37, 0.02, 0.006), matLower), 'bolster'));
    // 청동 축받이 통
    frame.add(
      named(mesh(merge([0.292, -0.458].map((x) => at(alongX(lathe(tubeProfile(0.0665, 0.083, 0, 0.166, 0.003), 40)), x, K.CY, K.CZ))), matBronze), 'bushes')
    );
    // 누름대 안내: 옆 받침·청동 미끄럼 띠·앞 누름판
    const gib: G[] = [];
    const liner: G[] = [];
    for (const s of [-1, 1]) {
      const lo = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
      const [a0, a1] = lo(0.258, 0.302);
      gib.push(rboxGeo(a0, a1, 1.62, 2.1, -0.03, 0.225, 0.006));
      const [l0, l1] = lo(0.2385, 0.26);
      liner.push(rboxGeo(l0, l1, 1.622, 2.098, -0.02, 0.2235, 0.003, 0.002));
      const [p0, p1] = lo(0.2, 0.299);
      gib.push(rboxGeo(p0, p1, 1.62, 2.1, 0.224, 0.256, 0.008));
      for (const y of [1.68, 1.82, 1.96, 2.05]) bolts.add(s * 0.268, y, 0.254, 'z', 0.026);
    }
    frame.add(named(mesh(merge(gib), matFrameIn), 'gibs'), named(mesh(merge(liner), matBronze), 'liners'));
  }

  // ───────────── 모터(몸통 위 뒤) ─────────────
  {
    const m: G[] = [];
    const outline: V2[] = [];
    const nF = 36;
    for (let i = 0; i < nF; i++) {
      const a = (i / nF) * K.TAU;
      const w = K.TAU / nF;
      for (const [f, r] of [[0, 0.133], [0.5, 0.133], [0.56, 0.152], [0.94, 0.152]] as V2[]) outline.push([r * Math.cos(a + f * w), r * Math.sin(a + f * w)]);
    }
    m.push(at(side(shapeFrom(outline), 0.08, 0.36, 0, 2), 0, K.MOT_Y, K.MOT_Z));
    m.push(at(alongX(lathe([[0, 0], [0.148, 0], [0.154, 0.008], [0.154, 0.05], [0.12, 0.075], [0.05, 0.08], [0.05, 0.1], [0, 0.1]], 40)), 0.355, K.MOT_Y, K.MOT_Z));
    m.push(at(alongX(lathe([[0, 0], [0.12, 0], [0.15, 0.02], [0.156, 0.03], [0.156, 0.1], [0, 0.1]], 40)), -0.015, K.MOT_Y, K.MOT_Z));
    const yb = K.MOT_Y - 0.17; // 선반 윗면
    m.push(rboxGeo(0.1, 0.34, yb - 0.002, yb + 0.05, K.MOT_Z - 0.15, K.MOT_Z + 0.15, 0.01));
    m.push(rboxGeo(0.14, 0.3, K.MOT_Y + 0.12, K.MOT_Y + 0.195, K.MOT_Z - 0.06, K.MOT_Z + 0.06, 0.012));
    frame.add(named(mesh(merge(m), matMotor), 'motor'));
    // 몸통 뒤에 단 선반과 까치발
    const shelf: G[] = [rboxGeo(-0.4, 0.42, yb - 0.035, yb, -1.3, -0.82, 0.02)];
    for (const x of [-0.37, 0.33]) shelf.push(side(shapeFrom([[-0.81, yb - 0.03], [-1.27, yb - 0.03], [-1.27, yb - 0.07], [-0.86, yb - 0.42], [-0.8, yb - 0.42]]), x, x + 0.04, 0.004));
    frame.add(named(mesh(merge(shelf), matFrameIn), 'motorPlate'));
    for (const x of [0.13, 0.31]) for (const z of [-0.135, 0.135]) bolts.add(x, yb + 0.048, K.MOT_Z + z, 'y', 0.026);
  }

  // ───────────── 아래 틀 ─────────────
  const DX0 = -0.23;
  const DX1 = K.CUT_X;
  const ZH = 0.14;
  const CAV = 0.1165;
  const LIFT_X = [-0.2, 0.07, 0.334];
  const holesX = [K.FORM_X, K.FORM_X + K.P];
  frame.add(named(mesh(rboxGeo(-0.3, 0.385, 1.069, 1.111, -0.13, 0.3, 0.015, 0.004), matUpper), 'lowerShoe'));
  for (const [x, z] of [[-0.27, 0.27], [0.355, 0.27]] as V2[]) bolts.add(x, 1.109, z, 'y', 0.026);
  const dieFull = named(new THREE.Group(), 'dieFull');
  const dieHalf = named(new THREE.Group(), 'dieHalf');
  frame.add(dieFull, dieHalf);
  {
    const s = roundedRect(DX0, -ZH, DX1, ZH, 0.004);
    for (const x of holesX) s.holes.push(circlePath(x, 0, CAV));
    for (const x of LIFT_X) for (const y of [-0.1175, 0.1175]) s.holes.push(circlePath(x, y, 0.0075));
    dieFull.add(named(mesh(at(flat(s, 1.11, K.DIE_TOP, 0.0015, 40), 0, 0, K.CZ), matLower), 'lowerDie'));
    const h = new THREE.Shape();
    h.moveTo(DX0, 0);
    for (const x of holesX) {
      h.lineTo(x - CAV, 0);
      h.absarc(x, 0, CAV, Math.PI, 0, true);
    }
    h.lineTo(DX1, 0);
    h.lineTo(DX1, ZH);
    h.lineTo(DX0, ZH);
    h.closePath();
    for (const x of LIFT_X) h.holes.push(circlePath(x, 0.1175, 0.0075));
    dieHalf.add(named(mesh(at(flat(h, 1.11, K.DIE_TOP, 0, 40), 0, 0, K.CZ), matLower), 'lowerDieHalf'));
    const cuts: G[] = [];
    const xs = [DX0, holesX[0]! - CAV, holesX[0]! + CAV, holesX[1]! - CAV, holesX[1]! + CAV, DX1];
    for (let i = 0; i < xs.length; i += 2) {
      const w = xs[i + 1]! - xs[i]!;
      cuts.push(at(new THREE.PlaneGeometry(w, K.DIE_TOP - 1.112), (xs[i]! + xs[i + 1]!) / 2, (K.DIE_TOP + 1.112) / 2, K.CZ + 0.0015));
    }
    dieHalf.add(named(mesh(merge(cuts), matCut), 'dieCut'));
  }
  // 틀 안내 기둥 둘(뒤)
  frame.add(named(mesh(merge([-0.24, 0.33].map((x) => at(lathe(rodProfile(0.02, 1.1, 1.58, 0, 0.008), 28), x, 0, -0.082))), matShaft), 'posts'));

  // 판을 받쳐 드는 용수철 핀(판 가장자리 아래)
  const lifters = named(new THREE.Group(), 'lifters');
  {
    for (const z of [-1, 1]) {
      const geos = LIFT_X.map((x) => at(lathe(rodProfile(0.0065, -0.07, 0, 0, 0.002), 14), x, K.DIE_TOP, K.CZ + z * 0.1175));
      lifters.add(named(mesh(merge(geos), matShaft), z < 0 ? 'liftersBack' : 'liftersFront'));
    }
  }
  const liftersFront = lifters.children[1]!;
  g.add(lifters);

  // ───────────── 굴림대(판을 밀어 넣는 장치) ─────────────
  const feeder = named(new THREE.Group(), 'feeder');
  setMM(feeder, { kind: 'block' });
  g.add(feeder);
  {
    const p: G[] = [];
    p.push(rboxGeo(-0.75, -0.399, 0.94, 0.985, -0.12, 0.32, 0.015));
    // 삼각 버팀(옆판에 붙음)
    for (const z of [-0.06, 0.26]) p.push(front(shapeFrom([[-0.4, 0.945], [-0.7, 0.945], [-0.7, 0.92], [-0.42, 0.62], [-0.4, 0.62]]), z - 0.015, z + 0.015, 0.003));
    for (const z of [-0.075, 0.275]) p.push(front(roundedRect(K.FEED_X - 0.09, 0.98, K.FEED_X + 0.09, 1.4, 0.03), z - 0.017, z + 0.017));
    p.push(rboxGeo(K.FEED_X - 0.07, K.FEED_X + 0.07, 1.36, 1.395, -0.07, 0.27, 0.008));
    feeder.add(named(mesh(merge(p), matFrame), 'feederBody'));
    feeder.add(named(mesh(at(alongZ(lathe([[0, 0], [0.05, 0], [0.056, 0.006], [0.056, 0.19], [0, 0.19]], 32)), K.FEED_X, K.FEED_Y - K.FEED_R, -0.28), matMotor), 'feederMotor'));
    for (const x of [-0.7, -0.45]) for (const z of [0.0, 0.2]) bolts.add(x, 0.983, z, 'y', 0.026);
  }
  const rollGeo = (): G => {
    const o: V2[] = [];
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * K.TAU;
      const w = K.TAU / n;
      o.push([(K.FEED_R - 0.003) * Math.cos(a), (K.FEED_R - 0.003) * Math.sin(a)], [K.FEED_R * Math.cos(a + 0.25 * w), K.FEED_R * Math.sin(a + 0.25 * w)], [K.FEED_R * Math.cos(a + 0.75 * w), K.FEED_R * Math.sin(a + 0.75 * w)]);
    }
    const body = extrude(shapeFrom(o), 0.31, 0, 2);
    const ax = alongZ(lathe(rodProfile(0.02, -0.17, 0.215, 0.003, 0.004), 24));
    const nut = at(alongZ(hexPrism(0.055, 0.022, false, true)), 0, 0, 0.205);
    return merge([body, ax, nut]);
  };
  const rollLo = named(mesh(rollGeo(), matRim), 'rollLo');
  rollLo.position.set(K.FEED_X, K.FEED_Y - K.FEED_R, K.CZ);
  const rollHi = named(mesh(rollGeo(), matRim), 'rollHi');
  rollHi.position.set(K.FEED_X, K.FEED_Y + K.STRIP_T + K.FEED_R, K.CZ);
  g.add(rollLo, rollHi);

  // ───────────── 금속판 두루마리와 걸이 ─────────────
  {
    const st = named(new THREE.Group(), 'reelStand');
    setMM(st, { kind: 'block' });
    const post = at(lathe([[0, 0.2], [0.07, 0.2], [0.05, 0.26], [0.042, 0.4], [0.042, 0.8], [0.05, 0.82], [0.05, 0.94], [0.04, 0.95], [0, 0.95]], 36), K.COIL_X, 0, -0.17);
    const foot = flat(stadiumShape(K.COIL_X, 0.3, K.COIL_X, -0.36, 0.07), 0.18, 0.225, 0.008);
    const foot2 = flat(stadiumShape(K.COIL_X - 0.24, 0.17, K.COIL_X + 0.24, 0.17, 0.06), 0.18, 0.224, 0.008);
    st.add(named(mesh(merge([post, foot, foot2]), matFrame), 'reelPost'));
    st.add(named(mesh(at(alongZ(lathe(rodProfile(0.03, -0.19, 0.27, 0.004, 0.006), 28)), K.COIL_X, K.COIL_Y, 0), matShaft), 'reelAxle'));
    g.add(st);
  }
  const coil = named(new THREE.Group(), 'coil');
  coil.position.set(K.COIL_X, K.COIL_Y, K.CZ);
  setMM(coil, { kind: 'wheel', axis: 'z', r: K.COIL_R, width: K.STRIP_W });
  {
    const w = K.STRIP_W / 2;
    const prof: V2[] = [[0.17, -w]];
    const nW = 16;
    // 풀려 나가는 판이 맨 바깥 겹이 되게(판 두께만큼 더 크게) — 판 끝이 두루마리 위에 얹혀 보이지 않는다
    const rOut = K.COIL_R + K.STRIP_T - 0.0008;
    for (let i = 0; i < nW; i++) {
      const r = 0.17 + ((rOut - 0.17) * i) / nW;
      const r1 = 0.17 + ((rOut - 0.17) * (i + 1)) / nW;
      prof.push([r + 0.0015, -w], [r1 - 0.0015, -w], [r1, -w + 0.005]);
    }
    prof.push([rOut, w - 0.005]);
    for (let i = nW - 1; i >= 0; i--) {
      const r = 0.17 + ((rOut - 0.17) * i) / nW;
      const r1 = 0.17 + ((rOut - 0.17) * (i + 1)) / nW;
      prof.push([r1 - 0.0015, w], [r + 0.0015, w], [r, w - 0.005]);
    }
    prof.push([0.17, -w]);
    coil.add(named(mesh(alongZ(lathe(prof, 72)), matStrip), 'coilStrip'));
    const hub: G[] = [alongZ(lathe(tubeProfile(0.031, 0.075, -w - 0.03, w + 0.03, 0.006), 36))];
    for (const z of [-w - 0.012, w + 0.012])
      for (let k = 0; k < 3; k++) {
        const arm = front(stadiumShape(0.05, 0, 0.29, 0, 0.022), z - 0.008, z + 0.008, 0.003);
        arm.rotateZ((k * K.TAU) / 3);
        hub.push(arm);
      }
    for (let k = 0; k < 3; k++) {
      const pad = front(stadiumShape(0.1, 0, 0.142, 0, 0.026), -w, w, 0.004);
      pad.rotateZ((k * K.TAU) / 3);
      hub.push(pad);
    }
    coil.add(named(mesh(merge(hub), matFly), 'reel'));
  }
  g.add(coil);

  // ───────────── 미끄럼판과 상자 ─────────────
  {
    const c = named(new THREE.Group(), 'outfeed');
    setMM(c, { kind: 'block' });
    const L = Math.hypot(K.CHUTE_B[0] - K.CHUTE_A[0], K.CHUTE_B[1] - K.CHUTE_A[1]);
    const u: V2[] = [[-0.165, 0.05], [-0.165, -0.012], [0.165, -0.012], [0.165, 0.05], [0.155, 0.05], [0.155, 0], [-0.155, 0], [-0.155, 0.05]];
    const ch = extrude(shapeFrom(u), L, 0.001);
    ch.rotateY(Math.PI / 2); // 단면 x → −z, 길이 → x
    ch.translate(L / 2, 0, 0);
    ch.rotateZ(K.CHUTE_TILT);
    ch.translate(K.CHUTE_A[0], K.CHUTE_A[1], K.CZ);
    c.add(named(mesh(ch, matSlide), 'chute'));
    // 받침판 옆에 볼트로 단 까치발
    c.add(named(mesh(front(shapeFrom([[0.398, 0.72], [0.424, 0.72], [0.62, 0.815], [0.435, 1.008], [0.398, 1.03]]), 0.05, 0.15, 0.003), matFrameIn), 'chuteArm'));
    // 상자
    const bx0 = 0.72;
    const bx1 = 1.12;
    const bz0 = -0.12;
    const bz1 = 0.32;
    const w = 0.016;
    c.add(
      named(
        mesh(
          merge([
            rboxGeo(bx0, bx1, 0.181, 0.2, bz0, bz1, 0.01, 0.003),
            rboxGeo(bx0, bx1, 0.18, 0.6, bz0, bz0 + w, 0.006, 0.003),
            rboxGeo(bx0, bx1, 0.18, 0.6, bz1 - w, bz1, 0.006, 0.003),
            rboxGeo(bx0, bx0 + w, 0.18, 0.6, bz0, bz1, 0.006, 0.003),
            rboxGeo(bx1 - w, bx1, 0.18, 0.6, bz0, bz1, 0.006, 0.003),
            rboxGeo(bx0 - 0.014, bx1 + 0.014, 0.56, 0.585, bz1 - 0.004, bz1 + 0.012, 0.004, 0.003),
            rboxGeo(bx1 - 0.004, bx1 + 0.012, 0.56, 0.585, bz0 - 0.012, bz1 + 0.012, 0.004, 0.003)
          ]),
          matBox
        ),
        'box'
      )
    );
    g.add(c);
  }

  frame.add(named(mesh(merge(bolts.list), matBolt), 'bolts'));

  // ───────────── 돌아가는 축: 크랭크축 + 무거운 바퀴 ─────────────
  const rotor = named(new THREE.Group(), 'flywheel');
  rotor.position.set(0, K.CY, K.CZ);
  setMM(rotor, { kind: 'wheel', axis: 'x', r: 0.5, width: 0.16 });
  g.add(rotor);
  {
    // 바퀴: 홈 둘 난 테 + 굵은 살 다섯 + 가운데 통
    rotor.add(named(mesh(at(alongX(lathe(grooved(0.385, 0.5, 0.08, 0.044), 96)), K.FLY_X, 0, 0), matRim), 'rim'));
    const wheel: G[] = [at(alongX(lathe(tubeProfile(0.064, 0.115, -0.13, 0.13, 0.012), 48)), K.FLY_X, 0, 0)];
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Shape();
      s.moveTo(-0.06, 0.09);
      s.lineTo(0.06, 0.09);
      s.bezierCurveTo(0.042, 0.18, 0.034, 0.28, 0.05, 0.39);
      s.lineTo(-0.05, 0.39);
      s.bezierCurveTo(-0.034, 0.28, -0.042, 0.18, -0.06, 0.09);
      const sp = side(s, K.FLY_X - 0.035, K.FLY_X + 0.035, 0.014, 12);
      sp.rotateX((k * K.TAU) / 5);
      wheel.push(sp);
    }
    // 테 안쪽 이음 고리
    wheel.push(at(alongX(lathe(tubeProfile(0.365, 0.3865, -0.06, 0.06, 0.006), 72)), K.FLY_X, 0, 0));
    rotor.add(named(mesh(merge(wheel), matFly), 'spokes'));
    // 축(주황) 과 끝 너트
    const cr: G[] = [];
    cr.push(at(alongX(lathe(rodProfile(0.0655, 0.155, 0.76, 0, 0.006), 44)), 0, 0, 0));
    cr.push(at(alongX(lathe(rodProfile(0.0655, -0.485, -0.155, 0.006, 0), 44)), 0, 0, 0));
    rotor.add(named(mesh(at(alongX(lathe(rodProfile(0.055, -0.105, 0.105), 40)), 0, K.RC, 0), matShaft), 'crankPin'));
    for (const s of [-1, 1]) {
      const web = new THREE.Shape();
      web.absarc(0, K.RC, 0.082, 0, Math.PI, false);
      web.bezierCurveTo(-0.09, 0.05, -0.12, 0.0, -0.165, -0.06);
      web.absarc(0, 0, 0.19, Math.PI + 0.33, K.TAU - 0.33, false);
      web.bezierCurveTo(0.12, 0.0, 0.09, 0.05, 0.082, K.RC);
      cr.push(side(web, s > 0 ? 0.1 : -0.16, s > 0 ? 0.16 : -0.1, 0.008, 28));
    }
    rotor.add(named(mesh(merge(cr), matCrank), 'crank'));
    const nut = merge([at(alongX(hexPrism(0.15, 0.04, true, true)), 0.768, 0, 0), at(alongX(hexPrism(0.12, 0.03, true, true)), -0.478, 0, 0)]);
    rotor.add(named(mesh(nut, matBolt), 'shaftNut'));
  }

  // 모터 축과 작은 벨트 바퀴
  const motorRotor = named(new THREE.Group(), 'motorPulley');
  motorRotor.position.set(0, K.MOT_Y, K.MOT_Z);
  setMM(motorRotor, { kind: 'wheel', axis: 'x', r: 0.112, width: 0.14 });
  {
    motorRotor.add(named(mesh(at(alongX(lathe(grooved(0.03, 0.112, 0.07, 0.044), 56)), K.FLY_X, 0, 0), matRim), 'pulley'));
    motorRotor.add(named(mesh(merge([at(alongX(lathe(rodProfile(0.03, 0.44, 0.71, 0, 0.004), 28)), 0, 0, 0), at(alongX(hexPrism(0.062, 0.02, true, true)), 0.692, 0, 0)]), matShaft), 'motorShaft'));
    const key = rboxGeo(K.FLY_X + 0.066, K.FLY_X + 0.074, 0.045, 0.09, -0.008, 0.008, 0.002, 0.001);
    motorRotor.add(named(mesh(key, matMark), 'pulleyMark'));
  }
  g.add(motorRotor);

  // 벨트 두 줄과 흐르는 흰 표시
  const bp = beltPath();
  const beltG = named(new THREE.Group(), 'belt');
  setMM(beltG, { kind: 'block' });
  {
    const prof: V2[] = [[-0.0175, -0.0185], [0.0175, -0.0115], [0.0175, 0.0115], [-0.0175, 0.0185]];
    const geos = [-0.032, 0.032].map((dx) => {
      const b = sweepPlanar(bp, prof, true);
      b.rotateY(-Math.PI / 2);
      return b.translate(K.FLY_X + dx, 0, 0);
    });
    beltG.add(named(mesh(merge(geos), matBelt), 'belts'));
  }
  const cum: number[] = [0];
  for (let i = 1; i <= bp.length; i++) {
    const a = bp[i - 1]!;
    const b = bp[i % bp.length]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const beltLen = cum[bp.length]!;
  const NM = 9;
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.003, 0.026), matMark, NM * 2);
  marks.name = 'beltMarks';
  marks.frustumCulled = false;
  beltG.add(marks);
  g.add(beltG);
  const m4 = new THREE.Matrix4();
  const setMarks = (s: number): void => {
    for (let k = 0; k < NM; k++) {
      let u = (s + (k * beltLen) / NM) % beltLen;
      if (u < 0) u += beltLen;
      let lo = 0;
      let hi = bp.length;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (cum[m]! <= u) lo = m;
        else hi = m;
      }
      const a = bp[lo]!;
      const b = bp[(lo + 1) % bp.length]!;
      const l = cum[lo + 1]! - cum[lo]!;
      const f = l > 0 ? (u - cum[lo]!) / l : 0;
      const tz = (b[0] - a[0]) / (l || 1);
      const ty = (b[1] - a[1]) / (l || 1);
      // 반시계 길의 바깥쪽 = 진행 방향의 오른쪽 (ty, −tz)
      const z = a[0] + (b[0] - a[0]) * f + ty * 0.0175;
      const y = a[1] + (b[1] - a[1]) * f - tz * 0.0175;
      for (let j = 0; j < 2; j++) {
        // 상자 로컬: x = 폭, y = 두께(바깥), z = 길이(오른손 좌표가 되게 진행의 반대쪽)
        m4.set(1, 0, 0, K.FLY_X + (j === 0 ? -0.032 : 0.032), 0, -tz, -ty, y, 0, ty, -tz, z, 0, 0, 0, 1);
        marks.setMatrixAt(k * 2 + j, m4);
      }
    }
    marks.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 연결봉(원점 = 크랭크 핀) ─────────────
  const rod = named(new THREE.Group(), 'rod');
  setMM(rod, { kind: 'block' });
  {
    const L = K.ROD;
    const body = new THREE.Shape();
    body.moveTo(-0.13, -0.004);
    body.lineTo(-0.13, -0.045);
    body.bezierCurveTo(-0.09, -0.1, -0.06, -0.14, -0.05, -0.2);
    body.lineTo(-0.042, -L + 0.07);
    body.bezierCurveTo(-0.045, -L + 0.05, -0.068, -L + 0.035, -0.07, -L);
    body.absarc(0, -L, 0.07, Math.PI, K.TAU, false);
    body.bezierCurveTo(0.068, -L + 0.035, 0.045, -L + 0.05, 0.042, -L + 0.07);
    body.lineTo(0.05, -0.2);
    body.bezierCurveTo(0.06, -0.14, 0.09, -0.1, 0.13, -0.045);
    body.lineTo(0.13, -0.004);
    body.lineTo(0.0565, -0.004);
    body.absarc(0, 0, 0.0567, -0.07, Math.PI + 0.07, true);
    body.closePath();
    body.holes.push(circlePath(0, -L, 0.0355));
    rod.add(named(mesh(side(body, -0.06, 0.06, 0.004, 24), matRod), 'rodBody'));
    const cap = new THREE.Shape();
    cap.moveTo(0.13, 0.004);
    cap.lineTo(0.13, 0.04);
    cap.lineTo(0.092, 0.045);
    cap.absarc(0, 0, 0.102, 0.46, Math.PI - 0.46, false);
    cap.lineTo(-0.13, 0.04);
    cap.lineTo(-0.13, 0.004);
    cap.lineTo(-0.0565, 0.004);
    cap.absarc(0, 0, 0.0567, Math.PI - 0.07, 0.07, true);
    cap.closePath();
    rod.add(named(mesh(side(cap, -0.06, 0.06, 0.004, 24), matRodCap), 'rodCap'));
    const rb = new Bolts();
    for (const x of [-0.03, 0.03]) for (const z of [-0.111, 0.111]) rb.add(x, 0.038, z, 'y', 0.026);
    rod.add(named(mesh(merge(rb.list), matBolt), 'rodBolts'));
  }
  g.add(rod);

  // ───────────── 누름대(원점 = 누름대 핀) + 위 틀 ─────────────
  const ram = named(new THREE.Group(), 'ram');
  setMM(ram, { kind: 'block' });
  ram.position.set(0, 0, K.CZ);
  const SB = -K.PIN_TO_BOTTOM; // 누름대 아랫면
  const punchFull = named(new THREE.Group(), 'punchFull');
  const punchHalf = named(new THREE.Group(), 'punchHalf');
  {
    const s = new THREE.Shape();
    s.moveTo(-0.23, SB);
    s.lineTo(0.23, SB);
    s.lineTo(0.2375, SB + 0.008);
    s.lineTo(0.2375, 0.3);
    s.lineTo(0.174, 0.3);
    s.lineTo(0.174, 0.085);
    s.quadraticCurveTo(0.174, 0.07, 0.16, 0.07);
    s.lineTo(0.092, 0.07);
    s.lineTo(0.092, -0.078);
    s.lineTo(-0.092, -0.078);
    s.lineTo(-0.092, 0.07);
    s.lineTo(-0.16, 0.07);
    s.quadraticCurveTo(-0.174, 0.07, -0.174, 0.085);
    s.lineTo(-0.174, 0.3);
    s.lineTo(-0.2375, 0.3);
    s.lineTo(-0.2375, SB + 0.008);
    s.closePath();
    ram.add(named(mesh(front(s, -0.12, 0.12, 0.005), matSlide), 'slide'));
    ram.add(named(mesh(alongX(lathe(rodProfile(0.035, -0.2, 0.2), 32)), matShaft), 'slidePin'));
    const y1 = SB;
    const y0 = SB - K.SHOE_T;
    const shoe = roundedRect(-0.29, -0.19, 0.425, 0.22, 0.015);
    for (const x of [-0.24, 0.33]) shoe.holes.push(circlePath(x, 0.182, 0.026)); // 기둥이 지나는 구멍
    ram.add(named(mesh(flat(shoe, y0, y1, 0.004), matUpper), 'upperShoe'));
    const b = new Bolts();
    for (const x of [-0.26, 0.39]) for (const z of [-0.02, 0.16]) b.add(x, y1 - 0.003, z, 'y', 0.03);
    ram.add(named(mesh(merge(b.list), matBolt), 'shoeBolts'));
    ram.add(named(mesh(merge([-0.24, 0.33].map((x) => at(lathe(tubeProfile(0.0205, 0.034, y0 - 0.03, y1 + 0.012, 0.003), 28), x, 0, -0.182))), matBronze), 'postBush'));
    // 누르는 쇠(둥근 모서리)와 자르는 날
    const tip = y0 - K.PUNCH_L;
    const prof: V2[] = [[0, tip], [0.07, tip], [0.077, tip + 0.0025], [0.081, tip + 0.008], [0.082, tip + 0.014], [0.082, y0 - 0.045], [0.105, y0 - 0.045], [0.108, y0 - 0.042], [0.108, y0 + 0.002], [0, y0 + 0.002]];
    punchFull.add(named(mesh(at(lathe(prof, 48), K.FORM_X, 0, 0), matUpper), 'punch'));
    punchHalf.add(named(mesh(at(lathe(prof, 24, Math.PI / 2, Math.PI), K.FORM_X, 0, 0), matUpper), 'punchBack'));
    const face: V2[] = [...prof, ...[...prof].reverse().slice(1, -1).map(([r, y]): V2 => [-r, y])];
    punchHalf.add(named(mesh(at(new THREE.ShapeGeometry(shapeFrom(face)), K.FORM_X, 0, 0.0015), matCut), 'punchCut'));
    const blade: V2[] = [[0.354, tip], [0.366, tip + 0.012], [0.4, tip + 0.012], [0.4, y0 + 0.002], [0.354, y0 + 0.002]];
    punchFull.add(named(mesh(front(shapeFrom(blade), -0.135, 0.135, 0), matShaft), 'blade'));
    punchHalf.add(named(mesh(front(shapeFrom(blade), -0.135, 0, 0), matShaft), 'bladeBack'));
    const bc = new THREE.ShapeGeometry(shapeFrom(blade));
    punchHalf.add(named(mesh(at(bc, 0, 0, 0.0015), matCut), 'bladeCut'));
    ram.add(punchFull, punchHalf);
  }
  g.add(ram);

  // ───────────── 금속판 ─────────────
  const ribbon = new Ribbon();
  const ribMesh = named(mesh(ribbon.geo, matStrip), 'strip');
  g.add(ribMesh);
  const dishA = [new Dish(false), new Dish(true)];
  const dishB = [new Dish(false), new Dish(true)];
  for (const d of dishB) d.set(K.D);
  const plates = [cellPlate(false), cellPlate(true)];
  interface Cell {
    g: THREE.Group;
    full: THREE.Object3D;
    half: THREE.Object3D;
  }
  const makeCell = (name: string, ds: Dish[]): Cell => {
    const c = named(new THREE.Group(), name);
    setMM(c, { kind: 'block' });
    const pair = [0, 1].map((h) => {
      const o = new THREE.Group();
      o.add(named(mesh(plates[h]!, matStrip), `${name}Plate${h}`), named(mesh(ds[h]!.geo, matStrip), `${name}Dish${h}`));
      c.add(o);
      return o;
    });
    c.position.z = K.CZ;
    g.add(c);
    return { g: c, full: pair[0]!, half: pair[1]! };
  };
  const cellA = makeCell('work', dishA);
  const cellB = makeCell('dish', dishB);
  const cellC = makeCell('piece', dishB);
  const cells = [cellA, cellB, cellC];

  // ───────────── 지시선 끝 표식 ─────────────
  const tFly = addTip('t_fly', frame, 0.695, K.CY + 0.4, K.CZ + 0.2);
  const tPin = addTip('t_pin', g, 0, 0, 0); // 봉 왼쪽에 드러난 핀의 앞면을 따라간다
  const tCrank = addTip('t_crank', g, 0, 0, 0); // 왼쪽 크랭크 팔의 앞면
  const tRod = addTip('t_rod', rod, 0.03, -0.27, 0.049);
  const tRam = addTip('t_ram', ram, -0.17, -0.2, 0.121);
  const tUpperCut = addTip('t_upperCut', ram, K.FORM_X, SB - 0.13, 0.004);
  const tDie = addTip('t_die', frame, 0.1, 1.15, K.CZ + ZH + 0.002);
  const tDieCut = addTip('t_dieCut', frame, 0.07, 1.14, K.CZ + 0.003);
  const tMotor = addTip('t_motor', frame, 0.4, K.MOT_Y - 0.09, K.MOT_Z + 0.127);
  // 위쪽 벨트 가닥(큰 바퀴를 떠난 점 bp[72] → 작은 바퀴에 닿는 점 bp[73])의 바깥 옆면
  const bA = bp[72]!;
  const bB = bp[73]!;
  const tBelt = addTip('t_belt', beltG, K.FLY_X + 0.049, bA[1] + (bB[1] - bA[1]) * 0.6, bA[0] + (bB[0] - bA[0]) * 0.6);
  const tCoil = addTip('t_coil', g, K.COIL_X + 0.1, K.COIL_Y + 0.24, K.CZ + 0.122);
  const tWork = addTip('t_work', cellA.g, 0, 0.013, -0.02);
  const tPiece = addTip('t_piece', cellC.g, 0.06, 0.013, 0);
  const tBox = addTip('t_box', g, 1.122, 0.45, 0.15);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '모터', target: tMotor, k: 0.72, pos: [0.75, 1.72, -1.1] },
    { st: 0, text: '도는 바퀴', target: tFly, k: 0.72, pos: [-0.05, 2.86, 0.2] },
    { st: 0, text: '크랭크', target: tCrank, k: 0.72, pos: [-0.55, 2.62, 0.3] },
    { st: 0, text: '누름대', target: tRam, k: 0.72, pos: [-0.75, 1.85, 0.3] },
    { st: 0, text: '금속판 두루마리', target: tCoil, k: 0.72, pos: [-1.25, 1.55, 0.1] },
    { st: 0, text: '아래 틀', target: tDie, k: 0.72, pos: [0.15, 0.82, 0.6] },
    { st: 0, text: '완성품 상자', target: tBox, k: 0.72, pos: [1.42, 0.68, 0.0] },
    { st: 1, text: '벨트', target: tBelt, k: 0.44, pos: [0.66, 2.74, -0.95] },
    { st: 1, text: '도는 바퀴', target: tFly, k: 0.44, pos: [0.1, 2.76, 0.2] },
    { st: 1, text: '크랭크 핀', target: tPin, k: 0.44, pos: [-0.46, 2.6, 0.3] },
    { st: 1, text: '연결봉', target: tRod, k: 0.44, pos: [-0.5, 2.1, 0.3] },
    { st: 1, text: '누름대', target: tRam, k: 0.44, pos: [-0.46, 1.84, 0.3] },
    { st: 2, text: '위 틀', target: tUpperCut, k: 0.31, pos: [-0.33, 1.47, 0.24] },
    { st: 2, text: '물건', target: tWork, k: 0.31, pos: [-0.26, 1.07, 0.42] },
    { st: 2, text: '아래 틀', target: tDieCut, k: 0.31, pos: [0.1, 1.0, 0.42] },
    { st: 2, text: '잘린 조각', target: tPiece, k: 0.31, pos: [0.62, 1.36, 0.1] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    wraps.push(w);
  }
  const iPiece = TAGS.findIndex((d) => d.text === '잘린 조각');

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let turn = 0; // 조작: 손으로 돌린 크랭크 각 0~360
  let baseN = 0; // 조작을 시작할 때까지 지나간 바퀴 수
  const st: K.State189 = { th: 0, n: 0, h: 0, lift: 0, dish: 0, feed: 0 };
  const pc: K.PiecePose = { x: 0, y: 0, rot: 0, show: true };

  const apply = (): void => {
    const total = manual ? baseN * 360 + turn : K.thetaAt(tm);
    K.state189(total, manual && turn >= 360, st);
    const rad = total * K.DEG;
    rotor.rotation.x = rad;
    motorRotor.rotation.x = (rad * K.BELT_R) / K.MOT_R;
    // 벨트 길은 z → y 로 반시계, 바퀴는 위쪽이 앞(+z)으로 돌므로 길의 반대 방향으로 흐른다
    setMarks(-rad * K.BELT_R);
    const [py, pz] = K.pinPos(st.th);
    tPin.position.set(-0.08, py + 0.02, pz + 0.053);
    tCrank.position.set(-0.13, K.CY, K.CZ + webFront(st.th) + 0.003);
    rod.position.set(0, py, pz);
    rod.rotation.x = K.rodTilt(st.th);
    ram.position.y = K.slidePinY(st.th);
    lifters.position.y = st.lift;

    // 판
    ribbon.set(st.feed, st.lift);
    const half = stage === 2;
    ribMesh.scale.z = half ? K.STRIP_W / 2 : K.STRIP_W;
    ribMesh.position.z = half ? K.CZ - K.STRIP_W / 4 : K.CZ;
    dishA[half ? 1 : 0]!.set(st.dish);
    const y = K.DIE_TOP + st.lift;
    cellA.g.position.set(K.FORM_X + st.feed, y, K.CZ);
    cellB.g.position.set(K.FORM_X + K.P + st.feed, y, K.CZ);
    K.piece(st.th, pc);
    cellC.g.position.set(pc.x, pc.y, K.CZ);
    cellC.g.rotation.z = pc.rot;
    cellC.g.visible = pc.show;
    for (const c of cells) {
      c.full.visible = !half;
      c.half.visible = half;
    }
    const used = st.n * K.P + st.feed;
    rollLo.rotation.z = used / K.FEED_R;
    rollHi.rotation.z = -used / K.FEED_R;
    coil.rotation.z = -used / K.COIL_R;

    dieFull.visible = !half;
    dieHalf.visible = half;
    liftersFront.visible = !half;
    punchFull.visible = !half;
    punchHalf.visible = half;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
    if (!pc.show || st.th < K.TH_CUT || pc.x > 0.76) wraps[iPiece]!.visible = false; // 잘린 뒤, 화면 밖(상자)으로 나가기 전까지만
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '바퀴', value: `${Math.round(st.th)}°` });
    out.push({ label: '누름대 높이', value: `${(st.h / (2 * K.RC) * 100).toFixed(0)}%` });
    out.push({ label: '프레스', value: K.phaseOf(st.th) });
    out.push({ label: '금속판', value: K.sheetOf(st.th) });
    if (!manual) out.push({ label: '바퀴 빠르기', value: `${Math.round(K.speedAt(tm) * 100)}%` });
    const principle = [
      '무거운 바퀴가 돌면 크랭크가 누름대를 내리찍어요.',
      '크랭크는 도는 움직임을 연결봉으로 전해 누름대의 위아래 움직임으로 바꿔요.',
      '내리찍은 누름대가 물건을 눌러 만들어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '모터가 벨트로 바퀴를 돌려요. 누를 때 에너지를 내주어 바퀴가 조금 느려지고, 모터가 다시 빠르게 해요.' });
    out.push({ label: '메모', value: '누름대가 올라가 있는 동안 굴림대가 금속판을 한 칸 밀어 넣어요. 완성품은 상자에 떨어진 뒤 사라지게 그렸어요.' });
    out.push({ label: '메모', value: '크랭크는 실제보다 크게, 움직임은 천천히 그렸어요. 손을 막는 안전 덮개와, 바퀴와 축을 잇고 끊는 장치는 뺐어요.' });
    if (stage === 2) out.push({ label: '메모', value: '속이 보이게 틀과 금속판의 앞쪽 반을 잘라 냈어요. 살구색이 틀의 잘린 면이에요.' });
    return out;
  };

  const VIEW0 = { pos: [2.98, 2.34, 3.42] as [number, number, number], target: [-0.05, 1.42, -0.12] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '무거운 바퀴가 돌면 크랭크가 누름대를 내리찍어요.', view: VIEW0 },
      { id: 'wheel', label: '바퀴와 크랭크', hint: '무거운 바퀴에 모인 에너지가 누르는 한순간에 쓰여요.', view: { pos: [1.3, 2.62, 1.5], target: [0.14, 2.22, -0.05] } },
      { id: 'press', label: '누르는 순간', hint: '내리찍은 누름대가 물건을 눌러 만들어요.', view: { pos: [0.68, 1.55, 0.98], target: [0.12, 1.24, 0.08] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '돌림', min: 0, max: 360, step: 5, value: 0, unit: '°' }],
    presets: [
      { label: '맨 위', values: { turn: 0 } },
      { label: '누르기', values: { turn: 150 } },
      { label: '맨 아래', values: { turn: 180 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      if (!manual) baseN = st.n;
      manual = true;
      turn = K.clamp(v, 0, 360);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 손으로 돌려 둔 그 자리에서 이어서 돈다
      manual = false;
      tm = baseN * K.T + K.timeOf(turn);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
