// radio-modulation 소리를 싣는 두 방법 — 소리 물결(낮은·높은 소리)을 전파에 싣는 두 방식(높이로 싣기·촘촘함으로 싣기)을 세 줄 그래프로 견준다.
// 모형 규칙(단순하게 그린 모형): 화면 한 칸은 아주 짧은 순간을 늘려 그린 것이다. 높이로 실은 쪽은 받는 쪽이 전파의 높이를 읽어서 잡음이 곧바로 소리에 끼고,
// 촘촘함으로 실은 쪽은 촘촘함의 변화를 읽어서 높이의 흔들림이 걸러진다(c/wave.ts 가 두 방식을 모두 계산하고, 들리는 지직거림도 그 오차에서 나온다).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, OK_COLOR, BAD_COLOR, SOUND, WAVE, clamp01, creamBack, inkCss, light, statusLine, subHead, levelChoice, Demo, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { CX } from './text';
import { Exp3, type Part, box, cyl, loc, mesh, panelView, stand } from './util';
import { NS, simulate, type ModSim, type Tone } from './wave';
import { playMelody, stopMelody } from './synth';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.modulation;
const T = CX.mod;
const SLOT = SLOTS['radio-modulation']!;
const PH = 0.8;
const NOISE = [0, 0.25, 0.5, 0.75, 1];
const BASE: Record<Tone, number> = { low: 220, high: 440 };

export function buildModulation(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.2, 0.5, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;

  // ── 정적: 칠판 틀·받침 다리·스피커 상자·손잡이 받침 ──
  box(2.18, 1.36, 0.06, M.frame, 0, 0.84, -0.25, st);
  box(2.26, 0.05, 0.1, M.brass, 0, 1.54, -0.25, st);
  box(2.26, 0.05, 0.1, M.brass, 0, 0.14, -0.25, st);
  // 스피커 상자(왼쪽)와 소리통 — 나팔꽃 모양
  box(0.46, 0.34, 0.3, M.wood, -0.82, 0.17, 0.2, st);
  const grill = cyl(0.13, 0.13, 0.02, M.ink, -0.82, 0.19, 0.355, st, 20);
  grill.rotation.x = Math.PI / 2;
  // 손잡이(잡음) 받침
  box(0.34, 0.12, 0.28, M.wood, 0.85, 0.06, 0.2, st);
  cyl(0.065, 0.065, 0.03, M.brass, 0.85, 0.135, 0.2, st, 16);

  // ── 움직이는 것 ──
  const cone = cyl(0.1, 0.06, 0.04, M.paper, -0.82, 0.19, 0.368, dyn, 20);
  cone.rotation.x = Math.PI / 2;
  const knob = new THREE.Group();
  knob.position.set(0.85, 0.15, 0.2);
  cyl(0.052, 0.052, 0.045, M.ebonite, 0, 0.02, 0, knob, 18);
  box(0.075, 0.008, 0.012, M.paper, 0.02, 0.046, 0, knob);
  dyn.add(knob);
  const glow = mesh(new THREE.TorusGeometry(0.13, 0.008, 6, 28), M.sound, -0.82, 0.19, 0.372, dyn);
  glow.visible = false;

  const st2 = {
    active: false,
    lv: 0 as 0 | 1,
    tone: 'low' as Tone,
    noise: 0,
    pick: -1,
    showWave: true,
    heardAm: false,
    heardFm: false,
    sim: simulate('low', 0, 3) as ModSim,
    seed: 3,
    reseed: 0,
    play: 0,
    amErr: 0,
    fmErr: 0,
    done: false,
    qDone: false,
    msgDone: ''
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let meters: { am: { set(k: number, t?: string): void }; fm: { set(k: number, t?: string): void } } | null = null;
  let q2: HTMLElement | null = null;
  let checkBtn: HTMLButtonElement | null = null;
  let noiseCtl: { set(v: number): void } | null = null;
  let toneCtl: { set(i: number): void } | null = null;
  let pickCtl: { el: HTMLElement; set(i: number): void } | null = null;
  const demo = new Demo();

  const W = 1536;
  const H = 1000;
  // 밝은 모드에서 발광이 세면 크림 바탕과 선이 하얗게 날아가 그래프가 안 보인다 — 밝은 모드는 발광을 낮춘다
  const board = new Board(W, H, 2.04, 1.328, () => {}, c.bright ? 0.1 : 0.5);
  board.mesh.position.set(0, 0.84, -0.215);
  dyn.add(board.mesh);

  const plot = (g: CanvasRenderingContext2D, arr: Float32Array, x0: number, y0: number, w: number, h: number, scale: number, color: string, lw: number): void => {
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < NS; i += 1) {
      const x = x0 + (i / (NS - 1)) * w;
      const y = y0 + h / 2 - (arr[i]! / scale) * (h / 2);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };

  const drawBoard = (): void => {
    board.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const ink = inkCss(c.bright);
      const hidden = st2.lv === 1 && !st2.showWave;
      const colW = (w - 150) / 2;
      const rowY = [170, 430, 690];
      const rowH = 220;
      g.textBaseline = 'middle';
      for (let col = 0; col < 2; col++) {
        const x0 = 112 + col * (colW + 20);
        const sel = st2.pick === col;
        g.fillStyle = c.bright ? (sel ? 'rgba(224,144,58,0.2)' : 'rgba(0,0,0,0.04)') : sel ? 'rgba(224,144,58,0.26)' : 'rgba(255,255,255,0.05)';
        g.fillRect(x0 - 8, 70, colW + 16, h - 100);
        g.fillStyle = ink;
        g.font = `800 40px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(T.cols[col]!, x0, 48);
        for (let r = 0; r < 3; r++) {
          const y = rowY[r]!;
          g.strokeStyle = c.bright ? 'rgba(60,50,40,0.45)' : 'rgba(127,127,127,0.35)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x0, y + rowH / 2);
          g.lineTo(x0 + colW, y + rowH / 2);
          g.stroke();
          g.fillStyle = ink;
          g.font = `800 34px ${FONT}`;
          g.textAlign = 'left';
          g.fillText(T.rows[r]!, x0 + 6, y - 14);
          if (hidden) {
            g.fillStyle = 'rgba(127,127,127,0.5)';
            g.font = `800 60px ${FONT}`;
            g.textAlign = 'center';
            g.fillText('?', x0 + colW / 2, y + rowH / 2);
            continue;
          }
          const sim = st2.sim;
          if (r === 0) plot(g, sim.msg, x0, y, colW, rowH, 1.3, c.bright ? '#a04c08' : '#e0903a', c.bright ? 9 : 6);
          else if (r === 1) {
            const arr = col === 0 ? sim.am : sim.fm;
            plot(g, arr, x0, y, colW, rowH, 2.6, c.bright ? '#4a1f96' : '#b48cf0', c.bright ? 5 : 3);
            // 높이로 싣기에서는 높이(위아래 둘레)를 점선으로 보인다
            if (col === 0) {
              g.setLineDash([8, 8]);
              g.strokeStyle = c.bright ? '#b0560a' : 'rgba(224,144,58,0.9)';
              g.lineWidth = c.bright ? 4 : 3;
              for (const sgn of [1, -1]) {
                g.beginPath();
                for (let i = 0; i < NS; i += 2) {
                  const x = x0 + (i / (NS - 1)) * colW;
                  const y2 = y + rowH / 2 - sgn * ((1 + 0.7 * sim.msg[i]!) / 2.6) * (rowH / 2);
                  if (i === 0) g.moveTo(x, y2);
                  else g.lineTo(x, y2);
                }
                g.stroke();
              }
              g.setLineDash([]);
            }
          } else {
            // 원래 소리(옅게)와 되찾은 소리
            plot(g, sim.msg, x0, y, colW, rowH, 1.3, c.bright ? 'rgba(176,86,10,0.4)' : 'rgba(224,144,58,0.35)', 6);
            plot(g, col === 0 ? sim.amRec : sim.fmRec, x0, y, colW, rowH, 1.3, col === 0 ? '#c8302b' : '#1f9a58', c.bright ? 7 : 5);
          }
        }
        // 지직거림 막대
        const e = col === 0 ? st2.amErr : st2.fmErr;
        g.fillStyle = 'rgba(127,127,127,0.25)';
        g.fillRect(x0, h - 50, colW, 18);
        g.fillStyle = col === 0 ? '#d9534f' : '#2fb36f';
        g.fillRect(x0, h - 50, colW * clamp01(e / 0.3), 18);
        g.fillStyle = ink;
        g.font = `700 24px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(e < 0.05 ? T.clean : T.noisy, x0, h - 14);
      }
    });
  };

  // 이름표(정적 한 판)
  const TG = S.tags;
  // 이름표는 그래프를 가리지 않게 칠판 틀 위에 둔다(줄 이름 「소리·실은 전파·되찾은 소리」는 칠판에 적혀 있다)
  tags.add(TG.am, loc(px, PH, pz, yaw, -0.5, 1.7, -0.2), { yaw, color: C_COLOR });
  tags.add(TG.fm, loc(px, PH, pz, yaw, 0.5, 1.7, -0.2), { yaw, color: C_COLOR });
  tags.add(TG.noise, loc(px, PH, pz, yaw, 0.85, 0.2, 0.42), { yaw, color: C_COLOR });
  tags.add(TG.speaker, loc(px, PH, pz, yaw, -0.82, 0.2, 0.42), { yaw, color: C_COLOR });
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.9, pz], { intensity: 150, angle: 0.5, lens: 'warm', color: 0xffe2c0 });

  const resim = (): void => {
    st2.sim = simulate(st2.tone, NOISE[st2.noise]!, st2.seed);
    // 오차를 천천히 따라가게(막대가 널뛰지 않게)
    st2.amErr += (st2.sim.amErr - st2.amErr) * 0.5;
    st2.fmErr += (st2.sim.fmErr - st2.fmErr) * 0.5;
    drawBoard();
    meters?.am.set(clamp01(st2.sim.amErr / 0.3), '');
    meters?.fm.set(clamp01(st2.sim.fmErr / 0.3), '');
  };

  const listen = (which: 0 | 1): void => {
    st2.pick = which;
    pickCtl?.set(which);
    if (which === 0) st2.heardAm = true;
    else st2.heardFm = true;
    const err = which === 0 ? st2.sim.amErr : st2.sim.fmErr;
    const ok = playMelody(BASE[st2.tone], err);
    st2.play = ok ? 1.5 : 0.5;
    glow.visible = true;
    drawBoard();
    const noisy = st2.noise >= 2;
    if (which === 0 && noisy) status?.set(S.exp.badAm, 'bad');
    else if (which === 1 && noisy) status?.set(T.fmWins, 'info');
    else status?.set(ok ? T.needNoise : `${T.needNoise} ${T.soundOff}`, 'info');
    if (st2.lv === 0 && st2.heardAm && st2.heardFm && noisy && !st2.done) {
      st2.done = true;
      status?.set(S.exp.ok, 'ok');
    }
  };

  const reset = (): void => {
    demo.stop();
    stopMelody();
    st2.noise = st2.lv === 1 ? 3 : 0;
    st2.pick = -1;
    st2.showWave = st2.lv === 0;
    st2.heardAm = st2.heardFm = false;
    st2.done = false;
    st2.qDone = false;
    st2.amErr = st2.fmErr = 0;
    noiseCtl?.set(st2.noise);
    if (checkBtn) checkBtn.style.display = st2.lv === 1 ? '' : 'none';
    pickCtl?.el.querySelectorAll('button').forEach((b) => b.classList.remove('is-on'));
    q2?.replaceChildren();
    resim();
    status?.set(st2.lv === 0 ? T.needNoise : S.exp.taskNormal, 'info');
  };

  const buildQ2 = (): void => {
    if (!q2) return;
    q2.replaceChildren();
    const h = document.createElement('div');
    h.className = 'mk-exp-text';
    h.style.fontWeight = '800';
    h.textContent = S.exp.q2;
    q2.appendChild(h);
    const row = document.createElement('div');
    row.className = 'mk-exp-seg';
    S.exp.q2Opts.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o;
      b.addEventListener('click', () => {
        if (i === S.exp.q2Answer) status?.set(S.exp.ok2, 'ok');
        else status?.set(S.exp.bad2, 'bad');
      });
      row.appendChild(b);
    });
    q2.appendChild(row);
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    cards: S.cards,
    also: S.also,
    more: S.more,
    notes: ['simple', 'exp'],
    get view() {
      return panelView(px, PH + 0.3, pz, yaw, 3.7, 0.95, 0.12);
    },
    get viewPhone() {
      return panelView(px, PH + 0.5, pz, yaw, 3.6, 0.9, 0);
    },
    orbit: [1.8, 6],
    build(x, p) {
      st2.active = true;
      levelChoice(p, (lv) => {
        st2.lv = lv;
        reset();
      }, st2.lv);
      status = statusLine(p);
      subHead(p, T.pickLabel);
      toneCtl = p.choices(T.pick, (i) => {
        st2.tone = i === 0 ? 'low' : 'high';
        resim();
      }, st2.tone === 'low' ? 0 : 1);
      noiseCtl = p.slider({
        label: S.exp.noise,
        min: 0,
        max: 4,
        step: 1,
        value: st2.noise,
        format: (v) => T.noiseVal[v]!,
        ends: [T.noiseVal[0]!, T.noiseVal[4]!],
        onInput: (v) => {
          st2.noise = v;
          resim();
        }
      });
      subHead(p, S.exp.listen);
      pickCtl = p.choices([S.exp.byHeight, S.exp.byDensity], (i) => {
        st2.pick = i;
        drawBoard();
      }, 0);
      pickCtl.el.querySelectorAll('button').forEach((b) => b.classList.remove('is-on'));
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0;';
      T.hear.forEach((label, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn mk-btn-primary';
        b.textContent = label;
        b.addEventListener('click', () => {
          demo.stop();
          listen(i as 0 | 1);
        });
        row.appendChild(b);
      });
      p.body.appendChild(row);
      p.button(S.exp.wave, () => {
        st2.showWave = !st2.showWave;
        resim();
      });
      meters = { am: p.meter(`${S.exp.byHeight} — ${T.noisy}`), fm: p.meter(`${S.exp.byDensity} — ${T.noisy}`) };
      // 보통: 방식을 고른 뒤 확인(창을 연 뒤 난이도를 바꿔도 쓸 수 있게 늘 만들어 두고 쉬움에서는 숨긴다)
      checkBtn = p.button(T.checkBtn, () => {
        if (st2.pick === 1) {
          st2.done = true;
          status?.set(S.exp.ok, 'ok');
          buildQ2();
        } else if (st2.pick === 0) status?.set(S.exp.badAm, 'bad');
        else status?.set(S.exp.taskNormal, 'info');
      });
      checkBtn.style.display = st2.lv === 1 ? '' : 'none';
      q2 = document.createElement('div');
      p.body.appendChild(q2);
      p.button(TEXT.ui.demo, () => startDemo());
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt) {
      demo.update(dt);
      if (!st2.active) return;
      st2.play = Math.max(0, st2.play - dt);
      glow.visible = st2.play > 0;
      cone.scale.setScalar(st2.play > 0 ? 1 + 0.08 * Math.sin(st2.play * 38) : 1);
      knob.rotation.y = -(st2.noise / 4) * Math.PI * 1.4;
      // 잡음이 있을 때는 잡음 모양을 살짝 바꿔 가며 살아 있게(0.25초마다)
      st2.reseed += dt;
      if (st2.reseed > 0.25 && st2.noise > 0) {
        st2.reseed = 0;
        st2.seed = (st2.seed % 9) + 1;
        resim();
      }
    },
    exit() {
      st2.active = false;
      demo.stop();
      stopMelody();
      glow.visible = false;
      cone.scale.setScalar(1);
      status = null;
      meters = null;
      q2 = null;
      checkBtn = null;
      noiseCtl = null;
      toneCtl = null;
      pickCtl = null;
    }
  });

  function startDemo(): void {
    reset();
    status?.set(S.exp.demo, 'info');
    demo.start([
      { at: 0.4, run: () => { st2.noise = 3; noiseCtl?.set(3); resim(); } },
      { at: 1.2, run: () => listen(0) },
      { at: 4.2, run: () => listen(1) },
      { at: 7.4, run: () => status?.set(TEXT.ui.demoEnd, 'info') }
    ]);
  }

  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.1, experience: exp });
  void OK_COLOR;
  void BAD_COLOR;
  void SOUND;
  void WAVE;
  void toneCtl;
  return {
    stations: 1,
    update() {},
    dispose() {
      stopMelody();
    }
  };
}
