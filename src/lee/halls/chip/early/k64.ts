// chip-64k 64K 디램: 세워 둔 큰 웨이퍼(칩 100개 모형) — 칩을 눌러(또는 「다음 칩 검사」) 합격·불합격을 나누고,
// 「보도 값 보기」로 100개 가운데 51개를 합격으로 칠한다(전자신문 보도 값을 모형에 옮김). 옆에 크게 키운 64K 디램 칩(로고 없음).
// 벽 패널 5 「합격률」은 서쪽 벽.

import * as THREE from 'three';
import { type Ctx, type TagBag, boxPlinth, roundPlinth, light, rng, EARLY_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_W, ROOM_H } from '../zone';
import { Exp, addStation, pickOn } from '../exp';
import type { Part } from './index';

const S = TEXT.early.k64;
const CX = -19.4;
const CZ = 2.4;
const YAW = 1.15; // 웨이퍼 앞면이 동남동을 본다
const RW = 1.45; // 웨이퍼 반지름(모형)
const CY = 1.95;

/** 원 안에 온전히 들어가는 네모 칩 가운데 가운데에 가까운 100개(칸 크기는 104개가 들어가는 값 — 바깥 넷을 뺀다) */
function layout(): { s: number; cells: [number, number][] } {
  const s = 0.2175;
  const cells: [number, number][] = [];
  const n = Math.ceil(RW / s) + 1;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const x = (i + 0.5) * s;
      const y = (j + 0.5) * s;
      if (Math.hypot(Math.abs(x) + s / 2, Math.abs(y) + s / 2) < RW - 0.06) cells.push([x, y]);
    }
  cells.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
  return { s, cells: cells.slice(0, 100) };
}

export function buildK64(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const { s, cells } = layout();
  const N = cells.length;
  // 합격 51개(정해진 차례 — 같은 모습이 매번 나오게)
  const r = rng(64);
  const order = cells.map((_, i) => i).sort(() => r() - 0.5);
  const pass = new Set(order.slice(0, 51));
  // 검사 순서(가운데에서 바깥으로가 아니라 섞어서)
  const r2 = rng(83);
  const visit = cells.map((_, i) => i).sort(() => r2() - 0.5);

  const g = new THREE.Group();
  g.position.set(CX, CY, CZ);
  g.rotation.y = YAW;
  g.rotateX(-0.12);
  k.root.add(g);
  // 웨이퍼 원판(거울면) + 테
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(RW, RW, 0.03, 96), c.M.silicon);
  disk.rotation.x = Math.PI / 2;
  g.add(disk);
  const flat = new THREE.Mesh(new THREE.TorusGeometry(RW, 0.018, 6, 96), c.M.glowEarly);
  flat.position.z = 0.016;
  g.add(flat);
  // 칩(같은 판, 색으로 상태)
  const chipMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.35 });
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 0.9, s * 0.9, 0.02), chipMat, N);
  const m4 = new THREE.Matrix4();
  cells.forEach(([x, y], i) => {
    m4.makeTranslation(x, y, 0.025);
    chips.setMatrixAt(i, m4);
  });
  const COL = { idle: new THREE.Color(0x6f7d96), pass: new THREE.Color(0x44c47a), fail: new THREE.Color(0xe0514a) };
  const state: (0 | 1 | 2)[] = cells.map(() => 0);
  const paint = (): void => {
    state.forEach((v, i) => chips.setColorAt(i, v === 0 ? COL.idle : v === 1 ? COL.pass : COL.fail));
    chips.instanceColor!.needsUpdate = true;
  };
  paint();
  g.add(chips);
  // 받침: 기울어진 원판을 받치는 두 다리 + 받침대
  boxPlinth(c, CX, CZ, 0.55, 0.35, 0.35, true, c.M.glowEarly);
  for (const dz of [-0.6, 0.6]) {
    const hgt = CY - 0.2 - 0.35;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, hgt, 0.06), c.M.frame);
    const off = new THREE.Vector3(dz, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
    leg.position.set(CX + off.x - Math.sin(YAW) * 0.12, 0.35 + hgt / 2, CZ + off.z - Math.cos(YAW) * 0.12);
    c.statics.add(leg);
  }
  k.collider.addCircle(CX, CZ, 0.9);
  const fx = CX + Math.sin(YAW) * 0.4;
  const fz = CZ + Math.cos(YAW) * 0.4;
  tags.add(S.tags.wafer, [fx, CY + RW + 0.25, fz], { yaw: YAW, color: EARLY_COLOR });

  // 크게 키운 64K 디램 칩(검은 몸통 + 다리 16개, 로고 없음)
  const dx = -17.0;
  const dz = 5.1;
  roundPlinth(c, dx, dz, 0.75, 0.9, true, c.M.glowEarly);
  const chip = new THREE.Group();
  const bodyM = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.13, 0.33), c.M.ink);
  bodyM.position.y = 0.2;
  chip.add(bodyM);
  const notch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16, 1, false, 0, Math.PI), c.M.frame);
  notch.position.set(-0.5, 0.262, 0);
  notch.rotation.y = -Math.PI / 2;
  chip.add(notch);
  for (let i = 0; i < 8; i++)
    for (const sd of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.02), c.M.metal);
      pin.position.set(-0.4375 + i * 0.125, 0.1, sd * 0.19);
      chip.add(pin);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.05), c.M.metal);
      foot.position.set(-0.4375 + i * 0.125, 0.19, sd * 0.175);
      chip.add(foot);
    }
  chip.position.set(dx, 0.9, dz);
  chip.rotation.y = 0.5;
  c.statics.add(chip);
  tags.add(`${S.tags.chip} · ${S.tags.cells}`, [dx, 1.75, dz + 0.1], { color: EARLY_COLOR, yaw: 0.6 });
  tags.add(TEXT.scaleBig, [dx, 1.52, dz + 0.1], { color: EARLY_COLOR, yaw: 0.6 });

  // 벽 패널 5
  k.panel({ title: S.wall.title, body: S.wall.body, kicker: S.wall.kicker, color: EARLY_COLOR, pos: [-ROOM_W / 2 + 0.08, 8.2], rotY: Math.PI / 2, width: 3.0, y: 2.0, ratio: 0.55 });

  light(c, [CX + 3.2, ROOM_H - 0.4, CZ + 1.6], [CX, CY, CZ], { intensity: 230, angle: 0.4, lens: 'warm', color: 0xffe2c0 });
  light(c, [dx + 1.6, ROOM_H - 0.4, dz + 1.2], [dx, 1.0, dz], { intensity: 150, angle: 0.3, lens: 'warm', color: 0xffe2c0 });

  // ── 체험 ──
  let meter: { set(k: number, t?: string): void } | null = null;
  let countEl: HTMLElement | null = null;
  let stop: (() => void) | null = null;
  let next = 0;
  const show = (): void => {
    const p = state.filter((v) => v === 1).length;
    const f = state.filter((v) => v === 2).length;
    meter?.set(p + f ? p / (p + f) : 0, p + f ? `${Math.round((p / (p + f)) * 100)}%` : '');
    if (countEl) countEl.textContent = S.count(p, f);
  };
  const check = (i: number): void => {
    if (state[i]) return;
    state[i] = pass.has(i) ? 1 : 2;
    paint();
    show();
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [CX + Math.sin(YAW) * 4.6, 2.2, CZ + Math.cos(YAW) * 4.6], target: [CX, CY, CZ] },
    build(_x, p) {
      p.text(S.tapHint);
      meter = p.meter(S.meter);
      countEl = p.text('');
      p.button(S.next, () => {
        while (next < N && state[visit[next]!]) next++;
        if (next < N) check(visit[next]!);
      }, true);
      p.button(S.report, () => {
        for (let i = 0; i < N; i++) state[i] = pass.has(i) ? 1 : 2;
        paint();
        show();
        if (countEl) countEl.textContent = S.reportDone;
      });
      p.button(S.reset, () => {
        state.fill(0);
        next = 0;
        paint();
        show();
      });
      p.text(S.model);
      show();
      stop = pickOn(c, [chips], (hit) => {
        if (hit.instanceId !== undefined) check(hit.instanceId);
      });
    },
    exit() {
      stop?.();
      stop = null;
      meter = null;
      countEl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [CX + Math.sin(YAW) * 1.4, CZ + Math.cos(YAW) * 1.4], exp, reach: 2.8, bubbleY: 2.6 });
  return { stations: 1, update() {} };
}
