// machine-measure 「재는 도구 읽기」 — 작업대 위: 자(1 mm 눈금) → 버니어 캘리퍼스(0.02 mm) → 마이크로미터(0.01 mm). 캘리퍼스와 마이크로미터는 막대를 물고 있고, 재는 막대가 바뀌면 턱이 열렸다 닫힌다.
// 체험 「눈금 읽기」: 도구(버니어 캘리퍼스 · 마이크로미터)를 고르고, 그림의 눈금을 읽어 막대 지름을 세 값 가운데서 고른다. 세 번 연속 맞히면 성공.
//   쉬움: 맞는 눈금에 붉은 표시. 보통: 표시 없이. 틀리면 어디를 봐야 하는지(어미자 mm · 꼭 맞는 아들자 눈금 · 슬리브 0.5 mm · 심블 눈금)를 붉은 표시와 글로 알려 준다.
// 버니어: 어미자 mm + 꼭 맞는 아들자 칸 × 0.02 mm (M2-083~085, lathe/index.ts 의 drawVernier 를 가져다 쓴다). 마이크로미터: 슬리브(mm·0.5 mm) + 심블 칸 × 0.01 mm (M2-087·088).
// 막대 지름은 체험용 숫자, 크기는 실제와 달라요. 시범 보기는 보기 값(66.78 mm, 8.12 mm)을 읽는 순서대로 짚고 성공 글로 끝난다. 글은 data.ts 의 MEASURE.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, setHook, C_COLOR, ease, rng, canvasTex } from '../common';
import { MEASURE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { drawVernier } from '../lathe';
import { FONT } from '../../../../../musk/kit/text';
import { frameC, world, row, box, cyl, Timeline, fuseAuto, pickRow, tickTex } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = MEASURE.exp;
const CAL_K = 0.005; // 캘리퍼스: 1 mm → 모형 길이
const MIC_K = 0.012; // 마이크로미터: 1 mm → 모형 길이
const JAW_X = -0.478; // 고정 턱 안쪽 면(캘리퍼스 좌표)
const ANV_X = -0.17; // 앤빌 면(마이크로미터 좌표)
type Tool = 0 | 1;

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** 마이크로미터 눈금 그림: 슬리브(mm 위 · 0.5 mm 아래) + 심블(기준선에 맞는 칸) */
function drawMicro(g: CanvasRenderingContext2D, v: number, mark: boolean): void {
  const W = g.canvas.width;
  const H = g.canvas.height;
  g.fillStyle = '#e9edf0';
  g.fillRect(0, 0, W, H);
  const sl = Math.floor(v * 2 + 1e-9) / 2;
  const th = Math.round((v - sl) * 100);
  const pxmm = 36;
  const x0 = 40;
  const yL = 112;
  const edge = x0 + sl * pxmm + 10;
  // 슬리브
  g.fillStyle = '#c9ced3';
  g.fillRect(0, yL - 40, edge + 2, 80);
  g.strokeStyle = '#1b1f22';
  g.fillStyle = '#1b1f22';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, yL);
  g.lineTo(W, yL);
  g.stroke();
  g.font = `800 20px ${FONT}`;
  g.textAlign = 'center';
  for (let m = 0; m * 0.5 <= sl + 1e-9; m++) {
    const mm = m * 0.5;
    const x = x0 + mm * pxmm;
    const whole = m % 2 === 0;
    const last = m * 0.5 === sl;
    g.strokeStyle = mark && last ? '#d8402a' : '#1b1f22';
    g.lineWidth = mark && last ? 5 : 2;
    g.beginPath();
    if (whole) {
      g.moveTo(x, yL);
      g.lineTo(x, yL - 30);
    } else {
      g.moveTo(x, yL);
      g.lineTo(x, yL + 22);
    }
    g.stroke();
    if (whole && mm % 5 === 0) {
      g.fillStyle = '#1b1f22';
      g.fillText(String(mm), x, yL - 38);
    }
  }
  // 심블(원통 앞면을 펼친 그림): 기준선에 맞는 칸이 th
  const tx = edge;
  g.fillStyle = '#f7f8f9';
  g.fillRect(tx, yL - 100, 330, 200);
  g.strokeStyle = '#8a9096';
  g.lineWidth = 3;
  g.strokeRect(tx, yL - 100, 330, 200);
  g.font = `800 18px ${FONT}`;
  g.textAlign = 'left';
  for (let d = -11; d <= 11; d++) {
    const j = th + d;
    const y = yL + d * 8;
    if (y < yL - 98 || y > yL + 98) continue;
    const jj = ((j % 50) + 50) % 50;
    const longTick = jj % 5 === 0;
    const hit = d === 0;
    g.strokeStyle = mark && hit ? '#d8402a' : '#1b1f22';
    g.lineWidth = mark && hit ? 5 : 2;
    g.beginPath();
    g.moveTo(tx + 8, y);
    g.lineTo(tx + (longTick ? 64 : 40), y);
    g.stroke();
    if (longTick) {
      g.fillStyle = '#1b1f22';
      g.fillText(String(jj), tx + 74, y + 6);
    }
  }
  // 기준선이 심블 위로 이어짐
  g.strokeStyle = '#1b1f22';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(tx - 6, yL);
  g.lineTo(tx + 120, yL);
  g.stroke();
  if (mark) {
    g.strokeStyle = '#d8402a';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(tx + 40, yL, 26, 0, Math.PI * 2);
    g.stroke();
  }
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameC(c, s, tags, MEASURE.title, undefined, 1.28);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  body.position.z = 0.26;
  const texMat = (map: THREE.Texture, metal = 0.2): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map, metalness: metal, roughness: 0.5 });
  const calOff: [number, number, number] = [-0.35, 0.05, 0.02];
  const micOff: [number, number, number] = [0.78, 0.05, 0.02];
  const AY = 0.02;
  /** 도구 좌표의 메시를 작업대 좌표로 옮긴다 */
  const at = <T extends THREE.Mesh>(off: [number, number, number], m: T): T => {
    m.position.x += off[0];
    m.position.y += off[1];
    m.position.z += off[2];
    return m;
  };
  const rulerOff: [number, number, number] = [-0.5, 0.05, -0.34];
  // 움직이지 않는 것: 작업대 판·자·캘리퍼스 어미자와 고정 턱·안쪽 턱·마이크로미터 틀·앤빌·슬리브(꼭짓점 색으로 한 덩이씩)
  body.add(
    ...fuseAuto(c, [
      box(M.woodDark, [2.6, 0.05, 0.95], [0, 0.025, 0]),
      at(rulerOff, box(M.woodLight, [1.0, 0.012, 0.1], [0, 0.006, 0])),
      at(calOff, box(M.chrome, [1.0, 0.014, 0.05], [0, 0.007, 0])),
      at(calOff, box(M.chrome, [0.022, 0.014, 0.16], [-0.489, 0.007, 0.105])),
      at(calOff, box(M.chrome, [0.02, 0.012, 0.075], [-0.49, 0.006, -0.06])),
      at(calOff, box(M.chrome, [0.02, 0.012, 0.075], [-0.43, 0.006, -0.06])),
      at(micOff, box(M.paint, [0.42, 0.034, 0.036], [-0.03, AY, -0.12])),
      at(micOff, box(M.paint, [0.036, 0.034, 0.27], [-0.225, AY, 0.01])),
      at(micOff, box(M.paint, [0.036, 0.034, 0.27], [0.16, AY, 0.01])),
      at(micOff, cyl(M.chrome, 0.014, 0.06, [-0.2, AY, 0.12], 'x', 14)),
      at(micOff, cyl(M.alu, 0.026, 0.31, [0.315, AY, 0.12], 'x', 18))
    ])
  );
  // 눈금 판 셋(자 · 어미자 · 슬리브)은 그림 한 장에 모아 한 덩이로 그린다
  const atlas = canvasTex(2048, 192, (q) => {
    q.fillStyle = '#f4e2bb';
    q.fillRect(0, 0, 2048, 64);
    q.fillStyle = '#e6e9ec';
    q.fillRect(0, 64, 2048, 128);
    q.strokeStyle = '#3a2a14';
    q.lineWidth = 3;
    const ticks = (y0: number, h: number, n: number, long: number, col: string): void => {
      q.strokeStyle = col;
      for (let k = 0; k <= n; k++) {
        const x = 3 + (k * 2042) / n;
        q.beginPath();
        q.moveTo(x, y0 + h);
        q.lineTo(x, y0 + h - (k % long === 0 ? h * 0.62 : h * 0.34));
        q.stroke();
      }
    };
    ticks(0, 64, 100, 10, '#3a2a14');
    ticks(64, 64, 200, 10, '#1b1f22');
    ticks(128, 64, 24, 2, '#1b1f22');
  });
  const plane = (w: number, d: number, row: number, pos: [number, number, number]): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (2 - row) / 3 + uv.getY(i) / 3);
    geo.rotateX(-Math.PI / 2);
    geo.translate(...pos);
    return geo;
  };
  const ticksMesh = new THREE.Mesh(
    mergeGeometries([
      plane(0.98, 0.04, 0, [rulerOff[0], rulerOff[1] + 0.0125, rulerOff[2] + 0.02]),
      plane(0.98, 0.026, 1, [calOff[0], calOff[1] + 0.0145, calOff[2] - 0.005]),
      plane(0.3, 0.03, 2, [micOff[0] + 0.315, micOff[1] + AY + 0.0265, micOff[2] + 0.12])
    ], false)!,
    new THREE.MeshStandardMaterial({ map: atlas, metalness: 0.2, roughness: 0.5 })
  );
  body.add(ticksMesh);
  // ── 버니어 캘리퍼스의 아들자(움직임): 몸통 + 움직이는 턱, 눈금 판 ──
  const slide = new THREE.Group();
  slide.position.set(...calOff);
  body.add(slide);
  slide.add(...fuseAuto(c, [box(M.steelDark, [0.24, 0.022, 0.07], [0.12, 0.011, 0]), box(M.chrome, [0.022, 0.014, 0.16], [0.011, 0.007, 0.105])]));
  const vt = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.03), texMat(tickTex(512, 64, '#f2f4f6', '#1b1f22', 50, 5)));
  vt.rotation.x = -Math.PI / 2;
  vt.position.set(0.1225, 0.0225, 0.0);
  slide.add(vt);
  // 재는 막대 둘(캘리퍼스 것 · 마이크로미터 것)은 한 번에 그린다(고른 도구의 막대는 밝은 색)
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.09, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.35 }), 2);
  rods.frustumCulled = false;
  rods.setColorAt(0, new THREE.Color(0xc87a45));
  rods.setColorAt(1, new THREE.Color(0xc87a45));
  body.add(rods);
  const rodDummy = new THREE.Object3D();
  const colA = new THREE.Color(0xc87a45);
  const colB = new THREE.Color(0xffc060);
  const tmpC = new THREE.Color();
  // ── 마이크로미터의 스핀들·심블(움직임) ──
  const spindle = new THREE.Group();
  body.add(spindle);
  spindle.add(cyl(M.chrome, 0.012, 0.37, [0.015, 0, 0], 'x', 14));
  const thimble = new THREE.Group();
  body.add(thimble);
  const thTex = canvasTex(512, 64, (q) => {
    q.fillStyle = '#9aa0a6';
    q.fillRect(0, 0, 512, 64);
    q.strokeStyle = '#2a2e32';
    q.lineWidth = 3;
    for (let k = 0; k < 50; k++) {
      const x = (k * 512) / 50;
      q.beginPath();
      q.moveTo(x, 0);
      q.lineTo(x, k % 5 === 0 ? 34 : 20);
      q.stroke();
    }
  });
  const thGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.15, 36);
  thGeo.rotateZ(Math.PI / 2);
  const thMesh = new THREE.Mesh(thGeo, texMat(thTex, 0.5));
  thMesh.position.set(0.295, 0, 0);
  thimble.add(thMesh, cyl(M.steelDark, 0.024, 0.05, [0.395, 0, 0], 'x', 14));
  const tl = new Timeline();
  const rand = rng(77);
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let tool: Tool = 0;
  let value = 66.78;
  let calVal = 66.78;
  let micVal = 8.12;
  let curCal = calVal;
  let curMic = micVal;
  let count = [0, 0];
  let streak = 0;
  let opts: number[] = [];
  let right = 0;
  let solved = false;
  let wrongSet = new Set<number>();
  let showMark = false;
  let lift = 0;
  let fast = 1;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tools: ReturnType<typeof pickRow>;
    cv: HTMLCanvasElement;
    streak: HTMLElement;
    read: HTMLElement;
    optBtns: HTMLButtonElement[];
    again: HTMLButtonElement;
  } | null = null;

  const redraw = (): void => {
    if (!ui) return;
    const q = ui.cv.getContext('2d')!;
    if (tool === 0) drawVernier(q, value, showMark || easy);
    else drawMicro(q, value, showMark || easy);
  };
  const breakdown = (): string => {
    if (tool === 0) {
      const main = Math.floor(value + 1e-9);
      const k = Math.round((value - main) * 50);
      return `${fill(T.mainNow, { 값: main })} · ${fill(T.tickNow, { 칸: k, 값: (k * 0.02).toFixed(2) })}`;
    }
    const sl = Math.floor(value * 2 + 1e-9) / 2;
    const k = Math.round((value - sl) * 100);
    return `${fill(T.sleeveNow, { 값: sl.toFixed(1) })} · ${fill(T.thimbleNow, { 칸: k, 값: (k * 0.01).toFixed(2) })}`;
  };
  const paint = (): void => {
    if (!ui) return;
    ui.tools.setSel(tool);
    ui.streak.textContent = fill(T.streak, { 번: streak });
    ui.optBtns.forEach((b, i) => {
      b.textContent = `${opts[i]!.toFixed(2)} mm`;
      b.disabled = solved || wrongSet.has(i);
      b.classList.toggle('bad', wrongSet.has(i));
      b.classList.toggle('good', solved && i === right);
    });
    ui.again.style.display = solved ? '' : 'none';
    ui.read.textContent = solved || showMark ? `${breakdown()} · ${fill(T.valueNow, { 값: value.toFixed(2) })}` : '';
    redraw();
  };
  const makeValue = (): number => {
    const n = count[tool]!++;
    if (n === 0) return tool === 0 ? 66.78 : 8.12;
    if (tool === 0) return r2(10 + Math.floor(rand() * 70) + (1 + Math.floor(rand() * 49)) * 0.02);
    const half = rand() < 0.6 ? 0.5 : 0;
    return r2(3 + Math.floor(rand() * 11) + half + (1 + Math.floor(rand() * 48)) / 100);
  };
  const newRod = (v?: number): void => {
    value = v ?? makeValue();
    if (tool === 0) calVal = value;
    else micVal = value;
    solved = false;
    wrongSet = new Set();
    showMark = false;
    // 보기 셋: 맞는 값 · 눈금을 잘못 읽은 값 둘
    const hasHalf = tool === 1 && value - Math.floor(value) >= 0.5;
    const wrongA = tool === 0 ? r2(value + (rand() < 0.5 ? -0.04 : 0.06)) : hasHalf ? r2(value - 0.5) : r2(value + 0.5);
    const wrongB = tool === 0 ? r2(value + (rand() < 0.5 ? -1 : 1)) : r2(value + (rand() < 0.5 ? -0.04 : 0.05));
    const arr = [value, wrongA, wrongB];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    opts = arr;
    right = arr.indexOf(value);
    paint();
  };
  const answer = (i: number): void => {
    if (!ui || solved || wrongSet.has(i)) return;
    if (i === right) {
      solved = true;
      showMark = true;
      streak++;
      if (streak >= 3) ui.res.set('ok', T.ok);
      else ui.res.set('info', `${tool === 0 ? T.readV : T.readM}`);
    } else {
      wrongSet.add(i);
      showMark = true;
      streak = 0;
      const o = opts[i]!;
      let msg: string;
      if (tool === 0) msg = Math.abs(o - value) >= 0.9 ? T.wrongMain : `${T.failLine} ${T.wrongTick}`;
      else msg = Math.abs(Math.abs(o - value) - 0.5) < 1e-6 ? T.failHalf : T.wrongThimble;
      ui.res.set('bad', msg);
    }
    paint();
  };
  const setTool = (t: Tool): void => {
    if (demo) return;
    tool = t;
    streak = 0;
    ui?.res.set('', '');
    newRod();
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    count = [0, 0];
    streak = 0;
    ui?.res.set('', '');
    newRod();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    const step = (t: Tool, v: number): void => {
      tool = t;
      newRod(v);
      showMark = true;
      paint();
    };
    tl.add(0.3, () => {
      step(0, 66.78);
      ui?.res.set('info', T.readV);
    });
    tl.add(2.6, () => ui?.res.set('info', fill(T.mainNow, { 값: 66 })));
    tl.add(2.4, () => ui?.res.set('info', fill(T.tickNow, { 칸: 39, 값: '0.78' })));
    tl.add(2.4, () => {
      step(1, 8.12);
      ui?.res.set('info', T.readM);
    });
    tl.add(2.6, () => ui?.res.set('info', fill(T.sleeveNow, { 값: '8.0' })));
    tl.add(2.4, () => ui?.res.set('info', fill(T.thimbleNow, { 칸: 12, 값: '0.12' })));
    tl.add(2.4, () => {
      demo = false;
      solved = true;
      ui?.res.set('ok', T.ok);
      paint();
    });
  };

  // 도구가 작아 보이지 않게 가까이(넓은 화면에서 창이 오른쪽을 덮으니 과녁을 조금 오른쪽에 둔다)
  const view = { pos: world(f, [0.1, 1.3, 2.0]), target: world(f, [0.1, 0.05, -0.05]) };
  const exp = new Exp({
    title: MEASURE.title,
    line: MEASURE.line,
    desc: MEASURE.desc,
    view,
    orbit: [1.0, 4.6],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        showMark = false;
        paint();
      });
      p.text(T.how);
      p.text(T.scale, 'mk-exp-note');
      const tools = pickRow(p.body, T.tools, (i) => setTool(i as Tool));
      const cv = el('canvas', 'mc-cv');
      cv.width = 900;
      cv.height = 230;
      p.body.appendChild(cv);
      const streakEl = el('p', 'mc-count');
      p.body.appendChild(streakEl);
      p.body.appendChild(el('p', 'mc-count', T.ask));
      const r = el('div', 'mc-row');
      const optBtns = [0, 1, 2].map((i) => {
        const b = el('button', 'mk-btn', '');
        b.type = 'button';
        b.addEventListener('click', () => (demo ? undefined : answer(i)));
        r.appendChild(b);
        return b;
      });
      p.body.appendChild(r);
      const res = resultLine(p.body);
      const readEl = el('p', 'mk-exp-note');
      p.body.appendChild(readEl);
      const [again] = row(p.body, [[T.again, () => (demo ? undefined : (streak >= 3 ? ((streak = 0), ui?.res.set('', '')) : ui?.res.set('', ''), newRod()))]]);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      p.text(tool === 0 ? T.readV : T.readM, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('practice'), ' ', noteEl('bigger'), ' ', noteEl('size'));
      p.body.appendChild(n);
      ui = { res, tools, cv, streak: streakEl, read: readEl, optBtns, again: again! };
      resetRun();
      setHook('__mcC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[MEASURE.id], C_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      setHook('__mcC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: MEASURE.id, easy, demo, tool, value, opts, right, streak, solved, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' }),
    /** 검증용: 번째 보기를 누른다(실제 마우스 검증은 단추 클릭으로) */
    answer: (i: number) => answer(i)
  };
  c.kit.station({ id: MEASURE.id, title: MEASURE.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: MEASURE.desc });

  const place = (): void => {
    // 캘리퍼스: 아들자 턱이 열린 만큼 이동, 막대는 턱 사이
    const gc = curCal * CAL_K;
    slide.position.set(calOff[0] + JAW_X + gc, calOff[1], calOff[2]);
    rodDummy.position.set(calOff[0] + JAW_X + gc / 2, calOff[1] + 0.045, calOff[2] + 0.105);
    rodDummy.scale.set(gc / 2, 1, gc / 2);
    rodDummy.updateMatrix();
    rods.setMatrixAt(0, rodDummy.matrix);
    // 마이크로미터: 스핀들·심블이 열린 만큼 오른쪽으로
    const gm = curMic * MIC_K;
    spindle.position.set(micOff[0] + gm, micOff[1] + AY, micOff[2] + 0.12);
    thimble.position.set(micOff[0] + gm, micOff[1] + AY, micOff[2] + 0.12);
    rodDummy.position.set(micOff[0] + ANV_X + gm / 2 + 0.014, micOff[1] + 0.045, micOff[2] + 0.12);
    rodDummy.scale.set(gm / 2, 1, gm / 2);
    rodDummy.updateMatrix();
    rods.setMatrixAt(1, rodDummy.matrix);
    rods.instanceMatrix.needsUpdate = true;
    thimble.rotation.x = curMic * 6.0;
  };
  place();
  void tl;

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      curCal = ease(curCal, calVal, dt, 5);
      curMic = ease(curMic, micVal, dt, 5);
      place();
      const want = ui ? 1 : 0;
      lift += (want - lift) * Math.min(1, dt * 6);
      const pulse = lift * (0.6 + 0.4 * Math.sin(t * 4));
      rods.setColorAt(0, tmpC.copy(colA).lerp(colB, tool === 0 ? pulse : 0));
      rods.setColorAt(1, tmpC.copy(colA).lerp(colB, tool === 1 ? pulse : 0));
      if (rods.instanceColor) rods.instanceColor.needsUpdate = true;
    },
    dispose() {
      setHook('__mcC', null);
      thTex.dispose();
      rods.geometry.dispose();
      rods.dispose();
    }
  };
}
