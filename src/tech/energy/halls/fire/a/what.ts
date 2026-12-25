// fire-what 「에너지란? 1차·2차 에너지」 — 꼴 바뀜 카드 잇기. 받침 앞줄에 작은 장치 여섯, 뒤에 「들어가는 에너지 → 장치 → 나오는 에너지」 판.
// 장치를 고르고(단추 또는 모형 누르기) 들어가는 에너지·나오는 에너지를 고른다. 맞으면 화살표가 이어지고 그 장치가 움직이며 앞의 등이 켜진다.
// 실패 셋: 들어가는 에너지 틀림 · 나오는 에너지 틀림 · 들어간 꼴 = 나온 꼴. 짝은 EV1-005·006·013·017, EV2-010·012.
// 그리기 호출: 판 1 + 도는 바퀴 셋 1 + 풍차 날개 1 + 등 1 + 고른 표시 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, arrow2d, btn, el, pickOn, plinthFor, A_COLOR, ELEC, OK_GREEN } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { type Pt, Lab, LampSet, SMALL, addStat, boxG, cylG, localGroup, mergeGeos, rodG, spokeWheelG, worldOf } from '../kit';

const D = EXP.what;
/** 장치마다 맞는 짝: [들어가는 것, 나오는 것] */
const PAIR: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 1],
  [4, 1],
  [5, 1]
];
const X = (i: number): number => -1.05 + i * 0.42;
const Z = 0.34;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 몸 ──
  const wood = [rodG([X(1), 0.02, Z], [X(1), 0.27, Z], 0.018), boxG(0.12, 0.02, 0.12, X(1), 0.01, Z)];
  for (const dx of [-0.05, 0.05]) wood.push(rodG([X(0) + dx * 2, 0, Z - 0.07], [X(0), 0.17, Z - 0.07], 0.01));
  addStat(c, s, top, wood, M.wood);
  addStat(c, s, top, [boxG(0.3, 0.03, 0.12, X(0), 0.015, Z)], M.water);
  // 증기 기관: 누운 원통 + 받침, 발전기: 둥근 몸, 연료 전지: 겹친 판
  addStat(c, s, top, [cylG(0.055, 0.14, 'x', X(2) - 0.09, 0.12, Z), boxG(0.3, 0.05, 0.12, X(2), 0.025, Z), cylG(0.085, 0.14, 'x', X(3) - 0.04, 0.12, Z), boxG(0.24, 0.04, 0.16, X(3), 0.02, Z)], M.iron);
  addStat(c, s, top, [rodG([X(2) - 0.02, 0.12, Z], [X(2) + 0.09, 0.12, Z + 0.03], 0.008), rodG([X(3) + 0.03, 0.12, Z], [X(3) + 0.12, 0.12, Z], 0.01)], M.brass);
  addStat(c, s, top, [rodG([X(4), 0, Z - 0.04], [X(4), 0.13, Z - 0.02], 0.012), boxG(0.14, 0.015, 0.1, X(4), 0.008, Z - 0.03)], M.steelDark);
  const panel = mergeGeos([boxG(0.32, 0.2, 0.014)]);
  panel.rotateX(-0.75);
  panel.translate(X(4), 0.17, Z);
  addStat(c, s, top, [panel], c.P.get('ef:pv', () => new THREE.MeshStandardMaterial({ color: 0x1d3f86, metalness: 0.4, roughness: 0.25 })));
  const cell = [];
  for (let k = 0; k < 5; k++) cell.push(boxG(0.022, 0.18, 0.16, X(5) - 0.08 + k * 0.04, 0.11, Z));
  addStat(c, s, top, cell, M.steel);
  addStat(c, s, top, [boxG(0.26, 0.02, 0.2, X(5), 0.01, Z), boxG(0.015, 0.2, 0.18, X(5) - 0.11, 0.12, Z), boxG(0.015, 0.2, 0.18, X(5) + 0.11, 0.12, Z)], M.copper);

  // ── 움직이는 것 ──
  const wheels = new THREE.InstancedMesh(spokeWheelG(0.1, 0.012, 6, 0.007, 0.022, 0.05), M.wood, 3);
  wheels.frustumCulled = false;
  const wheelAt: Pt[] = [
    [X(0), 0.15, Z],
    [X(2) + 0.09, 0.12, Z + 0.05],
    [X(3) + 0.12, 0.12, Z + 0.02]
  ];
  const blade: THREE.BufferGeometry[] = [cylG(0.02, 0.04, 'z')];
  for (let k = 0; k < 4; k++) {
    const b = boxG(0.04, 0.13, 0.008, 0.012, 0.075, 0);
    b.rotateZ((k * Math.PI) / 2);
    blade.push(b);
  }
  const mill = new THREE.Mesh(mergeGeos(blade), M.paper);
  mill.position.set(X(1), 0.27, Z + 0.035);
  const lamps = new LampSet(
    PAIR.map((_, i) => [X(i), 0.03, Z + 0.2] as Pt),
    new THREE.SphereGeometry(0.028, 14, 10),
    0x5a5650,
    0x7dfa9a
  );
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.01, 6, 32), M.elec);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.012, Z);
  g.add(wheels, mill, lamps.mesh, ring);
  const hits = new THREE.Group();
  hits.visible = false;
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Mesh(boxG(0.4, 0.42, 0.4, X(i), 0.2, Z), M.glass);
    h.userData.dev = i;
    hits.add(h);
  }
  g.add(hits);

  // ── 상태 ──
  let dev = -1;
  let inPick = -1;
  let outPick = -1;
  const linked = [false, false, false, false, false, false];
  const spin = [0, 0, 0, 0, 0, 0];
  let devB: HTMLButtonElement[] = [];
  let inBox: HTMLElement | null = null;
  let outBox: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;

  const board = new Board(1200, 470, 2.4, 0.94, (q, w, h) => {
    q.fillStyle = '#20252b';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    const cell2 = (cx: number, t: string, sub: string, state: number): void => {
      q.fillStyle = state > 0 ? '#1f5a36' : state < 0 ? '#6b2a22' : '#343b44';
      roundRect(q, cx - 160, 76, 320, 150, 18);
      q.fill();
      q.fillStyle = '#b9c2cb';
      q.font = `800 26px ${FONT}`;
      q.fillText(sub, cx, 44);
      q.fillStyle = '#ffffff';
      let fs = 44;
      q.font = `900 ${fs}px ${FONT}`;
      const lines = t.length > 9 ? [t.slice(0, t.lastIndexOf(' ', 9) + 1 || 9), t.slice(t.lastIndexOf(' ', 9) + 1 || 9)] : [t];
      while (fs > 24 && Math.max(...lines.map((l) => q.measureText(l).width)) > 296) q.font = `900 ${--fs}px ${FONT}`;
      lines.forEach((l, i) => q.fillText(l, cx, 152 + (i - (lines.length - 1) / 2) * (fs + 8)));
    };
    const good = dev >= 0 ? PAIR[dev]! : [-2, -2];
    const si = inPick < 0 ? 0 : inPick === good[0] ? 1 : -1;
    const so = outPick < 0 ? 0 : outPick === good[1] ? 1 : -1;
    cell2(190, inPick < 0 ? '?' : D.ins[inPick]!, D.board[0]!, si);
    cell2(600, dev < 0 ? '?' : D.devices[dev]!, D.board[1]!, dev < 0 ? 0 : linked[dev] ? 1 : 0);
    cell2(1010, outPick < 0 ? '?' : D.outs[outPick]!, D.board[2]!, so);
    const link = (x0: number, st: number): void => {
      if (st > 0) arrow2d(q, x0, 151, x0 + 80, 151, css(OK_GREEN), 12, 34);
      else if (st < 0) {
        q.strokeStyle = '#ff7a60';
        q.lineWidth = 12;
        q.lineCap = 'round';
        q.beginPath();
        q.moveTo(x0, 151);
        q.lineTo(x0 + 24, 151);
        q.moveTo(x0 + 56, 151);
        q.lineTo(x0 + 80, 151);
        q.stroke();
      } else arrow2d(q, x0, 151, x0 + 80, 151, '#66707a', 8, 26);
    };
    link(355, si);
    link(765, so);
    // 아래: 이은 장치 여섯 칸
    for (let i = 0; i < 6; i++) {
      const x = 18 + i * 196;
      q.fillStyle = linked[i] ? '#1f5a36' : '#2b3138';
      roundRect(q, x, 256, 184, h - 276, 14);
      q.fill();
      q.fillStyle = linked[i] ? '#c8f5d4' : '#8f99a3';
      q.font = `800 30px ${FONT}`;
      q.fillText(D.devices[i]!, x + 92, 292);
      if (!linked[i]) continue;
      const [a, b] = PAIR[i]!;
      let fs = 26;
      const parts = i === 5 ? ['수소와 산소의', '화학 에너지'] : [D.ins[a]!];
      q.font = `800 ${fs}px ${FONT}`;
      while (fs > 16 && Math.max(...parts.map((p) => q.measureText(p).width)) > 168) q.font = `800 ${--fs}px ${FONT}`;
      q.fillStyle = '#ffffff';
      parts.forEach((p, k) => q.fillText(p, x + 92, 330 + k * 28));
      q.fillStyle = css(ELEC);
      q.font = `900 26px ${FONT}`;
      q.fillText(`→ ${D.outs[b]!}`, x + 92, 330 + parts.length * 30 + 4);
    }
  });
  board.mesh.position.set(...W(0, 0.72, -0.56));
  board.mesh.rotation.y = s.yaw;
  c.kit.root.add(board.mesh);
  addStat(c, s, top, [boxG(2.48, 1.02, 0.04, 0, 0.72, -0.585), rodG([-0.9, 0, -0.6], [-0.9, 0.3, -0.6], 0.02), rodG([0.9, 0, -0.6], [0.9, 0.3, -0.6], 0.02)], M.woodDark);
  D.devices.forEach((t, i) => SMALL.bag.add(t, W(X(i), 0.045, Z + 0.37), { yaw: s.yaw, pitch: 0.5, color: A_COLOR }));

  const paint = (): void => {
    ring.visible = dev >= 0 && lab.on;
    if (dev >= 0) ring.position.x = X(dev);
    linked.forEach((v, i) => lamps.set(i, v ? 1 : 0));
    devB.forEach((b, i) => {
      b.classList.toggle('sel', i === dev);
      b.classList.toggle('good', linked[i]!);
    });
    if (count) count.textContent = fill(D.count, { 수: linked.filter(Boolean).length });
    board.redraw();
  };

  const options = (n: number, right: number): number[] => {
    const all = Array.from({ length: n }, (_, i) => i);
    if (!lab.easy) return all;
    const o = [right, (right + 2) % n, (right + 3) % n];
    return o.sort((a, b) => a - b);
  };

  const fillBoxes = (): void => {
    if (!inBox || !outBox) return;
    inBox.innerHTML = outBox.innerHTML = '';
    const good = dev >= 0 ? PAIR[dev]! : [0, 0];
    const ins = dev < 0 ? [] : options(6, good[0]!);
    const outs = dev < 0 ? [] : options(D.outs.length, good[1]!);
    if (dev < 0) inBox.appendChild(el('p', 'mk-exp-note', D.first));
    for (const i of ins) inBox.appendChild(btn(D.ins[i]!, `in${i}`, () => (lab.user(), choose('in', i)), inPick === i ? (i === good[0] ? 'good' : 'bad') : ''));
    for (const i of outs) outBox.appendChild(btn(D.outs[i]!, `out${i}`, () => (lab.user(), choose('out', i)), outPick === i ? (i === good[1] ? 'good' : 'bad') : ''));
  };

  const pick = (i: number): void => {
    dev = i;
    inPick = linked[i] ? PAIR[i]![0] : -1;
    outPick = linked[i] ? PAIR[i]![1] : -1;
    lab.res?.set('', '');
    fillBoxes();
    paint();
  };

  const choose = (side: 'in' | 'out', i: number): void => {
    if (dev < 0) return;
    if (side === 'in') inPick = i;
    else outPick = i;
    const [a, b] = PAIR[dev]!;
    const name = D.devices[dev]!;
    linked[dev] = inPick === a && outPick === b;
    if (inPick >= 0 && outPick >= 0 && D.ins[inPick] === D.outs[outPick]) lab.res?.set('bad', D.badSame);
    else if (side === 'in' && i !== a) lab.res?.set('bad', fill(D.badIn, { 장치: name, 답: D.ins[i]! }));
    else if (side === 'out' && i !== b) lab.res?.set('bad', fill(D.badOut, { 장치: name, 답: D.outs[i]! }));
    else if (linked.every(Boolean)) lab.res?.set('ok', D.success);
    else if (linked[dev]) lab.res?.set(lab.demoing ? 'info' : 'ok', fill(D.one, { 장치: name, 입: D.ins[a]!, 출: D.outs[b]! }) + (dev === 5 ? `. ${D.fuelCell}` : ''));
    else lab.res?.set('', '');
    fillBoxes();
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-what'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0, 1.35, 2.75), target: W(0, 0.55, 0) },
    bubbleY: top + 1.55,
    controls: (p) => {
      p.body.appendChild(el('div', 'ef-sec', D.pickDev));
      const g1 = el('div', 'ef-grid');
      devB = D.devices.map((t, i) => {
        const b = btn(t, `dev${i}`, () => (lab.user(), pick(i)), '');
        g1.appendChild(b);
        return b;
      });
      p.body.appendChild(g1);
      p.body.appendChild(el('div', 'ef-sec', D.pickIn));
      inBox = el('div', 'ef-grid');
      p.body.appendChild(inBox);
      p.body.appendChild(el('div', 'ef-sec', D.pickOut));
      outBox = el('div', 'ef-grid');
      p.body.appendChild(outBox);
      count = el('p', 'ef-count');
      p.body.appendChild(count);
    },
    enter: () => {
      stopPick = pickOn(c, [hits], (h) => {
        lab.user();
        pick(h.object.userData.dev as number);
      });
    },
    level: () => {
      fillBoxes();
    },
    reset: () => {
      dev = inPick = outPick = -1;
      linked.fill(false);
      fillBoxes();
      paint();
    },
    demo: () => {
      lab.after(0.6, () => (dev = 0, fillBoxes(), paint()));
      lab.after(1.8, () => choose('in', 0));
      lab.after(3.0, () => {
        choose('out', 0);
        lab.demoing = false;
      });
    },
    exit: () => {
      stopPick?.();
      stopPick = null;
      devB = [];
      inBox = outBox = count = null;
    }
  });
  tags.add(STATIONS['fire-what'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  paint();

  const dm = new THREE.Object3D();
  return {
    update(dt, t) {
      lab.tick(dt);
      // 창을 닫아 두었을 때는 여섯 장치가 모두 천천히 돈다(무엇을 하는 전시인지 보이게)
      for (let i = 0; i < 4; i++) spin[i]! += (linked[i] ? 3 : lab.on ? 0 : 0.7) * dt;
      [0, 2, 3].forEach((d, k) => {
        dm.position.set(...wheelAt[k]!);
        dm.rotation.set(0, d === 3 ? Math.PI / 2 : 0, 0);
        dm.rotateZ(-spin[d]!);
        dm.scale.setScalar(d === 0 ? 1.15 : d === 3 ? 0.7 : 0.8);
        dm.updateMatrix();
        wheels.setMatrixAt(k, dm.matrix);
      });
      wheels.instanceMatrix.needsUpdate = true;
      mill.rotation.z = -spin[1]!;
      ring.scale.setScalar(1 + 0.04 * Math.sin(t * 4));
    },
    dispose: () => lab.dispose()
  };
}
