// semi-korea 우리나라 반도체 — 카드(일어난 일)를 알맞은 자리에 놓는 연도 띠(값 표 E1-053·058·078·079). 쉬움 = 두 장, 보통 = 네 장.
// 모형: 작업 책상 위에서 집게 팔이 트랜지스터를 하나씩 조립대에 옮긴다(단순하게 그린 모형 — 실제 공장의 모습이 아니다).
// 실패: 자리가 다름(카드는 놓이지 않는다).

import * as THREE from 'three';
import { type Ctx, type Part, Board, StationLab, boxG, cylG, frameOf, light, mergeGeos, plinth, register, rigid, rodG, standBoard, D_COLOR } from '../common';
import { E_KOREA as E, STATIONS } from '../data';
import { SLOTS } from '../zone';
import { INK, text } from '../sym';

const EASY = [2, 3];

export function buildKorea(c: Ctx): Part {
  const t = STATIONS['semi-korea'];
  const s = SLOTS['semi-korea'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  /** placed[자리] = 카드 번호(E.items 차례), −1 = 빔 */
  const S = { easy: true, card: -1, placed: [-1, -1] };

  // ── 작업 책상 ──
  const D = 0.3;
  f.S(boxG(2.1, 0.05, 0.72, 0, D - 0.025, 0.18), M.wood);
  f.S(mergeGeos([-0.96, 0.96].flatMap((x) => [-0.12, 0.48].map((z) => boxG(0.06, D - 0.05, 0.06, x, (D - 0.05) / 2, z)))), M.steel);
  const TX0 = -0.62;
  const JX0 = 0.2;
  const TZ = 0.26;
  f.S(boxG(0.56, 0.025, 0.3, TX0, D + 0.0125, TZ), M.steel);
  f.S(boxG(0.86, 0.05, 0.3, JX0 + 0.3, D + 0.025, TZ), M.pcb);
  const trG = (): THREE.Group =>
    rigid([
      [mergeGeos([new THREE.CylinderGeometry(0.045, 0.045, 0.09, 20, 1, false, Math.PI / 2, Math.PI).translate(0, 0.125, 0), boxG(0.09, 0.09, 0.022, 0, 0.125, 0.01)]), M.black],
      [mergeGeos([-0.028, 0, 0.028].map((d) => rodG([d, 0, 0.004], [d, 0.082, 0.004], 0.005, 6))), M.lead]
    ]);
  const N = 4;
  const trs = Array.from({ length: N }, () => {
    const g = trG();
    f.g.add(g);
    return g;
  });
  const fromOf = (i: number): THREE.Vector3 => new THREE.Vector3(TX0 - 0.195 + i * 0.13, D + 0.025, TZ);
  const toOf = (i: number): THREE.Vector3 => new THREE.Vector3(JX0 + i * 0.2, D + 0.05, TZ);
  // 집게: 뒤쪽 가로대에 매달려 움직인다
  const RY = 0.8;
  f.S(mergeGeos([boxG(1.9, 0.035, 0.035, 0, RY, TZ - 0.2), boxG(0.04, RY - D, 0.04, -0.93, (RY + D) / 2, TZ - 0.2), boxG(0.04, RY - D, 0.04, 0.93, (RY + D) / 2, TZ - 0.2)]), M.steel);
  const head = rigid([[mergeGeos([boxG(0.09, 0.07, 0.09, 0, RY, TZ - 0.2), boxG(0.04, 0.03, 0.2, 0, RY, TZ - 0.09)]), M.blue]]);
  const rod = new THREE.Mesh(cylG(0.01, 0.01, 1, 0, 0, TZ, 10), M.lead);
  const claw = rigid([[mergeGeos([boxG(0.14, 0.02, 0.05, 0, 0, TZ), boxG(0.012, 0.07, 0.05, -0.058, -0.035, TZ), boxG(0.012, 0.07, 0.05, 0.058, -0.035, TZ)]), M.dark]]);
  f.g.add(head, rod, claw);
  // 이름표는 집게가 지나는 길(상자·조립대 위)을 비켜 책상 앞면에 둔다
  f.label(t.labels.bench!, -0.06, 0.15, 0.555);
  f.label(t.labels.jig!, JX0 + 0.3, 0.27, 0.555);
  f.label(t.labels.tr!, TX0, 0.27, 0.555);

  const cards = (): number[] => (S.easy ? EASY : [0, 1, 2, 3]);
  const board = new Board(1280, 420, 2.1, 0.69, (g, W, H) => {
    g.fillStyle = c.bright ? '#f4f1fa' : '#d3cfdd';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#8a5cc4';
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
    const n = S.placed.length;
    const w = (W - 60) / n;
    g.fillStyle = '#8a5cc4';
    g.fillRect(40, 96, W - 80, 10);
    S.placed.forEach((k, i) => {
      const x = 30 + i * w;
      const cx = x + w / 2;
      g.fillStyle = k >= 0 ? '#3f9a52' : '#8a5cc4';
      g.beginPath();
      g.arc(cx, 101, 18, 0, 7);
      g.fill();
      text(g, S.easy ? E.easySeats[i]! : k >= 0 ? E.years[k]! : E.seatsHard[i]!, cx, 50, n > 2 ? 36 : 46, k >= 0 || S.easy ? INK : '#6d6580', 'center', w - 20);
      g.fillStyle = k >= 0 ? '#ffffff' : 'rgba(255,255,255,.45)';
      g.fillRect(x + 12, 140, w - 24, 244);
      g.strokeStyle = k >= 0 ? '#3f9a52' : '#a99cbd';
      g.lineWidth = k >= 0 ? 7 : 4;
      if (k < 0) g.setLineDash([14, 12]);
      g.strokeRect(x + 12, 140, w - 24, 244);
      g.setLineDash([]);
      if (k < 0) return;
      // 카드 글을 칸 너비에 맞춰 나눈다
      const fs = n > 2 ? 34 : 42;
      g.font = `800 ${fs}px sans-serif`;
      const lines: string[] = [];
      let cur = '';
      for (const word of E.items[k]!.split(' ')) {
        const next = cur ? `${cur} ${word}` : word;
        if (g.measureText(next).width > w - 60 && cur) {
          lines.push(cur);
          cur = word;
        } else cur = next;
      }
      lines.push(cur);
      lines.forEach((q, j) => text(g, q, cx, 262 + (j - (lines.length - 1) / 2) * fs * 1.3, fs, INK, 'center', w - 40));
    });
  });
  standBoard(c, f, board, 0, 2.1, 0.69, { lz: -0.62, y: 1.2 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });
  const show = (): void => board.sync([S.easy, ...S.placed].join());

  let cp: ReturnType<StationLab['pick']> | null = null;
  let sp: ReturnType<StationLab['pick']> | null = null;
  const pickCard = (l: StationLab, i: number): void => {
    S.card = cards()[i]!;
    l.wipe();
    l.info(E.picked);
  };
  const put = (l: StationLab, seat: number): void => {
    if (S.placed[seat]! >= 0) return;
    if (S.card < 0) return l.info(E.pickFirst);
    if (cards()[seat] !== S.card) return l.fail(S.easy ? E.wrongEasy : E.wrongHard, E.hint);
    S.placed[seat] = S.card;
    const k = S.card;
    S.card = -1;
    show();
    if (S.placed.every((v) => v >= 0)) l.win(E.ok);
    else l.info(E.right[k]!);
  };
  // 보통에서는 카드 단추의 차례를 섞는다
  const MIX = [2, 0, 3, 1];
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(2.7, 1.45, 0.68),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      S.easy = l.easy;
      const list = cards();
      const ord = l.easy ? [1, 0] : MIX;
      cp = l.pick(host, E.cards, ord.map((k) => E.items[list[k]!]!), 'card', (i) => pickCard(l, ord[i]!), '100%');
      sp = l.pick(host, E.seats, l.easy ? E.easySeats : E.seatsHard, 'seat', (i) => put(l, i), '44%');
    },
    paint() {
      const list = cards();
      const ord = S.easy ? [1, 0] : MIX;
      cp?.set(ord.findIndex((k) => list[k] === S.card));
      cp?.list.forEach((b, i) => {
        const d = S.placed.includes(list[ord[i]!]!);
        b.classList.toggle('done', d);
        b.disabled = d;
      });
      sp?.list.forEach((b, i) => {
        const d = S.placed[i]! >= 0;
        b.classList.toggle('done', d);
        b.disabled = d;
      });
    },
    reset(l) {
      Object.assign(S, { easy: l.easy, card: -1, placed: cards().map(() => -1) });
      show();
    },
    demo(l) {
      cards().forEach((_, i) => {
        l.after(1 + i * 2.6, () => pickCard(l, i));
        l.after(2.2 + i * 2.6, () => put(l, i));
      });
      l.after(4.5 + cards().length * 2.6, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { easy: true, card: -1, placed: [2, 3] });
      show();
    },
    closed() {
      cp = sp = null;
    },
    state: () => ({ card: S.card, placed: S.placed.join('/') })
  });
  lab.s.idle();
  register(c, f, lab, 1.6);

  // 집게의 차례: 넷을 옮긴 뒤 한 번 쉬고 처음부터
  let clock = 0;
  const STEP = 3.2;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const p = new THREE.Vector3();
  const HI = 0.66;
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      clock = (clock + dt) % (STEP * (N + 1));
      const i = Math.floor(clock / STEP);
      const k = (clock % STEP) / STEP;
      const j = Math.min(i, N - 1);
      a.copy(fromOf(j));
      b.copy(toOf(j));
      const sm = (v: number): number => {
        const q = Math.min(1, Math.max(0, v));
        return q * q * (3 - 2 * q);
      };
      // 0~.15 가로로 와서 · .15~.3 내려가 잡고 · .3~.45 올리고 · .45~.7 옮기고 · .7~.85 내려놓고 · .85~1 올린다
      const prev = j ? toOf(j - 1) : p.set(0, 0, TZ);
      const x = i >= N ? lerpX(toOf(N - 1).x, 0, sm(k)) : k < 0.15 ? lerpX(prev.x, a.x, sm(k / 0.15)) : lerpX(a.x, b.x, sm((k - 0.45) / 0.25));
      const base = k < 0.45 ? a.y : b.y;
      const low = base + 0.18;
      const down = i >= N ? 0 : k < 0.45 ? sm((k - 0.15) / 0.13) - sm((k - 0.32) / 0.13) : sm((k - 0.7) / 0.12) - sm((k - 0.86) / 0.13);
      const cy = HI + (low - HI) * down;
      head.position.x = x;
      claw.position.set(x, cy, 0);
      rod.position.set(x, cy, 0);
      rod.scale.y = RY - cy;
      trs.forEach((g, q) => {
        if (q === i && k >= 0.3 && k < 0.84) g.position.set(x, cy - 0.18, TZ);
        else g.position.copy(q < i || (q === i && k >= 0.84) ? toOf(q) : fromOf(q));
      });
    }
  };
}
const lerpX = (u: number, v: number, t: number): number => u + (v - u) * t;
