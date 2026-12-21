// chip-v-nand 아파트처럼 쌓는 V낸드: 같은 바닥 넓이의 「단층집」(평면 낸드 — 한 층에 칸 3×3)과 「아파트」(층을 최대 24단까지 쌓음).
// 「층 수」 손잡이로 층을 쌓고, 「구멍 뚫기」를 누르면 쌓은 층을 위에서 아래로 가르는 구멍 기둥이 내려오고 층마다 구멍 둘레에 칸이 생긴다.
// 층을 먼저 모두 쌓은 뒤 구멍을 한꺼번에 뚫는다 — 층 수를 바꾸면 구멍은 다시 뚫어야 한다.

import * as THREE from 'three';
import { type Ctx, type TagBag, boxPlinth, light, ease, STACK_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_H, ROOM_D } from '../zone';
import { Exp, addStation } from '../exp';
import type { Part } from './index';

const S = TEXT.stack.vnand;
const HX = -2.7; // 단층집
const AX = 1.3; // 아파트
const CZ = -1.6;
const FP = 1.8; // 바닥 한 변
const BASE = 0.45;
const LAY = 0.11; // 층 간격
const LH = 0.06; // 층 두께
const NL = 24;
const G = 3; // 구멍 3×3

export function buildVnand(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const layerA = c.P.get('cp:layA', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7f8fa3 : 0x56657a, metalness: 0.3, roughness: 0.45 }));
  // 단층집: 받침 + 한 층 + 칸 3×3
  boxPlinth(c, HX, CZ, FP / 2 + 0.1, FP / 2 + 0.1, BASE, true, M.glowStack);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(FP, LH, FP), layerA);
  plate.position.set(HX, BASE + LH / 2, CZ);
  c.statics.add(plate);
  const sp = FP / G;
  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(sp * 0.55, 0.08, sp * 0.55), M.charge);
      cell.position.set(HX - FP / 2 + sp * (i + 0.5), BASE + LH + 0.04, CZ - FP / 2 + sp * (j + 0.5));
      c.statics.add(cell);
    }
  // 단층집 기둥 넷(집 꼴)
  const roofMat = c.P.get('cp:roofLine', () => new THREE.MeshStandardMaterial({ color: 0xc9cfd6, metalness: 0.6, roughness: 0.3 }));
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), roofMat);
    p.position.set(HX + (dx * FP) / 2, BASE + 0.275, CZ + (dz * FP) / 2);
    c.statics.add(p);
  }

  // 아파트: 받침 + 층(인스턴스) + 구멍 기둥 + 구멍 둘레 칸
  boxPlinth(c, AX, CZ, FP / 2 + 0.1, FP / 2 + 0.1, BASE, true, M.glowStack);
  const layers = new THREE.InstancedMesh(new THREE.BoxGeometry(FP, LH, FP), layerA, NL);
  const holeMat = c.P.get('cp:hole', () => new THREE.MeshStandardMaterial({ color: 0x1c222b, metalness: 0.3, roughness: 0.5 }));
  const holes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 16), holeMat, G * G);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.13, 0.03, 6, 16), M.charge, G * G * NL);
  k.root.add(layers, holes, rings);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 1, 0.05), roofMat, 4);
  k.root.add(posts);
  k.collider.addBox(AX, CZ, FP / 2 + 0.2, FP / 2 + 0.2);
  tags.add(S.tags.house, [HX, BASE + 1.55, CZ + FP / 2 + 0.06], { color: STACK_COLOR });
  tags.add(S.tags.apt, [AX, BASE + NL * LAY + 0.55, CZ + FP / 2 + 0.06], { color: STACK_COLOR });
  tags.add(S.tags.same, [(HX + AX) / 2, 0.32, CZ + FP / 2 + 0.2], { color: STACK_COLOR });
  tags.add(S.tags.scale, [(HX + AX) / 2, 0.15, CZ + FP / 2 + 0.2], { color: STACK_COLOR });
  tags.add(S.tags.hole, [AX + FP / 2 + 0.9, BASE + NL * LAY * 0.75, CZ + 0.3], { color: CHIP_COLOR, yaw: -0.4 });
  tags.add(S.tags.cell, [AX + FP / 2 + 0.85, BASE + NL * LAY * 0.45, CZ + 0.3], { color: CHIP_COLOR, yaw: -0.4 });
  // 벽 패널 7(남쪽 벽)
  k.panel({ title: S.wall.title, body: S.wall.body, kicker: S.wall.kicker, color: STACK_COLOR, pos: [-10.15, ROOM_D / 2 - 0.08], rotY: Math.PI, width: 3.0, y: 1.85, ratio: 0.5 });

  light(c, [HX, ROOM_H - 0.4, CZ + 3.2], [HX, 0.8, CZ], { intensity: 160, angle: 0.36, lens: 'cool', color: 0xeef6ff });
  light(c, [AX, ROOM_H - 0.4, CZ + 3.4], [AX, 1.7, CZ], { intensity: 260, angle: 0.42, lens: 'cool', color: 0xeef6ff });

  let n = NL; // 목표 층 수
  let shown = NL;
  let drill = 1; // 0 없음 ~ 1 다 뚫음
  let drillT = 1;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qr = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const place = (dt: number): void => {
    shown = ease(shown, n, dt, 5);
    drill = ease(drill, drillT, dt, drillT > drill ? 1.6 : 6);
    const top = BASE + shown * LAY;
    for (let i = 0; i < NL; i++) {
      const k2 = Math.min(1, Math.max(0, shown - i));
      if (k2 < 0.01) m4.makeScale(0, 0, 0);
      else m4.compose(v.set(AX, BASE + i * LAY + LH / 2 + (1 - k2) * 0.6, CZ), q, s.set(1, 1, 1));
      layers.setMatrixAt(i, m4);
    }
    layers.instanceMatrix.needsUpdate = true;
    // 구멍: 맨 위에서 아래로 내려간다
    const depth = (top - BASE) * drill;
    for (let i = 0; i < G; i++)
      for (let j = 0; j < G; j++) {
        const hx = AX - FP / 2 + sp * (i + 0.5);
        const hz = CZ - FP / 2 + sp * (j + 0.5);
        m4.compose(v.set(hx, top + 0.02 - depth / 2, hz), q, s.set(1, Math.max(1e-3, depth + 0.04), 1));
        holes.setMatrixAt(i * G + j, m4);
        for (let l = 0; l < NL; l++) {
          const ly = BASE + l * LAY + LH / 2;
          const on = l < Math.round(shown) && ly > top - depth;
          m4.compose(v.set(hx, ly, hz), qr, s.setScalar(on ? 1 : 1e-3));
          rings.setMatrixAt((i * G + j) * NL + l, m4);
        }
      }
    holes.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
    // 모서리 기둥(아파트 꼴)
    for (let p = 0; p < 4; p++) {
      const dx = p % 2 ? 1 : -1;
      const dz = p < 2 ? -1 : 1;
      m4.compose(v.set(AX + (dx * FP) / 2, (BASE + top) / 2 + 0.05, CZ + (dz * FP) / 2), q, s.set(1, Math.max(0.01, top - BASE + 0.1), 1));
      posts.setMatrixAt(p, m4);
    }
    posts.instanceMatrix.needsUpdate = true;
  };
  place(0);
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let note: HTMLElement | null = null;
  const showCard = (): void => card?.set(S.layerFmt(n), S.cells(n), '');
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [-0.6, 2.6, CZ + 6.4], target: [-0.6, 1.5, CZ] },
    build(_x, p) {
      n = 1;
      drillT = 0;
      card = p.card();
      showCard();
      p.slider({ label: S.layers, min: 1, max: NL, step: 1, value: 1, format: (x) => S.layerFmt(x), onInput: (x) => {
        n = x;
        if (drillT > 0) {
          drillT = 0;
          if (note) note.textContent = S.drillFirst;
        }
        showCard();
      } });
      p.button(S.drill, () => {
        drillT = 1;
        if (note) note.textContent = S.drillDone;
      }, true);
      note = p.text(S.drillFirst);
    },
    update(dt) {
      place(dt);
    },
    exit() {
      card = null;
      note = null;
      n = NL;
      drillT = 1;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [-0.6, CZ + 2.4], exp, reach: 3.0, bubbleY: 3.4 });
  return {
    stations: 1,
    update(dt) {
      if (!card) place(dt);
    }
  };
}
