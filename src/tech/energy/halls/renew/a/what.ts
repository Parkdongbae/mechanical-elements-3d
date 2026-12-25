// renew-what 「친환경 에너지와 재생 에너지」 — 카드 여덟 장을 「바닥날 수 있어요」「다시 얻어요」 두 바구니에 나눈다(EV2-003).
// 왼쪽 뒤: 석탄 더미·석유 통·가스 통 — 카드를 담을 때마다 줄어든다. 오른쪽 뒤: 다시 떠오르는 해·도는 바람개비·돌아오는 물 — 카드를 담으면 차례로 켜진다.
// 실패: 바구니가 틀리면 카드가 튕겨 나와 제자리로 간다. 「다시 쓰는 것」이라는 생각을 고르면 까닭을 말한다.
// 그리기 호출: 카드 1 + 석탄 1 + 통 1 + 해 1 + 바람개비 1 + 물 점 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, ease, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, type Pt, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, rodG, worldOf } from '../kit';
import { CardSet, cardFace } from '../power';
import { cardIcon } from '../icons';

const D = EXP.what;
const L = STATIONS['renew-what'].labels;
const N = 8;
/** 카드마다 맞는 바구니(0 바닥날 수 있어요 · 1 다시 얻어요) */
const RIGHT = [0, 1, 0, 1, 0, 1, 1, 1];
const BX = [-0.66, 0.6];
const BZ = 0.06;
const BW = [0.86, 1.16];
/** 바구니 단과 뒤쪽 단의 높이 */
const LIFT = 0.14;
const BACK = 0.34;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 바구니 둘(나무 상자), 카드 받침대, 뒤쪽 단 ──
  const crate = (x: number, w: number): THREE.BufferGeometry[] => [
    boxG(w, 0.02, 0.32, x, 0.03, BZ),
    ...[0.07, 0.15].flatMap((y) => [boxG(w, 0.055, 0.02, x, y, BZ + 0.16), boxG(w, 0.055, 0.02, x, y, BZ - 0.16), boxG(0.02, 0.055, 0.32, x - w / 2, y, BZ), boxG(0.02, 0.055, 0.32, x + w / 2, y, BZ)]),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.035, 0.2, 0.035, x + (a * w) / 2, 0.1, BZ + b * 0.16)))
  ];
  addStat(c, s, top + LIFT, crate(BX[0]!, BW[0]!), M.woodDark);
  addStat(c, s, top + LIFT, crate(BX[1]!, BW[1]!), M.wood);
  addStat(c, s, top, [boxG(2.4, 0.03, 0.16, 0, 0.015, 0.62), boxG(2.4, 0.05, 0.02, 0, 0.04, 0.68)], M.wood);
  // 계단처럼 높인 단(앞줄 카드에 가리지 않게)
  addStat(c, s, top, [boxG(2.4, LIFT, 0.42, 0, LIFT / 2, BZ), boxG(2.4, BACK, 0.44, 0, BACK / 2, -0.5)], M.stone);
  addStat(c, s, top + BACK, [boxG(0.96, 0.04, 0.4, BX[0]!, 0.02, -0.5)], M.stoneDark);
  addStat(c, s, top + BACK, [boxG(1.2, 0.04, 0.4, BX[1]!, 0.02, -0.5)], M.grass);
  // 물: 샘과 물받이 / 바람개비 기둥 / 해가 도는 언덕
  addStat(c, s, top + BACK, [cylG(0.17, 0.06, 'y', 1.0, 0.07, -0.5, 28), cylG(0.045, 0.3, 'y', 1.0, 0.19, -0.5, 16), cylG(0.09, 0.03, 'y', 1.0, 0.35, -0.5, 20)], M.stone);
  addStat(c, s, top + BACK, [cylG(0.15, 0.012, 'y', 1.0, 0.102, -0.5, 28)], M.water);
  addStat(c, s, top + BACK, [rodG([0.62, 0.04, -0.55], [0.62, 0.5, -0.55], 0.012, 8)], M.woodDark);
  const hill = new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  hill.scale(1, 0.55, 0.8);
  hill.translate(0.24, 0.04, -0.42);
  addStat(c, s, top + BACK, [hill], M.grass);

  // ── 움직이는 것 ──
  const cards = new CardSet(N, 0.235, 0.29, (q, i, w, h) => cardFace(q, w, h, D.cards[i]!, '#3b4a41', (a, x, y, r) => cardIcon(a, D.cards[i]!, x, y, r)));
  const coal = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.062, 0), M.coal, 14);
  coal.frustumCulled = false;
  const tanks = new THREE.Mesh(mergeGeos([cylG(0.075, 0.2, 'y', -0.42, 0.14, -0.5, 22), cylG(0.079, 0.012, 'y', -0.42, 0.09, -0.5, 22), cylG(0.079, 0.012, 'y', -0.42, 0.19, -0.5, 22)]), M.steelDark);
  const gas = new THREE.Mesh(mergeGeos([new THREE.SphereGeometry(0.1, 22, 16).translate(0, 0.17, 0), rodG([-0.06, 0, 0], [-0.06, 0.12, 0], 0.01), rodG([0.06, 0, 0], [0.06, 0.12, 0], 0.01), rodG([0, 0, 0.05], [0, 0.12, 0.05], 0.01)]), M.steel);
  gas.position.set(-0.24, 0.04, -0.5);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), c.P.get('rn:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const vane: THREE.BufferGeometry[] = [cylG(0.022, 0.05, 'z', 0, 0, 0.02, 14)];
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.15, 0);
    sh.lineTo(0.15, 0.075);
    sh.closePath();
    const b = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false });
    b.rotateZ((i * Math.PI) / 2);
    vane.push(b);
  }
  const mill = new THREE.Mesh(mergeGeos(vane), M.wind);
  mill.position.set(0.62, 0.5, -0.52);
  const drops = new FlowDots(
    [
      [1.0, 0.36, -0.5],
      [1.0, 0.52, -0.48],
      [1.05, 0.56, -0.42],
      [1.1, 0.48, -0.38],
      [1.12, 0.1, -0.38]
    ] as Pt[],
    12,
    0.018,
    c.P.get('rn:drop', () => new THREE.MeshStandardMaterial({ color: 0x4fb2ee, emissive: 0x2a86c8, emissiveIntensity: 0.4, roughness: 0.3 }))
  );
  g.add(cards.mesh);
  localGroup(c, s, top + BACK).add(coal, tanks, gas, sun, mill, drops.mesh);

  const tg = (t: string, x: number, y: number, z: number, col = A_COLOR): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.empty!, BX[0]!, LIFT + 0.115, BZ + 0.18, 0x8a8f94);
  tg(L.again!, BX[1]!, LIFT + 0.115, BZ + 0.18, 0x5cb85a);
  tg(L.sun!, 0.24, BACK + 0.6, -0.5);
  tg(L.wind!, 0.62, BACK + 0.74, -0.5);
  tg(L.water!, 1.0, BACK + 0.68, -0.5);

  // ── 상태 ──
  const put: number[] = Array(N).fill(0); // 0 앞줄 · 1 담김
  let sel = -1;
  /** 튕겨 나오는 카드와 그 시간 */
  let bounce = -1;
  let bt = 0;
  let bTo = 0;
  let cardB: HTMLButtonElement[] = [];
  let baskB: HTMLButtonElement[] = [];
  let hint: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  const cur: THREE.Vector3[] = Array.from({ length: N }, () => new THREE.Vector3());
  const tilt: number[] = Array(N).fill(0);

  const homeOf = (i: number): [number, number, number, number] => [-1.05 + i * 0.3, 0.17, 0.6, -0.28];
  const placed = (b: number): number[] => RIGHT.map((r, i) => (r === b && put[i] ? i : -1)).filter((i) => i >= 0);
  const spot = (i: number): [number, number, number, number] => {
    if (!put[i]) {
      const h = homeOf(i);
      return sel === i ? [h[0], h[1] + 0.12, h[2], h[3]] : h;
    }
    const b = RIGHT[i]!;
    const all = RIGHT.map((r, k) => (r === b ? k : -1)).filter((k) => k >= 0);
    const k = all.indexOf(i);
    const w = BW[b]! - 0.26;
    return [BX[b]! - w / 2 + (all.length > 1 ? (k / (all.length - 1)) * w : 0), LIFT + 0.305, BZ + (k % 2 ? 0.05 : -0.05), -0.12];
  };
  const paint = (): void => {
    cardB.forEach((b, i) => {
      b.classList.toggle('done', !!put[i]);
      b.classList.toggle('sel', i === sel);
      b.disabled = !!put[i];
    });
    if (hint) {
      hint.style.display = lab.easy && sel >= 0 ? '' : 'none';
      hint.textContent = sel >= 0 ? D.hints[sel]! : '';
    }
    if (count) count.textContent = fill(D.count, { 수: put.filter(Boolean).length });
    baskB.forEach((b) => b.classList.toggle('rn-blink', lab.easy && sel >= 0));
  };
  const pick = (i: number): void => {
    if (put[i]) return;
    sel = i;
    lab.res?.set('', '');
    paint();
  };
  const drop = (b: number): void => {
    if (sel < 0) return void lab.res?.set('info', D.first);
    const i = sel;
    if (RIGHT[i] !== b) {
      bounce = i;
      bt = 0;
      bTo = b;
      sel = -1;
      lab.res?.set('bad', fill(RIGHT[i] === 0 ? D.badFossil : D.badRenew, { 카드: D.cards[i]! }));
    } else {
      put[i] = 1;
      sel = -1;
      const all = put.every(Boolean);
      lab.res?.set('ok', all ? D.success : fill(b === 0 ? D.okFossil : D.okRenew, { 카드: D.cards[i]! }));
      if (all) lab.demoing = false;
    }
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-what'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.55, 2.75), target: W(0, 0.42, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      p.body.appendChild(el('div', 'rn-sec', D.pick));
      const grid = el('div', 'rn-grid');
      cardB = D.cards.map((t, i) => btn(t, `card${i}`, () => (lab.user(), pick(i)), ''));
      grid.append(...cardB);
      p.body.appendChild(grid);
      hint = el('p', 'rn-tip');
      p.body.appendChild(hint);
      p.body.appendChild(el('div', 'rn-sec', D.drop));
      baskB = D.baskets.map((t, i) => btn(t, `bask${i}`, () => (lab.user(), drop(i))));
      addRow(p, ...baskB);
      count = el('p', 'rn-count');
      p.body.appendChild(count);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => paint(),
    reset: () => {
      put.fill(0);
      sel = bounce = -1;
      paint();
    },
    demo: () => {
      lab.after(0.8, () => pick(0));
      lab.after(1.8, () => drop(0));
      lab.after(3.4, () => pick(1));
      lab.after(4.4, () => drop(1));
      lab.after(6, () => (lab.demoing = false));
    },
    exit: () => {
      cardB = baskB = [];
      hint = count = null;
    }
  });
  tags.add(STATIONS['renew-what'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const h = homeOf(i);
    cur[i]!.set(h[0], h[1], h[2]);
    tilt[i] = h[3];
  }
  let moved = true;
  let heap = 1;
  let sunA = 0;
  const kk = [0, 0, 0];
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (bounce >= 0) {
        bt += d;
        if (bt > 0.9) bounce = -1;
      }
      if (lab.on || moved) {
        moved = false;
        for (let i = 0; i < N; i++) {
          let [x, y, z, r] = spot(i);
          if (i === bounce) {
            // 바구니 위까지 갔다가 튕겨 제자리로
            const h = homeOf(i);
            const u = clamp01(bt / 0.9);
            const go = u < 0.45 ? u / 0.45 : 1 - (u - 0.45) / 0.55;
            x = h[0] + (BX[bTo]! - h[0]) * go;
            z = h[2] + (BZ - h[2]) * go;
            y = h[1] + go * 0.42 + Math.sin(u * Math.PI) * 0.18;
            cur[i]!.set(x, y, z);
          }
          const p = cur[i]!;
          if (Math.abs(p.x - x) + Math.abs(p.y - y) + Math.abs(p.z - z) > 1e-3) moved = true;
          p.set(ease(p.x, x, d, 7), ease(p.y, y, d, 7), ease(p.z, z, d, 7));
          tilt[i] = ease(tilt[i]!, r, d, 7);
          o.position.copy(p);
          o.rotation.set(tilt[i]!, 0, 0);
          o.scale.setScalar(1);
          o.updateMatrix();
          cards.set(i, o.matrix);
        }
      }
      const f = lab.on ? placed(0).length : 0;
      heap = ease(heap, 1 - f * 0.24, d, 3);
      for (let i = 0; i < 14; i++) {
        const layer = i < 8 ? 0 : i < 12 ? 1 : 2;
        const a = i * 2.4;
        const q = [0.15, 0.09, 0.03][layer]!;
        const on = i < Math.round(14 * heap);
        o.position.set(-0.9 + Math.cos(a) * q, 0.08 + layer * 0.075, -0.5 + Math.sin(a) * q * 0.8);
        o.rotation.set(i, i * 1.7, 0);
        o.scale.setScalar(on ? 1 : 1e-4);
        o.updateMatrix();
        coal.setMatrixAt(i, o.matrix);
      }
      coal.instanceMatrix.needsUpdate = true;
      const left = lab.on && put[2] ? 0.45 : 1;
      tanks.scale.y = ease(tanks.scale.y, left, d, 4);
      gas.scale.setScalar(ease(gas.scale.x, lab.on && put[4] ? 0.55 : 1, d, 4));
      // 다시 얻는 쪽: 담긴 카드만큼 살아난다(살펴보지 않을 때는 늘 움직인다)
      const live = [put[1], put[3], put[5]];
      for (let i = 0; i < 3; i++) kk[i] = ease(kk[i]!, !lab.on || live[i] ? 1 : 0, d, 3);
      sunA = (sunA + d * 0.7 * kk[0]!) % (Math.PI * 2);
      const a = Math.PI - sunA;
      sun.position.set(0.24 + Math.cos(a) * 0.22, 0.1 + Math.sin(a) * 0.34, -0.55);
      sun.visible = Math.sin(a) > -0.15;
      mill.rotation.z -= d * 4 * kk[1]!;
      drops.update(d, kk[2]! > 0.05 ? 0.5 * kk[2]! : 0);
      void t;
    },
    dispose: () => lab.dispose()
  };
}
