// body-xray-how — 도는 고리(엑스선 관과 받는 판이 늘 마주 봄)가 속이 안 보이는 통을 돌며 찍고, 컴퓨터가 모아 단면을 그린다. 셈은 ct.ts.
// 한 방향이면 줄무늬만, 방향이 늘면 또렷해진다. 통 속에 든 것(가·나·다)을 단면 화면으로 맞힌다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, ease, photoStand, txt, XRAY } from '../common';
import { EXP, RULE, STATIONS, UNSEEN, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Dots, Lab, Multi, addRow, boxG, cylG, frameG, mesh, paint, pickSeg, stage } from '../kit';
import { S, inside, phantom, rebuild } from './ct';

const D = EXP.how;
const T = STATIONS['body-xray-how'];
const DIRS = [1, 4, 8, 16];
const RX = -0.66;
const RY = 0.62;
const RZ = -0.06;
const R = 0.42;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;

  // ── 고리와 통 ──
  st.put(
    paint(0xdfe6ec, new THREE.TorusGeometry(R + 0.09, 0.06, 16, 72).translate(RX, RY, RZ - 0.05), boxG(0.62, 0.08, 0.34, RX, 0.04, RZ - 0.04), boxG(0.1, 0.18, 0.12, RX - 0.3, 0.12, RZ - 0.05), boxG(0.1, 0.18, 0.12, RX + 0.3, 0.12, RZ - 0.05)),
    // 통을 받치는 막대(뒤에서 앞으로)
    paint(0x7f8b96, cylG(0.02, 0.5, 'z', RX, RY, RZ - 0.33, 12), boxG(0.06, RY, 0.06, RX, RY / 2, RZ - 0.55)),
    paint(0xe6a04a, cylG(0.17, 0.26, 'z', RX, RY, RZ, 40)),
    paint(0xb87428, new THREE.TorusGeometry(0.17, 0.012, 8, 40).translate(RX, RY, RZ + 0.13))
  );
  const q0 = new Board(128, 128, 0.2, 0.2, (q, w) => {
    q.fillStyle = '#e6a04a';
    q.fillRect(0, 0, w, w);
    txt(q, '?', w / 2, w / 2 + 4, 96, '#5a3408', 'center', 900);
  });
  q0.mesh.geometry.dispose();
  q0.mesh.geometry = new THREE.CircleGeometry(0.11, 32);
  q0.mesh.position.set(RX, RY, RZ + 0.132);
  g.add(q0.mesh);
  q0.redraw();
  const gan = new THREE.Group();
  gan.position.set(RX, RY, RZ);
  g.add(gan);
  // 각 0: 위에서 아래로(관이 위, 받는 판이 아래)
  mesh(gan, M.vc, paint(0x5a6b7c, boxG(0.16, 0.1, 0.12, 0, R - 0.03, 0)), paint(0x9068c8, new THREE.CylinderGeometry(0.03, 0.055, 0.04, 20).translate(0, R - 0.1, 0)), paint(0xf0f3f6, boxG(0.46, 0.05, 0.12, 0, -R + 0.05, 0)), paint(0x3a4652, boxG(0.48, 0.02, 0.13, 0, -R + 0.02, 0)));
  const N = 63;
  const rays = new Dots(gan, new THREE.CapsuleGeometry(0.004, 0.045, 3, 6), c.P.get('bd:xray', () => new THREE.MeshBasicMaterial({ color: XRAY, toneMapped: false })), N);

  // ── 단면 화면 ──
  let kind = 0;
  let turn = 0;
  let dirs = 0;
  let run = -1;
  let got = 0; // 모은 방향 수
  let im = phantom(kind, turn);
  const px = document.createElement('canvas');
  px.width = px.height = S;
  const board = new Board(1180, 900, 1.18, 0.9, (q, w, h) => {
    q.fillStyle = '#12243a';
    q.fillRect(0, 0, w, h);
    const w0 = 600;
    const y0 = 90;
    txt(q, T.labels.screen!, 40, 48, 40, '#ffffff', 'left', 900);
    q.fillStyle = '#060b12';
    q.fillRect(40, y0, w0, w0);
    if (got) {
      const pg = px.getContext('2d')!;
      const id = pg.createImageData(S, S);
      const v = rebuild(im, DIRS[dirs]!, got);
      for (let i = 0; i < S * S; i++) {
        const k = Math.round(255 * Math.pow(clamp01(v[i]!), 0.9));
        id.data.set([k, k, Math.min(255, k + 14), 255], i * 4);
      }
      pg.putImageData(id, 0, 0);
      q.imageSmoothingEnabled = true;
      q.drawImage(px, 40, y0, w0, w0);
    } else txt(q, D.wait, 40 + w0 / 2, y0 + w0 / 2, 40, '#a9c4e0', 'center', 800, w0 - 40);
    // 모은 방향 표시
    const n = DIRS[dirs]!;
    for (let a = 0; a < n; a++) {
      q.fillStyle = a < got ? '#b79af0' : 'rgba(255,255,255,.18)';
      q.fillRect(40 + (a * w0) / n + 3, y0 + w0 + 24, w0 / n - 6, 26);
    }
    txt(q, `${D.dirs}: ${D.dirL[dirs]}`, 40, y0 + w0 + 90, 36, '#cfe0f4');
    // 가·나·다 카드
    for (let i = 0; i < 3; i++) {
      const y = 90 + i * 268;
      const x = 820;
      q.fillStyle = '#22395a';
      q.beginPath();
      q.roundRect(690, y, 450, 246, 20);
      q.fill();
      txt(q, D.cards[i]!, 740, y + 123, 64, '#ffffff', 'center', 900);
      q.fillStyle = '#eef3f7';
      for (let b = 0; b < 72; b++) for (let a = 0; a < 72; a++) if (inside(i, ((a + 0.5) / 72) * 2 - 1, 1 - ((b + 0.5) / 72) * 2, 0)) q.fillRect(x + a * 3.2, y + 8 + b * 3.2, 3.6, 3.6);
    }
  });
  board.mesh.position.set(0.56, 0.66, -0.34);
  g.add(board.mesh);
  st.put(...frameG(0.56, 0.66, -0.34, 1.18, 0.9));
  tg(T.labels.ring!, RX, 0.03, 0.34);
  tg(T.labels.can!, RX, RY - 0.24, RZ + 0.16);
  photoStand(c, s, st.top, 'body-xray-how-tube-drawing', { lx: 0.62, lz: 0.42, y: 0.12, width: 0.32 });

  // ── 체험 ──
  let seg: Seg | null = null;
  const cards = new Multi(D.cards, () => lab.user(), () => judge(), true);
  const fresh = (): void => {
    run = -1;
    got = 0;
    cards.clear();
    board.redraw();
  };
  const go = (): void => {
    cards.clear();
    run = 0;
    got = 0;
    board.redraw();
    lab.res?.set('info', D.running);
  };
  const judge = (): void => {
    const i = cards.one;
    if (i < 0) return;
    if (run >= 0 || !got) {
      cards.clear();
      return void lab.res?.set('info', run >= 0 ? D.running : D.first);
    }
    if (dirs < 2) {
      cards.clear();
      return void lab.res?.set('bad', dirs ? D.few : D.one);
    }
    cards.mark(i, i === kind ? 'good' : 'bad');
    if (i !== kind) return void lab.res?.set('bad', fill(D.bad, { 것: D.cardIs[kind]! }));
    lab.demoing = false;
    lab.res?.set('ok', fill(D.ok, { 것: D.cardIs[kind]! }));
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [RULE, D.note, UNSEEN, 'simple'],
    view: { pos: W(0.1, 1.2, 2.95), target: W(0.0, 0.58, -0.1) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      seg = pickSeg(p, D.dirs, D.dirL, 'dir', (i) => {
        lab.user();
        dirs = i;
        seg?.set(i);
        fresh();
      });
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      cards.ui(p.body, D.ask, 'card');
    },
    reset: () => {
      dirs = lab.on ? 0 : 3;
      // 쉬움은 늘 같은 것, 보통은 뽑기 + 비스듬히
      kind = lab.on && !lab.easy ? Math.floor(Math.random() * 3) : 0;
      turn = lab.on && !lab.easy ? 0.35 + Math.random() * 0.5 : 0;
      im = phantom(kind, turn);
      seg?.set(dirs);
      fresh();
      if (!lab.on) {
        got = 16;
        board.redraw();
      }
      if (import.meta.env.DEV) (window as unknown as { __bodyCt?: number }).__bodyCt = kind;
    },
    demo: () => {
      lab.after(1, go);
      lab.after(5.5, () => ((dirs = 3), seg?.set(3), fresh()));
      lab.after(6.5, go);
      lab.after(12, () => {
        cards.set(kind, true);
        judge();
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (seg = null)
  });
  dirs = 3;
  got = 16;
  board.redraw();

  let ang = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      let on = run >= 0;
      if (run >= 0) {
        // 방향마다 잠깐 멈춰 찍는다. 한 바퀴의 반(180도)이면 모든 방향이 모인다
        run += d;
        const n = DIRS[dirs]!;
        const step = n === 1 ? 1.4 : 3.4 / n;
        const i = Math.min(n - 1, Math.floor(run / step));
        ang = ease(ang, (i / n) * Math.PI, d, n > 8 ? 26 : 12);
        const m = Math.min(n, Math.floor(run / step + 0.35));
        if (m !== got) {
          got = m;
          board.redraw();
        }
        if (run >= step * n + 0.3) {
          run = -1;
          lab.res?.set('info', D.shot[dirs]!);
        }
      } else if (!lab.on) {
        ang = t * 0.5;
        on = true;
      } else ang = ease(ang, 0, d, 5);
      gan.rotation.z = -ang;
      rays.mesh.visible = on;
      if (!on) return;
      for (let i = 0; i < N; i++) {
        const u = ((i % 9) - 4) / 4;
        const k = (t * 1.5 + Math.floor(i / 9) / 7 + (i % 9) * 0.03) % 1;
        const y = R - 0.13 - k * (2 * R - 0.23);
        // 통 뒤로는 막힌 만큼 줄어든다(가운데 줄기일수록 더 많이 막힘)
        const cut = y < -0.1 && Math.abs(u) < 0.6 && i % 2 === 0;
        rays.set(i, u * 0.2 * (0.25 + 0.75 * k), y, 0, cut ? 0 : 1, u * 0.2);
      }
      rays.flush();
    },
    dispose: () => lab.dispose()
  };
}
