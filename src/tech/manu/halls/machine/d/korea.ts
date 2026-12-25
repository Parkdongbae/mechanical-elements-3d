// machine-korea 「우리나라의 방직 공장과 규격」(작업자 d/) — 손으로 실을 잣던 물레 → 방적기 → 공장의 자동 직기 줄(한 칸 = 100대)과 규격 표시.
// 값 표 M2-090 ~ M2-097 채택(회사 이름·자본·들여온 나라 없음, J-02). 체험: ① 연표 카드를 앞선 일부터 차례로 놓기(앞뒤가 틀리면 까닭) ② 직기 수 견주기(100대 → 672대, 몇 배인지 고르기).
// 모형은 단순하게 그린 것이다(실제 크기가 아니다). 직기 줄은 InstancedMesh 한 번으로 그린다. 글은 data.ts 의 KOREA.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, infoInto, setHook, collapseKeep, rigid, canvasTex, rod, D_COLOR, ease, clamp01 } from '../common';
import { KOREA, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frameZ, viewOf, Blob, spokes, box, Timeline, row } from '../b/base';
import { ensureDCss } from './css';

const T = KOREA.exp;
const L = KOREA.labels;
const SEQ_EASY = [0, 1, 2, 3, 4];
const SEQ_ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const SHUF = [3, 6, 0, 5, 2, 7, 1, 4];
const TILE = 0.12; // 직기 한 칸(100대)의 폭
const MX = 0.62; // 공장 가운데 x

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameZ(c, s, tags, KOREA.title, undefined, 1.5, c.M.glowD, D_COLOR);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  body.add(box(M.woodDark, [2.5, 0.03, 1.5], [0, 0.015, 0]));

  // ── 물레(손) ──
  const wheelHold = new THREE.Group();
  wheelHold.position.set(-0.92, 0, 0.12);
  body.add(wheelHold);
  const wb = new Blob();
  wb.box([0.56, 0.04, 0.34], [0.07, 0.05, 0]);
  wb.box([0.04, 0.3, 0.04], [0, 0.2, 0.1]).box([0.04, 0.3, 0.04], [0, 0.2, -0.1]);
  wb.box([0.04, 0.2, 0.04], [0.2, 0.15, 0.08]).box([0.04, 0.2, 0.04], [0.2, 0.15, -0.08]);
  wb.cyl(0.008, 0.2, [0.27, 0.25, 0], 'x', 8);
  wheelHold.add(wb.mesh(M.wood));
  wheelHold.add(new Blob().cyl(0.024, 0.1, [0.31, 0.25, 0], 'x', 10).mesh(M.yarn));
  const cordA = rod([0, 0.5, 0], [0.21, 0.255, 0], 0.003, M.yarn, 4);
  const cordB = rod([0, 0.1, 0], [0.21, 0.245, 0], 0.003, M.yarn, 4);
  wheelHold.add(cordA, cordB);
  const wheel = new THREE.Group();
  wheel.position.set(0, 0.3, 0);
  {
    const sp = new Blob();
    spokes(sp, 0.2, 6, 0.012);
    wheel.add(sp.mesh(M.woodLight));
  }
  wheelHold.add(wheel);

  // ── 방적기(기계) ──
  const spinG = new THREE.Group();
  spinG.position.set(-0.3, 0, 0.05);
  body.add(spinG);
  spinG.add(new Blob().box([0.38, 0.05, 0.46], [0, 0.055, 0]).box([0.36, 0.03, 0.04], [0, 0.46, 0.14]).box([0.36, 0.03, 0.04], [0, 0.46, -0.14]).mesh(M.woodDark));
  spinG.add(new Blob().box([0.03, 0.42, 0.4], [-0.17, 0.25, 0]).box([0.03, 0.42, 0.4], [0.17, 0.25, 0]).mesh(M.paint));
  {
    const y = new Blob();
    for (const bx of [-0.11, -0.04, 0.03, 0.1]) {
      y.cyl(0.028, 0.12, [bx, 0.15, 0.1], 'y', 12).cyl(0.028, 0.12, [bx, 0.15, -0.06], 'y', 12);
      y.cyl(0.003, 0.3, [bx, 0.31, 0.1], 'y', 4).cyl(0.003, 0.3, [bx, 0.31, -0.06], 'y', 4);
    }
    spinG.add(y.mesh(M.yarn));
  }
  const fly = new THREE.Group();
  fly.position.set(0, 0.3, 0.28);
  {
    const sp = new Blob();
    spokes(sp, 0.11, 4, 0.012);
    fly.add(sp.mesh(M.brass));
  }
  spinG.add(fly);

  // ── 공장 건물: 뒷벽·옆벽·톱니 지붕 줄 ──
  const millG = new THREE.Group();
  millG.position.set(MX, 0, 0);
  body.add(millG);
  millG.add(new Blob().box([1.16, 0.5, 0.05], [0, 0.28, -0.6]).box([0.05, 0.3, 0.7], [-0.58, 0.18, -0.27]).box([0.05, 0.3, 0.7], [0.58, 0.18, -0.27]).mesh(M.brick));
  millG.add(new Blob().box([1.16, 0.035, 0.8], [0, 0.0475, -0.2]).mesh(M.plaster));
  {
    const tooth = new THREE.Shape();
    tooth.moveTo(0, 0);
    tooth.lineTo(0.29, 0);
    tooth.lineTo(0.29, 0.2);
    tooth.lineTo(0, 0);
    const rb = new Blob();
    for (let k = 0; k < 4; k++) {
      const geo = new THREE.ExtrudeGeometry(tooth, { depth: 0.3, bevelEnabled: false });
      rb.add(geo, [-0.58 + k * 0.29, 0.52, -0.62]);
    }
    millG.add(rb.mesh(M.red));
    const gl = new Blob();
    for (let k = 0; k < 4; k++) gl.box([0.005, 0.18, 0.28], [-0.58 + k * 0.29 + 0.003, 0.62, -0.47]);
    millG.add(gl.mesh(M.glass));
  }

  // ── 직기 줄(한 칸 = 100대): 처음 1칸, 1933년 6.72칸 ──
  const loomGeo = new Blob();
  for (const sx of [-0.04, 0.04]) for (const sz of [-0.045, 0.045]) loomGeo.box([0.014, 0.1, 0.014], [sx, 0.05, sz]);
  loomGeo.box([0.1, 0.014, 0.12], [0, 0.1, 0]).box([0.09, 0.012, 0.08], [0, 0.04, 0]);
  const unit = loomGeo.mesh(M.white).geometry;
  const loomsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.15 });
  const looms = new THREE.InstancedMesh(unit, loomsMat, 8);
  const ROW_A_Z = 0.12;
  const ROW_B_Z = -0.2;
  const tileX = (k: number): number => MX - 0.5 + k * (TILE + 0.02) + TILE / 2;
  // 일곱째 칸은 0.72 칸(672 = 6.72 칸)
  const tilePos: [number, number][] = [[tileX(0), ROW_A_Z]];
  for (let k = 0; k < 7; k++) tilePos.push([tileX(k), ROW_B_Z]);
  const colA = new THREE.Color(0x2f7fbf);
  const colB = new THREE.Color(0xe08a2e);
  const colOff = new THREE.Color(0x9aa0a6);
  const dummy = new THREE.Object3D();
  const growK = [0, 0, 0, 0, 0, 0, 0, 0];
  const setTiles = (): void => {
    for (let i = 0; i < 8; i++) {
      const px = tilePos[i]![0];
      const pz = tilePos[i]![1];
      dummy.position.set(i === 7 ? px - (1 - 0.72) * (TILE / 2) : px, 0.04, pz);
      dummy.scale.set(i === 7 ? 0.72 : 1, Math.max(0.02, growK[i]!), 1);
      dummy.updateMatrix();
      looms.setMatrixAt(i, dummy.matrix);
    }
    looms.instanceMatrix.needsUpdate = true;
  };
  body.add(looms);
  // 바닥에 줄 이름(막대 같은 가로 띠)
  body.add(box(M.paper, [1.0, 0.004, 0.12], [MX + 0.03, 0.054, ROW_A_Z]), box(M.paper, [1.0, 0.004, 0.12], [MX + 0.03, 0.054, ROW_B_Z]));

  // ── 연표 등(8개) ──
  const lampGeo = new THREE.SphereGeometry(0.035, 12, 8);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 8);
  const lampPos = (k: number): [number, number, number] => [-1.05 + k * 0.3, 0.07, 0.66];
  for (let k = 0; k < 8; k++) {
    dummy.position.set(...lampPos(k));
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lamps.setMatrixAt(k, dummy.matrix);
    lamps.setColorAt(k, colOff);
  }
  body.add(lamps);
  body.add(box(M.iron, [2.2, 0.02, 0.05], [0, 0.04, 0.66]));

  // ── 규격 표시(받침 위 판) ──
  const stampTex = canvasTex(128, 128, (gg) => {
    gg.fillStyle = '#f4efe2';
    gg.fillRect(0, 0, 128, 128);
    gg.strokeStyle = '#2a6aa8';
    gg.lineWidth = 10;
    gg.strokeRect(8, 8, 112, 112);
    gg.beginPath();
    gg.arc(64, 64, 34, 0, Math.PI * 2);
    gg.stroke();
    gg.lineWidth = 12;
    gg.beginPath();
    gg.moveTo(44, 66);
    gg.lineTo(60, 82);
    gg.lineTo(88, 46);
    gg.stroke();
  });
  const stamp = new THREE.Group();
  stamp.position.set(1.12, 0.0, 0.5);
  stamp.add(new Blob().box([0.04, 0.2, 0.04], [0, 0.12, 0]).mesh(M.iron));
  // 판은 쇠 상자 + 앞면 그림 판 하나(여섯 면 재질 상자는 면마다 그리기 호출이 들어서)
  stamp.add(box(M.iron, [0.3, 0.3, 0.03], [0, 0.36, 0]));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.29), new THREE.MeshStandardMaterial({ map: stampTex, roughness: 0.5 }));
  face.position.set(0, 0.36, 0.0155);
  stamp.add(face);
  body.add(stamp);

  collapseKeep(body, [wheelHold, spinG, millG, looms, lamps, stamp]);
  // 묶음째 움직이는 것 안의 부품을 한 메시로(물레 바퀴·방적기 날개는 돌아서 따로, 판 그림은 무늬라 따로)
  rigid([wheelHold, spinG, millG, stamp], [wheel, fly, face]);

  const ex = new Explode(
    [
      { obj: millG, dir: [0, 1, 0], dist: 0.3, label: L.mill, labelOffset: [0, 0.8, -0.3] },
      { obj: looms, dir: [0, 0.4, 1], dist: 0.22, label: L.loom, labelOffset: [0.05, 0.3, 0.3] },
      { obj: spinG, dir: [0, 1, 0.3], dist: 0.2, label: L.frame, labelOffset: [0, 0.62, 0] },
      { obj: stamp, dir: [0, 0, 1], dist: 0.2, label: L.stamp, labelOffset: [0, 0.38, 0] }
    ],
    { bright: c.bright, color: D_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  // ── 체험 상태 ──
  const marker = new Marker(0.09);
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let mode = 0;
  let order: number[] = [];
  let okTime = false;
  let read = [false, false];
  let pick = -1;
  let okCount = false;
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement } | null = null;
  const seq = (): number[] => (easy ? SEQ_EASY : SEQ_ALL);
  const growTo = [0, 0, 0, 0, 0, 0, 0, 0];
  const showBars = (a: boolean, b: boolean): void => {
    growTo[0] = a ? 1 : 0;
    for (let i = 1; i < 8; i++) growTo[i] = b ? 1 : 0;
  };
  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    if (mode === 0) {
      h.appendChild(el('p', 'mk-exp-note', T.howTime));
      const done = el('div', 'mc-steps');
      order.forEach((i, k) => {
        const b = el('button', 'done', `${k + 1}. ${T.cards[i]!}`);
        b.type = 'button';
        done.appendChild(b);
      });
      if (order.length) h.appendChild(done);
      const col = el('div', 'mc-cards');
      col.style.gridTemplateColumns = '1fr';
      const cc = el('div', 'col');
      for (const i of SHUF) {
        if (!seq().includes(i) || order.includes(i)) continue;
        const b = el('button', '', T.cards[i]!);
        b.type = 'button';
        b.addEventListener('click', () => pickCard(i));
        cc.appendChild(b);
      }
      col.appendChild(cc);
      h.appendChild(col);
    } else {
      h.appendChild(el('p', 'mk-exp-note', T.howCount));
      const bars = el('div', 'mc-bars');
      T.barNames.forEach((n, i) => {
        const b = el('button', 'mc-bar');
        b.type = 'button';
        const fillEl = el('i');
        fillEl.style.width = `${(T.barVals[i]! / 672) * 100}%`;
        fillEl.style.background = i === 0 ? '#2f7fbf' : '#e08a2e';
        const track = el('div', 'mc-track');
        track.appendChild(fillEl);
        const label = el('span', '', n);
        const val = el('b', '', read[i] || easy ? `${T.barVals[i]}${T.unit}` : '?');
        b.append(label, val, track);
        b.addEventListener('click', () => readBar(i));
        bars.appendChild(b);
      });
      h.appendChild(bars);
      h.appendChild(el('p', 'mk-exp-note', T.ask));
      const pk = el('div', 'mc-pick');
      T.choices.forEach((n, i) => {
        const b = el('button', pick === i ? 'sel' : '', n);
        b.type = 'button';
        b.addEventListener('click', () => choose(i));
        pk.appendChild(b);
      });
      h.appendChild(pk);
    }
  };
  const lampsUpdate = (): void => {
    for (let k = 0; k < 8; k++) lamps.setColorAt(k, order.includes(k) ? colB : colOff);
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };
  const pickCard = (i: number): void => {
    if (!ui) return;
    const sq = seq();
    const want = sq[order.length]!;
    if (i === want) {
      order.push(i);
      marker.hide();
      lampsUpdate();
      if (order.length === sq.length) {
        okTime = true;
        ui.res.set('ok', demo ? `${T.demoTime} ${T.okTime}` : T.okTime);
        demo = false;
      } else ui.res.set('info', fill(T.progress, { 수: order.length, 전체: sq.length }));
    } else {
      okTime = false;
      const p = lampPos(i);
      marker.at(g, [p[0], p[1] + 0.02, p[2]], 0);
      ui.res.set('bad', [2, 3, 4].includes(i) && [2, 3, 4].includes(want) ? T.failTime : T.failTime2);
    }
    render();
  };
  const readBar = (i: number): void => {
    read[i] = true;
    // 눌러 읽은 줄이 한 번 낮아졌다가 다시 자란다
    if (i === 0) growK[0] = 0.3;
    else for (let k = 1; k < 8; k++) growK[k] = 0.3;
    ui?.res.set('info', `${T.barNames[i]}: ${T.barVals[i]}${T.unit}`);
    render();
  };
  const choose = (i: number): void => {
    if (!ui) return;
    if (!easy && !(read[0] && read[1])) {
      ui.res.set('info', T.readFirst);
      return;
    }
    pick = i;
    if (i === 1) {
      okCount = true;
      ui.res.set('ok', demo ? `${T.demoCount} ${T.okCount}` : T.okCount);
      demo = false;
    } else {
      okCount = false;
      marker.at(g, [MX, 0.2, ROW_B_Z], 0);
      ui.res.set('bad', `${T.failCount} ${T.hintCount}`);
    }
    render();
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    order = [];
    okTime = false;
    okCount = false;
    read = [false, false];
    pick = -1;
    marker.hide();
    lampsUpdate();
    showBars(true, true);
    if (mode === 1) growK.fill(0);
    ui?.res.set('', '');
    render();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    if (mode === 0) {
      ui?.res.set('info', T.demoTime);
      for (const i of seq()) tl.add(0.8, () => pickCard(i));
    } else {
      ui?.res.set('info', T.demoCount);
      tl.add(0.4, () => readBar(0));
      tl.add(1.0, () => readBar(1));
      tl.add(1.2, () => choose(1));
    }
  };

  const view = viewOf(f, 2.4, 1.7, 0.3, 0.2, 0.0);
  const exp = new Exp({
    title: KOREA.title,
    line: KOREA.line,
    desc: KOREA.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      const help = el('p', 'mk-exp-note');
      const setHelp = (): void => {
        help.textContent = mode === 0 ? (easy ? T.easyTime : T.normalTime) : easy ? T.easyCount : T.normalCount;
      };
      p.choices(UI.levels, (i) => {
        easy = i === 0;
        resetRun();
        setHelp();
      });
      p.body.appendChild(help);
      p.choices(T.modes, (i) => {
        mode = i;
        resetRun();
        setHelp();
      }, mode);
      setHelp();
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      ui = { res, host };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'), ' ', noteEl('calc'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcD', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[KOREA.id], D_COLOR),
    exit: () => {
      resetRun();
      ex.set(0, true);
      ui = null;
      setHook('__mcD', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    mode: (i: number) => {
      mode = i;
      ui && resetRun();
    },
    card: pickCard,
    read: readBar,
    choose,
    demo: startDemo,
    reset: resetRun,
    state: () => ({ id: KOREA.id, easy, demo, mode, order: [...order], okTime, read: [...read], pick, okCount, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: KOREA.id, title: KOREA.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.55, experience: exp, desc: KOREA.desc });
  // 처음에는 두 줄 모두 서 있다
  showBars(true, true);
  for (let i = 0; i < 8; i++) growK[i] = 1;
  setTiles();
  looms.setColorAt(0, colA);
  for (let i = 1; i < 8; i++) looms.setColorAt(i, colB);
  if (looms.instanceColor) looms.instanceColor.needsUpdate = true;
  lampsUpdate();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      wheel.rotation.z -= dt0 * 1.4;
      fly.rotation.z -= dt0 * 2.4;
      let moved = false;
      for (let i = 0; i < 8; i++) {
        const nv = ease(growK[i]!, growTo[i]!, dt0, 3.2 + (i === 0 ? 1.5 : 0));
        if (Math.abs(nv - growK[i]!) > 0.0005) moved = true;
        growK[i] = nv;
      }
      // 직기 줄은 처음에는 모두 서 있고, 견주기 풀이에서는 막대처럼 자란다
      if (moved) setTiles();
      void okTime;
      void okCount;
      void clamp01;
    },
    dispose() {
      setHook('__mcD', null);
    }
  };
}
