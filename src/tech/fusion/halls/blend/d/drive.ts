// blend-drive 「협력 지능형 교통과 자율 주행」 — 모퉁이 너머의 일을 누가 알려 주나: 도로 장치 → 내 차 / 앞차 → 내 차. 소식이 오면 모퉁이 앞에서부터 부드럽게, 없으면 돌고 나서야 갑자기 줄인다(FV-019).
// 실패: 소식 없음 · 다른 쪽을 켬 · 소식은 받았지만 그대로 감(보통). 자율 주행 단계 막대는 0·5단계의 뜻만(FV-020). 사고 장면은 없다(늦게 알아도 앞에서 멈춘다).
// 길: 왼쪽 아래에서 오른쪽으로 가다 모퉁이(건물에 가려 안 보임)를 돌아 뒤로 올라간다.
// 그리기 호출: 내 차 1 · 앞차 1 · 공사 표지 1 · 신호 점 1 · 도로 장치 등 1 · 판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, paint as dye, photoWall, smooth } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, backBoard, boardBg, boardBox, boardText, pBall, pBox, pCyl, pRod, pickSeg, stage, toggles, v3 } from '../kit';

const D = EXP.drive;
const T = STATIONS['blend-drive'];
const L = T.labels;
const Y = 0.035;
/** 길 가운데 선 */
const ROAD: Pt[] = [[-1.2, Y, 0.45], [-0.6, Y, 0.45], [0.1, Y, 0.45], [0.42, Y, 0.45], [0.66, Y, 0.36], [0.76, Y, 0.12], [0.76, Y, -0.2], [0.76, Y, -0.62]];
const curve = new THREE.CatmullRomCurve3(ROAD.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const LEN = curve.getLength();
const CORNER = 0.56;
const STOP = 0.74;

/** 자동차(길이 0.3, 앞이 +z) */
function carG(col: number): THREE.BufferGeometry[] {
  const side = new THREE.Shape();
  side.moveTo(-0.15, 0.03);
  side.lineTo(0.15, 0.03);
  side.quadraticCurveTo(0.158, 0.075, 0.12, 0.082);
  side.lineTo(0.065, 0.09);
  side.lineTo(0.02, 0.135);
  side.lineTo(-0.085, 0.135);
  side.lineTo(-0.125, 0.09);
  side.lineTo(-0.152, 0.085);
  side.closePath();
  const body = new THREE.ExtrudeGeometry(side, { depth: 0.12, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  body.translate(0, 0, -0.06);
  body.rotateY(-Math.PI / 2);
  const glass = new THREE.Shape();
  glass.moveTo(0.055, 0.094);
  glass.lineTo(0.016, 0.128);
  glass.lineTo(-0.08, 0.128);
  glass.lineTo(-0.112, 0.094);
  glass.closePath();
  const win = new THREE.ExtrudeGeometry(glass, { depth: 0.141, bevelEnabled: false });
  win.translate(0, 0, -0.0705);
  win.rotateY(-Math.PI / 2);
  const g: THREE.BufferGeometry[] = [dye(body, col), dye(win, 0x2b3a48)];
  for (const x of [-0.062, 0.062]) for (const z of [-0.09, 0.09]) g.push(pCyl(0x22262b, 0.03, 0.026, 'x', x, 0.03, z, 20), pCyl(0xb9c1c8, 0.015, 0.028, 'x', x, 0.03, z, 14));
  g.push(pBox(0xfff2b8, 0.024, 0.014, 0.006, -0.045, 0.066, 0.16), pBox(0xfff2b8, 0.024, 0.014, 0.006, 0.045, 0.066, 0.16), pBox(0xd0402c, 0.026, 0.014, 0.006, -0.045, 0.072, -0.161), pBox(0xd0402c, 0.026, 0.014, 0.006, 0.045, 0.072, -0.161));
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'blend-drive-v2x', { lx: -0.6, y: 3.0, h: 1.25 });

  // ── 땅과 길 ──
  const strip = (w: number, y: number, col: number): THREE.BufferGeometry => {
    const n = 60;
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const q = curve.getTangentAt(i / n);
      pos.push(p.x - q.z * w, y, p.z + q.x * w, p.x + q.z * w, y, p.z - q.x * w);
      nor.push(0, 1, 0, 0, 1, 0);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return dye(g, col);
  };
  st.put([pBox(0x9cc088, 2.5, 0.02, 1.5, 0, 0.01, 0)], M.paint);
  st.put([strip(0.15, 0.027, 0xf4f1ea), strip(0.137, 0.031, 0x59606a)], M.ribbon);
  // 모퉁이를 가리는 건물과 나무
  const bld: THREE.BufferGeometry[] = [pBox(0xe9c9a8, 0.62, 0.42, 0.4, 0.2, 0.23, 0.0), pBox(0xa85a48, 0.66, 0.03, 0.44, 0.2, 0.455, 0.0)];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) bld.push(pBox(0x7fa6c4, 0.08, 0.08, 0.006, -0.01 + i * 0.14, 0.15 + j * 0.16, 0.202));
  for (const [x, z] of [[-0.95, -0.1], [-0.6, 0.08], [-0.3, -0.14], [1.12, 0.3], [-1.05, 0.2]] as const) bld.push(pCyl(0x7a553a, 0.014, 0.1, 'y', x, 0.07, z), pBall(0x5f9a50, 0.075, x, 0.17, z, 1, 1.2, 1));
  // 도로 장치: 기둥 + 상자(모퉁이 바깥쪽)
  const post = v3(1.05, 0, 0.62);
  bld.push(pRod(0x6a737c, [post.x, 0.02, post.z], [post.x, 0.56, post.z], 0.014), pBox(0xd9b23a, 0.09, 0.12, 0.07, post.x, 0.5, post.z), pRod(0x6a737c, [post.x + 0.03, 0.56, post.z], [post.x + 0.03, 0.66, post.z], 0.005));
  st.put(bld, M.paint);
  const lamp = new LampSet([[post.x, 0.5, post.z + 0.042]], new THREE.SphereGeometry(0.02, 14, 10), 0x5a4a2a, 0x6df0a0);
  // 공사 표지: 세모 표지판 + 고깔
  const tri = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 3);
  tri.rotateX(-Math.PI / 2);
  tri.translate(0, 0.14, 0);
  const cone = (x: number): THREE.BufferGeometry[] => [pCyl(0xe07b2e, 0.004, 0.09, 'y', x, 0.05, 0.05, 18, 0.028), pBox(0xe07b2e, 0.07, 0.008, 0.07, x, 0.004, 0.05), pCyl(0xffffff, 0.0125, 0.02, 'y', x, 0.052, 0.05, 18, 0.0185)];
  const work = st.mesh([dye(tri, 0xe8b32c), pRod(0x6a737c, [0, 0, 0], [0, 0.11, 0], 0.007), pBox(0x2a2d31, 0.012, 0.04, 0.004, 0, 0.145, 0.009), pBox(0x2a2d31, 0.012, 0.01, 0.004, 0, 0.115, 0.009), ...cone(-0.09), ...cone(0.09)], M.paint, 0.76, 0.031, -0.5);
  const mine = st.mesh(carG(0x3a86d4), M.paint);
  const front = st.mesh(carG(0xe9e4da), M.paint);
  const flow = new FlowDots([[0, 0, 0], [0, 0.1, 0]], 8, 0.014, M.signal);
  st.g.add(lamp.mesh, flow.mesh);
  st.tg(L.post!, 1.05, 0.75, 0.62);
  st.tg(L.hill!, 0.2, 0.56, 0.2);

  // ── 상태 ──
  let scene = 0;
  let link = [false, false];
  let act = 1;
  let level = 2;
  let seen = [false, false];
  let got = [false, false, false];
  /** 내 차 자리(길의 0~1), 빠르기(길이/초), 달리는 중 */
  let u = 0.06;
  let v = 0;
  let run = false;
  let told = false;
  let ft = 0;
  let trace: [number, number][] = [];
  const VMAX = 0.62;
  /** 이 장면의 소식을 가진 쪽이 켜졌나 */
  const right = (): boolean => !!link[scene];
  const board = backBoard(st, { pw: 1000, ph: 420, w: 1.7, y: 1.06, x: -0.32 }, (q, w, h) => {
    boardBg(q, w, h, '#1f2735');
    // 위: 알기 → 판단하기 → 움직이기
    const known = told || u >= CORNER;
    const lit = [known, known && (told ? act === 1 : true), (run && v < VMAX * 0.9 && known && u > 0.1) || (!run && trace.length > 4)];
    D.chain.forEach((t, i) => {
      const x = 30 + i * 322;
      boardBox(q, x, 24, 280, 84, 20, lit[i] ? '#2a9aa8' : 'rgba(255,255,255,.09)');
      boardText(q, t, x + 140, 66, 44, '#ffffff', 'center', 260);
      if (i < 2) boardText(q, '→', x + 301, 66, 40, 'rgba(255,255,255,.7)', 'center');
    });
    // 아래: 빠르기 그래프
    const gx = 40;
    const gy = 176;
    const gw = w - 80;
    const gh = h - gy - 34;
    boardText(q, D.graph, gx, 146, 34, 'rgba(255,255,255,.85)');
    q.strokeStyle = 'rgba(255,255,255,.35)';
    q.lineWidth = 3;
    q.strokeRect(gx, gy, gw, gh);
    const cx = gx + (gw * (CORNER - 0.06)) / (STOP + 0.06);
    q.setLineDash([12, 10]);
    q.beginPath();
    q.moveTo(cx, gy);
    q.lineTo(cx, gy + gh);
    q.stroke();
    q.setLineDash([]);
    boardText(q, D.corner, cx, 146, 34, '#ffcf7a', 'center');
    if (trace.length > 1) {
      q.strokeStyle = '#7fc0f0';
      q.lineWidth = 9;
      q.lineJoin = 'round';
      q.beginPath();
      trace.forEach(([a, b], i) => {
        const X = gx + (gw * (a - 0.06)) / (STOP + 0.06);
        const Yy = gy + gh - 10 - (gh - 26) * clamp01(b / VMAX);
        if (i) q.lineTo(X, Yy);
        else q.moveTo(X, Yy);
      });
      q.stroke();
    }
  });
  let segs: Seg[] = [];
  let linkTg: ReturnType<typeof toggles> | null = null;
  let actBox: HTMLElement | null = null;
  let list: HTMLElement[] = [];
  let sl: { set(v: number): void } | null = null;
  let lvText: HTMLElement | null = null;
  const need = 3;
  const sync = (): void => {
    segs[0]?.set(scene);
    segs[1]?.set(act);
    linkTg?.paint(link);
    if (actBox) actBox.style.display = lab.easy ? 'none' : '';
    list.forEach((e, i) => (e.textContent = `${got[i] ? '✓' : '○'} ${D.list[i]}`));
    if (lvText) lvText.textContent = D.levels[level === 0 ? 0 : level === 5 ? 2 : 1]!;
    work.visible = scene === 0;
    board.redraw();
  };
  const back = (): void => {
    u = 0.06;
    v = 0;
    ft = 0;
    run = told = false;
    trace = [];
    board.redraw();
  };
  const won = (text: string): void => {
    lab.res?.set('ok', got.slice(0, need).every(Boolean) ? `${text} ${D.success}` : text);
    sync();
  };
  const go = (): void => {
    back();
    run = true;
    v = VMAX;
    lab.res?.set('', '');
  };
  const arrive = (): void => {
    if (!right()) lab.res?.set('bad', link[1 - scene] ? D.wrong[scene]! : D.none);
    else if (act === 0) lab.res?.set('bad', D.keep);
    else {
      got[scene] = true;
      won(D.ok[scene]!);
    }
    board.redraw();
  };
  const change = (f: () => void): void => {
    lab.user();
    f();
    back();
    lab.res?.set('', '');
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'exp'],
    view: { pos: st.W(-0.1, 1.55, 2.7), target: st.W(0, 0.42, 0) },
    bubbleY: st.top + 1.65,
    controls: (p) => {
      segs = [pickSeg(p, D.scene, D.scenes, 'scene', (i) => change(() => (scene = i)))];
      p.body.appendChild(el('div', 'bl-sec', D.link));
      linkTg = toggles(p.body, D.links, 'link', (i) => change(() => (link[i] = !link[i])));
      const n0 = p.body.childElementCount;
      segs.push(pickSeg(p, D.act, D.acts, 'act', (i) => change(() => (act = i)), 1));
      actBox = el('div');
      actBox.append(...[...p.body.children].slice(n0));
      p.body.appendChild(actBox);
      const r = el('div', 'bl-row');
      r.appendChild(btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(r);
      const q = p.slider({
        label: D.level,
        min: 0,
        max: 5,
        step: 1,
        value: 2,
        ends: D.levelEnds,
        format: (n) => fill(D.levelN, { 수: n }),
        onInput: (n) => {
          lab.user();
          level = n;
          if (n === 0) seen[0] = true;
          if (n === 5) seen[1] = true;
          const had = got[2];
          got[2] = seen.every(Boolean);
          if (got[2] && !had) won(D.levels[level === 0 ? 0 : 2]!);
          else sync();
        }
      });
      q.input.dataset.k = 'level';
      sl = q;
      lvText = el('p', 'bl-state');
      p.body.appendChild(lvText);
      list = D.list.map((_, i) => {
        const e = el('p', 'bl-state');
        e.dataset.k = `find${i}`;
        p.body.appendChild(e);
        return e;
      });
    },
    reset: () => {
      scene = 0;
      link = [false, false];
      act = lab.easy ? 1 : 0;
      level = 2;
      seen = [false, false];
      got = [false, false, false];
      sl?.set(2);
      back();
      sync();
    },
    demo: () => {
      lab.after(0.8, () => ((link[0] = true), sync()));
      lab.after(1.6, () => ((act = 1), sync()));
      lab.after(2.4, go);
    },
    exit: () => {
      segs = [];
      list = [];
      linkTg = null;
      sl = null;
      actBox = lvText = null;
    }
  });
  sync();

  const put = (m: THREE.Object3D, at: number): void => {
    const q = clamp01(at);
    const p = curve.getPointAt(q);
    const a = curve.getTangentAt(q);
    m.position.set(p.x, 0.032, p.z);
    m.rotation.y = Math.atan2(a.x, a.z);
  };
  let fu = 0.93;
  let paintT = 0;
  let pause = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 도로 장치 → 내 차, 앞차 → 내 차를 번갈아
        act = 1;
        if (!run) {
          pause += d;
          if (pause > 2.5) {
            pause = 0;
            scene = 1 - scene;
            link = [scene === 0, scene === 1];
            sync();
            back();
            run = true;
            v = VMAX;
          }
        }
      }
      // 앞차: 모퉁이 너머에서 천천히 간다. 공사 장면에는 없다
      front.visible = scene === 1;
      const stopAt = scene === 1 ? STOP - 0.03 : STOP;
      if (run) {
        ft += d;
        told = right() && u > 0.12;
        const soft = told && act === 1;
        // 소식이 있으면 모퉁이 앞부터 천천히, 없으면 돌고 나서야 급히
        const want = soft ? VMAX * (1 - 0.62 * smooth(0.2, 0.5, u)) * (1 - 0.92 * smooth(stopAt - 0.1, stopAt, u)) : u < CORNER ? VMAX : 0;
        v = soft ? ease(v, Math.max(0.06, want), d, 5) : u < CORNER ? VMAX : Math.max(0, v - d * (VMAX * VMAX) / (2 * LEN * (stopAt - CORNER)));
        u = Math.min(stopAt, u + (v * d) / LEN);
        trace.push([u, v]);
        if (u >= stopAt - 0.002 || v <= 0.001) {
          run = false;
          v = 0;
          trace.push([u, 0]);
          if (lab.on) arrive();
          else board.redraw();
        }
        paintT += d;
        if (paintT > 0.1) {
          paintT = 0;
          board.redraw();
        }
      }
      put(mine, u);
      // 급히 줄일 때만 앞으로 살짝 숙인다
      mine.rotation.x = run && u > CORNER && !(told && act === 1) ? 0.035 : 0;
      mine.rotation.order = 'YXZ';
      fu = scene === 1 ? 0.89 + clamp01(ft / 4) * 0.055 : 0.93;
      put(front, fu);
      const on = lab.on ? right() : true;
      const src: Pt = scene === 0 ? [post.x, 0.5, post.z] : [front.position.x, 0.2, front.position.z];
      if (on) flow.setPath([src, [(src[0] + mine.position.x) / 2, 0.62, (src[2] + mine.position.z) / 2], [mine.position.x, 0.19, mine.position.z]]);
      flow.update(d, on ? 0.55 : 0);
      lamp.set(0, link[0] || !lab.on ? 1 : 0);
      void t;
    },
    dispose: () => lab.dispose()
  };
}
