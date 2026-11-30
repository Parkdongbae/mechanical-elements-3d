// 405 쌍곡선 그리는 장치 — 자의 한 끝을 위 초점 F₁ 의 핀에 걸어 돌리고, 실 한 끝은 아래 초점 F₂ 의 핀에 고리로 걸고 다른 끝은 자 끝에 맨다.
// 연필을 실의 굽은 곳에 대고 자 가장자리에 붙여 자를 돌리면 실 길이가 일정해 두 초점까지 거리의 차가 늘 0.96 → 쌍곡선 한 가지가 그어진다.
// 왼쪽 반을 그린 뒤 자를 들어 길이 방향으로 180° 뒤집어 오른쪽 반. 입력은 자 각 σ 하나(연필 자리 t = b²/(c·cos σ − a)). 18 초 주기.
// 설계표 docs/mm507-sheets/405.md · 키트 kit/k405.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markAnchor, setMM } from '../kit/mm';
import { K405, hyperTrace405, pencil405, pin405, ribbon405, rule405, state405, threadPath405, traceDrawCount405 } from '../kit/k405';
import { paint, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const RAD = 180 / Math.PI;
const K = K405;
const Z0 = K.PAPER_TOP - 0.001; // 종이 속으로 0.001 묻음
const Z1 = K.MARK_TOP;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

const smooth = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export default function buildM405(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 세운 제도판 · 종이 ──
  const board = mesh(box(-1.9, 1.9, 0.178, 3.1, -0.302, -0.26), wood(0x9a6a40));
  board.name = 'drawingBoard';
  g.add(board);
  const paper = mesh(box(-1.8, 1.8, 0.3, 3.0, -0.26, K.PAPER_TOP), paint(0xf4efe2));
  paper.name = 'paper';
  g.add(paper);

  // ── 가운데 점선(세로 x = 0, 가로 y = 1.80) — 초점·꼭짓점 둘레는 비움 ──
  const gaps = [K.F2[1], K.O[1] - K.A, K.O[1] + K.A, K.F1[1]];
  const dots: THREE.BufferGeometry[] = [];
  for (let y = 0.4; y <= 2.95 + 1e-9; y += 0.06) {
    if (gaps.some((gy) => Math.abs(y - gy) < 0.04 - 1e-9)) continue;
    dots.push(box(-0.006, 0.006, y - 0.012, y + 0.012, Z0, Z1));
  }
  for (let x = -1.5; x <= 1.5 + 1e-9; x += 0.06) {
    if (Math.abs(x) < 0.04 - 1e-9) continue;
    dots.push(box(x - 0.012, x + 0.012, K.O[1] - 0.006, K.O[1] + 0.006, Z0, Z1));
  }
  const centerLines = mesh(merge(dots), paint(0x8a8a8a));
  centerLines.name = 'centerLines';
  centerLines.castShadow = false;
  g.add(centerLines);

  // ── 위 가지(이미 그려진 짝 가지) ──
  const upPts: [number, number][] = [];
  for (let i = 0; i <= 90; i++) {
    const x = -0.9 + i * 0.02;
    upPts.push([x, K.O[1] + K.A * Math.sqrt(1 + (x * x) / (K.B * K.B))]);
  }
  const upper = mesh(ribbon405(upPts, 0.008, Z0, Z1), paint(0x8a8a8a));
  upper.name = 'upperBranch';
  upper.castShadow = false;
  g.add(upper);

  // ── 핀 둘 ──
  const pivotPin = pin405(0.02, Z0 - 0.001, -0.2, 'pivotPin');
  pivotPin.position.set(K.F1[0], K.F1[1], 0);
  g.add(pivotPin);
  const threadPin = pin405(0.015, Z0 - 0.001, -0.235, 'threadPin');
  threadPin.position.set(K.F2[0], K.F2[1], 0);
  g.add(threadPin);

  // ── 그려진 쌍곡선(아래 가지) 둘 ──
  const traceMats: THREE.MeshPhysicalMaterial[] = [];
  const mkTrace = (name: string, sign: 1 | -1): THREE.Mesh => {
    const mat = paint(0xd8362f);
    mat.transparent = true;
    traceMats.push(mat);
    const m = mesh(hyperTrace405(K.SIG_MAX, sign), mat);
    m.name = name;
    m.castShadow = false;
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const traceL = mkTrace('traceL', 1);
  const traceR = mkTrace('traceR', -1);

  // ── 자 묶음(바깥: 위치·돌림, 안: 뒤집기) ──
  const ruleOuter = new THREE.Group();
  ruleOuter.name = 'ruleOuter';
  const ruleInner = new THREE.Group();
  ruleInner.name = 'ruleInner';
  ruleInner.add(rule405());
  ruleOuter.add(ruleInner);
  g.add(ruleOuter);
  const tiePeg = ruleInner.getObjectByName('tiePeg') as THREE.Mesh;
  const tiePegBack = ruleInner.getObjectByName('tiePegBack') as THREE.Mesh;

  // ── 연필 ──
  const pencil = pencil405();
  g.add(pencil);

  // ── 실(매 프레임 다시 만듦) ──
  const thread = mesh(new THREE.BufferGeometry(), paint(0xff8c1a));
  thread.name = 'thread';
  thread.frustumCulled = false;
  g.add(thread);
  markAnchor(threadPin, [0, 0, -0.245]);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('도는 자', v(-1.35, 2.92, 0.1)), 'rule'),
    leaderTo(tag('돌림 핀', v(0.95, 2.95, 0.1)), 'pivotPin'),
    leaderTo(tag('실', v(1.35, 1.25, 0.1)), 'thread'),
    leaderTo(tag('연필', v(-1.45, 1.55, 0.1)), 'pencilBody'),
    leaderTo(tag('실 거는 핀', v(1.2, 1.7, 0.1)), 'threadPin'),
    leaderTo(tag('그려진 쌍곡선', v(-1.2, 0.35, 0.1)), 'traceL')
  );

  const F2v = v(K.F2[0], K.F2[1], K.LOOP_Z);
  const pF = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const endT = new THREE.Vector3();
  const ZC = K.PEG_ZC;
  let st = state405(0);

  const apply = (): void => {
    st = state405(t);
    ruleOuter.position.set(K.F1[0], K.F1[1], K.RULE_Z + st.lift);
    ruleOuter.rotation.z = -st.sigma / RAD;
    ruleInner.rotation.y = st.chi;
    pencil.position.set(st.P[0], st.P[1], st.pencilLift);
    ruleOuter.updateMatrixWorld(true);

    // 묶음 못: 아래를 향한 못은 종이 속이므로 자가 조금 들린 뒤에만 보임. 실 끝은 위를 향한 못의 가운데(뒤집는 동안 부드럽게 넘어감)
    pF.set(0, 0, ZC);
    tiePeg.localToWorld(pF);
    pB.set(0, 0, -ZC);
    tiePegBack.localToWorld(pB);
    tiePeg.visible = pF.z > -0.236;
    tiePegBack.visible = pB.z > -0.236;
    endT.lerpVectors(pB, pF, smooth((pF.z - pB.z) / 0.06 + 0.5));

    const old = thread.geometry;
    thread.geometry = threadPath405(F2v, v(st.P[0], st.P[1], 0), endT, st.pencilLift);
    old.dispose();
    setMM(thread, {
      kind: 'rope',
      radius: 0.005,
      closed: false,
      wraps: [],
      wrapsFixed: true,
      path: [F2v.clone(), v(st.P[0], st.P[1], K.THREAD_Z + st.pencilLift), endT.clone()],
      ends: [
        [F2v.x, F2v.y, F2v.z],
        [endT.x, endT.y, endT.z]
      ]
    });

    // 자취(보이는 길이는 그린 만큼, 불투명도는 지우는 동안 줄어듦)
    traceL.visible = st.sigmaL > 1e-6 && st.traceOpacity > 0.001;
    traceR.visible = st.sigmaR > 1e-6 && st.traceOpacity > 0.001;
    traceL.geometry.setDrawRange(0, traceDrawCount405(st.sigmaL, K.SIG_MAX));
    traceR.geometry.setDrawRange(0, traceDrawCount405(st.sigmaR, K.SIG_MAX));
    for (const m of traceMats) m.opacity = st.traceOpacity;
  };
  apply();

  const f1 = (): number => st.tt;
  const f2 = (): number => Math.hypot(st.P[0] - K.F2[0], st.P[1] - K.F2[1]);
  return {
    group: g,
    view: { pos: [0, 1.65, 4.4], target: [0, 1.6, -0.25] },
    notes: () => [
      { label: '자 각', value: st.sigma.toFixed(1) + '°' },
      { label: '돌림 핀까지', value: f1().toFixed(3) },
      { label: '실 핀까지', value: f2().toFixed(3) },
      { label: '거리의 차', value: (f1() - f2()).toFixed(3) },
      { label: '메모', value: '실 길이가 일정하므로 연필에서 두 초점까지 거리의 차가 늘 같다 — 쌍곡선' },
      { label: '메모', value: '한쪽 반을 그린 뒤 자를 뒤집어 나머지 반을 그린다(원문의 parabola 는 쌍곡선의 오기)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
