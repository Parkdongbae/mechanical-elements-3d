// ★ solve-bridge 「문제 해결 과정 따라 만들기: 종이 다리」(주인) — 시험실 겉모습(북쪽 벽 앞: 창 안 작은 종이 다리, 문, 간판, 다리 사진 두 장)과 등록.
// 체험 진행은 lab.ts, 장면(방 밖 따로 지은 시험실)은 scene.ts, 휨 셈은 sim.ts, 게시판 그림은 draw.ts, 글은 data.ts BRIDGE.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, C_COLOR, SV_COLOR, addStatic, addStation, light, photoAt, setHook, tag } from '../common';
import { BRIDGE as T, TEXT } from '../data';
import { LAB_FRONT, LAB_W, LAB_X, ROOM_D, type Slot } from '../zone';
import { warmIsolated } from '../../warm';
import { ORIGIN, PaperBridge, buildLabScene } from './scene';
import { BridgeLab } from './lab';

export function buildLab(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const F = LAB_FRONT;
  const back = -ROOM_D / 2;
  const depth = F - back;
  const top = 3.1;
  const wall = c.P.get('sv:labOut', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9e1f0 : 0x4a4256, roughness: 0.9 }));
  const b = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): void => void addStatic(c, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  // 앞면(창 자리를 비운 네 조각) — 창 x −1.05~1.25, y 0.95~2.35
  const wx0 = LAB_X - 1.05;
  const wx1 = LAB_X + 1.25;
  const x0 = LAB_X - LAB_W / 2;
  const x1 = LAB_X + LAB_W / 2;
  b(wx0 - x0, top, 0.12, (x0 + wx0) / 2, top / 2, F - 0.06, wall);
  b(x1 - wx1, top, 0.12, (x1 + wx1) / 2, top / 2, F - 0.06, wall);
  b(wx1 - wx0, 0.95, 0.12, (wx0 + wx1) / 2, 0.475, F - 0.06, wall);
  b(wx1 - wx0, top - 2.35, 0.12, (wx0 + wx1) / 2, (top + 2.35) / 2, F - 0.06, wall);
  for (const x of [x0 + 0.06, x1 - 0.06]) b(0.12, top, depth - 0.12, x, top / 2, back + (depth - 0.12) / 2, wall);
  b(LAB_W + 0.16, 0.1, depth + 0.08, LAB_X, top + 0.05, back + depth / 2 + 0.04, M.woodDark);
  b(LAB_W, 0.1, 0.02, LAB_X, 0.05, F + 0.01, M.woodDark);
  // 창틀
  const wc = (wx0 + wx1) / 2;
  const ww = wx1 - wx0;
  for (const y of [0.95, 2.35]) b(ww + 0.12, 0.08, 0.2, wc, y, F - 0.04, M.wood);
  for (const x of [wx0, wx1]) b(0.08, 1.48, 0.2, x, 1.65, F - 0.04, M.wood);
  // 창 안: 뒤 판과 선반, 두 책상과 종이 다리 작은 모형
  b(ww + 0.1, 1.5, 0.04, wc, 1.65, F - 1.12, M.cork);
  b(ww + 0.1, 0.05, 1.0, wc, 0.97, F - 0.62, M.ply);
  for (const d of [-1, 1]) b(0.6, 0.3, 0.5, wc + d * 0.8, 1.145, F - 0.55, M.wood);
  const pb = new PaperBridge(c);
  pb.build({ form: 'truss', fold: false, tri: false }, 'done');
  pb.group.scale.setScalar(0.84);
  pb.group.position.set(wc, 1.297, F - 0.55);
  pb.group.updateMatrixWorld(true);
  for (const m of [...pb.group.children]) {
    m.applyMatrix4(pb.group.matrixWorld);
    c.statics.add(m);
  }
  for (let i = 0; i < 3; i++) addStatic(c, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20), M.steel, wc, 1.33 + i * 0.054, F - 0.55);
  // 문(시험실 들어가기)
  const dx = (wx1 + x1) / 2 + 0.05;
  b(1.16, 2.3, 0.05, dx, 1.15, F + 0.01, M.woodDark);
  b(1.0, 2.2, 0.05, dx, 1.12, F + 0.03, M.purple);
  b(0.06, 0.16, 0.06, dx - 0.4, 1.05, F + 0.08, M.steel);
  // 간판
  const sign = tag(TEXT.labTag, 0.3, SV_COLOR);
  sign.position.set(LAB_X, top + 0.36, F + 0.04);
  c.kit.root.add(sign);
  tags.add(T.verb, [dx, 1.75, F + 0.07], { color: C_COLOR });
  // 다리 사진 두 장(왼쪽 벽면)
  const px = (x0 + wx0) / 2 - 0.02;
  photoAt(c, 'solve-truss-bridge', [px, 2.2, F + 0.03], 0, 0.95);
  photoAt(c, 'solve-spaghetti-bridge', [px, 0.92, F + 0.03], 0, 1.2);
  light(c, [LAB_X, 4.6, F + 3.4], [wc, 1.4, F - 0.4], { angle: 0.55 });
  c.kit.collider.addBox(LAB_X, back + depth / 2, LAB_W / 2, depth / 2 + 0.05);

  const scene = buildLabScene(c);
  c.kit.root.add(scene.group);
  const lab = new BridgeLab(scene);
  addStation(c, { id: s.id, title: T.title, pos: s.pos, exp: lab, desc: T.desc, reach: 2.6, bubbleY: 2.6, verb: T.verb });
  // 처음 들어갈 때 화면이 멈추지 않게 시험실 장면을 미리 엮어 둔다. 종이 다리 재질도 함께 엮이게 다리를 하나 지어 둔다(들어가면 지운다)
  scene.bridge.build({ form: 'box', fold: true, tri: true }, 'done');
  let frames = 0;
  let gone = false;
  return {
    update() {
      if (frames < 3 && ++frames === 3 && !lab.isOpen())
        warmIsolated(c.kit, scene.group, { pos: [ORIGIN.x, 2.2, ORIGIN.z + 4.2], target: [ORIGIN.x, 1.6, ORIGIN.z - 1] }, () => !gone && !lab.isOpen());
    },
    dispose() {
      gone = true;
      setHook('__solveBridge', null);
    }
  };
}
