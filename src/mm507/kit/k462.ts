// 462 체인 펌프 전용 키트 — 상수·사슬 길 식(chainPath462)·사슬 고리 모양(chainLink462)·
// 살 바퀴(spokeWheel462)·흐름 화살표(flowArrow462)
// 설계표 docs/mm507-sheets/462.md 의 치수·식 그대로.
import * as THREE from 'three';
import { extrude, mesh, stadiumShape } from '../../models/parts/geom';
import { castIron, glow, paint } from '../../models/materials';
import { setMM } from './mm';

const DEG = Math.PI / 180;

export const K462 = {
  TOP: [0.45, 2.73] as [number, number], // 위 바퀴 중심
  BOT: [0.45, 0.75] as [number, number], // 아래 바퀴 중심
  RC: 0.99 / Math.PI, // 사슬선 반지름 0.315127
  XL: 0.45 - 0.99 / Math.PI, // 왼쪽 곧은 가닥 x 0.134873
  XR: 0.45 + 0.99 / Math.PI, // 오른쪽 곧은 가닥 x 0.765127
  ZC: 0.15, // 사슬 면 z
  H: 1.98, // 곧은 가닥 길이
  LOOP: 5.94, // 사슬 길 길이
  PITCH: 0.055, // 고리 간격
  NL: 108, // 고리 수
  DISK_GAP: 0.33, // 원판 간격
  ND: 18, // 원판 수
  OMEGA: 45 // 도/초(시계)
} as const;

/** 길 위 거리 s(0 = 아래 바퀴 왼쪽 접점, 위로) → 자리 (x, y)와 진행 각 gamma(rad) */
export function chainPath462(s: number): { x: number; y: number; gamma: number } {
  const L = K462.LOOP;
  const u = ((s % L) + L) % L;
  const R = K462.RC;
  if (u < K462.H) return { x: K462.XL, y: K462.BOT[1] + u, gamma: Math.PI / 2 };
  if (u < K462.H + Math.PI * R) {
    const a = Math.PI - (u - K462.H) / R;
    return { x: K462.TOP[0] + R * Math.cos(a), y: K462.TOP[1] + R * Math.sin(a), gamma: a - Math.PI / 2 };
  }
  if (u < 2 * K462.H + Math.PI * R) {
    return { x: K462.XR, y: K462.TOP[1] - (u - K462.H - Math.PI * R), gamma: -Math.PI / 2 };
  }
  const a = -(u - 2 * K462.H - Math.PI * R) / R;
  return { x: K462.BOT[0] + R * Math.cos(a), y: K462.BOT[1] + R * Math.sin(a), gamma: a - Math.PI / 2 };
}

/** 사슬 고리 하나: 길이 0.070 × 폭 0.036, 가운데에 작은 구멍, 두께 0.012(가운데 맞춤) */
export function chainLink462(): THREE.BufferGeometry {
  const sh = stadiumShape(-0.017, 0, 0.017, 0, 0.018);
  sh.holes.push(stadiumShape(-0.009, 0, 0.009, 0, 0.008));
  return extrude(sh, 0.012);
}

function boxAt(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, rotZ: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.rotateZ(rotZ);
  return g;
}

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 상자들은 같은 속성(position/normal/uv)이라 단순 이어붙이기
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of geos) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const t = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t.getX(i), t.getY(i));
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

/** 살 바퀴 그룹(허브 + 살 여섯 + 갈래 + 빨간 표시). side = 'Top' | 'Bottom' — 이름 접미사 */
export function spokeWheel462(side: 'Top' | 'Bottom'): THREE.Group {
  const g = new THREE.Group();
  g.name = `wheel${side}`;
  const hubGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 32);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, castIron());
  hub.name = `hub${side}`;
  g.add(hub);

  const armGeos: THREE.BufferGeometry[] = [];
  for (const a of [150, 90, 30, -30, -90, -150]) {
    const r = a * DEG;
    armGeos.push(boxAt(0.06, 0.295, -0.0125, 0.0125, -0.036, 0.036, r));
    armGeos.push(boxAt(0.295, 0.35, -0.0125, 0.0125, -0.036, -0.024, r));
    armGeos.push(boxAt(0.295, 0.35, -0.0125, 0.0125, 0.024, 0.036, r));
  }
  const arms = mesh(mergeGeos(armGeos), paint(0x2f6db5));
  arms.name = `arms${side}`;
  g.add(arms);

  const mark = mesh(mergeGeos([boxAt(0.12, 0.22, -0.009, 0.009, 0.034, 0.04, 150 * DEG)]), paint(0xd8432f));
  mark.name = `mark${side}`;
  g.add(mark);
  return g;
}

/** 흐름 화살표: 관 r 0.015 + 끝 원뿔 0.04 × 0.1. points = [시작, 끝] */
export function flowArrow462(points: [THREE.Vector3, THREE.Vector3], color: number): THREE.Group {
  const g = new THREE.Group();
  const [p0, p1] = points;
  const dir = p1.clone().sub(p0);
  const len = dir.length();
  dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const mat = glow(color, 0.85);
  const bodyLen = len - 0.1;
  const body = new THREE.CylinderGeometry(0.015, 0.015, bodyLen, 12);
  body.translate(0, bodyLen / 2, 0);
  const head = new THREE.ConeGeometry(0.04, 0.1, 16);
  head.translate(0, bodyLen + 0.05, 0);
  const m1 = mesh(body, mat);
  const m2 = mesh(head, mat);
  for (const m of [m1, m2]) {
    m.castShadow = false;
    m.quaternion.copy(q);
    m.position.copy(p0);
    g.add(m);
  }
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}
