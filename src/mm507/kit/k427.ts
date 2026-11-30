// 427 편심축 회전 기관 전용 키트 — 상수 K427, 닫힌 식 자세(state427), 허브(hubShape427)·피스톤(piston427)·구름 패킹(packing427),
// 초승달 방 채움(crescentFill427)·증기 점(steamDots427·roomDots427)과 고정 껍데기. 설계표 docs/mm507-sheets/427.md 의 치수·식 그대로.
// 허브 각 θ = 145° − 45°·t(시계) 하나만 입력, 피스톤 각은 패킹 중심에서 닫힌 식으로.
import * as THREE from 'three';
import { brass, castIron, darkSteel, glass, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;

export const K427 = {
  /** 실린더 중심 O, 축 B */
  O: [0, 1.5] as V2,
  B: [0, 1.65] as V2,
  E: 0.15,
  RC: 1.0,
  RCO: 1.12,
  RH: 0.847,
  RP: 0.66,
  R_FOOT: 0.3,
  R_TIP: 0.997,
  HW: 0.04,
  RING: [0.3, 0.35] as V2,
  BOSS: [0.255, 0.298] as V2,
  PORT_IN: 50,
  PORT_EX: 130,
  PIPE_X: 0.643,
  RIM_A: 6.083,
  /** 허브 주머니 0 의 경계 점 40 개(허브 로컬, 패킹 0 이 (0.66, 0)) */
  POCKET: [
    [0.727, -0.063], [0.711, -0.076], [0.695, -0.085], [0.669, -0.092], [0.651, -0.092], [0.617, -0.081], [0.593, -0.063], [0.537, -0.076],
    [0.535, -0.086], [0.52, -0.098], [0.45, -0.126], [0.33, -0.155], [0.299, -0.159], [0.267, -0.16], [0.216, -0.15], [0.194, -0.14],
    [0.175, -0.128], [0.16, -0.113], [0.15, -0.095], [0.144, -0.078], [0.143, 0.064], [0.149, 0.094], [0.163, 0.115], [0.182, 0.133],
    [0.208, 0.147], [0.237, 0.156], [0.272, 0.16], [0.31, 0.158], [0.431, 0.131], [0.474, 0.118], [0.514, 0.101], [0.534, 0.088],
    [0.537, 0.076], [0.593, 0.063], [0.617, 0.081], [0.651, 0.092], [0.669, 0.092], [0.695, 0.085], [0.711, 0.076], [0.727, 0.063]
  ] as V2[],
  DOT_GAP: 0.12,
  DOT_V: 0.5
};

const [OX, OY] = K427.O;
const [BX, BY] = K427.B;

// ───────────── 닫힌 식 ─────────────

/** O 에서 φ(도) 방향으로 허브 둘레까지 거리 */
export function sh427(phiDeg: number): number {
  const p = phiDeg * DEG;
  return K427.E * Math.sin(p) + Math.sqrt(K427.RH * K427.RH - K427.E * K427.E * Math.cos(p) * Math.cos(p));
}

export interface Region427 {
  /** 시계 방향 시작각(도, O 기준) */
  a: number;
  /** 끝각(도) — a > b */
  b: number;
  kind: 'steam' | 'trapped' | 'exhaust';
}

export interface State427 {
  theta: number;
  P: [V2, V2];
  psi: [number, number];
  rel: [number, number];
  regions: Region427[];
}

const wrapPi = (a: number): number => {
  let x = a;
  while (x > PI) x -= 2 * PI;
  while (x <= -PI) x += 2 * PI;
  return x;
};

export function state427(t: number): State427 {
  const theta = (145 - 45 * t) * DEG;
  const P: V2[] = [];
  const psi: number[] = [];
  const rel: number[] = [];
  for (let k = 0; k < 2; k++) {
    const a = theta + PI * k;
    const px = BX + K427.RP * Math.cos(a);
    const py = BY + K427.RP * Math.sin(a);
    P.push([px, py]);
    const ps = Math.atan2(py - OY, px - OX);
    psi.push(ps);
    rel.push(wrapPi(ps - a));
  }
  // 각을 (−270°, 90°] 로 옮겨 큰 차례
  const fold = (r: number): number => {
    let d = r / DEG;
    while (d > 90) d -= 360;
    while (d <= -270) d += 360;
    return d;
  };
  const s = [fold(psi[0]!), fold(psi[1]!)].sort((x, y) => y - x);
  const s1 = s[0]!;
  const s2 = s[1]!;
  const zones: [number, number][] = [
    [90, s1],
    [s1, s2],
    [s2, -270]
  ];
  const regions: Region427[] = zones.map(([a, b]) => {
    const hasIn = K427.PORT_IN >= b && K427.PORT_IN <= a;
    const hasEx = K427.PORT_EX - 360 >= b && K427.PORT_EX - 360 <= a;
    return { a, b, kind: hasIn ? 'steam' : hasEx ? 'exhaust' : 'trapped' };
  });
  return { theta, P: [P[0]!, P[1]!], psi: [psi[0]!, psi[1]!], rel: [rel[0]!, rel[1]!], regions };
}

// ───────────── 도우미 ─────────────

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};
/** z0 ~ z1 로 압출(Shape) */
const zex = (shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry => extrude(shape, z1 - z0).translate(0, 0, (z0 + z1) / 2);
/** z 축 원기둥(끝면은 CylinderGeometry) */
const zCyl = (r: number, z0: number, z1: number, seg = 64): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(PI / 2).translate(0, 0, (z0 + z1) / 2);
/** z 축 관 */
const zTube = (rIn: number, rOut: number, z0: number, z1: number, seg = 72): THREE.BufferGeometry =>
  lathe(tubeProfile(rIn, rOut, z0, z1), seg).rotateX(PI / 2);
const arc = (R: number, a0: number, a1: number, step = 3): V2[] => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  return out;
};
const atO = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.translate(OX, OY, 0);

// ───────────── 고정 껍데기 ─────────────

/** 몸통 고리 두 조각 — casingTop(관 홈 사이 위 조각), casing(큰 조각). 원점 O */
export function casing427(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'casingGroup';
  const top: V2[] = [...arc(1.0, 53.27, 126.73), ...arc(1.12, 122.27, 57.73)];
  const big: V2[] = [...arc(1.0, 46.53, -226.53), ...arc(1.12, 127.9, 412.1)];
  g.add(named(mesh(atO(zex(shapeFrom(top), -0.16, 0.16)), castIron()), 'casingTop'));
  g.add(named(mesh(atO(zex(shapeFrom(big), -0.16, 0.16)), castIron()), 'casing'));
  return g;
}

/** 받침판과 발 둘 */
export function base427(): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.BoxGeometry(2.0, 0.08, 0.44).translate(0, 0.22, 0);
  g.add(named(mesh(plate, castIron()), 'basePlate'));
  const yc = (x: number): number => OY - Math.sqrt(1.12 * 1.12 - x * x);
  const foot = (x0: number, x1: number): THREE.BufferGeometry =>
    zex(shapeFrom([[x0, 0.26], [x1, 0.26], [x1, yc(x1) + 0.02], [x0, yc(x0) + 0.02]]), -0.15, 0.15);
  g.add(named(mesh(merge([foot(-0.8, -0.45), foot(0.45, 0.8)]), castIron()), 'feet'));
  return g;
}

/** 뒤 덮개(축 구멍) + 뒤 보스 + 앞 보스 + 투명 앞 덮개 */
export function covers427(): THREE.Group {
  const g = new THREE.Group();
  const back = new THREE.Shape();
  back.absarc(0, 0, K427.RCO, 0, 2 * PI, false);
  back.holes.push(circlePath(0, K427.E, 0.105));
  g.add(named(mesh(atO(zex(back, -0.2, -0.16)), castIron()), 'backCover'));
  g.add(named(mesh(atO(zTube(K427.BOSS[0], K427.BOSS[1], -0.16, -0.122)), castIron()), 'backBoss'));
  g.add(named(mesh(atO(zTube(K427.BOSS[0], K427.BOSS[1], 0.122, 0.16)), castIron()), 'frontBoss'));
  const gm = glass(0xcfe8ff, 0.1);
  gm.clearcoat = 0;
  gm.envMapIntensity = 0.1;
  gm.roughness = 0.5;
  gm.side = THREE.FrontSide;
  const cover = mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.015, 96).rotateX(PI / 2).translate(OX, OY, 0.1675), gm);
  cover.receiveShadow = false;
  cover.name = 'cover';
  cover.castShadow = false;
  g.add(cover);
  return g;
}

/** 관(구리색, 세로 관) — 위 끝 테 고리 */
export function pipe427(x: number, name: string): THREE.Mesh {
  const tube = lathe(tubeProfile(0.045, 0.058, 2.397, 2.94), 40);
  const rim = lathe(tubeProfile(0.045, 0.08, 2.92, 2.95), 40);
  return named(mesh(merge([tube, rim]).translate(x, 0, 0), paint(0xb87333)), name);
}

/** 주축 B(뒤판 보스 포함) — 허브 속 z 0.11 까지 */
export function shaft427(): THREE.Group {
  const g = new THREE.Group();
  g.add(named(mesh(zCyl(0.1, -0.305, 0.11, 48).translate(BX, BY, 0), steel()), 'shaftB'));
  g.add(named(mesh(zCyl(0.18, -0.305, -0.24, 48).translate(BX, BY, 0), darkSteel()), 'shaftBoss'));
  return g;
}

// ───────────── 움직이는 부품 ─────────────

/** 허브 윤곽(로컬, 원점 B) */
export function hubShape427(): THREE.Shape {
  const rim = K427.RH;
  const ra = K427.RIM_A * DEG;
  const p0 = K427.POCKET;
  const pts: V2[] = [[rim * Math.cos(ra), -rim * Math.sin(ra)], ...p0, [rim * Math.cos(ra), rim * Math.sin(ra)]];
  pts.push(...arc(rim, K427.RIM_A, 180 - K427.RIM_A).slice(1));
  pts.push(...p0.map(([x, y]): V2 => [-x, -y]));
  pts.push(...arc(rim, 180 + K427.RIM_A, 360 - K427.RIM_A).slice(1, -1));
  return shapeFrom(pts);
}

/** 허브 묶음(그룹 hubGroup, 원점 B) — 몸 hub, 노란 표시, 축 끝 덮개 shaftCap, 구름 패킹 둘은 모델이 더한다 */
export function hub427(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hubGroup';
  g.position.set(BX, BY, 0);
  g.add(named(mesh(zex(hubShape427(), -0.117, 0.117), brass()), 'hub'));
  g.add(named(mesh(new THREE.BoxGeometry(0.06, 0.02, 0.007).translate(0, 0.55, 0.1175), paint(0xf2b619)), 'hubMark'));
  g.add(named(mesh(zCyl(0.1, 0.115, 0.124, 48), steel()), 'shaftCap'));
  return g;
}

/** 구름 패킹(그룹 packing{idx}, 로컬 +x = 피스톤 방향) — D 모양 반쪽 둘 */
export function packing427(idx: number): THREE.Group {
  const g = new THREE.Group();
  g.name = `packing${idx}`;
  const R = 0.088;
  const ang = Math.asin(0.042 / R) / DEG; // 28.51°
  const upper = shapeFrom(arc(R, ang, 180 - ang, 4));
  const lower = shapeFrom(arc(R, 180 + ang, 360 - ang, 4));
  g.add(named(mesh(merge([zex(upper, -0.115, 0.115), zex(lower, -0.115, 0.115)]), paint(0x2e8b57)), `packing${idx}Body`));
  return g;
}

/** 피스톤 묶음(그룹 piston{0|1}, 원점 O, 로컬 +x = 반지름 바깥) — 몸·귀·고리. front 면 앞 고리(피스톤 1) */
export function piston427(front: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = front ? 'piston0' : 'piston1';
  g.position.set(OX, OY, 0);
  const R = K427.R_TIP;
  const a = 2.299;
  const outline: V2[] = [[0.3, -0.07], [0.38, -0.04], ...arc(R, -a, a, a / 3), [0.38, 0.04], [0.3, 0.07]];
  const red = paint(0xd8432f);
  g.add(named(mesh(zex(shapeFrom(outline), -0.11, 0.11), red), front ? 'pistonA1' : 'pistonA2'));
  const ear = front ? new THREE.BoxGeometry(0.06, 0.08, 0.04).translate(0.34, 0, 0.12) : new THREE.BoxGeometry(0.06, 0.08, 0.04).translate(0.34, 0, -0.12);
  g.add(named(mesh(ear, red), front ? 'ear0' : 'ear1'));
  const ring = front ? zTube(K427.RING[0], K427.RING[1], 0.125, 0.15) : zTube(K427.RING[0], K427.RING[1], -0.15, -0.125);
  g.add(named(mesh(ring, steel()), front ? 'ring0' : 'ring1'));
  return g;
}

// ───────────── 초승달 채움 ─────────────

export interface CrescentFill427 {
  mesh: THREE.Mesh;
  /** O 기준 각 a → b(시계, a > b) */
  set(aDeg: number, bDeg: number): void;
  setKind(kind: Region427['kind']): void;
}

export function crescentFill427(N = 64, name = ''): CrescentFill427 {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N + 1) * 2 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Float32Array((N + 1) * 2 * 3);
  for (let i = 0; i < (N + 1) * 2; i++) nor[i * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  geo.setIndex(idx);
  const mat = glow(0xffffff, 1);
  mat.transparent = true;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(OX, OY, -0.155);
  m.renderOrder = 1;
  m.frustumCulled = false;
  const set = (aDeg: number, bDeg: number): void => {
    for (let i = 0; i <= N; i++) {
      const phi = aDeg + ((bDeg - aDeg) * i) / N;
      const r = phi * DEG;
      const inner = Math.min(sh427(phi) + 0.004, 0.996);
      pos[i * 6] = inner * Math.cos(r);
      pos[i * 6 + 1] = inner * Math.sin(r);
      pos[i * 6 + 2] = 0;
      pos[i * 6 + 3] = 0.996 * Math.cos(r);
      pos[i * 6 + 4] = 0.996 * Math.sin(r);
      pos[i * 6 + 5] = 0;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  };
  set(0, -10);
  const setKind = (kind: Region427['kind']): void => {
    const c = kind === 'exhaust' ? 0x8a8a8a : 0xffffff;
    mat.color.setHex(c);
    mat.emissive.setHex(c);
    mat.opacity = kind === 'steam' ? 0.55 : kind === 'trapped' ? 0.28 : 0.5;
  };
  return { mesh: m, set, setKind };
}

// ───────────── 증기 점 ─────────────

const pmod = (a: number, m: number): number => ((a % m) + m) % m;

export interface SteamDots427 {
  group: THREE.Group;
  place(t: number, opacity: number): void;
}

const dotGeo = new THREE.SphereGeometry(0.022, 14, 10);

function dotMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.transparent = true;
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}

/** 길(점열) 위를 흐르는 점 묶음: s_j = (0.12·j + 0.5·t) mod 길이 */
export function steamDots427(path: THREE.Vector3[], count: number, color: number, name: string): SteamDots427 {
  const g = new THREE.Group();
  g.name = name;
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const len = cum[cum.length - 1]!;
  const mat = dotMat(color);
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = new THREE.Mesh(dotGeo, mat);
    d.renderOrder = 6;
    d.name = `${name}_${j}`;
    dots.push(d);
    g.add(d);
  }
  return {
    group: g,
    place(t, opacity) {
      mat.opacity = Math.max(0, Math.min(1, opacity));
      g.visible = opacity > 0.01;
      for (let j = 0; j < dots.length; j++) {
        const s = pmod(K427.DOT_GAP * j + K427.DOT_V * t, len);
        let i = 1;
        while (i < cum.length - 1 && cum[i]! < s) i++;
        const s0 = cum[i - 1]!;
        const s1 = cum[i]!;
        const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
        dots[j]!.position.copy(path[i - 1]!).lerp(path[i]!, u);
      }
    }
  };
}

export interface RoomDots427 {
  group: THREE.Group;
  place(regions: Region427[], psiDeg: [number, number]): void;
}

/** 초승달 방 안 점(구역마다 5 점) — 시간 t 만의 함수(구역·피스톤 각에서) */
export function roomDots427(): RoomDots427 {
  const g = new THREE.Group();
  g.name = 'dotsRoom';
  const zones: { mats: THREE.MeshStandardMaterial[]; dots: THREE.Mesh[] }[] = [];
  for (let z = 0; z < 3; z++) {
    const mats: THREE.MeshStandardMaterial[] = [];
    const dots: THREE.Mesh[] = [];
    for (let j = 0; j < 5; j++) {
      const mt = dotMat(0xffffff);
      const d = new THREE.Mesh(dotGeo, mt);
      d.renderOrder = 6;
      d.name = `dotsRoom_${z}_${j}`;
      mats.push(mt);
      dots.push(d);
      g.add(d);
    }
    zones.push({ mats, dots });
  }
  return {
    group: g,
    place(regions, psiDeg) {
      const pd = psiDeg.map((p) => {
        let d = p / DEG;
        d = ((d % 360) + 360) % 360;
        return d;
      });
      regions.forEach((rg, z) => {
        const zone = zones[z]!;
        const c = rg.kind === 'exhaust' ? 0x8a8a8a : 0xffffff;
        for (let j = 0; j < 5; j++) {
          const phi = rg.a + ((rg.b - rg.a) * (j + 0.5)) / 5;
          const s = sh427(phi);
          const r = (s + 1.0) / 2;
          const rad = phi * DEG;
          const d = zone.dots[j]!;
          d.position.set(OX + r * Math.cos(rad), OY + r * Math.sin(rad), 0);
          let op = Math.max(0, Math.min(1, (1.0 - s - 0.03) / 0.08));
          if (rg.kind === 'trapped') op *= 0.5;
          const pm = ((phi % 360) + 360) % 360;
          for (const p of pd) {
            const df = Math.abs(((pm - p + 540) % 360) - 180);
            if (df < 5) op = 0;
          }
          const mt = zone.mats[j]!;
          mt.color.setHex(c);
          mt.emissive.setHex(c);
          mt.opacity = op;
          d.visible = op > 0.01;
        }
      });
    }
  };
}
