// parts-crt-glass 「브라운관 유리」(창업 세대): 유리 한 개(앞 유리판 + 깔때기 유리 + 목)를 크게 키운 모형. 관 속은 진공이라 바깥 공기가 유리를 안쪽으로 누른다 — 파란 화살표.
// 체험: 「유리 두께」 슬라이더와 「앞면 모양」(평평하게 / 둥글게) — 앞 유리판이 안쪽으로 휜다(알아보기 쉽게 크게). 얇고 평평하면 한계를 넘어 금이 간다.
// 휘는 정도는 모형 눈금(숫자·단위 없음). 옆에서 본 단면처럼 보이게 관을 옆으로 눕혀 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, boxPlinth, clamp01, light } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { funnelGeo, glassMat, bake } from './shared';
import { head, tail } from './ui';

const CX = -16.2;
const CZ = 3.2;
const PLAT_H = 0.5;
const S = 3.0;
const HW = 0.23;
const HH = 0.175;
export const GLASS_STATION: [number, number] = [CX, 5.5];
const LEN = 0.32;
const SEG_X = 22;
const SEG_Y = 16;

const tOf = (v: number): number => 0.0105 + (v - 1) * 0.0045;

export function buildCrtGlass(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.crtGlass;
  boxPlinth(c, CX, CZ, 2.7, 1.6, PLAT_H, true);

  const cy = PLAT_H + 0.25 + HH * S;
  const G = new THREE.Group();
  G.position.set(CX + 1.15, cy, CZ);
  G.rotation.y = Math.PI / 2; // 앞면이 동쪽
  G.scale.setScalar(S);
  c.kit.root.add(G);

  const glass = glassMat(c, 'pt:glass', 0.5, 0x5f8da3);
  // 앞 유리판: 두께와 휘어짐이 바뀌는 칸 나눈 상자
  const plateGeo = new THREE.BoxGeometry(HW * 2, HH * 2, 1, SEG_X, SEG_Y, 1);
  const base = Float32Array.from(plateGeo.attributes.position!.array as Float32Array);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x4f8099, transparent: true, opacity: 0.72, roughness: 0.1, metalness: 0.15, depthWrite: false });
  const plate = new THREE.Mesh(plateGeo, plateMat);
  G.add(plate);
  // 뒤쪽(깔때기 + 목 + 마개) — 앞 유리판 두께에 따라 앞뒤로 움직인다
  const rear = new THREE.Group();
  const fun = new THREE.Mesh(funnelGeo(HW * 0.98, HH * 0.98, 0.05, 0.05, LEN), glass);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 14, 1, true), glass);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = -LEN - 0.1;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.06, 12), c.M.caseSilver);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = -LEN - 0.23;
  rear.add(fun, neck, cap);
  bake(rear);
  G.add(rear);
  // 융착 자리(앞 유리판과 깔때기가 붙은 둘레): 가는 띠 네 개
  const seamMat = new THREE.MeshStandardMaterial({ color: 0xffb060, emissive: 0xff8a2a, emissiveIntensity: 1.2, roughness: 0.4 });
  const seam = new THREE.Group();
  for (const [w, h, x, y] of [
    [HW * 2 + 0.014, 0.008, 0, HH],
    [HW * 2 + 0.014, 0.008, 0, -HH],
    [0.008, HH * 2, HW, 0],
    [0.008, HH * 2, -HW, 0]
  ] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), seamMat);
    b.position.set(x, y, 0);
    seam.add(b);
  }
  bake(seam);
  G.add(seam);
  // 금 간 표시(빨간 지그재그)
  const crackPts: number[] = [];
  const zz: [number, number][] = [
    [-0.18, 0.12],
    [-0.1, 0.05],
    [-0.13, -0.01],
    [-0.04, -0.06],
    [-0.07, -0.13],
    [0.01, -0.17],
    [-0.02, 0.0],
    [0.07, 0.07],
    [0.05, 0.14],
    [0.14, 0.1],
    [0.1, -0.04],
    [0.18, -0.1]
  ];
  for (let i = 0; i < zz.length - 1; i++) crackPts.push(zz[i]![0], zz[i]![1], 0, zz[i + 1]![0], zz[i + 1]![1], 0);
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPts, 3));
  const crack = new THREE.LineSegments(crackGeo, new THREE.LineBasicMaterial({ color: 0xff2a2a }));
  crack.visible = false;
  G.add(crack);

  // 공기가 누르는 화살표(인스턴스 하나)
  const ag = (() => {
    const shaft = new THREE.CylinderGeometry(0.0075, 0.0075, 0.075, 8);
    shaft.translate(0, 0.0375, 0);
    const tip = new THREE.ConeGeometry(0.02, 0.04, 10);
    tip.translate(0, 0.095, 0);
    const g = mergeGeometries([shaft.toNonIndexed(), tip.toNonIndexed()], false)!;
    shaft.dispose();
    tip.dispose();
    return g;
  })();
  const aMat = new THREE.MeshBasicMaterial({ color: 0x2a8cff });
  interface Ar {
    p: THREE.Vector3;
    d: THREE.Vector3;
  }
  const arrows: Ar[] = [];
  const addAr = (px: number, py: number, pz: number, dx: number, dy: number, dz: number): void => {
    arrows.push({ p: new THREE.Vector3(px, py, pz), d: new THREE.Vector3(dx, dy, dz) });
  };
  // 화살표(길이 0.115)는 유리 바깥에서 시작해 끝(머리)이 유리 겉면에 닿는다 — 공기는 관 속으로 들어가지 않고 바깥에서 민다
  const AL = 0.115 + 0.006;
  for (const x of [-0.15, -0.05, 0.05, 0.15]) for (const y of [-0.1, 0, 0.1]) addAr(x, y, AL, 0, 0, -1);
  // 깔때기 가운데쯤(앞에서 0.16)의 겉면: 위아래 반높이 약 0.111, 좌우 반너비 약 0.138
  for (const x of [-0.08, 0, 0.08]) {
    addAr(x, 0.111 + AL, -0.03 - 0.16, 0, -1, 0);
    addAr(x, -0.111 - AL, -0.03 - 0.16, 0, 1, 0);
  }
  for (const y of [-0.04, 0.04]) {
    addAr(0.138 + AL, y, -0.03 - 0.16, -1, 0, 0);
    addAr(-0.138 - AL, y, -0.03 - 0.16, 1, 0, 0);
  }
  const aMesh = new THREE.InstancedMesh(ag, aMat, arrows.length);
  aMesh.frustumCulled = false;
  G.add(aMesh);

  // 받침: 낮은 칸막이 둘
  for (const dx of [-0.45, 0.5]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 1.1), c.M.frame);
    cr.position.set(CX + dx, PLAT_H + 0.125, CZ);
    c.statics.add(cr);
  }

  tags.push(
    { text: T.tagFront, pos: [CX + 1.95, cy + 0.62, CZ + 0.75], color: 0x4aa8ff, to: [CX + 1.2, cy + 0.3, CZ + 0.35] },
    { text: T.tagFunnel, pos: [CX - 0.2, cy + 0.72, CZ + 0.5], color: 0x4aa8ff, to: [CX + 0.55, cy + 0.3, CZ + 0.1] },
    { text: T.tagFuse, pos: [CX + 1.9, cy - 0.42, CZ + 1.0], color: 0xffb060, to: [CX + 1.12, cy - 0.5, CZ + 0.6] },
    { text: T.tagBulb, pos: [CX, PLAT_H + 0.02, CZ + 2.2], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [CX + 1.5, 5.9, CZ + 3.5], [CX, 1.3, CZ], { intensity: 220, angle: 0.5, lens: 'warm', color: 0xffe9cf });
  light(c, [CX - 2.5, 5.9, CZ + 1.0], [CX, 1.3, CZ - 0.5], { intensity: 120, angle: 0.5, lens: 'warm', color: 0xffe2bd });

  // ───────── 상태 ─────────
  let v = 6;
  let round = false;
  let bend = 0;
  let bendGoal = 0;
  let cracked = false;
  let dirty = true;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  const stressOf = (): number => (round ? 0.4 : 1) / Math.pow(tOf(v) / 0.03, 2);
  const refresh = (): void => {
    const s = stressOf();
    cracked = s > 1.55;
    bendGoal = 0.04 * Math.min(s, 3);
    dirty = true;
    meter?.set(Math.min(1, s / 2.2), cracked ? T.cardCrack[0]! : '');
    if (card) {
      if (cracked) card.set('!', T.cardCrack[0]!, T.cardCrack[1]);
      else card.set('✓', T.cardOk[0]!, T.cardOk[1]);
    }
  };
  const shape = (): void => {
    const t = tOf(v);
    const pos = plateGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]!;
      const y = base[i * 3 + 1]!;
      const zb = base[i * 3 + 2]!; // −0.5 | 0.5
      const w = (1 - (x / HW) ** 2) * (1 - (y / HH) ** 2);
      const dome = round ? 0.05 * w : 0;
      arr[i * 3 + 2] = -t / 2 + zb * t + dome - bend * w;
    }
    pos.needsUpdate = true;
    plateGeo.computeVertexNormals();
    plateGeo.computeBoundingSphere();
    rear.position.z = -t;
    seam.position.z = -t * 0.5;
    crack.position.z = 0.004 + (round ? 0.05 * 0.6 : 0);
    plateMat.color.set(cracked ? 0x9a4a4a : 0x4f8099);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      x.panel.slider({ label: T.thick, min: 1, max: 10, step: 1, value: v, ends: T.thickEnds, format: () => '', onInput: (val) => ((v = val), refresh()) });
      const seg = x.panel.choices([T.shapeFlat, T.shapeRound], (i) => ((round = i === 1), refresh()), round ? 1 : 0);
      void seg;
      meter = x.panel.meter(T.meterBend);
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusFit(x, { pos: [CX + 0.4, 2.3, CZ + 5.0], target: [CX + 0.1, 1.55, CZ - 0.2] });
      x.setOrbitLimits(3, 11);
    },
    update() {},
    exit() {
      card = null;
      meter = null;
      v = 6;
      round = false;
      refresh();
    }
  };
  c.kit.station({ id: 'parts-crt-glass', title: T.title, pos: GLASS_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.5, desc: T.desc, experience: exp });
  refresh();

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3(1, 1, 1);
  const pp = new THREE.Vector3();
  const upOnly = new THREE.Vector3();
  void upOnly;
  return {
    update(_dt, t) {
      const target = bendGoal;
      if (Math.abs(target - bend) > 0.0005) {
        bend += (target - bend) * Math.min(1, _dt * 6);
        dirty = true;
      }
      if (dirty) {
        shape();
        dirty = false;
      }
      // 화살표: 안쪽으로 가볍게 밀리는 느낌(앞뒤로 오감)
      const k = 0.012 * (Math.sin(t * 3.2) - 1) * 0.5; // 0 ~ −0.012: 겉면에 닿았다가 조금 물러남(유리 속으로 들어가지 않음)
      arrows.forEach((a, i) => {
        q.setFromUnitVectors(up, a.d);
        pp.copy(a.p).addScaledVector(a.d, k);
        // 앞면 화살표는 앞 유리판이 휜 만큼 따라 들어간다
        if (i < 12) pp.z -= bend * 0.6 - (round ? 0.05 * 0.7 : 0);
        m4.compose(pp, q, sc);
        aMesh.setMatrixAt(i, m4);
      });
      aMesh.instanceMatrix.needsUpdate = true;
      crack.visible = cracked;
      if (cracked) plateMat.opacity = 0.6 + 0.12 * Math.sin(t * 18);
      else plateMat.opacity = 0.72;
      void clamp01;
    }
  };
}
