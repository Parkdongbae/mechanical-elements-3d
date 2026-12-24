// signal-type-press ★ 활자 짜고 먹 바르고 찍기: 활자 상자에서 글자를 골라 판에 거꾸로(오른쪽 칸부터) 짜고 → 판을 고정하고 → 먹을 바르고 →
// 한지를 올려 문질러 찍고 → 떼어 보면 글자가 바로 읽혀요. 순서를 틀리거나(먹을 안 바름) 바로 새긴 활자를 놓으면 까닭이 보여요.
// 같은 판으로 여러 장 찍는 것과 손으로 베껴 쓰는 것은 체험용 눈금으로 견줘요. 활자와 판의 크기는 실제와 달라요.
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, B_COLOR, Demo, addNote, addStation, creamBack, hangPhoto, holdButton, inkCss, levelChoice, light, pickOn, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { testHook } from '../fire/play';
import { PExp, statusTop, type Part, box, btnRow, cyl, easelAt, loc, mergePieces, mesh, panelView, stand } from './util';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';

const S = TEXT.typePress;
const T = TX.press;
const SLOT = SLOTS['signal-type-press']!;
/** 활자 여덟(글자 × 거꾸로 새김 m / 바로 새김 n). 번호 = 아틀라스 칸 */
const DEFS: { ch: string; m: boolean }[] = [
  { ch: '소', m: true },
  { ch: '식', m: true },
  { ch: '활', m: true },
  { ch: '자', m: true },
  { ch: '소', m: false },
  { ch: '식', m: false },
  { ch: '활', m: false },
  { ch: '자', m: false }
];
/** 상자 안 자리(4×2)에 놓이는 활자 번호 — 보통에서는 섞어 놓는다 */
const BOX_EASY = [0, 1, 2, 3];
const BOX_NORMAL = [5, 0, 7, 4, 6, 1, 3, 2];
const CELL = 96;
const FONT_PX = `800 70px ${FONT}`;

type Ink = 'good' | 'plain' | null;
type Stage = 'build' | 'fixed' | 'inked' | 'paperOn' | 'peeled';

function atlasCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CELL * 8;
  cv.height = CELL * 4;
  const g = cv.getContext('2d')!;
  // 아래 줄 첫 칸 = 쇠 옆면
  g.fillStyle = '#9ea1a8';
  g.fillRect(0, CELL * 3, CELL, CELL);
  DEFS.forEach((d, i) => {
    for (let row = 0; row < 3; row++) {
      const x = i * CELL;
      const y = row * CELL;
      g.fillStyle = '#aeb2b9';
      g.fillRect(x, y, CELL, CELL);
      g.strokeStyle = '#7d8189';
      g.lineWidth = 4;
      g.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      g.save();
      g.translate(x + CELL / 2, y + CELL / 2 + 4);
      if (d.m) g.scale(-1, 1);
      g.font = FONT_PX;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (row === 0) {
        g.fillStyle = '#2d3036';
        g.fillText(d.ch, 0, 0);
      } else if (row === 1) {
        g.fillStyle = '#0c0b0a';
        g.fillText(d.ch, 0, 0);
      } else {
        g.fillStyle = 'rgba(70,74,80,0.55)';
        g.fillText(d.ch, 0, 0);
      }
      g.restore();
      if (row === 2) {
        // 먹이 물방울처럼 맺힌 모양
        g.fillStyle = 'rgba(15,14,12,0.9)';
        for (let k = 0; k < 9; k++) {
          const a = (k * 2.4 + i) % 6.28;
          g.beginPath();
          g.arc(x + CELL / 2 + Math.cos(a) * 22, y + CELL / 2 + Math.sin(a * 1.3) * 24, 3.5, 0, 6.28);
          g.fill();
        }
      }
    }
  });
  return cv;
}

export function buildPress(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.9;
  woodPlinth(c, px, pz, 1.6, 0.75, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const metal = c.P.get('sg:typeSide', () => new THREE.MeshStandardMaterial({ color: 0x9ea1a8, roughness: 0.4, metalness: 0.8 }));
  void metal;

  // ── 정적: 활자 상자 · 판 틀 · 한지 더미 · 먹 단지 · 문지르는 도구 받침 ──
  const BOXC: [number, number] = [-0.88, 0.1];
  box(0.84, 0.05, 0.5, M.wood, BOXC[0], 0.025, BOXC[1], st);
  for (const [w, d, x, z] of [[0.84, 0.03, 0, -0.235], [0.84, 0.03, 0, 0.235], [0.03, 0.5, -0.405, 0], [0.03, 0.5, 0.405, 0], [0.02, 0.5, 0, 0], [0.02, 0.5, -0.2, 0], [0.02, 0.5, 0.2, 0], [0.84, 0.02, 0, 0]] as [number, number, number, number][])
    box(w, 0.1, d, M.woodLight, BOXC[0] + x, 0.08, BOXC[1] + z, st);
  const FX = 0.18;
  const FZ = 0.1;
  box(0.66, 0.04, 0.4, M.frame, FX, 0.02, FZ, st);
  box(0.66, 0.1, 0.03, M.iron, FX, 0.09, FZ - 0.185, st);
  box(0.66, 0.1, 0.03, M.iron, FX, 0.09, FZ + 0.185, st);
  box(0.03, 0.1, 0.34, M.iron, FX - 0.315, 0.09, FZ, st);
  box(0.03, 0.1, 0.34, M.iron, FX + 0.315, 0.09, FZ, st);
  box(0.62, 0.02, 0.34, M.frame, FX, 0.05, FZ, st);
  box(0.6, 0.02, 0.4, M.hanji, 1.12, 0.01, -0.13, st);
  box(0.6, 0.02, 0.4, M.hanji, 1.12, 0.03, -0.13, st).position.x += 0.01;
  cyl(0.1, 0.12, 0.14, M.sumi, 1.15, 0.07, 0.42, st, 14);
  cyl(0.085, 0.085, 0.02, M.ink, 1.15, 0.145, 0.42, st, 14);
  box(0.18, 0.02, 0.3, M.woodLight, 0.7, 0.01, 0.44, st);

  // ── 활자 여덟(아틀라스 하나, 면마다 칸을 달리) ──
  const atlas = new THREE.CanvasTexture(atlasCanvas());
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  const typeMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.55, metalness: 0.1, color: 0x8f8f93 });
  const PW = 0.15;
  const PHh = 0.17;
  const pieces = DEFS.map((d, i) => {
    const geo = new THREE.BoxGeometry(PW, PHh, PW);
    const uv = geo.attributes.uv!;
    const setTop = (row: number): void => {
      for (let v = 8; v < 12; v++) {
        const ux = geo.userData.u0![v - 8]!;
        const uy = geo.userData.v0![v - 8]!;
        uv.setXY(v, (i + ux) / 8, 1 - (row + 1 - uy) / 4);
      }
      uv.needsUpdate = true;
    };
    geo.userData.u0 = [0, 1, 0, 1];
    geo.userData.v0 = [1, 1, 0, 0];
    for (let v = 0; v < uv.count; v++) {
      if (v >= 8 && v < 12) continue;
      uv.setXY(v, 0.5 / 8, 1 - 3.5 / 4);
    }
    setTop(0);
    const m = new THREE.Mesh(geo, typeMat);
    m.userData.piece = i;
    dyn.add(m);
    return { d, m, setTop, row: 0, target: new THREE.Vector3(), slot: -1 };
  });
  const cellPos = (k: number): THREE.Vector3 => {
    const col = k % 4;
    const row = Math.floor(k / 4);
    return new THREE.Vector3(BOXC[0] + (col - 1.5) * 0.2, 0.05 + PHh / 2 + 0.04, BOXC[1] + (row - 0.5) * 0.2);
  };
  const slotPos = (s: number): THREE.Vector3 => new THREE.Vector3(FX + (s === 0 ? -0.16 : 0.16), 0.06 + PHh / 2, FZ);
  const TOPY = 0.06 + PHh;

  // ── 움직이는 것: 쐐기(고정) · 먹 솔 · 문지르는 도구 · 한지 · 원고판 · 칸 번호판 ──
  const wedge = mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.06, 0.1, 0.3), p: [FX - 0.275, 0.09, FZ] },
      { geo: new THREE.BoxGeometry(0.06, 0.1, 0.3), p: [FX + 0.275, 0.09, FZ] }
    ]),
    M.brass,
    0,
    0,
    0,
    dyn
  );
  wedge.visible = false;
  const brush = mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.22, 0.04, 0.1), p: [0, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), p: [0.05, 0.16, 0], r: [0, 0, 0.5] }
    ]),
    M.sumi,
    0,
    0,
    0,
    dyn
  );
  // 먹 솔은 쉴 때 먹 단지 옆에 눕혀 둔다(이름표 「먹 솔」이 가리키는 자리)
  const BRUSH_REST = new THREE.Vector3(0.9, 0.03, 0.42);
  const restBrush = (): void => {
    brush.position.copy(BRUSH_REST);
    brush.rotation.y = Math.PI / 2;
    brush.visible = true;
  };
  restBrush();
  const tool = mesh(
    mergePieces([
      { geo: new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14), p: [0, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), p: [0, 0.06, 0] }
    ]),
    M.woodLight,
    0,
    0,
    0,
    dyn
  );
  tool.position.set(0.7, 0.04, 0.44);

  // 한지 판(그림판) — 찍힌 글자는 문지른 만큼 드러나요
  type Cell = { ch: string; flip: boolean; style: 'good' | 'blur' } | null;
  // through = 한지가 아직 판 위에 있을 때: 위에서는 한지 뒷면을 보므로 비친 글자는 판과 같은 꼴(거울 꼴)로 흐리게 보인다
  const paperInfo = { cells: [null, null] as Cell[], k: 0, blank: true, through: false };
  const paper = new Board(
    640,
    376,
    0.62,
    0.36,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#f1e7cf' : '#d9ccae';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,100,70,0.35)';
      g.lineWidth = 3;
      g.strokeRect(6, 6, w - 12, h - 12);
      if (paperInfo.blank) return;
      g.save();
      g.beginPath();
      g.rect(0, 0, w * paperInfo.k, h);
      g.clip();
      if (paperInfo.through) g.globalAlpha = 0.32;
      paperInfo.cells.forEach((_c, i) => {
        const cl = paperInfo.through ? paperInfo.cells[1 - i] : paperInfo.cells[i];
        if (!cl) return;
        g.save();
        g.translate(w * (0.27 + 0.46 * i), h * 0.54);
        if (paperInfo.through ? !cl.flip : cl.flip) g.scale(-1, 1);
        g.font = `800 190px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (cl.style === 'good') {
          g.fillStyle = '#15110d';
          g.fillText(cl.ch, 0, 0);
        } else {
          g.shadowColor = 'rgba(20,16,12,0.7)';
          g.shadowBlur = 16;
          g.fillStyle = 'rgba(40,32,26,0.4)';
          g.fillText(cl.ch, 0, 0);
          g.shadowBlur = 0;
          g.fillStyle = 'rgba(20,16,12,0.8)';
          for (let k = 0; k < 14; k++) {
            g.beginPath();
            g.arc(Math.sin(k * 7.3 + i) * 70, Math.cos(k * 4.1 + i * 2) * 74, 3, 0, 6.28);
            g.fill();
          }
        }
        g.restore();
      });
      g.restore();
    },
    0.5
  );
  paper.mesh.material = new THREE.MeshBasicMaterial({ map: paper.tex, toneMapped: false });
  const paperRest = { p: new THREE.Vector3(1.12, 0.055, -0.13), r: -Math.PI / 2 };
  const paperOnPose = { p: new THREE.Vector3(FX, TOPY + 0.012, FZ), r: -Math.PI / 2 };
  const paperPeel = { p: new THREE.Vector3(FX + 0.1, 0.5, FZ + 0.12), r: -0.6 };
  paper.mesh.position.copy(paperRest.p);
  paper.mesh.rotation.x = paperRest.r;
  paper.mesh.visible = false;
  let paperTarget = paperRest;
  dyn.add(paper.mesh);

  // 원고판(뒤에 세워 둠)
  const word = { i: 0 };
  const ms = new Board(
    560,
    210,
    0.9,
    0.34,
    (g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.fillStyle = inkCss(c.bright);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 40px ${FONT}`;
      g.fillText(T.manuscript, w * 0.2, h * 0.5);
      g.font = `800 120px ${FONT}`;
      g.fillText(S.words[word.i]!, w * 0.62, h * 0.52);
    },
    0.6
  );
  ms.mesh.material = new THREE.MeshBasicMaterial({ map: ms.tex, toneMapped: false });
  ms.mesh.position.set(0.1, 0.6, -0.5);
  box(0.04, 0.5, 0.04, M.wood, -0.28, 0.25, -0.52, st);
  box(0.04, 0.5, 0.04, M.wood, 0.48, 0.25, -0.52, st);
  dyn.add(ms.mesh);
  // 칸 번호판(쉬움)
  const slotBoard = new Board(
    600,
    120,
    0.64,
    0.12,
    (g, w, h) => {
      g.fillStyle = 'rgba(246,236,214,0.92)';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#7a3a22';
      g.font = `800 60px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('②  ←  ①', w / 2, h / 2 + 4);
    },
    0.8
  );
  slotBoard.mesh.rotation.x = -Math.PI / 2;
  slotBoard.mesh.position.set(FX, 0.062, FZ + 0.225);
  slotBoard.mesh.visible = false;
  dyn.add(slotBoard.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => tags.add(t, loc(px, PH, pz, yaw, x, y, z), { yaw, color: B_COLOR });
  tg(S.tags.box, BOXC[0] - 0.1, 0.3, BOXC[1] + 0.35);
  tg(S.tags.forme, FX - 0.22, 0.2, FZ + 0.36);
  tg(S.tags.brush, 1.1, 0.24, 0.64);
  tg(S.tags.ink, 1.15, 0.36, 0.55);
  tg(S.tags.hanji, 1.12, 0.22, -0.13);
  tg(S.tags.rubber, 0.7, 0.18, 0.66);
  tg(S.tags.type, BOXC[0] + 0.15, 0.62, BOXC[1] - 0.15);
  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.8), px, pz, yaw, 2.3, 0.15);
  light(c, [px + Math.sin(yaw) * 2.4, 3.9, pz + Math.cos(yaw) * 2.4], [px, PH + 0.3, pz], { intensity: 190, angle: 0.5, color: 0xffe2b8 });

  // ── 체험 상태 ──
  const stt = {
    lv: 0 as 0 | 1,
    stage: 'build' as Stage,
    sel: 1 as 0 | 1,
    ink: null as Ink,
    inked: false,
    inkAnim: -1,
    rub: 0,
    rubbing: false,
    wins: 0,
    won: false,
    lastMsgAt: 0,
    sheets: 4
  };
  const forme: number[] = [-1, -1]; // 칸 → 활자 번호
  const demo = new Demo();
  let lastWall = 0;
  const stopPick: { f: null | (() => void) } = { f: null };
  let slotBtnEls: HTMLElement[] = [];
  let ui: null | {
    status: ReturnType<typeof statusTop>;
    slotSeg: { set(i: number): void };
    pieceBtns: HTMLButtonElement[];
    rubMeter: { set(k: number, t?: string): void };
    inkSeg: { el: HTMLElement; set(i: number): void };
    inkBtn: HTMLButtonElement;
    inkNote: HTMLElement;
    sheetBars: { a: { set(k: number, t?: string): void }; b: { set(k: number, t?: string): void }; txt: HTMLElement };
  } = null;

  const boxOrder = (): number[] => (stt.lv === 0 ? BOX_EASY : BOX_NORMAL);
  const refresh = (): void => {
    const order = boxOrder();
    pieces.forEach((p, i) => {
      const k = order.indexOf(i);
      p.m.visible = k >= 0 || p.slot >= 0;
      if (p.slot >= 0) p.target.copy(slotPos(p.slot));
      else if (k >= 0) p.target.copy(cellPos(k));
    });
    slotBoard.mesh.visible = stt.lv === 0 && stt.stage === 'build';
    paintBtns();
  };
  const paintBtns = (): void => {
    if (!ui) return;
    const order = boxOrder();
    ui.pieceBtns.forEach((b, i) => {
      const k = order.indexOf(i);
      b.style.display = k >= 0 ? '' : 'none';
      b.style.order = String(k);
      const on = pieces[i]!.slot >= 0;
      b.style.opacity = on ? '0.5' : '1';
      const d = DEFS[i]!;
      const lab = b.querySelector('span')!;
      lab.textContent = stt.lv === 0 ? d.ch : `${d.m ? T.pieceMirror(d.ch) : T.pieceDirect(d.ch)}`;
      if (on) lab.textContent += ` — ${pieces[i]!.slot === 0 ? T.slotNames[0] : T.slotNames[1]}`;
    });
  };
  const setPieceInk = (): void => {
    pieces.forEach((p) => {
      p.row = p.slot >= 0 && stt.inked ? (stt.ink === 'good' ? 1 : 2) : 0;
      p.setTop(p.row);
    });
  };
  const place = (i: number): void => {
    if (!ui) return;
    if (stt.stage !== 'build') {
      ui.status.set(stt.stage === 'peeled' ? T.wipeAsk : T.fixed, 'info');
      return;
    }
    const p = pieces[i]!;
    if (p.slot >= 0) {
      forme[p.slot] = -1;
      p.slot = -1;
      refresh();
      ui.status.set(T.start, 'info');
      return;
    }
    const s = stt.sel;
    const old = forme[s]!;
    if (old >= 0) pieces[old]!.slot = -1;
    forme[s] = i;
    p.slot = s;
    sfx('blip', 0.5);
    const other = (1 - s) as 0 | 1;
    if (forme[other]! < 0) {
      stt.sel = other;
      ui.slotSeg.set(other);
    }
    refresh();
    ui.status.set(forme[0]! >= 0 && forme[1]! >= 0 ? T.fixAsk : T.start, 'info');
  };
  const fix = (): void => {
    if (!ui) return;
    if (stt.stage !== 'build') return;
    if (forme[0]! < 0 || forme[1]! < 0) {
      ui.status.set(T.needBoth, 'bad');
      return;
    }
    stt.stage = 'fixed';
    wedge.visible = true;
    slotBoard.mesh.visible = false;
    ui.status.set(T.fixed, 'info');
  };
  const doInk = (): void => {
    if (!ui) return;
    if (stt.stage === 'build') {
      ui.status.set(T.needFix, 'bad');
      return;
    }
    if (stt.stage !== 'fixed') return;
    if (!stt.ink) {
      ui.status.set(T.pickInk, 'bad');
      return;
    }
    stt.inkAnim = 0;
    brush.visible = true;
    brush.rotation.y = 0;
  };
  const paperOn = (): void => {
    if (!ui) return;
    if (stt.stage === 'build') {
      ui.status.set(T.needFix, 'bad');
      return;
    }
    if (stt.stage === 'paperOn' || stt.stage === 'peeled') return;
    if (stt.inkAnim >= 0) return;
    stt.stage = 'paperOn';
    stt.rub = 0;
    paperInfo.k = 0;
    paperInfo.blank = true;
    paperInfo.through = true;
    paper.mesh.visible = true;
    paperTarget = paperOnPose;
    computePrint();
    paper.redraw();
    ui.status.set(stt.inked ? T.paperOn : `${T.paperOn} (${T.needInk})`, 'info');
  };
  /** 판 위 글자가 한지에 어떻게 찍히는지(거울에 한 번 더 비친다) */
  const computePrint = (): void => {
    const cells: Cell[] = [null, null];
    for (let i = 0; i < 2; i++) {
      const fi = forme[1 - i]!; // 한지 왼쪽 = 판 오른쪽 칸
      if (fi < 0) continue;
      const d = DEFS[fi]!;
      cells[i] = { ch: d.ch, flip: !d.m, style: stt.ink === 'plain' ? 'blur' : 'good' };
    }
    paperInfo.cells = cells;
    paperInfo.blank = !stt.inked;
  };
  const paperText = (): string => paperInfo.cells.map((x) => (x ? x.ch : '')).join('');
  const peel = (): void => {
    if (!ui) return;
    if (stt.stage !== 'paperOn') {
      ui.status.set(T.needPaper, 'bad');
      return;
    }
    stt.rubbing = false;
    stt.stage = 'peeled';
    paperTarget = paperPeel;
    paperInfo.through = false;
    const want = S.words[word.i]!;
    const anyDirect = forme.some((f) => f >= 0 && !DEFS[f]!.m);
    if (!stt.inked) {
      paperInfo.blank = true;
      ui.status.set(T.noInkBlank, 'bad');
    } else if (stt.ink === 'plain') ui.status.set(S.badInk, 'bad');
    else if (anyDirect) ui.status.set(S.badMirror, 'bad');
    else if (paperText() !== want) ui.status.set(`${S.badOrder} ${T.orderHelp}`, 'bad');
    else if (stt.rub < 0.98) ui.status.set(S.badRub, 'bad');
    else {
      stt.won = true;
      ui.status.set(stt.wins >= 1 ? S.okAgain : S.ok, 'ok');
      stt.wins++;
    }
    paper.redraw();
  };
  const wipe = (): void => {
    if (!ui) return;
    pieces.forEach((p) => (p.slot = -1));
    forme[0] = forme[1] = -1;
    stt.stage = 'build';
    stt.inked = false;
    stt.inkAnim = -1;
    stt.rub = 0;
    stt.rubbing = false;
    wedge.visible = false;
    restBrush();
    paper.mesh.visible = false;
    paperTarget = paperRest;
    paper.mesh.position.copy(paperRest.p);
    paper.mesh.rotation.x = paperRest.r;
    if (stt.lv === 0) stt.ink = 'good';
    else {
      stt.ink = null;
      ui.inkSeg.set(-1);
    }
    stt.sel = stt.lv === 0 ? 1 : 0;
    ui.slotSeg.set(stt.sel);
    setPieceInk();
    ui.rubMeter.set(0, '');
    const won = stt.won;
    if (won) {
      word.i = (word.i + 1) % S.words.length;
      ms.redraw();
      stt.won = false;
    }
    refresh();
    ui.status.set(won ? T.cleared : T.clearedMore, 'info');
  };
  const fullReset = (): void => {
    demo.stop();
    stt.wins = 0;
    stt.won = false;
    word.i = 0;
    ms.redraw();
    wipe();
    ui?.status.set(T.start, 'info');
  };
  const levelSet = (lv: 0 | 1): void => {
    stt.lv = lv;
    if (ui) {
      pieces.forEach((p) => (p.slot = -1));
      forme[0] = forme[1] = -1;
      stt.stage = 'build';
      wedge.visible = false;
      paper.mesh.visible = false;
      paperTarget = paperRest;
      stt.inked = false;
      stt.inkAnim = -1;
      restBrush();
      setPieceInk();
      stt.ink = lv === 0 ? 'good' : null;
      ui.inkSeg.el.style.display = lv === 0 ? 'none' : '';
      ui.inkNote.style.display = lv === 0 ? '' : 'none';
      const sb = ui.slotSeg as unknown as { el?: HTMLElement };
      void sb;
      slotBtnEls.forEach((b, i) => (b.textContent = lv === 0 ? `${T.slotNames[i]} ${T.slotNum[i]}` : T.slotNames[i]!));
      ui.inkSeg.set(-1);
      stt.sel = lv === 0 ? 1 : 0;
      ui.slotSeg.set(stt.sel);
      refresh();
      ui.status.set(T.start, 'info');
    }
  };
  const findPiece = (ch: string): number => DEFS.findIndex((d) => d.ch === ch && d.m);
  const startDemo = (): void => {
    if (!ui) return;
    fullReset();
    const w = S.words[0]!;
    const a = findPiece(w[0]!);
    const b = findPiece(w[1]!);
    ui.status.set(T.demo[0]!, 'info');
    demo.start([
      { at: 0.4, run: () => (stt.sel = 1) },
      { at: 0.8, run: () => place(a) },
      { at: 1.8, run: () => place(b) },
      { at: 2.8, run: () => fix() },
      { at: 3.2, run: () => ui?.status.set(T.demo[1]!, 'info') },
      { at: 3.3, run: () => (stt.ink = 'good') },
      { at: 3.4, run: () => doInk() },
      { at: 5.4, run: () => ui?.status.set(T.demo[2]!, 'info') },
      { at: 5.6, run: () => paperOn() },
      { at: 6.8, run: () => (stt.rubbing = true) },
      { at: 9.8, run: () => ((stt.rubbing = false), peel(), ui?.status.set(T.demo[3]!, 'ok')) },
      { at: 12.6, run: () => (wipe(), ui?.status.set(T.demo[4]!, 'info')) },
      { at: 14.4, run: () => ui?.status.set(TEXT.ui.demoEnd, 'info') }
    ]);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 2.8, 1.55, 0.03, 0.1),
      viewPhone: panelView(px, PH, pz, yaw, 3.3, 1.8, 0, 0.05),
      six: S.six,
      notes: ['size', 'practice'],
      more: S.more,
      orbit: [1.6, 6],
      build(x, p) {
        const status = statusTop(p);
        status.set(T.start, 'info');
        levelChoice(p, (lv) => levelSet(lv), 0);
        subHead(p, T.stepNames[0]!);
        const slotSeg = p.choices([`${T.slotNames[0]} ②`, `${T.slotNames[1]} ①`], (i) => (stt.sel = i as 0 | 1), 1);
        slotBtnEls = Array.from(slotSeg.el.querySelectorAll('button'));
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;margin:6px 0;';
        p.body.appendChild(grid);
        const pieceBtns = DEFS.map((d, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.cssText = 'display:flex;align-items:center;gap:8px;text-align:left;padding:6px 8px;';
          const cv = document.createElement('canvas');
          cv.width = cv.height = 44;
          const g = cv.getContext('2d')!;
          g.fillStyle = '#aeb2b9';
          g.fillRect(0, 0, 44, 44);
          g.translate(22, 24);
          if (d.m) g.scale(-1, 1);
          g.fillStyle = '#25272b';
          g.font = `800 34px ${FONT}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(d.ch, 0, 0);
          const lab = document.createElement('span');
          lab.style.fontSize = '13px';
          b.append(cv, lab);
          b.addEventListener('click', () => place(i));
          grid.appendChild(b);
          return b;
        });
        btnRow(p, [{ label: T.fix, onClick: fix, primary: true }]);
        subHead(p, T.stepNames[1]!);
        const inkNote = p.text(T.easyHint, 'mk-exp-note');
        const inkSeg = p.choices([...S.inks], (i) => (stt.ink = i === 0 ? 'plain' : 'good'), -1);
        const [inkBtn] = btnRow(p, [{ label: T.ink, onClick: doInk, primary: true }]);
        subHead(p, T.stepNames[2]!);
        btnRow(p, [
          { label: T.paper, onClick: paperOn },
          { label: T.peel, onClick: peel }
        ]);
        holdButton(p, T.rub, (down) => {
          if (down && stt.stage === 'build') ui?.status.set(T.needFix, 'bad');
          else if (down && stt.stage !== 'paperOn') ui?.status.set(T.needPaper, 'bad');
          stt.rubbing = down;
        });
        const rubMeter = p.meter(T.rubTitle);
        subHead(p, T.stepNames[3]!);
        btnRow(p, [
          { label: T.clear, onClick: wipe },
          {
            label: TEXT.ui.demo,
            onClick: () => (demo.running ? (demo.stop(), fullReset()) : startDemo())
          },
          { label: TEXT.ui.reset, onClick: fullReset }
        ]);
        // 장수 견줌(체험용 눈금)
        subHead(p, T.sheets.title);
        p.text(T.sheets.line, 'mk-exp-note');
        const barA = p.meter(T.sheets.print);
        const barB = p.meter(T.sheets.hand);
        const txt = p.text('', 'mk-exp-note');
        const paintSheets = (n: number): void => {
          const a = 6 + n;
          const b = 4 * n;
          barA.set(a / 40, `${a}`);
          barB.set(b / 40, `${b}`);
          txt.innerHTML = `<p>${n >= 6 ? T.sheets.resultMore : T.sheets.resultLess}</p>`;
        };
        p.slider({ label: T.sheets.label, min: 1, max: 10, step: 1, value: stt.sheets, format: T.sheets.unit, onInput: (v) => { stt.sheets = v; paintSheets(v); } });
        paintSheets(stt.sheets);
        addNote(p, 'exp');
        ui = { status, slotSeg, pieceBtns, rubMeter, inkSeg, inkBtn: inkBtn!, inkNote, sheetBars: { a: barA, b: barB, txt } };
        inkSeg.el.style.display = 'none';
        stt.ink = 'good';
        stt.sel = 1;
        refresh();
        stopPick.f = pickOn(c, pieces.map((q) => q.m), (hit) => {
          const i = hit.object.userData.piece as number | undefined;
          if (i !== undefined) place(i);
        });
        void x;
      },
      update(dt0) {
        const nowW = performance.now();
        const real = lastWall ? Math.min(0.3, (nowW - lastWall) / 1000) : 0;
        lastWall = nowW;
        const dt = Math.max(dt0, real);
        demo.update(dt);
        const k = Math.min(1, dt * 9);
        for (const q of pieces) q.m.position.lerp(q.target, k);
        // 먹 바르기
        if (stt.inkAnim >= 0) {
          stt.inkAnim += dt / 1.4;
          const u = Math.min(1, stt.inkAnim);
          const sweep = Math.sin(u * Math.PI * 3);
          brush.position.set(FX + sweep * 0.22, TOPY + 0.05 + (u > 0.05 && u < 0.95 ? 0 : 0.2), FZ);
          if (stt.inkAnim >= 1) {
            stt.inkAnim = -1;
            restBrush();
            stt.inked = true;
            stt.stage = 'inked';
            setPieceInk();
            ui?.status.set(stt.ink === 'good' ? T.inked : T.inkedPlain, 'info');
          }
        }
        // 한지 자리
        const pp = paper.mesh;
        pp.position.lerp(paperTarget.p, Math.min(1, dt * 5));
        pp.rotation.x += (paperTarget.r - pp.rotation.x) * Math.min(1, dt * 5);
        // 문지르기
        const rubbing = stt.rubbing && stt.stage === 'paperOn';
        if (rubbing) {
          stt.rub = Math.min(1, stt.rub + dt / 2.2);
          paperInfo.k = stt.rub;
          paper.redraw();
          ui?.rubMeter.set(stt.rub, `${Math.round(stt.rub * 100)}%`);
          tool.position.set(FX + Math.sin(stt.rub * 14) * 0.2, TOPY + 0.09, FZ);
        } else if (stt.stage !== 'paperOn') {
          tool.position.lerp(new THREE.Vector3(0.7, 0.04, 0.44), Math.min(1, dt * 6));
        }
        if (stt.stage === 'peeled') paperInfo.k = Math.max(paperInfo.k, stt.rub);
      },
      exit() {
        lastWall = 0;
        demo.stop();
        stopPick.f?.();
        stopPick.f = null;
        pieces.forEach((q) => {
          q.slot = -1;
          q.m.visible = true;
        });
        forme[0] = forme[1] = -1;
        stt.stage = 'build';
        stt.inked = false;
        stt.inkAnim = -1;
        stt.rubbing = false;
        stt.rub = 0;
        stt.wins = 0;
        stt.won = false;
        word.i = 0;
        ms.redraw();
        wedge.visible = false;
        restBrush();
        paper.mesh.visible = false;
        paperTarget = paperRest;
        setPieceInk();
        ui = null;
        stt.lv = 0;
        showIdle();
      }
    },
    S.id
  );
  /** 걷는 동안: 활자 여덟이 상자에 놓여 있다 */
  const showIdle = (): void => {
    BOX_NORMAL.forEach((pi, k) => {
      const q = pieces[pi]!;
      q.target.copy(cellPos(k));
      q.m.position.copy(q.target);
      q.m.visible = true;
    });
    slotBoard.mesh.visible = false;
  };
  showIdle();
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3, verb: undefined });
  // 검증 훅: 시범과 같은 순서로 판을 짜고 먹을 바른 뒤, 문지르기를 반쯤에서 멈추고 떼어 본다(「문지르기 덜 함」 실패)
  testHook(S.id, {
    rubShort: () => {
      if (!ui) return;
      fullReset();
      const w = S.words[0]!;
      const a = findPiece(w[0]!);
      const b = findPiece(w[1]!);
      demo.start([
        { at: 0.2, run: () => (stt.sel = 1) },
        { at: 0.3, run: () => place(a) },
        { at: 0.6, run: () => place(b) },
        { at: 0.9, run: () => fix() },
        { at: 1.0, run: () => (stt.ink = 'good') },
        { at: 1.1, run: () => doInk() },
        { at: 3.2, run: () => paperOn() },
        { at: 4.4, run: () => (stt.rubbing = true) },
        { at: 5.5, run: () => ((stt.rubbing = false), peel()) }
      ]);
    }
  });
  return {
    stations: 1,
    update() {}
  };
}
