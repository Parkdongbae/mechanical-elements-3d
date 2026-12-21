// chip-nand-flash 전원을 꺼도 남는 낸드: 낮은 무대 위 큰 단면 모형 둘 — 디램 칸(스위치 + 전하 그릇)과 플래시 칸(트랜지스터 1개,
// 절연막으로 둘러싼 전하 가두는 층). 「전원 끄기」를 누르면 디램 그릇의 전하는 새어 나가 비고 플래시 칸의 전하는 그대로 남는다.
// 무대 앞에는 낸드 줄(칸을 줄줄이 이어 한 줄을 나눠 씀) 모형.

import * as THREE from 'three';
import { type Ctx, type TagBag, boxPlinth, light, rng, ease, STACK_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_H } from '../zone';
import { Exp, addStation } from '../exp';
import type { Part } from './index';

const S = TEXT.stack.nand;
const CX = -8.3;
const CZ = -1.2;
const DY = 0.3; // 무대 높이
const XD = CX - 1.55; // 디램 칸
const XF = CX + 1.45; // 플래시 칸
const SLAB = 0.7;
const ND = 22;
const NF = 14;

export function buildNand(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  boxPlinth(c, CX, CZ + 0.3, 2.9, 1.5, DY, true, M.glowStack);
  const siMat = c.P.get('cp:siSlab', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8c97a8 : 0x5b6676, metalness: 0.35, roughness: 0.5 }));
  const oxMat = c.P.get('cp:oxSlab', () => new THREE.MeshStandardMaterial({ color: 0xb9d3e0, metalness: 0.05, roughness: 0.4 }));
  const gateMat = c.P.get('cp:gate', () => new THREE.MeshStandardMaterial({ color: 0xd9b04a, metalness: 0.3, roughness: 0.4 }));
  const dopeMat = c.P.get('cp:dope', () => new THREE.MeshStandardMaterial({ color: 0xc46a8a, metalness: 0.1, roughness: 0.5 }));
  const trapMat = c.P.get('cp:trap', () => new THREE.MeshStandardMaterial({ color: 0x3d4a5c, metalness: 0.2, roughness: 0.5 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    c.statics.add(m);
    return m;
  };
  const ZF = CZ + 0.6; // 단면 앞면
  const D = 1.2;
  const zc = ZF - D / 2;
  // ── 디램 칸: 규소 + 스위치 + 전하 그릇(앞 반을 잘라 낸 원통) ──
  add(new THREE.BoxGeometry(2.3, SLAB, D), siMat, XD, DY + SLAB / 2, zc);
  add(new THREE.BoxGeometry(0.5, 0.3, D * 0.8), gateMat, XD - 0.55, DY + SLAB + 0.19, zc);
  add(new THREE.BoxGeometry(0.56, 0.04, D * 0.8), oxMat, XD - 0.55, DY + SLAB + 0.02, zc);
  for (const dx of [-1.0, -0.1]) add(new THREE.BoxGeometry(0.38, 0.22, 0.02), dopeMat, XD + dx, DY + SLAB - 0.11, ZF + 0.011);
  const capX = XD + 0.55;
  const capY = DY + SLAB + 0.12;
  const capH = 1.55;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, capH, 40, 1, true, Math.PI / 2, Math.PI), M.metal);
  cap.material = c.P.get('cp:metal2', () => {
    const m = (M.metal as THREE.MeshStandardMaterial).clone();
    m.side = THREE.DoubleSide;
    return m;
  });
  cap.position.set(capX, capY + capH / 2, zc);
  c.statics.add(cap);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 40, 1, false, Math.PI / 2, Math.PI), M.metal, capX, capY, zc);
  add(new THREE.BoxGeometry(0.12, 0.12, 0.3), M.metal, capX - 0.25, DY + SLAB + 0.06, zc);
  // ── 플래시 칸: 규소 + 얇은 절연막 + 전하 가두는 층 + 절연막 + 조절 게이트 ──
  add(new THREE.BoxGeometry(2.3, SLAB, D), siMat, XF, DY + SLAB / 2, zc);
  for (const dx of [-0.75, 0.75]) add(new THREE.BoxGeometry(0.5, 0.22, 0.02), dopeMat, XF + dx, DY + SLAB - 0.11, ZF + 0.011);
  let y = DY + SLAB;
  const layer = (h: number, mat: THREE.Material): number => {
    add(new THREE.BoxGeometry(1.0, h, D * 0.8), mat, XF, y + h / 2, zc);
    const mid = y + h / 2;
    y += h;
    return mid;
  };
  layer(0.1, oxMat);
  const trapY = layer(0.24, trapMat);
  layer(0.16, oxMat);
  layer(0.75, gateMat);
  // ── 낸드 줄(무대 앞): 칸 8개가 한 줄을 나눠 쓴다 ──
  const sz = CZ + 1.45;
  add(new THREE.BoxGeometry(4.2, 0.12, 0.34), siMat, CX, DY + 0.06, sz);
  add(new THREE.BoxGeometry(4.4, 0.04, 0.06), M.glowStack, CX, DY + 0.14, sz + 0.12);
  for (let i = 0; i < 8; i++) {
    const x = CX - 1.75 + i * 0.5;
    add(new THREE.BoxGeometry(0.3, 0.05, 0.28), trapMat, x, DY + 0.145, sz);
    add(new THREE.BoxGeometry(0.3, 0.16, 0.28), gateMat, x, DY + 0.25, sz);
  }
  // 이름표
  tags.add(S.tags.dram, [XD, DY + 2.75, ZF + 0.05], { color: STACK_COLOR });
  tags.add(S.tags.flash, [XF, DY + 2.75, ZF + 0.05], { color: STACK_COLOR });
  tags.add(S.tags.trap, [XF + 1.15, trapY, ZF + 0.05], { color: CHIP_COLOR });
  tags.add(S.tags.insul, [XF + 1.05, trapY + 0.24, ZF + 0.05], { color: STACK_COLOR });
  tags.add(S.tags.string, [CX, DY + 0.62, sz + 0.2], { color: STACK_COLOR });
  tags.add(S.tags.scale, [CX, 0.55, CZ + 1.85], { color: STACK_COLOR, pitch: 0.4 });

  // 전하 알갱이(디램 22 + 플래시 14)
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), M.charge, ND + NF);
  k.root.add(dots);
  const r = rng(21);
  const home = Array.from({ length: ND + NF }, (_, i) =>
    i < ND
      ? new THREE.Vector3(capX + (r() - 0.5) * 0.5, capY + 0.15 + r() * (capH - 0.3), zc + (r() - 0.7) * 0.4)
      : new THREE.Vector3(XF - 0.4 + ((i - ND) % 7) * 0.135, trapY + (i - ND < 7 ? -0.05 : 0.05), zc + 0.2)
  );
  const cur = home.map((v) => v.clone());
  const scl = home.map(() => 1);
  const away = home.map((_, i) => new THREE.Vector3(capX + (r() - 0.5) * 2.2, DY + 0.1 + r() * 0.4, zc + 0.9 + r() * 0.6 + i * 0));

  light(c, [XD, ROOM_H - 0.4, ZF + 3.0], [XD, 1.6, zc], { intensity: 220, angle: 0.42, lens: 'cool', color: 0xeef6ff });
  light(c, [XF, ROOM_H - 0.4, ZF + 3.0], [XF, 1.6, zc], { intensity: 220, angle: 0.42, lens: 'cool', color: 0xeef6ff });

  let power = true;
  let f = 0; // 0 켜짐 ~ 1 디램이 다 비었음
  const m4 = new THREE.Matrix4();
  const qq = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3();
  const place = (dt: number, t: number): void => {
    f = ease(f, power ? 0 : 1, dt, power ? 3 : 0.9);
    for (let i = 0; i < ND + NF; i++) {
      if (i < ND) {
        const kk = Math.min(1, Math.max(0, f * 1.6 - (i / ND) * 0.6));
        cur[i]!.lerpVectors(home[i]!, away[i]!, kk);
        scl[i] = 1 - kk;
      }
      v.copy(cur[i]!);
      v.y += Math.sin(t * 2 + i) * 0.015;
      m4.compose(v, qq, one.setScalar(Math.max(0.001, scl[i]!)));
      dots.setMatrixAt(i, m4);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  place(0, 0);
  let mD: { set(k: number, t?: string): void } | null = null;
  let mF: { set(k: number, t?: string): void } | null = null;
  let note: HTMLElement | null = null;
  let btn: HTMLButtonElement | null = null;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [CX, 2.3, CZ + 6.4], target: [CX, 1.5, zc] },
    build(_x, p) {
      power = true;
      note = p.text(S.powerOn);
      btn = p.button(S.off, () => {
        power = !power;
        if (btn) btn.textContent = power ? S.off : S.on;
        if (note) note.textContent = power ? S.powerOn : S.powerOff;
      }, true);
      mD = p.meter(S.meterDram);
      mF = p.meter(S.meterFlash);
    },
    update(dt, t) {
      place(dt, t);
      mD?.set(1 - f, '');
      mF?.set(1, '');
    },
    exit() {
      power = true;
      mD = mF = null;
      note = null;
      btn = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [CX, CZ + 2.6], exp, reach: 3.0, bubbleY: 2.9 });
  return {
    stations: 1,
    update(dt, t) {
      if (!mD) place(dt, t);
    }
  };
}
