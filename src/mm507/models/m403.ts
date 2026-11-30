// 403 원호 그리는 자(사이클로그래프) — 두 비스듬한 자의 엇갈린 가장자리를 두 핀에 늘 닿게 밀면
// 꼭짓점 각(122.4°)이 일정하므로(원주각) 각 속의 연필이 두 핀을 지나는 원 위를 그린다(중심은 종이 밖).
// 입력 = 연필 자리 각 θ 하나: 140° → 40° 밀며 긋고 되돌아온 뒤 자취를 지움(주기 12 s).
// 설계표 docs/mm507-sheets/403.md · 키트 kit/k403.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K403, arcTrace403, pencil403, rulePlate403, state403 } from '../kit/k403';
import { darkSteel, paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const K = K403;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// 층(설계표 z 표) — 종이 위에 얹힌 것들
const RULE_Z0 = -0.255; // 자 뒷면(종이 앞 0.002)
const RULE1_Z1 = -0.225; // 자 1 앞면
const RULE2_Z1 = -0.223; // 자 2 앞면(반턱 이음: 0.002 두껍게)
const BRACE_Z0 = -0.223; // 버팀 자 뒷면 = 자 2 앞면
const BRACE_Z1 = -0.198;
const PIN_TOP = -0.23; // 버팀 자 밑면보다 0.007 낮아 위로 지나감
const SCREW_TOP = -0.19;
const HANDLE_Z1 = -0.138;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** 밑그림 선분: (x0,y0)→(x1,y1), 폭 w, z0~z1 얇은 판 */
const bar = (x0: number, y0: number, x1: number, y1: number, w: number, z0: number, z1: number): THREE.BufferGeometry => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const geo = new THREE.BoxGeometry(len, w, z1 - z0);
  geo.rotateZ(Math.atan2(y1 - y0, x1 - x0));
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

export default function buildM403(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 세운 제도판(받침 위에 서고 뒤판에 기댐) · 종이 ──
  const board = mesh(box(-1.9, 1.9, 0.18, 3.1, -0.3, -0.26), wood(0x9a6a40));
  board.name = 'drawingBoard';
  g.add(board);
  const paper = mesh(box(-1.8, 1.8, 0.3, 3.0, -0.26, K.PAPER_TOP), paint(0xf4efe2));
  paper.name = 'paper';
  g.add(paper);

  // ── 밑그림 선: 현 · 화살 · 비스듬한 선 둘 — 한 메시 ──
  const apexY = K.P1[1] + K.H; // 꼭대기 2.39
  const LX0 = K.C / 2 - 0.03; // 현은 양 끝 0.03 비움
  // 현·화살은 따로 메시로 — 이름표가 각각을 가리키게(사용자 지적)
  const chordOnly = mesh(bar(-LX0, K.P1[1], LX0, K.P1[1], 0.006, K.PAPER_TOP, K.LINE_TOP), paint(0x8a8a8a));
  chordOnly.name = 'chordOnly';
  chordOnly.castShadow = false;
  g.add(chordOnly);
  const sagitta = mesh(bar(0, K.P1[1] + 0.008, 0, apexY - 0.03, 0.006, K.PAPER_TOP, K.LINE_TOP), paint(0x8a8a8a));
  sagitta.name = 'sagitta';
  sagitta.castShadow = false;
  g.add(sagitta);
  const segs: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1] as const) {
    // P1/P2 → 꼭대기 선을 양 끝에서 0.03 씩 줄인 선분
    const ax = sx * (K.C / 2) - 0.03 * sx * K.SB;
    const ay = K.P1[1] + 0.03 * K.CB;
    const bx = 0.03 * sx * K.SB;
    const by = apexY - 0.03 * K.CB;
    segs.push(bar(ax, ay, bx, by, 0.006, K.PAPER_TOP, K.LINE_TOP));
  }
  const chordLine = mesh(merge(segs), paint(0x8a8a8a));
  chordLine.name = 'chordLine';
  chordLine.castShadow = false;
  g.add(chordLine);

  // ── 핀 둘(종이에 박힘, 메시 원점 = 핀 축) ──
  const pin = (name: string, p: [number, number]): THREE.Mesh => {
    const cg = new THREE.CylinderGeometry(K.RHO, K.RHO, PIN_TOP - K.PAPER_TOP, 24);
    cg.rotateX(Math.PI / 2);
    cg.translate(0, 0, (K.PAPER_TOP + PIN_TOP) / 2);
    const m = mesh(cg, steel());
    m.name = name;
    m.position.set(p[0], p[1], 0);
    return m;
  };
  g.add(pin('pin1', K.P1), pin('pin2', K.P2));

  // ── 장치 묶음: 자 1·자 2 + 버팀 자 + 손잡이(원점 = 연필 중심 Q) ──
  const device = new THREE.Group();
  device.name = 'device';
  const rule1 = rulePlate403(K.RULE1, RULE_Z0, RULE1_Z1, 0xc8955a);
  rule1.name = 'rule1';
  device.add(rule1);
  const rule2 = rulePlate403(K.RULE2, RULE_Z0, RULE2_Z1, 0xb98a50);
  rule2.name = 'rule2';
  device.add(rule2);
  const brace = mesh(box(K.BRACE[0], K.BRACE[2], K.BRACE[1], K.BRACE[3], BRACE_Z0, BRACE_Z1), wood(0x8a5a30));
  brace.name = 'brace';
  device.add(brace);
  for (const sx of [-1, 1] as const) {
    // 나사 머리: 버팀 자 앞면에 두 자를 조임
    const cg = new THREE.CylinderGeometry(0.02, 0.02, SCREW_TOP - BRACE_Z1, 16);
    cg.rotateX(Math.PI / 2);
    cg.translate(0, 0, (BRACE_Z1 + SCREW_TOP) / 2);
    const screw = mesh(cg, darkSteel());
    screw.name = 'screw';
    screw.position.set(sx * K.SCREW[0], K.SCREW[1], 0);
    device.add(screw);
  }
  const hcy = new THREE.CylinderGeometry(0.04, 0.04, HANDLE_Z1 - BRACE_Z1, 24);
  hcy.rotateX(Math.PI / 2);
  hcy.translate(0, K.SCREW[1], (BRACE_Z1 + HANDLE_Z1) / 2);
  const handle = mesh(hcy, wood(0x6a4424));
  handle.name = 'handle';
  device.add(handle);
  g.add(device);

  // ── 연필(장치 밖, 연필 중심 Q 를 따라감) ──
  const pencil = pencil403();
  g.add(pencil);

  // ── 자취(매 프레임 다시 만듦) ──
  const traceMat = paint(0xd8362f);
  traceMat.transparent = true;
  const trace = mesh(new THREE.BufferGeometry(), traceMat);
  trace.name = 'trace';
  trace.castShadow = false;
  trace.frustumCulled = false;
  g.add(trace);

  // ── 이름표 6(이름표 표 자리 그대로, leaderTo 로 대상 지정) ──
  g.add(
    leaderTo(tag('비스듬한 자', v(-1.45, 2.95, 0.1)), 'rule1'),
    leaderTo(tag('연필', v(0.0, 3.05, 0.1)), 'pencilBody'),
    leaderTo(tag('그려진 원호', v(1.45, 2.95, 0.1)), 'trace'),
    leaderTo(tag('현 c', v(-0.5, 1.62, 0.1)), 'chordOnly'),
    leaderTo(tag('화살 h', v(0.42, 2.22, 0.1)), 'sagitta'),
    leaderTo(tag('버팀 자', v(0.0, 0.4, 0.1)), 'brace'),
    leaderTo(tag('현 끝 핀', v(1.45, 0.45, 0.1)), 'pin2')
  );

  let st = state403(0);
  const apply = (): void => {
    st = state403(t);
    device.position.set(st.Q[0], st.Q[1], 0);
    device.rotation.z = st.gamma * DEG;
    pencil.position.set(st.Q[0], st.Q[1], 0);
    const old = trace.geometry;
    trace.geometry = arcTrace403(st.thetaLo);
    old.dispose();
    trace.visible = st.traceOpacity > 0.001 && st.thetaLo < K.TH_HI - 1e-6;
    traceMat.opacity = st.traceOpacity;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.85, 5.6], target: [0, 1.75, -0.25] },
    notes: () => [
      { label: '꼭짓점 각', value: '122.4°' },
      { label: '연필 위치', value: st.theta.toFixed(1) + '°' },
      { label: '장치 기울기', value: st.gamma.toFixed(1) + '°' },
      { label: '메모', value: '두 자의 가장자리가 늘 두 핀에 닿으면 꼭짓점 각이 일정하므로(원주각), 각 속의 연필은 두 핀을 지나는 원 위를 움직인다' },
      { label: '메모', value: '이 원의 중심은 현 아래 0.51 에 있지만 그곳에 컴퍼스를 꽂지 않고도 원호를 그린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
