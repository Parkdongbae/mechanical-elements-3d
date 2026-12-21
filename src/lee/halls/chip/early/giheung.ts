// chip-giheung 기흥 1공장: 클린룸 자른 모형(사람 키 크기 — 천장 공기 거르개·구멍 난 바닥·방호복 입은 사람·장비).
// 「공기 흐름」을 켜면 천장에서 내려온 공기 줄기가 먼지를 바닥 틈으로 쓸어 내리고, 끄면 먼지가 떠돈다(사람에게서 조금씩 생김).
// 옆 판: 공사 시작 → 완성(공사 6개월) → 준공식 세 날짜.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, boxPlinth, light, person, rng, EARLY_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_H } from '../zone';
import { Exp, addStation } from '../exp';
import { emissive } from '../../../../musk/kit/mats';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import type { Part } from './index';

const S = TEXT.early.giheung;
const CX = -21.6;
const CZ = 10.6;
const RW = 4.2; // 방 너비(x)
const RD = 3.0; // 방 깊이(z)
const FY = 0.45; // 구멍 난 바닥 높이
const CY = 3.0; // 천장 거르개 높이
const ND = 90; // 먼지 알갱이 수
const NA = 48; // 공기 줄기 수

export function buildGiheung(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const x0 = CX - RW / 2;
  const x1 = CX + RW / 2;
  const z0 = CZ - RD / 2;
  const z1 = CZ + RD / 2;
  const wallMat = c.P.get('cp:cleanWall', () => new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.55, metalness: 0.05 }));
  // 바닥 아래 공간(공기가 빠지는 곳) + 구멍 난 바닥판
  const under = new THREE.Mesh(new THREE.BoxGeometry(RW, FY - 0.02, RD), c.P.get('cp:plenum', () => new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.8 })));
  under.position.set(CX, (FY - 0.02) / 2, CZ);
  c.statics.add(under);
  const grate = new THREE.Mesh(
    new THREE.BoxGeometry(RW, 0.04, RD),
    new THREE.MeshStandardMaterial({
      map: (() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 256;
        const g = cv.getContext('2d')!;
        g.fillStyle = '#cfd5db';
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#4a525c';
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) g.fillRect(i * 32 + 8, j * 32 + 8, 16, 16);
        const t = new THREE.CanvasTexture(cv);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(RW * 2, RD * 2);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
      roughness: 0.6,
      metalness: 0.3
    })
  );
  grate.position.set(CX, FY, CZ);
  k.root.add(grate);
  // 벽(북·서) + 기둥(동·남 모서리) + 천장 거르개
  const wn = new THREE.Mesh(new THREE.BoxGeometry(RW, CY + 0.3 - FY, 0.08), wallMat);
  wn.position.set(CX, (CY + 0.3 + FY) / 2, z0);
  const ww = new THREE.Mesh(new THREE.BoxGeometry(0.08, CY + 0.3 - FY, RD), wallMat);
  ww.position.set(x0, (CY + 0.3 + FY) / 2, CZ);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, CY + 0.3, 0.1), M.frame);
  post.position.set(x1, (CY + 0.3) / 2, z1);
  c.statics.add(wn, ww, post);
  const ceilBox = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.1, 0.3, RD + 0.1), wallMat);
  ceilBox.position.set(CX, CY + 0.15, CZ);
  c.statics.add(ceilBox);
  const filterMat = c.P.get('cp:filter', () => emissive(0xf4f7ff, c.bright ? 1.2 : 1.8));
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.84), filterMat);
      f.rotation.x = Math.PI / 2;
      f.position.set(x0 + 0.55 + i * 1.03, CY - 0.005, z0 + 0.52 + j * 0.98);
      c.statics.add(f);
    }
  k.collider.addBox(CX, CZ, RW / 2 + 0.1, RD / 2 + 0.1);
  // 방호복 입은 사람 둘 + 장비
  const suit = c.P.get('cp:suit', () => new THREE.MeshStandardMaterial({ color: 0xf3f5f7, roughness: 0.75 }));
  for (const [px, pz, yaw] of [
    [CX - 0.9, CZ - 0.2, 0.6],
    [CX + 0.7, CZ + 0.5, -0.9]
  ] as const) {
    const p = person(suit, 1.7);
    p.position.set(px, FY + 0.02, pz);
    p.rotation.y = yaw;
    c.statics.add(p);
  }
  const tool = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.8), c.P.get('cp:tool', () => new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.4, roughness: 0.4 })));
  tool.position.set(CX + 0.6, FY + 0.65, z0 + 0.5);
  const toolWin = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), c.M.charge);
  toolWin.position.set(CX + 0.6, FY + 0.95, z0 + 0.905);
  c.statics.add(tool, toolWin);
  tags.add(S.tags.filter, [CX, CY + 0.5, z1 + 0.06], { color: EARLY_COLOR });
  tags.add(S.tags.floor, [CX - 0.6, 0.22, z1 + 0.1], { color: EARLY_COLOR });
  tags.add(S.tags.suit, [CX - 0.9, FY + 2.0, CZ - 0.1], { color: EARLY_COLOR });
  tags.add(S.tags.cut, [x1 + 0.35, CY + 0.55, CZ], { color: EARLY_COLOR, yaw: Math.PI / 2 });

  // 공기 줄기(아래로 흐르는 가는 빛줄) — 켰을 때만
  const airMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x4a90c8 : 0xbfe6ff, transparent: true, opacity: c.bright ? 0.55 : 0.4, depthWrite: false });
  const air = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.42, 0.012), airMat, NA);
  const ar = rng(5);
  const airP = Array.from({ length: NA }, () => [x0 + 0.3 + ar() * (RW - 0.6), FY + ar() * (CY - FY), z0 + 0.3 + ar() * (RD - 0.6)] as [number, number, number]);
  k.root.add(air);
  // 먼지(작은 빛 알갱이)
  const dustMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x8a5a20 : 0xffd27a });
  const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.028, 0), dustMat, ND);
  const dr = rng(11);
  const dustP = Array.from({ length: ND }, () => ({ x: x0 + 0.3 + dr() * (RW - 0.6), y: FY + 0.2 + dr() * (CY - FY - 0.4), z: z0 + 0.3 + dr() * (RD - 0.6), vx: 0, vy: 0, vz: 0, on: true }));
  k.root.add(dust);

  // 날짜 판(동쪽 앞, 비스듬히)
  const bd = new Board(1024, 560, 2.2, 1.2, (g, w, h) => {
    g.fillStyle = '#0e1219';
    roundRect(g, 0, 0, w, h, 22);
    g.fill();
    g.fillStyle = css(EARLY_COLOR);
    g.fillRect(0, 0, w, 10);
    g.font = `900 46px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(S.title, 40, 36);
    S.dates.forEach((d, i) => {
      const y = 140 + i * 130;
      g.fillStyle = css(i === 1 ? CHIP_COLOR : EARLY_COLOR);
      g.beginPath();
      g.arc(70, y + 36, 18, 0, Math.PI * 2);
      g.fill();
      if (i < 2) g.fillRect(67, y + 54, 6, 94);
      g.font = `900 42px ${FONT}`;
      g.fillText(d.d, 112, y + 10);
      g.fillStyle = '#dfe5ec';
      g.font = `700 38px ${FONT}`;
      g.fillText(d.t, 430, y + 14);
    });
  });
  const bx = CX + 3.5;
  const bz = CZ + 1.4;
  bd.mesh.position.set(bx, 1.55, bz);
  bd.mesh.rotation.y = 0.55;
  k.root.add(bd.mesh);
  const bback = new THREE.Mesh(new THREE.BoxGeometry(2.28, 1.28, 0.04), M.frame);
  bback.position.set(bx - Math.sin(0.55) * 0.03, 1.55, bz - Math.cos(0.55) * 0.03);
  bback.rotation.y = 0.55;
  const bleg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), M.frame);
  bleg.position.set(bx - Math.sin(0.55) * 0.06, 0.475, bz - Math.cos(0.55) * 0.06);
  c.statics.add(bback, bleg);
  boxPlinth(c, bx - Math.sin(0.55) * 0.06, bz - Math.cos(0.55) * 0.06, 0.3, 0.2, 0.08, true, M.glowEarly);

  light(c, [CX + 2.6, ROOM_H - 0.4, CZ + 3.2], [CX, 1.4, CZ], { intensity: 230, angle: 0.5, lens: 'warm', color: 0xffe2c0 });
  light(c, [bx + 1.5, ROOM_H - 0.4, bz + 1.5], [bx, 1.5, bz], { intensity: 110, angle: 0.3, lens: 'warm', color: 0xffe2c0 });

  // ── 움직임 ──
  let airOn = true;
  let level = 0; // 공기 줄기 보이기 0~1
  const m4 = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const people: [number, number][] = [
    [CX - 0.9, CZ - 0.2],
    [CX + 0.7, CZ + 0.5]
  ];
  let spawnT = 0;
  let meter: { set(k: number, t?: string): void } | null = null;
  let note: HTMLElement | null = null;
  let t0 = 0;
  const step = (dt: number, t: number): void => {
    level += ((airOn ? 1 : 0) - level) * Math.min(1, dt * 3);
    for (let i = 0; i < NA; i++) {
      const p = airP[i]!;
      p[1] -= dt * 1.6 * level;
      if (p[1] < FY + 0.2) p[1] = CY - 0.2;
      m4.makeTranslation(p[0], p[1], p[2]);
      if (level < 0.05) m4.copy(hide);
      air.setMatrixAt(i, m4);
    }
    air.instanceMatrix.needsUpdate = true;
    airMat.opacity = (c.bright ? 0.55 : 0.4) * level;
    // 사람에게서 먼지가 조금씩 생긴다(방호복이 줄여 주지만 0은 아니다)
    spawnT += dt;
    if (spawnT > (airOn ? 1.2 : 0.35)) {
      spawnT = 0;
      const d = dustP.find((q) => !q.on);
      if (d) {
        const [px, pz] = people[Math.floor(Math.random() * 2)]!;
        Object.assign(d, { x: px + (Math.random() - 0.5) * 0.3, y: FY + 0.8 + Math.random() * 0.8, z: pz + (Math.random() - 0.5) * 0.3, vx: 0, vy: 0, vz: 0, on: true });
      }
    }
    let n = 0;
    dustP.forEach((d, i) => {
      if (d.on) {
        // 떠돌기 + 공기 흐름(아래로)
        d.vx += (Math.sin(t * 0.9 + i) * 0.08 - d.vx) * dt;
        d.vz += (Math.cos(t * 0.7 + i * 1.3) * 0.08 - d.vz) * dt;
        d.vy += (Math.sin(t * 0.5 + i * 0.7) * 0.05 - 0.9 * level - d.vy) * dt * 2;
        d.x = Math.min(x1 - 0.15, Math.max(x0 + 0.15, d.x + d.vx * dt));
        d.z = Math.min(z1 - 0.15, Math.max(z0 + 0.15, d.z + d.vz * dt));
        d.y = Math.min(CY - 0.1, d.y + d.vy * dt);
        if (d.y < FY + 0.02) {
          if (level > 0.3) d.on = false; // 바닥 틈으로 빠져나감
          else {
            d.y = FY + 0.03;
            d.vy = Math.abs(d.vy) * 0.3;
          }
        }
      }
      if (d.on) {
        n++;
        m4.makeTranslation(d.x, d.y, d.z);
      } else m4.copy(hide);
      dust.setMatrixAt(i, m4);
    });
    dust.instanceMatrix.needsUpdate = true;
    if (meter && t - t0 > 0.2) {
      t0 = t;
      meter.set(n / ND, `${n}`);
    }
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [CX + 3.4, 2.6, CZ + 4.2], target: [CX - 0.1, 1.6, CZ] },
    build(_x, p) {
      // 처음엔 꺼 두고 먼지가 떠도는 것부터 보인다
      airOn = false;
      for (const d of dustP) if (!d.on && Math.random() < 0.7) Object.assign(d, { x: x0 + 0.3 + Math.random() * (RW - 0.6), y: FY + 0.3 + Math.random() * 2, z: z0 + 0.3 + Math.random() * (RD - 0.6), on: true });
      note = p.text(S.airOff);
      const b = p.button(S.air, () => {
        airOn = !airOn;
        b.classList.toggle('mk-btn-primary', airOn);
        if (note) note.textContent = airOn ? S.airOn : S.airOff;
      });
      meter = p.meter(S.meter);
    },
    exit() {
      airOn = true;
      meter = null;
      note = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [x1 + 1.0, CZ - 0.3], exp, reach: 2.8, bubbleY: 2.6 });
  return { stations: 1, update: step };
}
