// build-now-fab 「반도체 공장을 짓는 일 (지금)」: 클린룸 한 칸을 앞에서 잘라 본 단면 모형.
// 위에서 아래로: 천장 위 공기 칸 → 천장 공기 거름 판(빛나는 판) → 먼지 없는 방(정밀 장치 · 흔들리는 장치) → 구멍 뚫린 바닥 → 바닥 밑 공기 칸 → 바닥 구조(단단한 바닥 / 보통 바닥).
// 공기 흐름: 「위에서 아래로」면 공기 점이 천장 → 구멍 바닥 → 바닥 밑 → 양옆 돌아오는 길 → 천장 위로 한 바퀴 돌고, 먼지는 바닥으로 쓸려 나간다.
//            「옆으로」면 공기가 방을 가로질러 흐르고 먼지가 떠다니다 정밀 장치 위에 내려앉는다(계기).
// 바닥: 「보통」이면 흔들리는 장치의 떨림이 바닥을 타고 정밀 장치와 그 빛 선까지 전해지고, 「단단한 바닥」이면 두꺼운 바닥과 따로 세운 받침이 막는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, type TagItem, boxPlinth, canvasTex, light, COOL } from '../common';
import { TALL } from '../data';
import { Demo, demoButton, focusFit, head, tail } from '../ui';
import { colorBoxes, vcMat, type Disp } from './util';

const T = TALL.fab;
const U = TALL.ui.fab;

export const FAB_POS: [number, number] = [19.8, 4.2];
const FX = FAB_POS[0];
const FZ = FAB_POS[1];
const PH = 0.45;
const W = 3.4;
const D = 1.4;
// 지역 높이(받침 윗면 기준)
const Y_SLAB = 0.3; // 바닥 구조 윗면
const Y_RAISE = 0.66; // 구멍 뚫린 바닥 윗면
const Y_CEIL = 2.0; // 천장 공기 거름 판 아랫면
const Y_TOP = 2.32;
const RET = 1.52; // 양옆 돌아오는 길 안쪽 x(±)
const ND = 70; // 먼지 수
const NA = 150; // 공기 점 수

export function buildFab(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  boxPlinth(c, FX, FZ, W / 2 + 0.2, D / 2 + 0.25, PH, true);
  const L = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(FX + x, PH + y, FZ + z);

  // ── 정적 껍데기: 뒷벽 · 옆벽 · 천장 위 칸 · 거름 판 · 구멍 바닥 · 돌아오는 길 칸막이 ──
  const white = c.M.white;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(p);
    c.statics.add(m);
  };
  add(new THREE.BoxGeometry(W, Y_TOP - Y_SLAB, 0.06), white, L(0, (Y_TOP + Y_SLAB) / 2, -D / 2 + 0.03));
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, Y_TOP - Y_SLAB, D), white, L(s * (W / 2 - 0.03), (Y_TOP + Y_SLAB) / 2, 0));
  add(new THREE.BoxGeometry(W, 0.06, D), white, L(0, Y_TOP + 0.03, 0));
  // 돌아오는 길 칸막이(방 양옆, 천장 아래 ~ 바닥 위) — 아래·위가 열려 공기가 돈다
  const glassMat = c.P.get('bd:tallFabGlass', () => new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1, depthWrite: false }));
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, Y_CEIL - Y_RAISE - 0.2, D - 0.1), glassMat, L(s * RET, (Y_CEIL + Y_RAISE) / 2, 0));
  // 천장 공기 거름 판(빛나는 판들)
  const ffuMat = c.P.get('bd:tallFfu', () => new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xdff2ff, emissiveIntensity: c.bright ? 0.6 : 1.4, roughness: 0.6 }));
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry((RET * 2) / 5 - 0.05, 0.05, D - 0.12), ffuMat, L(-RET + ((i + 0.5) * RET * 2) / 5, Y_CEIL + 0.025, 0));
  add(new THREE.BoxGeometry(RET * 2, 0.02, D - 0.06), c.M.frame, L(0, Y_CEIL + 0.06, 0));
  // 구멍 뚫린 바닥(그림)
  const grate = canvasTex(256, 128, (g) => {
    g.fillStyle = '#b9c0c8';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#2a2f36';
    for (let y = 8; y < 128; y += 16) for (let x = 8; x < 256; x += 16) g.fillRect(x - 3, y - 3, 6, 6);
  });
  grate.wrapS = grate.wrapT = THREE.RepeatWrapping;
  grate.repeat.set(6, 2);
  const grateMat = c.P.get('bd:tallGrate', () => new THREE.MeshStandardMaterial({ map: grate, roughness: 0.6, metalness: 0.4 }));
  add(new THREE.BoxGeometry(RET * 2, 0.04, D - 0.06), grateMat, L(0, Y_RAISE - 0.02, 0));
  // 구멍 바닥 받침 기둥
  for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(0.03, Y_RAISE - Y_SLAB - 0.04, 0.03), c.M.steel, L(i * 0.45, (Y_RAISE + Y_SLAB) / 2 - 0.02, 0.4));
  // 단면 가장자리(앞) — 잘라 본 면을 주황 테로
  const cut = c.P.get('bd:tallCut', () => new THREE.MeshStandardMaterial({ color: 0xf0892a, roughness: 0.6 }));
  add(new THREE.BoxGeometry(W, 0.03, 0.02), cut, L(0, Y_TOP + 0.06, D / 2));
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, Y_TOP - 0.0, 0.02), cut, L(s * W / 2, Y_TOP / 2 + 0.03, D / 2));

  // ── 바닥 구조(두 가지, 바꿔 보임) ──
  const hard = new THREE.Mesh(
    colorBoxes([
      { s: [W, 0.12, D], p: [0, 0.24, 0], color: 0x8e949b },
      ...[-1.2, -0.6, 0, 0.6, 1.2].map((x) => ({ s: [0.22, 0.18, D] as [number, number, number], p: [x, 0.09, 0] as [number, number, number], color: 0x7a8189 }))
    ]),
    vcMat(0.9, 0.02)
  );
  const soft = new THREE.Mesh(
    colorBoxes([
      { s: [W, 0.05, D], p: [0, 0.275, 0], color: 0xa9aeb4 },
      ...[-1.3, 0, 1.3].map((x) => ({ s: [0.05, 0.25, 0.05] as [number, number, number], p: [x, 0.125, 0] as [number, number, number], color: 0x6b737c }))
    ]),
    vcMat(0.9, 0.02)
  );
  for (const m of [hard, soft]) {
    m.position.set(FX, PH, FZ);
    kit.root.add(m);
  }
  // 정밀 장치(따로 세운 받침이 구멍 바닥을 뚫고 바닥 구조까지) + 흔들리는 장치
  const tool = new THREE.Group();
  tool.add(
    new THREE.Mesh(
      colorBoxes([
        { s: [0.18, Y_RAISE - Y_SLAB, 0.18], p: [0, -(Y_RAISE - Y_SLAB) / 2, 0], color: 0x6b737c },
        { s: [0.7, 0.08, 0.5], p: [0, 0.04, 0], color: 0x5b616b },
        { s: [0.62, 0.46, 0.44], p: [0, 0.31, 0], color: 0xe9edf1 },
        { s: [0.2, 0.3, 0.2], p: [0.12, 0.69, 0], color: 0xd0d6dd },
        { s: [0.08, 0.08, 0.08], p: [0.26, 0.5, 0.18], color: 0x2a2f36 }
      ]),
      vcMat(0.4, 0.2)
    )
  );
  tool.position.copy(L(-0.6, Y_RAISE, 0));
  kit.root.add(tool);
  const pump = new THREE.Mesh(
    colorBoxes([
      { s: [0.46, 0.34, 0.36], p: [0, 0.17, 0], color: 0x3d444d },
      { s: [0.2, 0.2, 0.2], p: [0, 0.32, 0], cyl: true, color: 0x5b636d },
      { s: [0.5, 0.04, 0.4], p: [0, 0.02, 0], color: 0x2a2f36 }
    ]),
    vcMat(0.5, 0.4)
  );
  const pumpP = L(0.95, Y_RAISE, 0.05);
  pump.position.copy(pumpP);
  kit.root.add(pump);
  // 정밀 장치의 빛 선(장치 → 과녁 판)
  const target = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.2), c.M.ink);
  target.position.copy(L(0.42, Y_RAISE + 0.55, 0.18));
  c.statics.add(target);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0xff3b3b, toneMapped: false }));
  kit.root.add(beam);

  // ── 먼지 · 공기 점 ──
  const mkPoints = (n: number, color: number, size: number): THREE.Points => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false }));
    p.frustumCulled = false;
    p.renderOrder = 4;
    kit.root.add(p);
    return p;
  };
  const dustP = mkPoints(ND, 0xc8641a, 0.06);
  const airP = mkPoints(NA, 0x2f8fe0, 0.04);
  // gone: 바닥 밑으로 쓸려 나간 먼지(보이지 않음). wait: 다시 나타나기까지 남은 시간
  const dust = Array.from({ length: ND }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, stuck: false, life: 0, gone: false, wait: 0 }));
  const air = Array.from({ length: NA }, () => ({ s: Math.random(), z: (Math.random() - 0.5) * (D - 0.25), lane: Math.random() }));
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const spawnDust = (d: (typeof dust)[number]): void => {
    d.x = rnd(-RET + 0.1, RET - 0.1);
    d.y = rnd(Y_RAISE + 0.3, Y_CEIL - 0.15);
    d.z = rnd(-D / 2 + 0.15, D / 2 - 0.15);
    d.vx = 0;
    d.vy = 0;
    d.stuck = false;
    d.life = 0;
    d.gone = false;
  };
  dust.forEach(spawnDust);
  /** 먼지가 새로 생기는 곳: 방 안에서 움직이는 장치(흔들리는 장치) 둘레 — 천장의 거름 판에서는 먼지가 나오지 않는다 */
  const spawnAtPump = (d: (typeof dust)[number]): void => {
    d.x = 0.95 + rnd(-0.25, 0.25);
    d.y = Y_RAISE + rnd(0.3, 0.5);
    d.z = rnd(-D / 2 + 0.2, D / 2 - 0.2);
    d.vx = rnd(-0.05, 0.05);
    d.vy = rnd(0.05, 0.2);
    d.stuck = false;
    d.gone = false;
    d.life = 0;
  };

  // 상태
  let airDown = true;
  let hardFloor = true;
  let settled = 0;
  let shake = 0;

  // 공기 길(위에서 아래로): 지역 x,y 를 매개 s(0~1)와 길 번호로
  const downPath = (s: number, lane: number, side: number): [number, number] => {
    // 방 가운데 → 아래(0~0.45) → 바닥 밑에서 옆으로(0.45~0.65) → 옆길 위로(0.65~0.85) → 천장 위에서 가운데로(0.85~1)
    const x0 = side * (0.12 + lane * (RET - 0.25));
    if (s < 0.45) return [x0, Y_CEIL - (s / 0.45) * (Y_CEIL - Y_RAISE + 0.15)];
    const yb = Y_RAISE - 0.15;
    const xr = side * (RET + 0.08);
    if (s < 0.65) return [x0 + (xr - x0) * ((s - 0.45) / 0.2), yb - Math.sin(((s - 0.45) / 0.2) * Math.PI) * 0.06];
    const yt = Y_CEIL + 0.18;
    if (s < 0.85) return [xr + side * 0.02, yb + (yt - yb) * ((s - 0.65) / 0.2)];
    return [xr + (x0 - xr) * ((s - 0.85) / 0.15), yt];
  };

  tags.push(
    { text: U.tagFilter, pos: [FX, PH + Y_TOP + 0.24, FZ + D / 2], color: COOL },
    { text: U.tagOut, pos: [FX - 0.4, PH + Y_RAISE - 0.2, FZ + D / 2 + 0.05], color: COOL },
    { text: U.tagTool, pos: [FX - 0.6, PH + Y_RAISE + 1.05, FZ + 0.3], color: 0xe9edf1 },
    { text: U.tagPump, pos: [FX + 0.95, PH + Y_RAISE + 0.62, FZ + 0.3], color: 0x9ca3ab },
    { text: T.scaleNote, pos: [FX, 0.12, FZ + D / 2 + 0.6], pitch: 0.7, color: 0x8a9aa0 },
    { text: U.asOf, pos: [FX - W / 2 + 0.5, PH + Y_TOP + 0.24, FZ + D / 2], color: COOL }
  );
  // 바닥 이름표(바뀜) — 두 장을 겹치지 않게 앞에 하나씩
  const floorTag = new THREE.Group();
  kit.root.add(floorTag);
  light(c, [FX + 0.4, 12.4, FZ + 4.2], [FX, PH + 1.2, FZ], { intensity: 600, angle: 0.25, lens: 'cool', color: 0xe6f2ff });

  // ── 체험 ──
  let x: ExperienceCtx | null = null;
  let airSel: { set(i: number): void } | null = null;
  let floorSel: { set(i: number): void } | null = null;
  let mDust: { set(k: number, t?: string): void } | null = null;
  let mShake: { set(k: number, t?: string): void } | null = null;
  let sayAir: HTMLElement | null = null;
  let sayFloor: HTMLElement | null = null;
  const demo = new Demo();
  const setAir = (down: boolean): void => {
    airDown = down;
    airSel?.set(down ? 1 : 0);
    if (down) {
      // 내려앉은 먼지도 다시 날린다(쓸려 나감)
      dust.forEach((d) => (d.stuck = false));
    } else {
      // 옆으로 흐르게 바꾸면 쓸려 나갔던 먼지도 다시 방 안을 떠다닌다(옆 흐름은 먼지를 방 밖으로 빼지 못함)
      dust.forEach((d) => {
        if (d.gone) spawnDust(d);
      });
    }
    if (sayAir) sayAir.textContent = down ? U.sayAirDown : U.sayAirSide;
  };
  const setFloor = (h: boolean): void => {
    hardFloor = h;
    floorSel?.set(h ? 1 : 0);
    hard.visible = h;
    soft.visible = !h;
    if (sayFloor) sayFloor.textContent = h ? U.sayFloorHard : U.sayFloorSoft;
  };
  const exp: Experience = {
    enter(cx) {
      x = cx;
      head(cx, T, TALL.common.kickerNow);
      cx.panel.text([U.air], 'mk-exp-note');
      airSel = cx.panel.choices(U.airModes, (i) => (demo.stop(), setAir(i === 1), sfx('blip', 0.4)), airDown ? 1 : 0);
      sayAir = cx.panel.text([''], 'mk-exp-note');
      mDust = cx.panel.meter(U.meterDust);
      cx.panel.text([U.floor], 'mk-exp-note');
      floorSel = cx.panel.choices(U.floorModes, (i) => (demo.stop(), setFloor(i === 1), sfx('blip', 0.4)), hardFloor ? 1 : 0);
      sayFloor = cx.panel.text([''], 'mk-exp-note');
      mShake = cx.panel.meter(U.meterShake);
      demoButton(cx, () => {
        demo.start([
          [0, () => (setAir(false), sayAir && (sayAir.textContent = U.demo[0]!))],
          [4.5, () => (setAir(true), sayAir && (sayAir.textContent = U.demo[1]!))],
          [8.5, () => (setFloor(false), sayFloor && (sayFloor.textContent = U.demo[2]!))],
          [12, () => (setFloor(true), sayFloor && (sayFloor.textContent = U.demo[3]!))]
        ]);
      });
      tail(cx, T);
      setAir(airDown);
      setFloor(hardFloor);
      focusFit(cx, { pos: [FX - 0.9, PH + 2.1, FZ + 5.2], target: [FX + 0.6, PH + 1.15, FZ] }, [FX, PH + 1.2, FZ]);
      if (import.meta.env.DEV) (window as unknown as { __fab?: unknown }).__fab = { air: setAir, floor: setFloor, state: () => ({ airDown, hardFloor, settled, shake }) };
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      x = null;
      airSel = floorSel = null;
      mDust = mShake = null;
      sayAir = sayFloor = null;
      setAir(true);
      setFloor(true);
      if (import.meta.env.DEV) delete (window as unknown as { __fab?: unknown }).__fab;
    }
  };
  setFloor(true);

  const dArr = dustP.geometry.attributes.position!.array as Float32Array;
  const aArr = airP.geometry.attributes.position!.array as Float32Array;
  const bArr = beamGeo.attributes.position!.array as Float32Array;
  const toolTop = { x0: -0.6 - 0.31, x1: -0.6 + 0.31, y: Y_RAISE + 0.54 };
  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt, t) {
      const h = Math.min(dt, 0.05);
      // 공기 점
      air.forEach((a, i) => {
        let px: number;
        let py: number;
        if (airDown) {
          a.s = (a.s + h * 0.16) % 1;
          [px, py] = downPath(a.s, a.lane, i % 2 ? 1 : -1);
        } else {
          a.s = (a.s + h * 0.22) % 1;
          px = -RET + a.s * RET * 2;
          py = Y_RAISE + 0.1 + a.lane * (Y_CEIL - Y_RAISE - 0.2) + Math.sin(a.s * 9 + i) * 0.05;
        }
        aArr[i * 3] = FX + px;
        aArr[i * 3 + 1] = PH + py;
        aArr[i * 3 + 2] = FZ + a.z;
      });
      airP.geometry.attributes.position!.needsUpdate = true;
      // 먼지
      let nStuck = 0;
      dust.forEach((d, i) => {
        if (d.gone) {
          // 바닥 밑으로 빠진 먼지: 잠시 뒤 움직이는 장치 둘레에서 조금씩 새로 생긴다
          d.wait -= h;
          if (airDown && d.wait <= 0) spawnAtPump(d);
        } else if (d.stuck) {
          nStuck++;
        } else if (airDown) {
          d.vy += (-0.42 - d.vy) * Math.min(1, h * 3);
          d.vx += ((d.x > -0.6 && d.x < -0.6 + 0.4 ? 0.12 : d.x < -0.6 && d.x > -0.6 - 0.4 ? -0.12 : 0) - d.vx) * Math.min(1, h * 3);
          d.x += d.vx * h;
          d.y += d.vy * h;
          if (d.y < Y_RAISE - 0.1) {
            d.gone = true;
            d.wait = rnd(2.5, 9);
          }
        } else {
          d.life += h;
          const swirl = Math.sin(t * 0.9 + i) * 0.25;
          d.vx += (0.32 - d.vx) * Math.min(1, h * 2);
          d.vy += (swirl - 0.04 - d.vy) * Math.min(1, h * 2);
          d.x += d.vx * h;
          d.y += d.vy * h;
          if (d.x > RET - 0.08) d.x = -RET + 0.1;
          d.y = Math.min(Y_CEIL - 0.08, Math.max(Y_RAISE + 0.08, d.y));
          // 정밀 장치 윗면에 내려앉음
          if (d.x > toolTop.x0 && d.x < toolTop.x1 && Math.abs(d.y - toolTop.y) < 0.06 && d.vy < 0.05 && Math.random() < 0.35) {
            d.stuck = true;
            d.y = toolTop.y + 0.02;
            d.x = Math.max(toolTop.x0 + 0.02, Math.min(toolTop.x1 - 0.02, d.x));
          }
        }
        // 흔들림이 있으면 내려앉은 먼지도 함께 떤다
        const j = d.stuck ? shake * 0.2 * Math.sin(t * 70) : 0;
        dArr[i * 3] = FX + d.x + j;
        dArr[i * 3 + 1] = d.gone ? -50 : PH + d.y;
        dArr[i * 3 + 2] = FZ + d.z;
      });
      dustP.geometry.attributes.position!.needsUpdate = true;
      settled += (nStuck - settled) * Math.min(1, h * 4);
      // 떨림
      const pj = Math.sin(t * 62) * 0.008 + Math.sin(t * 41) * 0.005;
      pump.position.set(pumpP.x + pj, pumpP.y + Math.abs(pj) * 0.3, pumpP.z);
      const want = hardFloor ? 0.02 : 1;
      shake += (want - shake) * Math.min(1, h * 5);
      const tj = shake * (Math.sin(t * 62 + 0.6) * 0.006 + Math.sin(t * 41) * 0.004);
      tool.position.set(FX - 0.6 + tj, PH + Y_RAISE + Math.abs(tj) * 0.4, FZ);
      soft.position.y = PH + (hardFloor ? 0 : Math.sin(t * 62) * 0.004);
      // 빛 선: 장치 앞 → 과녁(떨림을 크게)
      const sx = FX - 0.6 + 0.3 + tj;
      const sy = PH + Y_RAISE + 0.5;
      const sz = FZ + 0.18;
      bArr.set([sx, sy, sz, FX + 0.41, sy + 0.05 + tj * 9, sz]);
      beamGeo.attributes.position!.needsUpdate = true;
      // 계기
      mDust?.set(settled / 14, `${Math.round(settled)} (${TALL.ui.modelTag})`);
      mShake?.set(shake, `${Math.round(shake * 100)} (${TALL.ui.modelTag})`);
      void x;
      void floorTag;
    },
    dispose() {
      grate.dispose();
    }
  };
}
