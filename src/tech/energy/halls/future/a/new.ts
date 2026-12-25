// future-new 「신·재생 에너지 = 신에너지 + 재생 에너지」 — 카드 여덟 장을 신에너지 칸과 재생 에너지 칸에 나눈다(EV2-008·009).
// 왼쪽 뒤: 석탄 액화(액체가 차는 통)·석탄 가스화(가스가 오르는 통)·수소 통·연료 전지(등). 오른쪽 뒤: 해·바람개비·물·땅속 열. 카드를 담으면 그 모형이 살아난다.
// 실패: 칸이 틀리면 카드가 튕겨 나와 제자리로 가고 까닭을 말한다.
// 그리기 호출: 카드 1 + 액체 1 + 가스 점 1 + 수소 1 + 등 1 + 해 1 + 바람개비 1 + 물 점 1 + 김 점 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, ease, plinthFor, A_COLOR, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, LampSet, PROBES, type Pt, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, rodG, worldOf } from '../kit';
import { CardSet, cardFace } from '../power';
import { cardIcon } from '../icons';

const D = EXP.new;
const L = STATIONS['future-new'].labels;
const N = 8;
/** 카드마다 맞는 칸(0 신에너지 · 1 재생 에너지) */
const RIGHT = [0, 1, 0, 1, 0, 1, 0, 1];
const BX = [-0.63, 0.63];
const BZ = 0.06;
const BW = 1.1;
const LIFT = 0.14;
const BACK = 0.34;
/** 뒤쪽 모형 x: 액화·가스화·수소·연료 전지 / 해·바람·물·땅속 열 */
const MX = [-1.06, -0.78, -0.48, -0.19, 0.2, 0.52, 0.8, 1.08];
const MZ = -0.5;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 칸 둘(얕은 상자), 카드 받침대, 뒤쪽 단 ──
  const tray = (x: number): THREE.BufferGeometry[] => [boxG(BW, 0.02, 0.32, x, 0.03, BZ), boxG(BW, 0.12, 0.02, x, 0.08, BZ + 0.16), boxG(BW, 0.12, 0.02, x, 0.08, BZ - 0.16), boxG(0.02, 0.12, 0.32, x - BW / 2, 0.08, BZ), boxG(0.02, 0.12, 0.32, x + BW / 2, 0.08, BZ)];
  addStat(c, s, top + LIFT, tray(BX[0]!), c.P.get('nw:trayA', () => new THREE.MeshStandardMaterial({ color: A_COLOR, roughness: 0.6 })));
  addStat(c, s, top + LIFT, tray(BX[1]!), c.P.get('nw:trayB', () => new THREE.MeshStandardMaterial({ color: D_COLOR, roughness: 0.6 })));
  addStat(c, s, top, [boxG(2.4, 0.03, 0.16, 0, 0.015, 0.62), boxG(2.4, 0.05, 0.02, 0, 0.04, 0.68)], M.steelDark);
  addStat(c, s, top, [boxG(2.4, LIFT, 0.42, 0, LIFT / 2, BZ), boxG(2.4, BACK, 0.44, 0, BACK / 2, MZ)], M.white);
  const y0 = top + BACK;
  addStat(c, s, y0, [boxG(1.14, 0.02, 0.38, BX[0]!, 0.01, MZ)], M.stoneDark);
  addStat(c, s, y0, [boxG(1.14, 0.02, 0.38, BX[1]!, 0.01, MZ)], M.grass);
  // 신에너지 모형의 움직이지 않는 부분
  const can = (x: number, r: number, h: number): THREE.BufferGeometry => cylG(r, h, 'y', x, 0.02 + h / 2, MZ, 26);
  addStat(c, s, y0, [can(MX[0]!, 0.095, 0.3), can(MX[1]!, 0.095, 0.3)], M.glass);
  addStat(c, s, y0, [cylG(0.1, 0.02, 'y', MX[0]!, 0.33, MZ, 26), cylG(0.1, 0.02, 'y', MX[1]!, 0.33, MZ, 26), cylG(0.022, 0.12, 'y', MX[1]!, 0.39, MZ, 12), ...[-1, 1].map((k) => boxG(0.02, 0.08, 0.02, MX[2]! + k * 0.07, 0.06, MZ)), cylG(0.035, 0.03, 'y', MX[3]!, 0.3, MZ, 16)], M.steel);
  addStat(c, s, y0, [[-0.03, 0], [0.035, 0.02], [0, -0.035]].flatMap(([dx, dz]) => [MX[0]!, MX[1]!].map((x) => new THREE.IcosahedronGeometry(0.035, 0).translate(x + dx!, 0.055, MZ + dz!))), M.coal);
  addStat(c, s, y0, [boxG(0.05, 0.24, 0.18, MX[3]! - 0.06, 0.14, MZ)], M.h2);
  addStat(c, s, y0, [boxG(0.04, 0.24, 0.18, MX[3]!, 0.14, MZ)], M.white);
  addStat(c, s, y0, [boxG(0.05, 0.24, 0.18, MX[3]! + 0.06, 0.14, MZ)], M.o2);
  // 재생 에너지 모형
  addStat(c, s, y0, [rodG([MX[5]!, 0.02, MZ - 0.05], [MX[5]!, 0.46, MZ - 0.05], 0.011, 8)], M.steelDark);
  addStat(c, s, y0, [cylG(0.12, 0.05, 'y', MX[6]!, 0.045, MZ, 26), cylG(0.03, 0.24, 'y', MX[6]!, 0.14, MZ, 14), cylG(0.055, 0.02, 'y', MX[6]!, 0.26, MZ, 20)], M.stone);
  addStat(c, s, y0, [cylG(0.105, 0.01, 'y', MX[6]!, 0.072, MZ, 26)], M.water);
  addStat(c, s, y0, [cylG(0.03, 0.2, 'y', MX[7]!, 0.12, MZ, 14)], M.steel);
  addStat(c, s, y0, [boxG(0.2, 0.05, 0.3, MX[7]!, 0.03, MZ)], M.heat);
  const hill = new THREE.SphereGeometry(0.15, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  hill.scale(1, 0.5, 0.8);
  hill.translate(MX[4]!, 0.02, MZ + 0.06);
  addStat(c, s, y0, [hill], M.grass);

  // ── 움직이는 것 ──
  const cards = new CardSet(N, 0.235, 0.29, (q, i, w, h) => cardFace(q, w, h, D.cards[i]!, '#33475e', (a, x, y, r) => cardIcon(a, D.cards[i]!, x, y, r)));
  const liquid = new THREE.Mesh(cylG(0.088, 0.26, 'y', 0, 0.13, 0, 26), c.P.get('nw:oil', () => new THREE.MeshStandardMaterial({ color: 0xc98a2e, roughness: 0.25, transparent: true, opacity: 0.85 })));
  liquid.position.set(MX[0]!, 0.03, MZ);
  const gas = new FlowDots([[MX[1]!, 0.08, MZ], [MX[1]! + 0.03, 0.2, MZ + 0.02], [MX[1]!, 0.34, MZ], [MX[1]!, 0.56, MZ]], 9, 0.02, c.P.get('nw:syngas', () => new THREE.MeshStandardMaterial({ color: 0xf0c36a, emissive: 0xf0c36a, emissiveIntensity: 0.35 })));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 26, 18), M.h2);
  ball.position.set(MX[2]!, 0.2, MZ);
  const lamp = new LampSet([[MX[3]!, 0.36, MZ]], new THREE.SphereGeometry(0.045, 18, 12), 0x55524c, 0xffc21a);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.065, 20, 14), c.P.get('nw:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const vane: THREE.BufferGeometry[] = [cylG(0.02, 0.05, 'z', 0, 0, 0.02, 14)];
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.13, 0);
    sh.lineTo(0.13, 0.065);
    sh.closePath();
    const b = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false });
    b.rotateZ((i * Math.PI) / 2);
    vane.push(b);
  }
  const mill = new THREE.Mesh(mergeGeos(vane), M.wind);
  mill.position.set(MX[5]!, 0.46, MZ - 0.02);
  const drops = new FlowDots([[MX[6]!, 0.27, MZ], [MX[6]!, 0.38, MZ + 0.02], [MX[6]! + 0.05, 0.4, MZ + 0.05], [MX[6]! + 0.08, 0.08, MZ + 0.08]] as Pt[], 10, 0.014, M.drop);
  const steam = new FlowDots([[MX[7]!, 0.06, MZ], [MX[7]!, 0.24, MZ], [MX[7]! + 0.03, 0.42, MZ], [MX[7]!, 0.56, MZ]], 9, 0.02, c.P.get('nw:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 })));
  g.add(cards.mesh);
  localGroup(c, s, y0).add(liquid, gas.mesh, ball, lamp.mesh, sun, mill, drops.mesh, steam.mesh);

  const tg = (t: string, x: number, y: number, z: number, col: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.a!, BX[0]!, LIFT + 0.085, BZ + 0.18, A_COLOR);
  tg(L.b!, BX[1]!, LIFT + 0.085, BZ + 0.18, D_COLOR);
  [L.liquid!, L.gas!, L.h2!, L.fc!, L.sun!, L.wind!, L.water!, L.geo!].forEach((t, i) => tg(t, MX[i]!, BACK + [0.44, 0.65, 0.42, 0.53, 0.62, 0.68, 0.5, 0.62][i]!, MZ, i < 4 ? A_COLOR : D_COLOR));

  // ── 상태 ──
  const put: number[] = Array(N).fill(0);
  let sel = -1;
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
  const spot = (i: number): [number, number, number, number] => {
    if (!put[i]) {
      const h = homeOf(i);
      return sel === i ? [h[0], h[1] + 0.12, h[2], h[3]] : h;
    }
    const b = RIGHT[i]!;
    const all = RIGHT.map((r, k) => (r === b ? k : -1)).filter((k) => k >= 0);
    const k = all.indexOf(i);
    const w = BW - 0.26;
    return [BX[b]! - w / 2 + (k / (all.length - 1)) * w, LIFT + 0.255, BZ, -0.12];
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
    baskB.forEach((b) => b.classList.toggle('nw-blink', lab.easy && sel >= 0));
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
    sel = -1;
    if (RIGHT[i] !== b) {
      bounce = i;
      bt = 0;
      bTo = b;
      lab.res?.set('bad', fill(RIGHT[i] === 0 ? D.badNew : D.badRe, { 카드: D.cards[i]! }));
    } else {
      put[i] = 1;
      const all = put.every(Boolean);
      lab.res?.set('ok', all ? D.success : fill(b === 0 ? D.okNew : D.okRe, { 카드: D.cards[i]! }));
    }
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-new'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.55, 2.75), target: W(0, 0.42, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      p.body.appendChild(el('div', 'nw-sec', D.pick));
      const grid = el('div', 'nw-grid');
      cardB = D.cards.map((t, i) => btn(t, `card${i}`, () => (lab.user(), pick(i)), ''));
      grid.append(...cardB);
      p.body.appendChild(grid);
      hint = el('p', 'nw-tip');
      p.body.appendChild(hint);
      p.body.appendChild(el('div', 'nw-sec', D.drop));
      baskB = D.baskets.map((t, i) => btn(t, `bask${i}`, () => (lab.user(), drop(i))));
      addRow(p, ...baskB);
      count = el('p', 'nw-count');
      p.body.appendChild(count);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      put.fill(0);
      sel = bounce = -1;
      paint();
    },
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
  tags.add(STATIONS['future-new'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  /** 카드 번호 → 그 모형이 살아 있나(살펴보지 않을 때는 늘 움직인다) */
  const alive = (i: number): boolean => !lab.on || !!put[i];
  PROBES.list.push({ name: 'new-fc', live: () => alive(6), lamps: () => lamp.lit(0) }, { name: 'new-gas', live: () => alive(4), dots: [gas] }, { name: 'new-water', live: () => alive(5), dots: [drops] }, { name: 'new-steam', live: () => alive(7), dots: [steam] });

  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const h = homeOf(i);
    cur[i]!.set(h[0], h[1], h[2]);
    tilt[i] = h[3];
  }
  let moved = true;
  let liq = 1;
  let hk = 1;
  let sk = 1;
  let mk = 1;
  let sunA = 0;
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
          const [x, y, z, r] = spot(i);
          const p = cur[i]!;
          if (i === bounce) {
            // 칸 위까지 갔다가 튕겨 제자리로
            const h = homeOf(i);
            const u = clamp01(bt / 0.9);
            const go = u < 0.45 ? u / 0.45 : 1 - (u - 0.45) / 0.55;
            p.set(h[0] + (BX[bTo]! - h[0]) * go, h[1] + go * 0.42 + Math.sin(u * Math.PI) * 0.18, h[2] + (BZ - h[2]) * go);
            moved = true;
          } else {
            if (Math.abs(p.x - x) + Math.abs(p.y - y) + Math.abs(p.z - z) > 1e-3) moved = true;
            p.set(ease(p.x, x, d, 7), ease(p.y, y, d, 7), ease(p.z, z, d, 7));
          }
          tilt[i] = ease(tilt[i]!, r, d, 7);
          o.position.copy(p);
          o.rotation.set(tilt[i]!, 0, 0);
          o.updateMatrix();
          cards.set(i, o.matrix);
        }
      }
      liq = ease(liq, alive(0) ? 1 : 0.12, d, 2);
      liquid.scale.y = liq;
      gas.update(d, alive(4) ? 0.18 : 0);
      hk = ease(hk, alive(2) ? 1 : 0.35, d, 3);
      ball.scale.setScalar(hk);
      lamp.set(0, alive(6) ? 1 : 0);
      sk = ease(sk, alive(1) ? 1 : 0, d, 3);
      sunA = (sunA + d * 0.7 * sk) % (Math.PI * 2);
      const a = Math.PI - sunA;
      sun.position.set(MX[4]! + Math.cos(a) * 0.15, 0.1 + Math.sin(a) * 0.36, MZ - 0.06);
      sun.visible = Math.sin(a) > -0.15;
      mk = ease(mk, alive(3) ? 1 : 0, d, 3);
      mill.rotation.z -= d * 4 * mk;
      drops.update(d, alive(5) ? 0.4 : 0);
      steam.update(d, alive(7) ? 0.18 : 0);
      void t;
    },
    dispose: () => lab.dispose()
  };
}
