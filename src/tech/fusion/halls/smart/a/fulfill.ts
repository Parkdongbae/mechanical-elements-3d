// smart-fulfill 「풀필먼트 시스템」 — 미리 둔 제품(선반 여섯 칸) → 주문 → 로봇이 찾아 옴 → 포장 → 배송 → 주문한 집(FV-029).
// 주문 카드와 로봇이 갈 선반을 골라 보낸다. 쉬움: 물건 하나씩 · 보통: 둘씩 + 빈 선반 채우기. 실패: 다른 선반 · 빈 선반 · 모자란 물건.
// 그리기 호출: 선반 물건 1 · 나르는 물건 1 · 포장 칸 물건 1 · 로봇 1 · 들어 올리는 판 1 · 트럭 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, paint as dye, photoWall } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, addRow, backBoard, boardBg, boardBox, boardText, mergeGeos, pBall, pBox, pCyl, pickSeg, stage } from '../kit';
import { truckG } from '../models';

const D = EXP.fulfill;
const T = STATIONS['smart-fulfill'];
const L = T.labels;
type G = THREE.BufferGeometry;
/** 물건: 책 · 컵 · 공 · 장갑 · 양말 · 모자(밑면 가운데가 원점, 폭 0.12 안쪽) */
const ITEM: (() => G[])[] = [
  () => [pBox(0x3a72c8, 0.11, 0.03, 0.09, 0, 0.015, 0), pBox(0xf7f3e6, 0.1, 0.022, 0.082, 0.006, 0.015, 0.006)],
  () => [pCyl(0xe2574a, 0.035, 0.08, 'y', 0, 0.04, 0, 18), pBox(0xe2574a, 0.02, 0.045, 0.012, 0.045, 0.042, 0)],
  () => [pBall(0x3fb06a, 0.045, 0, 0.045, 0), pCyl(0xffffff, 0.0455, 0.008, 'y', 0, 0.045, 0, 22)],
  () => [pBox(0xf0b81e, 0.065, 0.028, 0.055, -0.01, 0.014, 0.01), pBox(0xf0b81e, 0.022, 0.022, 0.035, 0.034, 0.012, 0.015), ...[-0.032, -0.01, 0.012].map((x) => pBox(0xf0b81e, 0.018, 0.022, 0.045, x, 0.012, -0.035))],
  () => [pBox(0x9a6aa8, 0.04, 0.026, 0.1, -0.02, 0.013, 0), pBox(0x9a6aa8, 0.075, 0.026, 0.036, 0.015, 0.013, 0.036), pBox(0xf4effc, 0.042, 0.028, 0.018, -0.02, 0.014, -0.042)],
  () => [pCyl(0x8a5a34, 0.062, 0.012, 'y', 0, 0.006, 0, 26), pCyl(0x8a5a34, 0.034, 0.05, 'y', 0, 0.036, 0, 22, 0.038), pCyl(0xf4e6cc, 0.0385, 0.012, 'y', 0, 0.018, 0, 22)]
];
/** 선반마다 놓인 물건 */
const PUT = [2, 0, 4, 1, 5, 3];
const EASY = [[0], [2], [4]];
const HARD = [[0, 3], [1, 5], [2, 4]];
const SX = (i: number): number => -1.08 + (i % 3) * 0.32;
const SY = (i: number): number => (i < 3 ? 0.44 : 0.16);
const SZ = -0.42;
const RZ = 0.02;
const PX = 0.12;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'smart-fulfill-autostore', { lx: -1.1, y: 3.3, h: 1.0 });
  photoWall(c, s, 'smart-fulfill-miniload', { lx: 0.36, y: 3.3, h: 1.0 });
  const g: G[] = [];
  // 선반
  for (const y of [0.15, 0.43, 0.72]) g.push(pBox(0x4a78b8, 1.0, 0.018, 0.28, SX(1), y, SZ));
  for (const x of [0, 1, 2, 3]) for (const z of [SZ - 0.13, SZ + 0.13]) g.push(pBox(0xf0b81e, 0.022, 0.74, 0.022, -1.24 + x * 0.32, 0.37, z));
  // 로봇이 다니는 길
  g.push(pBox(0x59666c, 1.5, 0.012, 0.03, -0.5, 0.006, RZ - 0.07), pBox(0x59666c, 1.5, 0.012, 0.03, -0.5, 0.006, RZ + 0.07));
  // 포장 칸
  g.push(pBox(0xe07b2e, 0.32, 0.02, 0.3, PX, 0.2, -0.42), pBox(0xb9c6cc, 0.28, 0.19, 0.26, PX, 0.095, -0.42), pBox(0xe07b2e, 0.02, 0.22, 0.3, PX + 0.17, 0.3, -0.42));
  // 길과 집
  g.push(pBox(0x7f8d94, 1.02, 0.008, 0.26, 0.75, 0.004, 0.3));
  for (let i = 0; i < 5; i++) g.push(pBox(0xf4f8f8, 0.1, 0.003, 0.016, 0.33 + i * 0.2, 0.0095, 0.3));
  g.push(pBox(0xf4ead8, 0.36, 0.26, 0.28, 1.04, 0.13, -0.18), pBox(0x8a5a34, 0.09, 0.15, 0.008, 1.0, 0.075, -0.036), pBox(0x9fdbe2, 0.07, 0.07, 0.008, 1.12, 0.15, -0.036));
  const roof = new THREE.CylinderGeometry(0.02, 0.29, 0.17, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(1.04, 0.345, -0.18);
  st.put(g, M.paint);
  st.put([dye(roof, 0xc8505a)], M.paint);
  st.tg(L.shelf!, SX(1), 0.79, SZ + 0.05);
  st.tg(L.robot!, -0.76, 0.06, 0.26);
  st.tg(L.pack!, PX, 0.06, -0.2);
  st.tg(L.ship!, 0.8, 0.06, 0.56);
  st.tg(L.home!, 1.04, 0.52, -0.1);

  // ── 움직이는 것 ──
  const robot = st.mesh([pBox(0x2a9aa8, 0.24, 0.07, 0.2, 0, 0.06, 0), pBox(0x3a464b, 0.2, 0.03, 0.18, 0, 0.022, 0), pBox(0x9fb0b7, 0.025, 0.56, 0.025, -0.08, 0.37, 0.075), pBox(0x9fb0b7, 0.025, 0.56, 0.025, 0.08, 0.37, 0.075), pBox(0x9fb0b7, 0.19, 0.025, 0.025, 0, 0.65, 0.075), pCyl(0x6df0a0, 0.02, 0.02, 'y', 0.09, 0.105, -0.06, 14)], M.paint);
  const fork = st.mesh([pBox(0xf0b81e, 0.15, 0.012, 0.16, 0, 0, -0.01), pBox(0xf0b81e, 0.2, 0.04, 0.012, 0, 0.02, 0.058)], M.paint, 0, 0.12, 0, robot);
  const cargo = new THREE.Mesh(new THREE.BufferGeometry(), M.paint);
  const stock = new THREE.Mesh(new THREE.BufferGeometry(), M.paint);
  const packed = new THREE.Mesh(new THREE.BufferGeometry(), M.paint);
  cargo.position.set(0, 0.006, -0.01);
  fork.add(cargo);
  st.g.add(stock, packed);
  const truck = st.mesh(truckG(0.44), M.paint, 0.46, 0.008, 0.3);
  truck.rotation.y = Math.PI / 2;
  const boxG2 = mergeGeos([pBox(0xe8a83a, 0.15, 0.11, 0.13, 0, 0.055, 0), pBox(0xc98a24, 0.028, 0.112, 0.132, 0, 0.056, 0)]);
  const items = ITEM.map((f) => mergeGeos(f()));

  let order = -1;
  let shelf = -1;
  let have: number[] = [];
  let done = [false, false, false];
  let empty = new Set<number>();
  let busy = false;
  let boxed = false;
  let tx = -0.6;
  let ty = 0.12;
  let carry = -1;
  let truckTo = 0.46;
  let boxAt = 0;

  const need = (): number[] => (order < 0 ? [] : (lab.easy || lab.demoing ? EASY : HARD)[order]!);
  let easyBoard = true;
  const board = backBoard(c, st, { pw: 1200, ph: 460, w: 1.75, y: 1.22 }, (q, w, h) => {
    boardBg(q, w, h);
    boardText(q, D.board, 40, 52, 42, '#9fdbe2');
    for (let i = 0; i < 6; i++) {
      const x = 40 + (i % 3) * 236;
      const y = 96 + Math.floor(i / 3) * 172;
      boardBox(q, x, y, 222, 156, 16, i === shelf ? '#2f8f98' : '#29474f', i === shelf ? '#ffd65a' : '', 6);
      boardText(q, D.shelves[i]!, x + 111, y + 42, 36, '#b9dbe0', 'center');
      boardText(q, empty.has(i) ? D.empty : D.items[PUT[i]!]!, x + 111, y + 104, 50, empty.has(i) ? '#ff9a7c' : '#ffffff', 'center', 206);
    }
    boardText(q, D.ask, 800, 52, 42, '#9fdbe2');
    const ns = order < 0 ? [] : (easyBoard ? EASY : HARD)[order]!;
    ns.forEach((n, i) => {
      boardBox(q, 780, 96 + i * 172, 380, 156, 16, have.includes(n) ? '#2e7a50' : '#5a4320');
      boardText(q, D.items[n]!, 970, 176 + i * 172, 64, '#ffffff', 'center', 340);
    });
  });

  const rebuild = (): void => {
    stock.geometry.dispose();
    stock.geometry = mergeGeos(PUT.flatMap((n, i) => (empty.has(i) ? [] : [-0.075, 0.07].flatMap((dx) => ITEM[n]!().map((q) => q.translate(SX(i) + dx, SY(i), SZ))))));
    packed.geometry.dispose();
    packed.geometry = boxed ? boxG2.clone().translate(PX, 0.21, -0.42) : mergeGeos(have.length ? have.flatMap((n, i) => ITEM[n]!().map((q) => q.translate(PX - 0.07 + i * 0.13, 0.21, -0.42))) : [pBox(0xe07b2e, 0.01, 0.002, 0.01, PX, 0.2, -0.42)]);
  };

  let orderSeg: Seg | null = null;
  let shelfSeg: Seg | null = null;
  let goB: HTMLButtonElement | null = null;
  let fillB: HTMLButtonElement | null = null;
  let count: HTMLElement | null = null;
  const sync = (): void => {
    easyBoard = lab.easy || lab.demoing;
    orderSeg?.set(order);
    shelfSeg?.set(shelf);
    for (const q of [orderSeg, shelfSeg]) q?.el.querySelectorAll('button').forEach((b) => (b.disabled = busy && !lab.demoing));
    if (goB) goB.disabled = busy && !lab.demoing;
    if (fillB) {
      fillB.disabled = busy && !lab.demoing;
      fillB.style.display = lab.easy ? 'none' : '';
    }
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
    rebuild();
    board.redraw();
  };
  const setOrder = (i: number): void => {
    if (done[i]) {
      lab.res?.set('info', D.doneOrder);
      return sync();
    }
    order = i;
    have = [];
    boxed = false;
    lab.res?.set('info', D.pick);
    sync();
  };
  const setShelf = (i: number): void => {
    shelf = i;
    if (order >= 0) lab.res?.set('', '');
    sync();
  };
  const send = (): void => {
    if (order < 0) return void lab.res?.set('bad', D.first);
    if (shelf < 0) return void lab.res?.set('bad', D.pick);
    const sh = shelf;
    const n = PUT[sh]!;
    if (have.includes(n)) return void lab.res?.set('info', D.already);
    busy = true;
    lab.res?.set('info', D.running);
    tx = SX(sh);
    ty = SY(sh) + 0.004;
    lab.after(1.2, () => {
      if (!empty.has(sh)) carry = n;
      ty = 0.21;
      tx = empty.has(sh) ? -0.6 : PX;
    });
    lab.after(2.5, () => {
      if (empty.has(sh)) {
        busy = false;
        lab.res?.set('bad', D.none);
        return sync();
      }
      if (!need().includes(n)) {
        // 돌려놓으러 간다
        lab.res?.set('bad', fill(D.wrong, { 물건: D.items[n]! }));
        tx = SX(sh);
        ty = SY(sh) + 0.004;
        lab.after(1.1, () => {
          carry = -1;
          busy = false;
          tx = -0.6;
          ty = 0.12;
          sync();
        });
        return;
      }
      carry = -1;
      have.push(n);
      tx = -0.6;
      ty = 0.12;
      if (have.length < need().length) {
        busy = false;
        lab.res?.set('info', D.less);
        return sync();
      }
      lab.res?.set('info', D.packing);
      sync();
      lab.after(0.7, () => {
        boxed = true;
        sync();
      });
      lab.after(1.4, () => (boxAt = 1));
      lab.after(2.2, () => (truckTo = 1.02));
      lab.after(3.7, () => {
        done[order] = true;
        boxAt = 2;
        const all = done.every(Boolean);
        const byDemo = lab.demoing;
        lab.res?.set('ok', all ? D.success : fill(D.ok, { 주문: D.orders[order]! }));
        busy = false;
        lab.demoing = false;
        if (byDemo) done[order] = false;
        order = -1;
        shelf = -1;
        have = [];
        sync();
      });
      lab.after(4.6, () => {
        truckTo = 0.46;
        boxAt = 0;
        boxed = false;
        rebuild();
      });
    });
    sync();
  };
  const refill = (): void => {
    const e = [...empty][0];
    if (e === undefined) return void lab.res?.set('info', D.fullAlready);
    empty.delete(e);
    lab.res?.set('info', fill(D.filled, { 물건: D.items[PUT[e]!]! }));
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: st.W(0, 1.45, 2.8), target: st.W(0, 0.55, 0) },
    bubbleY: st.top + 1.85,
    controls: (p) => {
      orderSeg = pickSeg(p, D.order, D.orders, 'order', (i) => (lab.user(), setOrder(i)), -1);
      shelfSeg = pickSeg(p, D.shelf, D.shelves, 'shelf', (i) => (lab.user(), setShelf(i)), -1);
      goB = btn(D.go, 'go', () => (lab.user(), send()), 'mk-btn mk-btn-primary');
      fillB = btn(D.fill, 'fill', () => (lab.user(), refill()));
      addRow(p.body, goB, fillB);
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      order = shelf = carry = -1;
      have = [];
      done = [false, false, false];
      empty = new Set(lab.easy ? [] : [4]);
      busy = boxed = false;
      tx = -0.6;
      ty = 0.12;
      truckTo = 0.46;
      boxAt = 0;
      sync();
    },
    demo: () => {
      lab.after(0.8, () => {
        order = 0;
        sync();
      });
      lab.after(1.8, () => {
        shelf = 1;
        sync();
      });
      lab.after(2.8, send);
    },
    exit: () => {
      orderSeg = shelfSeg = null;
      goB = fillB = null;
      count = null;
    }
  });
  rebuild();

  let auto = 0;
  const bp = new THREE.Vector3(PX, 0.21, -0.42);
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 선반과 포장 칸을 오간다
        const n = Math.floor(auto / 2.4);
        auto += d;
        const u = auto / 2.4 - n;
        const i = Math.floor(n / 2) % 6;
        if (n % 2 === 0) {
          tx = SX(i);
          ty = SY(i) + 0.004;
          carry = u > 0.8 ? PUT[i]! : -1;
        } else {
          tx = PX;
          ty = 0.21;
          carry = PUT[i]!;
        }
      }
      robot.position.set(ease(robot.position.x, tx, d, 4.5), 0.012, RZ);
      fork.position.y = ease(fork.position.y, ty - 0.012, d, 6);
      // 선반·포장 칸 앞에서 판이 앞으로 나간다
      const near = Math.abs(robot.position.x - tx) < 0.05 && (busy || !lab.on);
      fork.position.z = ease(fork.position.z, near && tx !== -0.6 ? -0.28 : 0, d, 7);
      cargo.visible = carry >= 0;
      if (carry >= 0) cargo.geometry = items[carry]!;
      truck.position.x = ease(truck.position.x, truckTo, d, 2.6);
      if (boxed) {
        // 포장한 상자: 포장 칸 → 짐칸 → 집 앞
        const to = boxAt === 0 ? [PX, 0.21, -0.42] : boxAt === 1 ? [truck.position.x - 0.075, 0.1, 0.3] : [1.0, 0.01, 0.04];
        bp.x = ease(bp.x, to[0]!, d, 7);
        bp.y = ease(bp.y, to[1]!, d, 7);
        bp.z = ease(bp.z, to[2]!, d, 7);
      } else bp.set(PX, 0.21, -0.42);
      packed.position.set(bp.x - PX, bp.y - 0.21, bp.z + 0.42);
    },
    dispose: () => lab.dispose()
  };
}
