// life-sugar-spin ★ 「설탕 원심 분리 체험」: 구멍 뚫린 통을 위에서 본 큰 단면 모형(지름 약 1.5 m, 크기 비율은 실제와 다름).
// 덩어리 넣기 → 구멍 크기 → 돌리는 빠르기 → 돌리기 → 통 열기. 결정(흰 알갱이)은 벽에 붙잡혀 원을 그리며 돌고, 당밀 방울(갈색)은 구멍을 지나
// 가던 방향(접선)으로 곧게 날아가 통 둘레 받이에 닿는다. 구멍이 결정보다 크면 결정도 빠지고, 너무 작으면 당밀이 막히고, 너무 느리면 당밀이 남는다.
// 눈금과 구멍·속도는 모두 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, clamp01, lerp, light, roundPlinth, smooth } from '../common';
import { EARLY, TEXT } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';

export const SPIN_STATION: [number, number] = [-1.4, 1.3];
const PY = 0.95; // 받침 윗면
const R = 0.75; // 속통 반지름
const RC = 1.0; // 둘레 받이 안쪽 반지름
const WH = 0.34;
const NC = 28; // 결정 알갱이 수
const NM = 64; // 당밀 방울 수
const SPIN_TIME = 5.2;
const OMEGA_MAX = 8;
const CRYSTAL = 0.06; // 결정 한 알 크기(모형)

export function buildSpin(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.spin;
  const [PX, PZ] = SPIN_STATION;
  const S = c.statics;
  const root = c.kit.root;

  roundPlinth(c, PX, PZ, 1.22, PY, true);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.08, RC + 0.08, 0.05, 48), c.M.caseGrey);
  deck.position.set(PX, PY + 0.02, PZ);
  S.add(deck);
  // 둘레 받이(속통 밖)
  const caseWall = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, 0.36, 56, 1, true), c.P.get('lf:spinCase', () => new THREE.MeshStandardMaterial({ color: 0x8e99a6, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide })));
  caseWall.position.set(PX, PY + 0.04 + 0.18, PZ);
  S.add(caseWall);
  const caseRim = new THREE.Mesh(new THREE.TorusGeometry(RC, 0.018, 8, 64), c.M.steel);
  caseRim.rotation.x = Math.PI / 2;
  caseRim.position.set(PX, PY + 0.4, PZ);
  S.add(caseRim);
  light(c, [PX + 0.4, 5.9, PZ - 2.8], [PX, PY + 0.1, PZ], { intensity: 240, angle: 0.42, lens: 'warm', color: 0xffe9cf, shadow: true });

  const dyn = new THREE.Group();
  dyn.position.set(PX, PY + 0.05, PZ);
  root.add(dyn);

  // 받이 바닥 얼룩(빠져나온 당밀 · 빠져나온 결정)
  const stainMat = new THREE.MeshBasicMaterial({ color: 0x4a2a12, transparent: true, opacity: 0, depthWrite: false });
  const stain = new THREE.Mesh(new THREE.RingGeometry(R + 0.12, RC - 0.02, 56), stainMat);
  stain.rotation.x = -Math.PI / 2;
  stain.position.y = 0.012;
  dyn.add(stain);
  const lostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const lostRing = new THREE.Mesh(new THREE.RingGeometry(RC - 0.09, RC - 0.02, 56), lostMat);
  lostRing.rotation.x = -Math.PI / 2;
  lostRing.position.y = 0.016;
  dyn.add(lostRing);

  // 속통(구멍 뚫린 벽 — 구멍 크기는 슬라이더로)
  const drum = new THREE.Group();
  dyn.add(drum);
  const holeCv = document.createElement('canvas');
  holeCv.width = 1024;
  holeCv.height = 128;
  const holeTex = new THREE.CanvasTexture(holeCv);
  holeTex.wrapS = THREE.RepeatWrapping;
  const paintHoles = (d: number): void => {
    const g = holeCv.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 1024, 128);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 128);
    g.globalCompositeOperation = 'destination-out';
    const r = 6.5 * d;
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 40; i++) {
        g.beginPath();
        g.arc(12.8 + i * 25.6 + (row % 2 ? 12.8 : 0), 24 + row * 40, r, 0, Math.PI * 2);
        g.fill();
      }
    holeTex.needsUpdate = true;
  };
  paintHoles(0.7);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WH, 72, 1, true), new THREE.MeshStandardMaterial({ map: holeTex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xc4ccd6, metalness: 0.6, roughness: 0.4 }));
  wall.position.y = WH / 2;
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(R, 0.015, 8, 72), c.M.caseSilver);
  rimM.rotation.x = Math.PI / 2;
  rimM.position.y = WH;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ color: 0x59636e, side: THREE.DoubleSide, roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  drum.add(wall, rimM, floor);
  // 화살표: 벽이 결정을 안쪽으로 당기는 힘(통과 함께 돈다)
  const coneG = new THREE.ConeGeometry(0.035, 0.11, 10);
  coneG.rotateZ(Math.PI / 2);
  const inward = new THREE.InstancedMesh(coneG, new THREE.MeshBasicMaterial({ color: 0xff7a3a }), 4);
  inward.frustumCulled = false;
  drum.add(inward);
  // 곧은 길 기준선(당밀 방울의 길)
  const lineG = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  lineG.rotateX(Math.PI / 2);
  const path = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.85 }));
  dyn.add(path);
  const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0xffe36a }));
  arrowTip.rotation.x = Math.PI / 2;
  dyn.add(arrowTip);

  // 유리 뚜껑
  const lid = new THREE.Group();
  const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.03, RC + 0.03, 0.02, 56), new THREE.MeshStandardMaterial({ color: 0xd8ecf5, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0, depthWrite: false }));
  const lidKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), c.M.steel);
  lidKnob.position.y = 0.04;
  lid.add(lidDisc, lidKnob);
  lid.position.set(0, WH + 0.06, 0);
  dyn.add(lid);

  // 입자: 결정(흰 상자) · 당밀 방울(갈색 공)
  const crystals = new THREE.InstancedMesh(new THREE.BoxGeometry(CRYSTAL, CRYSTAL, CRYSTAL), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), NC);
  crystals.frustumCulled = false;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5a3010, roughness: 0.3 }), NM);
  drops.frustumCulled = false;
  dyn.add(crystals, drops);

  type St = 'hidden' | 'clump' | 'wall' | 'fly' | 'out' | 'gone';
  interface P {
    st: St;
    a: number;
    r: number;
    rc: number; // 덩어리 자리 반지름
    ac: number;
    y: number;
    yc: number;
    fate: boolean;
    tFly: number;
    px: number;
    pz: number;
    vx: number;
    vz: number;
    rot: number;
  }
  const mk = (n: number, wallR: (i: number) => number): P[] =>
    Array.from({ length: n }, (_, i) => ({
      st: 'hidden' as St,
      a: rand(i * 1.7) * 6.283,
      r: wallR(i),
      rc: Math.sqrt(rand(i * 2.3 + 5)) * 0.3,
      ac: rand(i * 3.1 + 9) * 6.283,
      y: 0.05 + rand(i * 4.3 + 2) * (WH - 0.12),
      yc: 0.03 + rand(i * 5.9 + 4) * 0.09,
      fate: false,
      tFly: 0,
      px: 0,
      pz: 0,
      vx: 0,
      vz: 0,
      rot: rand(i * 6.7) * 3
    }));
  const cr = mk(NC, (i) => R - 0.045 - rand(i * 9.1) * 0.02);
  const dr = mk(NM, (i) => R - 0.1 - rand(i * 8.3) * 0.03);

  tags.push(
    { text: T.tagWall, pos: [PX - 1.2, PY + 0.55, PZ + 0.2], yaw: 0, color: 0xdfe8f2 },
    { text: T.tagCrystal, pos: [PX + 1.3, PY + 0.52, PZ + 0.78], yaw: 0, color: 0xf2f2f2 },
    { text: T.tagMolasses, pos: [PX - 1.15, PY + 0.28, PZ - 0.6], yaw: 0, color: 0xb87a3a },
    { text: T.tagCase, pos: [PX + 0.9, PY + 0.16, PZ + 0.95], yaw: 0, pitch: 0, color: 0x8a9aa0 },
    { text: EARLY.tags.spinDemo, pos: [PX + 0.9, 0.12, PZ + 1.2], yaw: 0, pitch: 0.55, color: 0x8a9aa0 },
    { text: TEXT.scale.spin, pos: [PX - 0.8, 0.12, PZ + 1.2], yaw: 0, pitch: 0.55, color: 0x8a9aa0 }
  );

  // ── 상태 ──
  let level = 0; // 0 쉬움 · 1 보통
  let holeK = 0.357; // 구멍 d = 0.2 + 1.4 k
  let speedK = 0.7;
  let loaded = false;
  let phase: 'idle' | 'spin' | 'coast' | 'done' = 'idle';
  let tRun = 0;
  let opened = false;
  let omega = 0;
  let rot = 0;
  let out = { lost: 0, removed: 0, clogged: false };
  let inExp = false;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mIn: { set(k: number, text?: string): void } | null = null;
  let mOut: { set(k: number, text?: string): void } | null = null;
  let sHole: { el: HTMLElement; input: HTMLInputElement; set(v: number): void } | null = null;
  let sSpeed: { set(v: number): void } | null = null;
  let lvSeg: { set(i: number): void } | null = null;
  let stepEl: HTMLElement | null = null;
  const demo = new Demo();
  const dOf = (k: number): number => 0.2 + 1.4 * k;
  const setCard = (k: readonly string[], big: string): void => card?.set(big, k[0]!, k[1]);
  const refreshStep = (): void => {
    if (!stepEl) return;
    const i = !loaded ? 0 : phase === 'idle' ? 3 : phase !== 'done' ? 3 : opened ? 4 : 4;
    const names = T.stepNames;
    stepEl.innerHTML = names.map((n, k) => `<span style="display:inline-block;margin:2px 4px 2px 0;padding:3px 9px;border-radius:99px;font-size:12.5px;font-weight:800;background:${k === Math.min(i, names.length - 1) ? '#ffd23a' : 'rgba(255,255,255,.1)'};color:${k === Math.min(i, names.length - 1) ? '#222' : 'inherit'}">${k + 1}. ${n}</span>`).join('');
  };
  const outcome = (): typeof out => {
    const d = dOf(holeK);
    const lost = clamp01((d - 1.0) / 0.3);
    const clogged = d < 0.35;
    const removed = (clogged ? 0.12 : 1) * smooth(0.3, 0.62, speedK);
    return { lost, removed, clogged };
  };
  const doLoad = (): void => {
    if (phase === 'spin' || phase === 'coast') return setCard(T.waitStop, '○');
    loaded = true;
    phase = 'idle';
    opened = false;
    omega = 0;
    stainMat.opacity = 0;
    lostMat.opacity = 0;
    for (const arr of [cr, dr]) for (const p of arr) {
      p.st = 'clump';
      p.fate = false;
    }
    lid.position.set(0, WH + 0.06, 0);
    lid.rotation.set(0, 0, 0);
    setCard(T.cardReady, '1');
    mIn?.set(0, '');
    mOut?.set(0, '');
    refreshStep();
  };
  const doRun = (): void => {
    if (!loaded) return setCard(T.needLoad, '○');
    if (phase !== 'idle' || opened) return;
    out = outcome();
    const nl = Math.round(out.lost * NC);
    const nr = Math.round(out.removed * NM);
    cr.forEach((p, i) => ((p.fate = i < nl), (p.tFly = 0.9 + rand(i * 11.3) * 3.2)));
    dr.forEach((p, i) => ((p.fate = i < nr), (p.tFly = 0.7 + rand(i * 13.7 + 3) * 3.4)));
    phase = 'spin';
    tRun = 0;
    setCard(T.cardSpinning, '➚');
    refreshStep();
  };
  const doOpen = (): void => {
    if (!loaded) return setCard(T.needLoad, '○');
    if (phase !== 'done') return setCard(T.needRun, '○');
    if (opened) return;
    opened = true;
    mIn?.set(1 - out.lost, 1 - out.lost > 0.9 ? T.insideTexts[2]! : 1 - out.lost > 0.4 ? T.insideTexts[1]! : T.insideTexts[0]!);
    mOut?.set(out.removed, out.removed > 0.85 ? T.outsideTexts[2]! : out.removed > 0.4 ? T.outsideTexts[1]! : T.outsideTexts[0]!);
    const fail = (k: readonly string[]): void => card?.set('✕', k[0]!, `${k[1]} ${T.againHint}`);
    if (out.lost > 0.1) fail(T.failBigHole);
    else if (out.clogged) fail(T.failSmallHole);
    else if (out.removed < 0.85) fail(T.failSlow);
    else setCard(T.success, '✓');
    refreshStep();
  };
  const setLevel = (i: number): void => {
    level = i;
    lvSeg?.set(i);
    if (sHole) {
      sHole.input.disabled = i === 0;
      sHole.el.style.opacity = i === 0 ? '0.5' : '1';
      if (i === 0) {
        holeK = 0.357;
        sHole.set(Math.round(holeK * 100));
        paintHoles(dOf(holeK));
      }
    }
  };
  const setHole = (k: number): void => {
    holeK = k;
    sHole?.set(Math.round(k * 100));
    paintHoles(dOf(k));
  };
  const setSpeed = (k: number): void => {
    speedK = k;
    sSpeed?.set(Math.round(k * 100));
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      inExp = true;
      // 구경용으로 넣어 둔 덩어리는 치운다 — 체험은 「덩어리 넣기」부터
      if (phase === 'idle' || phase === 'done') {
        loaded = false;
        phase = 'idle';
        opened = false;
        omega = 0;
        out = { lost: 0, removed: 0, clogged: false };
        for (const arr of [cr, dr]) for (const p of arr) p.st = 'hidden';
      }
      stepEl = document.createElement('div');
      stepEl.style.cssText = 'margin:2px 0 6px';
      x.panel.body.appendChild(stepEl);
      lvSeg = x.panel.choices(T.levels.map((l) => `${T.level}: ${l}`), (i) => (demo.stop(), setLevel(i)), level);
      x.panel.button(T.load, () => (demo.stop(), doLoad()));
      sHole = x.panel.slider({ label: T.hole, min: 0, max: 100, step: 1, value: Math.round(holeK * 100), ends: T.holeEnds, format: () => '', onInput: (v) => (demo.stop(), setHole(v / 100)) });
      sSpeed = x.panel.slider({ label: T.speed, min: 0, max: 100, step: 1, value: Math.round(speedK * 100), ends: T.speedEnds, format: () => '', onInput: (v) => (demo.stop(), setSpeed(v / 100)) });
      x.panel.button(T.run, () => (demo.stop(), doRun()), true);
      x.panel.button(T.open, () => (demo.stop(), doOpen()));
      demoButton(x, () => {
        setLevel(1);
        phase = 'idle';
        demo.start([
          [0, () => (setHole(0.36), setSpeed(0.8), doLoad())],
          [1.4, () => doRun()],
          [1.4 + SPIN_TIME + 3.2, () => doOpen()]
        ]);
      });
      mIn = x.panel.meter(T.meterInside);
      mOut = x.panel.meter(T.meterOutside);
      card = x.panel.card();
      x.panel.text([TEXT.scale.spin, TEXT.scale.model], 'mk-exp-note');
      tail(x, T);
      setLevel(level);
      refreshStep();
      setCard(T.needLoad, '1');
      focusEarly(x, { pos: [PX + 0.9, PY + 2.7, PZ + 2.5], target: [PX, PY + 0.1, PZ] }, [PX, PY + 0.1, PZ]);
      x.setOrbitLimits(1.8, 6);
    },
    update() {},
    exit() {
      demo.stop();
      inExp = false;
      card = mIn = mOut = sHole = sSpeed = lvSeg = null;
      stepEl = null;
      // 나온 뒤에는 처음 모습(덩어리를 넣고 뚜껑을 덮은 통)으로 돌아간다
      if (phase === 'done' || phase === 'idle') {
        loaded = false;
        phase = 'idle';
      }
    }
  };
  c.kit.station({ id: 'life-sugar-spin', title: T.title, pos: SPIN_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 1.9, desc: T.desc, experience: exp });

  // 처음에는 뚜껑을 덮고 비어 있다(구경만 해도 덩어리를 넣고 돌린다)
  const m4 = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const p3 = new THREE.Vector3();
  const tint = new THREE.Color();
  const ochre = new THREE.Color(0xc9962f);
  const white = new THREE.Color(0xffffff);
  const brown = new THREE.Color(0x5a3010);
  const upd = (arr: P[], mesh: THREE.InstancedMesh, dt: number, isCrystal: boolean): void => {
    const climb = smooth(0.08, 0.38, omega / OMEGA_MAX);
    arr.forEach((p, i) => {
      if (p.st === 'hidden' || p.st === 'gone') {
        mesh.setMatrixAt(i, hide);
        return;
      }
      if (p.st === 'clump' && phase !== 'idle' && climb > 0.3) p.st = 'wall';
      if (p.st === 'fly') {
        p.px += p.vx * dt;
        p.pz += p.vz * dt;
        const rr0 = Math.hypot(p.px, p.pz);
        if (rr0 >= RC - 0.04) {
          // 둘레 받이 벽에 닿아 받이 바닥에 떨어진다(통 밖으로 빠진 것이 그대로 보인다)
          p.st = 'out';
          p.px *= (RC - 0.05) / rr0;
          p.pz *= (RC - 0.05) / rr0;
        }
        p3.set(p.px, p.y, p.pz);
        q.setFromEuler(e.set(p.rot + rot, p.rot, 0));
        m4.compose(p3, q, one);
        mesh.setMatrixAt(i, m4);
        return;
      }
      if (p.st === 'out') {
        p3.set(p.px, isCrystal ? 0.04 : 0.03, p.pz);
        q.setFromEuler(e.set(p.rot, p.rot, 0));
        m4.compose(p3, q, one);
        mesh.setMatrixAt(i, m4);
        return;
      }
      p.a += omega * dt;
      p.ac += omega * dt * 0.15;
      const k = p.st === 'wall' ? climb : 0;
      // 덩어리일 때는 가운데에 쌓여 있다가, 돌면 벽으로 올라가 붙는다
      const rr = lerp(p.rc, p.r, k);
      const aa = lerp(p.ac, p.a, k);
      const yy = lerp(p.yc, p.y, k);
      if (p.st === 'wall' && p.fate && phase === 'spin' && tRun > p.tFly && omega > 1.2 && climb > 0.9) {
        p.st = 'fly';
        p.px = Math.cos(p.a) * p.r;
        p.pz = Math.sin(p.a) * p.r;
        const spd = 0.9 + speedK * 1.4;
        p.vx = -Math.sin(p.a) * spd;
        p.vz = Math.cos(p.a) * spd;
      }
      p3.set(Math.cos(aa) * rr, yy, Math.sin(aa) * rr);
      q.setFromEuler(e.set(p.rot, -aa, p.rot * 0.5));
      m4.compose(p3, q, one);
      mesh.setMatrixAt(i, m4);
      if (isCrystal) {
        // 겉에 당밀이 남은 정도: 안 빠진 방울 비율만큼 누르스름
        const resid = phase === 'idle' && !loaded ? 0 : 1 - out.removed * (phase === 'idle' ? 0 : smooth(0.3, 0.9, tRun / SPIN_TIME));
        const showResid = phase === 'idle' ? 0.55 : resid;
        mesh.setColorAt(i, tint.copy(white).lerp(ochre, clamp01(showResid) * 0.85));
      } else mesh.setColorAt(i, brown);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  return {
    update(dt) {
      demo.update(dt);
      // 구경만 할 때: 뚜껑을 덮은 채 천천히 돌며 비어 있다 — 덩어리를 한 번 넣어 두면 보인다
      if (!inExp && !loaded) {
        doLoad();
        out = { lost: 0, removed: 0, clogged: false };
        // 구경용: 당밀이 아직 안 빠진 모습으로 덩어리만 보인다
      }
      if (phase === 'spin') {
        tRun += dt;
        if (tRun >= SPIN_TIME) {
          phase = 'coast';
          tRun = SPIN_TIME;
        }
      }
      const target = phase === 'spin' ? speedK * OMEGA_MAX : 0;
      omega += (target - omega) * Math.min(1, dt * 2.2);
      if (omega < 0.02 && phase === 'coast') {
        omega = 0;
        phase = 'done';
        // 멈춘 뒤: 아직 벽에 있던 입자는 그대로 쉬고, 못 올라간 것은 덩어리로 남는다
        refreshStep();
        if (card && inExp) setCard(T.cardStopped, '■');
      }
      rot += omega * dt;
      drum.rotation.y = -rot;
      // 뚜껑: 돌리는 동안 덮고 열면 올라가 옆으로 비킨다
      const lidTarget = opened ? 1 : 0;
      const lk = lid.userData.k ?? 0;
      const nk = lk + (lidTarget - lk) * Math.min(1, dt * 3.5);
      lid.userData.k = nk;
      lid.position.set(nk * 0.9, WH + 0.06 + nk * 0.55, nk * -0.3);
      lid.rotation.z = -nk * 0.5;
      lid.visible = nk < 0.98;
      // 입자
      upd(cr, crystals, dt, true);
      upd(dr, drops, dt, false);
      // 받이 얼룩: 빠져나간 만큼 진해진다
      const flown = phase === 'idle' ? 0 : smooth(0.0, 1.0, tRun / SPIN_TIME);
      stainMat.opacity = out.removed * flown * 0.75;
      lostMat.opacity = out.lost * flown * 0.9;
      // 안쪽으로 당기는 화살표
      const k = 0.15 + 0.85 * clamp01(omega / 6);
      const am = new THREE.Matrix4();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        // 원뿔 끝이 통 가운데를 향한다(벽이 결정을 안쪽으로 당기는 힘 — 바깥으로 미는 힘이 아님)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
        am.compose(p3.set(Math.cos(a) * (R - 0.2 - 0.05 * k), WH + 0.02, Math.sin(a) * (R - 0.2 - 0.05 * k)), q, new THREE.Vector3(k * 1.6, k * 1.6, k * 1.6));
        inward.setMatrixAt(i, am);
      }
      inward.instanceMatrix.needsUpdate = true;
      q.identity();
      // 곧은 길 기준선
      const len = Math.min(0.58, 0.1 + 0.1 * omega); // 둘레 받이 벽(반지름 RC) 안에서 멈춘다
      path.visible = omega > 0.5;
      path.scale.set(1, 1, len);
      path.position.set(R + 0.012, WH * 0.5, len / 2);
      arrowTip.visible = path.visible;
      arrowTip.position.set(R + 0.012, WH * 0.5, len + 0.04);
    }
  };
}

function rand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

