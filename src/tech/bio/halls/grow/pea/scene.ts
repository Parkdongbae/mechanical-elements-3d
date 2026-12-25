// ★ 완두 교배 — 전용 장면 「완두 밭 실험대」. 밭 가운데 나무 실험대, 왼쪽 화분 = 씨를 맺을 완두, 오른쪽 화분 = 꽃가루를 줄 완두, 가운데 앞 = 세는 접시, 뒤 = 결과판.
// 붓이 오른쪽 꽃 → 왼쪽 꽃으로 꽃가루를 옮기고, 꽃이 진 왼쪽 포기에만 꼬투리가 맺힌다. 접시에는 센 씨가 한 알도 빠짐없이 놓인다(10 · 20 · 100 · 1,000알).

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, B_COLOR } from '../common';
import { PEA, STATIONS, fill } from '../data';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { type Pt, boxG, cylG, mergeGeos, paint, paintAll, rodG } from '../kit';
import { furrowG, peaFlowerG, peaG, podG, potG, seedG } from '../plants';
import { COUNTS, PAIR, REPEAT, type Seeds, ratio } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const L = STATIONS['grow-pea'].labels;
const TY = 0.8; // 실험대 윗면
const PX = 1.05;
const PZ = -0.12;
const POT = 0.2;
const DISH: Pt = [0, TY + 0.03, 0.32];
const DR = 0.42;
const ROUND = '#f0cf57';
const WRINK = '#b98436';

/** 꽃·꼬투리 자리(화분 기준) */
const SPOTS: [Pt, number][] = [
  [[0.09, 0.62, 0.11], 0.5],
  [[-0.12, 0.76, 0.09], -0.7],
  [[0.05, 0.9, 0.12], 0.3],
  [[-0.06, 0.48, 0.13], -0.2]
];

export interface PeaState {
  stage: number;
  easy: boolean;
  mother: number;
  father: number;
  seeds: Seeds | null;
  /** 3단계: 세는 수마다 여러 번의 결과 */
  hist: Seeds[][];
}

export interface PeaScene {
  group: THREE.Group;
  /** 교배 장면 시작 / 되돌림 */
  play(seeds: Seeds): void;
  /** 이미 센 씨를 접시에 그대로 놓는다 */
  put(seeds: Seeds): void;
  clear(): void;
  show(o: PeaState): void;
  update(dt: number, t: number): void;
}

/** 실험대·화분·완두(마당과 전용 장면이 함께 쓴다 — 칠한 기하) */
export function benchG(): THREE.BufferGeometry[] {
  const out = [
    paint(0xa9763f, boxG(3.1, 0.06, 1.3, 0, TY - 0.03, 0), boxG(2.9, 0.05, 0.08, 0, 0.3, -0.5), boxG(2.9, 0.05, 0.08, 0, 0.3, 0.5)),
    paint(0x7d552c, ...[-1.42, 1.42].flatMap((x) => [-0.54, 0.54].map((z) => boxG(0.09, TY - 0.06, 0.09, x, (TY - 0.06) / 2, z))))
  ];
  for (const [s, seed] of [[-1, 1], [1, 4]] as const) out.push(potG(0.19, POT).translate(s * PX, TY, PZ), peaG(0.98, seed).translate(s * PX, TY + POT, PZ));
  return out;
}
/** 꽃 넷(화분 하나) */
export function flowersG(): THREE.BufferGeometry {
  return paintAll(
    SPOTS.flatMap(([p, ry]) => {
      const f = peaFlowerG(1.05);
      f.rotateY(ry);
      f.translate(p[0], p[1], p[2]);
      return [f, paint(0x7fae4e, rodG([p[0] * 0.3, p[1] - 0.04, p[2] * 0.3], p, 0.005, 5))];
    })
  );
}
export const potAt = (side: number): Pt => [side * PX, TY + POT, PZ];

export function buildPeaScene(c: Ctx): PeaScene {
  // 이 장면은 어두운 모드에서도 한낮이라 방보다 밝은 꼭짓점 색 재질을 따로 쓴다
  const vc = c.P.get('gw:peaVc', () => Object.assign(c.M.vc.clone(), { color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 1 : 0.8) }));
  const M = { ...c.M, vc };
  const g = new THREE.Group();
  g.name = 'grow:peaScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const skyT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#8cc4e4');
    gr.addColorStop(0.42, '#cfe7ee');
    gr.addColorStop(0.52, '#f7f0da');
    gr.addColorStop(1, '#f7f0da');
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, toneMapped: false, fog: false })));
  // 밭: 흙 바닥, 줄지어 선 완두, 울타리, 먼 언덕(모두 한 덩어리)
  const far: THREE.BufferGeometry[] = [paint(0x8fae5e, new THREE.CircleGeometry(17.9, 48).rotateX(-Math.PI / 2))];
  for (let i = 0; i < 4; i++) {
    far.push(furrowG(9, 0.7, 1, 0.12).translate(0, 0.01, -2.6 - i * 1.05));
    for (let k = 0; k < 13; k++) far.push(peaG(0.95, (k % 4) + 1).translate(-4.2 + k * 0.7, 0.15, -2.6 - i * 1.05));
  }
  far.push(paint(0xc2a06a, ...Array.from({ length: 23 }, (_, i) => boxG(0.09, 0.9, 0.03, -7.7 + i * 0.7, 0.45, -7.4)), boxG(15.8, 0.07, 0.03, 0, 0.62, -7.43), boxG(15.8, 0.07, 0.03, 0, 0.28, -7.43)));
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + 0.25 + (i / 6) * (Math.PI - 0.5);
    const h = new THREE.SphereGeometry(2.8 + (i % 3) * 0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    h.scale(1.4, 0.36 + (i % 2) * 0.1, 0.8);
    h.translate(Math.cos(a) * 14, -0.05, Math.sin(a) * 13.5);
    far.push(paint(i % 2 ? 0x7fa05c : 0x94b069, h));
  }
  const farM = new THREE.Mesh(paintAll(far), M.vc);
  farM.receiveShadow = true;
  g.add(farM);
  const bench = new THREE.Mesh(paintAll([...benchG(), paint(0x4f8a94, cylG(0.05, 0.11, 'y', 0.66, TY + 0.055, 0.42, 20, 0.042)), paint(0xf4efe2, cylG(DR + 0.05, 0.02, 'y', DISH[0], TY + 0.01, DISH[2], 48), new THREE.TorusGeometry(DR + 0.05, 0.016, 8, 56).rotateX(Math.PI / 2).translate(DISH[0], TY + 0.03, DISH[2]))]), M.vc);
  bench.castShadow = bench.receiveShadow = true;
  g.add(bench);

  // 꽃(어미·아비), 꼬투리(어미만), 붓
  const fl = flowersG();
  const flowers = [-1, 1].map((s) => {
    const m = new THREE.Mesh(fl, M.vc);
    m.position.set(...potAt(s));
    g.add(m);
    return m;
  });
  const pods = SPOTS.map(([p, ry], i) => {
    const m = new THREE.Mesh(podG(0.21 + (i % 2) * 0.03,i === 0 || i === 3), M.vc);
    const b = potAt(-1);
    m.position.set(b[0] + p[0], b[1] + p[1], b[2] + p[2]);
    m.rotation.y = ry;
    g.add(m);
    return m;
  });
  const brush = new THREE.Mesh(paintAll([paint(0x8a5c36, rodG([0, 0, 0], [0.1, 0.3, 0.16], 0.01, 8)), paint(0xf2ead6, new THREE.SphereGeometry(0.026, 12, 9)), paint(0x9a9a9a, rodG([0.008, 0.024, 0.013], [0.022, 0.066, 0.035], 0.013, 8))]), M.vc);
  g.add(brush);
  const pollen = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 9), M.pollen);
  brush.add(pollen);
  // 부모의 씨 본보기(화분 앞 작은 받침)
  const seedGeo = [seedG(false), seedG(true)];
  const seedMat = [c.P.get('gw:seedR', () => new THREE.MeshStandardMaterial({ color: ROUND, roughness: 0.4 })), c.P.get('gw:seedW', () => new THREE.MeshStandardMaterial({ color: WRINK, roughness: 0.65 }))];
  const sample = [-1, 1].map((s) => {
    const m = new THREE.Mesh(seedGeo[0]!, seedMat[0]!);
    m.position.set(s * PX, TY + 0.085, 0.36);
    m.scale.setScalar(0.065);
    g.add(m);
    return m;
  });
  g.add(new THREE.Mesh(mergeGeos([-1, 1].map((s) => cylG(0.1, 0.022, 'y', s * PX, TY + 0.011, 0.36, 28))), M.woodDark));

  // 센 씨(둥근 것·주름진 것 하나씩 InstancedMesh)
  const MAXN = 1000;
  const grain = seedGeo.map((q, i) => {
    const m = new THREE.InstancedMesh(q, seedMat[i]!, MAXN);
    m.frustumCulled = false;
    m.count = 0;
    g.add(m);
    return m;
  });
  const O = new THREE.Object3D();
  let laid = -1;
  const lay = (s: Seeds | null, k: number): void => {
    const n = s ? s.wrinkled.length : 0;
    const shown = Math.round(n * k);
    if (shown === laid && n) return;
    laid = shown;
    const cnt = [0, 0];
    const r = n <= 10 ? 0.055 : n <= 20 ? 0.048 : n <= 100 ? 0.031 : 0.0108;
    for (let i = 0; i < shown; i++) {
      const w = s!.wrinkled[i] ? 1 : 0;
      const a = i * 2.39996;
      const q = Math.sqrt((i + 0.5) / n) * (DR - r);
      O.position.set(DISH[0] + Math.cos(a) * q, DISH[1] - 0.01 + r * (w ? 0.82 : 0.95), DISH[2] + Math.sin(a) * q);
      O.rotation.set(0, i * 1.7, 0);
      O.scale.setScalar(r);
      O.updateMatrix();
      grain[w]!.setMatrixAt(cnt[w]!++, O.matrix);
    }
    grain.forEach((m, i) => {
      m.count = cnt[i]!;
      m.visible = cnt[i]! > 0;
      m.instanceMatrix.needsUpdate = true;
    });
  };

  const bag = new TagBag(0.075);
  bag.add(L.mother!, [-PX, TY + 0.05, 0.66], { color: B_COLOR });
  bag.add(L.father!, [PX, TY + 0.05, 0.66], { color: B_COLOR });
  bag.add(L.dish!, [0, TY - 0.11, 0.67], { color: B_COLOR });
  bag.flush(g, 'grow:peaTags');

  const hemi = new THREE.HemisphereLight(0xffffff, 0xb0a078, c.bright ? 1.8 : 1.35);
  const key = new THREE.DirectionalLight(0xfff0d0, 2.1);
  key.position.set(-3.5, 6, 4.5);
  key.target.position.set(0, 0.9, 0);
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

  // ── 결과판 ──
  let st: PeaState | null = null;
  const board = new Board(1200, 640, 2.7, 1.44, (q, w, h) => {
    q.fillStyle = '#21301f';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    if (!st) return;
    const txt = (t: string, x: number, y: number, size: number, col = '#ffffff', al: CanvasTextAlign = 'left', wt = 800): void => {
      q.font = `${wt} ${size}px ${FONT}`;
      q.fillStyle = col;
      q.textAlign = al;
      q.fillText(t, x, y);
    };
    q.textBaseline = 'middle';
    /** 요소 구슬: 큰 구슬 = 둥근 요소, 작은 구슬 = 주름진 요소 */
    const bead = (x: number, y: number, one: number, k = 1): void => {
      q.fillStyle = one ? ROUND : WRINK;
      q.beginPath();
      q.arc(x, y, (one ? 19 : 11) * k, 0, 7);
      q.fill();
      q.strokeStyle = 'rgba(255,255,255,.75)';
      q.lineWidth = 2.5;
      q.stroke();
    };
    if (st.stage === 2) {
      // 세는 수마다 주름진 씨의 몫을 점으로
      txt(PEA.boardN, 46, 58, 46, '#ffffff', 'left', 900);
      const x0 = 250;
      const x1 = w - 50;
      const X = (v: number): number => x0 + (clamp01(v / 0.6) * (x1 - x0));
      txt(PEA.axis, 46, 132, 30, '#cfe0c4');
      txt(PEA.quarter, X(0.25), 132, 30, '#8fe0a6', 'center');
      q.strokeStyle = '#6fd08c';
      q.lineWidth = 5;
      q.setLineDash([14, 10]);
      q.beginPath();
      q.moveTo(X(0.25), 160);
      q.lineTo(X(0.25), 590);
      q.stroke();
      q.setLineDash([]);
      COUNTS.forEach((_, i) => {
        const y = 220 + i * 145;
        q.fillStyle = 'rgba(255,255,255,.07)';
        roundRect(q, x0, y - 50, x1 - x0, 100, 14);
        q.fill();
        txt(PEA.counts[i]!, 46, y, 42, '#ffffff', 'left', 900);
        const vs = st!.hist[i]!.map((s) => s.wrinkle / s.wrinkled.length);
        if (!vs.length) return;
        // 점이 퍼진 폭(가장 작은 값 ~ 가장 큰 값)
        const lo = X(Math.min(...vs)) - 14;
        q.fillStyle = 'rgba(255,208,120,.3)';
        roundRect(q, lo, y - 46, X(Math.max(...vs)) + 14 - lo, 92, 12);
        q.fill();
        vs.forEach((v, k) => {
          q.fillStyle = WRINK;
          q.beginPath();
          q.arc(X(v), y + ((k % REPEAT) - 2) * 16 + (k < REPEAT ? 0 : 5), 11, 0, 7);
          q.fill();
          q.strokeStyle = '#ffe9b8';
          q.lineWidth = 3;
          q.stroke();
        });
      });
      return;
    }
    txt(PEA.board, 46, 58, 48, '#ffffff', 'left', 900);
    // 부모
    const px = [300, 900];
    [st.mother, st.father].forEach((k, i) => {
      txt(i ? PEA.father : PEA.mother, px[i]!, 136, 32, '#cfe0c4', 'center');
      txt(PEA.kinds[k]!, px[i]!, 184, 40, '#ffffff', 'center', 900);
      if (st!.easy) PAIR[k]!.forEach((b, j) => bead(px[i]! - 26 + j * 52, 240, b));
    });
    txt('×', w / 2, 184, 60, '#ffffff', 'center', 900);
    if (st.easy) txt(PEA.pairHint, w / 2, 296, 27, '#cfe0c4', 'center');
    const s = st.seeds;
    if (!s) {
      txt(PEA.boardWait, w / 2, 450, 38, '#cfe0c4', 'center');
      return;
    }
    const n = s.wrinkled.length;
    const hybrid = st.mother === 2 && st.father === 2;
    if (hybrid) txt(PEA.exact, w - 46, 592, 30, '#8fe0a6', 'right');
    [s.round, s.wrinkle].forEach((v, i) => {
      const y = 382 + i * 104;
      txt(i ? PEA.wrinkle : PEA.round, 46, y, 36, '#ffffff', 'left', 900);
      q.fillStyle = 'rgba(255,255,255,.1)';
      roundRect(q, 246, y - 34, 660, 68, 12);
      q.fill();
      q.fillStyle = i ? WRINK : ROUND;
      if (v) q.fillRect(246, y - 34, (660 * v) / n, 68);
      // 앞 세대 둥근 씨끼리일 때만: 꼭 3 : 1 이면 막대가 닿을 자리
      if (hybrid) {
        const mx = 246 + 660 * (i ? 0.25 : 0.75);
        q.strokeStyle = '#8fe0a6';
        q.lineWidth = 5;
        q.setLineDash([10, 7]);
        q.beginPath();
        q.moveTo(mx, y - 42);
        q.lineTo(mx, y + 42);
        q.stroke();
        q.setLineDash([]);
      }
      txt(fill(PEA.num, { 수: v.toLocaleString('ko-KR') }), 926, y, 40, '#ffffff', 'left', 900);
      // 그 씨들이 가질 수 있는 요소 쌍(나온 것만)
      if (st!.easy) {
        const kinds = new Set(s.pairs.filter((_, k) => s.wrinkled[k] === !!i).map(([a, b]) => a + b));
        [...kinds].sort().reverse().forEach((k, j) => {
          const x = 1080 + j * 66;
          bead(x, y, k > 0 ? 1 : 0, 0.62);
          bead(x + 24, y, k > 1 ? 1 : 0, 0.62);
        });
      }
    });
    if (s.wrinkle && s.round) txt(`${PEA.round} : ${PEA.wrinkle} = ${fill(PEA.ratio, { 수: ratio(s) })}`, hybrid ? 46 : w / 2, 592, 38, '#ffffff', hybrid ? 'left' : 'center', 900);
  });
  board.mesh.position.set(0, 2.72, -1.15);
  g.add(board.mesh);
  g.add(new THREE.Mesh(paintAll([paint(0x7d552c, boxG(2.8, 1.54, 0.05, 0, 2.72, -1.19), boxG(0.08, 2.0, 0.07, -1.25, 1.0, -1.2), boxG(0.08, 2.0, 0.07, 1.25, 1.0, -1.2))]), M.vc));

  // ── 움직임 ──
  let run = -1; // 교배 장면의 때(초), −1 = 쉼
  let cur: Seeds | null = null;
  let key0 = '';
  const from = potAt(1);
  const to = potAt(-1);
  const A = new THREE.Vector3(from[0] + SPOTS[0]![0][0], from[1] + SPOTS[0]![0][1] + 0.02, from[2] + SPOTS[0]![0][2] + 0.05);
  const B = new THREE.Vector3(to[0] + SPOTS[0]![0][0], to[1] + SPOTS[0]![0][1] + 0.02, to[2] + SPOTS[0]![0][2] + 0.05);
  const REST = new THREE.Vector3(0.645, TY + 0.075, 0.405);
  const goal = new THREE.Vector3();
  const pk = [0, 0, 0, 0];
  return {
    group: g,
    play(s) {
      cur = s;
      run = 0;
      laid = -1;
    },
    put(s) {
      cur = s;
      run = -1;
      laid = -1;
    },
    clear() {
      cur = null;
      run = -1;
      laid = -1;
      lay(null, 0);
    },
    show(o) {
      const k = JSON.stringify([o.stage, o.easy, o.mother, o.father, o.seeds && [o.seeds.round, o.seeds.wrinkle], o.hist.map((a) => a.map((s) => s.wrinkle))]);
      sample.forEach((m, i) => {
        const w = (i ? o.father : o.mother) === 1 ? 1 : 0;
        m.geometry = seedGeo[w]!;
        m.material = seedMat[w]!;
      });
      if (k === key0) return;
      key0 = k;
      st = o;
      board.redraw();
    },
    update(dt, t) {
      if (run >= 0) run += dt;
      // 0~0.8 아비 꽃에서 묻히기 → 1.7 어미 꽃에 바르기 → 2.4 꼬투리 → 2.6~4.2 접시에 세기
      const q = run;
      goal.copy(q < 0 || q > 2.1 ? REST : q < 0.8 ? A : B);
      if (q >= 0.8 && q < 1.5) goal.y += 0.12 * Math.sin(((q - 0.8) / 0.7) * Math.PI);
      brush.position.lerp(goal, 1 - Math.exp(-9 * dt));
      if (q > 0.3 && q < 0.8) brush.position.x += Math.sin(q * 40) * 0.003;
      if (q > 1.5 && q < 2.1) brush.position.x += Math.sin(q * 40) * 0.003;
      pollen.visible = q > 0.45 && q < 2.1;
      const pod = q < 0 ? 0 : clamp01((q - 2.0) / 0.7);
      flowers[0]!.scale.setScalar(1);
      flowers[0]!.visible = pod < 0.5;
      pods.forEach((m, i) => {
        pk[i] = ease(pk[i]!, pod > 0.1 + i * 0.12 ? 1 : 0, dt, 7);
        m.visible = pk[i]! > 0.03;
        m.scale.setScalar(Math.max(1e-3, pk[i]!));
        m.rotation.z = Math.sin(t * 1.3 + i) * 0.04;
      });
      if (cur) lay(cur, q < 0 ? 1 : clamp01((q - 2.6) / 1.6));
    }
  };
}
