// change-print 「금속 활자와 인쇄」(작업자 b/) — 활자 상자·활자·판틀·먹·종이·인쇄기를 올린 작은 인쇄 작업대.
// 활자 네 개를 판틀에 짜고 「찍기」: 먹 롤러가 판을 훑고 → 종이가 판 위로 오고 → 인쇄기 판이 눌러 → 짠 순서대로 글자가 찍힌 종이가 쌓여요. 「판 풀기」로 활자가 상자로 돌아가요.
// 실패: 빈 판 찍기 · 안 풀고 새 낱말 · 틀린 글자 순서. 글은 모두 data.ts 의 PRINT. 숫자는 체험용.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, B_COLOR, Board, Exp, Marker, Timeline, box, canvasTex, collapseKeep, cyl, ease, el, frame, frontView, infoInto, levelRow, resultLine, rigid, row, setHook, smooth } from '../common';
import { PRINT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { QuadSet, labelAt, sidePhoto, staticGroup } from './util';

const T = PRINT.exp;
const N = T.types.length; // 6
const FR_X = 0.05;
const FR_Z = 0.2;
const SLOT_DX = 0.12;
const CASE_X = -0.9;
const CASE_Z = 0.2;
const BLK = { w: 0.1, h: 0.12, d: 0.1 };
const BLK_Y = 0.13;
const BLANK = { x: 0.95, z: -0.25 };
const DONE = { x: 0.95, z: 0.3 };
const SHEET = { w: 0.54, h: 0.012, d: 0.28 };
const PLATEN_UP = 0.4;
const PLATEN_DN = 0.225;
const SHEETS_MAX = 12;
const MANY = 3;
const JOB = 3.3;

const slotPos = (k: number): [number, number, number] => [FR_X + (k - 1.5) * SLOT_DX, BLK_Y, FR_Z];
const cellPos = (i: number): [number, number, number] => [CASE_X + ((i % 3) - 1) * 0.2, BLK_Y, CASE_Z + (i < 3 ? -0.1 : 0.1)];
const MK_FRAME: [number, number, number] = [FR_X, 0.16, 0.42];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, PRINT.title, undefined, 1.3);
  const g = f.g;
  const M = c.M;
  const sg = staticGroup(c, f);

  // ── 정적: 작업대 판, 활자 상자, 판틀, 인쇄기 기둥, 먹 그릇, 종이 받침 ──
  sg.add(box(M.woodLight, [2.46, 0.03, 1.46], [0, 0.015, 0]));
  // 활자 상자(여섯 칸)
  sg.add(box(M.wood, [0.66, 0.05, 0.46], [CASE_X, 0.055, CASE_Z]));
  for (const [w, d, x, z] of [
    [0.66, 0.02, 0, 0.22],
    [0.66, 0.02, 0, -0.22],
    [0.02, 0.46, 0.32, 0],
    [0.02, 0.46, -0.32, 0],
    [0.02, 0.42, 0.1, 0],
    [0.02, 0.42, -0.1, 0],
    [0.62, 0.02, 0, 0]
  ] as const) sg.add(box(M.woodDark, [w, 0.075, d], [CASE_X + x, 0.0875, CASE_Z + z]));
  // 판틀
  sg.add(box(M.iron, [0.52, 0.03, 0.2], [FR_X, 0.045, FR_Z]));
  for (const z of [-0.1, 0.1]) sg.add(box(M.ironDark, [0.56, 0.06, 0.02], [FR_X, 0.06, FR_Z + z]));
  for (const x of [-0.27, 0.27]) sg.add(box(M.ironDark, [0.03, 0.06, 0.22], [FR_X + x, 0.06, FR_Z]));
  // 인쇄기 기둥·들보·받침
  for (const x of [-0.42, 0.52]) {
    sg.add(box(M.wood, [0.07, 0.68, 0.07], [x, 0.37, FR_Z]));
    sg.add(box(M.woodDark, [0.16, 0.04, 0.2], [x, 0.05, FR_Z]));
  }
  sg.add(box(M.wood, [1.04, 0.08, 0.12], [FR_X, 0.72, FR_Z]));
  sg.add(box(M.brass, [0.1, 0.03, 0.14], [FR_X, 0.775, FR_Z]));
  // 먹 그릇(뒤쪽)
  sg.add(box(M.woodDark, [0.4, 0.03, 0.22], [FR_X, 0.045, -0.35]));
  sg.add(box(M.ink, [0.36, 0.012, 0.18], [FR_X, 0.066, -0.35]));
  // 종이 받침 둘
  for (const p of [BLANK, DONE]) sg.add(box(M.woodDark, [0.6, 0.014, 0.34], [p.x, 0.037, p.z]));

  // 부품 이름표
  labelAt(tags, f, PRINT.parts.box, [CASE_X, 0.09, 0.56]);
  labelAt(tags, f, PRINT.parts.type, [CASE_X, 0.34, CASE_Z]);
  labelAt(tags, f, PRINT.parts.frame, [FR_X, 0.1, 0.5]);
  labelAt(tags, f, PRINT.parts.ink, [-0.32, 0.1, -0.35]);
  labelAt(tags, f, PRINT.parts.paper, [BLANK.x, 0.3, BLANK.z]);
  labelAt(tags, f, PRINT.parts.press, [FR_X, 1.0, FR_Z]);

  // ── 활자 여섯 개(한 번에 그리는 InstancedMesh) + 글자 판 ──
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(BLK.w, BLK.h, BLK.d), M.brass, N);
  blocks.frustumCulled = false;
  const atlas = canvasTex(N * 96, 192, (gg) => {
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.font = `900 78px ${FONT}`;
    for (let i = 0; i < N; i++) {
      gg.fillStyle = '#8a7438';
      gg.fillText(T.types[i]!, i * 96 + 48, 50);
      gg.fillStyle = '#0d0a06';
      gg.fillText(T.types[i]!, i * 96 + 48, 146);
    }
  });
  const letters = new QuadSet(N, new THREE.MeshBasicMaterial({ map: atlas, transparent: true, alphaTest: 0.35, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // 쉬움: 짤 자리·꺼낼 활자가 반짝이는 판 둘
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x60ffd8, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
  const glow = new QuadSet(2, glowMat);
  g.add(blocks, letters.mesh, glow.mesh);

  // ── 인쇄기 판(나사·손잡이·누르는 판), 먹 롤러 ──
  const platen = new THREE.Group();
  platen.add(box(M.iron, [0.6, 0.04, 0.3], [0, 0, 0]));
  platen.add(cyl(M.steel, 0.025, 0.5, [0, 0.27, 0]));
  platen.add(cyl(M.woodDark, 0.018, 0.5, [0, 0.5, 0], 'x'));
  platen.add(box(M.brass, [0.12, 0.02, 0.12], [0, 0.03, 0]));
  platen.position.set(FR_X, PLATEN_UP, FR_Z);
  const roller = new THREE.Group();
  roller.add(cyl(M.ironDark, 0.035, 0.2, [0, 0, 0], 'z'));
  roller.add(cyl(M.woodDark, 0.012, 0.22, [0, 0, 0], 'z'));
  roller.add(box(M.woodDark, [0.02, 0.1, 0.02], [0, 0.06, 0.1]));
  roller.add(box(M.woodDark, [0.02, 0.1, 0.02], [0, 0.06, -0.1]));
  roller.add(box(M.woodDark, [0.02, 0.02, 0.22], [0, 0.11, 0]));
  g.add(platen, roller);
  rigid([platen, roller]);

  // ── 종이: 받침 위 더미(InstancedMesh: 0~5 안 찍은 종이, 6~ 찍은 종이) + 움직이는 한 장 + 찍은 더미 맨 위 글자 ──
  const pile = new THREE.InstancedMesh(new THREE.BoxGeometry(SHEET.w, SHEET.h, SHEET.d), M.paper, 6 + SHEETS_MAX);
  pile.frustumCulled = false;
  const drawWord = (word: string) => (gg: CanvasRenderingContext2D, w: number, h: number): void => {
    gg.fillStyle = '#f1e6cc';
    gg.fillRect(0, 0, w, h);
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.font = `900 84px ${FONT}`;
    gg.fillStyle = '#16120d';
    const ls = [...word];
    ls.forEach((ch, k) => gg.fillText(ch, w / 2 + (k - (ls.length - 1) / 2) * SLOT_DX * 800, h / 2 + 4));
  };
  const pileBoard = new Board(432, 224, SHEET.w, SHEET.d, drawWord(''), 0.9);
  pileBoard.mesh.rotation.x = -Math.PI / 2;
  pileBoard.mesh.visible = false;
  const sheet = new THREE.Group();
  const sheetBody = new THREE.Mesh(new THREE.BoxGeometry(SHEET.w, SHEET.h, SHEET.d), M.paper);
  const sheetBoard = new Board(432, 224, SHEET.w, SHEET.d, drawWord(''), 0.9);
  sheetBoard.mesh.rotation.x = -Math.PI / 2;
  sheetBoard.mesh.position.y = SHEET.h / 2 + 0.0008;
  sheetBoard.mesh.visible = false;
  sheet.add(sheetBody, sheetBoard.mesh);
  sheet.visible = false;
  g.add(pile, pileBoard.mesh, sheet);
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();

  collapseKeep(g, [blocks, letters.mesh, glow.mesh, platen, roller, pile, pileBoard.mesh, sheet]);

  // 사진은 받침 옆 기둥에(가까운 옆면)
  sidePhoto(c, f, s, sg, 1.72, 0.5);

  // ── 체험 상태 ──
  const marker = new Marker(0.3);
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let fast = 1;
  let slots: number[] = []; // 판틀 칸마다 활자 번호
  let printedSet = false; // 이 판을 한 번이라도 찍었나(풀기 전)
  let setSheets = 0; // 이 판으로 찍은 종이 수
  let sheets = 0; // 지금까지 찍어서 쌓은 종이 수(보이는 더미)
  let wi = 0; // 짤 낱말 번호
  const wordsDone = [false, false];
  let multiDone = false;
  let done = false;
  let lastWord = '';
  let inkedVis = false;
  let jobs: { t: number; speed: number; word: string; first: boolean }[] = [];
  const bp: THREE.Vector3[] = [...Array(N)].map((_, i) => new THREE.Vector3(...cellPos(i)));
  let ui: {
    res: ReturnType<typeof resultLine>;
    card: HTMLElement;
    keys: HTMLButtonElement[];
    press: HTMLButtonElement;
    release: HTMLButtonElement;
    many: HTMLButtonElement;
  } | null = null;

  const word = (): string => T.words[wi]!;
  const wordOfSlots = (): string => slots.map((i) => T.types[i]!).join('');
  const needIdx = (): number => {
    if (slots.length >= 4 || printedSet) return -1;
    return T.types.indexOf([...word()][slots.length]!);
  };
  const paint = (): void => {
    if (!ui) return;
    ui.card.textContent = fill(T.wordCard, { 낱말: word() });
    const need = easy ? needIdx() : -1;
    ui.keys.forEach((b, i) => {
      b.disabled = slots.includes(i);
      b.classList.toggle('sel', slots.includes(i));
      b.classList.toggle('cg-blink', i === need);
    });
    ui.press.classList.toggle('cg-blink', easy && slots.length === 4 && !printedSet && wordOfSlots() === word());
    ui.release.classList.toggle('cg-blink', easy && printedSet && !done);
  };
  const clearRes = (): void => {
    marker.hide();
    ui?.res.set('', '');
  };
  const check = (): void => {
    if (wordsDone[0] && wordsDone[1] && multiDone && !done) {
      done = true;
      demo = false;
      ui?.res.set('ok', T.ok);
    }
  };
  const addJob = (n: number): void => {
    const w = wordOfSlots();
    for (let k = 0; k < n; k++) jobs.push({ t: 0, speed: n > 1 ? 1.7 : 1, word: w, first: k === 0 });
  };
  const place = (i: number): boolean => {
    if (printedSet) {
      ui?.res.set('bad', T.failNotReleased);
      marker.at(g, MK_FRAME);
      return false;
    }
    if (slots.length >= 4 || slots.includes(i)) return false;
    clearRes();
    slots.push(i);
    paint();
    return true;
  };
  const pressOne = (): boolean => {
    clearRes();
    if (!slots.length) {
      ui?.res.set('bad', T.failEmpty);
      marker.at(g, MK_FRAME);
      return false;
    }
    if (slots.length < 4 || wordOfSlots() !== word()) {
      ui?.res.set('bad', printedSet ? T.failNotReleased : T.failWrongWord);
      marker.at(g, MK_FRAME);
      return false;
    }
    addJob(1);
    printedSet = true;
    setSheets += 1;
    wordsDone[wi] = true;
    ui?.res.set('info', fill(T.printed, { 낱말: wordOfSlots(), 장: 1 }));
    if (wi === 0) wi = 1;
    check();
    paint();
    return true;
  };
  const many = (): boolean => {
    clearRes();
    if (!slots.length) {
      ui?.res.set('bad', T.failEmpty);
      marker.at(g, MK_FRAME);
      return false;
    }
    const w = wordOfSlots();
    if (slots.length < 4 || (w !== T.words[0] && w !== T.words[1])) {
      ui?.res.set('bad', T.failWrongWord);
      marker.at(g, MK_FRAME);
      return false;
    }
    addJob(MANY);
    wordsDone[T.words.indexOf(w)] = true;
    if (wi === T.words.indexOf(w) && wi === 0) wi = 1;
    printedSet = true;
    setSheets += MANY;
    multiDone = true;
    ui?.res.set('info', fill(T.printed, { 낱말: w, 장: MANY }));
    check();
    paint();
    return true;
  };
  const release = (): void => {
    clearRes();
    slots = [];
    printedSet = false;
    setSheets = 0;
    paint();
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    slots = [];
    printedSet = false;
    setSheets = 0;
    sheets = 0;
    wi = 0;
    wordsDone[0] = wordsDone[1] = false;
    multiDone = false;
    done = false;
    jobs = [];
    lastWord = '';
    inkedVis = false;
    sheet.visible = false;
    pileBoard.mesh.visible = false;
    clearRes();
    ui?.res.set('', '');
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    const put = (w: string): void => {
      for (const ch of [...w]) tl.add(0.55, () => demo && place(T.types.indexOf(ch)));
    };
    put(T.words[0]!);
    tl.add(0.7, () => demo && pressOne());
    tl.add(JOB + 0.3, () => demo && release());
    tl.add(0.5, () => undefined);
    put(T.words[1]!);
    tl.add(0.7, () => demo && pressOne());
    tl.add(JOB + 0.3, () => demo && many());
  };

  const exp = new Exp({
    title: PRINT.exp.title,
    line: STATIONS[PRINT.id].line,
    desc: STATIONS[PRINT.id].desc,
    view: frontView(f, 3.3, 1.9, 0.15, 0.45),
    orbit: [0.9, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      const card = el('p', 'cg-count');
      p.body.appendChild(card);
      const pick = el('div', 'cg-pick');
      const keys = T.types.map((ch, i) => {
        const b = el('button', '', ch);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (demo) return;
          place(i);
        });
        pick.appendChild(b);
        return b;
      });
      p.body.appendChild(pick);
      const [pressB, releaseB] = row(p.body, [
        [T.press, () => {
          demo = false;
          tl.cancel();
          pressOne();
        }, true],
        [T.release, () => {
          demo = false;
          tl.cancel();
          release();
        }]
      ]);
      const [manyB] = row(p.body, [
        [T.many, () => {
          demo = false;
          tl.cancel();
          many();
        }]
      ]);
      const res = resultLine(p.body);
      ui = { res, card, keys, press: pressB!, release: releaseB!, many: manyB! };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetRun();
      setHook('__cgB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[PRINT.id], B_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      setHook('__cgB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: PRINT.id,
      easy,
      demo,
      slots: slots.map((i) => T.types[i]),
      word: word(),
      printedSet,
      setSheets,
      sheets,
      busy: jobs.length,
      wordsDone: [...wordsDone],
      multiDone,
      done,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  c.kit.station({ id: PRINT.id, title: PRINT.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: STATIONS[PRINT.id].desc });

  // ── 한 장 찍는 동작: 시간 t(초) 에 따른 자세 ──
  const sheetY = (): number => 0.03 + sheets * SHEET.h + SHEET.h / 2 + 0.002;
  const poseJob = (j: { t: number; word: string; first: boolean }): void => {
    const t = j.t;
    // 먹 롤러: 0~0.3 시작 자리로, 0.3~1.0 훑기, 1.0~1.3 돌아오기
    const rest = new THREE.Vector3(FR_X, 0.1, -0.35);
    const a = new THREE.Vector3(FR_X - 0.3, 0.2, FR_Z);
    const b = new THREE.Vector3(FR_X + 0.3, 0.2, FR_Z);
    if (t < 0.3) roller.position.lerpVectors(rest, a, smooth(0, 0.3, t));
    else if (t < 1.0) roller.position.lerpVectors(a, b, smooth(0.3, 1.0, t));
    else roller.position.lerpVectors(b, rest, smooth(1.0, 1.3, t));
    if (t > 0.65) inkedVis = true;
    // 종이 한 장: 안 찍은 더미 맨 위 → 위로 → 판 위 → 눌림 → 찍은 더미
    const hi = 0.34;
    const y0 = 0.03 + 6 * SHEET.h + SHEET.h / 2;
    const y1 = sheetY();
    const A = new THREE.Vector3(BLANK.x, y0, BLANK.z);
    const A2 = new THREE.Vector3(BLANK.x, hi, BLANK.z);
    const B2 = new THREE.Vector3(FR_X, hi, FR_Z);
    const B1 = new THREE.Vector3(FR_X, 0.2, FR_Z);
    const C2 = new THREE.Vector3(DONE.x, hi, DONE.z);
    const C1 = new THREE.Vector3(DONE.x, y1, DONE.z);
    sheet.visible = true;
    const sp = sheet.position;
    if (t < 0.25) sp.lerpVectors(A, A2, smooth(0, 0.25, t));
    else if (t < 1.15) sp.lerpVectors(A2, B2, smooth(0.25, 1.15, t));
    else if (t < 1.4) sp.lerpVectors(B2, B1, smooth(1.15, 1.4, t));
    else if (t < 2.4) sp.copy(B1);
    else if (t < 2.65) sp.lerpVectors(B1, B2, smooth(2.4, 2.65, t));
    else if (t < 3.05) sp.lerpVectors(B2, C2, smooth(2.65, 3.05, t));
    else sp.lerpVectors(C2, C1, smooth(3.05, JOB, t));
    // 눌러서 글자가 찍힘
    const printed = t > 1.95;
    if (sheetBoard.mesh.visible !== printed || (printed && lastWord !== j.word)) {
      sheetBoard.setDraw(drawWord(printed ? j.word : ''));
      sheetBoard.mesh.visible = printed;
    }
    // 인쇄기 판: 1.55~1.9 내려가고 2.05~2.4 올라가요
    let k = 0;
    if (t > 1.55 && t < 2.05) k = smooth(1.55, 1.9, t);
    else if (t >= 2.05) k = 1 - smooth(2.05, 2.4, t);
    platen.position.y = THREE.MathUtils.lerp(PLATEN_UP, PLATEN_DN, k);
  };
  const idle = (dt: number): void => {
    platen.position.y = ease(platen.position.y, PLATEN_UP, dt, 8);
    roller.position.lerp(new THREE.Vector3(FR_X, 0.1, -0.35), 1 - Math.exp(-8 * dt));
    sheet.visible = false;
  };

  const lerpBlocks = (dt: number): void => {
    const calm = jobs.length === 0;
    const k = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < N; i++) {
      const at = slots.indexOf(i);
      const tgt = at >= 0 ? slotPos(at) : cellPos(i);
      const cur = bp[i]!;
      if (calm) {
        const d = Math.hypot(tgt[0] - cur.x, tgt[2] - cur.z);
        cur.x += (tgt[0] - cur.x) * k;
        cur.z += (tgt[2] - cur.z) * k;
        cur.y = tgt[1] + Math.min(0.14, d * 0.7);
      }
      m4.compose(cur, q0, new THREE.Vector3(1, 1, 1));
      blocks.setMatrixAt(i, m4);
      const inked = inkedVis && slots.includes(i);
      letters.set(i, cur.x, cur.y + BLK.h / 2 + 0.002, cur.z, 0.044);
      letters.cell(i, i / N, inked ? 0 : 0.5, (i + 1) / N, inked ? 0.5 : 1);
    }
    blocks.instanceMatrix.needsUpdate = true;
  };
  const piles = (): void => {
    for (let i = 0; i < 6; i++) {
      m4.compose(new THREE.Vector3(BLANK.x, 0.03 + i * SHEET.h + SHEET.h / 2 + 0.003, BLANK.z), q0, new THREE.Vector3(1, 1, 1));
      pile.setMatrixAt(i, m4);
    }
    const shown = Math.min(sheets, SHEETS_MAX);
    for (let i = 0; i < SHEETS_MAX; i++) {
      m4.compose(new THREE.Vector3(DONE.x, 0.03 + i * SHEET.h + SHEET.h / 2 + 0.003, DONE.z), q0, i < shown ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3(0, 0, 0));
      pile.setMatrixAt(6 + i, m4);
    }
    pile.instanceMatrix.needsUpdate = true;
    pileBoard.mesh.visible = shown > 0;
    pileBoard.mesh.position.set(DONE.x, 0.03 + shown * SHEET.h + 0.0045, DONE.z);
  };
  piles();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 가장 앞 일을 한 걸음 나아가게
      const j = jobs[0];
      if (j) {
        j.t += dt * j.speed;
        if (j.t >= JOB) {
          jobs.shift();
          sheets += 1;
          lastWord = j.word;
          pileBoard.setDraw(drawWord(lastWord));
          piles();
          sheet.visible = false;
          sheetBoard.mesh.visible = false;
        } else poseJob(j);
      }
      if (!jobs.length) {
        idle(dt0 * fast);
        if (!printedSet) inkedVis = false;
      }
      lerpBlocks(dt0 * fast);
      // 쉬움 안내: 놓을 칸과 꺼낼 활자 칸
      const nk = easy && ui ? needIdx() : -1;
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      glowMat.opacity = 0.35 + 0.4 * pulse;
      if (nk >= 0) {
        const sp = slotPos(slots.length);
        glow.set(0, sp[0], 0.075, sp[2], 0.055);
        const cp = cellPos(nk);
        glow.set(1, cp[0], 0.205, cp[2], 0.06);
      } else {
        glow.hide(0);
        glow.hide(1);
      }
    },
    dispose() {
      setHook('__cgB', null);
    }
  };
}
