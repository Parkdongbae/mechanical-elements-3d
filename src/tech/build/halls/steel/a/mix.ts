// steel-mix 「시멘트·모래·자갈·물 섞기」 — 네모 받침 위에 재료 통 넷 → 섞는 그릇 → 슬럼프 원뿔 통 → 원기둥 시험체 → 잘라 본 콘크리트 한 덩이, 뒤에 세기 곡선 판.
// 체험: 재료 넣기 → 물시멘트비(0.25~0.7) → 슬럼프 시험 → 물 주기를 켜고 굳히기(35일을 약 9초로 줄임).
//   실패: 물이 많음 · 물이 너무 적음(약 0.3 아래) · 물 주기를 안 함 · 일찍 끔 · 오개념 둘(말라서 굳는다 / 28일이면 멈춘다).
// 세기 곡선: 물기가 있는 날만 나이를 먹는 어림식 s(d) = d ÷ (3.457 + 0.9876 d) — 7일 0.675, 28일 0.90(얻을 세기를 1로 봄) → 7일은 28일의 75%(B2-133).
//   물 주기를 끄면 남은 물기가 사흘 눈금으로 줄며 나이 먹기가 멈춘다 → 처음부터 마르게 두면 28일에 물을 준 것의 절반쯤(B2-129). 숫자(MPa)는 화면에 내지 않는다.
// 「떼어 보기」: 시멘트풀을 걷어 내고 → 골재를 흩어 본다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Board, Exp, btn, el, infoInto, light, plinthFor, slotView, photoStand, rng, ease, smooth, clamp01, A_COLOR } from '../common';
import { A_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { frameOf, boxG, cylG, mergeGeos, bar, fillIn, paintToggle, addRow, backCover, Lab, Script } from './kit';

const D = A_EXP.mix;
const T = STATIONS['steel-mix'];
const L = T.labels!;
const DAYS = 35;
/** 체험에서 하루가 지나는 빠르기(날/초) */
const RATE = 4;

/** 물기를 준 나이 a(일)의 세기(얻을 세기 = 1) */
const strengthAt = (a: number): number => a / (3.457 + 0.9876 * a);
/** 물시멘트비에 따른 세기 비율(0.5 를 1로, 물이 많을수록 줄어듦 — 체험용 어림) */
const wcFactor = (wc: number): number => Math.max(0.3, Math.min(1.15, 1 - (wc - 0.5) * 1.7));

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const f = frameOf(c, s, top);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);

  // ── 재료 통 넷(앞줄) ──
  const TX = [-1.12, -0.86, -0.6, -0.34];
  const TZ = 0.5;
  const tubM = c.P.get('steel:aTub', () => new THREE.MeshStandardMaterial({ color: 0x5b646d, metalness: 0.4, roughness: 0.55, side: THREE.DoubleSide }));
  for (const x of TX) f.S(mergeGeos([cylG(0.105, 0.085, 0.12, 0, 0, 0, 20, true), cylG(0.085, 0.085, 0.01, 0, 0, 0, 20)]), tubM, x, 0, TZ);
  const sandM = c.P.get('steel:aSand', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd8b878 : 0x96804f, roughness: 0.95 }));
  const gravelM = c.P.get('steel:aGravel', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8f8a84 : 0x67635e, roughness: 0.9 }));
  const mats = [M.concrete, sandM, gravelM, M.water];
  const r0 = rng(23);
  const heap = (i: number): THREE.BufferGeometry => {
    if (i === 3) return cylG(0.098, 0.092, 0.08, 0, 0.012, 0, 20);
    if (i === 2) {
      const l: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 16; k++) {
        const g = new THREE.DodecahedronGeometry(0.024 + r0() * 0.012, 0);
        const a = r0() * Math.PI * 2;
        const rr = r0() * 0.066;
        g.translate(Math.cos(a) * rr, 0.07 + (1 - rr / 0.07) * 0.055, Math.sin(a) * rr);
        l.push(g);
      }
      l.push(cylG(0.09, 0.085, 0.06, 0, 0.01, 0, 16));
      return mergeGeos(l);
    }
    const cone = new THREE.ConeGeometry(0.096, 0.07, 18);
    cone.translate(0, 0.125, 0);
    return mergeGeos([cylG(0.096, 0.086, 0.08, 0, 0.01, 0, 18), cone]);
  };
  const heaps = TX.map((x, i) => {
    const m = new THREE.Mesh(heap(i), mats[i]!);
    m.position.set(x, 0, TZ);
    f.g.add(m);
    return m;
  });

  // ── 섞는 그릇 + 젓는 날개 ──
  const BOWL: [number, number] = [-0.74, -0.02];
  f.S(mergeGeos([cylG(0.27, 0.19, 0.2, 0, 0.02, 0, 28, true), cylG(0.19, 0.2, 0.02, 0, 0, 0, 28)]), tubM, BOWL[0], 0, BOWL[1]);
  const mixM = new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.55 });
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.86, 1, 28), mixM);
  fill.position.set(BOWL[0], 0.03, BOWL[1]);
  f.g.add(fill);
  const paddle = new THREE.Mesh(mergeGeos([cylG(0.012, 0.012, 0.34, 0, 0.06, 0, 8), boxG(0.3, 0.05, 0.012, 0, 0.12, 0), boxG(0.012, 0.05, 0.3, 0, 0.17, 0)]), M.steel);
  paddle.position.set(BOWL[0], 0, BOWL[1]);
  f.g.add(paddle);

  // ── 슬럼프 원뿔 통(위 지름은 아래 지름의 절반) ──
  const CONE: [number, number] = [-0.12, 0.1];
  const CH = 0.3;
  f.S(boxG(0.36, 0.012, 0.36, 0, 0.006, 0), M.steelDark, CONE[0], 0, CONE[1]);
  const slumpM = new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.6 });
  const heapG = new THREE.CylinderGeometry(0.05, 0.1, CH, 24, 8);
  heapG.translate(0, CH / 2, 0);
  const heapBase = (heapG.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  const slumpMesh = new THREE.Mesh(heapG, slumpM);
  slumpMesh.position.set(CONE[0], 0.012, CONE[1]);
  f.g.add(slumpMesh);
  const coneMesh = new THREE.Mesh(mergeGeos([cylG(0.054, 0.104, CH, 0, 0, 0, 24, true), boxG(0.05, 0.012, 0.03, -0.1, 0.19, 0), boxG(0.05, 0.012, 0.03, 0.1, 0.19, 0)]), c.P.get('steel:aCone', () => new THREE.MeshStandardMaterial({ color: 0xaab2ba, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })));
  f.g.add(coneMesh);
  /** 주저앉음 k(0~1): 높이가 줄고 아래가 퍼진다(부피는 거의 그대로) */
  const shapeSlump = (k: number, crumble: number): void => {
    const pa = heapG.attributes.position as THREE.BufferAttribute;
    const hk = 1 - 0.72 * k;
    const wide = 1 / Math.sqrt(hk);
    const rr = rng(5);
    for (let i = 0; i < pa.count; i++) {
      const x = heapBase[i * 3]!;
      const y = heapBase[i * 3 + 1]!;
      const z = heapBase[i * 3 + 2]!;
      const rough = 1 + crumble * (rr() - 0.35) * 0.7;
      pa.setXYZ(i, x * wide * rough, y * hk * (1 - crumble * 0.35), z * wide * rough);
    }
    pa.needsUpdate = true;
    heapG.computeVertexNormals();
  };

  // ── 원기둥 시험체(굳히는 콘크리트) ──
  const CYL: [number, number] = [0.32, 0.24];
  const cylM = new THREE.MeshStandardMaterial({ color: 0x77756f, roughness: 0.7 });
  const spec = new THREE.Mesh(cylG(0.09, 0.09, 0.32, 0, 0, 0, 28), cylM);
  spec.position.set(CYL[0], 0, CYL[1]);
  f.g.add(spec);
  // 겉에 간 금(마르게 두었을 때)
  const cr: THREE.BufferGeometry[] = [];
  const r1 = rng(77);
  for (let k = 0; k < 4; k++) {
    let a = -0.7 + k * 0.45;
    let y = 0.06 + r1() * 0.08;
    for (let j = 0; j < 5; j++) {
      const na = a + (r1() - 0.5) * 0.26;
      const ny = y + 0.03 + r1() * 0.012;
      const p0 = new THREE.Vector3(Math.sin(a) * 0.0915, y, Math.cos(a) * 0.0915);
      const p1 = new THREE.Vector3(Math.sin(na) * 0.0915, ny, Math.cos(na) * 0.0915);
      const g = new THREE.BoxGeometry(0.004, p0.distanceTo(p1) * 1.1, 0.003);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()));
      g.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
      cr.push(g);
      a = na;
      y = ny;
    }
  }
  const cracks = new THREE.Mesh(mergeGeos(cr), c.P.get('steel:aCrack', () => new THREE.MeshBasicMaterial({ color: 0x1c1a18 })));
  cracks.position.copy(spec.position);
  cracks.visible = false;
  f.g.add(cracks);
  // 물 주기: 물방울(한 번에 그리기)
  const ND = 18;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 5), M.water, ND);
  drops.frustumCulled = false;
  drops.visible = false;
  f.g.add(drops);

  // ── 잘라 본 콘크리트 한 덩이: 뒤쪽 시멘트풀 + 골재 + 앞쪽 시멘트풀(걷어 냄) ──
  const BK: [number, number] = [0.94, 0.24];
  const BW = 0.44;
  const BH = 0.3;
  f.S(boxG(BW, BH, 0.14, 0, BH / 2, -0.07), M.concrete, BK[0], 0, BK[1]);
  const front = new THREE.Mesh(boxG(BW * 0.5, BH, 0.12, BW * 0.25, BH / 2, 0.06), M.concrete);
  front.position.set(BK[0], 0, BK[1]);
  f.g.add(front);
  const NA = 34;
  const agg = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), NA);
  agg.frustumCulled = false;
  f.g.add(agg);
  const r2 = rng(91);
  const aggAt: { x: number; y: number; z: number; r: number }[] = [];
  for (let tries = 0; aggAt.length < NA && tries < 4000; tries++) {
    const r = aggAt.length < 14 ? 0.036 + r2() * 0.012 : 0.014 + r2() * 0.01;
    const x = (r2() - 0.5) * (BW - r * 2.2);
    const y = r * 1.1 + r2() * (BH - r * 2.2);
    if (aggAt.every((q) => Math.hypot(q.x - x, q.y - y) > (q.r + r) * 0.96)) aggAt.push({ x, y, z: 0.006, r });
  }
  const cols = [0x8f8a84, 0xa08c74, 0x6f6a66, 0xb0a490];
  aggAt.forEach((_, i) => agg.setColorAt(i, new THREE.Color(cols[i % 4]!).multiplyScalar(c.bright ? 1 : 0.7)));
  agg.count = aggAt.length;
  const dummy = new THREE.Object3D();
  const placeAgg = (k: number): void => {
    aggAt.forEach((q, i) => {
      dummy.position.set(BK[0] + q.x * (1 + 0.45 * k), q.y * (1 + 0.4 * k), BK[1] + q.z + 0.24 * k);
      dummy.rotation.set(i, i * 1.7, i * 0.6);
      dummy.scale.setScalar(q.r);
      dummy.updateMatrix();
      agg.setMatrixAt(i, dummy.matrix);
    });
    agg.instanceMatrix.needsUpdate = true;
  };
  placeAgg(0);

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let explode = 0;
  let expK = -1;
  let added = [true, true, true, true];
  let wc = 0.5;
  let cure = true;
  let mixT = 0;
  let fillK = 1;
  let slumpT = -1; // 원뿔 통을 들어 올린 뒤의 시간(초), 음수면 통이 씌워져 있음
  let slumpNow = -1;
  let running = false;
  let day = 28;
  let age = 28;
  let wet = 1;
  let curedDays = 28;
  let hist: [number, number][] = [];
  let drawT = 0;
  let ui: {
    ings: HTMLButtonElement[];
    slider: { input: HTMLInputElement; set(v: number): void };
    band: HTMLElement;
    slump: ReturnType<typeof bar>;
    agg: ReturnType<typeof bar>;
    str: ReturnType<typeof bar>;
    temp: ReturnType<typeof bar>;
    dayEl: HTMLElement;
    cure: HTMLButtonElement;
  } | null = null;

  const allIn = (): boolean => added.every(Boolean);
  const strength = (): number => strengthAt(age) * wcFactor(wc);
  /** 시험체가 얻을 세기(물을 계속 주고 0.4 일 때)를 1 로 본 막대 */
  const slumpGoal = (): number => (wc < 0.3 ? 0.12 : clamp01((wc - 0.3) / 0.4) * 0.85 + 0.08);

  // ── 세기 곡선 판(뒤쪽) ──
  const BX = 0.62;
  const BY = 0.72;
  const BZ = -0.56;
  const board = new Board(768, 448, 1.12, 0.653, (g, w, h) => {
    g.fillStyle = '#20252b';
    g.fillRect(0, 0, w, h);
    g.font = `900 34px ${FONT}`;
    g.fillStyle = '#f3f5f7';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(D.curveTitle, 28, 34);
    const x0 = 78;
    const y0 = h - 62;
    const X = (d: number): number => x0 + (d / DAYS) * (w - x0 - 34);
    const Y = (v: number): number => y0 - v * (y0 - 104);
    g.strokeStyle = '#8b96a1';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x0, 66);
    g.lineTo(x0, y0);
    g.lineTo(w - 24, y0);
    g.stroke();
    g.font = `800 24px ${FONT}`;
    g.fillStyle = '#c4ccd4';
    g.textAlign = 'center';
    g.fillText(D.axisStr, 40, 84);
    g.textAlign = 'right';
    g.fillText(D.axisDay, w - 22, y0 + 28);
    // 물을 준 콘크리트의 본보기 곡선(점선)과 7일·28일 점
    g.setLineDash([10, 9]);
    g.strokeStyle = '#7fb6d8';
    g.lineWidth = 4;
    g.beginPath();
    for (let d = 0; d <= DAYS; d++) g.lineTo(X(d), Y(strengthAt(d)));
    g.stroke();
    g.setLineDash([]);
    for (const [d, t] of [
      [7, D.c7],
      [28, D.c28]
    ] as const) {
      const v = strengthAt(d);
      g.strokeStyle = 'rgba(255,255,255,.28)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(d), Y(v));
      g.lineTo(X(d), y0);
      g.stroke();
      g.fillStyle = '#ffd54a';
      g.beginPath();
      g.arc(X(d), Y(v), 8, 0, Math.PI * 2);
      g.fill();
      g.textAlign = 'center';
      g.fillStyle = '#ffd54a';
      g.font = `900 24px ${FONT}`;
      g.fillText(fillIn(D.dayText, { 일: d }), X(d), y0 + 28);
      g.font = `800 23px ${FONT}`;
      if (d === 7) {
        g.textAlign = 'left';
        g.fillText(t, X(d) + 44, Y(v) + 28);
      } else {
        g.textAlign = 'right';
        g.fillText(t, X(d) + 60, Y(v) - 30);
      }
    }
    // 지금 굳히는 콘크리트
    if (hist.length > 1) {
      const dry = curedDays < 7;
      g.strokeStyle = dry ? '#ff9a6a' : '#7be08e';
      g.lineWidth = 7;
      g.lineJoin = 'round';
      g.beginPath();
      for (const [d, v] of hist) g.lineTo(X(d), Y(Math.min(1.02, v)));
      g.stroke();
      const last = hist[hist.length - 1]!;
      g.fillStyle = g.strokeStyle;
      g.beginPath();
      g.arc(X(last[0]), Y(Math.min(1.02, last[1])), 10, 0, Math.PI * 2);
      g.fill();
      g.font = `900 24px ${FONT}`;
      g.textAlign = 'right';
      g.fillText(dry ? D.curveDry : D.curveWet, w - 34, y0 - 24);
    }
  });
  const wb = f.W(BX, BY, BZ);
  board.mesh.position.set(wb[0], wb[1], wb[2]);
  board.mesh.rotation.y = s.yaw;
  c.kit.root.add(board.mesh);
  backCover(c, f, 1.12, 0.653, BX, BY, BZ);
  for (const dx of [-0.42, 0.42]) f.S(cylG(0.014, 0.014, BY - 0.3, 0, 0, 0, 8), M.steelDark, BX + dx, 0, BZ - 0.02);

  photoStand(c, s, top, { lx: -0.74, lz: -0.58, y: 0.76, width: 0.66 });

  // 모형 이름표
  [L.cement!, L.sand!, L.gravel!, L.water!].forEach((t, i) => f.label(t, TX[i]!, i % 2 ? 0.27 : 0.2, TZ + 0.03));
  f.label(L.paste!, 1.02, 0.37, 0.3);
  f.label(L.agg!, 0.8, 0.06, 0.56);
  light(c, f.W(0, 3.6, 1.6), f.W(0, 0.3, 0), { intensity: 85, angle: 0.44 });

  const paintUi = (): void => {
    if (!ui) return;
    ui.ings.forEach((b, i) => {
      b.classList.toggle('done', added[i]!);
      b.disabled = added[i]!;
    });
    ui.band.style.display = lab.easy ? '' : 'none';
    ui.slider.input.style.outline = '';
    ui.agg.set(allIn() ? 0.68 : 0, allIn() ? D.aggText : '');
    const k = slumpNow;
    ui.slump.set(k < 0 ? 0 : k, k < 0 ? '' : wc < 0.3 ? D.slumpNo : wc < 0.4 ? D.slumpLow : wc <= 0.6 ? D.slumpMid : D.slumpHigh, wc >= 0.4 && wc <= 0.6 ? 'rgba(63,191,106,.75)' : undefined);
    ui.str.set(strength(), '', curedDays >= 7 || day < 1 ? 'rgba(63,191,106,.75)' : 'rgba(232,116,60,.8)');
    const heat = running ? Math.exp(-Math.pow((day - 1.6) / 3.2, 2)) : 0;
    ui.temp.set(0.18 + heat * 0.5, running && heat > 0.2 ? D.tempText : '', 'rgba(232,116,60,.75)');
    ui.dayEl.textContent = fillIn(D.dayText, { 일: Math.floor(day) });
    paintToggle(ui.cure, cure, D.cureOn, D.cureOff);
  };
  /** 굳히기 앞으로 되돌림(재료는 그대로) */
  const unset = (): void => {
    running = false;
    day = 0;
    age = 0;
    wet = 1;
    curedDays = 0;
    hist = [];
    cracks.visible = false;
    board.redraw();
  };
  const resetAll = (): void => {
    script.stop();
    added = [false, false, false, false];
    wc = 0.5;
    ui?.slider.set(0.5);
    cure = false;
    slumpT = -1;
    slumpNow = -1;
    fillK = 0;
    unset();
    lab.res?.set('', '');
    paintUi();
  };
  const add = (i: number): void => {
    if (added[i]) return;
    added[i] = true;
    mixT = 1.2;
    sfx('blip');
    if (allIn()) {
      mixT = 2.4;
      lab.res?.set('info', D.mixed);
    }
    paintUi();
  };
  const doSlump = (): void => {
    if (!allIn()) return lab.res?.set('info', D.need);
    slumpT = 0;
    slumpNow = -1;
    if (wc < 0.3) lab.res?.set('bad', D.failDry);
    else lab.res?.set('info', wc < 0.4 ? D.slumpLow : wc <= 0.6 ? D.slumpMid : D.slumpHigh);
    paintUi();
  };
  const doSet = (): void => {
    if (!allIn()) return lab.res?.set('info', D.need);
    if (wc < 0.3) return lab.res?.set('bad', D.failDry);
    unset();
    running = true;
    lab.res?.set('', '');
    paintUi();
  };
  const finish = (): void => {
    running = false;
    const r = lab.res;
    if (!r) return;
    if (wc > 0.601) r.set('bad', D.failWet);
    else if (curedDays < 0.5) r.set('bad', D.failNoCure);
    else if (curedDays < 7) r.set('bad', D.shortCure);
    else if (wc < 0.399) r.set('info', `${D.stiff} ${D.after28}.`);
    else r.set('ok', `${D.success}. ${D.after28}.`);
    paintUi();
  };
  const script = new Script(
    [
      [0.4, () => add(0)],
      [0.9, () => add(1)],
      [1.4, () => add(2)],
      [1.9, () => add(3)],
      [3.8, () => doSlump()],
      [
        6.6,
        () => {
          cure = true;
          paintUi();
        }
      ],
      [7.0, () => doSet()]
    ],
    7.2
  );

  /** 오개념 고르기: 틀린 보기를 먼저 보인다 */
  const ask = (parent: HTMLElement, key: string, q: string, right: string, wrong: string, ok: string, why: string): void => {
    const box = el('div', 'sl-why');
    box.appendChild(el('p', '', q));
    const line = el('p', 'mk-exp-note');
    const mk = (t: string, good: boolean): HTMLButtonElement => {
      const b = btn(
        t,
        `${key}${good ? 'ok' : 'bad'}`,
        () => {
          box.querySelectorAll('button').forEach((o) => o.classList.remove('good', 'bad'));
          b.classList.add(good ? 'good' : 'bad');
          line.textContent = good ? ok : why;
          sfx(good ? 'ok' : 'wrong');
        },
        ''
      );
      return b;
    };
    line.setAttribute('role', 'status');
    box.append(mk(wrong, false), mk(right, true), line);
    parent.appendChild(box);
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: slotView(s, top, 2.8, 1.3),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D, () => paintUi());
      p.body.appendChild(el('div', 'sl-sec', `${D.ingTitle} · ${D.ratio}`));
      const pick = el('div', 'sl-row');
      const ings = D.ings.map((t, i) =>
        btn(t, `ing${i}`, () => {
          script.stop();
          add(i);
        })
      );
      pick.append(...ings);
      p.body.appendChild(pick);
      const slider = p.slider({
        label: D.wc,
        min: 0.25,
        max: 0.7,
        step: 0.05,
        value: 0.5,
        ends: D.wcEnds,
        format: (v) => v.toFixed(2),
        onInput: (v) => {
          script.stop();
          wc = v;
          slumpT = -1;
          slumpNow = -1;
          unset();
          lab.res?.set('', '');
          paintUi();
        }
      });
      // 초록 띠: 손잡이 길이(0.25~0.7) 가운데 0.4~0.6
      const band = el('div');
      const track = el('div');
      Object.assign(track.style, { position: 'relative', height: '7px', borderRadius: '4px', background: 'rgba(128,128,128,.2)', margin: '2px 8px 4px' });
      const green = el('i');
      Object.assign(green.style, { position: 'absolute', left: `${(0.15 / 0.45) * 100}%`, width: `${(0.2 / 0.45) * 100}%`, top: '0', bottom: '0', borderRadius: '4px', background: '#3fbf6a' });
      track.appendChild(green);
      band.append(track, el('p', 'mk-exp-note', D.band));
      p.body.appendChild(band);
      const cureB = btn(D.cureOff, 'cure', () => {
        cure = !cure;
        paintUi();
      });
      addRow(
        p.body,
        btn(D.slump, 'slump', () => {
          script.stop();
          doSlump();
        }),
        cureB,
        btn(
          D.set,
          'set',
          () => {
            script.stop();
            doSet();
          },
          'mk-btn mk-btn-primary'
        )
      );
      const dayEl = el('div', 'sl-count');
      p.body.appendChild(dayEl);
      const str = bar(p.body, D.strBar);
      const temp = bar(p.body, D.tempBar);
      const slump = bar(p.body, D.slumpBar);
      const aggB = bar(p.body, D.aggBar);
      ui = { ings, slider, band, slump, agg: aggB, str, temp, dayEl, cure: cureB };
      const foot = el('div');
      p.body.appendChild(foot);
      lab.bottom(
        foot,
        () => {
          resetAll();
          script.start();
          lab.res?.set('info', D.demo);
        },
        resetAll
      );
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      p.body.appendChild(el('div', 'sl-sec', D.think));
      ask(p.body, 'q1', D.q1, D.q1c[0]!, D.q1c[1]!, D.q1ok, D.failMisDry);
      ask(p.body, 'q2', D.q2, D.q2c[0]!, D.q2c[1]!, D.q2ok, D.failMis28);
      resetAll();
    },
    after: (_x, p) => {
      p.text(D.cards, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('faster'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, T, A_COLOR);
    },
    exit: () => {
      active = false;
      script.stop();
      lab.exit();
      ui = null;
      explode = 0;
      rest();
    }
  });
  /** 가만히 둘 때: 다 섞은 그릇, 알맞게 주저앉은 반죽, 28일 된 시험체 */
  const rest = (): void => {
    added = [true, true, true, true];
    fillK = 1;
    wc = 0.5;
    cure = true;
    running = false;
    day = age = curedDays = 28;
    wet = 1;
    hist = [];
    slumpT = 9;
    slumpNow = slumpGoal();
    cracks.visible = false;
    board.redraw();
  };
  rest();

  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, f.W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(T.part!, f.W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });

  const dry = new THREE.Color(0xc2c0ba);
  const fresh = new THREE.Color(0x77756f);
  let slumpShown = -9;
  return {
    update(dt, t) {
      script.update(dt);
      // 떼어 보기: 앞쪽 시멘트풀 → 골재
      const e = ease(Math.max(0, expK), explode, dt, 8);
      if (Math.abs(e - expK) > 1e-4) {
        expK = e;
        front.position.set(BK[0] + 0.06 * smooth(0, 0.5, e), 0, BK[1] + 0.4 * smooth(0, 0.5, e));
        placeAgg(smooth(0.5, 1, e));
      }
      // 재료 통과 그릇
      const n = added.filter(Boolean).length;
      heaps.forEach((h, i) => {
        const k = ease(h.scale.y, added[i] ? 0.25 : 1, dt, 5);
        h.scale.set(1, k, 1);
      });
      fillK = ease(fillK, n / 4, dt, 4);
      fill.visible = fillK > 0.02;
      const fh = 0.03 + 0.12 * fillK;
      const fr = 0.185 + (fh / 0.2) * 0.07;
      fill.scale.set(fr, fh, fr);
      fill.position.y = 0.03 + fh / 2;
      mixM.color.setHex(added[3] ? 0x85837d : 0xb8ac92);
      if (mixT > 0) {
        mixT -= dt;
        paddle.rotation.y += dt * 7;
      }
      // 슬럼프: 통이 위로 올라가 옆으로 비키고 반죽이 주저앉는다
      if (slumpT >= 0) slumpT += dt;
      const lift = slumpT < 0 ? 0 : smooth(0.2, 1.2, slumpT);
      const side = slumpT < 0 ? 0 : smooth(1.2, 1.9, slumpT);
      const down = slumpT < 0 ? 0 : smooth(1.7, 2.3, slumpT);
      coneMesh.position.set(CONE[0] + 0.02 * side, 0.012 + 0.34 * lift - 0.34 * down, CONE[1] + 0.02 - 0.3 * side);
      const sk = slumpT < 0 ? 0 : slumpGoal() * smooth(0.4, 1.7, slumpT);
      slumpMesh.visible = allIn();
      if (Math.abs(sk - slumpShown) > 0.002) {
        slumpShown = sk;
        shapeSlump(sk, wc < 0.3 ? smooth(0.4, 1.5, slumpT) : 0);
      }
      if (active && slumpT > 1.7 && slumpNow < 0) {
        slumpNow = slumpGoal();
        paintUi();
      }
      // 굳히기: 물기가 있는 만큼 나이를 먹는다
      if (running) {
        const dd = Math.min(DAYS - day, dt * RATE);
        day += dd;
        wet = cure ? 1 : wet * Math.exp(-dd / 3);
        age += dd * wet;
        if (cure) curedDays += dd;
        hist.push([day, strength()]);
        drawT -= dt;
        if (drawT <= 0) {
          drawT = 0.12;
          board.redraw();
          paintUi();
        }
        if (day >= DAYS - 1e-6) {
          board.redraw();
          finish();
        }
      }
      cylM.color.copy(fresh).lerp(dry, clamp01(age / 12)).multiplyScalar(c.bright ? 1 : 0.68);
      cracks.visible = day > 4 && curedDays < 7 && wet < 0.3;
      spec.visible = allIn();
      drops.visible = active && cure && running;
      if (drops.visible) {
        for (let i = 0; i < ND; i++) {
          const k = (t * 1.4 + i / ND) % 1;
          const a = i * 2.4;
          const rr = 0.03 + ((i * 37) % 10) * 0.009;
          dummy.position.set(CYL[0] + Math.cos(a) * rr, 0.6 - 0.27 * k * k - 0.01, CYL[1] + Math.sin(a) * rr);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          drops.setMatrixAt(i, dummy.matrix);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
