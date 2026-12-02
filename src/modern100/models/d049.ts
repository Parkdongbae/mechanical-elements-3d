// 049 제트 엔진 — 두 축 터보팬: 안쪽 축(앞 큰 날개 + 저압 압축 + 맨 뒤 저압 날개)과 속이 빈 바깥 축(고압 압축 세 줄 + 고압 뒤 날개)이 겹쳐 서로 다른 빠르기로 돈다.
// 설계표 docs/modern100-sheets/049.md · 식과 표는 kit/k049.ts. 움직임은 모두 시각 t 만의 닫힌 식(점은 0.5초마다 같은 자리, 안쪽 축 8초에 1바퀴, 바깥 축 8초에 2바퀴).
// 좌표: 엔진 축 = +x, 공기는 −x → +x. 점·날개의 자리 (x, CY + r cosθ, r sinθ). rotation.x 가 커지는 방향 = θ 가 커지는 방향. 어느 부품도 거울로 뒤집지 않는다.
// 크기: 앞 날개 지름 2.32 를 실제 2.3 m 로 보면 1단위가 약 1 m(정해진 엔진의 치수는 아니다). 실제보다 아주 느리게 돌린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { creased, lathe, merge, mesh, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoYZX } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k049';

const DEG = K.DEG;
const PI = Math.PI;
const CY = K.CY;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const CAP_T = 0.003;

const dbl = <M extends THREE.Material>(m: M): M => {
  m.side = THREE.DoubleSide;
  return m;
};
const mat = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshPhysicalMaterial => dbl(paint(c, { roughness: o.roughness ?? 0.5, metalness: o.metalness ?? 0.15 }));

// ───────────── 모양 도우미 ─────────────
const areaRX = (pts: V2[]): number => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};
/** 닫힌 단면 [x, r] 을 x 축 둘레로 a0 ~ a1 도(θ) 돌린 입체. 점 = (x, r cosθ, r sinθ). 단면 방향을 자동으로 맞춰 바깥이 앞면. inward = 구멍(안쪽을 향함) */
function revolveX(prof: V2[], a0 = 0, a1 = 360, segs = 96, inward = false): THREE.BufferGeometry {
  let p: V2[] = prof.map(([x, r]) => [r, x] as V2);
  // LatheGeometry: (r, 축) 단면이 반시계일 때 바깥이 앞면
  const ccw = areaRX(p) > 0;
  if (ccw === inward) p = p.reverse();
  p.push(p[0]!);
  const n = Math.max(2, Math.ceil((segs * (a1 - a0)) / 360));
  return permuteXYZtoYZX(lathe(p, n, a0 * DEG, (a1 - a0) * DEG));
}
/** 삼각형 가운데 (x, r) 이 조건에 맞는 면을 재질 1 번으로 나눈다 */
function splitGroups(src: THREE.BufferGeometry, pred: (x: number, r: number) => boolean): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const tris = pos.count / 3;
  const flag: boolean[] = [];
  for (let t = 0; t < tris; t++) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      x += pos.getX(t * 3 + k);
      y += pos.getY(t * 3 + k);
      z += pos.getZ(t * 3 + k);
    }
    flag.push(pred(x / 3, Math.hypot(y / 3, z / 3)));
  }
  const order: number[] = [];
  for (let t = 0; t < tris; t++) if (!flag[t]) order.push(t);
  const n0 = order.length;
  for (let t = 0; t < tris; t++) if (flag[t]) order.push(t);
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  for (const t of order)
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      P.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      N.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (n0 > 0) out.addGroup(0, n0 * 3, 0);
  if (tris - n0 > 0) out.addGroup(n0 * 3, (tris - n0) * 3, 1);
  return out;
}

interface CapPoly {
  pts: V2[];
  holes?: V2[][];
}
/** 단면 [x, r] 다각형의 잘린 면(z 0 ~ 0.003): 위(+r)와 아래(−r) 두 쪽. 빈 곳은 구멍으로 둔다 */
function capGeo(polys: CapPoly[]): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const { pts, holes } of polys) {
    for (const sg of [1, -1]) {
      const sh = new THREE.Shape(pts.map(([x, r]) => new THREE.Vector2(x, sg * r)));
      for (const h of holes ?? []) sh.holes.push(new THREE.Path(h.map(([x, r]) => new THREE.Vector2(x, sg * r))));
      gs.push(new THREE.ExtrudeGeometry(sh, { depth: CAP_T, bevelEnabled: false, curveSegments: 1, steps: 1 }));
    }
  }
  return merge(gs);
}

/** 날개 한 장(k = 0, 바퀴가 처음 자세일 때). 안쪽·바깥쪽·앞·뒤와 두 옆면을 닫은 입체. (x, r, θ) 가 오른손 좌표라 면의 방향은 식으로 정한다 */
function bladeBase(row: K.Row): THREE.BufferGeometry {
  const gr = K.bladeGrid(row);
  const nx = K.NX;
  const nr = K.NR;
  const pos: number[] = [];
  const tmp: [number, number, number] = [0, 0, 0];
  for (const side of [-1, 1] as const)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nr; j++) {
        K.bladePoint(gr, i, j, side, 0, 0, tmp);
        pos.push(tmp[0], tmp[1], tmp[2]);
      }
  const id = (s: number, i: number, j: number): number => s * nx * nr + i * nr + j;
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number): void => {
    idx.push(a, b, c, a, c, d);
  };
  for (let i = 0; i < nx - 1; i++)
    for (let j = 0; j < nr - 1; j++) {
      quad(id(1, i, j), id(1, i + 1, j), id(1, i + 1, j + 1), id(1, i, j + 1));
      quad(id(0, i, j), id(0, i, j + 1), id(0, i + 1, j + 1), id(0, i + 1, j));
    }
  for (let i = 0; i < nx - 1; i++) {
    quad(id(0, i, 0), id(0, i + 1, 0), id(1, i + 1, 0), id(1, i, 0));
    quad(id(0, i, nr - 1), id(1, i, nr - 1), id(1, i + 1, nr - 1), id(0, i + 1, nr - 1));
  }
  for (let j = 0; j < nr - 1; j++) {
    quad(id(0, 0, j), id(1, 0, j), id(1, 0, j + 1), id(0, 0, j + 1));
    quad(id(0, nx - 1, j), id(0, nx - 1, j + 1), id(1, nx - 1, j + 1), id(1, nx - 1, j));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return creased(g, 40);
}
/** 날개 k 들을 한 지오메트리로 합친다(바퀴 축 둘레로 k·P 만큼 돌려) */
function bladesOf(base: THREE.BufferGeometry, ks: number[]): THREE.BufferGeometry {
  return merge(ks.map((k) => base.clone().rotateX(k * K.P)));
}
/** 서 있는 날개 중 θ 가 (182°, 358°) 에 완전히 들어가는 k (1단계: 뒤쪽 절반) */
function keptKs(row: K.Row): number[] {
  const gr = K.bladeGrid(row);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < gr.x.length; i++)
    for (let j = 0; j < gr.r[i]!.length; j++) {
      lo = Math.min(lo, gr.thc[i]! - gr.dth[i]![j]!);
      hi = Math.max(hi, gr.thc[i]! + gr.dth[i]![j]!);
    }
  const out: number[] = [];
  for (let k = 0; k < K.NB; k++) {
    const a = K.mod(lo + k * K.P, 2 * PI);
    const b = a + (hi - lo);
    if (a > 182 * DEG && b < 358 * DEG) out.push(k);
  }
  return out;
}
const allKs = (): number[] => Array.from({ length: K.NB }, (_, k) => k);

const meshM = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]): THREE.Mesh => {
  const x = new THREE.Mesh(geo, m);
  x.castShadow = true;
  x.receiveShadow = true;
  return x;
};

/** 지시선이 닿을 보이지 않는 작은 삼각형(대상으로만 쓰인다) */
function tipMesh(name: string, p: [number, number, number], parent: THREE.Object3D): THREE.Mesh {
  const m = named(
    new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)), new THREE.MeshBasicMaterial({ visible: false })),
    name
  );
  m.position.set(...p);
  parent.add(m);
  return m;
}

// ───────────── 점(흐름) ─────────────
const sphereUnit = new THREE.SphereGeometry(1, 14, 10);
interface DotSet {
  mesh: THREE.InstancedMesh;
  update(t: number, cut?: boolean): void;
}
function makeInstances(name: string, count: number): THREE.InstancedMesh {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  m.toneMapped = false;
  const im = new THREE.InstancedMesh(sphereUnit, m, count);
  im.name = name;
  im.castShadow = false;
  im.receiveShadow = false;
  im.frustumCulled = false;
  im.renderOrder = 5;
  im.userData.noAO = true;
  setMM(im, { kind: 'flow' });
  const c = new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i++) im.setColorAt(i, c);
  return im;
}
const SKY = new THREE.Color(0x35c3dc);
const BLUE = new THREE.Color(0x1b4fb8);
const RED = new THREE.Color(0xe5352b);
const ORANGE = new THREE.Color(0xf0803a);
function makeDots(name: string, dp: K.DotPath): DotSet {
  const per = dp.count;
  const im = makeInstances(name, dp.lines.length * per);
  const dm = new THREE.Object3D();
  const out: [number, number, number, number] = [0, 0, 0, 0];
  const col = new THREE.Color();
  const update = (t: number, cut = false): void => {
    let i = 0;
    for (let L = 0; L < dp.lines.length; L++)
      for (let n = 0; n < per; n++) {
        const age = K.dotAge(n, t);
        K.dotAt(dp, L, age, out);
        const th = out[2];
        const zz = out[1] * Math.sin(th);
        // 1단계는 앞쪽(z > 0) 절반을 잘라 낸 그림 — 잘려 없어진 쪽을 지나는 점은 벽·축 앞에 떠 보이지 않게 크기를 줄여 숨긴다(엔진 길이 안에서만)
        const gate = cut && out[0] > -1.6 && out[0] < 1.9 ? K.cl((0.1 - zz) / 0.05) : 1;
        dm.position.set(out[0], out[1] * Math.cos(th), zz);
        const rad = K.dotRadius(dp.path, dp.lines[L]!.f, out[0]) * out[3] * gate;
        dm.scale.setScalar(rad < 0.008 ? 1e-4 : rad); // 사라지기 직전의 먼지처럼 작은 점은 숨긴다
        dm.updateMatrix();
        im.setMatrixAt(i, dm.matrix);
        if (dp.path === 'inner') {
          const m = K.innerColorMix(out[0]);
          col.copy(SKY).lerp(BLUE, m.blue).lerp(RED, m.red).lerp(ORANGE, m.orange);
        } else col.copy(SKY);
        im.setColorAt(i, col);
        i++;
      }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  return { mesh: im, update };
}

/** 굵은 화살표(로컬 +x 로 길이 len). 막대 r 0.018, 원뿔 r 0.05 길이 0.09. flat = 옆에서 세모로 보이는 크고 납작한 화살촉(0단계) */
function arrowGeo(len: number, flat = false): THREE.BufferGeometry {
  if (flat) {
    const hl = 0.24;
    const tri = new THREE.ConeGeometry(0.1, hl, 24);
    tri.rotateZ(-PI / 2);
    tri.scale(1, 1, 0.08);
    tri.translate(len - hl / 2, 0, 0);
    return merge([cylGeo('x', 0.02, 0, len - hl, 0, 0, 14), tri]);
  }
  const headL = 0.09;
  const shaft = cylGeo('x', 0.018, 0, len - headL, 0, 0, 14);
  const head = new THREE.ConeGeometry(0.05, headL, 20);
  head.rotateZ(-PI / 2);
  head.translate(len - headL / 2, 0, 0);
  return merge([shaft, head]);
}
function arrowMesh(name: string, len: number, color: number, flat = false): THREE.Mesh {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const a = named(mesh(arrowGeo(len, flat), m), name);
  a.castShadow = false;
  a.receiveShadow = false;
  a.renderOrder = 8;
  a.layers.set(1);
  a.userData.noAO = true;
  setMM(a, { kind: 'arrow' });
  return a;
}

/** 길이를 바꿀 수 있는 납작 화살표(로컬 +x 로 뻗음). 길이가 짧으면 화살촉도 함께 줄여 막대가 0 에서 시작하게 한다 */
const VA_HL = 0.24;
function varArrow(name: string, color: number): { grp: THREE.Group; set: (len: number) => void } {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = mesh(cylGeo('x', 0.02, 0, 1, 0, 0, 14), m);
  const hg = new THREE.ConeGeometry(0.1, VA_HL, 24);
  hg.rotateZ(-PI / 2);
  hg.scale(1, 1, 0.08);
  hg.translate(VA_HL / 2, 0, 0);
  const head = mesh(hg, m);
  const grp = named(new THREE.Group(), name);
  for (const x of [shaft, head]) {
    x.castShadow = false;
    x.receiveShadow = false;
    x.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const k = Math.min(1, (len * 0.55) / VA_HL);
    head.scale.setScalar(k);
    head.position.x = len - k * VA_HL;
    shaft.scale.x = Math.max(1e-4, len - k * VA_HL);
  };
  set(0.9);
  return { grp, set };
}

// ───────────── 본체 ─────────────
export default function buildD049(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.0));

  // ───────────── 재질 ─────────────
  const M = {
    lpFront: mat(0x2f7fd8, { roughness: 0.45 }),
    lpShaft: mat(0x1d5fa8, { roughness: 0.4, metalness: 0.3 }),
    lpBlade: mat(0x5a9de6, { roughness: 0.45 }),
    hpOrange: mat(0xf08c1e, { roughness: 0.45 }),
    hpShaft: mat(0xc96a16, { roughness: 0.4, metalness: 0.3 }),
    hpBlade: mat(0xf6ad55, { roughness: 0.45 }),
    yellow: mat(0xf2d13b, { roughness: 0.45 }),
    nacelle: mat(0xb9c9d6, { roughness: 0.5 }),
    coreGrey: mat(0x8fa3b3, { roughness: 0.55 }),
    coreHot: mat(0xb7795a, { roughness: 0.55 }),
    coreVoid: mat(0x6f8394, { roughness: 0.6 }),
    inner: mat(0x7f909d, { roughness: 0.55 }),
    bearing: mat(0x536675, { roughness: 0.6 }),
    vane: mat(0x9fb0bd, { roughness: 0.5 }),
    cradle: mat(0x5d7180, { roughness: 0.6 }),
    peach: dbl(paint(CUT, { roughness: 0.6, metalness: 0 })),
    nozzle: mat(0x536675, { roughness: 0.5, metalness: 0.4 })
  };

  // ═════════════ 도는 두 묶음(같은 것을 0·1·2단계가 함께 쓴다) ═════════════
  const lpGroup = named(new THREE.Group(), 'lpGroup');
  const hpGroup = named(new THREE.Group(), 'hpGroup');
  g.add(lpGroup, hpGroup);
  const addRev = (parent: THREE.Object3D, name: string, pts: V2[], m: THREE.Material, seg = 96): THREE.Mesh => {
    const me = named(mesh(revolveX(pts, 0, 360, seg), m), name);
    parent.add(me);
    return me;
  };
  addRev(lpGroup, 'lpFront', [[-1.42, 0], [-1.36, 0.1], [-1.28, 0.2], [-1.14, 0.315], [-0.92, 0.36], [-0.8, 0.38], [-0.54, 0.3944], [-0.54, 0.35], [-0.9, 0.32], [-1.0, 0.28], [-1.0, 0]], M.lpFront, 120);
  addRev(lpGroup, 'lpShaft', [[-1.0, 0], [-1.0, 0.07], [1.4, 0.07], [1.4, 0]], M.lpShaft, 48);
  addRev(lpGroup, 'lptDisk', [[1.17, 0.07], [1.17, 0.3727], [1.28, 0.36], [1.28, 0.07]], M.lpFront, 96);
  {
    // 고압 통과 바퀴 판은 한 메시(판은 통에 조금 겹친다)
    const drum = revolveX([[-0.285, 0.3714], [0.245, 0.4211], [0.245, 0.38], [-0.285, 0.33]], 0, 360, 120);
    const web = revolveX([[-0.1, 0.14], [-0.1, 0.355], [-0.04, 0.36], [-0.04, 0.14]], 0, 360, 96);
    hpGroup.add(named(mesh(merge([drum, web]), M.hpOrange), 'hpDrum'));
  }
  addRev(hpGroup, 'hpShaft', [[-0.33, 0.1], [-0.33, 0.14], [1.045, 0.14], [1.045, 0.1]], M.hpShaft, 64);
  addRev(hpGroup, 'hptDisk', [[0.935, 0.14], [0.935, 0.3939], [1.03, 0.3888], [1.03, 0.14]], M.hpOrange, 96);

  // 도는 날개: 한 줄에 16장. k = 0 한 장만 노랑(두 축의 빠르기를 세기 쉽게)
  const rotBase = new Map<string, THREE.BufferGeometry>();
  const addRotRow = (row: K.Row, parent: THREE.Object3D, m: THREE.Material, yellow: boolean): void => {
    const base = bladeBase(row);
    rotBase.set(row.name, base);
    if (yellow) {
      parent.add(named(mesh(bladesOf(base, allKs().filter((k) => k !== 0)), m), row.name));
      parent.add(named(mesh(bladesOf(base, [0]), M.yellow), `${row.name}Mark`));
    } else parent.add(named(mesh(bladesOf(base, allKs()), m), row.name));
  };
  addRotRow(K.rowByName('fanBlades'), lpGroup, M.lpBlade, true);
  addRotRow(K.rowByName('lpcBlades'), lpGroup, M.lpBlade, false);
  addRotRow(K.rowByName('lptBlades'), lpGroup, M.lpBlade, true);
  addRotRow(K.rowByName('hpcBlades1'), hpGroup, M.hpBlade, true);
  addRotRow(K.rowByName('hpcBlades2'), hpGroup, M.hpBlade, false);
  addRotRow(K.rowByName('hpcBlades3'), hpGroup, M.hpBlade, false);
  addRotRow(K.rowByName('hptBlades'), hpGroup, M.hpBlade, true);

  // ═════════════ 서 있는 부품: 온전한 것(0단계)과 뒤쪽 절반(1단계) ═════════════
  const nacelleP: V2[] = [[-1.55, 1.24], [-1.5, 1.2], [-1.3, 1.18], [-0.8, 1.18], [-0.2, 1.16], [0.6, 1.02], [0.6, 1.035], [0.0, 1.24], [-0.6, 1.3], [-1.3, 1.3], [-1.5, 1.27]];
  const coreP: V2[] = [[-0.8, 0.675], [-0.45, 0.76], [-0.2, 0.77], [0.6, 0.74], [1.28, 0.69], [1.56, 0.585], ...K.CO.slice().reverse().slice(0, K.CO.length - 1).map((p) => [p[0], p[1]] as V2)];
  const coreHole: V2[] = [[-0.5, 0.655], [-0.5, 0.72], [-0.2, 0.75], [0.6, 0.72], [0.95, 0.69], [0.95, 0.585], [0.8, 0.56], [0.74, 0.59], [0.42, 0.59], [0.34, 0.54], [-0.3, 0.59], [-0.44, 0.64]];
  const frontInnerP: V2[] = [[-0.525, 0.3953], [-0.44, 0.4], [-0.3, 0.37], [-0.3, 0.34], [-0.44, 0.37], [-0.525, 0.365]];
  const innerCaseP: V2[] = [[0.265, 0.423], [0.34, 0.43], [0.42, 0.36], [0.74, 0.36], [0.8, 0.4], [0.92, 0.3945], [0.92, 0.3645], [0.8, 0.37], [0.74, 0.33], [0.42, 0.33], [0.34, 0.4], [0.265, 0.393]];
  const lptRingP: V2[] = [[1.05, 0.3865], [1.155, 0.3744], [1.155, 0.3444], [1.05, 0.3565]];
  const tailConeP: V2[] = [[1.295, 0.3541], [1.56, 0.25], [1.85, 0], [1.76, 0], [1.54, 0.21], [1.295, 0.32]];
  // 축받침 고리: 바깥 끝은 이어진 통의 안쪽 면(기울기)을 따른다(설계표의 r 0.357·0.297 은 벽에서 0.002~0.009 떨어져 있어 벽을 따라 고쳤다)
  const innerWallFront = (x: number): number => 0.37 - (0.03 * (x + 0.44)) / 0.14;
  const lpBearF: V2[] = [[-0.42, 0.072], [-0.42, innerWallFront(-0.42)], [-0.38, innerWallFront(-0.38)], [-0.38, 0.072]];
  const innerWallRear = (x: number): number => 0.32 - (0.11 * (x - 1.295)) / 0.245;
  const lpBearR: V2[] = [[1.325, 0.072], [1.325, innerWallRear(1.325)], [1.365, innerWallRear(1.365)], [1.365, 0.072]];
  const hpBear: V2[] = [[0.56, 0.142], [0.56, 0.33], [0.62, 0.33], [0.62, 0.142]];

  const nozzleAngles0 = [205, 235, 305, 335, 25, 55, 125, 155];
  const nozzleAngles1 = [205, 235, 305, 335];
  const nozzleGeo = (angles: number[]): THREE.BufferGeometry => {
    const gs: THREE.BufferGeometry[] = [];
    for (const a of angles) {
      const th = a * DEG;
      const tube = cylGeo('x', 0.015, 0.42, 0.5, 0.46 * Math.cos(th), 0.46 * Math.sin(th), 16);
      const rod = cylGeo('y', 0.008, 0.46, 0.56, 0.44, 0, 10).rotateX(th);
      gs.push(tube, rod);
    }
    return merge(gs);
  };
  const flameGeo = (angles: number[]): THREE.BufferGeometry => {
    const gs: THREE.BufferGeometry[] = [];
    for (const a of angles) {
      const th = a * DEG;
      gs.push(cylGeo('x', 0.048, 0.5, 0.72, 0.46 * Math.cos(th), 0.46 * Math.sin(th), 16, 0.02));
    }
    return merge(gs);
  };
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9a3d, transparent: true, opacity: 0.75, depthWrite: false });
  flameMat.toneMapped = false;
  const flameBase = new THREE.Color(0xff9a3d);
  const flameMeshes: THREE.Mesh[] = [];

  const buildStatic = (cut: boolean): THREE.Group => {
    const grp = named(new THREE.Group(), cut ? 'st1' : 'st0');
    grp.position.y = CY;
    const a0 = cut ? 180 : 0;
    const polys: CapPoly[] = [];
    const rev = (name: string, pts: V2[], m: THREE.Material | THREE.Material[], seg = 96, pred?: (x: number, r: number) => boolean): THREE.Mesh => {
      if (cut) polys.push({ pts });
      let geo = revolveX(pts, a0, 360, seg);
      if (pred) geo = splitGroups(geo, pred);
      const me = named(meshM(geo, m), name);
      grp.add(me);
      return me;
    };
    rev('nacelle', nacelleP, M.nacelle, 120);
    {
      // 안쪽 통: 바깥면 + 빈 속(공기 길이 아니라 벽 사이의 빈 곳)
      if (cut) polys.push({ pts: coreP, holes: [coreHole] });
      const geo = splitGroups(revolveX(coreP, a0, 360, 120), (x, r) => x > 0.34 && x < 0.8 && r < 0.58);
      grp.add(named(meshM(geo, [M.coreGrey, M.coreHot]), 'coreCase'));
      grp.add(named(mesh(revolveX(coreHole, a0, 360, 96, true), M.coreVoid), 'coreVoid'));
    }
    rev('frontInner', frontInnerP, M.inner, 96);
    rev('innerCase', innerCaseP, [M.inner, M.coreHot], 96, (x, r) => x > 0.42 && x < 0.74 && Math.abs(r - 0.36) < 0.004);
    rev('lptRing', lptRingP, M.inner, 96);
    rev('tailCone', tailConeP, M.inner, 96);
    rev('lpBearingFront', lpBearF, M.bearing, 64);
    rev('lpBearingRear', lpBearR, M.bearing, 64);
    rev('hpBearing', hpBear, M.bearing, 64);
    // 서 있는 날개(통과 버팀대)
    for (const row of K.ROWS) {
      if (row.group !== 'static') continue;
      const base = bladeBase(row);
      grp.add(named(mesh(bladesOf(base, cut ? keptKs(row) : allKs()), M.vane), row.name));
    }
    // 연료 분사기와 불꽃 빛
    const ang = cut ? nozzleAngles1 : nozzleAngles0;
    grp.add(named(mesh(nozzleGeo(ang), M.nozzle), 'fuelNozzle'));
    const fl = named(new THREE.Mesh(flameGeo(ang), flameMat), 'flameGlow');
    fl.renderOrder = 6;
    fl.userData.noAO = true;
    setMM(fl, { kind: 'flow' });
    grp.add(fl);
    flameMeshes.push(fl);
    // 받침 둘(바깥 통의 가장 아래쪽과 닿는다)
    {
      const z0 = -0.2;
      const z1 = cut ? 0 : 0.2;
      const cr = merge([boxGeo(-1.2, -1.05, 0.18 - CY, 0.44 - CY, z0, z1), boxGeo(-0.8, -0.65, 0.18 - CY, 0.44 - CY, z0, z1)]);
      grp.add(named(mesh(cr, M.cradle), 'cradle'));
    }
    if (cut) {
      const cp = named(mesh(capGeo(polys), M.peach), 'cutCaps');
      cp.castShadow = false;
      grp.add(cp);
    }
    return grp;
  };
  const st0 = buildStatic(false);
  const st1 = buildStatic(true);
  g.add(st0, st1);

  // ═════════════ 공기 점(0·1단계): 안쪽 길 네 줄 68점, 바깥 길 12줄 168점 ═════════════
  const flowG = named(new THREE.Group(), 'flow');
  flowG.position.y = CY;
  g.add(flowG);
  const dotsIn = makeDots('dotsInner', K.DOTS.inner);
  const dotsOut = makeDots('dotsOuter', K.DOTS.outer);
  flowG.add(dotsIn.mesh, dotsOut.mesh);

  // 0단계 두 힘: 같은 길이 0.90, 방향은 반대
  const arrows0 = named(new THREE.Group(), 'forceArrows');
  g.add(arrows0);
  // 길이는 0.9·rate²(자동 움직임은 rate = 1 이라 0.90): 공기를 뒤로 미는 힘과 엔진을 앞으로 미는 힘은 늘 같은 길이
  const pushAirA = varArrow('pushAirBack', 0x2fae5a);
  pushAirA.grp.position.set(0.65, CY, 0.9);
  const pushEngineA = varArrow('pushEngineFront', 0xe03a2e);
  pushEngineA.grp.position.set(-0.15, CY, 1.38);
  pushEngineA.grp.rotation.y = PI;
  arrows0.add(pushAirA.grp, pushEngineA.grp);

  // ═════════════ 2단계: 꺼낸 두 축의 고정 받침(돌지 않는다) ═════════════
  const s2 = named(new THREE.Group(), 'spoolSupports');
  g.add(s2);
  {
    const ring = (x0: number, x1: number, r0: number, r1: number, cy: number, cz: number): THREE.BufferGeometry =>
      revolveX([[x0, r0], [x0, r1], [x1, r1], [x1, r0]], 0, 360, 64).translate(0, cy, cz);
    // 저압 축(y 1.95): 고리 r 0.072~0.13(축 r 0.07 과 0.002 틈), 기둥 y 0.18~1.82
    s2.add(named(mesh(merge([ring(-0.4, -0.32, 0.072, 0.13, 1.95, 0), ring(0.6, 0.68, 0.072, 0.13, 1.95, 0)]), M.bearing), 'lpShaftRings'));
    s2.add(named(mesh(merge([boxGeo(-0.4, -0.32, 0.18, 1.82, -0.04, 0.04), boxGeo(0.6, 0.68, 0.18, 1.82, -0.04, 0.04)]), M.cradle), 'lpShaftPosts'));
    // 속이 빈 바깥 축(y 0.82, z 1.15): 고리 r 0.142~0.20, 기둥 y 0.18~0.62
    s2.add(named(mesh(merge([ring(0.33, 0.4, 0.142, 0.2, 0.82, 1.15), ring(0.8, 0.87, 0.142, 0.2, 0.82, 1.15)]), M.bearing), 'hpShaftRings'));
    s2.add(named(mesh(merge([boxGeo(0.33, 0.4, 0.18, 0.62, 1.11, 1.19), boxGeo(0.8, 0.87, 0.18, 0.62, 1.11, 1.19)]), M.cradle), 'hpShaftPosts'));
  }

  // ═════════════ 3단계: 한 반지름에서 펼친 날개 줄(왼쪽 압축기, 오른쪽 터빈) ═════════════
  const s3 = named(new THREE.Group(), 'bladeFlow');
  g.add(s3);
  s3.add(named(mesh(boxGeo(-2.08, 2.08, 0.3, 3.1, -0.18, -0.14), mat(0x53707f, { roughness: 0.6 })), 'backPlate'));
  s3.add(named(mesh(merge([boxGeo(-2.08, 2.08, 2.54, 3.1, 0.13, 0.18), boxGeo(-2.08, 2.08, 0.3, 0.86, 0.13, 0.18), boxGeo(-0.35, 0.35, 0.86, 2.54, 0.13, 0.18)]), M.nacelle), 'shields'));
  s3.add(named(mesh(boxGeo(-0.05, 0.05, 0.3, 3.1, -0.14, 0.13), M.cradle), 'backPost'));
  /** 날개 하나(펼친 그림): 날개와 공기의 z 는 −0.10~0.10. 서 있는 날개만 뒤판(앞면 z −0.14)에 닿도록 뒤로 0.04 늘렸다 */
  const blade3 = (row: K.Row3): THREE.BufferGeometry => {
    const L = row.q1 - row.q0;
    const n = 40;
    const up: V2[] = [];
    const dn: V2[] = [];
    for (let i = 0; i <= n; i++) {
      const q = row.q0 + (L * i) / n;
      const s = i / n;
      const F = K.f3At(row, q);
      const Fp = (row.w0 - row.wheel + ((row.w1 - row.w0) * (q - row.q0)) / L) / K.U3;
      const h = 0.006 + 0.018 * 4 * s * (1 - s);
      const nl = Math.hypot(1, Fp);
      const xx = K.x3Of(row.side, q);
      up.push([xx - (Fp / nl) * h, F + (1 / nl) * h]);
      dn.push([xx + (Fp / nl) * h, F - (1 / nl) * h]);
    }
    const shape = new THREE.Shape([...up, ...dn.reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
    const zBack = row.rot ? -0.1 : -0.14;
    const eg = new THREE.ExtrudeGeometry(shape, { depth: 0.1 - zBack, bevelEnabled: false, curveSegments: 1, steps: 1 });
    eg.translate(0, 0, zBack);
    return creased(eg, 40);
  };
  const row3 = (id: string): K.Row3 => K.ROWS3.find((r) => r.id === id)!;
  const stand3Mat = M.vane;
  const rot3Mat = { L: M.lpBlade, R: M.hpBlade };
  // 서 있는 날개(다섯 장씩 합쳐 한 메시)
  for (const id of ['Lstand', 'Rstand']) {
    const r = row3(id);
    const base = blade3(r);
    const gs: THREE.BufferGeometry[] = [];
    for (let k = -3; k <= 1; k++) gs.push(base.clone().translate(0, K.yStand3(r, k), 0));
    base.dispose();
    s3.add(named(mesh(merge(gs), stand3Mat), id === 'Lstand' ? 'standBladesL' : 'standBladesR'));
  }
  // 도는 날개: k = 0 은 노랑 한 메시, 나머지 넷은 인스턴스 하나
  interface Rot3 {
    row: K.Row3;
    inst: THREE.InstancedMesh;
    mark: THREE.Mesh;
    ks: number[];
  }
  const rot3: Rot3[] = [];
  for (const id of ['Lrot', 'Rrot']) {
    const r = row3(id);
    const geo = blade3(r);
    const ks = [-3, -2, -1, 1];
    const inst = new THREE.InstancedMesh(geo, rot3Mat[r.side], ks.length);
    inst.name = id === 'Lrot' ? 'rotBladesL' : 'rotBladesR';
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    const mark = named(mesh(geo, M.yellow), id === 'Lrot' ? 'rotBladeMarkL' : 'rotBladeMarkR');
    mark.frustumCulled = false;
    s3.add(inst, mark);
    rot3.push({ row: r, inst, mark, ks });
  }
  // 점: 압축기 네 줄, 터빈 다섯 줄, 줄마다 5개
  const yTab = (side: 'L' | 'R'): Float64Array => {
    const a = new Float64Array(1701);
    for (let i = 0; i < 1700; i++) a[i + 1] = a[i]! + (K.w3At(side, (i + 0.5) * 0.001) / K.U3) * 0.001;
    return a;
  };
  const yTabs = { L: yTab('L'), R: yTab('R') };
  const yAt3 = (a: Float64Array, q: number): number => {
    const f = Math.min(1700, Math.max(0, q / 0.001));
    const i = Math.min(1699, Math.floor(f));
    return a[i]! + (a[i + 1]! - a[i]!) * (f - i);
  };
  const dotLines3: { side: 'L' | 'R'; y0: number }[] = [];
  for (const side of ['L', 'R'] as const) for (const y0 of K.dotStarts3(side)) dotLines3.push({ side, y0 });
  const dots3 = makeInstances('dots3', dotLines3.length * K.DOT3_COUNT);
  s3.add(dots3);
  const RED3 = new THREE.Color(0xe5352b);
  // 힘 화살표: 노란 k = 0 날개에만, 세로 중심이 1.0~2.1 일 때만(왼쪽 날개 → 공기, 오른쪽 가스 → 날개)
  const arrL = arrowMesh('bladePushAir', 0.3, 0x2fae5a);
  arrL.rotation.z = Math.atan2(0.715, 0.699);
  const arrR = arrowMesh('gasPushBlade', 0.3, 0xe03a2e);
  arrR.rotation.z = PI / 2;
  s3.add(arrL, arrR);
  const forceTags: { L: THREE.Group | null; R: THREE.Group | null } = { L: null, R: null };
  const yc3 = { L: 0, R: 0 };
  const dm = new THREE.Object3D();
  const upd3 = (t: number): void => {
    for (const rt of rot3) {
      const r = rt.row;
      rt.ks.forEach((k, i) => {
        dm.scale.setScalar(1);
        dm.position.set(0, K.yBase3(r, k, t), 0);
        dm.updateMatrix();
        rt.inst.setMatrixAt(i, dm.matrix);
      });
      rt.inst.instanceMatrix.needsUpdate = true;
      const yb = K.yBase3(r, 0, t);
      rt.mark.position.y = yb;
      yc3[r.side] = yb + K.f3At(r, r.q0 + (r.q1 - r.q0) / 2);
    }
    arrL.position.set(-1.58, yc3.L, 0.2);
    arrR.position.set(1.34, yc3.R, 0.2);
    const showL = yc3.L >= 1.0 && yc3.L <= 2.1;
    const showR = yc3.R >= 1.0 && yc3.R <= 2.1;
    arrL.visible = showL;
    arrR.visible = showR;
    if (forceTags.L) {
      forceTags.L.visible = stage === 3 && showL;
      forceTags.L.position.set(-1.2, yc3.L + 0.34, 0.2);
    }
    if (forceTags.R) {
      forceTags.R.visible = stage === 3 && showR;
      forceTags.R.position.set(1.2, yc3.R + 0.45, 0.2);
    }
    let i = 0;
    for (const ln of dotLines3)
      for (let n = 0; n < K.DOT3_COUNT; n++) {
        const age = K.dotAge3(n, t);
        const q = K.U3 * age;
        const ok = age < K.DOT3_END;
        dm.position.set(K.x3Of(ln.side, Math.min(q, K.LEN3)), ln.y0 + yAt3(yTabs[ln.side], q), 0);
        dm.scale.setScalar(ok ? Math.max(1e-4, 0.034 * Math.min(1, age / 0.1, (K.DOT3_END - age) / 0.1)) : 1e-4);
        dm.updateMatrix();
        dots3.setMatrixAt(i, dm.matrix);
        dots3.setColorAt(i, ln.side === 'L' ? SKY : RED3);
        i++;
      }
    dots3.instanceMatrix.needsUpdate = true;
    if (dots3.instanceColor) dots3.instanceColor.needsUpdate = true;
  };

  // ═════════════ 이름표와 지시선 끝(보이지 않는 작은 삼각형) ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tipRoots = [0, 1, 2].map((i) => {
    const t = named(new THREE.Group(), `tips${i}`);
    g.add(t);
    return t;
  });
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagGroups: THREE.Group[][] = [[], [], [], []];
  const addTag = (st: number, text: string, p: [number, number, number], target: THREE.Object3D | null, sc: number, still = false): THREE.Group => {
    const w = named(new THREE.Group(), `tag${st}_${tagGroups[st]!.length}`);
    w.position.set(...p);
    w.scale.set(sc, sc, 1);
    const sp = tag(text, v3(0, 0, 0));
    if (still) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, target === null ? noLeader : target));
    tagRoot.add(w);
    tagGroups[st]!.push(w);
    return w;
  };
  const tip = (st: number, name: string, p: [number, number, number]): THREE.Mesh => tipMesh(`tip${st}_${name}`, p, tipRoots[st]!);
  // 서 있는 바깥 길 날개 k = 8 의 θ 가 작은 쪽 면(보는 쪽을 향함) 위 점: x −0.34, r 0.95 — 실제 날개 정점(bladeGrid)에서 두 줄 사이를 직선으로
  const vaneTipPos = ((): [number, number, number] => {
    const vg = K.bladeGrid(K.rowByName('bypassVane'));
    const i = 5;
    for (let j = 0; j < K.NR - 1; j++) {
      const r0 = vg.r[i]![j]!;
      const r1 = vg.r[i]![j + 1]!;
      if (r0 <= 0.95 && 0.95 <= r1) {
        const a = K.bladePoint(vg, i, j, -1, 8, 0);
        const b = K.bladePoint(vg, i, j + 1, -1, 8, 0);
        const u = (0.95 - r0) / (r1 - r0);
        return [a[0] + (b[0] - a[0]) * u, CY + a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      }
    }
    return [-0.34, CY - 0.9, -0.25];
  })();
  // 0단계
  addTag(0, '앞 큰 날개 바퀴', [-1.5, 0.42, 1.0], tip(0, 'fan', [-1.28, CY - 0.1, 0.173]), 0.85, true);
  addTag(0, '바깥 통', [-0.35, 3.28, 0], tip(0, 'nacelle', [-0.35, CY + 0.866, 0.936]), 0.85);
  const labEngine = addTag(0, '공기가 엔진을 앞으로 미는 힘', [-0.85, 1.48, 1.45], null, 0.7);
  const labAir = addTag(0, '엔진이 공기를 뒤로 미는 힘', [1.35, 1.4, 0.95], null, 0.7);
  // 1단계
  addTag(1, '앞 큰 날개 바퀴', [-1.15, 0.22, 0.6], tip(1, 'fan', [-1.28, CY - 0.1, 0.173]), 0.72, true);
  addTag(1, '저압 압축 날개', [-0.72, 2.92, 0.3], tip(1, 'lpc', [-0.6, CY + 0.125, 0.371]), 0.72, true);
  addTag(1, '고압 압축 날개', [0.1, 3.25, 0.3], tip(1, 'hpc', [-0.02, CY + 0.125, 0.376]), 0.72, true);
  addTag(1, '연소실', [0.62, 0.62, 0.3], tip(1, 'combustor', [0.58, CY - 0.575, 0.004]), 0.72);
  addTag(1, '고압 뒤 날개', [0.98, 2.92, 0.3], tip(1, 'hpt', [0.98, CY + 0.125, 0.371]), 0.72, true);
  addTag(1, '저압 뒤 날개', [1.32, 2.6, 0.3], tip(1, 'lpt', [1.22, CY + 0.12, 0.347]), 0.72, true);
  addTag(1, '서 있는 날개', [-0.1, 0.22, 0.3], tip(1, 'vane', vaneTipPos), 0.72);
  // 2단계
  addTag(2, '앞 큰 날개 바퀴', [-0.05, 3.18, 0], tip(2, 'fan', [-1.28, 1.85, 0.173]), 0.8, true);
  addTag(2, '저압 압축 날개', [-0.05, 2.78, 0.2], tip(2, 'lpc', [-0.6, 2.075, 0.371]), 0.8, true);
  addTag(2, '저압 뒤 날개', [1.3, 2.85, 0.2], tip(2, 'lpt', [1.22, 2.07, 0.347]), 0.8, true);
  addTag(2, '안쪽 축', [0.45, 2.32, 0.2], tip(2, 'lpShaft', [0.25, 1.95, 0.07]), 0.8, true);
  addTag(2, '고압 압축 날개', [-0.95, 0.75, 1.45], tip(2, 'hpc', [-0.245, 0.94, 1.504]), 0.72, true);
  addTag(2, '고압 뒤 날개', [1.6, 1.42, 1.15], tip(2, 'hpt', [0.98, 0.945, 1.521]), 0.72, true);
  addTag(2, '속이 빈 바깥 축', [0.55, 0.4, 1.45], tip(2, 'hpShaft', [0.6, 0.82, 1.29]), 0.72, true);
  // 3단계: 모두 지시선이 없다(제목·줄 이름·화살표 옆 글)
  addTag(3, '압축기', [-1.2, 2.82, 0.2], null, 0.75);
  addTag(3, '터빈', [1.2, 2.82, 0.2], null, 0.75);
  addTag(3, '도는 날개', [-1.58, 0.68, 0.2], null, 0.62);
  addTag(3, '서 있는 날개', [-0.92, 0.45, 0.2], null, 0.62);
  addTag(3, '서 있는 날개', [0.75, 0.45, 0.2], null, 0.62);
  addTag(3, '도는 날개', [1.4, 0.68, 0.2], null, 0.62);
  forceTags.L = addTag(3, '날개가 공기를 미는 힘', [-1.2, 2.0, 0.2], null, 0.62);
  forceTags.R = addTag(3, '가스가 날개를 미는 힘', [1.2, 2.0, 0.2], null, 0.62);

  // ═════════════ 단계·그리기 ═════════════
  let tm = 0;
  let stage = 0;

  // ───────────── 조작: 조종석의 추력 레버 ─────────────
  // 레버(0~100%) → 연료(불꽃 밝기) → 두 축의 빠르기 rate(자동 움직임은 1). 두 축은 같은 비(고압 = 저압의 2배)로 rate 배 빠르게 돌고 공기 점도 같은 비로 흐른다.
  // 모든 움직임이 시각 t 만의 닫힌 식이라 시계 tm 을 rate 의 적분으로 이어 가면 날개·점·화살표가 모두 같은 식으로 이어진다(순간이동·거꾸로 없음).
  // rate 는 관성으로 목표를 천천히 따라간다(시간 상수 RATE_T). 조작을 끝내면 목표가 1 이 되어 앞쪽으로만 이어지고, 1 에 닿으면 자동 움직임으로 넘어간다.
  const RATE_T = 1.4;
  const rateOf = (L: number): number => (L <= 50 ? 0.45 + (0.55 * L) / 50 : 1 + (0.2 * (L - 50)) / 50);
  let rate = 1;
  let tgtRate = 1;
  let simOn = false;
  let manual = false;
  let lever = 50;
  let lastSpeed = 1;
  const advance = (span: number): void => {
    if (!(span > 0)) return;
    const e = Math.exp(-span / RATE_T);
    tm = K.mod(tm + tgtRate * span + (rate - tgtRate) * RATE_T * (1 - e), K.PERIOD);
    rate = tgtRate + (rate - tgtRate) * e;
    if (!manual && Math.abs(rate - 1) < 1e-3) {
      rate = 1;
      tgtRate = 1;
      simOn = false;
    }
  };
  const arrowLen = (): number => 0.9 * rate * rate;

  const apply = (): void => {
    const t = K.mod(tm, K.PERIOD);
    lpGroup.rotation.x = K.OL * t;
    hpGroup.rotation.x = K.OH * t;
    const len = arrowLen();
    pushAirA.set(len);
    pushEngineA.set(len);
    // 이름표는 화살표 끝 옆에 두되 서로 가까워지지 않게 처음 자리보다 안쪽으로는 오지 않는다
    labEngine.position.x = Math.min(-0.85, -0.15 - len + 0.2);
    labAir.position.x = Math.max(1.35, 0.65 + len - 0.2);
    if (stage <= 1) {
      dotsIn.update(t, stage === 1);
      dotsOut.update(t, stage === 1);
      flameMat.color.copy(flameBase).multiplyScalar((0.8 + 0.15 * Math.sin((2 * PI * t) / 2)) * (0.45 + 0.55 * rate));
      flameMat.opacity = 0.75 * (0.55 + 0.45 * rate);
    } else if (stage === 3) upd3(t);
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    st0.visible = stage === 0;
    st1.visible = stage === 1;
    flowG.visible = stage <= 1;
    arrows0.visible = stage === 0;
    s2.visible = stage === 2;
    s3.visible = stage === 3;
    tipRoots.forEach((r, k) => (r.visible = k === stage));
    tagGroups.forEach((arr, s) => arr.forEach((w) => (w.visible = s === stage)));
    lpGroup.visible = stage <= 2;
    hpGroup.visible = stage <= 2;
    if (stage === 2) {
      lpGroup.position.set(0, 1.95, 0);
      hpGroup.position.set(0, 0.82, 1.15);
    } else {
      lpGroup.position.set(0, CY, 0);
      hpGroup.position.set(0, CY, 0);
    }
    apply();
  };
  setStage(0);

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage <= 1) out.push({ label: '바깥 길과 안쪽 길의 앞 넓이(모형)', value: '약 3 : 1' });
    if (stage === 0) out.push({ label: '두 힘의 방향', value: '공기는 뒤로, 엔진은 앞으로' });
    if (stage === 1) {
      out.push({ label: '연소실의 압력', value: '거의 그대로(실제로는 조금 낮아짐)' });
      out.push({ label: '연소실의 기체', value: '온도와 부피가 커짐' });
    }
    if (stage === 2) {
      out.push({ label: '저압 축(파랑)', value: simOn ? `${(8 / rate).toFixed(1)}초에 1바퀴` : '8초에 1바퀴' });
      out.push({ label: '고압 축(주황)', value: simOn ? `${(4 / rate).toFixed(1)}초에 1바퀴` : '8초에 2바퀴' });
      out.push({ label: '겹친 두 축', value: '서로 닿지 않음' });
    }
    if (manual) {
      out.push({ label: '추력 레버', value: `${Math.round(lever)}%` });
      out.push({ label: '축의 빠르기(순항 = 100%)', value: `${Math.round(100 * rate)}%` });
      out.push({
        label: '조작',
        value:
          '레버를 민 만큼 연료가 늘고, 두 축은 무거워서 천천히 빨라지거나 느려져요. 두 축의 빠르기 비는 모형에서 늘 2배예요. 공기가 빨라질수록 엔진이 공기를 뒤로 미는 힘이 커지고, 같은 크기의 반작용이 엔진을 앞으로 밀어요. 화살표 길이는 공기 빠르기의 제곱에 비례하게 그렸어요(모형).'
      });
    } else if (simOn) {
      out.push({ label: '조작', value: '레버를 놓았어요. 순항 빠르기까지 천천히 돌아간 뒤 자동 움직임으로 이어져요.' });
    }
    if (stage === 3) {
      out.push({ label: '압축기', value: '날개가 공기에 일을 함' });
      out.push({ label: '터빈', value: '가스가 날개에 일을 함' });
    }
    const principle = [
      '엔진이 공기를 뒤로 밀면 공기는 엔진을 앞으로 밀어요. 엔진에서 나온 공기가 뒤의 바깥 공기를 밀어야 하는 것은 아니에요.',
      '바깥 길의 공기도 엔진이 뒤로 밀어요. 안쪽 길의 공기는 압축된 뒤 연소실을 계속 지나며 타고, 뜨거운 가스가 두 뒤 날개를 차례로 돌려요.',
      '맨 뒤 저압 날개는 안쪽 축으로 앞 큰 날개와 저압 압축 날개를 돌려요. 고압 뒤 날개는 속이 빈 바깥 축으로 고압 압축 날개를 돌려요. 두 축은 서로 닿지 않아요.',
      '압축기의 도는 날개는 공기를 밀어요. 터빈의 서 있는 날개는 가스의 방향을 바꾸고, 가스는 도는 뒤 날개를 도는 쪽으로 밀어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '회전을 아주 느리게 하고, 두 축의 빠르기 비를 2배로 정했어요. 실제 날개 수와 줄 수, 빠르기의 비는 엔진마다 달라요. 점의 속도와 간격은 실제 압력을 나타내지 않아요.' });
    const memo2 = [
      '실제 여객기 엔진은 대개 바깥 길의 비율이 이 모형보다 커요. 화살표는 날개와 통 등 여러 곳의 힘을 각각 하나로 모은 것이며, 작용하는 정확한 한 점을 나타내지 않아요.',
      '실제 여객기 엔진은 대개 바깥 길의 비율이 이 모형보다 커요. 앞쪽 절반을 잘라 낸 그림이라 잘린 쪽을 지나는 공기 점은 그리지 않아요.',
      '보기 쉽게 겹친 두 축을 꺼내 위아래로 떼어 놓았어요. 실제 축은 같은 중심선에서 안과 밖으로 겹쳐 있어요.',
      '둥글게 놓인 날개를 펼친 그림이에요. 화살표는 여러 힘 가운데 공기를 밀거나 바퀴를 돌리는 부분만 나타내요.'
    ];
    out.push({ label: '메모', value: memo2[stage]! });
    out.push({ label: '메모', value: '처음에는 시동 장치가 압축기를 돌려 공기를 넣어요. 충분히 빨라진 뒤 연료에 불을 붙이고, 엔진이 스스로 돌면 시동 장치를 멈춰요. 시동 방법은 엔진마다 다를 수 있어요. 날개의 냉각 공기 길, 기름·연료 관, 자세한 축받이는 뺐어요.' });
    return out;
  };
  const views = [
    { pos: [-2.75, 2.5, 4.9] as [number, number, number], target: [0.1, 1.66, 0.1] as [number, number, number] },
    { pos: [-0.45, 2.15, 5.2] as [number, number, number], target: [-0.02, 1.74, 0] as [number, number, number] },
    { pos: [-1.75, 2.75, 5.05] as [number, number, number], target: [0.12, 1.62, 0.3] as [number, number, number] },
    { pos: [0, 1.85, 4.95] as [number, number, number], target: [0, 1.7, 0] as [number, number, number] }
  ];
  return {
    group: g,
    stages: [
      { id: 'look', label: '공기를 뒤로 밀기', hint: '엔진은 공기를 뒤로 밀고, 공기는 엔진을 앞으로 밀어요. 두 화살표의 길이를 비교하세요.', view: views[0]! },
      { id: 'inside', label: '두 길과 엔진 속', hint: '바깥 길과 안쪽 길을 따라가 보세요. 안쪽 공기는 눌린 뒤 연소실을 지나며 빨갛게 바뀌어요.', view: views[1]! },
      { id: 'spools', label: '서로 다른 두 축', hint: '노란 날개를 보며 바퀴 수를 세어 보세요. 주황색 고압 축이 파란 저압 축보다 빨라요.', view: views[2]! },
      { id: 'blades', label: '날개 사이의 공기', hint: '왼쪽에서는 날개가 공기를 밀고, 오른쪽에서는 가스가 도는 날개를 밀어요.', view: views[3]! }
    ],
    setStage,
    controls: [{ id: 'thr', label: '추력', min: 0, max: 100, step: 1, value: 50, unit: '%' }],
    presets: [
      { label: '공회전', values: { thr: 0 } },
      { label: '순항', values: { thr: 50 } },
      { label: '이륙', values: { thr: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'thr') return;
      if (!simOn) {
        simOn = true;
        rate = 1;
      }
      manual = true;
      lever = Math.max(0, Math.min(100, v));
      tgtRate = rateOf(lever);
      // 멈춘 동안에는 레버가 바로 듣게 빠르기를 목표로 둔다(각은 그대로, 빠르기만 바뀜)
      if (lastSpeed <= 0) rate = tgtRate;
      apply();
    },
    resetControls(): void {
      if (!simOn) return;
      manual = false;
      lever = 50;
      tgtRate = 1;
      if (lastSpeed <= 0 || Math.abs(rate - 1) < 1e-3) {
        rate = 1;
        simOn = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      if (simOn) advance(span);
      else tm += span;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
