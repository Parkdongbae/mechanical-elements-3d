// net-sampling 소리 표본 뜨기: 부드러운 소리 물결을 1초에 몇 번 재는지(표본 수)·몇 단계로 나누는지(비트 수) 두 손잡이로
// 계단 물결을 만들고, 원래 물결과 겹쳐 보이고 소리로도 들어 본다(소리 끔이면 물결·막대로만).
// 체험용 소리·보이는 시간(1000분의 10초)·성공 기준은 체험용 숫자(꼬리표). 전화 8,000번·8비트와 시디 44,100번·16비트는 값 표 값(V3-009·011).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, BITS_COLOR, OK_COLOR, BAD_COLOR, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, clearBoard, el, loc, panelView, playSamples, stand, stopSamples, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { muskSoundOn } from '../../../../../musk/kit/audio';
import { BITS, GAP_OK, RATES, TONE_MAX, WINDOW, gap, gapCause, missed, quantize, render, stairs, wave } from './logic';

const S = TEXT.bits.sampling;
const SLOT = SLOTS['net-sampling']!;
const SCREEN = '#07140c';
const ORIG = '#aab4ac';
const REBUILT = '#ffd36a';

export function buildSampling(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  box(3.4, 1.9, 0.06, M.cabinet, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);
  // 받침 위 스피커 상자(소리가 나온다는 것을 보이는 작은 장치)
  box(0.34, 0.22, 0.2, M.steel, 1.3, 0.11, 0.1, st);
  box(0.26, 0.14, 0.02, M.ink, 1.3, 0.11, 0.21, st);

  const state = { rate: 4, bits: 5, level: 0 as 0 | 1, playing: '' as '' | 'orig' | 'rebuilt' };
  const rateOf = (): number => RATES[state.rate]!;
  const bitsOf = (): number => (state.level === 0 ? 8 : BITS[state.bits]!);
  const wv = new Board(1150, 480, 2.3, 0.96, () => {}, 0.8);
  wv.mesh.position.set(-0.5, 1.42, -0.385);
  const bars = new Board(1150, 230, 2.3, 0.46, () => {}, 0.8);
  bars.mesh.position.set(-0.5, 0.66, -0.385);
  const nums = new Board(1150, 150, 2.3, 0.3, () => {}, 0.8);
  nums.mesh.position.set(-0.5, 0.26, -0.385);
  const meter = new Board(420, 760, 0.8, 1.45, () => {}, 0.8);
  meter.mesh.position.set(1.2, 1.13, -0.385);
  dyn.add(wv.mesh, bars.mesh, nums.mesh, meter.mesh);
  clearBoard(meter);

  const frame = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = SCREEN;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
  };
  const samplePts = (): number => Math.floor(WINDOW * rateOf() + 1e-9) + 1;

  const drawWave = (): void => {
    wv.setDraw((g, w, h) => {
      frame(g, w, h);
      const m = 36;
      const X = (t: number): number => m + (t / WINDOW) * (w - 2 * m);
      const Y = (v: number): number => h / 2 - v * (h / 2 - m - 8);
      const r = rateOf();
      const b = bitsOf();
      // 격자·가운데 줄
      g.strokeStyle = 'rgba(93,255,154,0.16)';
      g.lineWidth = 2;
      for (let k = 0; k <= 10; k++) {
        g.beginPath();
        g.moveTo(X((k / 10) * WINDOW), m);
        g.lineTo(X((k / 10) * WINDOW), h - m);
        g.stroke();
      }
      g.strokeStyle = 'rgba(93,255,154,0.4)';
      g.beginPath();
      g.moveTo(m, h / 2);
      g.lineTo(w - m, h / 2);
      g.stroke();
      // 높이를 나눈 단계 줄(단계가 적을 때만)
      if (b <= 3) {
        g.strokeStyle = 'rgba(255,211,106,0.28)';
        const L = 2 ** b;
        for (let i = 0; i < L; i++) {
          const y = Y((i / (L - 1)) * 2 - 1);
          g.beginPath();
          g.moveTo(m, y);
          g.lineTo(w - m, y);
          g.stroke();
        }
      }
      // 놓친 구간(빨강)
      const N = 60;
      const miss = missed(r, b, N);
      g.fillStyle = 'rgba(224,87,74,0.30)';
      miss.forEach((mm, i) => {
        if (mm) g.fillRect(X((i / N) * WINDOW), m, X(((i + 1) / N) * WINDOW) - X((i / N) * WINDOW) + 1, h - 2 * m);
      });
      // 원래 물결(회색)
      g.strokeStyle = ORIG;
      g.lineWidth = 7;
      g.beginPath();
      for (let i = 0; i <= 400; i++) {
        const t = (i / 400) * WINDOW;
        if (i === 0) g.moveTo(X(t), Y(wave(t)));
        else g.lineTo(X(t), Y(wave(t)));
      }
      g.stroke();
      // 다시 만든 계단 물결(색)
      g.strokeStyle = REBUILT;
      g.lineWidth = 6;
      g.beginPath();
      let prevY = 0;
      for (let k = 0; k < samplePts(); k++) {
        const t0 = k / r;
        const t1 = Math.min(WINDOW, (k + 1) / r);
        const y = Y(quantize(wave(t0), b));
        if (k === 0) g.moveTo(X(t0), y);
        else g.lineTo(X(t0), y);
        g.lineTo(X(t1), y);
        prevY = y;
      }
      void prevY;
      g.stroke();
      // 표본 점(많지 않을 때)
      if (samplePts() <= 70) {
        g.fillStyle = '#ffffff';
        for (let k = 0; k < samplePts(); k++) {
          const t = k / r;
          if (t > WINDOW) break;
          g.beginPath();
          g.arc(X(t), Y(wave(t)), samplePts() > 40 ? 5 : 9, 0, Math.PI * 2);
          g.fill();
        }
      }
      // 이름
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = ORIG;
      g.fillText(T.sampling.origName, m + 6, h - 12);
      g.fillStyle = REBUILT;
      g.fillText(T.sampling.rebuiltName, m + 190, h - 12);
      g.fillStyle = '#ff8f84';
      if (miss.some(Boolean)) g.fillText(r < 2 * TONE_MAX ? T.sampling.missedLabel : T.sampling.roughLabel, m + 400, h - 12);
      g.textAlign = 'right';
      g.fillStyle = '#5dff9a';
      g.fillText(T.sampling.perSec(r), w - m, 32);
    });
  };
  const drawBars = (): void => {
    bars.setDraw((g, w, h) => {
      frame(g, w, h);
      const r = rateOf();
      const b = bitsOf();
      const m = 36;
      const n = Math.min(samplePts(), 48);
      const bw = (w - 2 * m) / Math.max(1, n);
      g.fillStyle = REBUILT;
      for (let k = 0; k < n; k++) {
        const v = quantize(wave(k / r), b);
        const hh = ((v + 1) / 2) * (h - 60);
        g.fillRect(m + k * bw + bw * 0.12, h - 22 - hh, bw * 0.76, hh);
      }
      g.font = `700 24px ${FONT}`;
      g.fillStyle = '#5dff9a';
      g.textAlign = 'left';
      g.fillText(`${S.tags.bar}`, m, 28);
    });
  };
  const drawNums = (): void => {
    nums.setDraw((g, w, h) => {
      frame(g, w, h);
      const r = rateOf();
      const b = bitsOf();
      const L = 2 ** b;
      const n = Math.min(samplePts(), 10);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 40px ${FONT}`;
      g.fillStyle = '#5dff9a';
      for (let k = 0; k < n; k++) {
        const idx = Math.round(((quantize(wave(k / r), b) + 1) / 2) * (L - 1));
        g.fillText(`${idx}`, 60 + (n > 1 ? (k * (w - 120)) / (n - 1) : (w - 120) / 2), h / 2 + 4);
      }
      if (samplePts() > n) g.fillText('…', w - 50, h / 2 + 4);
    });
  };
  const drawMeter = (): void => {
    meter.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      const gp = gap(rateOf(), bitsOf());
      const top = 90;
      const bot = h - 60;
      const full = 1.0;
      const Yv = (v: number): number => bot - Math.min(1, v / full) * (bot - top);
      g.fillStyle = 'rgba(255,255,255,0.1)';
      g.fillRect(w / 2 - 50, top, 100, bot - top);
      const ok = gp < GAP_OK;
      g.fillStyle = ok ? '#4cc47a' : '#e0574a';
      g.fillRect(w / 2 - 50, Yv(gp), 100, bot - Yv(gp));
      g.strokeStyle = '#6ef0a0';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(w / 2 - 90, Yv(GAP_OK));
      g.lineTo(w / 2 + 90, Yv(GAP_OK));
      g.stroke();
      g.font = `800 38px ${FONT}`;
      g.textAlign = 'center';
      g.fillStyle = '#5dff9a';
      g.fillText(S.gap, w / 2, 50);
    });
  };
  const refresh = (): void => {
    drawWave();
    drawBars();
    drawNums();
    drawMeter();
  };

  // 분해 보기: 높이 막대 줄·숫자 줄
  const ex = new Explode(
    [
      { obj: bars.mesh, dir: [0, 0, 1], dist: 0.6, label: S.tags.bar, labelOffset: [0, 0.3, 0.05] },
      { obj: nums.mesh, dir: [0, -0.3, 1], dist: 0.7, label: S.tags.numbers, labelOffset: [0, -0.22, 0.05] }
    ],
    { bright: c.bright, color: BITS_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  tags.add(S.tags.wave, loc(px, PH, pz, yaw, -1.3, 1.98, -0.3), { yaw, color: BITS_COLOR });
  tags.add(S.tags.point, loc(px, PH, pz, yaw, -0.1, 1.98, -0.3), { yaw, color: BITS_COLOR });
  tags.add(S.tags.rebuilt, loc(px, PH, pz, yaw, 0.95, 1.98, -0.3), { yaw, color: BITS_COLOR });
  tags.add(S.tags.numbers, loc(px, PH, pz, yaw, -0.5, 0.06, -0.3), { yaw, color: BITS_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 90, angle: 0.55, lens: 'cool', color: 0xf0fff4 });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:btags');
  let status: ReturnType<typeof statusLine> | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let rateSl: { set(v: number): void; el: HTMLElement } | null = null;
  let bitsSl: { set(v: number): void; el: HTMLElement } | null = null;
  let playBox: HTMLElement | null = null;

  const judge = (): void => {
    const r = rateOf();
    const b = bitsOf();
    const gp = gap(r, b);
    if (gp < GAP_OK) status?.set(`${S.ok}.`, 'ok');
    // 가장 높은 진동수의 두 배보다 적으면 오르내림을 놓치고, 그보다 많으면 오르내림은 따라가지만 계단이 거칠다(더 알아보기와 맞춤)
    else if (gapCause(r, b) === 'rate') status?.set(r < 2 * TONE_MAX ? S.fewSamples : T.sampling.coarse, 'bad');
    else status?.set(S.fewBits, 'bad');
  };
  const apply = (): void => {
    refresh();
    judge();
  };
  const setLevel = (lv: 0 | 1): void => {
    demo.stop();
    state.level = lv;
    levelSeg?.set(lv);
    if (bitsSl) bitsSl.el.style.display = lv === 1 ? '' : 'none';
    apply();
  };
  const hear = (what: 'orig' | 'rebuilt'): void => {
    const on = muskSoundOn();
    if (!on) {
      status?.set(T.sampling.soundOff, 'info');
      return;
    }
    const data = render(44100, 0.7, what === 'rebuilt', rateOf(), bitsOf());
    if (!playSamples(true, data, 44100)) status?.set(T.sampling.soundOff, 'info');
    else status?.set(what === 'rebuilt' ? T.sampling.hearRebuilt : T.sampling.hearOrig, 'info');
  };
  const setReal = (rate: number, bits: number): void => {
    state.rate = RATES.indexOf(rate as (typeof RATES)[number]);
    state.bits = BITS.indexOf(bits as (typeof BITS)[number]);
    rateSl?.set(state.rate);
    bitsSl?.set(state.bits);
    if (state.level === 0) setLevel(bits === 8 ? 0 : 1);
    else apply();
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['exp', 'simple'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      levelSeg = p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => setLevel(i === 0 ? 0 : 1), state.level);
      status = statusLine(p);
      rateSl = p.slider({
        label: S.rate,
        min: 0,
        max: RATES.length - 1,
        step: 1,
        value: state.rate,
        format: (v) => T.sampling.perSec(RATES[v]!),
        onInput: (v) => {
          demo.stop();
          state.rate = v;
          apply();
        }
      });
      bitsSl = p.slider({
        label: S.bits,
        min: 0,
        max: BITS.length - 1,
        step: 1,
        value: state.bits,
        format: (v) => `${BITS[v]}${T.sampling.unitBits} · ${T.sampling.levels(BITS[v]!)}`,
        onInput: (v) => {
          demo.stop();
          state.bits = v;
          apply();
        }
      });
      bitsSl.el.style.display = state.level === 1 ? '' : 'none';
      playBox = el('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '6px 0' });
      const b1 = p.button(T.sampling.hearOrig, () => hear('orig'));
      const b2 = p.button(S.listen, () => hear('rebuilt'), true);
      b2.textContent = `${S.listen} — ${T.sampling.hearRebuilt}`;
      const b3 = p.button(T.sampling.stop, () => stopSamples());
      playBox.append(b1, b2, b3);
      p.body.appendChild(playBox);
      // 실제 값 견줌 칸
      const real = el('div', { margin: '8px 0', padding: '8px 10px', borderRadius: '10px', background: 'rgba(127,211,155,0.14)', lineHeight: '1.5' });
      for (const t of S.real) real.appendChild(el('p', { margin: '4px 0' }, t));
      const rb = el('div', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
      const pb = p.button(T.sampling.phone, () => {
        demo.stop();
        setReal(8000, 8);
        status?.set(T.sampling.phoneSet, 'info');
      });
      const cb = p.button(T.sampling.cd, () => {
        demo.stop();
        setReal(44100, 16);
        status?.set(T.sampling.cdSet, 'info');
      });
      rb.append(pb, cb);
      real.appendChild(rb);
      p.body.appendChild(real);
      // 더 알아보기(접기)
      const det = document.createElement('details');
      det.style.margin = '6px 0';
      const sm = el('summary', { fontWeight: '800', cursor: 'pointer' }, T.sampling.deeperHead);
      det.append(sm, el('p', { margin: '6px 0' }, S.deeper.replace(/^더 알아보기:\s*/, '')), el('p', { margin: '6px 0' }, T.sampling.deeperThis), el('p', { margin: '6px 0' }, T.sampling.stairNote));
      p.body.appendChild(det);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        setLevel(0);
        dbtn.textContent = TEXT.ui.demoStop;
        const seq = [0, 3, 5, 8];
        demo.start([
          ...seq.map((r, i) => ({
            at: 0.4 + i * 2.4,
            run: () => {
              state.rate = r;
              rateSl?.set(r);
              refresh();
              status?.set(T.sampling.demoStages[i]!, 'info');
            }
          })),
          { at: 0.4 + seq.length * 2.4 + 0.6, run: () => {
              dbtn.textContent = TEXT.ui.demo;
              judge();
            } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addPhoto(x, S.id);
      refresh();
      status.set(state.level === 0 ? T.sampling.startEasy : T.sampling.start, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
    },
    exit() {
      demo.stop();
      stopSamples();
      ex.set(0, true);
      gate(true);
      state.rate = 4;
      state.bits = 5;
      state.level = 0;
      refresh();
      status = null;
      levelSeg = null;
      rateSl = bitsSl = null;
      playBox = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  refresh();
  void OK_COLOR;
  void BAD_COLOR;
  void stairs;
  void THREE;
  return { stations: 1, update() {} };
}
