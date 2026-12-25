// 대량 생산의 관 방 꾸밈(주인) — 흐름 작업 공장.
// 콘크리트 바닥(노란 통로 선·구역 색 칸·「그래서 → 다음」 화살표) · 콘크리트 블록 + 골 강판 벽 · H 강 기둥 · 철골 보와 톱니 지붕(':ceiling') ·
// 천장 구역 표지 · 주제 띠 넷 · 걸이 컨베이어 고리(방을 가로지름, 동쪽 끝 전동기가 큰 사슬 바퀴를 돌려 사슬이 걸이를 끈다) ·
// 구역 입구 패널 · 들어가는 글(문 정면이 아닌 남쪽으로 비켜) · 벽 패널 셋 · 걸이 컨베이어 안내 · 나가는 길 · 소품(이름표 없음, 움직이지 않음).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, MS_COLOR, MS_2, SKY, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, LOOP_Y, LOOP_Z, LOOP_X0, LOOP_X1, SHOP_X, SHOP_W, SHOP_FRONT } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isManuHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.18; // 블록 벽의 갓돌(안쪽으로 0.13)이 판을 뚫고 나오지 않게
/** 콘크리트 블록 높이(그 위는 골 강판) */
const BLOCK_H = 1.4;
/** H 강 기둥 x(북·남 벽 앞) — 조립 작업장 자리는 북쪽 기둥을 뺀다 */
const COL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const SHOP: [number, number] = [SHOP_X - SHOP_W / 2 - 0.4, SHOP_X + SHOP_W / 2 + 0.4];
/** 보 높이 */
const BEAM_Y = 6.35;
/** 구역 표지 높이·z(천장, 매달린 차 몸체에 가리지 않게 걸이 컨베이어 남쪽으로 비킴) */
const SIGN_Y = 4.7;
const SIGN_Z = 4.2;

const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
const SIGN_X = ZONES.map((z) => (z.x0 + z.x1) / 2);

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  const loop = conveyorLoop(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return {
    stations: 0,
    update(dt) {
      loop(dt);
    },
    dispose() {}
  };
}

// ───────── 천장: 철골 보 + 톱니 지붕(북쪽 창) + 높은 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'ms:roof:ceiling';
  c.kit.root.add(ceil);
  const girder = c.M.girder;
  // 남북으로 걸친 철골 보(H 강: 위·아래 날개 + 몸)
  for (const x of COL_X) {
    for (const dy of [-0.19, 0.19]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, D - 0.2), girder);
      f.position.set(x, BEAM_Y + dy, 0);
      ceil.add(f);
    }
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, D - 0.2), girder);
    web.position.set(x, BEAM_Y, 0);
    ceil.add(web);
  }
  // 동서로 걸친 도리
  for (const z of [-9, -4.5, 4.5, 9]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.16, 0.12), girder);
    b.position.set(0, BEAM_Y + 0.3, z);
    ceil.add(b);
  }
  // 톱니 지붕: 남북으로 되풀이되는 이, 북쪽을 보는 곧은 유리 창 + 남쪽으로 내려가는 비탈 판
  const roof = c.P.get('ms:roofBoard', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9ced3 : 0x41464b, roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide }));
  const glass = c.P.get('ms:roofGlass', () => new THREE.MeshStandardMaterial({ color: 0xdfe9f2, emissive: SKY, emissiveIntensity: c.bright ? 0.9 : 0.35, roughness: 0.3, side: THREE.DoubleSide }));
  const y0 = 6.62;
  const y1 = H - 0.06;
  const pitch = D / 6;
  const rg: THREE.BufferGeometry[] = [];
  const gg: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const zN = -D / 2 + i * pitch;
    const zS = zN + pitch;
    const slope = Math.hypot(pitch, y1 - y0);
    const p = new THREE.PlaneGeometry(W - 0.2, slope);
    p.rotateX(-Math.PI / 2 + Math.atan2(y1 - y0, pitch));
    p.translate(0, (y0 + y1) / 2, (zN + zS) / 2);
    rg.push(p);
    const g = new THREE.PlaneGeometry(W - 0.2, y1 - y0 - 0.06);
    g.translate(0, (y0 + y1) / 2, zN + 0.02);
    gg.push(g);
    for (let x = -W / 2 + 1.5; x < W / 2; x += 3) {
      const m = new THREE.BoxGeometry(0.05, y1 - y0, 0.05);
      m.translate(x, (y0 + y1) / 2, zN + 0.03);
      rg.push(m);
    }
  }
  ceil.add(new THREE.Mesh(mergeGeometries(rg, false)!, roof), new THREE.Mesh(mergeGeometries(gg, false)!, glass));
  // 높은 등(갓 + 전구) — 전시대 줄 위, 걸이 컨베이어를 비킴
  const shade = c.M.steelDark;
  const bulb = c.P.get('ms:bulb', () => new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0d0, emissiveIntensity: c.bright ? 1.2 : 2.2 }));
  for (let x = -24; x <= 24; x += 6) {
    for (const z of [-5.2, 5.2]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, BEAM_Y - 0.2 - 5.7, 4), shade);
      wire.position.set(x, (BEAM_Y - 0.2 + 5.7) / 2, z);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 16, 1, true), shade);
      hat.position.set(x, 5.6, z);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bulb);
      b.position.set(x, 5.48, z);
      ceil.add(wire, hat, b);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(0xfff0dc, k * 0.45, 0, 1.4);
      p.position.set(x, 5.0, z);
      c.kit.root.add(p);
    };
    add(220, -28);
    add(300, -20);
    add(300, -11);
    add(320, -2);
    add(300, 8);
    add(300, 17);
    add(280, 26);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

// ───────── 걸이 컨베이어(천장 레일 고리 + 사슬 + 걸이·차 몸체 + 동쪽 끝 전동기·사슬 바퀴) ─────────

const R = LOOP_Z;
const L1 = LOOP_X1 - LOOP_X0;
const ARC = Math.PI * R;
const LOOP_LEN = 2 * L1 + 2 * ARC;
/** 사슬 빠르기(m/s) */
const CHAIN_V = 0.35;
const HANGERS = 30;
/** 사슬 높이(레일 바로 아래) */
const CHAIN_Y = LOOP_Y - 0.1;

/** 고리 위 자리 s(0 ~ LOOP_LEN) → [x, z, 진행 방향 x, z]. 남쪽 직선(동쪽으로) → 동쪽 반원 → 북쪽 직선(서쪽으로) → 서쪽 반원 */
function loopAt(s: number): [number, number, number, number] {
  s = ((s % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
  if (s < L1) return [LOOP_X0 + s, R, 1, 0];
  s -= L1;
  if (s < ARC) {
    const a = s / R;
    return [LOOP_X1 + R * Math.sin(a), R * Math.cos(a), Math.cos(a), -Math.sin(a)];
  }
  s -= ARC;
  if (s < L1) return [LOOP_X1 - s, -R, -1, 0];
  s -= L1;
  const a = s / R;
  return [LOOP_X0 - R * Math.sin(a), -R * Math.cos(a), -Math.cos(a), Math.sin(a)];
}

/** 고리를 따라가는 띠(높이 h, 가운데 y). u = 고리 길이 / tile — 텍스처를 밀면 띠 무늬가 고리를 따라 흐른다 */
function loopRibbon(y: number, h: number, tile: number, inset = 0): THREE.BufferGeometry {
  const n = 420;
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * LOOP_LEN;
    const [x, z, tx, tz] = loopAt(s);
    const ox = tz;
    const oz = -tx;
    const px = x - ox * inset;
    const pz = z - oz * inset;
    pos.push(px, y - h / 2, pz, px, y + h / 2, pz);
    uv.push(s / tile, 0, s / tile, 1);
    nor.push(ox, 0, oz, ox, 0, oz);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function chainTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 32, (g) => {
    g.fillStyle = '#1b1c1e';
    g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#9aa1a8';
    for (let i = 0; i < 4; i++) {
      roundRect(g, i * 32 + 3, 6, 26, 20, 9);
      g.fill();
    }
    g.fillStyle = '#1b1c1e';
    for (let i = 0; i < 4; i++) {
      roundRect(g, i * 32 + 9, 12, 14, 8, 4);
      g.fill();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 큰 사슬 바퀴(가로로 누움, 축은 세로): 원판 + 이 + 바퀴살(돌 때 돌아가는 것이 보이게) */
function sprocketGeo(r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(new THREE.CylinderGeometry(r - 0.03, r - 0.03, 0.05, 40));
  const n = 36;
  for (let i = 0; i < n; i++) {
    const tooth = new THREE.BoxGeometry(0.07, 0.05, 0.06);
    tooth.translate(r, 0, 0);
    tooth.rotateY((i / n) * Math.PI * 2);
    parts.push(tooth);
  }
  parts.push(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 16));
  for (let i = 0; i < 4; i++) {
    const s = new THREE.BoxGeometry(r * 1.7, 0.07, 0.07);
    s.rotateY((i * Math.PI) / 4);
    parts.push(s);
  }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()), false)!;
}

function conveyorLoop(c: Ctx): (dt: number) => void {
  const grp = new THREE.Group();
  grp.name = 'ms:conveyor:ceiling';
  c.kit.root.add(grp);
  const M = c.M;
  // 레일(I 형 강: 몸 + 아래 날개 — 걸이 바퀴가 아래 날개 위를 구른다)
  const rails: THREE.BufferGeometry[] = [loopRibbon(LOOP_Y + 0.1, 0.16, 1, 0), loopRibbon(LOOP_Y + 0.1, 0.16, 1, 0.02)];
  {
    const n = 300;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const [x, z, tx, tz] = loopAt((i / n) * LOOP_LEN);
      const ox = tz;
      const oz = -tx;
      pos.push(x + ox * 0.07, LOOP_Y + 0.02, z + oz * 0.07, x - ox * 0.07, LOOP_Y + 0.02, z - oz * 0.07);
      if (i < n) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const fl = new THREE.BufferGeometry();
    fl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fl.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    fl.setIndex(idx);
    fl.computeVertexNormals();
    rails.push(fl);
  }
  // 레일을 매다는 쇠(보에서 내려옴)
  for (let x = LOOP_X0 + 1; x < LOOP_X1; x += 4) {
    for (const z of [-R, R]) {
      const h = new THREE.CylinderGeometry(0.025, 0.025, BEAM_Y - 0.2 - (LOOP_Y + 0.18), 6);
      h.translate(x, (BEAM_Y - 0.2 + LOOP_Y + 0.18) / 2, z);
      rails.push(h);
    }
    const cross = new THREE.BoxGeometry(0.06, 0.06, 2 * R + 0.3);
    cross.translate(x, BEAM_Y - 0.2, 0);
    rails.push(cross);
  }
  // 얇은 판으로 지은 레일이라 양쪽 면을 모두 그린다
  const railMat = c.P.get('ms:loopRail', () => new THREE.MeshStandardMaterial({ color: 0xe8b923, metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide }));
  const railMesh = new THREE.Mesh(mergeGeometries(rails.map((g) => (g.index ? g.toNonIndexed() : g)), false)!, railMat);
  railMesh.name = 'ms:loopRail';
  grp.add(railMesh);
  // 사슬(레일 아래, 무늬가 흐른다)
  const ctex = chainTexture();
  const chainMat = new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
  chainMat.name = 'ms:chain';
  const TILE = 0.6;
  const chain = new THREE.Mesh(loopRibbon(CHAIN_Y, 0.05, TILE), chainMat);
  chain.name = 'ms:loopChain';
  grp.add(chain);
  // 걸이(바퀴 둘 + 매단 막대 + 받침 틀) — 하나의 모양을 InstancedMesh 로
  const hp: THREE.BufferGeometry[] = [];
  for (const dx of [-0.09, 0.09]) {
    const w = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10);
    w.rotateX(Math.PI / 2);
    w.translate(dx, LOOP_Y + 0.06, 0);
    hp.push(w);
  }
  const yoke = new THREE.BoxGeometry(0.26, 0.04, 0.04);
  yoke.translate(0, LOOP_Y - 0.02, 0);
  hp.push(yoke);
  const pole = new THREE.CylinderGeometry(0.018, 0.018, LOOP_Y - 0.05 - 3.95, 6);
  pole.translate(0, (LOOP_Y - 0.05 + 3.95) / 2, 0);
  hp.push(pole);
  const cradle = new THREE.BoxGeometry(1.2, 0.04, 0.05);
  cradle.translate(0, 3.93, 0);
  hp.push(cradle);
  for (const dx of [-0.55, 0.55]) {
    const arm = new THREE.BoxGeometry(0.04, 0.22, 0.05);
    arm.translate(dx, 3.82, 0);
    hp.push(arm);
  }
  const hangers = new THREE.InstancedMesh(mergeGeometries(hp.map((g) => g.toNonIndexed()), false)!, M.steelDark, HANGERS);
  hangers.name = 'ms:loopHangers';
  hangers.frustumCulled = false;
  grp.add(hangers);
  // 차 몸체(아랫면 y 3.36) — 아래 판 + 지붕 칸
  const bp: THREE.BufferGeometry[] = [];
  const lower = new THREE.BoxGeometry(1.3, 0.3, 0.6);
  lower.translate(0, 3.36 + 0.15, 0);
  bp.push(lower);
  const cabin = new THREE.BoxGeometry(0.66, 0.24, 0.54);
  cabin.translate(-0.05, 3.36 + 0.3 + 0.12, 0);
  bp.push(cabin);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35 });
  bodyMat.name = 'ms:loopBody';
  const bodies = new THREE.InstancedMesh(mergeGeometries(bp.map((g) => g.toNonIndexed()), false)!, bodyMat, HANGERS);
  bodies.name = 'ms:loopBodies';
  bodies.frustumCulled = false;
  const cols = [0xb8bec4, 0xb4462e, 0xb8bec4, 0x2f5f9a, 0xe1ddd2];
  const col = new THREE.Color();
  for (let i = 0; i < HANGERS; i++) bodies.setColorAt(i, col.set(cols[i % cols.length]!));
  grp.add(bodies);
  // 사슬 바퀴: 동쪽(전동기가 돌림) · 서쪽(따라 도는 바퀴)
  const sg = sprocketGeo(R);
  const east = new THREE.Mesh(sg, M.steel);
  east.position.set(LOOP_X1, CHAIN_Y, 0);
  const west = new THREE.Mesh(sg, M.steel);
  west.position.set(LOOP_X0, CHAIN_Y, 0);
  grp.add(east, west);
  // 축(세로) — 바퀴 위아래로 튀어나오게(끝면이 바퀴 면과 겹치지 않게) · 동쪽 위에 감속기 + 전동기
  const fixed = new THREE.Group();
  for (const x of [LOOP_X0, LOOP_X1]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, x === LOOP_X1 ? 0.62 : 0.3, 12), M.chrome);
    shaft.position.set(x, CHAIN_Y + (x === LOOP_X1 ? 0.24 : 0.02), 0);
    fixed.add(shaft);
  }
  const gear = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), M.green);
  gear.position.set(LOOP_X1, CHAIN_Y + 0.38, 0);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 18), M.blue);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(LOOP_X1 - 0.46, CHAIN_Y + 0.38, 0);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.06, 18), M.steelDark);
  cap.rotation.z = Math.PI / 2;
  cap.position.set(LOOP_X1 - 0.74, CHAIN_Y + 0.38, 0);
  const hang = new THREE.Mesh(new THREE.BoxGeometry(0.06, BEAM_Y - 0.2 - (CHAIN_Y + 0.53), 0.06), M.girder);
  hang.position.set(LOOP_X1, (BEAM_Y - 0.2 + CHAIN_Y + 0.53) / 2, 0);
  const hangW = new THREE.Mesh(new THREE.BoxGeometry(0.06, BEAM_Y - 0.2 - (CHAIN_Y + 0.17), 0.06), M.girder);
  hangW.position.set(LOOP_X0, (BEAM_Y - 0.2 + CHAIN_Y + 0.17) / 2, 0);
  fixed.add(gear, motor, cap, hang, hangW);
  grp.add(fixed);
  collapseStatics(fixed);
  // 이름표(전동기·사슬 바퀴 곁 — 걸어가며 고개를 들면 읽힌다)
  const tg = tagSheet(
    [
      { text: '전동기', pos: [LOOP_X1 - 0.5, CHAIN_Y + 0.72, 0.3], yaw: -Math.PI / 2, color: MS_COLOR },
      { text: '사슬 바퀴', pos: [LOOP_X1 - 1.3, CHAIN_Y - 0.16, 0], yaw: -Math.PI / 2, color: MS_COLOR },
      { text: '걸이 컨베이어', pos: [LOOP_X0 + 2.2, LOOP_Y + 0.42, R + 0.02], yaw: 0, color: MS_COLOR }
    ],
    0.16
  );
  tg.name = 'ms:loopTags';
  grp.add(tg);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  let s0 = 0;
  const place = (): void => {
    for (let i = 0; i < HANGERS; i++) {
      const [x, z, tx, tz] = loopAt(s0 + (i * LOOP_LEN) / HANGERS);
      q.setFromAxisAngle(up, Math.atan2(-tz, tx));
      p.set(x, 0, z);
      m4.compose(p, q, one);
      hangers.setMatrixAt(i, m4);
      bodies.setMatrixAt(i, m4);
    }
    hangers.instanceMatrix.needsUpdate = true;
    bodies.instanceMatrix.needsUpdate = true;
  };
  place();
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  // 사슬 바퀴는 사슬과 같은 빠르기로 돈다(ω = v / R)
  const omega = CHAIN_V / R;
  return (dt) => {
    const d = Math.min(dt, 0.1);
    s0 += CHAIN_V * d;
    ctex.offset.x = -s0 / TILE;
    east.rotation.y += omega * d;
    west.rotation.y += omega * d;
    place();
  };
}

// ───────── 천장 구역 표지(걸이 컨베이어 남쪽, 양면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1d2630';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f1f5f9';
      let fs = 72;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'ms:zoneSigns:ceiling';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  ZONES.forEach((_z, i) => {
    const sx = SIGN_X[i]!;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, SIGN_Y, SIGN_Z);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.steelDark);
    back.position.set(sx, SIGN_Y, SIGN_Z);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, BEAM_Y - 0.2 - (SIGN_Y + 0.53), 4), c.M.steelDark);
      w.position.set(sx, (BEAM_Y - 0.2 + SIGN_Y + 0.53) / 2, SIGN_Z + dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 })));
}

// ───────── 바닥: 콘크리트 + 구역 색 칸 + 노란 통로 선 + 「그래서 → 다음」 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    g.fillStyle = b ? '#b9b8b2' : '#4a4a47';
    g.fillRect(0, 0, W * PX, D * PX);
    // 얼룩(콘크리트 결)
    for (let i = 0; i < 2600; i++) {
      const v = r();
      g.fillStyle = v > 0.5 ? (b ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.04)') : b ? 'rgba(0,0,0,.06)' : 'rgba(0,0,0,.12)';
      g.beginPath();
      g.arc(r() * W * PX, r() * D * PX, 2 + r() * 14, 0, Math.PI * 2);
      g.fill();
    }
    // 판 이음 줄(6 m 마다)
    g.strokeStyle = b ? 'rgba(60,60,60,.35)' : 'rgba(0,0,0,.45)';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 6) {
      g.beginPath();
      g.moveTo(x * PX, 0);
      g.lineTo(x * PX, D * PX);
      g.stroke();
    }
    for (const z of [-6.5, 6.5]) {
      g.beginPath();
      g.moveTo(0, toZ(z));
      g.lineTo(W * PX, toZ(z));
      g.stroke();
    }
    // 들어가는 곳(옅은 판)
    g.fillStyle = css(MS_2);
    g.globalAlpha = b ? 0.22 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 칸(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      for (const [za, zb] of [
        [-12.4, -AISLE - 0.3],
        [AISLE + 0.3, 12.4]
      ] as const) {
        g.globalAlpha = b ? 0.12 : 0.08;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 30);
        g.fill();
        g.globalAlpha = b ? 0.7 : 0.5;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0 + 8, toZ(za) + 8, x1 - x0 - 16, toZ(zb) - toZ(za) - 16, 26);
        g.stroke();
      }
    }
    // 가운데 통로: 노란 선 두 줄
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.12 : 0.08;
    g.fillStyle = '#ffffff';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.95 : 0.8;
    g.fillStyle = '#e8b923';
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 5, ax1 - ax0, 10);
    // 「그래서 → 다음」 화살표(통로 가운데, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.9 : 0.75;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#2f4a66' : '#c8d6e4';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (label) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 조립 작업장 앞 노랑·검정 빗금(들어가는 자리)
    g.globalAlpha = b ? 0.8 : 0.65;
    const bx0 = toX(SHOP_X - SHOP_W / 2);
    const bx1 = toX(SHOP_X + SHOP_W / 2);
    const bz0 = toZ(SHOP_FRONT);
    const bz1 = toZ(SHOP_FRONT + 0.3);
    g.save();
    g.beginPath();
    g.rect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    g.clip();
    g.fillStyle = '#1d1d1d';
    g.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    for (let x = bx0 - 40; x < bx1 + 40; x += 28) {
      g.fillStyle = '#e8b923';
      g.beginPath();
      g.moveTo(x, bz1);
      g.lineTo(x + 14, bz1);
      g.lineTo(x + 26, bz0);
      g.lineTo(x + 12, bz0);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.8 : 0.7, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'ms:floorConcrete';
  c.kit.root.add(m);
}

// ───────── 주제 띠 넷(공용 yearBand, 연도 없음) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 콘크리트 블록 + 골 강판 + 띠 창 + H 강 기둥 ─────────

function blockTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 128, (g) => {
    g.fillStyle = bright ? '#8f8e88' : '#34342f';
    g.fillRect(0, 0, 256, 128);
    const r = rng(5);
    for (let i = 0; i < 4; i++) {
      const off = (i % 2) * 64;
      for (let x = -128; x < 384; x += 128) {
        const v = 0.92 + r() * 0.12;
        const base = bright ? [192, 190, 182] : [86, 85, 80];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x + off + 2, i * 32 + 2, 124, 28);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function sheetTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(128, 16, (g) => {
    const grd = g.createLinearGradient(0, 0, 128, 0);
    const a = bright ? '#c9d0d6' : '#525960';
    const b = bright ? '#9aa4ad' : '#3a4046';
    for (let i = 0; i <= 4; i++) grd.addColorStop(i / 4, i % 2 ? b : a);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 16);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const block = c.P.get('ms:blockWall', () => new THREE.MeshStandardMaterial({ map: blockTexture(c.bright), roughness: 0.95, metalness: 0 }));
  const sheet = c.P.get('ms:sheetWall', () => new THREE.MeshStandardMaterial({ map: sheetTexture(c.bright), roughness: 0.55, metalness: 0.4 }));
  const bg: THREE.BufferGeometry[] = [];
  const sg: THREE.BufferGeometry[] = [];
  const base = 0.2;
  const hb = BLOCK_H - base;
  const hs = H - BLOCK_H;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(bg, W - 0.1, hb, 1.6, 0.8, rot, 0, base + hb / 2, z);
    put(sg, W - 0.1, hs, 0.8, hs, rot, 0, BLOCK_H + hs / 2, z);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(bg, len, hb, 1.6, 0.8, rot, sx * (W / 2 - 0.045), base + hb / 2, s * (2.2 + len / 2));
      put(sg, len, hs, 0.8, hs, rot, sx * (W / 2 - 0.045), BLOCK_H + hs / 2, s * (2.2 + len / 2));
    }
  }
  const bm = new THREE.Mesh(mergeGeometries(bg, false)!, block);
  bm.name = 'ms:block';
  const sm = new THREE.Mesh(mergeGeometries(sg, false)!, sheet);
  sm.name = 'ms:sheetWall';
  c.statics.add(bm, sm);
  // 띠 창(골 강판 벽 높은 곳, 기둥 사이)
  const winMat = c.P.get('ms:window', () => new THREE.MeshStandardMaterial({ color: 0xdfe9f2, emissive: SKY, emissiveIntensity: c.bright ? 0.75 : 0.25, roughness: 0.3 }));
  const wg: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < COL_X.length - 1; i++) {
      const x = (COL_X[i]! + COL_X[i + 1]!) / 2;
      const geo = new THREE.PlaneGeometry(4.6, 0.9);
      if (s > 0) geo.rotateY(Math.PI);
      geo.translate(x, 4.15, s * (D / 2 - 0.06));
      wg.push(geo);
    }
  }
  const wm = new THREE.Mesh(mergeGeometries(wg, false)!, winMat);
  wm.name = 'ms:windows';
  c.statics.add(wm);
  const g = new THREE.Group();
  // 걸레받이(쇠 띠)와 블록 위 덮개
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.steelDark);
    sk.position.set(0, base / 2, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.08, 0.14), c.M.concrete);
    ledge.position.set(0, BLOCK_H + 0.04, z);
    g.add(sk, ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.steelDark);
      sk.position.set(sx * (W / 2 - 0.06), base / 2, s * (2.2 + len / 2));
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, len), c.M.concrete);
      ledge.position.set(sx * (W / 2 - 0.06), BLOCK_H + 0.04, s * (2.2 + len / 2));
      g.add(sk, ledge);
    }
  }
  // H 강 기둥(날개 둘 + 몸 + 밑판) — 보를 받친다
  const top = BEAM_Y - 0.2;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.4);
    const xs = COL_X.filter((x) => !(s < 0 && x > SHOP[0] && x < SHOP[1]));
    for (const x of xs) {
      for (const dx of [-0.11, 0.11]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, top, 0.26), c.M.girder);
        f.position.set(x + dx, top / 2, z);
        g.add(f);
      }
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.2, top, 0.03), c.M.girder);
      web.position.set(x, top / 2, z);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), c.M.steelDark);
      foot.position.set(x, 0.02, z);
      g.add(web, foot);
      c.kit.collider.addCircle(x, z, 0.28);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.0, -4.6], yaw: Math.PI / 2, color: MS_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.0, 6.4], yaw: Math.PI / 2, color: MS_COLOR }
    ],
    0.2
  );
  t.name = 'ms:entryTags';
  c.kit.root.add(t);
}

// ───────── 공장 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  // 강판 코일 셋(첫째 구역 남쪽 벽 앞): 받침목 위에 누운 두루마리
  {
    const [x0, z0] = [-23.6, 11.6];
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * 1.15;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.9), M.woodDark), x, 0.05, z0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 28), M.steel), x, 0.55, z0, Math.PI / 2);
      // 속 구멍은 앞뒤 면보다 조금 길게(끝면이 겹치지 않게)
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 20), M.steelDark), x, 0.55, z0, Math.PI / 2);
    }
    col.addBox(x0 + 1.15, z0, 1.75, 0.5);
  }
  // 플라스틱 알갱이 자루(둘째 구역 북쪽 벽 앞)
  {
    const sack = c.P.get('ms:sack', () => new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.9 }));
    const pallet = (x: number, z: number): void => {
      add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.0), M.wood), x, 0.07, z);
      for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.45), sack), x - 0.29 + (i % 2) * 0.58, 0.25, z - 0.24 + Math.floor(i / 2) * 0.48);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.45), sack), x, 0.48, z, 0, 0.3);
    };
    pallet(-6.6, -11.8);
    pallet(-5.2, -11.8);
    col.addBox(-5.9, -11.8, 1.35, 0.6);
  }
  // 부품 상자 선반(셋째 구역 남쪽 벽 앞)
  {
    const [x, z] = [13.6, 12.15];
    for (const dx of [-0.95, 0.95]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 0.45), M.girder), x + dx, 0.9, z);
    for (const y of [0.35, 0.95, 1.55]) add(new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.04, 0.46), M.steel), x, y, z);
    const bins = [M.blue, M.yellow, M.red, M.blue, M.green, M.yellow];
    for (let i = 0; i < 6; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.38), bins[i]!), x - 0.6 + (i % 3) * 0.6, (i < 3 ? 0.37 : 0.97) + 0.13, z);
    col.addBox(x, z, 1.05, 0.3);
  }
  // 강판 더미(넷째 구역 북쪽 벽 앞)
  {
    const [x, z] = [26.2, -11.7];
    add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.2), M.woodDark), x, 0.05, z);
    for (let i = 0; i < 8; i++) add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.035, 1.1), i % 2 ? M.steel : M.sheet), x + (i % 3) * 0.015, 0.12 + i * 0.037, z);
    col.addBox(x, z, 1.05, 0.65);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.08), c.M.girder);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.steelDark);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.74 });
  }
}

// ───────── 들어가는 글(문 정면이 아닌 남쪽으로 비켜, 서쪽을 본다) ─────────

function entrance(c: Ctx): void {
  const x = -26.9;
  const z = 5.0;
  stand(c, x, z, 'x', 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: MS_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.98 });
}

// ───────── 벽 패널: 여섯 물음 자리 둘(북쪽 벽) · 재료의 줄기(남쪽 벽) · 걸이 컨베이어 안내(동쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.36) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f4f0ee';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-18.0, nz], rotY: 0, width: 3.0, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR) });
  k.panel({ title: T.wallC.title, kicker: T.wallC.kicker, color: C_COLOR, pos: [18.0, nz], rotY: 0, width: 3.0, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallC.rows, C_COLOR) });
  const P = T.flow;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: B_COLOR,
    pos: [0.0, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === 1 || i === 2;
        g.fillStyle = here ? css(B_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f8f4f2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 26;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (here) {
          g.fillStyle = css(B_COLOR);
          g.font = `900 22px ${FONT}`;
          g.fillText(P.here, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#d8e6f4';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
  // 걸이 컨베이어 안내(동쪽 벽, 문 남쪽 — 구동 바퀴 아래)
  k.panel({ title: T.loop.title, body: T.loop.body, kicker: T.loop.kicker, color: MS_COLOR, pos: [W / 2 - OFF, 5.4], rotY: -Math.PI / 2, width: 2.6, y: 1.95, ratio: 0.62 });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isManuHallOpen('chip');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: MS_COLOR, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.78 });
}
