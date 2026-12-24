// radio-scan ★ 그림을 줄로 나누어 보내기 — 닙코 원판 두 개가 마주 선 실험대.
// 모형 규칙(단순하게 그린 모형): 구멍 하나가 그림 한 줄을 훑는다. 보내는 쪽은 한 줄의 밝기를 차례로 신호로 바꾸고, 받는 쪽 원판은 받은 신호를 N칸씩 끊어 줄로 쌓는다.
// 받는 원판이 보내는 원판과 같은 빠르기가 아니면(ρ ≠ 1) 줄이 한 칸씩 밀려 그림이 기울고 장마다 흘러간다. 8줄·16줄은 체험용 숫자, 30줄은 닙코 원판 구멍 수에 맞춘 값이다.
// 원판 한 바퀴 = 그림 한 장(실제보다 느리게 보여 줘요).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, D_COLOR, OK_COLOR, BAD_COLOR, clamp01, light, statusLine, subHead, levelChoice, Demo, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { Exp3, type Part, box, cyl, loc, mesh, panelView, setRod, stand, tagGate } from '../c/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { LINES, SRC, lines, source } from './scansim';
import { DX } from './text';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.scan;
const SLOT = SLOTS['radio-scan']!;
const PH = 0.8;
/** 원판 한 바퀴(= 그림 한 장)에 걸리는 시간(초) — 보여 주려고 느리게 */
const REV = 2.6;
const DISC_R = 0.36;
const PIC = 0.46;
const Y0 = 0.62;
const PS = 1.25;
const DS = 0.74;

export function buildScan(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.7, 0.62, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const neonMat = new THREE.MeshStandardMaterial({ color: 0x331208, emissive: 0xff6a2a, emissiveIntensity: 0, roughness: 0.4 });
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x20262e, emissive: 0x7fd0ff, emissiveIntensity: 0, roughness: 0.4, metalness: 0.4 });

  const src = source();
  const sim = {
    n: 30,
    lines: lines(src, 30),
    recv: new Float32Array(30 * 30).fill(-1),
    rho: 1,
    theta: 0,
    spin: false,
    send: false,
    kPrev: 0,
    kf: 0,
    frames: 0,
    goodRev: 0,
    sinceChange: 0,
    lv: 0 as 0 | 1,
    msg: '',
    active: false,
    done: false,
    lamp: 0,
    rows: -1,
    cols: -1,
    curBright: 0
  };

  // ── 정적: 받침판·모터·기둥 ──
  box(3.2, 0.04, 1.1, M.woodLight, 0, 0.02, 0, st);
  for (const x of [-DS, DS]) {
    box(0.18, 0.2, 0.18, M.frame, x, 0.14, -0.08, st);
    cyl(0.012, 0.012, 0.5, M.iron, x, 0.4, -0.0, st, 8).rotation.x = Math.PI / 2;
  }
  box(0.2, 0.2, 0.16, M.iron, -DS, 0.14, -0.3, st);
  box(0.2, 0.16, 0.16, M.iron, DS, 0.14, -0.3, st);
  // 그림 틀(보내려는 그림 · 화면 틀)
  for (const x of [-PS, PS]) {
    box(PIC + 0.08, PIC + 0.08, 0.04, M.ebonite, x, Y0, -0.04, st);
    box(0.05, 0.4, 0.05, M.iron, x, 0.22, -0.06, st);
  }
  // 선(광전 소자 → 네온등)
  const wirePts: [number, number, number][] = [[-DS, 0.3, -0.28], [-DS, 0.12, -0.34], [DS, 0.12, -0.34], [DS, 0.3, -0.28]];
  for (let i = 0; i + 1 < wirePts.length; i++) {
    const r = mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 5), M.cord, 0, 0, 0, st);
    setRod(r, wirePts[i]!, wirePts[i + 1]!);
  }

  // ── 그림판들 ──
  const mkPic = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, x: number): Board => {
    const b = new Board(256, 256, PIC, PIC, draw, 0.9);
    (b.mesh.material as THREE.MeshStandardMaterial).map!.magFilter = THREE.NearestFilter;
    (b.mesh.material as THREE.MeshStandardMaterial).map!.minFilter = THREE.NearestFilter;
    b.mesh.position.set(x, Y0, -0.012);
    dyn.add(b.mesh);
    return b;
  };
  const drawSend = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    const n = sim.n;
    const cw = w / n;
    for (let r = 0; r < n; r++)
      for (let q = 0; q < n; q++) {
        const v = sim.lines[r * n + q]!;
        const k = Math.round(40 + v * 200);
        g.fillStyle = `rgb(${k},${k},${k})`;
        g.fillRect(q * cw, r * cw, cw + 0.6, cw + 0.6);
      }
    // 지금 훑는 줄
    if (sim.rows >= 0) {
      g.fillStyle = 'rgba(255,230,120,0.38)';
      g.fillRect(0, sim.rows * cw, w, cw);
      g.fillStyle = 'rgba(255,230,120,0.95)';
      g.fillRect(Math.max(0, sim.cols) * cw, sim.rows * cw, cw, cw);
    }
    void h;
  };
  const drawRecv = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    const n = sim.n;
    const cw = w / n;
    g.fillStyle = c.bright ? '#2a1a14' : '#150d0a';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < n; r++)
      for (let q = 0; q < n; q++) {
        const v = sim.recv[r * n + q]!;
        if (v < 0) continue;
        g.fillStyle = `rgb(${Math.round(30 + v * 225)},${Math.round(14 + v * 110)},${Math.round(8 + v * 40)})`;
        g.fillRect(q * cw, r * cw, cw + 0.6, cw + 0.6);
      }
  };
  const picS = mkPic(drawSend, -PS);
  const picR = mkPic(drawRecv, PS);

  // ── 신호 막대판(밝기 신호) ──
  const sig = new Board(1024, 300, 1.3, 0.38, () => {}, 0.7);
  sig.mesh.position.set(0, 1.12, -0.06);
  dyn.add(sig.mesh);
  box(1.38, 0.46, 0.03, M.ebonite, 0, 1.12, -0.09, st);
  const drawSig = (): void => {
    sig.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#f4ead2' : '#18130d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = c.bright ? '#4a3420' : '#f3e6c4';
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(DX.sigLine, 18, 38);
      const n = sim.n;
      const bw = (w - 60) / n;
      const row = Math.max(0, sim.rows);
      for (let q = 0; q < n; q++) {
        const v = sim.lines[row * n + q]!;
        const bh = (h - 110) * v;
        g.fillStyle = q === sim.cols ? '#ffcf5a' : '#e0903a';
        g.fillRect(30 + q * bw + 1, h - 30 - bh, bw - 2, bh + 4);
      }
      g.strokeStyle = 'rgba(127,127,127,0.5)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(30, h - 28);
      g.lineTo(w - 30, h - 28);
      g.stroke();
    });
  };

  // ── 원판 ──
  const holeAt = (i: number, n: number): { r: number; a: number } => {
    const ro = 0.94;
    const ri = 0.56;
    return { r: (ro - (i * (ro - ri)) / Math.max(1, n - 1)) * DISC_R, a: -(i * Math.PI * 2) / n };
  };
  const mkDiscTex = (n: number): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1024;
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = '#2d333d';
    g.beginPath();
    g.arc(512, 512, 506, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6a7380';
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = '#1c2026';
    g.beginPath();
    g.arc(512, 512, 40, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < n; i++) {
      const h = holeAt(i, n);
      const pr = (h.r / DISC_R) * 506;
      const rad = n >= 30 ? 7 : n >= 16 ? 10 : 14;
      g.beginPath();
      g.arc(512 + Math.cos(h.a) * pr, 512 - Math.sin(h.a) * pr, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // 구멍 자리 표시(옅은 숫자 없이 점선 나선)
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const discMat = (t: THREE.CanvasTexture): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.5 });
  const mkDisc = (x: number): { g: THREE.Group; face: THREE.Mesh } => {
    const g = new THREE.Group();
    g.position.set(x, Y0, 0.08);
    const face = new THREE.Mesh(new THREE.CircleGeometry(DISC_R, 48), discMat(mkDiscTex(30)));
    g.add(face);
    dyn.add(g);
    return { g, face };
  };
  const dS = mkDisc(-DS);
  const dR = mkDisc(DS);
  const rebuildDiscs = (): void => {
    for (const d of [dS, dR]) {
      const m = d.face.material as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.map = mkDiscTex(sim.n);
      m.needsUpdate = true;
    }
  };
  // 훑고 있는 구멍 표시(작은 빛 구슬)
  const bead = new THREE.MeshBasicMaterial({ color: 0xffd45a, toneMapped: false });
  const beadS = mesh(new THREE.SphereGeometry(0.012, 8, 6), bead, 0, 0, 0.012, dS.g);
  const beadR = mesh(new THREE.SphereGeometry(0.012, 8, 6), bead, 0, 0, 0.012, dR.g);
  // 광전 소자와 네온등
  const cell = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14), cellMat, -DS, Y0 + 0.25, -0.1, dyn);
  cell.rotation.x = Math.PI / 2;
  const neon = mesh(new THREE.SphereGeometry(0.07, 14, 10), neonMat, DS, Y0, -0.06, dyn);
  const neonGlow = mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), DS, Y0, -0.06, dyn);
  const motorS = box(0.2, 0.14, 0.2, M.iron, -DS, 0.24, 0.12, dyn);
  const motorR = box(0.2, 0.14, 0.2, M.iron, DS, 0.24, 0.12, dyn);
  const pulse = mesh(new THREE.SphereGeometry(0.02, 8, 6), M.glowD, -DS, 0.12, -0.34, dyn);
  pulse.visible = false;

  // 이름표
  const TS = S.tagsSend;
  const TR = S.tagsRecv;
  // 이름표가 겹치지 않게: 원판 이름은 원판 위, 그림 이름은 그림 위, 광전 소자·네온등은 두 원판 사이 빈자리에
  tags.add(TS.disc, loc(px, PH, pz, yaw, -DS, Y0 + 0.56, 0.1), { yaw, color: D_COLOR });
  tags.add(TS.picture, loc(px, PH, pz, yaw, -PS - 0.08, Y0 + 0.42, 0), { yaw, color: D_COLOR });
  tags.add(TS.cell, loc(px, PH, pz, yaw, -DS + 0.56, Y0 + 0.25, -0.1), { yaw, color: D_COLOR });
  tags.add(TS.motor, loc(px, PH, pz, yaw, -DS, 0.42, 0.12), { yaw, color: D_COLOR });
  tags.add(TR.disc, loc(px, PH, pz, yaw, DS, Y0 + 0.56, 0.1), { yaw, color: D_COLOR });
  tags.add(TR.neon, loc(px, PH, pz, yaw, DS - 0.56, Y0 - 0.08, -0.05), { yaw, color: D_COLOR });
  tags.add(TR.frame, loc(px, PH, pz, yaw, PS + 0.08, Y0 + 0.42, 0), { yaw, color: D_COLOR });
  const gate = tagGate(c, 'radio:dtags');
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.9], [px, PH + 0.7, pz], { intensity: 170, angle: 0.55, lens: 'cool', color: 0xe8f0ff });

  // 떼어 보기
  const ex = new Explode(
    [
      { obj: dS.g, dir: [0, 0.4, 1], dist: 0.34, label: TS.disc.split('(')[0]!, labelOffset: [0, 0.4, 0] },
      { obj: cell, dir: [-0.5, 0.8, -0.4], dist: 0.24, label: TS.cell.split('(')[0]!, labelOffset: [0, 0.1, 0] },
      { obj: dR.g, dir: [0, 0.4, 1], dist: 0.34, label: TR.disc, labelOffset: [0, 0.4, 0] },
      { obj: neon, dir: [0.5, 0.8, -0.4], dist: 0.24, label: TR.neon.split('(')[0]!, labelOffset: [0, 0.1, 0] },
      { obj: motorS, dir: [0, -0.1, 0.9], dist: 0.2, label: TS.motor, labelOffset: [0, 0.1, 0] }
    ],
    { bright: c.bright, color: D_COLOR, labelH: 0.05 }
  );
  dyn.add(ex.labels);

  let status: ReturnType<typeof statusLine> | null = null;
  let spinBtn: HTMLButtonElement | null = null;
  let sendBtn: HTMLButtonElement | null = null;
  let linesCtl: { set(i: number): void } | null = null;
  let speedCtl: { set(v: number): void; el: HTMLElement } | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  const demo = new Demo();

  const setMsg = (t: string, k: 'ok' | 'bad' | 'info'): void => {
    if (sim.msg === t) return;
    sim.msg = t;
    status?.set(t, k);
  };

  const setN = (n: number): void => {
    sim.n = n;
    sim.lines = lines(src, n);
    sim.recv = new Float32Array(n * n).fill(-1);
    sim.kf = 0;
    sim.kPrev = 0;
    sim.sinceChange = 0;
    sim.goodRev = 0;
    sim.done = false;
    rebuildDiscs();
    drawSend2();
    picR.redraw();
    drawSig();
  };
  const drawSend2 = (): void => picS.redraw();

  const clearRecv = (): void => {
    sim.recv.fill(-1);
    sim.kPrev = sim.kf;
    sim.sinceChange = 0;
    sim.goodRev = 0;
    sim.done = false;
  };

  const spinSet = (on: boolean): void => {
    sim.spin = on;
    if (spinBtn) {
      spinBtn.classList.toggle('is-on', on);
      spinBtn.textContent = on ? `${S.exp.spin} — ${DX.on}` : S.exp.spin;
    }
  };
  const sendSet = (on: boolean): void => {
    sim.send = on;
    if (on) {
      clearRecv();
      sim.msg = '';
      spinSet(true);
    }
    sendBtn?.classList.toggle('is-on', on);
  };

  const rhoOf = (v: number): number => 1 + v / 100;
  let speedPct = 0;

  const reset = (): void => {
    demo.stop();
    sim.lv = (sim.lv ?? 0) as 0 | 1;
    speedPct = sim.lv === 0 ? 0 : 6;
    sim.rho = rhoOf(speedPct);
    speedCtl?.set(speedPct);
    if (speedCtl) speedCtl.el.style.display = sim.lv === 0 ? 'none' : '';
    linesCtl?.set(2);
    setN(30);
    spinSet(false);
    sendSet(false);
    sim.msg = '';
    setMsg(sim.lv === 0 ? S.exp.taskNormal.replace('과제: ', '') : S.exp.taskNormal, 'info');
    if (sim.lv === 0) status?.set(DX.scanEasy, 'info');
  };

  const writeSamples = (kNow: number): void => {
    const n = sim.n;
    const total = n * n;
    const from = Math.floor(sim.kPrev);
    const to = Math.floor(kNow);
    for (let k = from + 1; k <= to && k - from < total * 2; k++) {
      const v = sim.lines[((k % total) + total) % total]!;
      let q = Math.floor(sim.rho * k) % total;
      if (q < 0) q += total;
      sim.recv[q] = v;
    }
    sim.kPrev = kNow;
  };

  const evaluate = (dt: number): void => {
    if (!sim.send) return;
    sim.sinceChange += dt;
    const off = Math.abs(sim.rho - 1) > 1e-6;
    // 한 바퀴(장 하나)가 지난 뒤에 판정
    if (sim.sinceChange < REV * 1.15) return;
    if (off) setMsg(S.exp.badSpeed, 'bad');
    else if (sim.n < 30) setMsg(S.exp.fewLines, 'bad');
    else if (!sim.done) {
      sim.done = true;
      setMsg(S.exp.ok, 'ok');
    }
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    also: S.also,
    more: S.more,
    notes: ['simple', 'exp', 'bigger'],
    get view() {
      return panelView(px, PH + 0.5, pz, yaw, 4.2, 0.75, 0.15);
    },
    get viewPhone() {
      return panelView(px, PH + 0.55, pz, yaw, 4.3, 0.7, 0);
    },
    orbit: [2.2, 7],
    build(x, p) {
      sim.active = true;
      levelChoice(p, (lv) => {
        sim.lv = lv;
        reset();
      }, sim.lv);
      status = statusLine(p);
      subHead(p, S.exp.lines);
      linesCtl = p.choices(S.exp.lineOpts, (i) => {
        setN(LINES[i]!);
        if (sim.send) sendSet(true);
        else sim.msg = '';
        if (LINES[i]! < 30) setMsg(S.exp.fewLines, 'info');
      }, 2);
      subHead(p, S.exp.speed);
      speedCtl = p.slider({
        label: `${DX.recvSide} ${S.exp.speed}`,
        min: -10,
        max: 10,
        step: 1,
        value: speedPct,
        format: (v) => `${100 + v}%`,
        ends: DX.speedEnds,
        onInput: (v) => {
          speedPct = v;
          sim.rho = rhoOf(v);
          if (sim.send) {
            clearRecv();
            sim.msg = '';
          }
        }
      });
      meter = p.meter(DX.offMeter);
      spinBtn = p.button(S.exp.spin, () => {
        demo.stop();
        spinSet(!sim.spin);
        if (!sim.spin) sendSet(false);
      });
      sendBtn = p.button(S.exp.send, () => {
        demo.stop();
        sendSet(true);
      }, true);
      explodeSlider(p, ex);
      p.button(TEXT.ui.demo, () => startDemo());
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt, t) {
      void t;
      demo.update(dt);
      if (sim.spin) {
        sim.theta += (dt * Math.PI * 2) / REV;
        sim.kf += (dt * sim.n * sim.n) / REV;
      }
      dS.g.rotation.z = sim.theta;
      dR.g.rotation.z = sim.theta * sim.rho;
      const n = sim.n;
      const kk = sim.kf;
      const row = Math.floor(kk / n) % n;
      const col = Math.floor(kk) % n;
      let redraw = false;
      if (sim.spin && (row !== sim.rows || col !== sim.cols)) {
        sim.rows = row;
        sim.cols = col;
        redraw = true;
      }
      if (sim.send) {
        writeSamples(kk);
        redraw = true;
      }
      if (redraw) {
        picS.redraw();
        picR.redraw();
        drawSig();
      }
      // 훑는 구멍 표시(원판 위 구멍 자리)
      const h = holeAt(row, n);
      beadS.position.set(Math.cos(h.a) * h.r, -Math.sin(h.a) * h.r * -1, 0.012);
      beadS.position.set(Math.cos(h.a) * h.r, Math.sin(h.a) * h.r, 0.012);
      beadS.visible = sim.spin;
      // 받는 쪽 구멍 표시(받는 원판 쪽 줄)
      const rq = Math.floor((sim.rho * kk) / n);
      const rRow = ((rq % n) + n) % n;
      const hr = holeAt(rRow, n);
      beadR.position.set(Math.cos(hr.a) * hr.r, Math.sin(hr.a) * hr.r, 0.012);
      beadR.visible = sim.spin;
      // 광전 소자·네온등
      const v = sim.spin ? sim.lines[row * n + col]! : 0;
      sim.curBright += (v - sim.curBright) * Math.min(1, dt * 20);
      cellMat.emissiveIntensity = 0.3 + sim.curBright * 2.2;
      neonMat.emissiveIntensity = sim.send ? 0.3 + sim.curBright * 3 : 0;
      (neonGlow.material as THREE.MeshBasicMaterial).opacity = sim.send ? 0.15 + sim.curBright * 0.5 : 0;
      pulse.visible = sim.send;
      if (sim.send) {
        const u = (t * 1.2) % 1;
        const tot = 0.18 + 1.48 + 0.18;
        const d = u * tot;
        if (d < 0.18) pulse.position.set(-DS, 0.3 - d, -0.28 - d * 0.33);
        else if (d < 1.66) pulse.position.set(-DS + (d - 0.18), 0.12, -0.34);
        else pulse.position.set(DS, 0.12 + (d - 1.66), -0.34 + (d - 1.66) * 0.33);
        (pulse.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + sim.curBright * 3;
      }
      motorS.rotation.x = 0;
      meter?.set(clamp01(Math.abs(sim.rho - 1) / 0.1), Math.abs(sim.rho - 1) < 1e-6 ? DX.none : `${Math.abs(Math.round((sim.rho - 1) * 100))}%`);
      evaluate(dt);
      ex.update(dt);
      void motorR;
      void OK_COLOR;
      void BAD_COLOR;
      void neon;
    },
    exit() {
      sim.active = false;
      demo.stop();
      sendSet(false);
      spinSet(false);
      sim.rows = -1;
      sim.cols = -1;
      ex.set(0, true);
      picS.redraw();
      beadS.visible = false;
      beadR.visible = false;
      pulse.visible = false;
      cellMat.emissiveIntensity = 0;
      neonMat.emissiveIntensity = 0;
      (neonGlow.material as THREE.MeshBasicMaterial).opacity = 0;
      status = null;
      spinBtn = null;
      sendBtn = null;
      linesCtl = null;
      speedCtl = null;
      meter = null;
      gate(true);
    }
  });

  function startDemo(): void {
    reset();
    // 시범은 두 원판이 같은 빠르기일 때 줄 수만 바꾸어 보여 준다(보통에서 눌러도 받는 쪽 빠르기를 맞춰 둔다)
    speedPct = 0;
    sim.rho = rhoOf(0);
    speedCtl?.set(0);
    status?.set(S.exp.demo, 'info');
    demo.start([
      { at: 0.2, run: () => { setN(8); linesCtl?.set(0); sendSet(true); } },
      { at: 4.2, run: () => { setN(16); linesCtl?.set(1); sendSet(true); } },
      { at: 8.6, run: () => { setN(30); linesCtl?.set(2); sendSet(true); } },
      { at: 14, run: () => status?.set(TEXT.ui.demoEnd, 'info') }
    ]);
  }

  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.3, experience: exp });
  void SRC;
  return {
    stations: 1,
    update() {}
  };
}
