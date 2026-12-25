// 건설기술 박물관 미니어처(로비 「층층이 올라가는 건물 뼈대」 연표의 사건마다 하나 · 문 옆) — docs/tech-text/build/lobby.md 2절·4절.
// 로고·글자·사람 없이 구조물의 짜임(돌 쌓기·아치·기둥과 보·줄·뼈대·받침)만 살린 단순한 코드 모형. 크기는 로비가 맞춰 줄인다
// — 미니어처의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음, src/lee/minis.ts)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고
// mergeStatic 하면 재질 수만큼만 그린다. 움직이는 부분은 없다. 여러 재질을 한 메시에 붙이지 않는다(합칠 수 있게).
// 무너지는 장면·사람·상표는 없다.

import * as THREE from 'three';
import type { Mini } from '../../musk/kit/minis';
import { Pal } from '../../lee/minis';

export { Pal };

// ───────── 도우미 ─────────

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  g.add(m);
  return m;
};
/** 세운 원기둥(축 = y) */
const cylY = (g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  g.add(m);
  return m;
};
/** 눕힌 원기둥(축 = z) */
const cylZ = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return m;
};
/** a → b 를 잇는 막대(원기둥) */
function rod(g: THREE.Object3D, mat: THREE.Material, r: number, a: [number, number, number], b: [number, number, number], seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  g.add(m);
  return m;
}
/** 돌림 꼴(축 = y): [반지름, 높이] 점들 */
function lathe(g: THREE.Object3D, mat: THREE.Material, pts: [number, number][], x: number, y: number, z: number, seg = 32): THREE.Mesh {
  const m = mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat, x, y, z);
  g.add(m);
  return m;
}
/** 점들을 잇는 굽은 관(케이블) */
function tube(g: THREE.Object3D, mat: THREE.Material, pts: [number, number, number][], r: number, seg = 40): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const m = mesh(new THREE.TubeGeometry(c, seg, r, 6, false), mat);
  g.add(m);
  return m;
}
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** 울퉁불퉁한 돌(면이 각진 덩어리) */
function rockGeo(r: number, sx: number, sy: number, sz: number, seed: number, rough = 0.28, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + (rnd(Math.round(x * 997) * 7 + Math.round(y * 991) * 13 + Math.round(z * 983) * 17 + seed) - 0.5) * rough;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * 아치가 뚫린 벽: 길이 len(z 방향), 높이 h(y), 두께 dep(x 방향, 앞 = +x). 아치 n 개(지름 span, 아치가 시작되는 높이 spring).
 */
function archWallGeo(len: number, h: number, dep: number, n: number, span: number, spring: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(len / 2, h);
  s.lineTo(-len / 2, h);
  s.closePath();
  const pitch = len / n;
  for (let i = 0; i < n; i++) {
    const cz = -len / 2 + pitch * (i + 0.5);
    const r = span / 2;
    const hole = new THREE.Path();
    hole.moveTo(cz - r, 0);
    hole.lineTo(cz - r, spring);
    hole.absarc(cz, spring, r, Math.PI, 0, true);
    hole.lineTo(cz + r, 0);
    hole.closePath();
    s.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: false, curveSegments: 14 });
  geo.translate(0, 0, -dep / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** 돌 줄눈 무늬 재질(가로 줄 + 엇갈린 세로 줄) */
function masonry(P: Pal, key: string, base: string, line: string, rows = 8, cols = 6): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(
      256,
      256,
      (q) => {
        q.fillStyle = base;
        q.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 300; i++) {
          q.fillStyle = `rgba(0,0,0,${0.03 + rnd(i + key.length) * 0.05})`;
          q.fillRect(rnd(i + 3) * 256, rnd(i + 7) * 256, 4, 4);
        }
        q.strokeStyle = line;
        q.lineWidth = 3;
        const rh = 256 / rows;
        const cw = 256 / cols;
        for (let r = 0; r <= rows; r++) {
          q.beginPath();
          q.moveTo(0, r * rh);
          q.lineTo(256, r * rh);
          q.stroke();
          for (let c = 0; c < cols; c++) {
            const x = c * cw + (r % 2 ? cw / 2 : 0);
            q.beginPath();
            q.moveTo(x, r * rh);
            q.lineTo(x, (r + 1) * rh);
            q.stroke();
          }
        }
      },
      true
    );
    map.repeat.set(2, 2);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  });
}

// ───────── 공용 재질 ─────────

const std = (P: Pal, key: string, color: number, metal = 0, rough = 0.6, flat = false): THREE.MeshStandardMaterial =>
  P.get(key, () => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, flatShading: flat }));
const glow = (P: Pal, key = 'glow', color = 0xff7a1f, k = 2.2): THREE.MeshStandardMaterial =>
  P.get(key, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.6 }));
function wood(P: Pal, key = 'wood', base = '#8a5e36'): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(
      256,
      256,
      (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 60; i++) {
          const y = rnd(i + key.length) * 256;
          g.strokeStyle = `rgba(${30 + rnd(i + 3) * 30},${16 + rnd(i + 5) * 14},6,${0.14 + rnd(i + 7) * 0.22})`;
          g.lineWidth = 1 + rnd(i + 9) * 2.5;
          g.beginPath();
          g.moveTo(0, y);
          for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.025 + i) * 3);
          g.stroke();
        }
      },
      true
    );
    return new THREE.MeshStandardMaterial({ map, roughness: 0.65, metalness: 0 });
  });
}
const darkwood = (P: Pal): THREE.MeshStandardMaterial => wood(P, 'darkwood', '#5a3e24');
const earth = (P: Pal): THREE.MeshStandardMaterial => std(P, 'earth', 0x8a6a48, 0, 0.95);
const grass = (P: Pal): THREE.MeshStandardMaterial => P.get('grass', () => new THREE.MeshStandardMaterial({ color: 0x6f8a4a, roughness: 0.95, side: THREE.DoubleSide }));
const sand = (P: Pal): THREE.MeshStandardMaterial => std(P, 'sand', 0xd8c08e, 0, 0.95);
const thatch = (P: Pal): THREE.MeshStandardMaterial => std(P, 'thatch', 0xb89a5c, 0, 1, true);
const rock = (P: Pal): THREE.MeshStandardMaterial => std(P, 'rock', 0x8d877c, 0, 0.92, true);
const granite = (P: Pal): THREE.MeshStandardMaterial => masonry(P, 'granite', '#b9b4aa', 'rgba(70,64,56,0.55)');
const sandstone = (P: Pal): THREE.MeshStandardMaterial => masonry(P, 'sandstone', '#d6b27a', 'rgba(110,80,40,0.55)');
const marble = (P: Pal): THREE.MeshStandardMaterial => std(P, 'marble', 0xe9e4d8, 0, 0.55);
const brick = (P: Pal): THREE.MeshStandardMaterial => masonry(P, 'brick', '#a4553a', 'rgba(230,220,200,0.6)', 12, 5);
const concrete = (P: Pal): THREE.MeshStandardMaterial => std(P, 'concrete', 0xb3b1aa, 0, 0.9);
const steel = (P: Pal): THREE.MeshStandardMaterial => std(P, 'steel', 0xb9c0c8, 0.85, 0.32);
const iron = (P: Pal): THREE.MeshStandardMaterial => std(P, 'iron', 0x3a3f45, 0.7, 0.45);
const girder = (P: Pal): THREE.MeshStandardMaterial => std(P, 'girder', 0xc0562a, 0.4, 0.5);
const rope = (P: Pal): THREE.MeshStandardMaterial => std(P, 'rope', 0xcbb07a, 0, 0.9);
const water = (P: Pal): THREE.MeshStandardMaterial => P.get('water', () => new THREE.MeshStandardMaterial({ color: 0x3f86b8, roughness: 0.15, metalness: 0.1 }));
const rubber = (P: Pal): THREE.MeshStandardMaterial => std(P, 'rubber', 0x24262a, 0, 0.85);
const lead = (P: Pal): THREE.MeshStandardMaterial => std(P, 'lead', 0x8c9196, 0.6, 0.5);
const glass = (P: Pal): THREE.MeshStandardMaterial => std(P, 'glassBlue', 0x9fc4d8, 0.3, 0.1);
const gravel = (P: Pal): THREE.MeshStandardMaterial => std(P, 'gravel', 0x7a746a, 0, 1, true);
const soot = (P: Pal): THREE.MeshStandardMaterial => std(P, 'soot', 0x2a2522, 0, 1);
const tile = (P: Pal): THREE.MeshStandardMaterial => std(P, 'roofTile', 0x4a4f57, 0.1, 0.7);

// ───────── 연표 사건 ─────────

/** 움집: 둥글게 판 바닥(흙 테) + 원뿔 지붕(짚) + 꼭대기로 나온 서까래 끝 + 출입구 */
export function miniPithouse(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, grass(P), 0.36, 0.38, 0.04, 0, 0.02, 0, 32);
  const rim = mesh(new THREE.TorusGeometry(0.29, 0.03, 8, 32), earth(P), 0, 0.045, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  lathe(
    g,
    thatch(P),
    [
      [0.3, 0],
      [0.24, 0.1],
      [0.14, 0.24],
      [0.05, 0.34],
      [0.0, 0.37]
    ],
    0,
    0.04,
    0,
    20
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod(g, darkwood(P), 0.008, [Math.cos(a) * 0.02, 0.39, Math.sin(a) * 0.02], [Math.cos(a) * 0.07, 0.47, Math.sin(a) * 0.07]);
  }
  // 출입구(앞 = +x): 작은 덧지붕
  box(g, thatch(P), 0.12, 0.08, 0.13, 0.27, 0.08, 0);
  box(g, soot(P), 0.02, 0.06, 0.07, 0.336, 0.07, 0);
  return { object: g };
}

/** 피라미드: 돌덩이 층을 쌓아 올린 큰 돌 건축물(모래 받침) */
export function miniPyramid(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, sand(P), 0.7, 0.03, 0.7, 0, 0.015, 0);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const s = 0.58 * (1 - i / n);
    box(g, sandstone(P), s, 0.042, s, 0, 0.03 + 0.021 + i * 0.042, 0);
  }
  return { object: g };
}

/** 고인돌: 받침돌 넷 위에 큰 덮개돌(탁자 꼴), 풀밭 받침 */
export function miniDolmen(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, grass(P), 0.36, 0.38, 0.04, 0, 0.02, 0, 28);
  for (const [x, z, s] of [
    [0.1, 0.13, 1],
    [0.1, -0.13, 2],
    [-0.12, 0.12, 3],
    [-0.12, -0.12, 4]
  ] as const)
    g.add(mesh(rockGeo(0.05, 0.6, 2.4, 1.0, s, 0.25), rock(P), x, 0.04 + 0.11, z));
  const cap = mesh(rockGeo(0.2, 1.5, 0.32, 1.25, 9, 0.3, 2), rock(P), 0, 0.04 + 0.23 + 0.05, 0);
  cap.rotation.y = 0.2;
  g.add(cap);
  return { object: g };
}

/** 돌 기둥과 돌 보: 세 단 받침 위 촘촘한 기둥 두 줄 + 두꺼운 돌 보 + 세모 박공 */
export function miniColonnade(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const m = marble(P);
  for (let i = 0; i < 3; i++) box(g, m, 0.34 - i * 0.03, 0.025, 0.62 - i * 0.03, 0, 0.0125 + i * 0.025, 0);
  const top = 0.075;
  const colH = 0.3;
  for (const x of [0.1, -0.1])
    for (let k = 0; k < 6; k++) cylY(g, m, 0.02, 0.024, colH, x, top + colH / 2, -0.24 + k * 0.096, 14);
  box(g, m, 0.27, 0.05, 0.56, 0, top + colH + 0.025, 0);
  const s = new THREE.Shape();
  s.moveTo(-0.14, 0);
  s.lineTo(0.14, 0);
  s.lineTo(0, 0.08);
  s.closePath();
  const pg = new THREE.ExtrudeGeometry(s, { depth: 0.56, bevelEnabled: false });
  pg.translate(0, 0, -0.28);
  g.add(mesh(pg, m, 0, top + colH + 0.05, 0));
  return { object: g };
}

/** 퐁뒤가르 수도교: 3층 아치(아래 큰 아치, 가운데 아치, 위 작은 아치 줄) + 꼭대기 물길 */
export function miniAqueduct(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const st = sandstone(P);
  box(g, rock(P), 0.16, 0.03, 0.74, 0, 0.015, 0);
  const L = 0.7;
  g.add(mesh(archWallGeo(L, 0.18, 0.12, 4, 0.12, 0.08), st, 0, 0.03, 0));
  g.add(mesh(archWallGeo(L, 0.15, 0.1, 5, 0.1, 0.06), st, 0, 0.21, 0));
  g.add(mesh(archWallGeo(L, 0.07, 0.08, 12, 0.04, 0.03), st, 0, 0.36, 0));
  box(g, st, 0.08, 0.02, L, 0, 0.44, 0);
  box(g, water(P), 0.04, 0.008, L - 0.02, 0, 0.452, 0);
  return { object: g };
}

/** 판테온의 돔: 둥근 벽 + 위로 얇아지는 반구 돔(꼭대기 구멍) + 앞 기둥 현관 */
export function miniDome(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const c = concrete(P);
  cylY(g, c, 0.24, 0.24, 0.16, -0.04, 0.08, 0, 36);
  g.add(mesh(new THREE.SphereGeometry(0.245, 36, 14, 0, Math.PI * 2, 0.12, Math.PI / 2 - 0.12), c, -0.04, 0.16, 0));
  for (let i = 0; i < 3; i++) cylY(g, c, 0.25 - i * 0.02, 0.255 - i * 0.02, 0.018, -0.04, 0.17 + i * 0.018, 0, 36);
  const m = marble(P);
  box(g, m, 0.18, 0.02, 0.3, 0.2, 0.01, 0);
  for (let k = 0; k < 4; k++) cylY(g, m, 0.012, 0.014, 0.15, 0.27, 0.02 + 0.075, -0.12 + k * 0.08, 12);
  box(g, m, 0.18, 0.025, 0.3, 0.2, 0.183, 0);
  const s = new THREE.Shape();
  s.moveTo(-0.15, 0);
  s.lineTo(0.15, 0);
  s.lineTo(0, 0.06);
  s.closePath();
  const pg = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false });
  pg.rotateY(Math.PI / 2);
  pg.translate(0.11, 0, 0);
  g.add(mesh(pg, m, 0, 0.195, 0));
  return { object: g };
}

/** 청운교·백운교의 홍예: 반원 홍예가 뚫린 돌 다리 + 둘레의 쐐기 돌(가운데 이맛돌) + 양 끝 돌 계단 */
export function miniHongye(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const gr = granite(P);
  box(g, grass(P), 0.36, 0.03, 0.72, 0, 0.015, 0);
  g.add(mesh(archWallGeo(0.3, 0.2, 0.26, 1, 0.16, 0.06), gr, 0, 0.03, 0));
  const r = 0.095;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    const b = box(g, i === 4 ? std(P, 'keystone', 0xd8d0c0, 0, 0.8) : std(P, 'voussoir', 0xa49d90, 0, 0.85), 0.27, 0.035, 0.028, 0, 0.03 + 0.06 + Math.sin(a) * r, Math.cos(a) * r);
    b.rotation.x = -(a - Math.PI / 2);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) box(g, gr, 0.26, 0.2 - k * 0.05, 0.05, 0, 0.03 + (0.2 - k * 0.05) / 2, s * (0.175 + k * 0.05));
  return { object: g };
}

/** 전면 구들: 잘라 본 방바닥 — 아궁이(불빛) → 고래 둑 → 구들장(뒤쪽만 덮음) → 굴뚝 */
export function miniGudeul(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const st = rock(P);
  const e = earth(P);
  const bd = std(P, 'brickDark', 0x6a4030, 0, 0.9);
  box(g, e, 0.56, 0.04, 0.42, 0, 0.02, 0);
  for (let k = 0; k < 5; k++) box(g, st, 0.03, 0.06, 0.4, -0.2 + k * 0.1, 0.07, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) box(g, std(P, 'slab', 0x9a9285, 0, 0.9, true), 0.11, 0.025, 0.1, -0.165 + i * 0.11, 0.1 + 0.0125, -0.15 + j * 0.105);
  box(g, e, 0.46, 0.02, 0.09, 0, 0.135, -0.155);
  box(g, bd, 0.08, 0.1, 0.16, 0.29, 0.09, 0.1);
  box(g, glow(P, 'fire', 0xff7a1f, 2.4), 0.012, 0.045, 0.08, 0.333, 0.07, 0.1);
  cylY(g, bd, 0.03, 0.035, 0.36, -0.29, 0.22, -0.12, 12);
  return { object: g };
}

/** 경주 석빙고: 반쯤 묻힌 긴 돌 굴 — 홍예 갈비 다섯 + 그 사이 돌 천장 + 위 바람구멍 둘 + 입구 계단 */
export function miniIcehouse(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const gr = granite(P);
  box(g, grass(P), 0.46, 0.03, 0.72, 0, 0.015, 0);
  const mound = mesh(new THREE.SphereGeometry(0.3, 28, 12, Math.PI, Math.PI, 0, Math.PI / 2), grass(P), 0, 0.03, 0);
  mound.scale.set(0.8, 0.62, 1.15);
  g.add(mound);
  const vault = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 24, 1, true, Math.PI / 2, Math.PI), gr, 0, 0.03, 0);
  vault.rotation.x = Math.PI / 2;
  g.add(vault);
  for (let k = 0; k < 5; k++) g.add(mesh(new THREE.TorusGeometry(0.165, 0.016, 6, 24, Math.PI), std(P, 'rib', 0xa8a294, 0, 0.85), 0, 0.03, -0.24 + k * 0.12));
  for (const z of [-0.18, 0.06]) {
    box(g, gr, 0.06, 0.08, 0.06, -0.02, 0.24, z);
    box(g, gr, 0.08, 0.015, 0.08, -0.02, 0.285, z);
  }
  for (let k = 0; k < 3; k++) box(g, gr, 0.14, 0.02, 0.04, 0, 0.04 + k * 0.02, 0.33 - k * 0.04);
  return { object: g };
}

/** 거중기: 나무 틀 + 위 가로대 도르래 넷 · 아래 가로대 도르래 넷 + 줄 여덟 가닥 + 매단 돌 + 옆 감는 굴대 */
export function miniGeojunggi(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P);
  const dw = darkwood(P);
  box(g, earth(P), 0.5, 0.03, 0.5, 0, 0.015, 0);
  const H = 0.5;
  for (const z of [-0.18, 0.18]) {
    rod(g, w, 0.012, [0.14, 0.03, z], [0.02, H, z]);
    rod(g, w, 0.012, [-0.14, 0.03, z], [-0.02, H, z]);
  }
  box(g, dw, 0.05, 0.035, 0.42, 0, H + 0.01, 0);
  const pul = std(P, 'pulley', 0x6a4a2c, 0, 0.7);
  const zs = [-0.105, -0.035, 0.035, 0.105];
  for (const z of zs) cylZ(g, pul, 0.022, 0.014, 0, H - 0.025, z, 14);
  const ly = 0.2;
  box(g, dw, 0.04, 0.03, 0.3, 0, ly, 0);
  for (const z of zs) cylZ(g, pul, 0.02, 0.014, 0, ly - 0.025, z, 14);
  for (const z of zs) for (const dx of [-0.02, 0.02]) rod(g, rope(P), 0.003, [dx, H - 0.025, z], [dx, ly - 0.025, z], 5);
  rod(g, rope(P), 0.004, [0, ly - 0.015, -0.06], [0, 0.12, 0], 5);
  rod(g, rope(P), 0.004, [0, ly - 0.015, 0.06], [0, 0.12, 0], 5);
  g.add(mesh(rockGeo(0.07, 1.4, 0.9, 1.1, 5, 0.25), rock(P), 0, 0.085, 0));
  box(g, dw, 0.03, 0.1, 0.03, 0.2, 0.08, -0.12);
  box(g, dw, 0.03, 0.1, 0.03, 0.2, 0.08, 0.12);
  cylZ(g, w, 0.025, 0.26, 0.2, 0.13, 0, 14);
  rod(g, rope(P), 0.003, [0.2, 0.155, 0.0], [0.02, H - 0.005, 0.105], 5);
  return { object: g };
}

/** 템스 강 밑 터널: 벽돌 쌍굴(아치 둘) + 앞에 칸칸이 나뉜 쇠틀(방패) + 칸마다 앞을 막은 널판(하나는 떼어 냄) */
export function miniShield(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, earth(P), 0.6, 0.03, 0.6, 0, 0.015, 0);
  g.add(mesh(archWallGeo(0.44, 0.3, 0.34, 2, 0.15, 0.11), brick(P), -0.12, 0.03, 0));
  const ir = iron(P);
  const fx = 0.1;
  for (let k = 0; k <= 6; k++) box(g, ir, 0.06, 0.32, 0.018, fx, 0.03 + 0.16, -0.22 + k * (0.44 / 6));
  for (let j = 0; j <= 3; j++) box(g, ir, 0.06, 0.018, 0.46, fx, 0.03 + j * 0.1 + 0.01, 0);
  const board = wood(P);
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 3; j++) {
      if (k === 2 && j === 1) continue;
      box(g, board, 0.012, 0.08, 0.06, fx + 0.035, 0.03 + j * 0.1 + 0.06, -0.22 + (k + 0.5) * (0.44 / 6));
    }
  g.add(mesh(rockGeo(0.05, 1.2, 0.8, 1.2, 3, 0.3), earth(P), fx + 0.12, 0.07, -0.07));
  return { object: g };
}

/** 포틀랜드 시멘트: 병 꼴 벽돌 가마 + 회색 가루 더미 + 석회암·점토 덩이 */
export function miniKiln(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, std(P, 'yard', 0x9a9488, 0, 1), 0.6, 0.03, 0.5, 0, 0.015, 0);
  lathe(
    g,
    brick(P),
    [
      [0.0, 0],
      [0.15, 0],
      [0.16, 0.08],
      [0.15, 0.18],
      [0.1, 0.3],
      [0.055, 0.38],
      [0.05, 0.45],
      [0.0, 0.45]
    ],
    -0.1,
    0.03,
    0,
    28
  );
  box(g, glow(P, 'fire', 0xff7a1f, 2.4), 0.012, 0.05, 0.06, 0.058, 0.07, 0);
  cylY(g, std(P, 'cement', 0xa7a7a2, 0, 1), 0.0, 0.1, 0.09, 0.17, 0.075, 0.1, 20);
  g.add(mesh(rockGeo(0.04, 1.2, 0.8, 1, 2, 0.3, 0), std(P, 'limestone', 0xd9d3c2, 0, 0.9, true), 0.18, 0.06, -0.1));
  g.add(mesh(rockGeo(0.035, 1.2, 0.8, 1, 6, 0.3, 0), std(P, 'clay', 0x9c6a48, 0, 0.95, true), 0.1, 0.055, -0.16));
  return { object: g };
}

/** 철근 콘크리트 보: 두 받침 위 보(가운데 앞쪽을 잘라 속이 보임) — 아랫면 가까이 철근 셋 + 띠철근 */
export function miniRcBeam(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const c = concrete(P);
  const st = steel(P);
  for (const z of [-0.28, 0.28]) box(g, c, 0.16, 0.14, 0.08, 0, 0.07, z);
  const bh = 0.12;
  const by = 0.14 + bh / 2;
  box(g, c, 0.12, bh, 0.22, 0, by, -0.2);
  box(g, c, 0.12, bh, 0.22, 0, by, 0.2);
  box(g, c, 0.05, bh, 0.18, -0.035, by, 0);
  for (const x of [-0.035, 0, 0.035]) cylZ(g, st, 0.007, 0.64, x, 0.14 + 0.02, 0, 8);
  for (const x of [-0.035, 0.035]) cylZ(g, st, 0.004, 0.64, x, 0.14 + bh - 0.018, 0, 6);
  for (let k = 0; k < 5; k++) {
    const r = mesh(new THREE.TorusGeometry(0.05, 0.0025, 4, 4), st, 0, by, -0.08 + k * 0.04);
    r.rotation.z = Math.PI / 4;
    r.scale.set(1, 1.3, 1);
    g.add(r);
  }
  return { object: g };
}

/** 승강대 안전 장치: 양옆 기둥의 톱니 막대 + 승강대 + 위 활꼴 용수철과 양 끝 걸쇠 + 끊어진 줄 */
export function miniElevator(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P);
  const ir = iron(P);
  box(g, concrete(P), 0.42, 0.03, 0.42, 0, 0.015, 0);
  const H = 0.56;
  for (const z of [-0.15, 0.15]) {
    box(g, w, 0.05, H, 0.04, 0, 0.03 + H / 2, z);
    for (let k = 0; k < 14; k++) {
      const t = box(g, ir, 0.04, 0.014, 0.014, 0, 0.06 + k * 0.036, z - Math.sign(z) * 0.026);
      t.rotation.x = Math.PI / 4;
    }
  }
  box(g, w, 0.07, 0.04, 0.36, 0, 0.03 + H + 0.02, 0);
  const py = 0.25;
  box(g, w, 0.2, 0.02, 0.24, 0.02, py, 0);
  for (const z of [-0.11, 0.11]) box(g, w, 0.02, 0.14, 0.02, 0.02, py + 0.07, z);
  const spring = mesh(new THREE.TorusGeometry(0.12, 0.007, 6, 20, Math.PI), ir, 0.02, py + 0.12, 0);
  spring.rotation.y = Math.PI / 2;
  spring.scale.set(1, 0.4, 1);
  g.add(spring);
  for (const z of [-0.118, 0.118]) box(g, ir, 0.03, 0.025, 0.02, 0.02, py + 0.13, z);
  rod(g, rope(P), 0.004, [0.02, 0.03 + H, 0], [0.02, py + 0.32, 0], 5);
  rod(g, rope(P), 0.004, [0.02, py + 0.24, 0], [0.02, py + 0.17, 0], 5);
  return { object: g };
}

/** 런던의 큰 하수관: 벽돌 큰 관(앞 위쪽을 잘라 물길이 보임)에 작은 관 둘이 옆에서 이어짐 */
export function miniSewer(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, earth(P), 0.5, 0.03, 0.7, 0, 0.015, 0);
  const b = brick(P);
  const big = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.66, 24, 1, true, Math.PI, Math.PI * 1.5), b, -0.04, 0.15, 0);
  big.rotation.x = Math.PI / 2;
  g.add(big);
  box(g, water(P), 0.15, 0.01, 0.64, -0.04, 0.07, 0);
  for (const z of [-0.18, 0.14]) {
    const s = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14, 1, true), b, 0.17, 0.12, z);
    s.rotation.z = Math.PI / 2 - 0.25;
    g.add(s);
  }
  return { object: g };
}

/** 브루클린 다리: 쌍아치 문 꼴 돌 주탑 둘 + 굽은 주 케이블 + 매단 줄 + 상판 */
export function miniSuspension(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, water(P), 0.3, 0.01, 0.8, 0, 0.005, 0);
  const L = 0.8;
  const deckY = 0.13;
  box(g, girder(P), 0.12, 0.02, L, 0, deckY, 0);
  const TH = 0.42;
  for (const z of [-0.2, 0.2]) {
    const tw = mesh(archWallGeo(0.17, TH, 0.05, 2, 0.05, 0.22), granite(P), 0, 0.01, z);
    tw.rotation.y = Math.PI / 2;
    g.add(tw);
    box(g, granite(P), 0.19, 0.04, 0.07, 0, 0.01 + TH + 0.02, z);
  }
  const top = 0.01 + TH;
  const sag = (z: number): number => deckY + 0.06 + (top - deckY - 0.06) * Math.pow(z / 0.2, 2);
  for (const x of [-0.055, 0.055]) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const z = -0.4 + (i / 20) * 0.8;
      let y: number;
      if (z < -0.2) y = deckY + 0.02 + ((z + 0.4) / 0.2) * (top - deckY - 0.02);
      else if (z > 0.2) y = top - ((z - 0.2) / 0.2) * (top - deckY - 0.02);
      else y = sag(z);
      pts.push([x, y, z]);
    }
    tube(g, steel(P), pts, 0.005, 40);
    for (let k = -7; k <= 7; k++) {
      const z = k * 0.025;
      rod(g, steel(P), 0.0018, [x, deckY + 0.01, z], [x, sag(z), z], 4);
    }
  }
  return { object: g };
}

/** 철골 뼈대 건물: 강철 기둥과 보의 칸칸 뼈대 + 뒤쪽 아래 몇 층만 얇은 벽돌 벽 */
export function miniSteelFrame(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const s = girder(P);
  box(g, concrete(P), 0.36, 0.03, 0.36, 0, 0.015, 0);
  const floors = 7;
  const fh = 0.075;
  const xs = [-0.13, 0, 0.13];
  for (const x of xs) for (const z of xs) box(g, s, 0.014, floors * fh, 0.014, x, 0.03 + (floors * fh) / 2, z);
  for (let f = 1; f <= floors; f++) {
    const y = 0.03 + f * fh;
    for (const x of xs) box(g, s, 0.012, 0.012, 0.28, x, y, 0);
    for (const z of xs) box(g, s, 0.28, 0.012, 0.012, 0, y, z);
  }
  box(g, brick(P), 0.01, fh * 4, 0.27, -0.137, 0.03 + fh * 2, 0);
  return { object: g };
}

/** 뚝도 정수장: 완속 여과지(잘라 본 못: 자갈층·모래층·물) + 옆 작은 벽돌 건물 */
export function miniWaterworks(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const c = concrete(P);
  box(g, grass(P), 0.62, 0.03, 0.5, 0, 0.015, 0);
  const x0 = 0.05;
  box(g, c, 0.36, 0.16, 0.02, x0, 0.03 + 0.08, -0.2);
  box(g, c, 0.02, 0.16, 0.4, x0 - 0.18, 0.03 + 0.08, 0);
  box(g, c, 0.36, 0.16, 0.02, x0, 0.03 + 0.08, 0.2);
  box(g, gravel(P), 0.34, 0.04, 0.38, x0 + 0.005, 0.03 + 0.02, 0);
  box(g, sand(P), 0.34, 0.05, 0.38, x0 + 0.005, 0.03 + 0.04 + 0.025, 0);
  box(g, water(P), 0.34, 0.04, 0.38, x0 + 0.005, 0.03 + 0.09 + 0.02, 0);
  box(g, brick(P), 0.12, 0.12, 0.16, -0.23, 0.03 + 0.06, 0.1);
  const roof = mesh(new THREE.ConeGeometry(0.12, 0.06, 4), tile(P), -0.23, 0.03 + 0.12 + 0.03, 0.1);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return { object: g };
}

/** 금문교의 케이블: 주탑 위 안장 + 가는 강선 여러 올을 나란히 모은 케이블 + 공중에서 강선을 끄는 바퀴 */
export function miniCableSpin(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const tower = std(P, 'towerRed', 0xb4442c, 0.3, 0.55);
  box(g, concrete(P), 0.3, 0.03, 0.62, 0, 0.015, 0);
  for (const x of [-0.09, 0.09]) box(g, tower, 0.04, 0.46, 0.05, x, 0.03 + 0.23, -0.18);
  box(g, tower, 0.22, 0.04, 0.05, 0, 0.3, -0.18);
  box(g, tower, 0.22, 0.04, 0.06, 0, 0.47, -0.18);
  for (const x of [-0.09, 0.09]) box(g, iron(P), 0.05, 0.03, 0.08, x, 0.505, -0.18);
  for (let i = 0; i < 9; i++) {
    const dx = ((i % 3) - 1) * 0.007;
    const dy = (Math.floor(i / 3) - 1) * 0.007;
    for (const x of [-0.09, 0.09]) rod(g, steel(P), 0.0028, [x + dx, 0.53 + dy, -0.18], [x + dx, 0.09 + dy, 0.27], 4);
  }
  const wheel = mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 20), iron(P), 0.09, 0.335 + 0.045, 0.06);
  wheel.rotation.y = Math.PI / 2;
  g.add(wheel);
  rod(g, steel(P), 0.002, [0.09, 0.335 + 0.045, 0.06], [0.09, 0.56, 0.06], 4);
  box(g, concrete(P), 0.26, 0.07, 0.08, 0, 0.065, 0.28);
  return { object: g };
}

/** 면진 받침: 땅 판과 건물 사이의 받침 넷(고무와 강판을 번갈아 쌓고 가운데 납 기둥) + 층 줄이 보이는 건물 */
export function miniIsolated(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const c = concrete(P);
  box(g, c, 0.5, 0.05, 0.5, 0, 0.025, 0);
  const by = 0.05;
  const bh = 0.09;
  for (const x of [-0.14, 0.14])
    for (const z of [-0.14, 0.14]) {
      for (let k = 0; k < 6; k++) cylY(g, k % 2 ? steel(P) : rubber(P), 0.05, 0.05, bh / 6, x, by + (k + 0.5) * (bh / 6), z, 18);
      cylY(g, lead(P), 0.015, 0.015, bh + 0.004, x, by + bh / 2, z, 10);
      for (const yy of [by + 0.004, by + bh - 0.004]) cylY(g, steel(P), 0.06, 0.06, 0.008, x, yy, z, 18);
    }
  box(g, c, 0.46, 0.04, 0.46, 0, by + bh + 0.02, 0);
  const fy = by + bh + 0.04;
  const floors = 4;
  for (let f = 0; f < floors; f++) {
    box(g, std(P, 'facade', 0xdedbd2, 0, 0.7), 0.4, 0.07, 0.4, 0, fy + f * 0.08 + 0.035, 0);
    box(g, glass(P), 0.405, 0.03, 0.36, 0, fy + f * 0.08 + 0.04, 0);
    box(g, glass(P), 0.36, 0.03, 0.405, 0, fy + f * 0.08 + 0.04, 0);
    if (f < floors - 1) box(g, c, 0.41, 0.01, 0.41, 0, fy + f * 0.08 + 0.075, 0);
  }
  box(g, c, 0.42, 0.02, 0.42, 0, fy + floors * 0.08 + 0.005, 0);
  return { object: g };
}

// ───────── 문 옆(관마다) ─────────

/** 첨성대: 둥근 몸통(돌 층 줄눈) + 가운데 네모 창 + 꼭대기 井 꼴 돌 틀, 네모 받침 */
export function miniCheomseongdae(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const gr = granite(P);
  box(g, gr, 0.36, 0.04, 0.36, 0, 0.02, 0);
  box(g, gr, 0.3, 0.03, 0.3, 0, 0.055, 0);
  const courses = std(P, 'courses', 0xc5bba8, 0, 0.9);
  const body = P.get('cheomBody', () => {
    const map = canvasTex(256, 512, (q) => {
      q.fillStyle = '#c9bfa9';
      q.fillRect(0, 0, 256, 512);
      q.strokeStyle = 'rgba(80,70,56,0.6)';
      q.lineWidth = 3;
      for (let r = 0; r <= 27; r++) {
        const y = (r / 27) * 512;
        q.beginPath();
        q.moveTo(0, y);
        q.lineTo(256, y);
        q.stroke();
        for (let c = 0; c < 12; c++) {
          const x = c * (256 / 12) + (r % 2 ? 10 : 0);
          q.beginPath();
          q.moveTo(x, y);
          q.lineTo(x, y + 512 / 27);
          q.stroke();
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  });
  lathe(
    g,
    body,
    [
      [0.13, 0],
      [0.128, 0.06],
      [0.12, 0.14],
      [0.105, 0.22],
      [0.088, 0.3],
      [0.078, 0.36],
      [0.075, 0.4],
      [0.0, 0.4]
    ],
    0,
    0.07,
    0,
    32
  );
  box(g, soot(P), 0.03, 0.05, 0.05, 0.105, 0.07 + 0.2, 0);
  for (const y of [0.07 + 0.4 + 0.012, 0.07 + 0.4 + 0.036])
    for (const o of [-0.065, 0.065]) {
      box(g, courses, 0.19, 0.022, 0.026, 0, y, o);
      box(g, courses, 0.026, 0.022, 0.19, o, y + 0.001, 0);
    }
  return { object: g };
}

/** 한옥 뼈대: 주춧돌 위 기둥 여섯 + 창방 + 대들보 + 동자 기둥·종보 + 도리·마룻대 + 서까래(지붕 없이 뼈대만) */
export function miniHanokFrame(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P);
  const dw = darkwood(P);
  box(g, granite(P), 0.46, 0.05, 0.62, 0, 0.025, 0);
  const H = 0.24;
  const xs = [-0.15, 0.15];
  const zs = [-0.24, 0, 0.24];
  let seed = 1;
  for (const x of xs)
    for (const z of zs) {
      g.add(mesh(rockGeo(0.03, 1.1, 0.55, 1.1, seed++, 0.2, 0), rock(P), x, 0.065, z));
      cylY(g, w, 0.018, 0.02, H, x, 0.07 + H / 2, z, 12);
    }
  for (const x of xs) box(g, dw, 0.03, 0.03, 0.52, x, 0.07 + H + 0.015, 0);
  for (const z of zs) box(g, w, 0.34, 0.035, 0.035, 0, 0.07 + H + 0.05, z);
  for (const z of zs) {
    for (const x of [-0.07, 0.07]) box(g, w, 0.02, 0.06, 0.02, x, 0.07 + H + 0.095, z);
    box(g, w, 0.18, 0.025, 0.03, 0, 0.07 + H + 0.135, z);
    box(g, w, 0.02, 0.05, 0.02, 0, 0.07 + H + 0.17, z);
  }
  const ridgeY = 0.07 + H + 0.2;
  box(g, dw, 0.03, 0.03, 0.6, 0, ridgeY, 0);
  for (const x of [-0.15, 0.15]) box(g, dw, 0.022, 0.022, 0.6, x, 0.07 + H + 0.08, 0);
  for (const x of [-0.07, 0.07]) box(g, dw, 0.022, 0.022, 0.6, x, 0.07 + H + 0.16, 0);
  for (let k = 0; k < 9; k++) {
    const z = -0.26 + k * 0.065;
    for (const s of [-1, 1]) rod(g, w, 0.006, [0, ridgeY + 0.012, z], [s * 0.27, 0.07 + H + 0.03, z], 5);
  }
  return { object: g };
}

/** 사장교: 상판 + 가운데 ㅅ 꼴 주탑 + 주탑에서 상판으로 곧게 뻗은 줄(부채 꼴) */
export function miniCableStayed(_c = 0, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, water(P), 0.3, 0.01, 0.9, 0, 0.005, 0);
  const deckY = 0.12;
  const c = concrete(P);
  box(g, c, 0.12, 0.02, 0.9, 0, deckY, 0);
  for (const z of [-0.35, 0.35]) box(g, c, 0.08, deckY, 0.05, 0, deckY / 2, z);
  const TH = 0.5;
  rod(g, c, 0.014, [-0.08, 0.01, 0], [0, TH, 0], 10);
  rod(g, c, 0.014, [0.08, 0.01, 0], [0, TH, 0], 10);
  box(g, c, 0.16, 0.02, 0.04, 0, deckY - 0.02, 0);
  for (let k = 1; k <= 7; k++)
    for (const s of [-1, 1]) for (const x of [-0.05, 0.05]) rod(g, steel(P), 0.0018, [x * 0.15, TH - 0.03 - k * 0.012, 0], [x, deckY + 0.01, s * k * 0.055], 4);
  return { object: g };
}
