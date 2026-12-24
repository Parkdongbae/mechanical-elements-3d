// phone-tone 누름 단추 전화: 1960년대 누름 단추 전화기와 두 소리 물결 창, 주파수 표.
// 단추 하나 = 낮은 소리(줄 697·770·852·941Hz) 하나 + 높은 소리(칸 1209·1336·1477Hz) 하나. 누르면 두 물결과 섞인 물결이 보이고 소리가 난다(소리 끔이면 막대·물결로만).
// 물결은 아주 짧은 순간(5밀리초)을 이해를 돕게 그린 그림이에요.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, OK_COLOR, BAD_COLOR, CURRENT, SOUND, creamBack, inkCss, ease, light, statusLine, subHead, Demo, Exp, addStation, addNote, woodPlinth, pickOn } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, clearBoard, cyl, loc, mesh, panelView, stand, tagGate } from '../b2/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { canPlay, playTones, stopTones } from './dtmf';

const S = TEXT.tone;
const SLOT = SLOTS['phone-tone']!;
const LOW = S.low;
const HIGH = S.high;
const KEYS = S.keys;
const rowOf = (i: number): number => Math.floor(i / 3);
const colOf = (i: number): number => i % 3;

export function buildTone(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.6, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.4, metalness: 0.05 });
  const plastic = c.P.get('ph:plasticC', () => new THREE.MeshStandardMaterial({ color: 0x7f9fae, roughness: 0.4, metalness: 0.05 }));
  const keyMat = c.P.get('ph:keyC', () => new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.3, metalness: 0.05 }));

  // ── 정적: 뒷판·전화기 몸(받침 틀)·손잡이 ──
  box(3.3, 1.9, 0.05, plastic, 0, 0.95, -0.4, st);
  box(3.36, 0.05, 0.1, M.frame, 0, 1.92, -0.4, st);
  const PS = 2.0;
  const stPh = new THREE.Group();
  stPh.position.set(-1.0, 0, 0.0);
  stPh.scale.setScalar(PS);
  st.add(stPh);
  const dynPh = new THREE.Group();
  dynPh.position.copy(stPh.position);
  dynPh.scale.setScalar(PS);
  dyn.add(dynPh);
  box(0.4, 0.03, 0.44, cream, 0, 0.015, 0, stPh);
  box(0.02, 0.1, 0.44, cream, -0.19, 0.08, 0, stPh);
  box(0.02, 0.1, 0.44, cream, 0.19, 0.08, 0, stPh);
  box(0.4, 0.1, 0.02, cream, 0, 0.08, -0.21, stPh);
  box(0.4, 0.06, 0.02, cream, 0, 0.06, 0.21, stPh);
  // 손잡이(수화기)와 받침
  box(0.36, 0.035, 0.05, M.ebonite, 0, 0.19, -0.15, stPh);
  cyl(0.04, 0.04, 0.05, M.ebonite, -0.19, 0.17, -0.15, stPh, 12);
  cyl(0.04, 0.04, 0.05, M.ebonite, 0.19, 0.17, -0.15, stPh, 12);
  box(0.04, 0.05, 0.05, cream, -0.1, 0.15, -0.15, stPh);
  box(0.04, 0.05, 0.05, cream, 0.1, 0.15, -0.15, stPh);
  // 선(뒤로)
  box(0.02, 0.02, 0.4, M.cord, 0.0, 0.04, -0.4, stPh);
  box(0.02, 0.02, 0.3, M.cord, -1.0, 0.04, -0.3, st);

  // ── 움직이는 것 ──
  // 윗판(분해 보기에서 떠오름): 판 + 단추 열두 개 + 숫자 판
  const lid = new THREE.Group();
  lid.position.set(0, 0.115, 0.0);
  lid.rotation.x = 0.28;
  const lidSlab = mesh(new THREE.BoxGeometry(0.4, 0.02, 0.42), cream, 0, 0, 0, lid);
  void lidSlab;
  const buttons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.024, 0.055), keyMat, 12);
  const bpos: THREE.Vector3[] = [];
  const dm = new THREE.Object3D();
  const setButtons = (down: number): void => {
    for (let i = 0; i < 12; i++) {
      const p = bpos[i]!;
      dm.position.set(p.x, p.y - (i === down ? 0.012 : 0), p.z);
      dm.updateMatrix();
      buttons.setMatrixAt(i, dm.matrix);
    }
    buttons.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < 12; i++) bpos.push(new THREE.Vector3((colOf(i) - 1) * 0.095, 0.022, (rowOf(i) - 1.5) * 0.075 + 0.04));
  setButtons(-1);
  lid.add(buttons);
  const digits = new Board(340, 340, 0.34, 0.34, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1a1a1a';
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) g.fillText(KEYS[i]!, w / 2 + (colOf(i) - 1) * 95, h / 2 + (rowOf(i) - 1.5) * 75 + 2);
  }, 0.4);
  clearBoard(digits);
  digits.mesh.rotation.x = -Math.PI / 2;
  digits.mesh.position.set(0, 0.036, 0.04);
  lid.add(digits.mesh);
  dynPh.add(lid);

  // 안쪽 소리 만드는 판 둘(낮은 소리·높은 소리)
  const modLow = mesh(new THREE.BoxGeometry(0.12, 0.04, 0.16), new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 0.5, metalness: 0.2 }), -0.09, 0.05, 0.03, dynPh);
  const modHigh = mesh(new THREE.BoxGeometry(0.12, 0.04, 0.16), new THREE.MeshStandardMaterial({ color: 0x3a4f7a, roughness: 0.5, metalness: 0.2 }), 0.09, 0.05, 0.03, dynPh);
  const ex = new Explode(
    [
      { obj: lid, dir: [0, 1, 0.1], dist: 0.24, label: S.tags.button, labelOffset: [0, 0.09, 0] },
      { obj: modLow, dir: [-1, 0, 0.5], dist: 0.1, label: S.tags.low, labelOffset: [-0.02, 0.07, 0] },
      { obj: modHigh, dir: [1, 0, 0.5], dist: 0.1, label: S.tags.high, labelOffset: [0.02, 0.07, 0] }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.055 }
  );
  dynPh.add(ex.labels);

  // 소리 물결 창과 주파수 표(그림판)
  const st2 = {
    mode: 'free' as 'free' | 'guess',
    level: 0 as 0 | 1,
    last: -1,
    target: -1,
    bars: null as { lo: number; hi: number; nums: boolean } | null,
    tPress: -99,
    answered: false,
    time: 0
  };
  const wave = new Board(800, 700, 1.2, 1.05, () => {}, 0.5);
  wave.mesh.position.set(1.0, 1.08, -0.365);
  const table = new Board(620, 700, 0.92, 1.04, () => {}, 0.5);
  table.mesh.position.set(-0.0, 1.08, -0.365);
  dyn.add(wave.mesh, table.mesh);

  const drawTable = (): void => {
    table.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const hide = st2.mode === 'guess' && st2.level === 1;
      const x0 = 150;
      const y0 = 110;
      const cw = (w - x0 - 20) / 3;
      const ch = (h - y0 - 24) / 4;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = inkCss(c.bright);
      g.font = `800 36px ${FONT}`;
      g.fillText(T.tone.colHead, x0 + (cw * 3) / 2, 28);
      g.font = `700 32px ${FONT}`;
      g.save();
      g.translate(34, y0 + (ch * 4) / 2);
      g.rotate(-Math.PI / 2);
      g.fillText(T.tone.rowHead, 0, 0);
      g.restore();
      const hl = st2.mode === 'guess' && !st2.answered ? -1 : st2.last;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = hl >= 0 && colOf(hl) === k ? '#b8653a' : inkCss(c.bright);
        g.font = `800 36px ${FONT}`;
        g.fillText(hide ? '?' : `${HIGH[k]}`, x0 + cw * (k + 0.5), 80);
      }
      for (let r = 0; r < 4; r++) {
        g.fillStyle = hl >= 0 && rowOf(hl) === r ? '#b8653a' : inkCss(c.bright);
        g.font = `800 36px ${FONT}`;
        g.fillText(hide ? '?' : `${LOW[r]}`, 100, y0 + ch * (r + 0.5));
        for (let k = 0; k < 3; k++) {
          const i = r * 3 + k;
          const on = hl === i;
          g.fillStyle = on ? '#4cc47a' : c.bright ? '#efe6cf' : '#2b2118';
          g.fillRect(x0 + cw * k + 5, y0 + ch * r + 5, cw - 10, ch - 10);
          g.fillStyle = on ? '#101010' : inkCss(c.bright);
          g.font = `800 62px ${FONT}`;
          g.fillText(KEYS[i]!, x0 + cw * (k + 0.5), y0 + ch * (r + 0.5) + 2);
        }
      }
      g.font = `600 26px ${FONT}`;
      g.fillStyle = inkCss(c.bright);
      g.fillText('Hz', 100, 80);
    });
  };
  const drawWave = (): void => {
    wave.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const ink = inkCss(c.bright);
      const showWave = st2.last >= 0 && (st2.mode === 'free' || st2.answered);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      const px0 = 24;
      const px1 = 590;
      const rows = [
        { y: 150, name: T.tone.lowName, f: showWave ? LOW[rowOf(st2.last)]! : 0, col: '#d9822b' },
        { y: 345, name: T.tone.highName, f: showWave ? HIGH[colOf(st2.last)]! : 0, col: '#2a8fc9' },
        { y: 550, name: T.tone.mixName, f: -1, col: '#b8653a' }
      ];
      const span = 0.005; // 초
      const lo = showWave ? LOW[rowOf(st2.last)]! : 0;
      const hi = showWave ? HIGH[colOf(st2.last)]! : 0;
      const drift = st2.time * 0.0006;
      for (const r of rows) {
        g.fillStyle = ink;
        g.font = `700 30px ${FONT}`;
        g.textAlign = 'left';
        const label = r.f > 0 ? `${r.name} ${r.f}Hz` : r.f === -1 && showWave ? `${r.name} (${lo}Hz + ${hi}Hz)` : r.name;
        g.fillText(label, px0, r.y - 74);
        g.strokeStyle = 'rgba(120,90,50,0.35)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(px0, r.y);
        g.lineTo(px1, r.y);
        g.stroke();
        if (!showWave) continue;
        g.strokeStyle = r.col;
        g.lineWidth = 5;
        g.beginPath();
        for (let xx = 0; xx <= 480; xx++) {
          const t = (xx / 480) * span + drift;
          const a = r.f === -1 ? 0.5 * (Math.sin(2 * Math.PI * lo * t) + Math.sin(2 * Math.PI * hi * t)) : Math.sin(2 * Math.PI * r.f * t);
          const X = px0 + 40 + (xx / 480) * (px1 - px0 - 50);
          const Y = r.y - a * 52;
          if (xx === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        }
        g.stroke();
      }
      if (!showWave) {
        g.fillStyle = ink;
        g.textAlign = 'center';
        g.font = `800 42px ${FONT}`;
        g.fillText(st2.mode === 'guess' ? T.tone.guessPrompt : T.tone.prompt, 300, h / 2 + 40);
      }
      // 막대(소리 높이): 오른쪽 두 줄
      const b = st2.bars;
      g.textAlign = 'center';
      g.fillStyle = ink;
      g.font = `700 26px ${FONT}`;
      g.fillText(T.tone.lowName, 668, 70);
      g.fillText(T.tone.highName, 748, 70);
      g.strokeStyle = 'rgba(120,90,50,0.5)';
      g.lineWidth = 2;
      g.strokeRect(646, 90, 44, 540);
      g.strokeRect(726, 90, 44, 540);
      if (b) {
        const hh = (f: number): number => 540 * (f / 1600);
        g.fillStyle = '#d9822b';
        g.fillRect(648, 630 - hh(b.lo), 40, hh(b.lo));
        g.fillStyle = '#2a8fc9';
        g.fillRect(728, 630 - hh(b.hi), 40, hh(b.hi));
        if (b.nums) {
          g.fillStyle = ink;
          g.font = `800 26px ${FONT}`;
          g.fillText(`${b.lo}`, 668, 630 - hh(b.lo) - 14);
          g.fillText(`${b.hi}`, 748, 630 - hh(b.hi) - 14);
        }
      }
    });
  };
  drawTable();
  drawWave();

  // 이름표
  const yaw = SLOT.yaw;
  const tp = (x: number, y: number, z: number): [number, number, number] => loc(px, PH, pz, yaw, x, y, z);
  tags.add(S.tags.mix, tp(1.0, 1.72, -0.3), { yaw, color: C_COLOR });
  tags.add(S.tags.button, tp(-1.0, 0.62, 0.5), { yaw, color: C_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.7, pz], { intensity: 90, angle: 0.55, lens: 'cool', color: 0xf0f4ff });

  // ── 체험 ──
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let stopPick: (() => void) | null = null;
  let modeSeg: { set(i: number): void } | null = null;
  let guessBox: HTMLElement | null = null;
  let keyBtns: HTMLButtonElement[] = [];
  let refBox: HTMLElement | null = null;
  const gate = tagGate(c, 'phone:ctags');
  let downT = 0;
  let downI = -1;

  const refresh = (): void => {
    drawTable();
    drawWave();
  };
  const barsFor = (lo: number, hi: number): void => {
    const nums = st2.mode === 'free' || st2.level === 0;
    if (st2.mode === 'guess' && st2.level === 1 && canPlay()) st2.bars = null;
    else st2.bars = { lo, hi, nums };
  };
  const playKey = (i: number): void => {
    playTones([LOW[rowOf(i)]!, HIGH[colOf(i)]!]);
  };
  const newRound = (): void => {
    let t = st2.target;
    while (t === st2.target) t = Math.floor(Math.random() * 12);
    st2.target = t;
    st2.answered = false;
    st2.last = -1;
    st2.bars = null;
    barsFor(LOW[rowOf(t)]!, HIGH[colOf(t)]!);
    playKey(t);
    st2.time = 0;
    refresh();
    status?.set(canPlay() ? T.tone.startGuess : `${T.tone.startGuess} ${T.tone.soundOff}`, 'info');
  };
  const press = (i: number): void => {
    const lo = LOW[rowOf(i)]!;
    const hi = HIGH[colOf(i)]!;
    downT = performance.now();
    downI = i;
    setButtons(i);
    playKey(i);
    if (st2.mode === 'free') {
      st2.last = i;
      st2.answered = true;
      barsFor(lo, hi);
      status?.set(S.ok(lo, hi, KEYS[i]!), 'ok');
    } else {
      if (st2.target < 0) newRound();
      const r = rowOf(i) === rowOf(st2.target);
      const k = colOf(i) === colOf(st2.target);
      st2.last = i;
      if (r && k) {
        st2.answered = true;
        st2.bars = { lo, hi, nums: true };
        status?.set(S.ok(lo, hi, KEYS[i]!), 'ok');
      } else {
        st2.answered = false;
        st2.bars = null;
        status?.set(r ? S.halfLow : k ? T.tone.halfHigh : T.tone.bothWrong, 'bad');
        if (st2.level === 0) barsFor(LOW[rowOf(st2.target)]!, HIGH[colOf(st2.target)]!);
      }
    }
    refresh();
  };
  const setMode = (m: 'free' | 'guess'): void => {
    demo.stop();
    stopTones();
    st2.mode = m;
    modeSeg?.set(m === 'free' ? 0 : 1);
    if (guessBox) guessBox.style.display = m === 'guess' ? '' : 'none';
    st2.last = -1;
    st2.bars = null;
    st2.answered = false;
    if (m === 'guess') {
      st2.target = -1;
      newRound();
    } else {
      refresh();
      status?.set(T.tone.startFree, 'info');
    }
  };
  const buildRef = (): void => {
    if (!refBox) return;
    refBox.innerHTML = '';
    const mk = (label: string, fn: () => void): void => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = label;
      b.addEventListener('click', fn);
      refBox!.appendChild(b);
    };
    LOW.forEach((f, i) => mk(st2.level === 0 ? `${f}Hz` : `${T.tone.lowName} ${i + 1}`, () => { playTones([f]); st2.bars = null; }));
    HIGH.forEach((f, i) => mk(st2.level === 0 ? `${f}Hz` : `${T.tone.highName} ${i + 1}`, () => { playTones([f]); st2.bars = null; }));
    refBox.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
    refBox.querySelectorAll('button').forEach((b) => { (b as HTMLElement).style.fontSize = '13px'; (b as HTMLElement).style.padding = '6px 2px'; });
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    get view() {
      // 뒤판의 표·물결 글씨가 읽히게 더 가까이(전에는 4.2 m 라 글씨가 작고 빈 벽이 컸다)
      return panelView(px, PH + 0.7, pz, SLOT.yaw, 3.6, 0.3, 0.03);
    },
    // 폰: 위쪽 단추 줄에 뒤판 머리(「섞인 소리 물결」)가 가리지 않게 모형을 화면 가운데쯤으로
    get viewPhone() {
      return { pos: loc(px, PH, pz, SLOT.yaw, 0, 1.9, 6.4), target: loc(px, PH, pz, SLOT.yaw, 0, 1.05, 0) };
    },
    six: {
      use: T.tone.six.use,
      first: T.tone.six.first,
      build: T.tone.six.build,
      also: S.also,
      next: T.tone.six.next
    },
    sixStart: 'use',
    notes: ['bigger', 'simple'],
    more: S.more,
    orbit: [2.2, 5.6],
    build(x, p) {
      modeSeg = p.choices([T.tone.modeFree, T.tone.modeGuess], (i) => setMode(i === 0 ? 'free' : 'guess'), st2.mode === 'free' ? 0 : 1);
      status = statusLine(p);
      subHead(p, T.tone.keypad);
      const pad = document.createElement('div');
      Object.assign(pad.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', margin: '6px 0', maxWidth: '260px' });
      keyBtns = [];
      for (let i = 0; i < 12; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.style.fontSize = '20px';
        b.style.fontWeight = '800';
        b.textContent = KEYS[i]!;
        b.addEventListener('click', () => {
          demo.stop();
          press(i);
        });
        pad.appendChild(b);
        keyBtns.push(b);
      }
      p.body.appendChild(pad);
      guessBox = document.createElement('div');
      guessBox.style.display = st2.mode === 'guess' ? '' : 'none';
      p.body.appendChild(guessBox);
      const lc = p.choices(
        [TEXT.ui.easy, TEXT.ui.normal],
        (i) => {
          demo.stop();
          st2.level = i === 0 ? 0 : 1;
          buildRef();
          if (st2.mode === 'guess') newRound();
          else refresh();
        },
        st2.level
      );
      guessBox.appendChild(lc.el);
      const again = p.button(T.tone.again, () => {
        if (st2.target >= 0) {
          playKey(st2.target);
          barsFor(LOW[rowOf(st2.target)]!, HIGH[colOf(st2.target)]!);
          refresh();
        }
      });
      guessBox.appendChild(again);
      const nxt = p.button(T.tone.next, () => newRound());
      guessBox.appendChild(nxt);
      refBox = document.createElement('div');
      Object.assign(refBox.style, { display: 'grid', gap: '6px', margin: '6px 0' });
      guessBox.appendChild(refBox);
      buildRef();
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        setMode('free');
        dbtn.textContent = TEXT.ui.demoStop;
        demo.start([
          { at: 0.5, run: () => press(0) },
          { at: 3.2, run: () => press(10) },
          { at: 6.0, run: () => { dbtn.textContent = TEXT.ui.demo; status?.set(TEXT.ui.demoEnd, 'ok'); } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addPhoto(x, S.id);
      stopPick = pickOn(c, [buttons], (hit) => {
        if (hit.instanceId !== undefined) press(hit.instanceId);
      });
      status.set(st2.mode === 'free' ? T.tone.startFree : T.tone.startGuess, 'info');
      refresh();
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      st2.time += dt;
      if (downI >= 0 && performance.now() - downT > 180) {
        downI = -1;
        setButtons(-1);
      }
      // 소리 나는 동안(약 0.6초) 물결이 천천히 흘러요
      if (st2.last >= 0 && (st2.answered || st2.mode === 'free')) drawWave();
    },
    exit() {
      demo.stop();
      stopTones();
      ex.set(0, true);
      gate(true);
      stopPick?.();
      stopPick = null;
      st2.mode = 'free';
      st2.level = 0;
      st2.last = -1;
      st2.target = -1;
      st2.bars = null;
      st2.answered = false;
      downI = -1;
      setButtons(-1);
      refresh();
      status = null;
      modeSeg = null;
      guessBox = null;
      refBox = null;
      keyBtns = [];
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  void OK_COLOR;
  void BAD_COLOR;
  void CURRENT;
  void SOUND;
  void ease;
  return { stations: 1, update() {} };
}
