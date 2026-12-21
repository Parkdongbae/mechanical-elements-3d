// 전시대 ship-boil-off: 끓어 나온 가스를 쓰는 길(일반 원리 — 숫자 없음).
// 화물창 탱크 단면(앞면이 잘린 팔각 통: 막 · 단열 · 선체 고리, 속에 액체와 김) 둘레로 바깥의 열 화살표가 들어온다.
// 단열 두께 손잡이를 올리면 단열 고리가 두꺼워지고 열 화살표·거품이 줄어든다. 「가스 쓰기」를 누르면 가스가 탱크 → 배관 → 엔진 → 프로펠러로 흐르고
// 프로펠러가 돈다. 갈림길에서 남은 가스는 「다시 식혀 돌려보내요」 장치를 지나 액체로 탱크에 돌아온다(흐름을 끝까지 잇는다). 압력 계기는 쓰면 내려가고 멈추면 올라간다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FlowDots } from '../../../../musk/kit/fx';
import type { Ctx } from '../common';
import { boxPlinth, light, MID, tagSheet, type TagItem } from '../common';
import { GAS } from '../data';
import { ColorBag, tube } from './bag';
import { Board, Demo, focusFit, head, tail, SPOT, ease, lerp, arrowGeo, txt, type Disp } from './util';

const S = SPOT.boil;
const PH = S.h;
/** 탱크 가운데(지역), 안쪽 반 너비·반 높이, 모서리 */
const TX = -1.15;
const TY = PH + 1.0;
const A = 0.6;
const HH = 0.62;
const CH = 0.2;
const DEP = 1.3;
const LIQ = TY + 0.18;
const ENG = { x: 0.65, y: PH + 0.32, z: 0.1 };
const PROP = { x: 1.78, y: PH + 0.36, z: 0.1 };
const REL = { x: 0.2, y: PH + 1.55, z: -0.62 };
const JX = -0.25;
const JY = TY + HH + 0.55;

function oct(o: number): THREE.Vector2[] {
  const a = A + o;
  const h = HH + o;
  const c = CH + o * 0.41;
  return [
    [-a + c, -h],
    [a - c, -h],
    [a, -h + c],
    [a, h - c],
    [a - c, h],
    [-a + c, h],
    [-a, h - c],
    [-a, -h + c]
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

function ring(o0: number, o1: number, depth: number): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape(oct(o1));
  sh.holes.push(new THREE.Path(oct(o0).reverse()));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

function liquidGeo(level: number): THREE.ExtrudeGeometry {
  const p = oct(-0.005);
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const ia = a.y <= level;
    const ib = b.y <= level;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (level - a.y) / (b.y - a.y);
      out.push(new THREE.Vector2(a.x + (b.x - a.x) * t, level));
    }
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(out), { depth: DEP - 0.04, bevelEnabled: false });
  g.translate(0, 0, -(DEP - 0.04) / 2);
  return g;
}

export function buildBoil(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.boil;
  const obj = new THREE.Group();
  obj.name = 'gas-boil';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  light(c, [S.x - 0.8, kit.ceiling - 0.6, S.z + 4.2], [S.x - 0.4, 1.2, S.z], { color: MID, intensity: 220, angle: 0.5, lens: 'mid' });

  // ── 정적: 탱크 받침, 배관, 엔진, 축, 다시 식히는 장치 ──
  const bag = new ColorBag();
  const W = (x: number, y: number, z: number): [number, number, number] => [S.x + x, y, S.z + z];
  bag.add(new THREE.BoxGeometry(1.7, TY - HH - 0.36 - PH, 1.0), 0x3a4049, W(TX, (PH + TY - HH - 0.36) / 2, 0));
  // 배관: 탱크 꼭대기 → 갈림길 → 엔진
  const pipe = (pts: [number, number, number][], r: number, col: number): void => {
    for (let i = 0; i < pts.length - 1; i++) {
      const t = tube(W(...pts[i]!), W(...pts[i + 1]!), r, 10);
      bag.addM(t.geo, col, t.m);
      bag.add(new THREE.SphereGeometry(r * 1.15, 10, 8), col, W(...pts[i + 1]!));
    }
  };
  const P1: [number, number, number][] = [
    [TX + 0.2, TY + HH + 0.3, 0.1],
    [TX + 0.2, JY, 0.1],
    [JX, JY, 0.1],
    [ENG.x - 0.1, JY, 0.1],
    [ENG.x - 0.1, ENG.y + 0.42, 0.1]
  ];
  pipe(P1, 0.035, 0xd6dade);
  const P2: [number, number, number][] = [
    [JX, JY, 0.1],
    [JX, JY, REL.z],
    [REL.x - 0.3, JY, REL.z],
    [REL.x - 0.3, REL.y + 0.1, REL.z]
  ];
  pipe(P2, 0.028, 0xd6dade);
  const P3: [number, number, number][] = [
    [REL.x + 0.3, REL.y - 0.1, REL.z],
    [REL.x + 0.45, REL.y - 0.1, REL.z],
    [REL.x + 0.45, TY - 0.35, REL.z],
    [TX + A + 0.28, TY - 0.35, REL.z],
    [TX + A + 0.28, TY - 0.35, -0.3]
  ];
  pipe(P3, 0.026, 0x6ab4ff);
  // 엔진(몸통 + 실린더 머리 여섯 + 배기관)
  bag.add(new THREE.BoxGeometry(0.9, 0.5, 0.55), 0x5b6570, W(ENG.x, ENG.y, ENG.z));
  bag.add(new THREE.BoxGeometry(0.95, 0.06, 0.6), 0x2a2f36, W(ENG.x, ENG.y - 0.25, ENG.z));
  for (let k = 0; k < 6; k++) bag.add(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 12), 0x8b95a1, W(ENG.x - 0.33 + k * 0.132, ENG.y + 0.33, ENG.z));
  bag.add(new THREE.BoxGeometry(0.9, 0.05, 0.08), 0xd9b23a, W(ENG.x, ENG.y + 0.27, ENG.z + 0.24));
  const sh = tube(W(ENG.x + 0.45, PROP.y, PROP.z), W(PROP.x - 0.05, PROP.y, PROP.z), 0.04, 12);
  bag.addM(sh.geo, 0xb08a4a, sh.m);
  for (const x of [1.15, 1.45]) bag.add(new THREE.BoxGeometry(0.12, PROP.y - PH, 0.16), 0x2a2f36, W(x, PH + (PROP.y - PH) / 2 - 0.02, PROP.z));
  // 다시 식히는 장치(상자 + 차가운 핀)
  bag.add(new THREE.BoxGeometry(0.6, 0.42, 0.42), 0xe6ecf2, W(REL.x, REL.y, REL.z));
  for (let k = 0; k < 6; k++) bag.add(new THREE.BoxGeometry(0.02, 0.36, 0.44), 0x8fc4ee, W(REL.x - 0.2 + k * 0.08, REL.y, REL.z));
  bag.add(new THREE.BoxGeometry(0.08, REL.y - 0.21 - PH, 0.08), 0x2a2f36, W(REL.x, (PH + REL.y - 0.21) / 2, REL.z));
  c.statics.add(bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 })));

  // ── 탱크 고리(단열 두께에 따라 다시 만든다) ──
  const memM = new THREE.MeshStandardMaterial({ color: 0xd4dbe2, metalness: 0.6, roughness: 0.3 });
  const insM = new THREE.MeshStandardMaterial({ color: 0xe6cf7c, roughness: 0.8 });
  const hullM = new THREE.MeshStandardMaterial({ color: 0x8b95a1, metalness: 0.5, roughness: 0.4 });
  const tankG = new THREE.Group();
  tankG.position.set(TX, TY, 0);
  obj.add(tankG);
  const mem = new THREE.Mesh(ring(0, 0.025, DEP), memM);
  const ins = new THREE.Mesh(ring(0.025, 0.1, DEP), insM);
  const hul = new THREE.Mesh(ring(0.1, 0.15, DEP), hullM);
  tankG.add(mem, ins, hul);
  const liqMat = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, emissive: 0x2b78c0, emissiveIntensity: c.bright ? 0.35 : 0.8, transparent: true, opacity: 0.72, roughness: 0.06, depthWrite: false });
  const liq = new THREE.Mesh(liquidGeo(LIQ - TY), liqMat);
  liq.renderOrder = 2;
  tankG.add(liq);
  // 거품·김
  const NB = 50;
  const bubM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0x6ab4ff, emissiveIntensity: c.bright ? 0.2 : 0.6, roughness: 0.2 }), NB);
  obj.add(bubM);
  const NV = 24;
  const vapM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: c.bright ? 0x9fb8cc : 0xdbeeff, transparent: true, opacity: 0.3, depthWrite: false }), NV);
  vapM.renderOrder = 3;
  obj.add(vapM);
  // 열 화살표(바깥 → 안, 여덟 방향)
  const NA = 8;
  const arrows = new THREE.InstancedMesh(arrowGeo(0.03, 0.3), new THREE.MeshStandardMaterial({ color: 0xff6a2a, emissive: 0xff4a10, emissiveIntensity: c.bright ? 0.4 : 1.2 }), NA);
  obj.add(arrows);
  // 프로펠러(돈다)
  const prop = new THREE.Group();
  prop.position.set(PROP.x, PROP.y, PROP.z);
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.8, roughness: 0.3 });
  prop.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), bronze));
  for (let k = 0; k < 4; k++) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.11), bronze);
    bl.position.y = 0.15;
    const arm = new THREE.Group();
    arm.rotation.x = (k * Math.PI) / 2;
    bl.rotation.y = 0.5;
    arm.add(bl);
    prop.add(arm);
  }
  obj.add(prop);
  // 압력 계기(탱크 위)
  const dial = new Board(256, 256, 0.42, 0.42, (g, w, h) => {
    g.fillStyle = '#f4f6f8';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = '#2a2f36';
    g.stroke();
    const arc = (a0: number, a1: number, col: string): void => {
      g.strokeStyle = col;
      g.lineWidth = 16;
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2 - 34, a0, a1);
      g.stroke();
    };
    arc(Math.PI * 0.75, Math.PI * 1.35, '#35c07a');
    arc(Math.PI * 1.35, Math.PI * 1.9, '#f2c94c');
    arc(Math.PI * 1.9, Math.PI * 2.25, '#ff5a4a');
    txt(g, U.meterP, w / 2, h - 46, 22, '#2a2f36', 'center');
  }, { transparent: true });
  dial.mesh.position.set(TX - 0.35, TY + HH + 0.55, DEP / 2 + 0.02);
  obj.add(dial.mesh);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, 0.01), new THREE.MeshBasicMaterial({ color: 0xd02a1a }));
  needle.geometry.translate(0, 0.07, 0);
  needle.position.set(TX - 0.35, TY + HH + 0.55, DEP / 2 + 0.03);
  obj.add(needle);
  const dialPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), c.M.frame);
  dialPost.position.set(TX - 0.35, TY + HH + 0.2, DEP / 2 - 0.02);
  obj.add(dialPost);
  // 흐름 점: 가스(탱크 → 엔진), 갈림길 → 다시 식히는 장치, 액체(장치 → 탱크)
  const curve = (pts: [number, number, number][]): THREE.CurvePath<THREE.Vector3> => {
    const cp = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]!), new THREE.Vector3(...pts[i + 1]!)));
    return cp;
  };
  const fGas = new FlowDots(curve([[TX + 0.2, TY + 0.4, 0.1], ...P1]), { count: 26, color: 0xffffff, size: 0.07, speed: 0.6 });
  const fRel = new FlowDots(curve(P2), { count: 14, color: 0xcfe8ff, size: 0.065, speed: 0.5 });
  const fBack = new FlowDots(curve([...P3, [TX + A - 0.1, TY - 0.35, -0.3]]), { count: 18, color: 0x3a8aff, size: 0.065, speed: 0.5 });
  for (const f of [fGas, fRel, fBack]) {
    f.visible = false;
    obj.add(f);
  }

  // 이름표
  const tags: TagItem[] = [
    { text: U.tags[0]!, pos: [TX, PH + 0.18, 0.55] },
    { text: U.tags[1]!, pos: [JX + 0.35, JY + 0.16, 0.1] },
    { text: U.tags[2]!, pos: [ENG.x, ENG.y + 0.62, ENG.z + 0.2] },
    { text: U.tags[3]!, pos: [PROP.x, PROP.y + 0.42, PROP.z + 0.1] },
    { text: U.tags[4]!, pos: [REL.x + 0.1, REL.y + 0.36, REL.z] },
    { text: U.tags[5]!, pos: [TX - A - 0.25, TY + HH + 0.25, 0.3] },
    { text: U.tags[6]!, pos: [TX + A + 0.35, TY + 0.25, DEP / 2 + 0.02] }
  ];
  obj.add(tagSheet(tags, 0.07));

  // ── 움직임 ──
  const st = { ins: 0.3, insShown: 0.3, use: false, p: 0.5, spin: 0 };
  let builtIns = -1;
  const rebuild = (): void => {
    const t = lerp(0.03, 0.22, st.insShown);
    if (Math.abs(t - builtIns) < 0.002) return;
    builtIns = t;
    ins.geometry.dispose();
    hul.geometry.dispose();
    ins.geometry = ring(0.025, 0.025 + t, DEP);
    hul.geometry = ring(0.025 + t, 0.075 + t, DEP);
  };
  rebuild();
  const bub = Array.from({ length: NB }, (_, i) => ({ x: -A + 0.08 + (((i * 37) % 97) / 97) * (A * 2 - 0.16), z: -0.55 + (((i * 53) % 89) / 89) * 1.1, y: -HH + 0.05 + (((i * 29) % 83) / 83) * (LIQ - TY + HH - 0.1), v: 0.2 + (((i * 17) % 23) / 23) * 0.25 }));
  const vap = Array.from({ length: NV }, (_, i) => ({ x: -A + 0.15 + (((i * 41) % 71) / 71) * (A * 2 - 0.3), z: -0.5 + (((i * 13) % 31) / 31) * 1.0, y: LIQ - TY + (((i * 19) % 37) / 37) * 0.3, s: 0.6 + (((i * 7) % 11) / 11) * 0.6 }));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const heat = (): number => 1 - 0.82 * st.insShown;
  const tick = (dt: number, t: number): void => {
    st.insShown = ease(st.insShown, st.ins, dt, 6);
    rebuild();
    const h = heat();
    // 압력: 끓으면 올라가고, 쓰면 내려간다(모형 값)
    st.p += dt * (h * 0.18 - (st.use ? 0.35 : 0));
    st.p = Math.max(0.12, Math.min(1, st.p));
    needle.rotation.z = -(Math.PI * 0.75 + st.p * Math.PI * 1.5) - Math.PI / 2;
    // 거품
    for (let i = 0; i < NB; i++) {
      const b = bub[i]!;
      const on = i < Math.round(NB * h);
      if (on) {
        b.y += dt * b.v * (0.5 + h);
        if (b.y > LIQ - TY - 0.03) b.y = -HH + 0.05;
      }
      pv.set(TX + b.x, TY + b.y, b.z);
      sc.setScalar(on ? 1 : 0.0001);
      m4.compose(pv, q.identity(), sc);
      bubM.setMatrixAt(i, m4);
    }
    bubM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NV; i++) {
      const v = vap[i]!;
      const on = i < Math.round(NV * (0.3 + 0.7 * st.p));
      v.y += dt * 0.12;
      if (v.y > HH - 0.08) v.y = LIQ - TY;
      pv.set(TX + v.x + Math.sin(t + i) * 0.03, TY + v.y, v.z);
      sc.setScalar(on ? v.s : 0.0001);
      m4.compose(pv, q.identity(), sc);
      vapM.setMatrixAt(i, m4);
    }
    vapM.instanceMatrix.needsUpdate = true;
    // 열 화살표(바깥 고리 둘레, 안쪽으로)
    const out = 0.075 + lerp(0.03, 0.22, st.insShown);
    for (let i = 0; i < NA; i++) {
      const ang = (i / NA) * Math.PI * 2 + Math.PI / 8;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const r = Math.max(A, HH) + out + 0.06;
      const len = 0.12 + 0.5 * h;
      // 꼬리가 바깥, 머리가 안쪽(고리 바깥 면 근처)
      pv.set(TX + dx * (r + len), TY + dy * (r + len) * 0.95, 0.45);
      q.setFromAxisAngle(zAxis, Math.atan2(-dy, -dx) - Math.PI / 2);
      sc.set(1, len, 1);
      m4.compose(pv, q, sc);
      arrows.setMatrixAt(i, m4);
    }
    arrows.instanceMatrix.needsUpdate = true;
    // 프로펠러·흐름
    st.spin = ease(st.spin, st.use ? 1 : 0, dt, 2);
    prop.rotation.x += dt * st.spin * 9;
    for (const f of [fGas, fRel, fBack]) {
      f.visible = st.use;
      if (st.use) f.update(dt);
    }
  };
  const exp = new BoilExp(st);
  return {
    object: obj,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      tick(Math.min(dt, 0.05), t);
    },
    dispose() {
      dial.tex.dispose();
    }
  };
}

class BoilExp implements Experience {
  private x: ExperienceCtx | null = null;
  private demo = new Demo();
  private slider: { set(v: number): void } | null = null;
  private useBtn: HTMLButtonElement | null = null;
  private mHeat: { set(k: number, text?: string): void } | null = null;
  private mP: { set(k: number, text?: string): void } | null = null;
  private note: HTMLElement | null = null;
  private acc = 0;
  constructor(private st: { ins: number; insShown: number; use: boolean; p: number }) {}
  tick(dt: number): void {
    this.demo.update(dt);
    this.acc += dt;
    if (this.acc > 0.2 && this.x) {
      this.acc = 0;
      this.refresh();
    }
  }
  private refresh(): void {
    const U = GAS.ui.boil;
    const h = 1 - 0.82 * this.st.insShown;
    this.mHeat?.set(h, '');
    const p = this.st.p;
    this.mP?.set(p, U.pText[p < 0.4 ? 0 : p < 0.75 ? 1 : 2]!);
  }
  private setUse(on: boolean): void {
    this.st.use = on;
    if (this.useBtn) this.useBtn.textContent = on ? GAS.ui.boil.stop : GAS.ui.boil.use;
    if (this.note) this.note.textContent = on ? GAS.ui.boil.using : '';
  }
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = GAS.boil;
    const U = GAS.ui.boil;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: U.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.st.ins * 100),
      ends: [U.ends[0]!, U.ends[1]!],
      format: () => '',
      onInput: (v) => {
        this.demo.stop();
        this.st.ins = v / 100;
      }
    });
    this.mHeat = x.panel.meter(U.meterHeat);
    this.mP = x.panel.meter(U.meterP);
    this.useBtn = x.panel.button(U.use, () => {
      this.demo.stop();
      this.setUse(!this.st.use);
      sfx('blip', 0.4);
    }, true);
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.button(GAS.demo, () => {
      this.setUse(false);
      this.st.ins = 0.1;
      this.slider?.set(10);
      this.st.p = 0.6;
      this.demo.start([
        [1.5, () => {
          this.st.ins = 0.85;
          this.slider?.set(85);
        }],
        [3.5, () => this.setUse(true)],
        [9.0, () => {
          if (this.note) this.note.textContent = `${GAS.ui.boil.using} ${GAS.demoDone}`;
        }]
      ]);
      sfx('whoosh', 0.4);
    });
    x.panel.text([GAS.walls.boil.note], 'mk-exp-note');
    x.panel.text([GAS.modelValue], 'mk-exp-note');
    tail(x, T);
    this.refresh();
    focusFit(x, { pos: [S.x - 0.4, 3.4, S.z + 6.4], target: [S.x - 0.3, 1.25, S.z] }, 1.0);
    x.setOrbitLimits(2.5, 9);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.setUse(false);
    this.st.ins = 0.3;
    this.st.p = 0.5;
    this.x = null;
    this.slider = null;
    this.useBtn = null;
    this.mHeat = this.mP = null;
    this.note = null;
  }
}
