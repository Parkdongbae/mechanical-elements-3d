// mass-steel-after 「한계를 넘은 강철」(주인) — 받침 위에 단순하게 그린 전로 셋을 나란히(앞쪽 반을 잘라 쇳물 단면이 보임):
// 공기 전로(바닥 바람 상자에서 공기) · 염기성 내벽 전로(내벽 색이 다르고, 불면 인 알갱이가 내벽 쪽으로 빠짐) · 산소 전로(위에서 산소 관이 내려옴).
// 인은 노란 알갱이, 질소는 푸른 방울, 공기·산소 거품은 흰 점(InstancedMesh 하나). 오른쪽 끝 강철 품질 막대(체험용).
// 체험: 쇳물(인이 적은/많은) + 전로를 고르고 「불기」 → 고른 전로가 불며 알갱이가 움직이고 품질 막대가 오른다.
// 실패: 인이 남음(인 많은 쇳물 + 공기·산소 전로) · 질소가 녹아 듦(인 적은 쇳물 + 공기 전로). 염기성 내벽 전로는 인은 빠지지만 질소가 남아 안내(okHalf).
// 성공: 인 한계(인 많은 쇳물 + 염기성 내벽)와 질소 한계(인 적은 쇳물 + 산소 전로)를 둘 다 한 번씩 넘으면.
// 시범 보기: 세 전로를 차례로 불고 성공. 글은 data.ts 의 AFTER(M2-124~127). 품질 값은 체험용 숫자.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, row, resultLine, levelRow, infoInto, setHook, rigid, hangPhoto, tagSheet, A_COLOR, ease, lerp, rng, smooth } from '../common';
import { AFTER, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, frontView, world, box, cyl, converterProfile } from './base';

const T = AFTER.exp;
const L = AFTER.labels;
const CR = 0.2;
const CH = 0.48;
const CW = 0.035;
const CY = 0.06;
const CZ = -0.05;
const VX = [-0.95, -0.2, 0.55];
const LEVEL = 0.42;
const BAR_X = 1.12;
const BAR_Y = 0.05;
const BAR_H = 0.7;
const NP = 14;
const NN = 10;
const NBB = 8;
const PER = NP + NN + NBB;
const DUR = 4;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, AFTER.title, AFTER.part, 1.2);
  const g = f.g;
  const M = c.M;
  const P = c.P;
  const body = new THREE.Group();
  g.add(body);
  const ironDS = P.get('ms:a:ironDS', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x3d4144 : 0x2e3134, metalness: 0.65, roughness: 0.55, side: THREE.DoubleSide }));
  const brickDS = P.get('ms:a:brickDS', () => new THREE.MeshStandardMaterial({ color: 0xb98a5a, metalness: 0, roughness: 0.9, side: THREE.DoubleSide }));
  const basicDS = P.get('ms:a:basicDS', () => new THREE.MeshStandardMaterial({ color: 0xe4ded0, metalness: 0, roughness: 0.85, side: THREE.DoubleSide }));
  const prof = converterProfile(CR, CH, CW);
  const inner = prof.slice(8).map((v) => new THREE.Vector2(Math.max(0, v.x - 0.005), v.y + (v.y < CW + 0.001 ? 0.003 : 0)));
  const lv = CH * LEVEL;
  const mprof = moltenProfile(lv);
  const moltenGeos: THREE.BufferGeometry[] = [];
  VX.forEach((vx, v) => {
    const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 24, Math.PI / 2, Math.PI), ironDS);
    shell.position.set(vx, CY, CZ);
    const lining = new THREE.Mesh(mergeGeometries([new THREE.LatheGeometry(inner, 24, Math.PI / 2, Math.PI), capGeo(prof, Math.PI / 2), capGeo(prof, (3 * Math.PI) / 2)], false)!, v === 1 ? basicDS : brickDS);
    lining.position.copy(shell.position);
    body.add(shell, lining);
    // 굴대 받침
    for (const sx of [-1, 1]) body.add(box(M.girder, [0.04, CY + CH * 0.5, 0.08], [vx + sx * (CR + 0.05), (CY + CH * 0.5) / 2, CZ]));
    if (v < 2) {
      // 바닥 바람 상자 → 뒤쪽 공기 관
      body.add(cyl(M.steelDark, 0.12, 0.05, [vx, 0.03, CZ], 'y', 18));
      body.add(cyl(M.steel, 0.018, 0.4, [vx, 0.03, CZ - 0.25], 'z', 8));
    }
    const top = new THREE.CircleGeometry(mprof[mprof.length - 2]!.x, 18, 0, Math.PI);
    top.rotateX(-Math.PI / 2);
    top.translate(0, lv, 0);
    const mg = mergeGeometries([new THREE.LatheGeometry(mprof, 20, Math.PI / 2, Math.PI), capGeo(mprof, Math.PI / 2), capGeo(mprof, (3 * Math.PI) / 2), top], false)!;
    mg.translate(vx, CY, CZ);
    moltenGeos.push(mg);
  });
  // 공기 관을 잇는 뒤쪽 관과 송풍기
  body.add(cyl(M.steel, 0.02, VX[1]! - VX[0]! + 0.2, [(VX[0]! + VX[1]!) / 2 - 0.1, 0.03, CZ - 0.45], 'x', 8));
  body.add(box(M.blue, [0.18, 0.16, 0.16], [VX[0]! - 0.25, 0.08, CZ - 0.45]));
  // 산소 관(세움대 → 팔 → 관이 입구로 내려옴)
  const OX = VX[2]!;
  body.add(cyl(M.steelDark, 0.02, 0.92, [OX, 0.46, -0.42], 'y', 8));
  body.add(box(M.steelDark, [0.04, 0.04, 0.4], [OX, 0.9, -0.23]));
  body.add(cyl(M.chrome, 0.014, 0.6, [OX, 0.6, CZ], 'y', 10));
  body.add(cyl(M.green, 0.06, 0.18, [OX + 0.22, 0.09, -0.42], 'y', 14));
  // 품질 막대 틀
  body.add(box(M.white, [0.15, BAR_H + 0.05, 0.03], [BAR_X, BAR_Y + BAR_H / 2, -0.05]));
  body.add(box(M.steelDark, [0.17, 0.03, 0.06], [BAR_X, 0.015, -0.05]));
  // 사진 액자 + 세움대
  const ph = hangPhoto(c, AFTER.id, world(f, [-0.82, 1.45, -0.68]), s.yaw, 0.55);
  if (ph) body.add(cyl(M.steelDark, 0.012, 1.25, [-0.82, 0.62, -0.71], 'y', 6));
  rigid([body]);

  const moltenMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: c.bright ? 1.3 : 2.2, roughness: 0.4, transparent: true, opacity: 0.66, depthWrite: false, side: THREE.DoubleSide });
  const molten = new THREE.Mesh(mergeGeometries(moltenGeos, false)!, moltenMat);
  g.add(molten);
  const qMat = new THREE.MeshBasicMaterial({ color: 0x3fbf6a, toneMapped: false });
  const qGeo = new THREE.BoxGeometry(0.1, 1, 0.02);
  qGeo.translate(0, 0.5, 0);
  const qFill = new THREE.Mesh(qGeo, qMat);
  qFill.position.set(BAR_X, BAR_Y, -0.025);
  qFill.scale.y = 0.002;
  g.add(qFill);
  const ringMat = new THREE.MeshBasicMaterial({ color: A_COLOR, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(CR + 0.06, 0.008, 6, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(VX[0]!, 0.012, CZ);
  g.add(ring);

  // 이름표(이 전시대 작은 판 하나: 받침 앞면의 전로 이름 + 부품 이름)
  const lt = tagSheet(
    [
      { text: L.air, pos: [VX[0]!, -0.1, 0.81], color: A_COLOR },
      { text: L.basic, pos: [VX[1]!, -0.21, 0.81], color: A_COLOR },
      { text: L.oxygen, pos: [VX[2]!, -0.1, 0.81], color: A_COLOR },
      { text: L.lining, pos: [VX[1]!, 0.66, 0], color: 0xbfb8a8 },
      { text: L.lance, pos: [OX + 0.2, 0.74, 0], color: 0xd5d9de },
      { text: T.quality, pos: [BAR_X, 0.86, 0], color: 0x3fbf6a },
      { text: L.p, pos: [0.98, 0.05, 0.55], color: 0xf2d23a },
      { text: L.n, pos: [1.18, 0.05, 0.55], color: 0x4aa8ff }
    ],
    0.06
  );
  g.add(lt);

  // ── 알갱이(인)·방울(질소)·거품(InstancedMesh 하나) ──
  const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), PER * 3);
  dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dots.frustumCulled = false;
  const colP = new THREE.Color(0xf2d23a);
  const colN = new THREE.Color(0x4aa8ff);
  const colB = new THREE.Color(0xfff2d8);
  const rnd = rng(31);
  const rin = (y: number): number => rAt(y) - 0.012;
  type Dot = { a: number; r: number; y: number; wr: number };
  const pDots: Dot[][] = [];
  const nDots: Dot[][] = [];
  const bDots: { x: number; z: number; y: number; v: number; on: boolean }[][] = [];
  for (let v = 0; v < 3; v++) {
    const pp: Dot[] = [];
    const nn: Dot[] = [];
    for (let i = 0; i < NP; i++) {
      const y = CW + 0.02 + rnd() * (lv - CW - 0.04);
      pp.push({ a: Math.PI / 2 + 0.15 + rnd() * (Math.PI - 0.3), r: rnd() * rin(y) * 0.8, y, wr: rin(y) + 0.004 });
    }
    for (let i = 0; i < NN; i++) {
      const y = CW + 0.03 + rnd() * (lv - CW - 0.05);
      nn.push({ a: Math.PI / 2 + 0.15 + rnd() * (Math.PI - 0.3), r: rnd() * rin(y) * 0.85, y, wr: 0 });
    }
    pDots.push(pp);
    nDots.push(nn);
    bDots.push(Array.from({ length: NBB }, () => ({ x: 0, z: 0, y: 0, v: 0, on: false })));
    for (let i = 0; i < PER; i++) dots.setColorAt(v * PER + i, i < NP ? colP : i < NP + NN ? colN : colB);
  }
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();

  const marker = new Marker(0.07);
  const tl = new Timeline();

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let melt = 0; // 0 인 적음 · 1 인 많음
  let vessel = 0; // 0 공기 · 1 염기성 내벽 · 2 산소
  let blowT = -1; // 부는 중(0~1)
  let blown = false;
  let passP = false;
  let passN = false;
  let done = false;
  let fast = 1;
  let quality = 0;
  let qShown = 0;
  /** 전로마다 인이 내벽으로 빠진 정도·질소가 녹아 든 정도(0~1) */
  const pOut = [0, 0, 0];
  const nIn = [0, 0, 0];
  let ui: { res: ReturnType<typeof resultLine>; meter: { set(k: number, text?: string): void }; why: HTMLElement; melts: { set(i: number): void }; vessels: { set(i: number): void } } | null = null;

  const outcome = (): { pLeft: boolean; n: boolean; q: number } => {
    const pLeft = melt === 1 && vessel !== 1;
    const n = vessel !== 2;
    return { pLeft, n, q: Math.max(0.08, 1 - (pLeft ? 0.6 : 0) - (n ? 0.3 : 0)) };
  };
  const paintWhy = (): void => {
    if (!ui) return;
    ui.why.style.display = easy && blown ? '' : 'none';
    if (!blown) return;
    const o = outcome();
    const bits: string[] = [];
    if (o.pLeft) bits.push(T.whyP);
    else if (vessel === 1) bits.push(T.whyPout);
    bits.push(o.n ? T.whyN : T.whyNone);
    ui.why.textContent = bits.join(' · ');
  };
  const clearRun = (): void => {
    blowT = -1;
    blown = false;
    quality = 0;
    for (let v = 0; v < 3; v++) pOut[v] = nIn[v] = 0;
    marker.hide();
    paintWhy();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    passP = passN = done = false;
    melt = 0;
    vessel = 0;
    ui?.melts.set(0);
    ui?.vessels.set(0);
    clearRun();
    ui?.res.set('', '');
  };
  const pickMelt = (i: number): void => {
    if (blowT >= 0) return;
    melt = i;
    clearRun();
  };
  const pickVessel = (i: number): void => {
    if (blowT >= 0) return;
    vessel = i;
    clearRun();
  };
  const blow = (): void => {
    if (blowT >= 0) return;
    clearRun();
    blowT = 0;
    if (!demo) ui?.res.set('', '');
  };
  const finish = (): void => {
    blowT = -1;
    blown = true;
    const o = outcome();
    if (melt === 1 && vessel === 1) passP = true;
    if (vessel === 2 && !o.pLeft) passN = true;
    const mk = (): void => marker.at(g, [VX[vessel]!, CY + lv * 0.55, CZ + 0.03]);
    let kind: 'ok' | 'bad' | 'info' = 'info';
    let text = '';
    if (passP && passN) {
      done = true;
      kind = 'ok';
      text = T.ok;
    } else if (o.pLeft) {
      kind = 'bad';
      text = vessel === 2 ? T.failPOxygen : T.failP;
      mk();
    } else if (o.n && vessel === 0) {
      kind = 'bad';
      text = T.failN;
      mk();
    } else if (vessel === 1) text = T.okHalf;
    else text = T.tryHighP;
    if (demo && kind === 'bad') kind = 'info';
    ui?.res.set(kind, text);
    paintWhy();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    const step = (m: number, v: number): void => {
      melt = m;
      vessel = v;
      ui?.melts.set(m);
      ui?.vessels.set(v);
      blow();
    };
    tl.add(0.6, () => step(1, 0));
    tl.add(DUR + 2.2, () => step(1, 1));
    tl.add(DUR + 2.2, () => step(0, 2));
    tl.add(DUR + 0.5, () => (demo = false));
  };

  const view = frontView(f, 3.0, 1.3, 0.4, 0.05);
  const exp = new Exp({
    title: AFTER.title,
    line: AFTER.line,
    desc: AFTER.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintWhy();
      });
      p.text(T.how);
      const melts = p.choices(T.melts, pickMelt, melt);
      const vessels = p.choices(T.vessels, pickVessel, vessel);
      row(p.body, [[T.blow, blow, true]]);
      const meter = p.meter(T.quality);
      const why = el('p', 'ms-count');
      p.body.appendChild(why);
      const res = resultLine(p.body);
      ui = { res, meter, why, melts, vessels };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      reset();
      setHook('__msA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[AFTER.id], A_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__msA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: AFTER.id,
      easy,
      demo,
      melt,
      vessel,
      blowing: blowT >= 0,
      blown,
      passP,
      passN,
      done,
      quality: Math.round(quality * 100) / 100,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? '',
      why: ui?.why.style.display === 'none' ? '' : (ui?.why.textContent ?? '')
    })
  };
  c.kit.station({ id: AFTER.id, title: AFTER.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.35, experience: exp, desc: AFTER.desc });

  return {
    update(dt0, t) {
      const dt = Math.min(0.1, dt0) * fast;
      tl.update(dt);
      marker.update(t);
      ring.position.x = ease(ring.position.x, VX[vessel]!, dt0, 8);
      if (blowT >= 0) {
        blowT = Math.min(1, blowT + dt / DUR);
        const k = smooth(0.1, 0.95, blowT);
        const o = outcome();
        pOut[vessel] = vessel === 1 ? k : 0;
        nIn[vessel] = o.n ? k : 0;
        quality = o.q * k;
        if (blowT >= 1) finish();
      }
      qShown = ease(qShown, quality, dt0, 5);
      qFill.scale.y = Math.max(0.002, BAR_H * qShown);
      qMat.color.setHSL(lerp(0.0, 0.36, qShown), 0.65, 0.5);
      ui?.meter.set(qShown, '');
      // 알갱이·방울·거품
      const pCount = melt === 1 ? NP : 3;
      for (let v = 0; v < 3; v++) {
        const vx = VX[v]!;
        const base = v * PER;
        const pp = pDots[v]!;
        for (let i = 0; i < NP; i++) {
          const d = pp[i]!;
          const k = pOut[v]!;
          const wob = (1 - k) * 0.006 * Math.sin(t * 2 + i);
          const r = lerp(d.r, d.wr, k);
          pv.set(vx + Math.sin(d.a) * r + wob, CY + d.y, CZ + Math.cos(d.a) * r);
          sc.setScalar(i < pCount ? 0.011 : 0);
          mtx.compose(pv, q0, sc);
          dots.setMatrixAt(base + i, mtx);
        }
        const nn = nDots[v]!;
        for (let i = 0; i < NN; i++) {
          const d = nn[i]!;
          const k = clampK(nIn[v]! * 1.4 - (i / NN) * 0.4);
          pv.set(vx + Math.sin(d.a) * d.r, CY + lerp(CW + 0.01, d.y, k), CZ + Math.cos(d.a) * d.r);
          sc.setScalar(k > 0 ? 0.009 : 0);
          mtx.compose(pv, q0, sc);
          dots.setMatrixAt(base + NP + i, mtx);
        }
        const bb = bDots[v]!;
        const on = blowT >= 0 && v === vessel;
        for (let i = 0; i < NBB; i++) {
          const o = bb[i]!;
          if (!o.on && on && rnd() < dt0 * 7) {
            o.on = true;
            const a = Math.PI / 2 + rnd() * Math.PI;
            if (v === 2) {
              // 산소 관 끝 아래에서 퍼진다
              const rr = rnd() * 0.05;
              o.x = Math.sin(a) * rr;
              o.z = Math.cos(a) * rr;
              o.y = lv - 0.06;
            } else {
              const rr = rnd() * (CR - CW - 0.06);
              o.x = Math.sin(a) * rr;
              o.z = Math.cos(a) * rr;
              o.y = CW + 0.01;
            }
            o.v = 0.18 + rnd() * 0.12;
          }
          if (o.on) {
            o.y += o.v * dt0;
            if (o.y > lv) o.on = false;
          }
          pv.set(vx + o.x, CY + o.y, CZ + o.z);
          sc.setScalar(o.on ? 0.009 : 0);
          mtx.compose(pv, q0, sc);
          dots.setMatrixAt(base + NP + NN + i, mtx);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      setHook('__msA', null);
    }
  };
}

function clampK(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** 전로 안쪽 벽 반지름(바닥 높이 y) */
function rAt(y: number): number {
  const r = CR;
  const h = CH;
  const w = CW + 0.006;
  if (y < h * 0.14) return lerp(r * 0.72, r * 0.95, y / (h * 0.14)) - w;
  if (y < h * 0.35) return lerp(r * 0.95, r, (y - h * 0.14) / (h * 0.21)) - w;
  return lerp(r, r * 0.97, (y - h * 0.35) / (h * 0.2)) - w;
}

function moltenProfile(lv: number): THREE.Vector2[] {
  const y0 = CW + 0.004;
  const pts: [number, number][] = [
    [0, y0],
    [rAt(y0), y0],
    [rAt(CH * 0.14), CH * 0.14],
    [rAt(CH * 0.3), CH * 0.3],
    [rAt(lv), lv],
    [0, lv]
  ];
  return pts.map(([a, b]) => new THREE.Vector2(a, b));
}

function capGeo(prof: THREE.Vector2[], phi: number): THREE.BufferGeometry {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(prof.map((v) => new THREE.Vector2(v.x, v.y))));
  geo.rotateY(phi - Math.PI / 2);
  return geo;
}
