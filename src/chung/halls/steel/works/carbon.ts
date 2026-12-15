// 제철관 — 「탄소를 줄이는 계획」: 같은 높이의 순서 칸 세 개 + 화살표(1단계 전기로-고로 복합 공정, 2단계 하이아크 새 전기로, 수소 환원 제철 — 모두 「계획」「연구 중」),
// 그리고 환원 원리 한 장: 지금의 고로(CO 가스가 산소를 떼어 CO₂)와 연구 중인 수소 환원(수소가 산소를 떼어 물)을 알갱이 움직임으로 견준다(값 T08~T12, T23).
// 줄이는 비율 숫자는 쓰지 않는다(_fixes.md).

import * as THREE from 'three';
import type { CameraView, Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT, roundRect, wrapText } from '../../../../musk/kit/text';
import { type Ctx, focusFit, boxPlinth, light, tagSheet, canvasTex, lectern, smooth, clamp01, lerp, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const CX = -11.0;
const CZ = 9.6;
const BH = 0.8;
const STEP_COLORS = [0x3f6fa8, 0xc9742a, 0x2a9d8f];

export interface CarbonApi {
  setMode(m: 0 | 1): void;
  mode(): number;
  pick(i: number): void;
  setManual(m: boolean): void;
}

export function buildCarbon(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.carbon;
  const M = c.M;
  const S = c.statics;
  const bright = c.bright;
  boxPlinth(c, CX, CZ, 2.6, 1.0, BH);

  // ───────── 순서 칸(왼쪽) ─────────
  // 세 칸은 높이가 모두 같다 — 높이가 「줄이는 양」처럼 읽히지 않게, 칸 사이 화살표로 순서만 보인다.
  const stepX = [CX - 2.05, CX - 1.15, CX - 0.25];
  const STEP_H = 0.42;
  const STEP_W = 0.62;
  const stepMat = (i: number): THREE.Material => c.P.get(`st:cbStep${i}`, () => new THREE.MeshStandardMaterial({ color: [0x3f6fa8, 0xc9742a, 0x2a9d8f][i]!, roughness: 0.5, metalness: 0.2 }));
  stepX.forEach((x, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(STEP_W, STEP_H, 0.8), stepMat(i));
    b.position.set(x, BH + STEP_H / 2, CZ + 0.05);
    S.add(b);
  });
  // 순서 화살표(칸 사이, 같은 높이) — 몸통 + 머리
  const arrowMat = c.P.get('st:cbArrow', () => new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.45, metalness: 0.1 }));
  for (let i = 0; i < 2; i++) {
    const ax = (stepX[i]! + stepX[i + 1]!) / 2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), arrowMat);
    shaft.position.set(ax - 0.05, BH + STEP_H / 2, CZ + 0.42);
    S.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 12), arrowMat);
    head.rotation.z = -Math.PI / 2;
    head.position.set(ax + 0.07, BH + STEP_H / 2, CZ + 0.42);
    S.add(head);
  }
  // 뒤 큰 판(캔버스)
  const bw = 2.9;
  const bh = 1.55;
  const tex = canvasTex(1536, Math.round((1536 * bh) / bw), (g) => {
    const Wc = 1536;
    const Hc = Math.round((1536 * bh) / bw);
    g.fillStyle = '#0f151d';
    g.fillRect(0, 0, Wc, Hc);
    g.strokeStyle = '#2a9d8f';
    g.lineWidth = 8;
    g.strokeRect(6, 6, Wc - 12, Hc - 12);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#7fe0d0';
    g.font = `800 44px ${FONT}`;
    g.fillText(T.boardNote, 56, 78);
    g.fillStyle = '#ffffff';
    g.font = `900 80px ${FONT}`;
    g.fillText(T.boardTitle, 56, 166);
    T.steps.forEach((s, i) => {
      const y = 220 + i * 200;
      g.fillStyle = ['#3f6fa8', '#c9742a', '#2a9d8f'][i]!;
      roundRect(g, 56, y, 190, 70, 16);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 44px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s.k, 151, y + 37);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.font = `800 52px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(s.t, 276, y + 54);
      g.font = `500 34px ${FONT}`;
      g.fillStyle = '#c4d0de';
      const lines = wrapText(g, s.n, Wc - 340);
      lines.slice(0, 3).forEach((l, k) => g.fillText(l, 276, y + 108 + k * 42));
    });
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: bright ? 0.55 : 0.8, roughness: 0.4 }));
  // 판 아래끝이 순서 칸(윗면 BH + STEP_H)보다 위에 오게 — 앞에서 볼 때 칸에 가리지 않게
  const BOARD_Y = BH + STEP_H + 0.12 + bh / 2;
  board.position.set(CX - 1.15, BOARD_Y, CZ - 0.85);
  kit.root.add(board);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, bh + 0.08, 0.04), M.steelDark);
  backing.position.set(CX - 1.15, BOARD_Y, CZ - 0.9);
  S.add(backing);
  for (const dx of [-1.3, 1.3]) {
    const legH = BOARD_Y - bh / 2 - BH;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legH, 0.06), M.steelDark);
    leg.position.set(CX - 1.15 + dx, BH + legH / 2, CZ - 0.9);
    S.add(leg);
  }

  // ───────── 환원 원리 한 장(오른쪽) ─────────
  const RXc = CX + 1.5;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 1.6), M.ink);
  plate.position.set(RXc, BH + 0.03, CZ + 0.05);
  S.add(plate);
  // 철광석 알(가운데) + 산소
  const oreMat = new THREE.MeshStandardMaterial({ color: 0x5c2a1e, roughness: 0.85, flatShading: true });
  const ore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), oreMat);
  ore.position.set(RXc, BH + 0.42, CZ + 0.05);
  kit.root.add(ore);
  const NO = 6;
  const oxy = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NO);
  oxy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  oxy.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NO * 3).fill(1), 3);
  oxy.frustumCulled = false;
  kit.root.add(oxy);
  // 기체(반응 전)·생성물(반응 후)
  const NM = 14;
  const mol = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NM);
  mol.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mol.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NM * 3).fill(1), 3);
  mol.frustumCulled = false;
  kit.root.add(mol);
  // 위 글자(지금 보는 것)
  const lcv = document.createElement('canvas');
  lcv.width = 1024;
  lcv.height = 220;
  const ltex = new THREE.CanvasTexture(lcv);
  ltex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.494), new THREE.MeshBasicMaterial({ map: ltex, transparent: true, depthWrite: false, toneMapped: false }));
  label.position.set(RXc, BH + 1.45, CZ + 0.05);
  label.renderOrder = 3;
  kit.root.add(label);
  let labelKey = -1;
  const paintLabel = (m: number): void => {
    if (labelKey === m) return;
    labelKey = m;
    const g = lcv.getContext('2d')!;
    g.clearRect(0, 0, lcv.width, lcv.height);
    const info = m === 0 ? T.moleculeNow : T.moleculePlan;
    g.fillStyle = 'rgba(12,15,20,0.94)';
    roundRect(g, 0, 0, lcv.width, lcv.height, 26);
    g.fill();
    g.fillStyle = m === 0 ? '#ff8a4a' : '#5fe0c8';
    g.fillRect(0, 22, 12, lcv.height - 44);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = m === 0 ? '#ffb089' : '#9ff5e6';
    g.font = `800 46px ${FONT}`;
    g.fillText(info[0]!, 44, 80);
    g.fillStyle = '#ffffff';
    g.font = `700 38px ${FONT}`;
    wrapText(g, info[1]!, 930).forEach((l, i) => g.fillText(l, 44, 140 + i * 46));
    ltex.needsUpdate = true;
  };
  kit.root.add(
    tagSheet(
      [
        // 철광석 알 이름표는 받침 앞면에(알을 가리지 않게)
        { text: T.oreTag, pos: [RXc, BH - 0.2, CZ + 1.015], color: STEEL_COLOR2 },
        // 칸 위 이름표 두 줄(윗줄 단계 이름, 아랫줄 계획/연구 중) — 칸 폭 안에 들어가게 짧게
        ...[0, 1, 2].flatMap((i): { text: string; pos: [number, number, number]; color: number }[] => [
          { text: TEXT.carbon.stepShort[i] ?? '', pos: [stepX[i]!, BH + STEP_H + 0.38, CZ + 0.62], color: STEP_COLORS[i]! },
          { text: TEXT.carbon.steps[i]!.k, pos: [stepX[i]!, BH + STEP_H + 0.18, CZ + 0.62], color: STEP_COLORS[i]! }
        ])
      ],
      0.15
    )
  );

  // ───────── 모의 ─────────
  let mode: 0 | 1 = 0;
  let manual = false;
  let tAmb = 0;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const cCO = new THREE.Color(1.0, 0.52, 0.1);
  const cCO2 = new THREE.Color(0.6, 0.68, 0.86);
  const cH2 = new THREE.Color(0.55, 1.0, 0.8);
  const cH2O = new THREE.Color(0.35, 0.65, 1.0);
  const cO = new THREE.Color(0.45, 0.85, 1.0);
  let time = 0;
  paintLabel(0);

  function update(dt: number): void {
    dt = Math.min(dt, 0.05);
    time += dt;
    if (!manual) {
      tAmb += dt;
      const m = Math.floor(tAmb / 10) % 2 === 0 ? 0 : 1;
      if (m !== mode) mode = m as 0 | 1;
    }
    paintLabel(mode);
    const base = new THREE.Vector3(RXc, BH + 0.42, CZ + 0.05);
    // 산소: 철광석 표면 여섯 곳
    for (let i = 0; i < NO; i++) {
      const a = (i / NO) * Math.PI * 2 + 0.4;
      const cap = 0.55 + 0.45 * Math.sin(time * 2.2 + i * 1.7); // 떼어졌다 붙었다(되풀이해서 보여 줘요)
      dummy.position.set(base.x + Math.cos(a) * 0.36, base.y + Math.sin(a * 1.3) * 0.15, base.z + Math.sin(a) * 0.36);
      dummy.scale.setScalar(0.07 * (0.3 + 0.7 * cap));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      oxy.setMatrixAt(i, dummy.matrix);
      oxy.setColorAt(i, cO);
    }
    oxy.instanceMatrix.needsUpdate = true;
    if (oxy.instanceColor) oxy.instanceColor.needsUpdate = true;
    // 기체와 생성물
    for (let i = 0; i < NM; i++) {
      const ph = (time / 4.2 + i / NM) % 1;
      const lane = ((i % 4) - 1.5) * 0.13;
      let x: number;
      let y: number;
      let z = base.z + lane;
      let s: number;
      if (ph < 0.42) {
        const k = ph / 0.42;
        x = lerp(RXc - 1.1, RXc - 0.4, smooth(0, 1, k));
        y = BH + 0.2 + 0.12 * Math.sin(k * 6 + i);
        s = mode === 0 ? 0.075 : 0.05;
        col.copy(mode === 0 ? cCO : cH2);
      } else if (ph < 0.52) {
        const k = (ph - 0.42) / 0.1;
        x = RXc - 0.4 + 0.1 * k;
        y = BH + 0.3 + 0.1 * k;
        z = base.z + lane * (1 - k);
        s = (mode === 0 ? 0.075 : 0.05) * (1 + 0.8 * Math.sin(k * Math.PI));
        col.copy(mode === 0 ? cCO : cH2).lerp(cO, k);
      } else {
        const k = (ph - 0.52) / 0.48;
        x = lerp(RXc - 0.3, RXc + 1.1, smooth(0, 1, k));
        y = BH + 0.4 + 0.45 * Math.sin(k * Math.PI * 0.8) + 0.2 * k;
        z = base.z + lane * k;
        s = mode === 0 ? 0.1 : 0.085;
        col.copy(mode === 0 ? cCO2 : cH2O);
      }
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mol.setMatrixAt(i, dummy.matrix);
      mol.setColorAt(i, col);
    }
    mol.instanceMatrix.needsUpdate = true;
    if (mol.instanceColor) mol.instanceColor.needsUpdate = true;
    ore.rotation.y += dt * 0.3;
    void clamp01;
  }
  update(0.016);

  let pickedStep = -1;
  const api: CarbonApi = {
    setMode(m) {
      mode = m;
    },
    mode: () => mode,
    pick(i) {
      pickedStep = i;
    },
    setManual(m) {
      manual = m;
      tAmb = 0;
      if (!m) mode = 0;
    }
  };
  void pickedStep;

  const lx = CX + 0.2;
  const lz = CZ + 1.75;
  lectern(c, lx, lz, 0);
  // 남쪽 벽이 가까워 비스듬히(남동쪽에서) 본다 — 벽에 막혀 위에서 내려다보지 않게
  // 조작 칸이 화면 오른쪽을 덮으므로 시선 가운데를 전시물보다 오른쪽에 둔다(전시물이 화면 왼쪽에 오게)
  const view: CameraView = { pos: [CX + 0.7, 4.6, 13.2], target: [CX + 0.35, 1.9, CZ - 0.5] };
  kit.station({
    id: T.id,
    title: T.title,
    pos: [lx, lz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.8,
    verb: T.verb,
    desc: T.desc,
    experience: new CarbonExperience(api, view),
    view
  });
  // 옆 「돌고 도는 쇠」(x −4.6)와 함께 비추는 넓은 조명 하나(빛 개수를 아끼려고)
  light(c, [-7.8, 9.4, 13.0], [-7.8, 1.0, CZ], { intensity: 330, angle: 0.6, lens: 'cool', color: 0xf0f2ff });
  return { stations: 1, update };
}


class CarbonExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private seg: { set(i: number): void } | null = null;
  constructor(
    private api: CarbonApi,
    private view: CameraView
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.carbon;
    this.api.setManual(true);
    this.api.setMode(0);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    this.card.set(T.steps[0]!.k, T.one, T.know);
    x.panel.text(T.stepsHead, 'mk-exp-note');
    x.panel.choices(
      T.steps.map((s) => s.t),
      (i) => {
        const s = T.steps[i]!;
        this.card?.set(s.k, s.t, s.n);
        this.api.pick(i);
        if (i === 2) {
          this.api.setMode(1);
          this.seg?.set(1);
        }
        sfx('blip');
      },
      -1
    );
    x.panel.text(T.plan, 'mk-exp-note');
    x.panel.text(T.hydroHead);
    this.seg = x.panel.choices(
      T.switch,
      (i) => {
        this.api.setMode(i as 0 | 1);
        sfx('blip');
      },
      0
    );
    x.panel.text(T.hydro);
    x.panel.text([TEXT.simple], 'mk-exp-note');
    focusFit(x, this.view, 1.0);
    x.setOrbitLimits(2.5, 16);
  }
  update(): void {}
  exit(): void {
    this.api.setManual(false);
    this.api.pick(-1);
  }
}
