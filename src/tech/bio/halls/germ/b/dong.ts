// germ-donguibogam — 일 카드(완성 · 찍어 냄 · 세계 기록 유산)와 해를 잇는다. 맞게 이으면 연도 띠에 불이 켜지고 책 상자 앞에 그 일이 나타난다.
// 책 속의 처방·효능은 다루지 않는다. 글자처럼 보이는 줄무늬만 그린다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, ease, photoStand, plinthFor, txt, B_COLOR } from '../common';
import { EXP, RULE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { Lab, Match, SMALL, addPaint, boxG, cylG, localGroup, mesh, paint, worldOf } from '../kit';

const D = EXP.dong;
const L = STATIONS['germ-donguibogam'].labels;
const XS = [-0.62, 0.12, 0.8];
/** 물건 받침 높이(앞의 연도 띠에 가리지 않게) */
const STAND = 0.17;

/** 실로 묶은 옛 책 한 권(가운데 바닥 원점) */
function bookG(x: number, y: number, z: number, cover = 0xc9a45c): THREE.BufferGeometry[] {
  return [paint(cover, boxG(0.27, 0.006, 0.36, x, y + 0.033, z), boxG(0.27, 0.006, 0.36, x, y + 0.003, z)), paint(0xf6efdc, boxG(0.262, 0.024, 0.352, x, y + 0.018, z)), paint(0x8a3a2a, ...[-0.13, -0.045, 0.045, 0.13].map((q) => boxG(0.03, 0.002, 0.005, x - 0.12, y + 0.037, z + q)), boxG(0.003, 0.002, 0.34, x - 0.106, y + 0.037, z))];
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 책 상자(앞이 열린 나무 상자에 책이 누워 있다) ──
  const books: THREE.BufferGeometry[] = [];
  for (const [x, n] of [[-0.86, 7], [-0.5, 7]] as const) for (let i = 0; i < n; i++) books.push(...bookG(x, 0.035 + i * 0.037, -0.4));
  addPaint(s, top, ...books, paint(0x6a4326, boxG(0.8, 0.03, 0.46, -0.68, 0.015, -0.4), boxG(0.8, 0.03, 0.46, -0.68, 0.4, -0.4), boxG(0.03, 0.38, 0.46, -1.07, 0.2, -0.4), boxG(0.03, 0.38, 0.46, -0.29, 0.2, -0.4), boxG(0.76, 0.36, 0.02, -0.68, 0.2, -0.62)));

  // ── 연도 띠(비스듬한 판) ──
  const band = new Board(1500, 210, 2.3, 0.322, (q, w, h) => {
    q.fillStyle = '#33241a';
    q.fillRect(0, 0, w, h);
    q.strokeStyle = '#d6ad55';
    q.lineWidth = 8;
    q.beginPath();
    q.moveTo(40, 58);
    q.lineTo(w - 40, 58);
    q.stroke();
    XS.forEach((x, i) => {
      const px = ((x + 1.15) / 2.3) * w;
      const on = !lab.on || match.done[i]!;
      q.fillStyle = on ? '#6bdc8c' : '#8a7a60';
      q.beginPath();
      q.arc(px, 58, 22, 0, 7);
      q.fill();
      txt(q, on ? `${D.yrs[i]}` : '?', px, 118, 48, on ? '#ffffff' : '#b9a98a', 'center', 900);
      if (on) txt(q, D.evs[i]!, px, 172, 34, '#f0dcae', 'center', 800, 430);
    });
  });
  band.mesh.position.set(0, 0.13, 0.52);
  band.mesh.rotation.x = -0.7;
  g.add(band.mesh);
  addPaint(s, top, paint(0x6a4326, boxG(2.36, 0.36, 0.03).rotateX(-0.7).translate(0, 0.117, 0.503)));

  // ── 해마다의 물건 셋: 완성한 글(낱장) · 찍어 낸 책(두 권) · 기록 유산 표시(둥근 패) ──
  addPaint(s, top, ...XS.map((x) => paint(0x8a5632, cylG(0.23, STAND, 'y', x, STAND / 2, 0.1, 32))));
  const things = [0, 1, 2].map((i) => {
    const q = new THREE.Group();
    q.position.set(XS[i]!, STAND, 0.1);
    g.add(q);
    return q;
  });
  const lines = (x: number, y: number, z: number, n: number): THREE.BufferGeometry => paint(0x3a332c, ...Array.from({ length: n }, (_, i) => boxG(0.008, 0.002, 0.2, x - ((n - 1) / 2) * 0.026 + i * 0.026, y, z)));
  mesh(things[0]!, M.vc, paint(0xf6efdc, boxG(0.26, 0.006, 0.3, -0.02, 0.003, 0).rotateY(0.25), boxG(0.26, 0.006, 0.3, 0.02, 0.01, 0)), lines(0.02, 0.014, 0, 8), paint(0x22201e, cylG(0.008, 0.2, 'z', 0.17, 0.02, 0.02, 8)));
  mesh(things[1]!, M.vc, ...bookG(0, 0, 0), ...bookG(0, 0.037, 0));
  mesh(things[2]!, M.vc, paint(0xd6ad55, cylG(0.15, 0.025, 'z', 0, 0.2, 0, 36), boxG(0.05, 0.06, 0.05, 0, 0.03, 0)), paint(0x2a6a9a, cylG(0.125, 0.008, 'z', 0, 0.2, 0.015, 36)), paint(0xf6efdc, boxG(0.15, 0.1, 0.006, 0, 0.2, 0.021)), paint(0x2a6a9a, ...[0, 1, 2].map((i) => boxG(0.1, 0.008, 0.003, 0, 0.225 - i * 0.025, 0.026)), boxG(0.004, 0.1, 0.004, 0, 0.2, 0.025)));

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.box!, -0.68, 0.48, -0.17);
  photoStand(c, s, top, 'germ-donguibogam-page', { lx: 0.12, lz: -0.55, y: 0.66, width: 0.62 });
  photoStand(c, s, top, 'germ-donguibogam-books', { lx: 0.86, lz: -0.5, y: 0.56, width: 0.5 });

  const k = [0, 0, 0];
  const match = new Match(
    [0, 1, 2],
    () => lab.user(),
    (a, b, ok) => {
      if (a < 0) return lab.res?.set('info', UI.pickFirst);
      if (!ok) return lab.res?.set('bad', b === 3 ? D.badOther : D.bad[a]!);
      band.redraw();
      if (match.all()) {
        lab.demoing = false;
        lab.res?.set('ok', `${D.ok[a]} ${D.success}`);
      } else lab.res?.set('info', D.ok[a]!);
    }
  );
  let extra: HTMLElement | null = null;
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-donguibogam'],
    exp: D,
    notes: [RULE, 'simple'],
    view: { pos: W(0.13, 1.5, 2.72), target: W(0.13, 0.32, 0) },
    bubbleY: top + 1.3,
    controls: (p) => {
      match.ui(p.body, D.ev, D.evs, [2, 0, 1], D.yr, D.yrs, [1, 3, 2, 0]);
      extra = p.body.querySelector('[data-k="b3"]');
    },
    reset: () => {
      if (extra) extra.style.display = lab.easy ? 'none' : '';
      match.clear();
      band.redraw();
    },
    demo: () => {
      [0, 1, 2].forEach((i) => {
        lab.after(1 + i * 2.6, () => match.pick(i));
        lab.after(1.9 + i * 2.6, () => match.try(i, i));
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (extra = null)
  });
  tags.add(STATIONS['germ-donguibogam'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  band.redraw();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      things.forEach((q, i) => {
        k[i] = ease(k[i]!, !lab.on || match.done[i] ? 1 : 0, d, 6);
        q.visible = k[i]! > 0.02;
        q.scale.setScalar(Math.max(0.01, k[i]!));
      });
    },
    dispose: () => lab.dispose()
  };
}
