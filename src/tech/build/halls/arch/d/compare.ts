// arch-compare 「그때 → 지금(견줌)」 벽 — 같은 폭을 돌 보(그때)에서 아치(지금)로 바꿔 걸치면 무엇이 달라지는지 막대와 모형으로 견준다. 순위는 매기지 않는다.
// 벽 1(막대): 「폭」(1 · 2 · 4칸)을 고르고 「그때 → 지금」을 누르면 아치가 자라고 막대가 바뀐다 — 보는 아래가 당겨지고(푸른 벌어지는 화살표, 폭이 2배면 약 4배·체험용 숫자, 4칸에서 금),
//          아치는 붉은 누르는 힘이 돌을 따라 받침으로 가고 받침에 옆으로 미는 힘이 나타난다(B1-067~070, B1-106, B1-107, B1-122).
//          「무엇이 달라졌을까요?」 고르기 — 틀린 보기마다 까닭이 뜬다.
// 벽 2(쓰임이 다름)는 창의 글 목록으로, 벽 3(힘의 줄기)은 판 아래 띠로 보인다(마지막 칸은 다음 관 글 그대로).
// 평소 모형은 재질별로 합쳐 그리고, 체험 중에는 보(그때)와 아치(지금)를 나눠 아치가 자라게 한다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT, css } from '../../../../../musk/kit/text';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, Board, el, resultLine, levelRow, infoInto, light, plinthFor, wedgeGeo, forceLegend, disposeTree, addStatic, ease, rng, pushPair2d, D_COLOR, PUSH, PULL_TEXT } from '../common';
import { COMPARE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type PartDef, assemble, mergeAll, boxG, resetBtn, demoBtn, kBtn, exposeState, viewOf, tagSeg } from './util';

const D = COMPARE;
const UNIT = 0.2;
const SPANS = [1, 2, 4];
const POST_H = 0.3;
const DEP = 0.26;
const BX = -0.62;
const AX = 0.62;
const MZ = 0.2;
const PW = 1536;
const PH = 800;
const BW = 2.3;
const BH = (BW * PH) / PW;
const BOARD_Z = -0.6;
const BOARD_Y = 1.62;
/** 모형(보·아치·화살표) 묶음의 배율 */
const MS = 1.12; // 4칸의 보·아치가 받침 밖으로 나가지 않는 데까지

/** 그때(돌 보)와 지금(아치) 모형 부품. 가운데 x 는 각각 BX · AX */
function modelDefs(c: Ctx, wi: number): { then: PartDef[]; now: PartDef[] } {
  const M = c.M;
  const span = UNIT * SPANS[wi]!;
  const then: PartDef[] = [];
  const now: PartDef[] = [];
  // 돌 보: 기둥 둘 + 보 + 짐
  then.push({ key: 'posts', mat: M.stoneDark, geo: mergeAll([boxG(0.1, POST_H, DEP, BX - span / 2 - 0.05, POST_H / 2, MZ), boxG(0.1, POST_H, DEP, BX + span / 2 + 0.05, POST_H / 2, MZ)]) });
  then.push({ key: 'beam', mat: M.stone, geo: mergeAll([boxG(span + 0.2, 0.07, DEP, BX, POST_H + 0.035, MZ)]) });
  then.push({ key: 'load', mat: M.stoneDark, geo: mergeAll([boxG(0.12, 0.08, DEP - 0.06, BX, POST_H + 0.11, MZ)]) });
  // 아치: 받침 둘 + 쐐기 꼴 돌 + 짐
  const R = Math.max(0.12, span / 2);
  const ns = SPANS[wi]! >= 4 ? 9 : SPANS[wi]! >= 2 ? 7 : 5;
  const st = Math.PI / ns;
  const stones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < ns; i++) {
    const a0 = Math.PI - (i + 1) * st;
    const g = wedgeGeo(R, R + 0.09, a0, a0 + st, DEP, 0.012, 3);
    g.translate(AX, POST_H, MZ);
    stones.push(g);
  }
  now.push({ key: 'stones', mat: M.stoneLight, geo: mergeAll(stones) });
  now.push({ key: 'abuts', mat: M.stoneDark, geo: mergeAll([boxG(0.14, POST_H, DEP, AX - R - 0.05, POST_H / 2, MZ), boxG(0.14, POST_H, DEP, AX + R + 0.05, POST_H / 2, MZ)]) });
  now.push({ key: 'aload', mat: M.stoneDark, geo: mergeAll([boxG(0.12, 0.08, DEP - 0.06, AX, POST_H + R + 0.13, MZ)]) });
  return { then, now };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];

  // 판 둘레 틀(정적)
  const frameMat = M.woodDark;
  const fr = (w: number, h: number, d: number, lx: number, ly: number, lz: number): void => {
    const p = W(lx, ly, lz);
    addStatic(c, new THREE.BoxGeometry(w, h, d), frameMat, p[0], p[1], p[2], 0, s.yaw, 0);
  };
  fr(BW + 0.12, 0.06, 0.07, 0, BOARD_Y + BH / 2 + 0.03, BOARD_Z - 0.02);
  fr(BW + 0.12, 0.06, 0.07, 0, BOARD_Y - BH / 2 - 0.03, BOARD_Z - 0.02);
  fr(0.06, BH, 0.07, -BW / 2 - 0.03, BOARD_Y, BOARD_Z - 0.02);
  fr(0.06, BH, 0.07, BW / 2 + 0.03, BOARD_Y, BOARD_Z - 0.02);
  {
    // 판 뒷면은 밝은 나무(통로 맞은편에서 보면 검은 판처럼 보이지 않게)
    const p = W(0, BOARD_Y, BOARD_Z - 0.04);
    addStatic(c, new THREE.BoxGeometry(BW, BH, 0.03), M.wood, p[0], p[1], p[2], 0, s.yaw, 0);
  }
  fr(0.08, BOARD_Y - BH / 2, 0.08, -BW / 2 + 0.2, (BOARD_Y - BH / 2) / 2, BOARD_Z - 0.04);
  fr(0.08, BOARD_Y - BH / 2, 0.08, BW / 2 - 0.2, (BOARD_Y - BH / 2) / 2, BOARD_Z - 0.04);

  // ── 상태 ──
  let active = false;
  let easy = true;
  let wi = 1;
  let target = 1; // 지금(아치)이 보이는 정도의 목표 0/1
  let stage = 1; // 0 → 1 로 자란다
  let answered = false;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let nextAt = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let askBox: HTMLElement | null = null;
  let widthSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let goBtn: HTMLButtonElement | null = null;
  let ansBtns: HTMLButtonElement[] = [];

  // ── 판(그림) ──
  const draw = (gx: CanvasRenderingContext2D, w: number, h: number): void => {
    gx.fillStyle = '#1b1713';
    gx.fillRect(0, 0, w, h);
    gx.strokeStyle = css(D_COLOR);
    gx.lineWidth = 6;
    gx.strokeRect(10, 10, w - 20, h - 20);
    const half = w / 2;
    gx.textBaseline = 'middle';
    gx.textAlign = 'left';
    const E = D.exp;
    // 제목 줄
    gx.font = `800 54px ${FONT}`;
    gx.fillStyle = '#f6f1e8';
    gx.fillText(E.then, 52, 70);
    gx.globalAlpha = 0.28 + 0.72 * stage;
    gx.fillText(E.now, half + 52, 70);
    gx.globalAlpha = 1;
    gx.fillStyle = css(D_COLOR);
    gx.textAlign = 'center';
    gx.fillText('→', half, 70);
    gx.textAlign = 'left';
    gx.fillStyle = 'rgba(255,255,255,0.18)';
    gx.fillRect(half - 2, 120, 4, 400);
    const maxW = half - 140;
    const bar = (x0: number, y: number, frac: number, color: string, label: string, note: string, a = 1): void => {
      gx.globalAlpha = a;
      gx.font = `800 42px ${FONT}`;
      gx.fillStyle = color;
      gx.fillText(label, x0, y);
      gx.fillStyle = 'rgba(255,255,255,0.12)';
      gx.beginPath();
      gx.roundRect(x0, y + 28, maxW, 40, 20);
      gx.fill();
      gx.fillStyle = color;
      gx.beginPath();
      gx.roundRect(x0, y + 28, Math.max(10, maxW * frac), 40, 20);
      gx.fill();
      gx.font = `700 36px ${FONT}`;
      gx.fillStyle = '#f6f1e8';
      gx.fillText(note, x0, y + 104);
      gx.globalAlpha = 1;
    };
    const mult = SPANS[wi]! * SPANS[wi]!;
    // 그때: 돌 보
    bar(52, 170, mult / 16, css(PULL_TEXT), E.rowPull, fill(E.beamPull, { 배: mult }));
    bar(52, 340, 0.55, css(PUSH), E.rowPush, '');
    // 지금: 아치(자란 만큼)
    bar(half + 52, 170, 0.03 * stage + 0.001, css(PULL_TEXT), E.rowPull, E.archPull, 0.25 + 0.75 * stage);
    bar(half + 52, 340, 0.55 * stage, css(PUSH), E.rowPush, '', 0.25 + 0.75 * stage);
    if (stage > 0.5) {
      gx.globalAlpha = (stage - 0.5) * 2;
      pushPair2d(gx, half + 90, 478, 18, 46, css(PUSH), 8);
      gx.font = `700 34px ${FONT}`;
      gx.fillStyle = '#f6f1e8';
      gx.textAlign = 'left';
      gx.fillText(E.thrustNote, half + 190, 478);
      gx.globalAlpha = 1;
    }
    if (easy && wi > 0) {
      gx.font = `700 34px ${FONT}`;
      gx.fillStyle = '#ffd98a';
      gx.fillText(E.barWhy, 52, 478);
    }
    // 힘의 줄기(벽 3): 칸 넷
    const chips = D.wall3;
    const gap = 26;
    const cw = (w - 104 - gap * 3) / 4;
    gx.font = `800 34px ${FONT}`;
    gx.fillStyle = 'rgba(255,255,255,0.55)';
    gx.textAlign = 'left';
    gx.fillText(E.wall3Head, 52, 560);
    chips.forEach((t, i) => {
      const cx0 = 52 + i * (cw + gap);
      const lit = stage >= i / 3 - 0.001 && (i > 0 ? stage > 0 : true);
      gx.globalAlpha = lit ? 1 : 0.3;
      gx.fillStyle = i === 3 ? 'rgba(94,140,70,0.9)' : 'rgba(63,154,126,0.85)';
      gx.beginPath();
      gx.roundRect(cx0, 590, cw, 170, 22);
      gx.fill();
      gx.fillStyle = '#fff';
      gx.font = `800 36px ${FONT}`;
      gx.textAlign = 'center';
      const words = t.split(' ');
      const lines: string[] = [];
      let cur = '';
      for (const wd of words) {
        const tr = cur ? `${cur} ${wd}` : wd;
        if (gx.measureText(tr).width > cw - 30 && cur) {
          lines.push(cur);
          cur = wd;
        } else cur = tr;
      }
      lines.push(cur);
      lines.forEach((ln, k) => gx.fillText(ln, cx0 + cw / 2, 590 + 85 + (k - (lines.length - 1) / 2) * 46));
      gx.globalAlpha = 1;
      if (i < 3) {
        gx.fillStyle = css(D_COLOR);
        gx.font = `800 44px ${FONT}`;
        gx.fillText('→', cx0 + cw + gap / 2, 675);
      }
    });
    gx.textAlign = 'left';
  };
  const board = new Board(PW, PH, BW, BH, draw, 1);
  board.mesh.position.set(0, BOARD_Y, BOARD_Z);
  g.add(board.mesh);

  // ── 모형 ── (받침에 견주어 작아 보이지 않게 모형 묶음을 MS 배로 키운다. 판·이름표는 그대로)
  const mg = new THREE.Group();
  mg.scale.setScalar(MS);
  g.add(mg);
  let thenG = new THREE.Group();
  let nowG = new THREE.Group();
  let crack: THREE.Mesh | null = null;
  const arrows = new THREE.Group();
  mg.add(arrows);
  const pushA = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  const pullA = [new Arrow3(M.pull, 0.012), new Arrow3(M.pull, 0.012)];
  const archA = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  for (const a of [...pushA, ...pullA, ...archA]) arrows.add(a.group);
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x1b120b });
  const rebuild = (): void => {
    disposeTree(thenG);
    disposeTree(nowG);
    if (crack) {
      crack.geometry.dispose();
      crack.removeFromParent();
      crack = null;
    }
    const d = modelDefs(c, wi);
    if (active) {
      thenG = assemble(d.then, true).group;
      nowG = assemble(d.now, true).group;
    } else {
      thenG = assemble([...d.then, ...d.now], false).group;
      nowG = new THREE.Group();
    }
    mg.add(thenG, nowG);
    nowG.position.set(AX, 0, MZ);
    for (const m of nowG.children) m.position.set(-AX, 0, -MZ);
    // 금(4칸의 보 아래 가운데)
    const cr = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.05), crackMat);
    cr.position.set(BX, POST_H + 0.02, MZ + DEP / 2 + 0.003);
    cr.visible = false;
    mg.add(cr);
    crack = cr;
    // 화살표 자리
    const span = UNIT * SPANS[wi]!;
    const zf = MZ + DEP / 2 + 0.06;
    for (const [k, sx] of ([[0, -1], [1, 1]] as const)) {
      pushA[k]!.set(new THREE.Vector3(BX + sx * Math.max(0.2, span * 0.45), POST_H + 0.17, zf), new THREE.Vector3(BX + sx * 0.03, POST_H + 0.17, zf));
      pullA[k]!.set(new THREE.Vector3(BX + sx * 0.03, POST_H - 0.04, zf), new THREE.Vector3(BX + sx * Math.max(0.2, span * 0.45), POST_H - 0.04, zf));
    }
    const R = Math.max(0.12, span / 2);
    archA[0]!.set(new THREE.Vector3(AX, POST_H + R + 0.3, zf), new THREE.Vector3(AX, POST_H + R + 0.13, zf));
    archA[1]!.set(new THREE.Vector3(AX - R - 0.03, 0.14, zf), new THREE.Vector3(AX - R - 0.2, 0.14, zf));
    archA[2]!.set(new THREE.Vector3(AX + R + 0.03, 0.14, zf), new THREE.Vector3(AX + R + 0.2, 0.14, zf));
    applyStage();
  };
  const applyStage = (): void => {
    const k = Math.max(0.001, stage);
    nowG.scale.setScalar(k);
    nowG.visible = stage > 0.01;
    if (crack) crack.visible = active && wi === 2;
    const arrowsOn = active;
    arrows.visible = arrowsOn;
    for (const a of pushA) a.visible = arrowsOn;
    for (const a of pullA) a.visible = arrowsOn;
    for (const a of archA) a.visible = arrowsOn && stage > 0.9;
  };
  rebuild();
  light(c, W(0, 3.6, 1.8), W(0, 0.6, 0), { intensity: 180, angle: 0.5 });

  const setRes = (kind: 'ok' | 'bad' | 'info' | '', text: string): void => res?.set(kind, text);
  const paint = (): void => {
    if (goBtn) goBtn.textContent = target ? D.exp.again : D.exp.go;
    if (goBtn) goBtn.classList.toggle('ar-blink', easy && !target);
    if (askBox) askBox.style.display = target && stage > 0.95 && !answered ? '' : 'none';
    board.redraw();
  };
  const setWidth = (i: number): void => {
    wi = i;
    widthSeg?.set(i);
    answered = false;
    rebuild();
    setRes('', '');
    paint();
  };
  const go = (): void => {
    target = target ? 0 : 1;
    answered = false;
    if (target) setRes('info', D.exp.ask);
    else setRes('', '');
    paint();
  };
  const answer = (i: number): void => {
    if (!target || stage < 0.95) return;
    ansBtns.forEach((b, k) => b.classList.toggle('bad', k === i && i !== 0));
    if (i === 0) {
      answered = true;
      setRes('ok', D.exp.success);
      paint();
    } else setRes('bad', D.exp.asks[i]!.why);
  };
  const reset = (): void => {
    demo = false;
    target = 0;
    stage = 0;
    answered = false;
    wi = 0;
    widthSeg?.set(0);
    ansBtns.forEach((b) => b.classList.remove('bad'));
    rebuild();
    setRes('', '');
    paint();
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: viewOf(s, top, 3.8, 1.9, 1.0, 0),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      wi = 0;
      target = 0;
      stage = 0;
      answered = false;
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        paint();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.width));
      widthSeg = p.choices(D.exp.widths, (i) => {
        demo = false;
        setWidth(i);
      });
      tagSeg(widthSeg.el, 'w');
      p.body.appendChild(forceLegend(true));
      goBtn = kBtn('go', D.exp.go, () => {
        demo = false;
        go();
      }, 'mk-btn mk-btn-primary');
      const r1 = el('div', 'ar-row');
      r1.appendChild(goBtn);
      p.body.appendChild(r1);
      askBox = el('div', 'ar-why');
      askBox.appendChild(el('p', '', D.exp.ask));
      const order = [0, 1, 2];
      const rr = rng(5);
      for (let i = 2; i > 0; i--) {
        const j = Math.floor(rr() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      ansBtns = [];
      for (const i of order) {
        const b = kBtn(`ans${i}`, D.exp.asks[i]!.t, () => {
          demo = false;
          answer(i);
        });
        ansBtns[i] = b;
        askBox.appendChild(b);
      }
      p.body.appendChild(askBox);
      res = resultLine(p.body);
      const r2 = el('div', 'ar-row');
      r2.append(
        demoBtn(() => {
          reset();
          demo = true;
          demoT = 0;
          demoI = 0;
          nextAt = 0.3;
          setRes('info', D.exp.demo);
        }),
        resetBtn(p, reset)
      );
      p.body.appendChild(r2);
      rebuild();
      paint();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      // 벽 2 「쓰임이 달라요」
      p.body.appendChild(el('div', 'ar-sec', D.exp.wall2Head));
      const ul = el('div', '');
      ul.style.cssText = 'display:flex;flex-direction:column;gap:5px;font-size:13px;line-height:1.45;margin:2px 0 8px';
      for (const w2 of D.wall2) {
        const row = el('div', '');
        row.append(el('b', '', `${w2.t} — `), el('span', '', w2.u));
        ul.appendChild(row);
      }
      p.body.appendChild(ul);
      infoInto(p, STATIONS[D.id], D_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      res = null;
      askBox = null;
      goBtn = null;
      ansBtns = [];
      widthSeg = null;
      wi = 1;
      target = 1;
      stage = 1;
      answered = false;
      rebuild();
      board.redraw();
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.8, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });
  tags.add(D.exp.then, W(BX * MS, 0.05, MZ * MS + 0.4), { yaw: s.yaw, color: D_COLOR });
  tags.add(D.exp.now, W(AX * MS, 0.05, MZ * MS + 0.4), { yaw: s.yaw, color: D_COLOR });
  const unexpose = exposeState('compare', () => ({ wi, target, stage: +stage.toFixed(2), answered, easy, kind: res?.kind() ?? '', demo, active }));

  const demoSeq: (() => boolean | void)[] = [() => setWidth(0), () => setWidth(1), () => setWidth(2), () => go(), () => stage > 0.97, () => answer(0)];

  return {
    update(dt) {
      if (demo) {
        demoT += dt;
        if (demoT >= nextAt) {
          const r = demoSeq[demoI]?.();
          if (r !== false) {
            demoI++;
            nextAt = demoT + 0.9;
            if (demoI >= demoSeq.length) demo = false;
          }
        }
      }
      const prev = stage;
      stage = ease(stage, target, dt, 2.6);
      if (Math.abs(stage - target) < 0.004) stage = target;
      if (stage !== prev) {
        applyStage();
        board.redraw();
        if (askBox && target && stage > 0.95 && !answered) askBox.style.display = '';
      }
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
