// telegraph-cable-signal 긴 선에서 번지는 신호 — 선 길이·보내는 빠르기·반대 신호(톰슨)·거울 검류계를 바꿔 점과 줄을 보내 보는 체험.
// 기둥 발명품(해저 케이블)의 「어떻게 쓰나」를 맡는다. 번지는 정도·받는 장치의 세기는 원리를 보이는 모형이라 실제보다 과장했다(C.signal.exp.model).
// 모형(체험용 계산): 받는 신호 = 선 길이에 따라 줄어든 크기 × 천천히 오르내리는 곡선(1차 지연). 반대 신호는 본 신호 바로 뒤의 짧은 반대 신호가 꼬리를 깎는 것으로 그렸다.

import * as THREE from 'three';
import { type Ctx, C_COLOR, deskPlinth, addStation, Exp, light, wire, Board, ease, clamp01 } from '../common';
import { C, UI } from '../data';
import { sixCard } from '../../../../shared/sixCard';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { noteEl, note3d } from '../../../../shared/note';
import { textSprite } from '../../../../../musk/kit/text';
import { emissive } from '../../../../../musk/kit/mats';
import { CT } from './text';
import { seaMats, placeBeam } from './util';

const G = C.signal;
const X1 = 17.0;
const Z1 = 6.5;
const TOP = 0.85;

const MORSE: Record<string, string> = { S: '...', E: '.', A: '.-', R: '.-.' };

/** 낱말 → 칸(1 = 켜짐). 점 = 1칸, 줄 = 3칸, 점·줄 사이 1칸 쉼, 글자 사이 3칸 쉼 */
function slotsOf(word: string): number[] {
  const s: number[] = [];
  word.split('').forEach((ch, i) => {
    if (i) s.push(0, 0, 0);
    (MORSE[ch] ?? '').split('').forEach((m, j) => {
      if (j) s.push(0);
      const n = m === '.' ? 1 : 3;
      for (let q = 0; q < n; q++) s.push(1);
    });
  });
  s.push(0, 0, 0, 0);
  return s;
}

/** 켜짐/꺼짐 칸 → 「점-줄-점」 꼴(글자 사이는 띄움) */
function symbolsKo(on: boolean[]): string {
  const runs: { v: boolean; n: number }[] = [];
  for (const v of on) {
    const l = runs[runs.length - 1];
    if (l && l.v === v) l.n++;
    else runs.push({ v, n: 1 });
  }
  let out = '';
  let first = true;
  let afterGap = false;
  for (const r of runs) {
    if (r.v) {
      out += (first ? '' : afterGap ? ' ' : '-') + (r.n >= 2 ? UI.dash : UI.dot);
      first = false;
      afterGap = false;
    } else if (r.n >= 3) afterGap = true;
  }
  return out;
}

/** 켜짐/꺼짐 칸 → 글자(모르면 ?) */
function decode(on: boolean[]): string {
  const runs: { v: boolean; n: number }[] = [];
  for (const v of on) {
    const l = runs[runs.length - 1];
    if (l && l.v === v) l.n++;
    else runs.push({ v, n: 1 });
  }
  const rev: Record<string, string> = {};
  for (const k of Object.keys(MORSE)) rev[MORSE[k]!] = k;
  let cur = '';
  let out = '';
  for (const r of runs) {
    if (r.v) cur += r.n >= 2 ? '-' : '.';
    else if (r.n >= 3 && cur) {
      out += rev[cur] ?? '?';
      cur = '';
    }
  }
  if (cur) out += rev[cur] ?? '?';
  return out;
}

const SUB = 40; // 한 칸을 40 걸음으로

interface Run {
  slots: number[];
  r: Float32Array; // 받는 신호(곡선, 보내는 크기 1 기준)
  s: Float32Array; // 보내는 신호(반대 신호 포함)
  A: number;
  thr: number;
  on: boolean[];
  bad: boolean[];
  weak: boolean;
  text: string;
  syms: string;
  ok: boolean;
  dispGain: number;
}

export function buildSignal(c: Ctx): { stations: number; update(dt: number, t: number): void } {
  const k = c.kit;
  const M = c.M;
  const SM = seaMats(c);
  const bright = c.bright;

  deskPlinth(c, X1, Z1, 1.55, 0.62, TOP, Math.PI, true);
  light(c, [X1 - 0.6, 4.6, Z1 - 2.6], [X1, 1.3, Z1], { intensity: 190, angle: 0.5, lens: 'warm', color: 0xfff0d8 });

  const root = new THREE.Group();
  root.name = 'telegraph:cableSignal';
  root.position.set(X1, TOP, Z1);
  root.rotation.y = Math.PI;
  k.root.add(root);

  // ── 고정 부품(받침대·카드)은 정적 묶음으로: 월드 좌표로 바꿔 넣는다 ──
  const stat = new THREE.Group();
  stat.position.copy(root.position);
  stat.rotation.copy(root.rotation);
  stat.updateMatrixWorld(true);
  const addS = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.applyMatrix4(stat.matrixWorld);
    c.statics.add(m);
  };
  // 판 받침(나무 기둥 둘 + 가로대)
  for (const sx of [-1, 1]) addS(new THREE.BoxGeometry(0.07, 1.5, 0.07), M.woodDark, sx * 1.22, 0.75, -0.5);
  addS(new THREE.BoxGeometry(2.5, 0.07, 0.07), M.woodDark, 0, 0.5, -0.5);
  // 검류계 쪽 흰 카드(빛점이 맺히는 곳)
  addS(new THREE.BoxGeometry(0.95, 0.4, 0.03), M.white, 0.98, 0.3, -0.46);
  addS(new THREE.BoxGeometry(1.0, 0.04, 0.12), M.woodDark, 0.98, 0.1, -0.44);
  // 받는 쪽 거울 틀(작은 기둥 둘)
  // 보내는 쪽 전건 상자와 받침
  addS(new THREE.BoxGeometry(0.34, 0.12, 0.24), M.woodDark, -1.2, 0.06, 0.12);
  addS(new THREE.BoxGeometry(0.2, 0.03, 0.06), M.brass, -1.2, 0.14, 0.12);
  addS(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 20), M.woodDark, -0.5, 0.015, 0.15);
  addS(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), M.woodDark, -0.5, 0.17, 0.15);
  // 전선: 전건 → 드럼 → 검류계
  const w1 = wire([-1.2, 0.15, 0.12], [-0.5, 0.2, 0.15], 0.012, SM.cableBlack, 0.06);
  const w2 = wire([-0.5, 0.12, 0.2], [0.6, 0.12, 0.12], 0.012, SM.cableBlack, 0.08);
  for (const m of [w1, w2]) {
    m.applyMatrix4(stat.matrixWorld);
    c.statics.add(m);
  }

  // ── 감은 선 드럼(길수록 많이 감김) ──
  const NT = 14;
  const tori: THREE.BufferGeometry[] = [];
  for (let i = 0; i < NT; i++) {
    const t = new THREE.TorusGeometry(0.2, 0.014, 6, 24);
    t.rotateX(Math.PI / 2);
    t.translate(0, 0.035 + i * 0.022, 0);
    tori.push(t.toNonIndexed());
  }
  const drumVerts = tori[0]!.attributes.position!.count;
  const winds = new THREE.Mesh(mergeFlat(tori), SM.cableBlack);
  winds.position.set(-0.5, 0, 0.15);
  root.add(winds);

  // ── 거울 검류계(작은 거울·철선·등불·빛점) ──
  const gal = new THREE.Group();
  gal.position.set(0.9, 0, 0.12);
  root.add(gal);
  const lamp = new THREE.Group();
  const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.14), M.frame);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), M.lensWarm);
  lampLens.rotation.y = Math.PI / 2;
  lampLens.position.x = 0.081;
  lamp.add(lampBox, lampLens);
  lamp.position.set(-0.5, 0.3, 0.02);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), M.iron);
  thread.position.set(0, 0.3, 0);
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.005, 16), new THREE.MeshStandardMaterial({ color: 0xeaf4ff, metalness: 1, roughness: 0.04 }));
  mirror.rotation.x = Math.PI / 2;
  mirror.rotation.z = Math.PI / 4;
  mirror.position.set(0, 0.3, 0);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), M.woodDark);
  frameL.position.set(-0.07, 0.17, 0);
  const frameR = frameL.clone();
  frameR.position.x = 0.07;
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.03), M.woodDark);
  frameTop.position.set(0, 0.36, 0);
  gal.add(lamp, thread, mirror, frameL, frameR, frameTop);
  root.updateMatrixWorld(true); // 분해 보기 이름표 자리를 바르게 잡도록 부모 행렬을 먼저 맞춘다
  const ex = new Explode(
    [
      { obj: lamp, dir: [-1, 0, 0], dist: 0.22, label: G.labels.lamp, labelOffset: [0, 0.14, 0] },
      { obj: thread, label: G.labels.thread, labelOffset: [0.2, -0.04, 0.02] },
      { obj: mirror, dir: [0, 1, 0], dist: 0.34, label: G.labels.mirror, labelOffset: [0, 0.1, 0] }
    ],
    { bright, color: C_COLOR, labelH: 0.075 }
  );
  gal.add(ex.labels);
  const spotMat = emissive(0xfff0b0, 4);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), spotMat);
  spot.position.set(0.08, 0.31, -0.55 + 0.02);
  gal.add(spot);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: bright ? 0.9 : 0.75, depthWrite: false });
  const beamGeo = new THREE.CylinderGeometry(0.004, 0.004, 1, 5);
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  gal.add(beam1, beam2);
  const spotLabel = textSprite(G.labels.spot, 0.075, { size: 48, weight: 800, color: bright ? '#1b2230' : '#fff6e0', bg: bright ? 'rgba(255,250,238,0.94)' : 'rgba(20,16,10,0.85)', pad: 14, radius: 16 });
  spotLabel.visible = false;
  gal.add(spotLabel);
  const simpleTag = note3d(G.exp.model, bright, 0.07);
  simpleTag.position.set(0, 0.62, 0.62);
  simpleTag.visible = false;
  root.add(simpleTag);

  // ── 판(보내는·받는 신호) ──
  const BW = 1280;
  const BH = 640;
  let run: Run | null = null;
  let cursor = 0; // 칸 단위(0 ~ slots.length)
  let playing = false;
  let galvOn = false;
  let revOn = false;
  let lenV = 0;
  let spdV = 0.5;
  let task: 0 | 1 = 0;
  const ink = bright ? '#1c2a33' : '#e8f3f7';
  const paper = bright ? '#f2efe3' : '#0d1f2b';
  const faint = bright ? 'rgba(28,42,51,0.3)' : 'rgba(232,243,247,0.2)';
  const board = new Board(BW, BH, 2.4, 1.2, (g, w, h) => drawBoard(g, w, h), bright ? 0.08 : 0.9); // 밝은 방에서는 빛을 거의 빼야 글·선이 바래지 않는다
  // 밝은 방에서는 조명에 종이색이 하얗게 바래 글·선이 옅어진다 → 빛을 받지 않는 판으로(그린 색 그대로)
  if (bright) {
    (board.mesh.material as THREE.Material).dispose();
    board.mesh.material = new THREE.MeshBasicMaterial({ map: board.tex, toneMapped: false });
  }
  board.mesh.position.set(0, 1.18, -0.5);
  board.mesh.rotation.x = -0.12;
  root.add(board.mesh);
  const noteBoard = note3d('simple', bright, 0.07);
  noteBoard.position.set(0.0, 0.76, -0.4);
  noteBoard.visible = false;
  root.add(noteBoard);


  function drawBoard(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = bright ? '#7a5c24' : '#c9a24a';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.font = '800 34px Pretendard, "Malgun Gothic", sans-serif';
    g.fillStyle = ink;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(G.exp.sent, 36, 40);
    g.fillText(G.exp.got + (galvOn ? ' · ' + G.labels.spot : ''), 36, 332);
    const x0 = 70;
    const x1 = w - 40;
    const n = run ? run.slots.length : 21;
    const pw = (x1 - x0) / n;
    const y1b = 215; // 보내는 줄 바닥선
    const A1 = 110; // 보내는 크기 1 의 높이(px)
    const y2b = 520; // 받는 줄 바닥선
    // 칸 선
    g.strokeStyle = faint;
    g.lineWidth = 1;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(x0 + i * pw, 70);
      g.lineTo(x0 + i * pw, 600);
      g.stroke();
    }
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, y1b);
    g.lineTo(x1, y1b);
    g.moveTo(x0, y2b);
    g.lineTo(x1, y2b);
    g.stroke();
    if (!run) return;
    const cx = x0 + Math.min(cursor, n) * pw;
    const steps = Math.min(n * SUB, Math.floor(cursor * SUB));
    // 보내는 신호(네모 펄스)
    g.strokeStyle = bright ? '#a24d0a' : '#ffb341';
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (i / SUB) * pw;
      const y = y1b - run.s[Math.min(i, run.s.length - 1)]! * A1;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // 받는 신호(둥글게 퍼진 물결)
    const gain = run.dispGain;
    g.strokeStyle = bright ? '#05506f' : '#6fd6ff';
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (i / SUB) * pw;
      const y = y2b - run.r[Math.min(i, run.r.length - 1)]! * gain * A1;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // 알아보는 기준선
    g.setLineDash([10, 8]);
    g.strokeStyle = bright ? '#7a5c24' : '#c9a24a';
    g.lineWidth = 2;
    const ty = y2b - run.thr * gain * A1;
    g.beginPath();
    g.moveTo(x0, ty);
    g.lineTo(x1, ty);
    g.stroke();
    g.setLineDash([]);
    // 칸마다 읽은 결과(켜짐 ●, 꺼짐 ○) — 틀리면 빨간 표시
    const done = Math.floor(cursor);
    for (let i = 0; i < Math.min(done, n); i++) {
      const bx = x0 + i * pw + pw / 2;
      const by = 570;
      const bad = run.bad[i]!;
      g.fillStyle = bad ? (bright ? '#c0322a' : '#ff6b5e') : bright ? '#2a7d4f' : '#6bd39a';
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(bx, by, Math.max(5, pw * 0.2), 0, Math.PI * 2);
      if (run.on[i]) g.fill();
      else g.stroke();
      if (bad) {
        g.fillStyle = bright ? 'rgba(192,50,42,0.18)' : 'rgba(255,107,94,0.22)';
        g.fillRect(x0 + i * pw, 345, pw, 250);
      }
    }
    if (!playing && run.bad.some((b) => b)) {
      g.font = '800 30px Pretendard, "Malgun Gothic", sans-serif';
      g.fillStyle = bright ? '#c0322a' : '#ff8a7e';
      g.textAlign = 'right';
      g.fillText(G.exp.unreadable, x1, 332);
    }
    // 지금 자리
    if (playing) {
      g.strokeStyle = bright ? '#1c2a33' : '#ffffff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, 60);
      g.lineTo(cx, 600);
      g.stroke();
    }
  }

  // ── 계산 ──
  function simulate(): Run {
    const slots = slotsOf(task === 0 ? 'R' : G.normalTask);
    const L = lenV;
    const Usim = 0.25 + 0.45 * (1 - spdV);
    const A = Math.exp(-2.0 * L);
    const tau = 0.05 + 1.5 * L * L; // 선이 길수록 느리게 오르내림(칸 길이 Usim 에 견주어 번짐이 정해진다)
    const N = slots.length * SUB;
    const dtS = Usim / SUB;
    const r = new Float32Array(N + 1);
    const s = new Float32Array(N + 1);
    let y = 0;
    let prev = 0;
    for (let i = 0; i < N; i++) {
      const kS = Math.floor(i / SUB);
      const sv = slots[kS]!;
      const f = (i % SUB) / SUB;
      const dip = revOn && !sv && kS > 0 && slots[kS - 1] && f < 0.5;
      if (revOn && prev && !sv) y = -0.15 + y * 0.2;
      prev = sv;
      s[i] = dip ? -0.55 : sv;
      y += (sv - y) * (1 - Math.exp(-dtS / tau));
      r[i] = y * A;
    }
    r[N] = r[N - 1]!;
    s[N] = 0;
    let mx = 0;
    for (let i = 0; i < N; i++) mx = Math.max(mx, r[i]!);
    const thr = galvOn ? 0.3 * mx : 0.35;
    const on: boolean[] = [];
    const bad: boolean[] = [];
    for (let q = 0; q < slots.length; q++) {
      const v = r[q * SUB + Math.floor(SUB * 0.75)]!;
      const o = v > thr;
      on.push(o);
      bad.push(o !== !!slots[q]);
    }
    const text = decode(on);
    const syms = symbolsKo(on);
    const want = task === 0 ? 'R' : G.normalTask;
    const weak = !galvOn && mx < thr * 1.0 && !on.some((q) => q);
    return { slots, r, s, A, thr, on, bad, weak, text, syms, ok: text === want /* 읽은 글이 과제와 같으면 성공(몇 칸이 흐려도 바르게 읽었으면 「읽은 글」과 결과가 어긋나지 않게) */, dispGain: galvOn ? 1 / Math.max(0.02, mx) * 0.9 : 1 };
  }

  // ── 상태·칸 ──
  let msgEl: HTMLElement | null = null;
  let readEl: HTMLElement | null = null;
  const setMsg = (txt: string, ok?: boolean): void => {
    if (!msgEl) return;
    msgEl.textContent = txt;
    if (txt) msgEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    msgEl.style.color = ok === undefined ? '' : ok ? '#7fe3a8' : '#ff9a8c';
  };
  const setRead = (t: string): void => {
    if (readEl) readEl.textContent = `${CT.readLabel}: ${t}`;
  };
  const sync = { revBtn: null as HTMLButtonElement | null, galvBtn: null as HTMLButtonElement | null, len: null as { set(v: number): void } | null, spd: null as { set(v: number): void } | null, levelSeg: null as { set(i: number): void } | null };
  const toggleStyle = (b: HTMLButtonElement | null, on: boolean, label: string): void => {
    if (!b) return;
    b.textContent = `${on ? '● ' : '○ '}${label}`;
    b.classList.toggle('mk-btn-primary', on);
  };
  const clearRun = (): void => {
    run = null;
    cursor = 0;
    playing = false;
    board.redraw();
    setRead(CT.nothing);
    setMsg(G.exp.how);
  };
  const start = (): void => {
    run = simulate();
    cursor = 0;
    playing = true;
    setMsg('');
    setRead('…');
    board.redraw();
  };
  const finish = (): void => {
    playing = false;
    if (!run) return;
    setRead((task === 0 ? run.syms : run.text) || CT.nothing);
    if (run.ok) setMsg(`${G.exp.success}. ${revOn ? G.exp.reverseOk : ''}`.trim(), true);
    else if (run.weak) setMsg(CT.weak, false);
    else setMsg(spdV <= 0.05 && !revOn ? G.exp.failBlurSlow : G.exp.failBlur, false);
    board.redraw();
  };

  // 시범: 짧은 선 → 긴 선 → 반대 신호 + 거울 검류계 + 천천히
  let demoStage = -1;
  let demoWait = 0;
  const setParams = (len: number, spd: number, rev: boolean, galv: boolean): void => {
    lenV = len;
    spdV = spd;
    revOn = rev;
    galvOn = galv;
    sync.len?.set(Math.round(len * 100));
    sync.spd?.set(Math.round(spd * 100));
    toggleStyle(sync.revBtn, revOn, G.exp.reverse);
    toggleStyle(sync.galvBtn, galvOn, G.exp.mirror);
  };
  const demoStep = (): void => {
    const plan: [number, number, boolean, boolean][] = [
      [0, 0.5, false, false],
      [1, 0.2, false, false],
      [1, 0.0, true, true]
    ];
    if (demoStage >= plan.length) {
      demoStage = -1;
      return;
    }
    const p = plan[demoStage]!;
    setParams(p[0], p[1], p[2], p[3]);
    task = 0;
    sync.levelSeg?.set(0);
    start();
  };

  const exp = new Exp({
    title: G.title,
    line: G.line,
    desc: [...G.desc],
    note: G.exp.model,
    view: { pos: [X1 + 0.1, 2.35, Z1 - 3.6], target: [X1, TOP + 0.75, Z1] },
    orbit: [1.8, 6.5],
    build(x, p) {
      void x;
      inExp = true;
      simpleTag.visible = true;
      noteBoard.visible = true;
      p.text(G.exp.how);
      sync.levelSeg = p.choices([`${CT.level[0]} · ${G.exp.easyTask.replace('과제: ', '')}`, `${CT.level[1]} · ${G.normalTask}`], (i) => {
        task = i === 0 ? 0 : 1;
        demoStage = -1;
        clearRun();
      }, task);
      sync.len = p.slider({
        label: G.exp.length,
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(lenV * 100),
        ends: G.exp.lengthEnds as [string, string],
        format: (v) => `${v}%`,
        onInput: (v) => {
          lenV = v / 100;
          clearRun();
        }
      });
      sync.spd = p.slider({
        label: G.exp.speed,
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(spdV * 100),
        ends: G.exp.speedEnds as [string, string],
        format: (v) => `${v}%`,
        onInput: (v) => {
          spdV = v / 100;
          clearRun();
        }
      });
      sync.revBtn = p.button('', () => {
        revOn = !revOn;
        toggleStyle(sync.revBtn, revOn, G.exp.reverse);
        clearRun();
      });
      sync.galvBtn = p.button('', () => {
        galvOn = !galvOn;
        toggleStyle(sync.galvBtn, galvOn, G.exp.mirror);
        clearRun();
      });
      toggleStyle(sync.revBtn, revOn, G.exp.reverse);
      toggleStyle(sync.galvBtn, galvOn, G.exp.mirror);
      p.button(G.exp.send, () => {
        demoStage = -1;
        start();
      }, true);
      p.button(CT.demo, () => {
        demoStage = 0;
        demoStep();
      });
      const rd = document.createElement('div');
      rd.className = 'mk-exp-text';
      readEl = document.createElement('p');
      readEl.style.fontWeight = '800';
      const md = document.createElement('p');
      msgEl = md;
      rd.append(readEl, md);
      p.body.appendChild(rd);
      setRead(CT.nothing);
      setMsg('');
      explodeSlider(p, ex, UI.explode);
      p.body.appendChild(noteEl('simple'));
      sixCard(p.body, { ...G.six, next: G.more.replace('더 보기: ', '') }, { mode: 'tabs', color: C_COLOR, start: 'use', onShow: (kk) => void kk });
      board.redraw();
    },
    update(dt, t) {
      void t;
      tick(dt);
    },
    exit() {
      playing = false;
      run = null;
      cursor = 0;
      lenV = 0;
      spdV = 0.5;
      revOn = false;
      galvOn = false;
      task = 0;
      demoStage = -1;
      msgEl = null;
      readEl = null;
      sync.revBtn = sync.galvBtn = null;
      sync.len = sync.spd = sync.levelSeg = null;
      inExp = false;
      spotLabel.visible = false;
      simpleTag.visible = false;
      noteBoard.visible = false;
      ex.set(0, true);
      board.redraw();
      setSpot(0);
      winds.geometry.setDrawRange(0, drumVerts * 6);
    }
  });
  addStation(c, { id: G.id, title: G.title, pos: [X1, Z1 - 1.6], exp, reach: 3.6, bubbleY: 2.0 });

  // 빛점: v(0~1)에 따라 카드 위에서 오른쪽으로
  const lampW = new THREE.Vector3();
  const mirW = new THREE.Vector3();
  const spW = new THREE.Vector3();
  let spotV = 0;
  const setSpot = (v: number): void => {
    spotV = v;
    spot.position.set(0.1 + clamp01(v) * 0.36, 0.31, -0.52);
    lampW.copy(lamp.position).add(new THREE.Vector3(0.08, 0, 0));
    mirW.copy(mirror.position);
    spW.copy(spot.position);
    const gone = ex.value > 0.12; // 거울을 떼면 빛점이 사라진다
    spot.visible = !gone;
    beam1.visible = !gone;
    beam2.visible = !gone;
    placeBeam(beam1, lampW, mirW);
    placeBeam(beam2, mirW, spW);
    // 거울이 살짝 도는 모습
    mirror.rotation.z = Math.PI / 4 + (clamp01(v) - 0.2) * 0.12;
    spotLabel.position.set(spW.x, spW.y + 0.1, spW.z + 0.06);
    spotLabel.visible = inExp && !gone;
  };
  let inExp = false;
  setSpot(0);
  winds.geometry.setDrawRange(0, drumVerts * 2);

  const tick = (dt: number): void => {
    ex.update(dt);
    if (playing && run) {
      const Up = 0.22 + 0.24 * (1 - spdV); // 한 칸이 흐르는 시간(초)
      cursor += dt / Up;
      if (cursor >= run.slots.length) {
        cursor = run.slots.length;
        finish();
        demoWait = 1.4;
      }
      board.redraw();
      const i = Math.min(run.r.length - 1, Math.floor(cursor * SUB));
      setSpot(clamp01(run.r[i]! * run.dispGain));
    } else {
      setSpot(ease(spotV, 0, dt, 6));
      if (demoStage >= 0 && !playing) {
        demoWait -= dt;
        if (demoWait <= 0) {
          demoStage++;
          demoStep();
        }
      }
    }
    // 감은 선 드럼
    const turns = 2 + Math.round(lenV * 12);
    winds.geometry.setDrawRange(0, drumVerts * turns);
  };

  return {
    stations: 1,
    update() {
      /* 걸을 때는 가만히 */
    }
  };
}

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
function mergeFlat(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(list, false)!;
}
