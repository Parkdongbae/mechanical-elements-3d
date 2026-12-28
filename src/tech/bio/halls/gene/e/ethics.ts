// gene-ethics — 쟁점 카드 벽(여섯 장). 고른 카드가 앞으로 나오고, 앞의 읽는 판에 좋은 점과 걱정되는 점이 같은 크기로 나란히 보인다.
// 정답·점수·결론이 없다: 고른 줄에 맞음/틀림 표시를 하지 않고, 양쪽에서 한 줄씩 골랐는지만 본다. 적은 글은 저장하지 않는다(창을 닫으면 지워진다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, el, txt } from '../common';
import { CARDS, EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, Plates, addRow, boxG, cylG, paint, pickSeg, stage } from '../kit';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const D = EXP.ethics;
const T = STATIONS['gene-ethics'];
const COL = [0x8a5ac0, 0x3f7fd0, 0xb8743a, 0x3a9f7e, 0xc0587e, 0x5f6f86];
const GOOD = '#2f6fb0';
const CARE = '#a8683a';

/** 카드 그림(색 하나로 그린 단순한 꼴) */
function icon(q: CanvasRenderingContext2D, i: number, x: number, y: number, r: number): void {
  q.save();
  q.translate(x, y);
  q.lineWidth = r * 0.13;
  q.lineCap = 'round';
  const disc = (a: number, b: number, k: number): void => {
    q.beginPath();
    q.arc(a * r, b * r, k * r, 0, 7);
    q.fill();
  };
  const line = (...p: number[]): void => {
    q.beginPath();
    q.moveTo(p[0]! * r, p[1]! * r);
    for (let k = 2; k < p.length; k += 2) q.lineTo(p[k]! * r, p[k + 1]! * r);
    q.stroke();
  };
  if (i === 0) {
    // 같은 꼴 둘
    for (const a of [-0.55, 0.55]) {
      disc(a, -0.4, 0.26);
      q.beginPath();
      q.ellipse(a * r, 0.42 * r, 0.38 * r, 0.42 * r, 0, Math.PI, 0);
      q.fill();
    }
  } else if (i === 1) {
    // 두 가닥과 고치는 한 칸
    for (const s of [-1, 1]) {
      q.beginPath();
      for (let k = 0; k <= 30; k++) q.lineTo((-0.95 + (k / 30) * 1.9) * r, s * Math.sin((k / 30) * Math.PI * 2 + 0.4) * 0.45 * r);
      q.stroke();
    }
    q.lineWidth = r * 0.09;
    q.strokeRect(0.12 * r, -0.62 * r, 0.42 * r, 1.24 * r);
  } else if (i === 2) {
    // 발자국
    disc(0, 0.3, 0.4);
    for (const [a, b] of [[-0.52, -0.12], [-0.2, -0.46], [0.2, -0.46], [0.52, -0.12]] as const) disc(a, b, 0.19);
  } else if (i === 3) {
    // 새싹
    line(0, 0.8, 0, -0.1);
    for (const s of [-1, 1]) {
      q.beginPath();
      q.ellipse(s * 0.4 * r, -0.3 * r, 0.44 * r, 0.22 * r, s * -0.5, 0, 7);
      q.fill();
    }
    line(-0.6, 0.8, 0.6, 0.8);
  } else if (i === 4) {
    // 높이가 다른 발판 셋
    [0.25, 0.6, 1.0].forEach((h, k) => {
      q.fillRect((-0.85 + k * 0.6) * r, (0.8 - h) * r, 0.5 * r, h * r);
      disc(-0.6 + k * 0.6, 0.8 - h - 0.24, 0.17);
    });
  } else {
    // 시계
    q.beginPath();
    q.arc(0, 0, 0.75 * r, 0, 7);
    q.stroke();
    line(0, -0.42, 0, 0, 0.34, 0.16);
  }
  q.restore();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const BZ = -0.5;
  st.put(
    paint(0x5f5670, boxG(2.3, 1.12, 0.04, 0, 1.19, BZ - 0.04), ...[-1, 1].flatMap((k) => [cylG(0.025, 0.66, 'y', k * 0.95, 0.33, BZ - 0.04, 12), boxG(0.12, 0.02, 0.3, k * 0.95, 0.01, BZ - 0.04)])),
    paint(0xe9e2f2, boxG(2.2, 1.02, 0.01, 0, 1.19, BZ - 0.015)),
    paint(0x5f5670, boxG(0.9, 0.025, 0.2, 0, 0.013, 0.22))
  );
  tg(T.labels.wall!, -0.86, 1.81, BZ);

  let cur = 0;
  let good = -1;
  let care = -1;
  const home = (i: number): [number, number, number] => [-0.72 + (i % 3) * 0.72, i < 3 ? 1.44 : 0.95, BZ];
  const wall = new Plates(
    g,
    6,
    0.66,
    0.44,
    (q, i, w, h) => {
      q.fillStyle = css(COL[i]!);
      q.fillRect(0, 0, w, h);
      q.fillStyle = '#fdfaff';
      roundRect(q, 10, 10, w - 20, h - 20, 12);
      q.fill();
      q.fillStyle = q.strokeStyle = css(COL[i]!);
      icon(q, i, w / 2, h * 0.38, h * 0.22);
      txt(q, CARDS[i]!.t, w / 2, h * 0.8, 46, '#2b2040', 'center', 900, w - 40);
    },
    0,
    520
  );
  // 읽는 판: 좋은 점과 걱정되는 점이 같은 너비·같은 글자 크기
  const page = new Board(1500, 560, 1.86, 0.694, (q, w, h) => {
    const C = CARDS[cur]!;
    q.fillStyle = '#2b2040';
    q.fillRect(0, 0, w, h);
    q.fillStyle = css(COL[cur]!);
    q.fillRect(0, 0, w, 92);
    txt(q, C.t, w / 2, 48, 58, '#ffffff', 'center', 900, w - 60);
    [
      { t: D.good, rows: C.good, col: GOOD, sel: good },
      { t: D.care, rows: C.care, col: CARE, sel: care }
    ].forEach((p, k) => {
      const x = 24 + k * (w / 2);
      const pw = w / 2 - 48;
      q.fillStyle = p.col;
      roundRect(q, x, 112, pw, 66, 16);
      q.fill();
      txt(q, p.t, x + pw / 2, 147, 44, '#ffffff', 'center', 900);
      p.rows.forEach((r, i) => {
        const y = 190 + i * 144;
        q.fillStyle = p.sel === i ? '#ffe9a8' : '#f7f2fc';
        roundRect(q, x, y, pw, 134, 14);
        q.fill();
        wrap(q, r, pw - 40).forEach((l, j, a) => txt(q, l, x + 20, y + 67 + (j - (a.length - 1) / 2) * 44, 36, '#2b2040', 'left', 800, pw - 34));
      });
    });
    txt(q, C.ask, w / 2, h - 38, 38, '#ffd9e6', 'center', 900, w - 60);
  });
  page.mesh.position.set(0, 0.36, 0.2);
  page.mesh.rotation.x = -0.18;
  g.add(page.mesh);
  const backG = new THREE.Mesh(boxG(1.9, 0.734, 0.02, 0, 0, -0.012), c.M.frame);
  page.mesh.add(backG);

  // ── 체험 ──
  let segC: Seg | null = null;
  let cols: HTMLElement[] = [];
  let rows: HTMLButtonElement[][] = [[], []];
  let ask: HTMLElement | null = null;
  let link: HTMLElement | null = null;
  let mineBox: HTMLElement | null = null;
  let ta: HTMLTextAreaElement | null = null;
  const sync = (): void => {
    const C = CARDS[cur]!;
    [C.good, C.care].forEach((r, k) =>
      rows[k]!.forEach((b, i) => {
        b.textContent = r[i]!;
        const on = (k ? care : good) === i;
        b.className = on ? 'sel' : '';
        b.setAttribute('aria-pressed', String(on));
      })
    );
    if (ask) ask.textContent = `${D.think} — ${C.ask}`;
    if (link) link.textContent = `${D.link}: ${C.link}`;
    page.redraw();
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = home(i);
      wall.to(i, i === cur ? [x, y + 0.02, z + 0.14] : [x, y, z]);
    }
  };
  const setCard = (i: number): void => {
    cur = i;
    good = care = -1;
    segC?.set(i);
    sync();
  };
  const choose = (k: number, i: number): void => {
    if (k) care = care === i ? -1 : i;
    else good = good === i ? -1 : i;
    sync();
  };
  const finish = (): void => {
    if (good < 0) return void lab.res?.set('info', D.noGood);
    if (care < 0) return void lab.res?.set('info', D.noCare);
    if (!lab.easy && !(ta?.value ?? '').trim()) return void lab.res?.set('info', D.noMine);
    lab.win(D.ok);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [D.note],
    view: { pos: W(0, 1.25, 2.85), target: W(0, 0.82, -0.1) },
    bubbleY: st.top + 2.1,
    controls: (p) => {
      segC = pickSeg(p, D.pick, CARDS.map((q) => q.t), 'c', (i) => (lab.user(), setCard(i)));
      const two = p.body.appendChild(el('div', 'gn-two'));
      cols = [D.good, D.care].map((t, k) => {
        const d = two.appendChild(el('div'));
        d.appendChild(el('b', '', t));
        rows[k] = [0, 1].map((i) => {
          const b = btn('', `${k ? 'care' : 'good'}${i}`, () => (lab.user(), choose(k, i)), '');
          d.appendChild(b);
          return b;
        });
        return d;
      });
      cols.forEach((d, k) => (d.style.borderTop = `4px solid ${k ? CARE : GOOD}`));
      ask = p.body.appendChild(el('p', 'gn-ask'));
      link = p.body.appendChild(el('p', 'mk-exp-note'));
      mineBox = p.body.appendChild(el('div'));
      mineBox.appendChild(el('div', 'gn-sec', D.mine));
      ta = el('textarea', 'gn-in');
      ta.maxLength = 80;
      ta.placeholder = D.ph;
      ta.dataset.k = 'line';
      ta.setAttribute('aria-label', D.mine);
      ta.addEventListener('input', () => {
        // 시범이 적어 둔 보기 글은 지우고, 방금 적은 글만 남긴다
        let v = ta?.value ?? '';
        if (lab.shown) v = v.replace(D.sample, '');
        lab.user();
        if (ta && ta.value !== v) ta.value = v;
      });
      mineBox.append(ta, el('p', 'mk-exp-note', D.keep));
      addRow(p, btn(D.done, 'done', () => (lab.user(), finish()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      if (ta) ta.value = '';
      mineBox?.classList.toggle('gn-hide', lab.easy);
      setCard(0);
    },
    demo: () => {
      lab.after(1, () => setCard(4));
      lab.after(3, () => choose(0, 0));
      lab.after(4.4, () => choose(1, 1));
      if (!lab.easy)
        lab.after(5.8, () => {
          if (ta) ta.value = D.sample;
        });
      lab.after(7.2, finish);
    },
    exit: () => {
      segC = null;
      cols = [];
      rows = [[], []];
      ask = link = mineBox = null;
      ta = null;
    }
  });
  wall.redraw();
  setCard(0);
  wall.snap();

  let idle = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      wall.update(d);
      if (!lab.on) {
        // 지나가는 사람에게 카드를 한 장씩 넘겨 보인다
        idle += d;
        const i = Math.floor(idle / 7) % 6;
        if (i !== cur) setCard(i);
      }
    },
    dispose: () => lab.dispose()
  };
}

/** 낱말 사이에서 줄을 나눈다(그림판 글자 크기 36) */
function wrap(q: CanvasRenderingContext2D, t: string, max: number): string[] {
  q.font = `800 36px ${FONT}`;
  const out: string[] = [];
  let l = '';
  for (const w of t.split(' ')) {
    const n = l ? `${l} ${w}` : w;
    if (l && q.measureText(n).width > max) {
      out.push(l);
      l = w;
    } else l = n;
  }
  out.push(l);
  return out;
}
