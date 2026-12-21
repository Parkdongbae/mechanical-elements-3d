// build-stayed 「사장교의 케이블 기울기」: 북쪽 벽을 따라 놓은 사장교 모형(주탑 둘, 거꾸로 선 Y자 주탑, 두 줄의 부채꼴 케이블, 바닥판, 물).
// 슬라이더로 케이블 각도(모형 값)를 바꾸면 주탑 높이가 따라 바뀌어 모든 케이블이 눕거나 선다.
// 강조한 케이블 하나의 바닥판 쪽 끝에서: 케이블이 당기는 힘(주황) = 위로 당기는 힘(초록, 바닥판 무게를 받는 몫 — 늘 같음) + 옆으로 당기는 힘(파랑, 바닥판을 누름).
// 크기: 위 = 무게, 케이블 = 무게 ÷ sin(각도), 옆 = 무게 ÷ tan(각도) — 모형 값.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { textSprite } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, boxPlinth, light, ACCENT, WIND_COL } from '../common';
import { TALL } from '../data';
import { Demo, demoButton, focusFit, head, tail } from '../ui';
import { Arrow3, type Disp, type V3 } from './util';

const T = TALL.stayed;
const U = TALL.ui.stayed;

export const STAYED_POS: [number, number] = [6.0, -12.5];
const SX = STAYED_POS[0];
const SZ = STAYED_POS[1];
const PH = 0.35; // 받침 높이(물 높이)
const DY = PH + 0.72; // 바닥판 윗면
const HALF = 5.8; // 바닥판 반 길이
const PX = 2.6; // 주탑 x(±)
const NC = 7; // 한쪽 케이블 수
const DMAX = 2.2; // 가장 먼 케이블의 바닥판 쪽 끝(주탑에서)
const DMIN = 0.4;
const ZD = 0.3; // 케이블 면(바닥판 쪽)
const ZP = 0.05; // 케이블 면(주탑 쪽)
const GREEN = 0x4fd66a;
const W_LEN = 0.8; // 위로 당기는 힘 화살표 길이(= 무게)

const rad = (d: number): number => (d * Math.PI) / 180;

export function buildStayed(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  boxPlinth(c, SX, SZ, HALF + 0.3, 1.05, PH, true);
  // 물
  const water = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 0.3, 0.02, 1.9), c.P.get('bd:tallWater', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x5d9cc4 : 0x23597d, roughness: 0.2, metalness: 0.2 })));
  water.position.set(SX, PH + 0.012, SZ);
  c.statics.add(water);
  // 바닥판(가운데 판 + 양쪽 테두리 보) + 양 끝 교각 + 주탑 아래 다리(물 ~ 바닥판)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 0.07, 0.72), c.M.concrete);
  deck.position.set(SX, DY - 0.035, SZ);
  const girder = (z: number): void => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 0.1, 0.06), c.M.steel);
    g.position.set(SX, DY - 0.09, SZ + z);
    c.statics.add(g);
  };
  girder(0.34);
  girder(-0.34);
  c.statics.add(deck);
  for (const ex of [-HALF + 0.15, HALF - 0.15]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, DY - PH - 0.07, 0.5), c.M.concreteDark);
    p.position.set(SX + ex, PH + (DY - PH - 0.07) / 2, SZ);
    c.statics.add(p);
  }
  // 바닥판의 차선 줄(얇은 띠)
  const lane = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 - 0.2, 0.004, 0.02), c.M.white);
  lane.position.set(SX, DY + 0.002, SZ);
  c.statics.add(lane);
  for (const s of [-1, 1]) {
    // 주탑 아래 다리(물 → 바닥판 아래): 두 다리가 벌어져 선다
    for (const z of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, DY - PH, 0.12), c.M.concreteDark);
      leg.position.set(SX + s * PX, PH + (DY - PH) / 2, SZ + z * 0.46);
      c.statics.add(leg);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 1.2), c.M.concreteDark);
    foot.position.set(SX + s * PX, PH + 0.04, SZ);
    c.statics.add(foot);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.0), c.M.concreteDark);
    cross.position.set(SX + s * PX, DY - 0.12, SZ);
    c.statics.add(cross);
  }

  // ── 주탑 윗부분(높이 1 짜리 꼴을 y 로 늘림): 거꾸로 선 Y자 ──
  const pyGeo = (() => {
    const g: THREE.BufferGeometry[] = [];
    const legGeo = (z: number): THREE.BufferGeometry => {
      const a = new THREE.Vector3(0, 0, z * 0.46);
      const b = new THREE.Vector3(0, 0.68, 0);
      const d = b.clone().sub(a);
      const geo = new THREE.BoxGeometry(0.12, d.length(), 0.12);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      const m = a.clone().addScaledVector(d, 0.5);
      geo.translate(m.x, m.y, m.z);
      return geo;
    };
    g.push(legGeo(-1), legGeo(1));
    const shaft = new THREE.BoxGeometry(0.14, 0.34, 0.16);
    shaft.translate(0, 0.83, 0);
    g.push(shaft);
    const geos = g.map((x) => {
      const n = x.index ? x.toNonIndexed() : x;
      n.deleteAttribute('uv');
      return n;
    });
    return geos;
  })();
  const pylons: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const grp = new THREE.Group();
    for (const gg of pyGeo) grp.add(new THREE.Mesh(gg.clone(), c.M.concreteDark));
    // 한 메시로
    const merged = (() => {
      const list = grp.children.map((m) => (m as THREE.Mesh).geometry);
      const pos: number[] = [];
      const nor: number[] = [];
      for (const l of list) {
        pos.push(...(l.attributes.position!.array as Float32Array));
        nor.push(...(l.attributes.normal!.array as Float32Array));
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      list.forEach((l) => l.dispose());
      return out;
    })();
    const m = new THREE.Mesh(merged, c.M.concreteDark);
    m.position.set(SX + s * PX, DY, SZ);
    kit.root.add(m);
    pylons.push(m);
  }
  pyGeo.forEach((g) => g.dispose());

  // ── 케이블(인스턴스) ──
  const nAll = 2 * 2 * NC * 2;
  const cables = new THREE.InstancedMesh(
    (() => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
      g.translate(0, 0.5, 0);
      return g;
    })(),
    c.P.get('bd:tallCable', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8d97a3 : 0xdfe5ec, roughness: 0.35, metalness: 0.6 })),
    nAll
  );
  kit.root.add(cables);
  const hi = new THREE.Mesh(
    (() => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
      g.translate(0, 0.5, 0);
      return g;
    })(),
    new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false })
  );
  kit.root.add(hi);

  // 화살표
  const aT = new Arrow3(ACCENT, 0.03);
  const aV = new Arrow3(GREEN, 0.03);
  const aH = new Arrow3(WIND_COL, 0.03);
  const aW = new Arrow3(0x9aa3ad, 0.026);
  kit.root.add(aT.group, aV.group, aH.group, aW.group);
  const spr = (t: string, bg: string): THREE.Sprite => {
    const s = textSprite(t, 0.16, { size: 44, color: '#ffffff', bg, pad: 12, radius: 12 });
    s.material.depthTest = false;
    s.renderOrder = 8;
    kit.root.add(s);
    return s;
  };
  const sT = spr(U.tagPull, 'rgba(190,100,20,0.92)');
  const sV = spr(U.tagUp, 'rgba(30,140,70,0.92)');
  const sH = spr(U.tagSide, 'rgba(30,100,170,0.92)');

  // 이름표(움직이지 않는 것)
  tags.push(
    { text: U.tagPylon, pos: [SX - PX - 0.62, DY + 0.35, SZ + 0.5], color: 0x9ca3ab },
    { text: U.tagDeck, pos: [SX + PX + 1.6, DY + 0.16, SZ + 0.42], color: 0x9ca3ab },
    { text: U.tagCable, pos: [SX + PX + 1.3, DY + 0.75, SZ + 0.32], color: ACCENT },
    { text: U.tagSpan, pos: [SX, PH + 0.18, SZ + 1.0], pitch: 0.5, color: 0x9ca3ab },
    { text: T.scaleNote, pos: [SX, 0.12, SZ + 1.32], pitch: 0.7, color: 0x8a9aa0 }
  );
  // 주경간 표시 막대(물 위 두 주탑 사이)
  const spanBar = new THREE.Mesh(new THREE.BoxGeometry(PX * 2, 0.01, 0.015), c.M.glowSoft);
  spanBar.position.set(SX, PH + 0.04, SZ + 0.82);
  c.statics.add(spanBar);
  for (const s of [-1, 1]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.01, 0.12), c.M.glowSoft);
    tick.position.set(SX + s * PX, PH + 0.04, SZ + 0.82);
    c.statics.add(tick);
  }
  light(c, [SX - 2.4, 12.4, SZ + 4.0], [SX - 1.6, DY + 1, SZ], { intensity: 560, angle: 0.3, lens: 'mid', color: 0xfff1dc });
  light(c, [SX + 2.6, 12.4, SZ + 4.0], [SX + 1.8, DY + 1, SZ], { intensity: 480, angle: 0.3, lens: 'mid', color: 0xfff1dc });

  // ── 그리기 ──
  let ang = 40;
  let angShow = 40;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const place = (i: number | null, a: V3, b: V3, r: number): void => {
    va.set(...a);
    vb.set(...b);
    const d = vb.clone().sub(va);
    const len = d.length();
    q.setFromUnitVectors(up, d.normalize());
    m4.compose(va, q, new THREE.Vector3(r, len, r));
    if (i === null) {
      hi.position.copy(va);
      hi.quaternion.copy(q);
      hi.scale.set(r, len, r);
    } else cables.setMatrixAt(i, m4);
  };
  const draw = (): void => {
    const th = rad(angShow);
    const hp = (DMAX * Math.tan(th)) / 0.98; // 주탑 높이(바닥판 위)
    for (const p of pylons) p.scale.y = hp;
    let i = 0;
    for (const s of [-1, 1])
      for (const side of [-1, 1])
        for (let k = 0; k < NC; k++) {
          const dk = DMIN + ((DMAX - DMIN) * k) / (NC - 1);
          const yk = DY + hp * (0.72 + 0.26 * (k / (NC - 1)));
          for (const zs of [-1, 1]) {
            const px = SX + s * PX;
            const dx = SX + s * PX + side * dk;
            place(i++, [dx, DY + 0.01, SZ + zs * ZD], [px, yk, SZ + zs * ZP], 0.0085);
          }
        }
    cables.instanceMatrix.needsUpdate = true;
    // 강조 케이블: 왼쪽 주탑의 주경간 쪽 가장 먼 케이블(앞면)
    const ax = SX - PX + DMAX;
    const A: V3 = [ax, DY + 0.01, SZ + ZD];
    const P: V3 = [SX - PX, DY + hp * 0.98, SZ + ZP];
    place(null, A, P, 0.02);
    // 힘 화살표(앞쪽으로 조금 내어 그린다)
    const F: V3 = [ax, DY + 0.02, SZ + ZD + 0.22];
    const dir = new THREE.Vector3(P[0] - A[0], P[1] - A[1], 0).normalize();
    const Tl = W_LEN / Math.sin(th);
    const Hl = W_LEN / Math.tan(th);
    aT.set(F, [dir.x * Tl, dir.y * Tl, 0]);
    aV.set(F, [0, W_LEN, 0]);
    aH.set(F, [-Hl, 0, 0]);
    aW.set([ax + 0.06, DY - 0.02, SZ + ZD + 0.22], [0, -W_LEN * 0.8, 0]);
    sT.position.set(F[0] + dir.x * Tl * 0.6 + 0.25, F[1] + dir.y * Tl * 0.6 + 0.1, F[2] + 0.05);
    sV.position.set(F[0] + 0.36, F[1] + W_LEN * 0.9, F[2] + 0.05);
    sH.position.set(F[0] - Hl * 0.6, F[1] - 0.16, F[2] + 0.05);
  };

  // ── 체험 ──
  let x: ExperienceCtx | null = null;
  let slider: { set(v: number): void } | null = null;
  let mT: { set(k: number, t?: string): void } | null = null;
  let mV: { set(k: number, t?: string): void } | null = null;
  let mH: { set(k: number, t?: string): void } | null = null;
  let sayEl: HTMLElement | null = null;
  const demo = new Demo();
  let tween: { from: number; to: number; t: number; dur: number } | null = null;
  const setAng = (v: number, fromUser = true): void => {
    ang = v;
    if (fromUser) tween = null;
    slider?.set(Math.round(v));
  };
  const glide = (to: number, dur: number): void => {
    tween = { from: ang, to, t: 0, dur };
  };
  const meters = (): void => {
    const th = rad(angShow);
    const Tv = 1 / Math.sin(th);
    const Hv = 1 / Math.tan(th);
    const tmax = 1 / Math.sin(rad(20));
    const f = (v: number): string => `${v.toFixed(2)} (${TALL.ui.modelTag})`;
    mT?.set(Tv / tmax, f(Tv));
    mV?.set(1 / tmax, f(1));
    mH?.set(Hv / tmax, f(Hv));
    if (sayEl && !demo.running) sayEl.textContent = angShow < 40 ? U.sayLow : U.sayHigh;
  };
  const exp: Experience = {
    enter(cx) {
      x = cx;
      head(cx, T, TALL.common.kickerNext);
      slider = cx.panel.slider({ label: U.slider, min: 20, max: 65, step: 1, value: Math.round(ang), format: (v) => `${v}°`, ends: [U.ends[0]!, U.ends[1]!], onInput: (v) => setAng(v) });
      demoButton(cx, () => {
        demo.start([
          [0, () => (glide(62, 1.8), sayEl && (sayEl.textContent = U.demo[0]!))],
          [3.2, () => (glide(22, 3.2), sayEl && (sayEl.textContent = U.demo[1]!))],
          [7.2, () => sayEl && (sayEl.textContent = U.demo[2]!)],
          [11, () => glide(40, 1.5)]
        ]);
      });
      mT = cx.panel.meter(U.meterT);
      mV = cx.panel.meter(U.meterV);
      mH = cx.panel.meter(U.meterH);
      sayEl = cx.panel.text([''], 'mk-exp-note');
      tail(cx, T);
      cx.panel.text([U.note], 'mk-exp-note');
      focusFit(cx, { pos: [SX - 0.6, DY + 2.4, SZ + 7.6], target: [SX - 0.2, DY + 1.3, SZ] }, [SX - 0.8, DY + 1.3, SZ]);
      if (import.meta.env.DEV) (window as unknown as { __stayed?: unknown }).__stayed = { set: (v: number) => setAng(v), state: () => ({ ang, angShow }) };
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      tween = null;
      x = null;
      slider = mT = mV = mH = null;
      sayEl = null;
      if (import.meta.env.DEV) delete (window as unknown as { __stayed?: unknown }).__stayed;
    }
  };
  draw();
  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt) {
      if (tween) {
        tween.t += dt;
        const k = Math.min(1, tween.t / tween.dur);
        const e = k * k * (3 - 2 * k);
        setAng(tween.from + (tween.to - tween.from) * e, false);
        if (k >= 1) tween = null;
      }
      if (!x && !tween) ang += (40 - ang) * Math.min(1, dt * 2);
      angShow += (ang - angShow) * Math.min(1, dt * 8);
      draw();
      meters();
    },
    dispose() {}
  };
}
