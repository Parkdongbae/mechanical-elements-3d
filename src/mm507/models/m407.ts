// 407 뾰족 아치 그리는 기구 — 가로 막대 홈의 미끄럼쇠 핀에 건 끈으로 탄성 나무 아치 막대의 끝을 당겨 휜다.
// 막대 밑동은 받침 조각이 문설주 줄에 접하게 잡고, 휜 막대의 바깥 가장자리를 따라 손 연필로 아치 반쪽을 긋는다. 14 초 주기.
// 설계표 docs/mm507-sheets/407.md · 키트 kit/k407.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, tag } from '../kit';
import { K407, archBarGeo407, fulcrum407, hBar407, pen407, plate407, state407 } from '../kit/k407';
import { brass, paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K407;
const DEG = Math.PI / 180;
const TIP_Y = 0.23;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** 바닥 위 선분 상자(폭 w, y0 ~ y1) */
const seg = (x0: number, z0: number, x1: number, z1: number, w: number, y0: number, y1: number): THREE.BufferGeometry => {
  const L = Math.hypot(x1 - x0, z1 - z0);
  const geo = new THREE.BoxGeometry(L, y1 - y0, w);
  geo.rotateY(Math.atan2(-(z1 - z0), x1 - x0));
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** 연필(끝이 그룹 원점, 몸통은 +y). 본체 메시에 bodyName */
function pencil(bodyColor: number, bodyName: string): THREE.Group {
  const g = new THREE.Group();
  const lead = mesh(new THREE.CylinderGeometry(0.0034, 0, 0.028, 12), paint(0x333333));
  lead.position.y = 0.014; // 0 ~ 0.028
  const cone = mesh(new THREE.CylinderGeometry(0.012, 0.0034, 0.046, 16), paint(0xe0b887));
  cone.position.y = 0.051; // 0.028 ~ 0.074
  const body = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.226, 16), paint(bodyColor));
  body.position.y = 0.187; // 0.074 ~ 0.30
  body.name = bodyName;
  g.add(lead, cone, body);
  return g;
}

export default function buildM407(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 제도판 · 종이 ──
  const board = mesh(box(-1.2, 0.9, 0.18, 0.22, -0.28, 0.8), wood(0x9a6a40));
  board.name = 'drawingBoard';
  g.add(board);
  const paper = mesh(box(-1.1, 0.8, 0.219, 0.222, -0.27, 0.79), paint(0xf4efe2));
  paper.name = 'paper';
  paper.castShadow = false;
  g.add(paper);

  // ── 인쇄선(문설주 줄·반대 문설주·반대쪽 반 아치 점선·꼭대기 십자) ──
  const YL0 = 0.2215;
  const YL1 = 0.224;
  const W = 0.004;
  const lg: THREE.BufferGeometry[] = [];
  for (let z = -0.22; z < 0.65 - 1e-6; z += 0.07) lg.push(seg(K.XJ, z, K.XJ, Math.min(z + 0.04, 0.65), W, YL0, YL1));
  for (let z = 0.3; z < 0.65 - 1e-6; z += 0.07) lg.push(seg(0.3, z, 0.3, Math.min(z + 0.04, 0.65), W, YL0, YL1));
  const arcPt = (a: number): [number, number] => [-0.6 + 0.9 * Math.cos(a), 0.65 - 0.9 * Math.sin(a)];
  for (let a = 0; a < 57 * DEG; a += 4.4 * DEG) {
    const am = a + 1.25 * DEG;
    const ae = Math.min(a + 2.5 * DEG, 57 * DEG);
    const p0 = arcPt(a);
    const p1 = arcPt(am);
    const p2 = arcPt(ae);
    lg.push(seg(p0[0], p0[1], p1[0], p1[1], W, YL0, YL1), seg(p1[0], p1[1], p2[0], p2[1], W, YL0, YL1));
  }
  const [ax, az] = K.APEX;
  lg.push(seg(ax - 0.03, az, ax + 0.03, az, W, YL0, YL1), seg(ax, az - 0.03, ax, az + 0.03, W, YL0, YL1));
  const lines = mesh(merge(lg), paint(0x9a9a9a));
  lines.name = 'givenLines';
  lines.castShadow = false;
  g.add(lines);

  // ── 가로 막대 · 받침 조각 ──
  g.add(hBar407(), fulcrum407());

  // ── 아치 막대(매 프레임 다시 만듦) ──
  const arch = mesh(archBarGeo407(K.TH0), paint(0xc08440));
  arch.name = 'archBar';
  g.add(arch);
  let archTh = K.TH0;

  // ── 끝 덩이(아치 막대 끝에 붙어 같이 움직임). 로컬 x = 지름 방향(끝 바깥 가장자리 기준), z = 접선 방향 ──
  const tipGroup = new THREE.Group();
  const holeLocal: [number, number][] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    holeLocal.push([0.008 + 0.01 * Math.cos(a), 0.01 * Math.sin(a)]);
  }
  const blockGeo = plate407([[-0.055, -0.025], [0.022, -0.025], [0.022, 0.02], [-0.055, 0.02]], K.Y_BAR0, 0.05, [holeLocal]);
  const block = mesh(blockGeo, brass());
  block.name = 'tipBlock';
  tipGroup.add(block);
  const postGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.024, 16);
  postGeo.translate(-0.025, 0.288, 0); // y 0.276 ~ 0.30 (덩이 속으로 0.002)
  const post = mesh(postGeo, brass());
  post.name = 'cordPost';
  tipGroup.add(post);
  g.add(tipGroup);

  // ── 끝 연필(꼭대기 점을 찍음) ──
  const tipPencil = pencil(0xf2c230, 'tipPencilBody');
  tipPencil.name = 'tipPencil';
  g.add(tipPencil);

  // ── 미끄럼쇠 · 핀 ──
  const slide = mesh(merge([box(-0.05, 0.05, 0.266, 0.278, 0.685, 0.755), box(-0.03, 0.03, 0.232, 0.268, 0.7, 0.74)]), steel());
  slide.name = 'slideBlock';
  g.add(slide);
  const pinShaft = new THREE.CylinderGeometry(0.012, 0.012, 0.044, 20);
  pinShaft.translate(0, 0.298, 0); // 0.276 ~ 0.32
  const pinHead = new THREE.CylinderGeometry(0.018, 0.018, 0.006, 24);
  pinHead.translate(0, 0.323, 0); // 0.32 ~ 0.326
  const pin = mesh(merge([pinShaft, pinHead]), steel());
  pin.name = 'slidePin';
  pin.position.z = K.PIN_Z;
  g.add(pin);

  // ── 끈(밝은 주황) + 핀을 감은 고리 ──
  const cord = new Rope(0.004);
  cord.group.name = 'cord';
  const loopGeo = new THREE.TorusGeometry(0.016, 0.004, 8, 28);
  loopGeo.rotateX(Math.PI / 2);
  const cordMat = paint(0xff8c1a);
  const loop = mesh(loopGeo, cordMat);
  cord.group.add(loop);
  g.add(cord.group);
  let cordSkinned = false;

  // ── 자취 · 꼭대기 점 ──
  const traceMat = paint(0x1e3a8a);
  traceMat.transparent = true;
  traceMat.depthWrite = false;
  const traceGeo = (aEnd: number): THREE.BufferGeometry => {
    const n = Math.max(1, Math.ceil(aEnd / DEG));
    const out: [number, number][] = [];
    const inn: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const a = (aEnd * i) / n;
      const c = Math.cos(a);
      const s = Math.sin(a);
      out.push([0.3 - 0.905 * c, 0.65 - 0.905 * s]);
      inn.push([0.3 - 0.895 * c, 0.65 - 0.895 * s]);
    }
    return plate407([...out, ...inn.reverse()], 0.222, 0.004);
  };
  let trGeo = traceGeo(K.A_END); // 처음엔 전체 아치 모양(이름표 지시선이 이 위의 점을 잡음)
  const trace = mesh(trGeo, traceMat);
  trace.name = 'trace';
  trace.castShadow = false;
  trace.frustumCulled = false;
  trace.visible = false;
  g.add(trace);
  let trKey = -1;
  const apex = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.0045, 20), traceMat);
  apex.position.set(K.APEX[0], 0.22375, K.APEX[1]); // 0.2215 ~ 0.226
  apex.name = 'apexDot';
  apex.castShadow = false;
  apex.visible = false;
  g.add(apex);

  // ── 손 연필(붉은 몸통) ──
  const hand = pencil(0xd94a3a, 'tracePencil');
  hand.visible = false;
  g.add(hand);

  // ── 이름표 ──
  const penTag = tag('연필', v(-0.95, 0.4, 0.15));
  g.add(
    leaderTo(tag('아치 자취', v(0.45, 0.5, -0.2)), 'trace'),
    leaderTo(tag('아치 막대', v(0.44, 0.45, 0.03)), 'archBar'),
    leaderTo(tag('끈', v(0.55, 0.32, 0.36)), 'cord'),
    leaderTo(penTag, 'tracePencil'),
    leaderTo(tag('받침', v(-1.0, 0.3, 0.6)), 'fulcrum'),
    leaderTo(tag('미끄럼쇠', v(0.42, 0.3, 0.74)), 'slideBlock')
  );

  let st = state407(0);
  const apply = (): void => {
    st = state407(t);
    const pn = pen407(t);
    if (Math.abs(st.theta - archTh) > 1e-6) {
      arch.geometry.dispose();
      arch.geometry = archBarGeo407(st.theta);
      archTh = st.theta;
    }
    // 끝 덩이: 끝 바깥 가장자리 점에 놓고 접선 방향으로 돌림
    tipGroup.position.set(st.Cx - st.R * Math.cos(st.theta), 0, K.ZS - st.R * Math.sin(st.theta));
    tipGroup.rotation.y = Math.PI - st.theta;
    tipPencil.position.set(st.Pt[0], TIP_Y - 0.004 * st.tipDown, st.Pt[1]);

    // 끈: 끈 기둥 K → 핀(미끄럼쇠가 따라옴)
    slide.position.x = st.xs;
    pin.position.x = st.xs;
    cord.setPath([v(st.K[0], 0.29, st.K[1]), v(st.xs, 0.29, K.PIN_Z)]);
    if (!cordSkinned) {
      cord.group.traverse((o) => {
        if (o !== cord.group && o !== loop && (o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = cordMat;
      });
      cordSkinned = true;
    }
    loop.position.set(st.xs, 0.29, K.PIN_Z);

    // 손 연필 · 자취
    hand.visible = pn.penVisible;
    penTag.visible = pn.penVisible;
    if (pn.penVisible) {
      hand.position.set(0.3 - 0.9 * Math.cos(st.alphaP), 0.226 + pn.lift, 0.65 - 0.9 * Math.sin(st.alphaP));
    }
    const drawn = st.alphaP > 1e-4;
    trace.visible = drawn && pn.fade > 0.001;
    if (trace.visible) {
      const key = Math.round(st.alphaP / DEG);
      if (key !== trKey) {
        trGeo.dispose();
        trGeo = traceGeo(Math.max(1 * DEG, st.alphaP));
        trace.geometry = trGeo;
        trKey = key;
      }
    }
    apex.visible = pn.apexOn && pn.fade > 0.001 && st.theta > K.TH1 - 1e-4;
    traceMat.opacity = pn.fade;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.2, 2.25, 1.5], target: [-0.2, 0.24, 0.3] },
    notes: () => [
      { label: '휜 각', value: (st.theta / DEG).toFixed(1) + '°' },
      { label: '끈 길이', value: st.Lc.toFixed(3) },
      { label: '휜 반지름', value: (st.R + K.OFF).toFixed(3) },
      { label: '메모', value: '밑동은 받침 조각이 문설주 줄에 접하게 잡아 주고, 끈으로 끝을 당겨 막대를 휘어 윗면이 꼭대기 점에 닿게 한다. 그 바깥 가장자리를 따라 그으면 아치 반쪽이 된다' },
      { label: '메모', value: '가로 막대의 홈 속 미끄럼쇠는 자유로워 팽팽한 끈이 늘 홈에 직각이 된다. 나머지 반쪽은 기구를 뒤집어 같은 방법으로 긋는다(점선)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
