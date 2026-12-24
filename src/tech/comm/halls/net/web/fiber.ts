// net-fiber 광섬유: 빛이 갇히는 까닭 — 유리줄(코어)을 세로로 자른 단면 위에서 경계면에 닿는 각도를 바꾸며 전반사를 찾는다.
// 쉬움: 코어 굴절률 1.5 · 둘레(공기) 1.0 으로 고정(체험용 숫자 — 임계각 약 42도). 보통: 두 굴절률도 바꾼다(둘레가 코어보다 크면 임계각이 없다).
// 굴절 방향: 코어(굴절률 큰 곳)에서 둘레(작은 곳)로 나가는 빛은 수직선에서 멀어지는 쪽으로 꺾인다(스넬의 법칙, logic.ts refractDeg).
// 모형은 원리 그림이다(실제 광섬유 코어 굴절률 약 1.467 은 설명 글에만 쓰고, 클래딩 굴절률은 체험용 값과 다르다).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, WEB_COLOR, LIGHT, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, el, loc, panelView, stand, tagGate } from '../bits/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { criticalDeg, trace, type Trace } from './logic';

const S = TEXT.web.fiber;
const SLOT = SLOTS['net-fiber']!;
const SCREEN = '#06131a';
const W = 1200;
const H = 600;
const X0 = 80;
const YC = 300;
const K = 80; // 코어 반 너비(그림 칸)
const LEN = (W - 2 * X0) / K;
const RAD = Math.PI / 180;

/** 광섬유 통신 과정 한 줄: 전기 신호 → 송신기 → 광섬유 → 수신기 → 전기 신호(가운데 광섬유 칸이 아래 체험) */
function processRow(): HTMLElement {
  const box0 = el('div', { margin: '10px 0 6px', padding: '8px 10px', borderRadius: '10px', border: '1px solid rgba(79,154,216,0.55)', background: 'rgba(79,154,216,0.10)' });
  box0.appendChild(el('div', { fontWeight: '800', marginBottom: '6px' }, S.processTitle));
  const row = el('div', { display: 'flex', alignItems: 'stretch', gap: '2px', flexWrap: 'nowrap' });
  S.process.forEach((st, i) => {
    if (i > 0) row.appendChild(el('div', { alignSelf: 'center', fontWeight: '800', color: '#d88a1e' }, '→'));
    const fiber = i === 2;
    const light = fiber;
    const cell = el('div', {
      flex: '1 1 0',
      minWidth: '0',
      padding: '5px 2px',
      wordBreak: 'keep-all',
      borderRadius: '8px',
      textAlign: 'center',
      border: fiber ? '2px solid #d88a1e' : '1px solid rgba(127,127,127,0.55)',
      background: light ? 'rgba(255,214,90,0.22)' : i === 0 || i === 4 ? 'rgba(79,154,216,0.16)' : 'rgba(127,127,127,0.10)'
    });
    cell.appendChild(el('div', { fontWeight: '800', fontSize: '0.88em' }, st.t));
    cell.appendChild(el('div', { fontSize: '0.72em', lineHeight: '1.25', marginTop: '2px' }, st.d));
    row.appendChild(cell);
  });
  box0.appendChild(row);
  box0.appendChild(el('div', { fontSize: '0.9em', lineHeight: '1.5', marginTop: '6px' }, S.processText));
  return box0;
}

export function buildFiber(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;
  box(3.4, 1.9, 0.06, M.steel, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);
  // 받침 위 실물 모양: 유리줄(코어)과 감싼 둘레 유리(클래딩), 빛 내는 상자
  box(0.34, 0.2, 0.2, M.can, -1.5, 0.16, -0.05, st);
  const glassMat = c.P.get('net:fiberCore', () => new THREE.MeshStandardMaterial({ color: 0xbfeeff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }));
  const sleeveMat = c.P.get('net:fiberClad', () => new THREE.MeshStandardMaterial({ color: 0x9fd6c8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }));
  const core = cyl(0.045, 0.045, 2.5, glassMat, -0.2, 0.2, -0.05, dyn, 14);
  core.rotation.z = Math.PI / 2;
  const sleeve = cyl(0.085, 0.085, 2.5, sleeveMat, -0.2, 0.2, -0.05, dyn, 18);
  sleeve.rotation.z = Math.PI / 2;
  const beam = cyl(0.012, 0.012, 0.3, c.M.light, -1.28, 0.2, -0.05, dyn, 8);
  beam.rotation.z = Math.PI / 2;

  const state = {
    level: 0 as 0 | 1,
    theta: 30,
    nCore: 1.5,
    nOuter: 1.0,
    prog: -1, // −1: 보여 주기만, 0~1: 빛이 가는 중, 2: 끝남
    verdict: '' as '' | 'ok' | 'leak' | 'index'
  };
  const board = new Board(W, H, 3.2, 1.6, () => {}, 0.85);
  board.mesh.position.set(0, 1.0, -0.385);
  dyn.add(board.mesh);

  const crit = (): number | null => criticalDeg(state.nCore, state.nOuter);
  const tr = (): Trace => trace(state.theta, state.nCore, state.nOuter, LEN, 1);
  const px2 = (x: number): number => X0 + x * K;
  const py2 = (y: number): number => YC - y * K;

  const outerCol = (n: number): string => {
    if (n <= 1.001) return c.bright ? '#0b1e28' : '#07151d';
    const k = Math.min(1, (n - 1) / 1);
    return `rgb(${Math.round(20 + 30 * k)},${Math.round(60 + 60 * k)},${Math.round(70 + 60 * k)})`;
  };

  const draw = (): void => {
    const t = tr();
    const cd = crit();
    board.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 7;
      g.strokeRect(3.5, 3.5, w - 7, h - 7);
      // 둘레(위·아래)와 코어
      g.fillStyle = outerCol(state.nOuter);
      g.fillRect(X0, YC - K - 110, W - 2 * X0, 110);
      g.fillRect(X0, YC + K, W - 2 * X0, 110);
      g.fillStyle = '#17475a';
      g.fillRect(X0, YC - K, W - 2 * X0, 2 * K);
      g.strokeStyle = '#8fe8ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(X0, YC - K);
      g.lineTo(W - X0, YC - K);
      g.moveTo(X0, YC + K);
      g.lineTo(W - X0, YC + K);
      g.stroke();
      g.font = `800 28px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = '#bfeeff';
      g.fillText(`${S.tags.core} · ${S.core.replace('코어 ', '')} ${state.nCore.toFixed(2)}`, X0 + 420, YC + 10);
      g.fillStyle = '#9fd6c8';
      g.fillText(`${state.level === 0 ? S.outer : `${S.tags.clad} · ${S.core.replace('코어 ', '')}`} ${state.nOuter.toFixed(2)}`, X0 + 12, YC - K - 78);
      g.fillText(`${state.level === 0 ? S.outer : `${S.tags.clad} · ${S.core.replace('코어 ', '')}`} ${state.nOuter.toFixed(2)}`, X0 + 12, YC + K + 92);

      // 진행: 빛줄기가 간 길이(그림 칸 단위)
      const lens: number[] = [0];
      for (let i = 1; i < t.pts.length; i++) lens.push(lens[i - 1]! + Math.hypot(t.pts[i]![0] - t.pts[i - 1]![0], t.pts[i]![1] - t.pts[i - 1]![1]));
      const total = lens[lens.length - 1]! || 1;
      const run = state.prog < 0 || state.prog >= 1 ? total : total * state.prog;

      // 수직선·들어가는 각도·임계각 표시(첫 경계면 자리)
      if (t.pts.length > 1 && state.theta > 0) {
        const [fx, fy] = t.pts[1]!;
        const cx = px2(fx);
        const cy = py2(fy);
        g.setLineDash([8, 8]);
        g.strokeStyle = 'rgba(255,255,255,0.7)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, cy - 100);
        g.lineTo(cx, cy + 100);
        g.stroke();
        g.setLineDash([]);
        // 각도를 재는 기준(경계면에 수직인 선)을 글로 밝힌다
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.font = `800 24px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(S.tags.normal, cx, fy > 0 ? cy - 112 : cy + 128);
        g.textAlign = 'left';
        // 들어가는 각도 호(수직선 아래쪽에서 빛줄기까지)
        g.strokeStyle = '#ffd36a';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(cx, cy, 66, Math.PI / 2 - state.theta * RAD, Math.PI / 2, false);
        g.stroke();
        g.fillStyle = '#ffd36a';
        g.font = `800 30px ${FONT}`;
        g.fillText(`${state.theta}${'도'}`, cx - 90, cy + 90);
        // 임계각 호(있을 때)
        if (cd !== null) {
          g.strokeStyle = '#6ef0a0';
          g.lineWidth = 3;
          g.setLineDash([6, 6]);
          g.beginPath();
          g.arc(cx, cy, 96, Math.PI / 2 - cd * RAD, Math.PI / 2, false);
          g.stroke();
          g.setLineDash([]);
        }
      }

      // 빛줄기(세기에 따라 흐려져요)
      g.lineCap = 'round';
      for (let i = 1; i < t.pts.length; i++) {
        const a = t.pts[i - 1]!;
        const b = t.pts[i]!;
        const segStart = lens[i - 1]!;
        if (segStart >= run) break;
        const frac = Math.min(1, (run - segStart) / (lens[i]! - segStart || 1));
        const bx = a[0] + (b[0] - a[0]) * frac;
        const by = a[1] + (b[1] - a[1]) * frac;
        const p = t.powers[i - 1] ?? 0;
        g.strokeStyle = `rgba(255,236,120,${0.12 + 0.88 * Math.sqrt(p)})`;
        g.lineWidth = 3 + 6 * Math.sqrt(p);
        g.beginPath();
        g.moveTo(px2(a[0]), py2(a[1]));
        g.lineTo(px2(bx), py2(by));
        g.stroke();
      }
      // 새는 빛(빨강): 경계면에서 수직선에서 멀어지는 쪽으로 꺾여 나가요
      t.leaks.forEach((lk, idx) => {
        const reach = lens[idx + 1]!;
        if (reach > run) return;
        const sx = px2(lk.x);
        const sy = py2(lk.side);
        const ang = lk.outDeg * RAD;
        const L = 26 + 100 * Math.sqrt(lk.power);
        g.strokeStyle = `rgba(255,90,74,${0.25 + 0.75 * Math.sqrt(lk.power)})`;
        g.lineWidth = 3 + 7 * Math.sqrt(lk.power);
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.sin(ang) * L, sy - lk.side * Math.cos(ang) * L);
        g.stroke();
      });
      // 움직이는 빛 알갱이
      if (state.prog >= 0 && state.prog < 1) {
        let i = 1;
        while (i < lens.length - 1 && lens[i]! < run) i++;
        const a = t.pts[i - 1]!;
        const b = t.pts[i]!;
        const f = Math.min(1, (run - lens[i - 1]!) / (lens[i]! - lens[i - 1]! || 1));
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(px2(a[0] + (b[0] - a[0]) * f), py2(a[1] + (b[1] - a[1]) * f), 11, 0, Math.PI * 2);
        g.fill();
      }
      // 들어가는 빛 화살표와 끝 표시
      g.fillStyle = '#ffd36a';
      g.font = `700 24px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.fiber.inLabel, X0 - 10, YC + 54, 150);
      g.beginPath();
      g.arc(X0, YC, 9, 0, Math.PI * 2);
      g.fill();
      const endOn = state.prog >= 1 || state.prog < 0;
      const ep = endOn ? t.end : 0;
      g.fillStyle = `rgba(255,236,120,${0.1 + 0.9 * Math.sqrt(ep)})`;
      g.strokeStyle = '#ffd36a';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(W - X0 + 22, YC, 36, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#eafff6';
      g.font = `700 24px ${FONT}`;
      g.fillText(T.fiber.endLabel, W - X0 + 22, YC + 70);
      // 위 줄: 임계각
      g.textAlign = 'right';
      g.font = `800 32px ${FONT}`;
      g.fillStyle = '#6ef0a0';
      g.fillText(cd === null ? T.fiber.noCrit : state.level === 0 ? S.easyCritical : T.fiber.critNow(Math.round(cd)), W - 24, 44, W * 0.7);
      g.textAlign = 'left';
      g.fillStyle = '#ffd36a';
      g.fillText(`${S.angle} ${state.theta}${'도'} · ${T.fiber.fromNormal}`, 24, 44, W * 0.5);
    });
  };

  const ex = new Explode(
    [
      { obj: sleeve, dir: [0, 1, 0.7], dist: 0.38, label: S.tags.clad, labelOffset: [-0.9, 0.2, 0] },
      { obj: core, dir: [0, 0, 0.5], dist: 0.2, label: S.tags.core, labelOffset: [0.5, -0.12, 0] }
    ],
    { bright: c.bright, color: WEB_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  tags.add(S.tags.boundary, loc(px, PH, pz, yaw, 0, 1.88, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.ray, loc(px, PH, pz, yaw, -1.5, 0.45, 0.05), { yaw, color: WEB_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 95, angle: 0.55, lens: 'cool', color: 0xf2fbff });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:wtags');
  let status: ReturnType<typeof statusLine> | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let angSl: { set(v: number): void } | null = null;
  let coreSl: { el: HTMLElement; set(v: number): void } | null = null;
  let outSl: { el: HTMLElement; set(v: number): void } | null = null;
  let infoEl: HTMLElement | null = null;
  let sweeping = false;

  const info = (): void => {
    if (!infoEl) return;
    const cd = crit();
    infoEl.textContent = cd === null ? T.fiber.noCrit : state.level === 0 ? `${S.easyCritical} · ${T.fiber.easyFixed}` : `${T.fiber.critNow(Math.round(cd))}`;
  };
  const verdict = (): void => {
    const t = tr();
    const cd = crit();
    if (cd === null) {
      state.verdict = 'index';
      status?.set(`${S.indexBad} ${T.fiber.noCrit}`, 'bad');
    } else if (t.trapped) {
      state.verdict = 'ok';
      status?.set(`${S.ok}. ${T.fiber.trapped}`, 'ok');
    } else {
      state.verdict = 'leak';
      status?.set(`${S.leakBad} ${T.fiber.bend}`, 'bad');
    }
  };
  const changed = (): void => {
    state.prog = -1;
    state.verdict = '';
    draw();
    info();
    const cd = crit();
    if (cd === null) status?.set(T.fiber.noCrit, 'info');
    else if (state.theta < cd && state.theta >= cd - 4) status?.set(T.fiber.near, 'info');
    else status?.set(T.fiber.start, 'info');
  };
  const shoot = (): void => {
    state.prog = 0;
    state.verdict = '';
    sweeping = false;
    status?.set(T.fiber.start, 'info');
  };
  const setLevel = (lv: 0 | 1): void => {
    demo.stop();
    sweeping = false;
    state.level = lv;
    state.nCore = 1.5;
    state.nOuter = 1.0;
    levelSeg?.set(lv);
    coreSl?.set(150);
    outSl?.set(100);
    if (coreSl) coreSl.el.style.display = lv === 1 ? '' : 'none';
    if (outSl) outSl.el.style.display = lv === 1 ? '' : 'none';
    changed();
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.realIndex, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['exp', 'simple'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      levelSeg = p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => setLevel(i === 0 ? 0 : 1), state.level);
      status = statusLine(p);
      angSl = p.slider({
        label: S.angle,
        min: 3,
        max: 87,
        step: 1,
        value: state.theta,
        format: (v) => T.fiber.degree(v),
        onInput: (v) => {
          demo.stop();
          sweeping = false;
          state.theta = v;
          changed();
        }
      });
      coreSl = p.slider({
        label: S.core,
        min: 100,
        max: 200,
        step: 5,
        value: 150,
        format: (v) => (v / 100).toFixed(2),
        onInput: (v) => {
          demo.stop();
          state.nCore = v / 100;
          changed();
        }
      });
      outSl = p.slider({
        label: S.outer,
        min: 100,
        max: 195,
        step: 5,
        value: 100,
        format: (v) => (v / 100).toFixed(2),
        onInput: (v) => {
          demo.stop();
          state.nOuter = v / 100;
          changed();
        }
      });
      coreSl.el.style.display = state.level === 1 ? '' : 'none';
      outSl.el.style.display = state.level === 1 ? '' : 'none';
      infoEl = el('div', { fontWeight: '800', margin: '6px 0', color: '#1f7a45' });
      p.body.appendChild(infoEl);
      p.button(S.shoot, () => {
        demo.stop();
        shoot();
      }, true);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          sweeping = false;
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        setLevel(0);
        state.theta = 20;
        angSl?.set(20);
        changed();
        dbtn.textContent = TEXT.ui.demoStop;
        sweeping = true;
        demo.start([
          { at: 0.5, run: () => status?.set(S.leakBad, 'bad') },
          { at: 11.0, run: () => {
              sweeping = false;
              dbtn.textContent = TEXT.ui.demo;
              state.prog = 0;
            } }
        ]);
      });
      p.body.appendChild(processRow());
      explodeSlider(p, ex);
      addNote(p, 'exp');
      addNote(p, 'simple');
      p.text(S.indexNote);
      addPhoto(x, S.id);
      draw();
      info();
      status.set(T.fiber.start, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      if (sweeping) {
        state.theta = Math.min(70, state.theta + dt * 4.5);
        const v = Math.round(state.theta);
        angSl?.set(v);
        state.prog = -1;
        draw();
        info();
        if (tr().trapped) status?.set(`${S.ok}. ${T.fiber.trapped}`, 'ok');
        else status?.set(S.leakBad, 'bad');
      }
      if (state.prog >= 0 && state.prog < 1) {
        state.prog += dt / 2.6;
        if (state.prog >= 1) {
          state.prog = 1;
          verdict();
        }
        draw();
      }
    },
    exit() {
      demo.stop();
      sweeping = false;
      ex.set(0, true);
      gate(true);
      state.level = 0;
      state.theta = 30;
      state.nCore = 1.5;
      state.nOuter = 1.0;
      state.prog = -1;
      state.verdict = '';
      draw();
      status = null;
      levelSeg = null;
      angSl = coreSl = outSl = null;
      infoEl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  draw();
  void LIGHT;
  return { stations: 1, update() {} };
}
