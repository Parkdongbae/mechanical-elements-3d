// sky-balloon 「몽골피에의 열기구」 — 네모 받침 위에 아노네의 열기구를 10분의 1로 줄인 모형(지름 약 1.1 m, T2-102)과 같은 비율의 사람(키 약 0.17 m).
// 사람이 타지 않은 열기구라 바구니는 그리지 않는다. 풍선은 가는 받침대 위에 떠 있고, 「천 걷어 보기」를 켜면 풍선 위쪽 천이 옅어지며
// 안의 데운 공기(주황 공)와 바깥의 찬 공기(파란 점)가 보인다. 뒤에 1783년 달력 띠 그림판이 서 있다.
// 체험: 사건 카드 네 장을 달력 띠(위 줄 열기구 · 아래 줄 수소 풍선 × 6월 ~ 11월)의 알맞은 칸에 놓고, 놓은 카드마다 승객(사람 없이 · 양·오리·수탉 · 사람 둘)을 짝짓는다.
//   실패 까닭: 9월과 11월을 바꿈(사람보다 동물이 먼저) / 수소 풍선을 열기구 줄에 / 열기구를 수소 풍선 줄에 / 그 밖의 달 / 승객 틀림(카드마다).
//   쉬움은 카드에 날짜와 풍선 종류가 보이고, 보통은 설명만. 「시범 보기」는 카드를 차례로 놓고 승객을 짝지은 뒤 성공 글로 끝난다.
// 값 표 T2-096 · T2-098 · T2-100 ~ T2-108.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Part, type TagBag, Exp, Board, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, rng, A_COLOR, HOT, COLD } from '../common';
import { BALLOON, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const B = BALLOON;
const E = B.exp;
/** 달력 띠의 달(6월 ~ 11월) */
const MONTHS = [6, 7, 8, 9, 10, 11];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  /** 받침 좌표(lx 옆, lz 앞) → 방 좌표 */
  const Wp = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];
  const fixed = new THREE.Group();
  g.add(fixed);
  // 풍선(1:10, 지름 1.1 m): 가는 받침대 위 — 둥근 몸 + 아래로 좁아지는 목 + 붉은 띠 무늬
  const BY = 1.05; // 풍선 가운데 높이(받침 윗면에서)
  const BR = 0.55;
  const envMat = new THREE.MeshStandardMaterial({ color: 0x3c6fb0, roughness: 0.75, metalness: 0, transparent: true, opacity: 1, side: THREE.DoubleSide });
  const envBand = new THREE.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.7, transparent: true, opacity: 1, side: THREE.DoubleSide });
  const bx = -0.72;
  const top0 = new THREE.Mesh(new THREE.SphereGeometry(BR, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), envMat);
  top0.position.set(bx, BY, 0);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(BR, 28, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.2), M.clothRed);
  lower.position.set(bx, BY, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(BR * 0.62, BR * 0.32, 0.36, 28, 1, true), M.clothRed);
  neck.position.set(bx, BY - BR * 0.82 - 0.1, 0);
  const band = new THREE.Mesh(new THREE.TorusGeometry(BR * 0.99, 0.018, 4, 40), envBand);
  band.rotation.x = Math.PI / 2;
  band.position.set(bx, BY - BR * 0.16, 0);
  g.add(top0, band);
  fixed.add(lower, neck);
  // 받침대(가는 기둥 + 받침 판) — 전시용
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, BY - BR - 0.2, 6), M.steelDark);
  post.position.set(bx, (BY - BR - 0.2) / 2, 0);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.02, 16), M.steelDark);
  foot.position.set(bx, 0.01, 0);
  fixed.add(post, foot);
  // 안의 데운 공기(천을 걷으면 보임)
  const hotMat = new THREE.MeshStandardMaterial({ color: HOT, emissive: HOT, emissiveIntensity: 0.6, transparent: true, opacity: 0, depthWrite: false });
  const hot = new THREE.Mesh(new THREE.SphereGeometry(BR * 0.9, 24, 14), hotMat);
  hot.position.set(bx, BY, 0);
  hot.visible = false;
  g.add(hot);
  // 바깥의 찬 공기(파란 점)
  const r = rng(9);
  const pts: number[] = [];
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const rr = BR + 0.12 + r() * 0.35;
    pts.push(bx + Math.cos(a) * rr, BY - 0.4 + r() * 0.9, Math.sin(a) * rr * 0.6);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const coldMat = new THREE.PointsMaterial({ color: COLD, size: 0.035, transparent: true, opacity: 0, depthWrite: false });
  const cold = new THREE.Points(cg, coldMat);
  cold.visible = false;
  g.add(cold);
  // 같은 비율의 사람(키 약 0.17 m) — 다리 · 몸 · 머리
  {
    const px = 0.55;
    const pz = 0.2;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.08, 10), M.blue);
    body.position.set(px, 0.1, pz);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.015), M.steelDark);
    legs.position.set(px, 0.03, pz);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), M.paper);
    head.position.set(px, 0.157, pz);
    fixed.add(body, legs, head);
  }
  // 1783년 달력 띠 그림판(뒤에 선 판)
  const placed: (number | null)[] = E.cards.map(() => null); // 카드가 놓인 칸 번호(lane * 6 + 달 자리)
  const who: (number | null)[] = E.cards.map(() => null);
  let badSlot = -1;
  const board = new Board(1600, 420, 1.6, 0.42, (q, w, h) => {
    q.fillStyle = '#1a1512';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.fillStyle = css(A_COLOR);
    q.fillRect(0, 0, 16, h);
    q.font = `900 40px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    q.fillText(E.band, 40, 20);
    const gx = 230;
    const cw = (w - gx - 40) / 6;
    const rowY = [110, 260];
    const rh = 130;
    E.lanes.forEach((ln, li) => {
      q.font = `800 30px ${FONT}`;
      q.fillStyle = li ? '#9fd0ff' : '#ffb27a';
      q.textAlign = 'left';
      q.textBaseline = 'middle';
      q.fillText(ln, 40, rowY[li]! + rh / 2);
    });
    MONTHS.forEach((_m, mi) => {
      q.font = `700 24px ${FONT}`;
      q.fillStyle = '#c9b8aa';
      q.textAlign = 'center';
      q.textBaseline = 'top';
      q.fillText(E.months[mi]!, gx + cw * mi + cw / 2, 72);
    });
    for (let li = 0; li < 2; li++) {
      for (let mi = 0; mi < 6; mi++) {
        const k = li * 6 + mi;
        const ci = placed.indexOf(k);
        q.fillStyle = badSlot === k ? 'rgba(255,90,64,.6)' : ci >= 0 ? (li ? 'rgba(127,196,255,.45)' : 'rgba(224,112,58,.55)') : 'rgba(255,255,255,.07)';
        roundRect(q, gx + cw * mi + 6, rowY[li]! + 6, cw - 12, rh - 12, 14);
        q.fill();
        if (ci >= 0) {
          const cd = E.cards[ci]!;
          q.fillStyle = '#fff8f0';
          q.font = `900 30px ${FONT}`;
          q.textAlign = 'center';
          q.textBaseline = 'middle';
          q.fillText(cd.date, gx + cw * mi + cw / 2, rowY[li]! + rh / 2 - 18);
          const wv = who[ci];
          if (wv !== null && wv !== undefined) {
            q.font = `700 22px ${FONT}`;
            q.fillText(E.passengers[wv]!, gx + cw * mi + cw / 2, rowY[li]! + rh / 2 + 22);
          }
        }
      }
    }
  });
  board.mesh.position.set(0.45, 1.02, -0.66);
  g.add(board.mesh);
  for (const sx of [-0.33, 1.23]) {
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.8, 0.04), M.steelDark);
    p2.position.set(sx, 0.4, -0.68);
    fixed.add(p2);
  }
  mergeStatic(fixed);
  // 이름표(모으는 판 — 방 좌표)
  tags.add(B.title, Wp(0.45, top + 1.42, -0.62), { yaw: s.yaw, color: A_COLOR });
  tags.add(B.labels.model, Wp(0.55, top + 0.5, 0.35), { yaw: s.yaw, color: A_COLOR });
  tags.add(B.labels.person, Wp(0.62, top + 0.24, 0.24), { yaw: s.yaw, color: A_COLOR });
  tags.add(B.labels.envelope, Wp(bx + 0.52, top + BY - 0.42, 0.12), { yaw: s.yaw, color: A_COLOR });
  // 천을 걷었을 때만 보이는 이름표(따로 한 판)
  const peelTags = new THREE.Group();
  {
    const mk = (text: string, p: [number, number, number], col: number): void => {
      const tg = tagOne(text, col);
      tg.position.set(...p);
      peelTags.add(tg);
    };
    mk(B.labels.hot, [bx, BY + 0.12, BR * 0.92], HOT);
    mk(B.labels.cold, [bx - BR - 0.25, BY - 0.45, 0.3], COLD);
  }
  peelTags.visible = false;
  g.add(peelTags);
  light(c, [x + fx * 2.3, 5.2, z + fz * 2.3], [x, top + 0.8, z], { intensity: 170, angle: 0.42 });

  // ───── 체험 ─────
  let easy = true;
  let order: number[] = [];
  let sel = -1;
  let demoT = -1;
  let peel = 0;
  let peelTo = 0;
  let cardBtns: HTMLButtonElement[] = [];
  let slotBtns: HTMLButtonElement[] = [];
  let whoRows: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let lineBox: HTMLElement | null = null;
  let peelTipEl: HTMLElement | null = null;
  const shuffle = (): void => {
    const rr = rng(5 + Math.floor(Math.random() * 999));
    order = E.cards.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rr() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
  };
  const label = (i: number): string => {
    const cd = E.cards[i]!;
    return easy ? `${cd.date} · ${E.lanes[cd.lane]} — ${cd.t}` : cd.t;
  };
  const slotOf = (i: number): number => E.cards[i]!.lane * 6 + MONTHS.indexOf(E.cards[i]!.m);
  const allDone = (): boolean => placed.every((p) => p !== null) && who.every((w, i) => w === E.cards[i]!.who);
  const paint = (): void => {
    cardBtns.forEach((b, k) => {
      const i = order[k]!;
      b.textContent = placed[i] !== null ? `${E.cards[i]!.date} — ${E.cards[i]!.t}` : label(i);
      b.classList.toggle('done', placed[i] !== null);
      b.classList.toggle('sel', sel === i);
    });
    slotBtns.forEach((b, k) => {
      const ci = placed.indexOf(k);
      b.textContent = ci >= 0 ? E.cards[ci]!.date : '';
      b.classList.toggle('fill', ci >= 0);
      b.classList.toggle('bad', badSlot === k);
    });
    if (whoRows) {
      whoRows.innerHTML = '';
      E.cards.forEach((cd, i) => {
        if (placed[i] === null) return;
        const row = el('div', 'sk-vrow');
        row.appendChild(el('b', '', cd.date));
        E.passengers.forEach((pName, pi) => {
          const bt = el('button', '', pName);
          bt.type = 'button';
          bt.dataset.card = String(i);
          bt.dataset.who = String(pi);
          if (who[i] === pi) bt.classList.add(pi === cd.who ? 'sel' : 'bad');
          bt.addEventListener('click', () => {
            demoT = -1;
            pickWho(i, pi);
          });
          row.appendChild(bt);
        });
        whoRows!.appendChild(row);
      });
    }
    board.redraw();
  };
  const reset = (): void => {
    placed.fill(null);
    who.fill(null);
    sel = -1;
    badSlot = -1;
    demoT = -1;
    shuffle();
    res?.set('', '');
    if (tip) tip.textContent = E.pickCard;
    if (lineBox) lineBox.innerHTML = '';
    paint();
  };
  const finish = (): void => {
    if (allDone()) {
      res?.set('ok', E.success);
      if (tip) tip.textContent = '';
    }
  };
  const pickCard = (i: number): void => {
    if (placed[i] !== null) return;
    sel = i;
    badSlot = -1;
    paint();
  };
  const putSlot = (k: number): void => {
    if (sel < 0) {
      res?.set('info', E.pickCard);
      return;
    }
    if (placed.includes(k)) return;
    const cd = E.cards[sel]!;
    const want = slotOf(sel);
    if (k === want) {
      placed[sel] = k;
      badSlot = -1;
      res?.set('', '');
      if (lineBox) {
        const p = el('p', 'sk-tip');
        p.textContent = cd.l;
        lineBox.prepend(p);
        while (lineBox.childElementCount > 2) lineBox.lastElementChild?.remove();
      }
      sel = -1;
      if (tip) tip.textContent = E.pickWho;
      paint();
      finish();
      return;
    }
    badSlot = k;
    const lane = Math.floor(k / 6);
    const m = MONTHS[k % 6]!;
    let why: string = E.failMonth;
    if (cd.lane === 1 && lane === 0) why = E.failHydrogen;
    else if (cd.lane === 0 && lane === 1) why = E.failHotLane;
    else if ((cd.m === 11 && m === 9) || (cd.m === 9 && m === 11)) why = E.failNovEarly;
    res?.set('bad', why);
    paint();
  };
  const pickWho = (i: number, pi: number): void => {
    who[i] = pi;
    if (pi !== E.cards[i]!.who) res?.set('bad', E.failWho[i]!);
    else res?.set('', '');
    paint();
    finish();
  };
  const exp = new Exp({
    title: B.title,
    line: B.line,
    desc: B.desc,
    view: ((v) => ({ pos: v.pos, target: [v.target[0], top + 0.7, v.target[2]] as [number, number, number] }))(slotView(s, top, 3.7, 1.35)),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(E.how);
      p.slider({ label: E.peel, min: 0, max: 1, step: 1, value: 0, ends: E.peelEnds, format: (v) => E.peelEnds[v ? 1 : 0], onInput: (v) => (peelTo = v) });
      const peelTip = el('div', 'sk-tip');
      peelTip.dataset.peel = '1';
      p.body.appendChild(peelTip);
      peelTipEl = peelTip;
      const grid = el('div', 'sk-pick');
      shuffle();
      cardBtns = order.map((_, k) => {
        const b = el('button', '', '');
        b.type = 'button';
        b.dataset.card = String(k);
        b.addEventListener('click', () => {
          demoT = -1;
          pickCard(order[k]!);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      const cal = el('div', 'sk-cal');
      cal.appendChild(el('span'));
      for (const mn of E.months) cal.appendChild(el('small', '', mn));
      slotBtns = [];
      for (let li = 0; li < 2; li++) {
        cal.appendChild(el('b', '', E.lanes[li]!));
        for (let mi = 0; mi < 6; mi++) {
          const k = li * 6 + mi;
          const b = el('button', '', '');
          b.type = 'button';
          b.dataset.slot = String(k);
          b.setAttribute('aria-label', `${E.lanes[li]} ${E.months[mi]}`);
          b.addEventListener('click', () => {
            demoT = -1;
            putSlot(k);
          });
          cal.appendChild(b);
          slotBtns.push(b);
        }
      }
      p.body.appendChild(cal);
      p.body.appendChild(el('div', 'sk-sec', E.ask));
      whoRows = el('div');
      p.body.appendChild(whoRows);
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      lineBox = el('div');
      p.body.appendChild(lineBox);
      const row = el('div', 'sk-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        reset();
        demoT = 0;
        if (tip) tip.textContent = E.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(demo, again);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[B.id], A_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        const before = demoT;
        demoT += dt;
        const steps: (() => void)[] = [];
        for (let i = 0; i < E.cards.length; i++) {
          steps.push(() => pickCard(i));
          steps.push(() => putSlot(slotOf(i)));
          steps.push(() => pickWho(i, E.cards[i]!.who));
        }
        steps.forEach((f, k) => {
          const at = 0.5 + k * 0.45;
          if (before < at && demoT >= at) f();
        });
        if (demoT > 0.5 + steps.length * 0.45) demoT = -1;
      }
    },
    exit: () => {
      demoT = -1;
      peelTo = 0;
    }
  });
  c.kit.station({ id: B.id, title: B.title, pos: [x + fx * 1.2, z + fz * 1.2], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.6, verb: UI.look, experience: exp, desc: B.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyBalloon = {
      state: () => ({ placed: [...placed], who: [...who], sel, easy, res: res?.kind() ?? '', text: res?.el.textContent ?? '', peel }),
      card: (i: number) => pickCard(i),
      slot: (k: number) => putSlot(k),
      who: (i: number, pi: number) => pickWho(i, pi)
    };
  }
  return {
    update(dt) {
      peel += (peelTo - peel) * Math.min(1, dt * 4);
      const on = peel > 0.01;
      envMat.opacity = 1 - peel * 0.82;
      envBand.opacity = envMat.opacity;
      envMat.depthWrite = !on;
      hot.visible = on;
      cold.visible = on;
      peelTags.visible = peel > 0.5;
      hotMat.opacity = peel * 0.55;
      coldMat.opacity = peel * 0.9;
      if (peelTipEl) peelTipEl.textContent = peelTo > 0.5 ? E.peelTip : '';
      if (on) cold.rotation.y += dt * 0.15;
    },
    dispose() {
      exp.exit();
    }
  };
}

/** 이름표 한 장(천을 걷었을 때만 보이는 것 — 모아 두는 판과 따로) */
function tagOne(text: string, color: number): THREE.Mesh {
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 48px ${FONT}`;
  const w = Math.ceil(g0.measureText(text).width) + 40;
  cv.width = w;
  cv.height = 72;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(20,18,18,0.9)';
  roundRect(g, 0, 0, w, 72, 14);
  g.fill();
  g.fillStyle = css(color);
  g.fillRect(0, 8, 6, 56);
  g.font = `800 48px ${FONT}`;
  g.fillStyle = '#f4f2ea';
  g.textBaseline = 'middle';
  g.fillText(text, 20, 38);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const h = 0.07;
  const m = new THREE.Mesh(new THREE.PlaneGeometry((h * w) / 72, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  m.renderOrder = 6;
  return m;
}
