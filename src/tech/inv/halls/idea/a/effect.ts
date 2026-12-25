// idea-effect 「서로 돕고, 사회를 바꿔요」(주인) — 받침 뒤쪽에 선 양쪽 칸 판(왼쪽 발견 칸·오른쪽 발명 칸, 다시 그리는 그림판 하나)과 그 앞 화살표 둘(방향을 바꿈),
// 왼쪽 우엉 열매 가시, 오른쪽 현미경과 갈고리 천, 맨 앞 연표 줄(바퀴·종이·백열전구·발광 다이오드 전구). 단순하게 그린 모형이고 크기는 실제와 달라요.
// 체험 셋(탭): ㄱ 화살표 잇기(갈고리를 알아냄 → 여밈 / 현미경 → 갈고리를 알아냄), ㄴ 좋은 영향·나쁜 영향 가르기(나쁜 영향 칸을 비운 채 끝내면 실패),
// 연표 줄(카드를 누르면 한 줄이 펼쳐지고 그 모형이 깜빡임). 글은 data.ts 의 EFFECT(N1-005·010·012~014·019·113·116).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type ResLine, TagBag, Exp, Marker, Board, el, row, resultLine, levelRow, infoInto, setHook, rigid, frame, frontView, box, cyl, wrapFill, Timeline, ease, A_COLOR, IV_COLOR, ZONE_COLOR } from '../common';
import { EFFECT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { settle } from '../b/kit';
import { noteEl } from '../../../../shared/note';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = EFFECT.exp;
type Dir = 'f2m' | 'm2f';
/** 판 크기(m)와 그림 크기(px) */
const BW = 2.2;
const BH = 0.96;
const PW = 1100;
const PH = 480;

export interface EffectHook {
  state(): Record<string, unknown>;
  tab(i: number): void;
  arrow(i: number, d: Dir): void;
  split(i: number, to: 'good' | 'bad'): void;
  finish(): void;
  line(i: number): void;
  level(i: number): void;
  demo(): void;
  reset(): void;
  fast: number;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, EFFECT.title, EFFECT.part, 1.55);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];
  const small = new TagBag(0.06);

  // ── 판 받침(나무 틀) ──
  const stand = new THREE.Group();
  stand.add(box(M.woodDark, [BW + 0.1, BH + 0.1, 0.05], [0, 0.07 + BH / 2, -0.62]));
  stand.add(box(M.woodDark, [0.06, 0.08, 0.3], [-BW / 2, 0.04, -0.55]), box(M.woodDark, [0.06, 0.08, 0.3], [BW / 2, 0.04, -0.55]));
  settle(c, g, stand);

  // ── 상태 ──
  let tab = 0;
  let easy = true;
  const dirs: (Dir | null)[] = [null, null];
  const sorted: ('good' | 'bad' | null)[] = T.split.cards.map(() => null);
  let splitSel = -1;
  let lineOn = -1;
  let demo = false;
  let fast = 1;

  // ── 그림판(탭마다 다시 그림) ──
  const board = new Board(PW, PH, BW, BH, (q, w, h) => drawBoard(q, w, h), 0.9);
  board.mesh.position.set(0, 0.07 + BH / 2, -0.59);
  g.add(board.mesh);
  function drawBoard(q: CanvasRenderingContext2D, w: number, h: number): void {
    q.fillStyle = '#fbf5e8';
    q.fillRect(0, 0, w, h);
    const half = w / 2;
    const heads: [string, string][] = tab === 1 ? [[T.split.good, '#3f9a5c'], [T.split.bad, '#c8483a']] : [[EFFECT.tags.findSide, '#e2a52c'], [EFFECT.tags.makeSide, '#e07b39']];
    heads.forEach(([t, col], i) => {
      q.fillStyle = col;
      q.fillRect(i * half + 12, 12, half - 24, 64);
      q.fillStyle = '#fffaf0';
      q.font = `900 40px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(t, i * half + half / 2, 46);
    });
    q.fillStyle = '#2a241e';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    if (tab === 0) {
      T.arrow.pairs.forEach((pr, i) => {
        const y = 100 + i * 180;
        for (const [k, text] of [[0, pr.find], [1, pr.make]] as [number, string][]) {
          q.fillStyle = 'rgba(0,0,0,.06)';
          // 화살표가 가운데를 지나니 두 칸 모두 가운데 쪽 90px 를 비운다
          const x = k ? half + 90 : 30;
          roundRect(q, x, y, half - 120, 150, 16);
          q.fill();
          q.fillStyle = '#2a241e';
          q.font = `800 30px ${FONT}`;
          wrapFill(q, text, x + 20, y + 20, half - 160, 38, false, 3);
        }
      });
    } else if (tab === 1) {
      const cols = { good: 0, bad: 0 };
      T.split.cards.forEach((cd, i) => {
        const at = sorted[i];
        if (!at) return;
        const k = at === 'good' ? 0 : 1;
        const y = 100 + cols[at] * 92;
        cols[at]++;
        q.fillStyle = k === 0 ? 'rgba(63,154,92,.15)' : 'rgba(200,72,58,.15)';
        roundRect(q, k * half + 30, y, half - 60, 80, 14);
        q.fill();
        q.fillStyle = '#2a241e';
        q.font = `800 32px ${FONT}`;
        q.fillText(cd.text, k * half + 50, y + 22);
      });
    } else {
      T.line.items.forEach((it, i) => {
        const y = 100 + i * 120;
        const on = i === lineOn;
        q.fillStyle = on ? 'rgba(224,123,57,.25)' : 'rgba(0,0,0,.06)';
        roundRect(q, 30, y, w - 60, 104, 14);
        q.fill();
        q.fillStyle = on ? '#b8571f' : '#2a241e';
        q.font = `900 30px ${FONT}`;
        q.fillText(it.k, 50, y + 14);
        if (on) {
          q.fillStyle = '#2a241e';
          q.font = `700 26px ${FONT}`;
          wrapFill(q, it.t, 50, y + 54, w - 110, 30, false, 2);
        }
      });
    }
    q.strokeStyle = 'rgba(0,0,0,.18)';
    q.lineWidth = 3;
    if (tab !== 2) {
      q.beginPath();
      q.moveTo(half, 90);
      q.lineTo(half, h - 16);
      q.stroke();
    }
  }

  // ── 화살표 둘(판 앞, 칸 사이) — 방향에 따라 돌고 색이 바뀜 ──
  const arrowGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.16, -0.025);
    sh.lineTo(0.08, -0.025);
    sh.lineTo(0.08, -0.06);
    sh.lineTo(0.16, 0);
    sh.lineTo(0.08, 0.06);
    sh.lineTo(0.08, 0.025);
    sh.lineTo(-0.16, 0.025);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false });
    geo.translate(0, 0, -0.015);
    return geo;
  })();
  const arrowOff = c.P.get('iv:arrowOff', () => new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: 0.6 }));
  const arrowOn = c.P.get('iv:arrowOn', () => new THREE.MeshStandardMaterial({ color: IV_COLOR, emissive: IV_COLOR, emissiveIntensity: 0.5, roughness: 0.5 }));
  const arrows = [0, 1].map((i) => {
    const a = new THREE.Mesh(arrowGeo, arrowOff);
    // 판 그림의 두 줄(가운데 높이)에 맞춤
    const yPx = 100 + i * 180 + 75;
    a.position.set(0, 0.07 + BH - (yPx / PH) * BH, -0.55);
    g.add(a);
    return a;
  });

  // ── 소품: 우엉 열매 가시(왼쪽), 현미경·갈고리 천(오른쪽) ──
  const burr = new THREE.Group();
  {
    const spikes: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.07, 12, 10)];
    const dirs0 = new THREE.SphereGeometry(1, 6, 5).attributes.position as THREE.BufferAttribute;
    const seen = new Set<string>();
    for (let k = 0; k < dirs0.count; k++) {
      const v = new THREE.Vector3().fromBufferAttribute(dirs0, k).normalize();
      const key = v.toArray().map((n) => n.toFixed(2)).join();
      if (seen.has(key)) continue;
      seen.add(key);
      const sp = new THREE.CylinderGeometry(0.003, 0.006, 0.07, 4);
      sp.translate(0, 0.07 + 0.035, 0);
      sp.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
      spikes.push(sp);
    }
    const m = new THREE.Mesh(mergeGeometries(spikes.map((q) => (q.index ? q.toNonIndexed() : q)), false)!, c.P.get('iv:burr', () => new THREE.MeshStandardMaterial({ color: 0x7a6a3a, roughness: 0.85 })));
    m.position.set(0, 0.16, 0);
    burr.add(m, cyl(M.woodDark, 0.04, 0.09, [0, 0.045, 0], 'y', 10));
  }
  burr.position.set(-0.92, 0, -0.08);
  settle(c, g, burr);
  small.add(EFFECT.tags.burr, [-0.92, 0.38, -0.08], { color });
  const scope = new THREE.Group();
  {
    scope.add(box(M.steelDark, [0.2, 0.03, 0.16], [0, 0.015, 0]));
    scope.add(box(M.steelDark, [0.04, 0.28, 0.04], [0, 0.17, -0.05]));
    const tube = cyl(M.steel, 0.025, 0.2, [0, 0.27, 0.0], 'y', 12);
    tube.rotation.x = 0.35;
    scope.add(tube, box(M.steel, [0.12, 0.012, 0.1], [0, 0.11, 0.02]), cyl(M.ink, 0.018, 0.04, [0, 0.38, -0.04], 'y', 10));
  }
  scope.position.set(0.95, 0, -0.08);
  settle(c, g, scope);
  small.add(EFFECT.tags.scope, [0.95, 0.5, -0.08], { color });
  const tape = new THREE.Group();
  tape.add(box(M.cloth, [0.26, 0.012, 0.09], [0, 0.006, 0]), box(c.P.get('iv:clothB', () => new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.95 })), [0.26, 0.012, 0.09], [0.05, 0.02, 0.03]));
  tape.position.set(0.55, 0, 0.18);
  tape.rotation.y = 0.3;
  settle(c, g, tape);
  small.add(EFFECT.tags.tape, [0.55, 0.13, 0.22], { color });

  // ── 연표 줄(맨 앞): 막대 + 바퀴·종이·백열전구·발광 다이오드 전구 ──
  settle(c, g, cyl(M.brass, 0.008, 2.3, [0, 0.03, 0.6], 'x', 8));
  const wheel = new THREE.Group();
  wheel.add(cyl(M.wood, 0.075, 0.03, [0, 0.085, 0], 'z', 18), cyl(M.woodDark, 0.015, 0.08, [0, 0.085, 0], 'z', 8));
  const paper = new THREE.Group();
  for (let k = 0; k < 4; k++) paper.add(box(M.paper, [0.13, 0.008, 0.1], [0, 0.012 + k * 0.01, 0]));
  const bulb = new THREE.Group();
  bulb.add(cyl(M.brass, 0.022, 0.04, [0, 0.03, 0], 'y', 10));
  {
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), M.glass);
    gl.scale.y = 1.2;
    gl.position.y = 0.09;
    bulb.add(gl, new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 4, 10, Math.PI), M.bulb));
    bulb.children[2]!.position.y = 0.088;
  }
  const led = new THREE.Group();
  led.add(cyl(M.white, 0.03, 0.05, [0, 0.035, 0], 'y', 12));
  {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.white);
    d.position.y = 0.06;
    led.add(d);
  }
  const lineObjs = [wheel, paper, bulb, led];
  const lineX = [-0.9, -0.3, 0.3, 0.9];
  lineObjs.forEach((o, i) => {
    o.position.set(lineX[i]!, 0, 0.6);
    g.add(o);
  });
  rigid(lineObjs);
  small.add(EFFECT.tags.line, [-1.18, 0.1, 0.66], { color });
  small.add(EFFECT.tags.wheel, [lineX[0]!, 0.22, 0.62], { color });
  small.add(EFFECT.tags.paper, [lineX[1]!, 0.15, 0.62], { color });
  small.add(EFFECT.tags.bulb, [lineX[2]!, 0.22, 0.62], { color });
  small.add(EFFECT.tags.led, [lineX[3]!, 0.18, 0.62], { color });
  small.flush(g, 'iv:effect:tags');

  const marker = new Marker(0.08);
  const tl = new Timeline();
  let ui: { res: ResLine; host: HTMLElement; tabs: { set(i: number): void }; p: ExpPanel } | null = null;
  let pulse = 0;
  let levelEls: HTMLElement[] = [];

  const paintArrows = (): void => {
    arrows.forEach((a, i) => {
      const d = dirs[i];
      a.material = d ? arrowOn : arrowOff;
      a.rotation.z = d === 'm2f' ? Math.PI : 0;
      a.visible = tab === 0;
    });
  };
  const render = (): void => {
    board.redraw();
    paintArrows();
    if (!ui) return;
    const h = ui.host;
    h.replaceChildren();
    for (const e of levelEls) e.style.display = tab === 0 ? '' : 'none';
    if (tab === 0) {
      h.appendChild(el('p', '', T.arrow.intro));
      T.arrow.pairs.forEach((pr, i) => {
        h.appendChild(el('div', 'iv-sec', `${i + 1}. ${pr.find} ↔ ${pr.make}`));
        const [a, b] = row(h, [
          [easy ? T.arrow.f2mEasy : '→', () => arrow(i, 'f2m')],
          [easy ? T.arrow.m2fEasy : '←', () => arrow(i, 'm2f')]
        ]);
        if (dirs[i] === 'f2m') a!.classList.add('iv-on');
        if (dirs[i] === 'm2f') b!.classList.add('iv-on');
      });
    } else if (tab === 1) {
      h.appendChild(el('p', '', T.split.intro));
      const list = el('div', 'iv-cards');
      T.split.cards.forEach((cd, i) => {
        const b = el('button', sorted[i] ? 'done' : i === splitSel ? 'sel' : '', cd.text);
        b.type = 'button';
        if (sorted[i]) b.append(el('small', '', sorted[i] === 'good' ? T.split.good : T.split.bad));
        b.addEventListener('click', () => {
          if (sorted[i]) return;
          splitSel = splitSel === i ? -1 : i;
          render();
        });
        list.appendChild(b);
      });
      h.appendChild(list);
      row(h, [
        [T.split.good, () => splitSel >= 0 && split(splitSel, 'good')],
        [T.split.bad, () => splitSel >= 0 && split(splitSel, 'bad')]
      ]);
      row(h, [[UI.finish, finish, true]]);
    } else {
      h.appendChild(el('p', '', T.line.intro));
      const pick = el('div', 'iv-pick');
      T.line.items.forEach((it, i) => {
        const b = el('button', i === lineOn ? 'sel' : '', it.k);
        b.type = 'button';
        b.addEventListener('click', () => line(i));
        pick.appendChild(b);
      });
      h.appendChild(pick);
    }
  };
  const arrow = (i: number, d: Dir): void => {
    dirs[i] = d;
    marker.hide();
    const pr = T.arrow.pairs[i]!;
    if (dirs[0] && dirs[1] && dirs[0] === dirs[1]) {
      // 한 방향으로만 이음 — 틀린 쪽 화살표를 짚는다
      const wrongI = dirs[0] === T.arrow.pairs[0]!.ans ? 1 : 0;
      marker.at(g, [arrows[wrongI]!.position.x, arrows[wrongI]!.position.y, -0.5]);
      ui?.res.set('bad', T.arrow.oneWay.what, T.arrow.oneWay.why);
    } else if (d !== pr.ans) {
      marker.at(g, [arrows[i]!.position.x, arrows[i]!.position.y, -0.5]);
      ui?.res.set('bad', pr.wrong, T.arrow.oneWay.why);
    } else if (dirs[0] === T.arrow.pairs[0]!.ans && dirs[1] === T.arrow.pairs[1]!.ans) {
      ui?.res.set('ok', T.arrow.ok);
      pulse = 1.5;
    } else {
      ui?.res.set('info', fill(T.arrow.half, { 번: T.arrow.ord[i]! }));
    }
    render();
  };
  const split = (i: number, to: 'good' | 'bad'): void => {
    const cd = T.split.cards[i];
    if (!cd || sorted[i]) return;
    if (cd.ans !== to) {
      ui?.res.set('bad', to === 'bad' ? T.split.toBad : T.split.toGood, `${cd.text} → ${cd.ans === 'good' ? T.split.good : T.split.bad}`);
      marker.at(g, [to === 'good' ? -BW / 4 : BW / 4, 0.07 + BH - 0.08, -0.55]);
      splitSel = i;
      render();
      return;
    }
    marker.hide();
    sorted[i] = to;
    splitSel = -1;
    ui?.res.set('info', `${cd.text} → ${to === 'good' ? T.split.good : T.split.bad}`);
    render();
  };
  const finish = (): void => {
    if (!sorted.some((v) => v === 'bad')) {
      marker.at(g, [BW / 4, 0.07 + BH / 2, -0.55]);
      ui?.res.set('bad', T.split.emptyBad.what, T.split.emptyBad.why);
      return;
    }
    if (sorted.some((v) => !v)) {
      ui?.res.set('bad', T.split.notAll, T.split.emptyBad.why);
      return;
    }
    marker.hide();
    ui?.res.set('ok', T.split.ok);
  };
  const line = (i: number): void => {
    lineOn = i;
    pulse = 1.2;
    const it = T.line.items[i]!;
    ui?.res.set('info', it.t);
    render();
  };
  const setTab = (i: number): void => {
    tab = i;
    marker.hide();
    ui?.tabs.set(i);
    ui?.res.set('', '');
    render();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    dirs.fill(null);
    sorted.fill(null);
    splitSel = -1;
    lineOn = -1;
    marker.hide();
    ui?.res.set('', '');
    render();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    if (tab === 0) {
      ui?.res.set('info', T.arrow.demo);
      tl.add(0.8, () => arrow(1, 'm2f'));
      tl.add(1.4, () => arrow(0, 'f2m'));
    } else if (tab === 1) {
      ui?.res.set('info', T.split.demo);
      T.split.cards.forEach((cd, i) => tl.add(0.7, () => split(i, cd.ans)));
      tl.add(0.8, finish);
    } else {
      T.line.items.forEach((_, i) => tl.add(1.2, () => line(i)));
    }
    tl.add(0.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    render();
  };

  const hook: EffectHook = {
    state: () => ({ tab, easy, dirs: [...dirs], sorted: [...sorted], splitSel, lineOn, demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', marker: marker.mesh.visible, arrowRot: arrows.map((a) => +a.rotation.z.toFixed(2)) }),
    tab: setTab,
    arrow,
    split,
    finish,
    line,
    level,
    demo: runDemo,
    reset,
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    }
  };

  const exp = new Exp({
    title: EFFECT.title,
    line: EFFECT.line,
    desc: EFFECT.desc,
    view: frontView(f, 2.3, 1.4, 0.4),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      const tabs = p.choices(T.tabs, (i) => setTab(i));
      // 쉬움/보통은 화살표 잇기에만 있어요 — 다른 탭에서는 감춘다
      const before = p.body.children.length;
      levelRow(p, T.arrow.easy, T.arrow.normal, (e) => level(e ? 0 : 1));
      levelEls = [...p.body.children].slice(before) as HTMLElement[];
      const res = resultLine(p.body);
      const host = el('div');
      p.body.appendChild(host);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, host, tabs, p };
      tab = 0;
      easy = true;
      reset();
      setHook('__ideaEffect', hook);
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[s.id]);
    },
    update: (dt0, t) => {
      tl.update(dt0 * fast);
      marker.update(t);
    },
    exit: () => {
      tl.cancel();
      demo = false;
      ui = null;
      marker.hide();
      tab = 0;
      board.redraw();
      paintArrows();
      setHook('__ideaEffect', null);
    }
  });

  c.kit.station({ id: s.id, title: EFFECT.title, pos: [s.pos[0] + f.fx * 0.9, s.pos[1] + f.fz * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: EFFECT.desc });

  let ang = 0;
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      ang += dt;
      // 연표 줄: 고른 모형이 들썩임, 잇기가 끝나면 화살표가 반짝임
      if (pulse > 0) pulse = Math.max(0, pulse - dt);
      lineObjs.forEach((o, i) => {
        const on = tab === 2 && i === (lineOn === 2 ? -1 : lineOn) ? 1 : tab === 2 && lineOn === 2 && i >= 2 ? 1 : 0;
        o.position.y = ease(o.position.y, on ? 0.05 + Math.sin(t * 5) * 0.015 : 0, dt, 6);
      });
      if (tab === 0 && dirs[0] && dirs[1]) {
        const k = 0.4 + 0.4 * Math.sin(t * 4);
        arrowOn.emissiveIntensity = pulse > 0 ? 0.4 + k : 0.5;
      }
      void ang;
      void A_COLOR;
    },
    dispose() {
      exp.exit();
      setHook('__ideaEffect', null);
    }
  };
}
