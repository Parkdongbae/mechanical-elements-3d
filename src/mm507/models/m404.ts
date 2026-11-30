// 404 휘는 막대 원호 그리개 — 가운데를 나사로 밀어 올리면 끝이 롤러 밑에서 미끄러지며 활 막대가 휘고,
// 바깥 가장자리가 주어진 세 점을 지난 뒤 연필이 그 가장자리를 따라 원호를 긋는다. 입력은 나사 올림 H 하나.
// 설계표 docs/mm507-sheets/404.md · 키트 kit/k404.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K404, arcTrace404, archGeo404, screw404, state404, traceMaterial404, type State404 } from '../kit/k404';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K404;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** z 방향 원기둥(반지름 r, z0 ~ z1, 중심 (x, y)) */
const zCyl = (r: number, z0: number, z1: number, seg = 24, x = 0, y = 0): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(x, y, (z0 + z1) / 2);
  return geo;
};

/** 곧은 막대: 가운데 암나사 구멍(반지름 0.021, x 0, z −0.18)이 있는 사다리꼴 */
function straightBarGeo(): THREE.BufferGeometry {
  const Z0 = -0.255;
  const Z1 = -0.135;
  const hx = 0.04;
  const y0 = 1.68;
  const y1 = 1.84;
  // 좌우 조각(xy 사다리꼴 반쪽, z 두께)
  const side = (sgn: number): THREE.BufferGeometry => {
    const pts: V2[] = sgn > 0 ? [[hx, y0], [1.3, y0], [1.24, y1], [hx, y1]] : [[-hx, y0], [-hx, y1], [-1.24, y1], [-1.3, y0]];
    const geo = extrude(shapeFrom(pts), Z1 - Z0, 0, 1);
    geo.translate(0, 0, (Z0 + Z1) / 2);
    return geo;
  };
  // 가운데 조각(구멍): 모양을 xz 로 그려 y 방향으로 세운다(모양 y = −z)
  const sh = shapeFrom([[-hx, -Z0], [hx, -Z0], [hx, -Z1], [-hx, -Z1]]);
  const hole = new THREE.Path();
  hole.absarc(0, 0.18, 0.021, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const mid = extrude(sh, y1 - y0, 0, 24);
  mid.rotateX(-Math.PI / 2);
  mid.translate(0, (y0 + y1) / 2, 0);
  return merge([side(-1), side(1), mid]);
}

/** 기둥 판: 상자 + 위 끝 반원(중심 y 2.03, 반지름 0.04) */
function postGeo(x: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  pts.push([x - 0.04, 1.7], [x + 0.04, 1.7]);
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    pts.push([x + 0.04 * Math.cos(a), 2.03 + 0.04 * Math.sin(a)]);
  }
  const geo = extrude(shapeFrom(pts), 0.017, 0, 16);
  geo.translate(0, 0, -0.1285); // z −0.137 ~ −0.120 (곧은 막대 속으로 0.002)
  return geo;
}

export default function buildM404(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 제도판 · 종이 ──
  const board = mesh(box(-1.9, 1.9, 0.178, 3.1, -0.302, -0.26), wood(0x9a6a40));
  board.name = 'drawingBoard';
  g.add(board);
  const paper = mesh(box(-1.8, 1.8, 0.3, 3.0, -0.262, -0.257), paint(0xf4efe2));
  paper.name = 'paper';
  paper.castShadow = false;
  g.add(paper);

  // ── 주어진 세 점(검은 고리) ──
  K.DOTS.forEach(([x, y], i) => {
    const sh = new THREE.Shape();
    sh.absarc(x, y, 0.022, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(x, y, 0.016, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const geo = extrude(sh, 0.003, 0, 24);
    geo.translate(0, 0, -0.257);
    const m = mesh(geo, paint(0x222222));
    m.name = 'givenDot' + (i + 1);
    m.castShadow = false;
    g.add(m);
  });

  // ── 곧은 막대 · 기둥 판 · 리벳 ──
  const bar = mesh(straightBarGeo(), wood(0x8a5a30));
  bar.name = 'straightBar';
  g.add(bar);
  [-1, 1].forEach((sg, i) => {
    const p = mesh(postGeo(sg * K.A), brass());
    p.name = 'post' + (i + 1);
    g.add(p);
    const rivets = merge([1.73, 1.77, 1.81].map((y) => zCyl(0.008, -0.122, -0.116, 12, sg * K.A, y)));
    g.add(mesh(rivets, darkSteel()));
  });

  // ── 롤러 둘(기둥 판 앞으로 0.015 내밀어 앞에서 보이게) ──
  const rollers: THREE.Group[] = [];
  [-1, 1].forEach((sg, i) => {
    const rg = new THREE.Group();
    rg.position.set(sg * K.A, K.YRC, 0);
    const r = mesh(zCyl(K.RR, -0.252, -0.105, 32), steel());
    r.name = 'roller' + (i + 1);
    rg.add(r);
    // 구르는 것이 보이도록 앞면의 흰 줄
    rg.add(mesh(box(-0.026, 0.026, -0.004, 0.004, -0.1052, -0.1032), paint(0xf7f7f7)));
    rg.add(mesh(zCyl(0.012, -0.108, -0.1, 16), darkSteel()));
    g.add(rg);
    rollers.push(rg);
  });

  // ── 활 막대(매 프레임 다시 만듦) ──
  const arch = mesh(archGeo404(K.H0), paint(0xe8d39a));
  arch.name = 'archBar';
  g.add(arch);
  let archH: number = K.H0;

  // ── 나사 묶음 · 받침 칼라 ──
  const screw = screw404();
  g.add(screw);
  const pad = mesh(box(-0.05, 0.05, 0, 0.05, -0.215, -0.155), brass());
  pad.name = 'swivelPad';
  g.add(pad);

  // ── 자취 ──
  const traceMat = traceMaterial404();
  let traceGeo = arcTrace404(-K.PHI_P);
  const trace = mesh(traceGeo, traceMat);
  trace.name = 'trace';
  trace.frustumCulled = false;
  trace.castShadow = false;
  trace.visible = false;
  g.add(trace);
  let traceKey = -999;

  // ── 연필(z −0.257 이 심 끝, 몸통은 +z, 들림은 position.z) ──
  const pencil = new THREE.Group();
  pencil.name = 'pencil';
  const pBody = mesh(merge([zCyl(0.018, -0.247, -0.095, 20), zCyl(0.03, -0.1, 0.2, 6)]), paint(0xf2c230));
  pBody.name = 'pencilBody';
  const eraser = mesh(zCyl(0.03, 0.195, 0.23, 6), paint(0xe07a8a));
  const tipGeo = new THREE.CylinderGeometry(0.018, 0.003, 0.012, 20);
  tipGeo.rotateX(-Math.PI / 2); // 넓은 쪽이 +z
  tipGeo.translate(0, 0, -0.251);
  const tip = mesh(tipGeo, paint(0x333333));
  pencil.add(pBody, eraser, tip);
  g.add(pencil);

  // ── 회전 화살표(나사가 도는 동안) ──
  const arrow = rotArrow(0.12, true);
  g.add(arrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('휘는 막대', v(-1.4, 2.75, 0.1)), 'archBar'),
    leaderTo(tag('연필', v(-0.2, 2.95, 0.1)), 'pencilBody'),
    leaderTo(tag('주어진 세 점', v(1.25, 2.8, 0.1)), 'givenDot3'),
    leaderTo(tag('롤러', v(1.55, 2.35, 0.1)), 'roller2'),
    leaderTo(tag('곧은 막대', v(-1.3, 1.25, 0.1)), 'straightBar'),
    leaderTo(tag('조임 나사', v(0.95, 1.05, 0.1)), 'screwRod'),
    leaderTo(tag('나비 손잡이', v(-0.8, 0.85, 0.1)), 'wingNut')
  );

  let st: State404 = state404(0);
  const sR = (R: number): number => R * Math.asin(K.A / (R + K.RR));
  const sr0 = sR(state404(0).R);

  const apply = (): void => {
    st = state404(t);
    if (Math.abs(st.H - archH) > 1e-5) {
      arch.geometry.dispose();
      arch.geometry = archGeo404(st.H);
      archH = st.H;
    }
    const ys = st.yTop - 0.13;
    screw.position.set(0, ys, -0.18);
    screw.rotation.y = st.screwAngle;
    pad.position.set(0, ys, 0);
    const dRot = (sR(st.R) - sr0) / K.RR;
    rollers[0]!.rotation.z = dRot;
    rollers[1]!.rotation.z = -dRot;
    pencil.position.set(st.px, st.py, st.lift);
    trace.visible = st.traceVisible;
    if (st.traceVisible) {
      const key = Math.round(st.phiDrawn * 2);
      if (key !== traceKey) {
        traceGeo.dispose();
        traceGeo = arcTrace404(st.phiDrawn);
        trace.geometry = traceGeo;
        traceKey = key;
      }
      traceMat.opacity = st.traceOpacity;
    } else traceKey = -999;
    arrow.visible = st.turning;
    arrow.position.set(0, ys - 0.53, -0.12);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.85, 4.4], target: [0, 1.85, -0.25] },
    notes: () => [
      { label: '나사 올림', value: st.H.toFixed(3) },
      { label: '나사 바퀴 수', value: ((st.H - K.H0) / K.PITCH).toFixed(2) },
      { label: '원호 반지름', value: st.R.toFixed(3) },
      { label: '메모', value: '활 막대는 끝의 깊이가 가운데의 절반이라, 가운데를 나사로 밀고 두 끝을 롤러로 누르면 바깥 가장자리가 원호에 가깝게 휜다' },
      { label: '메모', value: '바깥 가장자리가 주어진 세 점을 지나게 나사를 맞춘 뒤 그 가장자리를 따라 연필로 긋는다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
