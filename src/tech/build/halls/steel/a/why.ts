// steel-cement-why 「로마의 화산재에서 포틀랜드 시멘트까지」 — 네모 받침 위 「시멘트의 이야기 띠」:
//   낮은 띠 위에 세 때의 재료(로마: 화산재 · 석회 / 1824: 석회암 · 점토 · 포틀랜드섬 돌 그림 / 1840년대: 가루 시멘트)와 뒤쪽에 선 시대 띠 그림판.
// 체험: 카드(로마 사람들 · 조지프 애스프딘 · 윌리엄 애스프딘)를 골라 시대 띠 칸(로마 → 1824 → 1840년대)에 놓는다.
//   쉬움은 카드에 때가 함께, 보통은 이름만(섞임). 틀린 칸이면 그 카드의 까닭 글. 세 카드를 맞추면 성공 글(B2-117).
//   「누가 만들었을까요?」에서 한 사람만 고르면 실패 글(B2-113·B2-116·B2-117). 「떼어 보기」는 가루 시멘트 한 줌 → 석회암과 점토(B2-115).
// 그리기 호출: 시대 띠 그림판 1 + 가루 더미 1 + 떼어 낸 석회암 · 점토 2. 나머지는 정적 묶음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, el, infoInto, light, plinthFor, slotView, canvasTex, rng, ease, A_COLOR } from '../common';
import { A_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { frameOf, backCover, pileG, boxG, mergeGeos, Lab } from './kit';

const D = A_EXP.why;
const T = STATIONS['steel-cement-why'];
const L = T.labels!;
/** 세 때의 가운데(로컬 x) */
const ERA_X = [-0.78, 0, 0.78];
const BW = 2.3;
const BH = 0.5;
const BY = 0.66;
const BZ = -0.6;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const f = frameOf(c, s, top);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);

  // ── 움직이지 않는 것: 이야기 띠 · 세 때의 재료 ──
  const ashM = c.P.get('steel:aAsh', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x4b4743 : 0x3a3734, roughness: 0.95 }));
  f.S(boxG(2.36, 0.04, 0.5, 0, 0.02, 0), M.concreteDark, 0, 0, 0.02);
  // 때 사이 화살표(띠 위 작은 쐐기)
  for (const ax of [-0.39, 0.39]) {
    const k = new THREE.ConeGeometry(0.045, 0.12, 3);
    k.rotateZ(-Math.PI / 2);
    k.translate(0, 0.06, 0);
    f.S(k, M.safety, ax, 0.0, 0.18);
  }
  // 로마: 화산재 · 석회
  f.S(pileG(0.17, 0.16, 0, 0, 14), ashM, ERA_X[0]! - 0.17, 0.04, -0.02);
  f.S(pileG(0.15, 0.14, 0, 0, 14), M.concreteLight, ERA_X[0]! + 0.17, 0.04, 0.0);
  // 1824: 석회암 덩이 · 점토 덩이 · 포틀랜드섬 돌 그림
  const r0 = rng(31);
  const stoneG: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.DodecahedronGeometry(0.06 + r0() * 0.02, 0);
    g.translate((r0() - 0.5) * 0.12, 0.06 + (i === 2 ? 0.07 : 0), (r0() - 0.5) * 0.1);
    stoneG.push(g);
  }
  f.S(mergeGeos(stoneG), M.concreteLight, ERA_X[1]! - 0.2, 0.04, 0.0);
  const clay = new THREE.SphereGeometry(0.085, 14, 10);
  clay.scale(1.2, 0.7, 1);
  clay.translate(0, 0.06, 0);
  f.S(clay, M.brick, ERA_X[1]! + 0.04, 0.04, 0.04);
  const picM = new THREE.MeshBasicMaterial({
    map: canvasTex(256, 192, (g) => {
      g.fillStyle = '#dcd6c4';
      g.fillRect(0, 0, 256, 192);
      const r = rng(5);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(${170 + k * 6},${164 + k * 6},${148 + k * 5},0.9)`;
        g.fillRect(0, k * 32 + r() * 6, 256, 14 + r() * 8);
      }
      for (let k = 0; k < 120; k++) {
        g.fillStyle = 'rgba(120,112,96,0.35)';
        g.fillRect(r() * 256, r() * 192, 2, 2);
      }
      g.strokeStyle = '#6b5a3a';
      g.lineWidth = 10;
      g.strokeRect(5, 5, 246, 182);
    }),
    toneMapped: false
  });
  picM.color.setScalar(c.bright ? 0.95 : 0.8);
  const pic = new THREE.PlaneGeometry(0.26, 0.195);
  pic.translate(0, 0.14, 0.002);
  f.S(pic, picM, ERA_X[1]! + 0.26, 0.04, -0.12);
  f.S(boxG(0.28, 0.215, 0.015, 0, 0.14, -0.012), M.frame, ERA_X[1]! + 0.26, 0.04, -0.12);
  // 1840년대: 가루 받침 접시
  f.S(new THREE.CylinderGeometry(0.2, 0.21, 0.02, 24).translate(0, 0.01, 0), M.steelDark, ERA_X[2]!, 0.04, 0.0);

  // ── 움직이는 것: 가루 시멘트 한 줌(떼어 보기에서 석회암 · 점토로) ──
  const powder = new THREE.Mesh(pileG(0.17, 0.15, 0, 0, 18), M.concrete);
  powder.position.set(ERA_X[2]!, 0.06, 0);
  f.g.add(powder);
  const lime2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), M.concreteLight);
  const clay2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8).scale(1.2, 0.75, 1), M.brick);
  for (const m of [lime2, clay2]) {
    m.position.set(ERA_X[2]!, 0.1, 0);
    m.scale.setScalar(0.001);
    f.g.add(m);
  }

  // ── 시대 띠 그림판(서 있는 판, 뒷면 덮개) ──
  let placed: (number | null)[] = [null, null, null];
  let sel: number | null = null;
  let flash = -1;
  let flashBad = false;
  const board = new Board(1024, 224, BW, BH, (g, w, h) => drawBoard(g, w, h, placed, sel, flash, flashBad), 0.9);
  board.mesh.position.set(0, BY, BZ);
  f.g.add(board.mesh);
  backCover(c, f, BW, BH, 0, BY, BZ);
  f.S(boxG(0.04, BY - BH / 2, 0.04, 0, (BY - BH / 2) / 2, 0), M.frame, -BW / 2 + 0.1, 0, BZ - 0.03);
  f.S(boxG(0.04, BY - BH / 2, 0.04, 0, (BY - BH / 2) / 2, 0), M.frame, BW / 2 - 0.1, 0, BZ - 0.03);

  // 모형 이름표
  f.label(L.ash!, ERA_X[0]! - 0.2, 0.27, 0.16);
  f.label(L.lime!, ERA_X[0]! + 0.2, 0.25, 0.25);
  f.label(L.limestone!, ERA_X[1]! - 0.22, 0.28, 0.2);
  f.label(L.clay!, ERA_X[1]! + 0.02, 0.19, 0.3);
  f.label(L.stone!, ERA_X[1]! + 0.3, 0.33, -0.04);
  f.label(L.powder!, ERA_X[2]!, 0.3, 0.2);
  light(c, f.W(0, 3.6, 1.6), f.W(0, 0.35, -0.1), { intensity: 85, angle: 0.42 });

  // ── 체험 ──
  const lab = new Lab();
  let host: HTMLElement | null = null;
  let cards: HTMLButtonElement[] = [];
  let spots: HTMLButtonElement[] = [];
  let explode = 0;
  let explodeK = 0;
  let demo = -1;
  let flashT = 0;
  const order = (): number[] => (lab.easy ? [0, 1, 2] : [2, 0, 1]);
  const cardText = (i: number): string => (lab.easy ? `${D.names[i]} · ${D.whens[i]}` : D.names[i]!);
  const paint = (): void => {
    cards.forEach((b) => {
      const i = Number(b.dataset.i);
      const done = placed.includes(i);
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', done);
      b.disabled = done;
    });
    spots.forEach((b, j) => {
      const p = placed[j];
      b.classList.toggle('good', p != null);
      b.textContent = p != null ? `${D.slots[j]} · ${D.names[p]}` : D.slots[j]!;
    });
    board.redraw();
  };
  const flashAt = (j: number, bad: boolean): void => {
    flash = j;
    flashBad = bad;
    flashT = 1.0;
  };
  const finish = (): void => {
    if (placed.every((p, j) => p === j)) lab.res?.set('ok', D.success);
  };
  const pickSpot = (j: number): void => {
    if (!lab.res) return;
    if (placed[j] != null) return;
    if (sel === null) {
      lab.res.set('info', D.pick);
      return;
    }
    if (sel === j) {
      placed[j] = j;
      sel = null;
      flashAt(j, false);
      lab.res.set('', '');
      finish();
    } else {
      const b = spots[j];
      b?.classList.add('bad');
      setTimeout(() => b?.classList.remove('bad'), 1100);
      flashAt(j, true);
      lab.res.set('bad', D.fails[sel]!);
    }
    paint();
  };
  const resetAll = (): void => {
    demo = -1;
    placed = [null, null, null];
    sel = null;
    flash = -1;
    lab.res?.set('', '');
    paint();
  };
  const buildUi = (): void => {
    const h = host;
    if (!h) return;
    h.innerHTML = '';
    h.appendChild(el('div', 'sl-sec', D.cardsTitle));
    const pick = el('div', 'sl-pick');
    h.appendChild(pick);
    cards = order().map((i) => {
      const b = el('button', '', cardText(i));
      b.type = 'button';
      b.dataset.i = String(i);
      b.dataset.k = `card${i}`;
      b.addEventListener('click', () => {
        demo = -1;
        sel = sel === i ? null : i;
        paint();
      });
      pick.appendChild(b);
      return b;
    });
    h.appendChild(el('div', 'sl-sec', `${D.slotsTitle} — ${D.slots.join(' → ')}`));
    const sp = el('div', 'sl-pick');
    h.appendChild(sp);
    spots = D.slots.map((_t, j) => {
      const b = el('button', '');
      b.type = 'button';
      b.dataset.k = `spot${j}`;
      b.addEventListener('click', () => {
        demo = -1;
        pickSpot(j);
      });
      sp.appendChild(b);
      return b;
    });
    // 누가 만들었을까요?
    h.appendChild(el('div', 'sl-sec', D.whoQ));
    const who = el('div', 'sl-why');
    D.whoPicks.forEach((t, i) => {
      const b = el('button', '', t);
      b.type = 'button';
      b.dataset.k = `who${i}`;
      b.addEventListener('click', () => {
        demo = -1;
        who.querySelectorAll('button').forEach((x) => x.classList.remove('bad', 'good'));
        if (i < 2) {
          b.classList.add('bad');
          lab.res?.set('bad', D.failOne);
        } else {
          b.classList.add('good');
          if (placed.every((p, j) => p === j)) lab.res?.set('ok', D.success);
          else lab.res?.set('info', D.whoFirst);
        }
      });
      who.appendChild(b);
    });
    h.appendChild(who);
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: slotView(s, top, 2.5, 1.25),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      lab.top(p, D, () => {
        sel = null;
        buildUi();
      });
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      host = el('div');
      p.body.appendChild(host);
      const foot = el('div');
      p.body.appendChild(foot);
      lab.bottom(
        foot,
        () => {
          resetAll();
          demo = 0;
          lab.res?.set('info', D.demo);
        },
        resetAll
      );
      resetAll();
      buildUi();
    },
    after: (_x, p) => {
      p.body.appendChild(noteEl('simple'));
      infoInto(p, T, A_COLOR);
    },
    exit: () => {
      demo = -1;
      explode = 0;
      host = null;
      cards = [];
      spots = [];
      lab.exit();
      // 가만히 둘 때는 세 카드가 놓여 있다
      placed = [0, 1, 2];
      sel = null;
      flash = -1;
      board.redraw();
    }
  });
  placed = [0, 1, 2];
  board.redraw();

  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, f.W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(T.part!, f.W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });

  return {
    update(dt) {
      explodeK = ease(explodeK, explode, dt, 8);
      const e = explodeK;
      powder.position.y = 0.06 + 0.2 * e;
      powder.scale.setScalar(Math.max(0.001, 1 - 0.65 * e));
      lime2.position.set(ERA_X[2]! - 0.16 * e, 0.1, 0.06 * e);
      clay2.position.set(ERA_X[2]! + 0.16 * e, 0.08, 0.06 * e);
      lime2.scale.setScalar(Math.max(0.001, Math.min(1, e * 1.6)));
      clay2.scale.setScalar(Math.max(0.001, Math.min(1, e * 1.6)));
      if (flashT > 0) {
        flashT -= dt;
        if (flashT <= 0) {
          flash = -1;
          board.redraw();
        }
      }
      if (demo >= 0) {
        demo += dt;
        const k = Math.floor(demo / 1.2);
        if (k < 3 && placed[k] == null && demo - k * 1.2 > 0.6) {
          placed[k] = k;
          flashAt(k, false);
          paint();
        }
        if (k >= 3) {
          demo = -1;
          lab.res?.set('ok', D.success);
        }
      }
    },
    dispose() {
      exp.exit();
    }
  };
}

/** 시대 띠 그림판: 제목 · 왼쪽에서 오른쪽으로 가는 띠 · 세 칸(때 · 놓은 카드) */
function drawBoard(g: CanvasRenderingContext2D, w: number, h: number, placed: (number | null)[], sel: number | null, flash: number, flashBad: boolean): void {
  g.fillStyle = '#f1ece0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a2622';
  g.font = `900 30px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(D.boardTitle, 22, 28);
  // 띠(화살)
  g.fillStyle = '#c9a24e';
  g.fillRect(20, 62, w - 70, 12);
  g.beginPath();
  g.moveTo(w - 50, 50);
  g.lineTo(w - 18, 68);
  g.lineTo(w - 50, 86);
  g.closePath();
  g.fill();
  const cw = (w - 60) / 3;
  for (let j = 0; j < 3; j++) {
    const x0 = 20 + j * cw + 8;
    const y0 = 92;
    const bw = cw - 16;
    const bh = h - y0 - 12;
    const p = placed[j];
    const hot = flash === j;
    g.fillStyle = hot ? (flashBad ? 'rgba(220,70,50,.25)' : 'rgba(60,160,90,.25)') : p != null ? 'rgba(201,162,78,.22)' : 'rgba(0,0,0,.05)';
    roundRect(g, x0, y0, bw, bh, 14);
    g.fill();
    g.lineWidth = hot ? 6 : 3;
    g.strokeStyle = hot ? (flashBad ? '#d94a32' : '#3a9a5a') : p != null ? '#a8843a' : '#9a948a';
    if (p == null && !hot) g.setLineDash([10, 8]);
    roundRect(g, x0, y0, bw, bh, 14);
    g.stroke();
    g.setLineDash([]);
    // 때(띠 위 동그라미)
    g.fillStyle = '#2a2622';
    g.beginPath();
    g.arc(x0 + bw / 2, 68, 12, 0, Math.PI * 2);
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#2a2622';
    g.font = `900 28px ${FONT}`;
    g.fillText(D.slots[j]!, x0 + bw / 2, y0 + 24);
    if (p != null) {
      g.font = `900 26px ${FONT}`;
      g.fillText(D.names[p]!, x0 + bw / 2, y0 + 62);
      g.font = `700 19px ${FONT}`;
      g.fillStyle = '#4a443c';
      g.fillText(D.did[p]!, x0 + bw / 2, y0 + 96, bw - 16);
    } else {
      g.font = `900 40px ${FONT}`;
      g.fillStyle = sel != null ? '#a8843a' : '#9a948a';
      g.fillText('?', x0 + bw / 2, y0 + 76);
    }
  }
}
