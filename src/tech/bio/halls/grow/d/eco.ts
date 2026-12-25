// grow-eco 「재료 넣고 물 맑히기」 — 왼쪽: 풀·잎을 발효 통에 넣으면 작은 생물이 바꿔 가스가 되고 저장고(위로 떠오르는 통)가 한 칸씩 오른다. 세 칸이면 불꽃을 켠다.
// 오른쪽: 더러운 물 통(흙이 아니라 작은 생물이 바꿀 수 있는 더러움)의 물을 두 길 가운데 하나로 보낸다 — 앞쪽 곧은 도랑(그냥 내보내기) 또는 뒤쪽 정화 칸(자갈에 붙은 작은 생물 + 갈대).
// 정화 칸에 이어도 빠르게 흘리면 덜 맑아진다. 맑기·칸 수는 체험용이다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, dimIf, ease, el, photoStand, plinthFor, rng, D_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Flame, FlowDots, Lab, SMALL, Swarm, addPaint, addRow, bar, boxG, cylG, inCan, localGroup, paint, paintAll, paintG, pickSeg, rodG, tubeG, worldOf } from '../kit';
import { reedG } from '../plants';

const D = EXP.eco;
const L = STATIONS['grow-eco'].labels;
const TX = -0.98; // 발효 통
const HX = -0.42; // 가스 저장고
const TZ = 0.1;
const MAX = 4;
/** 물방울 색: 흙탕물 → 맑은 물(재질 M.inst 가 어두운 모드에서 알아서 낮춘다) */
const DROP0 = new THREE.Color(0x8a6438);
const DROP1 = new THREE.Color(0x58b8e0);

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const r = rng(19);

  // ── 왼쪽: 발효 통 · 가스 관 · 저장고 · 불꽃 ──
  const tank = new THREE.Mesh(cylG(0.24, 0.5, 'y', TX, 0.27, TZ, 32), M.glass);
  tank.renderOrder = 4;
  g.add(tank);
  const mash = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 1, 30).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: dimIf(0x7b7a3a, c.bright, 0.4), transparent: true, opacity: 0.95, depthWrite: false }));
  mash.position.set(TX, 0.03, TZ);
  mash.renderOrder = 2;
  g.add(mash);
  addPaint(
    s,
    top,
    paint(0x4a7f86, cylG(0.26, 0.03, 'y', TX, 0.015, TZ, 32), cylG(0.26, 0.03, 'y', TX, 0.53, TZ, 32), cylG(0.09, 0.06, 'y', TX - 0.08, 0.57, TZ, 20)),
    // 저장고 물통과 기둥
    paint(0x6a7f86, cylG(0.19, 0.26, 'y', HX, 0.13, TZ, 30), ...[0, 1, 2].map((i) => rodG([HX + Math.sin(i * 2.094 + 0.5) * 0.2, 0, TZ + Math.cos(i * 2.094 + 0.5) * 0.2], [HX + Math.sin(i * 2.094 + 0.5) * 0.2, 0.74, TZ + Math.cos(i * 2.094 + 0.5) * 0.2], 0.011, 6))),
    paint(0xd8a83a, tubeG([[TX + 0.1, 0.55, TZ], [TX + 0.12, 0.7, TZ], [-0.68, 0.72, TZ - 0.02], [-0.66, 0.3, TZ - 0.02], [HX - 0.17, 0.12, TZ]], 0.013, 50)),
    // 불꽃 자리
    paint(0x4a4f55, cylG(0.06, 0.08, 'y', -0.1, 0.04, 0.42, 20), rodG([HX + 0.16, 0.04, TZ + 0.1], [-0.12, 0.04, 0.4], 0.012, 6))
  );
  // 떠오르는 통: 가장 높이 올라도 아래 끝이 물통 속에 잠겨 있다. 칸 눈금 셋
  const bell = new THREE.Mesh(paintAll([paintG(cylG(0.165, 0.4, 'y', 0, 0.2, 0, 30), 0xe0b44a), paint(0x8a5c20, ...[0.17, 0.24, 0.31].map((y) => cylG(0.167, 0.008, 'y', 0, y, 0, 30)))]), M.vc);
  g.add(bell);
  const flame = new Flame(5, 0.035, 0.16);
  flame.mesh.position.set(-0.1, 0.08, 0.42);
  g.add(flame.mesh);
  const bugs = new Swarm(40, 0.011, M.microbe, inCan(0.2, 0.06, 0.38, TX, TZ), 0.012, 1.6);
  bugs.mesh.renderOrder = 3;
  const gas = new FlowDots([[TX + 0.1, 0.4, TZ], [TX + 0.1, 0.55, TZ], [TX + 0.12, 0.71, TZ + 0.02], [-0.68, 0.73, TZ], [-0.655, 0.3, TZ], [HX - 0.17, 0.13, TZ + 0.02]], 14, 0.017, M.pollen);
  g.add(bugs.mesh, gas.mesh);
  // 던져 넣는 재료: 풀 다발 / 돌
  const grass = new THREE.Mesh(paint(0x8fae3e, ...Array.from({ length: 12 }, () => rodG([(r() - 0.5) * 0.08, (r() - 0.5) * 0.04, -0.09], [(r() - 0.5) * 0.1, (r() - 0.5) * 0.05, 0.09], 0.008, 5))), M.vc);
  const stone = new THREE.Mesh(paint(0x9a948a, new THREE.DodecahedronGeometry(0.055)), M.vc);
  g.add(grass, stone);

  // ── 오른쪽: 흙탕물 통 → 두 길 → 나온 물 통 ──
  const MX = 0.24;
  const OX = 1.12;
  const trough = (x0: number, x1: number, z: number, w: number, h: number): THREE.BufferGeometry[] => {
    const x = (x0 + x1) / 2;
    const len = x1 - x0;
    return [boxG(len, 0.02, w, x, 0.01, z), boxG(len, h, 0.02, x, h / 2, z - w / 2), boxG(len, h, 0.02, x, h / 2, z + w / 2)];
  };
  addPaint(
    s,
    top,
    paint(0x8a8478, ...trough(MX - 0.13, MX + 0.13, 0.1, 0.86, 0.2), boxG(0.02, 0.2, 0.86, MX - 0.13, 0.1, 0.1), ...trough(OX - 0.12, OX + 0.12, 0.1, 0.86, 0.14), boxG(0.02, 0.14, 0.86, OX + 0.12, 0.07, 0.1)),
    paint(0xa49c8e, ...trough(MX + 0.13, OX - 0.12, 0.4, 0.14, 0.1), ...trough(MX + 0.13, OX - 0.12, -0.1, 0.4, 0.17)),
    // 정화 칸: 자갈
    paint(0xb8ad97, ...Array.from({ length: 90 }, () => new THREE.IcosahedronGeometry(0.02 + r() * 0.014, 0).translate(MX + 0.17 + r() * 0.55, 0.03 + r() * 0.07, -0.27 + r() * 0.34))),
    reedG(0.42, 9, 0.2, 4).translate(0.55, 0.07, -0.1),
    reedG(0.46, 9, 0.2, 9).translate(0.8, 0.07, -0.12)
  );
  const mudC = dimIf(0x8a6438, c.bright, 0.5);
  const clearC = dimIf(0x58b8e0, c.bright, 0.5);
  const waterMat = (col: THREE.Color): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: col.clone(), roughness: 0.25, transparent: true, opacity: 0.88 });
  const mud = new THREE.Mesh(boxG(0.24, 0.13, 0.82, MX, 0.085, 0.1), waterMat(mudC));
  const outM = waterMat(mudC);
  const out = new THREE.Mesh(boxG(0.22, 1, 0.82, 0, 0.5, 0), outM);
  out.position.set(OX, 0.02, 0.1);
  g.add(mud, out);
  const paths: Pt[][] = [
    [[MX, 0.16, 0.4], [MX + 0.14, 0.08, 0.4], [OX - 0.14, 0.06, 0.4], [OX, 0.05, 0.38]],
    [[MX, 0.16, -0.1], [MX + 0.16, 0.14, -0.08], [0.68, 0.12, -0.02], [OX - 0.14, 0.12, -0.06], [OX, 0.05, 0]]
  ];
  const drops = paths.map((p, k) => {
    // 물방울은 가며 색이 바뀐다: 정화 칸 길만 갈색 → 맑은 파랑
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), M.inst, 30);
    m.frustumCulled = false;
    m.name = `grow:drops${k}`;
    g.add(m);
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < p.length; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(...p[i - 1]!), new THREE.Vector3(...p[i]!)));
    return { m, curve };
  });
  const bedBugs = new Swarm(36, 0.009, M.microbe, (i) => [MX + 0.18 + ((i * 0.618) % 1) * 0.54, 0.115 + (i % 3) * 0.008, -0.26 + ((i * 0.414) % 1) * 0.34], 0.006, 1.6);
  g.add(bedBugs.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: D_COLOR });
  tg(L.tank!, TX - 0.04, 0.06, 0.5);
  tg(L.gas!, HX - 0.02, 0.05, 0.62);
  tg(L.mud!, 0.24, 0.1, 0.62);
  tg(L.clear!, 1.1, 0.07, 0.62);
  tg(L.bed!, 0.68, 0.68, -0.1);
  photoStand(c, s, top, { lx: -0.72, lz: -0.6, y: 1.06, width: 0.6, index: 0 });
  photoStand(c, s, top, { lx: 0.72, lz: -0.66, y: 1.06, width: 0.56, index: 1 });

  // ── 상태 ──
  let mat = 0;
  let path = 0;
  let fast = 0;
  let loads = 0;
  let fuel = 0;
  let clean = 0; // 나온 물의 맑기(0~1)
  let bestW = false;
  let load: { t: number; kind: number } | null = null;
  let send: { t: number } | null = null;
  let off = 0;
  let gk = 0;
  let ck = 0.1;
  let lvl = 0.05;
  let segs: Seg[] = [];
  let gasB: Bar | null = null;
  let cleanB: Bar | null = null;
  let tip: HTMLElement | null = null;

  const sync = (): void => {
    segs[0]?.set(mat);
    segs[1]?.set(path);
    segs[2]?.set(fast);
    if (tip) tip.textContent = lab.easy ? (fuel < 3 ? D.tips[0]! : bestW ? '' : D.tips[1]!) : '';
  };
  const start = (): void => {
    mat = path = fast = loads = fuel = 0;
    clean = 0;
    bestW = false;
    load = send = null;
    sync();
  };
  const touch = (): void => {
    lab.user();
    lab.res?.set('', '');
  };
  const both = (line: string): void => {
    if (fuel >= 3 && bestW) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('ok', line);
    sync();
  };
  const doLoad = (): void => {
    if (load || send) return;
    if (fuel >= 3) return void lab.res?.set('info', D.full);
    if (!lab.easy && loads >= MAX) return void lab.res?.set('bad', D.badOut);
    loads++;
    load = { t: 0, kind: mat };
    lab.res?.set('info', mat === 0 ? D.working : '');
  };
  const doSend = (): void => {
    if (load || send) return;
    send = { t: 0 };
    clean = 0;
    lab.res?.set('info', D.sending);
  };
  const endLoad = (kind: number): void => {
    if (kind === 1) return void lab.res?.set('bad', !lab.easy && loads >= MAX && fuel < 3 ? D.badOut : D.badStone);
    fuel++;
    if (fuel >= 3) both(D.fuelDone);
    else lab.res?.set('info', fill(D.okLoad, { 수: fuel }));
  };
  const endSend = (): void => {
    clean = path === 0 ? 0.05 : fast ? 0.5 : 1;
    if (path === 0) return void lab.res?.set('bad', D.badPath);
    if (fast) return void lab.res?.set('bad', D.badFast);
    bestW = true;
    both(D.waterDone);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-eco'],
    exp: D,
    notes: ['exp', RULE, BIG, 'simple'],
    view: { pos: W(0.05, 1.65, 2.75), target: W(0.02, 0.4, 0.05) },
    bubbleY: top + 1.75,
    controls: (p) => {
      tip = p.body.appendChild(el('p', 'gw-tip'));
      const a = pickSeg(p, D.fuel, D.mats, 'mat', (i) => (touch(), (mat = i)));
      addRow(p, btn(D.load, 'load', () => (touch(), doLoad()), 'mk-btn mk-btn-primary'));
      gasB = bar(p.body, D.gas, '#d8a83a');
      const b = pickSeg(p, D.water, D.paths, 'path', (i) => (touch(), (path = i)));
      const q = pickSeg(p, D.speed, D.speeds, 'speed', (i) => (touch(), (fast = i)));
      addRow(p, btn(D.send, 'send', () => (touch(), doSend()), 'mk-btn mk-btn-primary'));
      cleanB = bar(p.body, D.clean, '#4aa8d0');
      segs = [a, b, q];
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      lab.clear();
      start();
    },
    reset: start,
    demo: () => {
      for (let i = 0; i < 3; i++) lab.after(0.8 + i * 3.4, doLoad);
      lab.after(11.2, () => ((path = 1), sync()));
      lab.after(12.2, doSend);
    },
    exit: () => {
      segs = [];
      gasB = cleanB = tip = null;
    }
  });
  tags.add(STATIONS['grow-eco'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  const O = new THREE.Object3D();
  const col = new THREE.Color();
  const throwAt = (m: THREE.Mesh, t: number): void => {
    const k = clamp01(t / 0.7);
    m.visible = t >= 0 && t < 1.0;
    m.position.set(TX - 0.08 + (1 - k) * 0.1, 0.62 + Math.sin(k * Math.PI) * 0.16 + (1 - k) * 0.1 - clamp01((t - 0.7) / 0.3) * 0.36, TZ + (1 - k) * 0.5);
    m.rotation.set(t * 3, t * 2, 0);
  };
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const on = lab.on;
      if (load) {
        load.t += d;
        throwAt(load.kind ? stone : grass, load.t);
        if (load.t > 2.8) {
          const k = load.kind;
          load = null;
          endLoad(k);
        }
      } else grass.visible = stone.visible = false;
      const f = on ? fuel : 2;
      gk = ease(gk, f / 3, d, 2);
      bell.position.set(HX, 0.02 + gk * 0.21, TZ);
      mash.scale.y = 0.24 + gk * 0.16;
      const busy = on ? !!load && load.kind === 0 && load.t > 1 : true;
      gas.update(d, busy ? 0.55 : 0);
      bugs.update(t, on ? 8 + (busy ? 26 : fuel * 5) : 26);
      flame.update(t, on ? (fuel >= 3 ? 0.9 : 0) : 0.8);
      gasB?.set(fuel / 3, fill(D.gasV, { 수: fuel }));

      // 물
      if (send) {
        send.t += d;
        if (send.t > (fast ? 2.4 : 4)) {
          send = null;
          endSend();
        }
      }
      const active = on ? (send ? path : -1) : 1;
      off = (off + d * (on && fast ? 0.75 : 0.32)) % 1;
      drops.forEach(({ m, curve }, k) => {
        m.visible = k === active;
        if (!m.visible) return;
        for (let i = 0; i < 30; i++) {
          const u = (i / 30 + off) % 1;
          const p = curve.getPoint(u);
          O.position.set(p.x, p.y + Math.sin(i * 7) * 0.01, p.z + Math.sin(i * 2.7) * (k ? 0.09 : 0.03));
          O.scale.setScalar(0.021);
          O.updateMatrix();
          m.setMatrixAt(i, O.matrix);
          m.setColorAt(i, col.copy(DROP0).lerp(DROP1, k ? clamp01((u - 0.15) / 0.6) * (on && fast ? 0.5 : 1) : 0));
        }
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      });
      bedBugs.update(t, active === 1 ? 36 : 14);
      const goal = !on ? 1 : send ? (path ? (fast ? 0.5 : 1) : 0.05) * clamp01(send.t / 2) : clean;
      ck = ease(ck, goal, d, 2.5);
      lvl = ease(lvl, !on || send || clean ? 0.095 : 0, d, on ? 2.4 : 1.6);
      out.visible = lvl > 0.008;
      out.scale.y = Math.max(1e-3, lvl);
      outM.color.copy(mudC).lerp(clearC, ck);
      cleanB?.set(!send && clean ? clean : ck * (send ? 1 : 0));
    },
    dispose: () => lab.dispose()
  };
}
