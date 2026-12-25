// 수송기술 박물관 미니어처(로비 세 갈래 연표의 사건마다 하나 · 문 옆 · 준비 중 관 가운데) — docs/tech-text/trans/lobby.md 2절.
// 로고·글자·사람 없이 실물의 짜임(바퀴 수, 굴뚝, 돛대, 날개 모양)만 살린 단순한 코드 모형. 크기는 로비가 맞춰 줄인다
// — 미니어처의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고 앞(달리는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음, src/lee/minis.ts)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고
// mergeStatic 하면 재질 수만큼만 그린다. 움직이는 부분은 없다(모두 합칠 수 있게).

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
/** 눕힌 원기둥(축 = x, 길이 방향) */
const cylX = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 24, r2 = r): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r2, r, len, seg), mat, x, y, z);
  m.rotation.z = -Math.PI / 2; // +y → +x : 윗 반지름 r2 가 앞(+x)
  g.add(m);
  return m;
};
/** 눕힌 원기둥(축 = z, 바퀴·굴대) */
const cylZ = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 24): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return m;
};
const ball = (g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, seg = 18): THREE.Mesh => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.6)), mat, x, y, z);
  g.add(m);
  return m;
};
/** a → b 를 잇는 가는 막대 */
function rod(g: THREE.Object3D, mat: THREE.Material, r: number, a: [number, number, number], b: [number, number, number], seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  g.add(m);
  return m;
}

/** 살 바퀴(축 = z): 테 + 바퀴통 + 살 */
function spokeWheel(g: THREE.Object3D, rim: THREE.Material, spokeM: THREE.Material, r: number, w: number, x: number, y: number, z: number, spokes = 10): void {
  const t = mesh(new THREE.TorusGeometry(r - w * 0.35, w * 0.45, 8, 32), rim, x, y, z);
  g.add(t);
  cylZ(g, spokeM, r * 0.16, w * 1.6, x, y, z, 12);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    rod(g, spokeM, Math.max(0.006, w * 0.14), [x, y, z], [x + Math.cos(a) * (r - w * 0.4), y + Math.sin(a) * (r - w * 0.4), z], 5);
  }
}

/** 배 몸통: 앞이 뾰족하고 뒤가 둥근 판을 위로 밀어 올린 꼴(길이 len 을 x 로, 폭 beam 을 z 로). 밑이 y = 0, 높이 h */
function hullGeo(len: number, beam: number, h: number, sharp = 0.35): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hl = len / 2;
  const hb = beam / 2;
  s.moveTo(-hl, -hb * 0.8);
  s.quadraticCurveTo(-hl - hb * 0.15, 0, -hl, hb * 0.8);
  s.lineTo(hl - len * sharp, hb);
  s.quadraticCurveTo(hl - len * sharp * 0.2, hb * 0.6, hl, 0);
  s.quadraticCurveTo(hl - len * sharp * 0.2, -hb * 0.6, hl - len * sharp, -hb);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: h * 0.08, bevelSize: Math.min(hb, h) * 0.12, bevelSegments: 2, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2); // 판(x, y) → 바닥(x, -z) 에 눕히고 위로 밀어 올림
  geo.translate(0, h * 0.08, 0);
  return geo;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ───────── 공용 재질 ─────────

const std = (P: Pal, key: string, color: number, metal = 0, rough = 0.6): THREE.MeshStandardMaterial => P.get(key, () => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }));
function wood(P: Pal, key = 'wood', base = '#7a5230'): THREE.MeshStandardMaterial {
  return P.get(key, () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        const y = rnd(i + key.length) * 256;
        g.strokeStyle = `rgba(${30 + rnd(i + 3) * 30},${16 + rnd(i + 5) * 14},6,${0.15 + rnd(i + 7) * 0.25})`;
        g.lineWidth = 1 + rnd(i + 9) * 2.5;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.025 + i) * 3);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0 });
  });
}
function brick(P: Pal): THREE.MeshStandardMaterial {
  return P.get('brick', () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = '#d8c9b0';
      g.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 16; r++)
        for (let c = -1; c < 9; c++) {
          const v = 120 + rnd(r * 13 + c) * 40;
          g.fillStyle = `rgb(${v + 40},${v * 0.55},${v * 0.42})`;
          g.fillRect(c * 32 + (r % 2) * 16 + 1.5, r * 16 + 1.5, 29, 13);
        }
    });
    map.repeat.set(2, 2);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  });
}
const iron = (P: Pal): THREE.MeshStandardMaterial => std(P, 'iron', 0x26282b, 0.6, 0.45);
const steel = (P: Pal): THREE.MeshStandardMaterial => std(P, 'steel', 0xb7bcc2, 0.9, 0.3);
const brass = (P: Pal): THREE.MeshStandardMaterial => std(P, 'brass', 0xc9a050, 1, 0.3);
const copper = (P: Pal): THREE.MeshStandardMaterial => std(P, 'copper', 0xb8693a, 1, 0.35);
const red = (P: Pal): THREE.MeshStandardMaterial => std(P, 'red', 0xa8352b, 0.2, 0.45);
const navy = (P: Pal): THREE.MeshStandardMaterial => std(P, 'navy', 0x24456e, 0.2, 0.45);
const green = (P: Pal): THREE.MeshStandardMaterial => std(P, 'green', 0x2f6f45, 0.25, 0.45);
const yellow = (P: Pal): THREE.MeshStandardMaterial => std(P, 'yellow', 0xd9a32e, 0.2, 0.45);
const cream = (P: Pal): THREE.MeshStandardMaterial => std(P, 'cream', 0xefe4c8, 0, 0.7);
const white = (P: Pal): THREE.MeshStandardMaterial => std(P, 'white', 0xeceeef, 0.1, 0.35);
const black = (P: Pal): THREE.MeshStandardMaterial => std(P, 'black', 0x15161a, 0.3, 0.5);
const rubber = (P: Pal): THREE.MeshStandardMaterial => std(P, 'rubber', 0x1b1b1d, 0, 0.85);
const cloth = (P: Pal): THREE.MeshStandardMaterial => std(P, 'cloth', 0xe9dcc0, 0, 0.9);
const concrete = (P: Pal): THREE.MeshStandardMaterial => std(P, 'concrete', 0xa29f98, 0, 0.9);
const asphalt = (P: Pal): THREE.MeshStandardMaterial => std(P, 'asphalt', 0x3b3d42, 0, 0.85);
const gold = (P: Pal): THREE.MeshStandardMaterial => std(P, 'gold', 0xd6a83c, 1, 0.32);
const water = (P: Pal): THREE.MeshStandardMaterial => P.get('water', () => new THREE.MeshStandardMaterial({ color: 0x2f6f9e, metalness: 0.3, roughness: 0.15 }));
const glassM = (P: Pal): THREE.MeshStandardMaterial => P.get('glass', () => new THREE.MeshStandardMaterial({ color: 0x23384c, metalness: 0.6, roughness: 0.15 }));

/** 레일 두 줄 + 침목(길이 len, 가운데 x = 0). 레일 윗면 높이 = 0.06 */
function track(g: THREE.Object3D, P: Pal, len: number, gauge = 0.36): void {
  const sl = wood(P, 'sleeper', '#5a4128');
  for (let x = -len / 2 + 0.06; x <= len / 2 - 0.05; x += 0.13) box(g, sl, 0.07, 0.03, gauge + 0.2, x, 0.015, 0);
  for (const s of [-1, 1]) box(g, steel(P), len, 0.03, 0.025, 0, 0.045, (s * gauge) / 2);
}

// ───────── 땅의 갈래 ─────────

/** 통바퀴 수레: 판 두 장을 붙인 통바퀴 둘 + 굴대 + 짐칸 + 끌채(사람·소가 끄는 쪽 = +x) */
export function miniCart(_c = 0xb5803f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'wood-wheel', '#8a6034');
  const bed = wood(P);
  const r = 0.22;
  for (const s of [-1, 1]) {
    cylZ(g, w, r, 0.07, 0, r, s * 0.34, 28);
    cylZ(g, iron(P), r * 0.22, 0.09, 0, r, s * 0.34, 12);
  }
  cylZ(g, wood(P, 'darkwood', '#4e3620'), 0.03, 0.78, 0, r, 0);
  box(g, bed, 0.82, 0.04, 0.5, 0.02, r + 0.07, 0);
  for (const s of [-1, 1]) box(g, bed, 0.82, 0.12, 0.03, 0.02, r + 0.13, s * 0.24);
  box(g, bed, 0.03, 0.12, 0.5, -0.39, r + 0.13, 0);
  for (const s of [-1, 1]) rod(g, wood(P, 'darkwood', '#4e3620'), 0.018, [0.35, r + 0.06, s * 0.14], [1.0, 0.16, s * 0.12]);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.04, 0.03, 0.34, 0.98, 0.16, 0);
  return { object: g };
}

/** 마패: 둥근 구리 판 + 위 고리, 앞면에 말 셋(돋을새김) — 판은 세워 둔다(받침 위) */
export function miniMapae(_c = 0xb5803f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const face = new THREE.Group();
  const cu = copper(P);
  const disc = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 40), cu);
  disc.rotation.z = Math.PI / 2; // 판의 앞 = +x
  face.add(disc);
  const ring = mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), cu, 0, 0.39, 0);
  ring.rotation.y = Math.PI / 2;
  face.add(ring);
  const rim = mesh(new THREE.TorusGeometry(0.315, 0.014, 6, 40), brass(P));
  rim.rotation.y = Math.PI / 2;
  rim.position.x = 0.026;
  face.add(rim);
  // 말(옆모습): 몸통 + 목·머리 + 다리 넷 — 판 앞면에 붙인 얕은 돋을새김
  const horse = (hz: number, hy: number, k: number): void => {
    const hm = brass(P);
    const hg = new THREE.Group();
    box(hg, hm, 0.02, 0.06, 0.13, 0, 0.07, 0);
    rod(hg, hm, 0.013, [0, 0.09, 0.06], [0, 0.14, 0.09]);
    box(hg, hm, 0.02, 0.025, 0.05, 0, 0.145, 0.105);
    for (const lz of [-0.05, 0.05]) rod(hg, hm, 0.009, [0, 0.05, lz], [0, 0, lz + 0.01]);
    rod(hg, hm, 0.008, [0, 0.08, -0.065], [0, 0.03, -0.085]);
    hg.scale.setScalar(k);
    hg.position.set(0.035, hy, hz);
    face.add(hg);
  };
  horse(-0.12, -0.12, 1);
  horse(0.11, -0.12, 1);
  horse(0, 0.06, 1);
  face.position.y = 0.42;
  g.add(face);
  // 받침: 낮은 나무 받침 + 판을 끼운 홈
  box(g, wood(P, 'darkwood', '#4e3620'), 0.18, 0.06, 0.5, 0, 0.03, 0);
  return { object: g };
}

/** 대기압 기관(뉴커먼): 벽돌 기관실 + 지붕 위로 나온 흔들보 + 기관실 안 실린더(앞 벽 트임) + 보 끝의 펌프 막대와 갱도 */
export function miniNewcomen(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const br = brick(P);
  // 기관실: 뒤(-x) 높은 벽돌 집, 앞 위가 트인 모습
  box(g, br, 0.5, 0.9, 0.5, -0.25, 0.45, 0);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.56, 0.04, 0.56, -0.25, 0.92, 0);
  // 보일러(아래 둥근 솥) + 실린더(위)
  cylY(g, copper(P), 0.15, 0.17, 0.18, -0.25, 0.09, 0.27, 20);
  cylY(g, iron(P), 0.09, 0.09, 0.3, -0.25, 0.33, 0.27, 20);
  // 흔들보: 기관실 앞벽 위 받침에 걸침(가운데가 앞벽 위)
  const beam = wood(P, 'beam', '#6b4a2a');
  box(g, beam, 0.95, 0.06, 0.08, 0.05, 1.02, 0);
  box(g, iron(P), 0.06, 0.08, 0.1, 0.0, 0.97, 0);
  // 보 끝 아치 머리(둥근 끝) 대신 짧은 사슬 막대
  rod(g, iron(P), 0.012, [-0.42, 1.0, 0], [-0.42, 0.5, 0]);
  rod(g, iron(P), 0.012, [0.52, 1.0, 0], [0.52, 0.12, 0]);
  // 갱도 입구(펌프 막대가 내려가는 구멍)
  box(g, std(P, 'soot', 0x121110, 0, 1), 0.2, 0.02, 0.2, 0.52, 0.01, 0);
  box(g, wood(P), 0.26, 0.08, 0.04, 0.52, 0.04, 0.12);
  box(g, wood(P), 0.26, 0.08, 0.04, 0.52, 0.04, -0.12);
  // 굴뚝
  box(g, br, 0.12, 0.5, 0.12, -0.42, 1.15, -0.16);
  return { object: g };
}

/** 와트 회전 기관: 흔들보 + 연결 막대 + 큰 플라이휠 + 원심 조속기(공 둘) + 실린더와 따로 된 응축기 통 */
export function miniWatt(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ir = iron(P);
  const st = concrete(P);
  box(g, st, 1.2, 0.08, 0.42, 0, 0.04, 0);
  // 실린더(뒤) + 응축기(실린더 옆 아래)
  cylY(g, std(P, 'green', 0x2f6f45, 0.25, 0.45), 0.09, 0.09, 0.42, -0.42, 0.29, 0, 20);
  cylY(g, brass(P), 0.1, 0.1, 0.03, -0.42, 0.5, 0, 20);
  cylY(g, copper(P), 0.06, 0.06, 0.18, -0.22, 0.17, 0.12, 16);
  // 기둥 + 흔들보
  box(g, ir, 0.06, 0.62, 0.06, 0, 0.39, 0);
  box(g, ir, 1.0, 0.05, 0.05, -0.02, 0.72, 0);
  rod(g, ir, 0.012, [-0.42, 0.7, 0], [-0.42, 0.52, 0]);
  // 연결 막대 → 크랭크 → 플라이휠(앞)
  const fx = 0.44;
  const fy = 0.36;
  rod(g, ir, 0.013, [0.47, 0.7, 0], [fx, fy + 0.1, 0.07]);
  spokeWheel(g, ir, ir, 0.3, 0.04, fx, fy, 0.09, 8);
  box(g, ir, 0.05, fy, 0.05, fx, fy / 2 + 0.04, -0.03);
  // 원심 조속기(기둥 위 공 둘)
  rod(g, brass(P), 0.008, [0.18, 0.08, -0.14], [0.18, 0.5, -0.14]);
  for (const s of [-1, 1]) {
    rod(g, brass(P), 0.006, [0.18, 0.47, -0.14], [0.18 + s * 0.08, 0.38, -0.14]);
    ball(g, brass(P), 0.03, 0.18 + s * 0.08, 0.37, -0.14, 12);
  }
  return { object: g };
}

/** 트레비식 기관차(1804 무렵): 레일 위 가로 원통 보일러 + 한쪽 큰 플라이휠 + 앞으로 굽은 굴뚝 + 작은 바퀴 넷 */
export function miniTrevithick(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  track(g, P, 1.1);
  const ir = iron(P);
  for (const x of [-0.25, 0.25]) for (const s of [-1, 1]) cylZ(g, ir, 0.08, 0.035, x, 0.14, s * 0.18, 18);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.8, 0.05, 0.36, 0, 0.21, 0);
  cylX(g, std(P, 'boiler', 0x3a3d40, 0.7, 0.4), 0.15, 0.72, 0, 0.38, 0, 24);
  // 굴뚝(뒤 끝에서 곧게 높이)
  cylY(g, ir, 0.035, 0.04, 0.6, -0.3, 0.75, 0.02, 12);
  // 플라이휠(옆으로 큰 바퀴)
  spokeWheel(g, ir, ir, 0.24, 0.03, 0.12, 0.45, -0.24, 8);
  // 실린더(보일러 위에 세운) + 피스톤 막대 가로대
  cylY(g, brass(P), 0.05, 0.05, 0.16, 0.22, 0.58, 0, 14);
  box(g, ir, 0.5, 0.03, 0.03, 0.12, 0.7, -0.12);
  return { object: g };
}

/** 로켓호(1829): 노란 가로 보일러 + 높은 흰 굴뚝 + 비스듬히 누운 실린더 + 큰 앞바퀴 둘·작은 뒷바퀴 둘 */
export function miniRocketLoco(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  track(g, P, 1.1);
  const ye = yellow(P);
  const ir = iron(P);
  for (const s of [-1, 1]) {
    spokeWheel(g, yellow(P), ir, 0.2, 0.025, 0.22, 0.26, s * 0.18, 12);
    spokeWheel(g, yellow(P), ir, 0.12, 0.022, -0.28, 0.18, s * 0.18, 10);
  }
  cylZ(g, ir, 0.02, 0.4, 0.22, 0.26, 0);
  cylX(g, ye, 0.12, 0.6, -0.02, 0.42, 0, 24);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.65, 0.04, 0.32, -0.03, 0.3, 0);
  // 굴뚝(앞쪽 높이, 흰 칠)
  cylY(g, white(P), 0.04, 0.045, 0.62, 0.26, 0.8, 0, 14);
  cylY(g, white(P), 0.07, 0.045, 0.05, 0.26, 1.12, 0, 14);
  // 불통(뒤 네모 상자 — 구리)
  box(g, copper(P), 0.16, 0.22, 0.26, -0.37, 0.42, 0);
  // 비스듬한 실린더 둘(뒤 위 → 앞 바퀴 쪽 아래)
  for (const s of [-1, 1]) rod(g, ir, 0.035, [-0.18, 0.55, s * 0.15], [0.12, 0.33, s * 0.17], 12);
  return { object: g };
}

/** 땅속 도시 철도: 둥근 터널 입구(벽돌 아치) 안으로 들어가는 객차 한 칸 + 레일 */
export function miniSubway(_c = 0x2bb39a, P = new Pal()): Mini {
  const g = new THREE.Group();
  track(g, P, 1.2, 0.3);
  const br = brick(P);
  // 아치(반원 고리를 x 축에 세움) + 양 기둥
  const arch = mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 24, Math.PI), br, -0.4, 0.42, 0);
  arch.rotation.y = Math.PI / 2;
  g.add(arch);
  for (const s of [-1, 1]) box(g, br, 0.14, 0.42, 0.14, -0.4, 0.21, s * 0.36);
  box(g, br, 0.14, 0.18, 0.95, -0.4, 0.88, 0);
  // 터널 안 어둠
  const dark = std(P, 'soot', 0x121110, 0, 1);
  box(g, dark, 0.04, 0.6, 0.6, -0.5, 0.36, 0);
  // 객차: 나무 몸통(초록 칠) + 둥근 지붕 + 창(어두운 띠) + 바퀴
  const body = green(P);
  box(g, body, 0.7, 0.3, 0.34, 0.12, 0.3, 0);
  const roof = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 20, 1, false, 0, Math.PI), cream(P), 0.12, 0.45, 0);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  g.add(roof);
  for (const s of [-1, 1]) box(g, glassM(P), 0.56, 0.09, 0.01, 0.12, 0.36, s * 0.172);
  for (const x of [-0.12, 0.36]) for (const s of [-1, 1]) cylZ(g, iron(P), 0.06, 0.03, x, 0.1, s * 0.15, 14);
  return { object: g };
}

/** 벤츠의 세 바퀴 차(1885): 앞 작은 바퀴 하나 + 뒤 큰 살 바퀴 둘, 낮은 의자, 뒤의 기관과 가로 플라이휠, 조향 손잡이 */
export function miniBenz(_c = 0xc4553a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ir = iron(P);
  const rb = rubber(P);
  // 뒤 큰 바퀴 둘(살 바퀴, 쇠 + 검은 테)
  for (const s of [-1, 1]) spokeWheel(g, rb, ir, 0.26, 0.03, -0.22, 0.26, s * 0.3, 14);
  cylZ(g, ir, 0.015, 0.62, -0.22, 0.26, 0);
  // 앞 바퀴 하나
  spokeWheel(g, rb, ir, 0.17, 0.025, 0.42, 0.17, 0, 12);
  // 관 틀(앞으로 굽어 내려옴)
  rod(g, ir, 0.016, [-0.3, 0.3, 0.16], [0.42, 0.22, 0.03]);
  rod(g, ir, 0.016, [-0.3, 0.3, -0.16], [0.42, 0.22, -0.03]);
  // 의자(검은 가죽) + 나무 바닥
  box(g, wood(P), 0.36, 0.03, 0.38, -0.05, 0.36, 0);
  box(g, black(P), 0.22, 0.08, 0.34, -0.08, 0.42, 0);
  box(g, black(P), 0.05, 0.2, 0.34, -0.18, 0.5, 0);
  // 조향 손잡이(세운 막대 + 가로 손잡이)
  rod(g, ir, 0.01, [0.42, 0.2, 0], [0.16, 0.62, 0]);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.03, 0.03, 0.14, 0.16, 0.63, 0);
  // 뒤: 기관(세운 실린더) + 가로로 누운 큰 플라이휠
  cylY(g, brass(P), 0.05, 0.05, 0.16, -0.36, 0.42, 0, 14);
  const fly = mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 28), ir, -0.38, 0.3, 0);
  fly.rotation.x = Math.PI / 2;
  g.add(fly);
  return { object: g };
}

/** 경인선의 증기 기관차(앞 작은 바퀴 둘 + 큰 바퀴 여섯): 검은 보일러, 높은 굴뚝, 물탱크, 기관사실 */
export function miniSteamLoco(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  track(g, P, 1.2);
  const bk = black(P);
  const ir = iron(P);
  const rd = red(P);
  for (const s of [-1, 1]) {
    for (const x of [-0.24, -0.06, 0.12]) spokeWheel(g, ir, ir, 0.1, 0.022, x, 0.16, s * 0.17, 10);
    cylZ(g, ir, 0.055, 0.03, 0.36, 0.11, s * 0.17, 14);
  }
  rod(g, steel(P), 0.008, [-0.24, 0.16, 0.2], [0.12, 0.16, 0.2]);
  box(g, rd, 0.92, 0.04, 0.36, -0.02, 0.28, 0);
  // 보일러 + 앞 연기 상자 + 굴뚝 + 증기 돔
  cylX(g, bk, 0.13, 0.62, 0.12, 0.42, 0, 24);
  cylZ(g, bk, 0.04, 0.02, 0.43, 0.42, 0, 20).scale.set(3.2, 1, 3.2);
  cylY(g, bk, 0.045, 0.035, 0.2, 0.34, 0.63, 0, 14);
  cylY(g, brass(P), 0.045, 0.05, 0.08, 0.06, 0.58, 0, 14);
  // 옆 물탱크(양쪽)
  for (const s of [-1, 1]) box(g, bk, 0.36, 0.16, 0.06, 0.05, 0.4, s * 0.17);
  // 기관사실(뒤)
  box(g, bk, 0.24, 0.32, 0.36, -0.34, 0.46, 0);
  box(g, bk, 0.3, 0.03, 0.42, -0.34, 0.63, 0);
  for (const s of [-1, 1]) box(g, glassM(P), 0.1, 0.08, 0.005, -0.32, 0.53, s * 0.182);
  // 앞 등 + 배장기
  ball(g, brass(P), 0.03, 0.44, 0.58, 0, 10);
  const cow = mesh(new THREE.ConeGeometry(0.16, 0.14, 4), rd, 0.5, 0.12, 0);
  cow.rotation.z = -Math.PI / 2;
  cow.rotation.x = Math.PI / 4;
  g.add(cow);
  return { object: g };
}

/** 고속 도로: 네 차로 길 한 토막(가운데 분리대·차선) + 승용차 하나 */
export function miniHighway(_c = 0xc4553a, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, asphalt(P), 1.3, 0.04, 0.8, 0, 0.02, 0);
  box(g, concrete(P), 1.3, 0.06, 0.05, 0, 0.05, 0);
  const ln = white(P);
  for (const z of [-0.2, 0.2]) for (let x = -0.55; x <= 0.56; x += 0.22) box(g, ln, 0.1, 0.005, 0.015, x, 0.042, z);
  for (const z of [-0.39, 0.39]) box(g, ln, 1.3, 0.005, 0.015, 0, 0.042, z);
  // 승용차(앞 = +x, 바깥 차로)
  const car = new THREE.Group();
  box(car, red(P), 0.42, 0.09, 0.2, 0, 0.09, 0);
  box(car, red(P), 0.22, 0.07, 0.18, -0.03, 0.17, 0);
  box(car, glassM(P), 0.23, 0.05, 0.185, -0.03, 0.17, 0);
  for (const x of [-0.13, 0.13]) for (const s of [-1, 1]) cylZ(car, rubber(P), 0.045, 0.04, x, 0.045, s * 0.09, 14);
  car.position.set(0.15, 0.04, 0.29);
  g.add(car);
  // 가로등 하나
  rod(g, steel(P), 0.01, [-0.5, 0.05, -0.1], [-0.5, 0.5, -0.1]);
  rod(g, steel(P), 0.008, [-0.5, 0.5, -0.1], [-0.4, 0.52, -0.1]);
  return { object: g };
}

// ───────── 물의 갈래 ─────────

/** 통나무배: 통나무 속을 파낸 길쭉한 배 + 노 하나 */
export function miniDugout(_c = 0xb5803f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'log', '#6a4a2c');
  const hull = mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 22, 1, true, Math.PI * 0.08, Math.PI * 0.84), w, 0, 0.16, 0);
  hull.rotation.z = Math.PI / 2;
  hull.rotation.y = 0;
  hull.rotation.x = Math.PI;
  const inner = mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 22, 1, true, Math.PI * 0.08, Math.PI * 0.84), wood(P, 'darkwood', '#4e3620'), 0, 0.16, 0);
  inner.rotation.copy(hull.rotation);
  inner.scale.set(0.9, 1, 0.9);
  (hull.material as THREE.Material).side = THREE.DoubleSide;
  g.add(hull, inner);
  // 두 끝(막힌 통나무 머리)
  for (const s of [-1, 1]) {
    const cap = mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), w, s * 0.6, 0.16, 0);
    cap.scale.set(1.3, 1, 1);
    g.add(cap);
  }
  // 노
  rod(g, wood(P), 0.012, [0.1, 0.3, 0.06], [-0.3, 0.06, 0.24]);
  box(g, wood(P), 0.16, 0.01, 0.06, -0.33, 0.05, 0.25);
  return { object: g };
}

/** 나침반: 나무 그릇 안의 둥근 판(방위 눈금 무늬) + 바늘(빨강 = 북) */
export function miniCompass(_c = 0xb5803f, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, wood(P), 0.34, 0.3, 0.1, 0, 0.05, 0, 40);
  cylY(g, cream(P), 0.29, 0.29, 0.012, 0, 0.106, 0, 40);
  const tick = black(P);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const l = i % 4 === 0 ? 0.06 : 0.03;
    const m = box(g, tick, l, 0.004, 0.008, Math.cos(a) * (0.27 - l / 2), 0.114, Math.sin(a) * (0.27 - l / 2));
    m.rotation.y = -a;
  }
  // 바늘(마름모 둘): +x 빨강, -x 쇠
  const half = (mat: THREE.Material, s: number): void => {
    const geo = new THREE.ConeGeometry(0.035, 0.22, 4);
    const m = mesh(geo, mat, s * 0.11, 0.125, 0);
    m.rotation.z = -s * (Math.PI / 2);
    m.scale.set(1, 1, 0.35);
    g.add(m);
  };
  half(red(P), 1);
  half(steel(P), -1);
  cylY(g, brass(P), 0.02, 0.02, 0.03, 0, 0.13, 0, 12);
  cylY(g, glassM(P), 0.3, 0.3, 0.004, 0, 0.16, 0, 40);
  return { object: g };
}

/** 판옥선(구조만): 넓은 배 몸통 + 위 갑판 위의 판옥(지붕 덮인 2층 갑판)과 돛대 둘 */
export function miniPanokseon(_c = 0xb5803f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P, 'hull', '#6b4a2c');
  g.add(mesh(hullGeo(1.1, 0.42, 0.16, 0.2), w));
  // 아래 갑판 위 둘레 판벽(2층 갑판 사이 = 노 젓는 칸)
  box(g, wood(P, 'darkwood', '#4e3620'), 0.84, 0.12, 0.44, -0.02, 0.24, 0);
  // 위 갑판(판옥)
  box(g, w, 0.9, 0.03, 0.48, -0.02, 0.315, 0);
  box(g, wood(P), 0.36, 0.14, 0.24, -0.08, 0.4, 0);
  const roof = mesh(new THREE.ConeGeometry(0.24, 0.1, 4), wood(P, 'darkwood', '#4e3620'), -0.08, 0.52, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.15, 1, 0.75);
  g.add(roof);
  // 돛대 둘 + 접은 돛
  for (const x of [0.2, -0.32]) {
    rod(g, wood(P, 'darkwood', '#4e3620'), 0.012, [x, 0.33, 0], [x, 0.95, 0]);
    box(g, cloth(P), 0.03, 0.35, 0.3, x + 0.02, 0.72, 0);
  }
  // 노(옆으로 나온 막대 몇)
  for (const s of [-1, 1]) for (let x = -0.3; x <= 0.25; x += 0.14) rod(g, wood(P), 0.006, [x, 0.22, s * 0.21], [x - 0.05, 0.05, s * 0.36]);
  return { object: g };
}

/** 풀턴의 증기선(1807): 긴 낮은 배 + 양옆 물갈퀴 바퀴(외륜) 덮개 + 가는 굴뚝 + 돛대 */
export function miniPaddleSteamer(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  g.add(mesh(hullGeo(1.3, 0.22, 0.1, 0.25), wood(P, 'hull', '#6b4a2c')));
  box(g, cream(P), 1.0, 0.03, 0.2, -0.05, 0.13, 0);
  // 외륜(양옆): 바퀴 + 반원 덮개
  for (const s of [-1, 1]) {
    spokeWheel(g, wood(P, 'darkwood', '#4e3620'), wood(P, 'darkwood', '#4e3620'), 0.12, 0.03, 0, 0.13, s * 0.15, 8);
    const cov = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16, 1, false, 0, Math.PI), wood(P), 0, 0.13, s * 0.15);
    cov.rotation.x = Math.PI / 2;
    cov.rotation.y = Math.PI / 2;
    cov.rotation.z = 0;
    g.add(cov);
  }
  cylZ(g, iron(P), 0.015, 0.36, 0, 0.13, 0);
  // 기관(가운데 상자) + 굴뚝
  box(g, iron(P), 0.18, 0.08, 0.12, -0.05, 0.18, 0);
  cylY(g, black(P), 0.025, 0.025, 0.45, 0.06, 0.38, 0, 12);
  // 돛대 둘
  for (const x of [0.4, -0.42]) rod(g, wood(P, 'darkwood', '#4e3620'), 0.008, [x, 0.14, 0], [x, 0.62, 0]);
  return { object: g };
}

/** 쇠 몸통 스크루 증기선(1843): 검은 쇠 몸통 + 돛대 여럿 + 굴뚝 하나 + 뒤 물속 스크루(보이게 조금 내려 그림) */
export function miniScrewShip(_c = 0x2f7d4f, P = new Pal()): Mini {
  const g = new THREE.Group();
  const hull = mesh(hullGeo(1.3, 0.26, 0.17, 0.22), black(P));
  hull.position.y = 0.06;
  g.add(hull);
  box(g, red(P), 1.15, 0.05, 0.22, -0.04, 0.07, 0);
  box(g, cream(P), 1.05, 0.02, 0.22, -0.05, 0.25, 0);
  cylY(g, std(P, 'funnel', 0xd9c79a, 0.2, 0.5), 0.035, 0.035, 0.28, 0.0, 0.39, 0, 14);
  for (const x of [0.42, 0.2, -0.22, -0.42]) {
    rod(g, wood(P, 'darkwood', '#4e3620'), 0.008, [x, 0.25, 0], [x, 0.75, 0]);
    rod(g, wood(P, 'darkwood', '#4e3620'), 0.005, [x, 0.62, -0.12], [x, 0.62, 0.12]);
  }
  // 스크루(뒤 끝 아래): 날개 넷
  const hubX = -0.7;
  cylX(g, brass(P), 0.02, 0.08, hubX + 0.03, 0.09, 0, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = box(g, brass(P), 0.02, 0.09, 0.035, hubX, 0.09 + Math.sin(a) * 0.045, Math.cos(a) * 0.045);
    b.rotation.x = -a;
    b.rotation.y = 0.5;
  }
  // 받침 다리(물 밖 전시)
  for (const x of [-0.4, 0.4]) box(g, wood(P), 0.04, 0.06, 0.2, x, 0.03, 0);
  return { object: g };
}

/** 운하 갑문: 콘크리트 벽 둘 사이 물(아래·위 두 높이) + 갑문 문짝 + 작은 배 */
export function miniCanalLock(_c = 0x2bb39a, P = new Pal()): Mini {
  const g = new THREE.Group();
  const cc = concrete(P);
  for (const s of [-1, 1]) box(g, cc, 1.3, 0.36, 0.12, 0, 0.18, s * 0.28);
  box(g, cc, 1.3, 0.04, 0.5, 0, 0.02, 0);
  // 물: 뒤(-x) 낮은 물, 앞(+x) 높은 물 — 가운데 문에서 높이가 다름
  box(g, water(P), 0.62, 0.1, 0.44, -0.33, 0.09, 0);
  box(g, water(P), 0.62, 0.26, 0.44, 0.33, 0.17, 0);
  // 문짝(가운데, 나무)
  box(g, wood(P, 'darkwood', '#4e3620'), 0.05, 0.36, 0.44, 0.01, 0.2, 0);
  box(g, steel(P), 0.07, 0.03, 0.5, 0.01, 0.39, 0);
  // 작은 배(높은 물 위)
  const boat = new THREE.Group();
  boat.add(mesh(hullGeo(0.38, 0.14, 0.06, 0.3), red(P)));
  box(boat, cream(P), 0.12, 0.07, 0.1, -0.05, 0.1, 0);
  boat.position.set(0.36, 0.3, 0);
  g.add(boat);
  return { object: g };
}

/** 컨테이너 배: 긴 몸통 + 뒤 선교 + 위에 쌓은 네모 상자들(칠 넷) */
export function miniContainerShip(_c = 0x2bb39a, P = new Pal()): Mini {
  const g = new THREE.Group();
  g.add(mesh(hullGeo(1.4, 0.3, 0.14, 0.2), navy(P)));
  box(g, red(P), 1.22, 0.04, 0.28, -0.05, 0.03, 0);
  box(g, white(P), 0.14, 0.24, 0.26, -0.52, 0.3, 0);
  box(g, glassM(P), 0.145, 0.04, 0.265, -0.52, 0.37, 0);
  cylY(g, red(P), 0.025, 0.025, 0.1, -0.6, 0.45, 0, 10);
  const mats = [red(P), navy(P), green(P), yellow(P), cream(P), steel(P)];
  let k = 0;
  for (let x = -0.36; x <= 0.5; x += 0.13)
    for (let lv = 0; lv < 3; lv++)
      for (const z of [-0.065, 0.065]) {
        if (x > 0.42 && lv === 2) continue;
        box(g, mats[Math.floor(rnd(k++) * mats.length)]!, 0.12, 0.06, 0.12, x, 0.2 + lv * 0.065, z);
      }
  return { object: g };
}

// ───────── 하늘과 우주의 갈래 ─────────

/** 신기전(구조): 대나무 막대 끝에 종이 약통을 붙인 것 셋을 나무 받침대에 비스듬히 걸어 둔 모습 */
export function miniSingijeon(_c = 0x6b5fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const stand = wood(P, 'darkwood', '#4e3620');
  // 받침(앞 낮고 뒤 높은 걸이 둘)
  for (const x of [-0.42, 0.3]) {
    for (const s of [-1, 1]) box(g, stand, 0.04, x < 0 ? 0.36 : 0.2, 0.04, x, x < 0 ? 0.18 : 0.1, s * 0.22);
    box(g, stand, 0.04, 0.04, 0.48, x, x < 0 ? 0.36 : 0.2, 0);
  }
  const bamboo = std(P, 'bamboo', 0xc9b071, 0, 0.6);
  const paper = std(P, 'paper', 0xe9dfc6, 0, 0.85);
  for (const z of [-0.13, 0, 0.13]) {
    rod(g, bamboo, 0.012, [-0.6, 0.42, z], [0.55, 0.18, z]);
    // 약통(앞 끝, 종이 통)
    const v = new THREE.Vector3(1.15, -0.24, 0).normalize();
    const tube = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 14), paper);
    tube.position.set(0.44, 0.2 + 0.024, z);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    g.add(tube);
    // 깃(뒤 끝)
    const f = box(g, paper, 0.12, 0.05, 0.004, -0.55, 0.42, z);
    f.rotation.z = 0.2;
  }
  return { object: g };
}

/** 열기구(1783): 위가 둥글고 아래가 좁아지는 풍선 + 아래 둥근 회랑 + 불 피우는 화로 자리 */
export function miniBalloon(_c = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const y = t * 1.0;
    const r = t < 0.55 ? 0.12 + Math.sin((t / 0.55) * Math.PI * 0.5) * 0.3 : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) * 0.42;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const env = mesh(new THREE.LatheGeometry(pts, 28), P.get('balloon', () => new THREE.MeshStandardMaterial({ color: 0x3f63a8, roughness: 0.7 })), 0, 0.34, 0);
  g.add(env);
  // 금빛 띠 둘(무늬)
  for (const [y, r] of [
    [0.34 + 0.55, 0.418],
    [0.34 + 0.25, 0.3]
  ] as const) {
    const b = mesh(new THREE.TorusGeometry(r, 0.012, 6, 32), gold(P), 0, y, 0);
    b.rotation.x = Math.PI / 2;
    g.add(b);
  }
  // 아래 회랑(둥근 고리 바닥) + 줄
  const gal = mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24), wood(P), 0, 0.3, 0);
  gal.rotation.x = Math.PI / 2;
  g.add(gal);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rod(g, cloth(P), 0.004, [Math.cos(a) * 0.14, 0.3, Math.sin(a) * 0.14], [Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12]);
  }
  // 받침 기둥(뜬 채로 전시)
  cylY(g, steel(P), 0.01, 0.01, 0.3, 0, 0.15, 0, 8);
  cylY(g, steel(P), 0.08, 0.1, 0.02, 0, 0.01, 0, 20);
  return { object: g };
}

/** 글라이더(1891 무렵): 활처럼 굽은 큰 날개 한 장 + 뒤 꼬리 날개(사람은 그리지 않음), 받침 기둥 위 */
export function miniGlider(_c = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, -0.55);
  s.quadraticCurveTo(0.32, -0.25, 0.3, 0);
  s.quadraticCurveTo(0.32, 0.25, 0, 0.55);
  s.quadraticCurveTo(-0.05, 0, 0, -0.55);
  const wing = mesh(new THREE.ShapeGeometry(s, 12), P.get('wingcloth', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.85, side: THREE.DoubleSide })));
  wing.rotation.x = -Math.PI / 2;
  wing.position.y = 0.5;
  g.add(wing);
  // 살대(날개 뼈)
  const bone = wood(P, 'darkwood', '#4e3620');
  for (let i = -4; i <= 4; i++) rod(g, bone, 0.004, [0.0, 0.5, i * 0.12], [0.28 - Math.abs(i) * 0.03, 0.5 + 0.02, i * 0.13]);
  rod(g, bone, 0.008, [0.08, 0.5, 0], [-0.5, 0.5, 0]);
  // 꼬리(세로 + 가로)
  const tail = mesh(new THREE.CircleGeometry(0.1, 12), P.get('wingcloth', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.85, side: THREE.DoubleSide })), -0.52, 0.56, 0);
  g.add(tail);
  const tail2 = tail.clone();
  tail2.rotation.x = -Math.PI / 2;
  tail2.position.y = 0.5;
  g.add(tail2);
  cylY(g, steel(P), 0.01, 0.01, 0.48, 0.05, 0.25, 0, 8);
  cylY(g, steel(P), 0.08, 0.1, 0.02, 0.05, 0.01, 0, 20);
  return { object: g };
}

/** 두 겹 날개 한 벌(위·아래 날개 + 사이 기둥) */
function biWings(g: THREE.Object3D, P: Pal, span: number, chord: number, x: number, y0: number, gap: number, mat: THREE.Material): void {
  for (const y of [y0, y0 + gap]) box(g, mat, chord, 0.015, span, x, y, 0);
  for (const z of [-span * 0.42, -span * 0.2, span * 0.2, span * 0.42]) rod(g, wood(P, 'darkwood', '#4e3620'), 0.005, [x, y0, z], [x, y0 + gap, z]);
}

/** 1903년 라이트 형제 비행기(단순하게): 두 겹 날개 + 앞의 두 겹 승강타 + 뒤의 세로 방향타 둘 + 날개 뒤의 프로펠러 둘 */
export function miniWrightFlyer(_c = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const cl = cloth(P);
  biWings(g, P, 1.2, 0.18, 0, 0.32, 0.18, cl);
  // 앞 승강타(작은 두 겹)
  for (const y of [0.36, 0.44]) box(g, cl, 0.08, 0.01, 0.3, 0.42, y, 0);
  rod(g, wood(P, 'darkwood', '#4e3620'), 0.006, [0.09, 0.32, 0.08], [0.42, 0.36, 0.08]);
  rod(g, wood(P, 'darkwood', '#4e3620'), 0.006, [0.09, 0.32, -0.08], [0.42, 0.36, -0.08]);
  // 뒤 방향타 둘
  for (const z of [-0.05, 0.05]) box(g, cl, 0.1, 0.14, 0.008, -0.44, 0.4, z);
  rod(g, wood(P, 'darkwood', '#4e3620'), 0.006, [-0.09, 0.32, 0.08], [-0.44, 0.34, 0.05]);
  rod(g, wood(P, 'darkwood', '#4e3620'), 0.006, [-0.09, 0.32, -0.08], [-0.44, 0.34, -0.05]);
  // 프로펠러 둘(날개 뒤)
  for (const z of [-0.2, 0.2]) {
    const p = box(g, wood(P), 0.012, 0.2, 0.025, -0.11, 0.41, z);
    p.rotation.x = 0.4;
  }
  // 기관(아래 날개 위 작은 상자)
  box(g, iron(P), 0.06, 0.05, 0.08, 0, 0.35, 0.1);
  // 받침
  cylY(g, steel(P), 0.01, 0.01, 0.3, 0, 0.16, 0, 8);
  cylY(g, steel(P), 0.09, 0.1, 0.02, 0, 0.01, 0, 20);
  return { object: g };
}

/** 앞에 프로펠러가 달린 두 겹 날개 비행기(1920년대 무렵, 단순하게) */
export function miniBiplane(_c = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = cream(P);
  cylX(g, body, 0.045, 0.72, -0.02, 0.4, 0, 16, 0.07);
  biWings(g, P, 0.95, 0.17, 0.12, 0.34, 0.17, yellow(P));
  box(g, yellow(P), 0.1, 0.012, 0.32, -0.36, 0.41, 0);
  box(g, yellow(P), 0.1, 0.12, 0.012, -0.36, 0.47, 0);
  cylY(g, iron(P), 0.07, 0.07, 0.03, 0.36, 0.4, 0, 16).rotation.z = Math.PI / 2;
  const prop = box(g, wood(P, 'darkwood', '#4e3620'), 0.015, 0.3, 0.035, 0.39, 0.4, 0);
  prop.rotation.x = 0.3;
  // 바퀴 둘 + 다리
  for (const s of [-1, 1]) {
    rod(g, iron(P), 0.006, [0.16, 0.34, s * 0.05], [0.18, 0.06, s * 0.1]);
    cylZ(g, rubber(P), 0.05, 0.025, 0.18, 0.05, s * 0.11, 14);
  }
  return { object: g };
}

/** 고더드의 액체 연료 로켓(1926, 단순하게): 가는 쇠 틀 위의 작은 연소실 + 아래 연료·산화제 통 둘 + 발사 틀 */
export function miniGoddard(_c = 0x6b5fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const st = steel(P);
  // 발사 틀(네 기둥)
  for (const [x, z] of [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2]
  ] as const)
    rod(g, wood(P, 'darkwood', '#4e3620'), 0.012, [x, 0, z], [x * 0.5, 1.0, z * 0.5]);
  box(g, wood(P, 'darkwood', '#4e3620'), 0.46, 0.03, 0.46, 0, 0.015, 0);
  // 로켓: 위 연소실(작은 통) + 두 관 + 아래 통 둘
  cylY(g, copper(P), 0.035, 0.03, 0.12, 0, 0.92, 0, 14);
  const cone = mesh(new THREE.ConeGeometry(0.03, 0.06, 14), copper(P), 0, 0.83, 0);
  cone.rotation.x = Math.PI;
  g.add(cone);
  for (const s of [-1, 1]) rod(g, st, 0.007, [s * 0.03, 0.88, 0], [s * 0.04, 0.42, 0]);
  cylY(g, st, 0.04, 0.04, 0.14, 0, 0.42, 0, 14);
  cylY(g, white(P), 0.035, 0.035, 0.12, 0, 0.26, 0, 14);
  const tip = mesh(new THREE.ConeGeometry(0.04, 0.07, 14), st, 0, 0.165, 0);
  tip.rotation.x = Math.PI;
  g.add(tip);
  return { object: g };
}

/** 제트 여객기(1950년대 무렵, 단순하게): 둥근 몸통 + 뒤로 젖힌 날개 + 꼬리 날개 + 날개 뿌리의 기관 */
export function miniJetliner(_c = 0x4f9ad8, P = new Pal()): Mini {
  const g = new THREE.Group();
  const wh = white(P);
  const y = 0.4;
  cylX(g, wh, 0.07, 1.0, 0, y, 0, 20);
  const nose = mesh(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), wh, 0.5, y, 0);
  nose.rotation.z = -Math.PI / 2;
  nose.scale.set(1, 1.8, 1);
  g.add(nose);
  const tailc = mesh(new THREE.ConeGeometry(0.07, 0.2, 18), wh, -0.6, y + 0.02, 0);
  tailc.rotation.z = Math.PI / 2;
  g.add(tailc);
  box(g, glassM(P), 0.9, 0.018, 0.142, 0.02, y + 0.03, 0);
  // 날개(뒤로 젖힘): 판 둘
  for (const s of [-1, 1]) {
    const wsh = new THREE.Shape();
    wsh.moveTo(0.12, 0);
    wsh.lineTo(-0.16, s * 0.62);
    wsh.lineTo(-0.28, s * 0.62);
    wsh.lineTo(-0.14, 0);
    wsh.closePath();
    const wing = mesh(new THREE.ExtrudeGeometry(wsh, { depth: 0.018, bevelEnabled: false }), steel(P));
    wing.rotation.x = Math.PI / 2;
    wing.position.y = y - 0.02;
    g.add(wing);
    cylX(g, steel(P), 0.025, 0.12, 0.0, y - 0.01, s * 0.1, 14);
  }
  // 꼬리 날개(수평 + 수직)
  box(g, steel(P), 0.12, 0.012, 0.36, -0.55, y + 0.02, 0);
  const fin = box(g, red(P), 0.16, 0.18, 0.012, -0.56, y + 0.13, 0);
  fin.rotation.z = 0.35;
  cylY(g, steel(P), 0.012, 0.012, y - 0.06, 0, (y - 0.06) / 2, 0, 8);
  cylY(g, steel(P), 0.1, 0.11, 0.02, 0, 0.01, 0, 20);
  return { object: g };
}

/** 스푸트니크 1호: 반짝이는 공 + 뒤로 뻗은 긴 안테나 넷 */
export function miniSputnik(_c = 0x6b5fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const y = 0.42;
  ball(g, steel(P), 0.17, 0, y, 0, 28);
  const ring = mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 32), steel(P), 0, y, 0);
  ring.rotation.y = Math.PI / 2;
  g.add(ring);
  for (const [dy, dz] of [
    [0.06, 0.06],
    [-0.06, 0.06],
    [0.06, -0.06],
    [-0.06, -0.06]
  ] as const)
    rod(g, steel(P), 0.005, [-0.1, y + dy, dz], [-0.8, y + dy * 3.2, dz * 3.2], 6);
  cylY(g, steel(P), 0.012, 0.012, y - 0.17, 0, (y - 0.17) / 2, 0, 8);
  cylY(g, steel(P), 0.09, 0.1, 0.02, 0, 0.01, 0, 20);
  return { object: g };
}

/** 달 착륙선(1969, 단순하게): 금박을 두른 팔각 아래 단 + 다리 넷과 발판 + 위의 승무원 칸 */
export function miniLander(_c = 0x6b5fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const gd = gold(P);
  const base = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8), gd, 0, 0.32, 0);
  g.add(base);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fx = Math.cos(a) * 0.42;
    const fz = Math.sin(a) * 0.42;
    rod(g, steel(P), 0.012, [Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2], [fx, 0.04, fz]);
    rod(g, steel(P), 0.007, [Math.cos(a) * 0.2, 0.25, Math.sin(a) * 0.2], [fx * 0.8, 0.1, fz * 0.8]);
    cylY(g, steel(P), 0.06, 0.07, 0.02, fx, 0.02, fz, 14);
  }
  // 위 승무원 칸(각진 회색 몸 + 검은 창)
  const cab = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 6), std(P, 'grey', 0x9aa0a6, 0.5, 0.45), 0, 0.52, 0);
  g.add(cab);
  box(g, glassM(P), 0.02, 0.06, 0.08, 0.17, 0.55, 0.05);
  box(g, glassM(P), 0.02, 0.06, 0.08, 0.17, 0.55, -0.05);
  cylY(g, std(P, 'grey', 0x9aa0a6, 0.5, 0.45), 0.05, 0.05, 0.06, 0, 0.66, 0, 12);
  rod(g, steel(P), 0.006, [-0.05, 0.62, 0.05], [-0.1, 0.82, 0.1]);
  // 아래 분사구
  const bell = mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 14, 1, true), iron(P), 0, 0.2, 0);
  g.add(bell);
  return { object: g };
}

/** 나로호·누리호(단순하게): 흰 세 단 발사체 + 단 사이 띠 + 옆 발사대 기둥 */
export function miniRocket(_c = 0x6b5fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const wh = white(P);
  box(g, concrete(P), 0.6, 0.05, 0.6, 0, 0.025, 0);
  cylY(g, wh, 0.085, 0.085, 0.7, 0, 0.42, 0, 24);
  cylY(g, wh, 0.07, 0.085, 0.06, 0, 0.8, 0, 24);
  cylY(g, wh, 0.07, 0.07, 0.24, 0, 0.95, 0, 24);
  const nose = mesh(new THREE.ConeGeometry(0.07, 0.2, 24), wh, 0, 1.17, 0);
  g.add(nose);
  for (const y of [0.4, 0.77, 1.07]) cylY(g, black(P), 0.087, 0.087, 0.02, 0, y, 0, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const f = box(g, iron(P), 0.004, 0.08, 0.05, Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1);
    f.rotation.y = -a;
  }
  // 발사대 기둥(격자 대신 굵은 기둥 + 팔)
  box(g, red(P), 0.06, 1.25, 0.06, -0.24, 0.65, 0);
  for (const y of [0.5, 0.95]) box(g, red(P), 0.18, 0.025, 0.025, -0.15, y, 0);
  return { object: g };
}

/** 고속 열차(앞 칸): 길게 빠진 매끈한 앞머리 + 몸통 띠 + 창 띠 + 레일 */
export function miniFastTrain(_c = 0x2bb39a, P = new Pal()): Mini {
  const g = new THREE.Group();
  track(g, P, 1.3, 0.3);
  const wh = white(P);
  box(g, wh, 0.7, 0.24, 0.3, -0.25, 0.22, 0);
  // 앞머리: 반구를 길게 늘인 것
  const nose = mesh(new THREE.SphereGeometry(0.15, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), wh, 0.1, 0.22, 0);
  nose.rotation.z = -Math.PI / 2;
  nose.scale.set(1.6, 2.6, 1.0);
  g.add(nose);
  box(g, navy(P), 0.7, 0.04, 0.305, -0.25, 0.16, 0);
  box(g, glassM(P), 0.62, 0.05, 0.305, -0.27, 0.28, 0);
  const wind = box(g, glassM(P), 0.16, 0.06, 0.22, 0.2, 0.3, 0);
  wind.rotation.z = -0.5;
  box(g, iron(P), 1.0, 0.05, 0.24, -0.1, 0.08, 0);
  return { object: g };
}
