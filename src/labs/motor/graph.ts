// 모터의 원리 — 돌아간 각도에 따른 회전력 그래프(SVG)와 그 아래 전류 띠. 모양은 physics.ts 의 계산을 그대로 그린다.

import { STAGE_EDGES, type MotorKind } from './data';
import { BL_STEPS, EV_PAIRS, blState, blStepFor, dcState, evCurrents, type DcConfig } from './physics';

const NS = 'http://www.w3.org/2000/svg';
const W = 300;
const H = 150;
const L = 4;
const PAD_T = 20;
const BOT = 108; // 그래프 아래 끝
const BAND_Y = 114;
const BAND_H = 18;

export interface Graph {
  el: SVGSVGElement;
  set(p: number): void;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, cls?: string, text?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (cls) e.setAttribute('class', cls);
  if (text !== undefined) e.textContent = text;
  return e;
}

export interface GraphCase {
  kind: MotorKind;
  dc: DcConfig;
  /** 도는 방향 */
  dir: 1 | -1;
  reverse: boolean;
}

export function buildGraph(g: GraphCase): Graph {
  const noComm = g.kind === 'dc' && !g.dc.commutator;
  // 지금 도는 방향을 + 로 본 회전력(모양만: 전압·자석·감은 수를 뺀 값)
  const f = (p: number): number => (g.kind === 'dc' ? dcState(g.dir * p, { ...g.dc, volt: 3 }).shape * g.dir : blState(g.dir * p - 90, 3, g.reverse).shape * g.dir);
  const lo = noComm ? -1.08 : 0;
  const hi = 1.08;
  const x = (p: number): number => L + (p / 360) * (W - 2 * L);
  const y = (v: number): number => BOT - ((v - lo) / (hi - lo)) * (BOT - PAD_T);

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '돌아간 각도에 따른 회전력 그래프' }, 'mt-graph');
  const edges = STAGE_EDGES[g.kind];
  for (let i = 0; i < edges.length - 1; i++) {
    const a = x(edges[i]!);
    const b = x(edges[i + 1]!);
    root.append(svg('rect', { x: a, y: 0, width: b - a, height: BOT }, `mt-g-band${i % 2 ? ' is-alt' : ''}`));
    root.append(svg('text', { x: (a + b) / 2, y: 12, 'text-anchor': 'middle' }, 'mt-g-lab', String(i + 1)));
  }
  const pts: [number, number][] = [];
  for (let p = 0; p <= 360; p += 1) pts.push([x(p), f(p === 360 ? 359.999 : p)]);
  const area = (keep: (v: number) => number): string => `M${L},${y(0).toFixed(1)}${pts.map(([px, v]) => `L${px.toFixed(1)},${y(keep(v)).toFixed(1)}`).join('')}L${W - L},${y(0).toFixed(1)}Z`;
  root.append(svg('path', { d: area((v) => Math.max(0, v)) }, 'mt-g-fill'));
  if (noComm) root.append(svg('path', { d: area((v) => Math.min(0, v)) }, 'mt-g-fill is-neg'));
  root.append(svg('line', { x1: L, y1: y(0), x2: W - L, y2: y(0) }, 'mt-g-axis'));
  const seg = (from: number, to: number, neg: boolean): void => {
    root.append(
      svg('path', { d: pts.slice(from, to + 1).map(([px, v], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${y(v).toFixed(1)}`).join('') }, `mt-g-line${neg ? ' is-neg' : ''}`)
    );
  };
  if (noComm) {
    seg(0, 90, false);
    seg(90, 270, true);
    seg(270, 360, false);
    root.append(svg('text', { x: x(180), y: y(-0.45), 'text-anchor': 'middle' }, 'mt-g-neg', '거꾸로 미는 힘'));
  } else seg(0, 360, false);
  if (!noComm) root.append(svg('text', { x: x(90), y: g.kind === 'bl' || g.dc.coils > 1 ? 74 : PAD_T + 18, 'text-anchor': 'middle' }, 'mt-g-ax', '↑ 회전력 큼'));
  root.append(svg('text', { x: L + 2, y: y(0) - 3 }, 'mt-g-ax', '0'));

  // ── 아래 띠: 코일 속 전류 방향(직류) / 켜진 코일(브러시 없는 모터) ──
  if (g.kind === 'dc') {
    const signAt = (p: number): number => dcState(g.dir * p, { ...g.dc, volt: 3 }).coils[0]!.sign;
    const first = signAt(0);
    let from = 0;
    let cur = first;
    const flush = (to: number): void => {
      const a = x(from);
      const b = x(to);
      const cls = cur === 0 ? 'is-off' : cur === first ? 'is-fwd' : 'is-rev';
      root.append(svg('rect', { x: a, y: BAND_Y, width: Math.max(0.5, b - a), height: BAND_H }, `mt-g-cur-band ${cls}`));
      if (b - a > 34 && cur !== 0) root.append(svg('text', { x: (a + b) / 2, y: BAND_Y + 13, 'text-anchor': 'middle' }, 'mt-g-band-t', cur === first ? '정방향' : '역방향'));
    };
    for (let p = 1; p <= 360; p++) {
      const s = signAt(p === 360 ? 359.999 : p);
      if (s !== cur) {
        flush(p);
        from = p;
        cur = s;
      }
    }
    flush(360);
  } else {
    for (let k = 0; k < 6; k++) {
      const a = x(k * 60);
      const b = x((k + 1) * 60);
      const poles = BL_STEPS[blStepFor(g.dir * (k * 60 + 30) - 90, g.reverse)]!;
      root.append(svg('rect', { x: a, y: BAND_Y, width: b - a, height: BAND_H }, `mt-g-cur-band ${k % 2 ? 'is-rev2' : 'is-fwd'}`));
      const t = svg('text', { x: (a + b) / 2, y: BAND_Y + 13, 'text-anchor': 'middle' }, 'mt-g-band-t');
      const s1 = svg('tspan', {}, 'is-s', `${poles.indexOf(-1) + 1}S`);
      const s2 = svg('tspan', { dx: 5 }, 'is-n', `${poles.indexOf(1) + 1}N`);
      t.append(s1, s2);
      root.append(t);
    }
  }
  for (const a of [0, 90, 180, 270, 360]) root.append(svg('text', { x: x(a), y: H - 4, 'text-anchor': a === 0 ? 'start' : a === 360 ? 'end' : 'middle' }, 'mt-g-ax', `${a}°`));

  const cur = svg('line', { x1: 0, y1: PAD_T - 4, x2: 0, y2: BAND_Y + BAND_H }, 'mt-g-cur');
  const dot = svg('circle', { cx: 0, cy: 0, r: 4.5 }, 'mt-g-dot');
  root.append(cur, dot);
  return {
    el: root,
    set(p: number): void {
      const xx = x(p).toFixed(1);
      cur.setAttribute('x1', xx);
      cur.setAttribute('x2', xx);
      dot.setAttribute('cx', xx);
      dot.setAttribute('cy', y(f(p)).toFixed(1));
    }
  };
}

/** 전기차 모터: 자기장이 120° 도는 동안(전류가 한 번 되풀이되는 동안)의 세 갈래 전류 */
export function buildEvGraph(): Graph {
  const span = 360 / EV_PAIRS;
  const mid = 66;
  const amp = 42;
  const x = (p: number): number => L + 12 + (p / span) * (W - 2 * L - 24);
  const y = (v: number): number => mid - v * amp;
  const root = svg('svg', { viewBox: `0 0 ${W} ${BAND_Y + 18}`, role: 'img', 'aria-label': '자기장이 도는 동안 세 갈래 전류의 변화 그래프' }, 'mt-graph');
  root.append(svg('rect', { x: x(0), y: y(1) - 4, width: x(span) - x(0), height: 2 * amp + 8 }, 'mt-g-band is-alt'));
  root.append(svg('line', { x1: x(0), y1: mid, x2: x(span), y2: mid }, 'mt-g-axis'));
  const names = ['U', 'V', 'W'];
  for (let k = 0; k < 3; k++) {
    let d = '';
    for (let p = 0; p <= span; p++) d += `${p ? 'L' : 'M'}${x(p).toFixed(1)},${y(evCurrents(EV_PAIRS * p)[k]!).toFixed(1)}`;
    root.append(svg('path', { d }, `mt-g-line is-p${k}`));
    const top = k === 0 ? span : (span / 3) * k;
    root.append(svg('text', { x: x(top), y: y(1) - 7, 'text-anchor': 'middle' }, `mt-g-ph is-p${k}`, names[k]));
  }
  root.append(svg('text', { x: 2, y: mid + 3 }, 'mt-g-ax', '0'));
  for (const a of [0, 1, 2, 3]) root.append(svg('text', { x: x((span / 3) * a), y: BAND_Y + 13, 'text-anchor': 'middle' }, 'mt-g-ax', `${(span / 3) * a}°`));
  const cur = svg('line', { x1: 0, y1: y(1) - 4, x2: 0, y2: y(-1) + 4 }, 'mt-g-cur');
  root.append(cur);
  const dots = names.map((_, k) => svg('circle', { cx: 0, cy: 0, r: 4.5 }, `mt-g-dot is-p${k}`));
  root.append(...dots);
  return {
    el: root,
    set(p: number): void {
      const xx = x(p % span).toFixed(1);
      cur.setAttribute('x1', xx);
      cur.setAttribute('x2', xx);
      const i = evCurrents(EV_PAIRS * p);
      dots.forEach((c, k) => {
        c.setAttribute('cx', xx);
        c.setAttribute('cy', y(i[k]!).toFixed(1));
      });
    }
  };
}
