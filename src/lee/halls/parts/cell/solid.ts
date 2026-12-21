// parts-solid-state(계획) — 액체 전해질 전지 단면(왼쪽, 지금)과 고체 전해질 전지 단면(오른쪽, 계획)을 나란히.
// 두 단면 모두 이온은 전해질 안으로, 전자는 바깥 회로로 가는 구조가 같다(저절로 충전·방전을 되풀이한다).
// 「지금」·「계획」 단추: 오른쪽 단면의 전해질 칸이 액체 ↔ 고체로 바뀐다(「계획」 표시는 항상 붙어 있다).
// 값은 CELL.solidState 글(2027년 하반기 양산 목표, 2026년 7월 보도, 기준 시점 2026년 12월)뿐이다. 첫 제품의 모양·성능은 다루지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLUE, ORANGE, boxPlinth, light, tagSheet, rod, canvasTex, COOL, type Ctx } from '../common';
import { CELL } from '../data';
import { BODY_H, COLS, ION_Z, ROWS, WIRE_TOP, DEVICE_HALF, rowY, sectionStatics, slotAnodeX, slotCathodeX, wirePath, FOIL_Z } from './cellModel';
import { Board, DotSet, ease, focusFit, head, lerp, mat, sbox, smooth, tail, txt, clamp01 } from './util';
import type { Disp } from './util';
import type { Experience, ExperienceCtx } from '../../../../musk/types';

export const SOLID_POS: [number, number] = [18.8, -3.4];
const S = 0.5;
const TH = 0.5;
const OY = TH + 0.06;
const CELL_X = [-1.25, 1.25];
const N_ION = ROWS * COLS;
const N_E = 14;
const CYCLE = 15;

export function buildSolid(c: Ctx): Disp {
  const [OX, OZ] = SOLID_POS;
  const T = CELL.solidState;
  const U = CELL.solidUi;
  const bright = c.bright;

  boxPlinth(c, OX, OZ, 2.45, 0.9, TH);
  light(c, [OX - 1.8, 6.3, OZ + 3.0], [OX - 1.2, 1.2, OZ], { color: COOL, intensity: 300, angle: 0.5, lens: 'cool' });
  light(c, [OX + 1.8, 6.3, OZ + 3.0], [OX + 1.2, 1.2, OZ], { color: COOL, intensity: 300, angle: 0.5, lens: 'cool' });

  const glassTube = mat(c, 'glassTube', () => new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: bright ? 0.28 : 0.2, roughness: 0.1, depthWrite: false }));
  const core = mat(c, 'core', () => new THREE.MeshStandardMaterial({ color: 0xc87533, metalness: 0.85, roughness: 0.3 }));
  const liquid = mat(c, 'liquid', () => new THREE.MeshStandardMaterial({ color: 0x4db3ee, transparent: true, opacity: bright ? 0.3 : 0.2, roughness: 0.1, metalness: 0, depthWrite: false }));
  const gear = mat(c, 'gear', () => new THREE.MeshStandardMaterial({ color: 0x7c848d, metalness: 0.5, roughness: 0.5 }));
  const slatMat = new THREE.MeshStandardMaterial({ color: 0xf0e6c8, roughness: 0.55, emissive: 0xb89f60, emissiveIntensity: 0.18 });

  // 두 단면의 틀(정적) + 액체 쪽 전해질과 분리막(정적) + 바깥 회로 관 + 기기
  const slatGeos = (cx: number): THREE.BufferGeometry[] => {
    const list: THREE.BufferGeometry[] = [];
    const gapH = 0.15;
    let yPrev = 0;
    for (let k = 0; k <= ROWS; k++) {
      const yTop = k < ROWS ? rowY(k) - gapH / 2 : BODY_H;
      if (yTop > yPrev + 0.005) {
        const geo = new THREE.BoxGeometry(0.09 * S, (yTop - yPrev) * S, 0.5 * S);
        geo.translate(cx, OY + ((yPrev + yTop) / 2) * S, 0);
        list.push(geo);
      }
      yPrev = k < ROWS ? rowY(k) + gapH / 2 : BODY_H;
    }
    return list;
  };
  const wz = OZ + 0.05 * S;
  const wy = OY + WIRE_TOP * S;
  CELL_X.forEach((cxl, ci) => {
    const cx = OX + cxl;
    sectionStatics(c, { ox: cx, oz: OZ, oy: OY, s: S });
    if (ci === 0) sbox(c, liquid, 1.9 * S, BODY_H * S, 0.5 * S, cx, OY + (BODY_H * S) / 2, OZ);
    const xl = cx - 1.99 * S;
    const xr = cx + 1.99 * S;
    const t = (a: [number, number, number], b: [number, number, number]): void => {
      c.statics.add(rod(a, b, 0.07 * S, glassTube, 8), rod(a, b, 0.018 * S, core, 5));
    };
    t([xl, OY + 1.9 * S, wz], [xl, wy, wz]);
    t([xl, wy, wz], [cx - DEVICE_HALF * S, wy, wz]);
    t([cx + DEVICE_HALF * S, wy, wz], [xr, wy, wz]);
    t([xr, wy, wz], [xr, OY + 1.9 * S, wz]);
    // 기기(무늬 없는 상자) — 전자가 이 안으로 들어갔다 나온다
    sbox(c, gear, DEVICE_HALF * 2 * S * 0.92, 0.5 * S, 0.36 * S, cx, wy, wz);
  });

  // 움직이는 것
  const g = new THREE.Group();
  const lsl = mergeGeometries(slatGeos(CELL_X[0]!), false)!;
  const slatsL = new THREE.Mesh(lsl, slatMat);
  g.add(slatsL);
  const rsl = mergeGeometries(slatGeos(CELL_X[1]!), false)!;
  const slatsR = new THREE.Mesh(rsl, slatMat);
  g.add(slatsR);

  // 오른쪽 단면 전해질 칸: 액체와 고체가 겹쳐 있고 불투명도로 바꾼다
  const liqRMat = new THREE.MeshStandardMaterial({ color: 0x4db3ee, transparent: true, opacity: 0, roughness: 0.1, depthWrite: false });
  const solidTex = canvasTex(256, 256, (cg) => {
    cg.fillStyle = '#ead9a4';
    cg.fillRect(0, 0, 256, 256);
    cg.strokeStyle = 'rgba(150,120,50,0.55)';
    cg.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      cg.beginPath();
      cg.moveTo(i * 32, 0);
      cg.lineTo(i * 32, 256);
      cg.moveTo(0, i * 32);
      cg.lineTo(256, i * 32);
      cg.stroke();
    }
    cg.fillStyle = '#a8833a';
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      cg.beginPath();
      cg.arc(i * 32, j * 32, 6, 0, Math.PI * 2);
      cg.fill();
    }
  });
  const solidMat = new THREE.MeshStandardMaterial({ map: solidTex, roughness: 0.6, transparent: true, opacity: 1, emissive: 0xffffff, emissiveMap: solidTex, emissiveIntensity: 0.28 });
  const elecGeo = new THREE.BoxGeometry(1.9 * S, BODY_H * S, 0.5 * S);
  const liqR = new THREE.Mesh(elecGeo, liqRMat);
  liqR.position.set(CELL_X[1]!, OY + (BODY_H * S) / 2, 0);
  const solidR = new THREE.Mesh(elecGeo, solidMat);
  solidR.position.copy(liqR.position);
  solidR.scale.set(1, 1, 1);
  g.add(liqR, solidR);

  // 이온·전자 점(셀마다)
  const ionMat = new THREE.MeshStandardMaterial({ color: 0x2f86ff, emissive: 0x1d6dff, emissiveIntensity: bright ? 0.9 : 1.6, roughness: 0.3, metalness: 0.1 });
  const eMat = new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0xff6a00, emissiveIntensity: bright ? 1.0 : 1.8, roughness: 0.35 });
  const ionGeo = new THREE.IcosahedronGeometry(0.066 * S * 1.35, 1);
  const eGeo = new THREE.SphereGeometry(0.046 * S * 1.35, 8, 6);
  const ionsL = new DotSet(N_ION, ionGeo, ionMat);
  const ionsR = new DotSet(N_ION, ionGeo, ionMat);
  const elsL = new DotSet(N_E, eGeo, eMat);
  const elsR = new DotSet(N_E, eGeo, eMat);
  g.add(ionsL.mesh, ionsR.mesh, elsL.mesh, elsR.mesh);

  // 이름표
  const tags = tagSheet(
    [
      { text: U.tagNow, pos: [CELL_X[0]!, OY + 2.35 * S + 0.55, 0.2], color: BLUE },
      { text: U.tagPlan, pos: [CELL_X[1]!, OY + 2.35 * S + 0.55, 0.2], color: 0xffb347 },
      { text: U.tagLiquid, pos: [CELL_X[0]!, TH + 0.012, 0.58], pitch: Math.PI / 2, color: BLUE },
      { text: U.tagIon, pos: [CELL_X[0]!, TH + 0.012, 0.72], pitch: Math.PI / 2, color: BLUE },
      { text: U.tagElec, pos: [CELL_X[1]!, TH + 0.012, 0.72], pitch: Math.PI / 2, color: ORANGE },
      { text: U.tagDevice, pos: [CELL_X[0]!, wy + 0.32, 0.2], color: 0x8e969f },
      { text: U.tagScale, pos: [0, TH + 0.012, 0.58], pitch: Math.PI / 2, color: 0xc87533 }
    ],
    0.06
  );
  g.add(tags);
  const solidTag = tagSheet([{ text: U.tagSolid, pos: [CELL_X[1]!, TH + 0.012, 0.58], pitch: Math.PI / 2, color: 0xffb347 }], 0.06);
  const liqTag = tagSheet([{ text: U.tagLiquid, pos: [CELL_X[1]!, TH + 0.012, 0.58], pitch: Math.PI / 2, color: BLUE }], 0.06);
  g.add(solidTag, liqTag);

  // 「계획」 표지판(항상 붙어 있다): 두 기둥 위의 넓은 판
  const SIGN_W = 3.8;
  const SIGN_H = 1.0;
  const sign = new Board(1520, 400, SIGN_W, SIGN_H, (cg, w, h) => {
    cg.fillStyle = bright ? '#2a1d0a' : '#1c1407';
    cg.fillRect(0, 0, w, h);
    cg.fillStyle = '#ffb347';
    cg.fillRect(0, 0, w, 16);
    cg.fillRect(0, h - 16, w, 16);
    txt(cg, U.signBig, 50, 128, 96, '#ffb347', 'left', 900);
    txt(cg, U.signGoal, 50, 224, 54, '#ffffff', 'left', 800);
    txt(cg, U.signNote, 50, 290, 40, '#ffe2b5', 'left', 700);
    txt(cg, U.signAsOf, 50, 346, 38, '#c8b48c', 'left', 700);
  });
  const SIGN_Y = TH + 2.3;
  sign.mesh.position.set(0, SIGN_Y, -0.8);
  g.add(sign.mesh);
  for (const sx of [-1.7, 1.7]) sbox(c, c.M.frame, 0.08, SIGN_Y - TH + 0.1, 0.08, OX + sx, TH + (SIGN_Y - TH + 0.1) / 2 - 0.0, OZ - 0.82);
  sbox(c, c.M.frame, SIGN_W + 0.1, SIGN_H + 0.08, 0.03, OX, SIGN_Y, OZ - 0.835);

  // ── 시뮬레이션: 저절로 충전(→) · 쉼 · 방전(←) · 쉼 ──
  const sim = { q: 0, dir: 0, cur: 0, phase: 0, kSolid: 1, kTarget: 1, auto: true, t0: 0 };
  const path = wirePath().map((p) => new THREE.Vector3(p.x * S, p.y * S, p.z));
  const pcum: number[] = [0];
  for (let i = 1; i < path.length; i++) pcum.push(pcum[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const plen = pcum[pcum.length - 1]!;
  const pt = (f: number, out: THREE.Vector3): THREE.Vector3 => {
    const d = clamp01(f) * plen;
    let i = 1;
    while (i < pcum.length - 1 && pcum[i]! < d) i++;
    const seg = pcum[i]! - pcum[i - 1]!;
    return out.lerpVectors(path[i - 1]!, path[i]!, seg > 0 ? (d - pcum[i - 1]!) / seg : 0);
  };
  const v = new THREE.Vector3();
  const place = (ions: DotSet, els: DotSet, cx: number, q: number, hop: boolean): void => {
    for (let i = 0; i < N_ION; i++) {
      const row = Math.floor(i / COLS);
      const j = i % COLS;
      const d = (j * ROWS + row) / N_ION;
      const w = 0.3;
      const u = clamp01((q - d * (1 - w)) / w);
      let e = smooth(0, 1, u);
      if (hop) {
        // 고체 안에서는 자리를 건너뛰듯 한 칸씩 옮겨 간다
        const n = 7;
        const k = e * n;
        e = (Math.floor(k) + smooth(0.55, 1, k - Math.floor(k))) / n;
      }
      const x = cx + lerp(slotCathodeX(j), slotAnodeX(j), e) * S;
      const mid = Math.sin(Math.PI * u);
      ions.set(i, x, OY + rowY(row) * S, ION_Z * S * 1.3, 1 + 0.2 * mid);
    }
    ions.commit();
    for (let k = 0; k < N_E; k++) {
      const f = (((sim.phase + k / N_E) % 1) + 1) % 1;
      pt(f, v);
      let sc = smooth(0, 0.04, f) * smooth(1, 0.96, f);
      if (Math.abs(v.x) < (DEVICE_HALF - 0.02) * S && v.y > WIRE_TOP * S - 0.1) sc = 0;
      els.set(k, cx + v.x, OY + v.y, v.z * (v.z > 0.2 ? 0.7 : 1) * 1.0 + (v.z > 0.2 ? 0 : 0), sc);
    }
    els.commit();
  };
  void FOIL_Z;

  class SolidExp implements Experience {
    private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
    private pick: { set(i: number): void } | null = null;
    enter(x: ExperienceCtx): void {
      head(x, T, 1);
      x.panel.text([U.pickTitle], 'mk-exp-note');
      this.pick = x.panel.choices(U.buttons as unknown as string[], (i) => this.choose(i), 1);
      this.card = x.panel.card();
      this.choose(1);
      tail(x, T);
      x.panel.text([U.flowNote], 'mk-exp-note');
      x.panel.text([U.asOf], 'mk-exp-note');
      focusFit(x, { pos: [OX + 0.5, 1.7, OZ + 5.6], target: [OX + 0.4, 1.45, OZ] });
      x.setOrbitLimits(2.4, 11);
    }
    private choose(i: number): void {
      sim.kTarget = i === 1 ? 1 : 0;
      this.pick?.set(i);
      const c2 = i === 1 ? U.cardPlan : U.cardNow;
      this.card?.set(c2[0]!, c2[1]!, c2[2]!);
    }
    update(): void {}
    exit(): void {
      sim.kTarget = 1;
      this.card = this.pick = null;
    }
  }
  const exp = new SolidExp();

  return {
    object: g,
    experience: exp,
    update(dt, t) {
      // 저절로 도는 충전·방전
      const ph = ((t - sim.t0) % CYCLE) / CYCLE;
      if (ph < 0.4) {
        sim.dir = 1;
        sim.q = smooth(0, 1, ph / 0.4);
      } else if (ph < 0.5) {
        sim.dir = 0;
        sim.q = 1;
      } else if (ph < 0.9) {
        sim.dir = -1;
        sim.q = 1 - smooth(0, 1, (ph - 0.5) / 0.4);
      } else {
        sim.dir = 0;
        sim.q = 0;
      }
      sim.cur = ease(sim.cur, sim.dir, dt, 6);
      sim.phase += sim.cur * dt * 0.38;
      sim.kSolid = ease(sim.kSolid, sim.kTarget, dt, 3.5);
      if (Math.abs(sim.kSolid - sim.kTarget) < 0.003) sim.kSolid = sim.kTarget;
      const k = sim.kSolid;
      place(ionsL, elsL, CELL_X[0]!, sim.q, false);
      place(ionsR, elsR, CELL_X[1]!, sim.q, k > 0.5);
      solidMat.opacity = k;
      solidR.visible = k > 0.01;
      liqRMat.opacity = bright ? 0.3 * (1 - k) : 0.2 * (1 - k);
      liqR.visible = k < 0.99;
      slatsR.visible = k < 0.5;
      solidTag.visible = k > 0.5;
      liqTag.visible = k <= 0.5;
    },
    dispose() {
      ionsL.dispose();
      ionsR.dispose();
      elsL.dispose();
      elsR.dispose();
      sign.dispose();
      solidTex.dispose();
      solidMat.dispose();
      liqRMat.dispose();
      slatMat.dispose();
      elecGeo.dispose();
      ionGeo.dispose();
      eGeo.dispose();
    }
  };
}
