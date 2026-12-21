// parts-capacitor 「콘덴서란 무엇일까」(창업 세대, 1986년 5월 양산 — 삼성전기 연혁): 도체 판 둘 + 사이의 유전체. 판이 넓고 가까울수록 많이 담는다(눈금은 비교용).
// 체험: 판 크기·판 사이 간격 슬라이더(담는 양 눈금), 「콘덴서 이어 보기」 — 출렁이는 전압이 고르게 되는 그래프(옆 화면). 물통 비유는 한계 한 마디와 함께.
// 숫자는 쓰지 않는다(모형 값, 눈금은 비교용).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, canvasTex, clamp01, light, rod, BLUE, ORANGE } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { head, tail } from './ui';

const CX = -8.4;
const CZ = 3.0;
const PLAT_H = 0.4;
export const CAPACITOR_STATION: [number, number] = [CX, 5.2];
const MAXD = 100;

export function buildCapacitor(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.capacitor;
  boxPlinth(c, CX, CZ, 2.7, 2.0, PLAT_H, true);

  const baseY = PLAT_H + 0.55;
  const group = new THREE.Group();
  group.position.set(CX - 0.7, baseY, CZ + 0.3);
  c.kit.root.add(group);

  // 판(구리) 둘, 유전체(세라믹 빛 반투명)
  const copper = c.M.copper;
  const plateGeo = new THREE.BoxGeometry(1, 0.045, 1);
  const top = new THREE.Mesh(plateGeo, copper);
  const bot = new THREE.Mesh(plateGeo, copper);
  const diel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe8c690, transparent: true, opacity: 0.45, roughness: 0.5, depthWrite: false }));
  group.add(top, bot, diel);
  // 전하 알갱이: 윗판 아랫면 + 전하(빨강), 아랫판 윗면 − 전하(파랑)
  const plusMat = new THREE.MeshBasicMaterial({ color: 0xff4a4a });
  const minusMat = new THREE.MeshBasicMaterial({ color: 0x3a8cff });
  const dotGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const plus = new THREE.InstancedMesh(dotGeo, plusMat, MAXD);
  const minus = new THREE.InstancedMesh(dotGeo, minusMat, MAXD);
  plus.frustumCulled = minus.frustumCulled = false;
  group.add(plus, minus);
  // 전원(상자 + 두 단자)과 전선
  const batt = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34), c.M.caseGrey);
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), emissive(0xff4a4a, 1.4));
  tp.position.y = 0.29;
  const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), emissive(0x3a8cff, 1.4));
  tn.position.y = -0.29;
  batt.add(body, tp, tn);
  batt.position.set(2.1, 0.0, 0.0);
  group.add(batt);
  const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), c.M.copper);
  const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), c.M.copper);
  group.add(w1, w2);
  const setW = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = b.clone().sub(a);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, Math.max(1e-4, d.length()), 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  void rod;

  // 옆 화면(전압 그래프): 북쪽에 선 판, 남쪽을 본다
  const SW = 2.2;
  const SH = 1.2;
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 420;
  const cg = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(CX + 1.9, PLAT_H + 1.7, CZ - 1.0);
  c.kit.root.add(screen);
  const sFrame = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.1, SH + 0.1, 0.05), c.M.frame);
  sFrame.position.set(CX + 1.9, PLAT_H + 1.7, CZ - 1.04);
  c.statics.add(sFrame);
  for (const dx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), c.M.frame);
    leg.position.set(CX + 1.9 + dx, PLAT_H + 0.55, CZ - 1.04);
    c.statics.add(leg);
  }
  void canvasTex;

  // 상태
  let size = 2; // 1~3
  let gap = 2; // 1~3
  let wired = false;
  let active = false;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  const cap = (): number => (size * size) / gap / 9; // 0.037 ~ 1
  const widthOf = (): number => 0.55 + (size - 1) * 0.42;
  const gapOf = (): number => 0.14 + (gap - 1) * 0.17;

  const layout = (): void => {
    const w = widthOf();
    const g = gapOf();
    bot.position.set(0, 0, 0);
    bot.scale.set(w, 1, w * 0.8);
    top.position.set(0, g + 0.045, 0);
    top.scale.set(w, 1, w * 0.8);
    diel.position.set(0, g / 2 + 0.0225, 0);
    diel.scale.set(w * 0.98, g, w * 0.8 * 0.98);
    // 전하 알갱이 격자
    const n = Math.round(10 + (MAXD - 10) * Math.min(1, cap() * 1.6));
    const cols = Math.ceil(Math.sqrt(n * (w / (w * 0.8))));
    const rows = Math.ceil(n / cols);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < MAXD; i++) {
      if (i < n) {
        const cx = i % cols;
        const rz = Math.floor(i / cols);
        const px = (cx + 0.5) / cols - 0.5;
        const pz = (rz + 0.5) / rows - 0.5;
        plus.setMatrixAt(i, m4.makeTranslation(px * w * 0.92, g + 0.045 - 0.032, pz * w * 0.8 * 0.92));
        minus.setMatrixAt(i, m4.makeTranslation(px * w * 0.92, 0.045 / 2 + 0.03, pz * w * 0.8 * 0.92));
      } else {
        plus.setMatrixAt(i, m4.makeScale(0, 0, 0));
        minus.setMatrixAt(i, m4.makeScale(0, 0, 0));
      }
    }
    plus.instanceMatrix.needsUpdate = true;
    minus.instanceMatrix.needsUpdate = true;
    setW(w1, new THREE.Vector3(w / 2, g + 0.045, 0), new THREE.Vector3(2.1, 0.29 + 0.04, 0));
    setW(w2, new THREE.Vector3(w / 2, 0, 0), new THREE.Vector3(2.1, -0.29 - 0.04, 0));
    meter?.set(cap());
    if (card) card.set('=', wired ? T.cardWith[0]! : T.cardWithout[0]!, wired ? T.cardWith[1] : T.cardWithout[1]);
  };
  layout();

  const drawScreen = (t: number): void => {
    const W = cv.width;
    const H = cv.height;
    cg.fillStyle = '#0d141b';
    cg.fillRect(0, 0, W, H);
    cg.fillStyle = '#ffffff';
    cg.font = `800 34px ${FONT}`;
    cg.textAlign = 'left';
    cg.textBaseline = 'top';
    cg.fillText(T.waveTitle, 24, 16);
    // 격자
    cg.strokeStyle = 'rgba(255,255,255,0.1)';
    cg.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      cg.beginPath();
      cg.moveTo(0, 90 + i * 50);
      cg.lineTo(W, 90 + i * 50);
      cg.stroke();
    }
    const mid = 250;
    const raw = (x: number): number => {
      const a = x * 0.045 + t * 7;
      return Math.sin(a) * 0.62 + Math.sin(a * 2.7 + 1) * 0.25 + Math.sin(a * 6.1) * 0.12;
    };
    const k = 1 + 9 * Math.min(1, cap() * 1.4);
    cg.lineWidth = 5;
    cg.lineJoin = 'round';
    cg.strokeStyle = wired ? 'rgba(255,154,60,0.38)' : '#ff9a3c';
    cg.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const y = mid - raw(x) * 110;
      if (x === 0) cg.moveTo(x, y);
      else cg.lineTo(x, y);
    }
    cg.stroke();
    if (wired) {
      cg.strokeStyle = '#5ee0ff';
      cg.lineWidth = 7;
      cg.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const y = mid - (raw(x) / k) * 110;
        if (x === 0) cg.moveTo(x, y);
        else cg.lineTo(x, y);
      }
      cg.stroke();
    }
    // 범례
    cg.font = `700 28px ${FONT}`;
    cg.textBaseline = 'middle';
    cg.fillStyle = '#ff9a3c';
    roundRect(cg, 24, H - 58, 22, 22, 6);
    cg.fill();
    cg.fillStyle = '#ffffff';
    cg.fillText(T.waveWithout, 54, H - 46);
    if (wired) {
      cg.fillStyle = '#5ee0ff';
      roundRect(cg, 300, H - 58, 22, 22, 6);
      cg.fill();
      cg.fillStyle = '#ffffff';
      cg.fillText(T.waveWith, 330, H - 46);
    }
    tex.needsUpdate = true;
  };
  drawScreen(0);

  tags.push(
    { text: T.tagPlateTop, pos: [CX - 0.7 - 1.35, baseY + 0.62, CZ + 0.3], yaw: 0, color: 0xff4a4a },
    { text: T.tagDielectric, pos: [CX - 0.7 - 1.35, baseY + 0.3, CZ + 0.3], yaw: 0, color: 0xe8c690 },
    { text: T.tagPlateBottom, pos: [CX - 0.7 - 1.35, baseY - 0.12, CZ + 0.3], yaw: 0, color: 0x3a8cff },
    { text: T.tagScale, pos: [CX, PLAT_H + 0.02, CZ + 1.7], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [CX + 1.5, 5.9, CZ + 3.5], [CX - 0.5, 1.3, CZ], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xffe9cf });

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      active = true;
      head(x, T);
      x.panel.text([T.bucket], 'mk-exp-note');
      x.panel.slider({ label: T.size, min: 1, max: 3, step: 0.1, value: size, ends: T.sizeEnds, format: () => '', onInput: (val) => ((size = val), layout()) });
      x.panel.slider({ label: T.gap, min: 1, max: 3, step: 0.1, value: gap, ends: T.gapEnds, format: () => '', onInput: (val) => ((gap = val), layout()) });
      meter = x.panel.meter(T.meter);
      const btn = x.panel.button(wired ? T.disconnect : T.connect, () => {
        wired = !wired;
        btn.textContent = wired ? T.disconnect : T.connect;
        layout();
      }, true);
      card = x.panel.card();
      tail(x, T);
      layout();
      focusFit(x, { pos: [CX + 0.3, 2.2, CZ + 5.2], target: [CX - 0.2, 1.3, CZ - 0.4] });
      x.setOrbitLimits(3, 10);
    },
    update() {},
    exit() {
      active = false;
      card = null;
      meter = null;
    }
  };
  c.kit.station({ id: 'parts-capacitor', title: T.title, pos: CAPACITOR_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.3, desc: T.desc, experience: exp });
  void BLUE;
  void ORANGE;
  void clamp01;

  let acc = 0;
  return {
    update(dt, t) {
      acc += dt;
      if (active && acc > 0.05) {
        acc = 0;
        drawScreen(t);
      }
    }
  };
}
