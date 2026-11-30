// 492 보트 분리 고리 — 밧줄을 당기면 지렛대 눈이 혀끝에서 빠지고, 보트 무게로 혀가 젖혀져 갈고리에서 풀려 보트가 물에 내려앉는다.
// 지렛대 각 λ·보트 높이 B·갈고리 높이 K·혀 각 γ 모두 시간 t 만의 함수(키트 k492 의 state492), 주기 14 초.
// 설계표 docs/mm507-sheets/492.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, ceilingBeam, displayStand, leaderTo, markAnchor, markPin, ropeAround, setMM, tag } from '../kit';
import { boat492, hook492, K492, lever492, pins492, sheave492, sheavePost492, standard492, state492, tongue492 } from '../kit/k492';
import { glass, glow, paint, rubber } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 막대 + 원뿔 화살표(원점 = 꼬리, 방향 from → to) */
function arrow(name: string, from: THREE.Vector3, to: THREE.Vector3, color: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const len = from.distanceTo(to);
  const mat = glow(color, 0.9);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, len - 0.09, 12);
  shaft.translate(0, (len - 0.09) / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.09, 16);
  head.translate(0, len - 0.045, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  g.position.copy(from);
  g.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 물속 부품을 물보다 나중에 반투명으로 한 번 더 그려 제 색이 살게(본 메시는 불투명 그대로, 물빛은 조금 남음) */
function softInWater(root: THREE.Object3D, opacity: number): void {
  const found: THREE.Mesh[] = [];
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh === true) found.push(c as THREE.Mesh);
  });
  for (const m of found) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    over.opacity = opacity;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

export default function buildM492(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 천장 들보 ──
  const beam = ceilingBeam(-0.95, 0.05, 3.1, []);
  beam.name = 'beam';
  g.add(beam);

  // ── 바닷물(두께 없는 판 둘, 흐름 표식) ──
  // 뒤·바닥은 불투명한 연파랑(갈색 뒤판이 비쳐 보랏빛이 되지 않게), 앞판·수면은 맑은 물
  const box = (x: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(2 * x, y1 - y0, z1 - z0);
    b.translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
    return b;
  };
  const seaBack = mesh(merge([box(1.9, 0.178, 0.438, -0.302, -0.25), box(1.9, 0.178, 0.186, -0.25, 0.39), box(0.005, 0.18, 0.435, -0.26, 0.39).translate(-1.893, 0, 0), box(0.005, 0.18, 0.435, -0.26, 0.39).translate(1.893, 0, 0)]), paint(0x8fc6ea));
  seaBack.name = 'seaBack';
  // 수면 앞 테두리 선(이름표 지시선 대상) + 양 끝 세로 테두리(받침에 0.002 묻힘)
  const seaEdge = mesh(
    merge([
      box(1.9, 0.433, 0.447, 0.394, 0.408),
      box(0.007, 0.178, 0.433, 0.394, 0.408).translate(-1.893, 0, 0),
      box(0.007, 0.178, 0.433, 0.394, 0.408).translate(1.893, 0, 0)
    ]),
    paint(0x2f7fd0)
  );
  seaEdge.name = 'seaEdge';
  g.add(seaBack, seaEdge);
  const seaMat = glass(0x3f9fe6, 0.3);
  seaMat.depthWrite = false;
  seaMat.side = THREE.DoubleSide;
  seaMat.clearcoat = 0;
  seaMat.roughness = 0.9;
  const front = new THREE.PlaneGeometry(3.8, 0.26);
  front.translate(0, 0.31, 0.4);
  const top = new THREE.PlaneGeometry(3.8, 0.65);
  top.rotateX(-Math.PI / 2);
  top.translate(0, 0.44, 0.075);
  const sea = new THREE.Mesh(mergePlanes(front, top), seaMat);
  sea.name = 'sea';
  sea.castShadow = false;
  sea.receiveShadow = false;
  sea.renderOrder = 2;
  setMM(sea, { kind: 'flow' });
  g.add(sea);

  // ── 보트 묶음(위치 = 위 핀 P, 안쪽은 P 원점 좌표) ──
  const boatGroup = new THREE.Group();
  boatGroup.name = 'boatGroup';
  g.add(boatGroup);
  const boatParts = boat492();
  const sheavePost = sheavePost492();
  softInWater(boatParts, 0.85);
  softInWater(sheavePost, 0.85);
  boatGroup.add(boatParts, standard492(), pins492(), sheavePost);

  const tongueGroup = tongue492();
  boatGroup.add(tongueGroup);

  const leverGroup = lever492();
  leverGroup.position.set(K492.F0[0], K492.F0[1], 0);
  boatGroup.add(leverGroup);

  // 검사 표식: 받침점·지렛대 끝(빈 그룹, 둘 다 z 0)
  const fulcrumMark = new THREE.Group();
  fulcrumMark.name = 'fulcrumMark';
  fulcrumMark.position.set(K492.F0[0], K492.F0[1], 0);
  markPin(fulcrumMark);
  boatGroup.add(fulcrumMark);
  const leverEndMark = new THREE.Group();
  leverEndMark.name = 'leverEndMark';
  leverEndMark.position.set(K492.E0[0] - K492.F0[0], K492.E0[1] - K492.F0[1], 0);
  markPin(leverEndMark);
  leverGroup.add(leverEndMark);

  // 밧줄 매듭(지렛대 끝 고리 가운데)
  const knot = mesh(new THREE.SphereGeometry(0.03, 18, 14), rubber({ color: 0xf0e2b8 }));
  knot.name = 'ropeKnot';
  knot.position.copy(leverEndMark.position);
  markAnchor(knot, [0, 0, 0], { of: 'ropeKnot' });
  leverGroup.add(knot);

  // 작은 도르래
  const sheave = sheave492();
  sheave.position.set(K492.SHEAVE[0], K492.SHEAVE[1], 0);
  boatGroup.add(sheave);

  // 당김 손잡이
  const handle = new THREE.Group();
  handle.name = 'handle';
  const hk = mesh(new THREE.SphereGeometry(0.026, 16, 12), rubber({ color: 0xf0e2b8 }));
  hk.name = 'handleKnot';
  const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15, 20);
  barGeo.rotateZ(Math.PI / 2);
  const bar = mesh(barGeo, paint(0xf2b619));
  bar.name = 'handleBar';
  bar.position.y = -0.03;
  handle.add(hk, bar);
  markAnchor(handle, [0, 0, 0], { of: 'handle' });
  boatGroup.add(handle);

  // 당김 밧줄(보트 로컬 z 0)
  const rope = new Rope(0.012);
  rope.group.name = 'rope';
  boatGroup.add(rope.group);
  let ropeTinted = false;

  // 화살표 둘(보트 로컬)
  const pullArrow = arrow('pullArrow', v(1.84, -0.95, 0.1), v(1.84, -1.25, 0.1), 0xd8432f);
  const dropArrow = arrow('dropArrow', v(-0.55, -1.15, 0.36), v(-0.55, -1.5, 0.36), 0x2f86e0);
  boatGroup.add(pullArrow, dropArrow);

  // ── 갈고리 묶음(세계) · 매단 줄 넷 ──
  const hookGroup = hook492();
  g.add(hookGroup);

  const falls = new THREE.Group();
  falls.name = 'falls';
  const fallMat = rubber({ color: 0xeadcb0 });
  const fallGeo = new THREE.CylinderGeometry(0.01, 0.01, 1, 8);
  const fallList: THREE.Mesh[] = [];
  for (const dx of [-0.06, 0.06]) {
    for (const dz of [-0.05, 0.05]) {
      const m = mesh(fallGeo, fallMat);
      m.position.x = -0.5 + dx;
      m.position.z = dz;
      m.castShadow = false;
      falls.add(m);
      fallList.push(m);
    }
  }
  g.add(falls);

  // ── 물 튀김 ──
  const splash = new THREE.Group();
  splash.name = 'splash';
  const splashGeo = new THREE.SphereGeometry(0.03, 14, 12);
  const splashMat = glow(0x2f8fff, 0.8);
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const m = mesh(splashGeo, splashMat);
    m.name = 'splashDrop';
    m.castShadow = false;
    m.visible = false;
    setMM(m, { kind: 'flow' });
    splash.add(m);
    drops.push(m);
  }
  setMM(splash, { kind: 'flow' });
  g.add(splash);

  // ── 이름표 열하나(표 그대로) ──
  g.add(
    leaderTo(tag('도르래 장치', v(-1.2, 2.82, 0.3)), 'block'),
    leaderTo(tag('갈고리', v(0.14, 2.46, 0.3)), 'hook'),
    leaderTo(tag('혀', v(-1.2, 2.5, 0.3)), 'tongue'),
    leaderTo(tag('지렛대 눈', v(-1.3, 1.95, 0.3)), 'eye'),
    leaderTo(tag('기둥', v(-0.9, 1.5, 0.3)), 'standard'),
    leaderTo(tag('받침점 핀', v(0.22, 2.12, 0.3)), 'fulcrumPin'),
    leaderTo(tag('지렛대', v(0.46, 1.8, 0.3)), 'leverBody'),
    leaderTo(tag('밧줄', v(0.98, 1.76, 0.3)), 'rope'),
    leaderTo(tag('당김 손잡이', v(1.62, 1.62, 0.3)), 'handle'),
    leaderTo(tag('보트', v(-1.66, 1.12, 0.3)), 'boat'),
    leaderTo(tag('바닷물', v(-1.55, 0.29, 0.5)), 'seaEdge')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let st = state492(0);
  const apply = (): void => {
    st = state492(t);
    boatGroup.position.set(K492.P0[0], K492.P0[1] + st.B, 0);
    tongueGroup.rotation.z = -st.gam;
    leverGroup.rotation.z = st.lam;
    hookGroup.position.set(-0.5, K492.HOOK_Y0 + st.K, 0);

    // 매단 줄: 아래 끝 = 나무통 윗면 − 0.01, 위 끝 = 들보 밑면 + 0.005
    const yb = K492.HOOK_Y0 + st.K + 0.51;
    const yt = 3.105;
    for (const m of fallList) {
      m.scale.y = yt - yb;
      m.position.y = (yt + yb) / 2;
    }

    // 밧줄·손잡이·도르래: 줄 길이 일정
    rope.setPath(ropeAround({ p: st.E }, [{ c: [K492.SHEAVE[0], K492.SHEAVE[1]], r: 0.08, ccw: false }], { p: [K492.HAND_X, st.yh] }));
    if (!ropeTinted) {
      rope.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh === true) (m.material as THREE.MeshStandardMaterial).color.set(0xf0e2b8);
      });
      ropeTinted = true;
    }
    handle.position.set(K492.HAND_X, st.yh, 0);
    sheave.rotation.z = -st.dLen / 0.08;

    // 화살표
    const tc = st.tc;
    pullArrow.visible = (tc >= 1 && tc < 3) || (tc >= 7.6 && tc < 8.6);
    dropArrow.visible = tc >= 2.4 && tc < 3.4;

    // 물 튀김(시간 t 만의 함수)
    const tau = tc - 2.75;
    const on = tau >= 0 && tau <= 0.8;
    for (let i = 0; i < 8; i++) {
      const m = drops[i]!;
      if (!on) {
        m.visible = false;
        continue;
      }
      const k = tau / 0.8;
      const x = i < 4 ? -1.3 - (0.1 + 0.08 * i) * k : 1.66 + (0.06 + 0.04 * (i - 4)) * k;
      const y = 0.44 + (1.0 + 0.2 * (i % 4)) * tau - 2.2 * tau * tau;
      if (y <= 0.44) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(x, y, 0.35);
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.15, 1.95, 5.2], target: [0.14, 1.7, 0] },
    notes: () => {
      const tc = st.tc;
      return [
        {
          label: '지금',
          value:
            tc < 1 ? '매달려 있음 — 눈이 혀를 잠금'
            : tc < 2.4 ? '밧줄을 당겨 눈이 혀에서 빠짐'
            : tc < 3.4 ? '혀가 젖혀지고 보트가 물에 내려앉음'
            : tc < 5.2 ? '갈고리가 혀끝에서 빠져나감'
            : tc < 6.9 ? '혀와 지렛대가 제자리로 돌아감'
            : tc < 7.6 ? '보트가 떨어져 물에 떠 있음'
            : tc < 12.3 ? '다시 걸기 — 혀를 들고 갈고리를 끼운 뒤 눈을 씌움'
            : tc < 13.6 ? '보트를 끌어 올림'
            : '매달려 있음 — 눈이 혀를 잠금'
        },
        { label: '지렛대 각', value: st.lamDeg.toFixed(1) + '° (20° 를 넘으면 눈이 빠짐)' },
        { label: '혀가 젖혀진 각', value: st.gamDeg.toFixed(0) + '°' },
        { label: '메모', value: '무게가 걸린 채로도 작은 힘으로 풀 수 있다 — 밧줄은 눈만 혀끝에서 빼 주고, 혀를 젖히는 것은 보트의 무게이다' },
        { label: '메모', value: '같은 장치가 보트 양 끝에 하나씩 있어 함께 당긴다(모형은 한쪽 끝만). 보트·물·들보·손잡이는 보충' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}

/** 평면 둘을 한 지오메트리로(위치·법선·uv 만) */
function mergePlanes(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const A = a.toNonIndexed();
  const B = b.toNonIndexed();
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const x = A.getAttribute(name);
    const y = B.getAttribute(name);
    const arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array as Float32Array, 0);
    arr.set(y.array as Float32Array, x.array.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, x.itemSize));
  }
  a.dispose();
  b.dispose();
  A.dispose();
  B.dispose();
  return out;
}
