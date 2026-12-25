// grow-woo 「씨앗 봉투 채우기」 — 배추 두 포기(또는 무 두 포기) 사이에서 꽃가루를 옮겨 씨를 맺게 하고, 자란 자손 넷 가운데 바라는 것(잎 많음 · 튼튼함)을 골라 씨앗 봉투를 채운다.
// 배추와 무를 서로 교배하지 않는다: 「다른 채소」의 꽃가루를 고르면 이 체험에서는 씨가 맺히지 않는다(BV2-043 — 교배는 가까운 생물끼리).
// 성질은 눈으로도 보인다: 잎 수(9장/4장)와 줄기 색(진한 초록 = 튼튼함 / 연한 색 = 약함).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, lerp, photoStand, plinthFor, rng, C_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, SMALL, addPaint, addRow, boxG, cylG, localGroup, paint, paintAll, pickSeg, rodG, worldOf } from '../kit';
import { boltG, kidG, potG } from '../plants';

const D = EXP.woo;
const L = STATIONS['grow-woo'].labels;
const PX = [-1.02, -0.5];
const PZ = 0.12;
const POT = 0.14;
/** 성질 번호: 0 많음·튼튼 / 1 많음·약함 / 2 적음·튼튼 / 3 적음·약함 */
const MANY = [true, true, false, false];
const STRONG = [true, false, true, false];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 부모 두 포기(채소마다 한 벌) ──
  const parent = (crop: number, kind: number): THREE.BufferGeometry => {
    const list: THREE.BufferGeometry[] = [];
    const k = kidG(MANY[kind]!, STRONG[kind]!, crop === 0);
    k.scale(1.45, 1.45, 1.45);
    k.translate(0, crop ? 0.05 : 0, 0);
    list.push(k);
    if (crop) list.push(paint(0xf3f1e6, cylG(0.05, 0.07, 'y', 0, 0.035, 0, 18, 0.045)));
    list.push(boltG(0.52, crop ? 0xf0e6f4 : 0xffd83a, STRONG[kind] ? 0x3f7a34 : 0xa9bf6c));
    return paintAll(list);
  };
  const crops = [0, 1].map((crop) => {
    const q = new THREE.Group();
    [1, 2].forEach((kind, i) => {
      const m = new THREE.Mesh(parent(crop, kind), M.vc);
      m.position.set(PX[i]!, POT, PZ);
      q.add(m);
    });
    g.add(q);
    return q;
  });
  addPaint(
    s,
    top,
    ...PX.map((x) => potG(0.16, POT).translate(x, 0, PZ)),
    // 붓을 꽂아 두는 컵
    paint(0xe8e2d2, cylG(0.045, 0.1, 'y', -0.36, 0.05, 0.6, 18, 0.038)),
    // 자손 상자
    paint(0x9a6a3c, boxG(1.0, 0.09, 0.3, 0.32, 0.045, 0.42)),
    paint(0x5e4630, boxG(0.94, 0.01, 0.24, 0.32, 0.093, 0.42)),
    // 씨앗 창고(칸 둘인 나무 선반)
    paint(0x8a5c36, boxG(0.5, 0.03, 0.26, 1.0, 0.015, -0.2), boxG(0.5, 0.03, 0.26, 1.0, 0.29, -0.2), boxG(0.5, 0.03, 0.26, 1.0, 0.56, -0.2), boxG(0.03, 0.56, 0.26, 0.76, 0.28, -0.2), boxG(0.03, 0.56, 0.26, 1.24, 0.28, -0.2), boxG(0.5, 0.56, 0.02, 1.0, 0.28, -0.33))
  );
  // 유리 온실 틀(부모 포기를 덮는다)
  const bars: THREE.BufferGeometry[] = [];
  const [gx0, gx1, gz0, gz1, gy, gr] = [-1.26, -0.26, -0.18, 0.42, 0.8, 1.0];
  for (const x of [gx0, (gx0 + gx1) / 2, gx1]) {
    for (const z of [gz0, gz1]) bars.push(rodG([x, 0, z], [x, gy, z], 0.012, 6));
    bars.push(rodG([x, gy, gz0], [x, gr, (gz0 + gz1) / 2], 0.012, 6), rodG([x, gr, (gz0 + gz1) / 2], [x, gy, gz1], 0.012, 6));
  }
  for (const [y, z] of [[gy, gz0], [gy, gz1], [gr, (gz0 + gz1) / 2]] as const) bars.push(rodG([gx0, y, z], [gx1, y, z], 0.012, 6));
  addPaint(s, top, paint(0xf2efe6, ...bars));

  // ── 붓과 꽃가루 ──
  const brush = new THREE.Mesh(paintAll([paint(0x8a5c36, rodG([0, 0, 0], [0.14, 0.24, 0.1], 0.009, 8)), paint(0xffd23e, new THREE.SphereGeometry(0.022, 10, 8))]), M.vc);
  g.add(brush);
  const flowerY = POT + 0.53;
  const pollen = new FlowDots([[PX[1]!, flowerY, PZ], [PX[0]!, flowerY, PZ]], 8, 0.011, M.pollen);
  g.add(pollen.mesh);

  // ── 자손 넷 ──
  const kidGeo = [0, 1].map((crop) => [0, 1, 2, 3].map((k) => kidG(MANY[k]!, STRONG[k]!, crop === 0)));
  const KX = (i: number): number => -0.04 + i * 0.24;
  const kids = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(kidGeo[0]![i]!, M.vc);
    m.position.set(KX(i), 0.095, 0.42);
    g.add(m);
    return m;
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.011, 8, 28).rotateX(Math.PI / 2), M.okGreen);
  g.add(ring);
  // ── 봉투(채소마다 셋씩 한 줄) ──
  const packGeo = (crop: number): THREE.BufferGeometry =>
    paintAll([0, 1, 2].flatMap((i) => [paint(0xf4e6c4, boxG(0.115, 0.17, 0.03, (i - 1) * 0.145, 0.085, 0)), paint(crop ? 0xffffff : 0x7fae4e, new THREE.SphereGeometry(0.032, 12, 8).scale(1, crop ? 1.3 : 1, 0.35).translate((i - 1) * 0.145, 0.08, 0.017)), paint(0xc4608a, boxG(0.115, 0.022, 0.032, (i - 1) * 0.145, 0.158, 0))]));
  const packs = [0, 1].map((crop) => {
    const m = new THREE.Mesh(packGeo(crop), M.vc);
    g.add(m);
    return m;
  });

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: C_COLOR });
  tg(L.house!, -0.76, 0.06, 0.6);
  tg(L.tray!, 0.32, 0.045, 0.6);
  tg(L.store!, 1.0, 0.68, -0.18);
  photoStand(c, s, top, { lx: 0.3, lz: -0.55, y: 0.86, width: 0.56, index: 0 });

  // ── 상태 ──
  let crop = 0;
  let from = 0;
  let stage: 'none' | 'cross' | 'kids' = 'none';
  let order = [0, 1, 2, 3];
  let bags = [0, 0];
  let q = 0; // 옮기는 때(초)
  let same = false;
  let grow = 0;
  let sel = -1;
  let r = rng(5);
  const bk = [0, 0];
  let segC: Seg | null = null;
  let segF: Seg | null = null;
  let kidB: HTMLButtonElement[] = [];
  let state: HTMLElement | null = null;

  const paintUi = (): void => {
    segC?.set(crop);
    segF?.set(from);
    kidB.forEach((b, i) => {
      const n = fill(D.kidN, { 수: i + 1 });
      b.textContent = lab.easy && stage === 'kids' ? `${n} · ${D.kinds[order[i]!]}` : n;
      b.disabled = stage !== 'kids';
      b.style.opacity = stage === 'kids' ? '' : '0.45';
      b.classList.toggle('sel', sel === i);
    });
    if (state) state.textContent = `${D.bags}: ${fill(D.bagV, { 가: bags[0]!, 나: bags[1]! })}`;
  };
  const clearKids = (): void => {
    stage = 'none';
    grow = 0;
    sel = -1;
    q = 0;
    same = false;
  };
  const touch = (): void => {
    lab.user();
    lab.res?.set('', '');
  };
  const cross = (): void => {
    if (stage === 'cross') return;
    clearKids();
    paintUi();
    if (from === 2) return void lab.res?.set('bad', D.badOther);
    same = from === 0;
    stage = 'cross';
    lab.res?.set('info', from === 0 ? '' : D.crossing);
    lab.after(1.7, () => {
      if (same) {
        clearKids();
        lab.res?.set('bad', D.badSame);
        paintUi();
        return;
      }
      order = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      kids.forEach((m, i) => (m.geometry = kidGeo[crop]![order[i]!]!));
      stage = 'kids';
      paintUi();
    });
    if (!same) lab.after(3.6, () => lab.res?.set('info', D.crossed));
  };
  const pick = (i: number): void => {
    if (stage !== 'kids') return void lab.res?.set('info', D.first);
    sel = i;
    const k = order[i]!;
    if (k !== 0) {
      lab.res?.set('bad', D.badKid[k]!);
      return paintUi();
    }
    bags[crop] = 1;
    const demo = lab.demoing;
    if (bags[0] && bags[1]) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set(demo ? 'info' : 'ok', fill(D.bagged, { 채소: D.crops[crop]!, 다음: D.crops[1 - crop]! }));
    paintUi();
  };
  const start = (): void => {
    r = rng(lab?.easy === false ? 31 : 5);
    crop = from = 0;
    bags = [0, 0];
    clearKids();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-woo'],
    exp: D,
    notes: ['exp', 'simple'],
    view: { pos: W(-0.25, 1.5, 2.7), target: W(-0.02, 0.45, 0.05) },
    bubbleY: top + 1.6,
    controls: (p) => {
      p.body.appendChild(el('p', 'gw-tip', D.guide));
      segC = pickSeg(p, D.crop, D.crops, 'crop', (i) => {
        touch();
        lab.clear();
        crop = i;
        clearKids();
        paintUi();
      });
      segF = pickSeg(p, D.from, D.froms, 'from', (i) => {
        touch();
        from = i;
      });
      addRow(p, btn(D.go, 'go', () => (touch(), cross()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(el('div', 'gw-sec', D.kid));
      const box = p.body.appendChild(el('div', 'gw-pick'));
      kidB = [0, 1, 2, 3].map((i) => btn('', `kid${i}`, () => (lab.user(), pick(i)), ''));
      kidB.forEach((b) => (b.style.flexBasis = '46%'));
      box.append(...kidB);
      state = p.body.appendChild(el('p', 'gw-state'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      lab.clear();
      start();
      paintUi();
    },
    reset: () => {
      start();
      paintUi();
    },
    demo: () => {
      for (const k of [0, 1]) {
        const t0 = k * 8.2;
        lab.after(t0 + 0.8, () => {
          crop = k;
          from = 1;
          clearKids();
          paintUi();
        });
        lab.after(t0 + 1.8, cross);
        lab.after(t0 + 6.4, () => pick(order.indexOf(0)));
      }
    },
    exit: () => {
      segC = segF = null;
      kidB = [];
      state = null;
    }
  });
  tags.add(STATIONS['grow-woo'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  const A: Pt = [PX[0]!, flowerY + 0.02, PZ + 0.02];
  const B: Pt = [PX[1]!, flowerY + 0.02, PZ + 0.02];
  const REST: Pt = [-0.375, 0.07, 0.59];
  const pos = new THREE.Vector3(...REST);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      crops[0]!.visible = crop === 0;
      crops[1]!.visible = crop === 1;
      let to: Pt = REST;
      if (stage === 'cross') {
        q += d;
        const k = clamp01((q - 0.7) / 0.7);
        const a = same ? A : B;
        to = q < 0.7 ? a : [lerp(a[0], A[0], k), a[1] + Math.sin(k * Math.PI) * 0.12, a[2]];
      }
      pos.x = ease(pos.x, to[0], d, 9);
      pos.y = ease(pos.y, to[1], d, 9);
      pos.z = ease(pos.z, to[2], d, 9);
      brush.position.copy(pos);
      pollen.update(d, stage === 'cross' && !same && q > 0.6 ? 0.7 : 0);
      grow = ease(grow, stage === 'kids' ? 1 : 0, d, stage === 'kids' ? 1.8 : 9);
      kids.forEach((m, i) => {
        // 체험 밖에서는 다 자란 자손을 보여 준다
        const k = lab.on ? grow : 1;
        m.visible = k > 0.02;
        m.scale.setScalar(Math.max(1e-3, k * 1.15));
        m.rotation.y = Math.sin(t * 0.7 + i) * 0.1;
      });
      ring.visible = lab.on && stage === 'kids' && sel >= 0 && order[sel] === 0;
      if (ring.visible) ring.position.set(KX(sel), 0.11, 0.42);
      packs.forEach((m, i) => {
        bk[i] = ease(bk[i]!, !lab.on || bags[i] ? 1 : 0, d, 4);
        m.visible = bk[i]! > 0.02;
        m.position.set(1.0, (i ? 0.035 : 0.305) + (1 - bk[i]!) * 0.05, -0.12 + (1 - bk[i]!) * 0.4);
      });
    },
    dispose: () => lab.dispose()
  };
}
