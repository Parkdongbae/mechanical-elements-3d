// solve-diverge 「생각 넓히기」(둘째 구역 작업자) — 받침 위 「아이디어 펼침판」: 비스듬한 코르크 판 가운데 문제 카드, 둘레로 펼쳐지는
// 아이디어 카드(올릴 때마다 카드 한 장이 가운데에서 날아가 자리에 붙는다), 오른쪽 위 도는 스캠퍼 바퀴(일곱 칸), 앞 오른쪽 잠긴 점수 단추.
// 조작 ㄱ: 아이디어 카드 올리기, 올린 카드 둘을 골라 합치기(새 카드). 조작 ㄴ: 스캠퍼 바퀴 돌리기 → 그 질문으로 아이디어 더하기.
// 점수 단추는 카드 10장 이상 + 합치기 1번 전에는 잠김(누르면 badScore, 붉은 고리). 풀리면 자물쇠가 벗겨지고 ok. 적게 내고 「다 냈어요」 → badFew.
// 그리기 호출(걷는 동안): 펼침판 1 + 날아가는 카드 1(쉴 때 숨김) + 바퀴 1 + 단추 1 + 자물쇠 1 (+ 정적 묶음).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, Marker, el, btn, resultLine, levelRow, infoInto, setHook, slotView, canvasTex, B_COLOR, OK_GREEN, BAD_RED, rng } from '../common';
import { DIVERGE, STATIONS, UI, SYMBOL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { css } from '../../../../../musk/kit/text';
import { frame, box, cyl, fitText, pickRow, flash, Steps, mergeGeos } from '../a/svkit';

const T = DIVERGE.exp;
/** 펼침판 크기(m)와 그림판 크기(px) */
const BW = 1.9;
const BH = 1.15;
const PW = 1024;
const PH = 620;
/** 펼침판 자리·기울기(지역) */
const BPOS: [number, number, number] = [-0.36, 0.27, 0.02];
const TILT = 0.45;
/** 카드 자리(그림판 px): 5 × 5 격자에서 가운데 줄 셋(문제 카드)을 뺀 22칸, 가운데에서 바깥으로 */
const GX = [112, 312, 512, 712, 912];
const GY = [64, 188, 310, 432, 556];
const CELLS: [number, number][] = [
  [1, 1], [2, 1], [3, 1], [1, 3], [2, 3], [3, 3],
  [0, 2], [4, 2], [0, 1], [4, 1], [0, 3], [4, 3],
  [1, 0], [2, 0], [3, 0], [1, 4], [2, 4], [3, 4],
  [0, 0], [4, 0], [0, 4], [4, 4]
];
const MAX = CELLS.length;
const NEED = 10;
/** 스캠퍼 칸 색 */
const SC_COL = [0xe0443a, 0xe08a3c, 0xe8b923, 0x3aa56a, 0x3f95d6, 0x5a5fd0, 0x8a58c0];
const SEG = (Math.PI * 2) / 7;
/** 바퀴·단추 자리(지역) */
const WHEEL: [number, number, number] = [0.93, 0.52, -0.42];
const WR = 0.36;
const BTN: [number, number, number] = [1.0, 0, 0.42];

type Card = { t: string; kind: 'idea' | 'sc' | 'merge'; landed: boolean };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, c.M.glowB);
  const M = c.M;
  // ── 정적: 판 받침, 바퀴 기둥과 바늘, 단추 받침 ──
  f.st.add(box(M.woodDark, [BW - 0.1, 0.5, 0.04], [BPOS[0], 0.25, -0.5]));
  f.st.add(box(M.woodDark, [BW - 0.1, 0.03, 0.06], [BPOS[0], 0.015, 0.5]));
  f.st.add(box(M.steel, [0.04, WHEEL[1], 0.04], [WHEEL[0], WHEEL[1] / 2, WHEEL[2] - 0.04]));
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 10), M.red);
  needle.rotation.x = Math.PI;
  needle.position.set(WHEEL[0], WHEEL[1] + WR + 0.035, WHEEL[2] + 0.03);
  f.st.add(needle);
  f.st.add(cyl(M.plastic, 0.11, 0.06, [BTN[0], 0.03, BTN[2]], 24));

  // ── 펼침판(그림판) ──
  const cards: Card[] = [];
  const bg = new THREE.Group();
  bg.position.set(...BPOS);
  bg.rotation.x = -Math.PI / 2 + TILT;
  f.dy.add(bg);
  const board = new Board(PW, PH, BW, BH, (g, W, H) => {
    g.fillStyle = '#b98a58';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(80,50,20,0.18)';
    const r = rng(7);
    for (let k = 0; k < 900; k++) g.fillRect(r() * W, r() * H, 2, 2);
    // 가운데 문제 카드
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.roundRect(GX[1]! - 90, GY[2]! - 46, GX[3]! - GX[1]! + 180, 92, 14);
    g.fill();
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = '#2a1a0a';
    fitText(g, DIVERGE.problem, W / 2, GY[2]!, 560, 80, 46, 1, 900);
    // 아이디어 카드
    cards.forEach((cd, i) => {
      if (!cd.landed) return;
      const [cx, cy] = cellPx(i);
      g.strokeStyle = 'rgba(60,40,20,0.35)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(W / 2, GY[2]!);
      g.lineTo(cx, cy);
      g.stroke();
      g.fillStyle = cd.kind === 'merge' ? '#ffd9a8' : cd.kind === 'sc' ? '#d6ecff' : '#fbf8f0';
      g.beginPath();
      g.roundRect(cx - 90, cy - 50, 180, 100, 10);
      g.fill();
      if (cd.kind === 'merge') {
        g.strokeStyle = css(0xe08a3c);
        g.lineWidth = 5;
        g.stroke();
      }
      g.fillStyle = '#20160c';
      fitText(g, cd.t, cx, cy, 166, 90, 26, 3, 800);
    });
  });
  bg.add(board.mesh);
  // 날아가는 카드 한 장
  const flyMat = c.P.get('sv:div:fly', () => new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.8 }));
  const fly = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.006), flyMat);
  fly.visible = false;
  bg.add(fly);
  // 스캠퍼 바퀴(일곱 칸 그림 원판)
  const wheelTex = canvasTex(512, 512, (g) => {
    const R = 250;
    for (let k = 0; k < 7; k++) {
      const a0 = -Math.PI / 2 + (k - 0.5) * SEG;
      g.fillStyle = css(SC_COL[k]!);
      g.beginPath();
      g.moveTo(256, 256);
      g.arc(256, 256, R, a0, a0 + SEG);
      g.closePath();
      g.fill();
      g.save();
      g.translate(256, 256);
      g.rotate(-Math.PI / 2 + k * SEG + Math.PI / 2);
      g.fillStyle = '#ffffff';
      fitText(g, DIVERGE.scamper[k]!.k.replace('(', ' ('), 0, -180, 126, 110, 42, 3, 900);
      g.restore();
    }
    g.fillStyle = '#2a2430';
    g.beginPath();
    g.arc(256, 256, 34, 0, Math.PI * 2);
    g.fill();
  });
  const wheelMat = new THREE.MeshBasicMaterial({ map: wheelTex, toneMapped: false });
  const wheel = new THREE.Mesh(new THREE.CircleGeometry(WR, 56), wheelMat);
  wheel.name = 'sv:div:wheel';
  wheel.position.set(...WHEEL);
  f.dy.add(wheel);
  // 점수 단추 + 자물쇠
  const btnOff = c.P.get('sv:div:btnLock', () => new THREE.MeshStandardMaterial({ color: 0x9a3a32, roughness: 0.5 }));
  const btnOn = c.P.get('sv:div:btnOn', () => new THREE.MeshStandardMaterial({ color: OK_GREEN, emissive: OK_GREEN, emissiveIntensity: c.bright ? 0.9 : 1.6, roughness: 0.5 }));
  const scoreBtn = cyl(btnOff, 0.075, 0.04, [BTN[0], 0.08, BTN[2]], 24);
  f.dy.add(scoreBtn);
  const shackle = new THREE.TorusGeometry(0.035, 0.009, 8, 20, Math.PI);
  shackle.translate(0, 0.04, 0);
  const lockGeo = mergeGeos([new THREE.BoxGeometry(0.1, 0.08, 0.04), shackle]);
  const lock = new THREE.Mesh(lockGeo, M.steel);
  lock.name = 'sv:div:lock';
  const LOCK_Y = 0.16;
  lock.position.set(BTN[0], LOCK_Y, BTN[2]);
  f.dy.add(lock);

  const marker = new Marker(0.13);

  // ── 이름표 ──
  f.tag(tags, DIVERGE.title, [0, 1.2, -0.5], B_COLOR);
  f.tag(tags, DIVERGE.labels.wheel, [WHEEL[0], WHEEL[1] + WR + 0.17, WHEEL[2]], B_COLOR);
  f.tag(tags, DIVERGE.labels.lock, [BTN[0] - 0.05, 0.3, BTN[2] + 0.05], B_COLOR);
  f.tag(tags, DIVERGE.labels.problem, [-0.78, -0.12, 0.83], B_COLOR);
  f.tag(tags, DIVERGE.labels.cards, [0.25, -0.12, 0.83], B_COLOR);

  // ── 상태 ──
  let easy = true;
  let merges = 0;
  let unlocked = false;
  let demo = false;
  let fast = 1;
  const usedIdea = new Array(DIVERGE.ideas.length).fill(false) as boolean[];
  const usedSc = [false, false, false, false, false, false, false];
  let sel: number[] = [];
  let scK = -1;
  let spinT = 0;
  let spinFrom = 0;
  let spinTo = 0;
  let flyQ: number[] = [];
  let flyT = 0;
  let unlockT = 0;
  let shakeT = 0;
  let spins = 0;
  const pick = rng(31);
  const steps = new Steps();
  let ui: {
    res: ReturnType<typeof resultLine>;
    ideas: HTMLButtonElement[];
    count: HTMLElement;
    placedBox: HTMLElement;
    mergeBtn: HTMLButtonElement;
    scLine: HTMLElement;
    addSc: HTMLButtonElement;
    lockNote: HTMLElement;
    scoreB: HTMLButtonElement;
  } | null = null;

  const paintPlaced = (): void => {
    if (!ui) return;
    ui.placedBox.innerHTML = '';
    pickRow(ui.placedBox, cards.map((cd) => cd.t), toggleSel).forEach((b, i) => b.classList.toggle('sel', sel.includes(i)));
  };
  const paint = (): void => {
    if (!ui) return;
    ui.ideas.forEach((b, i) => b.classList.toggle('used', usedIdea[i]!));
    ui.count.textContent = fill(T.count, { n: cards.length });
    ui.mergeBtn.disabled = sel.length < 2 || cards.length >= MAX;
    const sc = scK >= 0 ? DIVERGE.scamper[scK]! : null;
    ui.scLine.textContent = sc && spinT === 0 ? (easy ? `${sc.k} — ${sc.ex}` : sc.k) : '';
    ui.addSc.disabled = !(sc && spinT === 0 && !usedSc[scK]) || cards.length >= MAX;
    ui.lockNote.style.display = unlocked ? 'none' : '';
    ui.scoreB.classList.toggle('sv-on', unlocked);
    paintPlaced();
  };
  const tryUnlock = (): boolean => {
    if (unlocked || cards.length < NEED || merges < 1) return false;
    unlocked = true;
    unlockT = 1;
    scoreBtn.material = btnOn;
    marker.hide();
    ui?.res.set('ok', T.ok);
    return true;
  };
  const add = (t: string, kind: Card['kind']): boolean => {
    if (cards.length >= MAX) return false;
    cards.push({ t, kind, landed: false });
    flyQ.push(cards.length - 1);
    return true;
  };
  const addIdea = (i: number): void => {
    if (usedIdea[i]) return;
    if (!add(DIVERGE.ideas[i]!, 'idea')) return;
    usedIdea[i] = true;
    if (!tryUnlock() && !unlocked) ui?.res.set('info', fill(T.count, { n: cards.length }));
    paint();
  };
  function toggleSel(i: number): void {
    if (sel.includes(i)) sel = sel.filter((x) => x !== i);
    else sel = [...sel.slice(-1), i];
    paint();
  }
  const merge = (): void => {
    if (sel.length < 2) {
      flash(ui?.placedBox, 'sv-blink', 1600);
      return;
    }
    const [a, b] = sel;
    if (!add(`${cards[a!]!.t} + ${cards[b!]!.t}`, 'merge')) return;
    merges++;
    sel = [];
    if (!tryUnlock() && !unlocked) ui?.res.set('info', T.mergeOk);
    paint();
  };
  const spin = (): void => {
    if (spinT > 0) return;
    let k = Math.floor(pick() * 7);
    if (k === scK) k = (k + 1 + Math.floor(pick() * 6)) % 7;
    scK = k;
    spins++;
    spinFrom = wheel.rotation.z;
    const base = spinFrom - (spinFrom % (Math.PI * 2));
    spinTo = base + Math.PI * 2 * 3 + k * SEG;
    spinT = 1.6;
    paint();
  };
  const addScamper = (): void => {
    if (scK < 0 || spinT > 0 || usedSc[scK]) return;
    if (!add(DIVERGE.scamper[scK]!.ex, 'sc')) return;
    usedSc[scK] = true;
    if (!tryUnlock() && !unlocked) ui?.res.set('info', fill(T.count, { n: cards.length }));
    paint();
  };
  const score = (): void => {
    if (!unlocked) {
      ui?.res.set('bad', T.badScore);
      shakeT = 0.8;
      marker.at(f.dy, [BTN[0], 0.17, BTN[2] + 0.02], 0);
      flash(ui?.scoreB);
      return;
    }
    ui?.res.set('ok', T.ok);
  };
  const finish = (): void => {
    if (cards.length < NEED) {
      ui?.res.set('bad', T.badFew);
      return;
    }
    if (merges < 1) {
      ui?.res.set('info', T.needMerge);
      flash(ui?.mergeBtn, 'sv-blink', 2400);
      return;
    }
    tryUnlock();
    ui?.res.set('ok', T.ok);
  };
  const reset = (): void => {
    steps.cancel();
    demo = false;
    cards.length = 0;
    flyQ = [];
    flyT = 0;
    fly.visible = false;
    merges = 0;
    unlocked = false;
    usedIdea.fill(false);
    usedSc.fill(false);
    sel = [];
    scK = -1;
    spinT = 0;
    unlockT = 0;
    shakeT = 0;
    scoreBtn.material = btnOff;
    lock.position.set(BTN[0], LOCK_Y, BTN[2]);
    lock.rotation.set(0, 0, 0);
    lock.visible = true;
    marker.hide();
    board.redraw();
    ui?.res.set('', '');
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', UI.demo);
    steps.add(0.5, score);
    for (let i = 0; i < 9; i++) steps.add(0.45, () => addIdea(i));
    steps.add(0.6, () => toggleSel(0));
    steps.add(0.4, () => toggleSel(1));
    steps.add(0.5, merge);
    steps.add(0.8, spin);
    steps.add(2.0, addScamper);
    steps.add(0.8, () => {
      score();
      demo = false;
    });
  };

  const exp = new Exp({
    title: DIVERGE.title,
    line: DIVERGE.line,
    desc: DIVERGE.desc,
    view: slotView(s, f.top, 2.5, 1.5),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.body.appendChild(el('div', 'sv-sec', T.head));
      const ideas = pickRow(p.body, DIVERGE.ideas, addIdea);
      const count = el('p', 'sv-count');
      p.body.appendChild(count);
      p.body.appendChild(el('div', 'sv-sec', DIVERGE.labels.cards));
      const placedBox = el('div');
      p.body.appendChild(placedBox);
      const mergeBtn = btn(p.body, DIVERGE.merge, merge);
      p.body.appendChild(el('div', 'sv-sec', T.scamperHead));
      const r1 = el('div', 'sv-row');
      btn(r1, T.spin, spin);
      const addSc = btn(r1, T.addScamper, addScamper);
      p.body.appendChild(r1);
      const scLine = el('p', 'sv-tip');
      p.body.appendChild(scLine);
      p.body.appendChild(el('p', 'sv-four', DIVERGE.car));
      const r2 = el('div', 'sv-row');
      const scoreB = btn(r2, T.scoreBtn, score);
      btn(r2, T.finish, finish, true);
      p.body.appendChild(r2);
      const lockNote = el('p', 'sv-four', DIVERGE.labels.lock);
      p.body.appendChild(lockNote);
      const res = resultLine(p.body);
      p.body.appendChild(el('p', 'sv-four', DIVERGE.writing));
      const row = el('div', 'sv-row');
      btn(row, UI.demo, startDemo);
      btn(row, UI.reset, reset);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note', T.note + ' ');
      n.append(noteEl(SYMBOL));
      p.body.appendChild(n);
      ui = { res, ideas, count, placedBox, mergeBtn, scLine, addSc, lockNote, scoreB };
      reset();
      setHook('__svB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[DIVERGE.id], B_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__svB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: DIVERGE.id, easy, demo, count: cards.length, merges, unlocked, sel: [...sel], scK, spins, spinning: spinT > 0, cards: cards.map((x) => x.t), landed: cards.filter((x) => x.landed).length, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    idea: (i: number) => addIdea(i),
    sel: (i: number) => toggleSel(i),
    merge: () => merge(),
    spin: () => spin(),
    addSc: () => addScamper(),
    score: () => score(),
    finish: () => finish(),
    demo: () => startDemo(),
    reset: () => reset()
  };
  c.kit.station({ id: s.id, title: DIVERGE.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: DIVERGE.desc });

  const cRed = new THREE.Color(BAD_RED);
  const cLock = new THREE.Color(0x9a3a32);
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      steps.update(dt);
      marker.update(t);
      // 카드가 가운데에서 제자리로 날아간다
      if (!fly.visible && flyQ.length) {
        fly.visible = true;
        flyT = 0;
        flyMat.color.set(cards[flyQ[0]!]!.kind === 'merge' ? 0xffd9a8 : cards[flyQ[0]!]!.kind === 'sc' ? 0xd6ecff : 0xfbf8f0);
      }
      if (fly.visible) {
        const i = flyQ[0]!;
        flyT = Math.min(1, flyT + dt * 2.6);
        const [px, py] = cellPx(i);
        const k = flyT * flyT * (3 - 2 * flyT);
        fly.position.set(((px / PW - 0.5) * BW) * k, ((0.5 - py / PH) * BH) * k, 0.01 + Math.sin(flyT * Math.PI) * 0.12);
        fly.rotation.z = (1 - k) * 0.6;
        if (flyT >= 1) {
          if (cards[i]) cards[i]!.landed = true;
          flyQ.shift();
          fly.visible = false;
          board.redraw();
        }
      }
      // 바퀴 돌기
      if (spinT > 0) {
        spinT = Math.max(0, spinT - dt);
        const k = 1 - spinT / 1.6;
        wheel.rotation.z = spinFrom + (spinTo - spinFrom) * (1 - Math.pow(1 - k, 3));
        if (spinT === 0) paint();
      } else if (scK < 0) wheel.rotation.z += dt * 0.15;
      // 자물쇠: 풀리면 고리가 들리고 사라진다, 잠긴 채 누르면 흔들린다
      if (unlockT > 0) {
        unlockT = Math.max(0, unlockT - dt);
        const k = 1 - unlockT;
        lock.position.y = LOCK_Y + k * 0.25;
        lock.rotation.z = k * 0.8;
        if (unlockT === 0) lock.visible = false;
      }
      if (shakeT > 0) {
        shakeT = Math.max(0, shakeT - dt);
        lock.rotation.z = Math.sin(shakeT * 40) * 0.25 * shakeT;
        btnOff.color.copy(cLock).lerp(cRed, shakeT);
        if (shakeT === 0) {
          lock.rotation.z = 0;
          btnOff.color.copy(cLock);
        }
      }
    },
    dispose() {
      setHook('__svB', null);
    }
  };
}

/** 카드 번호 → 그림판 px 가운데 */
function cellPx(i: number): [number, number] {
  const [cx, cy] = CELLS[Math.min(i, CELLS.length - 1)]!;
  return [GX[cx]!, GY[cy]!];
}
