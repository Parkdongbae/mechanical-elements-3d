// 167 디스크 읽는 렌즈 머리 — 뚜껑을 연 디스크 드라이브. 모터가 돌린 리드 나사가 이동대를 원판의 안팎으로 옮기고,
// 코일과 자석이 렌즈를 살짝 오르내리게 해 도는 원판의 자료 면에 빛을 모은다.
// 설계표 docs/modern100-sheets/167.md 「업그레이드 결과」 · 식은 kit/k167.ts. 소리 없음.
// 좌표: x 원판 가운데에서 바깥쪽, y 위, z 보는 사람 쪽. 이동대는 렌즈 축이 로컬 원점(x, z)이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import {
  annularSector,
  circlePath,
  creased,
  extrude,
  lathe,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  sweep,
  threadedRod,
  trapezoidThread,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k167';

const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 큰 치수 ─────────────
const AY = 0.58; //    나사·안내 막대 축 높이
const ROD_R = 0.0375;
const ZR = -0.46; //   뒤 안내 막대
const ZF = 0.3; //     앞 안내 막대
const ZS = 0.54; //    리드 나사
const PLATE0 = 0.36; // 틀 판
const PLATE1 = 0.385;
const X0 = K.SX + K.R_IN; // 이동대 처음 자리(렌즈 축 x)
const BY = 0.575; //   빛이 지나는 높이
const ZB0 = -0.38;
const ZB1 = 0.22;

/** 둥근 사각형(겹친 점 없이) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ] as [number, number, number][]) {
    for (let k = 0; k <= 6; k++) {
      const a = ((a0 + 15 * k) * PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pts;
}
/** XY 윤곽을 z0~z1 로 */
function slab(s: THREE.Shape, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  return extrude(s, z1 - z0, c, 24, 2).translate(0, 0, (z0 + z1) / 2);
}
/** 위에서 본 윤곽(X = x, Y = z)을 y0~y1 로 */
function flat(s: THREE.Shape, y0: number, y1: number, c = 0.003): THREE.BufferGeometry {
  return extrude(s, y1 - y0, c, 24, 2).rotateX(PI / 2).translate(0, (y0 + y1) / 2, 0);
}
/** 모서리를 살짝 둥글린 덩어리 */
function block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.01, c = 0.004): THREE.BufferGeometry {
  return slab(shapeFrom(rrect(x0, y0, x1, y1, r)), z0, z1, c);
}
/** 축이 x 인 회전체: 단면 (r, x) */
function latheX(p: V2[], segs = 40): THREE.BufferGeometry {
  return lathe(p, segs).rotateZ(-PI / 2);
}
/** 십자 홈이 있는 둥근머리 나사(축 y, y = 머리 밑) */
function screwHead(x: number, y: number, z: number, r = 0.032): THREE.BufferGeometry {
  const g = lathe([[0, 0], [r, 0], [r, 0.008], [r * 0.8, 0.02], [r * 0.45, 0.025], [r * 0.3, 0.012], [0, 0.012]], 24);
  return g.translate(x, y, z);
}
/** 지시선이 닿을 보이지 않는 작은 삼각형 */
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

/** 원판 윗면의 인쇄 무늬(극좌표: 가로 = 각, 세로 = 바깥 → 안쪽). 도는 것이 보이도록 한 바퀴가 고르지 않다 */
function discLabel(): THREE.CanvasTexture {
  const W = 2048;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#e9eef3';
  c.fillRect(0, 0, W, H);
  // 캔버스 위쪽 = 안쪽(flipY)
  const band = (col: string, a0: number, a1: number, r0: number, r1: number): void => {
    const y = (r: number): number => ((r - 0.1875) / (K.DISC_R - 0.1875)) * H;
    c.fillStyle = col;
    c.fillRect(a0 * W, y(r0), (a1 - a0) * W, y(r1) - y(r0));
  };
  band('#b9c4ce', 0, 1, 0.1875, 0.29);
  band('#8fa0ae', 0, 1, 0.29, 0.3);
  band('#2f7fd8', 0, 0.46, 0.66, 1.4);
  band('#7db4ee', 0.46, 0.5, 0.66, 1.4);
  band('#2f7fd8', 0.5, 0.515, 0.66, 1.4);
  band('#ffffff', 0.05, 0.3, 1.12, 1.18);
  band('#ffffff', 0.05, 0.22, 1.0, 1.04);
  band('#ffffff', 0.05, 0.25, 0.9, 0.94);
  band('#f2b619', 0.36, 0.41, 0.86, 1.22);
  band('#8fa0ae', 0.6, 0.92, 1.28, 1.3);
  band('#8fa0ae', 0.6, 0.92, 1.14, 1.16);
  band('#8fa0ae', 0.6, 0.92, 1.0, 1.02);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(0.75, 1);
  return t;
}

interface Mats {
  body: THREE.Material;
  cut: THREE.Material;
  steel: THREE.Material;
  dark: THREE.Material;
  holder: THREE.Material;
  coil: THREE.Material;
  north: THREE.Material;
  south: THREE.Material;
  lens: THREE.Material;
  black: THREE.Material;
  wire: THREE.Material;
}
interface Head {
  fixed: THREE.Group;
  moving: THREE.Group;
  wires: { m: THREE.Mesh; y: number }[];
}

const HB = 0.735; // 렌즈 틀 몸통 아래
const HT = 0.797;
const WIRE_X0 = 0.06;
const WIRE_X1 = 0.35;

/** 이동대 위의 초점 장치(자석·받침 쇠·전선 받침)와 오르내리는 렌즈 틀. half 면 z ≤ 0 쪽 반만 */
function buildHead(half: boolean, m: Mats): Head {
  const p = half ? 'cut_' : '';
  const fixed = named(new THREE.Group(), `${p}actuator`);
  const moving = named(new THREE.Group(), `${p}lensHolder`);
  const z1 = (z: number): number => (half ? 0 : z);
  const add = (g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, n: string): THREE.Mesh => {
    const o = named(mesh(geo, mat), p + n);
    g.add(o);
    return o;
  };
  // ㄷ자 받침 쇠(렌즈 아래에 빛 구멍)
  const base = shapeFrom(rrect(-0.205, -0.12, 0.205, 0.12, 0.01));
  base.holes.push(circlePath(0, 0, 0.05));
  const yoke = half
    ? [block(-0.205, -0.05, 0.658, 0.674, -0.12, 0, 0.002, 0.001), block(0.05, 0.205, 0.658, 0.674, -0.12, 0, 0.002, 0.001), block(-0.06, 0.06, 0.658, 0.674, -0.12, -0.05, 0.002, 0.001)]
    : [flat(base, 0.658, 0.674, 0.002)];
  for (const s of [-1, 1]) yoke.push(block(Math.min(s * 0.187, s * 0.205), Math.max(s * 0.187, s * 0.205), 0.66, 0.82, -0.12, z1(0.12), 0.003, 0.002));
  add(fixed, merge(yoke), m.steel, 'yoke');
  // 자석: 렌즈 쪽 N(빨강), 바깥 S(파랑)
  for (const s of [-1, 1]) {
    add(fixed, block(Math.min(s * 0.142, s * 0.165), Math.max(s * 0.142, s * 0.165), 0.68, 0.815, -0.1, z1(0.1), 0.003, 0.002), m.north, `magnetN${s}`);
    add(fixed, block(Math.min(s * 0.165, s * 0.187), Math.max(s * 0.165, s * 0.187), 0.68, 0.815, -0.1, z1(0.1), 0.003, 0.002), m.south, `magnetS${s}`);
  }
  // 전선 받침
  add(fixed, block(0.335, 0.4, 0.655, 0.835, -0.17, z1(0.17), 0.012, half ? 0.002 : 0.004), m.black, 'wireBase');

  // 렌즈 틀: 위아래 테가 있는 실패 모양
  const ringShape = (a: number, b: number, r: number): THREE.Shape => {
    if (!half) {
      const s = shapeFrom(rrect(-a, -b, a, b, r));
      s.holes.push(circlePath(0, 0, 0.05));
      return s;
    }
    const pts: V2[] = [[-a, 0], [-a, -b], [a, -b], [a, 0], [0.05, 0]];
    for (let i = 1; i < 16; i++) pts.push([0.05 * Math.cos((PI * i) / 16), -0.05 * Math.sin((PI * i) / 16)]);
    pts.push([-0.05, 0]);
    return shapeFrom(pts);
  };
  add(
    moving,
    merge([flat(ringShape(0.1, 0.145, 0.02), 0.722, HB, 0.002), flat(ringShape(0.088, 0.088, 0.02), HB - 0.002, HT + 0.002, 0), flat(ringShape(0.1, 0.145, 0.02), HT, 0.811, 0.002)]),
    m.holder,
    'holder'
  );
  // 코일: 일곱 바퀴 감은 구리선
  const turns: THREE.BufferGeometry[] = [];
  const wr = 0.0041;
  const prof: V2[] = [];
  for (let i = 0; i < 8; i++) prof.push([wr * Math.cos((i * PI) / 4), wr * Math.sin((i * PI) / 4)]);
  for (let k = 0; k < 14; k++) {
    const layer = k % 2;
    const a = 0.0925 + 0.0082 * layer;
    const y = 0.7405 + Math.floor(k / 2) * 0.0085;
    const path: V2[] = half ? [[a, 0]] : [];
    for (const [cx, cz, a0] of (half ? [[1, -1, 0], [-1, -1, -90]] : [[1, -1, 0], [-1, -1, -90], [-1, 1, -180], [1, 1, -270]]) as [number, number, number][]) {
      for (let j = 0; j <= 5; j++) {
        const q = ((a0 - 18 * j) * PI) / 180;
        path.push([cx * (a - 0.02) + 0.02 * Math.cos(q), cz * (a - 0.02) + 0.02 * Math.sin(q)]);
      }
    }
    if (half) path.push([-a, 0]);
    const n = path.length;
    const P: THREE.Vector3[] = [];
    const N: THREE.Vector3[] = [];
    const B: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const q0 = half ? path[Math.max(0, i - 1)]! : path[(i - 1 + n) % n]!;
      const q1 = half ? path[Math.min(n - 1, i + 1)]! : path[(i + 1) % n]!;
      const tv = v3(q1[0] - q0[0], 0, q1[1] - q0[1]).normalize();
      const up = v3(0, 1, 0);
      P.push(v3(path[i]![0], y, path[i]![1]));
      B.push(up);
      N.push(up.clone().cross(tv));
    }
    turns.push(sweep(P, N, B, prof, !half, half));
  }
  add(moving, merge(turns), m.coil, 'coil');
  // 렌즈: 볼록 유리 + 테
  const lp: V2[] = [[0, 0.79], [0.04, 0.796], [0.06, 0.806], [0.066, 0.8115]];
  for (let i = 0; i <= 8; i++) {
    const r = 0.06 * (1 - i / 8);
    lp.push([r, 0.813 + 0.012 * (1 - (r / 0.06) ** 2)]);
  }
  add(moving, half ? lathe(lp, 32, PI / 2, PI) : lathe(lp, 48), m.lens, 'lens');
  if (half) {
    const right = lp;
    const face = polygonFace([...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as V2)]).translate(0, 0, 0.0012);
    add(moving, face, m.lens, 'lensFace');
  }
  const rim = lathe(tubeProfile(0.064, 0.08, 0.81, 0.819, 0.002), half ? 32 : 48, half ? PI / 2 : 0, half ? PI : 2 * PI);
  add(moving, rim, m.holder, 'lensRim');
  if (half) {
    // 잘린 면
    const f: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1])
      for (const [x0, x1, y0, y1] of [[0.05, 0.1, 0.722, HB], [0.05, 0.088, HB, HT], [0.05, 0.1, HT, 0.811]] as [number, number, number, number][])
        f.push(polygonFace(s > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]]));
    add(moving, merge(f).translate(0, 0, 0.0008), m.cut, 'holderFace');
    add(fixed, polygonFace([[0.337, 0.657], [0.398, 0.657], [0.398, 0.833], [0.337, 0.833]]).translate(0, 0, 0.0008), m.cut, 'wireBaseFace');
  }
  // 네 가닥 탄성 철사(전기도 이리로 간다). 렌즈 틀 쪽 끝만 오르내린다
  const wires: Head['wires'] = [];
  for (const z of half ? [-0.133] : [-0.133, 0.133])
    for (const y of [0.7285, 0.804]) {
      const w = add(fixed, latheX(rodProfile(0.0045, 0, 1), 10), m.wire, `wire${z > 0 ? 'F' : 'B'}${y > 0.75 ? 'T' : 'L'}`);
      w.position.set(WIRE_X1, y, z);
      wires.push({ m: w, y });
    }
  return { fixed, moving, wires };
}

/** 틀 판·막대·모터·받침(움직이지 않는 것) */
function buildFrame(): { g: THREE.Group; motor: THREE.Object3D; rods: THREE.Object3D } {
  const g = named(new THREE.Group(), 'frameG');
  // 드라이브 밑판: 얕은 테가 있는 얇은 철판
  const caseMat = aluminum({ color: 0xc2cbd4, roughness: 0.55 });
  const lip = (x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry => flat(shapeFrom([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), 0.182, 0.33, 0.002);
  const C = { x0: -1.95, x1: 2.0, z0: -1.6, z1: 1.6 };
  g.add(
    named(
      mesh(
        merge([
          flat(shapeFrom(rrect(C.x0, C.z0, C.x1, C.z1, 0.03)), 0.18, 0.205, 0.003),
          lip(C.x0, C.x1, C.z0, C.z0 + 0.025),
          lip(C.x0, C.x1, C.z1 - 0.025, C.z1),
          lip(C.x0, C.x0 + 0.025, C.z0 + 0.02, C.z1 - 0.02),
          lip(C.x1 - 0.025, C.x1, C.z0 + 0.02, C.z1 - 0.02)
        ]),
        caseMat
      ),
      'driveCase'
    )
  );
  // 틀 판: 머리가 지나는 창이 뚫린 철판, 네 귀는 고무 받침 위
  const px0 = -0.82;
  const px1 = 1.93;
  const pz0 = -0.72;
  const pz1 = 0.86;
  const s = shapeFrom(rrect(px0, pz0, px1, pz1, 0.09));
  s.holes.push(new THREE.Path(rrect(0.02, -0.38, 1.46, 0.2, 0.05).reverse().map(([x, y]) => new THREE.Vector2(x, y))));
  const rim: THREE.BufferGeometry[] = [];
  for (const z of [pz0, pz1 - 0.02]) rim.push(flat(shapeFrom([[px0 + 0.2, z], [px1 - 0.2, z], [px1 - 0.2, z + 0.02], [px0 + 0.2, z + 0.02]]), PLATE1 - 0.004, PLATE1 + 0.05, 0.002));
  g.add(named(mesh(merge([flat(s, PLATE0, PLATE1, 0.004), ...rim]), paint(0x7f9cae, { roughness: 0.5, metalness: 0.3 })), 'framePlate'));
  const grom: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  for (const x of [px0 + 0.1, px1 - 0.1])
    for (const z of [pz0 + 0.1, pz1 - 0.1]) {
      grom.push(lathe([[0, 0.204], [0.07, 0.204], [0.075, 0.215], [0.075, 0.27], [0.06, 0.285], [0.075, 0.3], [0.075, 0.35], [0.068, 0.361], [0, 0.361]], 32).translate(x, 0, z));
      bolts.push(screwHead(x, PLATE1, z, 0.05));
    }
  g.add(named(mesh(merge(grom), rubber()), 'rubberFeet'));

  // 안내 막대 둘과 끝을 무는 받침
  const rods = named(
    mesh(
      merge([
        latheX(rodProfile(ROD_R, -0.15, 1.62, 0.006, 0.006), 40).translate(0, AY, ZR),
        latheX(rodProfile(ROD_R, 0.0, 1.62, 0.006, 0.006), 40).translate(0, AY, ZF)
      ]),
      chrome({ roughness: 0.16 })
    ),
    'rods'
  );
  g.add(rods);
  const holders: THREE.BufferGeometry[] = [];
  const ends: [number, number][] = [[-0.12, ZR], [1.585, ZR], [0.03, ZF], [1.585, ZF]];
  for (const [x, z] of ends) {
    // 앞에서 본 모양(z, y): 둥근 머리 + 넓은 발
    const pts: V2[] = [[-0.075, PLATE1 - 0.002], [0.075, PLATE1 - 0.002], [0.075, PLATE1 + 0.03], [0.058, PLATE1 + 0.05]];
    for (let i = 0; i <= 12; i++) pts.push([0.058 * Math.cos((PI * i) / 12), AY + 0.058 * Math.sin((PI * i) / 12)]);
    pts.push([-0.058, PLATE1 + 0.05], [-0.075, PLATE1 + 0.03]);
    holders.push(extrude(shapeFrom(pts), 0.06, 0.005, 12).rotateY(-PI / 2).translate(x, 0, z));
  }
  g.add(named(mesh(merge(holders), plastic(0x3b434c)), 'rodHolders'));

  // 이송 모터(스테핑 모터): 통 + 앞 플랜지 + 단자
  const mx0 = 1.51;
  const mx1 = 1.84;
  const motor = named(new THREE.Group(), 'motor');
  const can = latheX([[0, mx0], [0.15, mx0], [0.158, mx0 + 0.008], [0.158, 1.665], [0.15, 1.67], [0.15, 1.68], [0.158, 1.685], [0.158, mx1 - 0.012], [0.146, mx1], [0.06, mx1], [0.055, mx1 + 0.018], [0, mx1 + 0.018]], 56).translate(0, AY, ZS);
  motor.add(named(mesh(can, steel({ color: 0xaeb8c2 })), 'motorCan'));
  // 플랜지: 틀 판에 선 철판(가운데 나사 축이 지나는 구멍)
  const fl = shapeFrom(rrect(-0.2, PLATE1 - 0.002, 0.2, AY + 0.185, 0.06));
  fl.holes.push(circlePath(0, AY, 0.05));
  const flange = merge([
    extrude(fl, 0.024, 0.003, 32).rotateY(-PI / 2).translate(1.498, 0, ZS),
    flat(shapeFrom(rrect(1.4, ZS - 0.19, 1.5, ZS + 0.19, 0.02)), PLATE1 - 0.002, PLATE1 + 0.02)
  ]);
  motor.add(named(mesh(flange, darkSteel({ color: 0x77828e })), 'motorFlange'));
  for (const z of [-0.14, 0.14]) bolts.push(screwHead(1.44, PLATE1 + 0.019, ZS + z, 0.03));
  // 단자 넷과 꽂이
  const term: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) term.push(lathe(rodProfile(0.008, 0, 0.05, 0, 0.003), 12).translate(1.61 + i * 0.045, AY + 0.185, ZS));
  motor.add(named(mesh(flat(shapeFrom(rrect(1.575, ZS - 0.045, 1.78, ZS + 0.045, 0.012)), AY + 0.145, AY + 0.188), plastic(0x23262b)), 'motorTerminal'));
  motor.add(named(mesh(merge(term), copper({ color: 0xe0b060 })), 'motorPins'));
  g.add(motor);
  // 나사 끝 베어링 받침
  const eb = shapeFrom(rrect(-0.085, PLATE1 - 0.002, 0.085, AY + 0.085, 0.05));
  eb.holes.push(circlePath(0, AY, 0.03));
  g.add(named(mesh(extrude(eb, 0.03, 0.004, 32).rotateY(-PI / 2).translate(0.085, 0, ZS), darkSteel({ color: 0x77828e })), 'screwEnd'));
  g.add(named(mesh(latheX([[0.021, 0.064], [0.034, 0.064], [0.034, 0.106], [0.021, 0.106], [0.021, 0.064]], 32).translate(0, AY, ZS), chrome({ color: 0xe2b450 })), 'screwBush'));

  // 원판 모터(고정된 통)
  const st = lathe([[0, PLATE1 - 0.002], [0.27, PLATE1 - 0.002], [0.27, 0.41], [0.235, 0.42], [0.235, 0.55], [0.05, 0.55], [0.05, 0.41], [0, 0.41]], 56).translate(K.SX, 0, 0);
  g.add(named(mesh(st, darkSteel()), 'spindleBase'));
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + 0.5 + (i * 2 * PI) / 3;
    bolts.push(screwHead(K.SX + 0.3 * Math.cos(a), PLATE1, 0.3 * Math.sin(a), 0.028));
  }
  g.add(named(mesh(merge(bolts), steel()), 'bolts'));
  setMM(g, { kind: 'block' });
  return { g, motor, rods };
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
  on?: boolean; // 이동대를 따라간다(p 는 이동대 로컬)
}

export default function buildD167(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.5));
  const frame = buildFrame();
  g.add(frame.g);

  const M: Mats = {
    body: aluminum({ color: 0x8f9aa6, roughness: 0.5 }),
    cut: paint(0xf2c79b, { roughness: 0.7, metalness: 0 }),
    steel: steel(),
    dark: darkSteel(),
    holder: plastic(0x2b3036, { roughness: 0.45 }),
    coil: copper({ color: 0xd9803f }),
    north: paint(0xd8362f),
    south: paint(0x2468c9),
    lens: paint(0x8fc4f2, { roughness: 0.04 }),
    black: plastic(0x3b434c),
    wire: chrome({ color: 0xe8c878, roughness: 0.2 })
  };

  // ───────────── 리드 나사(제자리에서 돈다) ─────────────
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(0, AY, ZS);
  {
    const tz = trapezoidThread(0.4, 0.28);
    const th = threadedRod({ rMajor: 0.06, depth: 0.022, pitch: K.PITCH, y0: 0.13, y1: 1.42, segs: 48, profile: tz.profile, uSamples: tz.uSamples, chamfer0: true, chamfer1: true, capTop: true });
    const geo = merge([th, lathe(rodProfile(0.0205, 0.05, 0.14, 0.004, 0), 24), lathe(rodProfile(0.03, 1.41, 1.512), 24)]).rotateZ(-PI / 2);
    screwG.add(named(mesh(geo, steel({ color: 0xe0b050, roughness: 0.28 })), 'screw'));
  }
  setMM(screwG, { kind: 'lever' });
  g.add(screwG);

  // ───────────── 이동대(원점 = 렌즈 축) ─────────────
  const carriage = named(new THREE.Group(), 'carriage');
  carriage.position.x = X0;
  setMM(carriage, { kind: 'lever' });
  g.add(carriage);
  const headFull = named(new THREE.Group(), 'headFull');
  const headCut = named(new THREE.Group(), 'headCut');
  carriage.add(headFull, headCut);

  // 몸통 옆모습(뒤쪽은 두 모습이 함께 쓴다)
  const prof: V2[] = [[-0.23, 0.47], [0.38, 0.47], [0.42, 0.51], [0.42, 0.645], [0.405, 0.66], [-0.245, 0.66], [-0.26, 0.645], [-0.26, 0.5]];
  // 뒤 막대를 감싸는 긴 통 둘
  const lugs: THREE.BufferGeometry[] = [];
  for (const [a, b] of [[-0.25, -0.08], [0.24, 0.41]] as [number, number][]) {
    lugs.push(latheX(tubeProfile(ROD_R + 0.0015, 0.066, a, b, 0.005), 40).translate(0, AY, ZR));
    lugs.push(block(a + 0.01, b - 0.01, AY - 0.05, AY + 0.05, -0.415, -0.372, 0.01));
  }
  carriage.add(named(mesh(merge(lugs), M.body), 'rearBushes'));

  // 온 몸통
  {
    const body = slab(shapeFrom(prof), ZB0, ZB1, 0.012);
    // 앞 막대를 위아래로 무는 갈래
    const fork = [block(0.2, 0.34, AY + ROD_R + 0.002, 0.66, ZB1 - 0.02, ZF + 0.05, 0.008), block(0.2, 0.34, 0.49, AY - ROD_R - 0.002, ZB1 - 0.02, ZF + 0.05, 0.008)];
    // 몸통 윗면의 보강 줄(뒤쪽)
    const ribs = [-0.17, -0.03, 0.11, 0.25].map((x) => block(x - 0.012, x + 0.012, 0.655, 0.685, -0.36, -0.2, 0.006, 0.003));
    ribs.push(block(-0.23, 0.31, 0.655, 0.685, -0.372, -0.35, 0.006, 0.003));
    headFull.add(named(mesh(merge([body, ...fork, ...ribs]), M.body), 'carriageBody'));
    // 나사에 물리는 이: 얇은 판 용수철 끝의 흰 플라스틱 조각
    const leaf = flat(shapeFrom([[-0.05, 0.08], [0.11, 0.08], [0.11, 0.24], [0.095, 0.27], [0.095, 0.47], [-0.035, 0.47], [-0.035, 0.27], [-0.05, 0.24]]), 0.659, 0.671, 0.002);
    headFull.add(named(mesh(leaf, steel({ color: 0xd5dde5 })), 'leafSpring'));
    headFull.add(named(mesh(merge([screwHead(0.0, 0.671, 0.165, 0.026), screwHead(0.065, 0.671, 0.165, 0.026)]), M.dark), 'leafScrews'));
    const nut: THREE.BufferGeometry[] = [block(-0.05, 0.11, 0.51, 0.66, 0.405, 0.472, 0.012)];
    const slope = K.PITCH / (2 * PI * 0.049);
    for (const x of [-0.05, 0.03, 0.11]) {
      // 위에서 본 이(x, z): 밑이 넓고 끝이 좁은 사다리꼴 — 나사산의 골과 같은 모양
      const tooth = flat(shapeFrom([[-0.02, 0.466], [0.02, 0.466], [0.02, 0.48], [0.012, 0.497], [-0.012, 0.497], [-0.02, 0.48]]), -0.026, 0.026, 0.001);
      const pos = tooth.getAttribute('position');
      for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + pos.getY(i) * slope);
      nut.push(creased(tooth).translate(x, AY, 0));
    }
    headFull.add(named(mesh(merge(nut), plastic(0xf4f0e2, { roughness: 0.4 })), 'nutTeeth'));
  }
  // 잘라 낸 몸통: 뒤 덩어리 + 빛길이 파인 가운데 조각 + 잘린 면
  {
    const back = slab(shapeFrom(prof), ZB0, -0.06, 0.004);
    const lower: V2[] = [[-0.23, 0.47], [0.38, 0.47], [0.42, 0.51], [0.42, 0.527], [0.187, 0.527], [0.187, 0.492], [0.113, 0.492], [0.113, 0.527], [-0.052, 0.527], [-0.052, 0.66], [-0.245, 0.66], [-0.26, 0.645], [-0.26, 0.5]];
    const upper: V2[] = [[0.052, 0.623], [0.42, 0.623], [0.42, 0.645], [0.405, 0.66], [0.052, 0.66]];
    headCut.add(named(mesh(merge([back, slab(shapeFrom(lower), -0.062, 0, 0), slab(shapeFrom(upper), -0.062, 0, 0)]), M.body), 'carriageBack'));
    headCut.add(named(mesh(merge([polygonFace(lower), polygonFace(upper)]).translate(0, 0, 0.0008), M.cut), 'carriageCutFace'));
    // 45° 거울 · 되돌아온 빛을 아래로 꺾는 반거울 · 빛 감지기
    const mir = slab(shapeFrom([[-0.051, 0.528], [0.044, 0.528], [-0.051, 0.623]]), -0.055, 0, 0.001);
    headCut.add(named(mesh(mir, chrome({ color: 0xdfeaf4 })), 'mirror'));
    const half = slab(shapeFrom([[0.108, 0.612], [0.113, 0.617], [0.192, 0.538], [0.187, 0.533]]), -0.055, 0, 0.0005);
    headCut.add(named(mesh(half, paint(0x9adbe8, { roughness: 0.1 })), 'halfMirror'));
    headCut.add(named(mesh(block(0.118, 0.182, 0.493, 0.507, -0.05, 0, 0.002, 0.001), paint(0x1f8a5b)), 'sensor'));
  }
  // 레이저 부품(통 + 테 + 다리 셋): 몸통 오른쪽 끝
  const diodeP: V2[] = [[0, 0.345], [0.036, 0.345], [0.04, 0.349], [0.04, 0.418], [0.06, 0.418], [0.06, 0.438], [0, 0.438]];
  const pins = (zs: number[]): THREE.BufferGeometry[] => zs.map((z, i) => latheX(rodProfile(0.006, 0.43, 0.49), 10).translate(0, BY + (i % 2 ? 0.022 : -0.012), z));
  headFull.add(named(mesh(merge([latheX(diodeP, 40).translate(0, BY, 0), ...pins([-0.025, 0, 0.025])]), chrome({ color: 0xe6c069 })), 'laserDiode'));
  {
    // latheX 는 φ 가 돌아가므로 반쪽(z ≤ 0)은 lathe 의 φ 90°~270° 를 그대로 쓴다
    const d = lathe(diodeP, 24, PI / 2, PI).rotateZ(-PI / 2).translate(0, BY, 0);
    const face = polygonFace([[0.345, BY - 0.036], [0.418, BY - 0.04], [0.418, BY - 0.06], [0.438, BY - 0.06], [0.438, BY + 0.06], [0.418, BY + 0.06], [0.418, BY + 0.04], [0.345, BY + 0.036]]).translate(0, 0, 0.0012);
    headCut.add(named(mesh(merge([d, face, ...pins([-0.025, -0.004])]), chrome({ color: 0xe6c069 })), 'laserDiodeHalf'));
  }

  // 초점 장치 두 벌(온 것·반)
  const full = buildHead(false, M);
  const cut = buildHead(true, M);
  headFull.add(full.fixed, full.moving);
  headCut.add(cut.fixed, cut.moving);

  // ───────────── 빛줄기(이동대와 함께) ─────────────
  const beamG = named(new THREE.Group(), 'beamG');
  const beamMat = glow(0xff2a1f, 1);
  const BR = 0.025;
  const CR = 0.032; // 렌즈를 나선 빛의 처음 반지름
  // 두 줄은 45° 거울 면에서 비스듬히 만난다
  const inGeo = latheX(rodProfile(BR, 0, 0.345), 24);
  const ip = inGeo.getAttribute('position');
  for (let i = 0; i < ip.count; i++) if (ip.getX(i) < 0.01) ip.setX(i, -ip.getY(i));
  const beamIn = named(mesh(inGeo.translate(0, BY, 0), beamMat), 'beamIn');
  const upGeo = lathe(rodProfile(BR, 0, 1), 24);
  const up = upGeo.getAttribute('position');
  for (let i = 0; i < up.count; i++) if (up.getY(i) < 0.01) up.setY(i, -up.getX(i) / (K.LENS_TOP - 0.016 - BY));
  const beamUp = named(mesh(upGeo, beamMat), 'beamUp');
  beamUp.position.y = BY;
  const cone = named(mesh(lathe([[0, 0], [CR, 0], [0, 1]], 32), beamMat), 'beam');
  const spread = named(mesh(lathe([[0, 0], [1, 1], [0, 1]], 32), beamMat), 'beamSpread');
  const back = named(mesh(lathe(rodProfile(0.014, 0.507, BY), 16).translate(0.15, 0, 0), glow(0xffa21a, 1)), 'beamBack');
  beamG.add(beamIn, beamUp, cone, spread, back);
  beamG.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noAO = true;
  });
  setMM(beamG, { kind: 'flow' });
  carriage.add(beamG);

  // ───────────── 원판을 쥔 회전부(원판과 함께 기울어 돈다) ─────────────
  const rotor = named(new THREE.Group(), 'rotorG');
  rotor.rotation.order = 'YXZ';
  rotor.position.set(K.SX, K.PIV_Y, 0);
  {
    const y = (v: number): number => v - K.PIV_Y;
    // 아래로 나온 축이 고정된 통의 구멍에 꽂힌다
    const bell = lathe([[0, y(0.415)], [0.032, y(0.415)], [0.032, y(0.57)], [0.248, y(0.57)], [0.256, y(0.578)], [0.256, y(0.76)], [0.24, y(0.775)], [0.13, y(0.78)], [0.13, y(0.868)], [0.31, y(0.872)], [0.33, y(0.88)], [0.33, y(0.908)], [0.322, y(0.914)], [0, y(0.914)]], 56);
    rotor.add(named(mesh(bell, steel({ color: 0xb4bec8 })), 'turntable'));
    rotor.add(named(mesh(lathe([[0.215, y(0.912)], [0.32, y(0.912)], [0.32, y(0.925)], [0.312, y(0.928)], [0.223, y(0.928)], [0.215, y(0.925)], [0.215, y(0.912)]], 56), rubber()), 'turntableRubber'));
    const hub = lathe([[0, y(0.91)], [0.182, y(0.91)], [0.182, y(0.972)], [0.165, y(1.0)], [0.13, y(1.012)], [0.05, y(1.012)], [0.045, y(1.0)], [0, y(1.0)]], 48);
    rotor.add(named(mesh(hub, plastic(0x3b434c)), 'hub'));
    // 원판 구멍을 안에서 무는 걸쇠 셋
    const claws: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3;
      claws.push(flat(annularSector(0.1, 0.198, a - 0.2, a + 0.2), y(0.968), y(0.99), 0.006));
    }
    rotor.add(named(mesh(merge(claws), plastic(0xf08c1e)), 'hubClaws'));
  }
  setMM(rotor, { kind: 'lever' });
  g.add(rotor);

  // ───────────── 원판: 앞 오른쪽 4분의 1을 잘라 낸 채 무늬만 돈다 ─────────────
  const disc = named(new THREE.Group(), 'discG');
  disc.position.set(K.SX, K.PIV_Y, 0);
  const label = discLabel();
  {
    const r0 = 0.1885;
    const R = K.DISC_R;
    const t = K.DISC_T;
    // 밑면·테·윗면에 잘린 면까지 막은 한 덩어리
    const end = (): THREE.BufferGeometry => polygonFace([[r0, 0], [R, 0], [R, t], [r0, t]]);
    const under = merge([lathe([[r0, t], [r0, 0], [R - 0.004, 0], [R, 0.004], [R, t - 0.004], [R - 0.004, t], [r0, t]], 108, PI / 2, 1.5 * PI), end(), end().rotateY(PI / 2).scale(1, 1, -1)]);
    const mu = paint(0xcfd8e0, { roughness: 0.16, metalness: 0.75 });
    mu.iridescence = 1;
    mu.iridescenceIOR = 1.8;
    disc.add(named(mesh(under, mu), 'disc'));
    const top = lathe([[R - 0.004, t + 0.0012], [r0, t + 0.0012]], 108, PI / 2, 1.5 * PI);
    const mt = paint(0xffffff, { roughness: 0.22, metalness: 0.25 });
    mt.map = label;
    disc.add(named(mesh(top, mt), 'discTop'));
    // 잘린 면 둘 + 자료 면(위쪽의 얇은 은빛 줄)
    const f0 = polygonFace([[r0, 0], [R, 0], [R, t], [r0, t]]).translate(0, 0, 0.0008);
    const f1 = f0.clone().rotateY(-PI / 2);
    disc.add(named(mesh(merge([f0, f1.rotateY(PI)]), M.cut), 'discCutFace'));
    const l0 = polygonFace([[0.55, K.DATA_DY], [1.46, K.DATA_DY], [1.46, t], [0.55, t]]).translate(0, 0, 0.0016);
    const l1 = l0.clone().rotateY(-PI / 2).rotateY(PI);
    disc.add(named(mesh(merge([l0, l1]), paint(0x6a45c9)), 'dataLayer'));
  }
  (disc.children as THREE.Mesh[]).forEach((m) => {
    if (m.name === 'discCutFace' || m.name === 'dataLayer') (m.material as THREE.Material).side = THREE.DoubleSide;
  });
  setMM(disc, { kind: 'lever' });
  g.add(disc);

  // ───────────── 나사가 도는 쪽 화살표 ─────────────
  const arrowOut = named(new THREE.Group(), 'spinArrowOut');
  const arrowIn = named(new THREE.Group(), 'spinArrowIn');
  {
    const mat = glow(0x2f9e6b, 0.8);
    const R = 0.115;
    const build = (sg: number): THREE.BufferGeometry => {
      // 각 a: +y(위)에서 +z(앞)로. 나사가 도는 쪽(rotation.x > 0 이면 a 가 늘어난다)으로 뻗는다
      const P: THREE.Vector3[] = [];
      const N: THREE.Vector3[] = [];
      const B: THREE.Vector3[] = [];
      const a0 = 1.0 - sg * 1.3;
      const a1 = 1.0 + sg * 0.4;
      for (let i = 0; i <= 24; i++) {
        const a = a0 + ((a1 - a0) * i) / 24;
        const n = v3(0, Math.cos(a), Math.sin(a));
        const tv = v3(0, -Math.sin(a) * sg, Math.cos(a) * sg);
        P.push(n.clone().multiplyScalar(R));
        N.push(n);
        B.push(tv.cross(n));
      }
      const pr: V2[] = [];
      for (let i = 0; i < 10; i++) pr.push([0.011 * Math.cos((i * PI) / 5), 0.011 * Math.sin((i * PI) / 5)]);
      const cn = lathe([[0, 0], [0.032, 0], [0, 0.07]], 20);
      const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(0, -Math.sin(a1) * sg, Math.cos(a1) * sg));
      cn.applyQuaternion(q).translate(0, R * Math.cos(a1), R * Math.sin(a1));
      return merge([sweep(P, N, B, pr, false), cn]);
    };
    arrowOut.add(mesh(build(-1), mat));
    arrowIn.add(mesh(build(1), mat));
    for (const a of [arrowOut, arrowIn]) {
      a.position.set(1.33, AY, ZS);
      a.traverse((o) => {
        o.castShadow = false;
        o.receiveShadow = false;
        o.userData.noAO = true;
      });
      setMM(a, { kind: 'arrow' });
      g.add(a);
    }
  }

  // ───────────── 지시선 끝 ─────────────
  const tScrew = tip('tipScrew', g, 1.27, AY + 0.03, ZS + 0.052);
  const tScrew1 = tip('tipScrew1', g, 0.2, AY + 0.03, ZS + 0.052);
  const tBody = tip('tipBody', headFull, -0.2, 0.6, ZB1 + 0.001);
  const tDisc = tip('tipDisc', g, K.SX - 0.75, K.PIV_Y + K.DISC_T, 0.75);
  const tDiscCut = tip('tipDiscCut', carriage, -0.14, K.PIV_Y + 0.012, 0.003);
  const tMotor = tip('tipMotor', g, 1.62, AY + 0.08, ZS + 0.136);
  const tRod = tip('tipRod', g, 1.48, AY + 0.02, ZF + 0.032);
  const tNut = tip('tipNut', headFull, 0.06, 0.672, 0.44);
  const tSpin = tip('tipSpindle', g, K.SX + 0.03, 0.68, 0.257);
  const tLens0 = tip('tipLens0', full.moving, 0.03, 0.822, 0.03);
  const tLens = tip('tipLens', cut.moving, -0.045, 0.806, 0.003);
  const tCoil = tip('tipCoil', cut.moving, 0.0965, 0.768, 0.004);
  const tMag = tip('tipMagnet', headCut, -0.165, 0.75, 0.002);
  const tMir = tip('tipMirror', headCut, -0.035, 0.55, 0.002);
  const tSen = tip('tipSensor', headCut, 0.15, 0.499, 0.002);
  const tBeam = tip('tipBeam', carriage, 0.27, BY, BR);

  const TAGS: TagDef[] = [
    { st: 0, text: '원판', target: tDisc, k: 0.75, p: [-1.25, 1.45, 0.3] },
    { st: 0, text: '렌즈', target: tLens0, k: 0.75, p: [0.12, 1.4, 0.1], on: true },
    { st: 0, text: '이동대', target: tBody, k: 0.75, p: [-0.35, 0.45, 1.35], on: true },
    { st: 0, text: '리드 나사', target: tScrew, k: 0.75, p: [1.15, 0.3, 1.5] },
    { st: 0, text: '모터', target: tMotor, k: 0.75, p: [1.6, 1.25, 0.5] },
    { st: 1, text: '모터', target: tMotor, k: 0.5, p: [1.52, 1.02, 0.6] },
    { st: 1, text: '리드 나사', target: tScrew1, k: 0.5, p: [-0.16, 0.3, 1.0] },
    { st: 1, text: '안내 막대', target: tRod, k: 0.5, p: [1.32, 1.06, 0.1] },
    { st: 1, text: '나사에 물린 이', target: tNut, k: 0.5, p: [0.24, 0.36, 1.05], on: true },
    { st: 1, text: '원판 돌리는 모터', target: tSpin, k: 0.5, p: [-0.26, 0.42, 0.7] },
    { st: 2, text: '렌즈', target: tLens, k: 0.27, p: [-0.26, 0.86, 0.1], on: true },
    { st: 2, text: '코일', target: tCoil, k: 0.27, p: [0.28, 0.87, 0.1], on: true },
    { st: 2, text: '자석', target: tMag, k: 0.27, p: [-0.36, 0.75, 0.1], on: true },
    { st: 2, text: '거울', target: tMir, k: 0.27, p: [-0.36, 0.57, 0.1], on: true },
    { st: 2, text: '빛 감지기', target: tSen, k: 0.27, p: [-0.02, 0.44, 0.15], on: true },
    { st: 2, text: '레이저 불빛', target: tBeam, k: 0.27, p: [0.44, 0.43, 0.15], on: true },
    { st: 2, text: '원판', target: tDiscCut, k: 0.27, p: [-0.27, 1.1, 0.05], on: true }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    (td.on === true ? carriage : g).add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let sTgt = 0;
  let sv = 0; //   이동 0~1
  let trn = 0; //  원판이 돈 바퀴
  let foc = 0; //  초점을 찾은 정도
  let vel = 0; //  이동 빠르기의 부호
  let ret: { s: number; n: number; f: number; k: number } | null = null; // 자동으로 돌아가는 동안 남은 차이
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const readAuto = (): void => {
    const e = 1e-3;
    sv = K.travelOf(tm);
    trn = K.discTurns(tm);
    foc = K.focusOf(tm);
    vel = Math.sign(K.travelOf(tm + e) - K.travelOf(tm - e));
    if (ret !== null) {
      const u = 1 - K.smooth(ret.k);
      sv += ret.s * u;
      trn += ret.n * u;
      foc += ret.f * u;
      if (Math.abs(ret.s) > 0.01) vel = -Math.sign(ret.s);
    }
  };

  const q1 = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const Y = v3(0, 1, 0);
  const Z = v3(0, 0, 1);
  const apply = (): void => {
    if (!manual) readAuto();
    carriage.position.x = X0 + K.TRAVEL * sv;
    // 오른나사: 이동대가 +x 로 가려면 나사는 rotation.x 가 줄어드는 쪽으로 돈다
    screwG.rotation.x = -2 * PI * K.screwTurns(sv);
    // 위에서 보아 시계 방향(자료 줄은 안쪽에서 바깥으로 읽는다)
    const psi = -2 * PI * trn;
    q1.setFromAxisAngle(Y, psi);
    q2.setFromAxisAngle(Z, K.TILT);
    rotor.quaternion.copy(q1).multiply(q2);
    disc.quaternion.copy(rotor.quaternion).multiply(q1.conjugate());
    label.offset.x = 0.25 - psi / (2 * PI);

    // 렌즈
    const h = K.lensH(sv, trn, foc);
    const w = K.wobble(sv, trn);
    for (const hd of [full, cut]) {
      hd.moving.position.y = h;
      const L = WIRE_X1 - WIRE_X0;
      for (const r of hd.wires) {
        r.m.scale.x = -Math.hypot(L, h);
        r.m.rotation.z = -Math.atan2(h, L);
      }
    }
    // 빛: 렌즈 위에서 한 점으로 모였다가, 자료 면이 그보다 멀면 다시 퍼진다
    const on = manual ? true : ret !== null || K.laserOn(tm);
    beamG.visible = on;
    const lensY = K.LENS_TOP - 0.004 + h;
    beamUp.scale.y = lensY - 0.012 - BY;
    const F = K.FOCAL + 0.004;
    cone.position.y = lensY;
    cone.scale.y = F;
    const gap = w - h;
    spread.visible = gap > 0.002;
    spread.position.y = lensY + F;
    spread.scale.set(Math.max(1e-3, (gap * CR) / F), Math.max(1e-3, gap), Math.max(1e-3, (gap * CR) / F));
    tDiscCut.position.y = K.PIV_Y + 0.012 + w;
    const inside = stage === 2;
    beamIn.visible = inside;
    beamUp.visible = inside;
    back.visible = inside && foc > 0.98;
    headFull.visible = !inside;
    headCut.visible = inside;
    arrowOut.visible = vel > 0 && !inside;
    arrowIn.visible = vel < 0 && !inside;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  /** 정지하면 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자리로 바로 간다 */
  const settle = (): void => {
    if (!stopped()) return;
    if (manual) {
      if (sv === sTgt && foc === 1 && vel === 0) return;
      sv = sTgt;
      foc = 1;
      vel = 0;
    } else if (ret !== null) ret = null;
    else return;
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
    const out: MovementNote[] = [];
    out.push({ label: '머리 자리', value: `${Math.round(((K.R_IN + K.TRAVEL * sv) / K.CM) * 10)}mm` });
    out.push({ label: '나사 회전', value: `${K.screwTurns(sv).toFixed(1)}바퀴` });
    out.push({ label: '초점', value: foc > 0.98 ? '맞음' : foc > 0.02 ? '찾는 중' : '꺼짐' });
    out.push({ label: '단계', value: manual ? (vel !== 0 ? '옮기는 중' : '읽는 중') : K.phaseOf(tm) });
    const principle = ['모터가 나사를 돌리면 머리가 옮겨져요.', '나사가 돌면 이동대가 곧게 미끄러져요.', '렌즈가 오르내리며 원판에 초점을 맞춰요.'];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 2) {
      out.push({ label: '메모', value: '원판은 돌면서 조금씩 오르내려요. 코일에 전기가 흐르면 자석이 코일을 밀어 렌즈가 원판을 따라가고, 빛이 늘 자료 면(보라색 줄)에 모여요.' });
      out.push({ label: '메모', value: '빨간 줄 = 나가는 레이저 불빛, 주황 줄 = 원판에 되비쳐 빛 감지기로 가는 빛. 속을 보이려고 머리의 앞쪽 반을 잘라 냈어요.' });
    } else {
      out.push({ label: '메모', value: '속이 보이게 드라이브의 뚜껑을 빼고 원판의 앞쪽 4분의 1을 잘라 냈어요. 머리 자리는 원판 가운데에서 잰 거리예요.' });
      out.push({ label: '메모', value: '초록 화살표 = 나사가 도는 쪽. 머리와 모터로 가는 전선은 그리지 않았어요.' });
    }
    out.push({ label: '메모', value: '실물의 원판은 훨씬 빨리 돌아요. 원판이 기운 정도, 렌즈가 오르내리는 폭, 렌즈와 원판 사이는 크게 그렸어요.' });
    return out;
  };

  const follow: [number, number, number] = [0, 0, 0];
  const VIEW0 = { pos: [1.15, 3.15, 3.85] as [number, number, number], target: [0.02, 0.55, 0.08] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터가 나사를 돌리면 머리가 옮겨져요.', view: VIEW0 },
      { id: 'screw', label: '나사', hint: '나사가 돌면 이동대가 곧게 미끄러져요.', view: { pos: [1.15, 1.9, 2.75], target: [0.67, 0.6, 0.3] } },
      { id: 'focus', label: '초점', hint: '렌즈가 오르내리며 원판에 초점을 맞춰요.', view: { pos: [0.51, 1.22, 0.9], target: [0.32, 0.72, 0] } }
    ],
    setStage,
    controls: [{ id: 'pos', label: '위치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '안쪽', values: { pos: 0 } },
      { label: '가운데', values: { pos: 50 } },
      { label: '바깥', values: { pos: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pos') return;
      if (!manual) readAuto();
      ret = null;
      manual = true;
      sTgt = K.clamp(v, 0, 100) / 100;
      if (stopped()) {
        sv = sTgt;
        foc = 1;
        vel = 0;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      if (!stopped()) {
        const s = sv;
        const n = trn;
        const f = foc;
        ret = null;
        readAuto();
        const dn = n - trn;
        ret = { s: s - sv, n: dn - Math.round(dn), f: f - foc, k: 0 };
      }
      apply();
    },
    isManual: () => {
      settle();
      return manual;
    },
    // 초점 단계에서는 화면이 머리를 따라간다
    followPoint: () => {
      settle();
      if (stage !== 2) return null;
      follow[0] = K.TRAVEL * sv;
      return follow;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      if (manual) {
        const step = Math.abs(d) * 0.45;
        const e = sTgt - sv;
        vel = Math.abs(e) <= 1e-9 ? 0 : Math.sign(e);
        sv = Math.abs(e) <= step ? sTgt : sv + Math.sign(e) * step;
        trn += K.SPIN * d;
        foc = Math.min(1, foc + Math.abs(d) * 1.5);
      } else if (ret !== null) {
        ret.k += Math.abs(d) / 1.6;
        if (ret.k >= 1) ret = null;
      }
      apply();
    },
    view: VIEW0,
    dispose(): void {
      label.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
