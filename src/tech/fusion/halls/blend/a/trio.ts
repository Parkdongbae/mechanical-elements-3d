// blend-trio 「드론, 모바일 건강 관리, 스마트 냉장고, 나노 바이오 센서」 — 사례를 고르고 합쳐진 기술을 켜고 끈다. 하나라도 꺼지면 무엇이 안 되는지 뒤 화면에 보인다(FV-005~008).
// 보통에는 그 사례에 쓰지 않은 기술이 하나 섞인다. 네 사례를 모두 움직이면 성공.
// 그리기 호출: 몸 4 · 날개 1 · 문 1 · 화면 3 · 고리 1 · 기술 등 1 · 신호 점 1 · 작은 알갱이 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, BAND, Board, ease, el, paint as dye, photoWall } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, FlowDots, Lab, LampSet, backBoard, boardBg, boardBox, boardDot, boardText, pBall, pCyl,pickSeg, stage, toggles } from '../kit';
import { HUBS, WATCH_FACE, bladesG, droneG, fridgeDoorG, fridgeG, handPhoneG, nanoG, watchG } from '../models';

const D = EXP.trio;
const T = STATIONS['blend-trio'];
const XS = [-0.98, -0.34, 0.34, 0.98];
const Z = 0.1;
const S = D.scr;

/** 뒤 화면(사례 k, 켜진 기술 on) */
export function drawCase(q: CanvasRenderingContext2D, w: number, h: number, k: number, on: boolean[]): void {
  boardBg(q, w, h, '#1f2530');
  const cx = w / 2;
  const cy = h / 2 + 24;
  const msg = (t: string): void => boardText(q, t, cx, cy, 58, 'rgba(255,255,255,.7)', 'center', w - 80);
  if (k === 0) {
    if (on[0] && on[1]) {
      // 위에서 본 밭
      const cols = ['#7fb25a', '#c9b26a', '#5f9a4a', '#a3c46a', '#8d7a4c'];
      for (let i = 0; i < 5; i++) {
        q.fillStyle = cols[i]!;
        q.fillRect(30 + i * ((w - 60) / 5), 90, (w - 60) / 5 - 8, h - 120);
        q.strokeStyle = 'rgba(0,0,0,.14)';
        q.lineWidth = 5;
        for (let y = 110; y < h - 40; y += 24) {
          q.beginPath();
          q.moveTo(36 + i * ((w - 60) / 5), y);
          q.lineTo(16 + (i + 1) * ((w - 60) / 5), y);
          q.stroke();
        }
      }
      boardBox(q, w * 0.44, h * 0.55, 70, 56, 6, '#c9654a');
      boardText(q, S.top, 34, 46, 44);
    } else if (on[1]) {
      for (const [x, y, r] of [[0.3, 0.8, -0.5], [0.52, 0.7, 0.1], [0.72, 0.85, 0.6]] as const) {
        q.save();
        q.translate(w * x, h * y);
        q.rotate(r);
        q.fillStyle = '#4e9a45';
        q.beginPath();
        q.ellipse(0, -80, 90, 170, 0, 0, 7);
        q.fill();
        q.strokeStyle = '#a7d58c';
        q.lineWidth = 7;
        q.beginPath();
        q.moveTo(0, 80);
        q.lineTo(0, -230);
        q.stroke();
        q.restore();
      }
      boardText(q, S.near, 34, 46, 44);
    } else msg(S.empty);
  } else if (k === 1) {
    const beat = (x0: number, x1: number, y: number, a: number, col: string): void => {
      q.strokeStyle = col;
      q.lineWidth = 8;
      q.lineJoin = 'round';
      q.beginPath();
      const n = 4;
      const step = (x1 - x0) / n;
      q.moveTo(x0, y);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        q.lineTo(x + step * 0.3, y);
        q.lineTo(x + step * 0.42, y - a);
        q.lineTo(x + step * 0.54, y + a * 0.6);
        q.lineTo(x + step * 0.64, y);
        q.lineTo(x + step, y);
      }
      q.stroke();
    };
    // 왼쪽 손목 기기, 오른쪽 손안의 화면
    boardBox(q, w * 0.08, 96, w * 0.3, h - 140, 40, '#101820', '#9aa7b4', 8);
    boardBox(q, w * 0.52, 70, w * 0.4, h - 96, 30, '#101820', '#9aa7b4', 8);
    if (on[0]) beat(w * 0.11, w * 0.35, cy + 10, 60, '#7de0a0');
    else boardText(q, S.nosig, w * 0.23, cy, 40, 'rgba(255,255,255,.5)', 'center', w * 0.26);
    if (on[0] && on[1]) {
      boardText(q, S.bpm, w * 0.72, 116, 44, '#ffffff', 'center', w * 0.36);
      beat(w * 0.55, w * 0.89, cy + 40, 74, '#7de0a0');
      boardText(q, '→', w * 0.45, cy, 80, '#35d0c0', 'center');
    } else boardText(q, on[1] ? S.empty : S.nosig, w * 0.72, cy, 40, 'rgba(255,255,255,.5)', 'center', w * 0.36);
  } else if (k === 2) {
    if (!on[0]) return msg(S.what);
    boardText(q, on[1] ? '' : S.inside, w / 2, 46, 42, '#ffcf7a', 'center', w - 60);
    if (!on[1]) {
      boardBox(q, w * 0.34, 90, w * 0.32, h - 120, 20, '#33404c', '#9aa7b4', 6);
      S.list.forEach((t, i) => boardText(q, t, w / 2, 140 + i * 74, 46, 'rgba(255,255,255,.45)', 'center'));
      return;
    }
    S.list.forEach((t, i) => {
      const first = on[2] && i === 0;
      boardBox(q, w * 0.2, 40 + i * 116, w * 0.6, 100, 20, first ? '#a83b66' : 'rgba(255,255,255,.1)');
      boardText(q, t, w * 0.26, 90 + i * 116, 56);
      if (first) boardText(q, S.first, w * 0.75, 90, 46, '#ffe08a', 'right');
    });
  } else {
    // 크게 본 자리: 찾는 알갱이(세모 꼴)와 다른 알갱이
    boardBox(q, 20, 20, w - 40, h - 40, 60, '#3a2430');
    const big = !on[0];
    const r = big ? 150 : 46;
    const dots: [number, number, number][] = [[0.55, 0.3, 0], [0.7, 0.7, 0], [0.62, 0.5, 1], [0.84, 0.36, 0], [0.36, 0.76, 0]];
    for (const [x, y, t] of dots) {
      if (t) {
        q.fillStyle = '#ff8f6a';
        q.beginPath();
        q.moveTo(w * x, h * y - 26);
        q.lineTo(w * x + 26, h * y + 20);
        q.lineTo(w * x - 26, h * y + 20);
        q.closePath();
        q.fill();
      } else boardDot(q, w * x, h * y, 18, '#8d7f96');
    }
    const sx = big ? w * 0.26 : w * 0.62 - 78;
    boardDot(q, sx, h * 0.5, r, '#e8c23a');
    if (on[1] && !big) {
      q.strokeStyle = '#3fb06a';
      q.lineWidth = 9;
      for (const a of [-0.45, 0.45]) {
        q.beginPath();
        q.moveTo(sx + r - 4, h * 0.5);
        q.lineTo(sx + r + 26, h * 0.5 + a * 50);
        q.stroke();
      }
    }
    if (big) boardText(q, S.big, w * 0.26, h * 0.5, 44, '#3a2a08', 'center', 270);
    else if (!on[1]) boardText(q, S.what, w * 0.28, h * 0.24, 48, '#ffffff', 'center');
    else boardText(q, on[2] ? S.sig : S.nosig, w * 0.24, h * 0.24, 50, on[2] ? '#7de0a0' : 'rgba(255,255,255,.6)', 'center');
    if (on.slice(0, 3).every(Boolean)) {
      q.strokeStyle = '#35d0c0';
      q.lineWidth = 8;
      for (const k2 of [70, 100, 130]) {
        q.beginPath();
        q.arc(sx, h * 0.5, k2, Math.PI - 0.6, Math.PI + 0.6);
        q.stroke();
      }
    }
  }
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  let cur = 0;
  /** 켜진 기술(마지막 하나는 쓰지 않은 기술) */
  let on: boolean[] = [false, false, false, false];
  let done = [false, false, false, false];
  let mine: Lab | null = null;
  /** 보여 줄 켜짐(전시 모습에서는 모두 켜 둔다) */
  const vis = (): boolean[] => (mine?.on ? on : [true, true, true]);
  const board = backBoard(st, { pw: 1000, ph: 420, w: 2.1, y: 1.28 }, (q, w, h) => drawCase(q, w, h, cur, vis()));
  photoWall(c, s, 'blend-trio-drone', { lx: -0.3, y: 3.44, h: 1.12 });

  // ── 네 자리 ──
  st.put(XS.map((x) => pCyl(0xf2e6ea, 0.29, 0.03, 'y', x, 0.015, Z, 40)), M.paint);
  XS.forEach((x, i) => st.tg(T.labels[`c${i}`]!, x, 0.05, 0.71));
  const hold = new THREE.Group();
  st.g.add(hold);
  const drone = new THREE.Group();
  drone.position.set(XS[0]!, 0.03, Z);
  drone.add(new THREE.Mesh(droneG(), M.paint));
  const blades = new THREE.InstancedMesh(bladesG(), M.paint, 4);
  blades.frustumCulled = false;
  drone.add(blades);
  st.g.add(drone);
  // 손목 기기 + 손안의 화면
  const at = (g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry => g.translate(x, y, z);
  const wx = XS[1]! - 0.06;
  st.put([at(watchG(), wx, 0.03, Z + 0.1), at(handPhoneG(), XS[1]! + 0.13, 0.03, Z - 0.13)], M.paint);
  const small = (w: number, h: number): Board => new Board(128, Math.round((128 * h) / w), w, h, (q, a, b) => boardBg(q, a, b, '#101820'));
  const face = small(WATCH_FACE.w, WATCH_FACE.h);
  face.mesh.position.set(wx + WATCH_FACE.pos[0], 0.03 + WATCH_FACE.pos[1], Z + 0.1 + WATCH_FACE.pos[2]);
  face.mesh.rotation.x = WATCH_FACE.tilt;
  const hand = small(0.105, 0.2);
  hand.mesh.position.set(XS[1]! + 0.13, 0.03 + 0.14, Z - 0.13 + 0.0105);
  st.g.add(face.mesh, hand.mesh);
  // 냉장고 + 문
  const fx = XS[2]!;
  st.put([at(fridgeG(), fx, 0.03, Z - 0.05)], M.paint);
  const door = new THREE.Mesh(fridgeDoorG(), M.paint);
  door.position.set(fx - 0.17, 0.03, Z + 0.08);
  st.g.add(door);
  // 나노 바이오 센서: 유리 그릇 안을 크게 키운 모습
  const nx = XS[3]!;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 20), M.glass);
  bowl.position.set(nx, 0.3, Z);
  bowl.renderOrder = 2;
  st.g.add(bowl);
  st.put([pCyl(0x7a553a, 0.1, 0.05, 'y', nx, 0.055, Z, 24)], M.paint);
  const bits: THREE.BufferGeometry[] = [];
  for (const [x, y, z] of [[-0.12, 0.09, 0.02], [0.02, -0.13, 0.06], [-0.1, -0.08, -0.08], [0.06, 0.14, -0.05]] as Pt[]) bits.push(pBall(0x8d7f96, 0.02, nx + x, 0.3 + y, Z + z));
  const cone = new THREE.TetrahedronGeometry(0.036);
  cone.translate(nx + 0.13, 0.3, Z + 0.02);
  bits.push(dye(cone, 0xff8f6a));
  st.put(bits, M.paint);
  const nano = new THREE.Mesh(nanoG(), M.paint);
  nano.position.set(nx, 0.3, Z);
  st.g.add(nano);

  // ── 고른 자리 고리·기술 등 ──
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48).rotateX(Math.PI / 2), c.P.get('bl:pickRing', () => new THREE.MeshBasicMaterial({ color: 0xf2c230, toneMapped: false })));
  st.g.add(ring);
  const lampAt: Pt[] = [];
  const lits: number[] = [];
  const lampOf: number[][] = D.cases.map((k, i) =>
    k.tech.map((_, j) => {
      lampAt.push([XS[i]! + (j - (k.tech.length - 1) / 2) * 0.1, 0.03, 0.45]);
      lits.push(BAND[k.bands[j]!].color);
      return lampAt.length - 1;
    })
  );
  const lamps = new LampSet(lampAt, new THREE.SphereGeometry(0.028, 14, 10), 0x6a6460, 0xffffff, lits);
  st.g.add(lamps.mesh);
  // 신호 점: 손목 → 손안의 화면 / 냉장고 → 위 / 센서 → 밖
  const flow = new FlowDots([[0, 0, 0], [0, 0.1, 0]], 7, 0.012, M.signal);
  st.g.add(flow.mesh);
  const FLOW: Pt[][] = [
    [[0, 0, 0], [0, 0.01, 0]],
    [[wx, 0.25, Z + 0.2], [wx + 0.06, 0.32, Z + 0.1], [XS[1]! + 0.13, 0.2, Z - 0.11]],
    [[fx + 0.02, 0.56, Z + 0.11], [fx + 0.02, 0.75, Z + 0.05], [fx - 0.02, 0.95, -0.6]],
    [[nx, 0.33, Z], [nx - 0.02, 0.62, Z], [nx - 0.25, 0.95, -0.6]]
  ];

  let techTg: ReturnType<typeof toggles> | null = null;
  let segC: ReturnType<typeof pickSeg> | null = null;
  let techBox: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  const names = (): string[] => [...D.cases[cur]!.tech, ...(lab.easy ? [] : [D.cases[cur]!.decoy])];
  const sync = (): void => {
    if (count) count.textContent = fill(D.done, { 수: done.filter(Boolean).length });
    if (techBox) {
      techBox.innerHTML = '';
      // 보통에서는 쓰지 않은 기술을 가운데에 섞는다
      const order = names().map((_, i) => i);
      if (!lab.easy) order.splice(1, 0, order.pop()!);
      techTg = toggles(techBox, order.map((i) => names()[i]!), 'tech', (j) => (lab.user(), flip(order[j]!)));
      techTg.paint(order.map((i) => on[i]!));
    }
    flow.setPath(FLOW[cur]!);
    board.redraw();
  };
  const judge = (): void => {
    const C = D.cases[cur]!;
    const n = C.tech.length;
    if (!on.some(Boolean)) lab.res?.set('info', D.off);
    else {
      const miss = C.tech.findIndex((_, i) => !on[i]);
      if (miss >= 0 && !C.tech.some((_, i) => on[i])) lab.res?.set('bad', fill(D.extra, { 기술: C.decoy }));
      else if (miss >= 0) lab.res?.set('bad', C.miss[miss]!);
      else if (on[n]) lab.res?.set('bad', fill(D.extra, { 기술: C.decoy }));
      else {
        done[cur] = true;
        lab.res?.set('ok', done.every(Boolean) ? `${C.ok} ${D.success}` : C.ok);
      }
    }
  };
  const flip = (i: number): void => {
    on[i] = !on[i];
    judge();
    sync();
  };
  const choose = (i: number): void => {
    cur = i;
    on = [false, false, false, false];
    segC?.set(i);
    lab.res?.set('info', D.off);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'size', 'bigger'],
    view: { pos: st.W(0, 1.35, 3.0), target: st.W(0, 0.72, 0) },
    bubbleY: st.top + 1.95,
    controls: (p) => {
      segC = pickSeg(p, D.pick, D.cases.map((k) => k.name), 'case', (i) => (lab.user(), choose(i)));
      p.body.appendChild(el('div', 'bl-sec', D.tech));
      techBox = el('div');
      p.body.appendChild(techBox);
      count = el('p', 'bl-count');
      p.body.appendChild(count);
    },
    reset: () => {
      cur = 0;
      on = [false, false, false, false];
      done = [false, false, false, false];
      segC?.set(0);
      sync();
    },
    demo: () => {
      lab.after(1.2, () => flip(1));
      lab.after(5.2, () => flip(0));
    },
    exit: () => {
      segC = techTg = null;
      techBox = count = null;
      sync();
    }
  });
  mine = lab;
  sync();

  const o = new THREE.Object3D();
  let up = 0;
  let spin = 0;
  let open = 0;
  let near = 0;
  let faceOn = -1;
  let handOn = -1;
  let auto = 0;
  let shown = 0;
  const pulse = (b: Board, t: number, lit: boolean): void => {
    b.setDraw((q, w, h) => {
      boardBg(q, w, h, lit ? '#10241c' : '#101820');
      if (!lit) return;
      q.strokeStyle = '#7de0a0';
      q.lineWidth = 9;
      q.beginPath();
      q.moveTo(8, h / 2);
      q.lineTo(w * 0.35, h / 2);
      q.lineTo(w * 0.46, h * (0.32 - 0.08 * t));
      q.lineTo(w * 0.6, h * (0.66 + 0.06 * t));
      q.lineTo(w * 0.68, h / 2);
      q.lineTo(w - 8, h / 2);
      q.stroke();
    });
  };
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 네 사례가 차례로 움직인다
        auto += d;
        const k = Math.floor(auto / 5) % 4;
        if (k !== shown || cur !== k) {
          shown = cur = k;
          flow.setPath(FLOW[k]!);
          board.redraw();
        }
      }
      const v = vis();
      const A = (k: number, i: number): boolean => cur === k && !!v[i];
      ring.position.set(XS[cur]!, 0.035, Z);
      lampOf.forEach((ids, k) => ids.forEach((id, j) => lamps.set(id, A(k, j) ? 1 : 0)));
      up = ease(up, A(0, 0) ? 1 : 0, d, 1.8);
      spin += d * (A(0, 0) ? 30 : up * 20);
      drone.position.y = 0.03 + up * 0.3 + (up > 0.5 ? Math.sin(t * 2) * 0.012 : 0);
      HUBS.forEach((p, i) => {
        o.position.set(p[0], p[1] + 0.008, p[2]);
        o.rotation.y = (i % 3 === 0 ? 1 : -1) * spin + i;
        o.updateMatrix();
        blades.setMatrixAt(i, o.matrix);
      });
      blades.instanceMatrix.needsUpdate = true;
      const b = Math.floor(t * 1.2) % 2;
      const f = A(1, 0) ? 1 + b : 0;
      if (f !== faceOn) {
        faceOn = f;
        pulse(face, b, f > 0);
      }
      const hv = A(1, 0) && A(1, 1) ? 1 + b : 0;
      if (hv !== handOn) {
        handOn = hv;
        pulse(hand, b, hv > 0);
      }
      open = ease(open, A(2, 0) ? 1 : 0, d, 3);
      door.rotation.y = -open * 1.9;
      near = ease(near, A(3, 0) ? 1 : 0, d, 2.4);
      nano.scale.setScalar(cur === 3 && !v[0] ? 1.7 : 1.7 - near * 1.15);
      nano.position.x = nx + near * 0.05;
      nano.rotation.z = Math.sin(t * 0.8) * 0.12;
      const go = (cur === 1 && A(1, 0) && A(1, 1)) || (cur === 2 && A(2, 0) && A(2, 1)) || (cur === 3 && A(3, 0) && A(3, 1) && A(3, 2));
      flow.update(d, go ? 0.35 : 0);
    },
    dispose: () => lab.dispose()
  };
}
