// net-binary 이진수로 글자 만들기: 전구 일곱 개 · 스위치 일곱 개가 달린 「글자 만드는 판」과 글자 번호 표.
// 켠 전구의 자리값(64·32·16·8·4·2·1)을 더한 수가 영어 글자의 번호(아스키). 쉬움 A·H·I / 보통 「lo」(자리값 판을 가림).
// 글자는 한글 글 안에 섞어 쓰지 않고 따로 그려 보여 준다(한글만 규칙). 모형은 원리 그림(크기는 실제와 달라요).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, BITS_COLOR, BIT_ON, OK_COLOR, BAD_COLOR, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth, pickOn } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, clearBoard, el, loc, mesh, panelView, stand, tagGate } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { PLACES, bitsOf, charOf, codeOf, sumOf } from './logic';

const S = TEXT.bits.binary;
const SLOT = SLOTS['net-binary']!;
const GREEN = '#5dff9a';
const SCREEN = '#07140c';

const XC = -0.5;
const BX = (i: number): number => XC + (i - 3) * 0.33;

export function buildBinary(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // ── 정적: 캐비닛 뒷판·황동 테·스위치 판 ──
  box(3.4, 1.9, 0.06, M.cabinet, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);
  box(2.4, 0.3, 0.05, M.steel, XC, 0.58, -0.36, st);
  for (let i = 0; i < 7; i++) box(0.12, 0.12, 0.05, M.ebonite, BX(i), 0.58, -0.325, st);
  box(2.4, 0.12, 0.05, M.steel, XC, 1.14, -0.37, st);

  // ── 움직이는 것 ──
  // 전구 7개(켜짐 = 밝은 노랑, 꺼짐 = 짙은 회색) — 한 번에 그리는 InstancedMesh
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 14, 10), bulbMat, 7);
  bulbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 7; i++) {
    dm.position.set(BX(i), 1.14, -0.3);
    dm.updateMatrix();
    bulbs.setMatrixAt(i, dm.matrix);
  }
  dyn.add(bulbs);
  // 스위치 7개(레버가 앞뒤로 기울어요)
  const levers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.2, 0.06).translate(0, 0.08, 0), M.brass, 7);
  levers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dyn.add(levers);

  // 자리값 판(가릴 수 있음)·합계 표시판·글자 표시창·글자 번호 표
  const state = {
    bits: [false, false, false, false, false, false, false],
    level: 0 as 0 | 1,
    ti: 0,
    shown: false,
    done: false,
    table: false
  };
  const place = new Board(1100, 150, 2.4, 0.33, () => {}, 0.55);
  place.mesh.position.set(XC, 0.88, -0.385);
  const sum = new Board(560, 230, 1.15, 0.46, () => {}, 0.8);
  sum.mesh.position.set(XC - 0.62, 1.55, -0.385);
  const win = new Board(300, 230, 0.6, 0.46, () => {}, 0.8);
  win.mesh.position.set(XC + 0.8, 1.55, -0.385);
  const table = new Board(560, 1120, 0.86, 1.5, () => {}, 0.55);
  table.mesh.position.set(1.22, 0.98, -0.385);
  dyn.add(place.mesh, sum.mesh, win.mesh, table.mesh);

  const targets = (): string[] => (state.level === 0 ? S.easyTargets : S.normalTargets);
  const target = (): string => targets()[state.ti] ?? targets()[0]!;
  const curSum = (): number => sumOf(state.bits);
  const hide = (): boolean => state.level === 1;
  const sumShown = (): boolean => !hide() || state.shown;

  const drawPlace = (): void => {
    place.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#e9eee6' : '#1d241f';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const cw = (w - 40) / 7;
      for (let i = 0; i < 7; i++) {
        const x = 20 + cw * (i + 0.5);
        g.font = `800 52px ${FONT}`;
        g.fillStyle = state.bits[i] ? '#b8860b' : c.bright ? '#4a4f4a' : '#aeb5ac';
        g.fillText(hide() ? '?' : `${PLACES[i]}`, x, 46);
        g.font = `800 50px ${FONT}`;
        g.fillStyle = state.bits[i] ? (c.bright ? '#1f7a45' : GREEN) : c.bright ? '#8a908a' : '#6f776f';
        g.fillText(state.bits[i] ? '1' : '0', x, 108);
      }
    });
  };
  const drawSum = (): void => {
    sum.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = GREEN;
      if (sumShown()) {
        const on = state.bits.map((b, i) => (b ? PLACES[i]! : 0)).filter((v) => v > 0);
        g.font = `800 46px ${FONT}`;
        g.fillText(on.length ? on.join(' + ') : '0', w / 2, 72, w - 40);
        g.font = `800 92px ${FONT}`;
        g.fillText(`= ${curSum()}`, w / 2, 165);
      } else {
        g.font = `800 90px ${FONT}`;
        g.fillText('?', w / 2, h / 2);
      }
    });
  };
  const drawWin = (): void => {
    win.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = GREEN;
      const ch = sumShown() ? charOf(curSum()) : null;
      g.font = `800 150px ${FONT}`;
      g.fillText(ch === null ? (sumShown() ? '·' : '?') : ch, w / 2, h / 2 + 6);
    });
  };
  const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'abcdefghijklmnopqrstuvwxyz'];
  const drawTable = (): void => {
    table.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#f6ecd6' : '#201912';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      const rows = 13;
      const rh = (h - 20) / rows;
      LETTERS.forEach((ch, k) => {
        const col = Math.floor(k / rows);
        const r = k % rows;
        const x0 = 10 + col * ((w - 20) / 4);
        const cw = (w - 20) / 4;
        const hl = ch === target();
        if (hl) {
          g.fillStyle = 'rgba(93,255,154,0.35)';
          g.fillRect(x0 + 4, 10 + r * rh + 2, cw - 8, rh - 4);
        }
        g.fillStyle = c.bright ? '#2a1d12' : '#f6ecd6';
        g.font = `800 36px ${FONT}`;
        g.fillText(ch, x0 + cw * 0.28, 10 + r * rh + rh / 2);
        g.font = `700 32px ${FONT}`;
        g.fillText(`${codeOf(ch)}`, x0 + cw * 0.7, 10 + r * rh + rh / 2);
      });
    });
  };
  clearBoard(table);

  const levers0 = new THREE.Object3D();
  const paintBits = (): void => {
    const on = new THREE.Color(BIT_ON);
    const off = new THREE.Color(0x2c332e);
    for (let i = 0; i < 7; i++) {
      bulbs.setColorAt(i, state.bits[i] ? on : off);
      levers0.position.set(BX(i), 0.58, -0.3);
      levers0.rotation.set(state.bits[i] ? -0.7 : 0.7, 0, 0);
      levers0.updateMatrix();
      levers.setMatrixAt(i, levers0.matrix);
    }
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    levers.instanceMatrix.needsUpdate = true;
  };
  const refresh = (): void => {
    paintBits();
    drawPlace();
    drawSum();
    drawWin();
    drawTable();
  };

  // 분해 보기: 자리값 판·합계 표시판을 떼어 낸다
  const ex = new Explode(
    [
      { obj: place.mesh, dir: [0, -0.4, 1], dist: 0.55, label: S.tags.place, labelOffset: [0, -0.22, 0.1] },
      { obj: sum.mesh, dir: [-0.3, 0.6, 1], dist: 0.5, label: S.tags.sum, labelOffset: [0, 0.34, 0.05] },
      { obj: win.mesh, dir: [0.3, 0.6, 1], dist: 0.5, label: S.tags.letter, labelOffset: [0, 0.34, 0.05] },
      { obj: table.mesh, dir: [1, 0, 0.8], dist: 0.4, label: S.tags.table, labelOffset: [0, 0.82, 0.05] }
    ],
    { bright: c.bright, color: BITS_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  // 이름표(정적 한 판)
  const yaw = SLOT.yaw;
  tags.add(S.tags.bulb, loc(px, PH, pz, yaw, XC, 1.32, -0.26), { yaw, color: BITS_COLOR });
  tags.add(S.tags.place, loc(px, PH, pz, yaw, XC, 0.7, -0.26), { yaw, color: BITS_COLOR });
  tags.add(S.tags.sum, loc(px, PH, pz, yaw, XC - 0.62, 1.86, -0.3), { yaw, color: BITS_COLOR });
  tags.add(S.tags.letter, loc(px, PH, pz, yaw, XC + 0.8, 1.86, -0.3), { yaw, color: BITS_COLOR });
  tags.add(S.tags.table, loc(px, PH, pz, yaw, 1.22, 1.78, -0.3), { yaw, color: BITS_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 90, angle: 0.55, lens: 'cool', color: 0xf0fff4 });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:btags');
  let status: ReturnType<typeof statusLine> | null = null;
  let stopPick: (() => void) | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let goalLetter: HTMLElement | null = null;
  let goalProg: HTMLElement | null = null;
  let noteEl: HTMLElement | null = null;
  let swBtns: HTMLButtonElement[] = [];
  let tableBox: HTMLElement | null = null;
  let typeBox: HTMLElement | null = null;
  let sumBtn: HTMLButtonElement | null = null;

  const paintDom = (): void => {
    swBtns.forEach((b, i) => {
      const on = state.bits[i]!;
      b.classList.toggle('is-on', on);
      (b.firstChild as HTMLElement).textContent = on ? '1' : '0';
      (b.lastChild as HTMLElement).textContent = hide() ? '?' : `${PLACES[i]}`;
      b.setAttribute('aria-pressed', String(on));
    });
    if (goalLetter) goalLetter.textContent = state.done ? '✓' : target();
    // 소문자 「l」은 대문자 「I」와 헷갈리기 쉬워 소문자라고 밝힌다
    const t = state.done ? '' : target();
    const lower = t !== '' && t !== t.toUpperCase();
    if (goalProg) goalProg.textContent = `${T.binary.progress(Math.min(state.ti + 1, targets().length), targets().length)}${lower ? ` · ${T.binary.lower}` : ''}`;
    if (noteEl) noteEl.textContent = hide() ? S.normalNote : T.binary.easyHint;
    if (sumBtn) sumBtn.style.display = hide() ? '' : 'none';
    if (typeBox) typeBox.style.display = hide() ? 'none' : '';
  };
  const redraw = (): void => {
    refresh();
    paintDom();
  };
  const setBits = (b: boolean[]): void => {
    state.bits = b.slice();
    state.shown = false;
    redraw();
  };
  const flip = (i: number): void => {
    if (state.done) return;
    state.bits[i] = !state.bits[i];
    state.shown = false;
    redraw();
    if (status && !hide()) status.set(`${T.binary.sumLine} ${curSum()}`, 'info');
    else if (status) status.set(T.binary.sumHidden, 'info');
  };
  const check = (): void => {
    if (state.done) return;
    const want = codeOf(target())!;
    const have = curSum();
    state.shown = true;
    redraw();
    if (have === want) {
      if (state.ti + 1 >= targets().length) {
        state.done = true;
        status?.set(`${S.ok}. ${state.level === 0 ? T.binary.allEasy : T.binary.allNormal}`, 'ok');
        paintDom();
      } else {
        state.ti += 1;
        status?.set(`${S.ok}. ${T.binary.next}`, 'ok');
        state.bits = bitsOf(0);
        state.shown = false;
        redraw();
      }
    } else {
      const diff = have < want ? T.binary.short(want - have) : T.binary.excess(have - want);
      status?.set(`${S.bad(have, want)} ${diff}`, 'bad');
    }
  };
  const setLevel = (lv: 0 | 1): void => {
    demo.stop();
    state.level = lv;
    state.ti = 0;
    state.done = false;
    state.shown = false;
    state.bits = bitsOf(0);
    levelSeg?.set(lv);
    redraw();
    status?.set(lv === 0 ? T.binary.easyHint : T.binary.normalHint, 'info');
  };
  const typeNumber = (n: number): void => {
    if (!Number.isFinite(n) || n < 0 || n > 127) {
      status?.set(`${S.over} ${S.double}`, 'bad');
      return;
    }
    setBits(bitsOf(n));
    const ch = charOf(n);
    status?.set(ch === null ? `${T.binary.sumLine} ${n} · ${T.binary.noChar}` : `${T.binary.sumLine} ${n}`, 'info');
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['simple'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      levelSeg = p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => setLevel(i === 0 ? 0 : 1), state.level);
      status = statusLine(p);
      // 목표 글자 카드
      const goal = el('div', { display: 'flex', alignItems: 'center', gap: '12px', margin: '6px 0' });
      const gl = el('span', { fontWeight: '800' }, T.binary.goal);
      goalLetter = el('span', { font: `800 40px ${FONT}`, minWidth: '56px', textAlign: 'center', color: '#1f7a45', background: 'rgba(93,255,154,0.18)', borderRadius: '10px', padding: '0 10px' });
      goalProg = el('span', { opacity: '0.75' });
      goal.append(gl, goalLetter, goalProg);
      p.body.appendChild(goal);
      noteEl = el('div', { margin: '2px 0 6px', lineHeight: '1.45' });
      noteEl.className = 'mk-exp-text';
      p.body.appendChild(noteEl);
      // 스위치 7개(화면 단추) — 자리값 위에 0/1
      const row = el('div', { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', margin: '6px 0' });
      swBtns = [];
      for (let i = 0; i < 7; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        Object.assign(b.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '6px 0', lineHeight: '1.15' });
        const top = el('b', { font: `800 22px ${FONT}` }, '0');
        const bot = el('small', { opacity: '0.8' }, `${PLACES[i]}`);
        b.append(top, bot);
        b.addEventListener('click', () => {
          demo.stop();
          flip(i);
        });
        row.appendChild(b);
        swBtns.push(b);
      }
      p.body.appendChild(row);
      p.button(T.binary.check, () => {
        demo.stop();
        check();
      }, true);
      sumBtn = p.button(S.sumBtn, () => {
        state.shown = true;
        redraw();
        status?.set(`${T.binary.sumLine} ${curSum()}`, 'info');
      });
      p.button(S.tableBtn, () => {
        state.table = !state.table;
        if (tableBox) tableBox.style.display = state.table ? '' : 'none';
      });
      p.button(T.binary.reset, () => {
        demo.stop();
        setBits(bitsOf(0));
      });
      // 번호로 켜 보기(쉬움)
      typeBox = el('div', { display: 'flex', gap: '6px', alignItems: 'center', margin: '8px 0', flexWrap: 'wrap' });
      typeBox.appendChild(el('span', { fontWeight: '700', fontSize: '13px' }, T.binary.typeLabel));
      const num = document.createElement('input');
      num.type = 'number';
      num.min = '0';
      num.max = '300';
      num.value = '65';
      Object.assign(num.style, { width: '76px', padding: '6px', borderRadius: '8px', font: `700 15px ${FONT}` });
      num.setAttribute('aria-label', T.binary.typeLabel);
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'mk-btn';
      go.textContent = T.binary.typeBtn;
      go.addEventListener('click', () => {
        demo.stop();
        typeNumber(Number(num.value));
      });
      typeBox.append(num, go);
      p.body.appendChild(typeBox);
      // 글자 번호 표(화면)
      tableBox = el('div', { display: state.table ? '' : 'none', margin: '6px 0' });
      tableBox.appendChild(el('div', { fontWeight: '800', margin: '4px 0' }, T.binary.tableHead));
      const grid = el('div', { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '3px 8px', fontSize: '13px' });
      for (const ch of LETTERS) {
        const cell = el('div', { display: 'flex', justifyContent: 'space-between', padding: '1px 4px', borderBottom: '1px solid rgba(128,128,128,0.25)' });
        cell.append(el('b', {}, ch), el('span', {}, `${codeOf(ch)}`));
        grid.appendChild(cell);
      }
      tableBox.appendChild(grid);
      p.body.appendChild(tableBox);
      // 시범 보기: 「A」(65 = 64 + 1)
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        setLevel(0);
        state.ti = 0;
        redraw();
        dbtn.textContent = TEXT.ui.demoStop;
        demo.start([
          { at: 0.4, run: () => status?.set(S.demo, 'info') },
          { at: 1.2, run: () => setBits([true, false, false, false, false, false, false]) },
          { at: 3.0, run: () => setBits([true, false, false, false, false, false, true]) },
          { at: 5.0, run: () => check() },
          { at: 7.5, run: () => {
              dbtn.textContent = TEXT.ui.demo;
              setLevel(0);
              status?.set(TEXT.ui.demoEnd, 'ok');
            } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addPhoto(x, S.id);
      stopPick = pickOn(c, [bulbs, levers], (hit) => {
        if (hit.instanceId !== undefined) {
          demo.stop();
          flip(hit.instanceId);
        }
      });
      redraw();
      status.set(T.binary.easyHint, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      stopPick?.();
      stopPick = null;
      state.level = 0;
      state.ti = 0;
      state.done = false;
      state.shown = false;
      state.table = false;
      state.bits = bitsOf(0);
      redraw();
      status = null;
      levelSeg = null;
      goalLetter = goalProg = noteEl = tableBox = typeBox = null;
      sumBtn = null;
      swBtns = [];
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  redraw();
  void OK_COLOR;
  void BAD_COLOR;
  void mesh;
  return { stations: 1, update() {} };
}
