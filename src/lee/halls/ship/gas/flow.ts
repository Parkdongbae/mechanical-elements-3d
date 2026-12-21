// 전시대 ship-flng-flow: 바다 위 가스 공장 흐름 모형(작게 줄인 모형, 일반 원리를 단순하게).
// 바다를 자른 유리 물통: 바닥 모래층과 가스전(주황 둥근 덩이) → 올라오는 관(물속 굽은 관) → 공장 뱃머리 계류 장치 → 갑판 위 「걸러 깨끗이」 →
// 「식혀서 액체로」(냉매가 도는 파란 고리) → 몸통 속 「탱크에 모으기」(한쪽을 잘라 액체가 보인다) → 옆으로 뻗은 팔 → 곁에 붙은 운반선.
// 흰 점 = 가스, 파란 점 = 액체. 칸을 고르면 그 자리에 빛 고리와 하는 일, 「처음부터 따라가기」는 큰 점 하나가 칸마다 멈추며 끝까지 간다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FlowDots } from '../../../../musk/kit/fx';
import type { Ctx } from '../common';
import { boxPlinth, light, MID, tagSheet, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag, tube } from './bag';
import { flngGeometry, smallCarrierGeometry } from './flng';
import { focusFit, head, tail, SPOT, ease, type Disp } from './util';

const S = SPOT.flow;
const PH = S.h;
const SEA0 = PH + 0.16;
const WT = PH + 0.95;
/** 공장 크기(작게 줄인 모형, 폭/길이 비율은 프렐류드와 같게) */
const FL = 5.2;
const FB = FL * (74 / 488);
const FD = 0.42;
const FWL = 0.22;
const FX = -0.4;
const FZ = 0.25;
const FK = WT - FWL;
/** 운반선 */
const CL = 3.0;
const CB = 0.47;
const CD = 0.27;
const CWL = 0.12;
const CZ = -0.98;
const CX = -0.3;

type V3 = [number, number, number];

export function buildFlow(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.flow;
  const obj = new THREE.Group();
  obj.name = 'gas-flow';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  light(c, [S.x - 2.0, kit.ceiling - 0.6, S.z + 4.4], [S.x - 1.0, 1.3, S.z], { color: MID, intensity: 230, angle: 0.5, lens: 'mid' });
  light(c, [S.x + 2.2, kit.ceiling - 0.6, S.z + 4.4], [S.x + 1.0, 1.3, S.z], { color: MID, intensity: 200, angle: 0.5, lens: 'mid' });

  // ── 공장 모형(뱃머리가 −x 를 보게 거울로 뒤집는다 — 잘린 쪽은 앞(+z) 그대로) ──
  const fp = flngGeometry({ L: FL, B: FB, D: FD, WL: FWL, cut: { a: -0.42, b: -0.2, hole: 0 }, rows: 7, modA: -0.18 });
  const W = (x: number, y: number, z: number): V3 => [S.x + x, y, S.z + z];
  const wx = (x: number): number => FX - x; // 공장 지역 x → 전시대 x
  const deckY = FK + FD;
  const bag = new ColorBag();
  bag.addColored(fp.geo, new THREE.Matrix4().makeTranslation(S.x + FX, FK, S.z + FZ).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)));
  // 운반선
  bag.addColored(smallCarrierGeometry(CL, CB, CD, CWL), new THREE.Matrix4().makeTranslation(S.x + CX, WT - CWL, S.z + CZ));
  // 바닥 모래층 · 유리 물통 틀
  bag.add(new THREE.BoxGeometry(S.hw * 2 - 0.2, SEA0 - PH, S.hd * 2 - 0.2), 0x6e5f44, W(0, (PH + SEA0) / 2, 0));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) bag.add(new THREE.BoxGeometry(0.05, WT - SEA0 + 0.02, 0.05), 0x3a4049, W(sx * (S.hw - 0.12), (SEA0 + WT) / 2, sz * (S.hd - 0.12)));
  // 가스전(모래 속 둥근 덩이 — 위가 조금 드러난다)
  const field: V3 = [wx(fp.turretX), SEA0, FZ + 0.2];
  bag.add(new THREE.SphereGeometry(0.5, 24, 12), 0xe0a040, W(field[0], SEA0 - 0.02, field[2]), undefined, [1.2, 0.16, 0.8]);
  // 올라오는 관(물속 굽은 관)
  const riserPts = [
    new THREE.Vector3(field[0], SEA0 + 0.04, field[2]),
    new THREE.Vector3(field[0] + 0.5, SEA0 + 0.18, field[2] + 0.1),
    new THREE.Vector3(field[0] + 0.35, SEA0 + 0.45, field[2] + 0.05),
    new THREE.Vector3(field[0], FK + 0.02, FZ)
  ];
  const riser = new THREE.CatmullRomCurve3(riserPts);
  const rg = new THREE.TubeGeometry(riser, 40, 0.032, 8, false);
  rg.translate(S.x, 0, S.z);
  bag.add(rg, 0xf0b030);
  // 식히기 칸의 냉매 고리(굵은 관 고리)
  const coolC: V3 = [wx(fp.coolX), deckY + 0.42, FZ];
  const ringG = new THREE.TorusGeometry(0.22, 0.018, 8, 40);
  bag.add(ringG, 0x3a8aff, W(coolC[0], coolC[1], coolC[2] + 0.02));
  // 팔 끝 → 운반선 받는 곳(호스)
  const hose = tube(W(wx(fp.armX), FK + FD + 0.24, FZ - FB * 0.62), W(CX + 0.2, WT - CWL + CD + 0.08, CZ + CB * 0.2), 0.016, 6);
  bag.addM(hose.geo, 0x2a2f36, hose.m);
  // 탱크 속 액체(잘린 구간)
  const tA = wx(-0.42 * FL) - 0.04;
  const tB = wx(-0.2 * FL) + 0.04;
  c.statics.add(bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide })));
  const liqMat = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, emissive: 0x2b78c0, emissiveIntensity: c.bright ? 0.4 : 0.9, transparent: true, opacity: 0.8, roughness: 0.1 });
  const liq = new THREE.Mesh(new THREE.BoxGeometry(tB - tA, FD * 0.55, FB * 0.42), liqMat);
  liq.position.set((tA + tB) / 2, FK + 0.06 + FD * 0.275, FZ + FB * 0.23);
  obj.add(liq);
  // 물(유리 물통)
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(S.hw * 2 - 0.26, WT - SEA0 - 0.004, S.hd * 2 - 0.26), // 밑면을 모래 윗면보다 4 mm 위로(같은 평면 깜빡임 막기)
    new THREE.MeshStandardMaterial({ color: c.bright ? 0x0c5683 : 0x0e4666, transparent: true, opacity: c.bright ? 0.7 : 0.55, roughness: c.bright ? 0.55 : 0.2, envMapIntensity: c.bright ? 0.2 : 1, depthWrite: false })
  );
  water.position.set(0, (SEA0 + WT + 0.004) / 2, 0);
  water.renderOrder = 8;
  water.name = 'gas-flow-water';
  obj.add(water);

  // ── 흐름 길(전시대 지역 좌표) ──
  const top = deckY + 0.34;
  const stagePos: V3[] = [
    [field[0], SEA0 + 0.06, field[2]],
    [wx(fp.filterX), top, FZ + 0.17],
    [coolC[0], top, FZ],
    [(tA + tB) / 2, FK + 0.22, FZ + FB * 0.23],
    [CX + 0.2, WT - CWL + CD + 0.1, CZ]
  ];
  const gasPts: THREE.Vector3[] = [...riser.getPoints(24), new THREE.Vector3(field[0], deckY + 0.3, FZ), new THREE.Vector3(...stagePos[1]!), new THREE.Vector3(stagePos[2]![0] - 0.22, top, FZ)];
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(coolC[0] + Math.cos(a) * 0.22, coolC[1] + Math.sin(a) * 0.22, coolC[2] + 0.05));
  }
  const liqPts: THREE.Vector3[] = [
    new THREE.Vector3(stagePos[2]![0] + 0.22, top, FZ),
    new THREE.Vector3(stagePos[3]![0], top, FZ + 0.1),
    new THREE.Vector3(stagePos[3]![0], FK + 0.22, FZ + FB * 0.23),
    new THREE.Vector3(stagePos[3]![0] - 0.3, FK + 0.22, FZ + FB * 0.23),
    new THREE.Vector3(stagePos[3]![0] - 0.3, deckY + 0.12, FZ - 0.05),
    new THREE.Vector3(wx(fp.armX), deckY + 0.12, FZ - FB * 0.42),
    new THREE.Vector3(wx(fp.armX), deckY + 0.3, FZ - FB * 0.42),
    new THREE.Vector3(wx(fp.armX), deckY + 0.24, FZ - FB * 0.62),
    new THREE.Vector3(...stagePos[4]!)
  ];
  const poly = (pts: THREE.Vector3[]): THREE.CurvePath<THREE.Vector3> => {
    const cp = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(pts[i]!, pts[i + 1]!));
    return cp;
  };
  const fGas = new FlowDots(poly(gasPts), { count: 36, color: 0xffffff, size: 0.075, speed: 0.55 });
  const fRing = new FlowDots(poly(ringPts), { count: 14, color: 0x6ab4ff, size: 0.06, speed: 0.4 });
  const fLiq = new FlowDots(poly(liqPts), { count: 30, color: 0x3a8aff, size: 0.075, speed: 0.5 });
  obj.add(fGas, fRing, fLiq);
  // 따라가기 점: 모든 점을 한 길로
  const allPts = [...gasPts, ...liqPts];
  const allCurve = poly(allPts);
  const lens = allCurve.getCurveLengths();
  const total = allCurve.getLength();
  const stopAt = (p: V3): number => {
    // 길 위 가장 가까운 꼭짓점의 거리(길이 비율)
    let best = 0;
    let bd = Infinity;
    allPts.forEach((q, i) => {
      const d = q.distanceTo(new THREE.Vector3(...p));
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best === 0 ? 0 : lens[best - 1]! / total;
  };
  const stops = stagePos.map(stopAt);
  stops[0] = 0;
  stops[4] = 1;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false }));
  marker.visible = false;
  marker.renderOrder = 5;
  obj.add(marker);
  // 고른 칸 빛 고리
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, toneMapped: false, depthTest: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  halo.renderOrder = 6;
  obj.add(halo);

  // 이름표
  const tags: TagItem[] = [
    { text: U.tags[0]!, pos: [field[0] - 0.2, SEA0 + 0.02, S.hd - 0.1] },
    { text: U.tags[1]!, pos: [field[0] + 0.62, SEA0 + 0.38, field[2] + 0.2] },
    { text: U.tags[2]!, pos: [stagePos[1]![0], top + 0.22, FZ + 0.3] },
    { text: U.tags[3]!, pos: [coolC[0], coolC[1] + 0.34, FZ + 0.3] },
    { text: U.tags[4]!, pos: [stagePos[3]![0], FK + 0.02, FZ + FB * 0.5 + 0.05] },
    { text: U.tags[5]!, pos: [wx(fp.armX), deckY + 0.5, FZ - FB * 0.5] },
    { text: U.tags[6]!, pos: [FX + 0.2, deckY + 0.95, FZ] },
    { text: U.tags[7]!, pos: [CX - 0.9, WT - CWL + CD + 0.35, CZ] },
    { text: GAS.scaleSmall, pos: [S.hw - 1.0, PH - 0.12, S.hd + 0.015] }
  ];
  obj.add(tagSheet(tags, 0.075));

  // ── 움직임 ──
  const st = { pick: -1, follow: -1, pause: 0, at: 0, haloK: 0, done: false };
  const tick = (dt: number, t: number): void => {
    fGas.update(dt);
    fRing.update(dt);
    fLiq.update(dt);
    // 따라가기
    if (st.follow >= 0) {
      if (st.pause > 0) st.pause -= dt;
      else {
        st.at += (dt * 0.45) / total;
        const next = stops[st.follow + 1];
        if (next === undefined || st.at >= 1) {
          st.at = 1;
          st.follow = -1;
          st.done = true;
        } else if (st.at >= next) {
          st.at = next;
          st.follow++;
          st.pick = st.follow;
          st.pause = 1.8;
          exp.onStage(st.follow);
        }
      }
      marker.visible = true;
      marker.position.copy(allCurve.getPointAt(Math.min(1, Math.max(0, st.at))));
    } else if (!st.done) marker.visible = false;
    // 빛 고리
    st.haloK = ease(st.haloK, st.pick >= 0 ? 1 : 0, dt, 6);
    halo.visible = st.haloK > 0.02 && st.pick >= 0;
    if (st.pick >= 0) {
      const p = stagePos[st.pick]!;
      halo.position.set(p[0], p[1], p[2]);
      halo.scale.setScalar((0.8 + 0.12 * Math.sin(t * 4)) * st.haloK);
    }
  };
  const exp = new FlowExp(st);
  return {
    object: obj,
    experience: exp,
    update(dt, t) {
      tick(Math.min(dt, 0.05), t);
    },
    dispose() {
      /* 도형·재질은 주인이 거둔다 */
    }
  };
}

class FlowExp implements Experience {
  private seg: { set(i: number): void } | null = null;
  private job: HTMLElement | null = null;
  constructor(private st: { pick: number; follow: number; pause: number; at: number; done: boolean }) {}
  onStage(i: number): void {
    this.seg?.set(i);
    if (this.job) this.job.textContent = GAS.ui.flow.jobs[i]!;
    sfx('blip', 0.35);
    if (i === 4 && this.job) this.job.textContent = `${GAS.ui.flow.jobs[4]} ${GAS.demoDone}`;
  }
  enter(x: ExperienceCtx): void {
    const T = GAS.flow;
    const U = GAS.ui.flow;
    head(x, T, 0);
    this.seg = x.panel.choices([...U.stages], (i) => {
      this.st.follow = -1;
      this.st.done = false;
      this.st.pick = i;
      if (this.job) this.job.textContent = U.jobs[i]!;
      sfx('blip', 0.35);
    }, -1);
    this.job = x.panel.text('', '');
    x.panel.button(U.all, () => {
      this.st.follow = 0;
      this.st.at = 0;
      this.st.pick = 0;
      this.st.pause = 1.8;
      this.st.done = false;
      this.onStage(0);
      sfx('whoosh', 0.4);
    }, true);
    x.panel.text([GAS.walls.flow.note], 'mk-exp-note');
    tail(x, T);
    focusFit(x, { pos: [S.x - 0.4, 4.6, S.z + 6.2], target: [S.x - 0.2, 1.0, S.z - 0.3] }, 1.0);
    x.setOrbitLimits(3, 11);
  }
  update(): void {}
  exit(): void {
    this.st.follow = -1;
    this.st.pick = -1;
    this.st.done = false;
    this.seg = null;
    this.job = null;
  }
}

