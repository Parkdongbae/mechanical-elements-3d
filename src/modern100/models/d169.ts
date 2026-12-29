// 169 자동차 문 걸쇠 — 바닥 틀 위 평면도. 고리는 문틀에 고정, 걸쇠 본체는 문짝 위(경첩 주레 돈다).
// 문이 닫히면 고리가 갈퀴 입으로 들어와 갈퀴(반달판)를 돌려 삼키고, 멈춤쇠(갈퀴 띠 위 호 조각)가
// 되돌림을 막는다. 해제 레버가 열리면 멈춤쇠가 들려 갈퀴가 되돌아간다. 설계표 169.md · 식 k169.ts.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k169';

const DEG = Math.PI / 180;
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

/** 평면에 눕힌 힘 화살표(머리가 −z, 묶음 rotation.z 로 방향 바꿈) */
function makeArrow169(name: string, color: number, len: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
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
  grp.rotation.x = -Math.PI / 2; // 세로 화살표를 평면에 눕힌다(머리가 −z)
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
  return grp;
}

export default function buildD169(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matClaw = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matDetent = paint(0xd8362f, { roughness: 0.4, metalness: 0.1 });

  // ───────────── 문틀 · 고리 다리 · 고리 끝(고정) ─────────────
  const frame = named(mesh(boxGeo(-0.3, -0.245, 0.18, 0.3, 0.15, 0.62), matFrame), 'frame');
  const strikerLeg = named(mesh(boxGeo(-0.245, -0.185, 0.19, 0.24, 0.4, 0.44), matSteel), 'strikerLeg');
  const striker = named(mesh(boxGeo(-0.185, -0.145, 0.19, 0.29, 0.4, 0.44), matSteel), 'striker');
  g.add(frame, strikerLeg, striker);

  // ───────────── 경첩 핀(고정) — r 0.0095: 문짝 모서리에 파묻는 깊이를 0.01 아래로 ─────────────
  const hingePin = named(mesh(cylGeo('y', 0.0095, 0.18, 0.24, K.HINGE[0], K.HINGE[1]), matSteel), 'hingePin');
  g.add(hingePin);
  setMM(frame, { kind: 'block' });
  setMM(strikerLeg, { kind: 'block' });
  setMM(striker, { kind: 'block' });
  setMM(hingePin, { kind: 'block' });

  // ───────────── 문 묶음(doorG — 힌지 주레 +α, 문 끝이 +z로 벌어짐) ─────────────
  const doorG = named(new THREE.Group(), 'doorG');
  doorG.position.set(K.HINGE[0], 0, K.HINGE[1]);
  const doorSlab = named(mesh(boxGeo(-0.54, 0.0, 0.18, 0.22, -0.09, 0.09), matFrame), 'doorSlab');
  const latchBody = named(
    mesh(
      merge([
        boxGeo(-0.2, -0.18, 0.22, 0.3, -0.05, 0.13),
        boxGeo(-0.54, -0.18, 0.22, 0.3, 0.1, 0.13),
        boxGeo(-0.54, -0.18, 0.22, 0.3, -0.05, -0.02)
      ]),
      matBody
    ),
    'latchBody'
  );
  // 갈퀴 걸치축 핀 — 문짝 위에 서서 갈퀴 허브를 받는다(윗면이 허브 밑면 0.305 에 0.01 묻힘)
  const clawPin = named(mesh(cylGeo('y', 0.012, 0.2195, 0.315, -0.4, 0.05), matSteel), 'clawPin');
  doorG.add(doorSlab, latchBody, clawPin);
  setMM(doorG, { kind: 'lever' });
  g.add(doorG);

  // ───────────── 갈퀴(반달판 — 걸치축 로컬 x 0.346 을 기준으로 두레. 벽 윗면 0.3 위 0.005 에 뜬다) ─────────────
  const clawG = named(new THREE.Group(), 'clawG');
  clawG.position.set(-0.4, 0.33, 0.05);
  clawG.rotation.x = -Math.PI / 2; // 로컬 압출축(z) → 세계 높이(y)
  const clawShGeo = extrude(annularSector(0.29, 0.32, -130 * DEG, 130 * DEG), 0.05);
  const tooth = boxGeo(-0.02, 0.02, -0.02, 0.02, -0.025, 0.025);
  tooth.translate(-0.2083, 0.2396, 0);
  const hub = cylGeo('z', 0.045, -0.025, 0.025, 0, 0);
  const arm = boxGeo(0.03, 0.3, -0.02, 0.02, -0.025, 0.025); // 허브—테 잇는 팔(+x 쪽, 벽 위를 지난다)
  const claw = named(mesh(merge([clawShGeo, tooth, hub, arm]), matClaw), 'claw');
  clawG.add(claw);
  setMM(clawG, { kind: 'lever' });
  doorG.add(clawG);

  // ───────────── 멈춤쇠(갈퀴 띠 위 호 조각 — 레버가 열리면 들림) ─────────────
  const detentG = named(new THREE.Group(), 'detentG');
  detentG.position.set(-0.4, 0.375, 0.05);
  detentG.rotation.x = -Math.PI / 2;
  const detentGeo = extrude(annularSector(0.325, 0.355, 120 * DEG, 175 * DEG), 0.035);
  detentGeo.translate(0, 0, -0.0025); // 내린 자리(0.375)에서 갈퀴 띠 윗면 0.355 에 얹히게
  const detent = named(mesh(detentGeo, matDetent), 'detent');
  detentG.add(detent);
  setMM(detentG, { kind: 'lever' });
  doorG.add(detentG);

  // ───────────── 해제 레버 ─────────────
  const releaseG = named(new THREE.Group(), 'releaseG');
  releaseG.position.set(-0.54, 0.3, -0.035); // 판 밑면이 걸쇠 본체 안벽 윗면(0.3)에 얹힌다
  releaseG.rotation.x = -Math.PI / 2;
  const leverGeo = merge([boxGeo(-0.06, 0.03, -0.025, 0.025, 0, 0.05), cylGeo('z', 0.01, 0.05, 0.09, 0, 0)]);
  const releaseLever = named(mesh(leverGeo, matDetent), 'releaseLever');
  releaseG.add(releaseLever);
  setMM(releaseG, { kind: 'lever' });
  doorG.add(releaseG);

  // ───────────── 표식 화살표 ─────────────
  const closeArrow = makeArrow169('closeArrow', 0x2f7fd8, 0.1); // 고리가 입으로 들어가는 방향(−z)
  closeArrow.position.set(-0.115, 0.26, 0.32);
  closeArrow.visible = false;
  g.add(closeArrow);
  const lockArrow = makeArrow169('lockArrow', 0xf08c1e, 0.07); // 멈춤쇠 위
  lockArrow.position.set(-0.168, 0.5, 0.24);
  lockArrow.visible = false;
  g.add(lockArrow);

  // ───────────── 지시선 끝 표식(눕힌 메시의 로컬은 세계 (x, z, −y)) ─────────────
  const tFrame = addTip('t_frame', frame, -0.27, 0.3, 0.55);
  const tStriker = addTip('t_striker', striker, -0.165, 0.29, 0.42);
  const tDoor = addTip('t_door', doorSlab, -0.3, 0.22, 0.0);
  const tBody = addTip('t_body', latchBody, -0.2, 0.3, 0.115);
  const tClaw = addTip('t_claw', claw, -0.196, -0.2337, 0.025);
  const tTooth = addTip('t_tooth', claw, -0.19, 0.225, 0.025); // 이의 보이는 안쪽 절반(멈춤쇠 밖)
  const tDetent = addTip('t_detent', detent, -0.2884, 0.18, 0.0);
  const tLever = addTip('t_lever', releaseLever, -0.04, 0, 0.025);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    onDoor: boolean;
  }
  // 자리는 닫힌 자세의 세계 좌표를 doorG 로컬(세계 − (0.52, 0, 0.37))로 옮긴 것
  const TAGS: TagDef[] = [
    { st: 0, text: '문틀', target: tFrame, k: 0.55, x: -0.26, y: 0.45, z: 0.72, onDoor: false },
    { st: 0, text: '고리', target: tStriker, k: 0.55, x: -0.3, y: 0.42, z: 0.32, onDoor: false },
    { st: 0, text: '문', target: tDoor, k: 0.55, x: -0.17, y: 0.6, z: -0.09, onDoor: true },
    { st: 1, text: '갈퀴', target: tClaw, k: 0.5, x: -0.67, y: 0.55, z: 0.1, onDoor: true },
    { st: 1, text: '고리', target: tStriker, k: 0.5, x: -0.3, y: 0.42, z: 0.32, onDoor: false },
    { st: 1, text: '걸쇠 본체', target: tBody, k: 0.5, x: -0.42, y: 0.55, z: 0.21, onDoor: true },
    { st: 2, text: '갈퀴 이', target: tTooth, k: 0.46, x: -0.57, y: 0.5, z: -0.31, onDoor: true },
    { st: 2, text: '멈춤쇠', target: tDetent, k: 0.46, x: -0.95, y: 0.5, z: -0.12, onDoor: true },
    { st: 2, text: '해제 레버', target: tLever, k: 0.46, x: -0.55, y: 0.45, z: -0.13, onDoor: true }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader169');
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
    (d.onDoor ? doorG : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let doorV = 0;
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
      u = doorV / 100;
      v = u < curU - 1e-4 ? 1 : 0; // 조작으로 문을 열면 해제 레버를 연 것으로 그린다(정지 중에도 바로)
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
    const a = K.doorAngle(u);
    const claw = K.clawAngle(u);

    doorG.rotation.y = a * DEG;
    clawG.rotation.z = -claw * DEG; // 평면 기울임 뒤 세계 회전 = 위에서 본 화면 기준 반시계(삼키는 방향)
    detentG.position.y = 0.375 + K.detentLift(v);
    releaseG.rotation.z = -K.LEV_MAX * v * DEG;

    closeArrow.visible = curDu > 1e-4;
    lockArrow.visible = K.detentLift(v) < 0.0175 && u > 0.8; // v<0.5 이고 u>0.8 (시트 표시 조건)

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
    out.push({ label: '문 각', value: `${K.doorAngle(u).toFixed(1)}°` });
    out.push({ label: '갈퀴 각', value: `${K.clawAngle(u).toFixed(1)}°` });
    out.push({ label: '잠김', value: u > 0.8 ? '잠김' : '안 잠김' });
    const phase = manual
      ? curDu > 1e-4
        ? '닫히는 중'
        : curDu < -1e-4
          ? '풀리는 중'
          : u > 0.98
            ? '잠김'
            : u < 0.02
              ? '열림'
              : '멈춤'
      : c < 1.5
        ? '닫히는 중'
        : c < 2.5
          ? '잠김'
          : c < 3.6
            ? '풀리는 중'
            : '열림';
    out.push({ label: '단계', value: phase });
    const principle = [
      '문이 닫히면 고리가 갈퀴 입으로 들어가요.',
      '고리가 갈퀴를 밀어 돌리면 갈퀴가 고리를 삼켜요.',
      '멈춤쇠가 갈퀴의 이를 붙잡아 문을 당겨도 안 열려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '잠금 두 단계(예비 −13°, 완전 −35°)는 보기 쉽게 크게 그렸어요.' });
    out.push({ label: '메모', value: '갈퀴를 본체 테 위에 얹혀 돌게 그렸고(실물은 하우징 안에 파묻힘), 갈퀴·멈춤쇠의 복귀 용수철은 생략했어요(돌아가는 것으로만 보여요).' });
    out.push({ label: '메모', value: '재사용형 잠금의 해제 레버를 그렸어요 — 일회용은 레버가 없어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '문을 닫으면 고리가 갈퀴 입으로 들어가요.', view: { pos: [0.17, 1.35, 0.5], target: [0.17, 0, 0.45] } },
      { id: 'claw', label: '갈퀴', hint: '고리가 갈퀴를 밀어 돌리면 갈퀴가 고리를 삼켜요.', view: { pos: [-0.13, 1.05, 0.36], target: [-0.13, 0, 0.34] } },
      { id: 'lock', label: '잠김', hint: '멈춤쇠가 갈퀴의 이를 붙잡아 문을 당겨도 안 열려요.', view: { pos: [-0.14, 0.75, 0.3], target: [-0.14, 0, 0.27] } }
    ],
    setStage,
    controls: [{ id: 'door', label: '문', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { door: 0 } },
      { label: '반', values: { door: 50 } },
      { label: '닫기', values: { door: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'door') return;
      manual = true;
      blend = null;
      doorV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: doorV / 100, t0: tm };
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
    view: { pos: [0.17, 1.35, 0.5], target: [0.17, 0, 0.45] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
