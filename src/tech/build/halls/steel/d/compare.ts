// steel-compare 「그때 → 지금(견줌)」 — 받침 뒤 큰 그림판 하나(Board)에 견줌 벽 다섯 칸, 받침 위에 철근이 든 콘크리트 토막.
//   1 시멘트와 콘크리트(글) · 2 누르는 힘과 당기는 힘(막대) · 4 7일과 28일(막대) · 3 벽이 받치는 집 → 뼈대가 받치는 건물(그림 둘) · 5 힘의 줄기(띠, 마지막 칸은 다음 관).
// 체험: 막대 넷(누르는 힘 · 당기는 힘 · 7일 · 28일)을 판에서 누르거나 창 단추로 눌러 길이를 읽는다. 쉬움은 누르면 숫자가 바로 보이고,
//   보통은 막대가 자란 뒤 길이로 어림해 고르면 숫자가 보인다(틀린 보기마다 까닭). 넷을 다 읽으면 성공 글. 숫자는 한 칸에 한 자료(B2-133, B2-144)만.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT, css } from '../../../../../musk/kit/text';
import { type Ctx, type Part, type TagBag, Exp, Board, el, btn, resultLine, levelRow, infoInto, light, plinthFor, photoStand, tagSheet, forceLegend, pickOn, pushPair2d, pullPair2d, arrow2d, D_COLOR, PUSH, PULL_TEXT } from '../common';
import { D_EXP, STATIONS, TEXT, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { boxG, rodG, mergeAll, viewOf, worldOf, exposeState } from '../b/util';

const D = D_EXP.compare;
const T = STATIONS['steel-compare'];
const PW = 2048;
const PH = 1152;
const BW = 2.4;
const BH = (BW * PH) / PW;
const BOARD_Y = 1.3;
const BOARD_Z = -0.56;
/** 막대 길이(그림판 픽셀) */
const MAXL = 560;
/** 막대마다 목표 비율: 누르는 힘 1 · 당기는 힘 0.125(10~15%의 가운데) · 7일 0.9 × 0.75 · 28일 0.9(얻을 세기에 대한 비율) */
const FRAC = [1, 0.125, 0.9 * 0.75, 0.9];
type Rect = [number, number, number, number];

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);

  // ── 정적: 판 뒤판 · 다리 · 받침 위 철근 콘크리트 토막 ──
  {
    const wood = mergeAll([
      boxG(BW + 0.08, BH + 0.08, 0.04, 0, BOARD_Y, BOARD_Z - 0.03),
      boxG(0.07, BOARD_Y - BH / 2, 0.07, -BW / 2 + 0.22, (BOARD_Y - BH / 2) / 2, BOARD_Z - 0.03),
      boxG(0.07, BOARD_Y - BH / 2, 0.07, BW / 2 - 0.22, (BOARD_Y - BH / 2) / 2, BOARD_Z - 0.03)
    ]);
    const conc = boxG(0.36, 0.12, 0.14, -0.55, 0.06, 0.22);
    const bars = mergeAll([-0.035, 0.035].flatMap((zz) => [rodG([-0.8, 0.028, 0.22 + zz], [-0.3, 0.028, 0.22 + zz], 0.008, 6)]));
    for (const [geo, mat] of [
      [wood, M.wood],
      [conc, M.concrete],
      [bars, M.rebar]
    ] as const) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, top, z);
      mesh.rotation.y = s.yaw;
      c.statics.add(mesh);
    }
  }

  // ── 상태 ──
  let active = false;
  let easy = true;
  // 체험 밖에서는 모두 읽은 모습(막대와 숫자가 다 보임)
  const read = [true, true, true, true];
  const shown = [true, true, true, true];
  const grow = [1, 1, 1, 1];
  let asking = -1;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let askBox: HTMLElement | null = null;
  let barBtns: HTMLButtonElement[] = [];
  const rects: Rect[] = [];

  // ── 그림판 ──
  const draw = (gx: CanvasRenderingContext2D, w: number, h: number): void => {
    gx.fillStyle = '#141c1b';
    gx.fillRect(0, 0, w, h);
    gx.strokeStyle = css(D_COLOR);
    gx.lineWidth = 8;
    gx.strokeRect(12, 12, w - 24, h - 24);
    gx.textBaseline = 'middle';
    const head = (t: string, x0: number, y0: number): void => {
      gx.textAlign = 'left';
      gx.font = `900 44px ${FONT}`;
      gx.fillStyle = '#9fd8cf';
      gx.fillText(t, x0, y0);
    };
    const sep = 'rgba(255,255,255,0.16)';
    gx.fillStyle = sep;
    gx.fillRect(655, 40, 3, 520);
    gx.fillRect(1362, 40, 3, 520);
    gx.fillRect(40, 578, w - 80, 3);
    gx.fillRect(40, 912, w - 80, 3);
    // 1 시멘트와 콘크리트
    head(D.w1.head, 44, 74);
    let yy = 150;
    for (const [term, def] of D.w1.rows) {
      gx.font = `900 40px ${FONT}`;
      gx.fillStyle = '#ffffff';
      gx.fillText(term, 44, yy);
      gx.font = `600 32px ${FONT}`;
      gx.fillStyle = '#d6e4e1';
      const lines = wrap(gx, def, 580);
      lines.forEach((ln, k) => gx.fillText(ln, 44, yy + 52 + k * 44));
      yy += 52 + lines.length * 44 + 36;
    }
    // 막대 하나(그림판 위)
    rects.length = 0;
    const bar = (i: number, x0: number, y0: number, color: string, full: number | null): void => {
      if (full !== null) {
        gx.setLineDash([14, 10]);
        gx.strokeStyle = 'rgba(255,255,255,0.55)';
        gx.lineWidth = 3;
        gx.beginPath();
        gx.roundRect(x0, y0, MAXL * full, 54, 14);
        gx.stroke();
        gx.setLineDash([]);
      } else {
        gx.fillStyle = 'rgba(255,255,255,0.08)';
        gx.beginPath();
        gx.roundRect(x0, y0, MAXL, 54, 14);
        gx.fill();
      }
      const k = grow[i]!;
      if (k > 0.002) {
        gx.fillStyle = color;
        gx.beginPath();
        gx.roundRect(x0, y0, Math.max(12, MAXL * FRAC[i]! * k), 54, 14);
        gx.fill();
      }
      if (active && !read[i]) {
        gx.font = `800 30px ${FONT}`;
        gx.fillStyle = '#ffd98a';
        gx.textAlign = 'left';
        gx.fillText('▶', x0 + 14, y0 + 28);
      }
      rects[i] = [x0 - 10, y0 - 70, MAXL + 20, 54 + 150];
    };
    const val = (i: number, t: string, x0: number, y0: number): void => {
      gx.textAlign = 'left';
      gx.font = `800 34px ${FONT}`;
      gx.fillStyle = '#ffffff';
      gx.fillText(!active || shown[i] ? t : read[i] ? D.hidden : '', x0, y0);
    };
    // 2 누르는 힘과 당기는 힘
    const X2 = 700;
    head(D.w2.head, X2, 74);
    pushPair2d(gx, X2 + 46, 150, 10, 30, css(PUSH), 7);
    gx.font = `800 36px ${FONT}`;
    gx.fillStyle = css(PUSH);
    gx.textAlign = 'left';
    gx.fillText(D.w2.push, X2 + 110, 150);
    bar(0, X2, 180, css(PUSH), null);
    val(0, D.w2.pushVal, X2, 270);
    pullPair2d(gx, X2 + 46, 330, 10, 30, css(PULL_TEXT), 7);
    gx.font = `800 36px ${FONT}`;
    gx.fillStyle = css(PULL_TEXT);
    gx.fillText(D.w2.pull, X2 + 110, 330);
    if (!active || shown[1]) {
      // 10~15% 띠
      gx.fillStyle = 'rgba(106,166,255,0.28)';
      gx.fillRect(X2 + MAXL * 0.1, 356, MAXL * 0.05, 62);
    }
    bar(1, X2, 360, css(PULL_TEXT), null);
    val(1, D.w2.pullVal, X2, 450);
    gx.font = `700 30px ${FONT}`;
    gx.fillStyle = '#d6e4e1';
    wrap(gx, D.w2.line, 620).forEach((ln, k) => gx.fillText(ln, X2, 505 + k * 40));
    // 4 7일과 28일
    const X4 = 1408;
    head(D.w4.head, X4, 74);
    gx.font = `800 36px ${FONT}`;
    gx.fillStyle = '#ffffff';
    gx.fillText(D.w4.d28, X4, 150);
    gx.font = `600 28px ${FONT}`;
    gx.fillStyle = 'rgba(255,255,255,0.7)';
    gx.textAlign = 'right';
    gx.fillText(`${D.w4.full} ┐`, X4 + MAXL, 150);
    gx.textAlign = 'left';
    bar(3, X4, 180, '#6fc2b4', 1);
    val(3, D.w4.v28, X4, 270);
    gx.font = `800 36px ${FONT}`;
    gx.fillStyle = '#ffffff';
    gx.fillText(D.w4.d7, X4, 330);
    bar(2, X4, 360, '#a8d9cf', 0.9);
    val(2, D.w4.v7, X4, 450);
    gx.font = `600 26px ${FONT}`;
    gx.fillStyle = '#d6e4e1';
    wrap(gx, D.w4.note, 600).forEach((ln, k) => gx.fillText(ln, X4, 505 + k * 36));
    // 3 벽이 받치는 집 → 뼈대가 받치는 건물
    head(D.w3.head, 44, 620);
    const GY = 860;
    // 그때: 두꺼운 벽돌 벽
    {
      const x0 = 90;
      gx.fillStyle = 'rgba(255,255,255,0.25)';
      gx.fillRect(x0 - 30, GY, 470, 6);
      gx.fillStyle = '#a8603e';
      gx.fillRect(x0, GY - 126, 60, 126);
      gx.fillRect(x0 + 300, GY - 126, 60, 126);
      gx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let r = 0; r < 6; r++)
        for (const wx of [x0, x0 + 300]) gx.fillRect(wx, GY - 126 + r * 21, 60, 2);
      gx.fillStyle = '#c9b8a0';
      gx.fillRect(x0 - 10, GY - 138, 380, 14);
      gx.beginPath();
      gx.moveTo(x0 - 30, GY - 138);
      gx.lineTo(x0 + 180, GY - 194);
      gx.lineTo(x0 + 390, GY - 138);
      gx.closePath();
      gx.fill();
      for (const wx of [x0 + 30, x0 + 330]) arrow2d(gx, wx, GY - 118, wx, GY - 20, '#ffffff', 7, 22);
      gx.font = `700 28px ${FONT}`;
      gx.fillStyle = '#ffffff';
      gx.textAlign = 'center';
      gx.fillText(D.w3.then, x0 + 180, GY + 34);
    }
    gx.font = `900 64px ${FONT}`;
    gx.fillStyle = css(D_COLOR);
    gx.textAlign = 'center';
    gx.fillText('→', 600, GY - 90);
    // 지금: 기둥과 보 뼈대 + 얇은 바깥벽
    {
      const x0 = 700;
      gx.fillStyle = 'rgba(255,255,255,0.25)';
      gx.fillRect(x0 - 30, GY, 470, 6);
      gx.fillStyle = '#9aa3ad';
      for (const cx of [x0, x0 + 190, x0 + 380]) gx.fillRect(cx - 7, GY - 186, 14, 186);
      for (const by of [GY - 186, GY - 125, GY - 64]) gx.fillRect(x0 - 7, by, 394, 12);
      gx.strokeStyle = 'rgba(160,210,240,0.8)';
      gx.lineWidth = 3;
      gx.setLineDash([8, 6]);
      gx.strokeRect(x0 - 16, GY - 192, 412, 192);
      gx.setLineDash([]);
      for (const cx of [x0, x0 + 380]) arrow2d(gx, cx, GY - 172, cx, GY - 16, '#ffffff', 6, 20);
      gx.font = `700 28px ${FONT}`;
      gx.fillStyle = 'rgba(160,210,240,0.95)';
      gx.textAlign = 'left';
      gx.fillText(D.w3.skin, x0 + 410, GY - 170);
      gx.font = `700 28px ${FONT}`;
      gx.fillStyle = '#ffffff';
      gx.textAlign = 'center';
      gx.fillText(D.w3.now, x0 + 190, GY + 34);
    }
    gx.textAlign = 'left';
    gx.font = `700 30px ${FONT}`;
    gx.fillStyle = '#d6e4e1';
    wrap(gx, D.w3.hanok, 620).forEach((ln, k) => gx.fillText(ln, 1300, 720 + k * 42));
    // 5 힘의 줄기
    head(D.w5.head, 44, 952);
    const steps = TEXT.power.steps;
    const gap = 46;
    const cw = (w - 88 - gap * 3) / 4;
    steps.forEach((t, i) => {
      const cx0 = 44 + i * (cw + gap);
      gx.fillStyle = i === 3 ? 'rgba(94,140,70,0.9)' : i === 2 ? 'rgba(63,154,142,0.95)' : 'rgba(63,154,142,0.5)';
      gx.beginPath();
      gx.roundRect(cx0, 984, cw, 98, 20);
      gx.fill();
      gx.fillStyle = '#ffffff';
      gx.font = `800 32px ${FONT}`;
      gx.textAlign = 'center';
      const lines = wrap(gx, t, cw - 30);
      lines.forEach((ln, k) => gx.fillText(ln, cx0 + cw / 2, 1033 + (k - (lines.length - 1) / 2) * 38));
      if (i >= 2) {
        gx.font = `800 24px ${FONT}`;
        gx.fillStyle = i === 2 ? '#ffd98a' : '#d9f5c8';
        gx.textAlign = 'right';
        gx.fillText(i === 2 ? TEXT.power.here : TEXT.power.next, cx0 + cw - 10, 968);
      }
      if (i < 3) {
        gx.fillStyle = css(D_COLOR);
        gx.font = `900 40px ${FONT}`;
        gx.textAlign = 'center';
        gx.fillText('→', cx0 + cw + gap / 2, 1033);
      }
    });
    gx.textAlign = 'right';
    gx.font = `700 26px ${FONT}`;
    gx.fillStyle = '#d9f5c8';
    gx.fillText(D.w5.door, w - 44, 1112);
    gx.textAlign = 'left';
  };
  const board = new Board(PW, PH, BW, BH, draw, 1);
  board.mesh.position.set(0, BOARD_Y, BOARD_Z);
  g.add(board.mesh);
  // 받침 위 토막 이름표
  g.add(
    tagSheet(
      [
        { text: D.propConcrete, pos: [-0.55, 0.19, 0.3], color: D_COLOR },
        { text: D.propRebar, pos: [-0.55, 0.035, 0.45], color: D_COLOR }
      ],
      0.04
    )
  );
  light(c, W(0, 3.8, 1.9), W(0, 1.0, -0.3), { intensity: 95, angle: 0.5 });

  // ── 체험 ──
  const left = (): number => shown.filter((v) => !v).length;
  const values = [D.w2.pushVal, D.w2.pullVal, D.w4.v7, D.w4.v28];
  const finish = (i: number): void => {
    shown[i] = true;
    asking = -1;
    if (askBox) askBox.innerHTML = '';
    const n = left();
    if (n === 0) res?.set('ok', D.success);
    else res?.set('info', `${D.read} ${D.bars[i]} — ${values[i]}. ${fill(D.left, { n })}`);
    paint();
  };
  const ask = (i: number): void => {
    const a = D.asks[i];
    if (!askBox || !a) return finish(i);
    asking = i;
    askBox.innerHTML = '';
    askBox.appendChild(el('p', '', a.q));
    // 보기 차례를 섞어 보인다(첫 보기가 맞음)
    const order = i === 2 ? [1, 0, 2] : i === 3 ? [2, 1, 0] : [1, 2, 0];
    for (const k of order) {
      const b = btn(a.opts[k]!, `ans${k}`, () => {
        demo = false;
        if (k === 0) finish(i);
        else {
          b.classList.add('bad');
          res?.set('bad', a.why[k]!);
        }
      }, '');
      askBox.appendChild(b);
    }
  };
  const pickBar = (i: number): void => {
    if (shown[i]) return;
    if (!read[i]) {
      read[i] = true;
      grow[i] = 0;
    }
    if (easy || i === 0) finish(i);
    else ask(i);
    paint();
  };
  const paint = (): void => {
    barBtns.forEach((b, i) => {
      b.classList.toggle('done', shown[i]!);
      b.classList.toggle('sel', asking === i);
    });
    board.redraw();
  };
  const reset = (): void => {
    demo = false;
    for (let i = 0; i < 4; i++) {
      read[i] = false;
      shown[i] = false;
      grow[i] = 0;
    }
    asking = -1;
    if (askBox) askBox.innerHTML = '';
    res?.set('', '');
    paint();
  };
  const demoSeq: (() => void)[] = [() => pickBar(0), () => pickBar(1), () => asking === 1 && finish(1), () => pickBar(3), () => asking === 3 && finish(3), () => pickBar(2), () => asking === 2 && finish(2)];
  let unpick: (() => void) | null = null;

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: viewOf(s, top, 1.75, 1.25, 1.2),
    orbit: [1.2, 5.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      levelRow(p, D.easy, D.normal, (e) => {
        easy = e;
        reset();
      });
      p.body.querySelectorAll<HTMLButtonElement>('.mk-exp-seg button').forEach((b) => (b.dataset.k = `lv${b.dataset.i}`));
      p.text(D.how);
      p.body.appendChild(forceLegend(true));
      const pk = el('div', 'sl-pick');
      barBtns = D.bars.map((t, i) => {
        const b = btn(t, `bar${i}`, () => {
          demo = false;
          pickBar(i);
        }, '');
        pk.appendChild(b);
        return b;
      });
      p.body.appendChild(pk);
      askBox = el('div', 'sl-why');
      p.body.appendChild(askBox);
      res = resultLine(p.body);
      const row = el('div', 'sl-row');
      row.append(
        btn(UI.demo, 'demo', () => {
          reset();
          demo = true;
          demoT = 0;
          demoI = 0;
          res?.set('info', D.demo);
        }),
        btn(UI.reset, 'reset', reset)
      );
      p.body.appendChild(row);
      reset();
      unpick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        const px = hit.uv.x * PW;
        const py = (1 - hit.uv.y) * PH;
        const i = rects.findIndex((r) => r && px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3]);
        if (i >= 0) {
          demo = false;
          pickBar(i);
        }
      });
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', D.w2.note);
      p.body.appendChild(n);
      infoInto(p, T, D_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      unpick?.();
      unpick = null;
      res = null;
      askBox = null;
      barBtns = [];
      asking = -1;
      for (let i = 0; i < 4; i++) {
        read[i] = true;
        shown[i] = true;
        grow[i] = 1;
      }
      board.redraw();
    }
  });
  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.6, verb: T.verb ?? UI.look, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });
  if (T.part) tags.add(T.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: D_COLOR });
  photoStand(c, s, top, { lx: 0.75, lz: 0.1, width: 0.45, y: 0.3 });
  const unexpose = exposeState('compare', () => ({ read: [...read], shown: [...shown], asking, easy, kind: res?.kind() ?? '', text: res?.el.textContent ?? '', active }));

  return {
    update(dt) {
      if (demo) {
        demoT += dt;
        if (demoT > demoI * 1.1 + 0.3) {
          demoSeq[demoI]?.();
          demoI++;
          if (demoI >= demoSeq.length) demo = false;
        }
      }
      let changed = false;
      for (let i = 0; i < 4; i++) {
        const to = read[i] ? 1 : 0;
        if (Math.abs(grow[i]! - to) > 0.002) {
          grow[i] = grow[i]! + (to - grow[i]!) * Math.min(1, dt * 4);
          if (Math.abs(grow[i]! - to) < 0.003) grow[i] = to;
          changed = true;
        }
      }
      if (changed) board.redraw();
    },
    dispose() {
      unpick?.();
      unexpose();
      exp.exit();
    }
  };
}
