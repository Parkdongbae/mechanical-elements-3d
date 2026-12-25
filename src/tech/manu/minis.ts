// 제조기술 박물관 미니어처(로비 두 갈래 연표의 사건마다 하나 · 문 옆) — docs/tech-text/manu/lobby.md 2절·4절.
// 로고·글자·사람 없이 실물의 짜임(날·무늬·틀·바퀴·축·관절)만 살린 단순한 코드 모형. 크기는 로비가 맞춰 줄인다
// — 미니어처의 크기는 실제와 다르다. 각 모형은 바닥 y = 0 에 서고 앞(사람이 보는 쪽) = +x, 폭 = z.
// 그리기 호출을 줄이려고 재질은 Pal(재질 묶음, src/lee/minis.ts)에서 이름으로 꺼내 쓴다 — 같은 Pal 을 쓰는 모형을 한 묶음에 두고
// mergeStatic 하면 재질 수만큼만 그린다. 움직이는 부분은 없다(모두 합칠 수 있게). 여러 재질을 한 메시에 붙이지 않는다(합칠 수 있게).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
const rbox = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, r: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat, x, y, z);
  g.add(m);
  return m;
};
/** 세운 원기둥(축 = y) */
const cylY = (g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  g.add(m);
  return m;
};
/** 눕힌 원기둥(축 = x) */
const cylX = (g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh => {
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.z = -Math.PI / 2;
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
const ball = (g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, seg = 14): THREE.Mesh => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.6))), mat, x, y, z);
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
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** 울퉁불퉁한 돌(면이 각진 덩어리). 같은 자리의 꼭짓점은 같은 만큼 밀어 틈이 생기지 않게 */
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

// ───────── 공용 재질 ─────────

const std = (P: Pal, key: string, color: number, metal = 0, rough = 0.6, flat = false): THREE.MeshStandardMaterial =>
  P.get(key, () => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, flatShading: flat }));
const glow = (P: Pal, key = 'glow', color = 0xff7a1f, k = 2.2): THREE.MeshStandardMaterial =>
  P.get(key, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.6 }));
function wood(P: Pal, key = 'wood', base = '#7a5230'): THREE.MeshStandardMaterial {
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
    return new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0 });
  });
}
const darkwood = (P: Pal): THREE.MeshStandardMaterial => wood(P, 'darkwood', '#4e3620');
const iron = (P: Pal): THREE.MeshStandardMaterial => std(P, 'iron', 0x2c3034, 0.6, 0.45);
const steel = (P: Pal): THREE.MeshStandardMaterial => std(P, 'steel', 0xc3c8ce, 0.9, 0.28);
const brass = (P: Pal): THREE.MeshStandardMaterial => std(P, 'brass', 0xc9a050, 1, 0.3);
const copper = (P: Pal): THREE.MeshStandardMaterial => std(P, 'copper', 0xb8693a, 1, 0.35);
const bronze = (P: Pal): THREE.MeshStandardMaterial => std(P, 'bronze', 0xb08a48, 0.9, 0.32);
const patina = (P: Pal): THREE.MeshStandardMaterial => std(P, 'patina', 0x5f8a74, 0.5, 0.55);
const tin = (P: Pal): THREE.MeshStandardMaterial => std(P, 'tin', 0xbfc4c9, 0.8, 0.35);
const clay = (P: Pal): THREE.MeshStandardMaterial => std(P, 'clay', 0x9c6a48, 0, 0.95);
const soot = (P: Pal): THREE.MeshStandardMaterial => std(P, 'soot', 0x1a1715, 0, 1);
const stoneM = (P: Pal): THREE.MeshStandardMaterial => std(P, 'stone', 0x8a8072, 0, 0.9, true);
const flint = (P: Pal): THREE.MeshStandardMaterial => std(P, 'flint', 0x8c7a5e, 0.05, 0.7, true);
const paint = (P: Pal, key: string, color: number): THREE.MeshStandardMaterial => std(P, key, color, 0.3, 0.45);
const cream = (P: Pal): THREE.MeshStandardMaterial => std(P, 'cream', 0xefe4c8, 0, 0.8);
const rubber = (P: Pal): THREE.MeshStandardMaterial => std(P, 'rubber', 0x1b1b1d, 0, 0.85);
const black = (P: Pal): THREE.MeshStandardMaterial => std(P, 'black', 0x15161a, 0.3, 0.5);
const orangeP = (P: Pal): THREE.MeshStandardMaterial => paint(P, 'orange', 0xe8862a);

// ───────── 재료의 길 ─────────

/** 뗀석기: 위가 뾰족한 주먹도끼(면이 각지게 떼어 낸 자국) + 몸돌 + 떼어 낸 조각(격지) 둘, 나무 받침 */
export function miniHandaxe(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, darkwood(P), 0.56, 0.05, 0.34, 0, 0.025, 0);
  const axe = rockGeo(0.1, 1.1, 2.0, 0.5, 3, 0.3, 1);
  const p = axe.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 - Math.max(0, y / 0.2) * 0.62;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * (0.8 + 0.2 * k));
  }
  axe.computeVertexNormals();
  const a = mesh(axe, flint(P), 0.02, 0.05 + 0.19, 0);
  a.rotation.set(0, 0.5, -0.12);
  g.add(a);
  g.add(mesh(rockGeo(0.09, 1.2, 0.75, 1.0, 11, 0.32), stoneM(P), -0.18, 0.05 + 0.065, 0.06));
  const f1 = mesh(rockGeo(0.045, 1.3, 0.35, 1.0, 21, 0.3, 0), flint(P), 0.18, 0.065, 0.09);
  f1.rotation.y = 0.7;
  g.add(f1);
  const f2 = mesh(rockGeo(0.04, 1.2, 0.35, 0.9, 27, 0.3, 0), flint(P), 0.17, 0.064, -0.1);
  f2.rotation.y = -0.4;
  g.add(f2);
  return { object: g };
}

/** 빗살무늬토기: 바닥이 뾰족한 그릇에 빗금 무늬, 모래 받침에 꽂아 세움 */
export function miniCombPot(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  const potM = P.get('combpot', () => {
    const map = canvasTex(512, 256, (q) => {
      q.fillStyle = '#9a6844';
      q.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 400; i++) {
        q.fillStyle = `rgba(60,36,20,${0.06 + rnd(i) * 0.08})`;
        q.fillRect(rnd(i + 1) * 512, rnd(i + 2) * 256, 3, 3);
      }
      q.strokeStyle = 'rgba(52,30,16,0.85)';
      q.lineWidth = 3;
      // 입술 쪽: 짧은 빗금 띠
      for (let x = 0; x < 512; x += 12) {
        q.beginPath();
        q.moveTo(x, 6);
        q.lineTo(x + 6, 34);
        q.stroke();
      }
      // 몸: 엇갈린 빗금(생선 뼈 꼴) 띠 여러 줄
      for (let row = 0; row < 5; row++) {
        const y0 = 46 + row * 30;
        const dir = row % 2 ? 1 : -1;
        for (let x = 0; x < 512; x += 10) {
          q.beginPath();
          q.moveTo(x, y0);
          q.lineTo(x + dir * 9, y0 + 24);
          q.stroke();
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide });
  });
  cylY(g, std(P, 'sand', 0xcdb88e, 0, 1), 0.17, 0.22, 0.07, 0, 0.035, 0, 24);
  lathe(
    g,
    potM,
    [
      [0.004, 0],
      [0.03, 0.035],
      [0.07, 0.1],
      [0.11, 0.2],
      [0.14, 0.31],
      [0.155, 0.41],
      [0.158, 0.48],
      [0.16, 0.52]
    ],
    0,
    0.03,
    0,
    36
  );
  return { object: g };
}

/** 청동: 거푸집에서 꺼낸 청동 연장(도끼 꼴) 둘(갓 부은 것·녹슨 것) + 구리 덩이 + 주석 덩이, 나무 판 */
export function miniBronze(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, darkwood(P), 0.62, 0.04, 0.38, 0, 0.02, 0);
  const axeGeo = (): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-0.045, 0.12);
    s.lineTo(0.045, 0.12);
    s.lineTo(0.06, -0.02);
    s.quadraticCurveTo(0.1, -0.1, 0.085, -0.12);
    s.quadraticCurveTo(0, -0.14, -0.085, -0.12);
    s.quadraticCurveTo(-0.1, -0.1, -0.06, -0.02);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  const a1 = mesh(axeGeo(), bronze(P), -0.14, 0.048, 0.03);
  a1.rotation.y = 0.3;
  g.add(a1);
  const a2 = mesh(axeGeo(), patina(P), 0.04, 0.048, -0.05);
  a2.rotation.y = -0.5;
  g.add(a2);
  rbox(g, copper(P), 0.13, 0.05, 0.09, 0.012, 0.2, 0.065, 0.08);
  rbox(g, tin(P), 0.09, 0.04, 0.07, 0.01, 0.21, 0.06, -0.08);
  return { object: g };
}

/** 쇠 부리기: 흙으로 쌓은 노(위가 벌겋게 달아오름) + 바람 넣는 풀무와 관 + 앞의 쇳덩이·숯·철광석 */
export function miniBloomery(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, std(P, 'dirt', 0x6e5a46, 0, 1), 0.86, 0.025, 0.56, 0, 0.0125, 0);
  // 노
  cylY(g, clay(P), 0.12, 0.17, 0.5, -0.04, 0.275, 0, 22);
  cylY(g, soot(P), 0.085, 0.085, 0.012, -0.04, 0.525, 0, 20);
  cylY(g, glow(P), 0.07, 0.07, 0.014, -0.04, 0.528, 0, 18);
  box(g, soot(P), 0.04, 0.07, 0.09, 0.115, 0.07, 0);
  box(g, glow(P, 'glow-dim', 0xd8501a, 1.4), 0.012, 0.045, 0.06, 0.136, 0.065, 0);
  // 풀무(두 판 사이 가죽) + 관
  const leather = std(P, 'leather', 0x6a4430, 0, 0.8);
  box(g, wood(P), 0.2, 0.02, 0.16, -0.32, 0.05, 0);
  const bag = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 14, 1, false, 0, Math.PI), leather, -0.32, 0.06, 0);
  bag.rotation.set(0, 0, Math.PI / 2);
  g.add(bag);
  const top = box(g, wood(P), 0.2, 0.02, 0.16, -0.32, 0.135, 0);
  top.rotation.z = -0.18;
  rod(g, darkwood(P), 0.008, [-0.4, 0.15, 0], [-0.46, 0.26, 0]);
  rod(g, clay(P), 0.018, [-0.22, 0.07, 0], [-0.17, 0.08, 0], 10);
  // 쇳덩이(구멍 많은 덩어리)·숯·광석
  g.add(mesh(rockGeo(0.06, 1.2, 0.8, 1.0, 41, 0.45), std(P, 'bloom', 0x3a3633, 0.4, 0.7, true), 0.27, 0.06, 0.1));
  for (let i = 0; i < 5; i++) g.add(mesh(rockGeo(0.022, 1.3, 0.8, 1, 50 + i, 0.4, 0), soot(P), 0.22 + rnd(i) * 0.12, 0.035, -0.08 - rnd(i + 4) * 0.12));
  for (let i = 0; i < 3; i++) g.add(mesh(rockGeo(0.026, 1, 0.8, 1.1, 70 + i, 0.4, 0), std(P, 'ore', 0x7a3f2a, 0.1, 0.85, true), 0.34 - rnd(i + 2) * 0.05, 0.04, -0.02 - i * 0.05));
  return { object: g };
}

/** 청자 매병: 어깨가 넓고 입이 작은 병(비색 유약, 흰 둥근 무늬), 나무 받침 */
export function miniCeladon(_c = 0x3f9a84, P = new Pal()): Mini {
  const g = new THREE.Group();
  const cel = P.get('celadon', () => {
    const map = canvasTex(512, 256, (q) => {
      const gr = q.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#9cc4ad');
      gr.addColorStop(1, '#7fae96');
      q.fillStyle = gr;
      q.fillRect(0, 0, 512, 256);
      // 둥근 무늬(흰 테 두 겹) + 작은 점 — 상감 꼴
      for (let i = 0; i < 6; i++) {
        const x = 40 + i * 86;
        const y = 120 + (i % 2) * 22;
        q.strokeStyle = 'rgba(245,245,236,0.85)';
        q.lineWidth = 4;
        q.beginPath();
        q.arc(x, y, 30, 0, Math.PI * 2);
        q.stroke();
        q.lineWidth = 2;
        q.beginPath();
        q.arc(x, y, 22, 0, Math.PI * 2);
        q.stroke();
        q.fillStyle = 'rgba(40,46,40,0.7)';
        q.fillRect(x - 3, y - 8, 6, 16);
      }
      q.strokeStyle = 'rgba(245,245,236,0.7)';
      q.lineWidth = 3;
      for (const y of [44, 214]) {
        q.beginPath();
        q.moveTo(0, y);
        q.lineTo(512, y);
        q.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.18, metalness: 0.05 });
  });
  cylY(g, darkwood(P), 0.12, 0.13, 0.04, 0, 0.02, 0, 28);
  lathe(
    g,
    cel,
    [
      [0.001, 0],
      [0.075, 0],
      [0.085, 0.05],
      [0.11, 0.17],
      [0.155, 0.32],
      [0.16, 0.37],
      [0.13, 0.43],
      [0.06, 0.48],
      [0.04, 0.5],
      [0.045, 0.53],
      [0.06, 0.545],
      [0.035, 0.55]
    ],
    0,
    0.04,
    0,
    40
  );
  return { object: g };
}

/** 베서머 전로: 서양배 꼴 쇠 통을 두 기둥의 굴대에 걸어 기울이고, 입에서 불꽃. 바닥으로 바람 관 */
export function miniConverter(_c = 0x6a7f96, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, std(P, 'concrete', 0xa29f98, 0, 0.9), 0.72, 0.05, 0.52, 0, 0.025, 0);
  for (const s of [-1, 1]) box(g, iron(P), 0.1, 0.34, 0.08, 0, 0.22, s * 0.24);
  for (const s of [-1, 1]) cylZ(g, steel(P), 0.03, 0.08, 0, 0.36, s * 0.2, 14);
  const v = new THREE.Group();
  v.position.set(0, 0.36, 0);
  v.rotation.z = -0.45;
  g.add(v);
  const shell = std(P, 'converter', 0x3c4249, 0.6, 0.5);
  lathe(
    v,
    shell,
    [
      [0.001, -0.2],
      [0.09, -0.19],
      [0.15, -0.13],
      [0.175, -0.03],
      [0.17, 0.06],
      [0.13, 0.15],
      [0.085, 0.21],
      [0.075, 0.24]
    ],
    0,
    0,
    0,
    28
  );
  const ring = mesh(new THREE.TorusGeometry(0.18, 0.016, 8, 32), iron(P));
  ring.rotation.x = Math.PI / 2;
  v.add(ring);
  cylY(v, glow(P), 0.06, 0.06, 0.01, 0, 0.245, 0, 16);
  const flame = mesh(new THREE.ConeGeometry(0.06, 0.2, 14, 1, true), glow(P, 'flame', 0xffb03a, 2.6), 0, 0.345, 0);
  v.add(flame);
  rod(g, iron(P), 0.018, [0, 0.36, -0.28], [0, 0.36, -0.2]);
  rod(g, iron(P), 0.018, [0, 0.05, -0.28], [0, 0.36, -0.28]);
  return { object: g };
}

/** 플라스틱 물건: 둥근 모서리의 갈색 라디오 겉통(스피커 그물·손잡이) + 색 플라스틱 컵·병·쌓기 조각 */
export function miniPlastic(_c = 0x6a7f96, P = new Pal()): Mini {
  const g = new THREE.Group();
  const phen = std(P, 'phenolic', 0x4a2a1a, 0.1, 0.22);
  rbox(g, phen, 0.18, 0.26, 0.34, 0.04, -0.06, 0.13, 0);
  const grille = P.get('grille', () => {
    const map = canvasTex(128, 128, (q) => {
      q.fillStyle = '#2a1a12';
      q.fillRect(0, 0, 128, 128);
      q.strokeStyle = '#c9b48a';
      q.lineWidth = 3;
      for (let r = 10; r < 62; r += 9) {
        q.beginPath();
        q.arc(64, 64, r, 0, Math.PI * 2);
        q.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  });
  const sp = mesh(new THREE.CircleGeometry(0.075, 28), grille, 0.032, 0.17, -0.05);
  sp.rotation.y = Math.PI / 2;
  g.add(sp);
  box(g, std(P, 'dial', 0xf1e3b8, 0, 0.5), 0.004, 0.04, 0.1, 0.031, 0.07, 0.07);
  for (const z of [0.04, 0.11]) cylX(g, cream(P), 0.016, 0.025, 0.04, 0.03, z, 14);
  lathe(
    g,
    paint(P, 'plasticRed', 0xd8433a),
    [
      [0.001, 0],
      [0.045, 0],
      [0.05, 0.01],
      [0.06, 0.11],
      [0.053, 0.11],
      [0.044, 0.014],
      [0.001, 0.014]
    ],
    0.16,
    0,
    0.12,
    24
  );
  cylY(g, paint(P, 'plasticBlue', 0x2f74c8), 0.035, 0.035, 0.14, 0.17, 0.07, -0.06, 18);
  cylY(g, paint(P, 'plasticBlue', 0x2f74c8), 0.018, 0.024, 0.04, 0.17, 0.16, -0.06, 14);
  cylY(g, paint(P, 'plasticYellow', 0xf0c23a), 0.016, 0.016, 0.02, 0.17, 0.19, -0.06, 12);
  rbox(g, paint(P, 'plasticYellow', 0xf0c23a), 0.07, 0.05, 0.07, 0.01, 0.22, 0.025, 0.04);
  for (const [dx, dz] of [
    [-0.016, -0.016],
    [0.016, -0.016],
    [-0.016, 0.016],
    [0.016, 0.016]
  ] as const)
    cylY(g, paint(P, 'plasticYellow', 0xf0c23a), 0.01, 0.01, 0.014, 0.22 + dx, 0.057, 0.04 + dz, 10);
  return { object: g };
}

/** 웨이퍼: 칩 칸이 가득한 둥근 실리콘 판(한쪽이 평평하게 잘림)을 비스듬한 받침에 세움 + 다리 달린 칩 하나 */
export function miniWafer(_c = 0x3c7fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const face = P.get('wafer', () => {
    const map = canvasTex(512, 512, (q) => {
      q.fillStyle = '#222630';
      q.fillRect(0, 0, 512, 512);
      q.save();
      q.beginPath();
      q.arc(256, 256, 250, 0.42 * Math.PI, 2.58 * Math.PI);
      q.closePath();
      q.clip();
      const gr = q.createLinearGradient(0, 0, 512, 512);
      gr.addColorStop(0, '#6c7c9a');
      gr.addColorStop(0.35, '#a6b4cc');
      gr.addColorStop(0.6, '#7e6fa8');
      gr.addColorStop(1, '#5d8fa6');
      q.fillStyle = gr;
      q.fillRect(0, 0, 512, 512);
      const n = 26;
      const s = 512 / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const cx = (i + 0.5) * s - 256;
          const cy = (j + 0.5) * s - 256;
          if (Math.hypot(cx, cy) > 236) continue;
          const h = 200 + rnd(i * 31 + j) * 80;
          q.fillStyle = `hsla(${h},40%,${52 + rnd(i + j * 17) * 14}%,0.75)`;
          q.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
          q.fillStyle = 'rgba(230,220,180,0.55)';
          q.fillRect(i * s + s * 0.3, j * s + s * 0.3, s * 0.4, s * 0.4);
        }
      q.restore();
    });
    return new THREE.MeshStandardMaterial({ map, metalness: 0.55, roughness: 0.22, side: THREE.DoubleSide });
  });
  box(g, iron(P), 0.4, 0.04, 0.5, 0, 0.02, 0);
  // 받침(뒤로 기운 판)
  const back = new THREE.Group();
  back.position.set(-0.08, 0.04, 0);
  back.rotation.z = 0.42;
  g.add(back);
  box(back, std(P, 'holder', 0x3a3f46, 0.5, 0.4), 0.02, 0.46, 0.44, -0.012, 0.23, 0);
  const disc = mesh(new THREE.CircleGeometry(0.2, 64), face, 0.002, 0.24, 0);
  disc.rotation.y = Math.PI / 2;
  back.add(disc);
  const edge = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.006, 64, 1, true), std(P, 'siliconEdge', 0x8d96a6, 0.8, 0.25), -0.001, 0.24, 0);
  edge.rotation.z = Math.PI / 2;
  back.add(edge);
  box(back, steel(P), 0.03, 0.02, 0.2, 0.0, 0.03, 0);
  // 칩
  box(g, black(P), 0.07, 0.014, 0.07, 0.13, 0.05, 0.12);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(g, steel(P), 0.006, 0.006, 0.02, 0.105 + i * 0.012, 0.045, 0.12 + s * 0.042);
  return { object: g };
}

/** 탄소 섬유 천: 짜인 천 두루마리 + 판 위에 편 천 + 틀에서 굳혀 낸 굽은 판 */
export function miniCarbon(_c = 0x8a5fd2, P = new Pal()): Mini {
  const g = new THREE.Group();
  const weave = P.get('carbon', () => {
    const map = canvasTex(
      128,
      128,
      (q) => {
        q.fillStyle = '#121316';
        q.fillRect(0, 0, 128, 128);
        const c = 16;
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            const horiz = (i + j) % 2 === 0;
            const gr = horiz ? q.createLinearGradient(i * c, 0, i * c + c, 0) : q.createLinearGradient(0, j * c, 0, j * c + c);
            gr.addColorStop(0, '#202227');
            gr.addColorStop(0.5, '#5a5e68');
            gr.addColorStop(1, '#202227');
            q.fillStyle = gr;
            q.fillRect(i * c + 1, j * c + 1, c - 2, c - 2);
          }
      },
      true
    );
    map.repeat.set(3, 3);
    return new THREE.MeshStandardMaterial({ map, metalness: 0.35, roughness: 0.32 });
  });
  box(g, darkwood(P), 0.62, 0.04, 0.44, 0, 0.02, 0);
  cylZ(g, weave, 0.065, 0.36, -0.2, 0.105, 0, 28);
  cylZ(g, std(P, 'core', 0xd8c9a8, 0, 0.8), 0.02, 0.38, -0.2, 0.105, 0, 12);
  box(g, weave, 0.36, 0.006, 0.34, 0.07, 0.043, 0);
  // 굽은 판(반원 아치, 축 = z): 회전 뒤 y = -r·cosθ 라서 θ = π/2 ~ 3π/2 가 위로 솟은 반쪽
  const shell = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 28, 1, true, Math.PI / 2, Math.PI), P.get('carbon2', () => weave.clone()), 0.14, 0.04, 0);
  (shell.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  shell.rotation.x = Math.PI / 2;
  g.add(shell);
  return { object: g };
}

/** 그래핀: 탄소 원자(공)가 육각형으로 이어진 한 겹 판을 기둥 위에 비스듬히 세움 + 흑연 덩이·접착테이프 */
export function miniGraphene(_c = 0x8a5fd2, P = new Pal()): Mini {
  const g = new THREE.Group();
  cylY(g, iron(P), 0.2, 0.22, 0.04, 0, 0.02, 0, 32);
  rod(g, steel(P), 0.01, [0, 0.04, 0], [0, 0.26, 0]);
  const sheet = new THREE.Group();
  sheet.position.set(0, 0.3, 0);
  sheet.rotation.z = 0.5;
  g.add(sheet);
  const atomM = std(P, 'atom', 0x3b3f47, 0.3, 0.35);
  const bondM = std(P, 'bond', 0xb8bec8, 0.4, 0.4);
  // 벌집 격자: 이음 길이 a, 격자 벡터 (√3a, 0)·(√3a/2, 3a/2), 한 칸에 원자 둘 (0, 0)·(0, a)
  const a = 0.04;
  const uniq: [number, number][] = [];
  for (let i = -8; i <= 8; i++)
    for (let j = -8; j <= 8; j++) {
      const bu = i * Math.sqrt(3) * a + j * (Math.sqrt(3) / 2) * a;
      const bv = j * 1.5 * a;
      for (const dv of [0, a]) if (Math.hypot(bu, bv + dv - a / 2) < 0.19) uniq.push([bv + dv - a / 2, bu]);
    }
  for (const [x, z] of uniq) ball(sheet, atomM, 0.012, 0, x, z, 10);
  for (let i = 0; i < uniq.length; i++)
    for (let j = i + 1; j < uniq.length; j++) {
      const d = Math.hypot(uniq[i]![0] - uniq[j]![0], uniq[i]![1] - uniq[j]![1]);
      if (Math.abs(d - a) < a * 0.15) rod(sheet, bondM, 0.004, [0, uniq[i]![0], uniq[i]![1]], [0, uniq[j]![0], uniq[j]![1]], 5);
    }
  g.add(mesh(rockGeo(0.04, 1.4, 0.6, 1, 91, 0.25, 0), std(P, 'graphite', 0x2a2c30, 0.7, 0.3, true), 0.12, 0.06, 0.1));
  const tape = mesh(new THREE.TorusGeometry(0.03, 0.012, 8, 20), std(P, 'tape', 0xe8dcb0, 0, 0.5), 0.12, 0.052, -0.11);
  tape.rotation.x = Math.PI / 2;
  g.add(tape);
  return { object: g };
}

// ───────── 만드는 방법의 길 ─────────

/** 간석기: 숫돌 위에서 가는 돌도끼 + 다 갈아 매끈해진 돌도끼를 받침에 세움 */
export function miniGroundAxe(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  const whet = std(P, 'whetstone', 0xa8957a, 0, 0.95);
  rbox(g, whet, 0.44, 0.08, 0.24, 0.02, -0.04, 0.04, 0);
  box(g, std(P, 'groove', 0x8c7a60, 0, 1), 0.3, 0.004, 0.08, -0.04, 0.082, 0);
  const pol = std(P, 'polished', 0x56645c, 0.05, 0.3);
  const axe = (): THREE.BufferGeometry => {
    const geo = new THREE.CapsuleGeometry(0.035, 0.12, 6, 14);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = y < 0 ? 1 - Math.min(1, -y / 0.1) * 0.55 : 1;
      p.setZ(i, p.getZ(i) * 0.55 * k);
      p.setX(i, p.getX(i) * (1 + Math.max(0, -y) * 1.4));
    }
    geo.computeVertexNormals();
    return geo;
  };
  const a1 = mesh(axe(), pol, -0.05, 0.11, 0);
  a1.rotation.set(Math.PI / 2, 0, 0.9);
  g.add(a1);
  box(g, darkwood(P), 0.12, 0.03, 0.14, 0.24, 0.015, 0.02);
  const a2 = mesh(axe(), pol, 0.24, 0.125, 0.02);
  a2.rotation.set(0, 0.4, Math.PI);
  g.add(a2);
  return { object: g };
}

/** 거푸집 두 짝: 연장 꼴을 파낸 돌 틀 두 짝을 펼쳐 놓음(쇳물 붓는 구멍·맞춤 표시) + 부어 낸 청동 연장 */
export function miniMold(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  const st = stoneM(P);
  const cav = std(P, 'cavity', 0x2e2924, 0, 1);
  const cavShape = (): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-0.035, 0.1);
    s.lineTo(0.035, 0.1);
    s.lineTo(0.045, -0.02);
    s.quadraticCurveTo(0.075, -0.09, 0.06, -0.1);
    s.quadraticCurveTo(0, -0.115, -0.06, -0.1);
    s.quadraticCurveTo(-0.075, -0.09, -0.045, -0.02);
    s.closePath();
    const geo = new THREE.ShapeGeometry(s, 8);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  for (const s of [-1, 1]) {
    const half = new THREE.Group();
    half.position.set(-0.06, 0, s * 0.11);
    g.add(half);
    rbox(half, st, 0.32, 0.06, 0.18, 0.012, 0, 0.03, 0);
    const c = mesh(cavShape(), cav, 0, 0.0612, 0);
    c.rotation.y = -Math.PI / 2;
    half.add(c);
    // 쇳물 붓는 구멍(탕구): 연장 꼴의 머리에서 틀 끝까지
    box(half, cav, 0.06, 0.002, 0.03, -0.13, 0.0612, 0);
    // 맞춤 표시(합인): 두 짝의 같은 자리에 홈
    for (const x of [-0.08, 0.1]) box(half, cav, 0.012, 0.004, 0.02, x, 0.062, s * -0.08);
  }
  const cast = new THREE.Shape();
  cast.moveTo(-0.035, 0.1);
  cast.lineTo(0.035, 0.1);
  cast.lineTo(0.045, -0.02);
  cast.quadraticCurveTo(0.075, -0.09, 0.06, -0.1);
  cast.quadraticCurveTo(0, -0.115, -0.06, -0.1);
  cast.quadraticCurveTo(-0.075, -0.09, -0.045, -0.02);
  cast.closePath();
  const cg = new THREE.ExtrudeGeometry(cast, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
  cg.rotateX(-Math.PI / 2);
  const ax = mesh(cg, bronze(P), 0.22, 0.006, 0.02);
  ax.rotation.y = -Math.PI / 2 + 0.4;
  g.add(ax);
  return { object: g };
}

/** 대장간: 나무 그루터기 위 모루와 벌겋게 달군 쇠 막대 + 기대 세운 메 + 담금질 물통 */
export function miniForge(_c = 0xd0542c, P = new Pal()): Mini {
  const g = new THREE.Group();
  box(g, std(P, 'dirt', 0x6e5a46, 0, 1), 0.8, 0.02, 0.5, 0, 0.01, 0);
  cylY(g, wood(P, 'stump', '#6a4a2c'), 0.13, 0.14, 0.2, 0, 0.12, 0, 18);
  const ir = iron(P);
  box(g, ir, 0.2, 0.05, 0.1, 0, 0.245, 0);
  box(g, ir, 0.1, 0.05, 0.08, 0, 0.2, 0);
  box(g, ir, 0.16, 0.04, 0.11, 0, 0.29, 0);
  const horn = mesh(new THREE.ConeGeometry(0.045, 0.13, 14), ir, 0.14, 0.29, 0);
  horn.rotation.z = -Math.PI / 2;
  g.add(horn);
  box(g, glow(P, 'hotbar', 0xff5a1a, 2.4), 0.18, 0.018, 0.022, 0.02, 0.319, 0.0);
  // 메(기대어 둠)
  rod(g, wood(P), 0.012, [0.2, 0.02, 0.16], [0.13, 0.3, 0.12]);
  const head = box(g, ir, 0.08, 0.04, 0.045, 0.13, 0.31, 0.12);
  head.rotation.z = 0.25;
  // 담금질 물통
  const tub = new THREE.Group();
  tub.position.set(-0.27, 0, 0.02);
  g.add(tub);
  box(tub, wood(P), 0.22, 0.12, 0.02, 0, 0.08, 0.13);
  box(tub, wood(P), 0.22, 0.12, 0.02, 0, 0.08, -0.13);
  box(tub, wood(P), 0.02, 0.12, 0.26, 0.11, 0.08, 0);
  box(tub, wood(P), 0.02, 0.12, 0.26, -0.11, 0.08, 0);
  box(tub, std(P, 'water', 0x2f6f9e, 0.3, 0.15), 0.2, 0.01, 0.24, 0, 0.12, 0);
  return { object: g };
}

/** 베틀: 누운 다리 둘 + 앞 기둥 + 위의 용두머리, 뒤의 도투마리에서 앞의 말코로 이어지는 날실, 짠 베, 바디, 북, 앉을개 */
export function miniLoom(_c = 0x3f9a84, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P);
  const dw = darkwood(P);
  for (const s of [-1, 1]) {
    box(g, w, 1.0, 0.04, 0.04, 0.05, 0.02, s * 0.22);
    box(g, w, 0.04, 0.58, 0.04, 0.22, 0.31, s * 0.22);
    box(g, w, 0.04, 0.32, 0.04, -0.38, 0.18, s * 0.22);
    rod(g, w, 0.014, [0.22, 0.5, s * 0.22], [-0.05, 0.62, s * 0.22]);
  }
  cylZ(g, dw, 0.025, 0.5, -0.05, 0.62, 0, 14); // 용두머리
  cylZ(g, dw, 0.032, 0.48, -0.42, 0.33, 0, 16); // 도투마리
  for (const s of [-1, 1]) box(g, dw, 0.12, 0.12, 0.015, -0.42, 0.33, s * 0.245);
  cylZ(g, dw, 0.024, 0.46, 0.3, 0.22, 0, 14); // 말코
  // 날실(가는 줄이 나란히) — 도투마리에서 바디까지
  const warpM = P.get('warp', () => {
    const map = canvasTex(256, 64, (q) => {
      q.fillStyle = 'rgba(0,0,0,0)';
      q.clearRect(0, 0, 256, 64);
      q.fillStyle = '#efe6cc';
      for (let x = 2; x < 256; x += 6) q.fillRect(x, 0, 3, 64);
    });
    return new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
  });
  // 판을 눕힌 뒤(길이 = x) 앞(+x)이 낮아지게 기울인다: 도투마리(-0.42, 0.33) → 바디(0.16, 0.25)
  const slab = (len: number, wid: number, drop: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(len, wid);
    geo.rotateX(-Math.PI / 2);
    geo.rotateZ(-Math.atan2(drop, len));
    return geo;
  };
  g.add(mesh(slab(0.58, 0.38, 0.08), warpM, -0.13, 0.29, 0));
  // 짠 베(바디 → 말코)
  const clothM = P.get('cloth', () => {
    const map = canvasTex(
      64,
      64,
      (q) => {
        q.fillStyle = '#eadfc4';
        q.fillRect(0, 0, 64, 64);
        q.fillStyle = 'rgba(150,130,90,0.25)';
        for (let i = 0; i < 64; i += 4) {
          q.fillRect(i, 0, 1, 64);
          q.fillRect(0, i, 64, 1);
        }
      },
      true
    );
    map.repeat.set(4, 4);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
  });
  g.add(mesh(slab(0.14, 0.38, 0.03), clothM, 0.23, 0.235, 0));
  // 바디(틀) + 잉아대 + 끈
  box(g, dw, 0.018, 0.09, 0.42, 0.16, 0.25, 0);
  rod(g, dw, 0.008, [0.0, 0.36, -0.2], [0.0, 0.36, 0.2]);
  for (const z of [-0.12, 0.12]) rod(g, cream(P), 0.003, [0.0, 0.36, z], [-0.05, 0.6, z], 4);
  // 북
  const shut = mesh(new THREE.CapsuleGeometry(0.014, 0.1, 4, 8), dw, 0.08, 0.282, 0.05);
  shut.rotation.x = Math.PI / 2;
  g.add(shut);
  // 앉을개
  box(g, w, 0.16, 0.025, 0.4, 0.46, 0.2, 0);
  for (const s of [-1, 1]) box(g, w, 0.03, 0.18, 0.03, 0.46, 0.09, s * 0.17);
  // 끌신 끈
  rod(g, cream(P), 0.003, [-0.05, 0.6, 0.12], [0.36, 0.05, 0.12], 4);
  return { object: g };
}

/** 제니 방적기: 나무 틀 + 옆의 큰 바퀴(손잡이) + 한쪽 끝에 나란히 선 가락 여러 개 + 실 + 미끄러지는 가로대 */
export function miniJenny(_c = 0xb8892e, P = new Pal()): Mini {
  const g = new THREE.Group();
  const w = wood(P);
  const dw = darkwood(P);
  for (const x of [-0.34, 0.34]) for (const z of [-0.16, 0.16]) box(g, w, 0.04, 0.36, 0.04, x, 0.18, z);
  for (const z of [-0.16, 0.16]) box(g, w, 0.74, 0.04, 0.04, 0, 0.36, z);
  for (const x of [-0.34, 0.34]) box(g, w, 0.04, 0.04, 0.36, x, 0.36, 0);
  box(g, w, 0.04, 0.04, 0.36, -0.28, 0.12, 0);
  // 큰 바퀴(축 = z, 틀 옆)
  const wx = -0.12;
  const wy = 0.34;
  const wz = 0.22;
  const rim = mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 36), dw, wx, wy, wz);
  g.add(rim);
  cylZ(g, dw, 0.03, 0.06, wx, wy, wz, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rod(g, dw, 0.006, [wx, wy, wz], [wx + Math.cos(a) * 0.19, wy + Math.sin(a) * 0.19, wz], 5);
  }
  rod(g, dw, 0.008, [wx + 0.1, wy - 0.1, wz], [wx + 0.1, wy - 0.1, wz + 0.07]);
  box(g, w, 0.04, 0.34, 0.04, wx, 0.17, 0.2);
  // 가락 8개(한쪽 끝)
  const spM = steel(P);
  const yarn = cream(P);
  for (let i = 0; i < 8; i++) {
    const z = -0.13 + i * (0.26 / 7);
    cylY(g, spM, 0.004, 0.004, 0.16, -0.3, 0.24, z, 6);
    cylY(g, yarn, 0.012, 0.016, 0.05, -0.3, 0.2, z, 10);
  }
  // 굵은 실(조방사) 꾸리 8개 — 반대쪽 끝의 비스듬한 걸이
  for (let i = 0; i < 8; i++) {
    const z = -0.13 + i * (0.26 / 7);
    const b = cylY(g, yarn, 0.018, 0.018, 0.06, 0.3, 0.42, z, 10);
    b.rotation.z = -0.4;
  }
  rod(g, w, 0.01, [0.32, 0.36, -0.16], [0.28, 0.48, -0.16]);
  rod(g, w, 0.01, [0.32, 0.36, 0.16], [0.28, 0.48, 0.16]);
  // 미끄러지는 가로대(물림대)
  box(g, dw, 0.04, 0.03, 0.36, 0.02, 0.39, 0);
  // 실: 꾸리 → 가로대 → 가락 끝
  for (let i = 0; i < 8; i++) {
    const z = -0.13 + i * (0.26 / 7);
    rod(g, yarn, 0.0022, [0.28, 0.42, z], [0.02, 0.4, z], 3);
    rod(g, yarn, 0.0022, [0.02, 0.4, z], [-0.3, 0.32, z], 3);
  }
  return { object: g };
}

/** 선반: 두 줄 베드 + 주축대(바꿔 끼우는 톱니바퀴) + 두 센터 사이의 공작물 + 칼을 실은 이동대 + 어미나사 + 심압대 */
export function miniLathe(_c = 0xb8892e, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ir = iron(P);
  const legM = paint(P, 'latheGreen', 0x3d5a48);
  for (const x of [-0.34, 0.34]) {
    box(g, legM, 0.06, 0.28, 0.24, x, 0.14, 0);
    box(g, legM, 0.1, 0.02, 0.28, x, 0.01, 0);
  }
  for (const z of [-0.06, 0.06]) box(g, ir, 0.82, 0.04, 0.035, 0, 0.3, z);
  // 주축대 + 척
  box(g, legM, 0.16, 0.16, 0.18, -0.31, 0.4, 0);
  cylX(g, steel(P), 0.05, 0.04, -0.21, 0.42, 0, 20);
  // 바꿔 끼우는 톱니바퀴(주축대 끝면)
  const gearGeo = (r: number, teeth: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const rr = i % 2 ? r : r * 0.86;
      if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2);
    return geo;
  };
  g.add(mesh(gearGeo(0.06, 18), brass(P), -0.39, 0.42, 0.02));
  g.add(mesh(gearGeo(0.04, 12), brass(P), -0.39, 0.32, 0.07));
  g.add(mesh(gearGeo(0.05, 15), brass(P), -0.39, 0.29, -0.03));
  // 공작물(번쩍이는 쇠 막대, 나사 골)
  const work = cylX(g, steel(P), 0.022, 0.38, 0.0, 0.42, 0, 18);
  work.scale.set(1, 1, 1);
  for (let i = 0; i < 10; i++) {
    const t = mesh(new THREE.TorusGeometry(0.022, 0.003, 4, 16), steel(P), -0.12 + i * 0.012, 0.42, 0);
    t.rotation.y = Math.PI / 2;
    g.add(t);
  }
  // 심압대
  box(g, legM, 0.1, 0.12, 0.14, 0.27, 0.38, 0);
  const ctr = mesh(new THREE.ConeGeometry(0.018, 0.05, 12), steel(P), 0.2, 0.42, 0);
  ctr.rotation.z = Math.PI / 2;
  g.add(ctr);
  // 이동대 + 칼
  box(g, ir, 0.12, 0.04, 0.22, 0.06, 0.34, 0.02);
  box(g, ir, 0.06, 0.04, 0.06, 0.06, 0.38, 0.08);
  box(g, steel(P), 0.012, 0.012, 0.07, 0.06, 0.41, 0.045);
  const hw = mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 18), steel(P), 0.06, 0.33, 0.14);
  g.add(hw);
  // 어미나사
  cylX(g, brass(P), 0.008, 0.72, 0, 0.27, 0.1, 8);
  return { object: g };
}

/** 조립 라인 한 토막: 움직이는 줄(레일·롤러) 위의 차대 둘(하나는 기관을 얹음) + 부품 상자 */
export function miniLine(_c = 0x6a7f96, P = new Pal()): Mini {
  const g = new THREE.Group();
  const ir = iron(P);
  for (const z of [-0.17, 0.17]) box(g, ir, 0.96, 0.03, 0.03, 0, 0.12, z);
  for (const x of [-0.42, 0, 0.42]) for (const z of [-0.17, 0.17]) box(g, ir, 0.03, 0.12, 0.03, x, 0.06, z);
  for (let i = 0; i < 10; i++) cylZ(g, steel(P), 0.014, 0.32, -0.42 + i * 0.094, 0.13, 0, 10);
  const frameM = paint(P, 'chassis', 0x2a2d32);
  const chassis = (x: number, engine: boolean): void => {
    for (const z of [-0.07, 0.07]) box(g, frameM, 0.36, 0.025, 0.02, x, 0.18, z);
    for (const dx of [-0.15, 0, 0.15]) box(g, frameM, 0.02, 0.02, 0.16, x + dx, 0.18, 0);
    for (const dx of [-0.12, 0.12]) {
      cylZ(g, steel(P), 0.006, 0.22, x + dx, 0.17, 0, 6);
      for (const s of [-1, 1]) cylZ(g, rubber(P), 0.04, 0.025, x + dx, 0.17, s * 0.11, 16);
    }
    if (engine) {
      box(g, std(P, 'engine', 0x6b7076, 0.6, 0.45), 0.1, 0.07, 0.09, x + 0.1, 0.23, 0);
      cylY(g, black(P), 0.012, 0.012, 0.03, x + 0.1, 0.28, 0, 8);
    }
  };
  chassis(-0.22, false);
  chassis(0.22, true);
  box(g, paint(P, 'bin', 0xd9a32e), 0.12, 0.07, 0.1, 0.0, 0.035, 0.3);
  for (let i = 0; i < 3; i++) cylY(g, steel(P), 0.012, 0.012, 0.02, -0.03 + i * 0.03, 0.08, 0.3, 8);
  return { object: g };
}

/** 수치 제어 공작 기계: 기둥과 위의 머리(주축·날) + 무릎·작업대 위 공작물 + 옆의 제어 상자(구멍 뚫린 테이프 두 감개) */
export function miniNC(_c = 0x3c7fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const body = paint(P, 'ncGray', 0x5d6b64);
  const ir = iron(P);
  box(g, ir, 0.34, 0.05, 0.32, 0, 0.025, 0);
  box(g, body, 0.13, 0.52, 0.16, -0.11, 0.31, 0);
  box(g, body, 0.24, 0.1, 0.13, -0.02, 0.52, 0);
  cylY(g, steel(P), 0.022, 0.022, 0.12, 0.06, 0.42, 0, 14);
  cylY(g, std(P, 'cutter', 0xd8dde2, 1, 0.2), 0.014, 0.014, 0.04, 0.06, 0.345, 0, 10);
  box(g, body, 0.16, 0.12, 0.22, 0.06, 0.11, 0);
  box(g, ir, 0.2, 0.03, 0.34, 0.06, 0.185, 0);
  for (let i = 0; i < 3; i++) box(g, black(P), 0.2, 0.004, 0.006, 0.06, 0.2, -0.1 + i * 0.1);
  rbox(g, std(P, 'alu', 0xb9c0c8, 0.85, 0.3), 0.1, 0.06, 0.12, 0.025, 0.06, 0.23, 0);
  // 제어 상자 + 테이프
  const cab = new THREE.Group();
  cab.position.set(-0.02, 0, -0.33);
  g.add(cab);
  box(cab, body, 0.16, 0.42, 0.16, 0, 0.21, 0);
  for (const y of [0.34, 0.18]) {
    const reel = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 24), steel(P), 0.087, y, 0);
    reel.rotation.z = Math.PI / 2;
    cab.add(reel);
  }
  const tapeM = P.get('tape-holes', () => {
    const map = canvasTex(64, 256, (q) => {
      q.fillStyle = '#f2ead2';
      q.fillRect(0, 0, 64, 256);
      q.fillStyle = '#2a2a2a';
      for (let r = 0; r < 32; r++)
        for (let c = 0; c < 6; c++) {
          if (rnd(r * 7 + c) < 0.45) continue;
          q.beginPath();
          q.arc(8 + c * 10, 4 + r * 8, 2.6, 0, Math.PI * 2);
          q.fill();
        }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide });
  });
  const tp = mesh(new THREE.PlaneGeometry(0.05, 0.16), tapeM, 0.095, 0.26, 0);
  tp.rotation.y = Math.PI / 2;
  cab.add(tp);
  for (const [z, c] of [
    [-0.05, 0x3ad06a],
    [0.05, 0xe84a3a]
  ] as const)
    ball(cab, glow(P, `lamp${c}`, c, 1.8), 0.008, 0.082, 0.07, z, 8);
  return { object: g };
}

/** 산업용 로봇 팔: 받침 → 허리 → 위팔 → 아래팔 → 손목 → 집게(달군 부품을 집음), 관절은 어두운 통 */
export function miniRobotArm(_c = 0x3c7fd6, P = new Pal()): Mini {
  const g = new THREE.Group();
  const or = orangeP(P);
  const jt = std(P, 'joint', 0x2a2d33, 0.5, 0.4);
  cylY(g, jt, 0.13, 0.14, 0.05, 0, 0.025, 0, 28);
  cylY(g, or, 0.085, 0.1, 0.12, 0, 0.11, 0, 24);
  const sh: [number, number, number] = [0, 0.2, 0];
  const el: [number, number, number] = [0.1, 0.46, 0];
  const wr: [number, number, number] = [0.34, 0.42, 0];
  cylZ(g, jt, 0.05, 0.14, sh[0], sh[1], sh[2], 20);
  rod(g, or, 0.036, sh, el, 14);
  cylZ(g, jt, 0.042, 0.12, el[0], el[1], el[2], 18);
  rod(g, or, 0.028, el, wr, 12);
  cylX(g, jt, 0.03, 0.05, wr[0] + 0.02, wr[1], wr[2], 14);
  cylY(g, jt, 0.026, 0.026, 0.05, wr[0] + 0.045, wr[1] - 0.04, 0, 12);
  for (const s of [-1, 1]) box(g, steel(P), 0.012, 0.06, 0.012, wr[0] + 0.045, wr[1] - 0.1, s * 0.022);
  box(g, glow(P, 'hotpart', 0xff6a20, 1.8), 0.05, 0.03, 0.03, wr[0] + 0.045, wr[1] - 0.13, 0);
  // 전선 묶음
  rod(g, black(P), 0.008, [-0.03, 0.12, -0.06], [0.06, 0.45, -0.05], 6);
  return { object: g };
}

/** 3차원 프린터: 네모 틀 + 판 위에서 한 층씩 쌓아 올라가는 꽃병 꼴 + 노즐 머리를 실은 가로대 + 옆의 실패(필라멘트) */
export function miniPrinter(_c = 0x8a5fd2, P = new Pal()): Mini {
  const g = new THREE.Group();
  const alu = std(P, 'alu', 0xb9c0c8, 0.85, 0.3);
  const dark = std(P, 'printerDark', 0x24272c, 0.4, 0.5);
  box(g, dark, 0.4, 0.07, 0.4, 0, 0.035, 0);
  for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) box(g, alu, 0.022, 0.5, 0.022, x, 0.3, z);
  for (const z of [-0.18, 0.18]) box(g, alu, 0.38, 0.022, 0.022, 0, 0.55, z);
  for (const x of [-0.18, 0.18]) box(g, alu, 0.022, 0.022, 0.38, x, 0.55, 0);
  box(g, std(P, 'bed', 0x2a3a4c, 0.4, 0.2), 0.3, 0.012, 0.3, 0, 0.12, 0);
  // 쌓는 중인 꽃병(층마다 반지름이 조금씩 바뀜)
  const fil = paint(P, 'filament', 0xf08a24);
  for (let k = 0; k < 13; k++) {
    const r = 0.055 + 0.022 * Math.sin(k * 0.42);
    cylY(g, fil, r, r, 0.0105, 0, 0.132 + k * 0.012, 0, 28);
  }
  // 가로대 + 노즐 머리
  const gy = 0.33;
  box(g, alu, 0.36, 0.024, 0.024, 0, gy, -0.03);
  for (const x of [-0.18, 0.18]) box(g, dark, 0.04, 0.04, 0.05, x, gy, -0.03);
  box(g, dark, 0.06, 0.06, 0.05, 0.04, gy - 0.02, 0.005);
  const noz = mesh(new THREE.ConeGeometry(0.012, 0.03, 10), brass(P), 0.04, gy - 0.065, 0.005);
  noz.rotation.x = Math.PI;
  g.add(noz);
  // 실패 + 실
  cylZ(g, dark, 0.07, 0.04, -0.24, 0.42, 0.12, 24);
  cylZ(g, fil, 0.06, 0.03, -0.24, 0.42, 0.12, 24);
  rod(g, fil, 0.003, [-0.24, 0.48, 0.12], [0.04, gy + 0.01, 0.005], 4);
  return { object: g };
}
