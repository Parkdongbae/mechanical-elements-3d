// parts-battery-shapes — 전지의 꼴(원통형·각형·주머니형)과 속 구조(말아 넣기/쌓기), 같은 상자에 담았을 때의 빈틈, 전지를 이어 묶기(직렬/병렬),
// 그리고 컨테이너 크기로 전지를 묶은 큰 저장 장치 모형. 숫자는 쓰지 않는다(전지 칸 수·눈금은 모형 값).
// 받침대 위에는 키운 단면 모형 셋(앞면이 잘려 속이 보인다)과 빈틈 판, 묶음 도해가 있고, 북쪽 벽 가까이에 컨테이너 모형이 선다.

import * as THREE from 'three';
import { PARTS_COLOR, boxPlinth, light, tagSheet, person, COOL, canvasTex as canvasTexSafe, type Ctx } from '../common';
import { CELL } from '../data';
import { Board, ease, focusFit, head, mat, sbox, tail, txt } from './util';
import type { Disp } from './util';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { DotSet } from './util';

export const SHAPES_POS: [number, number] = [10.0, -3.4];
export const CONTAINER_POS: [number, number] = [18.5, -11.9];
const TH = 0.85;
const MODEL_X = [-2.35, -1.45, -0.5];

const C_CATH = '#c2506d';
const C_SEP = '#f0e6c8';
const C_ANO = '#4c5663';

/** 말아 넣은 구조의 가운데를 지나는 세로 단면: 좌우로 겹을 이룬 줄무늬 */
function drawRoll(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#aeb6be';
  g.fillRect(0, 0, w, h);
  const m = w * 0.07;
  g.fillStyle = '#10141a';
  g.fillRect(m, m, w - 2 * m, h - 2 * m);
  const cx = w / 2;
  const core = w * 0.07;
  g.fillStyle = '#05070a';
  g.fillRect(cx - core, m, core * 2, h - 2 * m);
  const per = w * 0.02;
  const cols = [C_CATH, C_SEP, C_ANO, C_SEP];
  for (let d = core, i = 0; d < w / 2 - m; d += per, i++) {
    g.fillStyle = cols[i % 4]!;
    g.fillRect(cx + d, m, Math.min(per, w / 2 - m - d), h - 2 * m);
    g.fillRect(cx - d - per, m, Math.min(per, w / 2 - m - d), h - 2 * m);
  }
}
/** 쌓아 넣은 구조의 세로 단면: 위아래로 겹을 이룬 줄무늬 */
function drawStack(g: CanvasRenderingContext2D, w: number, h: number, border: string, bw: number): void {
  g.fillStyle = border;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#10141a';
  g.fillRect(bw, bw, w - 2 * bw, h - 2 * bw);
  const per = h * 0.022;
  const cols = [C_CATH, C_SEP, C_ANO, C_SEP];
  for (let y = bw + 2, i = 0; y < h - bw - per; y += per, i++) {
    g.fillStyle = cols[i % 4]!;
    g.fillRect(bw + 4, y, w - 2 * bw - 8, per);
  }
}

export interface ShapesDisp extends Disp {
  /** 컨테이너 모형 앞 시점 */
  containerView: { pos: [number, number, number]; target: [number, number, number] };
}

export function buildShapes(c: Ctx): ShapesDisp {
  const [OX, OZ] = SHAPES_POS;
  const T = CELL.batteryShapes;
  const U = CELL.shapesUi;
  const bright = c.bright;

  boxPlinth(c, OX, OZ, 3.0, 0.95, TH);
  light(c, [OX - 1.6, 6.3, OZ + 3.2], [OX - 1.2, TH, OZ], { color: COOL, intensity: 300, angle: 0.5, lens: 'cool' });
  light(c, [OX + 1.8, 6.3, OZ + 3.2], [OX + 1.6, TH, OZ], { color: COOL, intensity: 260, angle: 0.5, lens: 'cool' });
  const top = TH + 0.01;

  const shellSteel = mat(c, 'shapeSteel', () => new THREE.MeshStandardMaterial({ color: 0xb4bcc4, metalness: 0.88, roughness: 0.3 }));
  const alu = mat(c, 'shapeAlu', () => new THREE.MeshStandardMaterial({ color: 0xcfd5db, metalness: 0.9, roughness: 0.34 }));
  const film = mat(c, 'shapeFilm', () => new THREE.MeshStandardMaterial({ color: 0x9aa6b4, metalness: 0.55, roughness: 0.4 }));
  const tabMat = mat(c, 'shapeTab', () => new THREE.MeshStandardMaterial({ color: 0xd8b36a, metalness: 0.8, roughness: 0.3 }));
  const faceMat = (name: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, ratio: number): THREE.MeshStandardMaterial =>
    mat(c, name, () => {
      const W = 256;
      const H = Math.round(W / ratio);
      const t = canvasTexSafe(W, H, (g) => draw(g, W, H));
      return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.4, roughness: 0.6 });
    });

  // 1) 원통형 — 키운 반쪽 통(앞이 잘림) + 잘린 면에 말아 넣은 속
  const cylR = 0.17;
  const cylH = 0.56;
  {
    const x = OX + MODEL_X[0]!;
    const half = new THREE.Mesh(new THREE.CylinderGeometry(cylR, cylR, cylH, 36, 1, false, Math.PI / 2, Math.PI), shellSteel);
    half.position.set(x, top + cylH / 2, OZ);
    c.statics.add(half);
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(cylR * 2, cylH), faceMat('cutRoll', (g, w, h) => drawRoll(g, w, h), (cylR * 2) / cylH));
    cut.position.set(x, top + cylH / 2, OZ + 0.002);
    c.statics.add(cut);
    sbox(c, tabMat, 0.1, 0.025, 0.1, x, top + cylH + 0.0125, OZ - 0.04);
  }
  // 2) 각형 — 단단한 알루미늄 케이스 반쪽 + 쌓은 속 + 윗면의 안전 구멍(가스가 빠져나가는 구멍)
  const prW = 0.5;
  const prH = 0.6;
  const prD = 0.2;
  {
    const x = OX + MODEL_X[1]!;
    sbox(c, alu, prW, prH, prD / 2, x, top + prH / 2, OZ - prD / 4);
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(prW, prH), faceMat('cutStack', (g, w, h) => drawStack(g, w, h, '#cfd5db', w * 0.05), prW / prH));
    cut.position.set(x, top + prH / 2, OZ + 0.002);
    c.statics.add(cut);
    for (const sx of [-1, 1]) sbox(c, tabMat, 0.07, 0.035, 0.06, x + sx * 0.16, top + prH + 0.0175, OZ - 0.03);
    // 안전 구멍: 윗면 가운데의 얇은 판(약하게 만든 자리)
    sbox(c, mat(c, 'vent', () => new THREE.MeshStandardMaterial({ color: 0x7e8791, metalness: 0.8, roughness: 0.45 })), 0.12, 0.008, 0.07, x, top + prH + 0.004, OZ - 0.03);
  }
  // 3) 주머니형 — 얇고 부드러운 겉포장 + 쌓은 속 + 끝에 나온 탭
  const poW = 0.52;
  const poH = 0.62;
  const poD = 0.14;
  {
    const x = OX + MODEL_X[2]!;
    sbox(c, film, poW, poH, poD / 2, x, top + poH / 2, OZ - poD / 4);
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(poW, poH), faceMat('cutPouch', (g, w, h) => drawStack(g, w, h, '#9aa6b4', w * 0.04), poW / poH));
    cut.position.set(x, top + poH / 2, OZ + 0.002);
    c.statics.add(cut);
    for (const sx of [-1, 1]) sbox(c, tabMat, 0.07, 0.07, 0.01, x + sx * 0.14, top + poH + 0.035, OZ - 0.03);
  }

  // 이름표(받침 앞쪽에 눕힘)
  const g = new THREE.Group();
  const flat = Math.PI / 2;
  const ly = TH + 0.012;
  g.add(
    tagSheet(
      [
        { text: U.names[0]!, pos: [MODEL_X[0]!, ly, 0.3], pitch: flat, color: 0xc2506d },
        { text: U.names[1]!, pos: [MODEL_X[1]!, ly, 0.45], pitch: flat, color: 0x8e969f },
        { text: U.names[2]!, pos: [MODEL_X[2]!, ly, 0.3], pitch: flat, color: 0x9aa6b4 },
        { text: U.how[0]!, pos: [MODEL_X[0]!, ly, 0.58], pitch: flat, color: 0xc2506d },
        { text: U.how[1]!, pos: [MODEL_X[1]!, ly, 0.73], pitch: flat, color: 0x8e969f },
        { text: U.how[2]!, pos: [MODEL_X[2]!, ly, 0.58], pitch: flat, color: 0x9aa6b4 },
        { text: U.vent, pos: [MODEL_X[1]!, TH + 0.74, -0.03], color: 0xd8b36a },
        { text: U.scale, pos: [-0.5, ly, 0.86], pitch: flat, color: PARTS_COLOR }
      ],
      0.056
    )
  );

  // 꼴 고르기 표시(발광 바닥 고리 셋: 고른 것만 밝게)
  const ringMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  const ringXs = MODEL_X;
  const rings = ringXs.map((x, i) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.33, 40), ringMats[i]!);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, top + 0.004, 0);
    g.add(m);
    return m;
  });
  void rings;

  // ── 빈틈 판: 같은 상자에 둥근 통 / 네모난 통을 담은 단면(위에서 본 모습) ──
  const pack = { mode: 0 };
  const PB_W = 1.0;
  const PB_H = 0.66;
  const drawPack = (cg: CanvasRenderingContext2D, w: number, h: number): void => {
    cg.fillStyle = bright ? '#10202c' : '#0b1620';
    cg.fillRect(0, 0, w, h);
    const bx = 30;
    const by = 90;
    const bw = w - 60;
    const bh = h - 120;
    cg.fillStyle = '#ffb347'; // 빈틈 색
    cg.fillRect(bx, by, bw, bh);
    if (pack.mode === 0) {
      const cols = 6;
      const rows = 4;
      const d = Math.min(bw / cols, bh / rows);
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          cg.fillStyle = '#b4bcc4';
          cg.beginPath();
          cg.arc(bx + (q + 0.5) * d, by + (r + 0.5) * d, d * 0.46, 0, Math.PI * 2);
          cg.fill();
          cg.strokeStyle = '#4c5663';
          cg.lineWidth = 3;
          cg.stroke();
          cg.fillStyle = '#c2506d';
          cg.beginPath();
          cg.arc(bx + (q + 0.5) * d, by + (r + 0.5) * d, d * 0.3, 0, Math.PI * 2);
          cg.fill();
        }
    } else {
      const cols = 6;
      const cw = bw / cols;
      for (let q = 0; q < cols; q++) {
        cg.fillStyle = '#cfd5db';
        cg.fillRect(bx + q * cw + 3, by + 3, cw - 6, bh - 6);
        cg.fillStyle = '#4c5663';
        for (let i = 0; i < 9; i++) {
          cg.fillStyle = i % 2 ? '#c2506d' : '#4c5663';
          cg.fillRect(bx + q * cw + 12, by + 12 + (i * (bh - 24)) / 9, cw - 24, (bh - 24) / 9 - 3);
        }
      }
    }
    cg.strokeStyle = '#ffffff';
    cg.lineWidth = 6;
    cg.strokeRect(bx, by, bw, bh);
    txt(cg, pack.mode === 0 ? U.pack[0]! : U.pack[1]!, bx, 62, 44, '#ffffff');
    cg.fillStyle = '#ffb347';
    cg.fillRect(w - 330, 28, 26, 26);
    txt(cg, U.gap, w - 296, 52, 32, '#ffd9a0');
  };
  const packBoard = new Board(960, 640, PB_W, PB_H, drawPack);
  packBoard.mesh.rotation.x = -Math.PI / 2 + 0.0;
  packBoard.mesh.position.set(0.55, TH + 0.015, 0.1);
  g.add(packBoard.mesh);
  // 빈틈 정도(모형 눈금): 둥근 통이 더 크다
  const gapAmount = (): number => (pack.mode === 0 ? 0.62 : 0.14);

  // ── 묶음: 전지 칸 수(모형 값) · 직렬 / 병렬 ──
  const bundle = { serial: true, n: 4 };
  const BX = 2.15;
  const bundleBoard = new Board(560, 640, 0.9, 1.03, (cg, w, h) => {
    cg.fillStyle = bright ? '#10202c' : '#0b1620';
    cg.fillRect(0, 0, w, h);
    const n = bundle.n;
    txt(cg, bundle.serial ? U.bundle[0]! : U.bundle[1]!, 24, 54, 42, '#ffffff');
    const cw = 150;
    const ch = 54;
    const draw1 = (x: number, y: number, flip = false): void => {
      cg.fillStyle = '#b4bcc4';
      cg.fillRect(x, y, cw, ch);
      cg.fillStyle = '#c2506d';
      cg.fillRect(flip ? x : x + cw - 38, y, 38, ch);
      cg.fillStyle = '#4c5663';
      cg.fillRect(flip ? x + cw - 38 : x, y, 38, ch);
      cg.fillStyle = '#fff';
      cg.font = '800 34px sans-serif';
      cg.textAlign = 'center';
      cg.fillText('+', flip ? x + 19 : x + cw - 19, y + 38);
      cg.fillText('−', flip ? x + cw - 19 : x + 19, y + 38);
      cg.textAlign = 'left';
    };
    cg.strokeStyle = '#ffb36a';
    cg.lineWidth = 7;
    cg.lineCap = 'round';
    cg.lineJoin = 'round';
    if (bundle.serial) {
      // 한 줄로: 한 전지의 +가 다음 전지의 −와만 이어진다. 전지를 번갈아 뒤집어 놓아(지그재그) 짧은 도선 하나로 잇는다.
      const gy = 18;
      const y0 = 92;
      const xl = w / 2 - cw / 2;
      const xr = w / 2 + cw / 2;
      for (let i = 0; i < n; i++) {
        const y = y0 + i * (ch + gy);
        const flip = i % 2 === 1; // 뒤집은 전지는 +가 왼쪽
        draw1(xl, y, flip);
        if (i < n - 1) {
          // 이 전지의 + 쪽(안 뒤집으면 오른쪽, 뒤집으면 왼쪽) → 바로 아래 전지의 − 쪽(같은 편)
          const sx = flip ? xl : xr;
          const out = flip ? -26 : 26;
          cg.beginPath();
          cg.moveTo(sx, y + ch / 2);
          cg.lineTo(sx + out, y + ch / 2);
          cg.lineTo(sx + out, y + ch + gy + ch / 2);
          cg.lineTo(sx, y + ch + gy + ch / 2);
          cg.stroke();
        }
      }
      // 묶음의 양 끝(첫 전지의 −, 마지막 전지의 +)에서 바깥으로 나가는 도선
      const yFirst = y0 + ch / 2;
      const yLast = y0 + (n - 1) * (ch + gy) + ch / 2;
      const lastFlip = (n - 1) % 2 === 1;
      cg.beginPath();
      cg.moveTo(xl, yFirst);
      cg.lineTo(xl - 60, yFirst);
      cg.stroke();
      cg.beginPath();
      cg.moveTo(lastFlip ? xl : xr, yLast);
      cg.lineTo(lastFlip ? xl - 60 : xr + 60, yLast);
      cg.stroke();
    } else {
      // 나란히: 모든 +끼리, 모든 −끼리 한 줄로
      const gy = 18;
      const y0 = 92;
      const yEnd = y0 + (n - 1) * (ch + gy) + ch / 2;
      for (let i = 0; i < n; i++) {
        const y = y0 + i * (ch + gy);
        draw1(w / 2 - cw / 2, y);
        cg.beginPath();
        cg.moveTo(w / 2 + cw / 2, y + ch / 2);
        cg.lineTo(w / 2 + cw / 2 + 40, y + ch / 2);
        cg.stroke();
        cg.beginPath();
        cg.moveTo(w / 2 - cw / 2, y + ch / 2);
        cg.lineTo(w / 2 - cw / 2 - 40, y + ch / 2);
        cg.stroke();
      }
      cg.beginPath();
      cg.moveTo(w / 2 + cw / 2 + 40, y0 + ch / 2);
      cg.lineTo(w / 2 + cw / 2 + 40, yEnd);
      cg.stroke();
      cg.beginPath();
      cg.moveTo(w / 2 - cw / 2 - 40, y0 + ch / 2);
      cg.lineTo(w / 2 - cw / 2 - 40, yEnd);
      cg.stroke();
    }
  });
  bundleBoard.mesh.position.set(BX, TH + 0.62, -0.5);
  bundleBoard.mesh.rotation.x = -0.12;
  g.add(bundleBoard.mesh);
  sbox(c, mat(c, 'bundleStand', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.3, roughness: 0.6 })), 0.94, 1.08, 0.03, OX + BX, TH + 0.6, OZ - 0.535);
  // 눈금 판(전압·담는 양: 모형 값)
  const meterBoard = new Board(560, 260, 0.9, 0.417, (cg, w, h) => {
    cg.fillStyle = bright ? '#10202c' : '#0b1620';
    cg.fillRect(0, 0, w, h);
    const n = bundle.n;
    const volt = bundle.serial ? n : 1;
    const cap = bundle.serial ? 1 : n;
    const bar = (y: number, label: string, v: number, col: string): void => {
      txt(cg, label, 24, y, 30, '#ffffff');
      cg.fillStyle = '#26323e';
      cg.fillRect(24, y + 14, w - 48, 34);
      cg.fillStyle = col;
      cg.fillRect(24, y + 14, ((w - 48) * v) / 6, 34);
      cg.strokeStyle = 'rgba(255,255,255,0.35)';
      cg.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        cg.beginPath();
        cg.moveTo(24 + ((w - 48) * i) / 6, y + 14);
        cg.lineTo(24 + ((w - 48) * i) / 6, y + 48);
        cg.stroke();
      }
    };
    bar(60, U.volt, volt, '#ffd45c');
    bar(158, U.cap, cap, '#4ad0ff');
    txt(cg, U.modelValue, w - 24, 250, 24, '#9fb0c0', 'right', 700);
  });
  meterBoard.mesh.position.set(BX, TH + 0.2, 0.35);
  meterBoard.mesh.rotation.x = -0.5;
  g.add(meterBoard.mesh);
  sbox(c, mat(c, 'meterStand', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.3, roughness: 0.6 })), 0.94, 0.04, 0.4, OX + BX, TH + 0.02, OZ + 0.36);
  // 전지 칸(3D, 한 줄에 최대 여섯 개 — 세운 통)
  const cells3d = new DotSet(6, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0x2c5f78, metalness: 0.3, roughness: 0.45 }));
  g.add(cells3d.mesh);
  const caps3d = new DotSet(6, new THREE.CylinderGeometry(0.014, 0.014, 0.014, 8), new THREE.MeshStandardMaterial({ color: 0xc8cdd3, metalness: 0.9, roughness: 0.3 }));
  g.add(caps3d.mesh);
  const paintBundle = (): void => {
    for (let i = 0; i < 6; i++) {
      const on = i < bundle.n;
      const x = BX - 0.37 + i * 0.148;
      cells3d.set(i, x, TH + 0.08 + 0.01, 0.55, on ? 1 : 0);
      caps3d.set(i, x, TH + 0.16 + 0.017, 0.55, on ? 1 : 0);
    }
    cells3d.commit();
    caps3d.commit();
    bundleBoard.redraw();
    meterBoard.redraw();
  };
  paintBundle();

  // ── 컨테이너 크기 저장 장치 모형(북쪽 벽 가까이): 긴 쪽이 남쪽을 보고 열려 있어 전지 묶음 칸이 보인다 ──
  const [KX, KZ] = CONTAINER_POS;
  const KL = 5.8;
  const KD = 2.44;
  const KH = 2.6;
  const KBASE = 0.18;
  {
    const shellMat = mat(c, 'kShell', () => {
      const t = canvasTexSafe(256, 256, (g2) => {
        g2.fillStyle = '#d9dee3';
        g2.fillRect(0, 0, 256, 256);
        for (let x = 0; x < 256; x += 16) {
          g2.fillStyle = '#c3cad1';
          g2.fillRect(x, 0, 8, 256);
          g2.fillStyle = '#eef1f4';
          g2.fillRect(x + 8, 0, 3, 256);
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(KL * 1.1, 1);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.4 });
    });
    const frameMat = mat(c, 'kFrame', () => new THREE.MeshStandardMaterial({ color: 0x59636e, metalness: 0.7, roughness: 0.4 }));
    const rackMat = mat(c, 'kRack', () => new THREE.MeshStandardMaterial({ color: 0x2b323b, metalness: 0.5, roughness: 0.5 }));
    const modMat = mat(c, 'kModule', () => {
      const t = canvasTexSafe(256, 128, (g2) => {
        g2.fillStyle = '#313a45';
        g2.fillRect(0, 0, 256, 128);
        g2.fillStyle = '#1b2028';
        g2.fillRect(8, 8, 240, 112);
        g2.fillStyle = '#4b5663';
        for (let i = 0; i < 6; i++) g2.fillRect(18 + i * 38, 22, 28, 84);
        g2.fillStyle = '#38d982';
        g2.fillRect(220, 14, 18, 8);
      });
      return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.5 });
    });
    const lampMat = mat(c, 'kLamp', () => new THREE.MeshStandardMaterial({ color: 0x103018, emissive: 0x38d982, emissiveIntensity: bright ? 1.8 : 2.8 }));
    // 바닥(받침 틀) · 지붕 · 뒤 벽 · 양 끝 벽(앞 긴 쪽은 터 놓음)
    sbox(c, frameMat, KL, KBASE, KD, KX, KBASE / 2, KZ);
    sbox(c, shellMat, KL, 0.06, KD, KX, KBASE + KH + 0.03, KZ);
    sbox(c, shellMat, KL, KH, 0.06, KX, KBASE + KH / 2, KZ - KD / 2 + 0.03);
    for (const sx of [-1, 1]) sbox(c, shellMat, 0.06, KH, KD, KX + sx * (KL / 2 - 0.03), KBASE + KH / 2, KZ);
    // 앞 모서리 기둥
    for (const sx of [-1, 1]) sbox(c, frameMat, 0.12, KH, 0.12, KX + sx * (KL / 2 - 0.06), KBASE + KH / 2, KZ + KD / 2 - 0.06);
    sbox(c, frameMat, KL, 0.1, 0.12, KX, KBASE + KH - 0.05, KZ + KD / 2 - 0.06);
    // 안쪽: 전지 묶음 칸이 줄지어 선 선반 — 위·가운데·아래 세 단 × 열 여덟
    const COLS = 8;
    const TIERS = 4;
    const cellW = (KL - 0.5) / COLS;
    const tierH = (KH - 0.35) / TIERS;
    for (let t = 0; t <= TIERS; t++) sbox(c, rackMat, KL - 0.3, 0.05, 0.9, KX, KBASE + 0.12 + t * tierH, KZ - 0.1);
    for (let q = 0; q <= COLS; q++) sbox(c, rackMat, 0.05, KH - 0.3, 0.9, KX - (KL - 0.5) / 2 + q * cellW, KBASE + KH / 2, KZ - 0.1);
    for (let t = 0; t < TIERS; t++)
      for (let q = 0; q < COLS; q++) {
        const mx = KX - (KL - 0.5) / 2 + (q + 0.5) * cellW;
        const my = KBASE + 0.12 + (t + 0.5) * tierH + 0.025;
        const m = sbox(c, modMat, cellW - 0.12, tierH - 0.14, 0.7, mx, my, KZ - 0.05);
        void m;
      }
    for (let q = 0; q < COLS; q++) sbox(c, lampMat, 0.18, 0.025, 0.02, KX - (KL - 0.5) / 2 + (q + 0.5) * cellW, KBASE + KH + 0.0, KZ + KD / 2 - 0.1);
    // 지붕 위 냉각 장치
    for (const sx of [-1.6, 0, 1.6]) sbox(c, frameMat, 0.8, 0.22, 0.9, KX + sx, KBASE + KH + 0.06 + 0.11, KZ - 0.2);
    // 사람 크기 견주기
    const pm = person(c.M.mannequin, 1.7);
    pm.position.set(KX + KL / 2 + 0.55, 0, KZ + KD / 2 - 0.2);
    pm.updateMatrixWorld(true);
    pm.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) c.statics.add(new THREE.Mesh(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material));
    });
    c.kit.collider.addBox(KX, KZ, KL / 2 + 0.2, KD / 2 + 0.2);
    light(c, [KX - 1.4, 6.3, KZ + 3.4], [KX - 1.0, 1.2, KZ], { color: COOL, intensity: 320, angle: 0.5, lens: 'cool' });
    light(c, [KX + 1.6, 6.3, KZ + 3.4], [KX + 1.4, 1.2, KZ], { color: COOL, intensity: 260, angle: 0.5, lens: 'cool' });
  }
  const kTags = tagSheet(
    [
      { text: U.container[0]!, pos: [KX - SHAPES_POS[0], 3.2, KZ - SHAPES_POS[1] + KD / 2 + 0.2], color: PARTS_COLOR },
      { text: U.container[1]!, pos: [KX - SHAPES_POS[0], 0.0 + 0.1, KZ - SHAPES_POS[1] + KD / 2 + 0.55], pitch: Math.PI / 2, color: 0x8a93a0 },
      { text: U.container[2]!, pos: [KX - SHAPES_POS[0] + KL / 2 + 0.55, 1.95, KZ - SHAPES_POS[1] + KD / 2 - 0.2], color: 0x8a93a0 }
    ],
    0.1
  );
  g.add(kTags);

  // ── 조작 ──
  const S = { shape: -1, ringK: [0, 0, 0] };
  class ShapesExp implements Experience {
    private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
    private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
    private view = { pos: [OX - 0.3, TH + 1.7, OZ + 3.7] as [number, number, number], target: [OX - 0.2, TH + 0.2, OZ - 0.1] as [number, number, number] };
    enter(x: ExperienceCtx): void {
      head(x, T, 1);
      x.panel.text([U.pickShape], 'mk-exp-note');
      x.panel.choices(U.shapeButtons as unknown as string[], (i) => this.pick(i), -1);
      this.card = x.panel.card();
      this.card.set(U.cardNone[0]!, U.cardNone[1]!, U.cardNone[2]!);
      x.panel.text([U.packTitle], 'mk-exp-note');
      x.panel.choices(U.packButtons as unknown as string[], (i) => {
        pack.mode = i;
        packBoard.redraw();
        this.paintMeter();
      }, 0);
      this.meter = x.panel.meter(U.gapMeter);
      x.panel.text([U.bundleTitle], 'mk-exp-note');
      x.panel.choices(U.bundleButtons as unknown as string[], (i) => {
        bundle.serial = i === 0;
        paintBundle();
      }, bundle.serial ? 0 : 1);
      x.panel.slider({ label: U.count, min: 2, max: 6, step: 1, value: bundle.n, format: (v) => `${v}`, onInput: (v) => { bundle.n = v; paintBundle(); } });
      x.panel.text([U.bundleNote], 'mk-exp-note');
      x.panel.button(U.toContainer, () => x.focus(fitViewLocal(containerView), 1.2), true);
      x.panel.button(U.toTable, () => x.focus(fitViewLocal(this.view), 1.2));
      tail(x, T);
      this.paintMeter();
      focusFit(x, this.view);
      x.setOrbitLimits(1.8, 14);
    }
    private paintMeter(): void {
      const k = gapAmount();
      this.meter?.set(k, k > 0.4 ? U.gapMore : U.gapLess);
    }
    private pick(i: number): void {
      S.shape = i;
      this.card?.set(U.names[i]!, U.shapeTitle[i]!, U.shapeNote[i]!);
    }
    update(): void {}
    exit(): void {
      S.shape = -1;
      pack.mode = 0;
      packBoard.redraw();
      this.card = this.meter = null;
    }
  }
  const containerView = { pos: [KX + 0.6, 2.0, KZ + 5.4] as [number, number, number], target: [KX - 0.3, 1.3, KZ] as [number, number, number] };
  const fitViewLocal = (v: { pos: [number, number, number]; target: [number, number, number] }): { pos: [number, number, number]; target: [number, number, number] } => v;

  const exp = new ShapesExp();
  return {
    object: g,
    experience: exp,
    containerView,
    update(dt) {
      for (let i = 0; i < 3; i++) {
        S.ringK[i] = ease(S.ringK[i]!, S.shape === i ? 1 : 0, dt, 8);
        ringMats[i]!.opacity = S.ringK[i]! * 0.9;
      }
    },
    dispose() {
      packBoard.dispose();
      bundleBoard.dispose();
      meterBoard.dispose();
      cells3d.dispose();
      caps3d.dispose();
      ringMats.forEach((m) => m.dispose());
    }
  };
}
