// signal-beacon-model 봉수대 속 들여다보기(봉수 기둥 묶음 1/3 — 왜 · 누가·언제 · 어떻게 만들었나).
// 둥근 받침 위 산꼭대기(흙 둔덕) + 바닷가 봉수의 높은 대(연대) + 아궁이 다섯 + 지키는 사람(봉군) 5명. 뒤에는 남아 있는 봉수대 사진.
// 조작: 바닷가/안쪽 봉수 바꾸기(연대를 떼면 아궁이만 남음), 낮(연기)/밤(불빛), 떼어 보기(연대·아궁이를 벌림, 이름표),
// 「10일마다 바꾸어 지켜요」(5명이 새 5명과 자리를 바꿈). 크기는 값 표에 근거가 없어 꼬리표 「크기는 실제와 달라요」.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type TagBag, Exp, addStation, statusLine, light, hangPhoto, panelPhotos, roundPlinth, frontView, ease, A_COLOR, type Status } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { Explode } from '../../../../shared/explode';
import type { Part } from './index';

const T = TEXT.beaconModel;
const SLOT = SLOTS['signal-beacon-model']!;
const TOP = 0.62; // 받침 윗면
const MOUND_H = 0.32;
const YD_H = 0.46; // 연대 높이
const CH_H = 0.26; // 아궁이(굴뚝) 높이
const CH_X = [-0.2, -0.1, 0, 0.1, 0.2];

/** 사람 다섯을 한 메시로(얼굴 없는 인형, 키 h) */
function guardsGeo(spots: [number, number][], h: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const s = h / 1.7;
  for (const [x, z] of spots) {
    const head = new THREE.SphereGeometry(0.11 * s, 10, 8);
    head.translate(x, 1.58 * s, z);
    const body = new THREE.CapsuleGeometry(0.17 * s, 0.42 * s, 3, 8);
    body.translate(x, 1.13 * s, z);
    const legs = new THREE.CapsuleGeometry(0.12 * s, 0.7 * s, 3, 8);
    legs.translate(x, 0.42 * s, z);
    parts.push(head.toNonIndexed(), body.toNonIndexed(), legs.toNonIndexed());
  }
  return mergeGeometries(parts, false)!;
}

export function buildBeaconModel(c: Ctx, tags: TagBag): Part {
  const [X, Z] = SLOT.pos;
  roundPlinth(c, X, Z, 1.25, TOP);
  const G = new THREE.Group();
  G.position.set(X, TOP, Z);
  c.kit.root.add(G);

  // 산꼭대기(흙 둔덕, 위가 평평) — 정적이 아니라 모형 묶음(떼어 보기 이름표 「산」)
  const moundGeo = new THREE.CylinderGeometry(0.6, 1.02, MOUND_H, 28, 2);
  const mp = moundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const z = mp.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.7) {
      const a = Math.atan2(z, x);
      const k = 1 + 0.06 * Math.sin(a * 5) + 0.04 * Math.sin(a * 11 + 1);
      mp.setX(i, x * k);
      mp.setZ(i, z * k);
    }
  }
  moundGeo.computeVertexNormals();
  const mound = new THREE.Mesh(moundGeo, c.M.grass);
  mound.position.y = MOUND_H / 2;
  G.add(mound);

  // 연대(바닷가 봉수의 높은 대): 돌을 쌓은 네모뿔대 + 돌 줄눈 띠
  const ydGeo = new THREE.CylinderGeometry(0.34, 0.46, YD_H, 4, 3);
  ydGeo.rotateY(Math.PI / 4);
  const yd = new THREE.Group();
  const ydBody = new THREE.Mesh(ydGeo, c.M.stone);
  ydBody.position.y = YD_H / 2;
  yd.add(ydBody);
  for (let k = 1; k < 4; k++) {
    const w = 0.92 - k * 0.06;
    const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.012, w * 0.72), c.M.stoneDark);
    band.position.y = (YD_H * k) / 4;
    yd.add(band);
  }
  yd.position.y = MOUND_H;
  G.add(yd);

  // 아궁이 다섯(굴뚝 줄) + 불꽃·연기 — 연대 위(바닷가) 또는 둔덕 위(안쪽). lift = 높이 바꾸기, chim = 떼어 보기 부품
  const lift = new THREE.Group();
  G.add(lift);
  const chim = new THREE.Group();
  lift.add(chim);
  const chGeos: THREE.BufferGeometry[] = [];
  for (const dx of CH_X) {
    const g = new THREE.CylinderGeometry(0.035, 0.045, CH_H, 10);
    g.translate(dx, CH_H / 2, 0);
    chGeos.push(g);
  }
  const plate = new THREE.BoxGeometry(0.5, 0.03, 0.14);
  plate.translate(0, 0.015, 0);
  chGeos.push(plate.toNonIndexed());
  chim.add(new THREE.Mesh(mergeGeometries(chGeos.map((g) => (g.index ? g.toNonIndexed() : g)), false)!, c.M.stoneDark));
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 1, 8), c.M.fire, 5);
  flames.frustumCulled = false;
  chim.add(flames);
  const PUFF = 4;
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6), c.M.smoke, 5 * PUFF);
  smoke.frustumCulled = false;
  chim.add(smoke);
  const fireMark = new THREE.Object3D();
  fireMark.position.set(0.32, CH_H + 0.08, 0);
  const smokeMark = new THREE.Object3D();
  smokeMark.position.set(-0.3, CH_H + 0.36, 0);
  lift.add(fireMark, smokeMark);
  const glow = new THREE.PointLight(0xff8a2a, 0, 2.4, 1.6);
  glow.position.set(0, CH_H + 0.1, 0.2);
  chim.add(glow);

  // 지키는 사람 5명 둘(지금 지키는 무리 · 바꾸러 오는 무리)
  const spots: [number, number][] = [
    [-0.55, 0.42],
    [-0.28, 0.6],
    [0.0, 0.66],
    [0.28, 0.6],
    [0.55, 0.42]
  ];
  const gGeo = guardsGeo(spots, 0.2);
  const guardsA = new THREE.Mesh(gGeo, c.M.clothDark);
  const guardsB = new THREE.Mesh(gGeo, c.M.cloth);
  guardsA.position.y = MOUND_H - 0.02;
  guardsB.position.set(2.2, MOUND_H - 0.02, 0);
  guardsB.visible = false;
  G.add(guardsA, guardsB);

  // 사진(뒤쪽 액자 — 표에 있는 첫 장)
  hangPhoto(c, T.id, [X + 0.95, 1.75, Z - 1.6], 0, 1.0);
  light(c, [X + 1.2, 4.2, Z + 2.2], [X, TOP + 0.4, Z], { intensity: 140, angle: 0.42, color: 0xffd6b0 });
  tags.add(T.title, [X - 0.75, TOP + 1.3, Z - 1.0], { color: A_COLOR });

  // 떼어 보기: 연대는 앞으로 빼내고, 아궁이 줄은 위로 들어 올린다
  // 떼어 보기 두 묶음: 바닥 쪽(G 기준)과 아궁이 쪽(lift 기준 — 연대 높이를 따라 오르내림)
  const exA = new Explode(
    [
      { obj: mound, label: T.tags.mountain, labelOffset: [0.8, 0.05, 0.45] },
      { obj: yd, dir: [-1, 0, 0], dist: 0.85, label: T.tags.yeondae, labelOffset: [0, YD_H / 2 + 0.08, 0.3] },
      { obj: guardsA, label: T.tags.guard, labelOffset: [0.75, 0.24, 0.5] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.07 }
  );
  G.add(exA.labels);
  const exB = new Explode(
    [
      { obj: chim, dir: [0, 1, 0], dist: 0.42, label: T.tags.agungi, labelOffset: [0.46, 0, 0.1] },
      { obj: fireMark, dir: [0, 1, 0], dist: 0.42, label: T.tags.fire },
      { obj: smokeMark, dir: [0, 1, 0], dist: 0.42, label: T.tags.smoke }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.07 }
  );
  lift.add(exB.labels);
  const ex = {
    set(k: number, now = false): void {
      exA.set(k, now);
      exB.set(k, now);
    },
    update(dt: number): void {
      exA.update(dt);
      exB.update(dt);
    }
  };

  // 상태
  let coastal = true;
  let night = false;
  let swapK = -1; // −1 = 쉬는 중, 0~1 = 바꾸는 중
  let liftY = MOUND_H + YD_H;
  let st: Status | null = null;
  const m4 = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  lift.position.y = liftY;

  const setKind = (coast: boolean): void => {
    coastal = coast;
    yd.visible = coast;
    if (!coast) ex.set(0);
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: frontView(X, TOP + 0.5, Z, SLOT.yaw, 3.3, 1.1),
    build(x, p) {
      p.choices(T.kinds, (i) => {
        setKind(i === 0);
        st?.set(i === 0 ? T.coastal : T.inland, 'info');
      }, coastal ? 0 : 1);
      p.choices([T.day, T.night], (i) => {
        night = i === 1;
        st?.set(night ? T.nightNote : T.dayNote, 'info');
      }, night ? 1 : 0);
      p.slider({ label: TEXT.ui.explode, min: 0, max: 100, step: 1, value: 0, format: (v) => `${v}%`, ends: ['붙임', '떼어 냄'], onInput: (v) => ex.set(v / 100) });
      p.button(T.swap, () => {
        if (swapK >= 0) return;
        swapK = 0;
        guardsB.visible = true;
      });
      st = statusLine(p);
      st.set(night ? T.nightNote : T.dayNote, 'info');
      void x;
    },
    six: T.six,
    sixStart: 'why',
    notes: ['size'],
    more: T.more,
    update(dt) {
      ex.update(dt);
      // 없는 부품의 이름표는 숨긴다: 안쪽 봉수의 연대, 밤의 연기
      const on = exA.value > 0.15;
      const ydTag = exA.labels.children[1];
      if (ydTag) ydTag.visible = on && coastal;
      const smokeTag = exB.labels.children[2];
      if (smokeTag) smokeTag.visible = on && !night;
    },
    exit() {
      ex.set(0, true);
      setKind(true);
      st = null;
    }
  });
  // 창 안 사진(표에 있는 것 모두) — 여섯 물음 뒤에 오도록 Exp.enter 뒤에 붙인다
  const enter = exp.enter.bind(exp);
  exp.enter = (x) => {
    enter(x);
    panelPhotos(x.panel, T.id);
  };
  addStation(c, { id: T.id, title: T.title, pos: [X, Z + 0.4], exp, reach: 3.0, bubbleY: 2.1 });

  return {
    stations: 1,
    update(dt, t) {
      // 연대가 있으면 아궁이는 대 위, 없으면 둔덕 위
      liftY = ease(liftY, coastal ? MOUND_H + YD_H : MOUND_H, dt, 6);
      lift.position.y = liftY;
      // 불꽃(밤에 크게) · 연기(낮)
      for (let i = 0; i < 5; i++) {
        const fl = 0.85 + 0.15 * Math.sin(t * 11 + i * 1.7);
        const h = (night ? 0.12 : 0.045) * fl;
        m4.compose(v.set(CH_X[i]!, CH_H + h / 2, 0), q, s.set(1, h, 1));
        flames.setMatrixAt(i, m4);
        for (let k = 0; k < PUFF; k++) {
          const idx = i * PUFF + k;
          if (night) {
            smoke.setMatrixAt(idx, hide);
            continue;
          }
          const u = (t * 0.28 + k / PUFF + i * 0.17) % 1;
          const sc = 0.6 + u * 1.8;
          m4.compose(v.set(CH_X[i]! + u * 0.08, CH_H + 0.05 + u * 0.55, -u * 0.03), q, s.set(sc, sc, sc));
          smoke.setMatrixAt(idx, m4);
        }
      }
      flames.instanceMatrix.needsUpdate = true;
      smoke.instanceMatrix.needsUpdate = true;
      glow.intensity = night ? 1.6 : 0.2;
      // 바꾸어 지키기: 지금 무리는 동쪽으로 나가고 새 무리가 서쪽에서 들어온다
      if (swapK >= 0) {
        swapK = Math.min(1, swapK + dt / 2.2);
        const e = swapK * swapK * (3 - 2 * swapK);
        guardsA.position.x = -2.2 * e;
        guardsB.position.x = 2.2 * (1 - e);
        if (swapK >= 1) {
          // 새 무리가 자리를 맡고, 지금 무리를 새 무리 자리로(다음 바꾸기를 위해 이름만 서로 바꾸지 않고 색만 바꿔 둔다)
          const ma = guardsA.material;
          guardsA.material = guardsB.material;
          guardsB.material = ma;
          guardsA.position.x = 0;
          guardsB.position.x = 2.2;
          guardsB.visible = false;
          swapK = -1;
          st?.set(T.swapped, 'ok');
        }
      }
    }
  };
}
