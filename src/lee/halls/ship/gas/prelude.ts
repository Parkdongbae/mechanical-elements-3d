// 전시대 ship-flng-prelude: 프렐류드를 50분의 1로 줄인 모형(길이 488 m → 9.76 m, 폭 74 m → 1.48 m, 값 표 H204).
// 물에 잠긴 아래쪽은 받침 속에 묻힌 「물 위 모형」이다. 뱃머리 곁 부두에 같은 비율로 줄인 사람(1.7 m → 3.4 cm)과 버스(12 m → 24 cm)를 세워
// 크기를 견준다. 앞 모서리에는 50 m 마다 눈금(1 m 간격)과 100 m 마다 숫자. 「배를 따라 걷기」 손잡이를 밀면 빛나는 표시가 뱃머리에서 배꼬리로 걸어가며
// 걸은 거리가 나온다(모형 길이 × 50 = 실제 거리 — 축척 계산).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { boxPlinth, light, MID, person, tagSheet, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag } from './bag';
import { flngGeometry } from './flng';
import { Demo, focusFit, head, tail, SPOT, ease, type Disp } from './util';

const S = SPOT.prelude;
const PH = S.h;
const K = 50;
const L = 488 / K;
const B = 74 / K;
const D = 0.86;
const WL = 0.38;
/** 뱃머리 x(지역) — 뱃머리가 −x(문 쪽)를 본다 */
const BOW = -L / 2 - 0.05;
const SEA = PH + 0.012;

/** 사람 꼴(공통 person)을 꼭짓점 색 묶음에 넣는다 */
export function personInto(bag: ColorBag, h: number, color: number, at: [number, number, number], yaw = 0): void {
  const g = person(new THREE.MeshBasicMaterial(), h);
  g.position.set(...at);
  g.rotation.y = yaw;
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    bag.addM(m.geometry, color, m.matrixWorld);
  });
}

export function buildPrelude(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.prelude;
  const obj = new THREE.Group();
  obj.name = 'gas-prelude';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  for (const dx of [-3.2, 0, 3.2]) light(c, [S.x + dx, kit.ceiling - 0.6, S.z - 3.4], [S.x + dx, 1.0, S.z], { color: MID, intensity: 170, angle: 0.45, lens: 'mid' });

  const W = (x: number, y: number, z: number): [number, number, number] => [S.x + x, y, S.z + z];
  const bag = new ColorBag();
  // 바다 판(얇은 판 — 받침 윗면에서 살짝 띄움)
  bag.add(new THREE.BoxGeometry(S.hw * 2 - 0.12, SEA - PH - 0.002, S.hd * 2 - 0.12), c.bright ? 0x2f7fb0 : 0x1d5a80, W(0, (PH + 0.002 + SEA) / 2, 0));
  // 공장(거울로 뒤집어 뱃머리가 −x)
  const fp = flngGeometry({ L, B, D, WL, rows: 12 });
  bag.addColored(fp.geo, new THREE.Matrix4().makeTranslation(S.x, SEA - WL, S.z).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)));
  // 부두(뱃머리 곁) + 같은 비율 사람·버스
  const QX = BOW - 0.02;
  const QZ = -S.hd + 0.22;
  bag.add(new THREE.BoxGeometry(0.9, 0.03, 0.26), 0x9aa1aa, W(QX + 0.45, SEA + 0.015, QZ));
  const pH = 1.7 / K;
  for (let i = 0; i < 3; i++) personInto(bag, pH, [0xffd166, 0xef476f, 0x06d6a0][i]!, W(QX + 0.12 + i * 0.05, SEA + 0.03, QZ - 0.02), 0);
  const bus: [number, number, number] = [12 / K, 3.2 / K, 2.5 / K];
  bag.add(new THREE.BoxGeometry(...bus), 0xf2b134, W(QX + 0.55, SEA + 0.03 + bus[1] / 2 + 0.004, QZ + 0.03));
  bag.add(new THREE.BoxGeometry(bus[0] * 0.9, bus[1] * 0.3, bus[2] + 0.002), 0x2a3340, W(QX + 0.55, SEA + 0.03 + bus[1] * 0.68, QZ + 0.03));
  for (const dx of [-0.08, 0.08]) bag.add(new THREE.CylinderGeometry(0.009, 0.009, bus[2] + 0.004, 10), 0x1a1a1a, W(QX + 0.55 + dx, SEA + 0.03 + 0.009, QZ + 0.03), [Math.PI / 2, 0, 0]);
  // 앞 모서리 눈금(50 m = 1 m 마다)
  const EZ = -S.hd + 0.035;
  bag.add(new THREE.BoxGeometry(L, 0.006, 0.012), 0xffffff, W(0, SEA + 0.004, EZ));
  for (let m = 0; m <= 488; m += 50) {
    const big = m % 100 === 0;
    bag.add(new THREE.BoxGeometry(0.012, 0.008, big ? 0.07 : 0.04), 0xffffff, W(BOW + 0.05 + m / K, SEA + 0.005, EZ + (big ? 0.02 : 0.005)));
  }
  bag.add(new THREE.BoxGeometry(0.014, 0.008, 0.07), 0xffd166, W(BOW + 0.05 + L, SEA + 0.005, EZ + 0.02));
  c.statics.add(bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide })));

  // 이름표(북쪽에서 본다 → yaw π)
  const yaw = Math.PI;
  const tags: TagItem[] = [];
  for (let m = 0; m <= 400; m += 100) tags.push({ text: `${m} m`, pos: [BOW + 0.05 + m / K, SEA + 0.07, EZ - 0.02], yaw, pitch: -0.5 });
  tags.push({ text: U.len, pos: [BOW + 0.05 + L, SEA + 0.16, EZ - 0.02], yaw, pitch: -0.3, color: 0xffd166 });
  tags.push({ text: U.wid, pos: [L / 2 - 0.6, SEA + D + 0.2, 0], yaw: -Math.PI / 2 });
  tags.push({ text: U.person, pos: [QX + 0.17, SEA + 0.17, QZ - 0.06], yaw });
  tags.push({ text: U.bus, pos: [QX + 0.55, SEA + 0.17, QZ - 0.06], yaw });
  tags.push({ text: U.scale, pos: [0, PH - 0.14, -S.hd - 0.015], yaw, pitch: 0 });
  tags.push({ text: GAS.prelude.title, pos: [0, SEA + D + 1.2, 0], yaw });
  obj.add(tagSheet(tags, 0.075));
  // 폭 표시(배꼬리 쪽 가로 막대)
  const widBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, B), new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }));
  widBar.position.set(L / 2 - 0.6, SEA + D + 0.08, 0);
  obj.add(widBar);

  // 걷는 표시(빛나는 핀 + 아주 작은 사람)
  const walker = new THREE.Group();
  const pinMat = new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false });
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), pinMat);
  pin.rotation.x = Math.PI;
  pin.position.y = 0.16;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), pinMat);
  ball.position.y = 0.29;
  walker.add(pin, ball);
  const wb = new ColorBag();
  personInto(wb, pH, 0xffd166, [0, 0, 0], -Math.PI / 2);
  walker.add(wb.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
  obj.add(walker);
  walker.visible = false;
  // 걸은 길 띠
  const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 0.03), new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false, transparent: true, opacity: 0.8 }));
  trail.visible = false;
  obj.add(trail);

  const st = { walk: 0, shown: 0, on: false };
  const deckY = SEA - WL + D;
  const tick = (dt: number, t: number): void => {
    st.shown = ease(st.shown, st.walk, dt, 5);
    walker.visible = st.on;
    trail.visible = st.on && st.shown > 2;
    const x = BOW + 0.05 + st.shown / K;
    walker.position.set(x, deckY + 0.004, -B / 2 + 0.07);
    ball.position.y = 0.29 + Math.sin(t * 4) * 0.02;
    const len = Math.max(0.001, st.shown / K);
    trail.scale.x = len;
    trail.position.set(BOW + 0.05 + len / 2, SEA + 0.01, EZ + 0.06);
  };
  const exp = new PreludeExp(st);
  return {
    object: obj,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      tick(Math.min(dt, 0.05), t);
    },
    dispose() {
      /* 주인이 거둔다 */
    }
  };
}

class PreludeExp implements Experience {
  private x: ExperienceCtx | null = null;
  private demo = new Demo();
  private slider: { set(v: number): void } | null = null;
  private auto = -1;
  constructor(private st: { walk: number; shown: number; on: boolean }) {}
  tick(dt: number): void {
    this.demo.update(dt);
    if (this.auto >= 0) {
      this.auto += dt;
      const v = Math.min(488, Math.round((this.auto / 6) * 488));
      this.st.walk = v;
      this.slider?.set(v);
      this.follow(v);
      if (v >= 488) this.auto = -1;
    }
  }
  private follow(v: number): void {
    if (!this.x) return;
    const px = S.x + BOW + 0.05 + v / K;
    this.x.focus({ pos: [px - 0.6, 4.0, S.z - 6.2], target: [px + 0.2, 0.9, S.z] }, 0);
  }
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = GAS.prelude;
    const U = GAS.ui.prelude;
    this.st.on = true;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: U.slider,
      min: 0,
      max: 488,
      step: 1,
      value: 0,
      ends: [U.ends[0]!, U.ends[1]!],
      format: (v) => `${U.walked} ${v} m`,
      onInput: (v) => {
        this.auto = -1;
        this.st.walk = v;
      }
    });
    x.panel.button(GAS.demo, () => {
      this.st.walk = 0;
      this.st.shown = 0;
      this.auto = 0;
      sfx('whoosh', 0.4);
    }, true);
    x.panel.text([U.scale + '.', T.scale], 'mk-exp-note');
    tail(x, T);
    focusFit(x, { pos: [S.x - 0.4, 6.2, S.z - 10.6], target: [S.x - 0.2, 0.9, S.z] }, 1.0);
    x.setOrbitLimits(2.5, 12);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.auto = -1;
    this.st.walk = 0;
    this.st.on = false;
    this.x = null;
    this.slider = null;
  }
}
