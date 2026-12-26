// body-xray-find — 위의 엑스선 관에서 아래의 받는 판으로. 사이에 손 모형이나 열쇠가 든 나무 상자를 놓고 찍는다.
// 받는 판은 엑스선이 많이 닿을수록 어두워진다 → 엑스선을 많이 막는 뼈·쇠가 밝게 남는다. 막는 판을 넣으면 모두 밝은 채 모습이 없다.
// 손은 단순한 모형이고 뼈는 받는 판 그림에만 나온다(상처·환자 모습 없음).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, el, photoStand, rng, txt, XRAY } from '../common';
import { EXP, RULE, STATIONS, UNSEEN } from '../data';
import type { Slot } from '../zone';
import { type Seg, Dots, Lab, Multi, addRow, boxG, frameG, mesh, paint, pickSeg, stage } from '../kit';

const D = EXP.find;
const T = STATIONS['body-xray-find'];
/** 찍는 자리 가운데, 엑스선이 나오는 높이, 물체 윗면, 막는 판, 받는 판 */
const X0 = -0.62;
const Z0 = 0.1;
const SRC = 1.02;
const OBJ = 0.13;
const BLK = 0.62;
const PLT = 0.045;
/** 받는 판 반 너비 */
const HW = 0.26;

/** 손뼈(위에서 본 도식): [x0, y0, x1, y1, 굵기]. y 는 손가락 쪽. 가운데가 원점 */
const BONES: [number, number, number, number, number][] = (() => {
  const out: [number, number, number, number, number][] = [];
  const f = (x0: number, y0: number, x1: number, y1: number, ang: number, segs: number[], r: number): void => {
    out.push([x0, y0, x1, y1, r]);
    let x = x1;
    let y = y1;
    for (const q of segs) {
      const gx = x + Math.sin(ang) * 0.008;
      const gy = y + Math.cos(ang) * 0.008;
      x = gx + Math.sin(ang) * q;
      y = gy + Math.cos(ang) * q;
      out.push([gx, gy, x, y, r * 0.86]);
    }
  };
  f(-0.028, -0.09, -0.056, 0.012, -0.12, [0.052, 0.032, 0.022], 0.0088);
  f(-0.009, -0.088, -0.018, 0.022, -0.02, [0.058, 0.037, 0.024], 0.0088);
  f(0.011, -0.088, 0.02, 0.014, 0.08, [0.053, 0.034, 0.023], 0.0084);
  f(0.03, -0.09, 0.056, -0.006, 0.2, [0.04, 0.024, 0.019], 0.0076);
  f(-0.045, -0.1, -0.098, -0.048, -0.55, [0.042, 0.03], 0.0092);
  // 손목의 작은 뼈와 팔뼈 끝
  for (const [x, y] of [[-0.03, -0.115], [-0.01, -0.112], [0.01, -0.112], [0.029, -0.114], [-0.02, -0.133], [0.0, -0.132], [0.02, -0.133]] as const) out.push([x, y, x + 0.001, y, 0.0085]);
  out.push([-0.018, -0.158, -0.02, -0.2, 0.013], [0.02, -0.158, 0.022, -0.2, 0.0095]);
  return out;
})();
const PALM: [number, number][] = [
  [-0.072, 0.02],
  [0.07, 0.0],
  [0.052, -0.12],
  [0.042, -0.2],
  [-0.042, -0.2],
  [-0.062, -0.11]
];
const segDist = (x: number, y: number, [a, b, c, d]: readonly number[]): number => {
  const vx = c! - a!;
  const vy = d! - b!;
  const k = clamp01(((x - a!) * vx + (y - b!) * vy) / Math.max(1e-9, vx * vx + vy * vy));
  return Math.hypot(x - a! - vx * k, y - b! - vy * k);
};
/** 물체가 엑스선을 막는 몫(0~1): 손 / 상자 */
function stops(item: number, x: number, y: number): number {
  if (item === 0) {
    if (BONES.some((b) => segDist(x, y, b) < b[4])) return 0.82;
    if (BONES.some((b) => segDist(x, y, b) < b[4] + 0.012) || (Math.abs(x) < 0.06 && y > -0.2 && y < 0.01)) return 0.25;
    return 0;
  }
  if (Math.hypot(x + 0.07, y) < 0.042 || (x > -0.03 && x < 0.12 && Math.abs(y) < 0.011)) return 0.95;
  return Math.abs(x) < 0.17 && Math.abs(y) < 0.11 ? 0.15 : 0;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;

  // ── 기둥과 엑스선 관 ──
  st.put(
    paint(0xdfe6ec, boxG(0.09, 1.2, 0.09, X0 - 0.42, 0.6, -0.42), boxG(0.5, 0.07, 0.07, X0 - 0.2, 1.17, -0.42), boxG(0.07, 0.07, 0.56, X0, 1.17, -0.16), boxG(0.3, 0.03, 0.3, X0 - 0.42, 0.015, -0.42)),
    paint(0x5a6b7c, boxG(0.34, 0.14, 0.2, X0, 1.11, Z0)),
    paint(0x9068c8, new THREE.CylinderGeometry(0.055, 0.085, 0.06, 28).translate(X0, 1.02, Z0)),
    // 받는 판을 받치는 틀
    paint(0x5a6b7c, boxG(HW * 2 + 0.1, 0.022, HW * 2 + 0.1, X0, 0.011, Z0))
  );
  const plateM = mesh(g, M.vc, paint(0xf0f3f6, boxG(HW * 2, 0.022, HW * 2, X0, 0.033, Z0)), paint(0x3a4652, boxG(HW * 2 + 0.02, 0.01, HW * 2 + 0.02, X0, 0.027, Z0)));
  const blockM = mesh(g, M.vc, paint(0x7f8b96, boxG(0.44, 0.03, 0.44, X0, BLK, Z0)), paint(0x4a5661, boxG(0.05, 0.05, 0.34, X0 - 0.3, BLK, Z0 - 0.35), boxG(0.11, 0.045, 0.06, X0 - 0.36, BLK, -0.4),boxG(0.12, 0.05, 0.05, X0 - 0.26, BLK, Z0 - 0.18)));
  // 손 모형: 손가락마다 캡슐, 손바닥은 납작한 덩어리
  const flesh: THREE.BufferGeometry[] = [];
  const cap = (a: readonly number[], r: number): THREE.BufferGeometry => {
    const v0 = new THREE.Vector3(a[0]!, 0, -a[1]!);
    const v1 = new THREE.Vector3(a[2]!, 0, -a[3]!);
    const q = new THREE.CapsuleGeometry(r, Math.max(0.001, v0.distanceTo(v1)), 6, 12);
    q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v1.clone().sub(v0).normalize()));
    const m = v0.add(v1).multiplyScalar(0.5);
    return q.translate(m.x, 0, m.z);
  };
  for (const b of BONES) if (b[1] > -0.11 || b[3] > -0.08) flesh.push(cap(b, 0.0165));
  const sh = new THREE.Shape(PALM.map(([x, y]) => new THREE.Vector2(x, y)));
  flesh.push(new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, -0.009, 0));
  const handM = mesh(g, M.vc, paint(0xe3b48c, ...flesh.map((q) => q.translate(X0, 0.075, Z0))));
  const boxM = mesh(g, M.vc, paint(0xb07a45, boxG(0.34, 0.075, 0.22, X0, 0.085, Z0)), paint(0x7d5229, boxG(0.35, 0.008, 0.23, X0, 0.098, Z0), boxG(0.05, 0.02, 0.01, X0, 0.1, Z0 + 0.114)));

  // ── 엑스선 줄기 ──
  const N = 110;
  const r0 = rng(41);
  const rays = Array.from({ length: N }, (_, i) => ({ u: (((i * 0.618) % 1) - 0.5) * HW * 1.9, v: ((i + 0.5) / N - 0.5) * HW * 1.9, d: r0(), p: r0() }));
  const beam = new Dots(g, new THREE.CapsuleGeometry(0.0035, 0.05, 3, 6), c.P.get('bd:xray', () => new THREE.MeshBasicMaterial({ color: XRAY, toneMapped: false })), N);

  // ── 받는 판에 남은 모습 ──
  let item = 0;
  let plate = 1;
  let block = 0;
  let run = -1;
  /** 화면에 나온 것: 0 아직 · 1 판 없음 · 2 막힘 · 3 손 · 4 상자, 그리고 나타난 정도 */
  let shown = 3;
  let dev = 1;
  let done = [false, false];
  const board = new Board(720, 720, 0.84, 0.84, (q, w, h) => {
    q.fillStyle = shown === 1 ? '#3a4652' : '#dfe5ea';
    q.fillRect(0, 0, w, h);
    if (shown < 3) return txt(q, D.film[shown]!, w / 2, h / 2, 48, shown === 1 ? '#ffffff' : '#3a4652', 'center', 900, w - 70);
    q.save();
    q.globalAlpha = dev;
    q.fillStyle = '#10151d';
    q.fillRect(0, 0, w, h);
    const k = w / (HW * 2);
    q.translate(w / 2, h / 2);
    q.lineCap = q.lineJoin = 'round';
    if (shown === 3) {
      q.strokeStyle = q.fillStyle = '#566271';
      for (const b of BONES) {
        if (b[1] < -0.15) continue;
        q.lineWidth = 0.034 * k;
        q.beginPath();
        q.moveTo(b[0] * k, -b[1] * k);
        q.lineTo(b[2] * k, -b[3] * k);
        q.stroke();
      }
      q.lineWidth = 0.022 * k;
      q.beginPath();
      PALM.forEach(([x, y], i) => (i ? q.lineTo(x * k, -y * k) : q.moveTo(x * k, -y * k)));
      q.closePath();
      q.fill();
      q.stroke();
      for (const b of BONES) {
        q.strokeStyle = '#eef3f7';
        q.lineWidth = b[4] * 1.45 * k;
        q.beginPath();
        q.moveTo(b[0] * k, -b[1] * k);
        q.lineTo(b[2] * k, -b[3] * k);
        q.stroke();
        // 뼈 끝은 조금 굵게
        q.fillStyle = '#eef3f7';
        for (const [x, y] of [[b[0], b[1]], [b[2], b[3]]] as const) {
          q.beginPath();
          q.arc(x * k, -y * k, b[4] * k * 0.95, 0, 7);
          q.fill();
        }
      }
    } else {
      q.fillStyle = '#3c4856';
      q.fillRect(-0.17 * k, -0.11 * k, 0.34 * k, 0.22 * k);
      q.strokeStyle = '#eef3f7';
      q.fillStyle = '#eef3f7';
      q.lineWidth = 0.018 * k;
      q.beginPath();
      q.arc(-0.07 * k, 0, 0.034 * k, 0, 7);
      q.stroke();
      q.fillRect(-0.035 * k, -0.01 * k, 0.155 * k, 0.02 * k);
      q.fillRect(0.075 * k, 0, 0.014 * k, 0.036 * k);
      q.fillRect(0.104 * k, 0, 0.014 * k, 0.03 * k);
    }
    q.restore();
  });
  board.mesh.position.set(0.42, 0.62, -0.3);
  g.add(board.mesh);
  st.put(...frameG(0.42, 0.62, -0.3, 0.84, 0.84));
  tg(T.labels.film!, 0.42, 0.09, -0.12);
  tg(T.labels.tube!, X0 + 0.3, 0.98, Z0 + 0.1);
  tg(T.labels.plate!, X0, 0.07, Z0 + HW + 0.13);
  photoStand(c, s, st.top, 'body-xray-find-tube', { lx: 1.08, lz: 0.28, y: 0.3, width: 0.36 });

  // ── 체험 ──
  let segs: Seg[] = [];
  let guessBox: HTMLElement | null = null;
  const guess = new Multi(D.guesses, () => lab.user(), () => {}, true);
  const sync = (): void => {
    segs[0]?.set(item);
    segs[1]?.set(plate);
    segs[2]?.set(block);
    handM.visible = item === 0;
    boxM.visible = item === 1;
    plateM.visible = plate === 1;
    blockM.visible = block === 1;
    guessBox?.classList.toggle('bd-hide', lab.easy || item === 1);
  };
  const blank = (): void => {
    run = -1;
    shown = 0;
    dev = 1;
    board.redraw();
  };
  const go = (): void => {
    if (!lab.easy && item === 0 && guess.one < 0) return void lab.res?.set('info', D.guessFirst);
    blank();
    run = 0;
    lab.res?.set('info', D.running);
  };
  const end = (): void => {
    if (!plate) return void lab.res?.set('bad', D.noPlate);
    if (block) return void lab.res?.set('bad', D.blocked);
    if (!lab.easy && item === 0 && guess.one !== 0) {
      guess.mark(guess.one, 'bad');
      return void lab.res?.set('bad', D.guessBad);
    }
    done[item] = true;
    const all = done.every(Boolean);
    const line = item ? D.key : D.hand;
    if (lab.easy ? item === 0 || all : all) {
      lab.demoing = false;
      lab.res?.set('ok', line + (all ? D.both : ''));
    } else lab.res?.set('info', line + D.other[item]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [RULE, D.note, UNSEEN, 'simple'],
    view: { pos: W(0.25, 1.5, 2.75), target: W(0.02, 0.55, -0.05) },
    bubbleY: st.top + 1.7,
    controls: (p) => {
      const mk = (title: string, labels: string[], key: string, on: (i: number) => void, at: number): Seg => pickSeg(p, title, labels, key, (i) => (lab.user(), on(i), blank(), sync()), at);
      segs = [mk(D.item, D.items, 'item', (i) => (item = i), 0), mk(D.plate, D.plates, 'plate', (i) => (plate = i), 0), mk(D.block, D.blocks, 'block', (i) => (block = i), 0)];
      guessBox = p.body.appendChild(el('div'));
      guess.ui(guessBox, D.guess, 'guess', [2, 1, 0]);
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      item = 0;
      plate = lab.on ? 0 : 1;
      block = 0;
      done = [false, false];
      guess.clear();
      blank();
      if (!lab.on) {
        shown = 3;
        board.redraw();
      }
      sync();
    },
    demo: () => {
      plate = 1;
      block = 1;
      if (!lab.easy) guess.set(0, true);
      sync();
      lab.after(1.2, go);
      lab.after(6, () => ((block = 0), blank(), sync()));
      lab.after(7, go);
      if (lab.easy) return;
      lab.after(12.5, () => ((item = 1), blank(), sync()));
      lab.after(13.5, go);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segs = [];
      guessBox = null;
    }
  });
  sync();
  board.redraw();

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (run >= 0) {
        run += d;
        const now = run > 1 ? (!plate ? 1 : block ? 2 : 3 + item) : 0;
        if (now) {
          const k = now < 3 ? 1 : clamp01((run - 1) / 1.4);
          if (now !== shown || k !== dev) {
            shown = now;
            dev = k;
            board.redraw();
          }
        }
        if (run >= 2.8) {
          run = -1;
          end();
        }
      }
      const on = lab.on ? run >= 0 : (t % 6) < 3;
      beam.mesh.visible = on;
      if (!on) return;
      rays.forEach((r, i) => {
        const k = (t * 0.9 + r.d) % 1;
        // 어디까지 가나: 막는 판 → 물체 → 받는 판(없으면 받침 윗면)
        const stopY = block ? BLK + 0.03 : r.p < stops(item, r.u, -r.v) ? OBJ : plate ? PLT + 0.03 : 0.05;
        const y = SRC - 0.04 - k * (SRC - 0.09);
        const f = (SRC - y) / (SRC - PLT);
        beam.set(i, X0 + r.u * f, y, Z0 + r.v * f, y > stopY ? 1 : 0, Math.atan2(r.u, SRC - PLT), 0, -Math.atan2(r.v, SRC - PLT));
      });
      beam.flush();
    },
    dispose: () => lab.dispose()
  };
}
