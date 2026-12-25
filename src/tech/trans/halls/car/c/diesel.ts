// car-diesel 「디젤 기관, 불꽃 없이 불이 붙어요」 — 둥근 받침 위에 투명 실린더 둘을 나란히: (왼쪽) 휘발유 기관(점화 플러그) · (오른쪽) 디젤 기관(연료 분사 노즐).
// 피스톤이 공기를 눌러 줄이면 공기가 뜨거워져(온도 막대·빛깔) 디젤 쪽은 연료를 뿜는 순간 스스로 불이 붙는다. 값 표 T2-065 ~ T2-071.
// 체험: 손잡이로 누르는 정도(처음 부피 ~ 20분의 1)를 정하고 「연료 뿜기」·「점화 플러그」. 15분의 1 안팎 넘게 눌러야 붙는다(R-02, 체험용 문턱).
//   실패 셋: 덜 눌렀다(공기가 덜 뜨거워 안 붙음) · 디젤에 점화 플러그를 누름(없음) · 휘발유 쪽에 연료 뿜기를 누름(불꽃으로 붙이는 기관).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, el, levelRow, infoInto, ease, clamp01, lerp, slotView, C_COLOR, MIX } from '../common';
import { DIESEL, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type ExperienceCtx, resultScroll, makeBase, seal, box, cyl, labels, registerStation, lod } from './base';

const RATIOS = [1, 5, 10, 15, 20];
/** 불이 붙는 문턱(체험용) */
const IGNITE = 15;
const X_G = -0.48;
const X_D = 0.48;
const Y_FLOOR = 0.2;
const Y_HEAD = 0.78;
const COL = Y_HEAD - Y_FLOOR - 0.06;

/** 눌린 정도(처음 부피의 몇 분의 1) → 온도(0 ~ 1). 15분의 1 부터 불이 붙는 선(0.8)을 넘는다(체험용) */
function temp(r: number): number {
  const v = [0.08, 0.45, 0.66, 0.86, 1.0];
  const x = Math.min(20, Math.max(1, r));
  for (let i = 0; i < 4; i++) {
    if (x <= RATIOS[i + 1]!) return lerp(v[i]!, v[i + 1]!, (x - RATIOS[i]!) / (RATIOS[i + 1]! - RATIOS[i]!));
  }
  return 1;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowC);
  const { g, fixed, top } = b;
  g.scale.setScalar(1.2);

  // ── 틀: 바닥 판 + 엔진 받침 둘 ──
  fixed.add(box(1.6, 0.04, 0.5, M.steelDark, 0, 0.02, 0));
  for (const x of [X_G, X_D]) {
    fixed.add(box(0.36, 0.14, 0.3, M.steel, x, 0.11, 0));
    fixed.add(cyl(0.125, 0.04, M.steelDark, x, 0.2, 0, 'y', 20));
    // 머리(위 덮개)
    fixed.add(cyl(0.125, 0.06, M.steel, x, Y_HEAD + 0.03, 0, 'y', 20));
    // 공기 통로(왼쪽 위로 휘어 나감)
    fixed.add(cyl(0.028, 0.2, M.alu, x - 0.17, Y_HEAD + 0.05, 0, 'x', 10));
    fixed.add(cyl(0.028, 0.16, M.alu, x - 0.26, Y_HEAD - 0.03, 0, 'y', 10));
  }
  // 휘발유: 점화 플러그(흰 몸 + 크롬 끝)
  fixed.add(cyl(0.022, 0.1, M.white, X_G, Y_HEAD + 0.11, 0, 'y', 10));
  fixed.add(cyl(0.012, 0.05, M.chrome, X_G, Y_HEAD + 0.19, 0, 'y', 8));
  // 디젤: 분사 노즐(크롬 몸) + 연료관(붉은 관)
  fixed.add(cyl(0.026, 0.1, M.chrome, X_D, Y_HEAD + 0.11, 0, 'y', 10));
  fixed.add(cyl(0.014, 0.16, M.red, X_D + 0.08, Y_HEAD + 0.17, 0, 'x', 8));
  fixed.add(cyl(0.014, 0.08, M.red, X_D + 0.16, Y_HEAD + 0.13, 0, 'y', 8));
  fixed.add(box(0.1, 0.05, 0.07, M.redDark, X_D + 0.19, Y_HEAD + 0.08, 0));
  // 투명 통 둘레 테두리 두 개씩(재질 하나로 합침)
  for (const x of [X_G, X_D]) {
    fixed.add(cyl(0.128, 0.012, M.chrome, x, Y_FLOOR + 0.03, 0, 'y', 20));
    fixed.add(cyl(0.128, 0.012, M.chrome, x, Y_HEAD - 0.01, 0, 'y', 20));
  }
  // 투명 통(유리)
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfdcf0, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  const glass = [X_G, X_D].map((x) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, Y_HEAD - Y_FLOOR, 24, 1, true), glassMat);
    m.position.set(x, (Y_HEAD + Y_FLOOR) / 2, 0);
    return m;
  });
  g.add(...glass);

  // ── 움직이는 것: 피스톤(+연결봉), 안의 공기(빛깔), 불꽃, 불꽃 튀기, 분사 ──
  const gasMat = [X_G, X_D].map((_, i) => new THREE.MeshStandardMaterial({ color: i === 0 ? MIX : 0xbfe6ff, transparent: true, opacity: 0.38, roughness: 0.2, depthWrite: false, emissive: 0xff5a1a, emissiveIntensity: 0 }));
  const gas = [X_G, X_D].map((x, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 1, 20), gasMat[i]);
    m.position.set(x, 0.5, 0);
    return m;
  });
  const pist = [X_G, X_D].map((x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.3, 0);
    const head = cyl(0.115, 0.06, M.steelDark, 0, 0, 0, 'y', 20);
    const ring = cyl(0.118, 0.012, M.steelDark, 0, 0.015, 0, 'y', 20);
    const pin = cyl(0.026, 0.2, M.chrome, 0, -0.12, 0, 'y', 8);
    p.add(head, ring, pin);
    g.add(p);
    return p;
  });
  g.add(...gas);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  const flame = [X_G, X_D].map((x) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), flameMat);
    m.position.set(x, Y_HEAD - 0.1, 0);
    m.visible = false;
    g.add(m);
    return m;
  });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), sparkMat);
  spark.position.set(X_G, Y_HEAD - 0.03, 0);
  spark.visible = false;
  g.add(spark);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, depthWrite: false });
  const spray = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 14, 1, true), sprayMat);
  spray.position.set(X_D, Y_HEAD - 0.16, 0);
  spray.rotation.x = Math.PI;
  spray.visible = false;
  g.add(spray);

  // ── 이름표 ──
  labels(b, [
    { text: DIESEL.engines[0]!, pos: [X_G, 1.2, 0.2] },
    { text: DIESEL.engines[1]!, pos: [X_D, 1.2, 0.2] },
    { text: DIESEL.labels.plug, pos: [X_G, 1.08, 0.2] },
    { text: DIESEL.labels.nozzle, pos: [X_D, 1.08, 0.2] },
    { text: DIESEL.labels.piston, pos: [X_D, 0.25, 0.22] },
    { text: DIESEL.labels.cylinder, pos: [X_D + 0.0, 0.46, 0.22] },
    { text: DIESEL.labels.air, pos: [X_G - 0.2, 0.72, 0.2] }
  ], 0.036);
  tags.add(DIESEL.title, b.W(0, top + 1.7, 0), { yaw: s.yaw, color: C_COLOR });
  if (DIESEL.part) tags.add(DIESEL.part, b.W(0, top + 1.48, 0), { yaw: s.yaw, color: C_COLOR });
  seal(b);

  // ── 상태 ──
  let easy = true;
  let target = 1; // 0 휘발유, 1 디젤
  let si = 0;
  let pistonK = [0, 0]; // 표시 중인 눌림(0~1: 처음 ~ 20분의 1)
  let flameT = [-1, -1];
  let sprayT = -1;
  let sparkT = -1;
  let res: ReturnType<typeof resultScroll> | null = null;
  let slider: { set(v: number): void } | null = null;
  let tBar: HTMLElement | null = null;
  let tBand: HTMLElement | null = null;
  let tOut: HTMLElement | null = null;
  let tgSeg: { set(i: number): void } | null = null;
  let demoT = -1;
  let inExp = false;

  const ratioOf = (i: number): number => RATIOS[i]!;
  const gasRatio = (r: number): number => 1 + (r - 1) * 0.45;
  /** 눌림 정도 → 공기 기둥 길이 */
  const colOf = (r: number): number => COL / r;
  const setPiston = (which: number, r: number): void => {
    const col = colOf(r);
    const yTop = Y_HEAD - 0.01;
    const yp = yTop - col;
    pist[which]!.position.y = yp - 0.03;
    gas[which]!.scale.y = Math.max(0.01, col);
    gas[which]!.position.y = yp + col / 2;
  };
  const paintTemp = (): void => {
    const k = temp(ratioOf(si));
    if (tBar) tBar.style.width = `${Math.round(k * 100)}%`;
    if (tBand) tBand.style.display = easy ? '' : 'none';
    if (tOut) tOut.textContent = '';
  };
  const reset = (): void => {
    flameT = [-1, -1];
    sprayT = -1;
    sparkT = -1;
    demoT = -1;
    flame.forEach((f) => (f.visible = false));
    spray.visible = false;
    spark.visible = false;
    res?.set('', '');
  };
  const setSq = (i: number): void => {
    si = i;
    slider?.set(i);
    paintTemp();
  };
  const doSpray = (): void => {
    if (target === 0) {
      res?.set('bad', DIESEL.exp.failGasSpray);
      return;
    }
    sprayT = 0;
    const r = ratioOf(si);
    if (r >= IGNITE) {
      flameT[1] = 0;
      res?.set('ok', DIESEL.exp.success);
    } else res?.set('bad', DIESEL.exp.failLow);
  };
  const doPlug = (): void => {
    if (target === 1) {
      res?.set('bad', DIESEL.exp.failPlug);
      return;
    }
    sparkT = 0;
    flameT[0] = 0;
    res?.set('info', DIESEL.exp.gasOk);
  };

  const exp = new Exp({
    title: DIESEL.title,
    line: DIESEL.line,
    desc: DIESEL.desc,
    view: slotView(s, top, 3.1, 1.5),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      inExp = true;
      levelRow(p, DIESEL.exp.easy, DIESEL.exp.normal, (e) => {
        easy = e;
        paintTemp();
      });
      p.text(DIESEL.exp.how);
      tgSeg = p.choices(DIESEL.engines, (i) => {
        target = i;
        res?.set('', '');
      }, target);
      slider = p.slider({
        label: DIESEL.exp.squeeze,
        min: 0,
        max: 4,
        step: 1,
        value: si,
        format: (v) => DIESEL.exp.steps[v]!,
        onInput: (v) => {
          si = v;
          reset();
          paintTemp();
        }
      });
      // 온도 막대(쉬움에서는 불이 붙는 범위 띠)
      const wrap = el('div', 'mk-exp-meter');
      wrap.innerHTML = `<span><span></span><output></output></span><i style="position:relative"><b></b><u style="position:absolute;top:0;bottom:0;left:80%;right:0;background:rgba(255,160,40,.4);border-left:2px solid #ffb02e;pointer-events:none"></u></i>`;
      (wrap.querySelector('span > span') as HTMLElement).textContent = DIESEL.labels.temp;
      tBar = wrap.querySelector('b') as HTMLElement;
      tBand = wrap.querySelector('u') as HTMLElement;
      tOut = wrap.querySelector('output') as HTMLElement;
      p.body.appendChild(wrap);
      const row = el('div', 'cr-row');
      const plug = el('button', 'mk-btn', DIESEL.exp.plug);
      plug.type = 'button';
      plug.addEventListener('click', () => {
        demoT = -1;
        doPlug();
      });
      const sp = el('button', 'mk-btn mk-btn-primary', DIESEL.exp.spray);
      sp.type = 'button';
      sp.addEventListener('click', () => {
        demoT = -1;
        doSpray();
      });
      row.append(plug, sp);
      p.body.appendChild(row);
      res = resultScroll(p.body);
      const r2 = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        target = 1;
        tgSeg?.set(1);
        setSq(0);
        demoT = 0;
        res?.set('info', DIESEL.exp.demo);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        reset();
        setSq(0);
      });
      r2.append(dm, again);
      p.body.appendChild(r2);
      p.text(`${DIESEL.exp.pumpCard} ${DIESEL.exp.threshold}`, 'mk-exp-note');
      p.text(DIESEL.modelNote, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      paintTemp();
    },
    after: (_x, p) => infoInto(p, STATIONS[DIESEL.id], C_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        demoT += dt;
        // 천천히 눌러 올리다가 마지막에 연료를 뿜는다
        const stepAt = [0.8, 1.6, 2.4, 3.2];
        for (let k = 0; k < 4; k++) if (demoT >= stepAt[k]! && si < k + 1) setSq(k + 1);
        if (demoT > 4.4) {
          demoT = -1;
          doSpray();
        }
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      reset();
      si = 0;
      target = 1;
    }
  });
  registerStation(c, b, exp, top + 1.55, DIESEL.title, DIESEL.desc);
  setPiston(0, 1);
  setPiston(1, 1);

  return {
    update(dt, t) {
      lod(c, b, 8);
      const r = ratioOf(si);
      // 피스톤은 눌림 쪽으로 부드럽게(보이는 값 pistonK 는 비율의 로그)
      const want = Math.log(r);
      for (let w = 0; w < 2; w++) {
        let goal = w === 0 ? Math.log(gasRatio(r)) : want;
        // 불이 붙으면 폭발이 피스톤을 밀어 내린다
        if (flameT[w]! > 0.3 && flameT[w]! < 1.3) goal *= 0.4;
        pistonK[w] = ease(pistonK[w]!, goal, dt, 6);
        setPiston(w, Math.exp(pistonK[w]!));
        // 공기 빛깔: 눌릴수록 붉게 뜨거워진다
        const rr = Math.exp(pistonK[w]!);
        const tk = temp(w === 0 ? Math.max(1, (rr - 1) / 0.45 + 1) : rr);
        const hot = w === 1 ? tk : tk * 0.45;
        gasMat[w]!.emissiveIntensity = hot * 1.6;
        gasMat[w]!.color.setHex(w === 0 ? MIX : 0xbfe6ff).lerp(new THREE.Color(0xff7a2a), hot * 0.65);
        gasMat[w]!.opacity = 0.34 + hot * 0.25;
      }
      // 불꽃 튀기·분사·불꽃
      if (sparkT >= 0) {
        sparkT += dt;
        spark.visible = sparkT < 0.3 && Math.floor(sparkT * 30) % 2 === 0;
        if (sparkT > 0.3) sparkT = -1;
      }
      if (sprayT >= 0) {
        sprayT += dt;
        spray.visible = sprayT < 0.6;
        const k = clamp01(sprayT / 0.25);
        spray.scale.set(0.6 + k * 0.5, 0.4 + k * 0.8, 0.6 + k * 0.5);
        if (sprayT > 0.6) sprayT = -1;
      }
      for (let w = 0; w < 2; w++) {
        if (flameT[w]! >= 0) {
          flameT[w] = flameT[w]! + dt;
          const ft = flameT[w]!;
          const delay = w === 1 ? 0.2 : 0.05;
          const on = ft > delay && ft < delay + 1.3;
          flame[w]!.visible = on;
          if (on) {
            const q = (ft - delay) / 1.3;
            const col = Math.max(gas[w]!.scale.y, 0.16);
            flame[w]!.position.y = Y_HEAD - 0.01 - col / 2;
            flame[w]!.scale.set(1, col / 0.2, 1);
            flameMat.opacity = 1.0 * (1 - q * q * q);
            flame[w]!.scale.multiplyScalar(0.9 + Math.sin(ft * 40) * 0.05);
          }
          if (ft > delay + 1.3) flameT[w] = -1;
        }
      }
      void t;
      void inExp;
    },
    dispose() {
      exp.exit();
    }
  };
}
