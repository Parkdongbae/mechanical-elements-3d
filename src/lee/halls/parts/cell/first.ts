// parts-battery-first(다음 세대) — 처음 나온 둥근 전지: 둥글게 말아 통에 넣는 모양.
// 받침대 위: ① 왼쪽에 키운 통(말린 전극 띠 + 분리막) — 「띠 길이」로 말린 길이를 바꾸고 「펼쳐 보기」로 띠를 편다.
// ② 뒤쪽 줄에 실물 크기의 작은 원통형 전지와, 그 전지를 여러 개 넣은 노트북 전지 묶음, 노트북(모두 로고·글자 없음).
// 글은 CELL.batteryFirst 그대로(숫자는 삼성에스디아이 연혁 값만). 띠 길이·눈금은 모형 값.

import * as THREE from 'three';
import { PARTS_COLOR, boxPlinth, light, tagSheet, MID, type Ctx } from '../common';
import { CELL } from '../data';
import { Board, ease, focusFit, head, lerp, mat, sbox, smooth, tail } from './util';
import type { Disp } from './util';
import type { Experience, ExperienceCtx } from '../../../../musk/types';

export const FIRST_POS: [number, number] = [1.2, -7.5];
const TH = 0.85; // 받침대 윗면
const R_CAN = 0.2;
const H_CAN = 1.2; // 키운 통 높이(실제 원통형 전지처럼 길쭉하게, 사람 가슴 높이를 넘게)
const R0 = 0.045; // 말림의 가운데 반지름
const P = 0.018; // 한 바퀴 두께(모형 값)
const CAN_X = -2.1; // 통 가운데(받침 가운데 기준)
const CAN_Z = 0.12;
const LINE_Z = 0.33; // 편 띠가 놓이는 줄
const N_MIN = 1.5;
const N_MAX = 6.5;
const SEG = 220;

const arcLen = (theta: number): number => R0 * theta + (P * theta * theta) / (4 * Math.PI);
const thetaOf = (s: number): number => ((-R0 + Math.sqrt(R0 * R0 + (P * s) / Math.PI)) * 2 * Math.PI) / P;

export function buildFirst(c: Ctx): Disp {
  const [OX, OZ] = FIRST_POS;
  const T = CELL.batteryFirst;
  const F = CELL.firstUi;
  const bright = c.bright;

  boxPlinth(c, OX, OZ, 2.7, 0.95, TH);
  light(c, [OX - 1.2, 6.3, OZ + 3.0], [OX - 1.0, TH, OZ], { color: MID, intensity: 300, angle: 0.5, lens: 'mid' });
  light(c, [OX + 1.6, 6.3, OZ + 3.0], [OX + 1.5, TH, OZ], { color: MID, intensity: 240, angle: 0.5, lens: 'mid' });

  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xaab2bb, metalness: 0.9, roughness: 0.3 }));
  const shell = mat(c, 'canShell', () => new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }));
  const wrap = mat(c, 'wrap', () => new THREE.MeshStandardMaterial({ color: 0x2c5f78, metalness: 0.2, roughness: 0.45 }));
  const packMat = mat(c, 'pack', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.2, roughness: 0.6 }));
  const packClear = mat(c, 'packClear', () => new THREE.MeshStandardMaterial({ color: 0xd8e4ec, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }));
  const baseTop = TH + 0.012;

  // ── 키운 통: 바닥, 뒤쪽 반 통(앞은 열려 있어 말린 띠가 보인다), 윗 테두리, 양극 뚜껑 ──
  const cx = OX + CAN_X;
  const cz = OZ + CAN_Z;
  sbox(c, steel, 0.46, 0.03, 0.46, cx, baseTop + 0.0, cz); // 받침 판
  const shellMesh = new THREE.Mesh(new THREE.CylinderGeometry(R_CAN, R_CAN, H_CAN, 40, 1, true, Math.PI * 0.18, Math.PI * 1.64), shell); // 앞(+z)이 열려 있다
  shellMesh.position.set(cx, baseTop + 0.015 + H_CAN / 2, cz);
  c.statics.add(shellMesh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R_CAN, 0.011, 8, 48, Math.PI * 1.64), steel);
  rim.rotation.set(Math.PI / 2, 0, 0);
  rim.position.set(cx, baseTop + 0.015 + H_CAN, cz);
  rim.rotation.z = Math.PI * 0.68;
  c.statics.add(rim);

  // ── 말린 띠(움직임: 모양이 바뀐다) ──
  const g = new THREE.Group();
  const LAYERS = [
    { col: new THREE.Color(0xc2506d), off: 0 }, // 양극 띠
    { col: new THREE.Color(0xf0e6c8), off: P / 3 }, // 분리막
    { col: new THREE.Color(0x4c5663), off: (2 * P) / 3 } // 음극 띠
  ];
  const nv = (SEG + 1) * 2;
  const pos = new Float32Array(LAYERS.length * nv * 3);
  const col = new Float32Array(LAYERS.length * nv * 3);
  const idx: number[] = [];
  LAYERS.forEach((L, li) => {
    for (let i = 0; i <= SEG; i++) for (let k = 0; k < 2; k++) col.set([L.col.r, L.col.g, L.col.b], (li * nv + i * 2 + k) * 3);
    for (let i = 0; i < SEG; i++) {
      const a = li * nv + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const ribbon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.1, emissive: 0x222222, emissiveIntensity: bright ? 0.25 : 0.5 }));
  ribbon.frustumCulled = false;
  g.add(ribbon);

  const S = { v: 0.55, k: 0, kt: 0 };
  const lenOf = (v: number): number => arcLen(2 * Math.PI * lerp(N_MIN, N_MAX, v));
  const rebuild = (): void => {
    const n = lerp(N_MIN, N_MAX, S.v);
    const th1 = 2 * Math.PI * n;
    const L = arcLen(th1);
    const y0 = TH + 0.015 + 0.012;
    const y1 = y0 + H_CAN - 0.04;
    const k = smooth(0, 1, S.k);
    LAYERS.forEach((Ly, li) => {
      for (let i = 0; i <= SEG; i++) {
        const s = (i / SEG) * L;
        const th = thetaOf(s);
        const r = R0 + (P * th) / (2 * Math.PI) + Ly.off;
        const a = th + Math.PI * 1.5;
        const sx = CAN_X + Math.cos(a) * r;
        const sz = CAN_Z + Math.sin(a) * r;
        const lx = CAN_X + s;
        const lz = LINE_Z + Ly.off;
        const x = lerp(sx, lx, k);
        const z = lerp(sz, lz, k);
        const o = (li * nv + i * 2) * 3;
        pos.set([x, y0, z, x, y1, z], o);
      }
    });
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    lenTag.position.set(CAN_X + L * 0.5, TH + 0.02, LINE_Z + 0.2);
  };

  // 편 띠 설명 이름표(펴졌을 때만 보임)
  const lenTag = tagSheet([{ text: F.tags.unrolled, pos: [0, 0, 0], pitch: Math.PI / 2, color: 0xc2506d }], 0.075);
  lenTag.visible = false;
  g.add(lenTag);

  // ── 실물 크기: 원통형 전지 몇 개, 노트북 전지 묶음, 노트북 ──
  const rowZ = OZ - 0.52;
  const cellAt = (x: number, y: number, z: number, lying = true, len = 0.065, r = 0.009): void => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), wrap);
    const capA = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.004, 12), steel);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.006, 8), steel);
    capA.position.y = -len / 2 - 0.002;
    capB.position.y = len / 2 + 0.003;
    const gp = new THREE.Group();
    gp.add(body, capA, capB);
    if (lying) gp.rotation.z = Math.PI / 2;
    gp.position.set(x, y, z);
    gp.updateMatrixWorld(true);
    // 정적으로 합쳐지게 메시 셋을 따로 붙인다(월드 변환을 구워 넣는다)
    for (const m of [body, capA, capB]) {
      const cm = new THREE.Mesh(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material);
      c.statics.add(cm);
    }
  };
  // 낱개 전지 셋(받침 위에 눕혀 놓음)
  for (let i = 0; i < 3; i++) cellAt(OX - 0.55 + i * 0.03, baseTop + 0.009, rowZ + (i - 1) * 0.0 + i * 0.028, true);
  // 노트북 전지 묶음: 검은 몸통(뒤 반) + 투명 윗덮개, 안에 전지 여섯 개
  const px = OX + 0.45;
  sbox(c, packMat, 0.24, 0.026, 0.1, px, baseTop + 0.013, rowZ);
  sbox(c, packClear, 0.236, 0.02, 0.096, px, baseTop + 0.036, rowZ);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) cellAt(px - 0.066 + i * 0.066, baseTop + 0.029, rowZ + (j - 0.5) * 0.04, true, 0.065, 0.0085);
  sbox(c, steel, 0.02, 0.012, 0.05, px + 0.13, baseTop + 0.02, rowZ); // 접점
  // 노트북(펼친 모습, 글자·로고 없음)
  const lx = OX + 1.75;
  const lz = rowZ - 0.02;
  const body = mat(c, 'laptopBody', () => new THREE.MeshStandardMaterial({ color: 0xb4bbc3, metalness: 0.85, roughness: 0.32 }));
  const keys = mat(c, 'laptopKeys', () => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 320;
    const x = cv.getContext('2d')!;
    x.fillStyle = '#16191d';
    x.fillRect(0, 0, 512, 320);
    x.fillStyle = '#2a2f36';
    for (let r = 0; r < 5; r++) for (let q = 0; q < 14; q++) x.fillRect(18 + q * 34, 18 + r * 36, 30, 30);
    x.fillStyle = '#242830';
    x.fillRect(150, 214, 200, 86);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  });
  const screen = mat(c, 'laptopScreen', () => new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.15, metalness: 0.3, emissive: 0x16222c, emissiveIntensity: 0.8 }));
  sbox(c, body, 0.32, 0.016, 0.22, lx, baseTop + 0.008, lz);
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.18), keys);
  kb.rotation.x = -Math.PI / 2;
  kb.position.set(lx, baseTop + 0.0175, lz + 0.005);
  c.statics.add(kb);
  const lid = new THREE.Group();
  const lidBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.012), body);
  lidBody.position.y = 0.105;
  const lidScr = new THREE.Mesh(new THREE.PlaneGeometry(0.296, 0.185), screen);
  lidScr.position.set(0, 0.108, 0.0065);
  lid.add(lidBody, lidScr);
  lid.position.set(lx, baseTop + 0.016, lz - 0.108);
  lid.rotation.x = -0.28;
  lid.updateMatrixWorld(true);
  for (const m of [lidBody, lidScr]) {
    const cm = new THREE.Mesh(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material);
    c.statics.add(cm);
  }

  // 이름표(받침 앞쪽에 눕힌 글판 + 실물 이름표)
  const labelY = TH + 0.014;
  const tags = tagSheet(
    [
      { text: F.tags.scale, pos: [CAN_X + 0.05, labelY, 0.7], pitch: Math.PI / 2, color: PARTS_COLOR },
      { text: F.tags.can, pos: [CAN_X + 0.05, labelY, 0.52], pitch: Math.PI / 2, color: 0xc2506d },
      { text: F.tags.real, pos: [-0.2, labelY, -0.3], pitch: Math.PI / 2, color: 0x2c8cb4 },
      { text: F.tags.cell, pos: [-0.55, labelY, -0.17], pitch: Math.PI / 2, color: 0x2c8cb4 },
      { text: F.tags.pack, pos: [0.46, labelY, -0.3], pitch: Math.PI / 2, color: 0x8e969f },
      { text: F.tags.laptop, pos: [1.75, labelY, -0.07], pitch: Math.PI / 2, color: 0x8e969f }
    ],
    0.062
  );
  g.add(tags);

  // 말린 띠 이름 판(통 옆 세로 이름표 3개: 양극 띠 · 분리막 · 음극 띠)
  const layerTags = tagSheet(
    [
      { text: F.tags.layerA, pos: [CAN_X - 0.48, TH + 0.015 + H_CAN - 0.1, CAN_Z + 0.2], color: 0xc2506d },
      { text: F.tags.layerB, pos: [CAN_X - 0.48, TH + 0.015 + H_CAN - 0.215, CAN_Z + 0.2], color: 0xf0e6c8 },
      { text: F.tags.layerC, pos: [CAN_X - 0.48, TH + 0.015 + H_CAN - 0.33, CAN_Z + 0.2], color: 0x8fa0b3 }
    ],
    0.062
  );
  g.add(layerTags);

  // 눈금 판: 전극 넓이(모형 눈금)
  const gaugeW = 1.2;
  const gauge = new Board(
    720,
    200,
    gaugeW,
    gaugeW * (200 / 720),
    (cg, w, h) => {
      cg.fillStyle = bright ? '#10202c' : '#0b1620';
      cg.fillRect(0, 0, w, h);
      cg.fillStyle = '#c87533';
      cg.fillRect(0, 0, 10, h);
      cg.font = `800 40px sans-serif`;
      cg.fillStyle = '#fff';
      cg.fillText(F.gauge, 30, 56);
      cg.fillStyle = '#26323e';
      cg.fillRect(30, 96, w - 60, 40);
      const k = (lenOf(S.v) - lenOf(0)) / (lenOf(1) - lenOf(0));
      cg.fillStyle = '#c87533';
      cg.fillRect(30, 96, (w - 60) * (0.08 + 0.92 * k), 40);
      cg.fillStyle = '#9fb0c0';
      cg.font = `700 28px sans-serif`;
      cg.fillText(F.gaugeSmall, 30, 176);
      cg.textAlign = 'right';
      cg.fillText(F.gaugeBig, w - 30, 176);
    }
  );
  gauge.mesh.position.set(CAN_X + 1.15, TH + 0.2, -0.78);
  gauge.mesh.rotation.x = -0.1;
  sbox(c, packMat, gaugeW + 0.06, 0.38, 0.03, OX + CAN_X + 1.15, TH + 0.2, OZ - 0.815);
  g.add(gauge.mesh);

  rebuild();

  class FirstExp implements Experience {
    private btn: HTMLButtonElement | null = null;
    private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
    enter(x: ExperienceCtx): void {
      head(x, T, 0);
      x.panel.slider({
        label: F.slider,
        min: 0,
        max: 1,
        step: 0.01,
        value: S.v,
        format: (v) => `${Math.round(v * 100)}%`,
        ends: [F.short, F.long],
        onInput: (v) => {
          S.v = v;
          rebuild();
          gauge.redraw();
          this.paint();
        }
      });
      this.meter = x.panel.meter(F.meter);
      this.btn = x.panel.button(F.unroll, () => {
        S.kt = S.kt > 0.5 ? 0 : 1;
        this.paint();
      }, true);
      tail(x, T);
      x.panel.text([F.scaleNote], 'mk-exp-note');
      this.paint();
      focusFit(x, { pos: [OX - 0.6, TH + 1.5, OZ + 4.2], target: [OX - 0.9, TH + 0.45, OZ - 0.1] });
      x.setOrbitLimits(1.6, 8);
    }
    private paint(): void {
      const k = (lenOf(S.v) - lenOf(0)) / (lenOf(1) - lenOf(0));
      this.meter?.set(0.08 + 0.92 * k, `${Math.round((0.08 + 0.92 * k) * 100)}`);
      if (this.btn) this.btn.textContent = S.kt > 0.5 ? F.roll : F.unroll;
    }
    update(): void {}
    exit(): void {
      S.kt = 0;
      this.btn = null;
      this.meter = null;
    }
  }
  const exp = new FirstExp();

  return {
    object: g,
    experience: exp,
    update(dt) {
      const prev = S.k;
      S.k = ease(S.k, S.kt, dt, 3.2);
      if (Math.abs(S.k - S.kt) < 0.002) S.k = S.kt;
      if (S.k !== prev) {
        rebuild();
      }
      lenTag.visible = S.k > 0.85;
    },
    dispose() {
      geo.dispose();
      (ribbon.material as THREE.Material).dispose();
      gauge.dispose();
    }
  };
}
