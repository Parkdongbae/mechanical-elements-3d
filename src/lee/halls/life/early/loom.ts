// life-loom ★ 「직기 체험」: 실물 크기 직기(폭 약 1.3 m). 세로 날실 14가닥이 종광(틀)에 걸려 홀수·짝수가 번갈아 올라가 길(개구)을 열고,
// 북이 그 길로 씨실을 나르고, 바디가 씨실을 쳐서 붙인다. 짜 놓은 천 그림은 줄마다 위·아래가 번갈아 엮이는 모양(평직)으로 자란다.
// 길을 열지 않고 북을 보내면 날실에 걸려 멈추고, 같은 쪽 날실을 연달아 올리거나 바디를 빼먹으면 흠 있는 줄이 생겨 다 짠 뒤 풀리는 천이 된다.
// 한 뼘 = 8줄은 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, type TagItem, light } from '../common';
import { EARLY } from '../data';
import { Demo, Tweens, demoButton, ease, focusEarly, head, tail } from './ui';
import { box, cylX } from './lib';

export const LOOM_STATION: [number, number] = [-6.6, 7.9];
export const LX = -6.6;
export const LZ = 5.2;
const Y0 = 1.0;
const NT = 14; // 날실 수
const DX = 0.09; // 날실 간격
const ZB = -1.15; // 날실 감개(뒤)
const ZH = -0.22; // 종광
const ZF = 0.45; // 천이 시작되는 자리(fell)
const ZSH = 0.18; // 북 길
const SHED = 0.12; // 길이 열리는 높이(종광이 오르내리는 폭)
const TOTAL = 8;
const CW = 40; // 천 그림 한 칸 폭(px)
const RH = 36; // 한 줄 높이(px)

type Row = { kind: 'ok' | 'same' | 'loose'; shed: 'odd' | 'even' };

export function buildLoom(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.loom;
  const G = EARLY.tags;
  const S = c.statics;
  const root = c.kit.root;
  const warpCol = 0x3d5878;
  const weftCol = 0x9c3b34;
  const wx = (j: number): number => LX + (j - (NT - 1) / 2) * DX;

  // ── 틀 ──
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-1.3, 1.35]) box(S, c.M.wood, 0.1, 1.75, 0.1, LX + sx, 0.875, LZ + sz);
    box(S, c.M.wood, 0.09, 0.09, 2.7, LX + sx, 1.72, LZ + 0.02);
    box(S, c.M.wood, 0.09, 0.09, 2.7, LX + sx, 0.25, LZ + 0.02);
    box(S, c.M.wood, 0.07, 0.07, 1.7, LX + sx, Y0 - 0.12, LZ + 0.1);
  }
  for (const sz of [-1.3, 1.35]) {
    box(S, c.M.wood, 1.8, 0.09, 0.09, LX, 1.72, LZ + sz);
    box(S, c.M.wood, 1.8, 0.09, 0.09, LX, 0.25, LZ + sz);
  }
  box(S, c.M.woodDark, 1.5, 0.05, 0.1, LX, Y0 - 0.06, LZ + ZF + 0.0); // 가슴 막대(천이 시작되는 자리)
  c.kit.collider.addBox(LX, LZ + 0.02, 1.0, 1.45);
  // 날실 감개(뒤)와 천 감개(앞)
  const warpBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 24), c.M.clothBlue);
  warpBeam.rotation.z = Math.PI / 2;
  warpBeam.position.set(LX, Y0 - 0.02, LZ + ZB);
  S.add(warpBeam);
  for (const ex of [-0.78, 0.78]) cylX(S, c.M.steel, 0.045, 0.14, LX + ex, Y0 - 0.02, LZ + ZB, 10);
  const clothBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 20), c.M.clothRed);
  clothBeam.rotation.z = Math.PI / 2;
  clothBeam.position.set(LX, Y0 - 0.1, LZ + 1.2);
  S.add(clothBeam);
  for (const ex of [-0.78, 0.78]) cylX(S, c.M.steel, 0.04, 0.14, LX + ex, Y0 - 0.1, LZ + 1.2, 10);
  // 기계 위쪽 이음 막대(종광이 걸려 오르내리는 도르래)
  for (const z of [ZH - 0.04, ZH + 0.06]) cylX(S, c.M.steel, 0.03, 1.7, LX, 1.72, LZ + z, 8);

  // ── 종광(홀수·짝수) ──
  const mkHeddle = (isOdd: boolean): THREE.Group => {
    const g = new THREE.Group();
    const zz = isOdd ? ZH - 0.05 : ZH + 0.05;
    box(g, c.M.iron, 1.5, 0.035, 0.035, 0, 0.42, zz);
    box(g, c.M.iron, 1.5, 0.035, 0.035, 0, -0.42, zz);
    for (const sx of [-0.74, 0.74]) box(g, c.M.iron, 0.035, 0.85, 0.035, sx, 0, zz);
    for (let j = isOdd ? 0 : 1; j < NT; j += 2) box(g, c.M.brass, 0.004, 0.84, 0.004, wx(j) - LX, 0, zz);
    mergeStatic(g);
    g.position.set(LX, Y0, LZ);
    root.add(g);
    return g;
  };
  const hOdd = mkHeddle(true);
  const hEven = mkHeddle(false);

  // ── 바디(빗살) ──
  const reed = new THREE.Group();
  box(reed, c.M.woodDark, 1.62, 0.05, 0.06, 0, 0.3, 0);
  box(reed, c.M.woodDark, 1.62, 0.05, 0.06, 0, -0.26, 0);
  for (const sx of [-0.8, 0.8]) box(reed, c.M.woodDark, 0.05, 0.6, 0.06, sx, 0.02, 0);
  for (let k = 0; k < 29; k++) box(reed, c.M.steel, 0.005, 0.55, 0.01, -0.75 + k * 0.0535, 0.02, 0);
  mergeStatic(reed);
  reed.position.set(LX, Y0, LZ - 0.02);
  root.add(reed);

  // ── 날실(구간 두 개씩) ──
  const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.008, 1), new THREE.MeshStandardMaterial({ color: warpCol, roughness: 0.8 }), NT * 2);
  segs.frustumCulled = false;
  root.add(segs);

  // ── 북 + 씨실 자국 ──
  const shuttle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 0.07), c.M.woodDark);
  const nose1 = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 8), c.M.woodDark);
  nose1.rotation.z = Math.PI / 2;
  nose1.position.x = 0.185;
  const nose2 = nose1.clone();
  nose2.rotation.z = -Math.PI / 2;
  nose2.position.x = -0.185;
  const bobbin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 10), new THREE.MeshStandardMaterial({ color: weftCol, roughness: 0.8 }));
  bobbin.rotation.z = Math.PI / 2;
  bobbin.position.y = 0.03;
  shuttle.add(body, nose1, nose2, bobbin);
  mergeStatic(shuttle, [bobbin]);
  root.add(shuttle);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.007, 0.007), new THREE.MeshStandardMaterial({ color: weftCol, roughness: 0.8 }));
  root.add(trail);
  const SH_L = LX - 0.78;
  const SH_R = LX + 0.78;
  shuttle.position.set(SH_L, Y0, LZ + ZSH);
  trail.visible = false;

  // ── 짜 놓은 천(그림) ──
  const CWID = NT * CW;
  const CHEI = TOTAL * RH * 2;
  const cvs = document.createElement('canvas');
  cvs.width = CWID;
  cvs.height = CHEI;
  const clothTex = new THREE.CanvasTexture(cvs);
  clothTex.colorSpace = THREE.SRGBColorSpace;
  clothTex.anisotropy = 8;
  const mPerPx = (NT * DX) / CWID;
  const clothW = NT * DX;
  const clothL = CHEI * mPerPx;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(clothW, clothL), new THREE.MeshStandardMaterial({ map: clothTex, color: 0xc8c8c8, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.set(LX, Y0 - 0.025, LZ + ZF + clothL / 2);
  root.add(cloth);

  tags.push(
    { text: T.tagWarp, pos: [LX - 1.0, Y0 + 0.22, LZ + ZB + 0.2], color: 0x6f8fb4 },
    { text: T.tagHeddle, pos: [LX + 1.0, Y0 + 0.78, LZ + ZH], color: 0xc79a45 },
    { text: T.tagReed, pos: [LX + 1.02, Y0 + 0.34, LZ - 0.02], color: 0x9aa7b4 },
    { text: T.tagShuttle, pos: [LX - 1.0, Y0 + 0.14, LZ + ZSH + 0.12], color: 0xd9b26a },
    { text: T.tagCloth, pos: [LX + 1.0, Y0 - 0.12, LZ + 1.0], color: 0xc0676a },
    { text: G.loomDemo, pos: [LX, 0.12, LZ + 1.68], pitch: 0.55, color: 0x8a9aa0 }
  );
  light(c, [LX + 0.6, 5.8, LZ + 3.2], [LX, Y0, LZ + 0.1], { intensity: 180, angle: 0.5, lens: 'warm', color: 0xffe9cf, shadow: true });
  light(c, [LX - 0.8, 5.8, LZ - 2.0], [LX, Y0, LZ], { intensity: 100, angle: 0.5, lens: 'warm', color: 0xffe9cf });

  // ── 상태 ──
  const tw = new Tweens();
  const demo = new Demo();
  let level = 0;
  let shedT = 0; // 목표(−1 짝수 올림, +1 홀수 올림, 0 닫힘)
  let shed = 0; // 지금(부드럽게)
  let shedName: 'none' | 'odd' | 'even' = 'none';
  let lastShed: 'odd' | 'even' | null = null;
  let sameFlag = false;
  let side: 'L' | 'R' = 'L';
  let needBeat = false;
  let pending: Row | null = null;
  const rows: Row[] = [];
  let reedK = 0; // 0 쉬는 자리, 1 천 쪽으로 침
  let shX = SH_L;
  let done = false;
  let inExp = false;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mRows: { set(k: number, text?: string): void } | null = null;
  let hintEl: HTMLElement | null = null;
  let lvSeg: { set(i: number): void } | null = null;
  const btn: Record<string, HTMLButtonElement | null> = { odd: null, even: null, shuttle: null, beat: null };
  const setCard = (k: readonly string[], big: string): void => card?.set(big, k[0]!, k[1]);

  const drawCloth = (): void => {
    const g = cvs.getContext('2d')!;
    g.clearRect(0, 0, CWID, CHEI);
    let y = 0;
    rows.forEach((r) => {
      const pitch = r.kind === 'loose' ? RH * 1.9 : RH;
      const bandH = r.kind === 'loose' ? RH * 0.46 : RH * 0.82;
      const by = y + (pitch - bandH) / 2;
      // 씨실 띠
      g.fillStyle = r.kind === 'ok' ? '#9c3b34' : r.kind === 'same' ? '#d1796b' : '#b04a3f';
      g.fillRect(0, by, CWID, bandH);
      if (r.kind === 'ok') {
        // 날실이 위로 지나는 칸(홀수 올림 줄에서는 홀수 날실이 위)
        for (let j = 0; j < NT; j++) {
          const warpOver = (j % 2 === 0) === (r.shed === 'odd');
          if (warpOver) {
            g.fillStyle = '#4b6c93';
            g.fillRect(j * CW + CW * 0.18, by - 1, CW * 0.64, bandH + 2);
          }
        }
      } else if (r.kind === 'same') {
        // 엮이지 않고 빠져나온 씨실(고리)
        g.strokeStyle = '#e0a090';
        g.lineWidth = 3;
        for (let j = 1; j < NT; j += 3) {
          g.beginPath();
          g.arc(j * CW + CW * 0.5, by, CW * 0.5, Math.PI, 0);
          g.stroke();
        }
      }
      // 날실(세로 선) — 줄과 줄 사이도 이어 보이게
      g.fillStyle = '#3d5878';
      for (let j = 0; j < NT; j++) g.fillRect(j * CW + CW * 0.44, y, CW * 0.12, pitch);
      if (r.kind === 'ok') {
        for (let j = 0; j < NT; j++) {
          const warpOver = (j % 2 === 0) === (r.shed === 'odd');
          if (warpOver) {
            g.fillStyle = '#4b6c93';
            g.fillRect(j * CW + CW * 0.18, by, CW * 0.64, bandH);
          }
        }
      }
      y += pitch;
    });
    clothTex.needsUpdate = true;
  };
  const refresh = (): void => {
    mRows?.set(rows.length / TOTAL, T.rowsText(rows.length, TOTAL));
    // 다음 할 일 안내(쉬움)
    let next: 'odd' | 'even' | 'shuttle' | 'beat' | null = null;
    let hint = '';
    if (done) hint = T.hints.done;
    else if (needBeat) {
      next = 'beat';
      hint = T.hints.beat;
    } else if (shedName === 'none') {
      next = lastShed === 'odd' ? 'even' : 'odd';
      hint = next === 'odd' ? T.hints.raiseOdd : T.hints.raiseEven;
    } else {
      next = 'shuttle';
      hint = side === 'L' ? T.hints.shuttleRight : T.hints.shuttleLeft;
    }
    if (hintEl) {
      hintEl.style.display = level === 0 ? '' : 'none';
      hintEl.innerHTML = `<p><b>${T.hintNow}</b> ${hint}</p>`;
    }
    for (const k of ['odd', 'even', 'shuttle', 'beat'] as const) {
      const b = btn[k];
      if (b) b.className = level === 0 && next === k ? 'mk-btn mk-btn-primary' : 'mk-btn';
    }
    if (btn.shuttle) btn.shuttle.textContent = side === 'L' ? T.shuttleRight : T.shuttleLeft;
  };
  const finishCheck = (): void => {
    if (rows.length >= TOTAL && !needBeat) {
      done = true;
      const flawed = rows.some((r) => r.kind !== 'ok');
      setCard(flawed ? T.resultBad : T.resultOk, flawed ? '✕' : '✓');
    }
  };
  const commitLoose = (): void => {
    if (pending) {
      pending.kind = 'loose';
      rows.push(pending);
      pending = null;
      needBeat = false;
      drawCloth();
      trail.visible = false;
    }
  };
  const raise = (which: 'odd' | 'even'): void => {
    if (tw.busy || done) return;
    // 바디를 빼먹은 줄은 성긴 줄로 남기고, 그 까닭 카드를 덮어쓰지 않는다
    let loose = false;
    if (needBeat) {
      setCard(T.failLoose, '✕');
      commitLoose();
      loose = true;
      if (rows.length >= TOTAL) return finishCheck();
    }
    if (lastShed === which && rows.length > 0) {
      sameFlag = true;
      setCard(T.failSame, '✕');
    } else if (!loose) setCard(which === 'odd' ? T.okOdd : T.okEven, '○');
    shedName = which;
    shedT = which === 'odd' ? 1 : -1;
    refresh();
  };
  const send = (): void => {
    if (tw.busy || done) return;
    if (needBeat) {
      setCard([T.needBeatFirst, T.hints.beat], '○');
      return;
    }
    if (shedName === 'none') {
      // 날실에 걸려 멈춘다
      const dir = side === 'L' ? 1 : -1;
      const x0 = shX;
      setCard(T.failBlocked, '✕');
      tw.add(0.5, (k) => (shX = x0 + dir * 0.2 * Math.sin(k * Math.PI)));
      return;
    }
    const dir = side === 'L' ? 1 : -1;
    const x0 = side === 'L' ? SH_L : SH_R;
    const x1 = side === 'L' ? SH_R : SH_L;
    trail.visible = true;
    const row: Row = { kind: sameFlag ? 'same' : 'ok', shed: shedName };
    tw.add(
      1.1,
      (k) => {
        shX = x0 + (x1 - x0) * ease(k);
        // 씨실 자국: 출발한 쪽에서 북까지
        const a = Math.min(x0, shX);
        const b = Math.max(x0, shX);
        trail.scale.set(Math.max(0.001, b - a), 1, 1);
        trail.position.set((a + b) / 2, Y0 + (shedName === 'odd' ? 0 : 0), LZ + ZSH);
      },
      () => {
        side = dir > 0 ? 'R' : 'L';
        pending = row;
        needBeat = true;
        lastShed = shedName === 'none' ? lastShed : shedName;
        sameFlag = false;
        setCard(T.okShuttle, '○');
        refresh();
      }
    );
  };
  const beat = (): void => {
    if (tw.busy || done) return;
    if (!needBeat) {
      setCard([T.needWeftFirst, shedName === 'none' ? (lastShed === 'odd' ? T.hints.raiseEven : T.hints.raiseOdd) : side === 'L' ? T.hints.shuttleRight : T.hints.shuttleLeft], '○');
      return;
    }
    tw.add(
      0.8,
      (k) => (reedK = Math.sin(k * Math.PI)),
      () => {
        reedK = 0;
        if (pending) {
          rows.push(pending);
          pending = null;
        }
        needBeat = false;
        trail.visible = false;
        shedT = 0;
        shedName = 'none';
        drawCloth();
        setCard(T.okBeat, '○');
        refresh();
        finishCheck();
      }
    );
  };
  const restart = (): void => {
    tw.clear();
    rows.length = 0;
    pending = null;
    needBeat = false;
    shedT = 0;
    shedName = 'none';
    lastShed = null;
    sameFlag = false;
    side = 'L';
    shX = SH_L;
    reedK = 0;
    done = false;
    trail.visible = false;
    drawCloth();
    setCard(T.cardStart, '1');
    refresh();
  };
  const setLevel = (i: number): void => {
    level = i;
    lvSeg?.set(i);
    refresh();
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      inExp = true;
      lvSeg = x.panel.choices(T.levels.map((l) => `${T.level}: ${l}`), (i) => (demo.stop(), setLevel(i)), level);
      hintEl = x.panel.text([''], 'mk-exp-note');
      btn.odd = x.panel.button(T.raiseOdd, () => (demo.stop(), raise('odd')));
      btn.even = x.panel.button(T.raiseEven, () => (demo.stop(), raise('even')));
      btn.shuttle = x.panel.button(T.shuttleRight, () => (demo.stop(), send()));
      btn.beat = x.panel.button(T.beat, () => (demo.stop(), beat()));
      x.panel.button(T.restart, () => (demo.stop(), restart()));
      demoButton(x, () => {
        restart();
        const list: [number, () => void][] = [];
        let t0 = 0.5;
        for (let r = 0; r < TOTAL; r++) {
          const which = r % 2 === 0 ? 'odd' : 'even';
          list.push([t0, () => raise(which)], [t0 + 0.9, () => send()], [t0 + 2.4, () => beat()]);
          t0 += 3.4;
        }
        demo.start(list);
      });
      mRows = x.panel.meter(T.meterRows);
      card = x.panel.card();
      tail(x, T);
      restart();
      setLevel(level);
      focusEarly(x, { pos: [LX + 0.95, Y0 + 1.75, LZ + 2.7], target: [LX, Y0, LZ + 0.2] }, [LX, Y0, LZ + 0.2]);
      x.setOrbitLimits(1.6, 6);
    },
    update() {},
    exit() {
      demo.stop();
      tw.clear();
      inExp = false;
      card = mRows = hintEl = lvSeg = null;
      btn.odd = btn.even = btn.shuttle = btn.beat = null;
    }
  };
  c.kit.station({ id: 'life-loom', title: T.title, pos: LOOM_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.1, desc: T.desc, experience: exp });
  void inExp;
  drawCloth();

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const ez = new THREE.Vector3(0, 0, 1);
  return {
    update(dt) {
      demo.update(dt);
      tw.update(dt);
      shed += (shedT - shed) * Math.min(1, dt * 7);
      if (Math.abs(shedT - shed) < 0.002) shed = shedT;
      hOdd.position.y = Y0 + shed * SHED;
      hEven.position.y = Y0 - shed * SHED;
      reed.position.z = LZ - 0.02 + reedK * 0.42;
      // 날실: 감개 → 종광 → 천 시작 자리
      for (let j = 0; j < NT; j++) {
        const isOdd = j % 2 === 0;
        const off = shed * SHED * (isOdd ? 1 : -1);
        const A = pA.set(wx(j), Y0, LZ + ZB);
        const H = pB.set(wx(j), Y0 + off, LZ + ZH);
        mid.addVectors(A, H).multiplyScalar(0.5);
        dir.subVectors(H, A);
        let len = dir.length();
        q.setFromUnitVectors(ez, dir.normalize());
        m4.compose(mid, q, sc.set(1, 1, len));
        segs.setMatrixAt(j * 2, m4);
        const F = pA.set(wx(j), Y0, LZ + ZF);
        mid.addVectors(H, F).multiplyScalar(0.5);
        dir.subVectors(F, H);
        len = dir.length();
        q.setFromUnitVectors(ez, dir.normalize());
        m4.compose(mid, q, sc.set(1, 1, len));
        segs.setMatrixAt(j * 2 + 1, m4);
      }
      segs.instanceMatrix.needsUpdate = true;
      shuttle.position.set(shX, Y0, LZ + ZSH);
    }
  };
}
