// 전시대: 엘리베이터와 균형추 — 방 높이를 거의 다 쓰는 실물 비례 단면 탑(승강로 기둥·안내 레일·승강기 칸·균형추·도르래·전동기).
// 승강기 칸과 균형추는 로프로 도르래 양쪽에 걸려 있어 한쪽이 내려가면 다른 쪽이 올라간다. 칸에는 사람 인형이 탄다.
// 체험: 균형추 무게·타는 사람 수 → 전동기가 드는 무게 = 두 무게의 차이. 오른쪽 표시등 두 줄이 「균형추 있음/없음」을 나란히 보인다.
// 모형 값: 빈 칸 800 kg, 사람 한 명 70 kg, 로프 무게와 마찰은 뺀다(화면에 밝힌다).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { mergeStatic } from '../../../musk/kit/merge';
import { glass, emissive } from '../../../musk/kit/mats';
import { sfx } from '../../../musk/kit/audio';
import { type Ctx, PH, TEAL, addTags, hoist, fitView, canvasTex, personGeo, smooth, clamp01 } from './common';
import { TEXT } from './data';

const T = TEXT.elev;
export const CAR_KG = 800;
export const PERSON_KG = 70;
export const MAX_PEOPLE = 6;
export const CW_MAX = 1600;
export const CW_DEFAULT = 1000;
const PEOPLE_DEFAULT = 2;
const CW_PLATES = 16;
const Y_A = 0.36; // 아래층 승강기 칸 바닥 윗면
const Y_B = 2.36; // 위층
const SHEAVE_Y = 5.25;
const SHEAVE_R = 0.6;
const CAR_X = -0.6;
const CW_X = 0.6;
const ROPE_Z = [0.04, 0.12, 0.2, 0.28];
const CAR_TOP = 2.2; // 칸 바닥 윗면에서 크로스헤드 윗면까지
const CW_H = 1.9;
export const GAUGE_N = 10;
export const GAUGE_KG = 130;

export interface ElevModel {
  /** 균형추 무게(kg)·사람 수 바꾸기 */
  setLoad(cwKg: number, people: number): void;
  /** 균형추 판 수 표시용: 현재 값 */
  readonly cwKg: number;
  readonly people: number;
  /** 두 가지 표시등 */
  setGauge(withKg: number, noKg: number): void;
  /** 체험 중 표시 켜기·끄기(표시등·이름표) */
  setInfo(on: boolean): void;
  update(dt: number, t: number): void;
  group: THREE.Group;
}

export function elevDiff(cwKg: number, people: number): { total: number; diff: number } {
  const total = CAR_KG + people * PERSON_KG;
  return { total, diff: Math.abs(total - cwKg) };
}

/** H 모양 단면 기둥(y 방향으로 len) */
function hColumn(w: number, d: number, tf: number, tw: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, -hd + tf);
  s.lineTo(tw / 2, -hd + tf);
  s.lineTo(tw / 2, hd - tf);
  s.lineTo(hw, hd - tf);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.lineTo(-hw, hd - tf);
  s.lineTo(-tw / 2, hd - tf);
  s.lineTo(-tw / 2, -hd + tf);
  s.lineTo(-hw, -hd + tf);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function buildElevator(c: Ctx, pos: [number, number]): ElevModel {
  const kit = c.kit;
  const P = c.P;
  const g = new THREE.Group();
  g.name = 'elevator-tower';
  g.position.set(pos[0], 0, pos[1]);
  kit.root.add(g);
  const st = new THREE.Group(); // 정적(합칠 것)
  g.add(st);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const steel = c.M.steel;
  const dark = c.M.dark;
  const rope = P.get('el:rope', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.6, roughness: 0.5 }));
  const yellow = c.M.yellow;
  const motorM = P.get('el:motor', () => new THREE.MeshStandardMaterial({ color: 0x1f8f86, metalness: 0.55, roughness: 0.38 }));
  const concrete = P.get('el:concrete', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd3d6d9 : 0x8a8f95, roughness: 0.9 }));
  const glow = c.M.glow;

  // ── 바닥(승강로 바닥 = 피트) ──
  add(new THREE.BoxGeometry(4.1, PH.elev, 2.2), concrete, 0.35, PH.elev / 2, 0);
  add(new THREE.BoxGeometry(4.14, 0.02, 2.24), glow, 0.35, 0.025, 0);
  kit.collider.addBox(pos[0] + 0.5, pos[1], 2.65, 1.15);

  // ── 승강로 기둥(H 형강 네 개) + 가로 보 ──
  const colG = hColumn(0.16, 0.16, 0.025, 0.02, 5.62);
  const colX = [-1.65, 1.25];
  const colZ = [-0.8, 0.8];
  for (const x of colX) for (const z of colZ) add(colG, steel, x, PH.elev, z);
  const topY = 5.62 + PH.elev - 0.06;
  for (const y of [PH.elev + 0.06, 2.0, 4.0, topY]) {
    for (const z of colZ) add(new THREE.BoxGeometry(2.9, 0.09, 0.07), steel, -0.2, y, z);
    for (const x of colX) add(new THREE.BoxGeometry(0.07, 0.09, 1.6), steel, x, y, 0);
  }
  // 대각 가새(옆면 두 곳, 위층 사이)
  for (const x of colX) for (const [y0, y1] of [[PH.elev + 0.06, 2.0], [2.0, 4.0], [4.0, topY]] as const) {
    const len = Math.hypot(1.6, y1 - y0);
    const b = add(new THREE.BoxGeometry(0.04, len, 0.04), dark, x, (y0 + y1) / 2, 0);
    b.rotation.x = Math.atan2(1.6, y1 - y0);
  }
  // 뒷벽(콘크리트 승강로 벽) — 층 문틀 두 개와 층 표시
  const wallTex = canvasTex(1024, 1792, (gg) => {
    gg.fillStyle = c.bright ? '#e4e6e8' : '#4a5057';
    gg.fillRect(0, 0, 1024, 1792);
    gg.strokeStyle = c.bright ? 'rgba(90,100,110,0.35)' : 'rgba(0,0,0,0.4)';
    gg.lineWidth = 3;
    for (let y = 0; y <= 1792; y += 224) {
      gg.beginPath();
      gg.moveTo(0, y);
      gg.lineTo(1024, y);
      gg.stroke();
    }
    for (let y = 0; y < 1792; y += 224) {
      const off = (y / 224) % 2 ? 256 : 0;
      for (let x = off; x <= 1024; x += 512) {
        gg.beginPath();
        gg.moveTo(x, y);
        gg.lineTo(x, y + 224);
        gg.stroke();
      }
    }
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.1), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 }));
  wall.position.set(-0.2, PH.elev + 2.55, -0.88);
  g.add(wall);
  // 층 문틀(발광 선) — 아래층·위층
  for (const [yb, label] of [
    [Y_A, 'A'],
    [Y_B, 'B']
  ] as const) {
    void label;
    const fw = 1.3;
    const fh = 2.0;
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.05, fh, 0.03), glow, -0.6 + (sx * fw) / 2, yb + fh / 2, -0.84);
    add(new THREE.BoxGeometry(fw + 0.05, 0.05, 0.03), glow, -0.6, yb + fh, -0.84);
    // 층 문턱(승강기 칸이 서는 바닥)
    add(new THREE.BoxGeometry(1.7, 0.06, 0.5), yellow, -0.6, yb - 0.09, -0.57);
  }

  // ── 안내 레일(칸용 둘, 균형추용 둘) ──
  const railG = new THREE.BoxGeometry(0.05, 5.4, 0.1);
  for (const x of [-1.35, 0.15, 0.26, 0.94]) add(railG, dark, x, PH.elev + 2.7, 0.1);

  // ── 피트 완충기 ──
  for (const x of [CAR_X, CW_X]) {
    add(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 14), yellow, x, PH.elev + 0.05, 0.1);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), steel, x, PH.elev + 0.1, 0.1);
  }

  // ── 기계 받침 보와 전동기 ──
  const bedY = 4.77;
  for (const z of [-0.45, 0.5]) add(new THREE.BoxGeometry(2.9, 0.2, 0.14), yellow, -0.2, bedY, z);
  // 전동기(축은 z 방향): 몸통 + 냉각 고리 + 끝판
  const motor = new THREE.CylinderGeometry(0.38, 0.38, 0.5, 28);
  motor.rotateX(Math.PI / 2);
  add(motor, motorM, 0, SHEAVE_Y, -0.4);
  for (const dz of [-0.6, -0.5, -0.4, -0.3, -0.2]) {
    const ring = new THREE.CylinderGeometry(0.4, 0.4, 0.035, 28);
    ring.rotateX(Math.PI / 2);
    add(ring, dark, 0, SHEAVE_Y, dz);
  }
  const cap = new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20);
  cap.rotateX(Math.PI / 2);
  add(cap, dark, 0, SHEAVE_Y, -0.69);
  // 축 + 받침(베어링 블록)
  const shaft = new THREE.CylinderGeometry(0.05, 0.05, 0.9, 12);
  shaft.rotateX(Math.PI / 2);
  add(shaft, steel, 0, SHEAVE_Y, 0.02);
  add(new THREE.BoxGeometry(0.3, SHEAVE_Y - bedY - 0.1 + 0.18, 0.12), dark, 0, (bedY + 0.1 + SHEAVE_Y + 0.18) / 2, 0.42);
  // 제어함(오른쪽 위, 발광 점 셋)
  add(new THREE.BoxGeometry(0.5, 0.7, 0.3), dark, 0.9, 5.15, -0.55);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.06, 0.06, 0.02), glow, 0.78 + i * 0.12, 5.3, -0.39);
  // 위쪽 로프 호(도르래에 감긴 부분, 정지) — 로프 네 줄
  for (const z of ROPE_Z) {
    const arc = new THREE.TorusGeometry(SHEAVE_R + 0.012, 0.014, 6, 36, Math.PI);
    add(arc, rope, 0, SHEAVE_Y, z);
  }

  // ── 도르래(회전) ──
  const sheave = new THREE.Group();
  sheave.position.set(0, SHEAVE_Y, 0.16);
  g.add(sheave);
  const rim = new THREE.CylinderGeometry(SHEAVE_R - 0.01, SHEAVE_R - 0.01, 0.34, 40);
  rim.rotateX(Math.PI / 2);
  add(rim, P.get('el:sheave', () => new THREE.MeshStandardMaterial({ color: 0x9aa5b0, metalness: 0.45, roughness: 0.4 })), 0, 0, 0, sheave);
  for (const dz of [-0.17, 0.17]) {
    const fl = new THREE.CylinderGeometry(SHEAVE_R + 0.05, SHEAVE_R + 0.05, 0.03, 40);
    fl.rotateX(Math.PI / 2);
    add(fl, dark, 0, 0, dz, sheave);
  }
  for (let i = 0; i < 6; i++) {
    const sp = add(new THREE.BoxGeometry(SHEAVE_R * 1.78, 0.07, 0.04), yellow, 0, 0, 0.19, sheave);
    sp.rotation.z = (i * Math.PI) / 3;
  }
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16), dark, 0, 0, 0.2, sheave).rotation.x = Math.PI / 2;
  mergeStatic(sheave);

  // ── 로프(네 줄 × 두 쪽) ──
  const ropeGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
  const ropes = new THREE.InstancedMesh(ropeGeo, rope, ROPE_Z.length * 2);
  ropes.frustumCulled = false;
  g.add(ropes);

  // ── 승강기 칸 ──
  const car = new THREE.Group();
  g.add(car);
  const carSteel = P.get('el:carSteel', () => new THREE.MeshStandardMaterial({ color: 0x8e9aa6, metalness: 0.35, roughness: 0.55 }));
  const carGlass = P.get('el:carGlass', () => {
    const m = glass(0xcfe8ee, 0.2);
    m.depthWrite = false;
    return m;
  });
  const lamp = P.get('el:lamp', () => emissive(0xfff3d6, 3));
  add(new THREE.BoxGeometry(1.2, 0.12, 1.0), carSteel, CAR_X, -0.06, 0.1, car);
  add(new THREE.BoxGeometry(1.2, 0.08, 1.0), carSteel, CAR_X, 1.94, 0.1, car);
  add(new THREE.BoxGeometry(1.0, 0.02, 0.8), lamp, CAR_X, 1.89, 0.1, car);
  add(new THREE.BoxGeometry(1.2, 1.9, 0.04), carSteel, CAR_X, 0.95, -0.38, car);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.03, 1.88, 0.96), carGlass, CAR_X + sx * 0.59, 0.95, 0.1, car); // 바닥·천장 판과 면이 포개지지 않게
  // 앞쪽 문틀(기둥 둘 + 윗보) — 앞이 트여 안의 사람이 보인다
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 1.9, 0.05), carSteel, CAR_X + sx * 0.57, 0.95, 0.58, car);
  add(new THREE.BoxGeometry(1.2, 0.1, 0.06), carSteel, CAR_X, 1.88, 0.58, car);
  // 손잡이
  const rail = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8);
  rail.rotateZ(Math.PI / 2);
  add(rail, steel, CAR_X, 0.9, -0.33, car);
  // 칸 틀(옆 기둥 + 크로스헤드 + 로프 고정판)
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.06, 2.1, 0.12), dark, CAR_X + sx * 0.66, 1.0, 0.1, car);
    add(new THREE.BoxGeometry(0.1, 0.16, 0.2), steel, CAR_X + sx * 0.7, 0.4, 0.1, car); // 안내 신
    add(new THREE.BoxGeometry(0.1, 0.16, 0.2), steel, CAR_X + sx * 0.7, 1.7, 0.1, car);
  }
  add(new THREE.BoxGeometry(1.5, 0.12, 0.16), dark, CAR_X, 2.06 + 0.06, 0.1, car);
  add(new THREE.BoxGeometry(0.5, 0.06, 0.4), steel, CAR_X, 2.2 - 0.03, 0.16, car);
  mergeStatic(car);
  // 사람 인형(한 지오메트리, 여섯 자리)
  const doll = P.get('el:doll', () => new THREE.MeshStandardMaterial({ color: 0x2f5878, roughness: 0.75, metalness: 0.05 }));
  const people = new THREE.InstancedMesh(personGeo(1.55), doll, MAX_PEOPLE);
  const slots: [number, number][] = [
    [-0.3, 0.3],
    [0.3, 0.3],
    [0, 0.3],
    [-0.3, -0.08],
    [0.3, -0.08],
    [0, -0.08]
  ];
  const m4 = new THREE.Matrix4();
  slots.forEach(([x, z], i) => {
    m4.makeRotationY(i % 2 ? 0.12 : -0.1);
    m4.setPosition(CAR_X + x, 0.0, z + 0.05);
    people.setMatrixAt(i, m4);
  });
  people.count = PEOPLE_DEFAULT;
  people.instanceMatrix.needsUpdate = true;
  car.add(people);

  // ── 균형추 ──
  const cw = new THREE.Group();
  g.add(cw);
  add(new THREE.BoxGeometry(0.05, CW_H - 0.01, 0.34), dark, CW_X - 0.28, CW_H / 2, 0.1, cw);
  add(new THREE.BoxGeometry(0.05, CW_H - 0.01, 0.34), dark, CW_X + 0.28, CW_H / 2, 0.1, cw);
  add(new THREE.BoxGeometry(0.62, 0.08, 0.33), steel, CW_X, 0.04, 0.1, cw); // 옆 기둥(깊이 0.34)과 앞뒤 면이 포개지지 않게
  add(new THREE.BoxGeometry(0.62, 0.08, 0.33), steel, CW_X, CW_H - 0.04, 0.1, cw);
  add(new THREE.BoxGeometry(0.14, 0.18, 0.22), steel, CW_X, CW_H + 0.09, 0.16, cw);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.08, 0.14, 0.18), steel, CW_X + sx * 0.34, 0.25, 0.1, cw);
    add(new THREE.BoxGeometry(0.08, 0.14, 0.18), steel, CW_X + sx * 0.34, CW_H - 0.25, 0.1, cw);
  }
  mergeStatic(cw);
  const plateM = P.get('el:plate', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x5d6670 : 0x6a7480, metalness: 0.7, roughness: 0.5 }));
  const plateBand = P.get('el:plateBand', () => new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 }));
  const plateH = (CW_H - 0.2) / CW_PLATES;
  const plates = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, plateH - 0.012, 0.28), plateM, CW_PLATES);
  const band = new THREE.InstancedMesh(new THREE.BoxGeometry(0.505, 0.02, 0.285), plateBand, CW_PLATES);
  for (let i = 0; i < CW_PLATES; i++) {
    m4.makeTranslation(CW_X, 0.1 + plateH * (i + 0.5), 0.1);
    plates.setMatrixAt(i, m4);
    m4.makeTranslation(CW_X, 0.1 + plateH * (i + 0.5), 0.1);
    band.setMatrixAt(i, m4);
  }
  cw.add(plates, band);

  // ── 부하 표시등(오른쪽 두 줄) ──
  const gauge = new THREE.Group();
  gauge.position.set(2.15, 0, 0.35);
  g.add(gauge);
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.5), dark);
  gBase.position.set(0.3, PH.elev + 0.03, 0);
  gauge.add(gBase);
  const post = new THREE.BoxGeometry(0.34, GAUGE_N * 0.17 + 0.2, 0.2);
  for (const dx of [0, 0.6]) {
    const p = new THREE.Mesh(post, dark);
    p.position.set(dx, PH.elev + 0.08 + (GAUGE_N * 0.17 + 0.2) / 2, 0);
    gauge.add(p);
  }
  const segMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.14, 0.04), segMat, GAUGE_N * 2);
  segs.userData.noAO = true;
  for (let col = 0; col < 2; col++)
    for (let i = 0; i < GAUGE_N; i++) {
      m4.makeTranslation(col * 0.6, PH.elev + 0.2 + 0.085 + i * 0.17, 0.11);
      segs.setMatrixAt(col * GAUGE_N + i, m4);
      segs.setColorAt(col * GAUGE_N + i, new THREE.Color(0x2a3038));
    }
  gauge.add(segs);
  const col = new THREE.Color();
  const segColor = (i: number, lit: boolean): THREE.Color => {
    if (!lit) return col.set(c.bright ? 0xb6bdc4 : 0x2a3038);
    return col.set(i < 4 ? 0x3ddc84 : i < 7 ? 0xffc83d : 0xff5a4a);
  };
  // 이름표
  addTags(
    c,
    g,
    [
      { text: T.labels.motor, pos: [0, 5.95, 0.9] },
      { text: T.labels.car, pos: [CAR_X - 0.3, 3.0, 0.95] },
      { text: T.labels.cw, pos: [CW_X + 0.05, 1.55, 0.95] },
      { text: T.labels.rope, pos: [CW_X - 0.18, 3.4, 0.95] },
      { text: T.labels.rail, pos: [-1.55, 4.1, 0.95] },
      { text: T.gaugeNo, pos: [2.75, PH.elev + 0.3 + GAUGE_N * 0.17 + 0.5, 0.52], color: 0xff7a5a },
      { text: T.gaugeWith, pos: [2.15, PH.elev + 0.3 + GAUGE_N * 0.17 + 0.2, 0.52] }
    ],
    0.075
  );
  // (모든 정적 부품은 마지막에 한 번 합친다 — 움직이는 것은 제외)
  hoist(c, g, [car, cw, sheave, ropes]);

  // ── 안전: 승강로 앞 난간(낮은 보호 가로대 두 줄) ──
  const ropeMat4 = new THREE.Matrix4();
  const state = { cwKg: CW_DEFAULT, people: PEOPLE_DEFAULT, carY: Y_A, phase: 0, withKg: 0, noKg: 0 };
  const applyLoad = (): void => {
    people.count = state.people;
    const n = Math.round(clamp01(state.cwKg / CW_MAX) * CW_PLATES);
    plates.count = n;
    band.count = n;
  };
  applyLoad();
  const setGauge = (withKg: number, noKg: number): void => {
    state.withKg = withKg;
    state.noKg = noKg;
    const a = Math.min(GAUGE_N, Math.ceil(withKg / GAUGE_KG - 1e-6));
    const b = Math.min(GAUGE_N, Math.ceil(noKg / GAUGE_KG - 1e-6));
    for (let i = 0; i < GAUGE_N; i++) {
      segs.setColorAt(i, segColor(i, i < a).clone());
      segs.setColorAt(GAUGE_N + i, segColor(i, i < b).clone());
    }
    if (segs.instanceColor) segs.instanceColor.needsUpdate = true;
  };
  const model: ElevModel = {
    group: g,
    get cwKg() {
      return state.cwKg;
    },
    get people() {
      return state.people;
    },
    setLoad(cwKg: number, ppl: number): void {
      state.cwKg = cwKg;
      state.people = ppl;
      applyLoad();
    },
    setGauge,
    setInfo(on: boolean): void {
      gauge.visible = true;
      void on;
    },
    update(dt: number, t: number): void {
      void t;
      // 칸 움직임: 올라가기(2.4 s) → 쉬기 → 내려가기 → 쉬기
      state.phase = (state.phase + dt / 9) % 1;
      const p = state.phase;
      const s = p < 0.4 ? smooth(0, 0.4, p) : p < 0.5 ? 1 : p < 0.9 ? 1 - smooth(0.5, 0.9, p) : 0;
      const prev = state.carY;
      state.carY = Y_A + (Y_B - Y_A) * s;
      car.position.y = state.carY;
      people.position.y = 0;
      cw.position.y = Math.max(0.22, Y_A + Y_B - 0.14 - state.carY);
      sheave.rotation.z -= (state.carY - prev) / SHEAVE_R;
      // 로프
      const carTop = state.carY + CAR_TOP;
      const cwTop = cw.position.y + CW_H + 0.18;
      ROPE_Z.forEach((z, i) => {
        const l1 = SHEAVE_Y - carTop;
        ropeMat4.makeScale(1, l1, 1);
        ropeMat4.setPosition(CAR_X, carTop + l1 / 2, z);
        ropes.setMatrixAt(i, ropeMat4);
        const l2 = SHEAVE_Y - cwTop;
        ropeMat4.makeScale(1, l2, 1);
        ropeMat4.setPosition(CW_X, cwTop + l2 / 2, z);
        ropes.setMatrixAt(ROPE_Z.length + i, ropeMat4);
      });
      ropes.instanceMatrix.needsUpdate = true;
    }
  };
  setGauge(0, 0);
  const d0 = elevDiff(state.cwKg, state.people);
  setGauge(d0.diff, d0.total);
  model.update(0, 0);
  return model;
}

/** 체험: 균형추 무게·타는 사람 수 */
export class ElevExperience implements Experience {
  constructor(
    private m: ElevModel,
    private view: { pos: [number, number, number]; target: [number, number, number] }
  ) {}
  enter(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text([T.fact, ...T.intro]);
    let cw = this.m.cwKg;
    let ppl = this.m.people;
    const mWith = p.meter(T.withCw);
    const mNo = p.meter(T.noCw);
    const state = p.text(T.states.near, 'is-note');
    const refresh = (): void => {
      const { total, diff } = elevDiff(cw, ppl);
      mWith.set(clamp01(diff / 1300), T.kg(diff));
      mNo.set(clamp01(total / 1300), T.kg(total));
      this.m.setGauge(diff, total);
      this.m.setLoad(cw, ppl);
      const msg = diff < 100 ? T.states.near : total > cw ? T.states.carHeavy : T.states.cwHeavy;
      state.innerHTML = '';
      const e = document.createElement('p');
      e.textContent = msg;
      state.appendChild(e);
    };
    p.slider({ label: T.sliderCw, min: 0, max: CW_MAX, step: 50, value: cw, format: T.kg, ends: T.ends, onInput: (v) => ((cw = v), refresh(), sfx('blip')) });
    p.slider({ label: T.sliderPeople, min: 0, max: MAX_PEOPLE, step: 1, value: ppl, format: T.people, onInput: (v) => ((ppl = v), refresh(), sfx('blip')) });
    p.text([T.know, T.model], 'is-note');
    refresh();
    // 폰(세로 화면)에서는 아래 46%를 체험 칸이 가리고 위에는 단추가 있다. fitView 가 물려 놓은 거리(약 16.6 m)를
    // 궤도 한계(13 m)가 다시 당겨 탑 꼭대기(전동기)가 잘렸다 → 폰에서는 한계를 넓힌다.
    // 카메라는 낮게(3.1 m) 두어, 시선이 가운데 천장에 매단 구역 표지(그때 ③, 높이 4.15 m~) 아래로 지나가게 한다.
    const v = fitView(this.view);
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 1;
    if (narrow) {
      v.pos[1] = 3.1;
      v.target[1] = 3.3;
    }
    x.setOrbitLimits(3.5, narrow ? 18 : 13);
    x.focus(v, 1.1);
  }
  update(): void {}
  exit(): void {
    this.m.setLoad(CW_DEFAULT, PEOPLE_DEFAULT);
    const d = elevDiff(CW_DEFAULT, PEOPLE_DEFAULT);
    this.m.setGauge(d.diff, d.total);
  }
}

export const ELEV_STATION = { x: -11.4, z: -9.7 };
void TEAL;
