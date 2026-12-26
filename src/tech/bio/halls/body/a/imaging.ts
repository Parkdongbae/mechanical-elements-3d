// body-imaging — 네 가지 방법이 「무엇을 쓰는지」 견준다. 칸 넷: 엑스선(위에서 아래로 한 번) · 컴퓨터 단층 촬영(고리를 돌며 여러 방향) ·
// 자기 공명 영상(둥근 자석, 엑스선 없음) · 초음파(높은 소리가 내려갔다 되돌아옴). 원리를 서로 섞지 않는다.
// 짝 잇기를 마친 뒤 엑스선을 쓰지 않는 둘을 고른다(앞에서 이은 짝은 그대로 남는다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, photoStand, SOUND, XRAY } from '../common';
import { EXP, STATIONS, UI, UNSEEN } from '../data';
import type { Slot } from '../zone';
import { type Pt, Dots, Lab, Match, Multi, addRow, boxG, cylG, mesh, paint, sphG, stage, tubeG } from '../kit';

const D = EXP.imaging;
const T = STATIONS['body-imaging'];
const CX = [-0.96, -0.32, 0.32, 0.96];
const CY = 0.46;
const NR = 28;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const pads = new Dots(g, boxG(0.58, 0.02, 0.86, 0, 0, 0), M.inst, 4);
  // 몸 모형: 같은 하늘빛 덩어리(길이 방향 z), 받침대 하나
  const body = (x: number, y: number, r = 0.1): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, 0.34, 8, 20).rotateX(Math.PI / 2).translate(x, y, 0.04);
  const legs = (x: number, y: number): THREE.BufferGeometry[] => [boxG(0.2, 0.025, 0.6, x, y - 0.115, 0.04), boxG(0.05, y - 0.13, 0.05, x, (y - 0.13) / 2 + 0.01, 0.25), boxG(0.05, y - 0.13, 0.05, x, (y - 0.13) / 2 + 0.01, -0.17)];
  st.put(paint(0x8fb8e6, body(CX[0]!, CY), body(CX[1]!, CY)), paint(0xc9d4de, ...legs(CX[0]!, CY), ...legs(CX[1]!, CY)));

  // ── 1 엑스선: 위 관 → 몸 모형 → 아래 받는 판 ──
  const x0 = CX[0]!;
  st.put(paint(0x5a6b7c, boxG(0.2, 0.1, 0.16, x0, 0.92, 0.04), boxG(0.05, 0.98, 0.05, x0 - 0.23, 0.49, -0.2), boxG(0.28, 0.05, 0.05, x0 - 0.12, 0.96, -0.2), boxG(0.05, 0.05, 0.26, x0, 0.96, -0.09)), paint(0x9068c8, new THREE.CylinderGeometry(0.035, 0.06, 0.05, 20).translate(x0, 0.85, 0.04)), paint(0x3a4652, boxG(0.4, 0.035, 0.4, x0, 0.05, 0.04)), paint(0xf0f3f6, boxG(0.37, 0.012, 0.37, x0, 0.07, 0.04)));

  // ── 2 컴퓨터 단층 촬영: 고리가 돈다(관과 받는 판이 마주 봄) ──
  const x1 = CX[1]!;
  st.put(paint(0xdfe6ec, new THREE.TorusGeometry(0.3, 0.05, 14, 56).translate(x1, CY, 0.04), boxG(0.34, 0.09, 0.16, x1, 0.055, 0.04)));
  const gan = new THREE.Group();
  gan.position.set(x1, CY, 0.04);
  g.add(gan);
  mesh(gan, M.vc, paint(0x9068c8, boxG(0.11, 0.06, 0.12, 0, 0.24, 0)), paint(0x3a4652, boxG(0.24, 0.03, 0.12, 0, -0.245, 0)), paint(0xf0f3f6, boxG(0.22, 0.012, 0.11, 0, -0.226, 0)));

  // ── 3 자기 공명 영상: 둥근 자석(축 = x) 안에 몸 모형, 안을 지나 밖으로 도는 힘 선 ──
  const x2 = CX[2]!;
  const magnet = new THREE.LatheGeometry([[0.135, -0.11], [0.235, -0.11], [0.235, 0.11], [0.135, 0.11], [0.135, -0.11]].map(([a, b]) => new THREE.Vector2(a!, b!)), 48).rotateZ(-Math.PI / 2).translate(x2, CY, 0.04);
  st.put(
    paint(0x8fb8e6, new THREE.CapsuleGeometry(0.09, 0.3, 8, 20).rotateZ(Math.PI / 2).translate(x2, CY, 0.04)),
    paint(0xe8edf1, magnet),
    paint(0xd05a4a, new THREE.TorusGeometry(0.19, 0.016, 8, 48).rotateY(Math.PI / 2).translate(x2 - 0.112, CY, 0.04)),
    paint(0x3a6fc0, new THREE.TorusGeometry(0.19, 0.016, 8, 48).rotateY(Math.PI / 2).translate(x2 + 0.112, CY, 0.04)),
    paint(0xc9d4de, boxG(0.3, 0.2, 0.22, x2, 0.12, 0.04))
  );
  const loop = (h: number, w: number, k: number): THREE.BufferGeometry => {
    const pts: Pt[] = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      return [x2 + Math.sin(a) * w, CY + k * (0.115 + (h * (1 - Math.cos(a))) / 2), 0.04];
    });
    return tubeG(pts, 0.005, 80);
  };
  // 힘 선은 흐르지 않는다(가만히 있는 선)
  st.put(paint(0x2f8fd0, loop(0.24, 0.2, 1), loop(0.36, 0.26, 1), loop(0.2, 0.2, -1)));

  // ── 4 초음파: 작은 손잡이에서 높은 소리가 내려가고, 속의 덩어리에 부딪혀 되돌아온다 ──
  const x3 = CX[3]!;
  st.put(
    paint(0xc9d4de, boxG(0.44, 0.03, 0.5, x3, 0.03, 0.04)),
    // 옆이 트인 몸 모형: 뒤판과 테만 남겨 속이 보인다
    paint(0x8fb8e6, boxG(0.44, 0.5, 0.02, x3, 0.3, -0.14), boxG(0.44, 0.02, 0.3, x3, 0.05, 0.01), boxG(0.02, 0.5, 0.3, x3 - 0.21, 0.3, 0.01), boxG(0.02, 0.5, 0.3, x3 + 0.21, 0.3, 0.01), boxG(0.44, 0.02, 0.3, x3, 0.55, 0.01)),
    paint(0xe89a7e, sphG(0.1, x3, 0.17, 0.0, 24)),
    paint(0x4a5661, new THREE.CylinderGeometry(0.035, 0.05, 0.16, 24).translate(x3, 0.68, 0.01), cylG(0.1, 0.03, 'y', x3, 0.585, 0.01, 28)),
    paint(0x35404c, tubeG([[x3, 0.75, 0.01], [x3 + 0.02, 0.88, -0.04], [x3 + 0.12, 0.92, -0.16], [x3 + 0.2, 0.6, -0.3], [x3 + 0.2, 0.03, -0.34]], 0.011, 40))
  );
  const arc = new THREE.TorusGeometry(0.1, 0.008, 8, 24, Math.PI * 0.6).rotateZ(-Math.PI * 0.8).translate(0, 0.1, 0);
  const waves = new Dots(g, arc, c.P.get('bd:wave', () => new THREE.MeshBasicMaterial({ color: SOUND, toneMapped: false })), 6);

  const xm = c.P.get('bd:xray', () => new THREE.MeshBasicMaterial({ color: XRAY, toneMapped: false }));
  const rayG = (): THREE.BufferGeometry => new THREE.CapsuleGeometry(0.0045, 0.05, 3, 6);
  const r1 = new Dots(g, rayG(), xm, NR);
  const r2 = new Dots(gan, rayG(), xm, NR);
  [T.labels.a, T.labels.b, T.labels.c, T.labels.d].forEach((t, i) => tg(t!, CX[i]!, 0.06, 0.52));
  photoStand(c, s, st.top, 'body-imaging-ct', { lx: 0, lz: -0.62, y: 1.24, width: 0.56 });

  // ── 체험 ──
  let sel = -1;
  const match = new Match([0, 1, 2, 3], () => lab.user(), (a, _b, ok) => {
    if (a < 0) return void lab.res?.set('info', UI.pickFirst);
    if (!ok) return void lab.res?.set('bad', D.bad[a]!);
    sel = -1;
    lab.res?.set('info', D.ok[a]! + (match.all() ? D.linked : ''));
  }, (a) => {
    sel = a;
    if (lab.easy) lab.res?.set('info', D.tips[a]!);
  }, () => lab.demoing);
  const pick = new Multi(D.whats, () => lab.user(), () => {});
  const check = (): void => {
    if (!match.all()) return void lab.res?.set('info', D.matchFirst);
    const q = pick.list;
    if (!q.length) return void lab.res?.set('info', D.noPick);
    for (const i of q) pick.mark(i, i >= 2 ? 'good' : 'bad');
    if (q.includes(0)) return void lab.res?.set('bad', D.noX);
    if (q.includes(1)) return void lab.res?.set('bad', D.noCt);
    if (q.length < 2) return void lab.res?.set('info', D.one);
    lab.demoing = false;
    lab.res?.set('ok', D.success);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', UNSEEN, 'size'],
    view: { pos: W(0.1, 1.35, 3.05), target: W(0, 0.42, 0) },
    bubbleY: st.top + 1.9,
    controls: (p) => {
      match.ui(p.body, D.what, D.whats, [2, 0, 3, 1], D.use, D.uses, [1, 3, 0, 2]);
      p.body.appendChild(el('div'));
      pick.ui(p.body, D.pickT, 'no', [1, 3, 0, 2]);
      addRow(p, btn(UI.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      sel = -1;
      match.clear();
      pick.clear();
    },
    demo: () => {
      [0, 1, 2, 3].forEach((i) => {
        lab.after(1 + i * 2.6, () => match.pick(i));
        lab.after(2.3 + i * 2.6, () => match.try(i, i));
      });
      lab.after(12.4, () => pick.set(2, true));
      lab.after(13.2, () => pick.set(3, true));
      lab.after(14.2, check);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (sel = -1)
  });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      CX.forEach((x, i) => {
        pads.set(i, x, 0.012, 0.04);
        pads.color(i, sel === i ? 0xf2c230 : match.done[i] && lab.on ? 0x6fc48a : 0xd5dee8);
      });
      pads.flush();
      gan.rotation.z -= d * 1.1;
      for (let i = 0; i < NR; i++) {
        const u = ((i % 7) - 3) / 3;
        const v = (((i * 3) % 7) - 3) / 3;
        const k = (t * 0.8 + Math.floor(i / 7) / 4 + (i % 7) * 0.05) % 1;
        const f = 0.2 + 0.8 * k;
        const stop1 = Math.abs(u) < 0.5 && i % 3 === 0 && k > 0.5;
        r1.set(i, x0 + u * 0.16 * f, 0.8 - k * 0.7, 0.04 + v * 0.14 * f, stop1 ? 0 : 1, u * 0.2, 0, -v * 0.17);
        r2.set(i, u * 0.1 * f, 0.19 - k * 0.39, v * 0.03, stop1 ? 0 : 1, u * 0.2);
      }
      r1.flush();
      r2.flush();
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.45 + i / 6) % 1;
        const down = k < 0.5;
        const y = down ? 0.55 - (k / 0.5) * 0.27 : 0.28 + ((k - 0.5) / 0.5) * 0.27;
        // 내려갈 때는 아래로 볼록, 돌아올 때는 위로 볼록하고 조금 작다
        waves.set(i, x3, y, 0.02, down ? 1 : 0.7, down ? 0 : Math.PI);
      }
      waves.flush();
    },
    dispose: () => lab.dispose()
  };
}
