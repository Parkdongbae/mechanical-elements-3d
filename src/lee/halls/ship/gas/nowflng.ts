// 전시대 ship-now-flng (지금 구역): 코랄 술을 50분의 1로 줄인 모형(길이 432 m → 8.64 m, 폭 66 m → 1.32 m, 값 표 H205).
// 얕은 물통 위에 떠 있고, 뱃머리 쪽 계류 장치(터렛)에서 계류줄 20개(다섯 개씩 네 묶음)가 바다 밑 닻으로 뻗는다(수심은 줄여서 그렸다).
// 「프렐류드 옮겨 세우기」 손잡이: 위에 떠 있던 반투명 프렐류드(같은 50분의 1, 488 × 74 m)가 내려와 뱃머리를 맞춰 나란히 선다 — 길이와 폭만 견준다(무게는 견주지 않는다).
// 기준 시점 이름표 「기준 시점 2026년 12월」, 인도 4기는 2026년 1월 공지(H207).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { boxPlinth, light, COOL, tagSheet, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag } from './bag';
import { flngGeometry } from './flng';
import { Demo, focusFit, head, tail, SPOT, ease, smooth, type Disp } from './util';

const S = SPOT.now;
const PH = S.h;
const K = 50;
const CL = 432 / K;
const CB = 66 / K;
const CD = 0.78;
const CWL = 0.3;
const PL = 488 / K;
const PB = 74 / K;
const WT = PH + 0.34;
/** 코랄 술 가운데(지역): x, z. 뱃머리는 −z */
const CXo = -0.78;
const CZo = -0.45;
const BOWZ = CZo - CL / 2;
/** 프렐류드 나란히 선 자리 */
const PXo = 0.95;
const PZo = BOWZ + PL / 2;

export function buildNow(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.now;
  const obj = new THREE.Group();
  obj.name = 'gas-now';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  for (const dz of [-3.2, 0, 3.2]) light(c, [S.x - 3.6, kit.ceiling - 0.6, S.z + dz], [S.x - 0.3, 1.0, S.z + dz], { color: COOL, intensity: 170, angle: 0.45, lens: 'cool' });

  const W = (x: number, y: number, z: number): [number, number, number] => [S.x + x, y, S.z + z];
  const bag = new ColorBag();
  // 바다 밑(받침 윗면 위 어두운 판)
  bag.add(new THREE.BoxGeometry(S.hw * 2 - 0.16, 0.02, S.hd * 2 - 0.16), 0x5e5440, W(0, PH + 0.01, 0));
  // 물통 틀 기둥
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bag.add(new THREE.BoxGeometry(0.05, WT - PH, 0.05), 0x3a4049, W(sx * (S.hw - 0.1), (PH + WT) / 2, sz * (S.hd - 0.1)));
  // 코랄 술(뱃머리 −z: 지역 +x → 세상 −z 가 되게 y 로 90° 돌린다)
  const fc = flngGeometry({ L: CL, B: CB, D: CD, WL: CWL, rows: 10, side: 0x4f5d6c });
  const rot = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  bag.addColored(fc.geo, new THREE.Matrix4().makeTranslation(S.x + CXo, WT - CWL, S.z + CZo).multiply(rot));
  // 계류줄 20개: 터렛 밑에서 네 방향 묶음(다섯 개씩), 처지는 줄
  const tz = CZo - fc.turretX; // 터렛 세상 z(지역)
  const top = new THREE.Vector3(CXo, WT - CWL + 0.03, tz);
  const dirs = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  const reach = [1.7, 1.55, 1.55, 1.7];
  dirs.forEach((a0, gi) => {
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k - 2) * 0.07;
      let ex = CXo + Math.cos(a) * reach[gi]! * 1.0;
      let ez = tz + Math.sin(a) * reach[gi]! * 1.6;
      ex = Math.max(-S.hw + 0.18, Math.min(S.hw - 0.18, ex));
      ez = Math.max(-S.hd + 0.18, Math.min(S.hd - 0.18, ez));
      const end = new THREE.Vector3(ex, PH + 0.025, ez);
      const mid = top.clone().lerp(end, 0.55);
      mid.y = PH + 0.04;
      const curve = new THREE.QuadraticBezierCurve3(top.clone(), mid, end);
      const g = new THREE.TubeGeometry(curve, 16, 0.006, 5, false);
      g.translate(S.x, 0, S.z);
      bag.add(g, 0xf0b030);
      bag.add(new THREE.BoxGeometry(0.05, 0.03, 0.05), 0x2a2f36, W(ex, PH + 0.035, ez));
    }
  });
  c.statics.add(bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide })));
  // 물
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(S.hw * 2 - 0.22, WT - PH - 0.022, S.hd * 2 - 0.22),
    new THREE.MeshStandardMaterial({ color: c.bright ? 0x0c5683 : 0x0e4666, transparent: true, opacity: c.bright ? 0.72 : 0.5, roughness: c.bright ? 0.55 : 0.2, envMapIntensity: c.bright ? 0.2 : 1, depthWrite: false })
  );
  water.position.set(0, (PH + 0.022 + WT) / 2, 0);
  water.renderOrder = 8;
  obj.add(water);
  // 프렐류드 그림자 모형(반투명)
  const fp = flngGeometry({ L: PL, B: PB, D: 0.86, WL: 0.38, rows: 12 });
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0x3a6a9a, emissiveIntensity: c.bright ? 0.2 : 0.5, transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.4 });
  const ghost = new THREE.Mesh(fp.geo, ghostMat);
  ghost.rotation.y = Math.PI / 2;
  ghost.renderOrder = 9;
  obj.add(ghost);
  // 길이 차이 막대(배꼬리 쪽 — 나란히 섰을 때만)
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, PL - CL), new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }));
  diff.position.set((CXo + PXo) / 2, WT + 0.05, BOWZ + CL + (PL - CL) / 2);
  diff.visible = false;
  obj.add(diff);
  // 뱃머리 맞춤 선
  const bowLine = new THREE.Mesh(new THREE.BoxGeometry(PXo - CXo + 1.6, 0.01, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  bowLine.position.set((CXo + PXo) / 2, WT + 0.01, BOWZ);
  bowLine.visible = false;
  obj.add(bowLine);

  // 이름표(서쪽 −x 에서 본다 → yaw −π/2)
  const yaw = -Math.PI / 2;
  const tags: TagItem[] = [
    { text: U.coral, pos: [CXo - CB / 2 - 0.05, WT + CD + 0.75, CZo + 1.2], yaw },
    { text: U.lines, pos: [CXo - 1.0, PH + 0.42, tz - 0.4], yaw },
    { text: U.scale, pos: [-S.hw - 0.015, PH - 0.14, 0], yaw, pitch: 0 },
    { text: U.delivered, pos: [-S.hw - 0.015, PH - 0.3, 0], yaw, pitch: 0 },
    { text: GAS.asOf, pos: [-S.hw + 0.3, WT + 0.08, S.hd - 0.5], yaw, pitch: -0.6, color: 0xffd166 }
  ];
  obj.add(tagSheet(tags, 0.085));
  const pTag = tagSheet([{ text: U.prelude, pos: [0, 0, 0], yaw, color: 0xa8d8ff }], 0.085);
  obj.add(pTag);

  const st = { k: 0, shown: 0 };
  const tick = (dt: number): void => {
    st.shown = ease(st.shown, st.k, dt, 4);
    const s = st.shown;
    const drop = smooth(0, 1, s);
    ghost.position.set(PXo, WT - 0.38 + (1 - drop) * 2.2, PZo + (1 - drop) * 0.6);
    ghostMat.opacity = 0.14 + 0.24 * drop;
    pTag.position.set(PXo + PB / 2 + 0.05, ghost.position.y + 0.38 + 1.2, PZo + 1.2);
    pTag.visible = s > 0.05;
    ghost.visible = s > 0.01;
    diff.visible = s > 0.97;
    bowLine.visible = s > 0.97;
  };
  const exp = new NowExp(st);
  return {
    object: obj,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      tick(Math.min(dt, 0.05));
    },
    dispose() {
      /* 주인이 거둔다 */
    }
  };
}

class NowExp implements Experience {
  private demo = new Demo();
  private slider: { set(v: number): void } | null = null;
  private note: HTMLElement | null = null;
  constructor(private st: { k: number }) {}
  tick(dt: number): void {
    this.demo.update(dt);
  }
  private set(v: number): void {
    this.st.k = v / 100;
    if (this.note) this.note.textContent = v >= 97 ? `${GAS.ui.now.prelude} · ${GAS.ui.now.coral}` : '';
  }
  enter(x: ExperienceCtx): void {
    const T = GAS.now;
    const U = GAS.ui.now;
    head(x, T, 1);
    x.panel.text([GAS.asOf], 'mk-exp-note');
    this.slider = x.panel.slider({
      label: U.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.st.k * 100),
      ends: [U.ends[0]!, U.ends[1]!],
      format: (v) => (v >= 97 ? U.ends[1]! : v <= 3 ? U.ends[0]! : ''),
      onInput: (v) => {
        this.demo.stop();
        this.set(v);
      }
    });
    this.note = x.panel.text('', '');
    x.panel.button(GAS.demo, () => {
      this.set(0);
      this.slider?.set(0);
      let v = 0;
      const steps: [number, () => void][] = [];
      for (let i = 1; i <= 20; i++)
        steps.push([0.6 + i * 0.15, () => {
          v = i * 5;
          this.set(v);
          this.slider?.set(v);
        }]);
      steps.push([4.6, () => {
        if (this.note) this.note.textContent = `${GAS.ui.now.prelude} · ${GAS.ui.now.coral}. ${GAS.demoDone}`;
      }]);
      this.demo.start(steps);
      sfx('whoosh', 0.4);
    }, true);
    x.panel.text([U.delivered, U.scale + '.'], 'mk-exp-note');
    tail(x, T);
    focusFit(x, { pos: [S.x - 8.2, 6.4, S.z + 1.2], target: [S.x + 0.2, 0.9, S.z - 0.3] }, 1.0);
    x.setOrbitLimits(3, 12);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.st.k = 0;
    this.slider = null;
    this.note = null;
  }
}
