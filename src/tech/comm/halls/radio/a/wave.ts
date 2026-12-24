// radio-wave 보이지 않는 물결(원리 체험) — 맥스웰의 예측(V2-065·066)과 파장 × 주파수 = 빠르기(V2-073).
// 받침 위에 가는 선을 따라 오른쪽으로 달리는 물결 띠(실제 전자기파를 그린 그림 — 크게 그렸어요). 마루를 따라가는 작은 공, 파장 괄호(마루와 마루 사이),
// 뒤 그림판에 주파수·파장·계산식. 손잡이 둘(주파수·파장)은 서로 묶여 있어 한쪽을 올리면 다른 쪽이 반대로 바뀐다(빠르기가 같으니까).
// 단추 「690킬로헤르츠」 → 약 435 m(값 표 계산 채택 V2-074), 「100메가헤르츠」 → FM 대역 안(V2-135, 파장은 계산 칸이 그 자리에서 셈 — 꼬리표 「계산한 값이에요」).
// 쉬움: 식이 보이고 파장을 약 300 m 로 맞추기(체험용 숫자). 보통: 식이 가려지고 「주파수 두 배 → 파장은?」 고르기, 틀리면 물결이 두 배 촘촘해지는 모습을 다시 보여 줌.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  addNote,
  light,
  woodPlinth,
  rod,
  frontView,
  tagSheet,
  Board,
  creamBack,
  inkCss,
  testHook,
  hangPhoto,
  panelPhotos,
  A_COLOR,
  WAVE,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const S = TEXT.wave;
const SLOT = SLOTS['radio-wave']!;
const TOP = 0.8;
const LEN = 2.6; // 물결 띠 길이(m)
const WY = 1.28; // 물결 가운데 높이
const AMP = 0.16;
/** 손잡이 눈금: 0~1000 ↔ 주파수 100 kHz ~ 300 MHz(눈금은 고르지 않음 — 로그) */
const F_MIN = 1e5;
const F_MAX = 3e8;
const C = 3e8; // m/초 (1초에 약 30만 km)
const toF = (v: number): number => F_MIN * Math.pow(F_MAX / F_MIN, v / 1000);
const fromF = (f: number): number => (1000 * Math.log(f / F_MIN)) / Math.log(F_MAX / F_MIN);
/** 파장 손잡이 눈금(0 = 짧게 … 1000 = 길게)은 주파수 손잡이의 거꾸로 */
const lenV = (fv: number): number => 1000 - fv;

export function fmtF(f: number): string {
  if (f < 1e6) return `${Math.round(f / 1000).toLocaleString('ko-KR')}${S.unitKhz}`;
  const m = f / 1e6;
  return `${m < 10 ? m.toFixed(1) : Math.round(m).toLocaleString('ko-KR')}${S.unitMhz}`;
}
export function fmtL(l: number): string {
  if (l >= 10) return `약 ${Math.round(l).toLocaleString('ko-KR')} m`;
  return `약 ${l.toFixed(1)} m`;
}

export function buildWave(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.6, 0.5, TOP, SLOT.yaw);

  // 받침 위: 가는 선(물결이 달리는 길) + 양 끝 황동 기둥, 뒤 그림판 틀
  st.add(rod([-LEN / 2, WY, 0], [LEN / 2, WY, 0], 0.004, c.M.frame, 4));
  for (const x of [-LEN / 2 - 0.04, LEN / 2 + 0.04]) st.add(rod([x, TOP, 0], [x, WY + 0.24, 0], 0.016, c.M.brass, 8));
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.66, 0.03), c.M.wood);
  back.position.set(0, 2.02, -0.38);
  st.add(back, rod([0, TOP, -0.38], [0, 1.69, -0.38], 0.02, c.M.brass, 8));

  // 물결 띠(앞을 보는 얇은 띠, 꼭짓점을 매 프레임 옮김)
  const SEG = 260;
  const ribbonGeo = new THREE.PlaneGeometry(LEN, 0.026, SEG, 1);
  const base = (ribbonGeo.attributes.position!.array as Float32Array).slice();
  const ribbon = new THREE.Mesh(ribbonGeo, c.M.wave);
  ribbon.position.y = WY;
  ribbon.frustumCulled = false;
  G.add(ribbon);
  // 마루를 따라가는 공
  const crestBall = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), c.M.glowA);
  G.add(crestBall);
  // 파장 괄호(마루와 마루 사이): 가로 막대 + 양 끝 세로 막대를 한 메시로(그리기 1번) — 꼭짓점을 옮겨 폭을 바꾼다
  const brMat = c.P.get('rd:bracket', () => new THREE.MeshBasicMaterial({ color: A_COLOR }));
  const gBar = new THREE.BoxGeometry(1, 0.008, 0.008).translate(0.5, 0, 0);
  const gE0 = new THREE.BoxGeometry(0.008, 0.07, 0.008).translate(0, -0.03, 0);
  const gE1 = gE0.clone();
  const parts = [gE0, gBar, gE1];
  const kinds: number[] = [];
  parts.forEach((g, k) => {
    for (let i = 0; i < g.attributes.position!.count; i++) kinds.push(k);
  });
  const brGeo = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  const brPos = brGeo.attributes.position as THREE.BufferAttribute;
  const brBase = (brPos.array as Float32Array).slice();
  const bracket = new THREE.Mesh(brGeo, brMat);
  bracket.frustumCulled = false;
  bracket.position.set(0, WY + AMP + 0.09, 0.01);
  G.add(bracket);
  const setBracket = (x0: number, w: number): void => {
    for (let i = 0; i < brPos.count; i++) {
      const bx = brBase[i * 3]!;
      const k = kinds[i]!;
      brPos.setX(i, k === 0 ? x0 + bx : k === 1 ? x0 + bx * w : x0 + w + bx);
    }
    brPos.needsUpdate = true;
  };
  // 이름표(한 판)
  const tagMesh = tagSheet(
    [
      { text: S.tags.crest, pos: [-0.95, WY + AMP + 0.24, 0.02], color: A_COLOR },
      { text: S.tags.length, pos: [0.15, WY + AMP + 0.24, 0.02], color: A_COLOR },
      { text: S.tags.freq, pos: [0.55, TOP + 0.12, 0.42], color: A_COLOR, pitch: 0.6 },
      { text: S.speedLine, pos: [-0.55, TOP + 0.12, 0.42], color: A_COLOR, pitch: 0.6 }
    ],
    0.034
  );
  G.add(tagMesh);

  // 그림판: 주파수 · 파장 · 식
  let fv = fromF(1e6); // 처음 1 메가헤르츠
  let formulaShown = true;
  let flash = 0; // 성공·실패 테두리 깜빡임(+1 성공, −1 실패)
  const board = new Board(900, 400, 1.42, 0.63, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    const ink = inkCss(c.bright);
    const f = toF(fv);
    const l = C / f;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = ink;
    g.font = `800 34px ${FONT}`;
    g.fillText(S.readFreq, 40, 34);
    g.fillText(S.readLen, 470, 34);
    g.font = `900 64px ${FONT}`;
    g.fillStyle = css(WAVE);
    g.fillText(fmtF(f), 40, 80, 400);
    g.fillStyle = css(A_COLOR);
    g.fillText(fmtL(l), 470, 80, 400);
    g.fillStyle = ink;
    g.font = `800 36px ${FONT}`;
    g.fillText(formulaShown ? S.formula : S.formulaHidden, 40, 200, 820);
    g.font = `700 28px ${FONT}`;
    g.globalAlpha = 0.75;
    g.fillText(S.speedLine, 40, 262, 820);
    g.globalAlpha = 1;
    // 파장 막대(로그 눈금): 길수록 길게
    const k01 = 1 - fv / 1000;
    g.fillStyle = c.bright ? '#e4d6ba' : '#3a2e22';
    roundRect(g, 40, 320, w - 80, 34, 12);
    g.fill();
    g.fillStyle = css(A_COLOR);
    roundRect(g, 40, 320, Math.max(30, (w - 80) * k01), 34, 12);
    g.fill();
    if (flash !== 0) {
      g.strokeStyle = css(flash > 0 ? OK_COLOR : BAD_COLOR);
      g.lineWidth = 14;
      g.strokeRect(7, 7, w - 14, h - 14);
    }
  }, c.bright ? 0.4 : 0.7);
  board.mesh.position.set(0, 2.02, -0.36);
  G.add(board.mesh);

  light(c, [X + 0.8, ROOM_H - 0.4, Z + 3.0], [X, 1.3, Z], { intensity: 170, angle: 0.4 });
  hangPhoto(c, S.id, [X + 2.4, 1.7, -12.85], 0, 0.8);

  // ── 상태 ──
  let phase = 0;
  let level: 0 | 1 = 0;
  let status: Status | null = null;
  let fSlider: { set(v: number): void } | null = null;
  let lSlider: { set(v: number): void } | null = null;
  let qBox: HTMLElement | null = null;
  let flashT = 0;
  let lastMsg = '';
  let solved = false;
  const demo = new Demo();
  let demoTo: number | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let setLevel: ((l: 0 | 1) => void) | null = null;
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const setFv = (v: number, from: 'f' | 'l' | 'code' = 'code'): void => {
    fv = Math.max(0, Math.min(1000, v));
    if (from !== 'f') fSlider?.set(Math.round(fv));
    if (from !== 'l') lSlider?.set(Math.round(lenV(fv)));
    board.redraw();
    checkEasy();
  };
  const checkEasy = (): void => {
    if (level !== 0 || !status || demo.running) return;
    const l = C / toF(fv);
    if (l >= 285 && l <= 315) {
      if (!solved) {
        solved = true;
        flash = 1;
        flashT = 1.2;
        board.redraw();
      }
      say(S.okEasy, 'ok');
    } else if (solved && (l < 285 || l > 315)) {
      solved = false;
      say(S.taskEasy);
    }
  };
  /** 물결 모양: 화면의 물결 수(cycles) — 주파수가 높을수록 촘촘하게(로그 눈금, 크기는 그림) */
  const cycles = (): number => 1.2 + (fv / 1000) * 8.8;

  const draw = (dt: number): void => {
    phase += dt * 0.55;
    const n = cycles();
    const kx = (n * Math.PI * 2) / LEN;
    const pos = ribbonGeo.attributes.position as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]!;
      a[i * 3 + 1] = base[i * 3 + 1]! + AMP * Math.sin(kx * (x + LEN / 2) - phase * Math.PI * 2);
    }
    pos.needsUpdate = true;
    // 마루: sin(...) = 1 인 자리 — 왼쪽에서 오른쪽으로 달리고 끝에 닿으면 처음으로
    const lam = LEN / n;
    const span = lam * Math.max(1, Math.floor(n));
    const cx = ((lam * (phase + 0.25)) % span) - LEN / 2;
    crestBall.position.set(cx, WY + AMP, 0.012);
    setBracket(-LEN / 2 + 0.25, Math.min(LEN - 0.3, lam));
  };

  const buildQuestion = (p: { body: HTMLElement }): void => {
    qBox?.remove();
    qBox = null;
    if (level === 0) return;
    const box = document.createElement('div');
    qBox = box;
    const q = document.createElement('p');
    q.className = 'mk-exp-text';
    q.textContent = S.q;
    q.style.fontWeight = '800';
    box.appendChild(q);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px' });
    S.qOpts.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = o;
      b.addEventListener('click', () => answer(i));
      row.appendChild(b);
    });
    box.appendChild(row);
    p.body.insertBefore(box, status?.el.nextSibling ?? null);
  };
  const answer = (i: number): void => {
    demo.stop();
    if (i === S.qAnswer) {
      flash = 1;
      flashT = 1.4;
      board.redraw();
      say(S.ok, 'ok');
      return;
    }
    flash = -1;
    flashT = 1.4;
    board.redraw();
    say(i === 2 ? S.badSame : S.bad, 'bad');
    replayDouble();
  };
  /** 주파수를 두 배로 올리는 모습을 천천히 다시 보여 준다 */
  const replayDouble = (): void => {
    const f0 = 5e5;
    setFv(fromF(f0));
    demoTo = null;
    demo.start([
      { at: 0.8, run: () => (demoTo = fromF(f0 * 2)) },
      { at: 3.2, run: () => say(S.ok, 'info') }
    ]);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also}: ${S.also}`],
    notes: ['bigger'], // 「눈금이 고르지 않아요」「계산한 값이에요」는 손잡이·단추 바로 밑에 한 번씩 붙인다
    more: S.more,
    view: frontView(X, 1.6, Z, SLOT.yaw, 3.3, 0.35),
    viewPhone: { pos: [X, 2.6, Z + 5.6], target: [X, 1.35, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      const pickLevel = (l: 0 | 1): void => {
        level = l;
        levelSeg?.set(l);
        formulaShown = l === 0;
        solved = false;
        flash = 0;
        board.redraw();
        say(l === 0 ? S.taskEasy : S.q);
        buildQuestion(p);
      };
      levelSeg = levelChoice(p, pickLevel, level);
      setLevel = pickLevel;
      fSlider = p.slider({ label: S.freq, min: 0, max: 1000, value: Math.round(fv), format: (v) => fmtF(toF(Math.round(fv) === v ? fv : v)), ends: S.freqEnds, onInput: (v) => (demo.stop(), (demoTo = null), setFv(v, 'f')) });
      // 눈금은 정수라서, 단추로 맞춘 값(690킬로헤르츠)은 두 손잡이 모두 정확한 값을 보여 준다
      lSlider = p.slider({ label: S.wavelen, min: 0, max: 1000, value: Math.round(lenV(fv)), format: (v) => fmtL(C / toF(Math.round(lenV(fv)) === v ? fv : 1000 - v)), ends: S.lenEnds, onInput: (v) => (demo.stop(), (demoTo = null), setFv(1000 - v, 'l')) });
      addNote(p, 'scale');
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      const b690 = p.button(S.preset690, () => {
        demo.stop();
        demoTo = null;
        setFv(fromF(690e3));
        say(S.preset690Note, 'info');
      });
      const bFm = p.button(S.presetFm, () => {
        demo.stop();
        demoTo = null;
        setFv(fromF(100e6));
        say(S.presetFmNote, 'info');
      });
      row.append(b690, bFm);
      p.body.appendChild(row);
      addNote(p, 'calc');
      p.button(TEXT.ui.demo, () => {
        setFv(fromF(2e5));
        demoTo = null;
        say(S.demoNote);
        demo.start([
          { at: 0.5, run: () => (demoTo = fromF(1e8)) },
          { at: 6.5, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      buildQuestion(p);
      panelPhotos(p, S.id);
      say(level === 0 ? S.taskEasy : S.q);
    },
    update(dt) {
      demo.update(dt);
      if (demoTo !== null) {
        const nv = fv + Math.sign(demoTo - fv) * Math.min(Math.abs(demoTo - fv), dt * 160);
        setFv(nv);
        if (Math.abs(demoTo - fv) < 0.5) demoTo = null;
      }
      if (flashT > 0) {
        flashT -= dt;
        if (flashT <= 0) {
          flash = 0;
          board.redraw();
        }
      }
    },
    exit() {
      demo.stop();
      demoTo = null;
      status = null;
      fSlider = null;
      lSlider = null;
      qBox = null;
      flash = 0;
      solved = false;
      lastMsg = '';
      level = 0;
      formulaShown = true;
      levelSeg = null;
      setLevel = null;
      board.redraw();
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.3], exp, reach: 2.8, bubbleY: 2.5 });
  testHook(S.id, {
    ok: () => setFv(fromF(1e6)),
    fail: () => (setLevel?.(1), answer(0)),
    f690: () => setFv(fromF(690e3))
  });
  draw(0);
  return {
    stations: 1,
    update(dt) {
      draw(dt);
    }
  };
}
