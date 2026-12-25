// car-differential 「차동 기어, 굽은 길을 돌아요」 — 둥근 받침 위 속이 보이는 차동 기어 모형(뒤쪽 구동축 → 큰 링 기어 → 작은 기어 둘 → 양쪽 큰 기어 → 두 바퀴). 뒤에서 본 차: 앞이 안쪽(북쪽).
// 값 표 T2-029 · T2-052 ~ T2-055 · R-04(체험용 숫자와 계산한 값: 안쪽 5 m · 바깥 6.5 m → 1.3배). 체험: 길(곧은 길 / 굽은 길 / 보통에서 얼음 길) · 차동 기어 켜기·끄기 · 달리기 · 시범 보기.
//   모형은 길에 맞춰 두 바퀴가 따로 돈다(위에서 보면 작은 기어가 제 축으로 도는 것이 보인다). 길 그림(위에서 본 차와 바퀴 자국)이 함께 움직인다.
//   쉬움: 굽은 길만, 두 바퀴 빠르기가 숫자로 보인다. 보통: 얼음 길이 더해지고, 헛도는 바퀴를 눌러 답한다.
//   실패 보기: 굽은 길에서 차동 기어를 끄면 바퀴가 끌린다 · 곧은 길에서는 작은 기어가 안 돈다 · 얼음 길에서 한쪽 바퀴만 헛돈다(그 바퀴 찾기 틀리면 까닭).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, infoInto, light, plinthFor, tagSheet, B_COLOR } from '../common';
import { DIFF, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Piece, pc, BOX, cylX, rodP, gearPieces, bakeMesh, bakeGeo, bakeMat, Marker, ensureBCss, bar, inHost, btn } from './kit';

const D = DIFF;
const Y = 0.27;
const WR = 0.27;
const STEEL = 0x9aa0a8;
const BRASS = 0xd4a84a;

const RING = 0xe0873a;

/** 이 하나로 만든 기어(굴대 z)를 y 굴대로 눕힌다 */
function gearY(ps: Piece[]): Piece[] {
  const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  return ps.map((p) => {
    p.at.premultiply(m);
    return p;
  });
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top + 0.004, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const mat = bakeMat(c);

  // ── 양쪽 큰 기어 + 굴대 + 바퀴(함께 돈다). 안쪽 면에 작은 기어와 맞물리는 이 ──
  const sideP = (sg: 1 | -1): Piece[] => {
    // 바퀴 쪽 큰 기어(옆 기어): 짙은 판 + 안쪽(작은 기어 쪽)으로 비스듬한 원뿔 + 원뿔 둘레에 밝은 이 18개(이 사이 틈이 보인다)
    const ps: Piece[] = [cylX(0.155, 0.03, 0x2f5f9a, sg * 0.15, 0, 0, 36), cylX(sg > 0 ? 0.12 : 0.17, 0.05, 0x2f5f9a, sg * 0.11, 0, 0, 30, sg > 0 ? 0.17 : 0.12), cylX(0.022, 0.52, STEEL, sg * 0.4, 0, 0, 8)];
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      // 이 하나: 반지름 방향으로 긴 네모, 원뿔 면을 따라 45° 눕힘
      const tooth = pc(BOX(0.034, 0.085, 0.03), 0x9cc4f4, 0, 0, 0);
      const m = new THREE.Matrix4().makeRotationZ(sg * -0.62);
      m.premultiply(new THREE.Matrix4().makeTranslation(sg * 0.097, 0.172, 0));
      m.premultiply(new THREE.Matrix4().makeRotationX(a));
      tooth.at.premultiply(m);
      ps.push(tooth);
    }
    // 바퀴: 타이어 + 판 + 바퀴통 + 붉은 표시
    ps.push(cylX(WR, 0.12, 0x1c1c1e, sg * 0.66, 0, 0, 32), cylX(WR * 0.74, 0.125, 0x8d949c, sg * 0.66, 0, 0, 28), cylX(0.05, 0.14, BRASS, sg * 0.66, 0, 0, 12));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ps.push(pc(BOX(0.016, 0.05, 0.05), 0xd24a3a, sg * 0.73, Math.cos(a) * 0.14, Math.sin(a) * 0.14, a, 0, 0));
    }
    ps.push(pc(BOX(0.02, 0.06, 0.06), 0xffe27a, sg * 0.73, WR * 0.9, 0));
    return ps;
  };
  const sideL = new THREE.Group();
  sideL.position.set(0, Y, 0);
  sideL.add(new THREE.Mesh(bakeGeo(sideP(-1)), mat));
  const sideR = new THREE.Group();
  sideR.position.set(0, Y, 0);
  sideR.add(new THREE.Mesh(bakeGeo(sideP(1)), mat));
  g.add(sideL, sideR);

  // ── 받침틀(링 기어를 달고 도는 틀) + 작은 기어 둘 ──
  const carrier = new THREE.Group();
  carrier.position.set(0, Y, 0);
  g.add(carrier);
  const ringP: Piece[] = [pc(new THREE.TorusGeometry(0.3, 0.03, 8, 44), RING, 0, 0, 0, 0, Math.PI / 2, 0), rodP([0, -0.3, 0], [0, 0.3, 0], 0.016, STEEL)];
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    ringP.push(pc(BOX(0.06, 0.05, 0.04), RING, 0, Math.cos(a) * 0.335, Math.sin(a) * 0.335, a, 0, 0));
  }
  carrier.add(new THREE.Mesh(bakeGeo(ringP), mat));
  const pinions: THREE.Mesh[] = [];
  for (const sy of [1, -1]) {
    const gp = gearY(gearPieces(9, 0.072, 0.07, BRASS, STEEL, 0xff3a3a));
    const m = new THREE.Mesh(bakeGeo(gp), mat);
    m.position.set(0, sy * 0.15, 0);
    carrier.add(m);
    pinions.push(m);
  }

  // ── 구동축(뒤) ──
  const shaft = new THREE.Mesh(
    bakeGeo([rodP([0, 0, -0.98], [0, 0, -0.46], 0.03, STEEL), pc(new THREE.CylinderGeometry(0.08, 0.04, 0.12, 16), RING, 0, 0, -0.41, Math.PI / 2, 0, 0), pc(BOX(0.016, 0.1, 0.05), 0xffe27a, 0, 0, -0.7), pc(BOX(0.1, 0.016, 0.05), 0xffe27a, 0, 0, -0.7)]),
    mat
  );
  shaft.position.set(0, Y, 0);
  g.add(shaft);
  // 속이 보이는 상자
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.78), c.M.glass);
  box.position.set(0, Y, 0);
  g.add(box);
  const frame = bakeMesh(
    c,
    [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [rodP([sx * 0.31, Y - 0.39, sz * 0.39], [sx * 0.31, Y + 0.39, sz * 0.39], 0.005, 0x7d848c, 4)])).concat([-1, 1].flatMap((sy) => [-1, 1].map((sz) => rodP([-0.31, Y + sy * 0.39, sz * 0.39], [0.31, Y + sy * 0.39, sz * 0.39], 0.005, 0x7d848c, 4)))),
    0.3,
    0.6
  );
  g.add(frame);
  // 받침 아래 기둥 없이 바닥에 서 있다(바퀴가 닿는다)
  const marker = new Marker(g, 0xff5a3a);

  // ── 이름표 ──
  const lab = D.labels;
  const labPos: [string, [number, number, number], [number, number, number]][] = [
    [lab.axle, [-0.62, 0.78, 0.3], [-0.45, Y, 0.02]],
    [lab.box, [0.55, 1.02, 0.3], [0.31, Y + 0.39, 0.39]],
    [lab.pinion, [-0.05, 1.16, 0.2], [0, Y + 0.15, 0.02]],
    [lab.shaft, [0.5, 0.56, -0.55], [0.02, Y, -0.6]]
  ];
  const labels = tagSheet(
    labPos.map(([t, p]) => ({ text: t, pos: p, color: B_COLOR })),
    0.045
  );
  const lead = bakeMesh(
    c,
    labPos.map(([, p, q]) => rodP(p, q, 0.004, 0xffd27a, 4)),
    0,
    0.6
  );
  labels.visible = false;
  lead.visible = false;
  g.add(labels, lead);
  tags.add(D.title, [x + fx * 0.02, top + 1.62, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  tags.add(D.part, [x + fx * 0.02, top + 1.51, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  light(c, [x + fx * 2.0, 5.4, z + fz * 2.0], [x, top + 0.4, z], { intensity: 170, angle: 0.4 });

  // ── 상태 ──
  let inExp = false;
  let easy = true;
  let road = 1; // 0 곧은 길 · 1 굽은 길 · 2 얼음 길
  let diffOn = true;
  let prog = 0;
  let running = false;
  let demo = false;
  let carS = 0;
  let skid = 0;
  let thL = 0;
  let thR = 0;
  let wL = 0.5;
  let wR = 0.5;
  let asked = false;
  let res: ReturnType<typeof resultLine> | null = null;
  let cv: HTMLCanvasElement | null = null;
  let speedNote: HTMLElement | null = null;
  let pinBar: ReturnType<typeof bar> | null = null;
  let diffBtn: HTMLButtonElement | null = null;
  let stateEl: HTMLElement | null = null;
  let askBox: HTMLElement | null = null;
  let roadSeg: { set(i: number): void } | null = null;
  let iceDone = false;

  const DUR = 4;
  const paintState = (): void => {
    if (diffBtn) diffBtn.textContent = diffOn ? D.exp.diffOff : D.exp.diffOn;
    if (stateEl) stateEl.textContent = `${D.labels.box}: ${diffOn ? UI.onOff[0] : UI.onOff[1]}`;
    if (diffBtn) diffBtn.disabled = road === 2 || running;
  };
  const resetRun = (): void => {
    running = false;
    demo = false;
    prog = 0;
    carS = 0;
    skid = 0;
    asked = false;
    if (askBox) askBox.innerHTML = '';
    marker.hide();
    res?.set('', '');
    paintState();
    drawRoad();
  };
  const start = (isDemo: boolean): void => {
    if (running) return;
    prog = 0;
    carS = 0;
    skid = 0;
    asked = false;
    if (askBox) askBox.innerHTML = '';
    if (isDemo) {
      road = 1;
      diffOn = true;
      roadSeg?.set(1);
    }
    demo = isDemo;
    running = true;
    res?.set(isDemo ? 'info' : '', isDemo ? D.exp.demo : '');
    paintState();
  };
  const askWheel = (): void => {
    if (!askBox || asked) return;
    asked = true;
    askBox.innerHTML = '';
    askBox.appendChild(el('div', 'cr-sec', D.x.askIce));
    const row = el('div', 'cr-row');
    [D.x.left, D.x.right].forEach((t, i) => {
      btn(row, t, () => {
        if (i === 0) {
          iceDone = true;
          res?.set('ok', D.exp.successIce);
          marker.hide();
        } else res?.set('bad', D.x.wrongIce);
      });
    });
    askBox.appendChild(row);
  };

  // 위에서 본 길 그림
  const W2 = 300;
  const H2 = 176;
  function drawRoad(): void {
    if (!cv) return;
    const q = cv.getContext('2d')!;
    q.clearRect(0, 0, W2, H2);
    q.fillStyle = '#23262b';
    q.fillRect(0, 0, W2, H2);
    const sc = 12;
    const x0 = W2 * 0.7;
    const y0 = H2 - 16;
    const rIn = 5 * sc;
    const rOut = 6.5 * sc;
    const rMid = 5.75 * sc;
    q.lineCap = 'round';
    // 길(넓은 띠)
    q.strokeStyle = '#4a4f57';
    q.lineWidth = 36;
    q.beginPath();
    if (road === 1) q.arc(x0 - rMid, y0, rMid, 0, -Math.PI / 2, true);
    else {
      q.moveTo(x0, y0 + 10);
      q.lineTo(x0, 8);
    }
    q.stroke();
    if (road === 2) {
      q.strokeStyle = 'rgba(150,215,255,0.65)';
      q.lineWidth = 17;
      q.beginPath();
      q.moveTo(x0 - 9, y0 + 10);
      q.lineTo(x0 - 9, 8);
      q.stroke();
    }
    // 가운데 선
    q.setLineDash([6, 6]);
    q.strokeStyle = '#d9c34a';
    q.lineWidth = 2;
    q.beginPath();
    if (road === 1) q.arc(x0 - rMid, y0, rMid, 0, -Math.PI / 2, true);
    else {
      q.moveTo(x0, y0 + 10);
      q.lineTo(x0, 8);
    }
    q.stroke();
    q.setLineDash([]);
    // 차: 앞이 위(진행 방향)
    const a = road === 1 ? Math.min(1, carS) * (Math.PI / 2) : 0;
    const px = road === 1 ? x0 - rMid + Math.cos(a) * rMid : x0;
    const py = road === 1 ? y0 - Math.sin(a) * rMid : y0 - Math.min(1, carS) * (H2 - 40);
    q.save();
    q.translate(px, py);
    q.rotate(road === 1 ? -a : 0);
    q.fillStyle = '#e8ecf1';
    q.fillRect(-9, -14, 18, 28);
    q.fillStyle = '#4f8fd8';
    q.fillRect(-9, -14, 18, 7);
    // 뒷바퀴: 끌리면(차동 기어 없이) 둘 다 붉게, 얼음이면 왼쪽만 붉게
    q.fillStyle = skid > 0 ? '#ff5a3a' : road === 2 && wL > 1.2 ? '#ff7a5a' : '#111';
    q.fillRect(-13, 5, 5, 11);
    q.fillStyle = skid > 0 ? '#ff5a3a' : '#111';
    q.fillRect(8, 5, 5, 11);
    q.fillStyle = '#111';
    q.fillRect(-13, -12, 5, 9);
    q.fillRect(8, -12, 5, 9);
    q.restore();
    q.fillStyle = '#e8ecf1';
    q.font = '700 11px sans-serif';
    q.fillText(road === 0 ? D.exp.roads[0]! : road === 1 ? D.exp.roads[1]! : D.exp.ice, 8, 16);
    if (road === 1) {
      q.fillStyle = '#9ac4ff';
      q.fillText(`5 m`, x0 - rIn - 44, y0 - 6);
      q.fillText(`6.5 m`, x0 - rOut + 28, y0 - rOut + 12);
    }
  }

  // ── 체험 창 ──
  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: { pos: [x + 1.15 * Math.cos(s.yaw) + 1.7 * fx, top + 1.2, z - 1.15 * Math.sin(s.yaw) + 1.7 * fz], target: [x, top + 0.33, z] },
    orbit: [1.2, 4.2],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      inExp = true;
      labels.visible = true;
      lead.visible = true;
      renderBody(p);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
    },
    after: (_x, p) => infoInto(p, STATIONS[D.id], B_COLOR),
    exit: () => {
      inExp = false;
      labels.visible = false;
      lead.visible = false;
      running = false;
      demo = false;
      marker.hide();
      cv = null;
    }
  });

  const renderBody = (p: ExpPanel): void => {
    const lv = el('div');
    p.body.appendChild(lv);
    inHost(p, lv, () => {
      p.choices(
        UI.levels,
        (i) => {
          easy = i === 0;
          help.textContent = easy ? D.exp.easy : D.exp.normal;
          if (easy && road === 2) road = 1;
          rebuildRoads(p);
          resetRun();
        },
        easy ? 0 : 1
      );
    });
    const help = el('p', 'mk-exp-note', easy ? D.exp.easy : D.exp.normal);
    p.body.appendChild(help);
    p.body.appendChild(el('p', 'mk-exp-note', D.exp.how));
    const roadHost = el('div');
    p.body.appendChild(roadHost);
    roadHostEl = roadHost;
    cv = el('canvas', 'cb-cv');
    cv.width = W2;
    cv.height = H2;
    p.body.appendChild(cv);
    speedNote = el('p', 'cr-count');
    p.body.appendChild(speedNote);
    pinBar = bar(p.body, D.x.pinion);
    stateEl = el('p', 'mk-exp-note');
    p.body.appendChild(stateEl);
    res = resultLine(p.body);
    askBox = el('div');
    p.body.appendChild(askBox);
    const row = el('div', 'cr-row');
    diffBtn = btn(row, D.exp.diffOff, () => {
      if (running) return;
      diffOn = !diffOn;
      resetRun();
    });
    btn(row, D.exp.run, () => start(false), true);
    p.body.appendChild(row);
    const r2 = el('div', 'cr-row');
    btn(r2, UI.demo, () => start(true));
    btn(r2, UI.reset, () => resetRun());
    p.body.appendChild(r2);
    rebuildRoads(p);
    resetRun();
  };
  let roadHostEl: HTMLElement | null = null;
  const rebuildRoads = (p: ExpPanel): void => {
    if (!roadHostEl) return;
    roadHostEl.innerHTML = '';
    const labelsR = easy ? [D.exp.roads[0]!, D.exp.roads[1]!] : [D.exp.roads[0]!, D.exp.roads[1]!, D.exp.ice];
    inHost(p, roadHostEl, () => {
      roadSeg = p.choices(
        labelsR,
        (i) => {
          road = i;
          if (road === 2) diffOn = true;
          resetRun();
        },
        Math.min(road, labelsR.length - 1)
      );
    });
  };

  if (import.meta.env.DEV) {
    const w = window as unknown as { __carB?: Record<string, unknown> };
    (w.__carB ??= {}).diff = { state: () => ({ easy, road, diffOn, running, prog: +prog.toFixed(2), wL: +wL.toFixed(2), wR: +wR.toFixed(2), asked, iceDone, kind: res?.kind() }) };
  }
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.25, z + fz * 1.25], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: top + 1.75, verb: UI.look, experience: exp, desc: D.desc });

  return {
    update(dt) {
      marker.update(dt);
      let tL = inExp ? 0.5 : 0.35;
      let tR = tL;
      if (running) {
        prog += dt / DUR;
        const w0 = 4.2;
        if (road === 0) {
          tL = w0;
          tR = w0;
          carS = prog;
        } else if (road === 1 && diffOn) {
          tL = w0;
          tR = w0 * 1.3;
          carS = prog;
        } else if (road === 1) {
          tL = w0 * 1.15;
          tR = w0 * 1.15;
          carS = prog * (prog > 0.35 ? 0.55 : 1);
          if (prog > 0.35) {
            skid = 1;
            if (res?.kind() !== 'bad') {
              res?.set('bad', D.exp.failOff);
              marker.show(-0.66, Y, 0, 0.3);
            }
          }
          if (prog > 0.8) {
            running = false;
            skid = 0;
          }
        } else {
          tL = w0 * 2;
          tR = 0;
          carS = prog * 0.1;
          if (prog > 0.5 && res?.kind() !== 'bad') {
            res?.set('bad', D.exp.failIce);
            marker.show(-0.66, Y, 0, 0.3);
            askWheel();
          }
          if (prog > 0.75) running = false;
        }
        if (prog >= 1) {
          running = false;
          if (road === 0) res?.set('info', D.exp.failStraight);
          else if (road === 1 && diffOn) {
            res?.set('ok', demo ? D.exp.demo : D.exp.success);
          }
          demo = false;
        }
        if (!running) paintState();
      }
      wL = ease2(wL, tL, dt);
      wR = ease2(wR, tR, dt);
      thL -= wL * dt;
      thR -= wR * dt;
      sideL.rotation.x = thL;
      sideR.rotation.x = thR;
      carrier.rotation.x = (thL + thR) / 2;
      const phi = (thL - thR) * 1.0;
      for (const m of pinions) m.rotation.y = phi;
      shaft.rotation.z = -((thL + thR) / 2) * 3;
      if (inExp) {
        pinBar?.set(Math.min(1, Math.abs(wL - wR) / 4.2), '', {});
        if (speedNote) {
          if (easy && (running || prog > 0)) {
            speedNote.textContent = road === 1 ? `${D.x.inner} 1.00 · ${D.x.outer} ${diffOn ? '1.30' : '1.00'}` : road === 2 ? D.x.stuck : `${D.x.left} 1.00 · ${D.x.right} 1.00`;
          } else speedNote.textContent = road === 1 && easy ? `${D.exp.radii} · ${D.exp.ratio}` : '';
        }
        if (running || skid || prog > 0) drawRoad();
      }
    },
    dispose() {
      exp.exit();
      marker.dispose();
    }
  };
}

function ease2(v: number, to: number, dt: number): number {
  return v + (to - v) * (1 - Math.exp(-6 * dt));
}
