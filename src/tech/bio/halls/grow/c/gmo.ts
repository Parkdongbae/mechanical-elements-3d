// grow-gmo 「두 갈래 견주기」 — 왼쪽 밭: 짝지어 고르기(세대마다 함께 옮겨 온 다른 성질이 조금씩 준다). 오른쪽 밭: 바라는 유전자 조각을 직접 넣고 두 가지를 살핀다.
// 밭 앞의 색 막대 열두 칸은 작물이 가진 성질을 나타낸 그림이다(초록 = 원래, 금빛 = 바라는 성질, 보라 = 함께 옮겨 온 다른 성질). 칸 수·세대 수는 체험용이다.
// 점수·우열 없음: 좋은 점 두 줄과 걱정되는 점 두 줄(K-04)을 같은 크기로 늘 나란히 보인다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, photoStand, plinthFor, C_COLOR, OK_GREEN } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, Lab, LampSet, SMALL, addPaint, addRow, boxG, localGroup, paint, worldOf } from '../kit';
import { furrowG, kidG } from '../plants';

const D = EXP.gmo;
const L = STATIONS['grow-gmo'].labels;
const CELLS = 12;
const WANT = 5;
/** 세대마다 남은 다른 성질의 칸(왼쪽) */
const EXTRA = [0, 6, 4, 3, 2, 1, 0];
/** 보라 칸이 줄어드는 차례(앞에서부터 남는다 — 바라는 칸 바로 옆이 끝까지 남는다) */
const LINK = [6, 4, 7, 3, 8, 2];
const BASE = 0x7fae4e;
const GOLD = 0xffc629;
const PURPLE = 0x8a5ab8;
const FX = [-0.68, 0.68];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  addPaint(s, top, ...FX.map((x) => furrowG(1.14, 0.5, 1, 0.07).translate(x, 0, -0.08)), paint(0x6a4526, ...FX.map((x) => boxG(1.14, 0.05, 0.2, x, 0.025, 0.42))), paint(0xf2efe6, boxG(0.012, 0.3, 1.2, 0, 0.15, 0.02)));

  // ── 작물: 바라는 성질이 없으면 연한 줄기, 있으면 진한 줄기 ──
  const geo = [kidG(true, false, false), kidG(true, true, false)];
  const crops = FX.flatMap((x, side) =>
    [-0.38, 0, 0.38].map((dx, i) => {
      const m = new THREE.Mesh(geo[0]!, M.vc);
      m.position.set(x + dx, 0.095, -0.08);
      m.rotation.y = i * 1.9 + side;
      g.add(m);
      return m;
    })
  );
  // ── 색 막대 ──
  const strip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.078, 0.05, 0.13), M.inst, CELLS * 2);
  strip.frustumCulled = false;
  const O = new THREE.Object3D();
  const cx = (side: number, i: number): number => FX[side]! + (i - (CELLS - 1) / 2) * 0.09;
  for (let k = 0; k < CELLS * 2; k++) {
    O.position.set(cx(k < CELLS ? 0 : 1, k % CELLS), 0.075, 0.42);
    O.updateMatrix();
    strip.setMatrixAt(k, O.matrix);
  }
  g.add(strip);
  const piece = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.135), M.pollen);
  g.add(piece);
  // 살펴보기 상자의 등 둘
  addPaint(s, top, paint(0x4a4f55, boxG(0.34, 0.16, 0.12, 0.98, 0.6, -0.52), boxG(0.04, 0.52, 0.04, 0.98, 0.26, -0.54), boxG(0.24, 0.02, 0.16, 0.98, 0.01, -0.54)));
  const lamps = new LampSet([[0.9, 0.6, -0.455], [1.06, 0.6, -0.455]] as Pt[], new THREE.SphereGeometry(0.04, 16, 12), 0x55524c, OK_GREEN);
  g.add(lamps.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: C_COLOR });
  tg(L.left!, FX[0]!, 0.06, 0.6);
  tg(L.right!, FX[1]!, 0.06, 0.6);
  tg(L.check!, 0.98, 0.76, -0.48);
  photoStand(c, s, top, { lx: -0.72, lz: -0.6, y: 0.8, width: 0.6, index: 0 });
  photoStand(c, s, top, { lx: 0.2, lz: -0.6, y: 0.8, width: 0.56, index: 1 });

  // ── 상태 ──
  let gen = 0;
  let ins = false;
  let chk = [false, false];
  let pk = 0;
  let grow = 1;
  let passed = false;
  let sorted: number[] = [];
  let ui: { gen: HTMLElement; lgo: HTMLButtonElement; ins: HTMLButtonElement; chk: HTMLButtonElement[]; tip: HTMLElement; sort: HTMLElement } | null = null;

  const col = new THREE.Color();
  const paintStrip = (): void => {
    const purple = new Set(LINK.slice(0, EXTRA[gen]));
    for (let i = 0; i < CELLS; i++) {
      strip.setColorAt(i, col.set(gen && i === WANT ? GOLD : purple.has(i) ? PURPLE : BASE));
      strip.setColorAt(CELLS + i, col.set(ins && pk > 0.98 && i === WANT ? GOLD : BASE));
    }
    strip.instanceColor!.needsUpdate = true;
  };
  const sync = (): void => {
    paintStrip();
    crops.forEach((m, i) => (m.geometry = geo[(i < 3 ? gen > 0 : ins) ? 1 : 0]!));
    if (!ui) return;
    ui.gen.textContent = `${fill(D.boardL, { 수: gen })} · ${D.extra} ${fill(D.genV, { 수: EXTRA[gen]! })}`;
    ui.lgo.disabled = gen >= 6;
    ui.ins.disabled = ins;
    ui.ins.textContent = ins ? fill(D.done, { 일: D.ins }) : D.ins;
    ui.chk.forEach((b, i) => {
      b.disabled = chk[i]!;
      b.textContent = chk[i] ? fill(D.done, { 일: D.chk[i]! }) : D.chk[i]!;
    });
    const left = chk.filter((v) => !v).length;
    const l = !gen || EXTRA[gen] ? (gen ? fill(D.tipL, { 수: EXTRA[gen]! }) : D.badL0) : '';
    const rr = !ins ? D.tipR[0]! : left ? fill(D.tipR[1]!, { 수: left }) : '';
    ui.tip.textContent = lab.easy ? [l, rr].filter(Boolean).join(' ') || D.tipDone : '';
    ui.sort.style.display = !lab.easy && passed ? '' : 'none';
  };
  const breed = (): void => {
    if (gen >= 6) return;
    gen++;
    grow = 0;
    sync();
  };
  const insert = (): void => {
    if (ins) return;
    ins = true;
    pk = 0;
    grow = 0;
    sync();
  };
  const judge = (): void => {
    lab.demoing = false;
    if (!gen) return lab.res?.set('bad', D.badL0);
    if (EXTRA[gen]) return lab.res?.set('bad', fill(D.badL, { 수: EXTRA[gen]! }));
    if (!ins) return lab.res?.set('bad', D.badR0);
    if (!chk.every(Boolean)) return lab.res?.set('bad', D.badR);
    passed = true;
    lab.res?.set('ok', fill(D.success, { 가: gen }));
    sync();
  };
  const start = (): void => {
    gen = 0;
    ins = false;
    chk = [false, false];
    pk = 0;
    grow = 1;
    passed = false;
    sorted = [];
    ui?.sort.querySelectorAll('button').forEach((b) => b.classList.remove('good', 'bad'));
    sync();
  };
  const touch = (): void => {
    lab.user();
    lab.res?.set('', '');
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-gmo'],
    exp: D,
    notes: ['exp', 'simple'],
    view: { pos: W(0, 1.6, 2.75), target: W(0, 0.4, 0.05) },
    bubbleY: top + 1.6,
    controls: (p) => {
      // 색 막대 읽는 법
      const key = p.body.appendChild(el('p', 'mk-exp-note'));
      for (const [hex, t] of [['#7fae4e', D.base], ['#ffc629', D.want], ['#8a5ab8', D.extra]] as const) {
        const i = el('i');
        i.style.cssText = `display:inline-block;width:12px;height:12px;border-radius:3px;background:${hex};margin:0 5px 0 0;vertical-align:-1px`;
        const sp = el('span', '', t);
        sp.style.marginRight = '12px';
        key.append(i, sp);
      }
      const tip = p.body.appendChild(el('p', 'gw-tip'));
      p.body.appendChild(el('div', 'gw-sec', D.left));
      const genEl = p.body.appendChild(el('p', 'gw-state'));
      const lgo = btn(D.lgo, 'breed', () => (touch(), breed()));
      addRow(p, lgo);
      p.body.appendChild(el('div', 'gw-sec', D.right));
      const insB = btn(D.ins, 'ins', () => (touch(), insert()));
      addRow(p, insB);
      const chkB = D.chk.map((t, i) =>
        btn(t, `chk${i}`, () => {
          touch();
          if (!ins) return void lab.res?.set('bad', D.badR0);
          chk[i] = true;
          sync();
        })
      );
      addRow(p, ...chkB);
      addRow(p, btn(D.go, 'go', () => (touch(), judge()), 'mk-btn mk-btn-primary'));
      const sort = el('div', 'gw-why');
      ui = { gen: genEl, lgo, ins: insB, chk: chkB, tip, sort };
    },
    below: (p) => {
      // 보통: 네 문장 나누기
      const sort = ui!.sort;
      sort.appendChild(el('div', 'gw-sec', D.sort));
      const right = [0, 1, 0, 1];
      D.sorts.forEach((t, i) => {
        sort.appendChild(el('p', '', t));
        const row = el('div', 'gw-row');
        const bs = D.sides.map((name, k) =>
          btn(name, `sort${i}${k}`, () => {
            lab.user();
            bs.forEach((b) => b.classList.remove('good', 'bad'));
            bs[k]!.classList.add(k === right[i] ? 'good' : 'bad');
            sorted = sorted.filter((q) => q !== i);
            if (k !== right[i]) return void lab.res?.set('bad', D.sortBad[i]!);
            sorted.push(i);
            if (sorted.length === 4) lab.res?.set('ok', D.sortOk);
            else lab.res?.set('', '');
          }, '')
        );
        bs.forEach((b) => (b.style.cssText = 'flex:1 1 40%;text-align:center'));
        row.append(...bs);
        sort.appendChild(row);
      });
      p.body.appendChild(sort);
      // 좋은 점과 걱정되는 점(같은 크기)
      const two = el('div');
      two.dataset.k = 'two';
      two.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0';
      for (const [t, rows] of [[D.good, D.goods], [D.care, D.cares]] as const) {
        const b = el('div');
        b.style.cssText = 'border:1px solid rgba(140,150,162,.65);border-radius:10px;padding:8px 10px;background:rgba(125,136,148,.12);font-size:13.5px;line-height:1.5';
        b.appendChild(el('b', '', t));
        for (const x of rows) {
          const q = el('p', '', x);
          q.style.margin = '5px 0 0';
          b.appendChild(q);
        }
        two.appendChild(b);
      }
      p.body.appendChild(two);
      const ask = el('p', 'gw-tip');
      ask.append(el('b', '', `${D.ask} · `), D.q);
      p.body.appendChild(ask);
    },
    level: () => {
      lab.clear();
      start();
    },
    reset: start,
    demo: () => {
      for (let i = 0; i < 6; i++) lab.after(0.8 + i * 0.8, breed);
      lab.after(6.0, insert);
      lab.after(7.6, () => ((chk[0] = true), sync()));
      lab.after(8.4, () => ((chk[1] = true), sync()));
      lab.after(9.6, judge);
    },
    exit: () => (ui = null)
  });
  start();
  tags.add(STATIONS['grow-gmo'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      grow = ease(grow, 1, d, 2.5);
      // 조각이 위에서 내려와 칸에 들어간다
      if (ins && pk < 1) {
        pk = Math.min(1, pk + d * 0.9);
        if (pk === 1) paintStrip();
      }
      piece.visible = lab.on && !(ins && pk === 1);
      piece.position.set(cx(1, WANT), 0.075 + (1 - clamp01(pk * 1.2)) * 0.32 + (ins ? 0 : Math.sin(t * 2) * 0.012), 0.42);
      crops.forEach((m, i) => {
        const side = i < 3 ? 0 : 1;
        m.scale.setScalar(1.75 * (side === 0 ? 0.55 + 0.45 * grow : 1));
        m.rotation.z = Math.sin(t * 1.2 + i) * 0.03;
      });
      chk.forEach((v, i) => lamps.set(i, v ? 1 : 0));
    },
    dispose: () => lab.dispose()
  };
}
