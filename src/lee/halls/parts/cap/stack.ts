// parts-capacitor-stack ★ 「쌓는 콘덴서 체험」(지금): 쌀알과 견준 실물 크기 전시 + 사람 키만 한 단면 모형 + 층 쌓기 체험.
// 체험: 유전체 시트와 전극(왼쪽·오른쪽 번갈아)을 한 층씩 쌓고 → 구워 굳히기 → 양 끝 단자 → 전기 넣기. 층(전극 4장 / 8장)이 늘수록 마주 보는 칸이 늘어 담는 양이 늘어난다.
// 틀렸을 때 까닭을 보여 준다: 전극 연달아(사이에 유전체 없음) / 같은 쪽 전극만 / 시트가 너무 얇음. 시트 두께 슬라이더: 얇을수록 같은 크기 틀에 더 많은 전극이 들어간다(체험 숫자는 모두 모형 값).
// 실제 값은 값 표에 있는 것만: 가로 1.0 mm · 세로 0.5 mm · 500~600층(삼성전기 글). 모형 크기의 「실제의 ○배」는 쓰지 않는다(층을 줄여 두껍게 그렸으므로 「아주 크게 키운 모형」).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, canvasTex, clamp01, light, person, smooth } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { Demo, demoButton, head, tail } from './ui';

const SX = 15.4;
const SZ = 8.2;
const PX = 14.8;
const PZ = 8.7;
const PLAT_H = 0.3;
const BASE_TOP = PLAT_H + 0.1;
/** 단면 모형 배율: 같은 크기 틀(1.55 → 약 2.1 m)이 사람 키를 넘게 키운다 */
const K = 1.35;
export const STACK_STATION: [number, number] = [PX, 11.7];
const SW = 1.6;
const SD = 0.9;
const EW = 1.38;
const TE = 0.05;
const H_FRAME = 1.55;
const MAXL = 28;
const THIN = 0.065;

type L = 'S' | 'L' | 'R';

interface Info {
  n: number;
  pairs: number;
  touch: Set<number>;
  same: Set<number>;
  startsSheet: boolean;
  endsSheet: boolean;
}

export function buildStack(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.stack;
  boxPlinth(c, PX, PZ, 3.5, 2.7, PLAT_H, true);

  // 단면 모형 묶음: 원점 = 받침판 윗면 가운데, K 배로 키운다(안쪽 좌표는 키우기 전 값)
  const SG = new THREE.Group();
  SG.position.set(SX, BASE_TOP, SZ);
  SG.scale.setScalar(K);
  c.kit.root.add(SG);
  // 받침판과 틀(같은 크기)
  const base = new THREE.Mesh(new THREE.BoxGeometry((SW + 0.5) * K, 0.1, (SD + 0.4) * K), c.M.caseGrey);
  base.position.set(SX, PLAT_H + 0.05, SZ);
  c.statics.add(base);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(SW + 0.34, H_FRAME, SD + 0.14)), new THREE.LineBasicMaterial({ color: c.bright ? 0xc87533 : 0xf0b27a }));
  frame.position.set(0, H_FRAME / 2, 0);
  SG.add(frame);

  // 층: 시트(세라믹) · 전극(니켈 판) 인스턴스
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.02, emissive: 0xff7a20, emissiveIntensity: 0 });
  const elecMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.85 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const sheets = new THREE.InstancedMesh(unit, sheetMat, MAXL);
  const elecs = new THREE.InstancedMesh(unit, elecMat, MAXL);
  sheets.frustumCulled = elecs.frustumCulled = false;
  sheets.castShadow = elecs.castShadow = true;
  SG.add(sheets, elecs);
  // 단자(양 끝)
  const termMat = c.M.nickel;
  const termL = new THREE.Mesh(unit, termMat);
  const termR = new THREE.Mesh(unit, termMat);
  termL.visible = termR.visible = false;
  SG.add(termL, termR);
  // 사람 견줌 모형(키 1.7 m) — 단면 모형 오른쪽 뒤
  const man = person(c.M.mannequin, 1.7);
  man.position.set(SX + 2.15, PLAT_H, SZ - 0.35);
  man.rotation.y = -0.5;
  c.statics.add(man);
  // 불 밝힘(굽는 빛)
  const warm = emissive(0xff7a20, 0);
  void warm;

  // ───────── 실물 크기 전시 + 쌀알 비교 ─────────
  const CASE_X = 12.4;
  const CASE_Z = 9.4;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.8, 24), c.M.plinth);
  col.position.set(CASE_X, PLAT_H + 0.4, CASE_Z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 24), c.M.plinthTop);
  top.position.set(CASE_X, PLAT_H + 0.82, CASE_Z);
  c.statics.add(col, top);
  c.kit.collider.addCircle(CASE_X, CASE_Z, 0.5);
  const topY = PLAT_H + 0.84;
  // 쌀알(실제 크기 그대로: 길쭉한 알갱이 하나)
  const rice = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), c.M.white);
  rice.scale.set(0.0033, 0.0015, 0.0015);
  rice.position.set(CASE_X - 0.09, topY + 0.0016, CASE_Z);
  rice.rotation.y = 0.4;
  // 콘덴서(가로 1.0 mm × 세로 0.5 mm 그대로)
  const mlcc = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.0005, 0.0005), c.M.ceramic);
  mlcc.position.set(CASE_X + 0.09, topY + 0.00026, CASE_Z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0028, 8, 28), c.M.copper);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(CASE_X + 0.09, topY + 0.004, CASE_Z);
  const ring2 = ring.clone();
  ring2.position.set(CASE_X - 0.09, topY + 0.004, CASE_Z);
  c.statics.add(rice, mlcc, ring, ring2);
  // 비교 그림판(같은 배율로 키운 그림)
  const diag = canvasTex(768, 480, (g) => {
    g.fillStyle = '#0f151d';
    roundRect(g, 0, 0, 768, 480, 28);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 38px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.diagTitle, 384, 46);
    const k = 52; // 1 mm 를 52 px 로 키운 그림
    g.fillStyle = '#f2efe6';
    g.beginPath();
    g.ellipse(250, 215, (6.5 * k) / 2, (2.9 * k) / 2, -0.08, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c9a77c';
    roundRect(g, 625 - 1.0 * k / 2, 215 - 0.5 * k / 2, 1.0 * k, 0.5 * k, 3);
    g.fill();
    g.strokeStyle = '#ffb060';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(625, 215, 26, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `800 34px ${FONT}`;
    g.fillText(T.tagRice, 250, 330);
    g.fillText(T.diagMlcc, 600, 330);
    g.fillStyle = '#ffd9a8';
    g.font = `700 28px ${FONT}`;
    g.fillText(T.tagRealNote, 384, 400);
    g.fillStyle = '#9fb0c4';
    g.font = `600 26px ${FONT}`;
    g.fillText(T.diagCap, 384, 446);
  });
  const diagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.656), new THREE.MeshBasicMaterial({ map: diag, toneMapped: false }));
  diagMesh.position.set(CASE_X, PLAT_H + 1.45, CASE_Z + 0.55);
  diagMesh.rotation.x = -0.12;
  c.kit.root.add(diagMesh);
  for (const dx of [-0.45, 0.45]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), c.M.frame);
    leg.position.set(CASE_X + dx, PLAT_H + 0.52, CASE_Z + 0.6);
    c.statics.add(leg);
  }
  c.kit.collider.addBox(CASE_X, CASE_Z + 0.6, 0.55, 0.15);

  tags.push(
    { text: T.tagReal, pos: [CASE_X, topY + 0.26, CASE_Z], color: 0xffb060 },
    { text: T.tagScale, pos: [PX, PLAT_H + 0.02, PZ + 2.45], pitch: 0.6, color: 0x8a9aa0 },
    { text: T.tagFrame, pos: [SX, BASE_TOP + H_FRAME * K + 0.17, SZ], color: 0xc87533 },
    { text: T.tagPerson, pos: [SX + 2.15, PLAT_H + 0.02, SZ + 0.6], pitch: 0.6, color: 0x8a9aa0 },
    { text: T.tagTermL, pos: [SX - 1.75, BASE_TOP + 0.75, SZ + 0.85], color: 0x9aa3ac, to: [SX - (SW / 2 + 0.06) * K, BASE_TOP + 0.3, SZ + 0.3] },
    { text: T.tagTermR, pos: [SX + 1.75, BASE_TOP + 0.75, SZ + 0.85], color: 0x9aa3ac, to: [SX + (SW / 2 + 0.06) * K, BASE_TOP + 0.3, SZ + 0.3] }
  );
  light(c, [SX + 1.5, 5.9, SZ + 4.0], [SX, 1.0, SZ], { intensity: 240, angle: 0.5, lens: 'cool', color: 0xeef5ff, shadow: true });
  light(c, [CASE_X + 0.8, 5.9, CASE_Z + 2], [CASE_X, 1.1, CASE_Z], { intensity: 160, angle: 0.32, lens: 'cool', color: 0xeef5ff });

  // ───────── 상태 ─────────
  let goal = 4;
  let tsV = 12; // 시트 두께 = tsV / 100 (모형 값)
  let layers: L[] = [];
  let stage = 0; // 0 쌓기, 1 구움, 2 단자, 3 전기
  let powerOk = false;
  let dropT = 1;
  let bakeT = 0; // 구운 빛(1 → 0)
  let termK = 0;
  let termGoal = 0;
  let breakdown = 0;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let mCap: { set(k: number, text?: string): void } | null = null;
  let mFit: { set(k: number, text?: string): void } | null = null;
  let mLay: { set(k: number, text?: string): void } | null = null;
  let thickSlider: { set(v: number): void } | null = null;
  let seg: { set(i: number): void } | null = null;
  const demo = new Demo();
  const ts = (): number => tsV / 100;

  const analyze = (): Info => {
    const touch = new Set<number>();
    const same = new Set<number>();
    let pe = -1;
    let sheetBetween = false;
    let pairs = 0;
    let n = 0;
    layers.forEach((l, i) => {
      if (l === 'S') {
        if (pe >= 0) sheetBetween = true;
        return;
      }
      n++;
      if (pe >= 0) {
        if (!sheetBetween) {
          touch.add(pe);
          touch.add(i);
        } else if (layers[pe] === l) {
          same.add(pe);
          same.add(i);
        } else pairs++;
      }
      pe = i;
      sheetBetween = false;
    });
    return { n, pairs, touch, same, startsSheet: layers[0] === 'S', endsSheet: layers[layers.length - 1] === 'S' };
  };

  const colorFor = new THREE.Color();
  const rebuild = (): void => {
    const info = analyze();
    const m4 = new THREE.Matrix4();
    let y = 0;
    let si = 0;
    let ei = 0;
    const t = ts();
    layers.forEach((l, i) => {
      const h = l === 'S' ? t : TE;
      const drop = i === layers.length - 1 ? (1 - smooth(0, 1, dropT)) * 0.9 : 0;
      if (l === 'S') {
        m4.compose(new THREE.Vector3(0, y + h / 2 + drop, 0), new THREE.Quaternion(), new THREE.Vector3(SW, h, SD));
        sheets.setMatrixAt(si, m4);
        sheets.setColorAt(si, colorFor.set(0xd9b98a));
        si++;
      } else {
        // 왼쪽 전극은 왼쪽 끝(왼쪽 단자)까지, 오른쪽 전극은 오른쪽 끝까지 닿고 반대쪽 끝에는 닿지 않는다
        const cx = l === 'L' ? -(SW - EW) / 2 : (SW - EW) / 2;
        m4.compose(new THREE.Vector3(cx, y + h / 2 + drop, 0), new THREE.Quaternion(), new THREE.Vector3(EW, h, SD - 0.06));
        elecs.setMatrixAt(ei, m4);
        let cc = 0x9aa3ac;
        if (info.touch.has(i)) cc = 0xff2a2a;
        else if (info.same.has(i)) cc = 0xffa020;
        else if (powerOk) cc = l === 'L' ? 0xff5a5a : 0x3a8cff;
        elecs.setColorAt(ei, colorFor.set(cc));
        ei++;
      }
      y += h;
    });
    for (let i = si; i < MAXL; i++) sheets.setMatrixAt(i, m4.makeScale(0, 0, 0));
    for (let i = ei; i < MAXL; i++) elecs.setMatrixAt(i, m4.makeScale(0, 0, 0));
    sheets.count = MAXL;
    elecs.count = MAXL;
    sheets.instanceMatrix.needsUpdate = true;
    elecs.instanceMatrix.needsUpdate = true;
    if (sheets.instanceColor) sheets.instanceColor.needsUpdate = true;
    if (elecs.instanceColor) elecs.instanceColor.needsUpdate = true;
    totalH = y;
  };
  let totalH = 0;
  const hintNext = (): string => {
    const N = T.nextHint;
    if (stage === 1) return N.term;
    if (stage === 2) return N.power;
    if (stage === 3) return N.done;
    const info = analyze();
    if (!layers.length) return N.start;
    const last = layers[layers.length - 1]!;
    if (last === 'S') {
      if (info.n >= goal) return N.bake;
      // 다음 전극 쪽
      let lastE: L | null = null;
      for (let i = layers.length - 1; i >= 0; i--) if (layers[i] !== 'S') { lastE = layers[i]!; break; }
      return lastE === 'L' ? N.right : N.left;
    }
    return info.n >= goal ? N.topSheet : N.sheet;
  };
  const say = (big: string, title: string, note: string): void => card?.set(big, title, note);
  const faultText = (info: Info): string | null => (info.touch.size ? T.errTouch : info.same.size ? T.errSame : null);

  const update = (): void => {
    const info = analyze();
    const pairs = stage >= 3 && !powerOk ? 0 : info.pairs;
    const capV = (pairs * (0.12 / ts())) / 16.8;
    mCap?.set(clamp01(capV), T.capNow(Math.round(pairs * (0.12 / ts()) * 10)));
    const fit = Math.max(0, Math.floor((H_FRAME - ts()) / (ts() + TE)));
    mFit?.set(clamp01(fit / 14), `${fit}`);
    mLay?.set(clamp01(info.n / goal), T.progress(info.n, goal));
    rebuild();
  };
  const addLayer = (l: L): void => {
    if (stage > 0) {
      say('!', T.errTitle, T.errBaked);
      return;
    }
    if (layers.length >= MAXL - 1 || analyze().n >= 13 + (l === 'S' ? 1 : 0)) return;
    layers.push(l);
    dropT = 0;
    update();
    const info = analyze();
    const f = faultText(info);
    if (f) say('!', T.errTitle, f);
    else say('→', T.nextTitle, hintNext());
  };
  const undo = (): void => {
    if (stage > 0 || !layers.length) return;
    layers.pop();
    dropT = 1;
    update();
    const f = faultText(analyze());
    if (f) say('!', T.errTitle, f);
    else say('→', T.nextTitle, hintNext());
  };
  const reset = (): void => {
    demo.stop();
    layers = [];
    stage = 0;
    powerOk = false;
    termGoal = 0;
    bakeT = 0;
    breakdown = 0;
    dropT = 1;
    update();
    say('→', T.nextTitle, hintNext());
  };
  const bake = (): void => {
    if (stage > 0) return;
    const info = analyze();
    const f = faultText(info);
    if (f) return say('!', T.errTitle, f);
    if (!info.startsSheet || !info.endsSheet) return say('!', T.errTitle, T.errTop);
    if (info.n !== goal) return say('!', T.errTitle, T.errCount(info.n, goal));
    stage = 1;
    bakeT = 1;
    say('→', T.nextTitle, hintNext());
  };
  const term = (): void => {
    if (stage < 1) return say('!', T.errTitle, T.errOrder[0]!);
    if (stage >= 2) return;
    stage = 2;
    termGoal = 1;
    say('→', T.nextTitle, hintNext());
  };
  const power = (): void => {
    if (stage < 1) return say('!', T.errTitle, T.errOrder[0]!);
    if (stage < 2) return say('!', T.errTitle, T.errOrder[1]!);
    evalPower();
  };
  const evalPower = (): void => {
    const info = analyze();
    if (ts() < THIN) {
      stage = 2;
      powerOk = false;
      breakdown = 1;
      update();
      return say('!', T.errTitle, T.errThin);
    }
    const f = faultText(info);
    if (f) {
      stage = 2;
      powerOk = false;
      update();
      return say('!', T.errTitle, f);
    }
    stage = 3;
    powerOk = true;
    update();
    say('✓', T.okTitle, `${T.result(info.n, info.pairs)} ${T.fitNote}`);
  };

  /** 처음 보이는 모양: 완성된 전극 4장 모형(전시) — 체험을 열면 빈 받침판에서 시작한다 */
  function showPiece(): void {
    layers = ['S', 'L', 'S', 'R', 'S', 'L', 'S', 'R', 'S'];
    stage = 3;
    powerOk = true;
    termGoal = 1;
    termK = 1;
    bakeT = 0;
    breakdown = 0;
    dropT = 1;
    update();
  }

  const runDemo = (): void => {
    reset();
    const steps: [number, () => void][] = [];
    let t = 0.5;
    const at = (f: () => void, dt = 0.7): void => {
      steps.push([t, f]);
      t += dt;
    };
    at(() => addLayer('S'));
    for (let i = 0; i < goal; i++) {
      at(() => addLayer(i % 2 ? 'R' : 'L'));
      at(() => addLayer('S'));
    }
    at(bake, 1.6);
    at(term, 1.4);
    at(power, 2.0);
    demo.start(steps);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T, CAP.common.kickerNow);
      seg = x.panel.choices(T.levels, (i) => {
        goal = i === 0 ? 4 : 8;
        reset();
      }, goal === 4 ? 0 : 1);
      demoButton(x, runDemo);
      x.panel.button(T.btnSheet, () => addLayer('S'));
      x.panel.button(T.btnLeft, () => addLayer('L'));
      x.panel.button(T.btnRight, () => addLayer('R'));
      x.panel.button(T.btnUndo, undo);
      x.panel.button(T.btnBake, bake);
      x.panel.button(T.btnTerm, term);
      x.panel.button(T.btnPower, power, true);
      x.panel.button(CAP.common.reset, reset);
      thickSlider = x.panel.slider({
        label: T.thick,
        min: 5,
        max: 20,
        step: 1,
        value: tsV,
        ends: T.thickEnds,
        format: () => '',
        onInput: (v) => {
          tsV = v;
          if (stage >= 2) evalPower();
          else update();
        }
      });
      mLay = x.panel.meter(T.meterLayers);
      mCap = x.panel.meter(T.meterCap);
      mFit = x.panel.meter(T.meterFit);
      card = x.panel.card();
      tail(x, T);
      reset();
      termK = 0;
      focusFit(x, { pos: [SX + 0.2, 2.0, SZ + 4.9], target: [SX, 1.15, SZ] });
      x.setOrbitLimits(2.8, 8);
    },
    update(dt: number) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      card = null;
      mCap = mFit = mLay = null;
      thickSlider = null;
      seg = null;
      goal = 4;
      tsV = 12;
      showPiece();
    }
  };
  void thickSlider;
  void seg;
  c.kit.station({ id: 'parts-capacitor-stack', title: T.title, pos: STACK_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.6, bubbleY: 2.4, desc: T.desc, experience: exp });
  // 처음 보이는 모양: 완성된 4장 모형(전시) — 체험을 열면 빈 틀에서 시작한다
  showPiece();

  return {
    update(dt) {
      if (dropT < 1) {
        dropT = Math.min(1, dropT + dt * 2.4);
        rebuild();
      }
      termK += (termGoal - termK) * Math.min(1, dt * 4);
      if (Math.abs(termGoal - termK) < 0.004) termK = termGoal;
      const vis = termK > 0.02;
      termL.visible = termR.visible = vis;
      if (vis) {
        const h = Math.max(0.05, totalH);
        const off = (1 - termK) * 0.6;
        termL.scale.set(0.12, h, SD + 0.02);
        termR.scale.set(0.12, h, SD + 0.02);
        termL.position.set(-SW / 2 - 0.045 - off, h / 2, 0);
        termR.position.set(SW / 2 + 0.045 + off, h / 2, 0);
      }
      if (bakeT > 0) {
        bakeT = Math.max(0, bakeT - dt * 0.7);
        sheetMat.emissiveIntensity = bakeT * 1.6;
      } else sheetMat.emissiveIntensity = 0;
      if (breakdown > 0) {
        breakdown = Math.max(0, breakdown - dt * 1.4);
        elecMat.emissive.setRGB(breakdown, 0, 0);
        elecMat.emissiveIntensity = 1;
      } else elecMat.emissiveIntensity = 0;
    }
  };
}
