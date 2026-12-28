// gene-dna — 빈 가로대에 짝 글자를 넣고 두 가닥을 감아 올린다. 짝은 dna.ts 의 PAIR, 자리는 helixPoint(오른쪽 감김, 두 가닥 사이 각 130도 → 큰 홈·작은 홈).
// 뼈대에 끼운 화살표가 가닥의 방향이다: 한 가닥은 위로, 짝 가닥은 아래로. 엑스선 사진은 간단한 그림으로만 보인다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, canvasTex, ease, tagSheet, txt, A_COLOR, STRAND, STRAND2 } from '../common';
import { EXP, LETTERS, STATIONS, fill } from '../data';
import { BASES, PAIR, PER_TURN, PHASE, Pool, Sticks, colOf, helixPoint, letterMats, paired } from '../dna';
import type { Slot } from '../zone';
import { type Pt, type Seg, Lab, Letters, addRow, boxG, cylG, frameG, paint, pickSeg, sphG, stage } from '../kit';

const D = EXP.dna;
const T = STATIONS['gene-dna'];
/** 짝 수, 한 칸 높이, 반지름, 맨 아래 높이 */
const N = 20;
const DY = 0.07;
const R = 0.27;
const Y0 = 0.14;
/** 한 가닥의 글자(아래에서 위로) — 체험용으로 정했다 */
const SEQ = 'ATGCCGTAATGCTACGGATC';
/** 빈 가로대(쉬움·보통, 아래에서부터 0) */
const BLANK = [[3, 9, 15], [2, 6, 10, 13, 17]];
/** 뼈대에 화살표를 끼우는 칸 */
const ARROWS = [2, 7, 12, 17];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W } = st;
  st.put(paint(0x6a5a86, cylG(0.4, 0.04, 'y', 0, 0.02, 0, 48)), paint(0xb9a5dc, cylG(0.37, 0.015, 'y', 0, 0.047, 0, 48)));

  const mat = c.M.inst;
  const beads = new Sticks(g, sphG(0.5, 0, 0, 0, 12), mat, N * 2);
  const links = new Sticks(g, cylG(0.5, 1, 'y', 0, 0, 0, 8), mat, (N - 1) * 2);
  const halves = new Sticks(g, boxG(1, 1, 1), mat, N * 2);
  // 화살촉: 뼈대 안의 여덟 + 양 끝 둘
  const heads = new Sticks(g, new THREE.ConeGeometry(0.5, 1, 14), mat, ARROWS.length * 2 + 2);
  for (let i = 0; i < N * 2; i++) beads.color(i, i < N ? STRAND : STRAND2);
  for (let i = 0; i < (N - 1) * 2; i++) links.color(i, i < N - 1 ? STRAND : STRAND2);
  const NA = ARROWS.length;
  for (let i = 0; i < NA * 2 + 2; i++) heads.color(i, i < NA || i === NA * 2 ? STRAND : STRAND2);
  const disc = new THREE.CircleGeometry(0.5, 20);
  const discs = letterMats().map((m) => new Pool(g, disc, m, N * 2));

  // 가로대 번호 자(왼쪽)
  const ruler = new Board(110, 1100, 0.14, 1.4, (q, w, h) => {
    q.fillStyle = '#2b2040';
    q.fillRect(0, 0, w, h);
    const u = h / N;
    for (let i = 0; i < N; i++) {
      const on = blanks().includes(i);
      if (on) {
        q.fillStyle = '#f2c230';
        q.fillRect(6, h - (i + 1) * u + 4, w - 12, u - 8);
      }
      txt(q, String(i + 1), w / 2, h - (i + 0.5) * u + 2, 40, on ? '#22182f' : '#d8cdea', 'center', 900);
    }
  });
  ruler.mesh.position.set(-0.56, Y0 + (N / 2 - 0.5) * DY, 0);
  g.add(ruler.mesh);

  // 엑스선 사진을 간단히 그린 그림(가운데 X 꼴로 놓인 짧은 띠)
  const film = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.46),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(384, 384, (q) => {
        q.fillStyle = '#e8e6ea';
        q.fillRect(0, 0, 384, 384);
        const gr = q.createRadialGradient(192, 192, 10, 192, 192, 190);
        gr.addColorStop(0, 'rgba(40,36,48,.9)');
        gr.addColorStop(0.16, 'rgba(120,114,130,.35)');
        gr.addColorStop(1, 'rgba(120,114,130,0)');
        q.fillStyle = gr;
        q.fillRect(0, 0, 384, 384);
        q.fillStyle = 'rgba(40,36,48,.82)';
        for (const sx of [-1, 1])
          for (const sy of [-1, 1])
            for (const k of [1, 2, 3, 5]) {
              q.beginPath();
              q.ellipse(192 + sx * k * 17, 192 + sy * k * 27, 20 - k * 1.2, 6.5, 0, 0, 7);
              q.fill();
            }
        for (const sy of [-1, 1]) {
          q.beginPath();
          q.ellipse(192, 192 + sy * 172, 62, 12, 0, 0, 7);
          q.fill();
        }
      })
    })
  );
  film.position.set(0.93, 0.52, -0.1);
  g.add(film);
  st.put(...frameG(0.93, 0.52, -0.1, 0.46, 0.46));
  st.tg(T.labels.film!, 0.93, 0.2, -0.05);

  const tag = (t: string, color: number): THREE.Mesh => {
    const m = tagSheet([{ text: t, pos: [0, 0, 0], color }], 0.05);
    g.add(m);
    return m;
  };
  const tUp = tag(T.labels.up!, STRAND);
  const tDown = tag(T.labels.down!, STRAND2);
  // 홈 이름: 다 감긴 꼴(spin 0)에서 오른쪽 가장자리를 지나는 두 가닥 사이의 높이
  const grooves = new THREE.Group();
  g.add(grooves);
  {
    const step = (Math.PI * 2) / PER_TURN;
    const mid = (N - 1) / 2;
    // 이름표가 선 오른쪽 가장자리(+x)를 첫 가닥은 mid 에서, 짝 가닥은 그 위 (360° − PHASE) 와 아래 PHASE 만큼에서 지난다
    const big = mid + (Math.PI * 2 - PHASE) / step / 2;
    const small = mid - PHASE / step / 2;
    const items: [string, number][] = [[T.labels.major!, big], [T.labels.minor!, small]];
    grooves.add(tagSheet(items.map(([text, i]) => ({ text, pos: [0.47, Y0 + i * DY, 0.1] as Pt, color: A_COLOR })), 0.055));
  }

  // ── 상태 ──
  let one = false; // 한 가닥만 감는 중
  let want = 0;
  let w = 1;
  let spin = 0;
  let after: (() => void) | null = null;
  let strands = 0;
  let side = 0;
  let segS: Seg | null = null;
  let segT: Seg | null = null;
  const blanks = (): number[] => (lab?.on ? BLANK[lab.easy ? 0 : 1]! : []);
  const touch = (): void => {
    lab.user();
    loose();
  };
  /** 감은 것을 푼다 */
  const loose = (): void => {
    want = 0;
    one = false;
    after = null;
  };
  const pick = [0, 1].map((k) => new Letters(BLANK[k]!.length, BASES, touch, () => {}));
  const hosts: HTMLElement[] = [];
  const cur = (): Letters => pick[lab.easy ? 0 : 1]!;
  const go = (): void => {
    const L = cur();
    const B = blanks();
    const none = L.pick.indexOf(-1);
    if (none >= 0) return void lab.res?.set('info', fill(D.empty, { 수: B[none]! + 1 }));
    const ok = L.pick.map((k, i) => paired(BASES[k]!, SEQ[B[i]!]!));
    ok.forEach((v, i) => L.mark(i, v ? 'good' : 'bad'));
    const bad = ok.indexOf(false);
    if (bad >= 0) {
      const b = SEQ[B[bad]!]!;
      return void lab.res?.set('bad', fill(D.bad, { 수: B[bad]! + 1, 가: b, 나: PAIR[b]! }));
    }
    want = side ? 1 : -1;
    one = strands === 0;
    after = () => {
      if (one) lab.res?.set('bad', D.one);
      else if (!side) lab.res?.set('bad', D.left);
      else lab.win(D.ok);
    };
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: { ...D, easy: `${D.easy} ${fill(D.hint, { 가: 'A', 나: PAIR.A!, 다: 'G', 라: PAIR.G! })}.` },
    notes: ['simple', LETTERS, D.note],
    view: { pos: W(0.1, 1.05, 2.85), target: W(0, 0.66, 0) },
    bubbleY: st.top + 1.9,
    controls: (p) => {
      p.body.appendChild(Object.assign(document.createElement('div'), { className: 'gn-sec', textContent: D.fillT }));
      hosts.length = 0;
      pick.forEach((L, k) => {
        const h = p.body.appendChild(document.createElement('div'));
        L.ui(h, k ? 'n' : 'b');
        BLANK[k]!.forEach((q, i) => L.name(i, fill(D.row, { 수: q + 1, 가: SEQ[q]! })));
        hosts.push(h);
      });
      segS = pickSeg(p, D.strands, D.strandL, 'str', (i) => {
        touch();
        strands = i;
        segS?.set(i);
      });
      segT = pickSeg(p, D.turn, D.turnL, 'turn', (i) => {
        touch();
        side = i;
        segT?.set(i);
      });
      addRow(p, btn(D.go, 'go', () => (touch(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      pick.forEach((L) => L.clear());
      strands = side = 0;
      segS?.set(0);
      segT?.set(0);
      loose();
      if (!lab?.on) want = 1;
      hosts.forEach((h, k) => h.classList.toggle('gn-hide', (k === 0) !== lab.easy));
      ruler.redraw();
    },
    demo: () => {
      const B = blanks();
      B.forEach((q, i) => lab.after(1 + i * 0.9, () => cur().set(i, BASES.indexOf(PAIR[SEQ[q]!] as 'A'))));
      const t0 = 1.2 + B.length * 0.9;
      lab.after(t0, () => ((strands = 1), segS?.set(1)));
      lab.after(t0 + 0.9, () => ((side = 1), segT?.set(1)));
      lab.after(t0 + 1.8, go);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segS = segT = null;
      hosts.length = 0;
    }
  });
  want = w = 1;
  ruler.redraw();

  const at = (i: number, k: 0 | 1): Pt => {
    const p = helixPoint(i, N, k, w, R, DY, spin);
    return [p[0], p[1] + Y0, p[2]];
  };
  /** 짝 가닥의 글자(빈 곳은 고른 글자, 아직이면 빈 글) */
  const mate = (i: number): string => {
    const q = blanks().indexOf(i);
    return q < 0 ? PAIR[SEQ[i]!]! : (BASES[cur().pick[q]!] ?? '');
  };

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      w = Math.abs(want - w) < 0.004 ? want : ease(w, want, d, 2.6);
      spin = lab.on ? ease(Math.atan2(Math.sin(spin), Math.cos(spin)), 0, d, 5) : spin + d * 0.35;
      if (after && w === want) {
        const f = after;
        after = null;
        f();
      }
      const both = !one;
      discs.forEach((q) => q.begin());
      const P: Pt[][] = [[], []];
      for (let i = 0; i < N; i++) {
        const a = at(i, 0);
        const b = at(i, 1);
        P[0]!.push(a);
        P[1]!.push(b);
        const r = 0.052;
        const up = (p: Pt): Pt => [p[0], p[1] + r, p[2]];
        beads.set(i, a, up(a), r);
        beads.set(N + i, b, up(b), both ? r : 0);
        const L = [SEQ[i]!, mate(i)];
        const ok = !L[1] || paired(L[0]!, L[1]);
        // 짝이 맞으면 가운데에서 맞닿고, 맞지 않으면 벌어진다
        const reach = ok ? 0.492 : 0.4;
        [a, b].forEach((p, k) => {
          const o = k ? a : b;
          const m = [0, 1, 2].map((q) => p[q]! + (o[q]! - p[q]!) * reach) as Pt;
          const on = k === 0 || both;
          const got = L[k]!;
          halves.color(k * N + i, got ? colOf(got) : 0xb9b3c4);
          halves.set(k * N + i, p, m, on ? (got ? 0.04 : 0.016) : 0);
          const t = [0, 1, 2].map((q) => p[q]! + (o[q]! - p[q]!) * 0.27) as Pt;
          if (on) discs[got ? BASES.indexOf(got as 'A') : 4]!.put(t[0], t[1], t[2] + 0.034, 0, 0.066);
        });
      }
      discs.forEach((q) => q.end());
      for (let k = 0 as 0 | 1; k < 2; k++) {
        const Q = P[k]!;
        const on = k === 0 || both;
        for (let i = 0; i < N - 1; i++) links.set(k * (N - 1) + i, Q[i]!, Q[i + 1]!, on ? 0.034 : 0);
        ARROWS.forEach((q, j) => {
          const [a, b] = k ? [Q[q + 1]!, Q[q]!] : [Q[q]!, Q[q + 1]!];
          heads.set(k * NA + j, a, b, on ? 0.088 : 0);
        });
        // 가닥의 끝 화살촉
        const e = k ? Q[0]! : Q[N - 1]!;
        const f = k ? Q[1]! : Q[N - 2]!;
        const dir = [0, 1, 2].map((q) => (e[q]! - f[q]!) * 1.2) as Pt;
        const tip: Pt = [e[0] + dir[0] * 0.35, e[1] + dir[1], e[2] + dir[2] * 0.35];
        heads.set(NA * 2 + k, e, tip, on ? 0.1 : 0);
      }
      for (const q of [beads, links, halves, heads]) q.flush();
      const top = P[0]![N - 1]!;
      const low = P[1]![0]!;
      tUp.position.set(top[0] < 0 ? -0.42 : 0.42, top[1] + 0.13, 0.05);
      tDown.position.set(low[0] < 0 ? -0.46 : 0.46, 0.09, 0.3);
      tUp.visible = lab.on;
      tDown.visible = lab.on && both;
      grooves.visible = lab.on && want === 1 && w > 0.97 && both;
    },
    dispose: () => lab.dispose()
  };
}
