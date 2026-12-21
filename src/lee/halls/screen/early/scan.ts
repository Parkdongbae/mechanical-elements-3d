// screen-scan ★ 「주사선 체험」: 커다란 투명 형광판(2.4 × 1.8 m)과 그 뒤 3 m 에 전자총·가로/세로 자석(코일)을 둔 모형.
// 빔은 코일 자리에서 꺾여 판의 한 점에 닿는다. 두 가지 방식:
//  · 직접 그리기: 가로 자석 슬라이더로 줄을 한 줄 긋고, 줄 끝에서 빔을 끄고 되돌린 뒤 세로 자석을 한 칸 더 세게 해 다음 줄로.
//    틀리면 까닭을 보여 준다(같은 줄 덧그림 · 되돌아오는 선 · 건너뛴 줄). 쉬움 = 줄 수 적음 + 도움 표시(목표 그림·빔 세기 자동), 보통 = 줄 수 많음.
//  · 자동으로 훑기: 한 장을 그리는 시간을 바꿔 점 하나가 보이다가 그림으로 보이는 순간을 본다(눈의 잔상 모형).
// 줄 수·시간은 체험용 설정이다(실제 값 아님).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { glowSprite } from '../../../../musk/kit/fx';
import { type Ctx, type TagItem, boxPlinth, clamp01, light, lerp } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, tail } from './ui';

const SX = -8.8;
const SZ = -9.2;
const SY = 1.75;
const SW = 2.4;
const SH = 1.8;
const GZ = -12.2; // 전자총 끝
const DZ = -11.2; // 빔이 꺾이는 자리(코일)
const PLAT = { x: SX, z: -10.7, hw: 2.0, hd: 2.35, h: 0.12 };
export const SCAN_STATION: [number, number] = [SX, -6.9];

const PATTERNS = {
  easy: ['.oo..oo.', 'oXXooXXo', 'oXXXXXXo', '.oXXXXo.', '..oXXo..', '...oo...'],
  normal: ['...oooooo...', '..oXXXXXXo..', '.oXXXXXXXXo.', 'oXXX.XX.XXXo', 'oXXXXXXXXXXo', 'oXX.XXXX.XXo', '.oXX....XXo.', '..oXXXXXXo..', '...oooooo...']
};
const LEVEL_B = [0.14, 0.52, 1];

interface Grid {
  nx: number;
  ny: number;
  tgt: number[];
}
function grid(kind: 'easy' | 'normal'): Grid {
  const rows = PATTERNS[kind];
  const ny = rows.length;
  const nx = rows[0]!.length;
  const tgt: number[] = [];
  for (const r of rows) for (const ch of r) tgt.push(ch === 'X' ? 2 : ch === 'o' ? 1 : 0);
  return { nx, ny, tgt };
}

type Streak = { x0: number; y0: number; x1: number; y1: number };

export function buildScan(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.scan;
  boxPlinth(c, PLAT.x, PLAT.z, PLAT.hw, PLAT.hd, PLAT.h, true);
  const PY = PLAT.h;

  // ───────── 고정 부분: 판틀·다리·전자총·자석·관 모양 선 ─────────
  const fr = c.M.frame;
  const bars: [number, number, number, number, number][] = [
    [SW + 0.2, 0.1, 0.1, 0, SH / 2 + 0.05],
    [SW + 0.2, 0.1, 0.1, 0, -SH / 2 - 0.05],
    [0.1, SH + 0.2, 0.1, SW / 2 + 0.05, 0],
    [0.1, SH + 0.2, 0.1, -SW / 2 - 0.05, 0]
  ];
  for (const [w, h, d, ox, oy] of bars) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fr);
    b.position.set(SX + ox, SY + oy, SZ);
    c.statics.add(b);
  }
  const rim = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.22, 0.03, 0.12), c.M.glow);
  rim.position.set(SX, SY + SH / 2 + 0.115, SZ);
  c.statics.add(rim);
  for (const dx of [-SW / 2, SW / 2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, SY - SH / 2 - PY - 0.05, 0.1), fr);
    leg.position.set(SX + dx, PY + (SY - SH / 2 - PY - 0.05) / 2, SZ);
    c.statics.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.9), fr);
    foot.position.set(SX + dx, PY + 0.025, SZ - 0.3);
    c.statics.add(foot);
  }
  // 전자총(받침 위 작은 몸통 + 목)
  const gun = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, SY - PY - 0.2, 0.3), fr);
  post.position.set(SX, PY + (SY - PY - 0.2) / 2, GZ - 0.35);
  gun.add(post);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 20), c.M.caseGrey);
  body.rotation.x = Math.PI / 2;
  body.position.set(SX, SY, GZ - 0.35);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.11, 0.18, 20), c.M.caseSilver);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(SX, SY, GZ + 0.09);
  const hotTip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), c.P.get('sc:cathode', () => new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff7a2a, emissiveIntensity: 2.2 })));
  hotTip.rotation.x = Math.PI / 2;
  hotTip.position.set(SX, SY, GZ + 0.19);
  gun.add(body, nose, hotTip);
  c.statics.add(gun);
  // 관 모양 선: 목 끝 정사각 → 판 네 모서리(보이지 않는 유리관의 윤곽)
  const nk = 0.17;
  const pts: number[] = [];
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = corners[i]!;
    const [bx, by] = corners[(i + 1) % 4]!;
    pts.push(SX + ax * nk, SY + ay * nk, DZ + 0.55, SX + ax * (SW / 2), SY + ay * (SH / 2), SZ - 0.01);
    pts.push(SX + ax * nk, SY + ay * nk, DZ + 0.55, SX + bx * nk, SY + by * nk, DZ + 0.55);
    pts.push(SX + ax * nk, SY + ay * nk, GZ + 0.2, SX + ax * nk, SY + ay * nk, DZ + 0.55);
    pts.push(SX + ax * nk, SY + ay * nk, GZ + 0.2, SX + bx * nk, SY + by * nk, GZ + 0.2);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: c.bright ? 0x5f86c9 : 0x8fb4ff, transparent: true, opacity: 0.8 }));
  c.kit.root.add(lines);
  // 자석(코일): 가로 한 쌍(좌우)·세로 한 쌍(위아래). 세기에 따라 달아오른다(재질 둘)
  const coilH = new THREE.MeshStandardMaterial({ color: 0xc27a3a, metalness: 0.8, roughness: 0.4, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const coilV = new THREE.MeshStandardMaterial({ color: 0xc27a3a, metalness: 0.8, roughness: 0.4, emissive: 0x2a9bff, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.42), coilH);
    h.position.set(SX + s * 0.24, SY, DZ + 0.1);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.42), coilV);
    v.position.set(SX, SY + s * 0.24, DZ + 0.1);
    c.kit.root.add(h, v);
  }
  // 목 유리(투명 원통)
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, DZ + 0.55 - (GZ + 0.2), 20, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x9fc4e8, transparent: true, opacity: 0.2, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false })
  );
  neck.rotation.x = Math.PI / 2;
  neck.position.set(SX, SY, (GZ + 0.2 + DZ + 0.55) / 2);
  c.kit.root.add(neck);
  light(c, [SX + 1.0, 5.9, SZ + 3.5], [SX, 1.4, SZ - 0.3], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xffe9cf });
  light(c, [SX - 0.6, 5.9, GZ + 3.0], [SX, 1.2, GZ + 1.0], { intensity: 120, angle: 0.5, lens: 'warm', color: 0xffe2bd });
  tags.push(
    { text: T.tagGun, pos: [SX - 0.75, SY + 0.35, GZ - 0.1] },
    { text: T.tagCoilH, pos: [SX + 1.0, SY + 0.12, DZ + 0.1], color: 0xff9a4a },
    { text: T.tagCoilV, pos: [SX - 1.0, SY + 0.12, DZ + 0.1], color: 0x4aa8ff },
    { text: T.tagBeam, pos: [SX + 0.55, SY - 0.28, (GZ + SZ) / 2 - 0.4], color: 0xffe36a },
    { text: T.tagScreen, pos: [SX, SY - SH / 2 - 0.28, SZ + 0.08], color: 0x7dffb0 },
    { text: T.tagScale, pos: [SX + 0.9, PY + 0.02, PLAT.z + PLAT.hd - 0.25], pitch: 0.55, color: 0x8a9aa0 },
    { text: T.tagModel, pos: [SX - 0.9, PY + 0.02, PLAT.z + PLAT.hd - 0.25], pitch: 0.55, color: 0x8a9aa0 }
  );

  // ───────── 움직이는 부분: 형광판 그림 · 빔 · 점 ─────────
  const CW = 512;
  const CH = 384;
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const g2 = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  plate.position.set(SX, SY, SZ);
  plate.renderOrder = 7;
  c.kit.root.add(plate);
  const beamMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0xff9a1a : 0xfff0a8, transparent: true, opacity: 0.9, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false });
  const bGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 8, 1, true);
  const beamA = new THREE.Mesh(bGeo, beamMat);
  const beamB = new THREE.Mesh(bGeo, beamMat);
  beamA.renderOrder = beamB.renderOrder = 6;
  c.kit.root.add(beamA, beamB);
  const spot = glowSprite(0xdfffe8, 0.32, 0.95);
  spot.renderOrder = 8;
  c.kit.root.add(spot);
  // 빔이 꺼진 동안 점 자리를 알려 주는 빈 고리
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.renderOrder = 8;
  c.kit.root.add(ring);
  const place = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = b.clone().sub(a);
    const len = Math.max(1e-4, d.length());
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const pGun = new THREE.Vector3(SX, SY, GZ + 0.2);
  const pD = new THREE.Vector3(SX, SY, DZ);

  // ───────── 상태 ─────────
  type Mode = 'manual' | 'auto';
  let mode: Mode = 'auto';
  let kind: 'easy' | 'normal' = 'easy';
  let G = grid(kind);
  let painted = new Float32Array(G.nx * G.ny).fill(-1);
  let hx = 0;
  let line = 0;
  let beamOn = true;
  let inten = 2;
  let streaks: Streak[] = [];
  let overlapN = 0;
  let retraceN = 0;
  let blankLines: number[] = [];
  let done = false;
  let flawed = false;
  let lastErrT = -9;
  // 자동
  let F = 8; // 한 장 그리는 시간(초)
  let apos = 0;
  let ages = new Float32Array(G.nx * G.ny).fill(99);
  const TAU = 0.45;
  let dirty = true;
  let tt = 0;
  let inExp = false;

  // 패널 칸 연결
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let meterLines: { set(k: number, text?: string): void } | null = null;
  let meterDots: { set(k: number, text?: string): void } | null = null;
  let sH: { set(v: number): void } | null = null;
  let sV: { set(v: number): void } | null = null;
  let sI: { set(v: number): void } | null = null;
  let beamBtn: HTMLButtonElement | null = null;
  let targetCv: HTMLCanvasElement | null = null;
  const demo = new Demo();
  let renderPanel: (() => void) | null = null;

  const cellsDone = (r: number): number => {
    let n = 0;
    for (let i = 0; i < G.nx; i++) if (painted[r * G.nx + i]! >= 0) n++;
    return n;
  };
  const linesDone = (): number => {
    let n = 0;
    for (let r = 0; r < G.ny; r++) if (cellsDone(r) === G.nx) n++;
    return n;
  };
  const resetManual = (): void => {
    painted = new Float32Array(G.nx * G.ny).fill(-1);
    hx = 0;
    line = 0;
    beamOn = true;
    streaks = [];
    overlapN = retraceN = 0;
    blankLines = [];
    done = false;
    flawed = false;
    dirty = true;
  };
  const resetAuto = (): void => {
    ages = new Float32Array(G.nx * G.ny).fill(99);
    apos = 0;
    dirty = true;
  };
  const setKind = (k: 'easy' | 'normal'): void => {
    kind = k;
    G = grid(k);
    resetManual();
    resetAuto();
  };

  const showStatus = (): void => {
    if (!card || mode !== 'manual' || done) return;
    const n = cellsDone(line);
    if (n === G.nx && hx >= G.nx - 0.5) card.set('→', T.nextLine[0]!, T.nextLine[1]);
    else if (n > 0) card.set('●', T.drawing[0]!, T.drawing[1]);
    else card.set('○', T.ready[0]!, T.ready[1]);
  };
  const showMeters = (): void => {
    const ld = linesDone();
    meterLines?.set(ld / G.ny, T.lineWord(ld, G.ny));
    meterDots?.set(cellsDone(line) / G.nx, `${cellsDone(line)} / ${G.nx}`);
  };
  const err = (key: 'errOverlap' | 'errRetrace' | 'errSkip' | 'errBlankDone'): void => {
    lastErrT = tt;
    card?.set('!', T[key][0]!, T[key][1]);
  };

  const finish = (): void => {
    blankLines = [];
    for (let r = 0; r < G.ny; r++) if (cellsDone(r) < G.nx) blankLines.push(r);
    done = true;
    dirty = true;
    if (blankLines.length) {
      flawed = true;
      err('errSkip');
    } else if (overlapN || retraceN) {
      flawed = true;
      card?.set('!', T.flawed[0]!, `${overlapN ? T.errOverlap[1] : T.errRetrace[1]} ${T.flawed[1]}`);
    } else card?.set('✔', T.successTitle, T.success);
    showMeters();
  };

  const crossing = (i: number): void => {
    if (!beamOn || done) return;
    const idx = line * G.nx + i;
    if (kind === 'easy' || demo.running) {
      inten = G.tgt[idx]!;
      sI?.set(inten);
    }
    if (painted[idx]! >= 0) {
      painted[idx] = Math.min(1, painted[idx]! + 0.32);
      overlapN++;
      flawed = true;
      if (tt - lastErrT > 0.8) err('errOverlap');
    } else painted[idx] = LEVEL_B[inten]!;
    dirty = true;
  };
  const moveH = (nh: number): void => {
    const prev = hx;
    hx = Math.max(0, Math.min(G.nx, nh));
    if (mode !== 'manual' || done) {
      dirty = true;
      return;
    }
    if (hx > prev) {
      for (let i = Math.max(0, Math.ceil(prev - 0.5)); i < G.nx && i + 0.5 <= hx; i++) if (i + 0.5 > prev) crossing(i);
    } else if (hx < prev - 0.4 && beamOn) {
      streaks.push({ x0: prev, y0: line + 0.5, x1: hx, y1: Math.min(G.ny, line + 1.4) });
      retraceN++;
      flawed = true;
      if (tt - lastErrT > 0.8) err('errRetrace');
    }
    dirty = true;
    if (line === G.ny - 1 && cellsDone(line) === G.nx && !done) finish();
    else if (tt - lastErrT > 2.4) showStatus();
    showMeters();
  };
  const moveV = (nl: number): void => {
    line = Math.max(0, Math.min(G.ny - 1, Math.round(nl)));
    dirty = true;
    if (!done && tt - lastErrT > 2.4) showStatus();
    showMeters();
  };

  // ───────── 그림 그리기(2D) ─────────
  const draw = (): void => {
    const cw = CW / G.nx;
    const ch = CH / G.ny;
    g2.clearRect(0, 0, CW, CH);
    g2.fillStyle = c.bright ? 'rgba(14,24,22,0.5)' : 'rgba(8,14,12,0.46)';
    g2.fillRect(0, 0, CW, CH);
    const help = mode === 'manual' && kind === 'easy';
    if (help) {
      // 도움 표시: 목표 그림(옅게)과 지금 줄 띠
      for (let r = 0; r < G.ny; r++) {
        for (let i = 0; i < G.nx; i++) {
          const t = G.tgt[r * G.nx + i]!;
          if (t > 0) {
            g2.fillStyle = `rgba(190,230,255,${0.07 + 0.05 * t})`;
            g2.fillRect(i * cw + 3, r * ch + 3, cw - 6, ch - 6);
          }
        }
      }
      g2.fillStyle = 'rgba(79,181,255,0.18)';
      g2.fillRect(0, line * ch, CW, ch);
    }
    // 격자(가는 선)
    g2.strokeStyle = 'rgba(160,200,255,0.1)';
    g2.lineWidth = 1;
    g2.beginPath();
    for (let i = 1; i < G.nx; i++) {
      g2.moveTo(i * cw, 0);
      g2.lineTo(i * cw, CH);
    }
    for (let r = 1; r < G.ny; r++) {
      g2.moveTo(0, r * ch);
      g2.lineTo(CW, r * ch);
    }
    g2.stroke();
    const cell = (r: number, i: number, b: number): void => {
      if (b <= 0.01) return;
      const v = Math.round(60 + 195 * b);
      g2.fillStyle = `rgba(${Math.round(v * 0.9)},${v},${Math.round(v * 0.94)},${0.25 + 0.75 * Math.min(1, b)})`;
      g2.fillRect(i * cw + 2, r * ch + 2, cw - 4, ch - 4);
    };
    for (let r = 0; r < G.ny; r++) {
      for (let i = 0; i < G.nx; i++) {
        const idx = r * G.nx + i;
        if (mode === 'manual') {
          const p = painted[idx]!;
          if (p >= 0) cell(r, i, Math.max(0.06, p));
        } else {
          const a = ages[idx]!;
          if (a < 6) cell(r, i, LEVEL_B[G.tgt[idx]!]! * Math.exp(-a / TAU));
        }
      }
    }
    if (mode === 'manual') {
      g2.strokeStyle = 'rgba(255,255,255,0.8)';
      g2.lineWidth = 3;
      for (const s of streaks) {
        g2.beginPath();
        g2.moveTo(s.x0 * cw, s.y0 * ch);
        g2.lineTo(s.x1 * cw, s.y1 * ch);
        g2.stroke();
      }
      g2.strokeStyle = 'rgba(255,80,70,0.95)';
      g2.lineWidth = 4;
      for (const r of blankLines) g2.strokeRect(3, r * ch + 3, CW - 6, ch - 6);
    }
    tex.needsUpdate = true;
    dirty = false;
  };
  const drawTarget = (): void => {
    if (!targetCv) return;
    const g = targetCv.getContext('2d')!;
    const w = targetCv.width;
    const h = targetCv.height;
    g.fillStyle = '#0b1210';
    g.fillRect(0, 0, w, h);
    const cw = w / G.nx;
    const ch = h / G.ny;
    for (let r = 0; r < G.ny; r++) {
      for (let i = 0; i < G.nx; i++) {
        const b = LEVEL_B[G.tgt[r * G.nx + i]!]!;
        g.fillStyle = `rgb(${Math.round(60 + 195 * b)},${Math.round(70 + 185 * b)},${Math.round(66 + 189 * b)})`;
        g.fillRect(i * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
  };

  // ───────── 체험 조작 칸 ─────────
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      inExp = true;
      mode = 'manual';
      setKind(kind);
      const rebuild = (): void => {
        x.panel.clear();
        demo.stop();
        x.panel.title(x.station.title, '화면·가전관 · 창업 세대');
        x.panel.text([T.lead], 'mk-exp-lead');
        x.panel.text([T.how], 'mk-exp-note');
        x.panel.choices(T.modes, (i) => {
          mode = i === 0 ? 'manual' : 'auto';
          if (mode === 'manual') resetManual();
          else resetAuto();
          rebuild();
        }, mode === 'manual' ? 0 : 1);
        if (mode === 'manual') {
          x.panel.choices(T.levels, (i) => {
            setKind(i === 0 ? 'easy' : 'normal');
            rebuild();
          }, kind === 'easy' ? 0 : 1);
          if (kind === 'easy') x.panel.text([T.help], 'mk-exp-note');
          sH = x.panel.slider({ label: T.h, min: 0, max: 1000, step: 1, value: Math.round((hx / G.nx) * 1000), ends: T.hEnds, format: () => '', onInput: (v) => (demo.stop(), moveH((v / 1000) * G.nx)) });
          sV = x.panel.slider({ label: T.v, min: 0, max: G.ny - 1, step: 1, value: line, ends: T.vEnds, format: (v) => `${v + 1}`, onInput: (v) => (demo.stop(), moveV(v)) });
          sI = x.panel.slider({ label: T.intensity, min: 0, max: 2, step: 1, value: inten, ends: T.intensityEnds, format: (v) => ['어둡게', '보통', '밝게'][v] ?? '', onInput: (v) => ((inten = v), demo.stop()) });
          beamBtn = x.panel.button(beamOn ? T.beamOff : T.beamOn, () => {
            beamOn = !beamOn;
            demo.stop();
            if (beamBtn) beamBtn.textContent = beamOn ? T.beamOff : T.beamOn;
            dirty = true;
          });
          x.panel.button(T.check, () => (demo.stop(), done ? undefined : cellsDone(line) === G.nx || linesDone() > 0 ? finish() : err('errBlankDone')));
          x.panel.button(T.again, () => {
            demo.stop();
            resetManual();
            sH?.set(0);
            sV?.set(0);
            if (beamBtn) beamBtn.textContent = T.beamOff;
            showStatus();
            showMeters();
          });
          demoButton(x, () => {
            resetManual();
            sH?.set(0);
            sV?.set(0);
            if (beamBtn) beamBtn.textContent = T.beamOff;
            const steps: [number, () => void][] = [];
            const SUB = 14;
            const TL = 1.6;
            for (let r = 0; r < G.ny; r++) {
              const t0 = r * TL;
              steps.push([t0, () => (moveV(r), sV?.set(r), (beamOn = true), moveH(0), sH?.set(0))]);
              for (let k = 1; k <= SUB; k++) {
                steps.push([t0 + 0.2 + (k / SUB) * 1.0, () => (moveH((k / SUB) * G.nx), sH?.set(Math.round((k / SUB) * 1000)))]);
              }
              steps.push([t0 + 1.28, () => ((beamOn = false), dirty = true)]);
              steps.push([t0 + 1.38, () => (moveH(0), sH?.set(0))]);
              steps.push([t0 + 1.5, () => ((beamOn = true), dirty = true)]);
            }
            demo.start(steps);
          });
          x.panel.text([T.target], 'mk-exp-note');
          targetCv = document.createElement('canvas');
          targetCv.width = 192;
          targetCv.height = Math.round((192 * G.ny) / G.nx);
          targetCv.style.cssText = 'width:192px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);margin:0 0 10px';
          x.panel.body.appendChild(targetCv);
          drawTarget();
          meterLines = x.panel.meter(T.meterLines);
          meterDots = x.panel.meter(T.meterDots);
          card = x.panel.card();
          showStatus();
          showMeters();
        } else {
          x.panel.slider({
            label: T.time,
            min: 0,
            max: 100,
            step: 1,
            value: Math.round((Math.log(F / 20) / Math.log(0.08 / 20)) * 100),
            ends: T.timeEnds,
            format: (v) => T.timeAt(20 * Math.pow(0.08 / 20, v / 100)),
            onInput: (v) => {
              F = 20 * Math.pow(0.08 / 20, v / 100);
              autoCard();
            }
          });
          x.panel.text([T.afterglow], 'mk-exp-note');
          card = x.panel.card();
          autoCard();
        }
        x.panel.text([T.desc[0]!]);
        tail(x, T);
      };
      renderPanel = rebuild;
      const autoCard = (): void => {
        const k = F > 4 ? T.autoSlow : F > 0.6 ? T.autoMid : T.autoFast;
        card?.set(F > 4 ? '•' : F > 0.6 ? '≋' : '▦', k[0]!, k[1]);
      };
      rebuild();
      focusEarly(x, { pos: [-6.9, 2.7, -4.7], target: [SX + 1.1, 1.5, -10.0] }, [SX, 1.55, -10.3]);
      x.setOrbitLimits(2.8, 9);
    },
    update() {},
    exit() {
      inExp = false;
      demo.stop();
      card = meterLines = meterDots = sH = sV = sI = null;
      beamBtn = null;
      targetCv = null;
      renderPanel = null;
      mode = 'auto';
      F = 8;
      setKind('easy');
    }
  };
  c.kit.station({ id: 'screen-scan', title: T.title, pos: SCAN_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.4, desc: T.desc, experience: exp });
  void renderPanel;
  void flawed;
  void inExp;

  const v3 = new THREE.Vector3();
  const sPos = new THREE.Vector3();
  return {
    update(dt) {
      tt += dt;
      demo.update(dt);
      // 자동 훑기: 빔이 칸을 차례로 비추고, 켜졌던 칸은 서서히 꺼진다
      if (mode === 'auto') {
        const n = G.nx * G.ny;
        for (let i = 0; i < n; i++) ages[i] = Math.min(99, ages[i]! + dt);
        const adv = (n / F) * dt;
        const a0 = apos;
        apos += adv;
        for (let k = Math.floor(a0); k <= Math.floor(apos); k++) ages[((k % n) + n) % n] = 0;
        apos %= n;
        dirty = true;
      }
      if (dirty) draw();
      // 점·빔
      let px: number;
      let py: number;
      let on = true;
      if (mode === 'auto') {
        const i = Math.floor(apos);
        px = (i % G.nx) + 0.5;
        py = Math.floor(i / G.nx) + 0.5;
      } else {
        px = hx;
        py = line + 0.5;
        on = beamOn;
      }
      v3.set(SX + (px / G.nx - 0.5) * SW, SY + (0.5 - py / G.ny) * SH, SZ - 0.035);
      sPos.copy(v3);
      place(beamA, pGun, pD);
      place(beamB, pD, sPos);
      beamA.visible = beamB.visible = on;
      beamMat.opacity = on ? 0.9 : 0;
      spot.visible = on;
      spot.position.copy(sPos);
      const bright = mode === 'manual' ? LEVEL_B[inten]! : 1;
      spot.scale.setScalar(0.12 + 0.3 * bright);
      ring.visible = !on;
      ring.position.copy(sPos);
      // 자석 세기: 가로 = 점이 오른쪽으로 갈수록, 세로 = 아래로 갈수록 세다
      coilH.emissiveIntensity = 0.1 + 2.0 * clamp01(px / G.nx);
      coilV.emissiveIntensity = 0.1 + 2.0 * clamp01(py / G.ny);
      void lerp;
    }
  };
}
