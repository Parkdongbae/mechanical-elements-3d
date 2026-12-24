// radio-kr-radio 우리나라 첫 라디오 방송 — 1920년대 라디오 수신기(동조 손잡이·눈금판·스피커)와 경성방송국 송신 안테나 모형.
// 값: 경성방송국 호출 부호 JODK · 출력 1킬로와트 · 주파수 690킬로헤르츠(값 표 V2-139), 파장 약 435 m(계산, V2-074). 시험 방송 1924년 11월, 정규 방송 1927년 2월 16일.
// 눈금 위치별 세기는 단순하게 그린 모형이다(방송이 들리는 폭은 체험용 숫자).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, WAVE, WaveRings, clamp01, creamBack, inkCss, light, statusLine, subHead, levelChoice, Demo, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { CX } from './text';
import { Exp3, type Part, box, cyl, dialStrip, loc, mergePieces, mesh, panelView, stand } from './util';
import { Tuner } from './synth';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.krRadio;
const T = CX.kr;
const SLOT = SLOTS['radio-kr-radio']!;
const PH = 0.8;
const F0 = 690;
const FMIN = 500;
const FMAX = 1600;

export function buildKrRadio(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.15, 0.5, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const cloth = c.P.get('rd:cloth', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb89a68 : 0x6a5434, roughness: 0.95 }));

  // ── 수신기: 호두나무 상자 ──
  box(0.86, 0.56, 0.4, M.wood, -0.38, 0.28, 0.0, st);
  box(0.9, 0.04, 0.44, M.woodLight, -0.38, 0.58, 0.0, st);
  // 스피커 천(왼쪽) — 둥근 무늬
  const spk = cyl(0.17, 0.17, 0.012, cloth, -0.58, 0.32, 0.205, st, 24);
  spk.rotation.x = Math.PI / 2;
  const rings: { geo: THREE.BufferGeometry; p: [number, number, number]; r: [number, number, number] }[] = [];
  for (let i = 1; i <= 3; i++) rings.push({ geo: new THREE.TorusGeometry(0.04 * i, 0.004, 5, 24), p: [-0.58, 0.32, 0.215], r: [0, 0, 0] });
  mesh(mergePieces(rings), M.iron, 0, 0, 0, st);
  // 눈금판 틀(오른쪽 위)
  box(0.44, 0.22, 0.02, M.ebonite, -0.2, 0.42, 0.205, st);
  // 안테나 단자
  cyl(0.02, 0.02, 0.06, M.brass, -0.7, 0.62, -0.12, st, 10);
  // 송신탑(경성방송국): 네 기둥 + 가로·빗 막대(한 덩어리)
  const lattice: { geo: THREE.BufferGeometry; p: [number, number, number]; r?: [number, number, number] }[] = [];
  const TH = 1.55;
  for (const [dx, dz] of [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]] as [number, number][]) lattice.push({ geo: new THREE.CylinderGeometry(0.007, 0.011, TH, 5), p: [dx * (1 - 0.0), TH / 2, dz] });
  for (let i = 1; i < 10; i++) {
    const y = (i / 10) * TH;
    const w = 0.1 * (1 - (y / TH) * 0.55);
    lattice.push({ geo: new THREE.BoxGeometry(w, 0.006, 0.006), p: [0, y, w / 2] });
    lattice.push({ geo: new THREE.BoxGeometry(w, 0.006, 0.006), p: [0, y, -w / 2] });
    lattice.push({ geo: new THREE.BoxGeometry(0.006, 0.006, w), p: [w / 2, y, 0] });
    lattice.push({ geo: new THREE.BoxGeometry(0.006, 0.006, w), p: [-w / 2, y, 0] });
  }
  const TX = 0.75;
  const tower = mesh(mergePieces(lattice), M.iron, TX, 0.04, -0.05, st);
  void tower;
  box(0.24, 0.04, 0.24, M.frame, TX, 0.02, -0.05, st);
  cyl(0.02, 0.02, 0.06, M.glass, TX, 0.04 + TH, -0.05, st, 8);

  // ── 움직이는 것: 눈금판 그림판, 손잡이, 송신 물결 ──
  const dial = new Board(768, 320, 0.4, 0.17, () => {}, c.bright ? 0.2 : 0.7);
  dial.mesh.position.set(-0.2, 0.42, 0.218);
  dyn.add(dial.mesh);
  const knob = new THREE.Group();
  knob.position.set(0.1, 0.34, 0.215);
  const kb = cyl(0.06, 0.06, 0.04, M.ebonite, 0, 0, 0, knob, 20);
  kb.rotation.x = Math.PI / 2;
  const kp = box(0.012, 0.05, 0.01, M.paper, 0, 0.02, 0.022, knob);
  void kp;
  dyn.add(knob);
  const rings2 = new WaveRings(WAVE, 8, 0.02);
  rings2.mesh.position.set(TX, 0.04 + TH, -0.05);
  rings2.reach = 1.1;
  rings2.speed = 0.7;
  rings2.every = 0.5;
  dyn.add(rings2.mesh);
  const beacon = mesh(new THREE.SphereGeometry(0.022, 10, 8), M.glowC, TX, 0.04 + TH + 0.05, -0.05, dyn);

  // 이름표
  const TG = S.tags;
  tags.add(TG.antenna, loc(px, PH, pz, yaw, -0.7, 0.85, -0.12), { yaw, color: C_COLOR });
  tags.add(TG.dial, loc(px, PH, pz, yaw, -0.1, 0.84, 0.2), { yaw, color: C_COLOR });
  tags.add(TG.speaker, loc(px, PH, pz, yaw, -0.58, 0.72, 0.2), { yaw, color: C_COLOR });
  tags.add(TG.tower, loc(px, PH, pz, yaw, TX, 1.78, -0.05), { yaw, color: C_COLOR });
  tags.add(T.callSign, loc(px, PH, pz, yaw, TX, 1.92, -0.05), { yaw, color: C_COLOR });
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.8, pz], { intensity: 140, angle: 0.5, lens: 'warm', color: 0xffe0b8 });

  const st2 = {
    active: false,
    lv: 0 as 0 | 1,
    year: 1924,
    f: 1200,
    heard: false,
    tuned: 0,
    done: false,
    pulse: 0,
    msg: '',
    measured: false
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let strip: ReturnType<typeof dialStrip> | null = null;
  let freqCtl: { set(v: number): void } | null = null;
  let yearCtl: { set(v: number): void } | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  let eventEl: HTMLElement | null = null;
  let lenBox: HTMLElement | null = null;
  let tuner: Tuner | null = null;
  const demo = new Demo();

  const sig = (): number => {
    const d = (st2.f - F0) / 7;
    return 1 / (1 + d * d);
  };

  const drawDial = (): void => {
    dial.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#f4ead0' : '#2a2012';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = c.bright ? '#4a3420' : '#e9d9b0';
      g.fillStyle = g.strokeStyle;
      g.lineWidth = 4;
      g.font = `800 32px ${FONT}`;
      g.textAlign = 'center';
      const xOf = (f: number): number => 40 + ((f - FMIN) / (FMAX - FMIN)) * (w - 80);
      for (let f = FMIN; f <= FMAX; f += 50) {
        const major = f % 100 === 0;
        g.beginPath();
        g.moveTo(xOf(f), h - 70);
        g.lineTo(xOf(f), h - (major ? 120 : 95));
        g.stroke();
        if (major && (f % 200 === 0 || f === 1600) && !(st2.lv === 1 && !st2.heard)) g.fillText(String(f), xOf(f), h - 140 - 10);
      }
      if (st2.lv === 1 && !st2.heard) {
        g.font = `800 56px ${FONT}`;
        g.fillText('?', w / 2, 100);
      }
      g.fillStyle = '#d9534f';
      g.fillRect(xOf(st2.f) - 4, 40, 8, h - 60);
      g.fillStyle = c.bright ? '#4a3420' : '#e9d9b0';
      g.font = `700 28px ${FONT}`;
      g.fillText('kHz', w - 56, 40);
    });
  };

  const setMsg = (t: string, k: 'ok' | 'bad' | 'info'): void => {
    if (st2.msg === t) return;
    st2.msg = t;
    status?.set(t, k);
  };

  const showEvents = (): void => {
    if (!eventEl) return;
    eventEl.replaceChildren();
    const add = (t: string, strong: boolean): void => {
      const d = document.createElement('div');
      d.className = 'mk-exp-text';
      d.style.cssText = `padding:6px 10px;margin:4px 0;border-left:4px solid #e0903a;background:rgba(224,144,58,${strong ? 0.2 : 0.1});border-radius:6px;font-weight:${strong ? 800 : 600};`;
      d.textContent = t;
      eventEl!.appendChild(d);
    };
    if (st2.year >= 1924) add(S.exp.events[0]!, st2.year < 1927);
    if (st2.year >= 1927) add(S.exp.events[1]!, true);
  };

  const reset = (): void => {
    demo.stop();
    st2.f = st2.lv === 0 ? 1100 : 1350;
    st2.heard = false;
    st2.tuned = 0;
    st2.done = false;
    st2.measured = false;
    st2.msg = '';
    freqCtl?.set(st2.f);
    lenBox?.replaceChildren();
    drawDial();
    setMsg(st2.lv === 0 ? T.easyTask : T.normalTask, 'info');
  };

  const measure = (): void => {
    if (sig() < 0.7) {
      setMsg(`${S.exp.badDial} ${T.needTune}`, 'bad');
      return;
    }
    if (st2.lv === 0) {
      st2.measured = true;
      st2.done = true;
      setMsg(`${S.exp.ok} (300,000 km/초 ÷ 690킬로헤르츠 ≈ 435 m)`, 'ok');
      return;
    }
    if (!lenBox) return;
    lenBox.replaceChildren();
    const h = document.createElement('div');
    h.className = 'mk-exp-text';
    h.style.fontWeight = '800';
    h.textContent = `${T.lenLabel} — ${T.lenTask}`;
    lenBox.appendChild(h);
    const row = document.createElement('div');
    row.className = 'mk-exp-seg';
    T.lenOpts.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o;
      b.addEventListener('click', () => {
        if (i === 1) {
          st2.done = true;
          st2.msg = '';
          setMsg(S.exp.ok, 'ok');
        } else {
          st2.msg = '';
          setMsg(S.exp.badLen, 'bad');
        }
      });
      row.appendChild(b);
    });
    lenBox.appendChild(row);
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    also: S.also,
    more: S.more,
    notes: ['calc', 'simple', 'exp'],
    get view() {
      return panelView(px, PH + 0.3, pz, yaw, 3.3, 1.0, 0.12);
    },
    get viewPhone() {
      return panelView(px, PH + 0.4, pz, yaw, 3.5, 1.0, 0);
    },
    orbit: [1.6, 6],
    build(x, p) {
      st2.active = true;
      tuner = new Tuner();
      levelChoice(p, (lv) => {
        st2.lv = lv;
        reset();
      }, st2.lv);
      status = statusLine(p);
      subHead(p, S.exp.timeline);
      yearCtl = p.slider({
        label: T.yearsLabel,
        min: 1924,
        max: 1927,
        step: 1,
        value: st2.year,
        format: (v) => `${v}년`,
        ends: ['1924', '1927'],
        onInput: (v) => {
          st2.year = v;
          showEvents();
        }
      });
      eventEl = document.createElement('div');
      p.body.appendChild(eventEl);
      showEvents();
      subHead(p, S.exp.dial);
      strip = dialStrip(p, { min: FMIN, max: FMAX, major: 100, label: (v) => (v % 200 === 0 ? String(v) : '') });
      freqCtl = p.slider({
        label: T.dialLabel,
        min: FMIN,
        max: FMAX,
        step: 5,
        value: st2.f,
        format: (v) => (st2.lv === 1 && !st2.heard ? '?' : `${v}`),
        ends: [String(FMIN), String(FMAX)],
        onInput: (v) => {
          demo.stop();
          st2.f = v;
          tuner?.start();
          st2.msg = '';
          drawDial();
        }
      });
      meter = p.meter('들리는 세기');
      p.button(S.exp.measure, () => {
        demo.stop();
        measure();
      }, true);
      lenBox = document.createElement('div');
      p.body.appendChild(lenBox);
      p.button(TEXT.ui.demo, () => startDemo());
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt, t) {
      void t;
      demo.update(dt);
      rings2.emitting = true;
      rings2.update(dt);
      st2.pulse += dt;
      const s = sig();
      meter?.set(clamp01(s), '');
      knob.rotation.z = -((st2.f - FMIN) / (FMAX - FMIN)) * Math.PI * 1.6;
      beacon.visible = Math.sin(st2.pulse * 4) > -0.2;
      if (s > 0.6) {
        st2.heard = true;
        st2.tuned += dt;
        if (st2.tuned > 0.2 && st2.lv === 1) drawDial();
      } else st2.tuned = 0;
      strip?.draw(st2.f, st2.lv === 0 ? [F0] : [], Math.sin(st2.pulse * 7) > 0, st2.lv === 1);
      tuner?.set([s, 0, 0], (1 - s) * 0.55);
      tuner?.update(dt);
      if (!st2.done && s > 0.9 && !st2.measured && st2.lv === 0) setMsg(`${T.callSign}.`, 'info');
      else if (!st2.done && s < 0.2 && st2.msg !== T.easyTask && st2.msg !== T.normalTask && !st2.msg.startsWith(S.exp.badDial)) setMsg(S.exp.badDial, 'bad');
    },
    exit() {
      st2.active = false;
      demo.stop();
      tuner?.stop();
      tuner = null;
      rings2.emitting = false;
      rings2.clear();
      status = null;
      strip = null;
      freqCtl = null;
      yearCtl = null;
      meter = null;
      eventEl = null;
      lenBox = null;
    }
  });

  function startDemo(): void {
    reset();
    status?.set(S.exp.demo, 'info');
    const f0 = st2.f;
    const steps: { at: number; run: () => void }[] = [{ at: 0.2, run: () => tuner?.start() }];
    for (let i = 1; i <= 14; i++)
      steps.push({
        at: 0.6 + i * 0.28,
        run: () => {
          st2.f = Math.round((f0 + ((F0 - f0) * i) / 14) / 5) * 5;
          freqCtl?.set(st2.f);
          drawDial();
        }
      });
    steps.push({ at: 5.4, run: () => measure() });
    demo.start(steps);
  }

  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.3, experience: exp });
  void creamBack;
  void inkCss;
  void yearCtl;
  return {
    stations: 1,
    update() {},
    dispose() {
      tuner?.stop();
    }
  };
}
