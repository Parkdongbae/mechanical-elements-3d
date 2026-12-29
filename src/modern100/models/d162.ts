// 162 케이블 타이 — 꼬리를 당기면 띠가 머리 슬롯을 지나 루프가 줄어들고, 이가 혀에 걸려 한쪽으로만 지나간다.
// 띠의 이는 머리 속 혀와 맞물린 것으로, 옆모습이라 혀·레버를 꼬리보다 한 장 앞(z 0.075~)에 떼어 그렸다. 풀림은 해제 레버가 열릴 때만(재사용형).
// 설계표 docs/modern100-sheets/162.md · 식 kit/k162.ts. 머리는 잡는 손 대신 기둥에 고정. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, circlePts, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k162';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** 힘 화살표(d151 과 같은 모양) — dir 1 이면 위로, −1 이면 아래로 */
function makeArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  if (dir < 0) head.geometry.rotateX(Math.PI);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number, dir: 1 | -1): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = dir * (s / 2);
  head.scale.set(1, h, 1);
  head.position.y = dir * (s + h / 2);
}

/** 꼬리 실루엣 — 왼쪽 모서리 곧음, 오른쪽 모서리에 이(피치 0.018, 골 x −0.038, 끝 x −0.032 → 돌기 0.006), 길이 0.26 (y 0 → −0.26) */
function tailShape(): THREE.Shape {
  const pts: [number, number][] = [[-0.062, 0], [-0.038, 0]];
  const n = Math.floor(0.26 / K.PITCH);
  for (let k = 0; k < n; k++) {
    const y = -(k * K.PITCH);
    pts.push([-0.032, y - 0.006], [-0.038, y - K.PITCH]);
  }
  pts.push([-0.062, -0.26]);
  return shapeFrom(pts);
}

export default function buildD162(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matDark = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBand = paint(0xd9d9d9, { roughness: 0.4, metalness: 0 });
  const matCable = paint(0x6b5b45, { roughness: 0.5, metalness: 0 });
  const matPawl = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matLever = paint(0xd8362f, { roughness: 0.4, metalness: 0.1 });

  // ───────────── 머리(한 덩이: 두 벽 + 슬롯 탭 + 앞돌출판 + 축받침 다리) · 기둥(고정) ─────────────
  const headGeo = merge([
    boxGeo(-0.145, -0.095, 0.44, 0.58, -0.05, 0.05),
    boxGeo(-0.005, 0.045, 0.44, 0.58, -0.05, 0.05),
    boxGeo(-0.14, -0.06, 0.5, 0.58, 0.05, 0.075),
    boxGeo(-0.06, -0.03, 0.53, 0.58, 0.05, 0.075), // 축받침 다리 — 혀·레버 축을 머리에 붙임
    boxGeo(-0.03, -0.005, 0.447, 0.53, -0.02, 0.02) // 탭: 아래 0.447 — 느슨 루프 윗점 0.446에 닿지 않게
  ]);
  const head = named(mesh(headGeo, matDark), 'head');
  const pillar = named(mesh(boxGeo(-0.165, -0.145, 0.18, 0.44, -0.08, -0.03), matDark), 'pillar');
  g.add(head, pillar);

  // ───────────── 띠 묶음(bandG — 루프 + 꼬리 한 몸) ─────────────
  const bandG = named(new THREE.Group(), 'bandG');
  const ringSh = shapeFrom(circlePts(K.LOOP_R0, 64));
  ringSh.holes.push(circlePath(0, 0, K.LOOP_R0 - K.BAND_T));
  const bandLoop = named(mesh(extrude(ringSh, 0.04), matBand), 'bandLoop');
  bandLoop.position.set(K.LC[0], K.LC[1], 0);
  const bandTail = named(mesh(extrude(tailShape(), 0.04), matBand), 'bandTail');
  bandG.add(bandLoop, bandTail);
  setMM(bandG, { kind: 'block' });
  g.add(bandG);

  // ───────────── 묶음(가닥 3 — 띠 안면에 내접) ─────────────
  const bundleG = named(new THREE.Group(), 'bundleG');
  const cables: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const c = named(mesh(cylGeo('z', K.CABLE_R, -0.145, 0.145, 0, 0), matCable), `cable${k}`);
    bundleG.add(c);
    cables.push(c);
  }
  setMM(bundleG, { kind: 'block' });
  g.add(bundleG);

  // ───────────── 혀(앞돌출판 축 두레) ─────────────
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(-0.03, 0.55, 0.075);
  const pawlGeo = merge([boxGeo(-0.02, 0, -0.09, 0, 0, 0.02), cylGeo('z', 0.006, 0, 0.025, 0, 0)]);
  const pawl = named(mesh(pawlGeo, matPawl), 'pawl');
  pawlG.add(pawl);
  setMM(pawlG, { kind: 'lever' });
  g.add(pawlG);

  // ───────────── 해제 레버(혀 앞 축 두레) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(-0.03, 0.565, 0.095);
  const leverGeo = merge([boxGeo(-0.012, 0, -0.085, 0, 0.005, 0.025), cylGeo('z', 0.006, -0.02, 0.025, 0, 0)]);
  const releaseLever = named(mesh(leverGeo, matLever), 'releaseLever');
  leverG.add(releaseLever);
  setMM(leverG, { kind: 'lever' });
  g.add(leverG);

  // ───────────── 흐름 화살표 ─────────────
  const pullArrow = makeArrow('pullArrow', 0x2f7fd8, 1); // 조임(위로)
  pullArrow.position.set(0.02, 0.6, 0.3);
  pullArrow.visible = false;
  g.add(pullArrow);
  const clickArrow = makeArrow('clickArrow', 0xe08a2f, -1); // 걸림(혀 위, 아래로)
  clickArrow.position.set(0.06, 0.58, 0.3);
  clickArrow.visible = false;
  g.add(clickArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tHead = addTip('t_head', head, -0.08, 0.55, 0.05);
  const tLoop = addTip('t_loop', bandLoop, -0.133, 0, 0);
  const tTail = addTip('t_tail', bandTail, -0.045, -0.16, 0);
  addTip('t_cable', cables[1]!, 0, 0, 0.145);
  const tPawl = addTip('t_pawl', pawl, -0.01, -0.03, 0.01);
  const tLever = addTip('t_lever', releaseLever, -0.006, -0.04, 0.01);
  const tBundle = addTip('t_bundle', cables[0]!, 0, 0, -0.145);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '머리', target: tHead, k: 0.55, x: 0.34, y: 0.76, z: 0.5 },
    { st: 0, text: '루프', target: tLoop, k: 0.55, x: -0.42, y: 0.42, z: 0.5 },
    { st: 0, text: '꼬리', target: tTail, k: 0.55, x: 0.4, y: 0.6, z: 0.5 },
    { st: 1, text: '이(띠)', target: tTail, k: 0.5, x: -0.2, y: 0.64, z: 0.45 },
    { st: 1, text: '혀', target: tPawl, k: 0.5, x: 0.26, y: 0.44, z: 0.45 },
    { st: 1, text: '슬롯', target: tHead, k: 0.5, x: -0.22, y: 0.5, z: 0.45 },
    { st: 2, text: '혀', target: tPawl, k: 0.46, x: -0.12, y: 0.66, z: 0.12 },
    { st: 2, text: '해제 레버', target: tLever, k: 0.46, x: 0.12, y: 0.7, z: 0.12 },
    { st: 2, text: '묶음', target: tBundle, k: 0.46, x: -0.2, y: 0.44, z: 0.12 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader162');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let tightenV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let curDu = 0;

  const apply = (): void => {
    let u: number;
    let v: number;
    if (manual) {
      u = tightenV / 100;
      v = curDu < -1e-4 ? 1 : 0; // 조작으로 줄일 때는 해제 레버를 연 것으로 그린다
    } else if (blend === null) {
      u = K.uAt(tm);
      v = K.vAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
        v = K.vAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
        v = K.vAt(tm) * k;
      }
    }
    curDu = u - curU;
    curU = u;
    const r = K.loopR(u);
    const free = K.freeLen(u);
    const saw = K.pawlSaw(u);

    bandLoop.scale.set(r / K.LOOP_R0, r / K.LOOP_R0, 1);
    bandTail.position.y = 0.58 + free; // 단면이 윗점(로컬 y 0)에서 아래로 0.26 늘어지므로 윗면 = 머리 윗면 + 빠진 끝
    const centers = K.cableCenters(u);
    for (let k = 0; k < cables.length; k++) {
      cables[k]!.position.set(centers[k]![0], centers[k]![1], 0);
    }
    const lifting = v * K.PAWL_BACK; // 레버가 열린 만큼 혀가 비켜든다(시트 식 −14°·v)
    pawlG.rotation.z = (curDu > 1e-4 ? saw : lifting) * K.DEG;
    leverG.rotation.z = -K.LEV_MAX * v * K.DEG;

    const tightening = curDu > 1e-4;
    pullArrow.visible = tightening;
    if (pullArrow.visible) setArrow(pullArrow, 0.1, 1);
    clickArrow.visible = tightening && saw > 0.75 * K.PAWL_MAX;
    if (clickArrow.visible) setArrow(clickArrow, 0.07, -1);

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '루프 지름', value: `${(2 * K.loopR(u)).toFixed(3)}칸` });
    out.push({ label: '빠진 끝', value: `${K.freeLen(u).toFixed(3)}칸` });
    out.push({ label: '걸린 이', value: `${(K.travel(u) / K.PITCH).toFixed(1)} 잇수` });
    const phase = manual
      ? curDu > 1e-4
        ? '조이는 중'
        : curDu < -1e-4
          ? '풀리는 중(레버)'
          : u > 0.98
            ? '잡힘'
            : u < 0.02
              ? '평상'
              : '멈춤'
      : c < 1.5
        ? '조이는 중'
        : c < 2.5
          ? '잡힘'
          : c < 3.6
            ? '풀리는 중'
            : '평상';
    out.push({ label: '단계', value: phase });
    const principle = [
      '꼬리를 당기면 띠의 이가 혀를 쓸려 넘어가 루프가 줄어들어요.',
      '거꾸로 당기면 혀의 곧은 면이 이를 막아 풀리지 않아요.',
      '해제 레버를 들면 혀가 비켜서 거꾸로도 풀려요(재사용형).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '루프 줄어든 크기와 이 수는 보기 쉽게 과장했어요. 혀는 옆모습이라 꼬리보다 한 장 앞에 떼어 그렸어요.' });
    out.push({ label: '메모', value: '묶음은 느슨해도 띠 안에 삼각형으로 붙어 있어요(반복 자세 단순화).' });
    out.push({ label: '메모', value: '재사용형(해제 레버)을 골랐어요 — 일회용은 레버가 없어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '꼬리를 당기면 띠가 머리를 지나며 루프가 줄어들어요.', view: { pos: [0.0, 0.5, 1.9], target: [-0.03, 0.38, 0] } },
      { id: 'head', label: '머리 속', hint: '띠의 이가 혀를 쓸려 넘어가고, 거꾸로는 곧은 면이 막아요.', view: { pos: [0.25, 0.62, 0.9], target: [-0.02, 0.5, 0] } },
      { id: 'lock', label: '잠김', hint: '해제 레버를 들면 혀가 비켜서 거꾸로도 풀려요(재사용형).', view: { pos: [0.2, 0.62, 0.6], target: [-0.045, 0.52, 0] } }
    ],
    setStage,
    controls: [{ id: 'tighten', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '느슨', values: { tighten: 0 } },
      { label: '반', values: { tighten: 50 } },
      { label: '꽉', values: { tighten: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'tighten') return;
      manual = true;
      blend = null;
      tightenV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: tightenV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.0, 0.5, 1.9], target: [-0.03, 0.38, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
