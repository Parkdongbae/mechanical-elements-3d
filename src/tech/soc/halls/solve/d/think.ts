// solve-think 「내 문제를 같은 차례로 풀어 보기」(작업자 d/) — 받침(빈 책상) 위 비스듬히 세운 여섯 칸 판(여섯 걸음 이름 + 내가 쓴 글),
// 판 앞 여섯 개의 등(칸을 채울 때마다 초록으로 켜짐), 왼쪽 빈 메모지(내가 쓴 불편 한 줄이 적힘).
// 체험: 내 불편 한 줄 + 여섯 칸 쓰기(쉬움은 THINK.examples 가 흐린 예시 글). 문제 확인 칸을 비운 채 다른 칸을 쓰면 bad(V2-152),
//   「내 여섯 걸음 카드 만들기」에서 빈 칸이 있으면 badEmpty, 모두 채우면 ok. 채점하지 않는다.
// 창에는 생각해 보기 물음 둘(THINK.questions)과, infoInto 가 넣는 「더 해 보기」 한 줄(THINK.more — 달걀 상자)이 있다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, light, slotView, resultLine, levelRow, el, btn, setHook, Marker, D_COLOR, OK_GREEN, BAD_RED } from '../common';
import type { Slot } from '../zone';
import { THINK, STEPS6, SYMBOL, STATIONS, UI } from '../data';
import { Frame, bake, box, cyl, Sheet, Queue, hex, wrap } from '../c/kit';

const T = THINK.exp;
const BW = 1.5;
const BH = 0.8;
const TILT = 0.9;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const F = new Frame(s);
  const top = plinthFor(c, s, M.glowD);
  const BC: [number, number, number] = [0.18, top + 0.32, -0.22];
  const nrm = new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT));
  const MEMO: [number, number] = [-0.98, 0.2];
  // ── 정적: 판 뒤판·버팀, 메모지 묶음, 연필 ──
  const st = F.group();
  st.add(box(M.woodDark, [BW + 0.06, BH + 0.06, 0.02], [BC[0] - nrm.x * 0.014, BC[1] - nrm.y * 0.014, BC[2] - nrm.z * 0.014], [-TILT, 0, 0]));
  for (const x of [-0.5, 0.5]) st.add(box(M.woodDark, [0.04, 0.5, 0.04], [BC[0] + x, top + 0.25, BC[2] - 0.2]));
  st.add(box(M.woodDark, [BW, 0.03, 0.06], [BC[0], top + 0.04, BC[2] + 0.33]));
  st.add(box(M.paperB, [0.3, 0.03, 0.3], [MEMO[0], top + 0.015, MEMO[1]]));
  const pencil = cyl(M.yellow, 0.007, 0.2, [MEMO[0] + 0.2, top + 0.008, MEMO[1] - 0.02], 6);
  pencil.rotation.set(Math.PI / 2, 0, 0.4);
  st.add(pencil);
  bake(c, st);

  // ── 움직이는 것: 여섯 칸 판 · 메모지 윗장 · 등 여섯 ──
  const mov = F.group();
  c.kit.root.add(mov);
  const board = new Sheet(2048, 1092, [{ px: [0, 0, 2048, 1092], size: [BW, BH], pos: BC, tilt: TILT }]);
  const memo = new Sheet(512, 512, [{ px: [0, 0, 512, 512], size: [0.28, 0.28], pos: [MEMO[0], top + 0.032, MEMO[1]], flat: true }]);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 16), lampMat, 6);
  const LX = (i: number): number => BC[0] + (i - 2.5) * 0.24;
  const tmpM = new THREE.Matrix4();
  for (let i = 0; i < 6; i++) lamps.setMatrixAt(i, tmpM.makeTranslation(LX(i), top + 0.015, BC[2] + 0.45));
  mov.add(board.mesh, memo.mesh, lamps);
  const marker = new Marker(0.08);
  // 이름표
  tags.add(THINK.title, F.w(BC[0], top + 0.78, BC[2] - 0.32), { yaw: s.yaw, color: D_COLOR });
  tags.add(THINK.labels.cells, F.w(BC[0], top + 0.085, BC[2] + 0.72), { yaw: s.yaw, color: D_COLOR });
  tags.add(THINK.labels.memo, F.w(MEMO[0], top + 0.13, MEMO[1] - 0.05), { yaw: s.yaw, color: D_COLOR });
  light(c, F.w(0, 4.4, 2.0), F.w(0, top + 0.25, -0.1), { intensity: 130, angle: 0.42 });

  // ── 상태 ──
  let easy = true;
  let my = '';
  const cells = ['', '', '', '', '', ''];
  let badFirst = false;
  let done = false;
  const q = new Queue();
  let ui: { res: ReturnType<typeof resultLine>; myIn: HTMLInputElement; tas: HTMLTextAreaElement[] } | null = null;
  const filled = (): boolean[] => cells.map((t) => t.trim().length > 0);

  const paintBoard = (): void =>
    board.redraw((g) => {
      g.fillStyle = '#f7f2e6';
      g.fillRect(0, 0, 2048, 1092);
      g.strokeStyle = done ? hex(OK_GREEN) : hex(D_COLOR);
      g.lineWidth = done ? 22 : 12;
      g.strokeRect(8, 8, 2032, 1076);
      // 내 불편 한 줄
      g.fillStyle = '#2a2a2a';
      g.font = `800 52px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      wrap(g, my.trim() ? `「${my.trim()}」` : THINK.myPh, 44, 36, 1960, 60, 1);
      const f = filled();
      for (let i = 0; i < 6; i++) {
        const cx = 30 + (i % 3) * 666;
        const cy = 130 + Math.floor(i / 3) * 476;
        const w = 654;
        const h = 456;
        g.fillStyle = f[i] ? hex(OK_GREEN, 0.22) : '#ffffff';
        g.fillRect(cx, cy, w, h);
        const red = i === 0 && badFirst && !f[0];
        g.strokeStyle = red ? hex(BAD_RED) : f[i] ? hex(0x2f9a58) : 'rgba(120,110,100,0.6)';
        g.lineWidth = red ? 16 : 8;
        g.strokeRect(cx, cy, w, h);
        // 번호 + 걸음 이름
        g.fillStyle = f[i] ? hex(0x2f9a58) : hex(D_COLOR);
        g.beginPath();
        g.arc(cx + 56, cy + 58, 36, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.font = `900 44px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(i + 1), cx + 56, cy + 60);
        g.fillStyle = '#222';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.font = `900 44px ${FONT}`;
        wrap(g, STEPS6[i]!, cx + 108, cy + 32, w - 130, 50, 2);
        g.font = `700 38px ${FONT}`;
        g.fillStyle = f[i] ? '#1e3a28' : 'rgba(90,90,90,0.55)';
        const body = f[i] ? cells[i]!.trim().replace(/\s+/g, ' ') : easy ? THINK.examples[i]! : '';
        wrap(g, body, cx + 30, cy + 150, w - 60, 48, 6);
      }
    });
  const paintMemo = (): void =>
    memo.redraw((g) => {
      g.fillStyle = '#fffbe8';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(80,120,190,0.35)';
      g.lineWidth = 3;
      for (let y = 110; y < 512; y += 56) {
        g.beginPath();
        g.moveTo(24, y);
        g.lineTo(488, y);
        g.stroke();
      }
      g.fillStyle = '#2a2a40';
      g.font = `700 40px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'bottom';
      if (my.trim()) wrap(g, my.trim(), 30, 104, 452, 56, 7);
    });
  const paintLamps = (): void => {
    const f = filled();
    const col = new THREE.Color();
    for (let i = 0; i < 6; i++) {
      if (f[i]) col.setHex(OK_GREEN);
      else if (i === 0 && badFirst) col.setHex(BAD_RED);
      else col.setHex(0x5a5560);
      lamps.setColorAt(i, col);
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };
  const paintAll = (): void => {
    paintBoard();
    paintMemo();
    paintLamps();
  };
  const check = (): void => {
    const f = filled();
    if (!f[0] && f.slice(1).some(Boolean)) {
      badFirst = true;
      done = false;
      marker.at(mov, [LX(0), top + 0.09, BC[2] + 0.45], 0);
      ui?.res.set('bad', T.bad);
    } else {
      badFirst = false;
      marker.hide();
      if (ui && ui.res.kind() === 'bad') ui.res.set('', '');
      if (done && f.some((v) => !v)) {
        done = false;
        ui?.res.set('', '');
      }
    }
    paintAll();
  };
  const finish = (): void => {
    const f = filled();
    if (!f[0]) {
      badFirst = true;
      marker.at(mov, [LX(0), top + 0.09, BC[2] + 0.45], 0);
      ui?.res.set('bad', T.bad);
      paintAll();
      return;
    }
    if (f.some((v) => !v)) {
      done = false;
      ui?.res.set('bad', T.badEmpty);
      paintAll();
      return;
    }
    done = true;
    marker.hide();
    ui?.res.set('ok', T.ok);
    paintAll();
  };
  const setCell = (i: number, v: string): void => {
    cells[i] = v;
    if (ui && ui.tas[i]!.value !== v) ui.tas[i]!.value = v;
    check();
  };
  const reset = (): void => {
    q.clear();
    my = '';
    cells.fill('');
    badFirst = false;
    done = false;
    marker.hide();
    if (ui) {
      ui.myIn.value = '';
      ui.tas.forEach((t) => (t.value = ''));
      ui.res.set('', '');
    }
    paintAll();
  };
  const demo = (): void => {
    reset();
    THINK.examples.forEach((ex, i) => q.add(0.7, () => setCell(i, ex)));
    q.add(0.8, finish);
  };

  const exp = new Exp({
    title: THINK.title,
    line: THINK.line,
    desc: THINK.desc,
    view: slotView(s, top, 2.7, 1.5),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p: ExpPanel) => {
      const place = (): void => ui?.tas.forEach((t, i) => (t.placeholder = easy ? THINK.examples[i]! : ''));
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        place();
        paintBoard();
      });
      p.text(T.head);
      const myIn = el('input', 'sv-in');
      myIn.type = 'text';
      myIn.placeholder = THINK.myPh;
      myIn.addEventListener('input', () => {
        my = myIn.value;
        paintBoard();
        paintMemo();
      });
      p.body.appendChild(myIn);
      const tas = STEPS6.map((name, i) => {
        p.body.appendChild(el('div', 'sv-sec', `${i + 1} ${name}`));
        const ta = el('textarea', 'sv-in');
        ta.rows = 2;
        ta.addEventListener('input', () => setCell(i, ta.value));
        p.body.appendChild(ta);
        return ta;
      });
      const r1 = el('div', 'sv-row');
      p.body.appendChild(r1);
      btn(r1, T.done, finish, true);
      const res = resultLine(p.body);
      const tip = el('div', 'sv-tip');
      for (const qq of THINK.questions) tip.appendChild(el('p', '', qq));
      p.body.appendChild(tip);
      const r3 = el('div', 'sv-row');
      p.body.appendChild(r3);
      btn(r3, UI.demo, demo);
      btn(r3, UI.reset, reset);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(SYMBOL), ' ', T.note);
      p.body.appendChild(n);
      ui = { res, myIn, tas };
      place();
      reset();
      setHook('__svD', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[THINK.id], D_COLOR),
    exit: () => {
      q.clear();
      ui = null;
      paintAll();
      setHook('__svD', null);
    }
  });
  const hook = {
    state: () => ({ id: THINK.id, easy, my, filled: filled(), badFirst, done, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    fillAll: () => THINK.examples.forEach((ex, i) => setCell(i, ex)),
    cell: (v: string) => {
      const [i, ...rest] = String(v).split(',');
      setCell(Number(i), rest.join(','));
    },
    finish: () => finish()
  };
  c.kit.station({ id: THINK.id, title: THINK.title, pos: [s.pos[0] + F.fx * 1.3, s.pos[1] + F.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc: THINK.desc });
  paintAll();

  return {
    update(dt, t) {
      q.update(dt);
      marker.update(t);
    },
    dispose() {
      setHook('__svD', null);
      board.dispose();
      memo.dispose();
      lampMat.dispose();
    }
  };
}
