// ★ 전시대 ship-lng-tank: 사람 키만 한 화물창 벽 단면 쌓기(아주 크게 키운 모형).
// 왼쪽 = 차가운 액체(약 영하 162 ℃), 오른쪽 = 선체(배의 안쪽 철판, 처음부터 서 있다)와 바깥. 학생이 액체 쪽부터 층을 쌓는다:
// 1차 막 → 단열 패널 → 2차 막 → 단열 패널 → 선체(판정 _fixes.md). 「액체 넣어 보기」를 누르면 층마다 온도 색, 들어오는 열 화살표,
// 끓어 나오는 가스(거품·김)와 계기 둘(끓어 나오는 가스 · 선체가 차가워진 정도)로 결과를 보인다. 쉬움은 틀린 자리에서 바로 까닭을, 보통은 마음대로 쌓고 결과로 까닭을.
// 두 번째 조작 「주름과 온도」: 평평한 막과 주름진 막을 식혀, 당겨지는 힘 화살표를 견준다(ship.md 조작 글). 체험의 막대·색은 「모형 값」.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { boxPlinth, light, MID, tagSheet, tag, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag } from './bag';
import { layerGeo, layerMat, corrugated, type LayerKind } from './layers';
import { Board, Demo, focusFit, head, tail, SPOT, clamp01, ease, smooth, tempColor, txt, arrowGeo, type Disp } from './util';

const S = SPOT.tank;
const PH = S.h;
/** 벽 높이·깊이, 바닥 */
const WH = 2.2;
const WD = 1.2;
const Y0 = PH + 0.06;
/** 액체 칸(왼쪽) */
const LX0 = -2.3;
const LX1 = -1.2;
/** 층 두께 */
const TH: Record<'p' | 'i' | 's', number> = { p: 0.1, i: 0.42, s: 0.07 };
/** 선체(고정) */
const HX0 = LX1 + TH.p + TH.i + TH.s + TH.i;
const HT = 0.14;
const HX1 = HX0 + HT;
/** 액체 높이 */
const LIQ_TOP = Y0 + 1.7;
/** 주름과 온도 받침 */
const RIG = { x: 1.75, z: 0.05, y: 0.95 };

type Card = 'p' | 'i' | 's';
/** 카드 4장: 1차 막 · 단열 A · 2차 막 · 단열 B */
const CARDS: Card[] = ['p', 'i', 's', 'i'];
const RIGHT: Card[] = ['p', 'i', 's', 'i'];

interface Eval {
  contact: number; // 첫 막 자리(0~3), 없으면 −1(선체)
  wet: boolean[]; // 자리마다 젖었나
  temps: number[]; // 자리마다 온도(0 차가움 ~ 1 따뜻함), 4 = 선체
  boil: number;
  hullCold: number;
  result: keyof typeof GAS.ui.tank.result;
  /** 온도 그림용 점(x, k) */
  profile: [number, number][];
}

/** 쌓은 층으로 결과 계산(모형 값). slots: 자리 0~3 에 놓인 카드 번호(없으면 −1) */
function evaluate(slots: number[]): Eval {
  const kinds = slots.map((c) => (c < 0 ? null : CARDS[c]!));
  let contact = -1;
  for (let k = 0; k < 4; k++) {
    if (kinds[k] === 'p' || kinds[k] === 's') {
      contact = k;
      break;
    }
  }
  const wet = kinds.map((_, k) => contact < 0 || k < contact);
  // 열 저항(모형 값): 마른 단열 1, 젖은 단열 0.06, 빈 자리(공기) 0.05 · 젖은 빈 자리 0, 막 0.01, 선체 0.01, 바깥 0.6
  const R: number[] = kinds.map((kd, k): number => {
    if (kd === 'i') return wet[k] ? 0.06 : 1;
    if (kd === null) return wet[k] ? 0 : 0.05;
    return 0.01;
  });
  const Rin = R.reduce((a, b) => a + b, 0) + 0.01;
  const Rout = 0.6;
  const Rt = Rin + Rout;
  const temps: number[] = [];
  let acc = 0;
  const profile: [number, number][] = [[LX1 - 0.4, 0]];
  let x = LX1;
  for (let k = 0; k < 4; k++) {
    const w = kinds[k] ? TH[kinds[k]!] : TH[RIGHT[k]!];
    profile.push([x, acc / Rt]);
    temps.push((acc + R[k]! / 2) / Rt);
    acc += R[k]!;
    x += w;
    profile.push([x, acc / Rt]);
  }
  temps.push((acc + 0.005) / Rt);
  profile.push([HX1, (acc + 0.01) / Rt], [HX1 + 0.9, 1]);
  const boil = clamp01(0.45 / (Rin + 0.15));
  const hullCold = clamp01(1 - Rin / Rt);
  // 까닭
  const after = (k0: number, kd: Card): number => {
    for (let k = k0 + 1; k < 4; k++) if (kinds[k] === kd) return k;
    return -1;
  };
  let result: Eval['result'];
  const dry = kinds.filter((kd, k) => kd === 'i' && !wet[k]).length;
  const second = contact >= 0 ? (kinds[contact] === 'p' ? after(contact, 's') : after(contact, 'p')) : -1;
  const gapAfterSecond = second >= 0 ? kinds.slice(second + 1).filter((kd) => kd === 'i').length : 0;
  if (contact < 0) result = 'hullTouch';
  else if (kinds.slice(0, contact).some((kd) => kd === 'i')) result = 'soaked';
  else if (kinds[contact] === 's' && after(contact, 'p') >= 0) result = 'swapped';
  else if (dry < 2) result = 'fewInsul';
  else if (second < 0) result = 'noSecond';
  else if (gapAfterSecond < 1) result = 'noGapHull';
  else if (kinds.every((kd, k) => kd === RIGHT[k])) result = 'ok';
  else result = 'other';
  return { contact, wet, temps, boil, hullCold, result, profile };
}

export function buildTank(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.tank;
  const obj = new THREE.Group();
  obj.name = 'gas-tank';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  light(c, [S.x - 1.2, kit.ceiling - 0.6, S.z + 4.2], [S.x - 0.6, 1.2, S.z], { color: MID, intensity: 200, angle: 0.5, lens: 'mid' });
  light(c, [S.x + 2.2, kit.ceiling - 0.6, S.z + 3.6], [S.x + 1.6, 1.1, S.z], { color: MID, intensity: 120, angle: 0.35, lens: 'mid' });

  // ── 고정된 것(정적): 바닥판, 액체 칸 뒤판·틀, 선체 받침, 주름과 온도 받침 ──
  const fb = new ColorBag();
  fb.add(new THREE.BoxGeometry(HX1 - LX0 + 0.1, 0.06, WD + 0.1), 0x3a4049, [S.x + (LX0 + HX1) / 2, PH + 0.03, S.z]);
  // 액체 칸: 뒤판(어두운 유리 틀) + 기둥
  fb.add(new THREE.BoxGeometry(LX1 - LX0, WH, 0.04), 0x22303c, [S.x + (LX0 + LX1) / 2, Y0 + WH / 2, S.z - WD / 2 - 0.02]);
  fb.add(new THREE.BoxGeometry(0.05, WH + 0.06, 0.05), 0x3a4049, [S.x + LX0, Y0 + WH / 2, S.z + WD / 2]);
  fb.add(new THREE.BoxGeometry(0.05, WH + 0.06, 0.05), 0x3a4049, [S.x + LX0, Y0 + WH / 2, S.z - WD / 2]);
  fb.add(new THREE.BoxGeometry(LX1 - LX0, 0.05, 0.05), 0x3a4049, [S.x + (LX0 + LX1) / 2, Y0 + WH + 0.02, S.z + WD / 2]);
  // 선체(고정 — 맨 바깥 철판)
  fb.addColored(layerGeo('hull', HT, WH, WD), new THREE.Matrix4().makeTranslation(S.x + HX0 + HT / 2, Y0 + WH / 2, S.z));
  // 주름과 온도 받침(작은 탁자 + 기둥 넷)
  fb.add(new THREE.BoxGeometry(1.15, 0.05, 0.9), 0x3a4049, [S.x + RIG.x, RIG.y - 0.025, S.z + RIG.z]);
  fb.add(new THREE.BoxGeometry(0.12, RIG.y - PH - 0.05, 0.12), 0x3a4049, [S.x + RIG.x, PH + (RIG.y - PH - 0.05) / 2, S.z + RIG.z]);
  for (const dx of [-0.5, 0.5])
    for (const dz of [-0.18, 0.18]) fb.add(new THREE.BoxGeometry(0.05, 0.16, 0.05), 0x2a2f36, [S.x + RIG.x + dx, RIG.y + 0.08, S.z + RIG.z + dz]);
  const fixed = fb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 }));
  c.statics.add(fixed);

  // ── 움직이는 것(전시대 묶음, 지역 좌표) ──
  // 층 4장
  const layerMeshes: THREE.Mesh[] = CARDS.map((kd) => {
    const m = new THREE.Mesh(layerGeo(kd, TH[kd], WH, WD), layerMat(kd));
    m.visible = false;
    obj.add(m);
    return m;
  });
  // 층 이름표(층마다 하나 — 층과 함께 움직인다)
  const names = [U.cards[0]!, U.cards[1]!, U.cards[2]!, U.cards[1]!];
  const layerTags = CARDS.map((_, i) => {
    const t = tag(names[i]!, 0.075);
    t.position.set(0, WH / 2 + 0.16 + (i % 2) * 0.17, WD / 2 + 0.02);
    layerMeshes[i]!.add(t);
    return t;
  });
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8b95a1, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0, depthWrite: false });
  // 선체 온도 빛(선체 앞면에 얹는 얇은 판)
  const hullGlow = new THREE.Mesh(new THREE.PlaneGeometry(WD - 0.02, WH - 0.02), hullMat);
  hullGlow.rotation.y = Math.PI / 2;
  hullGlow.position.set(HX1 + 0.004, Y0 + WH / 2, 0);
  obj.add(hullGlow);
  // 액체(왼쪽 칸 + 빈 자리로 스며든 혀)
  const liqMat = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, emissive: 0x2b78c0, emissiveIntensity: c.bright ? 0.35 : 0.8, transparent: true, opacity: 0.72, roughness: 0.06, depthWrite: false });
  const liq = new THREE.Mesh(new THREE.BoxGeometry(1, 1, WD - 0.04), liqMat);
  liq.renderOrder = 2;
  obj.add(liq);
  // 김 칸 유리(앞)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(LX1 - LX0, WH), new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false }));
  glass.position.set((LX0 + LX1) / 2, Y0 + WH / 2, WD / 2 + 0.003);
  glass.renderOrder = 4;
  obj.add(glass);
  // 끓는 거품 + 김(인스턴스)
  const NB = 70;
  const bubM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0x6ab4ff, emissiveIntensity: c.bright ? 0.2 : 0.6, roughness: 0.2, transparent: true, opacity: 0.85, depthWrite: false }), NB);
  bubM.renderOrder = 3;
  obj.add(bubM);
  const NV = 40;
  const vapMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x9fb8cc : 0xdbeeff, transparent: true, opacity: 0.32, depthWrite: false });
  const vapM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), vapMat, NV);
  vapM.renderOrder = 3;
  obj.add(vapM);
  // 열 화살표(바깥 → 안, 인스턴스)
  const NA = 8;
  const arrMat = new THREE.MeshStandardMaterial({ color: 0xff6a2a, emissive: 0xff4a10, emissiveIntensity: c.bright ? 0.4 : 1.2, roughness: 0.5 });
  const arrows = new THREE.InstancedMesh(arrowGeo(0.035, 0.28), arrMat, NA);
  obj.add(arrows);
  // 온도 그림 판(벽 위)
  let ev: Eval | null = null;
  const st = { filled: 0, fillT: 0, slots: [-1, -1, -1, -1] as number[], tempK: 0 };
  const graph = new Board(1024, 300, HX1 + 0.9 - LX0, 0.62, (g, w, h) => drawGraph(g, w, h), { transparent: true });
  graph.mesh.position.set((LX0 + HX1 + 0.9) / 2, Y0 + WH + 0.85, -WD / 2 + 0.05);
  obj.add(graph.mesh);
  function drawGraph(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = 'rgba(12,18,26,0.92)';
    g.beginPath();
    g.roundRect(0, 0, w, h, 22);
    g.fill();
    txt(g, U.graph, 24, 46, 34, '#ffffff');
    txt(g, U.cold, 24, h - 22, 26, '#7fb4ff');
    txt(g, U.warm, w - 24, 46, 26, '#ffb07a', 'right');
    const x0 = LX0;
    const x1 = HX1 + 0.9;
    const X = (x: number): number => ((x - x0) / (x1 - x0)) * w;
    const Y = (k: number): number => h - 30 - k * (h - 100);
    // 자리 경계
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 2;
    for (const xx of [LX1, HX0, HX1]) {
      g.beginPath();
      g.moveTo(X(xx), 60);
      g.lineTo(X(xx), h - 20);
      g.stroke();
    }
    if (!ev || st.filled < 0.5) {
      // 빈 검은 판으로 두지 않고 무엇이 그려질지 알려 준다
      txt(g, U.graphHint, w / 2, h / 2 + 14, 30, 'rgba(255,255,255,0.78)', 'center', 700);
      return;
    }
    g.lineWidth = 7;
    g.lineJoin = 'round';
    const gr = g.createLinearGradient(0, Y(0), 0, Y(1));
    gr.addColorStop(0, '#3a7cff');
    gr.addColorStop(0.5, '#e8f4ff');
    gr.addColorStop(1, '#ff8a3a');
    g.strokeStyle = gr;
    g.beginPath();
    ev.profile.forEach(([x, k], i) => (i ? g.lineTo(X(x), Y(k)) : g.moveTo(X(x), Y(k))));
    g.stroke();
  }

  // 이름표(고정)
  const tags: TagItem[] = [
    { text: U.liquid, pos: [(LX0 + LX1) / 2, Y0 + 0.35, WD / 2 + 0.02] },
    { text: U.hull, pos: [HX0 + HT / 2, Y0 + WH + 0.16, WD / 2 + 0.02] },
    { text: U.outside, pos: [HX1 + 0.55, Y0 + 0.25, 0.3] },
    { text: U.heatTag, pos: [HX1 + 0.55, Y0 + WH - 0.35, 0.3] },
    { text: GAS.scaleBig, pos: [-0.6, PH + 0.02, S.hd + 0.015], pitch: -0.25 },
    { text: U.flat, pos: [RIG.x, RIG.y + 0.45, RIG.z - 0.18] },
    { text: U.wavy, pos: [RIG.x, RIG.y - 0.07, RIG.z + 0.47] }
  ];
  const sheet = tagSheet(tags, 0.075);
  obj.add(sheet);
  const orderTag = tag(U.order, 0.07);
  orderTag.position.set(-0.2, PH - 0.1, S.hd + 0.015);
  obj.add(orderTag);

  // ── 주름과 온도: 평평한 띠·주름진 띠 + 당기는 힘 화살표 ──
  const flatGeo = new THREE.BoxGeometry(1.0, 0.012, 0.22);
  const flatMat = new THREE.MeshStandardMaterial({ color: 0xc9d1d9, metalness: 0.6, roughness: 0.3, emissive: 0x000000 });
  const flat = new THREE.Mesh(flatGeo, flatMat);
  flat.position.set(RIG.x, RIG.y + 0.17, RIG.z - 0.18);
  obj.add(flat);
  const wavyGeo = new THREE.PlaneGeometry(1.0, 0.22, 80, 1);
  wavyGeo.rotateX(-Math.PI / 2);
  const wavyBase = (wavyGeo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  const wavy = new THREE.Mesh(wavyGeo, new THREE.MeshStandardMaterial({ color: 0xd4dbe2, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x000000 }));
  wavy.position.set(RIG.x, RIG.y + 0.17, RIG.z + 0.18);
  obj.add(wavy);
  const pullMat = new THREE.MeshStandardMaterial({ color: 0xff4a3a, emissive: 0xff2a10, emissiveIntensity: c.bright ? 0.4 : 1.1 });
  const pulls = new THREE.InstancedMesh(arrowGeo(0.018, 0.3), pullMat, 4);
  obj.add(pulls);
  const setWavy = (k: number): void => {
    // k: 0 실온 → 1 극저온. 주름이 조금 펴지며(높이 줄어듦) 줄어드는 길이를 받아 준다
    const p = wavyGeo.attributes.position as THREE.BufferAttribute;
    const amp = 0.05 * (1 - 0.55 * k);
    const shrink = 1 - 0.02 * k;
    for (let i = 0; i < p.count; i++) {
      const x0 = wavyBase[i * 3]!;
      p.setX(i, x0 * shrink);
      p.setY(i, Math.max(0, Math.sin(((x0 + 0.5) / 1.0) * Math.PI * 8)) * amp);
    }
    p.needsUpdate = true;
    wavyGeo.computeVertexNormals();
  };
  setWavy(0);

  const m4 = new THREE.Matrix4();
  const qy = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const tc = new THREE.Color();
  // 거품·김 상태
  const bub = Array.from({ length: NB }, (_, i) => ({ x: LX0 + 0.1 + ((i * 37) % 97) / 97 * (LX1 - LX0 - 0.2), z: -0.45 + ((i * 53) % 89) / 89 * 0.9, y: Y0 + ((i * 29) % 83) / 83 * 1.6, v: 0.25 + ((i * 17) % 23) / 23 * 0.3, on: false }));
  const vap = Array.from({ length: NV }, (_, i) => ({ x: LX0 + 0.15 + ((i * 41) % 71) / 71 * (LX1 - LX0 - 0.3), z: -0.4 + ((i * 13) % 31) / 31 * 0.8, y: LIQ_TOP + ((i * 19) % 37) / 37 * 0.6, s: 0.6 + ((i * 7) % 11) / 11 * 0.6 }));
  // 층이 미끄러져 들어오는 움직임
  const anim = CARDS.map(() => ({ k: 0, target: 0, x: 0 }));

  const layout = (): void => {
    let x = LX1;
    const used = new Set<number>();
    for (let k = 0; k < 4; k++) {
      const ci = st.slots[k]!;
      const w = ci >= 0 ? TH[CARDS[ci]!] : TH[RIGHT[k]!];
      if (ci >= 0) {
        anim[ci]!.x = x + w / 2;
        anim[ci]!.target = 1;
        used.add(ci);
      }
      x += w;
    }
    CARDS.forEach((_, i) => {
      if (!used.has(i)) anim[i]!.target = 0;
    });
  };

  const applyLayers = (dt: number): void => {
    CARDS.forEach((_, i) => {
      const a = anim[i]!;
      a.k = ease(a.k, a.target, dt, 5);
      const m = layerMeshes[i]!;
      m.visible = a.k > 0.01;
      m.position.set(a.x, Y0 + WH / 2 + (1 - a.k) * 0.5, (1 - a.k) * 1.4);
      layerTags[i]!.visible = a.k > 0.9;
    });
  };

  const applyResult = (): void => {
    const filled = st.filled;
    // 액체 높이·혀
    const top = Y0 + (LIQ_TOP - Y0) * Math.max(0.001, filled);
    let xr = LX1;
    if (ev && filled > 0) {
      if (ev.contact < 0) xr = HX0;
      else {
        let x = LX1;
        for (let k = 0; k < ev.contact; k++) x += st.slots[k]! >= 0 ? TH[CARDS[st.slots[k]!]!] : TH[RIGHT[k]!];
        xr = x;
      }
    }
    // 왼쪽 칸 + 혀(모양 하나: 칸에서 xr 까지)
    liq.scale.set(xr - LX0 - 0.02, top - Y0, 1);
    liq.position.set((LX0 + 0.01 + xr - 0.01) / 2, Y0 + (top - Y0) / 2, 0);
    liq.visible = filled > 0.01;
    // 층 온도 빛
    CARDS.forEach((_, i) => {
      const mat = layerMeshes[i]!.material as THREE.MeshStandardMaterial;
      const k = st.slots.indexOf(i);
      if (!ev || k < 0 || filled < 0.95) {
        mat.emissive.setHex(0x000000);
        return;
      }
      const wet = ev.wet[k];
      tempColor(ev.temps[k]!, tc);
      mat.emissive.copy(wet ? new THREE.Color(0x2a6cff) : tc).multiplyScalar(c.bright ? 0.28 : 0.45);
    });
    // 선체
    if (ev && filled > 0.95) {
      tempColor(1 - ev.hullCold, tc);
      hullMat.color.copy(tc);
      hullMat.opacity = 0.55;
    } else hullMat.opacity = 0;
  };

  const tick = (dt: number, t: number): void => {
    applyLayers(dt);
    if (st.fillT > 0) {
      st.filled = Math.min(1, st.filled + dt / 1.2);
      if (st.filled >= 1) st.fillT = 0;
      applyResult();
      if (st.filled >= 1) graph.redraw();
    }
    const boil = ev && st.filled > 0.95 ? ev.boil : 0;
    // 거품
    for (let i = 0; i < NB; i++) {
      const b = bub[i]!;
      const on = i < Math.round(NB * boil);
      if (on) {
        b.y += dt * b.v * (0.6 + boil);
        if (b.y > LIQ_TOP - 0.03) b.y = Y0 + 0.05;
      }
      pv.set(b.x, b.y, b.z);
      sc.setScalar(on ? 0.6 + 0.6 * ((b.y - Y0) / (LIQ_TOP - Y0)) : 0.0001);
      m4.compose(pv, qy, sc);
      bubM.setMatrixAt(i, m4);
    }
    bubM.instanceMatrix.needsUpdate = true;
    // 김(액체 위로 올라가 흩어짐)
    for (let i = 0; i < NV; i++) {
      const v = vap[i]!;
      const on = i < Math.round(NV * boil);
      v.y += dt * (0.12 + boil * 0.25);
      if (v.y > Y0 + WH - 0.1) v.y = LIQ_TOP;
      const life = (v.y - LIQ_TOP) / (Y0 + WH - 0.1 - LIQ_TOP);
      pv.set(v.x + Math.sin(t * 0.8 + i) * 0.05 * life, v.y, v.z);
      sc.setScalar(on ? v.s * (0.35 + 0.5 * life) * (1 - 0.6 * life * life) : 0.0001);
      m4.compose(pv, qy, sc);
      vapM.setMatrixAt(i, m4);
    }
    vapM.instanceMatrix.needsUpdate = true;
    vapMat.opacity = 0.3 * (1 - 0.3 * Math.sin(t));
    // 열 화살표: 바깥(오른쪽)에서 선체로. 길이 = 들어오는 열(끓는 양) — 채우기 전에는 숨김
    const heatK = ev && st.filled > 0.95 ? 0.25 + 0.75 * boil : 0;
    for (let i = 0; i < NA; i++) {
      const y = Y0 + 0.2 + (i / (NA - 1)) * (WH - 0.4);
      const z = i % 2 ? 0.25 : -0.15;
      const wob = 0.05 * Math.sin(t * 3 + i);
      const len = heatK * 0.75;
      qy.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
      pv.set(HX1 + 0.12 + len + wob, y, z);
      if (len > 0.001) sc.set(1, len, 1);
      else sc.setScalar(0.0001);
      m4.compose(pv, qy, sc);
      arrows.setMatrixAt(i, m4);
    }
    qy.identity();
    arrows.instanceMatrix.needsUpdate = true;
    // 주름과 온도
    const k = st.tempK;
    tempColor(1 - k, tc);
    flatMat.emissive.copy(tc).multiplyScalar(k * (c.bright ? 0.25 : 0.4));
    (wavy.material as THREE.MeshStandardMaterial).emissive.copy(tc).multiplyScalar(k * (c.bright ? 0.25 : 0.4));
    const pull = [k * 0.42, k * 0.07];
    [0, 1].forEach((row) => {
      const zz = RIG.z + (row ? 0.18 : -0.18);
      for (const side of [-1, 1]) {
        const len = Math.max(0.0001, pull[row]!);
        // 꼬리는 기둥 쪽, 머리는 띠 가운데 쪽(띠가 줄어들며 기둥을 안으로 당긴다)
        qy.setFromAxisAngle(new THREE.Vector3(0, 0, 1), side < 0 ? -Math.PI / 2 : Math.PI / 2);
        pv.set(RIG.x + side * 0.5, RIG.y + 0.27, zz);
        if (len > 0.002) sc.set(1, len, 1);
        else sc.setScalar(0.0001);
        m4.compose(pv, qy, sc);
        pulls.setMatrixAt(row * 2 + (side < 0 ? 0 : 1), m4);
      }
    });
    qy.identity();
    pulls.instanceMatrix.needsUpdate = true;
  };

  applyResult();
  const exp = new TankExp(st, {
    place: (ci) => {
      const k = st.slots.indexOf(-1);
      if (k < 0) return false;
      st.slots[k] = ci;
      ev = null;
      st.filled = 0;
      st.fillT = 0;
      layout();
      applyResult();
      graph.redraw();
      return true;
    },
    undo: () => {
      for (let k = 3; k >= 0; k--)
        if (st.slots[k]! >= 0) {
          st.slots[k] = -1;
          break;
        }
      ev = null;
      st.filled = 0;
      st.fillT = 0;
      layout();
      applyResult();
      graph.redraw();
    },
    reset: () => {
      st.slots = [-1, -1, -1, -1];
      ev = null;
      st.filled = 0;
      st.fillT = 0;
      layout();
      applyResult();
      graph.redraw();
    },
    fill: () => {
      ev = evaluate(st.slots);
      st.filled = 0;
      st.fillT = 1;
      return ev;
    },
    setTemp: (k) => {
      st.tempK = k;
      setWavy(k);
    },
    nextSlot: () => st.slots.indexOf(-1),
    used: (ci) => st.slots.includes(ci)
  });
  return {
    object: obj,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      tick(Math.min(dt, 0.05), t);
    },
    dispose() {
      graph.tex.dispose();
    }
  };
}

interface TankApi {
  place(ci: number): boolean;
  undo(): void;
  reset(): void;
  fill(): Eval;
  setTemp(k: number): void;
  nextSlot(): number;
  used(ci: number): boolean;
}

class TankExp implements Experience {
  private x: ExperienceCtx | null = null;
  private mode = 0;
  private level = 0;
  private demo = new Demo();
  private cardBtns: HTMLButtonElement[] = [];
  private msg: HTMLElement | null = null;
  private jobs: HTMLElement | null = null;
  private mBoil: { set(k: number, text?: string): void } | null = null;
  private mHull: { set(k: number, text?: string): void } | null = null;
  private fillBtn: HTMLButtonElement | null = null;
  private tempSlider: { set(v: number): void } | null = null;
  private mPull: { set(k: number, text?: string): void } | null = null;
  private tempDemo = -1;
  private pending: Eval | null = null;
  private pendT = 0;
  constructor(
    private st: { tempK: number },
    private api: TankApi
  ) {}

  tick(dt: number): void {
    this.demo.update(dt);
    if (this.pending) {
      this.pendT += dt;
      if (this.pendT > 1.25) {
        this.showResult(this.pending);
        this.pending = null;
      }
    }
    if (this.tempDemo >= 0) {
      this.tempDemo += dt;
      const k = smooth(0.3, 2.6, this.tempDemo) - smooth(4.0, 6.0, this.tempDemo) * 0.0;
      this.api.setTemp(k);
      this.tempSlider?.set(Math.round(k * 100));
      this.refreshTemp();
      if (this.tempDemo > 3.2) {
        this.tempDemo = -1;
        this.say(GAS.demoDone, false);
      }
    }
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.build();
    x.setOrbitLimits(2.5, 9);
  }

  private view(): void {
    if (!this.x) return;
    if (this.mode === 0) focusFit(this.x, { pos: [S.x - 0.5, 2.6, S.z + 5.6], target: [S.x - 0.3, 1.45, S.z] }, 1.0);
    else focusFit(this.x, { pos: [S.x + RIG.x, RIG.y + 1.2, S.z + 2.1], target: [S.x + RIG.x, RIG.y + 0.2, S.z] }, 1.0);
  }

  private build(): void {
    const x = this.x!;
    const U = GAS.ui.tank;
    const T = GAS.tank;
    x.panel.clear();
    this.cardBtns = [];
    head(x, T, 0);
    x.panel.choices([U.modes[0]!, U.modes[1]!], (i) => {
      this.mode = i;
      this.demo.stop();
      this.tempDemo = -1;
      this.build();
    }, this.mode);
    if (this.mode === 0) {
      x.panel.choices([U.levels[0]!, U.levels[1]!], (i) => {
        this.level = i;
        this.demo.stop();
        this.api.reset();
        this.build();
      }, this.level);
      x.panel.text([U.levelNote[this.level]!], 'mk-exp-note');
      x.panel.text([U.pickHead], 'mk-exp-lead');
      const row = document.createElement('div');
      row.className = 'mk-exp-seg';
      x.panel.body.appendChild(row);
      // 카드 셋(단열 패널은 두 장)
      [0, 1, 2].forEach((kind) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => this.pick(kind));
        row.appendChild(b);
        this.cardBtns.push(b);
      });
      this.jobs = x.panel.text('', 'mk-exp-note');
      this.msg = x.panel.text('', '');
      this.mBoil = x.panel.meter(U.meterBoil);
      this.mHull = x.panel.meter(U.meterHull);
      this.fillBtn = x.panel.button(U.fill, () => this.doFill(), true);
      x.panel.button(U.undo, () => {
        this.demo.stop();
        this.api.undo();
        this.clearResult();
        this.paintCards();
      });
      x.panel.button(U.reset, () => {
        this.demo.stop();
        this.api.reset();
        this.clearResult();
        this.paintCards();
      });
      x.panel.button(GAS.demo, () => this.runDemo());
      x.panel.text([U.jobs[4]!], 'mk-exp-note');
      x.panel.text([GAS.modelValue], 'mk-exp-note');
      tail(x, T);
      x.panel.text([T.scale], 'mk-exp-note');
      this.clearResult();
      this.paintCards();
    } else {
      this.tempSlider = x.panel.slider({
        label: U.tempSlider,
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(this.st.tempK * 100),
        ends: [U.tempEnds[0]!, U.tempEnds[1]!],
        format: (v) => U.tempState[v <= 3 ? 0 : v >= 97 ? 2 : 1]!,
        onInput: (v) => {
          this.tempDemo = -1;
          this.api.setTemp(v / 100);
          this.refreshTemp();
        }
      });
      this.mPull = x.panel.meter(U.meterPull);
      this.msg = x.panel.text([U.wavyNote], 'mk-exp-note');
      x.panel.button(GAS.demo, () => {
        this.api.setTemp(0);
        this.tempDemo = 0;
        sfx('whoosh', 0.4);
      });
      x.panel.text([GAS.modelValue], 'mk-exp-note');
      tail(x, T);
      this.refreshTemp();
    }
    this.view();
  }

  private refreshTemp(): void {
    const U = GAS.ui.tank;
    const k = this.st.tempK;
    this.mPull?.set(k, U.pullText[k < 0.05 ? 0 : k < 0.7 ? 1 : 2]!);
  }

  /** 남은 카드 수 */
  private left(kind: number): number[] {
    const ids = kind === 0 ? [0] : kind === 1 ? [1, 3] : [2];
    return ids.filter((i) => !this.api.used(i));
  }

  private paintCards(): void {
    const U = GAS.ui.tank;
    const full = this.api.nextSlot() < 0;
    this.cardBtns.forEach((b, kind) => {
      const n = this.left(kind).length;
      b.textContent = kind === 1 ? `${U.cards[1]} ×${n}` : U.cards[kind]!;
      b.disabled = n === 0 || full;
      b.style.opacity = b.disabled ? '0.45' : '1';
    });
    if (this.fillBtn) this.fillBtn.disabled = this.level === 0 && !full;
    if (this.fillBtn) this.fillBtn.style.opacity = this.fillBtn.disabled ? '0.5' : '1';
  }

  private say(s: string, bad: boolean): void {
    if (!this.msg) return;
    this.msg.innerHTML = `<p>${s}</p>`;
    this.msg.style.borderLeft = `4px solid ${bad ? '#ff6a4a' : '#35c07a'}`;
    this.msg.style.paddingLeft = '10px';
  }

  private clearResult(): void {
    if (this.msg) {
      this.msg.innerHTML = '';
      this.msg.style.borderLeft = '';
    }
    this.mBoil?.set(0, '');
    this.mHull?.set(0, '');
    this.pending = null;
  }

  private pick(kind: number): void {
    const U = GAS.ui.tank;
    const slot = this.api.nextSlot();
    if (slot < 0) return;
    const ids = this.left(kind);
    if (!ids.length) return;
    const want = RIGHT[slot]!;
    const kd: Card = kind === 0 ? 'p' : kind === 1 ? 'i' : 's';
    if (this.level === 0 && kd !== want) {
      this.say(U.slotWhy[slot]!, true);
      sfx('wrong', 0.5);
      return;
    }
    this.api.place(ids[0]!);
    sfx('blip', 0.5);
    this.clearResult();
    if (this.jobs) this.jobs.textContent = U.jobs[kd === 'p' ? 0 : kd === 's' ? 2 : slot >= 3 ? 3 : 1]!;
    this.paintCards();
    if (this.level === 0 && this.api.nextSlot() < 0) this.doFill();
  }

  private doFill(): void {
    if (this.fillBtn?.disabled) return;
    const ev = this.api.fill();
    this.clearResult();
    this.pending = ev;
    this.pendT = 0;
    sfx('whoosh', 0.35);
  }

  private showResult(ev: Eval): void {
    const U = GAS.ui.tank;
    const ok = ev.result === 'ok';
    this.say(U.result[ev.result], !ok && ev.result !== 'other');
    this.mBoil?.set(ev.boil, U.boilText[ev.boil < 0.25 ? 0 : ev.boil < 0.6 ? 1 : 2]!);
    this.mHull?.set(ev.hullCold, U.hullText[ev.hullCold < 0.3 ? 0 : ev.hullCold < 0.6 ? 1 : 2]!);
    sfx(ok ? 'ok' : 'wrong', 0.5);
  }

  private runDemo(): void {
    this.api.reset();
    this.clearResult();
    this.paintCards();
    const lv = this.level;
    this.level = 0;
    const seq: [number, () => void][] = [
      [0.5, () => this.pick(0)],
      [1.9, () => this.pick(1)],
      [3.3, () => this.pick(2)],
      [4.7, () => this.pick(1)],
      [7.6, () => {
        this.level = lv;
        this.paintCards();
      }]
    ];
    this.demo.start(seq);
    sfx('whoosh', 0.4);
  }

  update(): void {}
  exit(): void {
    this.demo.stop();
    this.tempDemo = -1;
    this.api.reset();
    this.api.setTemp(0);
    this.st.tempK = 0;
    this.mode = 0;
    this.x = null;
    this.cardBtns = [];
    this.msg = this.jobs = null;
    this.mBoil = this.mHull = this.mPull = null;
    this.fillBtn = null;
    this.tempSlider = null;
    this.pending = null;
  }
}

void clamp01;
void corrugated;
export type { LayerKind };
