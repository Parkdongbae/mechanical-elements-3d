// 전시대: 메모리 한 칸과 글자 — 사람 키만 한 확대 모형(저장 칸=축전기 + 스위치=트랜지스터)과 칸 여덟 개(8비트) 줄.
// 저장 칸 속 파란 알갱이가 전하: 있으면 1, 없으면 0. 스위치(문)가 열려야 전하가 오가고, 닫혀 있으면 조금씩 새어 가끔 다시 채운다.
// 체험: 「한 칸 살펴보기」 = 1 쓰기·0 쓰기·읽기, 「글자를 0과 1로」 = 글자를 누르면 8칸에 불이 켜진다(영문·숫자 코드).
// 회사 사실 문장은 쓰지 않는다(원리 전시).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { glass, emissive } from '../../../musk/kit/mats';
import { sfx } from '../../../musk/kit/audio';
import { FONT } from '../../../musk/kit/text';
import { type Ctx, PH, TEAL, addTags, hoist, fitView, canvasTex, clamp01 } from './common';
import { TEXT } from './data';

const T = TEXT.mem;
const DOTS = 49;
const JAR_H = 1.5;
const JAR_R = 0.34;
const CELL_X = -2.3; // 확대 칸의 가운데(받침 가운데 기준)
const JAR_X = -0.75; // 칸 가운데 기준 저장 칸 x
const PIPE_Y = 0.78;
const GATE_X = 0.0;
const ROW_X0 = 0.5;
const ROW_DX = 0.42;
const STAGE_HW = 4.0;
const STAGE_HD = 1.35;

export interface MemoryModel {
  group: THREE.Group;
  mode: 'demo' | 'manual';
  setMode(m: 'demo' | 'manual'): void;
  /** 한 칸: 쓰기·읽기. 돌려주는 값: 읽기는 읽은 값 */
  write(v: 0 | 1): void;
  read(): 0 | 1;
  /** 한 칸의 현재 저장 값(전하 > 0.5) */
  bit(): 0 | 1;
  /** 마지막 사건(체험 칸 글자용): 'refresh' 가 나오면 한 번 알리고 비운다 */
  takeEvent(): string | null;
  /** 8칸에 글자 쓰기 */
  setLetter(ch: string): void;
  letter(): string;
  reset(): void;
  update(dt: number, t: number): void;
}

const bitsOf = (ch: string): string => ch.charCodeAt(0).toString(2).padStart(8, '0');

export function buildMemory(c: Ctx, pos: [number, number]): MemoryModel {
  const kit = c.kit;
  const P = c.P;
  const g = new THREE.Group();
  g.name = 'memory-stage';
  g.position.set(pos[0], PH.mem, pos[1]);
  kit.root.add(g);
  const st = new THREE.Group();
  g.add(st);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // 받침(네모, 윗면 = PH.mem): 정적 묶음에 직접
  const stage = new THREE.Group();
  stage.position.set(0, -PH.mem, 0);
  g.add(stage);
  const base = (hw: number, hd: number, h: number): void => {
    add(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth, 0, 0.08 + (h - 0.1) / 2, 0, stage);
    add(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame, 0, 0.04, 0, stage);
    add(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop, 0, h - 0.015, 0, stage);
    for (const [w, d, ox, oz] of [
      [hw * 2 - 0.1, 0.02, 0, hd - 0.05],
      [hw * 2 - 0.1, 0.02, 0, -hd + 0.05],
      [0.02, hd * 2 - 0.1, hw - 0.05, 0],
      [0.02, hd * 2 - 0.1, -hw + 0.05, 0]
    ] as const)
      add(new THREE.BoxGeometry(w, 0.02, d), c.M.glow, ox, 0.07, oz, stage);
  };
  base(STAGE_HW, STAGE_HD, PH.mem);
  kit.collider.addBox(pos[0], pos[1], STAGE_HW + 0.1, STAGE_HD + 0.1);

  const silicon = P.get('mm:silicon', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7fa8a4 : 0x2c5a58, metalness: 0.3, roughness: 0.5 }));
  const metal = P.get('mm:metal', () => new THREE.MeshStandardMaterial({ color: 0xd6a94a, metalness: 0.9, roughness: 0.3 }));
  const dark = c.M.dark;
  const pipeM = P.get('mm:pipe', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa7b2bc : 0x7f8b96, metalness: 0.8, roughness: 0.35 }));
  const jarGlass = P.get('mm:glass', () => {
    const m = glass(0xbfe6ee, 0.22);
    m.depthWrite = false;
    return m;
  });
  const chargeM = P.get('mm:charge', () => new THREE.MeshStandardMaterial({ color: 0x0f5f8c, emissive: 0x1c9cf0, emissiveIntensity: c.bright ? 1.2 : 2.4, roughness: 0.3 }));
  const wordM = P.get('mm:word', () => emissive(0xffb347, 1));

  // ── 확대 칸(사람 키만 한 모형) ──
  const cell = new THREE.Group();
  cell.position.set(CELL_X, 0, 0);
  g.add(cell);
  const cst = new THREE.Group();
  cell.add(cst);
  add(new THREE.BoxGeometry(3.3, 0.14, 1.1), silicon, 0, 0.07, 0, cst);
  // 저장 칸(유리 통 + 바깥 고리 + 가운데 전극)
  const jarGeo = new THREE.CylinderGeometry(JAR_R, JAR_R, JAR_H, 32, 1, true);
  const jar = add(jarGeo, jarGlass, JAR_X, 0.14 + JAR_H / 2, 0, cell);
  jar.renderOrder = 2;
  add(new THREE.CylinderGeometry(JAR_R + 0.03, JAR_R + 0.05, 0.1, 32), metal, JAR_X, 0.19, 0, cst);
  add(new THREE.CylinderGeometry(JAR_R + 0.025, JAR_R + 0.025, 0.06, 32), metal, JAR_X, 0.14 + JAR_H - 0.03, 0, cst);
  for (const y of [0.14 + JAR_H * 0.36, 0.14 + JAR_H * 0.68]) add(new THREE.TorusGeometry(JAR_R + 0.012, 0.014, 6, 36), metal, JAR_X, y, 0, cst).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.035, 0.035, JAR_H - 0.12, 8), metal, JAR_X, 0.14 + JAR_H / 2 + 0.02, 0, cst);
  // 관(저장 칸 ↔ 스위치 ↔ 비트선)
  const pipeA = new THREE.CylinderGeometry(0.08, 0.08, 1, 14);
  pipeA.rotateZ(Math.PI / 2);
  const pA = add(pipeA, pipeM, 0, PIPE_Y, 0, cst);
  pA.scale.x = GATE_X - 0.28 - (JAR_X + JAR_R);
  pA.position.x = (GATE_X - 0.28 + JAR_X + JAR_R) / 2;
  const bitEnd = 1.45;
  const pB = add(pipeA, pipeM, 0, PIPE_Y, 0, cst);
  pB.scale.x = bitEnd - (GATE_X + 0.28);
  pB.position.x = (bitEnd + GATE_X + 0.28) / 2;
  add(new THREE.SphereGeometry(0.1, 14, 10), pipeM, bitEnd, PIPE_Y, 0, cst);
  // 스위치 틀: 기둥 둘 + 윗보 + 바닥
  const FR_H = 2.0;
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.08, FR_H, 0.5), dark, GATE_X + sx * 0.27, 0.14 + FR_H / 2, 0, cst);
  add(new THREE.BoxGeometry(0.62, 0.08, 0.5), dark, GATE_X, 0.14 + FR_H + 0.04, 0, cst);
  add(new THREE.BoxGeometry(0.62, 0.18, 0.5), dark, GATE_X, 0.14 + 0.09, 0, cst);
  // 워드선(스위치를 여는 선): 틀 위로 올라가 가로 선으로
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), wordM, GATE_X, 0.14 + FR_H + 0.33, 0, cst);
  const wl = new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8);
  wl.rotateZ(Math.PI / 2);
  add(wl, wordM, GATE_X + 0.4, 0.14 + FR_H + 0.58, 0, cst);
  // 열고 닫는 문(판)
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.1), P.get('mm:gate', () => new THREE.MeshStandardMaterial({ color: 0xffa94d, metalness: 0.4, roughness: 0.4, emissive: 0xff8a2a, emissiveIntensity: 0.25 })));
  cell.add(gate);
  const gateY = (open: number): number => PIPE_Y + 0.05 + open * 0.62;

  // 전하 알갱이(저장 칸 안)
  const dotGeo = new THREE.SphereGeometry(0.052, 10, 8);
  const dots = new THREE.InstancedMesh(dotGeo, chargeM, DOTS);
  dots.frustumCulled = false;
  const dotPos: { x: number; y: number; z: number; ph: number }[] = [];
  for (let i = 0; i < DOTS; i++) {
    const layer = Math.floor(i / 7);
    const k = i % 7;
    const r = k === 0 ? 0 : 0.2;
    const a = ((k - 1) / 6) * Math.PI * 2 + layer * 0.7;
    dotPos.push({ x: JAR_X + Math.cos(a) * r, y: 0.14 + 0.2 + layer * 0.19, z: Math.sin(a) * r, ph: i * 1.7 });
  }
  cell.add(dots);
  // 오가는 알갱이(관 속)
  const flow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), chargeM, 9);
  flow.frustumCulled = false;
  flow.visible = false;
  cell.add(flow);
  // 새어 나가는 알갱이(저장 칸 아래 바닥 쪽으로 떨어져 사라짐)
  const LEAKN = 5;
  const leakM = P.get('mm:leak', () => new THREE.MeshStandardMaterial({ color: 0x1c7ea6, emissive: 0x39c5ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }));
  const leaks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), leakM, LEAKN);
  leaks.frustumCulled = false;
  cell.add(leaks);
  // 다시 채움 알림 고리
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(JAR_R + 0.12, 0.02, 8, 40), ringM);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(JAR_X, 0.14 + JAR_H / 2, 0);
  cell.add(ring);
  // 이름표(확대 칸)
  addTags(
    c,
    cell,
    [
      { text: T.labels.cap, pos: [JAR_X, 0.14 + JAR_H + 0.25, 0.4] },
      { text: T.labels.gate, pos: [GATE_X + 0.55, 1.45, 0.4] },
      { text: T.labels.word, pos: [GATE_X + 0.7, 0.14 + 2.0 + 0.58 + 0.2, 0.2], color: 0xffb347 },
      { text: T.labels.bit, pos: [0.95, PIPE_Y - 0.3, 0.35] },
      { text: TEXT.simple, pos: [0, 0.03, 0.85], pitch: 1.1, color: 0xb5532f }
    ],
    0.075
  );

  // ── 칸 여덟 개 줄 ──
  const row = new THREE.Group();
  g.add(row);
  const rst = new THREE.Group();
  row.add(rst);
  const RJ_H = 0.95;
  const RJ_R = 0.15;
  add(new THREE.BoxGeometry(8 * ROW_DX + 0.3, 0.12, 0.6), silicon, ROW_X0 + (7 * ROW_DX) / 2, 0.06, 0, rst);
  const rJar = new THREE.CylinderGeometry(RJ_R, RJ_R, RJ_H, 20, 1, true);
  const rJars = new THREE.InstancedMesh(rJar, jarGlass, 8);
  rJars.renderOrder = 2;
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    const x = ROW_X0 + i * ROW_DX;
    m4.makeTranslation(x, 0.12 + RJ_H / 2, 0);
    rJars.setMatrixAt(i, m4);
    add(new THREE.CylinderGeometry(RJ_R + 0.02, RJ_R + 0.03, 0.06, 20), metal, x, 0.15, 0, rst);
    add(new THREE.CylinderGeometry(RJ_R + 0.015, RJ_R + 0.015, 0.04, 20), metal, x, 0.12 + RJ_H - 0.02, 0, rst);
    add(new THREE.BoxGeometry(0.2, 0.16, 0.1), dark, x, 0.2, 0.33, rst);
  }
  row.add(rJars);
  const rowFluidM = P.get('mm:rowFluid', () => new THREE.MeshStandardMaterial({ color: 0x0a7c84, emissive: 0x12a89c, emissiveIntensity: c.bright ? 0.6 : 2.2, roughness: 0.3 }));
  const fluid = new THREE.InstancedMesh(new THREE.CylinderGeometry(RJ_R - 0.025, RJ_R - 0.025, 1, 16), rowFluidM, 8);
  fluid.frustumCulled = false;
  row.add(fluid);
  // 8개 숫자 줄과 큰 글자 판
  const digitCv = document.createElement('canvas');
  digitCv.width = 1024;
  digitCv.height = 160;
  const digitTex = new THREE.CanvasTexture(digitCv);
  digitTex.colorSpace = THREE.SRGBColorSpace;
  const digitMesh = new THREE.Mesh(new THREE.PlaneGeometry(8 * ROW_DX, (8 * ROW_DX * 160) / 1024), new THREE.MeshBasicMaterial({ map: digitTex, transparent: true, depthWrite: false, toneMapped: false }));
  digitMesh.position.set(ROW_X0 + (7 * ROW_DX) / 2, 0.12 + RJ_H + 0.3, 0.05);
  digitMesh.renderOrder = 3;
  row.add(digitMesh);
  const boardCv = document.createElement('canvas');
  boardCv.width = 640;
  boardCv.height = 320;
  const boardTex = new THREE.CanvasTexture(boardCv);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, toneMapped: false }));
  board.position.set(ROW_X0 + (7 * ROW_DX) / 2, 0.12 + RJ_H + 1.0, 0.0);
  board.renderOrder = 3;
  row.add(board);
  addTags(c, row, [{ text: T.labels.row, pos: [ROW_X0 + (7 * ROW_DX) / 2, 0.03, 0.85], pitch: 1.1 }], 0.08);

  // ── 상태 ──
  const S = {
    q: 0, // 확대 칸의 전하(0~1)
    target: 0,
    stored: 0 as 0 | 1,
    open: 0, // 스위치(문) 열림 0~1
    wantOpen: 0,
    flowDir: 0, // +1 = 비트선에서 저장 칸으로, -1 = 반대
    flowT: 0,
    busy: 0, // 쓰기·읽기가 진행되는 남은 시간
    refreshFlash: 0,
    event: null as string | null,
    reading: false, // 읽기 1: 전하가 비트선으로 빠져나가(값이 지워짐) → 다시 써서 채움
    mode: 'demo' as 'demo' | 'manual',
    demoT: 0,
    demoStep: 0,
    rowQ: new Array(8).fill(0) as number[],
    rowTarget: new Array(8).fill(0) as number[],
    rowDelay: new Array(8).fill(0) as number[],
    ch: 'A'
  };

  const paintRow = (): void => {
    const g2 = digitCv.getContext('2d')!;
    g2.clearRect(0, 0, 1024, 160);
    const bits = bitsOf(S.ch);
    g2.textAlign = 'center';
    g2.textBaseline = 'alphabetic';
    for (let i = 0; i < 8; i++) {
      const on = bits[i] === '1';
      g2.font = `900 120px ${FONT}`;
      g2.fillStyle = on ? (c.bright ? '#0b8f82' : '#7ff5e0') : c.bright ? '#5a6672' : '#5a6672';
      g2.shadowColor = on && !c.bright ? '#14b8a6' : 'transparent';
      g2.shadowBlur = on && !c.bright ? 18 : 0;
      g2.fillText(on ? '1' : '0', 64 + i * 128, 122);
    }
    g2.shadowBlur = 0;
    digitTex.needsUpdate = true;
    const b = boardCv.getContext('2d')!;
    b.clearRect(0, 0, 640, 320);
    b.fillStyle = 'rgba(10,14,20,0.9)';
    b.beginPath();
    b.roundRect(0, 0, 640, 320, 26);
    b.fill();
    b.fillStyle = '#14b8a6';
    b.fillRect(0, 26, 10, 268);
    b.fillStyle = '#ffffff';
    b.font = `900 190px ${FONT}`;
    b.textAlign = 'center';
    b.textBaseline = 'alphabetic';
    b.fillText(S.ch, 190, 235);
    b.fillStyle = '#9ff5e6';
    b.font = `800 42px ${FONT}`;
    b.textAlign = 'left';
    b.fillText(`번호 ${S.ch.charCodeAt(0)}`, 340, 130);
    b.fillStyle = '#ffffff';
    b.font = `900 50px ${FONT}`;
    b.fillText(`${bits.slice(0, 4)} ${bits.slice(4)}`, 340, 210);
    boardTex.needsUpdate = true;
  };
  const applyLetter = (ch: string, instant = false): void => {
    S.ch = ch;
    const bits = bitsOf(ch);
    for (let i = 0; i < 8; i++) {
      S.rowTarget[i] = bits[i] === '1' ? 1 : 0;
      S.rowDelay[i] = instant ? 0 : i * 0.09;
      if (instant) S.rowQ[i] = S.rowTarget[i]!;
    }
    paintRow();
  };
  applyLetter('A', true);

  const write = (v: 0 | 1): void => {
    S.target = v;
    S.stored = v;
    S.wantOpen = 1;
    S.flowDir = v ? 1 : -1;
    S.busy = 1.9;
    S.event = null;
    sfx('blip');
  };
  const read = (): 0 | 1 => {
    const v: 0 | 1 = S.q > 0.5 ? 1 : 0;
    S.wantOpen = 1;
    S.flowDir = v ? -1 : 0;
    S.event = null;
    if (v) {
      // 읽으면 전하가 비트선으로 빠져나가 값이 지워진다 → 뒤 단계에서 읽은 값 1을 다시 써 넣는다
      S.reading = true;
      S.target = 0.12;
      S.busy = 2.7;
    } else {
      S.reading = false;
      S.target = S.q;
      S.busy = 1.4;
    }
    sfx('open');
    return v;
  };
  const setMode = (m: 'demo' | 'manual'): void => {
    S.mode = m;
    S.demoT = 0;
    S.demoStep = 0;
  };
  const model: MemoryModel = {
    group: g,
    get mode() {
      return S.mode;
    },
    set mode(m) {
      setMode(m);
    },
    setMode,
    write,
    read,
    bit: () => (S.q > 0.5 ? 1 : 0),
    takeEvent(): string | null {
      const e = S.event;
      S.event = null;
      return e;
    },
    setLetter: (ch) => applyLetter(ch),
    letter: () => S.ch,
    reset(): void {
      S.q = 0;
      S.target = 0;
      S.stored = 0;
      S.open = 0;
      S.wantOpen = 0;
      S.flowDir = 0;
      S.busy = 0;
      S.reading = false;
      setMode('demo');
      applyLetter('A', true);
    },
    update(dt: number, t: number): void {
      // 자동 시범(체험이 안 열려 있을 때): 1 쓰기 → 새어서 다시 채움 → 0 쓰기 → 쉬기, 글자는 4초마다 바뀜
      if (S.mode === 'demo') {
        S.demoT += dt;
        const seq = [
          { at: 0.5, f: () => write(1) },
          { at: 11.5, f: () => write(0) },
          { at: 15, f: () => void 0 }
        ];
        const step = seq[S.demoStep];
        if (step && S.demoT >= step.at) {
          step.f();
          S.demoStep++;
        } else if (!step) {
          S.demoT = 0;
          S.demoStep = 0;
        }
        const letters = ['A', 'a', 'H', '7', 'K'];
        const li = Math.floor(t / 4) % letters.length;
        const want = letters[li]!;
        if (want !== S.ch) applyLetter(want);
      }
      // 문 열림
      if (S.busy > 0) {
        S.busy -= dt;
        // 앞 0.35초 열리는 중, 끝 0.35초 닫히는 중
        S.wantOpen = S.busy > 0.4 ? 1 : 0;
        if (S.reading && S.busy < 1.45) {
          S.reading = false;
          S.target = 1;
          S.flowDir = 1;
        }
      }
      S.open += (S.wantOpen - S.open) * Math.min(1, dt * 9);
      if (S.open < 0.02 && S.wantOpen === 0) S.open = 0;
      // 전하 변화
      if (S.open > 0.7) {
        const rate = 1.1;
        if (S.q < S.target) S.q = Math.min(S.target, S.q + dt * rate);
        else if (S.q > S.target) S.q = Math.max(S.target, S.q - dt * rate);
        S.flowT += dt * 1.3 * S.flowDir;
      } else if (S.busy <= 0) {
        // 닫혀 있으면 새어 나간다
        if (S.stored === 1 || S.q > 0.5) S.q = Math.max(0, S.q - dt * 0.045);
        else S.q = Math.max(0, S.q - dt * 0.05);
        // 1 이던 칸이 너무 줄면 다시 채운다
        if (S.stored === 1 && S.q < 0.72 && S.busy <= 0) {
          S.target = 1;
          S.wantOpen = 1;
          S.flowDir = 1;
          S.busy = 1.5;
          S.refreshFlash = 1;
          S.event = 'refresh';
          sfx('ok');
        }
      }
      if (S.busy <= 0 && S.open < 0.05) S.flowDir = 0;
      S.refreshFlash = Math.max(0, S.refreshFlash - dt * 0.8);
      // 그림 갱신: 문
      gate.position.set(GATE_X, gateY(S.open), 0.0);
      wordM.emissiveIntensity = 0.5 + S.open * 3.2;
      // 전하 알갱이
      const n = Math.round(S.q * DOTS);
      dots.count = n;
      for (let i = 0; i < n; i++) {
        const d = dotPos[i]!;
        m4.makeTranslation(d.x + Math.sin(t * 1.3 + d.ph) * 0.012, d.y + Math.sin(t * 1.7 + d.ph) * 0.02, d.z + Math.cos(t * 1.1 + d.ph) * 0.012);
        dots.setMatrixAt(i, m4);
      }
      dots.instanceMatrix.needsUpdate = true;
      // 관 속 알갱이
      const flowing = S.open > 0.6 && S.flowDir !== 0;
      flow.visible = flowing;
      if (flowing) {
        const x0 = JAR_X + JAR_R;
        const x1 = bitEnd - 0.1;
        for (let i = 0; i < 9; i++) {
          const u = (((S.flowT + i / 9) % 1) + 1) % 1;
          m4.makeTranslation(x1 + (x0 - x1) * u, PIPE_Y, 0);
          flow.setMatrixAt(i, m4);
        }
        flow.instanceMatrix.needsUpdate = true;
      }
      // 새는 알갱이
      const leaking = S.open < 0.2 && S.q > 0.05 && (S.stored === 1 || S.q > 0.5);
      leaks.visible = leaking;
      if (leaking) {
        for (let i = 0; i < LEAKN; i++) {
          const u = (t * 0.35 + i / LEAKN) % 1;
          const a = i * 2.1;
          m4.makeTranslation(JAR_X + Math.cos(a) * (JAR_R + 0.05 + u * 0.12), 0.14 + 0.35 - u * 0.3, Math.sin(a) * (JAR_R + 0.05 + u * 0.12));
          m4.scale(new THREE.Vector3(1 - u * 0.6, 1 - u * 0.6, 1 - u * 0.6));
          leaks.setMatrixAt(i, m4);
        }
        leaks.instanceMatrix.needsUpdate = true;
      }
      // 다시 채움 고리
      ring.visible = S.refreshFlash > 0.01;
      ringM.opacity = S.refreshFlash * 0.9;
      ring.scale.setScalar(1 + (1 - S.refreshFlash) * 0.35);
      // 칸 여덟 개
      for (let i = 0; i < 8; i++) {
        if (S.rowDelay[i]! > 0) {
          S.rowDelay[i]! -= dt;
        } else {
          const tq = S.rowTarget[i]!;
          S.rowQ[i]! += Math.sign(tq - S.rowQ[i]!) * Math.min(Math.abs(tq - S.rowQ[i]!), dt * 3.2);
        }
        const h = Math.max(0.001, S.rowQ[i]! * (RJ_H - 0.1));
        m4.makeScale(1, h, 1);
        m4.setPosition(ROW_X0 + i * ROW_DX, 0.12 + 0.05 + h / 2, 0);
        fluid.setMatrixAt(i, m4);
      }
      fluid.instanceMatrix.needsUpdate = true;
    }
  };
  hoist(c, g, [gate, jar, dots, flow, leaks, ring, rJars, fluid, digitMesh, board]);
  model.update(0, 0);
  void TEAL;
  return model;
}

/** 체험: 한 칸 살펴보기 / 글자를 0과 1로 */
export class MemoryExperience implements Experience {
  private x!: ExperienceCtx;
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private poll = 0;
  private mode: 0 | 1 = 0;
  constructor(
    private m: MemoryModel,
    private views: { cell: { pos: [number, number, number]; target: [number, number, number] }; row: { pos: [number, number, number]; target: [number, number, number] } }
  ) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    this.m.reset();
    this.m.setMode('manual');
    this.build(0);
  }
  private build(mode: 0 | 1): void {
    this.mode = mode;
    const p = this.x.panel;
    p.clear();
    p.title(T.title, T.kicker);
    p.choices(T.modes, (i) => this.build(i as 0 | 1), mode);
    if (mode === 0) {
      p.text(T.intro);
      this.card = p.card();
      this.card.set(T.states.idle.big, T.states.idle.t, T.states.idle.n);
      const row = document.createElement('div');
      row.className = 'mk-exp-row';
      p.body.appendChild(row);
      const mkBtn = (label: string, fn: () => void): void => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn mk-btn-primary';
        b.textContent = label;
        b.addEventListener('click', fn);
        row.appendChild(b);
      };
      mkBtn(T.ops[0]!, () => {
        this.m.write(1);
        this.card?.set(T.states.w1.big, T.states.w1.t, T.states.w1.n);
      });
      mkBtn(T.ops[1]!, () => {
        this.m.write(0);
        this.card?.set(T.states.w0.big, T.states.w0.t, T.states.w0.n);
      });
      mkBtn(T.ops[2]!, () => {
        const v = this.m.read();
        const s = v ? T.states.r1 : T.states.r0;
        this.card?.set(s.big, s.t, s.n);
      });
      p.text([T.leak], 'is-note');
      this.x.focus(fitView(this.views.cell), 1.1);
    } else {
      p.text(T.letterIntro);
      const cardEl = p.card();
      this.card = cardEl;
      const show = (ch: string): void => {
        const code = ch.charCodeAt(0);
        const info = T.letterCard(ch, code);
        cardEl.set(code.toString(2).padStart(8, '0'), info.t, info.n);
      };
      show(this.m.letter());
      p.choices(
        T.letters,
        (i) => {
          const ch = T.letters[i]!;
          this.m.setLetter(ch);
          show(ch);
          sfx('blip');
        },
        T.letters.indexOf(this.m.letter())
      );
      p.text([T.off, T.hangul], 'is-note');
      this.x.focus(fitView(this.views.row), 1.1);
    }
    this.x.setOrbitLimits(2.5, 10);
  }
  update(dt: number): void {
    // 새서 다시 채운 일은 카드로 알린다
    this.poll += dt;
    if (this.poll > 0.15) {
      this.poll = 0;
      const ev = this.m.takeEvent();
      if (ev === 'refresh' && this.card && this.mode === 0) {
        const s = TEXT.mem.states.refresh;
        this.card.set(s.big, s.t, s.n);
      }
    }
  }
  exit(): void {
    this.m.reset();
    this.card = null;
  }
}
void clamp01;
void canvasTex;
