// life-bio-scale — 배양기의 크기: 슬라이더로 「실험용 병 → 15 kL 배양기 → 공장 6개 합계」.
// 판(다시 그리는 판): 리터 막대(845 kL 를 끝으로 한 같은 눈금) + 사람 옆 크기 그림(부피를 정육면체 한 변 길이로 바꿔 그림) + 15 kL 배양기 12개 그림.
// 실물: 사람 인형(1.7 m), 1.5 리터 물병과 실험용 병(실물 크기), 1만 5천 리터를 정육면체로 만든 투명 상자(한 변 = 15 m³ 의 세제곱근).
// 숫자는 BIO.scale 의 글(15 kL, 12개, 845 kL)만. 「생산 능력」·기준 시점을 판에 밝힌다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { COOL, boxPlinth, light, person, type Ctx } from '../common';
import { BIO } from '../data';
import { Board, type Disp, ease, focusFit, head, mat, rrect, sbox, srod, tagSheet2, tail, txt } from './util';

const S = BIO.scale;
const U = BIO.scaleUi;

export const SCALE_POS: [number, number] = [12.2, 4.2];
/** 각 단계의 부피(m³) — 실험용 병은 값이 없어 그림에 부피를 쓰지 않고 병 꼴만 실물 크기로 그린다 */
const VOL = [0, 15, 845];

function drawBoard(g: CanvasRenderingContext2D, w: number, h: number, st: number): void {
  g.fillStyle = '#0f1620';
  rrect(g, 0, 0, w, h, 30);
  g.fill();
  g.strokeStyle = '#d9b26a';
  g.lineWidth = 6;
  rrect(g, 3, 3, w - 6, h - 6, 28);
  g.stroke();
  txt(g, U.stops[st]!, 50, 92, 64, '#ffffff');
  if (st > 0) txt(g, U.barValues[st]!, 50 + 20 + measure(g, U.stops[st]!, 64), 92, 40, '#7fd0ff', 'left', 700);
  txt(g, BIO.common.asOf, w - 50, 80, 30, '#9fb0c2', 'right', 700);
  txt(g, `${U.capacity} · ${S.desc[2]!.split('.')[0]}.`, 50, 140, 28, '#c9d3dd', 'left', 600);
  // ── 리터 막대 ──
  const bx = 50;
  const by = 200;
  const bw = 660;
  txt(g, U.barTitle, bx, by, 34, '#ffffff');
  for (let i = 0; i < 3; i++) {
    const y = by + 40 + i * 92;
    const on = i === st;
    txt(g, U.stops[i]!, bx, y + 30, 30, on ? '#ffffff' : '#8d9aa8', 'left', on ? 800 : 600);
    const x0 = bx + 230;
    const L = bw - 230;
    g.fillStyle = '#26303c';
    rrect(g, x0, y, L, 44, 10);
    g.fill();
    const k = VOL[i]! / VOL[2]!;
    g.fillStyle = on ? '#4aa8ff' : '#3f5a75';
    if (k > 0) {
      rrect(g, x0, y, Math.max(6, L * k), 44, 8);
      g.fill();
    }
    if (i === 0) txt(g, U.tiny, x0 + 14, y + 30, 24, '#9fb0c2', 'left', 600);
    else if (i === 1) txt(g, U.barValues[1]!, x0 + 22, y + 30, 26, on ? '#ffffff' : '#9fb0c2', 'left', 700);
    else txt(g, U.barValues[2]!, x0 + L - 14, y + 30, 26, '#ffffff', 'right', 700);
  }
  // 15 kL 배양기 12개(3공장·5공장 각각)
  const ty = by + 340;
  txt(g, U.count12, bx, ty, 28, st >= 1 ? '#ffffff' : '#8d9aa8', 'left', 700);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 12; i++) {
      const x = bx + i * 54;
      const y = ty + 24 + r * 70;
      g.fillStyle = st >= 1 ? '#c6cdd4' : '#4a5562';
      rrect(g, x, y, 34, 52, 12);
      g.fill();
    }
  // ── 사람 옆 크기 그림(부피 → 정육면체 한 변) ──
  const px = 760;
  const py = 200;
  const pw = w - px - 50;
  const ph = h - py - 90;
  txt(g, U.picTitle, px, py, 34, '#ffffff');
  g.fillStyle = '#16202b';
  rrect(g, px, py + 20, pw, ph, 16);
  g.fill();
  const side = st === 0 ? 0.25 : Math.cbrt(VOL[st]!);
  const tallest = Math.max(1.7, side);
  const ppm = (ph - 80) / tallest;
  const ground = py + 20 + ph - 30;
  g.fillStyle = '#3a4654';
  g.fillRect(px + 20, ground, pw - 40, 4);
  // 사람
  const hx = px + 70;
  const hh = 1.7 * ppm;
  g.fillStyle = '#9fb0c2';
  g.beginPath();
  g.arc(hx, ground - hh + hh * 0.07, hh * 0.07, 0, Math.PI * 2);
  g.fill();
  g.fillRect(hx - hh * 0.09, ground - hh * 0.86, hh * 0.18, hh * 0.42);
  g.fillRect(hx - hh * 0.08, ground - hh * 0.45, hh * 0.07, hh * 0.45);
  g.fillRect(hx + hh * 0.01, ground - hh * 0.45, hh * 0.07, hh * 0.45);
  txt(g, U.person, hx, ground + 0 - hh - 16, 24, '#c9d3dd', 'center', 700);
  // 부피 그림
  const sx = px + 150;
  const sp = side * ppm;
  if (st === 0) {
    // 실험용 병(꼴만, 실물 크기)
    g.fillStyle = 'rgba(214,236,244,0.85)';
    g.beginPath();
    g.moveTo(sx, ground);
    g.lineTo(sx + sp * 0.84, ground);
    g.lineTo(sx + sp * 0.53, ground - sp * 0.72);
    g.lineTo(sx + sp * 0.53, ground - sp);
    g.lineTo(sx + sp * 0.31, ground - sp);
    g.lineTo(sx + sp * 0.31, ground - sp * 0.72);
    g.closePath();
    g.fill();
    txt(g, U.stops[0]!, sx + sp * 0.42, ground - sp - 14, 24, '#c9d3dd', 'center', 700);
  } else {
    g.fillStyle = 'rgba(74,168,255,0.35)';
    g.strokeStyle = '#4aa8ff';
    g.lineWidth = 4;
    g.fillRect(sx, ground - sp, sp, sp);
    g.strokeRect(sx, ground - sp, sp, sp);
    txt(g, U.barValues[st]!, sx + sp / 2, ground - sp / 2 + 10, 28, '#ffffff', 'center', 800);
  }
  txt(g, BIO.notes.vessel, px + 20, ground + 62, 24, '#ffcf6a', 'left', 700);
}

function measure(g: CanvasRenderingContext2D, s: string, size: number): number {
  g.font = `800 ${size}px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif`;
  return g.measureText(s).width;
}

class ScaleExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  constructor(
    private setStage: (i: number) => void,
    private getStage: () => number
  ) {}
  enter(x: ExperienceCtx): void {
    head(x, S);
    this.card = x.panel.card();
    const show = (i: number): void => {
      this.setStage(i);
      this.card?.set(U.stops[i]!, i === 0 ? U.tiny : U.barValues[i]!, i === 1 ? U.count12 : i === 2 ? U.capacity : '');
    };
    x.panel.slider({ label: U.slider, min: 0, max: 2, step: 1, value: 0, format: (v) => U.stops[v] ?? '', ends: [U.stops[0]!, U.stops[2]!], onInput: (v) => { show(v); sfx('blip'); } });
    show(0);
    tail(x, S);
    x.panel.text([BIO.notes.vessel, BIO.common.asOf], 'mk-exp-note');
    const [px, pz] = SCALE_POS;
    // 폰 세로 화면은 판(왼쪽)부터 정육면체(오른쪽)까지 다 담기지 않아 가운데를 조금 오른쪽으로(정육면체 이름표가 잘리지 않게)
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.7;
    const tx = px - (narrow ? 0.95 : 1.3);
    focusFit(x, { pos: [tx - 0.4, 2.6, pz + 8.4], target: [tx, 1.5, pz - 0.6] });
    x.setOrbitLimits(3, 13);
    void this.getStage;
  }
  update(): void {}
  exit(): void {
    this.setStage(1);
    this.card = null;
  }
}

export function buildScale(c: Ctx): Disp {
  const [ox, oz] = SCALE_POS;
  const bright = c.bright;
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  // 낮은 무대
  boxPlinth(c, ox + 0.6, oz, 2.4, 1.4, 0.14);
  const top = 0.14;
  // 사람 인형
  const man = person(c.M.mannequin, 1.7);
  man.position.set(ox - 0.6, top, oz + 0.3);
  c.statics.add(man);
  // 물병·실험용 병 받침(작은 기둥)
  sbox(c, c.M.plinth, 0.5, 0.9, 0.4, ox - 1.5, top + 0.45, oz + 0.5);
  sbox(c, c.M.plinthTop, 0.52, 0.02, 0.42, ox - 1.5, top + 0.91, oz + 0.5);
  const bottleMat = mat(c, 'bottle', () => new THREE.MeshPhysicalMaterial({ color: 0xd8eef8, transparent: true, opacity: bright ? 0.5 : 0.38, roughness: 0.05, depthWrite: false }));
  const water = mat(c, 'water', () => new THREE.MeshStandardMaterial({ color: 0x9fd2f2, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false }));
  const by = top + 0.92;
  // 1.5 리터 물병(지름 약 9 cm, 키 약 33 cm — 흔한 물병 꼴)
  const bprof = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(0.046, 0.22),
    new THREE.Vector2(0.03, 0.29),
    new THREE.Vector2(0.014, 0.31),
    new THREE.Vector2(0.014, 0.33)
  ];
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(bprof, 24), bottleMat);
  bottle.position.set(ox - 1.62, by, oz + 0.5);
  const wat = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.2, 20), water);
  wat.position.set(ox - 1.62, by + 0.1, oz + 0.5);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), mat(c, 'capBlue', () => new THREE.MeshStandardMaterial({ color: 0x2f6fb8, roughness: 0.4 })));
  cap.position.set(ox - 1.62, by + 0.34, oz + 0.5);
  c.statics.add(bottle, wat, cap);
  // 실험용 병(삼각 플라스크)
  const fh = 0.22;
  const fprof = [new THREE.Vector2(0, 0), new THREE.Vector2(fh * 0.42, 0), new THREE.Vector2(fh * 0.12, fh * 0.72), new THREE.Vector2(fh * 0.11, fh), new THREE.Vector2(fh * 0.125, fh + 0.006)];
  const flask = new THREE.Mesh(new THREE.LatheGeometry(fprof, 24), bottleMat);
  flask.position.set(ox - 1.38, by, oz + 0.5);
  c.statics.add(flask);

  // 1만 5천 리터 정육면체(한 변 = 15 m³ 의 세제곱근) — 투명 면(바뀜) + 쇠 모서리(정적)
  const E = Math.cbrt(15);
  const cx = ox + 1.6;
  const cz = oz - 0.1;
  const cubeMat = new THREE.MeshStandardMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.22, roughness: 0.2, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(E, E, E), cubeMat);
  cube.position.set(cx, top + E / 2 + 0.004, cz); // 밑면이 무대 윗면과 같은 평면에 놓이지 않게
  cube.renderOrder = 2;
  c.kit.root.add(cube);
  const h = E / 2;
  const corners: [number, number, number][] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([cx + sx * h, top + h + sy * h, cz + sz * h]);
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 8; j++) {
      const a = corners[i]!;
      const b = corners[j]!;
      const diff = (a[0] !== b[0] ? 1 : 0) + (a[1] !== b[1] ? 1 : 0) + (a[2] !== b[2] ? 1 : 0);
      if (diff === 1) srod(c, steel, a, b, 0.025, 8);
    }
  c.kit.collider.addBox(cx, cz, h + 0.1, h + 0.1);

  // 판(다시 그림)
  let stage = 1;
  const board = new Board(1600, 1000, 3.2, 2.0, (g, w, hh) => drawBoard(g, w, hh, stage));
  const BX = ox - 3.35; // 체험 카메라에서 판 오른쪽 끝이 물병 이름표와 겹치지 않게
  const BZ = oz - 1.0;
  board.mesh.position.set(BX, 1.9, BZ);
  board.mesh.rotation.y = 0.45;
  c.kit.root.add(board.mesh);
  const back = mat(c, 'boardBack', () => new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.5, roughness: 0.5 }));
  const bw = 3.28;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.08, 0.05), back);
  mesh.position.set(BX - Math.sin(0.45) * 0.035, 1.9, BZ - Math.cos(0.45) * 0.035);
  mesh.rotation.y = 0.45;
  c.statics.add(mesh);
  for (const s of [-1, 1]) {
    const lx = BX + Math.cos(0.45) * s * 1.4 - Math.sin(0.45) * 0.07;
    const lz = BZ - Math.sin(0.45) * s * 1.4 - Math.cos(0.45) * 0.07;
    srod(c, steel, [lx, 0, lz], [lx, 0.9, lz], 0.03);
  }
  c.kit.collider.addCircle(BX, BZ, 0.6);
  // 판 양 끝(폭 3.2 m)도 막는다 — 가운데 원 하나만 있어 판 끝을 걸어서 뚫고 지나갔다
  for (const s of [-1, 1]) c.kit.collider.addCircle(BX + Math.cos(0.45) * s * 1.15, BZ - Math.sin(0.45) * s * 1.15, 0.45);

  // 이름표
  const sheet = tagSheet2(
    [
      { text: U.person, pos: [ox - 0.6, top + 1.95, oz + 0.35] },
      { text: U.bottle, pos: [ox - 1.7, by + 0.52, oz + 0.62] },
      { text: U.stops[0]!, pos: [ox - 1.32, by + 0.38, oz + 0.7] },
      { text: U.cube, pos: [cx, top + E + 0.25, cz + h] },
      { text: BIO.notes.vessel, pos: [cx, top + 0.25, cz + h + 0.06], color: 0x4aa8ff }
    ],
    0.1
  );
  c.kit.root.add(sheet);
  light(c, [ox + 0.4, 6.6, oz + 4.2], [ox + 0.6, 1.2, oz], { color: COOL, intensity: 300, angle: 0.5, lens: 'cool' });
  light(c, [BX + 1.5, 6.6, BZ + 3.2], [BX, 1.9, BZ], { color: COOL, intensity: 200, angle: 0.4, lens: 'cool' });

  // 단계마다 보이는 것: 0 = 병을 밝게·상자 흐리게, 1 = 상자, 2 = 판(상자는 옅게)
  let opTo = 0.22;
  const setStage = (i: number): void => {
    stage = i;
    opTo = i === 1 ? 0.3 : i === 2 ? 0.12 : 0.08;
    board.redraw();
  };
  const exp = new ScaleExp(setStage, () => stage);
  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt) {
      cubeMat.opacity = ease(cubeMat.opacity, opTo, dt, 4);
    },
    dispose() {
      board.dispose();
    }
  };
}
