// chip-dram-ladder 디램 세대 계단: 서 → 동으로 올라가는 큰 계단 여덟 칸(64K → 1G). 「1987」 띠를 가로질러 놓여,
// 1987 앞의 세 칸(창업 세대 색)과 뒤의 다섯 칸(다음 세대 색)이 나뉜다. 칸마다 윗면에 칩 그림(칸 격자 — 한 칸 오를 때마다 한 변 2배 = 4배).
// 「다음 세대」를 누르면 빛나는 사람이 한 칸 올라가고 그 칸의 칩이 밝아진다.

import * as THREE from 'three';
import { type Ctx, type TagBag, canvasTex, light, person, ease, EARLY_COLOR, STACK_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_H, X_1987 } from '../zone';
import { Exp, addStation } from '../exp';
import { emissive } from '../../../../musk/kit/mats';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part } from './index';

const S = TEXT.stack.ladder;
const N = S.steps.length;
const SW = 1.15; // 칸 너비(x)
const LX0 = X_1987 - 3 * SW; // 넷째 칸(4M)이 「1987」 띠에서 시작
const RISE = 0.3;
const Z0 = -13.4;
const Z1 = -10.4;
const ZM = (Z0 + Z1) / 2;
const DIE = 0.84;

export function buildLadder(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const stepE = c.P.get('cp:stepE', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9d6bf : 0x4a3a2c, roughness: 0.6, metalness: 0.1 }));
  const stepS = c.P.get('cp:stepS', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9dde3 : 0x2c4249, roughness: 0.6, metalness: 0.1 }));
  const xOf = (i: number): number => LX0 + (i + 0.5) * SW;
  const topOf = (i: number): number => RISE * (i + 1);
  for (let i = 0; i < N; i++) {
    const early = S.steps[i]!.early;
    const b = new THREE.Mesh(new THREE.BoxGeometry(SW, topOf(i), Z1 - Z0), early ? stepE : stepS);
    b.position.set(xOf(i), topOf(i) / 2, ZM);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.04, 0.03, 0.03), early ? M.glowEarly : M.glowStack);
    edge.position.set(xOf(i), topOf(i) - 0.02, Z1 + 0.016);
    c.statics.add(b, edge);
    tags.add(S.steps[i]!.name, [xOf(i), topOf(i) - 0.13, Z1 + 0.02], { color: early ? EARLY_COLOR : STACK_COLOR });
    tags.add(S.steps[i]!.date, [xOf(i), topOf(i) + 0.16, Z1 - 0.12], { color: early ? EARLY_COLOR : STACK_COLOR, pitch: 0.5 });
    if (i > 0) tags.add(S.times, [LX0 + i * SW, topOf(i) + 0.55, Z1 - 0.3], { color: CHIP_COLOR });
  }
  k.collider.addBox(LX0 + (N * SW) / 2, ZM, (N * SW) / 2 + 0.1, (Z1 - Z0) / 2 + 0.1);
  tags.add(S.eraEarly, [LX0 + 1.5 * SW, 1.6, Z1 - 0.6], { color: EARLY_COLOR });
  tags.add(S.eraStack, [LX0 + 5.5 * SW, 3.2, Z1 - 0.6], { color: STACK_COLOR });
  tags.add(S.total, [LX0 + 4 * SW, 3.75, Z1 - 0.6], { color: CHIP_COLOR });
  tags.add(S.scale, [LX0 + 6.4 * SW, 0.45, Z1 + 0.02], { color: STACK_COLOR });

  // 칩 그림(칸 격자) 아틀라스: 칸 i 는 한 변 2^(i+1) 줄
  const TS = 256;
  const atlas = canvasTex(TS * N, TS, (g) => {
    for (let i = 0; i < N; i++) {
      const x0 = i * TS;
      g.fillStyle = '#20262f';
      g.fillRect(x0, 0, TS, TS);
      const n = 2 ** (i + 1);
      const cell = (TS - 24) / n;
      g.fillStyle = S.steps[i]!.early ? '#e3a25a' : '#7cc6d6';
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          const pad = cell > 6 ? cell * 0.14 : 0;
          if (cell <= 2 && (a + b) % 2) continue;
          g.fillRect(x0 + 12 + a * cell + pad, 12 + b * cell + pad, Math.max(0.6, cell - 2 * pad), Math.max(0.6, cell - 2 * pad));
        }
      g.strokeStyle = '#c9cfd8';
      g.lineWidth = 4;
      g.strokeRect(x0 + 6, 6, TS - 12, TS - 12);
    }
  });
  atlas.anisotropy = 8;
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) {
    const geo = new THREE.PlaneGeometry(DIE, DIE);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / N);
    geo.rotateX(-Math.PI / 2);
    geo.translate(xOf(i), topOf(i) + 0.006, ZM + 0.35);
    geos.push(geo);
  }
  const dies = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.55, roughness: 0.4 }));
  dies.name = 'chip:ladderDies';
  k.root.add(dies);
  // 지금 칸 표시(빛 테) + 오르는 사람
  const hl = new THREE.Mesh(new THREE.TorusGeometry(DIE * 0.72, 0.022, 6, 4), emissive(CHIP_COLOR, c.bright ? 2.4 : 3.6));
  hl.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  k.root.add(hl);
  const climber = person(emissive(CHIP_COLOR, c.bright ? 1.2 : 2.0), 0.9);
  k.root.add(climber);

  light(c, [LX0 + 2 * SW, ROOM_H - 0.4, Z1 + 3.4], [LX0 + 2 * SW, 1.2, ZM], { intensity: 220, angle: 0.5, lens: 'warm', color: 0xfff0dc });
  light(c, [LX0 + 6 * SW, ROOM_H - 0.4, Z1 + 3.4], [LX0 + 6 * SW, 2.0, ZM], { intensity: 240, angle: 0.5, lens: 'cool', color: 0xeef6ff });

  let at = N - 1; // 걸어 다닐 때는 맨 위
  let pos = at;
  const place = (dt: number, t: number): void => {
    const prev = pos;
    pos = ease(pos, at, dt, 3.5);
    const i0 = Math.floor(pos + 1e-4);
    const f = pos - i0;
    const xa = xOf(Math.min(N - 1, i0));
    const xb = xOf(Math.min(N - 1, i0 + 1));
    const ya = topOf(Math.min(N - 1, i0));
    const yb = topOf(Math.min(N - 1, i0 + 1));
    climber.position.set(xa + (xb - xa) * f, ya + (yb - ya) * f + Math.sin(f * Math.PI) * 0.3, ZM - 0.45);
    climber.rotation.y = Math.abs(prev - pos) > 1e-3 ? Math.PI / 2 : Math.PI / 2 - 0.9 + Math.sin(t) * 0.05;
    const ai = Math.round(pos);
    hl.position.set(xOf(ai), topOf(ai) + 0.03, ZM + 0.35);
    hl.scale.setScalar(1 + Math.sin(t * 4) * 0.04);
  };
  place(0, 0);
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const showCard = (): void => {
    const s = S.steps[at]!;
    card?.set(s.cells, S.cardTitle(s.name, s.date), S.cardNote(s.kind, at));
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [LX0 + 4 * SW + 0.4, 3.0, Z1 + 6.2], target: [LX0 + 4 * SW, 1.5, ZM] },
    build(_x, p) {
      at = 0;
      card = p.card();
      showCard();
      p.button(S.next, () => {
        at = Math.min(N - 1, at + 1);
        showCard();
      }, true);
      p.button(S.first, () => {
        at = 0;
        showCard();
      });
      p.text(S.total);
    },
    update(dt, t) {
      place(dt, t);
    },
    exit() {
      card = null;
      at = N - 1;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [LX0 + 4 * SW, Z1 + 1.2], exp, reach: 3.2, bubbleY: 3.0 });
  return {
    stations: 1,
    update(dt, t) {
      if (!card) place(dt, t);
    }
  };
}
