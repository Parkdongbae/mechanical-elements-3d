// ★ 혈액형과 수혈 — 전용 장면. 가운데 = 크게 본 창(살구빛 피톨 방울 14개), 왼쪽 = 주는 피톨, 오른쪽 = 받는 사람, 뒤 = 표.
// 표지 둘은 색과 꼴이 모두 다르다: 파랑 둥근 돌기 / 노랑 네모. 엉김 물질은 짝과 같은 색의 두 갈래 막대이고, 두 갈래가 이웃한 두 방울의 표지를 붙잡아 잇는다.
// 창 안의 것은 모두 InstancedMesh 라 그리기 호출이 몇 개뿐이다. 실제 피·상처·주삿바늘은 그리지 않는다.

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, ease, smooth, txt, B_COLOR, CELL } from '../common';
import { BLOOD, STATIONS, TYPES, fill } from '../data';
import { css, roundRect } from '../../../../../musk/kit/text';
import { type Pt, Dots, boxG, cylG, latheG, mesh, paint, paintAll, sphG } from '../kit';
import { hasAnti, hasMark } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const L = STATIONS['body-blood'].labels;
const TY = 0.8;
/** 창 가운데 높이·앞뒤, 반 너비·반 높이 */
const WY = 1.46;
const WZ = 0.16;
const HW = 0.98;
const HH = 0.52;
export const MARK_COL = [0x2f6fd0, 0xf2b01e];
const CR = 0.085;
const LINK = 0.27;
const NC = 14;

export interface BloodView {
  stage: number;
  /** 창 속 피톨의 표지·핏속 엉김 물질(0·1) */
  marks: boolean[];
  antis: boolean[];
  /** 만나서 엉기는 번호(엉기지 않으면 빈 것) */
  link: number[];
  give: number;
  take: number;
  /** 표에서 보일 줄 */
  rows: boolean[];
}

export interface BloodScene {
  group: THREE.Group;
  show(v: BloodView): void;
  /** 섞기를 처음부터 보여 준다 / 섞지 않은 처음 꼴로 */
  mix(on: boolean): void;
  update(dt: number, t: number): void;
}

/** 작업대(마당과 전용 장면이 함께 쓴다) */
export function benchG(): THREE.BufferGeometry[] {
  const tube = (x: number, col: number): THREE.BufferGeometry[] => [paint(col, latheG([[0, 0], [0.026, 0.012], [0.032, 0.04], [0.032, 0.17], [0, 0.17]], x, TY + 0.05, 0.3, 18)), paint(0xe4eaef, cylG(0.038, 0.035, 'y', x, TY + 0.255, 0.3, 18)), paint(0xdfeaf4, cylG(0.033, 0.03, 'y', x, TY + 0.225, 0.3, 18))];
  return [
    paint(0xf2f5f7, boxG(3.5, 0.06, 1.2, 0, TY - 0.03, 0)),
    paint(0xd9b98a, boxG(3.4, 0.05, 1.1, 0, TY - 0.09, 0), ...[-1.5, 1.5].map((x) => boxG(0.12, TY - 0.11, 0.9, x, (TY - 0.11) / 2, 0)), boxG(2.9, 0.06, 0.06, 0, 0.3, -0.3)),
    // 방울 든 시험관 꽂이
    paint(0x8fa6bd, boxG(0.44, 0.04, 0.16, -1.36, TY + 0.02, 0.3), boxG(0.44, 0.02, 0.16, -1.36, TY + 0.15, 0.3), boxG(0.02, 0.16, 0.16, -1.57, TY + 0.08, 0.3), boxG(0.02, 0.16, 0.16, -1.15, TY + 0.08, 0.3)),
    ...tube(-1.49, CELL),
    ...tube(-1.36, CELL),
    ...tube(-1.23, CELL)
  ];
}

/** 크게 본 창의 틀(둥근 네모) */
function windowG(y: number, z: number): THREE.BufferGeometry[] {
  const rr = (w: number, h: number, r: number): THREE.Shape => {
    const q = new THREE.Shape();
    q.moveTo(-w + r, -h);
    q.lineTo(w - r, -h);
    q.quadraticCurveTo(w, -h, w, -h + r);
    q.lineTo(w, h - r);
    q.quadraticCurveTo(w, h, w - r, h);
    q.lineTo(-w + r, h);
    q.quadraticCurveTo(-w, h, -w, h - r);
    q.lineTo(-w, -h + r);
    q.quadraticCurveTo(-w, -h, -w + r, -h);
    return q;
  };
  const ring = rr(HW + 0.05, HH + 0.05, 0.2);
  ring.holes.push(rr(HW, HH, 0.16));
  return [
    paint(0x4a6f9c, new THREE.ExtrudeGeometry(ring, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }).translate(0, y, z - 0.08)),
    paint(0xfdf3df, new THREE.ShapeGeometry(rr(HW + 0.01, HH + 0.01, 0.16), 10).translate(0, y, z - 0.07)),
    paint(0x4a6f9c, cylG(0.03, y - HH - TY, 'y', -0.5, (y - HH + TY) / 2, z - 0.05, 16), cylG(0.03, y - HH - TY, 'y', 0.5, (y - HH + TY) / 2, z - 0.05, 16), boxG(1.3, 0.03, 0.3, 0, TY + 0.015, z - 0.05))
  ];
}

/** 받는 사람(단순한 꼴) */
const personG = (x: number): THREE.BufferGeometry[] => [
  paint(0x6fa3dc, new THREE.CapsuleGeometry(0.13, 0.12, 8, 24).scale(1, 1, 0.75).translate(x, TY + 0.19, 0.2)),
  paint(0xe0b48c, sphG(0.085, x, TY + 0.46, 0.2, 24)),
  paint(0x4a3a2e, new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(x, TY + 0.468, 0.19)),
  paint(0x8fa6bd, cylG(0.2, 0.03, 'y', x, TY + 0.015, 0.2, 32))
];

/** 마당에 세워 두는 정적 모형(창 속 방울은 그대로 멈춘 꼴) */
export function yardG(): THREE.BufferGeometry[] {
  const cells: THREE.BufferGeometry[] = [];
  const a: THREE.BufferGeometry[] = [];
  const b: THREE.BufferGeometry[] = [];
  for (let i = 0; i < NC; i++) {
    const [x, y] = FREE[i]!;
    cells.push(new THREE.SphereGeometry(CR, 18, 12).scale(1, 1, 0.55).translate(x, WY + y, WZ));
    for (let k = 0; k < 6; k++) {
      const q = (k / 6) * Math.PI * 2 + i;
      const px = x + Math.cos(q) * (CR + 0.008);
      const py = WY + y + Math.sin(q) * (CR + 0.008);
      if (i % 2) a.push(sphG(0.018, px, py, WZ, 8));
      else b.push(boxG(0.03, 0.03, 0.03, px, py, WZ));
    }
  }
  return [...benchG(), ...windowG(WY, WZ), ...personG(1.36), paint(CELL, ...cells), paint(MARK_COL[0]!, ...a), paint(MARK_COL[1]!, ...b)];
}

/** 흩어진 자리(5×3 에서 가운데를 뺀 14) */
const FREE: [number, number][] = Array.from({ length: 15 }, (_, i): [number, number] => [((i % 5) - 2) * 0.385, (Math.floor(i / 5) - 1) * 0.262]).filter((_, i) => i !== 7);
/** 엉긴 자리: 육각 무리 둘 */
const CLUMP: [number, number][] = [-0.46, 0.46].flatMap((cx) => [[cx, 0] as [number, number], ...Array.from({ length: 6 }, (_, k): [number, number] => [cx + Math.cos((k / 6) * Math.PI * 2) * LINK, Math.sin((k / 6) * Math.PI * 2) * LINK])]);
/** 엉긴 자리에 가까운 방울끼리 짝지어 움직임을 줄인다 */
const TO: number[] = (() => {
  const left = CLUMP.map((_, i) => i);
  return FREE.map((p) => {
    let b = 0;
    left.forEach((q, i) => {
      const d = (k: number): number => Math.hypot(CLUMP[k]![0] - p[0], CLUMP[k]![1] - p[1]);
      if (d(q) < d(left[b]!)) b = i;
    });
    return left.splice(b, 1)[0]!;
  });
})();

export function buildBloodScene(c: Ctx): BloodScene {
  const vc = c.P.get('bd:bloodVc', () => Object.assign(c.M.vc.clone(), { color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 1 : 0.8) }));
  const g = new THREE.Group();
  g.name = 'body:bloodScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const sky = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    for (const [k, col] of [[0, '#a9cdf0'], [0.45, '#d6e8f8'], [0.52, '#eef4f9'], [1, '#eef4f9']] as const) gr.addColorStop(k, col);
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, toneMapped: false, fog: false })));
  const far = new THREE.Mesh(paintAll([paint(0xcfdce8, new THREE.CircleGeometry(17.9, 48).rotateX(-Math.PI / 2)), paint(0xe9f0f7, boxG(16, 5.4, 0.08, 0, 2.7, -4.25)), paint(0x9fc0e4, boxG(16, 0.9, 0.1, 0, 0.45, -4.2)), paint(0x7fa8d8, boxG(16, 0.06, 0.14, 0, 0.93, -4.17))]), vc);
  far.receiveShadow = true;
  g.add(far);
  const bench = new THREE.Mesh(paintAll([...benchG(), ...windowG(WY, WZ)]), vc);
  bench.castShadow = bench.receiveShadow = true;
  g.add(bench);
  const person = mesh(g, vc, ...personG(1.36));
  person.castShadow = true;

  // ── 이름판 둘과 화살표 ──
  let st: BloodView = { stage: 0, marks: [false, false], antis: [false, false], link: [], give: 0, take: 0, rows: [true, true, true, true] };
  const plate = (x: number, title: string, type: () => number, hex: number): Board => {
    const b = new Board(420, 210, 0.62, 0.31, (q, w, h) => {
      q.fillStyle = css(hex);
      roundRect(q, 0, 0, w, h, 26);
      q.fill();
      txt(q, title, w / 2, 56, 46, '#ffffff', 'center', 800, w - 30);
      txt(q, fill(BLOOD.type, { 형: TYPES[type()]! }), w / 2, 142, 82, '#ffffff', 'center', 900);
    });
    (b.mesh.material as THREE.MeshBasicMaterial).transparent = true;
    b.mesh.position.set(x, 1.62, 0.2);
    g.add(b.mesh);
    return b;
  };
  const signG = plate(-1.36, L.give!, () => st.give, 0xb8543c);
  const signT = plate(1.36, L.take!, () => st.take, 0x3a6fb0);
  const arrows = mesh(g, vc, paint(0x35404c, cylG(0.016, 0.14, 'x', -1.14, 1.22, 0.24, 12), new THREE.ConeGeometry(0.045, 0.09, 18).rotateZ(-Math.PI / 2).translate(-1.05, 1.22, 0.24), cylG(0.016, 0.14, 'x', 1.14, 1.22, 0.24, 12), new THREE.ConeGeometry(0.045, 0.09, 18).rotateZ(Math.PI / 2).translate(1.05, 1.22, 0.24)));

  // ── 창 속 ──
  const cm = new THREE.MeshStandardMaterial({ color: new THREE.Color(CELL).multiplyScalar(c.bright ? 1 : 0.85), roughness: 0.5 });
  const cells = new Dots(g, new THREE.SphereGeometry(CR, 26, 18).scale(1, 1, 0.55), cm, NC);
  const flat = MARK_COL.map((col) => new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
  const marks = [new Dots(g, sphG(0.019, 0, 0, 0, 12), flat[0]!, NC * 6), new Dots(g, boxG(0.032, 0.032, 0.032), flat[1]!, NC * 6)];
  // 엉김 물질: 두 갈래(±x)와 자루(−y)
  const yG = (): THREE.BufferGeometry =>
    paintAll([
      paint(
        0xffffff,
        boxG(0.014, 0.05, 0.014, 0, -0.04, 0),
        boxG(0.014, 0.05, 0.014).rotateZ(-0.75).translate(0.016, 0.0, 0),
        boxG(0.014, 0.05, 0.014).rotateZ(0.75).translate(-0.016, 0.0, 0)
      )
    ]);
  const NY = 12;
  const antis = MARK_COL.map((_, k) => new Dots(g, yG(), flat[k]!, NY));

  const bag = new TagBag(0.07);
  bag.add(L.mix!, [0, TY - 0.08, 0.62], { color: B_COLOR });
  bag.flush(g, 'body:bloodTags');

  const hemi = new THREE.HemisphereLight(0xffffff, 0xaebccb, c.bright ? 1.8 : 1.35);
  const key = new THREE.DirectionalLight(0xfff8ee, 2.0);
  key.position.set(-3.2, 6, 5);
  key.target.position.set(0, 1, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -2.8;
    k.right = k.top = 2.8;
    k.near = 1;
    k.far = 16;
  }
  g.add(hemi, key, key.target);

  // ── 표 ──
  /** 표지·엉김 물질 그림(표에서 뜻을 밝히는 범례도 된다) */
  const icon = (q: CanvasRenderingContext2D, k: number, anti: boolean, x: number, y: number): void => {
    q.fillStyle = q.strokeStyle = css(MARK_COL[k]!);
    if (anti) {
      q.lineWidth = 9;
      q.beginPath();
      q.moveTo(x, y + 24);
      q.lineTo(x, y);
      q.lineTo(x - 18, y - 20);
      q.moveTo(x, y);
      q.lineTo(x + 18, y - 20);
      q.stroke();
    } else if (k) q.fillRect(x - 16, y - 16, 32, 32);
    else {
      q.beginPath();
      q.arc(x, y, 18, 0, 7);
      q.fill();
    }
  };
  const board = new Board(1500, 600, 2.9, 1.16, (q, w, h) => {
    q.fillStyle = '#17324f';
    q.fillRect(0, 0, w, h);
    const cx = [40, 320, 860];
    q.fillStyle = '#254a72';
    q.fillRect(0, 0, w, 82);
    BLOOD.cols.forEach((t, i) => txt(q, t, cx[i]!, 43, 40, '#ffffff', 'left', 900));
    for (let i = 0; i < 4; i++) {
      const y = 82 + 52 + i * 104;
      if (i % 2) {
        q.fillStyle = 'rgba(255,255,255,.06)';
        q.fillRect(0, y - 52, w, 104);
      }
      txt(q, fill(BLOOD.type, { 형: TYPES[i]! }), cx[0]!, y, 56, '#ffffff', 'left', 900);
      if (!st.rows[i]) {
        txt(q, '?', cx[1]! + 20, y, 56, '#8fb0d2', 'left', 900);
        txt(q, '?', cx[2]! + 20, y, 56, '#8fb0d2', 'left', 900);
        continue;
      }
      for (const anti of [false, true]) {
        const has = [0, 1].filter((k) => (anti ? hasAnti(i, k) : hasMark(i, k)));
        const x0 = cx[anti ? 2 : 1]!;
        if (!has.length) txt(q, BLOOD.none, x0, y, 44, '#b9cde2', 'left', 800);
        has.forEach((k, j) => {
          const x = x0 + 24 + j * 250;
          icon(q, k, anti, x, y);
          txt(q, fill(anti ? BLOOD.anti : BLOOD.mark, { 표지: TYPES[k]! }), x + 40, y, 44, '#ffffff', 'left', 800);
        });
      }
    }
    txt(q, st.rows.some(Boolean) ? BLOOD.boardRule : BLOOD.hidden, w / 2, h - 50, 40, '#ffd98a', 'center', 800);
  });
  board.mesh.position.set(0, 2.72, -0.5);
  g.add(board.mesh);
  g.add(new THREE.Mesh(paintAll([paint(0x4a6f9c, boxG(2.98, 1.24, 0.04, 0, 2.72, -0.53), boxG(0.06, 1.4, 0.05, -1.2, 1.4, -0.54), boxG(0.06, 1.4, 0.05, 1.2, 1.4, -0.54))]), vc));

  // ── 움직임 ──
  /** 섞은 정도(−1 = 아직 섞지 않음: 받는 쪽·주는 쪽이 나뉘어 있다) */
  let mixing = false;
  let m = 1;
  let join = 0;
  const on = [[0, 0], [0, 0]]; // [표지, 엉김 물질][번호] 보이는 정도
  const pos: Pt[] = FREE.map(([x, y]) => [x, y, 0]);
  let key0 = '';
  board.redraw();
  signG.redraw();
  signT.redraw();

  return {
    group: g,
    show(v) {
      const k = JSON.stringify(v);
      if (k === key0) return;
      key0 = k;
      st = v;
      board.redraw();
      signG.redraw();
      signT.redraw();
      const two = v.stage > 0;
      person.visible = arrows.visible = signT.mesh.visible = two;
    },
    mix(o) {
      mixing = o;
      m = 0;
      join = 0;
    },
    update(dt, t) {
      const split = st.stage > 0;
      m = mixing ? Math.min(1, m + dt / 1.1) : split ? 0 : 1;
      const linkOn = mixing && m >= 1 && st.link.length > 0;
      join = ease(join, linkOn ? 1 : 0, dt, 3);
      const J = smooth(0, 1, join);
      const F = smooth(0, 1, m);
      for (let k = 0; k < 2; k++) {
        on[0]![k] = ease(on[0]![k]!, st.marks[k] ? 1 : 0, dt, 9);
        on[1]![k] = ease(on[1]![k]!, st.antis[k] ? 1 : 0, dt, 9);
      }
      for (let i = 0; i < NC; i++) {
        const [fx, fy] = FREE[i]!;
        const [cx, cy] = CLUMP[TO[i]!]!;
        // 섞기 전에는 창 왼쪽 반에 모여 있다
        const sx = split ? -0.48 + fx * 0.46 : fx;
        const x0 = sx + (fx - sx) * F;
        const s0 = split ? 0.62 + 0.38 * F : 1;
        const w = 1 - J;
        const x = (x0 + Math.sin(t * 0.7 + i * 1.9) * 0.014) * w + cx * J;
        const y = (fy + Math.cos(t * 0.6 + i * 2.3) * 0.014) * w + cy * J;
        // 엉기면 돌기가 이웃을 보게 바로 선다
        const a = (i * 0.9 + t * 0.12 * (i % 2 ? 1 : -1)) % (Math.PI * 2);
        const rot = (((a + Math.PI) % (Math.PI * 2)) - Math.PI) * w;
        pos[i] = [x, y, rot];
        cells.set(i, x, WY + y, WZ, s0, rot);
        for (let k = 0; k < 2; k++)
          for (let q = 0; q < 6; q++) {
            // 두 표지가 다 있으면 옆으로 비켜 붙고, 마주 보는 돌기끼리 같은 줄에 온다
            const off = (k ? -1 : 1) * (q < 3 ? 1 : -1) * 0.24 * Math.min(on[0]![0]!, on[0]![1]!);
            const b = rot + (q / 6) * Math.PI * 2 + off;
            const r = (CR + 0.01) * s0;
            marks[k]!.set(i * 6 + q, x + Math.cos(b) * r, WY + y + Math.sin(b) * r, WZ + 0.004, on[0]![k]! * s0, b);
          }
      }
      cells.flush();
      marks.forEach((q) => q.flush());
      const both = Math.min(on[0]![0]!, on[0]![1]!);
      for (let k = 0; k < 2; k++) {
        const used = st.link.includes(k) ? J : 0;
        for (let i = 0; i < NY; i++) {
          // 흩어진 자리: 창 위·아래 가장자리에 번갈아
          const row = i % 2 ? 1 : -1;
          const fx = -0.82 + (Math.floor(i / 2) * 2 + k + 0.5) * 0.149;
          const sx = split ? 0.55 + fx * 0.36 : fx;
          const x0 = sx + (fx - sx) * F + Math.sin(t * 0.9 + i * 2.1 + k) * 0.012;
          const y0 = row * 0.43 + Math.cos(t * 0.8 + i * 1.7) * 0.008;
          // 잇는 자리: 무리 가운데 방울과 둘레 방울 사이
          const ci = Math.floor(i / 6);
          const q = i % 6;
          const a = (q / 6) * Math.PI * 2;
          const lat = (k ? -1 : 1) * (q < 3 ? 1 : -1) * 0.021 * both;
          const lx = (ci ? 0.46 : -0.46) + Math.cos(a) * (LINK / 2) - Math.sin(a) * lat;
          const ly = Math.sin(a) * (LINK / 2) + Math.cos(a) * lat;
          antis[k]!.set(i, x0 + (lx - x0) * used, WY + y0 + (ly - y0) * used, WZ + 0.03, on[1]![k]! * (1 - 0.12 * used), a * used);
        }
        antis[k]!.flush();
      }
    }
  };
}
