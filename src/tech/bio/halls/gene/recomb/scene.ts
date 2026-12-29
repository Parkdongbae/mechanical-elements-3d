// ★ 자르고 잇기 — 전용 장면. 위 = 유전자가 든 디엔에이(곧은 띠), 가운데 = 플라스미드(고리), 왼쪽 = 알림판, 오른쪽 = 효소 병.
// 디엔에이는 모두 dna.ts 의 Ladder 하나로 그린다: 글자는 sim.ts 의 차례, 짝 막대는 짝이 맞을 때만 생긴다. 뼈대 화살표는 가닥의 방향이고 두 가닥이 서로 반대다.
// 고리의 자리는 「칸 번호 u」 하나로 셈한다: 바깥 가닥은 시계 방향 0 ~ N−1, 짝 가닥은 자른 뒤 4 ~ N+3(그래서 한쪽 끝에 네 글자가 남는다).
// 3단계는 세균 통 · 물질 병. 세균과 고리는 InstancedMesh 라 그리기 호출이 몇 개뿐이다.

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, rng, smooth, tagSheet, txt, B_COLOR, GENE, OK_GREEN, STRAND, STRAND2 } from '../common';
import { RECOMB } from '../data';
import { BASES, Ladder, PAIR, Pool } from '../dna';
import { css, roundRect } from '../../../../../musk/kit/text';
import { boxG, cylG, latheG, mesh, paint, paintAll, sphG } from '../kit';
import { ENZ_COL, MOLS, type Mol, OVER, REC, cutDonor, cutRing, grows, sites, stuckOut } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const R = RECOMB;
const TY = 0.8;
/** 글자 한 칸, 두 줄 사이(글자 가운데끼리) */
const P = 0.085;
const H = 0.108;
/** 곧은 띠의 높이, 고리의 가운데 높이 */
const DY = 2.8;
const CY = 1.72;
const ORI = 0x8a5ac0;
const RING = 0x7c8898;
const RING2 = 0xa9b2bf;
const TAU = Math.PI * 2;

export interface TwoView {
  de: number;
  re: number;
  cut: boolean;
  /** 0 = 떨어져 있음, 1 = 맞물림, 2 = 끝이 달라 맞물리지 않음 */
  place: 0 | 1 | 2;
  glued: boolean;
}
export interface RecombScene {
  group: THREE.Group;
  setStage(st: number, easy: boolean): void;
  /** 1단계: 효소 e 가 남긴 끝, 고른 글자, 딱 맞물렸나 */
  one(e: number, picks: string[], joined: boolean): void;
  two(v: TwoView): void;
  shake(): void;
  /** 3단계: 무엇·어디(−1 = 아직), 기르는 중인가, 견준 기록 */
  three(what: number, where: number, run: boolean, log: boolean[]): void;
  /** 짝 막대 수·틀린 짝 수(검증용) */
  links(): [number, number];
  /** 3단계에서 자란 정도 0~1 */
  grown(): number;
  update(dt: number, t: number): void;
}

/** 작업대(마당과 전용 장면이 함께 쓴다) */
const benchG = (): THREE.BufferGeometry[] => [
  paint(0xf6f2fa, boxG(3.6, 0.06, 1.2, 0, TY - 0.03, 0)),
  paint(0xb98c62, boxG(3.5, 0.05, 1.1, 0, TY - 0.09, 0), ...[-1.55, 1.55].map((x) => boxG(0.12, TY - 0.11, 0.9, x, (TY - 0.11) / 2, 0)), boxG(3.0, 0.06, 0.06, 0, 0.3, -0.3))
];
/** 효소 병 선반(3단계에서는 치운다) */
function rackG(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [paint(0x9a7fbd, boxG(0.74, 0.04, 0.26, 1.32, TY + 0.02, 0.2))];
  // 효소 병 셋 + 이음 효소 병
  [...ENZ_COL, 0xe2b93c].forEach((col, i) => {
    const x = 1.05 + i * 0.18;
    out.push(paint(col, cylG(0.055, 0.13, 'y', x, TY + 0.105, 0.2, 20)), paint(0xf2eef7, cylG(0.05, 0.05, 'y', x, TY + 0.195, 0.2, 20)));
  });
  return out;
}

/** 마당에 세워 두는 정적 모형: 곧은 띠와 고리(글자 없이 네 색 토막으로) */
export function yardG(): THREE.BufferGeometry[] {
  const chips: THREE.BufferGeometry[][] = [[], [], [], []];
  const col = [0x2f8a55, 0xc8503a, 0x7a55b8, 0x1c7f96];
  const add = (b: string, g: THREE.BufferGeometry): void => void chips[BASES.indexOf(b as 'A')]!.push(g);
  const m = MOLS[0]!;
  const N = m.ring.length;
  const r = 0.42;
  const cy = TY + 0.62;
  [...m.ring].forEach((b, i) => {
    const a = (i / N) * TAU;
    for (const [q, rr] of [[b, r + 0.032], [PAIR[b]!, r - 0.032]] as const) add(q, boxG(0.04, 0.062, 0.03).translate(0, rr, 0).rotateZ(-a).translate(0, cy, 0));
  });
  const y = TY + 1.32;
  const x = (i: number): number => (i - (m.donor.length - 1) / 2) * 0.062;
  [...m.donor].forEach((b, i) => {
    add(b, boxG(0.036, 0.062, 0.03, x(i), y + 0.032, 0));
    add(PAIR[b]!, boxG(0.036, 0.062, 0.03, x(i), y - 0.032, 0));
  });
  const w = m.donor.length * 0.062;
  const [g0, g1] = m.gene;
  const gw = (g1 - g0) * 0.062;
  const gx = (x(g0) + x(g1 - 1)) / 2;
  return [
    ...benchG(),
    ...rackG(),
    ...chips.map((q, i) => paint(col[i]!, ...q)),
    paint(RING, new THREE.TorusGeometry(r + 0.075, 0.014, 8, 60).translate(0, cy, 0), new THREE.TorusGeometry(r - 0.075, 0.014, 8, 60).translate(0, cy, 0)),
    paint(STRAND, boxG(w, 0.024, 0.03, 0, y + 0.078, 0)),
    paint(STRAND2, boxG(w, 0.024, 0.03, 0, y - 0.078, 0)),
    paint(GENE, boxG(gw, 0.03, 0.036, gx, y + 0.078, 0), boxG(gw, 0.03, 0.036, gx, y - 0.078, 0)),
    paint(0x8a97a3, cylG(0.014, 1.5, 'y', -1.05, TY + 0.75, -0.06, 10), cylG(0.014, 1.5, 'y', 1.0, TY + 0.75, -0.06, 10), cylG(0.012, 2.06, 'x', -0.02, y, -0.05, 10), cylG(0.014, 0.24, 'y', 0, TY + 0.11, 0, 10), boxG(0.4, 0.02, 0.2, 0, TY + 0.01, 0))
  ];
}

/** 세균이 놓이는 자리 */
const NG = 34;
const TANK = { x: 0.1, r: 0.54, y0: TY + 0.12, h: 1.35 };

export function buildRecombScene(c: Ctx): RecombScene {
  const vc = c.P.get('gn:recombVc', () => Object.assign(c.M.vc.clone(), { color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 1 : 0.8) }));
  const g = new THREE.Group();
  g.name = 'gene:recombScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const sky = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    for (const [k, col] of [[0, '#c9b8ea'], [0.45, '#e6dcf5'], [0.52, '#f5f0fa'], [1, '#f5f0fa']] as const) gr.addColorStop(k, col);
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, toneMapped: false, fog: false })));
  const far = new THREE.Mesh(paintAll([paint(0xe3d6c4, new THREE.CircleGeometry(17.9, 48).rotateX(-Math.PI / 2)), paint(0xf1ebf8, boxG(16, 5.4, 0.08, 0, 2.7, -4.25)), paint(0xcdbbe4, boxG(16, 0.9, 0.1, 0, 0.45, -4.2)), paint(0xa98cc9, boxG(16, 0.06, 0.14, 0, 0.93, -4.17))]), vc);
  far.receiveShadow = true;
  g.add(far);
  const bench = new THREE.Mesh(paintAll(benchG()), vc);
  bench.castShadow = bench.receiveShadow = true;
  g.add(bench);
  const rack = mesh(g, vc, ...rackG());

  // ── 디엔에이 ──
  const dna = new THREE.Group();
  g.add(dna);
  const backMat = c.P.get('gn:recombBack', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }));
  const lad = new Ladder(dna, 200, backMat);
  const halo = new Pool(dna, boxG(1, 1, 0.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), 120).tint();
  const nick = new Pool(dna, new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), 4).tint();
  const tag = (t: string, color: number): THREE.Mesh => {
    const m = tagSheet([{ text: t, pos: [0, 0, 0], color }], 0.068);
    m.name = 'gene:recombTag';
    g.add(m);
    return m;
  };
  const tDonor = tag(R.tagDonor, GENE);
  const tRing = tag(R.tagRing, ORI);
  const tNew = tag(R.tagNew, OK_GREEN);

  // ── 3단계: 세균 통 · 물질 병 · 넣을 것 ──
  const lab3 = new THREE.Group();
  g.add(lab3);
  const T0 = TANK;
  mesh(lab3, vc, paint(0x5f5670, cylG(T0.r + 0.05, 0.1, 'y', T0.x, TY + 0.05, 0, 48), cylG(T0.r + 0.05, 0.05, 'y', T0.x, T0.y0 + T0.h + 0.02, 0, 48), cylG(0.02, 0.5, 'x', T0.x + T0.r + 0.24, TY + 0.2, 0, 14)), paint(0xf3ead0, cylG(T0.r - 0.05, T0.h - 0.12, 'y', T0.x, T0.y0 + (T0.h - 0.12) / 2, -0.02, 48)));
  mesh(lab3, vc, paint(0xe9e2f2, boxG(0.5, 0.03, 0.5, 1.18, TY + 0.015, -0.1)));
  const glassG = paintAll([paint(0xffffff, cylG(T0.r, T0.h, 'y', T0.x, T0.y0 + T0.h / 2, 0, 48), latheG([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.62], [0.12, 0.7], [0.12, 0.76]], 1.18, TY + 0.03, -0.1, 36))]);
  const glass = new THREE.Mesh(glassG, c.P.get('gn:recombGlass', () => new THREE.MeshStandardMaterial({ color: 0xdfe9f4, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false })));
  glass.renderOrder = 4;
  lab3.add(glass);
  const liquid = mesh(lab3, vc, paint(GENE, cylG(0.165, 1, 'y', 0, 0.5, 0, 32)));
  const germ = new Pool(lab3, new THREE.CapsuleGeometry(0.052, 0.14, 6, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fd6c0, roughness: 0.55 }), NG);
  const loop = new Pool(lab3, new THREE.TorusGeometry(0.03, 0.008, 8, 24), new THREE.MeshBasicMaterial({ color: ORI, toneMapped: false }), NG);
  const bit = new Pool(lab3, new THREE.TorusGeometry(0.03, 0.0125, 8, 12, 2.2), new THREE.MeshBasicMaterial({ color: GENE, toneMapped: false }), NG);
  const drop = new Pool(lab3, sphG(0.014, 0, 0, 0, 10), new THREE.MeshBasicMaterial({ color: 0x35a060, toneMapped: false }), 60);
  // 왼쪽 앞의 「넣을 것」 모형
  const itemX = -0.86;
  mesh(lab3, vc, paint(0xe9e2f2, cylG(0.2, 0.03, 'y', itemX, TY + 0.015, 0.28, 32)));
  const items = [0, 1, 2].map((i) => {
    const q: THREE.BufferGeometry[] = [];
    if (i !== 1) q.push(paint(ORI, new THREE.TorusGeometry(0.15, 0.02, 10, 40).translate(0, 0.17, 0)));
    if (i) q.push(paint(GENE, i === 1 ? cylG(0.03, 0.3, 'x', 0, 0.09, 0, 14) : new THREE.TorusGeometry(0.15, 0.03, 10, 24, 1.9).rotateZ(Math.PI / 2 - 0.95).translate(0, 0.17, 0)));
    const m = mesh(lab3, vc, ...q);
    m.position.set(itemX, TY + 0.03, 0.28);
    return m;
  });
  const bag = new TagBag(0.075);
  bag.add(R.tags[0]!, [T0.x, TY + 0.05, T0.r + 0.08], { color: B_COLOR });
  bag.add(R.tags[1]!, [1.18, TY + 0.06, 0.22], { color: GENE });
  bag.flush(lab3, 'gene:recombTags');

  const hemi = new THREE.HemisphereLight(0xffffff, 0xc4b6d2, c.bright ? 1.8 : 1.35);
  const key = new THREE.DirectionalLight(0xfff8ee, 2.0);
  key.position.set(-3.2, 6, 5);
  key.target.position.set(0, 1, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -2.8;
    k.right = k.top = 2.8;
    k.near = 1;
    k.far = 16;
  }
  g.add(hemi, key, key.target);

  // ── 상태 ──
  let st = 0;
  let easy = true;
  let m: Mol = MOLS[0]!;
  let oneE = 0;
  let picks: string[] = ['', '', '', ''];
  let joinedOne = false;
  let two: TwoView = { de: -1, re: -1, cut: false, place: 0, glued: false };
  let what = -1;
  let where = -1;
  let run = false;
  let log: boolean[] = [false, false, false];

  // ── 알림판 ──
  const board = new Board(700, 900, 0.86, 1.106, (q, w, h) => {
    q.fillStyle = '#2b2040';
    roundRect(q, 0, 0, w, h, 30);
    q.fill();
    const chip = (b: string, x: number, y: number, s: number): void => {
      q.fillStyle = ['#2f8a55', '#c8503a', '#7a55b8', '#1c7f96'][BASES.indexOf(b as 'A')]!;
      q.beginPath();
      q.arc(x, y, s / 2, 0, 7);
      q.fill();
      txt(q, b, x, y + 2, s * 0.72, '#ffffff', 'center', 900);
    };
    if (st === 2) {
      txt(q, R.board3[0]!, 430, 70, 46, '#ffffff', 'center', 900);
      txt(q, R.board3[1]!, 600, 70, 46, '#ffffff', 'center', 900);
      R.whats.forEach((t, i) => {
        const y = 220 + i * 210;
        q.fillStyle = 'rgba(255,255,255,.08)';
        roundRect(q, 24, y - 88, w - 48, 176, 20);
        q.fill();
        const ws = t.split(' ');
        const cut = Math.ceil(ws.length / 2);
        txt(q, ws.slice(0, cut).join(' '), 48, y - 28, 40, '#ffffff', 'left', 800, 300);
        txt(q, ws.slice(cut).join(' '), 48, y + 28, 40, '#ffffff', 'left', 800, 300);
        const got = grows(i, 1);
        [got.germ, got.product].forEach((v, k) => {
          const x = 430 + k * 170;
          if (!log[i]) return txt(q, '?', x, y, 70, '#a99bc4', 'center', 900);
          q.lineWidth = 14;
          q.strokeStyle = v ? '#6fdc96' : '#ff9a80';
          q.beginPath();
          if (v) q.arc(x, y, 34, 0, 7);
          else {
            q.moveTo(x - 28, y - 28);
            q.lineTo(x + 28, y + 28);
            q.moveTo(x + 28, y - 28);
            q.lineTo(x - 28, y + 28);
          }
          q.stroke();
        });
      });
      return;
    }
    let y = 62;
    if (st === 0) {
      // 글자 짝(보통에서는 비워 둔다)
      for (const [i, a] of [[0, 'A'], [1, 'G']] as const) {
        const x = 110 + i * 330;
        chip(a, x, y + 14, 84);
        q.fillStyle = '#c9bfe0';
        q.fillRect(x + 48, y + 8, 56, 12);
        if (easy) chip(PAIR[a]!, x + 150, y + 14, 84);
        else txt(q, '?', x + 150, y + 14, 80, '#ffd98a', 'center', 900);
      }
      y += 140;
    }
    txt(q, R.boardEnz, 36, y, 44, '#ffffff', 'left', 900, w - 60);
    y += 56;
    for (let e = 0; e < m.enz; e++) {
      q.fillStyle = css(ENZ_COL[e]!);
      roundRect(q, 24, y, w - 48, 168, 18);
      q.globalAlpha = 0.45;
      q.fill();
      q.globalAlpha = 1;
      txt(q, R.enz[e]!, 44, y + 34, 38, '#ffffff', 'left', 900);
      [...REC[e]!].forEach((b, i) => {
        chip(b, 88 + i * 78 + (i ? 26 : 0), y + 108, 66);
      });
      // 자르는 자리
      q.strokeStyle = '#ffe27a';
      q.lineWidth = 8;
      q.setLineDash([14, 9]);
      q.beginPath();
      q.moveTo(140, y + 66);
      q.lineTo(140, y + 152);
      q.stroke();
      q.setLineDash([]);
      y += 180;
    }
    txt(q, R.boardSame, w / 2, y + 28, 34, '#ffd98a', 'center', 800, w - 50);
    if (st === 1 && m.enz === 2) {
      txt(q, R.tagGene, 40, y + 110, 40, '#8fe0ab', 'left', 900, w - 70);
      txt(q, R.tagOri, 40, y + 170, 40, '#d3b6f5', 'left', 900, w - 70);
    } else if (st === 1) {
      txt(q, R.tagGene, 40, y + 84, 34, '#8fe0ab', 'left', 900, w - 70);
      txt(q, R.tagOri, 40, y + 134, 34, '#d3b6f5', 'left', 900, w - 70);
    }
  });
  (board.mesh.material as THREE.MeshBasicMaterial).transparent = true;
  board.mesh.position.set(-1.52, 1.62, -0.42);
  g.add(board.mesh);
  mesh(g, vc, paint(0x8a97a3, ...[-1.8, -1.24].map((x) => cylG(0.016, 0.34, 'y', x, TY + 0.16, -0.45, 10))));

  // ── 움직이는 값 ──
  let gap1 = 0.5;
  let open = 0;
  let G = 0;
  let ins = 0;
  let near = 0;
  let spin = 0;
  let sr = 0;
  let sh = 0;
  let glow = 0;
  let prog = 0;
  const seat = (() => {
    const r = rng(23);
    return Array.from({ length: NG }, (_, i) => {
      const a = i * 2.39996;
      const q = Math.sqrt((i + 0.5) / NG) * 0.37;
      // 높이의 걸음을 각의 걸음(0.382바퀴)과 다르게 해서 한 줄로 몰리지 않게 한다
      return [Math.cos(a) * q, T0.y0 + 0.14 + ((i * 0.7548) % 1) * (T0.h - 0.4), (r() - 0.5) * 0.7] as [number, number, number];
    });
  })();

  /** 고리 위 칸 u 의 각(위에서 시계 방향). T = 칸 모두 */
  const turn = (u: number, N: number, T: number): number => (TAU * (u - N - (T - N - 1) / 2)) / T + spin;
  const lerpA = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  const drawOne = (dt: number): void => {
    const S = 0.165;
    gap1 = ease(gap1, joinedOne ? 0 : 0.42, dt, 4);
    const rec = REC[oneE]!;
    const outs = stuckOut(oneE);
    const y = 2.42;
    const left = 'GC' + rec[0]!;
    const right = rec[5]! + 'GC';
    const n = left.length + OVER + right.length;
    const x = (i: number): number => (i - (n - 1) / 2) * S + 0.16;
    const hh = S * 1.27;
    lad.begin();
    halo.begin();
    nick.begin();
    [...left].forEach((b, i) => {
      lad.base(b, x(i) - gap1 / 2, y + hh / 2, 0, 0, S, STRAND);
      lad.base(PAIR[b]!, x(i) - gap1 / 2, y - hh / 2, 0, Math.PI, S, STRAND2);
      lad.link(b, PAIR[b]!, x(i) - gap1 / 2, y + hh / 2, x(i) - gap1 / 2, y - hh / 2, 0, S);
    });
    for (let k = 0; k < OVER; k++) {
      const i = left.length + k;
      lad.base(outs[k]!, x(i) - gap1 / 2, y - hh / 2, 0, Math.PI, S, STRAND2);
      const b = picks[k] || '?';
      lad.base(b, x(i) + gap1 / 2, y + hh / 2, 0, 0, S, STRAND);
      if (gap1 < 0.03) lad.link(b, outs[k]!, x(i), y + hh / 2, x(i), y - hh / 2, 0, S);
    }
    [...right].forEach((b, j) => {
      const i = left.length + OVER + j;
      lad.base(b, x(i) + gap1 / 2, y + hh / 2, 0, 0, S, STRAND);
      lad.base(PAIR[b]!, x(i) + gap1 / 2, y - hh / 2, 0, Math.PI, S, STRAND2);
      lad.link(b, PAIR[b]!, x(i) + gap1 / 2, y + hh / 2, x(i) + gap1 / 2, y - hh / 2, 0, S);
    });
    lad.end();
    halo.end();
    nick.end();
  };

  const drawTwo = (dt: number, t: number): void => {
    const D = m.donor;
    const Nd = D.length;
    const Nr = m.ring.length;
    const dc = two.de >= 0 ? cutDonor(m, two.de) : { kind: 'oneSide' as const, at: [] as number[] };
    const frag = dc.kind === 'ok';
    const s1 = frag ? dc.at[0]! : -99;
    const s2 = frag ? dc.at[dc.at.length - 1]! : -99;
    const Ni = s2 - s1;
    open = ease(open, two.cut ? 1 : 0, dt, 5);
    ins = ease(ins, two.place === 1 ? 1 : 0, dt, 3.2);
    near = ease(near, two.place === 2 ? 1 : 0, dt, 4);
    G = ease(G, two.cut ? (two.place === 1 ? Ni : 8) : 0, dt, 4);
    spin = ease(spin, 0, dt, 4);
    sh = Math.max(0, sh - dt);
    glow = ease(glow, two.glued ? 1 : 0, dt, 2);
    const jx = sh > 0 ? Math.sin(t * 46) * 0.03 : 0;
    const jy = sh > 0 ? Math.cos(t * 37) * 0.018 : 0;
    const T = Nr + G;
    const r = (T * P) / TAU;
    // 고리가 커지면(보통의 긴 조각) 아래가 책상에 잠기지 않게 가운데를 올린다
    const cy = Math.max(CY, TY + 0.16 + r);
    const on =(u: number, inner: boolean): [number, number, number] => {
      const f = turn(u, Nr, T);
      const q = r + (inner ? -H / 2 : H / 2);
      return [Math.sin(f) * q + jx, cy + Math.cos(f) * q + jy, inner ? Math.PI - f : -f];
    };
    lad.begin();
    halo.begin();
    nick.begin();
    const isOri = (c0: number): boolean => c0 >= m.ori[0] && c0 < m.ori[1];
    const isGene = (c0: number): boolean => c0 >= m.gene[0] && c0 < m.gene[1];
    // 고리: 칸 u → 글자 (sr + 1 + u) mod Nr. 짝 가닥은 4 ~ Nr+3
    const rb = (u: number): number => (((sr + 1 + u) % Nr) + Nr) % Nr;
    const outer: [number, number, number][] = [];
    for (let u = 0; u < Nr; u++) {
      const p = on(u, false);
      outer.push(p);
      lad.base(m.ring[rb(u)]!, p[0], p[1], 0, p[2], P, isOri(rb(u)) ? ORI : RING);
    }
    for (let u = OVER; u < Nr + OVER; u++) {
      const p = on(u, true);
      const b = PAIR[m.ring[rb(u)]!]!;
      lad.base(b, p[0], p[1], 0, p[2], P, isOri(rb(u)) ? ORI : RING2);
      const o = u < Nr ? u : G < 0.05 ? u - Nr : -1;
      if (o >= 0) lad.link(m.ring[rb(o)]!, b, outer[o]![0], outer[o]![1], p[0], p[1], 0, P);
    }
    // 곧은 띠
    const cuts = two.cut || open > 0.02 ? dc.at : [];
    const pieceOf = (col: number, bottom: boolean): number => cuts.filter((s) => (bottom ? s + OVER : s) < col).length;
    const n = cuts.length;
    const k = smooth(0, 1, ins);
    const spot = (col: number, bottom: boolean): [number, number, number] => {
      const p = pieceOf(col, bottom);
      let x = (col - (Nd - 1) / 2) * P + (p - n / 2) * 0.13 * open;
      let y = DY + (bottom ? -H / 2 : H / 2);
      let a = bottom ? Math.PI : 0;
      if (frag && p > 0 && p < n) {
        // 유전자 조각: 고리의 열린 자리로 내려가 둥글게 휜다
        y -= near * (0.3 + Math.abs(Math.sin(t * 3)) * 0.05);
        const u = Nr + (col - s1 - 1) + (G - Ni) / 2;
        const q = on(u, bottom);
        x += (q[0] - x) * k;
        y += (q[1] - y) * k;
        a = lerpA(a, q[2], k);
        if (sh > 0) y += jy;
      } else x += (p === 0 ? -1 : 1) * 0.05 * k;
      return [x, y, a];
    };
    const top: [number, number, number][] = [];
    for (let i = 0; i < Nd; i++) {
      const p = spot(i, false);
      top.push(p);
      lad.base(D[i]!, p[0], p[1], 0, p[2], P, isGene(i) ? GENE : STRAND);
    }
    for (let i = 0; i < Nd; i++) {
      const p = spot(i, true);
      const b = PAIR[D[i]!]!;
      lad.base(b, p[0], p[1], 0, p[2], P, isGene(i) ? GENE : STRAND2);
      if (open < 0.05 || pieceOf(i, false) === pieceOf(i, true)) lad.link(D[i]!, b, top[i]![0], top[i]![1], p[0], p[1], 0, P);
      // 맞물린 끝: 조각의 짝 가닥(s2+1 ~ s2+4) ↔ 고리 바깥 가닥의 첫 네 칸
      else if (ins > 0.97 && i > s2 && i <= s2 + OVER) {
        const o = i - s2 - 1;
        lad.link(m.ring[rb(o)]!, b, outer[o]![0], outer[o]![1], p[0], p[1], 0, P);
      }
    }
    if (ins > 0.97)
      for (let j = 0; j < OVER; j++) {
        // 조각 위 가닥의 첫 네 칸 ↔ 고리 짝 가닥의 끝 네 칸
        const p = on(Nr + j, true);
        const q = top[s1 + 1 + j]!;
        lad.link(D[s1 + 1 + j]!, PAIR[m.ring[rb(Nr + j)]!]!, q[0], q[1], p[0], p[1], 0, P);
      }
    lad.end();
    // 알아보는 자리(쉬움): 색 바탕
    if (easy && !two.cut && open < 0.05) {
      const s = 1 + Math.sin(t * 4) * 0.06;
      for (let e = 0; e < m.enz; e++) {
        for (const at of sites(D, e)) halo.put((at + 2.5 - (Nd - 1) / 2) * P, DY, -0.03, 0, 6 * P, H * 2.75 * s, 0.05, ENZ_COL[e]);
        for (const at of sites(m.ring, e, true))
          for (let q = 0; q < 6; q++) {
            const f = turn((((at + q - sr - 1) % Nr) + Nr) % Nr, Nr, T);
            halo.put(Math.sin(f) * r, cy +Math.cos(f) * r, -0.03, -f, P * 1.12, H * 2.75 * s, 0.05, ENZ_COL[e]);
          }
      }
    }
    halo.end();
    // 끊긴 뼈대 네 곳: 빨강(아직) → 초록(이은 뒤)
    if (two.place === 1 && ins > 0.95) {
      const s = 0.052 * (two.glued ? 1.3 - glow * 0.5 : 1 + Math.sin(t * 7) * 0.18);
      for (const [u, inner] of [[Nr - 0.5, false], [Nr + Ni - 0.5, false], [Nr + OVER - 0.5, true], [OVER - 0.5, true]] as const) {
        const f = turn(u, Nr, T);
        const q = r + (inner ? -1 : 1) * (H / 2 + P * 0.66);
        nick.put(Math.sin(f) * q + jx, cy +Math.cos(f) * q + jy, 0.03, 0, s, s, s, two.glued ? OK_GREEN : 0xe23b2e);
      }
    }
    nick.end();
    tDonor.visible = two.place !== 1;
    tDonor.position.set(0, DY + 0.24, 0.02);
    tRing.visible = two.place !== 1;
    tNew.visible = two.place === 1 && two.glued;
    tNew.position.set(0, cy, 0.02);
    // 고리의 이름표는 글자를 덮지 않게 고리 아래에 둔다
    tRing.position.set(0, cy - r - 0.24, 0.02);
  };

  const drawThree = (dt: number, t: number): void => {
    if (run) prog = Math.min(1, prog + dt / 3.2);
    const got = where < 0 ? { germ: false, product: false } : grows(what, where);
    const n = run && got.germ ? 1 + Math.floor(smooth(0, 0.9, prog) * (NG - 1)) : where === 1 ? 1 : 0;
    germ.begin();
    loop.begin();
    bit.begin();
    drop.begin();
    for (let i = 0; i < n; i++) {
      const [sx, sy, sz] = seat[i]!;
      const x = T0.x + sx + Math.sin(t * 0.7 + i * 1.7) * 0.02;
      const y = sy + Math.cos(t * 0.6 + i * 2.1) * 0.015;
      const z = T0.r - 0.07 - Math.abs(sx) * 0.55 + sz * 0.05;
      germ.put(x, y, z, 0.35 * Math.sin(i * 2.7), 1);
      if (!run) continue;
      if (what !== 1) loop.put(x, y, z + 0.056, 0, 1);
      if (what === 2 || (what === 1 && i === 0)) bit.put(x, y, z + 0.058, i, 1);
    }
    if (run && where === 0)
      for (let i = 0; i < 6; i++) {
        const [sx, sy] = seat[i * 5]!;
        const y = sy + Math.sin(t * 0.8 + i) * 0.03;
        if (what !== 1) loop.put(T0.x + sx, y, T0.r - 0.06 - Math.abs(sx) * 0.55, 0, 1.5);
        if (what) bit.put(T0.x + sx, y, T0.r - 0.058 - Math.abs(sx) * 0.55, i, 1.5);
      }
    const full = got.product && run ? smooth(0.35, 1, prog) : 0;
    if (full > 0)
      for (let i = 0; i < 40; i++) {
        const a = i * 2.39996 + 0.7;
        const q = Math.sqrt((i * 0.37) % 1) * 0.42;
        if (i / 40 < full) drop.put(T0.x + Math.cos(a) * q, T0.y0 + 0.08 + ((i * 0.7548 + t * 0.05) % 1) * (T0.h - 0.3), T0.r - 0.03 - Math.abs(Math.cos(a) * q) * 0.55, 0, 1);
      }
    germ.end();
    loop.end();
    bit.end();
    drop.end();
    liquid.visible = full > 0.01;
    liquid.position.set(1.18, TY + 0.045, -0.1);
    liquid.scale.set(1, Math.max(0.001, full * 0.52), 1);
    items.forEach((q, i) => (q.visible = i === what));
  };

  return {
    group: g,
    setStage(s, e) {
      st = s;
      easy = e;
      m = MOLS[e ? 0 : 1]!;
      dna.visible = s < 2;
      rack.visible = s < 2;
      lab3.visible = s === 2;
      tDonor.visible = tRing.visible = tNew.visible = false;
      open = G = ins = near = spin = sh = glow = 0;
      gap1 = 0.42;
      prog = 0;
      run = false;
      board.redraw();
    },
    one(e, p, j) {
      oneE = e;
      picks = p;
      joinedOne = j;
    },
    two(v) {
      if (v.re >= 0) {
        const to = cutRing(m, v.re).at;
        if (to !== sr) {
          // 새 자리가 위로 오게 돌린다(그림은 이어지고 값만 풀린다)
          const N = m.ring.length;
          const d = (((to - sr) % N) + N) % N;
          spin += (TAU * (d > N / 2 ? d - N : d)) / N;
          sr = to;
        }
      }
      two = v;
    },
    shake() {
      sh = 1.3;
    },
    three(a, b, r, l) {
      if (!r || !run) prog = 0;
      what = a;
      where = b;
      run = r;
      if (l.join() !== log.join()) {
        log = [...l];
        board.redraw();
      }
    },
    links: () => [lad.links, lad.wrong],
    grown: () => clamp01(prog),
    update(dt, t) {
      if (st === 0) drawOne(dt);
      else if (st === 1) drawTwo(dt, t);
      else drawThree(dt, t);
    }
  };
}
