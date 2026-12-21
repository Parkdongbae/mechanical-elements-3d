// screen-small-emit 「아주 작은 발광 소자 화면 (지금)」: 왼쪽 = 양자점 화면 부화소 셋(크게 키운 기둥), 오른쪽 = 작은 발광 소자를 하나씩 옮겨 심는 모형.
// 왼쪽: 셋 모두 아래에서 파란빛을 낸다. 빨강·초록 기둥은 양자점 층을 지나며 색이 바뀌고, 파랑 기둥은 그대로 나온다(S203). 숫자 없음.
// 오른쪽: 소자 판(원판)에서 집게 머리가 소자를 하나 집어 화면 판의 자리에 놓으면 그 자리가 빛난다(일반 원리, 숫자·시간 없음 — S204 주의).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, COOL, boxPlinth, light, tagSheet, type TagItem } from '../common';
import { PANEL } from '../data';
import { Demo, type Disp, colorBoxes, ease, focusFit, head, tail, vcMat } from './util';

export const EMIT_POS: [number, number] = [16.6, 5.4];
const PH = 0.2;
const COLX = [-1.75, -1.15, -0.55];
const COL_W = 0.42;
const COL_Y0 = PH + 0.05;
const COL_H = 1.75;
const EMIT_Y = COL_Y0 + 0.25;
const QD_Y = COL_Y0 + 0.95;
const SUBC = [0xff3b3b, 0x2fe05a, 0x3b7bff];
const BLUE = 0x3b7bff;

/** 옮겨 심기: 소자 판(원판)과 화면 판 */
const GX = 6;
const GZ = 4;
const SRC = { x: 0.75, z: -0.55, p: 0.13 };
const DST = { x: 1.75, z: 0.25, p: 0.16 };
const TABLE_Y = PH + 0.32;

export function buildEmit(c: Ctx): Disp {
  const T = PANEL.smallEmit;
  const [OX, OZ] = EMIT_POS;
  boxPlinth(c, OX, OZ, 2.45, 1.3, PH);
  light(c, [OX - 1.1, 6.0, OZ + 3.0], [OX - 1.1, 1.0, OZ], { color: COOL, intensity: 160, angle: 0.45, lens: 'cool' });
  light(c, [OX + 1.3, 6.0, OZ + 3.0], [OX + 1.3, 0.7, OZ], { color: COOL, intensity: 150, angle: 0.45, lens: 'cool' });

  const g = new THREE.Group();
  g.name = 'screen-small-emit';

  // ── 양자점 기둥 셋 ──
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const cols: THREE.Mesh[] = [];
  for (const x of COLX) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(COL_W, COL_H, COL_W), glassMat);
    m.position.set(x, COL_Y0 + COL_H / 2 + 0.003, 0);
    m.renderOrder = 1;
    g.add(m);
    cols.push(m);
  }
  // 기둥 바닥·발광층 받침(정적)
  const base = new THREE.Mesh(
    colorBoxes([
      ...COLX.map((x) => ({ s: [COL_W + 0.06, 0.05, COL_W + 0.06] as [number, number, number], p: [OX + x, COL_Y0 + 0.025, OZ] as [number, number, number], color: 0x2a2f38 })),
      ...COLX.map((x) => ({ s: [COL_W, 0.04, COL_W] as [number, number, number], p: [OX + x, EMIT_Y - 0.1, OZ] as [number, number, number], color: 0x9aa4b0 }))
    ]),
    vcMat(0.4, 0.4)
  );
  c.statics.add(base);
  // 발광층(파랑) 셋 + 양자점 층 판(빨강·초록 기둥)
  const emitMat = new THREE.MeshBasicMaterial({ color: BLUE, toneMapped: false });
  const emitters = new THREE.InstancedMesh(new THREE.BoxGeometry(COL_W - 0.04, 0.1, COL_W - 0.04), emitMat, 3);
  const m4 = new THREE.Matrix4();
  COLX.forEach((x, k) => emitters.setMatrixAt(k, m4.makeTranslation(x, EMIT_Y, 0)));
  g.add(emitters);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xe6eef6, transparent: true, opacity: 0.35, roughness: 0.3, depthWrite: false });
  for (let k = 0; k < 3; k++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(COL_W - 0.03, 0.12, COL_W - 0.03), slabMat);
    s.position.set(COLX[k]!, QD_Y, 0);
    g.add(s);
  }
  // 양자점 알갱이(빨강·초록 기둥에만)
  const NQ = 26;
  const qd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NQ * 2);
  let qi = 0;
  const rnd = (s: number): number => {
    const v = Math.sin(s * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < NQ; i++) {
      qd.setMatrixAt(qi, m4.makeTranslation(COLX[k]! + (rnd(qi + 1) - 0.5) * (COL_W - 0.1), QD_Y + (rnd(qi + 7) - 0.5) * 0.08, (rnd(qi + 13) - 0.5) * (COL_W - 0.1)));
      qd.setColorAt(qi, new THREE.Color(SUBC[k]!).multiplyScalar(0.85));
      qi++;
    }
  }
  g.add(qd);
  // 빛 줄기(기둥마다 아래 파랑 · 위 바뀐 색)
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 10, 1, true);
  const beams = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }), 6);
  beams.renderOrder = 3;
  g.add(beams);
  // 빛 알갱이(올라간다)
  const NPH = 18;
  const photons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NPH);
  g.add(photons);

  // ── 옮겨 심기 ──
  const tray = new THREE.Mesh(
    colorBoxes([
      { s: [GX * SRC.p + 0.16, 0.05, GZ * SRC.p + 0.16], p: [OX + SRC.x, TABLE_Y - 0.025, OZ + SRC.z], color: 0x8e99a8 },
      { s: [GX * DST.p + 0.2, 0.05, GZ * DST.p + 0.2], p: [OX + DST.x, TABLE_Y - 0.025, OZ + DST.z], color: 0x1d232c },
      { s: [0.1, TABLE_Y - PH - 0.05, 0.1], p: [OX + SRC.x, PH + (TABLE_Y - PH - 0.05) / 2, OZ + SRC.z], color: 0x3a4049 },
      { s: [0.1, TABLE_Y - PH - 0.05, 0.1], p: [OX + DST.x, PH + (TABLE_Y - PH - 0.05) / 2, OZ + DST.z], color: 0x3a4049 },
      // 기둥 넷 + 남북으로 뻗은 레일 둘(들보가 그 위를 움직인다)
      ...[0.25, 2.25].flatMap((x) => [
        { s: [0.06, 1.25, 0.06] as [number, number, number], p: [OX + x, PH + 0.62, OZ - 1.0] as [number, number, number], color: 0x5b616b },
        { s: [0.06, 1.25, 0.06] as [number, number, number], p: [OX + x, PH + 0.62, OZ + 1.0] as [number, number, number], color: 0x5b616b },
        { s: [0.08, 0.08, 2.06] as [number, number, number], p: [OX + x, PH + 1.25, OZ] as [number, number, number], color: 0x5b616b }
      ]),
      // 화면 판 자리 줄(전선)
      ...Array.from({ length: GZ }, (_, j) => ({ s: [GX * DST.p, 0.008, 0.012] as [number, number, number], p: [OX + DST.x, TABLE_Y + 0.004, OZ + DST.z + (j - (GZ - 1) / 2) * DST.p] as [number, number, number], color: 0xc89b45 }))
    ]),
    vcMat(0.45, 0.35)
  );
  c.statics.add(tray);
  const NCH = GX * GZ;
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.035, 0.075), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NCH);
  g.add(chips);
  const headG = new THREE.Group();
  const headMesh = new THREE.Mesh(
    colorBoxes([
      { s: [0.16, 0.12, 0.16], p: [0, 0.06, 0], color: 0xb9c0c8 },
      { s: [0.03, 0.22, 0.03], cyl: true, p: [0, -0.11, 0], color: 0x8e99a8 },
      { s: [0.06, 0.02, 0.06], p: [0, -0.23, 0], color: 0x4f7dff }
    ]),
    vcMat(0.3, 0.6)
  );
  headG.add(headMesh);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2a2f38 }));
  headG.add(cable);
  g.add(headG);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.09), new THREE.MeshStandardMaterial({ color: 0x8e99a8, metalness: 0.5, roughness: 0.35 }));
  g.add(bridge);

  const items: TagItem[] = [
    { text: T.tagEmit, pos: [COLX[1]!, EMIT_Y - 0.06, COL_W / 2 + 0.28], color: BLUE },
    { text: T.tagQd, pos: [COLX[0]! - 0.05, QD_Y + 0.02, COL_W / 2 + 0.28], color: 0xff6a6a },
    { text: T.tagNoQd, pos: [COLX[2]! + 0.05, QD_Y + 0.3, COL_W / 2 + 0.28], color: BLUE },
    { text: T.tagQdSide, pos: [-1.15, COL_Y0 + COL_H + 0.25, 0] },
    { text: T.tagMoveSide, pos: [1.25, PH + 1.55, -1.0] },
    { text: T.tagSrc, pos: [SRC.x, TABLE_Y + 0.12, SRC.z - 0.45], color: 0x8e99a8 },
    { text: T.tagDst, pos: [DST.x, TABLE_Y + 0.12, DST.z + 0.55], color: 0x4f7dff },
    { text: PANEL.common.scaleSmall, pos: [0, PH + 0.08, 1.38], pitch: 0.9, color: 0x8a9aa0 }
  ];
  g.add(tagSheet(items, 0.11));

  // ── 상태 ──
  const S = {
    sel: -1, // -1 셋 모두, 0~2 하나
    time: 0,
    placed: 0,
    auto: false,
    /** 옮기는 중: 0 없음, 1 집으러 감, 2 내림·집음, 3 옮김, 4 내림·놓음 */
    phase: 0,
    pt: 0,
    hx: SRC.x - 0.6,
    hy: TABLE_Y + 0.7,
    hz: SRC.z
  };
  const order = (i: number): number => i; // 화면 판 자리 차례 = 소자 차례
  const srcPos = (i: number): [number, number] => [SRC.x + ((i % GX) - (GX - 1) / 2) * SRC.p, SRC.z + (Math.floor(i / GX) - (GZ - 1) / 2) * SRC.p];
  const dstPos = (i: number): [number, number] => [DST.x + ((i % GX) - (GX - 1) / 2) * DST.p, DST.z + (Math.floor(i / GX) - (GZ - 1) / 2) * DST.p];
  /** 소자 색: 화면 판 한 줄에 빨강·초록·파랑이 차례로 */
  const chipCol = (i: number): THREE.Color => new THREE.Color(SUBC[i % 3]!);
  const col = new THREE.Color();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const q = new THREE.Quaternion();

  const layoutChips = (): void => {
    for (let i = 0; i < NCH; i++) {
      const k = order(i);
      if (k < S.placed) {
        const [x, z] = dstPos(k);
        chips.setMatrixAt(i, m4.makeTranslation(x, TABLE_Y + 0.018, z));
        chips.setColorAt(i, col.copy(chipCol(k)).multiplyScalar(0.9));
      } else if (k === S.placed && S.phase >= 3) {
        chips.setMatrixAt(i, m4.makeTranslation(S.hx, S.hy - 0.26, S.hz));
        chips.setColorAt(i, col.copy(chipCol(k)).multiplyScalar(0.35));
      } else {
        const [x, z] = srcPos(k);
        chips.setMatrixAt(i, m4.makeTranslation(x, TABLE_Y + 0.018, z));
        chips.setColorAt(i, col.copy(chipCol(k)).multiplyScalar(0.35));
      }
    }
    chips.instanceMatrix.needsUpdate = true;
    if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
    headG.position.set(S.hx, S.hy, S.hz);
    bridge.position.set(1.25, PH + 1.25 + 0.075, S.hz);
    const top = PH + 1.29;
    const len = Math.max(0.01, top - (S.hy + 0.12));
    cable.scale.set(1, len, 1);
    cable.position.set(0, 0.12 + len / 2, 0);
  };
  layoutChips();

  const paintQd = (): void => {
    COLX.forEach((x, k) => {
      const on = S.sel < 0 || S.sel === k;
      const a = on ? 1 : 0.18;
      emitters.setColorAt(k, col.setHex(BLUE).multiplyScalar(0.25 + 0.75 * a));
      // 아래(파랑) · 위(바뀐 색)
      const lo = QD_Y - 0.06 - (EMIT_Y + 0.05);
      pos.set(x, EMIT_Y + 0.05 + lo / 2, 0);
      beams.setMatrixAt(k * 2, m4.compose(pos, q.identity(), sc.set(on ? 1 : 0.5, lo, on ? 1 : 0.5)));
      beams.setColorAt(k * 2, col.setHex(BLUE).multiplyScalar(0.2 + 0.8 * a));
      const hi = COL_Y0 + COL_H + 0.25 - (QD_Y + 0.06);
      pos.set(x, QD_Y + 0.06 + hi / 2, 0);
      beams.setMatrixAt(k * 2 + 1, m4.compose(pos, q.identity(), sc.set(on ? 1 : 0.5, hi, on ? 1 : 0.5)));
      beams.setColorAt(k * 2 + 1, col.setHex(SUBC[k]!).multiplyScalar(0.2 + 0.8 * a));
    });
    for (const m of [emitters, beams]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  paintQd();

  /** 한 개 옮기기 시작 */
  const startMove = (): boolean => {
    if (S.phase !== 0 || S.placed >= NCH) return false;
    S.phase = 1;
    S.pt = 0;
    return true;
  };
  const reset = (): void => {
    S.placed = 0;
    S.phase = 0;
    S.auto = false;
    S.hx = SRC.x - 0.6;
    S.hy = TABLE_Y + 0.7;
    S.hz = SRC.z;
    layoutChips();
  };

  const exp = new EmitExp(S, { paintQd, startMove, reset, total: NCH });
  return {
    object: g,
    experience: exp,
    update(dt) {
      S.time += dt;
      exp.tick(dt);
      // 빛 알갱이: 기둥마다 6개씩 위로, 양자점 층을 지나면 색이 바뀐다
      for (let i = 0; i < NPH; i++) {
        const k = i % 3;
        const on = S.sel < 0 || S.sel === k;
        const f = ((S.time * 0.35 + i / NPH) % 1 + 1) % 1;
        const y = EMIT_Y + 0.08 + f * (COL_Y0 + COL_H + 0.2 - EMIT_Y);
        pos.set(COLX[k]!, y, 0);
        photons.setMatrixAt(i, m4.compose(pos, q.identity(), sc.setScalar(on ? 1 : 0)));
        photons.setColorAt(i, col.setHex(y > QD_Y ? SUBC[k]! : BLUE));
      }
      photons.instanceMatrix.needsUpdate = true;
      if (photons.instanceColor) photons.instanceColor.needsUpdate = true;
      // 옮기기
      if (S.phase === 0 && S.auto) {
        if (!startMove()) S.auto = false;
      }
      if (S.phase > 0) {
        S.pt += dt;
        const k = S.placed;
        const [sx, sz] = srcPos(k);
        const [dx, dz] = dstPos(k);
        const upY = TABLE_Y + 0.62;
        const downY = TABLE_Y + 0.27;
        const go = (tx: number, ty: number, tz: number, kk = 7): boolean => {
          S.hx = ease(S.hx, tx, dt, kk);
          S.hy = ease(S.hy, ty, dt, kk);
          S.hz = ease(S.hz, tz, dt, kk);
          return Math.abs(S.hx - tx) + Math.abs(S.hy - ty) + Math.abs(S.hz - tz) < 0.01;
        };
        if (S.phase === 1 && go(sx, upY, sz)) S.phase = 2;
        else if (S.phase === 2 && go(sx, downY, sz, 9)) {
          S.phase = 3;
          sfx('blip', 0.25);
        } else if (S.phase === 3) {
          if (S.hy < upY - 0.01) go(sx, upY, sz, 9);
          else if (go(dx, upY, dz)) S.phase = 4;
        } else if (S.phase === 4 && go(dx, downY, dz, 9)) {
          S.placed++;
          S.phase = 0;
          S.hy = upY;
          sfx('ok', 0.25);
          exp.placedChanged();
        }
        layoutChips();
      }
    },
    dispose() {
      beamGeo.dispose();
    }
  };
}

type ES = { sel: number; placed: number; auto: boolean; phase: number };

class EmitExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private seg: { set(i: number): void } | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private autoBtn: HTMLButtonElement | null = null;
  private demo = new Demo();
  constructor(
    private S: ES,
    private f: { paintQd: () => void; startMove: () => boolean; reset: () => void; total: number }
  ) {}

  private pick(i: number): void {
    const T = PANEL.smallEmit;
    this.S.sel = i;
    this.seg?.set(i);
    this.f.paintQd();
    const cd = T.cards[i]!;
    this.card?.set(cd[0], cd[1], cd[2]);
    sfx('blip', 0.4);
  }
  placedChanged(): void {
    const T = PANEL.smallEmit;
    const k = this.S.placed / this.f.total;
    this.meter?.set(k, k >= 1 ? T.fillDone : k > 0 ? T.fillSome : T.fillNone);
    if (k >= 1 && this.autoBtn) this.autoBtn.textContent = T.auto;
  }
  private setAuto(on: boolean): void {
    this.S.auto = on;
    if (this.autoBtn) this.autoBtn.textContent = on ? PANEL.smallEmit.autoStop : PANEL.smallEmit.auto;
  }

  enter(x: ExperienceCtx): void {
    const T = PANEL.smallEmit;
    head(x, T, 1);
    x.panel.text([T.qdLabel], 'mk-exp-note');
    this.seg = x.panel.choices(T.subs, (i) => {
      this.demo.stop();
      this.pick(i);
    }, this.S.sel);
    this.card = x.panel.card();
    if (this.S.sel >= 0) this.pick(this.S.sel);
    else this.card.set('', T.cardAll[0], T.cardAll[1]);
    x.panel.text([T.moveLabel], 'mk-exp-note');
    this.meter = x.panel.meter(T.fill);
    this.placedChanged();
    x.panel.button(T.one, () => {
      this.demo.stop();
      this.f.startMove();
    });
    this.autoBtn = x.panel.button(this.S.auto ? T.autoStop : T.auto, () => {
      this.demo.stop();
      this.setAuto(!this.S.auto);
    });
    x.panel.button(PANEL.common.reset, () => {
      this.demo.stop();
      this.f.reset();
      this.setAuto(false);
      this.placedChanged();
    });
    x.panel.button(
      PANEL.common.demo,
      () =>
        this.demo.start([
          [0, () => this.pick(2)],
          [2.0, () => this.pick(0)],
          [4.0, () => this.pick(1)],
          [6.0, () => this.f.startMove()],
          [8.5, () => this.f.startMove()],
          [11.0, () => this.f.startMove()]
        ]),
      true
    );
    tail(x, T);
    const [OX, OZ] = EMIT_POS;
    // 모형 오른쪽(옮겨 심기 판)이 설명 창에 가리지 않게 과녁을 오른쪽으로, 조금 물러서서 본다
    focusFit(x, { pos: [OX + 0.75, 3.2, OZ + 6.3], target: [OX + 0.6, 0.95, OZ - 0.1] }, 1.1);
    x.setOrbitLimits(2, 9);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.setAuto(false);
    this.S.sel = -1;
    this.f.paintQd();
    this.card = null;
    this.seg = null;
    this.meter = null;
    this.autoBtn = null;
  }
}
