// wheel-oldest 가장 오래된 나무 바퀴를 뜯어 봐요(주인) — 둥근 받침 위 류블랴나 습지 바퀴(물푸레나무 판 두 장, 가운데 네모 구멍)와
// 참나무 굴대(120 cm, 실제 길이 — T1-006). 바퀴 지름은 값 표가 보류(H-01)라 글로 적지 않고, 그림 크기는 「크기는 실제와 달라요」 꼬리표.
// 조작: 「떼어 보기」(굴대가 빠지고 두 판이 벌어짐), 굴대 모양·구멍 모양 고르기 → 「바퀴 굴리기」.
//   네모·네모 = 함께 돎(성공, T1-007) / 둥근·둥근 = 바퀴만 돎 / 둥근 굴대·네모 구멍 = 헛돎 / 네모 굴대·둥근 구멍 = 들어가지 않음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, roundPlinth, light, tag, rigid, el, btn, resultLine, levelRow, infoInto, slotView, setHook, photoOnStand, A_COLOR } from '../common';
import { OLDEST, UI } from '../data';
import type { Slot } from '../zone';

/** 그림 속 바퀴 반지름(값 표에 지름이 없어 그림으로만) · 굴대 길이 1.2 m(T1-006) */
const R = 0.36;
const AX_L = 1.2;
const THICK = 0.06;
const HOLE = 0.045;

/** 반쪽 판(위쪽 반원, 가운데 구멍 반쪽이 파임) */
function halfShape(square: boolean): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(R, 0);
  sh.absarc(0, 0, R, 0, Math.PI, false);
  sh.lineTo(-HOLE, 0);
  if (square) {
    sh.lineTo(-HOLE, HOLE);
    sh.lineTo(HOLE, HOLE);
    sh.lineTo(HOLE, 0);
  } else sh.absarc(0, 0, HOLE, Math.PI, 0, true);
  sh.lineTo(R, 0);
  return sh;
}

export function buildOldest(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.75;
  roundPlinth(c, X, Z, 1.1, H, true, M.glowA);
  const fz = Math.cos(s.yaw); // −1: 앞이 −z
  const ay = H + R + 0.02; // 굴대 높이(바퀴가 받침 위에 닿게)
  // 굴대를 받치는 나무 기둥 둘(정적): 굴대 밑면까지 올라온다(root 와 같은 0.55 로 돌린 줄 위, 굴대를 빼도 걸리는 자리)
  const ph = ay - HOLE * 0.95 - H;
  for (const lx of [-0.42, -0.04]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.07, ph, 0.14), M.woodDark);
    cr.rotation.y = 0.55;
    cr.position.set(X + lx * Math.cos(0.55), H + ph / 2, Z - lx * Math.sin(0.55));
    c.statics.add(cr);
  }

  const root = new THREE.Group();
  root.position.set(X, ay, Z);
  // 비스듬히 놓아 바퀴 면과 굴대가 함께 보이게
  root.rotation.y = 0.55;
  c.kit.root.add(root);
  // 바퀴: 판 두 장(구멍 모양 둘 × 위·아래) — 판은 x·y 면, 굴대는 z 방향 → 묶음을 돌려 굴대를 x 로
  const wheel = new THREE.Group();
  wheel.rotation.y = Math.PI / 2;
  wheel.position.x = 0.36;
  root.add(wheel);
  const spin = new THREE.Group();
  wheel.add(spin);
  const ext = { depth: THICK, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 28 };
  const halves: Record<'sq' | 'rd', THREE.Group[]> = { sq: [], rd: [] };
  for (const k of ['sq', 'rd'] as const) {
    for (const up of [1, -1]) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(halfShape(k === 'sq'), ext), up > 0 ? M.ash : M.woodLight);
      m.position.z = -THICK / 2;
      // 나뭇결 띠 몇 줄(판 앞면)
      g.add(m);
      for (let i = 1; i < 4; i++) {
        const gr = new THREE.Mesh(new THREE.BoxGeometry(R * 1.6 * Math.sqrt(1 - (i / 4.3) ** 2), 0.004, 0.003), M.woodDark);
        gr.position.set(0, (i / 4.3) * R, THICK / 2 + 0.007);
        g.add(gr);
      }
      rigid([g]);
      if (up < 0) g.rotation.z = Math.PI;
      spin.add(g);
      halves[k].push(g);
    }
  }
  // 이음 자리 선(두 판 사이)
  const seam = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.006, THICK + 0.016), M.woodDark);
  spin.add(seam);
  // 굴대 둘(네모·둥근), x 방향
  const axleSq = new THREE.Mesh(new THREE.BoxGeometry(AX_L, HOLE * 1.9, HOLE * 1.9), M.oak);
  const axleRd = new THREE.Mesh(new THREE.CylinderGeometry(HOLE * 0.95, HOLE * 0.95, AX_L, 16), M.oak);
  axleRd.rotation.z = Math.PI / 2;
  const axle = new THREE.Group();
  axle.add(axleSq, axleRd);
  // 굴대 끝면이 바퀴 바깥면과 겹치지 않게 바퀴 밖으로 0.08 m 더 나오게(가운데 x 0)
  axle.position.x = -0.1 + 0.08;
  root.add(axle);
  // 굴대의 돌 눈금(함께 도는지 보이게): 붉은 줄
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, HOLE * 1.95), M.red);
  stripe.position.set(-0.3, HOLE * 0.95, 0);
  axle.add(stripe);

  photoOnStand(c, s, 0.75, H + 0.9, -0.85, 0.62);
  // 제목은 받침 앞면에(위에 띄우면 사진과 바퀴를 가린다)
  tags.add(OLDEST.title, [X, H - 0.16, Z + fz * 1.14], { yaw: s.yaw, color: A_COLOR });
  tags.add(OLDEST.part, [X, H - 0.32, Z + fz * 1.14], { yaw: s.yaw, color: A_COLOR });
  const L = OLDEST.labels;
  tags.add(L.wheel, [X + 0.42, H + 0.86, Z + fz * 0.5], { yaw: s.yaw, color: A_COLOR });
  tags.add(L.axle, [X - 0.48, H + 0.2, Z + fz * 0.6], { yaw: s.yaw, color: A_COLOR });
  // 네모 구멍 이름표는 네모 구멍일 때만(둥근 구멍을 고르면 숨긴다)
  const holeTag = tag(L.hole, 0.075, A_COLOR);
  holeTag.position.set(X + 0.38, H + 0.12, Z + fz * 0.72);
  holeTag.rotation.y = s.yaw;
  c.kit.root.add(holeTag);
  light(c, [X, 5.4, Z + fz * 2.0], [X, H + 0.3, Z], { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  const E = OLDEST.exp;
  let axleShape = 0; // 0 네모, 1 둥근
  let holeShape = 0;
  let explode = 0;
  let rolling = 0;
  let easy = true;
  let fast = 1;
  let result = '';
  let outcome: '' | 'together' | 'round' | 'loose' | 'nofit' = '';
  let wheelA = 0;
  let axleA = 0;
  let demo = 0;
  let ui: { res: ReturnType<typeof resultLine>; ax: HTMLButtonElement[]; ho: HTMLButtonElement[]; state: HTMLElement } | null = null;

  const pose = (): void => {
    for (const g of halves.sq) g.visible = holeShape === 0;
    for (const g of halves.rd) g.visible = holeShape === 1;
    holeTag.visible = holeShape === 0;
    axleSq.visible = axleShape === 0;
    axleRd.visible = axleShape === 1;
    const nofit = axleShape === 0 && holeShape === 1;
    // 떼어 보기: 굴대가 빠지고 두 판이 벌어진다. 들어가지 않으면 굴대가 바퀴 앞에 멈춘다
    const out = nofit ? Math.max(explode, 0.62) : explode;
    axle.position.x = -0.02 - out * 0.9;
    halves.sq[0]!.position.y = halves.rd[0]!.position.y = explode * 0.12;
    halves.sq[1]!.position.y = halves.rd[1]!.position.y = -explode * 0.12;
    seam.visible = explode < 0.05;
    spin.rotation.z = wheelA;
    axle.rotation.x = axleA;
  };

  const paint = (): void => {
    if (!ui) return;
    ui.ax.forEach((b, i) => {
      b.classList.toggle('sel', i === axleShape);
      b.classList.toggle('wh-blink', easy && i === 0 && axleShape !== 0);
    });
    ui.ho.forEach((b, i) => {
      b.classList.toggle('sel', i === holeShape);
      b.classList.toggle('wh-blink', easy && i === 0 && holeShape !== 0);
    });
  };

  const roll = (): void => {
    explode = 0;
    rolling = 2.4;
    const a = axleShape;
    const h = holeShape;
    outcome = a === 0 && h === 0 ? 'together' : a === 1 && h === 1 ? 'round' : a === 1 && h === 0 ? 'loose' : 'nofit';
    if (ui) ui.state.textContent = outcome === 'together' ? E.together : outcome === 'nofit' ? E.noFit : E.onlyWheel;
    const txt = { together: E.success, round: E.failRound, loose: E.failLoose, nofit: E.failNoFit }[outcome];
    result = txt;
    ui?.res.set(outcome === 'together' ? 'ok' : 'bad', txt);
  };

  const exp = new Exp({
    title: OLDEST.title,
    line: OLDEST.line,
    desc: OLDEST.desc,
    view: slotView(s, H, 2.3, 1.0),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p: ExpPanel) => {
      easy = true;
      axleShape = 1;
      holeShape = 1;
      explode = 0;
      outcome = '';
      result = '';
      p.text(E.how);
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        paint();
      });
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, onInput: (v) => (explode = v) });
      const mk = (label: string, on: (i: number) => void): HTMLButtonElement[] => {
        p.body.appendChild(el('div', 'wh-sec', label));
        const row = el('div', 'wh-pick');
        const bs = E.shapes.map((t, i) => {
          const b = el('button', '', t);
          b.type = 'button';
          b.addEventListener('click', () => {
            on(i);
            outcome = '';
            ui?.res.set('', '');
            if (ui) ui.state.textContent = '';
            paint();
          });
          row.appendChild(b);
          return b;
        });
        p.body.appendChild(row);
        return bs;
      };
      const ax = mk(E.axleLabel, (i) => (axleShape = i));
      const ho = mk(E.holeLabel, (i) => (holeShape = i));
      const row = el('div', 'wh-row');
      p.body.appendChild(row);
      btn(row, E.roll, roll, true);
      btn(row, UI.demo, () => {
        demo = 1;
        axleShape = 0;
        holeShape = 0;
        paint();
        roll();
        ui?.res.set('info', E.demo);
      });
      const state = el('div', 'wh-count');
      p.body.appendChild(state);
      const res = resultLine(p.body);
      ui = { res, ax, ho, state };
      paint();
      setHook('__whOldest', hook);
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, { id: OLDEST.id, title: OLDEST.title, line: OLDEST.line, desc: [], six: OLDEST.six, also: OLDEST.also, more: OLDEST.more }, A_COLOR);
    },
    exit: () => {
      ui = null;
      demo = 0;
      rolling = 0;
      explode = 0;
      axleShape = 0;
      holeShape = 0;
      setHook('__whOldest', null);
      pose();
    }
  });

  const hook = {
    state: () => ({ axleShape, holeShape, outcome, explode, rolling: rolling > 0, wheelA: +wheelA.toFixed(2), axleA: +axleA.toFixed(2), result }),
    set fast(v: number) {
      fast = v;
    },
    pick: (a: number, h: number) => {
      axleShape = a;
      holeShape = h;
      paint();
    },
    roll,
    explode: (v: number) => (explode = v)
  };

  addStation(c, { id: OLDEST.id, title: OLDEST.title, pos: [X, Z + fz * 1.3], exp, reach: 2.6, bubbleY: 2.3 });
  pose();
  return {
    update(dt) {
      const d = dt * fast;
      if (rolling > 0) {
        rolling -= d;
        const w = 3.2 * d;
        if (outcome === 'together') {
          wheelA += w;
          axleA += w; // 바퀴 묶음의 z 축 = root 의 x 축이라 같은 값이 같은 회전
        } else if (outcome === 'round' || outcome === 'loose') {
          wheelA += w;
          if (outcome === 'loose') axleA = Math.sin(wheelA * 4) * 0.05;
        }
        if (rolling <= 0 && demo === 1) {
          // 시범 둘째: 둥근 짝
          demo = 2;
          axleShape = 1;
          holeShape = 1;
          paint();
          roll();
          ui?.res.set('info', E.demo);
        } else if (rolling <= 0 && demo === 2) {
          demo = 0;
          ui?.res.set('ok', E.success);
        }
      }
      pose();
    },
    dispose() {
      setHook('__whOldest', null);
    }
  };
}
