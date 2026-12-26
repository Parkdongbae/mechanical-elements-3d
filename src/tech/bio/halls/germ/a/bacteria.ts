// germ-bacteria — 세 칸 접시에 세균을 기르고(섞어서 / 한 가지씩 따로), 병 카드와 세균을 잇는다. 「다」 칸은 병을 일으키지 않는 쓸모 있는 미생물.
// 뒤의 그림판 = 칸마다의 현미경 창. 무리는 InstancedMesh 셋(종류마다 하나). 세균의 모양과 색은 체험용으로 정했다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, photoStand, plinthFor, rng, txt, A_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, DUMMY, Lab, Match, SMALL, addPaint, addRow, boxG, cylG, localGroup, paint, pickSeg, worldOf } from '../kit';

const D = EXP.bacteria;
const L = STATIONS['germ-bacteria'].labels;
const COLS = ['#d9853b', '#5a9fd6', '#e6c64a'];
/** 칸(가·나·다)에 자라는 종류: 가 = 가늘고 휜 막대, 나 = 굵은 막대, 다 = 쓸모 있는 미생물 */
const KIND = [1, 0, 2];
const HEX = [0x5a9fd6, 0xd9853b, 0xe6c64a];
const DR = 0.46;
const DX = -0.42;
const DZ = 0.2;
const N = 16; // 칸마다 무리 수

/** 세균 모양 하나(그림판): 0 굵은 막대가 줄지음 · 1 가늘고 조금 휨 · 2 둥근 알이 사슬 */
function germ(q: CanvasRenderingContext2D, kind: number, x: number, y: number, a: number, k: number): void {
  q.save();
  q.translate(x, y);
  q.rotate(a);
  q.scale(k, k);
  q.lineCap = 'round';
  q.strokeStyle = COLS[kind]!;
  q.fillStyle = COLS[kind]!;
  if (kind === 0) {
    q.lineWidth = 17;
    q.lineCap = 'butt';
    for (const dx of [-34, 0, 34]) {
      q.beginPath();
      q.moveTo(dx - 14, 0);
      q.lineTo(dx + 14, 0);
      q.stroke();
    }
  } else if (kind === 1) {
    q.lineWidth = 7;
    q.beginPath();
    q.moveTo(-24, 5);
    q.quadraticCurveTo(0, -12, 24, 5);
    q.stroke();
  } else
    for (const dx of [-27, -9, 9, 27]) {
      q.beginPath();
      q.arc(dx, Math.abs(dx) > 10 ? 4 : 0, 9, 0, 7);
      q.fill();
    }
  q.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 접시: 낮은 테 + 먹이 바닥 + 세 칸막이 ──
  const wall = new THREE.LatheGeometry([[DR + 0.02, 0], [DR + 0.02, 0.09], [DR, 0.09], [DR, 0.03]].map(([a, b]) => new THREE.Vector2(a!, b!)), 48).translate(DX, 0.02, DZ);
  const div = [0, 1, 2].map((i) => boxG(DR, 0.05, 0.014, DR / 2, 0.06, 0).rotateY((i * Math.PI * 2) / 3 + Math.PI / 6).translate(DX, 0.01, DZ));
  addPaint(s, top, paint(0xb9d8dc, wall, ...div), paint(0x7a2f38, cylG(DR, 0.03, 'y', DX, 0.035, DZ, 48)), paint(0x5f3a20, cylG(DR + 0.08, 0.02, 'y', DX, 0.01, DZ, 48)));
  /** 칸 가운데 각(카메라 쪽 z+ 를 앞으로): 가 = 왼쪽 앞, 나 = 오른쪽 앞, 다 = 뒤 */
  const mid = [(Math.PI * 7) / 6, -Math.PI / 6, Math.PI / 2].map((a) => -a);
  const mixAt: Pt[][] = [[], [], []];
  const oneAt: Pt[][] = [[], [], []];
  const r = rng(12);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < N; i++) {
      const a = mid[k]! + (r() - 0.5) * 1.5;
      const q = 0.12 + Math.sqrt(r()) * 0.27;
      oneAt[k]!.push([DX + Math.cos(a) * q, 0.05, DZ + Math.sin(a) * q]);
      const a2 = (i * 3 + k) * 2.39996;
      const q2 = Math.sqrt((i * 3 + k + 0.5) / (N * 3)) * (DR - 0.06);
      mixAt[k]!.push([DX + Math.cos(a2) * q2, 0.05, DZ + Math.sin(a2) * q2]);
    }
  const dome = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1);
  const col = HEX.map((h, k) => {
    const m = new THREE.InstancedMesh(dome, c.P.get(`gm:colony${k}`, () => new THREE.MeshStandardMaterial({ color: h, emissive: h, emissiveIntensity: c.bright ? 0.25 : 0.4, roughness: 0.6 })), N);
    m.frustumCulled = false;
    g.add(m);
    return m;
  });
  const place = (grow: number): void =>
    col.forEach((m, k) => {
      m.visible = grow > 0.01;
      for (let i = 0; i < N; i++) {
        DUMMY.position.set(...(sep ? oneAt : mixAt)[k]![i]!);
        DUMMY.rotation.set(0, 0, 0);
        DUMMY.scale.setScalar(Math.max(1e-4, clamp01(grow * 1.3 - (i / N) * 0.3) * (0.026 + ((i * 7) % 5) * 0.0045)));
        DUMMY.updateMatrix();
        m.setMatrixAt(i, DUMMY.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });

  // ── 그림판: 위 = 현미경 창 셋, 아래 = 병 카드 둘 ──
  let sep = 0;
  let grow = 0;
  let run = -1;
  let wait = 0;
  const board = new Board(1200, 680, 1.42, 0.805, (q, w, h) => {
    q.fillStyle = '#143029';
    q.fillRect(0, 0, w, h);
    txt(q, D.window, 34, 40, 34, '#bfe8dc');
    for (let k = 0; k < 3; k++) {
      const x = 215 + k * 385;
      const y = 210;
      q.save();
      q.beginPath();
      q.arc(x, y, 138, 0, 7);
      q.fillStyle = grow >= 1 ? '#f4efe0' : '#28443c';
      q.fill();
      q.clip();
      if (grow >= 1) {
        const rr = rng(30 + k);
        for (let i = 0; i < 15; i++) {
          const a = i * 2.39996;
          const d = Math.sqrt((i + 0.5) / 15) * 122;
          germ(q, sep ? KIND[k]! : Math.floor(rr() * 3), x + Math.cos(a) * d, y + Math.sin(a) * d, rr() * 3.1, 0.82);
        }
      }
      q.restore();
      q.strokeStyle = '#c99a3c';
      q.lineWidth = 9;
      q.beginPath();
      q.arc(x, y, 140, 0, 7);
      q.stroke();
      if (grow < 1) txt(q, D.empty, x, y, 26, '#a9c9c0', 'center', 700, 240);
      txt(q, sep || grow < 1 ? D.germs[k]! : '?', x - 158, y - 112, 44, '#ffffff', 'center', 900);
    }
    for (let i = 0; i < 2; i++) {
      const x = 34 + i * 580;
      q.fillStyle = '#fbf6ea';
      q.beginPath();
      q.roundRect(x, 392, 552, 254, 18);
      q.fill();
      q.fillStyle = COLS[i]!;
      if (match.done[i]) q.fillRect(x, 392, 14, 254);
      txt(q, D.diseases[i]!, x + 34, 440, 44, '#1d2b28', 'left', 900);
      txt(q, D.seen, x + 34, 500, 29, '#3f6a5f');
      txt(q, D.clues[i]!, x + 34, 546, 30, '#1d2b28', 'left', 800, lab.easy ? 350 : 500);
      if (lab.easy) germ(q, i, x + 460, 500, -0.25, 1.35);
      if (match.done[i]) txt(q, `${D.germ} ${D.germs[KIND[i]!]}`, x + 34, 606, 38, '#1f7a52', 'left', 900);
    }
  });
  board.mesh.position.set(0.4, 0.72, -0.5);
  g.add(board.mesh);
  addPaint(s, top, paint(0x5f3a20, boxG(1.48, 0.86, 0.03, 0.4, 0.72, -0.525), boxG(0.05, 0.36, 0.05, -0.1, 0.18, -0.55), boxG(0.05, 0.36, 0.05, 0.9, 0.18, -0.55)));

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.ga!, DX - 0.36, 0.17, DZ + 0.26);
  tg(L.na!, DX + 0.36, 0.17, DZ + 0.26);
  tg(L.da!, DX, 0.17, DZ - 0.42);
  photoStand(c, s, top, 'germ-bacteria-plates', { lx: -0.86, lz: -0.6, y: 0.66, width: 0.52 });
  photoStand(c, s, top, 'germ-bacteria-ecoli', { lx: 0.92, lz: 0.2, y: 0.24, width: 0.3 });

  let seg: Seg | null = null;
  const match = new Match(
    [1, 0],
    () => lab.user(),
    (a, b, ok) => {
      if (grow < 1 || !sep) {
        if (ok) match.clear();
        return lab.res?.set('bad', grow >= 1 ? D.mixed : D.first);
      }
      if (a < 0) return lab.res?.set('info', UI.pickFirst);
      board.redraw();
      if (!ok) return lab.res?.set('bad', b === 2 ? D.useful : D.wrong);
      if (match.all()) {
        lab.demoing = false;
        lab.res?.set('ok', D.success);
      } else lab.res?.set('info', fill(D.half, { 병: D.diseases[a]! }));
    }
  );
  const start = (): void => {
    match.clear();
    grow = 0;
    run = 0;
    lab.res?.set('info', D.growing);
    board.redraw();
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-bacteria'],
    exp: D,
    notes: [RULE, D.note, BIG, 'faster'],
    view: { pos: W(0.1, 1.45, 2.65), target: W(0.12, 0.46, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      seg = pickSeg(p, D.way, D.ways, 'way', (i) => {
        lab.user();
        seg?.set(i);
        sep = i;
        grow = 0;
        run = -1;
        match.clear();
        board.redraw();
      });
      addRow(p, btn(D.go, 'go', () => (lab.user(), start()), 'mk-btn mk-btn-primary'));
      match.ui(p.body, D.disease, D.diseases, [0, 1], D.germ, D.germs, [0, 1, 2]);
    },
    reset: () => {
      sep = 0;
      grow = 0;
      run = -1;
      seg?.set(0);
      match.clear();
      board.redraw();
    },
    demo: () => {
      lab.after(1, () => ((sep = 1), seg?.set(1)));
      lab.after(1.8, start);
      lab.after(6.4, () => match.pick(1));
      lab.after(7.2, () => match.try(1, 0));
      lab.after(9, () => match.pick(0));
      lab.after(9.8, () => match.try(0, 1));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (seg = null)
  });
  tags.add(STATIONS['germ-bacteria'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  board.redraw();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (run >= 0) {
        run += d;
        // 두 배씩 느는 모습: 처음에는 거의 안 보이다가 뒤에 빠르게 커진다
        grow = clamp01(Math.pow(2, (run / 3.6) * 8 - 8));
        if (run >= 3.6) {
          run = -1;
          grow = 1;
          board.redraw();
          lab.res?.set(sep ? 'info' : 'bad', sep ? D.grown : D.mixed);
        }
      }
      // 체험을 열지 않았을 때는 다 자란 모습을 보여 준다
      if (!lab.on) {
        wait += d;
        if (wait > 0.5 && grow < 1) {
          sep = 1;
          grow = 1;
          board.redraw();
        }
      } else wait = 0;
      place(grow);
    },
    dispose: () => lab.dispose()
  };
}
