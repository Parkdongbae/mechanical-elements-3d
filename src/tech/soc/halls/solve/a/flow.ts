// solve-flow 「여섯 걸음의 길」(첫째 구역 작업자) — 받침 위에 바닥 띠 길의 작은 모형: 발자국 칸 여섯 줄(앞), 네 단계 묶음 띠(뒤 위),
// 평가 칸에서 해결 방안 탐색 칸으로 되돌아가는 화살표.
// 조작 ㄱ: 단계 카드 여섯 장을 칸에 차례로 놓기(카드 누르고 칸 누르기 — 3D 칸을 눌러도 된다). 놓인 칸이 3D 에서 켜진다.
//   평가를 마지막이 아닌 칸에 → badEval, 정보 수집을 탐색보다 뒤 칸에 → badInfo, 그 밖의 틀린 칸 → badOrder(칸이 붉게 깜박이고 붉은 고리).
// 조작 ㄴ: 여섯 단계를 네 단계 묶음 띠에 짝짓기(SIX_TO_FOUR). 틀리면 badPair.
// 둘 다 끝나면 ok, 「평가에서 문제가 보여요」 단추로 되돌아가는 화살표가 켜진다(backOn). 글은 data.ts 의 FLOW·STEPS6·STEPS4.
// 그리기 호출(걷는 동안): 칸 1(InstancedMesh) + 칸 글 판 1 + 묶음 띠 판 1 + 화살표 1 (+ 정적 묶음).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, Marker, el, btn, resultLine, levelRow, infoInto, setHook, slotView, pickOn, A_COLOR, SV_COLOR, BAD_RED, OK_GREEN } from '../common';
import { FLOW, STATIONS, STEPS6, STEPS4, SIX_TO_FOUR, FOUR_NOTE, UI, SYMBOL, DERIVED } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { css } from '../../../../../musk/kit/text';
import { frame, box, fitText, pickRow, slotGrid, setSlot, flash, Steps, instanced, setInst } from './svkit';

const T = FLOW.exp;
/** 칸 가운데 x(지역) */
const TX = [-1.05, -0.63, -0.21, 0.21, 0.63, 1.05];
const TZ = 0.3;
/** 카드가 창에 보이는 차례(섞음) */
const ORDER = [3, 0, 5, 1, 4, 2];
/** 묶음 띠 색 */
const BAND = [0xe08a3c, 0x3f95d6, 0x3aa56a, 0xc85a86];
/** 되돌아가는 화살표가 닿는 칸(해결 방안 탐색 및 선정) */
const BACK_TO = 2;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, c.M.glowA);
  const M = c.M;
  // ── 정적: 길 바탕(합판 띠), 묶음 띠 기둥 ──
  f.st.add(box(M.ply, [2.6, 0.012, 0.62], [0, 0.006, TZ]));
  f.st.add(box(M.steel, [0.03, 0.92, 0.03], [-1.24, 0.46, -0.48]), box(M.steel, [0.03, 0.92, 0.03], [1.24, 0.46, -0.48]));
  f.st.add(box(M.woodDark, [2.56, 0.46, 0.02], [0, 0.69, -0.5]));

  // ── 발자국 칸 여섯(InstancedMesh, 색으로 켜짐) ──
  const tileMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  tileMat.name = 'sv:flow:tiles';
  const tiles = instanced(new THREE.BoxGeometry(0.37, 0.03, 0.48), tileMat, 6, [0, 0.05, TZ, 1.4]);
  tiles.name = 'sv:flow:tiles';
  TX.forEach((x, j) => setInst(tiles, j, [x, 0.027, TZ]));
  f.dy.add(tiles);
  // 칸 위 글 판(투명 바탕: 발자국·번호·놓인 단계)
  const placed: number[] = [-1, -1, -1, -1, -1, -1];
  const pw = 1024;
  const ph = 256;
  const over = new Board(pw, ph, 2.56, 0.64, (g, W, H) => {
    for (let j = 0; j < 6; j++) {
      const cx = ((TX[j]! + 1.28) / 2.56) * W;
      const has = placed[j]! >= 0;
      // 발자국 둘
      g.fillStyle = has ? 'rgba(40,24,10,0.28)' : 'rgba(255,255,255,0.22)';
      for (const [dx, dy] of [[-22, 36], [22, -6]] as const) {
        g.beginPath();
        g.ellipse(cx + dx, H * 0.5 + dy, 16, 30, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.font = `900 40px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(30,20,36,0.75)';
      g.strokeText(String(j + 1), cx - 62, H * 0.22);
      g.fillStyle = '#fff6ea';
      g.fillText(String(j + 1), cx - 62, H * 0.22);
      if (has) {
        g.fillStyle = '#1c1008';
        fitText(g, STEPS6[placed[j]!]!, cx, H * 0.62, 150, 130, 34, 3, 900);
      }
    }
  });
  (over.mesh.material as THREE.MeshBasicMaterial).transparent = true;
  over.mesh.rotation.x = -Math.PI / 2;
  over.mesh.position.set(0, 0.045, TZ);
  over.mesh.renderOrder = 2;
  f.dy.add(over.mesh);

  // ── 네 단계 묶음 띠(뒤 위의 판) ──
  const pairs = [false, false, false, false, false, false];
  const band = new Board(1024, 184, 2.5, 0.45, (g, W, H) => {
    g.fillStyle = '#2a2430';
    g.fillRect(0, 0, W, H);
    const colX = (j: number): number => ((TX[j]! + 1.25) / 2.5) * W;
    for (let b = 0; b < 4; b++) {
      const cols = SIX_TO_FOUR.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0);
      const x0 = colX(cols[0]!) - 74;
      const x1 = colX(cols[cols.length - 1]!) + 74;
      g.fillStyle = css(BAND[b]!);
      g.beginPath();
      g.roundRect(x0, 8, x1 - x0, 76, 14);
      g.fill();
      g.fillStyle = '#ffffff';
      fitText(g, STEPS4[b]!, (x0 + x1) / 2, 46, x1 - x0 - 16, 70, 40, 1, 900);
      for (const i of cols) {
        const cx = colX(i);
        const on = pairs[i]!;
        g.fillStyle = on ? css(BAND[b]!) : 'rgba(255,255,255,0.12)';
        g.beginPath();
        g.roundRect(cx - 70, 96, 140, 80, 10);
        g.fill();
        if (on) {
          g.fillStyle = '#ffffff';
          fitText(g, STEPS6[i]!, cx, 136, 130, 74, 28, 2, 800);
        }
      }
    }
  });
  band.mesh.position.set(0, 0.69, -0.485);
  f.dy.add(band.mesh);

  // ── 되돌아가는 화살표(평가 칸 → 해결 방안 탐색 칸) ──
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(TX[5]!, 0.07, TZ - 0.12),
    new THREE.Vector3(TX[5]! - 0.05, 0.3, TZ - 0.2),
    new THREE.Vector3((TX[5]! + TX[BACK_TO]!) / 2, 0.42, TZ - 0.24),
    new THREE.Vector3(TX[BACK_TO]! + 0.05, 0.3, TZ - 0.2),
    new THREE.Vector3(TX[BACK_TO]!, 0.13, TZ - 0.12)
  ]);
  const tube = new THREE.TubeGeometry(curve, 40, 0.016, 8, false);
  const head = new THREE.ConeGeometry(0.045, 0.1, 12);
  head.rotateX(Math.PI); // 아래를 봄
  head.translate(TX[BACK_TO]!, 0.08, TZ - 0.12);
  const arrowGeo = mergeTwo(tube, head);
  const arrowOff = c.P.get('sv:flow:arrowOff', () => new THREE.MeshStandardMaterial({ color: 0x8c8496, roughness: 0.6, transparent: true, opacity: 0.55 }));
  const arrowOn = c.P.get('sv:flow:arrowOn', () => new THREE.MeshStandardMaterial({ color: SV_COLOR, emissive: SV_COLOR, emissiveIntensity: c.bright ? 1.6 : 2.6, roughness: 0.5 }));
  const arrow = new THREE.Mesh(arrowGeo, arrowOff);
  arrow.name = 'sv:flow:arrow';
  f.dy.add(arrow);

  const marker = new Marker(0.12);

  // ── 이름표 ──
  f.tag(tags, FLOW.title, [0, 1.2, -0.5], A_COLOR);
  f.tag(tags, FLOW.labels.four, [0, 0.99, -0.5], A_COLOR);
  f.tag(tags, FLOW.labels.tiles, [-0.7, -0.12, 0.83], A_COLOR);
  f.tag(tags, FLOW.labels.back, [0.7, -0.12, 0.83], A_COLOR);

  // ── 상태 ──
  let easy = true;
  let selCard = -1;
  let selStep = -1;
  let done = false;
  let backOn = false;
  let demo = false;
  let fast = 1;
  const badT = [0, 0, 0, 0, 0, 0];
  const steps = new Steps();
  let ui: {
    res: ReturnType<typeof resultLine>;
    tip: HTMLElement;
    cards: HTMLButtonElement[];
    slots: HTMLButtonElement[];
    stepBtns: HTMLButtonElement[];
    bands: HTMLButtonElement[];
    back: HTMLButtonElement;
  } | null = null;
  let unpick: (() => void) | null = null;

  const allPlaced = (): boolean => placed.every((v) => v >= 0);
  const allPaired = (): boolean => pairs.every(Boolean);

  const paint = (): void => {
    if (!ui) return;
    ui.cards.forEach((b) => {
      const k = Number(b.dataset.k);
      b.classList.toggle('sel', k === selCard);
      b.classList.toggle('used', placed.includes(k));
    });
    ui.slots.forEach((b, j) => {
      setSlot(b, String(j + 1), '', placed[j]! >= 0 ? STEPS6[placed[j]!]! : '');
      b.classList.toggle('fill', placed[j]! >= 0);
      b.classList.toggle('sv-blink', easy && selCard >= 0 && j === selCard && placed[j]! < 0);
    });
    ui.stepBtns.forEach((b, i) => {
      b.classList.toggle('sel', i === selStep);
      b.classList.toggle('used', pairs[i]!);
    });
    ui.bands.forEach((b, k) => {
      const names = STEPS6.filter((_, i) => pairs[i] && SIX_TO_FOUR[i] === k).join(' · ');
      setSlot(b, String(k + 1), STEPS4[k]!, names);
      b.classList.toggle('sv-blink', easy && selStep >= 0 && SIX_TO_FOUR[selStep] === k);
    });
    ui.back.disabled = !done;
    ui.back.classList.toggle('sv-blink', done && !backOn);
    ui.back.classList.toggle('sv-on', backOn);
    ui.tip.textContent = backOn ? T.backOn : '';
  };
  const check = (): void => {
    if (allPlaced() && allPaired()) {
      if (!done) {
        done = true;
        ui?.res.set('ok', T.ok);
      }
    } else if (allPlaced() && !allPaired()) ui?.res.set('info', T.okPlace);
  };
  const pickCard = (k: number): void => {
    if (placed.includes(k)) return;
    selCard = selCard === k ? -1 : k;
    paint();
  };
  const place = (j: number): void => {
    if (j < 0 || j > 5) return;
    if (selCard < 0) {
      if (placed[j]! < 0) ui?.res.set('info', T.placeHint);
      return;
    }
    const k = selCard;
    if (placed[j]! >= 0) return;
    if (k === j) {
      placed[j] = k;
      selCard = -1;
      marker.hide();
      over.redraw();
      check();
      if (!allPlaced()) ui?.res.set('info', `${j + 1} · ${STEPS6[k]}`);
    } else {
      const why = k === 5 ? T.badEval : k === 1 && j > 2 ? T.badInfo : T.badOrder;
      ui?.res.set('bad', why);
      badT[j] = 1.4;
      marker.at(f.dy, [TX[j]!, 0.07, TZ], 0);
      marker.mesh.rotation.x = Math.PI / 2;
      flash(ui?.slots[j]);
    }
    paint();
  };
  const pickStep = (i: number): void => {
    if (pairs[i]) return;
    selStep = selStep === i ? -1 : i;
    paint();
  };
  const pairTo = (b: number): void => {
    if (selStep < 0) {
      ui?.res.set('info', T.pairHint);
      return;
    }
    if (SIX_TO_FOUR[selStep] === b) {
      pairs[selStep] = true;
      selStep = -1;
      band.redraw();
      check();
      if (!allPaired()) ui?.res.set('info', FOUR_NOTE);
      else if (!allPlaced()) ui?.res.set('info', T.placeHead);
    } else {
      ui?.res.set('bad', T.badPair);
      flash(ui?.bands[b]);
    }
    paint();
  };
  const goBack = (): void => {
    if (!done) return;
    backOn = true;
    arrow.material = arrowOn;
    paint();
  };
  const reset = (): void => {
    steps.cancel();
    demo = false;
    placed.fill(-1);
    pairs.fill(false);
    selCard = selStep = -1;
    done = backOn = false;
    badT.fill(0);
    arrow.material = arrowOff;
    marker.hide();
    over.redraw();
    band.redraw();
    ui?.res.set('', '');
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', UI.demo);
    for (let j = 0; j < 6; j++) {
      steps.add(0.55, () => {
        selCard = j;
        paint();
      });
      steps.add(0.35, () => place(j));
    }
    for (let i = 0; i < 6; i++) {
      steps.add(0.4, () => {
        selStep = i;
        paint();
      });
      steps.add(0.3, () => pairTo(SIX_TO_FOUR[i]!));
    }
    steps.add(0.8, () => {
      goBack();
      demo = false;
    });
  };

  const exp = new Exp({
    title: FLOW.title,
    line: FLOW.line,
    desc: FLOW.desc,
    view: slotView(s, f.top, 2.5, 1.45),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.body.appendChild(el('div', 'sv-sec', T.placeHead));
      p.text(T.placeHint, 'mk-exp-note');
      const cards = pickRow(p.body, ORDER.map((k) => STEPS6[k]!), (i) => pickCard(ORDER[i]!));
      cards.forEach((b, i) => (b.dataset.k = String(ORDER[i])));
      const slots = slotGrid(p.body, 6, 'c6', place);
      p.body.appendChild(el('div', 'sv-sec', T.pairHead));
      p.text(T.pairHint, 'mk-exp-note');
      const stepBtns = pickRow(p.body, STEPS6, pickStep);
      const bands = slotGrid(p.body, 4, 'c4', pairTo);
      p.body.appendChild(el('p', 'sv-four', FOUR_NOTE));
      const res = resultLine(p.body);
      const back = btn(p.body, T.backBtn, goBack, true);
      const tip = el('p', 'sv-tip');
      p.body.appendChild(tip);
      const row = el('div', 'sv-row');
      btn(row, UI.demo, startDemo);
      btn(row, UI.reset, reset);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note', T.note + ' ');
      n.append(noteEl(SYMBOL), ' ', noteEl(DERIVED));
      p.body.appendChild(n);
      ui = { res, tip, cards, slots, stepBtns, bands, back };
      reset();
      unpick = pickOn(c, [tiles], (h) => {
        if (h.instanceId !== undefined) place(h.instanceId);
      });
      setHook('__svA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[FLOW.id], A_COLOR),
    exit: () => {
      reset();
      unpick?.();
      unpick = null;
      ui = null;
      setHook('__svA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: FLOW.id, easy, demo, placed: [...placed], pairs: [...pairs], selCard, selStep, done, backOn, arrowOn: arrow.material === arrowOn, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', tip: ui?.tip.textContent ?? '' }),
    card: (k: number) => pickCard(k),
    slot: (j: number) => place(j),
    step: (i: number) => pickStep(i),
    band: (b: number) => pairTo(b),
    back: () => goBack(),
    demo: () => startDemo(),
    reset: () => reset()
  };
  c.kit.station({ id: s.id, title: FLOW.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: FLOW.desc });

  const col = new THREE.Color();
  const cOff = new THREE.Color(c.bright ? 0x8a8292 : 0x5a5462);
  const cOn = new THREE.Color(A_COLOR);
  const cBad = new THREE.Color(BAD_RED);
  const cOk = new THREE.Color(OK_GREEN);
  const cHint = new THREE.Color(0xffe2a8);
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      steps.update(dt);
      marker.update(t);
      for (let j = 0; j < 6; j++) {
        col.copy(placed[j]! >= 0 ? cOn : cOff);
        if (easy && selCard === j && placed[j]! < 0) col.lerp(cHint, 0.5 + 0.5 * Math.sin(t * 6));
        if (backOn && j === BACK_TO) col.lerp(cOk, 0.5 + 0.5 * Math.sin(t * 4));
        if (badT[j]! > 0) {
          badT[j] = Math.max(0, badT[j]! - dt);
          col.lerp(cBad, Math.min(1, badT[j]! * 2));
          if (badT[j] === 0) marker.hide();
        }
        tiles.setColorAt(j, col);
      }
      tiles.instanceColor!.needsUpdate = true;
      if (backOn) arrow.position.y = 0.012 * Math.sin(t * 3);
      else arrow.position.y = 0;
    },
    dispose() {
      unpick?.();
      setHook('__svA', null);
    }
  };
}

/** 두 꼴 합치기(위치·법선만) */
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const A = a.index ? a.toNonIndexed() : a;
  const B = b.index ? b.toNonIndexed() : b;
  const n = A.attributes.position!.count + B.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  pos.set(A.attributes.position!.array as Float32Array, 0);
  pos.set(B.attributes.position!.array as Float32Array, A.attributes.position!.count * 3);
  nor.set(A.attributes.normal!.array as Float32Array, 0);
  nor.set(B.attributes.normal!.array as Float32Array, A.attributes.position!.count * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  a.dispose();
  b.dispose();
  return g;
}
