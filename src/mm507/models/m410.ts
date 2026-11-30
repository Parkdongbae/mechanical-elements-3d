// 410 이등분 게이지 — 가로대 위 평행한 두 뺨(뒤는 고정, 앞은 조절·손나사)에 같은 길이 막대 둘이 하나씩 축으로 달려
// 끝의 이음 핀(표시 끝)에서 만난다. 두 막대 길이가 같아 표시 끝은 늘 두 뺨 안쪽 면의 한가운데에 있고,
// 게이지를 판 위로 끌면 가운데 금이 그어진다. 판이 넓어지는 구간에서는 조절 뺨이 느슨히 판에 붙어 따라간다. 12 초 주기.
// 설계표 docs/mm507-sheets/410.md · 키트 kit/k410.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K410, board410, cheekMove410, geo410, link410, state410, type State410 } from '../kit/k410';
import { ss } from '../kit/k322';
import { paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM410(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 나무판(고정): 뒤 옆면은 곧고 앞 옆면은 x −0.2 부터 넓어진다 ──
  const workBoard = mesh(
    board410([[-1.6, -0.14], [1.6, -0.14], [1.6, 0.488], [-0.2, 0.38], [-1.6, 0.38]], 0.18, 0.34),
    wood(0xd9b27c)
  );
  workBoard.name = 'workBoard';
  g.add(workBoard);

  // ── 고정 뺨 + 턱(그룹 위치 (x_g, 0, 0)) ──
  const cheekMat = paint(0x5a3a22);
  const gFixed = new THREE.Group();
  const cheekFixed = mesh(new THREE.BoxGeometry(0.18, 0.32, 0.1).translate(0, 0.4, -0.192), cheekMat);
  cheekFixed.name = 'cheekFixed'; // z −0.242~−0.142, y 0.24~0.56
  const lipFixed = mesh(new THREE.BoxGeometry(0.18, 0.058, 0.048).translate(0, 0.371, -0.136), cheekMat);
  lipFixed.name = 'lipFixed'; // z −0.16~−0.112, y 0.342~0.40 (뒤 0.018 은 뺨 몸통에 묻힘)
  gFixed.add(cheekFixed, lipFixed);
  g.add(gFixed);

  // ── 가로대(고정 뺨과 한 몸, 두 뺨을 꿰뚫고 앞 뺨 밖으로) ──
  const crossBar = mesh(new THREE.BoxGeometry(0.07, 0.07, 0.91).translate(0, 0.485, 0.205), paint(0x8b6b45));
  crossBar.name = 'crossBar';
  g.add(crossBar);

  // ── 조절 뺨(원기둥면 + 턱 + 손나사) ──
  const gMove = cheekMove410();
  g.add(gMove);
  const thumbHead = gMove.getObjectByName('thumbHead') as THREE.Mesh;

  // ── 축 핀 둘(강철) ──
  const steelMat = steel();
  const pivotQ1 = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.042, 20).translate(0, 0.419, 0), steelMat); // y 0.398~0.44
  pivotQ1.name = 'pivotQ1';
  const pivotQ2 = mesh(
    merge([
      new THREE.CylinderGeometry(0.01, 0.01, 0.042, 20).translate(0, 0.419, 0),
      new THREE.CylinderGeometry(0.02, 0.02, 0.022, 28).translate(0, 0.409, 0) // 받침 고리 y 0.398~0.42
    ]),
    steelMat
  );
  pivotQ2.name = 'pivotQ2';
  g.add(pivotQ1, pivotQ2);

  // ── 같은 길이 막대 둘(밑층·윗층) ──
  const bar1 = new THREE.Group();
  bar1.name = 'bar1';
  const bar1Mesh = link410();
  bar1Mesh.position.y = -0.0105; // 세계 0.402~0.417
  bar1.add(bar1Mesh);
  const bar2 = new THREE.Group();
  bar2.name = 'bar2';
  const bar2Mesh = link410();
  bar2Mesh.position.y = 0.0075; // 세계 0.420~0.435
  bar2.add(bar2Mesh);
  g.add(bar1, bar2);

  // ── 표시 끝(이음 핀 + 뾰족 끝 + 머리) ──
  const marker = new THREE.Group();
  marker.name = 'markerPoint';
  const pinBody = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 16).translate(0, -0.015, 0), steelMat); // 로컬 y −0.06~0.03
  const cone = mesh(new THREE.CylinderGeometry(0.008, 0, 0.018, 16).translate(0, -0.069, 0), steelMat); // 끝이 세계 0.342
  const knob = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.027, 28).translate(0, 0.0265, 0), steel({ color: 0xc9ced4 })); // 로컬 y 0.013~0.040
  knob.name = 'markerKnob';
  marker.add(pinBody, cone, knob);
  g.add(marker);

  // ── 가운데 금: M 의 (x, z) 를 이은 평평한 띠(폭 0.006). x_g 를 균등 간격으로 잰 시료를 이음 ──
  const NSEG = 230;
  const [xg0, xg1] = K410.XG;
  const samples: [number, number][] = [];
  for (let i = 0; i <= NSEG; i++) {
    const s = geo410(xg0 + ((xg1 - xg0) * i) / NSEG);
    samples.push([s.mx, s.zM]);
  }
  const pos = new Float32Array((NSEG + 2) * 2 * 3);
  const nor = new Float32Array((NSEG + 2) * 2 * 3);
  const idx: number[] = [];
  for (let k = 0; k <= NSEG; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  for (let i = 0; i < (NSEG + 2) * 2; i++) nor[i * 3 + 1] = 1;
  const setPair = (i: number, x: number, z: number): void => {
    const o = i * 6;
    pos[o] = x;
    pos[o + 1] = 0.342;
    pos[o + 2] = z - 0.003;
    pos[o + 3] = x;
    pos[o + 4] = 0.342;
    pos[o + 5] = z + 0.003;
  };
  samples.forEach(([x, z], i) => setPair(i, x, z));
  setPair(NSEG + 1, samples[NSEG]![0], samples[NSEG]![1]); // 안 쓰는 끝 칸도 원점에 두지 않는다
  const lineGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  lineGeo.setAttribute('position', posAttr);
  lineGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  lineGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((NSEG + 2) * 2 * 2), 2));
  lineGeo.setIndex(idx);
  const lineMat = paint(0x2b2b2b);
  lineMat.side = THREE.DoubleSide;
  lineMat.transparent = true;
  lineMat.polygonOffset = true;
  lineMat.polygonOffsetFactor = -2;
  lineMat.polygonOffsetUnits = -2;
  const scribeLine = new THREE.Mesh(lineGeo, lineMat);
  scribeLine.name = 'scribeLine';
  scribeLine.frustumCulled = false;
  scribeLine.receiveShadow = true;
  g.add(scribeLine);
  let lastPair = -1;

  // ── 이름표 ──
  g.add(
    leaderTo(tag('가로대', v(-0.4, 0.8, 0.58)), 'crossBar'),
    leaderTo(tag('고정 뺨', v(-0.3, 0.8, -0.28)), 'cheekFixed'),
    leaderTo(tag('조절 뺨', v(-0.35, 0.3, 0.58)), 'cheekMove'),
    leaderTo(tag('손나사', v(1.15, 0.75, 0.7)), 'thumbScrew'),
    leaderTo(tag('같은 길이 막대', v(-0.6, 0.3, 1.0)), 'bar1'),
    leaderTo(tag('표시 끝', v(0.55, 1.1, -0.28)), 'markerKnob'),
    leaderTo(tag('가운데 금', v(1.0, 0.3, 0.75)), 'scribeLine')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State410 = state410(0);
  const apply = (): void => {
    st = state410(t);
    const { xg, zIn, q1z, q2z, zM, h } = st;
    gFixed.position.set(xg, 0, 0);
    crossBar.position.set(xg, 0, 0);
    gMove.position.set(xg, 0, zIn);
    thumbHead.position.y = 0.01 * ss((xg - K410.X_BEND) / 0.1); // 느슨한 구간에서는 머리를 들어 올려 풀린 것을 보임
    pivotQ1.position.set(xg, 0, q1z);
    pivotQ2.position.set(xg, 0, q2z);
    bar1.position.set(xg, 0.42, q1z);
    bar1.rotation.y = -Math.atan2(zM - q1z, h);
    bar2.position.set(xg, 0.42, q2z);
    bar2.rotation.y = -Math.atan2(zM - q2z, h);
    marker.position.set(st.M[0], 0.42, st.M[1]);

    // 금: 앞으로 끌며 M 이 지난 자리까지(되밀 때는 같은 자리라 더하지 않음)
    if (lastPair >= 0) {
      const [sx, sz] = samples[lastPair]!;
      setPair(lastPair, sx, sz);
      lastPair = -1;
    }
    if (st.reach === null) {
      scribeLine.visible = false;
    } else {
      const p = ((st.reach - xg0) / (xg1 - xg0)) * NSEG;
      const n = Math.min(NSEG, Math.floor(p));
      let segs = n;
      if (n < NSEG) {
        // 끝 한 칸은 지금 M 의 자리로 정확히 이어 붙인다
        const gr = geo410(st.reach);
        setPair(n + 1, gr.mx, gr.zM);
        lastPair = n + 1;
        segs = n + 1;
      }
      scribeLine.geometry.setDrawRange(0, segs * 6);
      scribeLine.visible = segs > 0 && st.fade > 0.001;
      lineMat.opacity = st.fade;
    }
    posAttr.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [-1.5, 2.55, 2.75], target: [0, 0.33, 0.18] },
    notes: () => [
      { label: '뺨 사이', value: (st.zIn + 0.142).toFixed(3) },
      { label: '두 뺨 한가운데', value: ((-0.142 + st.zIn) / 2).toFixed(4) },
      { label: '표시 끝 자리', value: st.zM.toFixed(4) },
      { label: '조절 뺨', value: st.loose ? '느슨(닿아 따라감)' : '손나사로 고정' },
      { label: '메모', value: '두 막대 길이가 같아 이음 핀은 두 축을 잇는 선의 수직이등분선 위에 있다. 두 축이 각 뺨 안쪽 면에서 같은 거리라 그 선이 곧 두 뺨의 한가운데다' },
      { label: '메모', value: '판이 넓어지는 곳에서는 조절 뺨을 느슨히 두고 판에 붙여 끈다. 표시 끝이 가로대보다 조금 앞에 있어 그 자리 한가운데와 최대 0.007 차이가 난다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
