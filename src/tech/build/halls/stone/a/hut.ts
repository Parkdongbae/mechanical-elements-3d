// 움집 모형 — 앞쪽을 잘라 낸 모습(z = 0 이 잘린 면, 뒤쪽 절반만 있다). 두 전시대(움집은 어떤 집일까 · 움집을 지어 봐요)가 함께 쓴다.
// 치수(m): 구덩이 약 3×6, 기둥 사이 약 3, 짧은 도리는 기둥 높이의 4분의 3(B1-003·005·008). 지붕 높이·서까래 수는 값 표에 없어 단순하게 그렸다.
// 힘의 길이 끊기지 않게: 이엉은 가는 막대에, 막대는 서까래에, 서까래는 도리와 땅에, 도리는 기둥머리에, 기둥은 바닥 흙에 닿아 있다.

import * as THREE from 'three';
import { COL, box, cylY, hexa, join, paint, rock, rodG, type V3 } from '../mech';

/** 도리 높이(땅에서)·구덩이 반 길이·뒤쪽 끝·가장 깊은 바닥 */
export const H = 2.4;
export const PX = 3.0;
const PZ = -1.5;
export const DEEP = 1.0;
/** 지붕 아랫자락(구덩이 둘레 바깥) */
const RX = 3.12;
const RZ = -1.62;
const POST = 1.5;
/** 짧은 도리 높이 비(기둥 높이의 약 4분의 3) */
export const LOW = 0.75;

const nBack = new THREE.Vector3(0, -RZ, -H).normalize();
const nSide = new THREE.Vector3(H * LOW, RX - POST, 0).normalize();

/** 뒤쪽 지붕면의 반 너비(u = 0 아랫자락, 1 도리) */
const halfW = (u: number): number => (u < LOW ? RX - (RX - POST) * (u / LOW) : POST);
const back = (u: number, x: number, out: number): V3 => [x, H * u + nBack.y * out, RZ * (1 - u) + nBack.z * out];
/** 짧은 쪽 지붕면(v = 0 아랫자락, 1 짧은 도리). s = 왼쪽 −1 · 오른쪽 +1 */
const side = (s: number, v: number, z: number, out: number): V3 => [s * (RX - (RX - POST) * v + nSide.x * out), H * LOW * v + nSide.y * out, z];
const sideZ = (v: number): number => RZ * (1 - LOW * v);

/** 이엉 층 수 */
export const BANDS = 5;

export interface HutGeo {
  ground: THREE.BufferGeometry;
  /** 바닥 흙(높이 1, 아랫면 y = 0) — y 로 늘여 구덩이 깊이를 바꾼다. 놓는 자리 y = −DEEP */
  fill: THREE.BufferGeometry;
  hearth: THREE.BufferGeometry;
  posts: THREE.BufferGeometry;
  ridge: THREE.BufferGeometry;
  rafters: THREE.BufferGeometry;
  short: THREE.BufferGeometry;
  laths: THREE.BufferGeometry;
  /** 아래층부터 차례로 이어 붙인 이엉. cuts[i] = i 층까지의 꼭짓점 수 */
  thatch: THREE.BufferGeometry;
  cuts: number[];
  door: THREE.BufferGeometry;
}

/** s = 모형 크기(m 당) */
export function hutGeo(s: number): HutGeo {
  const S = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.scale(s, s, s);
  const J = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => S(join(list));
  const wood = (a: V3, b: V3, r: number, c = COL.wood): THREE.BufferGeometry => paint(rodG(a, b, r), c);
  const tie = (x: number, y: number, z: number, r: number): THREE.BufferGeometry => paint(rodG([x - 0.07, y, z], [x + 0.07, y, z], r), COL.rope);

  const EX = 3.75;
  const EZ = -2.2;
  const BOT = -DEEP - 0.35;
  const ground: THREE.BufferGeometry[] = [paint(box(EX * 2, 0.35, -EZ, 0, BOT + 0.175, EZ / 2), COL.soilDark)];
  for (const k of [-1, 1]) {
    const w = EX - PX;
    ground.push(paint(box(w, DEEP - 0.06, -EZ, k * (PX + w / 2), -DEEP / 2 - 0.03, EZ / 2), COL.soil), paint(box(w, 0.06, -EZ, k * (PX + w / 2), -0.03, EZ / 2), COL.grass));
  }
  ground.push(paint(box(PX * 2, DEEP - 0.06, PZ - EZ, 0, -DEEP / 2 - 0.03, (PZ + EZ) / 2), COL.soil), paint(box(PX * 2, 0.06, PZ - EZ, 0, -0.03, (PZ + EZ) / 2), COL.grass));

  const hearth: THREE.BufferGeometry[] = [paint(cylY(0.27, 0.05, 0, 0.025, -0.45, 18), COL.black)];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    hearth.push(paint(rock(0.19, 0.15, 0.16, 11 + i, 0.12).translate(Math.cos(a) * 0.33, 0.075, -0.45 + Math.sin(a) * 0.33), i % 2 ? COL.stone : COL.stoneDark));
  }

  const posts: THREE.BufferGeometry[] = [];
  const ridge: THREE.BufferGeometry[] = [wood([-POST - 0.3, H, 0], [POST + 0.3, H, 0], 0.075)];
  const short: THREE.BufferGeometry[] = [];
  for (const k of [-1, 1]) {
    posts.push(wood([k * POST, -DEEP - 0.02, -0.02], [k * POST, H - 0.2, -0.02], 0.09, COL.woodDark));
    for (const z of [-0.17, 0.13]) posts.push(wood([k * POST, H - 0.24, -0.02], [k * POST, H + 0.09, z], 0.055, COL.woodDark));
    ridge.push(tie(k * POST, H, 0, 0.092));
    const x = k * (POST + 0.13);
    short.push(wood([x, H * LOW, -0.62], [x, H * LOW, 0.12], 0.055), paint(rodG([k * (POST - 0.1), H * LOW, -0.02], [k * (POST + 0.2), H * LOW, -0.02], 0.075), COL.rope));
  }

  const rafters: THREE.BufferGeometry[] = [];
  for (const u of [-1, -0.5, 0, 0.5, 1]) rafters.push(wood([u * 2.45, -0.12, RZ - 0.08], [u * 1.42, H + 0.04, 0.02], 0.045));
  for (const k of [-1, 1]) {
    const top = (z: number): V3 => [k * (POST + 0.09), H * LOW + 0.07, z];
    rafters.push(wood([k * (RX + 0.08), -0.12, RZ - 0.06], top(-0.5), 0.045), wood([k * (RX + 0.08), -0.12, -0.95], top(-0.28), 0.045));
    // 오른쪽 가운데는 입구 자리라 비워 둔다
    if (k < 0) rafters.push(wood([k * (RX + 0.08), -0.12, -0.08], top(-0.06), 0.045));
  }

  const laths: THREE.BufferGeometry[] = [];
  for (const u of [0.08, 0.24, 0.4, 0.56, 0.72, 0.88]) laths.push(paint(rodG(back(u, -halfW(u), 0.075), back(u, halfW(u), 0.075), 0.022, 7), COL.soilLight));
  for (const v of [0.1, 0.32, 0.54, 0.76, 0.96])
    for (const k of [-1, 1]) laths.push(paint(rodG(side(k, v, sideZ(v), 0.075), side(k, v, k > 0 && v < 0.6 ? -0.55 : 0, 0.075), 0.022, 7), COL.soilLight));

  const thatch: THREE.BufferGeometry[] = [];
  const cuts: number[] = [0];
  let count = 0;
  const T = 0.11;
  const add = (g: THREE.BufferGeometry, c: number): void => {
    const p = paint(g, c);
    count += p.attributes.position!.count;
    thatch.push(p);
  };
  for (let i = 0; i < BANDS; i++) {
    const c = i % 2 ? COL.strawDark : COL.straw;
    // 위층이 아래층을 덮는다: 아래 끝을 바깥으로 들어 겹친다
    const lift = i ? 0.1 + T : 0.1;
    const u0 = i / BANDS - (i ? 0.05 : 0.03);
    const u1 = (i + 1) / BANDS + 0.01;
    const [w0, w1] = [halfW(Math.max(0, u0)) + 0.05, halfW(u1) + 0.05];
    add(hexa([back(u0, -w0, lift), back(u0, w0, lift), back(u1, w1, 0.1), back(u1, -w1, 0.1)], [back(u0, -w0, lift + T), back(u0, w0, lift + T), back(u1, w1, 0.1 + T), back(u1, -w1, 0.1 + T)]), c);
    const v0 = u0 / LOW;
    if (v0 < 0.95)
      for (const k of [-1, 1]) {
        const v1 = Math.min(1.04, u1 / LOW);
        const z1 = k > 0 && v0 < 0.55 ? -0.55 : 0;
        const [a0, a1] = [sideZ(v0), sideZ(v1)];
        add(hexa([side(k, v0, a0, lift), side(k, v0, z1, lift), side(k, v1, z1, 0.1), side(k, v1, a1, 0.1)], [side(k, v0, a0, lift + T), side(k, v0, z1, lift + T), side(k, v1, z1, 0.1 + T), side(k, v1, a1, 0.1 + T)]), c);
      }
    cuts.push(count);
  }
  // 용마루를 덮는 마지막 묶음(맨 위층에 포함)
  add(hexa([[-1.62, H + 0.02, -0.2], [1.62, H + 0.02, -0.2], [1.62, H + 0.1, 0.02], [-1.62, H + 0.1, 0.02]], [[-1.62, H + 0.16, -0.3], [1.62, H + 0.16, -0.3], [1.62, H + 0.24, 0.02], [-1.62, H + 0.24, 0.02]]), COL.straw);
  cuts[BANDS] = count;

  // 입구: 안쪽 계단과 문틀
  const door: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) door.push(paint(box(0.32, DEEP * (1 - (i + 1) * 0.25), 0.5, PX - 0.16 - i * 0.32, -DEEP + (DEEP * (1 - (i + 1) * 0.25)) / 2, -0.26), i % 2 ? COL.soilDark : COL.soilLight));
  for (const [x, y] of [[RX + 0.05, -0.12], [2.2, 0.72]] as const) door.push(wood([x, y, -0.52], [x, 1.2, -0.52], 0.05, COL.woodDark));
  door.push(wood([2.1, 1.2, -0.52], [RX + 0.25, 1.2, -0.52], 0.05), paint(hexa([[2.05, 1.25, -0.62], [RX + 0.35, 1.18, -0.62], [RX + 0.35, 1.18, 0], [2.05, 1.25, 0]], [[2.05, 1.38, -0.62], [RX + 0.35, 1.29, -0.62], [RX + 0.35, 1.29, 0], [2.05, 1.38, 0]]), COL.straw), wood([RX + 0.05, 1.12, -0.6], [RX + 0.05, 1.12, 0], 0.045));

  return {
    ground: J(ground),
    fill: S(paint(box(PX * 2, 1, -PZ, 0, 0.5, PZ / 2), COL.soilLight)),
    hearth: J(hearth),
    posts: J(posts),
    ridge: J(ridge),
    rafters: J(rafters),
    short: J(short),
    laths: J(laths),
    thatch: J(thatch),
    cuts,
    door: J(door)
  };
}
