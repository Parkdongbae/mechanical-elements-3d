// 430 위타식 물레방아 전용 키트 — 상수·물통 다각형(bucketPoly430)·물 자르기(clipBelow430·area430)·
// 물통 물(waterPoly430)·바퀴(wheel430)·고정 설비(scenery430)·길 위 물방울(dots430)
// 설계표 docs/mm507-sheets/430.md 의 치수·해석 식 그대로.
import * as THREE from 'three';
import { extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { castIron, glass, glow, paint, wood } from '../../models/materials';
import { setMM } from './mm';

export const K430 = {
  W: [-0.10, 1.60] as V2, // 바퀴 중심(세계)
  RS: 0.76, // 물통 바닥 반지름(바닥 테 바깥)
  RM: 0.90, // 칸막이 꺾임 반지름
  RL: 1.03, // 칸막이 입술 반지름(물통 입구 원)
  LIP: 14, // 입술 꺾임 각(도, 바닥에서 반시계)
  NB: 12, // 물통(칸막이) 수
  RO: 1.05, // 바퀴 바깥 테 반지름
  A_WATER: 0.040, // 물통마다 물 넓이 몫
  OMEGA: -22.5, // 바퀴 각속도(도/초, 시계) — θ = OMEGA·t, 한 바퀴 16 초
  JET: { x0: 0.20, y0: 2.77, vx: 1.0, g: 9.8, tEnd: 0.252 }, // 떨어지는 물줄기 포물선(끝 = 물통 입구 57.6°)
  TAIL_Y: 0.40, // 아래 물 윗면
} as const;

const DEG = Math.PI / 180;
const STEP = 360 / K430.NB; // 물통 하나의 각(30°)

/** Shape를 z0~z1 깊이로 압출 */
export function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** paint() 재질에 투명도만 얹는다(물용) */
export function waterMat430(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = paint(color);
  m.transparent = true;
  m.opacity = opacity;
  return m;
}

export interface BucketPoly430 {
  pts: V2[]; // 물통 다각형(세계, 11 점)
  Lk: V2; // 칸막이 k 입술(세계)
  Lk1: V2; // 칸막이 k+1 입술(세계)
}

/** 물통 k 의 다각형(세계 점)과 입술 둘. theta = 바퀴 각(rad) */
export function bucketPoly430(theta: number, k: number): BucketPoly430 {
  const [wx, wy] = K430.W;
  const at = (r: number, aDeg: number): V2 => [wx + r * Math.cos(aDeg * DEG), wy + r * Math.sin(aDeg * DEG)];
  const a0 = theta / DEG + STEP * k; // 칸막이 k 바닥 각(세계, 도)
  const pts: V2[] = [at(K430.RS, a0)];
  for (let i = 1; i <= 5; i++) pts.push(at(K430.RS, a0 + 5 * i)); // 바닥 테 위 호
  pts.push(at(K430.RS, a0 + STEP), at(K430.RM, a0 + STEP), at(K430.RL, a0 + STEP + K430.LIP), at(K430.RL, a0 + K430.LIP), at(K430.RM, a0));
  return { pts, Lk: at(K430.RL, a0 + K430.LIP), Lk1: at(K430.RL, a0 + STEP + K430.LIP) };
}

/** 다각형을 수평선 y 로 자른다 — 아래(y ≤ y)만 남김(Sutherland–Hodgman, 한 직선) */
export function clipBelow430(pts: V2[], y: number): V2[] {
  const out: V2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    const pin = p[1] <= y;
    const qin = q[1] <= y;
    if (pin && qin) out.push(q);
    else if (pin || qin) {
      const s = (y - p[1]) / (q[1] - p[1]);
      const ix: V2 = [p[0] + (q[0] - p[0]) * s, y];
      if (pin) out.push(ix); // 아래→위: 교점만
      else out.push(ix, q); // 위→아래: 교점과 q
    }
  }
  return out;
}

/** 신발끈 공식 넓이 */
export function area430(pts: V2[]): number {
  let s = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

export interface Water430 {
  pts: V2[]; // 물 다각형(세계, 물통 다각형을 잘라 남긴 것)
  area: number; // 물 넓이 A_k
  spilling: boolean; // 넘침(쏟아짐) 여부
  Lk: V2; // 쏟아지는 입술(칸막이 k 입술)
}

/** 물통 k 에 담긴 물 — 설계표 해석 식(물 넣기 몫 g → cap → 이분법 수위) 그대로 */
export function waterPoly430(theta: number, k: number): Water430 {
  const bp = bucketPoly430(theta, k);
  const ph = ((theta / DEG + STEP * k + STEP / 2 + 180) % 360 + 360) % 360 - 180; // 가운데 각 φ_c(−180~180)
  const g = ph > 85 || ph < -100 ? 0 : ph >= 55 ? (85 - ph) / 30 : 1;
  const ylip = Math.min(bp.Lk[1], bp.Lk1[1]);
  const ymin = Math.min(...bp.pts.map((p) => p[1]));
  const cap = ylip <= ymin ? 0 : area430(clipBelow430(bp.pts, ylip));
  const want = K430.A_WATER * g;
  const area = Math.min(want, cap);
  const spilling = area > 1e-9 && cap < want - 1e-9;
  if (area <= 1e-9) return { pts: [], area: 0, spilling: false, Lk: bp.Lk };
  // 수위 y_w 이분법: 잘린 넓이가 A 가 되게(24 번)
  let lo = ymin;
  let hi = ylip;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (area430(clipBelow430(bp.pts, mid)) < area) lo = mid;
    else hi = mid;
  }
  return { pts: clipBelow430(bp.pts, (lo + hi) / 2), area, spilling, Lk: bp.Lk };
}

/** 바깥 고리(안 rIn ~ 바깥 rOut, z z0~z1) — lathe 관 단면을 Z축으로 눕힘 */
function zRing(rIn: number, rOut: number, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  const geo = lathe(tubeProfile(rIn, rOut, z0, z1, c), 96);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** 바퀴 그룹(굴대 통·살 12·바닥 테·뒤 옆판·앞 테·앞 투명판·칸막이 12·노란 표시). 위치 W, 회전은 모델이 */
export function wheel430(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  g.position.set(K430.W[0], K430.W[1], 0);

  // 굴대 통(축 구멍 0.061 ↔ 축 0.06)
  const hub = mesh(zRing(0.061, 0.14, -0.22, 0.22, 0.008), castIron());
  hub.name = 'hub';

  // 바퀴살 12(앞 6·뒤 6, 한 메시) — 반지름 방향 0.12~0.73, 양 끝이 통·바닥 테에 박힘
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    for (const zc of [0.15, -0.15]) {
      const b = new THREE.BoxGeometry(0.61, 0.06, 0.04);
      b.translate(0.425, 0, zc);
      b.rotateZ(60 * i * DEG);
      spokeGeos.push(b);
    }
  }
  const spokes = mesh(merge(spokeGeos), wood(0x9b6b3d));
  spokes.name = 'spokes';

  // 바닥 테(물통 바닥 고리)
  const sole = mesh(zRing(0.72, 0.76, -0.20, 0.20), wood(0x9b6b3d));
  sole.name = 'sole';

  // 뒤 옆판 · 앞 테 · 앞 투명판
  const backShroud = mesh(zRing(0.72, 1.05, -0.22, -0.20), wood(0x8a5e34));
  backShroud.name = 'backShroud';
  const frontRim = mesh(zRing(1.02, 1.05, 0.20, 0.22), wood(0x8a5e34));
  frontRim.name = 'frontRim';
  const frontShroud = mesh(zRing(0.76, 1.02, 0.20, 0.215, 0.003), glass(0xcfe8ff, 0.15));
  frontShroud.name = 'frontShroud';
  frontShroud.castShadow = false;

  // 물통 칸막이 12(한 메시) — 바닥 S→꺾임 M→입술 L, 스타디움 두 조각, z −0.20~0.20
  const boardGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < K430.NB; k++) {
    const a = STEP * k * DEG;
    const s: V2 = [K430.RS * Math.cos(a), K430.RS * Math.sin(a)];
    const m: V2 = [K430.RM * Math.cos(a), K430.RM * Math.sin(a)];
    const la = a + K430.LIP * DEG;
    const l: V2 = [K430.RL * Math.cos(la), K430.RL * Math.sin(la)];
    boardGeos.push(zExt(stadiumShape(s[0], s[1], m[0], m[1], 0.022), -0.20, 0.20));
    boardGeos.push(zExt(stadiumShape(m[0], m[1], l[0], l[1], 0.022), -0.20, 0.20));
  }
  const boards = mesh(merge(boardGeos), wood(0x6e4a2a));
  boards.name = 'boards';

  // 노란 표시(앞 테 로컬 각 90°, z 0.222) — 회전이 눈에 보이게
  const markGeo = new THREE.BoxGeometry(0.03, 0.08, 0.004);
  markGeo.translate(0, 1.035, 0.222);
  const mark = mesh(markGeo, paint(0xf2b619));
  mark.name = 'wheelMark';

  g.add(hub, spokes, sole, backShroud, frontRim, frontShroud, boards, mark);
  return g;
}

/** 고정 설비: 돌 벽·아래 물길(바닥·물)·홈통(바닥 판+뒷벽)·홈통 물·쏟아짐 물막·떨어지는 물줄기 */
export function scenery430(): THREE.Group {
  const g = new THREE.Group();

  // 돌 벽(바퀴 구덩이) — 안쪽 호 r1.10 150°→265°, 왼쪽 위 (−1.95~−1.35, 2.86) 가 홈통 받침
  const wallPts: V2[] = [];
  for (let a = 150; a <= 265; a += 5) wallPts.push([K430.W[0] + 1.10 * Math.cos(a * DEG), K430.W[1] + 1.10 * Math.sin(a * DEG)]);
  wallPts.push([-0.1959, 0.18], [-1.95, 0.18], [-1.95, 2.86], [-1.35, 2.86], [-1.35, 2.15]);
  const masonry = mesh(zExt(shapeFrom(wallPts), -0.25, 0.25), paint(0x9a8f80));
  masonry.name = 'masonry';

  // 아래 물길 바닥 + 아래 물(바퀴 맨 아래 0.55 와 0.15 떨어짐)
  const tailFloor = mesh(boxGeo(-0.196, 1.95, 0.18, 0.26, -0.25, 0.25), paint(0x8a7f70));
  tailFloor.name = 'tailFloor';
  const tailWater = mesh(boxGeo(-0.19, 1.95, 0.26, K430.TAIL_Y, -0.24, 0.24), waterMat430(0x2f7fd8, 0.6));
  tailWater.name = 'tailWater';
  tailWater.castShadow = false;

  // 홈통(바닥 판 + 뒷벽, 앞벽 없음 — 물이 보이게). 오른쪽으로 4.3° 내려감
  const flume = mesh(
    merge([
      zExt(shapeFrom([[-1.95, 2.86], [0.20, 2.70], [0.20, 2.74], [-1.95, 2.90]]), -0.25, 0.25),
      zExt(shapeFrom([[-1.95, 2.90], [0.20, 2.74], [0.20, 2.88], [-1.95, 3.04]]), -0.25, -0.21),
    ]),
    wood(0x8a6a44)
  );
  flume.name = 'flume';

  // 홈통 물(흐름 표시 덧그림)
  const flumeWater = mesh(zExt(shapeFrom([[-1.93, 2.90], [0.20, 2.74], [0.20, 2.80], [-1.93, 2.96]]), -0.20, 0.20), waterMat430(0x2f7fd8, 0.85));
  flumeWater.name = 'flumeWater';
  flumeWater.castShadow = false;
  setMM(flumeWater, { kind: 'arrow' }); // 흐름 표시용

  // 쏟아지는 물막(바퀴 바깥 원 오른쪽 아래에서 아래 물까지, 고정)
  const spillSheet = mesh(
    zExt(shapeFrom([[0.48, 0.7247], [0.60, 0.8174], [0.70, 0.9199], [0.80, 1.0592], [0.90, 1.2798], [0.95, 1.60], [0.95, 0.40], [0.48, 0.40]]), -0.002, 0.002),
    waterMat430(0x3a8ee6, 0.25)
  );
  spillSheet.name = 'spillSheet';
  spillSheet.castShadow = false;

  // 떨어지는 물줄기 — 홈통 끝 입술에서 포물선으로, 끝이 물통 입구 원(바퀴 각 57.6°) 위
  const jetPts: V2[] = [[0.20, 2.78], [0.25, 2.7677], [0.30, 2.731], [0.35, 2.6697], [0.40, 2.584], [0.452, 2.4688]];
  const jetCurve = new THREE.CatmullRomCurve3(jetPts.map((p) => new THREE.Vector3(p[0], p[1], 0)));
  const jet = mesh(new THREE.TubeGeometry(jetCurve, 13, 0.035, 12), waterMat430(0x3a8ee6, 0.6));
  jet.name = 'jet';
  jet.castShadow = false;

  g.add(masonry, tailFloor, tailWater, flume, flumeWater, spillSheet, jet);
  return g;
}

export type DotPath430 = (t: number, j: number) => V2 | null;

/** 길 위 물방울 묶음 — path(t, j) 가 점(null = 숨김)을 돌려주고 place(t) 로 매 프레임 옮긴다 */
export function dots430(
  path: DotPath430,
  count: number,
  color: number,
  r = 0.03
): { group: THREE.Group; place(t: number): void } {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, 10, 8);
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = mesh(geo, glow(color, 0.6));
    d.castShadow = false;
    d.visible = false;
    d.name = `dot${j}`;
    group.add(d);
    dots.push(d);
  }
  setMM(group, { kind: 'arrow' }); // 흐름 표시용 덧그림
  return {
    group,
    place(t: number): void {
      for (let j = 0; j < count; j++) {
        const p = path(t, j);
        const d = dots[j]!;
        if (p === null) {
          d.visible = false;
          continue;
        }
        d.position.set(p[0], p[1], 0);
        d.visible = true;
      }
    },
  };
}
