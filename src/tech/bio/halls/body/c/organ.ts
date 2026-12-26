// body-organ — 끊긴 길을 잇는 두 가지 길: 만든 조각으로 대신하기(인공 장기) · 지지대에서 다시 자라게 하기(재생 의료). 둘 다 해 보면 성공.
// 홈통과 방울로만 나타낸 모형이다 — 실제 몸의 꼴·수술 모습은 그리지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, photoStand, OK_GREEN } from '../common';
import { EXP, NOTBODY, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, Dots, Lab, Multi, addRow, along, boxG, mesh, paint, pickSeg, rodG, sphG, stage } from '../kit';

const D = EXP.organ;
const T = STATIONS['body-organ'];
/** 홈통: 높이·반지름, 빈 칸 −G0 ~ +G0 */
const Y = 0.44;
const R = 0.085;
const G0 = 0.26;
const NB = 14;
/** 자란 칸: 길이 12 × 둘레 6 */
const NL = 14;
const NA = 7;
const GROWN = [0, 0.35, 0.7, 1];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  /** 위가 열린 홈통(축 x), 왼쪽 끝 x0 */
  const gutter = (x0: number, len: number, y = 0, z = 0): THREE.BufferGeometry => new THREE.CylinderGeometry(R, R, len, 22, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(x0 + len / 2, y, z);

  // ── 두 통과 끊긴 길 ──
  const box = (x: number, col: number): THREE.BufferGeometry[] => [paint(col, boxG(0.34, 0.03, 0.36, x, 0.03, 0), boxG(0.02, 0.32, 0.36, x - 0.16, 0.18, 0), boxG(0.02, 0.32, 0.36, x + 0.16, 0.18, 0), boxG(0.34, 0.32, 0.02, x, 0.18, -0.17), boxG(0.34, 0.14, 0.02, x, 0.09, 0.17))];
  st.put(
    paint(0x7f93a8, boxG(0.34, 0.03, 0.36, -0.98, Y + 0.0, 0), boxG(0.02, 0.3, 0.36, -1.14, Y + 0.14, 0), boxG(0.34, 0.3, 0.02, -0.98, Y + 0.14, -0.17), boxG(0.34, 0.1, 0.02, -0.98, Y + 0.05, 0.17), boxG(0.1, Y, 0.1, -0.98, Y / 2, 0)),
    ...box(0.98, 0x7f93a8),
    paint(0xe2875f, gutter(-0.82, 0.82 - G0, Y, 0), gutter(G0, 0.84 - G0, Y, 0)),
    paint(0xaab7c4, ...[-0.56, 0.56].map((x) => boxG(0.05, Y - R, 0.05, x, (Y - R) / 2, 0))),
    // 빈 칸 아래의 받침 접시
    paint(0xd5dee8, boxG(0.62, 0.02, 0.4, 0, 0.02, 0), boxG(0.62, 0.05, 0.02, 0, 0.045, 0.2), boxG(0.02, 0.05, 0.4, -0.31, 0.045, 0), boxG(0.02, 0.05, 0.4, 0.31, 0.045, 0)),
    // 앞쪽 조각 받침
    paint(0xc9d4de, boxG(1.9, 0.02, 0.24, 0, 0.012, 0.6))
  );
  // ── 조각 셋 ──
  const LEN = [0.3, G0 * 2, G0 * 2];
  const home = (i: number): Pt => [-0.86 + i * 0.62, 0.11, 0.6];
  const pieces = LEN.map((len, i) => {
    const q = new THREE.Group();
    const m = [paint(0x4a90d8, gutter(0, len)), paint(0x2f6cae, new THREE.TorusGeometry(R, 0.008, 6, 20, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(0.002, 0, 0), new THREE.TorusGeometry(R, 0.008, 6, 20, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(len - 0.002, 0, 0))];
    if (i === 2) m.push(paint(0x2f4a6a, new THREE.CylinderGeometry(R, R, 0.05, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(len / 2, 0, 0)));
    mesh(q, M.vc, ...m);
    g.add(q);
    q.position.set(...home(i));
    return q;
  });
  D.marks.forEach((t, i) => tg(t, home(i)[0] + LEN[i]! / 2, 0.065, 0.78));

  // ── 지지대와 자라는 칸 ──
  const ribs: THREE.BufferGeometry[] = [];
  const ringP = (a: number, r = R): [number, number] => [-Math.sin(a) * r, Math.cos(a) * r];
  for (let i = 0; i <= 6; i++)
    for (let k = 0; k < 6; k++) {
      const [y0, z0] = ringP((k / 6) * Math.PI);
      const [y1, z1] = ringP(((k + 1) / 6) * Math.PI);
      const x = -G0 + (i / 6) * G0 * 2;
      ribs.push(rodG([x, y0, z0], [x, y1, z1], 0.005, 5));
    }
  for (let k = 0; k <= 6; k++) {
    const [y, z] = ringP((k / 6) * Math.PI);
    ribs.push(rodG([-G0, y, z], [G0, y, z], 0.005, 5));
  }
  const scaf = mesh(g, M.vc, paint(0xf0e6c8, ...ribs));
  scaf.position.y = Y;
  const cells = new Dots(g, new THREE.SphereGeometry(0.026, 12, 9), M.inst, NL * NA);
  for (let i = 0; i < NL * NA; i++) cells.color(i, (i * 7) % 3 ? 0xf0a58c : 0xe88f78);

  const balls = new Dots(g, sphG(0.028, 0, 0, 0, 14), M.inst, NB);
  for (let i = 0; i < NB; i++) balls.color(i, 0x3f78d0);
  // 끝까지 이어지면 켜지는 등
  const lamp = mesh(g, c.P.get('bd:organLamp', () => new THREE.MeshBasicMaterial({ color: OK_GREEN, toneMapped: false })), paint(OK_GREEN, sphG(0.035, 0.98, 0.42, -0.17)));

  tg(T.labels.from!, -0.98, Y - 0.16, 0.19);
  tg(T.labels.to!, 0.98, 0.1, 0.2);
  tg(T.labels.gap!, 0, 0.11, 0.22);
  photoStand(c, s, st.top, 'body-organ-scaffold', { lx: 0.0, lz: -0.6, y: 0.86, width: 0.44 });

  // ── 상태 ──
  let way = 0;
  let grow = 0;
  let fill = 0;
  let run = -1;
  let shown = false;
  let done = [false, false];
  let paths: ((k: number) => Pt)[] = [];
  let seg: Seg | null = null;
  let boxP: HTMLElement[] = [];
  let boxG2: HTMLElement | null = null;
  const pickE = new Multi(D.pieces, () => lab.user(), () => picked(pickE), true);
  const pickN = new Multi(D.piecesN, () => lab.user(), () => picked(pickN), true);
  let piece = 1;
  const stop = (): void => {
    run = -1;
    shown = false;
  };
  const picked = (m: Multi): void => {
    piece = m.one;
    stop();
  };
  const sync = (): void => {
    seg?.set(way);
    boxP[0]?.classList.toggle('bd-hide', way !== 0 || !lab.easy);
    boxP[1]?.classList.toggle('bd-hide', way !== 0 || lab.easy);
    boxG2?.classList.toggle('bd-hide', way !== 1);
  };
  /** 흐름이 끊기는 x(2 = 끝까지 이어짐), 막힘이면 blocked */
  const state = (): { cut: number; blocked: boolean } => {
    if (way === 1) return { cut: grow >= 3 ? 2 : -G0 + G0 * 2 * GROWN[grow]!, blocked: false };
    if (piece < 0) return { cut: -G0, blocked: false };
    if (piece === 0) return { cut: -G0 + LEN[0]!, blocked: false };
    return { cut: 2, blocked: piece === 2 };
  };
  const plan = (): void => {
    const q = state();
    const by = Y - R + 0.034;
    paths = Array.from({ length: NB }, (_, i) => {
      const from: Pt = [-1.08 + (i % 4) * 0.05, Y + 0.2, ((i % 3) - 1) * 0.06];
      const on: Pt = [-0.84, by, 0];
      if (q.blocked) {
        // 막힌 곳 앞에 차례로 선다(먼저 간 것이 막은 자리에 닿는다)
        return along([from, on, [-0.055 - i * 0.055, by, 0]]);
      }
      if (q.cut < 2) return along([from, on, [q.cut + 0.01, by, 0], [q.cut + 0.05, by - 0.05, 0], [Math.min(0.24, q.cut + 0.08 + (i % 4) * 0.045), 0.06 + Math.floor(i / 8) * 0.05, ((i % 5) - 2) * 0.06]]);
      return along([from, on, [0.85, by, 0], [0.9, by - 0.05, 0], [0.87 + (i % 4) * 0.07, 0.075 + Math.floor(i / 8) * 0.05, ((i % 5) - 2) * 0.06]]);
    });
  };
  const go = (): void => {
    plan();
    shown = false;
    run = 0;
    lab.res?.set('info', D.running);
  };
  const end = (): void => {
    shown = true;
    const q = state();
    if (q.blocked) return void lab.res?.set('bad', D.block);
    if (q.cut < 2) return void lab.res?.set('bad', way ? D.young : piece < 0 ? D.none : D.short);
    done[way] = true;
    if (done.every(Boolean)) {
      lab.demoing = false;
      lab.res?.set('ok', D.ok[way]! + D.both);
    } else lab.res?.set('info', D.ok[way]! + D.other[way]!);
  };
  const time = (): void => {
    stop();
    if (grow >= 3) return void lab.res?.set('info', D.full);
    grow++;
    lab.res?.set('info', D.growing[grow]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [RULE, 'simple', NOTBODY],
    view: { pos: W(0.1, 1.45, 2.65), target: W(0, 0.33, 0.05) },
    bubbleY: st.top + 1.5,
    controls: (p) => {
      seg = pickSeg(p, D.way, D.ways, 'way', (i) => {
        lab.user();
        way = i;
        stop();
        sync();
      });
      boxP = [pickE, pickN].map((m, i) => {
        const b = p.body.appendChild(el('div'));
        m.ui(b, D.piece, i ? 'n' : 'piece');
        return b;
      });
      boxG2 = p.body.appendChild(el('div', 'bd-row'));
      boxG2.appendChild(btn(D.grow, 'grow', () => (lab.user(), time())));
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      way = 0;
      grow = fill = 0;
      piece = lab.on ? -1 : 1;
      done = [false, false];
      pickE.clear();
      pickN.clear();
      stop();
      sync();
      plan();
    },
    demo: () => {
      lab.after(1, () => {
        (lab.easy ? pickE : pickN).set(1, true);
        piece = 1;
      });
      lab.after(2.2, go);
      lab.after(8.4, () => {
        way = 1;
        stop();
        sync();
        lab.res?.set('info', D.growing[0]!);
      });
      [0, 1, 2].forEach((i) => lab.after(9.6 + i * 1.3, time));
      lab.after(14, go);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      seg = null;
      boxP = [];
      boxG2 = null;
    }
  });
  plan();
  const STEP = 0.2;
  const GO = 2.4;

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const all = NB * STEP + GO;
      if (run >= 0) {
        run += d;
        if (run >= all) {
          run = -1;
          end();
        }
      }
      const now = run >= 0 ? run : shown ? all : lab.on ? 0 : t % (all + 1.5);
      for (let i = 0; i < NB; i++) {
        const p = paths[i]!(clamp01((now - i * STEP) / GO));
        balls.set(i, p[0], p[1], p[2], 1);
      }
      balls.flush();
      lamp.visible = (shown || !lab.on) && state().cut === 2 && !state().blocked && now > GO;
      pieces.forEach((q, i) => {
        const on = way === 0 && piece === i;
        const h = on ? ([-G0, Y, 0] as Pt) : home(i);
        const far = Math.hypot(q.position.x - h[0], q.position.z - h[2]);
        q.position.set(ease(q.position.x, h[0], d, 7), ease(q.position.y, h[1] + far * 0.35, d, 9), ease(q.position.z, h[2], d, 7));
      });
      scaf.visible = cells.mesh.visible = way === 1;
      if (way === 1) {
        fill = ease(fill, GROWN[grow]!, d, 3);
        for (let i = 0; i < NL; i++)
          for (let k = 0; k < NA; k++) {
            const a = (k / (NA - 1)) * Math.PI;
            const q = clamp01((fill * 1.02 - i / NL) * NL);
            cells.set(i * NA + k, -G0 + ((i + 0.5) / NL) * G0 * 2, Y - Math.sin(a) * (R + 0.012), Math.cos(a) * (R + 0.012), q);
          }
        cells.flush();
      }
    },
    dispose: () => lab.dispose()
  };
}
