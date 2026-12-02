// 029 눌러 넣고 눌러 빼는 카드 칸 — 밀대의 하트 모양 홈을 레버 끝의 핀이 한쪽으로만 돈다. 홈 바닥의 턱(계단)이 되돌아감을 막는다.
// 한 번 눌렀다 놓으면 핀이 오목한 벽에 걸리고, 다시 눌렀다 놓으면 용수철이 카드를 밀어낸다.
// 설계표 docs/modern100-sheets/029.md · 식·표는 kit/k029.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 10 초).
// 순서는 늘 Q(핀이 길 위에서 간 거리) → (u, w) → 밀대 s·레버 ψ → 핀의 깊이 tip. 홈은 길 G, 핀은 길 P(세 점만 0.010 다름).
// 하트 홈·핀·턱은 크게 키운 확대 모형이다. 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k029';
import { arrowGeo } from '../kit/k007';
import { boxGeo, boxMesh, cylGeo, named, rboxMesh } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe02f2f;
const CUT = 0xf2c79b;
const X0 = 0.5; // 밀대 좌표 u → 세계 x
const Z0 = 0.55; // 밀대 좌표 w → 세계 z

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const g = arrowGeo(len);
  g.rotateZ(-Math.PI / 2);
  const m = mesh(g, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 8;
  grp.add(m);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형(부모 메시의 로컬 좌표 안) */
function anchorTri(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const ag = new THREE.BufferGeometry();
  ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0, 0.002], 3));
  const a = markAnchor(named(new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ visible: false })), name), [0, 0, 0]);
  a.castShadow = false;
  a.receiveShadow = false;
  a.position.set(x, y, z);
  parent.add(a);
  return a;
}

/** 바닥 조각을 만드는 도우미: 닫힌 면마다 바깥 방향을 맞춰 정점(과 색)을 쌓는다 */
class Builder {
  pos: number[] = [];
  col: number[] = [];
  constructor(private withColor: boolean) {}
  /** 사각형(네 점, 각 점의 색), 바깥 방향 out */
  quad(p: number[][], c: number[][], out: number[]): void {
    const nx = (p[1]![1]! - p[0]![1]!) * (p[2]![2]! - p[0]![2]!) - (p[1]![2]! - p[0]![2]!) * (p[2]![1]! - p[0]![1]!);
    const ny = (p[1]![2]! - p[0]![2]!) * (p[2]![0]! - p[0]![0]!) - (p[1]![0]! - p[0]![0]!) * (p[2]![2]! - p[0]![2]!);
    const nz = (p[1]![0]! - p[0]![0]!) * (p[2]![1]! - p[0]![1]!) - (p[1]![1]! - p[0]![1]!) * (p[2]![0]! - p[0]![0]!);
    const flip = nx * out[0]! + ny * out[1]! + nz * out[2]! < 0;
    const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of order) {
      this.pos.push(p[i]![0]!, p[i]![1]!, p[i]![2]!);
      if (this.withColor) this.col.push(c[i]![0]!, c[i]![1]!, c[i]![2]!);
    }
  }
  tri(p: number[][], c: number[][], out: number[]): void {
    this.quad([p[0]!, p[1]!, p[2]!, p[2]!], [c[0]!, c[1]!, c[2]!, c[2]!], out);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    if (this.withColor) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

const colorRGB = (hex: number): number[] => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/** 높이 → 색(가장 가까운 단계) */
function floorColor(h: number): number[] {
  let best = K.FLOOR_COLORS[0]!;
  for (const f of K.FLOOR_COLORS) if (Math.abs(f[0] - h) < Math.abs(best[0] - h)) best = f;
  return colorRGB(best[1]);
}
const HW = 0.067; // 바닥 조각의 반너비(홈 반너비보다 벽 속으로 0.002)
const YB = 0.438; // 바닥 조각의 아래(밀대 몸통 윗면 0.44 보다 0.002 아래)

/** 한 조각(G 의 구간 위, q0 ~ q1, 높이 h0 → h1)을 Builder 에 더한다 */
function addPiece(b: Builder, pc: K.Piece, red: boolean): void {
  const g = K.GS[pc.seg]!;
  const at = (q: number, lat: number, y: number): number[] => [X0 + g.x0 + g.dx * q - g.dy * lat, y, Z0 + g.y0 + g.dy * q + g.dx * lat];
  const t0 = 0.44 + pc.h0;
  const t1 = 0.44 + pc.h1;
  const cR = colorRGB(RED);
  const c0 = red ? cR : floorColor(pc.h0);
  const c1 = red ? cR : floorColor(pc.h1);
  const s0 = at(pc.q0, -HW, t0);
  const s1 = at(pc.q0, HW, t0);
  const e0 = at(pc.q1, -HW, t1);
  const e1 = at(pc.q1, HW, t1);
  const s0b = at(pc.q0, -HW, YB);
  const s1b = at(pc.q0, HW, YB);
  const e0b = at(pc.q1, -HW, YB);
  const e1b = at(pc.q1, HW, YB);
  b.quad([s0, s1, e1, e0], [c0, c0, c1, c1], [0, 1, 0]);
  b.quad([s0b, e0b, e0, s0], [c0, c1, c1, c0], [g.dy, 0, -g.dx]); // 안쪽(−n) 옆면
  b.quad([s1b, e1b, e1, s1], [c0, c1, c1, c0], [-g.dy, 0, g.dx]); // 바깥(+n) 옆면
  b.quad([s0b, s1b, s1, s0], [c0, c0, c0, c0], [-g.dx, 0, -g.dy]); // 시작 끝면
  b.quad([e0b, e1b, e1, e0], [c1, c1, c1, c1], [g.dx, 0, g.dy]); // 끝 끝면
}

/** 꼭짓점 반원판: 들어오는 구간의 끝선 앞쪽 반원, 높이 h */
function addHalfDisc(b: Builder, vi: number, h: number): void {
  const v = K.G[vi]!;
  const gi = K.GS[(vi + K.NV - 1) % K.NV]!;
  const th0 = Math.atan2(gi.dy, gi.dx);
  const n = 16;
  const col = floorColor(h);
  const top = 0.44 + h;
  const cx = X0 + v[0];
  const cz = Z0 + v[1];
  let prev: number[] | null = null;
  const ring: number[][] = [];
  for (let k = 0; k <= n; k++) {
    const a = th0 - Math.PI / 2 + (Math.PI * k) / n;
    ring.push([cx + HW * Math.cos(a), cz + HW * Math.sin(a)]);
  }
  for (const r of ring) {
    if (prev) {
      const pa = [prev[0]!, top, prev[1]!];
      const pb = [r[0]!, top, r[1]!];
      const mx = (prev[0]! + r[0]!) / 2 - cx;
      const mz = (prev[1]! + r[1]!) / 2 - cz;
      b.tri([[cx, top, cz], pa, pb], [col, col, col], [0, 1, 0]);
      b.quad([[prev[0]!, YB, prev[1]!], [r[0]!, YB, r[1]!], pb, pa], [col, col, col, col], [mx, 0, mz]);
    }
    prev = r;
  }
  const f = ring[0]!;
  const l = ring[n]!;
  b.quad([[f[0]!, YB, f[1]!], [l[0]!, YB, l[1]!], [l[0]!, top, l[1]!], [f[0]!, top, f[1]!]], [col, col, col, col], [-gi.dx, 0, -gi.dy]);
}

/** 윗판에 새기는 납작한 화살표(위에서 본 모양): 가운데 (u, w), 방향 (du, dw), 길이 0.20, 너비 0.07 */
function flatArrow(cu: number, cw: number, du: number, dw: number): THREE.BufferGeometry {
  const L = 0.2;
  const pts: V2[] = [
    [-L / 2, -0.015],
    [0.03, -0.015],
    [0.03, -0.035],
    [L / 2, 0],
    [0.03, 0.035],
    [0.03, 0.015],
    [-L / 2, 0.015]
  ];
  const g = extrude(shapeFrom(pts), 0.004, 0, 2);
  g.rotateX(Math.PI / 2); // 모양의 y → 세계 z
  g.rotateY(-Math.atan2(dw, du));
  g.translate(X0 + cu, 0.742, Z0 + cw);
  return g;
}

export default function buildD029(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  // ───────────── 재질 ─────────────
  const matBody = plastic(0x7f9cae);
  const matCase = paint(0x4f7f97);
  const matSteel = paint(0x8995a1);
  const matSlider = plastic(0x1f4f7a);
  const matTop = plastic(0xe4e9ed);
  const matIsland = paint(0xf29bb0);
  const matStep = paint(RED);
  const matOrange = paint(ORANGE);
  const matCard = paint(0x34506e);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matLeaf = paint(BLUE);
  const matFloor = plastic(0xffffff);
  matFloor.vertexColors = true;

  // ───────────── 늘 보이는 본체 ─────────────
  const frame = new THREE.Group();
  frame.name = 'frame';
  g.add(frame);
  frame.add(named(mesh(boxGeo(-1.05, 2.05, 0.178, 0.26, -1.5, 1.5), matBody), 'basePlate'));
  frame.add(named(mesh(merge([boxGeo(-1.0, 1.97, 0.258, 0.3, -0.02, 0.02), boxGeo(-1.0, 1.97, 0.258, 0.3, 1.03, 1.06)]), matBody), 'guideRails'));
  frame.add(
    named(
      mesh(
        merge([
          boxGeo(-1.05, 2.05, 0.258, 0.5, -1.5, -1.42),
          boxGeo(-1.05, 2.05, 0.258, 0.5, 1.42, 1.5),
          boxGeo(1.97, 2.05, 0.258, 0.5, -1.42, 1.42),
          boxGeo(-1.05, -0.97, 0.258, 0.5, -0.02, 1.42)
        ]),
        matBody
      ),
      'lowWalls'
    )
  );
  frame.add(named(mesh(boxGeo(-1.05, -0.97, 0.44, 0.5, -1.42, -0.02), matBody), 'slotTop'));
  frame.add(named(mesh(boxGeo(-0.8, -0.72, 0.258, 0.5, 1.1, 1.34), matBody), 'slideStop'));
  frame.add(named(mesh(cylGeo('x', 0.05, 0.46, 1.98, 0.42, 1.21, 24), matSteel), 'springRod'));
  {
    const tube = named(mesh(lathe(tubeProfile(0.042, 0.08, 0.258, 0.7), 40), matSteel), 'pivotTube');
    tube.position.set(K.PIVOT_X, 0, K.PIVOT_Z);
    frame.add(tube);
  }
  frame.add(named(mesh(merge([boxGeo(1.95, 2.05, 0.258, 1.22, 0.3, 0.8), boxGeo(1.88, 1.96, 1.1, 1.22, 0.3, 0.8)]), matSteel), 'leafBracket'));

  // ───────────── 0단계: 덮개 ─────────────
  const look = new THREE.Group();
  look.name = 'look';
  g.add(look);
  look.add(
    named(
      mesh(
        merge([
          boxGeo(-1.05, 2.05, 0.5, 1.3, 1.42, 1.5),
          boxGeo(-1.05, 2.05, 0.5, 1.3, -1.5, -1.42),
          boxGeo(1.97, 2.05, 0.5, 1.3, -1.42, 0.28),
          boxGeo(1.97, 2.05, 0.5, 1.3, 0.82, 1.42),
          boxGeo(-1.05, -0.97, 0.5, 1.3, -1.42, 1.42)
        ]),
        matCase
      ),
      'caseUpper'
    )
  );
  look.add(named(mesh(boxGeo(-1.05, 2.05, 1.3, 1.36, -1.5, 1.5), matCase), 'roof'));

  // ───────────── 1·2단계: 잘린 면, 속 부품 ─────────────
  const inside = new THREE.Group();
  inside.name = 'inside';
  g.add(inside);
  {
    const cap = named(
      mesh(
        merge([
          boxGeo(-1.05, 2.05, 0.5, 0.504, -1.5, -1.42),
          boxGeo(-1.05, 2.05, 0.5, 0.504, 1.42, 1.5),
          boxGeo(1.97, 2.05, 0.5, 0.504, -1.42, 0.3),
          boxGeo(1.97, 2.05, 0.5, 0.504, 0.8, 1.42),
          boxGeo(-1.05, -0.97, 0.5, 0.504, -0.02, 1.42),
          boxGeo(-1.05, -0.97, 0.5, 0.504, -1.42, -0.02)
        ]),
        matCut
      ),
      'cutCaps'
    );
    cap.castShadow = false;
    inside.add(cap);
  }

  // ───────────── 카드 ─────────────
  const card = new THREE.Group();
  card.name = 'card';
  g.add(card);
  {
    const body = rboxMesh(-2.15, -0.25, 0.262, 0.4, -1.4, -0.05, 0.05, matCard, 'cardBody');
    body.add(named(mesh(boxGeo(-1.95, -0.85, 0.4, 0.404, -1.2, -0.25), paint(0xdfe8ee)), 'cardSticker'));
    card.add(body);
  }

  // ───────────── 밀대 ─────────────
  const slider = new THREE.Group();
  slider.name = 'slider';
  inside.add(slider);
  slider.add(boxMesh(-0.72, 0.7, 0.262, 0.44, 0.03, 1.02, matSlider, 'sliderBody'));
  const outerWall = K.offsetLoop(K.G, K.RG);
  const islandLoop = K.offsetLoop(K.G, -K.RG);
  {
    // 윗판: 네모에서 바깥 벽 선을 구멍으로 뺀다. extrude 는 가운데 기준이라 0.30 두께가 y 0.44 ~ 0.74 가 된다
    const sh = new THREE.Shape();
    sh.moveTo(-1.22, -0.52);
    sh.lineTo(0.2, -0.52);
    sh.lineTo(0.2, 0.47);
    sh.lineTo(-1.22, 0.47);
    sh.closePath();
    sh.holes.push(pathFrom(outerWall));
    const geo = extrude(sh, 0.3);
    geo.rotateX(Math.PI / 2);
    geo.translate(X0, 0.59, Z0);
    slider.add(named(mesh(geo, matTop), 'sliderTop'));
  }
  const island = (() => {
    const geo = extrude(shapeFrom(islandLoop), 0.3);
    geo.rotateX(Math.PI / 2);
    geo.translate(X0, 0.59, Z0);
    return named(mesh(geo, matIsland), 'heartIsland');
  })();
  slider.add(island);
  // 높이가 0 보다 큰 바닥(파란 조각과 반원판), 턱 바로 앞의 빨간 조각 넷
  const pieces = K.buildPieces();
  const stripB = new Builder(true);
  for (const pc of pieces) if (pc.mark === 0) addPiece(stripB, pc, false);
  for (const [vi, h] of K.DISCS) addHalfDisc(stripB, vi, h);
  const floorStrips = named(mesh(stripB.geometry(), matFloor), 'floorStrips');
  floorStrips.castShadow = false;
  slider.add(floorStrips);
  for (const pc of pieces) {
    if (pc.mark === 0) continue;
    const b = new Builder(false);
    addPiece(b, pc, true);
    const m = named(mesh(b.geometry(), matStep), `stepMark${pc.mark}`);
    m.castShadow = false;
    slider.add(m);
  }
  slider.add(boxMesh(-0.25, -0.1, 0.31, 0.5, -1.2, 0.04, matTop, 'pushArm'));
  slider.add(boxMesh(-0.72, -0.6, 0.31, 0.6, 1.0, 1.36, matTop, 'springLug'));
  {
    const marks = named(
      mesh(merge([flatArrow(-0.3, -0.37, -0.52, -0.3), flatArrow(-0.5, 0.4, 0.46, 0.06)]), paint(0x27425c)),
      'pathMarks'
    );
    marks.castShadow = false;
    setMM(marks, { kind: 'arrow' });
    slider.add(marks);
  }
  // 2단계 이름표 앵커: 보이는 면 위의 보이지 않는 작은 삼각형
  {
    // 홈 바닥의 점. 위에서 비스듬히 보면 가까운 벽(섬 또는 바깥 벽)이 홈 바닥의 가까운 쪽을 가리므로, 홈 가운데에서 w 가 작은 쪽(먼 쪽)으로 0.03 옮긴다
    const floorAnchor = (name: string, seg: number): void => {
      const gs = K.GS[seg]!;
      const q = gs.len / 2;
      const u = gs.x0 + gs.dx * q;
      const w = gs.y0 + gs.dy * q - 0.03;
      const qq = (u - gs.x0) * gs.dx + (w - gs.y0) * gs.dy;
      anchorTri(name, floorStrips, X0 + u, 0.441 + K.stepH(seg, qq), Z0 + w);
    };
    floorAnchor('wayIn', 0);
    floorAnchor('wayOut', 6);
    // 오목한 자리: 섬의 오목한 벽 윗모서리(핀이 C′ 에서 닿는 곳)
    const c = K.P[4]!;
    let best = islandLoop[0]!;
    for (const p of islandLoop) if (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(best[0] - c[0], best[1] - c[1])) best = p;
    anchorTri('notchSpot', island, X0 + best[0] + 0.003, 0.741, Z0 + best[1]);
  }

  // ───────────── 레버와 핀 ─────────────
  const lever = new THREE.Group();
  lever.name = 'lever';
  lever.position.set(K.PIVOT_X, K.leverY(0), K.PIVOT_Z);
  inside.add(lever);
  {
    const ball = (x: number): THREE.BufferGeometry => {
      const s = new THREE.SphereGeometry(0.035, 16, 10);
      s.translate(x, 0, 0);
      return s;
    };
    lever.add(
      named(
        mesh(merge([cylGeo('x', 0.035, -1.35, 0, 0, 0, 16), ball(-1.35), ball(0), cylGeo('y', 0.035, -0.5, 0, 0, 0, 16)]), matOrange),
        'leverWire'
      )
    );
    const pin = new THREE.SphereGeometry(0.055, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    pin.translate(-1.35, -0.305, 0);
    lever.add(named(mesh(merge([cylGeo('y', 0.055, -0.305, 0.035, -1.35, 0, 24), pin]), matOrange), 'followPin'));
  }

  // ───────────── 누름 판 용수철 ─────────────
  const leaf = new THREE.Group();
  leaf.name = 'pressLeaf';
  inside.add(leaf);
  const leafGeo = new THREE.BoxGeometry(1, 0.02, 0.34, 40, 1, 1);
  const leafBase = new Float32Array((leafGeo.getAttribute('position') as THREE.BufferAttribute).array);
  const leafPlate = named(mesh(leafGeo, matLeaf), 'leafPlate');
  leafPlate.frustumCulled = false;
  leaf.add(leafPlate);
  const leafTip = named(mesh(cylGeo('z', 0.03, 0.38, 0.72, 0, 0, 20), matLeaf), 'leafTip');
  leaf.add(leafTip);
  const lx: number[] = new Array(K.LEAF_N + 1).fill(0);
  const ly: number[] = new Array(K.LEAF_N + 1).fill(0);
  let leafLast = Number.NaN;
  let leafTh = 0;
  const updateLeaf = (tip: number): void => {
    if (tip === leafLast) return;
    leafLast = tip;
    leafTh = K.leafTheta(tip);
    K.leafPoints(leafTh, lx, ly);
    const pa = leafGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const bx = leafBase[3 * i]!;
      const by = leafBase[3 * i + 1]!;
      const bz = leafBase[3 * i + 2]!;
      const k = Math.round((bx + 0.5) * K.LEAF_N);
      const a = K.leafAngle(k / K.LEAF_N, leafTh);
      const sg = by > 0 ? 1 : -1;
      pa.setXYZ(i, lx[k]! - sg * 0.01 * Math.sin(a), ly[k]! + sg * 0.01 * Math.cos(a), K.PIVOT_Z + bz);
    }
    pa.needsUpdate = true;
    leafGeo.computeVertexNormals();
    leafGeo.computeBoundingSphere();
    leafTip.position.set(lx[K.LEAF_N]!, ly[K.LEAF_N]!, 0);
  };

  // ───────────── 되밀림 용수철 ─────────────
  const eject = coilSpring('ejectSpring', 12, 0.11, 0.02, GREEN);
  eject.group.position.set(1.97, 0.42, 1.21);
  eject.group.rotation.y = Math.PI;
  inside.add(eject.group);

  // ───────────── 화살표 ─────────────
  const arrows: THREE.Group[] = [];
  const mk = (len: number, color: number, name: string): THREE.Group => {
    const a = makeArrow(len, color, name);
    g.add(a);
    arrows.push(a);
    return a;
  };
  const pushArrow = mk(0.4, PURPLE, 'pushArrow');
  const pushArrow2 = mk(0.3, PURPLE, 'pushArrow2');
  const springArrow = mk(0.3, GREEN, 'springArrow');
  const leafArrow = mk(0.22, BLUE, 'leafArrow');
  springArrow.rotation.z = Math.PI; // −x
  leafArrow.rotation.z = -Math.PI / 2; // 아래

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    /** 밀대(카드)가 들어간 양 s 에 따라 x 가 움직이는 비율 */
    ds?: number;
    target: string;
    scale: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '메모리 카드', pos: [-1.9, 0.75, 0.45], ds: 0.6, target: 'cardBody', scale: 0.75 },
    { stage: 0, text: '카드 넣는 구멍', pos: [-1.25, 1.5, -1.2], target: 'slotTop', scale: 0.75 },
    { stage: 0, text: '카드 칸 덮개', pos: [0.75, 1.75, 0.2], target: 'roof', scale: 0.75 },
    { stage: 1, text: '메모리 카드', pos: [-1.55, 0.62, -1.15], ds: 0.5, target: 'cardBody', scale: 0.7 },
    { stage: 1, text: '밀대의 팔', pos: [0.35, 0.72, -1.05], ds: 1, target: 'pushArm', scale: 0.7 },
    { stage: 1, text: '밀대', pos: [-1.0, 1.0, 0.62], ds: 0.9, target: 'sliderTop', scale: 0.7 },
    { stage: 1, text: '되밀림 용수철', pos: [1.25, 0.75, 1.78], target: 'ejectSpringEnd', scale: 0.7 },
    { stage: 1, text: '하트 모양 홈', pos: [-0.3, 1.0, -0.4], ds: 0.9, target: 'heartIsland', scale: 0.7 },
    { stage: 1, text: '따라가는 핀', pos: [0.35, 1.25, 1.4], target: 'followPin', scale: 0.7 },
    { stage: 1, text: '누름 판 용수철', pos: [1.45, 1.75, 0.75], target: 'leafTip', scale: 0.7 },
    { stage: 2, text: '들어가는 길', pos: [0.2, 0.8, 0.08], ds: 1, target: 'wayIn', scale: 0.36 },
    { stage: 2, text: '나오는 길', pos: [0.15, 0.8, 1.02], ds: 1, target: 'wayOut', scale: 0.36 },
    { stage: 2, text: '오목한 자리', pos: [-0.95, 0.8, 0.55], ds: 1, target: 'notchSpot', scale: 0.36 },
    { stage: 2, text: '빨간 턱', pos: [-0.66, 0.8, 0.16], ds: 1, target: 'stepMark1', scale: 0.36 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps = TAGS.map((t) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${t.stage}_${t.text}`;
    w.scale.setScalar(t.scale);
    w.add(leaderTo(tag(t.text, v3(0, 0, 0)), t.target));
    w.position.set(...t.pos);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  const followPt: [number, number, number] = [0, 0, 0];

  // ───────────── 조작: 카드를 손으로 밀어 넣은 깊이 h ─────────────
  // 자동 움직임과 같은 길 P 위의 거리 Q 하나로 핀을 정한다(Q → (u, w) → s·ψ → tip 순서도 그대로).
  //  · 손이 s 를 h 까지 밀면 핀은 길을 따라 s = h 인 곳으로 간다. 막다른 곳(B·D 의 모퉁이)에서는 더 못 간다.
  //  · h 가 s 보다 낮으면 되밀림 용수철이 s 를 줄이는 쪽으로 핀을 민다(시각 tm 만의 식). 손이 받치는 곳(s = h)에서 멈춘다.
  //  · 핀은 앞으로는 얼마든지 가고, 뒤로는 마지막으로 내려선 턱의 벽까지만 간다. 오목한 자리 C 에서는 어느 쪽으로 가도 s 가 늘어 걸린다.
  const SPRING_V = 0.8; // 용수철이 핀을 미는 빠르기(길 위, 단위/초)
  const SPRING_T = 0.25; // 출발할 때 빨라지는 시간(초)
  let manual = false;
  const M = { Q: 0, h: 0, t0: 0 };
  let rest: K.Rest = { Q: 0, moving: false, dir: 0 };
  const uw: [number, number] = [0, 0];
  const springDist = (tau: number): number => SPRING_V * (tau + SPRING_T * (Math.exp(-tau / SPRING_T) - 1));
  const settle = (): K.Rest => {
    if (K.sAtQ(M.Q) <= M.h + 1e-9) return { Q: M.Q, moving: false, dir: 0 };
    return K.relax(M.Q, M.h, springDist(Math.max(0, tm - M.t0)));
  };
  const manualState = (): void => {
    rest = settle();
    if (!rest.moving) {
      M.Q = rest.Q;
      M.t0 = tm;
    }
    K.pinAt(rest.Q, uw);
    D.p = 0;
    D.Q = rest.Q;
    D.u = uw[0];
    D.w = uw[1];
    D.s = K.sOf(uw[0], uw[1]);
    D.psi = K.psiOf(uw[1]);
    D.tip = K.tipOf(rest.Q);
    const on = M.h > 0.002 && M.h >= D.s - 1e-6;
    D.hand = on;
    D.spring = !on && D.s > 0.002;
    D.phase = 0;
    let n = 0;
    for (const q of K.STEP_Q) if (rest.Q > q) n++;
    D.steps = n;
  };
  const startManual = (): void => {
    if (manual) return;
    K.drive(tm, D);
    M.Q = D.Q >= K.L - 1e-9 ? 0 : D.Q;
    M.h = 0;
    M.t0 = tm;
    manual = true;
  };
  const manualText = (): string => {
    const Q = D.Q;
    if (rest.moving) {
      if (rest.dir < 0) return '손을 떼어 카드가 되돌아가는 중';
      return Q < K.QC ? '손을 놓아 조금 되밀려 나옴' : '용수철이 카드를 밀어냄';
    }
    if (D.hand) {
      if (Math.abs(Q - K.QB) < 1e-6) return '끝까지 누름';
      if (Math.abs(Q - K.QD) < 1e-6) return '다시 끝까지 누름';
      return '손이 카드를 미는 중';
    }
    if (Q <= 1e-6) return '카드가 나와 있음';
    if (Math.abs(Q - K.QC) < 1e-6) return '오목한 자리에 걸림';
    if (Q - K.lowQ(Q) <= 1e-6) return '핀이 턱에 막혀 되돌아가지 못함';
    return '멈춤';
  };

  const apply = (): void => {
    if (manual) manualState();
    else K.drive(tm, D);
    const s = D.s;
    card.position.x = s;
    slider.position.x = s;
    lever.position.y = K.leverY(D.tip);
    lever.rotation.y = D.psi;
    updateLeaf(D.tip);
    eject.set(2.57 - s);
    followPt[0] = s;

    // 화살표
    pushArrow.visible = stage <= 1 && D.hand;
    pushArrow.position.set(-2.15 + s, 0.46, -0.72);
    pushArrow2.visible = stage === 2 && D.hand;
    pushArrow2.position.set(-0.7 + s, 0.79, 0.97);
    springArrow.visible = stage >= 1 && D.spring;
    springArrow.position.set(-0.6 + s, 0.7, 1.21);
    leafArrow.visible = stage === 1;
    leafArrow.position.set(lx[K.LEAF_N]!, ly[K.LEAF_N]! + 0.03, 0.6);

    // 움직이는 부품을 따라가는 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      if (t.ds !== undefined) tagWraps[i]!.position.x = t.pos[0] + t.ds * s;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    look.visible = stage === 0;
    inside.visible = stage >= 1;
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: manual ? manualText() : K.PHASE_TEXT[D.phase]! });
    if (manual) {
      out.push({ label: '핀이 있는 길', value: K.wayOf(D.Q) });
      out.push({ label: '손으로 민 깊이', value: `${Math.round((M.h / K.S_PUSH) * 100)}%` });
    }
    out.push({ label: '핀이 내려선 턱', value: `4개 중 ${D.steps}개` });
    out.push({ label: '되밀림 용수철', value: `${Math.round((D.s / K.S_FULL) * 100)}% 눌림` });
    const principle =
      stage === 2
        ? '판 용수철이 핀을 바닥에 눌러요. 핀이 턱을 내려서면 턱이 벽처럼 막아서 되돌아가지 못해요.'
        : '손이 밀대를 밀면 홈의 비스듬한 벽이 핀을 옆으로 밀어요. 핀이 하트의 오목한 벽을 막으면 용수철이 밀대를 밀어낼 수 없어요.';
    out.push({ label: '원리', value: principle });
    out.push({ label: '메모', value: '홈과 핀, 턱을 크게 그리고 천천히 움직이게 했어요. 턱의 수와 모양은 제품마다 달라요.' });
    out.push({ label: '메모', value: '홈이 본체에 있고 핀이 밀대에 달린 제품도 있어요. 카드의 전기 접점과 카드를 잡는 발톱은 뺐어요.' });
    out.push({ label: '메모', value: '핀의 레버는 높이만 바뀌게 단순하게 그렸어요. 실제 철사는 조금 기울거나 휘어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '카드를 한 번 눌렀다 놓으면 안에 머물고, 다시 눌렀다 놓으면 튀어나와요.', view: { pos: [-4.1, 4.3, 4.2], target: [-0.2, 0.5, -0.2] } },
      { id: 'inside', label: '속 보기', hint: '주황 핀은 제자리에서 조금만 흔들려요. 카드가 미는 밀대와 초록 용수철을 보세요.', view: { pos: [-0.05, 5.15, 3.15], target: [-0.05, 0.35, 0.05] } },
      { id: 'heart', label: '하트 홈과 턱', hint: '화면이 밀대를 따라가요. 핀이 빨간 턱을 내려선 뒤 되돌아가는지 보세요.', view: { pos: [-0.12, 2.79, 0.91], target: [-0.12, 0.62, 0.53] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름 깊이', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '반쯤 밀기', values: { press: 50 } },
      { label: '끝까지 밀기', values: { press: 100 } },
      { label: '손 떼기', values: { press: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      startManual();
      M.Q = settle().Q;
      M.t0 = tm;
      const h = (Math.max(0, Math.min(100, v)) / 100) * K.S_PUSH;
      M.h = h;
      if (h > K.sAtQ(M.Q) + 1e-9) M.Q = K.pushTo(M.Q, h);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      const Q = settle().Q;
      manual = false;
      tm = K.pOfQ(Q);
      apply();
    },
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      return stage === 2 ? followPt : null;
    },
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [-4.1, 4.3, 4.2], target: [-0.2, 0.5, -0.2] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
