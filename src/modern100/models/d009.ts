// 009 변기 물탱크 — 손잡이는 사슬로 마개를 들 뿐이고 마개는 속의 공기 때문에 떠 있다가 물이 빠지면 저절로 닫힌다.
// 수면을 따라 움직이는 부레가 지레로 급수 밸브를 여닫아 물이 저절로 채워지고 멈춘다(주기 14 초).
// 설계표 docs/modern100-sheets/009.md · 수면·마개 각·물의 양을 푸는 표와 식은 kit/k009.ts. 부레·밸브·마개·물의 점·이름표가 모두 같은 표를 읽는다.
// 좌표: 세계 좌표(앞이 +z). 물탱크 속은 안쪽 바닥 y 1.70 + h(안쪽 바닥에서 잰 높이).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint, plastic, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k009';
import { boxGeo, named } from '../kit/k001b';

const DEG = Math.PI / 180;
const CUT = 0xf2c79b;
const WY = K.WY;
const hy = (h: number): number => WY + h;
const SX = K.SUPPLY_X;
const SZ = K.SUPPLY_Z;
const FZ = -0.32; // 마개·넘침 관의 중심 z

// ───────────── 모양 도우미 ─────────────
/** (x, z) 다각형을 y0 ~ y1 로 압출 */
function xzPoly(pts: V2[], y0: number, y1: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = shapeFrom(pts.map(([x, z]) => [x, -z] as V2));
  for (const h of holes) {
    const p = new THREE.Path();
    h.forEach(([x, z], i) => (i === 0 ? p.moveTo(x, -z) : p.lineTo(x, -z)));
    p.closePath();
    s.holes.push(p);
  }
  const g = extrude(s, y1 - y0, 0, 24);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** (x, y) 다각형을 z0 ~ z1 로 압출 */
function xyPoly(pts: V2[], z0: number, z1: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = shapeFrom(pts);
  for (const h of holes) {
    const p = new THREE.Path();
    h.forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
    p.closePath();
    s.holes.push(p);
  }
  const g = extrude(s, z1 - z0, 0, 24);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** (z, y) 다각형을 x0 ~ x1 로 압출 */
function zyPoly(pts: V2[], x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), x1 - x0, 0, 24);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
function circlePts(cx: number, cz: number, r: number, n = 32): V2[] {
  const o: V2[] = [];
  for (let i = 0; i < n; i++) o.push([cx + r * Math.cos((i / n) * Math.PI * 2), cz + r * Math.sin((i / n) * Math.PI * 2)]);
  return o;
}
/** 축이 y 인 회전체의 뒤쪽 반(z ≤ cz). x = cx + r sin φ, z = cz + r cos φ 이므로 φ 는 π/2 ~ 3π/2 */
function halfLathe(profile: V2[], cx: number, cz: number, segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs, Math.PI / 2, Math.PI);
  g.translate(cx, 0, cz);
  return g;
}
function fullLathe(profile: V2[], cx: number, cz: number, segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.translate(cx, 0, cz);
  return g;
}
/** 다각형(x, z)을 반평면 z ≥ zmin 으로 자른다(Sutherland–Hodgman) */
function clipZ(pts: V2[], zmin: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const ina = a[1] >= zmin;
    const inb = b[1] >= zmin;
    if (ina) out.push(a);
    if (ina !== inb) {
      const f = (zmin - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * f, zmin]);
    }
  }
  return out;
}
function clipX(pts: V2[], xmin: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const ina = a[0] >= xmin;
    const inb = b[0] >= xmin;
    if (ina) out.push(a);
    if (ina !== inb) {
      const f = (xmin - a[0]) / (b[0] - a[0]);
      out.push([xmin, a[1] + (b[1] - a[1]) * f]);
    }
  }
  return out;
}
/** 뒤쪽 반 고리(안 rIn, 바깥 rOut, 중심 (cx, cz))의 (x, z) 다각형 */
function halfAnnulus(cx: number, cz: number, rIn: number, rOut: number, n = 36): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([cx + rOut * Math.cos(a), cz - rOut * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (i / n) * Math.PI;
    pts.push([cx + rIn * Math.cos(a), cz - rIn * Math.sin(a)]);
  }
  return pts;
}

/** 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게(m463·m466 과 같은 방법) */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix;
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' });
    m.add(twin);
  }
}

function waterMat(color: number, opacity: number, depthWrite: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, transparent: opacity < 1, opacity, depthWrite });
  return m;
}

export default function buildD009(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.2, 4.2));

  // ───────────── 재질 ─────────────
  const matTank = plastic(0xe6edf1, { grain: false });
  const matBack = plastic(0xb9dcf2, { grain: false });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matCeramic = paint(0xeef3f5, { roughness: 0.35, metalness: 0 });
  const matSeat = plastic(0xc3d0d8, { grain: false });
  const matBlue = plastic(0x2f7fd8, { grain: false });
  const matTube = plastic(0xcfd8de, { grain: false });
  const matRed = plastic(0xd8432f, { grain: false });
  const matNavy = plastic(0x3d5a80, { grain: false });
  const matYellow = plastic(0xf2c230, { grain: false });
  const matPurple = plastic(0x7a5fc0, { grain: false });
  const matOrange = plastic(0xf08c1e, { grain: false });
  const matGreen = plastic(0x2fae5a, { grain: false });
  const matMetal = steel({ color: 0xd5dde2 });
  const matChain = steel({ color: 0x5a6670 });
  const matLug = plastic(0x7f8c99, { grain: false });
  // 변기에 고인 물(0·1·2단계 겉 변기와 3단계 단면이 같은 색): 밝은 도자기 속에서도 파랗게 보이게 스스로 빛나는 재질
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x2a86d6, emissive: 0x1a70c0, emissiveIntensity: 0.4, roughness: 0.4, metalness: 0 });

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D, shadow = true): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  // 잘린 면은 부모·이름마다 한 메시로 합친다(그리는 횟수를 줄인다)
  const cutPool = new Map<string, { parent: THREE.Object3D; name: string; geos: THREE.BufferGeometry[] }>();
  const cutBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, parent: THREE.Object3D, name = 'cutCap'): void => {
    const key = `${parent.uuid}|${name}`;
    let e = cutPool.get(key);
    if (!e) {
      e = { parent, name, geos: [] };
      cutPool.set(key, e);
    }
    e.geos.push(boxGeo(x0, x1, y0, y1, z0, z1));
  };
  const cutGeo = (geo: THREE.BufferGeometry, parent: THREE.Object3D, name: string): void => {
    const key = `${parent.uuid}|${name}`;
    let e = cutPool.get(key);
    if (!e) {
      e = { parent, name, geos: [] };
      cutPool.set(key, e);
    }
    e.geos.push(geo);
  };
  /** 물속에 서 있는 고정 부품(마개 받침·넘침 관·밸브)의 잘린 면 — 한 메시 */
  const staticCuts = new THREE.Group();
  staticCuts.name = 'staticCuts';
  g.add(staticCuts);
  const flushCuts = (): void => {
    for (const e of cutPool.values()) {
      const m = named(mesh(e.geos.length === 1 ? e.geos[0]! : merge(e.geos), matCut), e.name);
      m.castShadow = false;
      e.parent.add(m);
    }
    cutPool.clear();
  };

  // ───────────── 물탱크 ─────────────
  const tank = new THREE.Group();
  tank.name = 'tank';
  g.add(tank);
  const cutFaces = new THREE.Group(); // 1단계부터: 앞이 터진 물탱크의 잘린 면
  cutFaces.name = 'tankCutFaces';
  tank.add(cutFaces);
  const lidGroup = new THREE.Group(); // 0단계만: 뚜껑과 앞벽
  lidGroup.name = 'tankClosed';
  tank.add(lidGroup);

  mk(
    merge([
      xzPoly([[-1, -0.86], [1, -0.86], [1, -0.08], [-1, -0.08]], 1.62, 1.7, [circlePts(-0.2, FZ, 0.11, 40), circlePts(SX, SZ, 0.047, 24)]),
      boxGeo(-1.0, -0.94, 1.698, 3.0, -0.86, -0.14),
      boxGeo(-1.0, 1.0, 1.698, 3.0, -0.86, -0.802)
    ]),
    matTank,
    'tankFloor',
    tank
  );
  mk(boxGeo(0.94, 1.0, 1.698, 3.0, -0.86, -0.14), matTank, 'tankSideR', tank);
  mk(boxGeo(-0.94, 0.94, 1.698, 3.0, -0.802, -0.8), matBack, 'tankBackFace', tank, false);
  mk(xyPoly([[-1, 1.698], [1, 1.698], [1, 3.0], [-1, 3.0]], -0.14, -0.08, [circlePts(HANDLE_X(), hy(1.06), 0.025, 24)]), matTank, 'frontWall', lidGroup);
  mk(boxGeo(-1.03, 1.03, 3.0, 3.08, -0.89, -0.05), matTank, 'tankLid', lidGroup);
  cutBox(-1.0, -0.94, 1.698, 3.0, -0.143, -0.14, cutFaces);
  cutBox(0.94, 1.0, 1.698, 3.0, -0.143, -0.14, cutFaces, 'cutSideR');
  cutBox(-1.0, 1.0, 1.62, 1.7, -0.083, -0.08, cutFaces);

  // 앞벽 조각(손잡이 둘레, 1단계부터) + 팔이 얹히는 턱
  const patch = new THREE.Group();
  patch.name = 'frontPatchGroup';
  tank.add(patch);
  mk(
    merge([
      xyPoly([[-1.0, hy(1.0)], [-0.56, hy(1.0)], [-0.56, hy(1.16)], [-1.0, hy(1.16)]], -0.142, -0.08, [circlePts(HANDLE_X(), hy(1.06), 0.025, 24)]),
      boxGeo(-0.6, -0.56, hy(1.02), hy(1.045), -0.463, -0.142)
    ]),
    matTank,
    'frontPatch',
    patch
  );
  cutBox(-1.0, -0.56, hy(1.16), hy(1.16) + 0.002, -0.142, -0.08, patch);
  cutBox(-1.0, -0.56, hy(1.0) - 0.002, hy(1.0), -0.142, -0.08, patch);
  cutBox(-0.56, -0.558, hy(1.0), hy(1.16), -0.142, -0.08, patch);

  // ───────────── 손잡이 묶음(안팎이 한 몸) ─────────────
  const handleGroup = new THREE.Group();
  handleGroup.name = 'handleGroup';
  handleGroup.position.set(K.HANDLE.x, hy(K.HANDLE.h), 0);
  g.add(handleGroup);
  {
    const sh = new THREE.CylinderGeometry(0.022, 0.022, 0.45, 20);
    sh.rotateX(Math.PI / 2);
    sh.translate(0, 0, -0.245);
    // 안쪽 팔: 끝에 작은 고리
    const arm = shapeFrom([[0, -0.015], [K.HANDLE.len, -0.015], [K.HANDLE.len + 0.012, -0.015], [K.HANDLE.len + 0.02, 0], [K.HANDLE.len + 0.012, 0.015], [K.HANDLE.len, 0.015], [0, 0.015]]);
    {
      const p = new THREE.Path();
      p.absarc(K.HANDLE.len, 0, 0.007, 0, Math.PI * 2, true);
      arm.holes.push(p);
    }
    const ag = extrude(arm, 0.024, 0, 12);
    ag.translate(0, 0, -0.45);
    mk(ag, matPurple, 'tripArm', handleGroup);
    // 바깥 손잡이: 축에서 왼쪽으로 0.30
    const hg = extrude(shapeFrom([[-0.3, -0.03], [-0.02, -0.03], [-0.02, 0.03], [-0.3, 0.03]]), 0.035, 0.004, 4);
    hg.translate(0, 0, -0.0375);
    mk(merge([hg, sh]), matMetal, 'tankHandle', handleGroup);
  }

  // ───────────── 마개 받침 · 넘침 관 · 마개 ─────────────
  const flapBase = new THREE.Group();
  flapBase.name = 'flapBase';
  g.add(flapBase);
  const baseCuts = staticCuts;
  {
    const geos: THREE.BufferGeometry[] = [
      boxGeo(-0.57, -0.31, hy(-0.002), hy(0.012), -0.47, FZ),
      boxGeo(-0.452, -0.31, hy(0.052), hy(0.1), -0.47, FZ),
      boxGeo(-0.57, -0.548, hy(0.01), hy(0.1), -0.47, FZ),
      boxGeo(-0.09, -0.03, hy(-0.002), hy(0.1), -0.47, FZ),
      boxGeo(-0.57, -0.31, hy(0), hy(0.1), -0.47, -0.458)
    ];
    // 마개 자리 둘레의 반 고리(안 0.11, 바깥 0.17): 왼쪽은 h 0.012 ~ 0.052 를 비워 넘침 관에서 오는 통로로
    const ring = clipZ(halfAnnulus(-0.2, FZ, 0.11, 0.17), -0.47);
    geos.push(xzPoly(ring, hy(0), hy(0.012)), xzPoly(ring, hy(0.052), hy(0.1)));
    const mid = clipX(ring, -0.31);
    if (mid.length > 2) geos.push(xzPoly(mid, hy(0.012), hy(0.052)));
    mk(merge(geos), matNavy, 'valveBase', flapBase);
    cutBox(-0.57, -0.31, hy(-0.002), hy(0.012), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.452, -0.31, hy(0.052), hy(0.1), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.57, -0.548, hy(0.01), hy(0.1), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.09, -0.03, hy(-0.002), hy(0.1), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.37, -0.31, hy(0), hy(0.012), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.37, -0.31, hy(0.052), hy(0.1), FZ, FZ + 0.003, baseCuts);
    cutBox(-0.09, -0.03, hy(0), hy(0.1), FZ, FZ + 0.003, baseCuts);
    // 경첩을 받치는 작은 받침
    mk(boxGeo(-0.455, -0.42, hy(0.1), hy(0.18), -0.455, -0.435), matNavy, 'hingePost', flapBase);
  }
  const overflow = new THREE.Group();
  overflow.name = 'overflowGroup';
  g.add(overflow);
  mk(halfLathe(tubeProfile(0.035, 0.05, hy(0.05), hy(0.97)), -0.5, FZ), matYellow, 'overflowTube', overflow);
  cutBox(-0.55, -0.535, hy(0.05), hy(0.97), FZ, FZ + 0.003, staticCuts);
  cutBox(-0.465, -0.45, hy(0.05), hy(0.97), FZ, FZ + 0.003, staticCuts);

  // 마개 묶음(경첩)
  const flapGroup = new THREE.Group();
  flapGroup.name = 'flapGroup';
  flapGroup.position.set(K.HINGE.x, hy(K.HINGE.h), FZ);
  g.add(flapGroup);
  {
    const disc = new THREE.CylinderGeometry(0.14, 0.14, 0.025, 40, 1, false, Math.PI / 2, Math.PI);
    disc.translate(0.22, -0.0475, 0);
    cutBox(0.08, 0.36, -0.06, -0.035, 0, 0.003, flapGroup, 'flapCut');
    // 공기통: 아래쪽 반구 껍질(안 0.065, 바깥 0.085)
    const bulb: V2[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * (Math.PI / 2);
      bulb.push([0.085 * Math.cos(a), 0.085 * Math.sin(a)]);
    }
    for (let i = 12; i >= 0; i--) {
      const a = -Math.PI / 2 + (i / 12) * (Math.PI / 2);
      bulb.push([0.065 * Math.cos(a), 0.065 * Math.sin(a)]);
    }
    const bg = lathe(bulb, 32, Math.PI / 2, Math.PI, 60);
    bg.translate(0.22, -0.06, 0);
    {
      const s = new THREE.Shape();
      s.absarc(0, 0, 0.085, Math.PI, Math.PI * 2, false);
      s.absarc(0, 0, 0.065, Math.PI * 2, Math.PI, true);
      s.closePath();
      const cg = new THREE.ShapeGeometry(s, 16);
      cg.translate(0.22, -0.06, 0.002);
      cutGeo(cg, flapGroup, 'flapCut');
      const ps = new THREE.Shape();
      ps.absarc(0, 0, 0.065, Math.PI, Math.PI * 2, false);
      ps.closePath();
      const pg = new THREE.ShapeGeometry(ps, 16);
      pg.translate(0.22, -0.06, 0.004);
      const pm = new THREE.MeshStandardMaterial({ color: 0xfff3bf, roughness: 0.6, metalness: 0, transparent: true, opacity: 0.95 });
      const pocket = named(mesh(pg, pm), 'airPocket');
      pocket.castShadow = false;
      flapGroup.add(pocket);
    }
    // 마개 팔: (0,0) → (0.10,−0.02) → (0.385,−0.040), 높이 0.024, z −0.13 ± 0.008
    const armPts: V2[] = [[0, 0], [0.1, -0.02], [0.385, -0.04]];
    const L: V2[] = [];
    const R: V2[] = [];
    for (let i = 0; i < armPts.length; i++) {
      const p = armPts[i]!;
      const a = armPts[Math.max(0, i - 1)]!;
      const b = armPts[Math.min(armPts.length - 1, i + 1)]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy);
      const nx = -dy / l;
      const ny = dx / l;
      L.push([p[0] + nx * 0.012, p[1] + ny * 0.012]);
      R.push([p[0] - nx * 0.012, p[1] - ny * 0.012]);
    }
    const ag = extrude(shapeFrom([...L, ...R.reverse()]), 0.016, 0, 2);
    ag.translate(0, 0, -0.13);
    mk(merge([disc, bg, ag]), matRed, 'flapper', flapGroup);
    // 경첩 축
    const hp = new THREE.CylinderGeometry(0.012, 0.012, 0.15, 14);
    hp.rotateX(Math.PI / 2);
    hp.translate(0, 0, -0.075);
    mk(hp, matMetal, 'hingePin', flapGroup);
  }

  // ───────────── 사슬 ─────────────
  const LINK_N = 28;
  const linkGeo = (): THREE.BufferGeometry => {
    const sh = stadiumShape(-0.0102, 0, 0.0102, 0, 0.0108);
    const hole = stadiumShape(-0.0054, 0, 0.0054, 0, 0.0048);
    sh.holes.push(hole);
    return extrude(sh, 0.0072, 0, 8);
  };
  const chain = new THREE.InstancedMesh(linkGeo(), matChain, LINK_N - 1);
  chain.name = 'chain';
  chain.frustumCulled = false;
  chain.castShadow = false;
  g.add(chain);
  const chainLink3 = named(mesh(linkGeo(), matChain), 'chainLink3'); // 안쪽 팔 끝에서 세 번째 고리(이름표 지시선 자리)
  chainLink3.castShadow = false;
  g.add(chainLink3);

  // ───────────── 급수관 · 급수 밸브 ─────────────
  const valve = new THREE.Group();
  valve.name = 'valveGroup';
  g.add(valve);
  const supplyFull = new THREE.Group(); // 0단계: 바깥에서 본 급수관
  supplyFull.name = 'supplyFull';
  g.add(supplyFull);
  const valveCuts = staticCuts;
  mk(fullLathe(tubeProfile(0.035, 0.045, 0.18, 1.62), SX, SZ), matBlue, 'riserFull', supplyFull);
  mk(fullLathe(tubeProfile(0.047, 0.08, 1.59, 1.622), SX, SZ), matLug, 'pipeNutFull', supplyFull);
  mk(halfLathe(tubeProfile(0.035, 0.045, 0.18, hy(0.8)), SX, SZ), matBlue, 'riser', valve);
  mk(halfLathe(tubeProfile(0.047, 0.08, 1.59, 1.622), SX, SZ), matLug, 'pipeNut', g);
  cutBox(SX - 0.045, SX - 0.035, 0.18, hy(0.8), SZ, SZ + 0.003, valveCuts);
  cutBox(SX + 0.035, SX + 0.045, 0.18, hy(0.8), SZ, SZ + 0.003, valveCuts);
  cutBox(SX - 0.1, SX - 0.085, hy(0.12), hy(0.942), SZ, SZ + 0.003, valveCuts);
  cutBox(SX + 0.085, SX + 0.1, hy(0.12), hy(0.942), SZ, SZ + 0.003, valveCuts);
  cutBox(SX - 0.1, SX - 0.022, hy(0.94), hy(0.96), SZ, SZ + 0.003, valveCuts);
  cutBox(SX + 0.022, SX + 0.1, hy(0.94), hy(0.96), SZ, SZ + 0.003, valveCuts);
  {
    const feet: THREE.BufferGeometry[] = [];
    for (const c of [135, 180, 225]) {
      const fg = lathe(tubeProfile(0.084, 0.11, hy(-0.002), hy(0.14)), 4, (c - 10) * DEG, 20 * DEG, 60);
      fg.translate(SX, 0, SZ);
      feet.push(fg);
    }
    // 바깥 통 + 윗판 + 발 셋(같은 재질)을 한 메시로
    mk(merge([halfLathe(tubeProfile(0.085, 0.1, hy(0.12), hy(0.942)), SX, SZ), halfLathe(tubeProfile(0.022, 0.1, hy(0.94), hy(0.96)), SX, SZ), ...feet]), matTube, 'valveTube', valve);
  }
  // 누름대(위아래로만 움직임)
  const plunger = new THREE.Group();
  plunger.name = 'plunger';
  g.add(plunger);
  {
    const disc = new THREE.CylinderGeometry(0.055, 0.055, 0.02, 32);
    disc.translate(SX, hy(0.81), SZ);
    mk(disc, plastic(0x1b1d21, { grain: false }), 'plungerDisc', plunger);
    const stem = new THREE.CylinderGeometry(0.018, 0.018, 0.182, 20);
    stem.translate(SX, hy(0.909), SZ);
    const head = new THREE.CylinderGeometry(0.04, 0.04, 0.015, 28);
    head.translate(SX, hy(1.0045), SZ);
    mk(merge([stem, head]), matGreen, 'plungerStem', plunger);
  }
  // 지레 받침 판 둘과 핀
  const lugs = new THREE.Group();
  lugs.name = 'floatLugs';
  g.add(lugs);
  {
    const poly: V2[] = [[0.663, hy(0.88)], [0.72, hy(0.88)], [0.72, hy(0.96)], [0.69, hy(1.05)], [0.64, hy(1.05)], [0.64, hy(0.99)]];
    mk(merge([xyPoly(poly, SZ - 0.045, SZ - 0.03), xyPoly(poly, SZ + 0.03, SZ + 0.045)]), matLug, 'floatLug', lugs);
    const pin = new THREE.CylinderGeometry(0.014, 0.014, 0.094, 16);
    pin.rotateX(Math.PI / 2);
    pin.translate(K.PIN.x, hy(K.PIN.h), SZ);
    mk(pin, matMetal, 'floatPin', lugs);
  }
  // 부레 묶음
  const floatGroup = new THREE.Group();
  floatGroup.name = 'floatGroup';
  floatGroup.position.set(K.PIN.x, hy(K.PIN.h), K.PIN.z);
  g.add(floatGroup);
  {
    const pin = new THREE.CylinderGeometry(0.02, 0.02, 0.044, 16);
    pin.rotateX(Math.PI / 2);
    pin.translate(0.12, 0, 0);
    mk(merge([boxGeo(-1.0, 0.12, -0.013, 0.013, -0.02, 0.02), pin]), matOrange, 'floatArm', floatGroup);
    const ball = new THREE.SphereGeometry(0.12, 36, 24);
    ball.translate(-1.0, 0, 0);
    mk(ball, matOrange, 'floatBall', floatGroup);
  }
  // 보충 물 관(맑은 재질) + 고정쇠 둘
  {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i + 1 < K.REFILL_PTS.length; i++) {
      const a = K.REFILL_PTS[i]!;
      const b = K.REFILL_PTS[i + 1]!;
      curve.add(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)));
    }
    const tm = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false });
    const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, 120, 0.018, 10, false)];
    for (let i = 1; i + 1 < K.REFILL_PTS.length; i++) {
      const s = new THREE.SphereGeometry(0.018, 10, 8);
      s.translate(...K.REFILL_PTS[i]!);
      parts.push(s);
    }
    const rt = mk(merge(parts), tm, 'refillTube', g, false);
    rt.renderOrder = 4;
    mk(merge([boxGeo(0.28, 0.32, hy(1.07), hy(1.11), -0.802, -0.788), boxGeo(-0.22, -0.18, hy(1.07), hy(1.11), -0.802, -0.788)]), matLug, 'refillClipL', g, false);
  }

  // ───────────── 물탱크의 물 ─────────────
  const water = new THREE.Group();
  water.name = 'tankWater';
  g.add(water);
  const unitBox = (x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry => boxGeo(x0, x1, 0, 1, z0, z1);
  const waterBack = mesh(unitBox(-0.939, 0.939, -0.799, -0.789), waterMat(0x8cc8f0, 1, true));
  waterBack.name = 'waterBack';
  const waterBody = mesh(unitBox(-0.938, 0.938, -0.788, -0.142), waterMat(0x3f9fe8, 0.18, false));
  waterBody.name = 'waterBody';
  waterBody.renderOrder = 1;
  const surfaceSheet = mesh(boxGeo(-0.938, 0.938, -0.003, 0.003, -0.788, -0.142), waterMat(0x4aa8ee, 0.45, false));
  surfaceSheet.name = 'surfaceSheet';
  surfaceSheet.renderOrder = 2;
  const surfaceLine = mesh(boxGeo(-0.938, 0.938, -0.006, 0.006, -0.146, -0.138), waterMat(0x1f7fd0, 1, true));
  surfaceLine.name = 'surfaceLine';
  for (const m of [waterBack, waterBody, surfaceSheet, surfaceLine]) {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    water.add(m);
  }
  waterBack.position.y = waterBody.position.y = WY;

  // ───────────── 변기 겉(0·1·2 단계) ─────────────
  const bowlWhole = new THREE.Group();
  bowlWhole.name = 'bowlWhole';
  g.add(bowlWhole);
  {
    const prof: V2[] = [[0.28, 0.178], [0.3, 0.4], [0.46, 0.78], [0.64, 1.2], [0.68, 1.42], [0.68, 1.5], [0.54, 1.5], [0.53, 1.24], [0.3, 0.88], [0, 0.8]];
    const boG = lathe(prof, 56);
    boG.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 1.25));
    boG.translate(0, 0, 1.0);
    const pedG = zyPoly([[-0.45, 0.178], [-0.45, 0.8], [-0.78, 1.3], [-0.78, 1.622], [0.12, 1.622], [0.12, 1.5], [0.3, 1.5], [0.3, 0.178]], -0.3, 0.3);
    mk(merge([boG, pedG]), matCeramic, 'bowlOuter', bowlWhole);
    const seat = mk(lathe(tubeProfile(0.53, 0.69, 1.498, 1.54), 56), matSeat, 'seatRing', bowlWhole);
    const poolG = new THREE.CylinderGeometry(0.31, 0.31, 0.004, 48);
    poolG.translate(0, 0.878, 0);
    const pool = mk(poolG, poolMat, 'poolWhole', bowlWhole, false);
    setMM(pool, { kind: 'flow' });
    for (const m of [seat, pool]) {
      m.position.z = 1.0;
      m.scale.z = 1.25;
    }
    mk(boxGeo(-0.1, 0.1, 1.25, 1.33, 0.335, 0.345), plastic(0x2a3138, { grain: false }), 'bowlMouth', bowlWhole, false);
  }

  // ───────────── 변기 단면(3 단계) ─────────────
  const bowlSection = new THREE.Group();
  bowlSection.name = 'bowlSection';
  g.add(bowlSection);
  const P1: V2[] = [[-0.45, 0.18], [-0.45, 0.8], [-0.78, 1.3], [-0.78, 1.62], [-0.43, 1.62], [-0.43, 1.28], [0.34, 1.24], [0.625, 0.88], [0.799, 0.651], [0.71, 0.603], [0.66, 0.58], [0.62, 0.585], [0.556, 0.613], [0.499, 0.659], [0.432, 0.752], [0.354, 0.851], [0.28, 0.94], [0.181, 1.022], [0.086, 1.061], [-0.025, 1.07], [-0.129, 1.033], [-0.21, 0.965], [-0.27, 0.859], [-0.293, 0.747], [-0.303, 0.639], [-0.3, 0.18]];
  const U: V2[] = [[0.881, 0.469], [0.809, 0.429], [0.696, 0.384], [0.565, 0.393], [0.455, 0.441], [0.348, 0.528], [0.267, 0.638], [0.199, 0.725], [0.132, 0.805], [0.084, 0.847], [0.034, 0.868], [-0.001, 0.872]];
  const P2: V2[] = [...U, [-0.026, 0.861], [-0.06, 0.833], [-0.079, 0.798], [-0.094, 0.72], [-0.104, 0.632], [-0.1, 0.18], [1.05, 0.18], [1.15, 0.5], [1.55, 0.95], [1.85, 1.35], [1.85, 1.5], [1.66, 1.5], [1.62, 1.25], [1.32, 0.8], [1.05, 0.56]];
  const P4: V2[] = [[-0.21, 1.62], [-0.21, 1.38], [0.34, 1.34], [0.34, 1.5], [0.12, 1.5], [0.12, 1.62]];
  {
    const sec = (p: V2[], name: string): THREE.Mesh => {
      const m = mk(zyPoly(p, -0.4, -0.002), matCeramic, name, bowlSection);
      return m;
    };
    sec(P1, 'bowlBack');
    sec(P2, 'bowlFront');
    sec(P4, 'bowlCeil');
    const caps = merge([P1, P2, P4].map((p) => zyPoly(p, -0.002, 0)));
    mk(caps, matCut, 'sectionCut', bowlSection, false);
    const outline: V2[] = [[-0.78, 1.62], [-0.78, 1.3], [-0.45, 0.8], [-0.45, 0.18], [1.05, 0.18], [1.15, 0.5], [1.55, 0.95], [1.85, 1.35], [1.85, 1.5], [0.12, 1.5], [0.12, 1.62]];
    mk(zyPoly(outline, -0.42, -0.399), plastic(0xd6ebf7, { grain: false }), 'sectionBackPlate', bowlSection, false);
    const poolPts: V2[] = [[0.625, 0.88], [0.799, 0.651], [0.71, 0.603], [0.66, 0.58], [0.62, 0.585], [0.556, 0.613], [0.499, 0.659], [0.432, 0.752], [0.354, 0.851], [0.331, 0.88], [-0.001, 0.88], ...[...U].reverse(), [1.05, 0.56], [1.32, 0.8], [1.373, 0.88]];
    mk(zyPoly(poolPts, -0.398, -0.01), poolMat, 'poolSection', bowlSection, false);
    const dh = new THREE.CylinderGeometry(0.1, 0.1, 0.004, 36);
    dh.translate(-0.2, 0.18, -0.2);
    mk(dh, plastic(0x2a3138, { grain: false }), 'drainHole', bowlSection, false);
  }

  // ───────────── 물의 점 · 이어진 물줄기 ─────────────
  const flowG = new THREE.Group();
  flowG.name = 'flows';
  g.add(flowG);
  const dotMesh = (name: string, color: number, cap: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0 }), cap);
    im.name = name;
    im.castShadow = false;
    im.frustumCulled = false;
    im.count = 0;
    im.userData.noAO = true;
    setMM(im, { kind: 'flow' });
    flowG.add(im);
    return im;
  };
  const outDots = dotMesh('outDots', 0x1f6fd0, 200);
  const inDots = dotMesh('inDots', 0x0f8fd0, 140);
  const RIB_N = 40;
  const ribbon = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4aa8ee, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.75, depthWrite: false }), RIB_N);
  ribbon.name = 'flowRibbon';
  ribbon.castShadow = false;
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 2;
  ribbon.userData.noAO = true;
  setMM(ribbon, { kind: 'flow' });
  flowG.add(ribbon);

  // ───────────── 화살표 ─────────────
  const arrowRoot = new THREE.Group();
  arrowRoot.name = 'arrows';
  g.add(arrowRoot);
  interface Arrow {
    grp: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
  }
  const makeArrow = (color: number, name: string): Arrow => {
    const grp = new THREE.Group();
    grp.name = name;
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0, transparent: true, depthTest: false, depthWrite: false }); // transparent: 물·마개보다 나중에 그려 화살촉이 묻히지 않게
    const sg = new THREE.CylinderGeometry(0.011, 0.011, 1, 10);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.5, 0, 0);
    const hg = new THREE.ConeGeometry(0.03, 0.06, 14);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(0.03, 0, 0);
    const shaft = mesh(sg, m);
    const head = mesh(hg, m);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    grp.add(shaft, head);
    grp.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
    setMM(grp, { kind: 'arrow' });
    arrowRoot.add(grp);
    return { grp, shaft, head };
  };
  const arrHand = makeArrow(0x7a4fd0, 'handPush');
  const arrBulb = makeArrow(0x2fae5a, 'bulbLift');
  const arrPress = makeArrow(0xf08c1e, 'waterPress');
  const arrBall = makeArrow(0x2fae5a, 'ballLift');
  const arrSupply = makeArrow(0x35d6ff, 'supplyPush'); // 파란 속 관 위에서 보이게 밝은 하늘색
  const arrArm = makeArrow(0xf08c1e, 'armPush');
  /** 방향 ang(라디안, +x 기준 xy 평면) · 꼬리나 끝을 (px, py, pz)에. 길이는 가까이 보는 2단계에서 짧게 */
  const placeArrow = (a: Arrow, px: number, py: number, pz: number, ang: number, tip: boolean, len = 0.18, k = 1): void => {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const sx = tip ? px - dx * len : px;
    const sy = tip ? py - dy * len : py;
    a.grp.position.set(sx, sy, pz);
    a.grp.rotation.z = ang;
    a.grp.scale.setScalar(k);
    const ll = Math.max(len / k, 0.07);
    a.shaft.scale.x = ll - 0.05;
    a.head.position.x = ll - 0.05;
    a.grp.visible = true;
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    key: string;
    text: string;
    /** 단계 → [자리, 지시선 대상 이름] */
    st: Record<number, [[number, number, number], string]>;
    /** 움직임을 따라가는 방식: ball(부레 전부), half(마개 움직임의 절반) */
    follow?: 'ball' | 'half';
  }
  const TAGS: TagDef[] = [
    { key: 'handle', text: '물탱크 손잡이', st: { 0: [[-1.9, 2.77, 0.87], 'tankHandle'], 1: [[-1.2, 3.02, -0.54], 'tankHandle'] } },
    { key: 'tankBody', text: '물탱크', st: { 0: [[1.54, 2.64, -1.28], 'frontWall'] } },
    { key: 'bowl', text: '변기', st: { 0: [[-1.47, 0.91, 1.34], 'bowlOuter'] } },
    { key: 'supply', text: '급수관', st: { 0: [[1.83, 1.2, -0.89], 'riserFull'], 3: [[1.47, 1.75, -1.07], 'riser'] } },
    { key: 'refill', text: '보충 물 관', st: { 1: [[-0.35, 3.28, -0.58], 'refillClipL'] } },
    { key: 'floatArm', text: '부레 팔(지레)', st: { 1: [[0.38, 3.28, -0.62], 'floatArm'], 2: [[-0.2, 2.97, -0.7], 'floatArm'] } },
    { key: 'valveTube', text: '급수 밸브', st: { 1: [[1.13, 3.28, -0.67], 'valveTube'] } },
    { key: 'chain', text: '사슬', st: { 1: [[0.15, 2.9, -0.55], 'chainLink3'] } },
    { key: 'overflow', text: '넘침 관', st: { 1: [[-1.18, 2.19, -0.37], 'overflowTube'] } },
    { key: 'ball', text: '부레', st: { 1: [[-0.77, 2.52, -0.44], 'floatBall'] }, follow: 'ball' },
    { key: 'flapper', text: '고무 마개', st: { 1: [[0.19, 1.57, -0.35], 'flapper'], 3: [[-1.28, 1.78, 1.79], 'flapper'] }, follow: 'half' },
    { key: 'air', text: '속의 공기', st: { 1: [[-0.56, 1.53, -0.3], 'airPocket'] }, follow: 'half' },
    { key: 'pin', text: '지렛대 받침', st: { 2: [[0.52, 2.97, -0.67], 'floatPin'] } },
    { key: 'plunger', text: '누름대', st: { 2: [[1.12, 2.97, -0.69], 'plungerStem'] } },
    { key: 'disc', text: '고무 원판', st: { 2: [[1.17, 2.74, -0.62], 'plungerDisc'] } },
    { key: 'mouth', text: '물 나오는 입', st: { 2: [[1.2, 2.54, -0.57], 'riser'] } },
    { key: 'rising', text: '올라오는 물', st: { 2: [[1.2, 2.34, -0.53], 'riser'] } },
    { key: 'falling', text: '내려가는 물', st: { 2: [[1.2, 2.14, -0.52], 'valveTube'] } },
    { key: 'channel', text: '변기로 가는 물길', st: { 3: [[-1.0, 1.62, 0.5], 'bowlCeil'] } },
    { key: 'pool', text: '변기 물', st: { 3: [[-1.0, 1.0, 1.7], 'poolSection'] } },
    { key: 'weir', text: '넘어가는 턱', st: { 3: [[1.39, 1.04, -0.79], 'bowlFront'] } },
    { key: 'drain', text: '하수관', st: { 3: [[1.47, 0.4, -0.71], 'drainHole'] } }
  ];
  const TAG_SCALE = [0.72, 0.46, 0.44, 0.62];
  const tagWrap: Record<string, THREE.Group> = {};
  const tagSprite: Record<string, THREE.Sprite> = {};
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.key}`;
    const sp = tag(d.text, new THREE.Vector3(0, 0, 0));
    const first = Object.values(d.st)[0]!;
    w.add(leaderTo(sp, first[1]));
    const p0 = first[0];
    w.position.set(p0[0], p0[1], p0[2]);
    tagRoot.add(w);
    tagWrap[d.key] = w;
    tagSprite[d.key] = sp;
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const W = K.newWater();
  const eE = [0, 0];
  const eB = [0, 0];
  const tmpP = [0, 0, 0];
  const dummy = new THREE.Object3D();
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const AX_Z = new THREE.Vector3(0, 0, 1);
  const AX_X = new THREE.Vector3(1, 0, 0);
  const tubL = K.dynPoly(K.TUB_N);
  const tubR = K.dynPoly(K.TUB_N);
  const refillPath = K.dynPoly(K.REFILL_N);
  K.fillRefill(refillPath, 0.05);
  const LEND = K.COMMON.total + refillPath.total;
  const refTotal = refillPath.total;

  // 마개 공기통 중심의 처음 자세(γ = 0)와 부레 중심의 처음 자세(h = 0.90)
  const bulbCenter = (gm: number, out: number[]): void => {
    out[0] = K.HINGE.x + 0.22 * Math.cos(gm) + 0.06 * Math.sin(gm);
    out[1] = K.HINGE.h + 0.22 * Math.sin(gm) - 0.06 * Math.cos(gm);
  };
  const bulb0 = [0, 0];
  bulbCenter(0, bulb0);
  const ball0 = [K.PIN.x - Math.cos(K.floatPhi(K.HFULL)), K.PIN.h + Math.sin(K.floatPhi(K.HFULL))];
  const bulbNow = [0, 0];

  // ───────────── 조작: 물 내림 손잡이를 누른 정도(%) ─────────────
  // 손잡이 → 사슬 → 마개의 같은 식(chainGamma)을 쓰되 손잡이 각 δ = 17.5°·누름을 학생이 정한다. 사슬이 팽팽해지는 깊이(PRESS_TRIG)를 넘기는 순간
  // 마개가 들려 물이 빠지기 시작한다(그 시각 tf 부터 새 수면 표를 읽는다). 그 아래로 살짝 누르면 마개는 그대로. 물의 양·마개·점 수는
  // (시각 − tf)와 조작 값(누른 깊이 pk, 뗀 때 tr)만으로 정해진다. 손을 떼도 마개는 물이 거의 빠질 때까지 떠 있다가 닫히고, 누른 채면 사슬이 닫히지 못하게 잡는다.
  interface Seg {
    kind: 'idle' | 'man';
    /** 자동에서 넘어올 때의 처음 마개 각(없으면 −1)과 처음 상태(0 보통, 1 닫혀 있음, 2 닫히는 중) */
    g0: number;
    mode: number;
    tab: K.WaterTable;
    /** 이 표의 시각 0 이 놓인 시각 */
    tf: number;
    /** 이 표가 시작할 때까지 마개·밸브를 지난 점의 수 */
    nO: number;
    nV: number;
    prev: Seg | null;
    /** 앞 점이 자동 움직임의 점인가(자동에서 넘어온 경우) */
    base: boolean;
    h0: number;
    pk: number;
    tr: number;
  }
  const CTL0 = { press: 0 };
  const ctl = { press: CTL0.press };
  const tabIdle = K.buildIdle();
  let manual = false;
  let armed = true; // 손을 뗀 상태(다음에 누르면 새로 누른 것)
  let resetting = false; // 「자동으로 보기」를 누른 뒤 지금 흐름이 끝나 자동에 이어 붙을 때까지
  let resetT = 0;
  let resetP0 = 0;
  let resetEnd = 0; // 이 시각(tm)이 지나 가득 찬 뒤 자동으로 넘어간다
  const rebuild = (s: Seg): void => {
    s.tab = K.buildManual(s.h0, s.pk, s.tr, s.g0, s.mode);
  };
  let seg: Seg = { kind: 'idle', g0: -1, mode: 0, tab: tabIdle, tf: 0, nO: 0, nV: 0, prev: null, base: true, h0: K.HFULL, pk: 0, tr: Infinity };
  const W3 = K.newWater();
  const sampleW = (t: number, out: K.Water): K.Water => (manual ? K.atTab(seg.tab, t - seg.tf, out) : K.at(t, out));
  const cntO = (t: number): number => (manual ? seg.nO + K.cumTab(seg.tab, seg.tab.cumO, t - seg.tf) : K.countO(t));
  const cntV = (t: number): number => (manual ? seg.nV + K.cumTab(seg.tab, seg.tab.cumV, t - seg.tf) : K.countV(t));
  const crossSeg = (k: number, isO: boolean): number => {
    let s: Seg | null = seg;
    while (s) {
      const n0 = isO ? s.nO : s.nV;
      if (k > n0) return s.tf + K.crossTab(s.tab, isO ? s.tab.cumO : s.tab.cumV, k - n0);
      if (s.base && !s.prev) return isO ? K.crossO(k) : K.crossV(k);
      s = s.prev;
    }
    return -1e9;
  };
  const xO = (k: number): number => (manual ? crossSeg(k, true) : K.crossO(k));
  const xV = (j: number): number => (manual ? crossSeg(j, false) : K.crossV(j));
  /** 마개가 완전히 닫혀 다시 누를 수 있는가 */
  const canTrigger = (): boolean => {
    if (seg.kind === 'idle') return true;
    return seg.tab.tc > -0.5 && tm - seg.tf >= seg.tab.tc + 0.25;
  };
  const startFlush = (): void => {
    const h0 = K.atTab(seg.tab, tm - seg.tf, W3).h;
    const pk = ctl.press / 100;
    const ns: Seg = { kind: 'man', g0: -1, mode: 0, tab: K.buildManual(h0, pk, Infinity), tf: tm, nO: cntO(tm), nV: cntV(tm), prev: seg, base: false, h0, pk, tr: Infinity };
    let c: Seg | null = ns;
    for (let i = 0; i < 3 && c; i++) c = c.prev;
    if (c) c.prev = null;
    seg = ns;
  };
  /** 누른 정도가 바뀔 때마다: 팽팽해지면 새로 시작, 놓으면 뗀 때를 적고, 처음 0.5 초는 더 깊이 누른 값을 따라간다 */
  const reactPress = (): void => {
    const p = ctl.press / 100;
    const on = p > K.PRESS_TRIG;
    if (!on) {
      armed = true;
      if (seg.kind === 'man' && !Number.isFinite(seg.tr)) {
        seg.tr = tm - seg.tf;
        rebuild(seg);
      }
      return;
    }
    if (armed) {
      armed = false;
      if (canTrigger()) startFlush();
      else if (seg.kind === 'man' && Number.isFinite(seg.tr) && (seg.tab.tc < -0.5 || tm - seg.tf < seg.tab.tc)) {
        seg.tr = Infinity; // 마개가 닫히기 전에 다시 누르면 다시 잡는다
        rebuild(seg);
      }
    }
    if (seg.kind === 'man' && tm - seg.tf < 0.5 && p > seg.pk + 1e-9) {
      seg.pk = p;
      rebuild(seg);
    }
  };

  const setStageVis = (): void => {
    const s = stage;
    lidGroup.visible = s === 0;
    cutFaces.visible = s >= 1;
    patch.visible = s >= 1;
    bowlWhole.visible = s !== 3;
    bowlSection.visible = s === 3;
    supplyFull.visible = s === 0;
    for (const o of [valve.getObjectByName('riser'), g.getObjectByName('pipeNut')]) if (o) o.visible = s >= 1;
    valveCuts.visible = true;
    inDots.visible = s >= 1;
    for (const d of TAGS) {
      const st = d.st[s];
      tagWrap[d.key]!.visible = st !== undefined;
      if (st) {
        tagWrap[d.key]!.position.set(...st[0]);
        const sc = TAG_SCALE[s]!;
        tagWrap[d.key]!.scale.set(sc, sc, 1);
        tagSprite[d.key]!.userData.leaderTarget = st[1];
      }
    }
    // 오른쪽 옆벽이 3단계 구도에서 속을 가리면 숨긴다(앞이 터진 물탱크를 비스듬히 보므로)
    const sr = tank.getObjectByName('tankSideR');
    if (sr) sr.visible = s !== 3;
    const csr = cutFaces.getObjectByName('cutSideR');
    if (csr) csr.visible = s !== 3;
    for (const a of [arrHand, arrBulb, arrPress, arrBall, arrSupply, arrArm]) a.grp.visible = false;
  };

  const apply = (): void => {
    const t = K.mod(tm, K.T);
    sampleW(tm, W);
    const h = W.h;
    // 조작 중에는 손잡이가 사슬로 마개를 끌어올린 각도 함께(사슬이 느슨하면 0)
    const gm = manual ? Math.max(W.g, K.gammaChain(ctl.press / 100)) : W.g;
    // 물
    waterBack.scale.y = waterBody.scale.y = Math.max(h, 1e-4);
    surfaceSheet.position.y = surfaceLine.position.y = WY + h;
    // 손잡이 · 마개 · 부레 · 밸브
    const delta = manual ? (K.HANDLE.max * ctl.press) / 100 : K.handleDelta(t);
    handleGroup.rotation.z = delta;
    flapGroup.rotation.z = gm;
    const phi = K.floatPhi(h);
    floatGroup.rotation.z = -phi;
    const lift = K.valveLift(h);
    plunger.position.y = lift;
    // 사슬
    K.armEnd(delta, eE);
    K.flapEnd(gm, eB);
    {
      const xE = eE[0]!;
      const hE = eE[1]!;
      const xB = eB[0]!;
      const hB = eB[1]!;
      const w = Math.abs(xE - xB);
      const slack = hE - hB + (Math.PI * w) / 2 <= K.LC;
      const dist = Math.hypot(xE - xB, hE - hB);
      const L = slack ? K.LC : dist;
      const yc = (hE + hB + (Math.PI * w) / 2 - K.LC) / 2;
      const sgn = xE > xB ? 1 : -1;
      const R = w / 2;
      const xm = (xE + xB) / 2;
      const place = (obj: { position: THREE.Vector3; quaternion: THREE.Quaternion }, s: number, i: number): void => {
        let x: number;
        let y: number;
        let tx: number;
        let ty: number;
        if (!slack) {
          x = xE + ((xB - xE) * s) / L;
          y = hE + ((hB - hE) * s) / L;
          tx = (xB - xE) / L;
          ty = (hB - hE) / L;
        } else {
          const l1 = hE - yc;
          const arc = Math.PI * R;
          if (s <= l1) {
            x = xE;
            y = hE - s;
            tx = 0;
            ty = -1;
          } else if (s <= l1 + arc) {
            const th = R > 1e-9 ? (s - l1) / R : 0;
            x = xm + sgn * R * Math.cos(th);
            y = yc - R * Math.sin(th);
            tx = -sgn * Math.sin(th);
            ty = -Math.cos(th);
          } else {
            x = xB;
            y = yc + (s - l1 - arc);
            tx = 0;
            ty = 1;
          }
        }
        obj.position.set(x, hy(y), -0.45);
        qA.setFromAxisAngle(AX_Z, Math.atan2(ty, tx));
        qB.setFromAxisAngle(AX_X, (i % 2) * (Math.PI / 2));
        obj.quaternion.copy(qA.multiply(qB));
      };
      dummy.scale.setScalar(1);
      for (let i = 0; i < LINK_N; i++) {
        const s = (L * i) / (LINK_N - 1);
        if (i === 2) {
          place(chainLink3, s, i);
        } else {
          place(dummy, s, i);
          dummy.updateMatrix();
          chain.setMatrixAt(i < 2 ? i : i - 1, dummy.matrix);
        }
      }
      chain.instanceMatrix.needsUpdate = true;
    }

    // 나가는 물의 점
    {
      const No = cntO(tm);
      let n = 0;
      let k = Math.floor(No) + 1;
      for (;; k++) {
        const d = (k - No) * K.OUT_STEP;
        const ap = K.APPROACH[K.mod(k, 3)]!;
        if (d > ap.total) break;
        K.polyAt(ap, ap.total - d, tmpP);
        if (tmpP[1]! - WY > h - 0.02) continue;
        let sc = 0.015;
        if (d < 0.14) sc *= Math.min(1, gm / (8 * DEG));
        if (sc < 1e-4) continue;
        dummy.position.set(tmpP[0]!, tmpP[1]!, tmpP[2]!);
        dummy.scale.setScalar(sc);
        dummy.quaternion.identity();
        dummy.updateMatrix();
        outDots.setMatrixAt(n++, dummy.matrix);
      }
      for (k = Math.floor(No); k > No - 120; k--) {
        const dist = K.OUT_SPEED * (tm - xO(k));
        if (dist > K.OUT_PATH.total) break;
        K.polyAt(K.OUT_PATH, dist, tmpP);
        const sc = 0.015 * Math.min(1, (K.OUT_PATH.total - dist) / 0.1);
        dummy.position.set(tmpP[0]!, tmpP[1]!, tmpP[2]!);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        if (n < 200) outDots.setMatrixAt(n++, dummy.matrix);
      }
      // 보충 물이 구멍을 지나 가는 점은 아래 들어오는 물 쪽에서 센다
      outDots.count = n;
      outDots.instanceMatrix.needsUpdate = true;
    }

    // 들어오는 물의 점
    {
      K.fillTub(tubL, -1, lift);
      K.fillTub(tubR, 1, lift);
      const Nv = cntV(tm);
      let n = 0;
      const jTop = Math.floor(Nv);
      const jMin = Math.floor(Nv - LEND / K.IN_STEP) - 1;
      const place = (x: number, y: number, z: number, sc: number): void => {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(sc);
        dummy.quaternion.identity();
        dummy.updateMatrix();
        if (n < 140) inDots.setMatrixAt(n++, dummy.matrix);
      };
      const first = 0.12;
      for (let j = jTop; j >= jMin; j--) {
        const d = (Nv - j) * K.IN_STEP;
        const isRef = K.mod(j, 4) === 0;
        if (d <= K.COMMON.total) {
          K.polyAt(K.COMMON, d, tmpP);
          place(tmpP[0]!, tmpP[1]!, tmpP[2]!, 0.012);
          continue;
        }
        const s = d - K.COMMON.total;
        if (isRef) {
          if (s > refTotal) continue;
          // 보충 물 관의 길은 들림과 상관없이 같은 모양(0.05)으로 놓아 관 끝에서 이어진다
          K.polyAt(refillPath, s, tmpP);
          let sc = 0.012;
          if (s < 0.06) sc *= Math.min(1, lift / 0.02);
          if (sc > 1e-4) place(tmpP[0]!, tmpP[1]!, tmpP[2]!, sc);
        } else {
          const tp = K.mod(j, 2) === 0 ? tubL : tubR;
          if (s > tp.total) continue;
          K.polyAt(tp, s, tmpP);
          let sc = 0.012;
          if (s < first) sc *= Math.min(1, lift / 0.02);
          sc *= Math.min(1, (tp.total - s) / 0.08);
          if (sc > 1e-4) place(tmpP[0]!, tmpP[1]!, tmpP[2]!, sc);
        }
      }
      // 보충 물 관 끝을 지난 뒤의 점: 시각으로 움직여 밸브가 닫혀도 끝까지 흐른다
      const m0 = Math.floor((Nv - LEND / K.IN_STEP) / 4);
      for (let m = m0; m > m0 - 40; m--) {
        const j = m * 4;
        const dist = K.OUT_SPEED * (tm - xV(j + LEND / K.IN_STEP));
        if (dist > K.REFILL_AFTER.total) break;
        K.polyAt(K.REFILL_AFTER, dist, tmpP);
        place(tmpP[0]!, tmpP[1]!, tmpP[2]!, 0.012 * Math.min(1, (K.REFILL_AFTER.total - dist) / 0.1));
      }
      inDots.count = n;
      inDots.instanceMatrix.needsUpdate = true;
    }

    // 이어진 물줄기: 길의 처음 ~ 물에 닿는 점, 턱을 넘는 점 ~ 끝. 두께는 그 자리까지 간 시각의 나가는 양에 비례
    {
      const P = K.OUT_PATH;
      const NA = 26;
      const NB = RIB_N - NA;
      const seg = (s0: number, s1: number, i: number): void => {
        const sm = (s0 + s1) / 2;
        const qo = sampleW(tm - sm / K.OUT_SPEED, W2).qo;
        const th = (0.035 * qo) / 0.333;
        // 표를 한 번 더 읽으면 W 가 바뀌므로 W2 를 따로 쓴다
        if (th < 0.002) {
          dummy.scale.setScalar(0);
          dummy.position.set(0, -5, 0);
          dummy.updateMatrix();
          ribbon.setMatrixAt(i, dummy.matrix);
          return;
        }
        K.polyAt(P, s0, pA);
        K.polyAt(P, s1, pB);
        const dx = pB[0]! - pA[0]!;
        const dy = pB[1]! - pA[1]!;
        const dz = pB[2]! - pA[2]!;
        const len = Math.hypot(dx, dy, dz);
        dummy.position.set((pA[0]! + pB[0]!) / 2, (pA[1]! + pB[1]!) / 2, (pA[2]! + pB[2]!) / 2);
        // 길이 방향을 박스의 z 로, 얇은 방향을 y 로 — 길이는 마디 방향
        const dirv = new THREE.Vector3(dx, dy, dz).normalize();
        qA.setFromUnitVectors(AX_Z, dirv);
        dummy.quaternion.copy(qA);
        dummy.scale.set(0.18, th, len + 0.004);
        dummy.updateMatrix();
        ribbon.setMatrixAt(i, dummy.matrix);
      };
      const sA1 = P.len[K.OUT_WATER_IDX]!;
      for (let i = 0; i < NA; i++) seg((sA1 * i) / NA, (sA1 * (i + 1)) / NA, i);
      const sB0 = P.len[K.OUT_WEIR_IDX]!;
      for (let i = 0; i < NB; i++) seg(sB0 + ((P.total - sB0) * i) / NB, sB0 + ((P.total - sB0) * (i + 1)) / NB, NA + i);
      ribbon.instanceMatrix.needsUpdate = true;
    }

    // 화살표(매 장면에서 모두 끄고, 그 힘이 작용하는 동안만 켠다)
    for (const a of [arrHand, arrBulb, arrPress, arrBall, arrSupply, arrArm]) a.grp.visible = false;
    if (stage === 0 || stage === 1) {
      if (manual ? ctl.press > 2 : t >= 0.8 && t <= 1.7) {
        const c = Math.cos(delta);
        const s = Math.sin(delta);
        const tx = K.HANDLE.x + (-0.3 * c - 0.03 * s);
        const ty = hy(K.HANDLE.h) + (-0.3 * s + 0.03 * c);
        if (stage === 0) placeArrow(arrHand, tx, ty + 0.01, 0.0, -Math.PI / 2, true, 0.42, 2.2);
        else placeArrow(arrHand, tx, ty + 0.01, 0.0, -Math.PI / 2, true, 0.22, 1.2);
      }
    }
    if (stage === 1) {
      // 마개: 뜨는 힘(초록, 위)과 물이 누르는 힘(파랑, 아래)을 같은 길이 기준으로 나란히. 닫혀 있을 때는 누르는 힘이, 떠 있을 때는 뜨는 힘이 더 길다
      const f = Math.min(1, gm / (15 * DEG));
      const lenUp = 0.2 + 0.2 * f;
      const lenDown = 0.4 - 0.2 * f;
      bulbCenter(gm, bulbNow);
      const cg = Math.cos(gm);
      const sg = Math.sin(gm);
      // 공기통 중심에서 왼쪽으로 조금(마개 로컬 x −0.06), 눌리는 쪽은 오른쪽으로 조금(마개 윗면 x +0.07)
      placeArrow(arrBulb, bulbNow[0]! - 0.1 * cg, hy(bulbNow[1]! - 0.1 * sg), FZ + 0.22, Math.PI / 2, false, lenUp, 1.5);
      const tx = K.HINGE.x + 0.32 * cg + 0.035 * sg;
      const ty = hy(K.HINGE.h + 0.32 * sg - 0.035 * cg);
      placeArrow(arrPress, tx, ty + 0.002, FZ + 0.22, -Math.PI / 2, true, lenDown, 1.5);
      const bx = K.PIN.x - Math.cos(phi);
      const by = K.PIN.h + Math.sin(phi);
      placeArrow(arrBall, bx, hy(by), -0.4, Math.PI / 2, false);
    }
    if (stage === 2) {
      placeArrow(arrSupply, SX, hy(0.58), SZ + 0.08, Math.PI / 2, false, 0.14, 1.2);
      if (lift < 0.0175) {
        const px = K.PIN.x + 0.12 * Math.cos(phi);
        const py = K.PIN.h - 0.12 * Math.sin(phi);
        placeArrow(arrArm, px, hy(py) + 0.03, SZ + 0.08, -Math.PI / 2, true, 0.14, 1.2);
      }
    }

    // 움직이는 부품을 따라가는 이름표
    if (stage === 1) {
      const bx = K.PIN.x - Math.cos(phi) - ball0[0]!;
      const by = K.PIN.h + Math.sin(phi) - ball0[1]!;
      const base = TAGS.find((d) => d.key === 'ball')!.st[1]![0];
      tagWrap.ball!.position.set(base[0] + bx, base[1] + by, base[2]);
      bulbCenter(gm, bulbNow);
      const ax = (bulbNow[0]! - bulb0[0]!) * 0.5;
      const ay = (bulbNow[1]! - bulb0[1]!) * 0.5;
      for (const k of ['flapper', 'air']) {
        const b = TAGS.find((d) => d.key === k)!.st[1]![0];
        tagWrap[k]!.position.set(b[0] + ax, b[1] + ay, b[2]);
      }
    } else if (stage === 3) {
      bulbCenter(gm, bulbNow);
      const b = TAGS.find((d) => d.key === 'flapper')!.st[3]![0];
      tagWrap.flapper!.position.set(b[0] + (bulbNow[0]! - bulb0[0]!) * 0.5, b[1] + (bulbNow[1]! - bulb0[1]!) * 0.5, b[2]);
    }
    // 부레 팔 이름표(2단계)는 옮기지 않는다
  };
  const pA = [0, 0, 0];
  const pB = [0, 0, 0];
  const W2 = K.newWater();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };

  flushCuts();
  crispInWater(g, ['valveBase', 'overflowGroup', 'staticCuts', 'flapGroup', 'valveGroup', 'plunger', 'floatGroup']);
  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const t = K.mod(tm, K.T);
    sampleW(tm, W);
    const out: MovementNote[] = [];
    if (manual) out.push({ label: '누름', value: `${Math.round(ctl.press)}%(마개가 들리기 시작하는 깊이는 약 ${Math.round(K.PRESS_TRIG * 100)}%)` });
    const pct = Math.round((W.h / K.HFULL) * 100);
    out.push({ label: '수면', value: `${pct}%` });
    const deg = (Math.max(W.g, manual ? K.gammaChain(ctl.press / 100) : 0) * 180) / Math.PI;
    out.push({ label: '고무 마개', value: deg >= 44.5 ? '열림 45°' : deg < 0.5 ? '닫힘' : `열림 ${Math.round(deg)}°` });
    const lift = K.valveLift(W.h);
    out.push({ label: '급수 밸브', value: lift >= 0.0175 ? '열림' : lift > 1e-4 ? '거의 닫힘' : '닫힘' });
    let now = t < 0.8 || t >= 13.1 ? '가득 참 — 멈춤' : t < 1.7 ? '손잡이가 마개를 들어 올림' : t < 3.9 ? '마개가 떠 있고 물이 빠짐' : t < 4.85 ? '마개가 수면을 따라 내려와 닫힘' : '물이 채워짐';
    if (manual) {
      const ts = tm - seg.tf;
      const tcEnd = seg.tab.tc > -0.5 ? seg.tab.tc + 0.25 : Infinity;
      const tcStart = seg.tab.tc;
      const pressed = ctl.press / 100 > K.PRESS_TRIG;
      if (seg.kind === 'idle' || (W.g < 1e-3 && ts >= tcEnd && W.h >= K.HFULL - 1e-4)) now = pressed && !canTrigger() ? '손잡이를 눌렀지만 마개가 아직 닫히는 중' : pressed ? '손잡이가 마개를 들어 올림' : '가득 참 — 멈춤';
      else if (ts >= tcEnd) now = '물이 채워짐';
      else if (tcStart >= 0 && ts >= tcStart) now = '마개가 수면을 따라 내려와 닫힘';
      else if (pressed && seg.kind === 'man' && !Number.isFinite(seg.tr)) now = ts < 0.9 ? '손잡이가 마개를 들어 올림' : W.g <= K.gammaChain(ctl.press / 100) + 1e-3 ? '손잡이를 누른 채라 사슬이 마개를 잡고 있음' : '마개가 떠 있고 물이 빠짐';
      else now = ts < 0.9 && seg.kind === 'man' ? '손잡이가 마개를 들어 올림' : '마개가 떠 있고 물이 빠짐';
    }
    out.push({ label: '지금', value: now });
    if (stage === 2) out.push({ label: '원리', value: '부레가 오르면 받침 반대쪽의 짧은 팔이 내려가 누름대를 눌러요. 긴 팔이 짧은 팔보다 8배쯤 길어서 부레가 미는 작은 힘이 크게 커져요' });
    else if (stage === 3) out.push({ label: '원리', value: '급수관의 물은 수압에 밀려 위로 올라가고, 마개를 지난 물은 무게 때문에 아래로 흘러요' });
    else out.push({ label: '원리', value: '마개 속에는 공기가 들어 있어 물에 떠요. 물이 거의 빠지면 내려와 구멍을 막고, 다시 찬 물이 위에서 눌러 새지 않아요' });
    out.push({ label: '메모', value: '물이 차고 빠지는 시간은 실제보다 짧아요. 밸브 속은 크게 그렸고, 물탱크·밸브·마개는 속이 보이게 잘랐어요' });
    out.push({ label: '메모', value: '넘침 관은 밸브가 고장 나 물이 너무 차도 바닥으로 넘치지 않게 변기로 보내요. 작은 보충 물 관은 이 관을 거쳐 변기에 물을 채워요. 나누는 비율은 보기용이에요' });
    out.push({ label: '메모', value: '부레와 마개의 모양, 변기에서 물이 빠지는 방식은 제품마다 달라요. 굽은 길에 물이 가득 차며 빨리 빠지는 방식과 둘레의 물구멍은 그리지 않았고, 변기의 수면은 늘 같은 높이로 그렸어요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 누르면 물이 쏟아져요. 잠시 뒤 저절로 멈추는 까닭을 물탱크 속에서 찾아봐요.', view: { pos: [1.9, 5.0, 3.7], target: [0.05, 1.65, 0.2] } },
      { id: 'tank', label: '물탱크 속', hint: '손잡이를 놓아도 빨간 마개는 속의 공기 때문에 떠 있어요. 주황 부레가 수면을 따라 움직이는 것도 보세요.', view: { pos: [0.15, 2.75, 2.5], target: [-0.02, 2.3, -0.45] } },
      { id: 'valve', label: '급수 밸브', hint: '부레가 내려가면 짧은 팔이 올라가 물길이 열려요. 부레가 올라오면 짧은 팔이 누름대를 눌러 닫아요.', view: { pos: [0.5, 2.9, 1.9], target: [0.5, 2.4, -0.6] } },
      { id: 'path', label: '물의 길', hint: '급수관에서 물탱크로, 마개에서 변기를 지나 하수관으로 가는 물을 따라가 보세요.', view: { pos: [3.75, 2.5, 4.0], target: [0.06, 1.56, 0.45] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름', min: 0, max: 100, step: 1, value: CTL0.press, unit: '%' }],
    presets: [
      { label: '뗌', values: { press: 0 } },
      { label: '살짝', values: { press: 6 } },
      { label: '반쯤', values: { press: 50 } },
      { label: '끝까지', values: { press: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'press') return;
      const v = Math.max(0, Math.min(100, value));
      if (resetting) {
        // 자동으로 이어 붙는 중에 다시 만지면 지금 상태에서 계속 조작한다
        resetting = false;
        ctl.press = resetP0 * (1 - Math.min(1, Math.max(0, (tm - resetT) / 0.2)));
        armed = ctl.press / 100 <= K.PRESS_TRIG;
      }
      if (!manual) {
        // 자동 움직임에서 넘어오는 순간: 지금의 수면·마개 각·점 수에서 수동 식(buildManual)을 새로 시작한다 — 마개와 수면이 늘 같은 식을 따른다
        const p = Math.floor(tm / K.T);
        const tau = tm - p * K.T;
        const base: Seg = { kind: 'idle', g0: -1, mode: 0, tab: tabIdle, tf: tm, nO: K.countO(tm), nV: K.countV(tm), prev: null, base: true, h0: K.HFULL, pk: 0, tr: Infinity };
        if (tau < 0.8 || tau >= 13.1) {
          seg = base; // 가득 차 멈춘 때
          ctl.press = 0;
          armed = true;
        } else {
          const w = K.at(tm, W3);
          const press = (K.handleDelta(tau) / K.HANDLE.max) * 100;
          const closed = tau >= K.TAB.tc + 0.25;
          const closing = !closed && tau >= K.TAB.tc;
          const pk = press / 100;
          const on = pk > K.PRESS_TRIG;
          const ns: Seg = {
            kind: 'man',
            g0: closed ? -1 : w.g,
            mode: closed ? 1 : closing ? 2 : 0,
            tab: tabIdle,
            tf: tm,
            nO: base.nO,
            nV: base.nV,
            prev: base,
            base: false,
            h0: w.h,
            pk,
            tr: on ? Infinity : 0
          };
          rebuild(ns);
          seg = ns;
          ctl.press = press;
          armed = !on; // 자동 중에 이미 누르고 있던 것은 새로 누른 것이 아니다
        }
        manual = true;
      }
      ctl.press = v;
      reactPress();
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 튀지 않게: 손을 떼고(손잡이는 0.3 초에 부드럽게 돌아옴) 지금 수면에서 수동 식으로 끝까지 흘러 가득 찬 뒤 자동의 가득 찬 때에 이어 붙인다
      if (resetting) return;
      if (seg.kind === 'idle') {
        manual = false;
        armed = true;
        ctl.press = CTL0.press;
        tm = Math.floor(tm / K.T) * K.T; // 가득 찬 채 멈춘 때는 주기의 처음(0 초)과 같다
        apply();
        return;
      }
      const ts = tm - seg.tf;
      if (!Number.isFinite(seg.tr)) {
        seg.tr = ts;
        rebuild(seg);
      }
      resetting = true;
      resetT = tm;
      resetP0 = ctl.press;
      armed = true;
      // 수면이 가득 차는 때(표에서 찾는다) + 마지막 물 점이 지나가는 시간
      let iFull = seg.tab.n;
      const tcEnd = seg.tab.tc + 0.25;
      for (let i = Math.max(0, Math.floor(Math.max(tcEnd, 0) / seg.tab.dt)); i <= seg.tab.n; i++) {
        if (seg.tab.h[i]! >= K.HFULL - 1e-6) {
          iFull = i;
          break;
        }
      }
      resetEnd = seg.tf + iFull * seg.tab.dt + 4;
      apply();
    },
    isManual: () => manual && !resetting,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (resetting) {
        ctl.press = resetP0 * (1 - Math.min(1, Math.max(0, (tm - resetT) / 0.2)));
        if (tm >= resetEnd) {
          // 가득 차 멈춘 자동의 처음(0 초)에 이어 붙인다
          resetting = false;
          manual = false;
          armed = true;
          ctl.press = CTL0.press;
          seg = { kind: 'idle', g0: -1, mode: 0, tab: tabIdle, tf: 0, nO: 0, nV: 0, prev: null, base: true, h0: K.HFULL, pk: 0, tr: Infinity };
          tm = Math.floor(tm / K.T) * K.T;
        }
      }
      apply();
    },
    view: { pos: [1.9, 5.0, 3.7], target: [0.05, 1.65, 0.2] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

function HANDLE_X(): number {
  return K.HANDLE.x;
}
