// 171 주차 브레이크 손잡이 — 옆모습. 팔을 당기면 톱니가 걸쇠에 걸려 그 자리에 멈추고,
// 해제 단추를 누르면 걸쇠가 비켜 팔이 돌아온다. 케이블은 팔 끝과 안내 관을 잇는다.
// 설계표 171.md · 식 k171.ts. 소리: 톱니 딸깍(mdPluck).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k171';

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

export default function buildD171(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDark = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matYoke = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matTooth = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matWire = paint(0x2c343c, { roughness: 0.5, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.5, 0.5, 0.18, 0.3, -0.02, 0.16), matBase), 'base');
  const post = named(mesh(boxGeo(-0.33, -0.27, 0.3, 0.46, 0.03, 0.11), matSteel), 'post');
  const pawlPost = named(mesh(boxGeo(-0.09, -0.07, 0.3, 0.47, 0.126, 0.138), matSteel), 'pawlPost');
  const pawlPin = named(mesh(cylGeo('z', 0.008, 0.126, 0.198, -0.08, 0.47), matSteel), 'pawlPin');
  const guide = named(mesh(cylGeo('x', 0.015, 0.42, 0.46), matSteel), 'guide');
  guide.position.set(0, 0.45, 0.12);
  const motor = named(mesh(boxGeo(0.38, 0.46, 0.3, 0.325, 0.045, 0.055), matDark), 'motor');
  fixedG.add(base, post, pawlPost, pawlPin, guide, motor);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 손잡이 팔 묶음(축 두레 +a, 톱니·단추 포함) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.PIV[0], K.PIV[1], 0.03);
  const plate = named(mesh(boxGeo(0.03, 0.5, -0.02, 0.02, 0.05, 0.09), matDark), 'plate');
  leverG.add(plate);
  for (let i = 0; i < 4; i++) {
    const x0 = 0.02 + i * 0.05;
    const tooth = named(mesh(boxGeo(x0, x0 + 0.02, -0.035, -0.02, 0.05, 0.09), matTooth), `tooth${i}`);
    leverG.add(tooth);
  }
  const button = named(mesh(cylGeo('y', 0.02, 0.02, 0.06, 0.49, 0.07), matDark), 'button');
  leverG.add(button);
  setMM(leverG, { kind: 'lever' });
  g.add(leverG);

  // ───────────── 걸쇠(핀 두레 +60°·rel) ─────────────
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(-0.08, 0.47, 0.165);
  const pawlArm = named(mesh(boxGeo(-0.07, 0, -0.015, 0.015, -0.02, 0.02), matYoke), 'pawlArm');
  const pawlHook = named(mesh(boxGeo(-0.08, -0.06, -0.045, -0.015, -0.02, 0.02), matYoke), 'pawlHook');
  pawlG.add(pawlArm, pawlHook);
  setMM(pawlG, { kind: 'lever' });
  g.add(pawlG);

  // ───────────── 케이블(팔 끝 ↔ 안내 관, 매 프레임 자리·각 다시 잡음) ─────────────
  const cable = named(mesh(cylGeo('y', 0.008, -1, 1), matWire), 'cable');
  setMM(cable, { kind: 'lever' });
  g.add(cable);
  const GX = 0.425;
  const GY = 0.45;

  // ───────────── 지시선 끝 표식 ─────────────
  const tPlate = addTip('t_plate', plate, 0.3, 0.02, 0.09);
  const tTooth = addTip('t_tooth', plate, 0.03, -0.03, 0.09);
  const tButton = addTip('t_button', button, 0.49, 0.06, 0.07);
  const tPawl = addTip('t_pawl', pawlHook, -0.07, -0.02, 0);
  const tGuide = addTip('t_guide', guide, 0.44, 0, 0);
  const tMotor = addTip('t_motor', motor, 0.42, 0.31, 0.055);
  const tCable = addTip('t_cable', cable, 0, 0.35, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    onLever: boolean;
    onCable?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '손잡이', target: tPlate, k: 0.5, x: 0.25, y: 0.62, z: 0.3, onLever: true },
    { st: 0, text: '케이블', target: tCable, k: 0.5, x: 0.47, y: 0.4, z: 0.3, onLever: false, onCable: true },
    { st: 1, text: '톱니', target: tTooth, k: 0.5, x: -0.34, y: 0.36, z: 0.3, onLever: true },
    { st: 1, text: '걸쇠', target: tPawl, k: 0.5, x: -0.12, y: 0.27, z: 0.3, onLever: false },
    { st: 2, text: '모터', target: tMotor, k: 0.5, x: 0.42, y: 0.24, z: 0.3, onLever: false },
    { st: 2, text: '안내 관', target: tGuide, k: 0.5, x: 0.44, y: 0.4, z: 0.3, onLever: false },
    { st: 2, text: '끝 단추', target: tButton, k: 0.5, x: 0.48, y: 0.62, z: 0.3, onLever: true }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  // 케이블 이름표 받침 — apply() 에서 케이블 중간점을 따라간다(쉼 때 이름표 자리 = 시트 (0.47, 0.4, 0.3))
  const cableMid = named(new THREE.Group(), 'cableMid');
  tagRoot.add(cableMid);
  const noLeader = named(new THREE.Group(), 'noLeader171');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  const rest0 = K.tipPos(0);
  const mid0: [number, number] = [(rest0[0] + GX) / 2, (rest0[1] + GY) / 2];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    if (d.onLever) {
      // 시트의 이름표 자리는 쉼 때 세계 좌표 — 지레 로컬로 바꿔 넣어야 팔과 함께 도는다(d107 과 같은 방법)
      w.position.set(d.x - K.PIV[0], d.y - K.PIV[1], d.z - 0.03);
      leverG.add(w);
    } else if (d.onCable === true) {
      // 케이블 이름표는 케이블 중간점 받침을 따라간다(쉼 때 시트 자리에 놓임)
      w.position.set(d.x - mid0[0], d.y - mid0[1], d.z - 0.1);
      cableMid.add(w);
    } else {
      w.position.set(d.x, d.y, d.z);
      tagRoot.add(w);
    }
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let brakeV = 0;
  let relV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    r: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curA = 0;
  let curTeeth = 0;

  const apply = (): void => {
    // 자동: a = 45°·pull(해제 rel=1 구간에도 이 식으로 복귀) · 조작: a = 45°·brake·(1 − rel)
    let a: number;
    let r: number;
    if (manual) {
      a = K.angleDeg(brakeV / 100, relV / 100);
      r = relV / 100;
    } else if (blend === null) {
      a = K.autoAngleDeg(tm);
      r = K.relAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      const aAuto = K.autoAngleDeg(tm);
      const aMan = K.MAXA * blend.p * (1 - blend.r);
      const rAuto = K.relAt(tm);
      if (k >= 1) {
        blend = null;
        a = aAuto;
        r = rAuto;
      } else {
        a = aAuto + (aMan - aAuto) * (1 - k);
        r = rAuto + (blend.r - rAuto) * (1 - k);
      }
    }
    curA = a;
    const tNow = K.teeth(a);
    const quiet = stopped() || lastSpeed >= 3;
    if (tNow > curTeeth && !quiet) mdPluck(300 + 40 * tNow, 0.15);
    if (tNow === 0 && curTeeth > 0 && !quiet) mdPluck(180, 0.2);
    curTeeth = tNow;

    leverG.rotation.z = a * DEG;
    pawlG.rotation.z = 60 * r * DEG;
    button.position.y = -0.02 * r;

    // 케이블: 팔 끝 (−0.3 + 0.5·cos a, 0.46 + 0.5·sin a, 0.10) ↔ 안내 관 (0.425, 0.45, 0.10)
    const tip = K.tipPos(a);
    const dx = GX - tip[0];
    const dy = GY - tip[1];
    const len = Math.max(0.02, Math.hypot(dx, dy));
    cable.position.set((tip[0] + GX) / 2, (tip[1] + GY) / 2, 0.1);
    cable.rotation.set(0, 0, Math.atan2(dy, dx) - Math.PI / 2);
    cable.scale.y = len;
    cableMid.position.copy(cable.position);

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
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '당김 각', value: `${curA.toFixed(1)}°` });
    out.push({ label: '물림 톱니', value: `${K.teeth(curA)}/4` });
    out.push({ label: '케이블', value: curA > 1 ? '당겨짐' : '느슨' });
    const phase = manual
      ? '조작 중'
      : c < 1.2
        ? '당기는 중'
        : c < 3
          ? '잠김'
          : c < 3.6
            ? '놓는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 당기면 톱니가 걸쇠에 걸려 그 자리에 멈춰요.',
      '걸쇠가 톱니를 받쳐 손을 떼도 손잡이가 내려오지 않아요.',
      '해제 단추를 누르면 걸쇠가 비켜 용수철이 손잡이를 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '톱니 4개와 각 11.25°는 보기 쉽게 크게 그렸어요.' });
    out.push({ label: '메모', value: '케이블은 두 점을 잇는 굵은 줄 하나로 줄였어요.' });
    out.push({ label: '메모', value: '실물의 해제 연결 장치(로드)는 생략하고 단추가 걸쇠를 직접 드는 것으로 그렸어요.' });
    out.push({ label: '메모', value: '실물에서는 케이블이 안내 관 너머로 잡아당겨지지만, 모형은 두 점 사이 거리가 늘었다 줄어드는 것으로 그렸어요.' });
    out.push({ label: '메모', value: '손잡이를 되돌리는 용수철은 몸속에 숨어 있다고 보고 그리지 않았어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 당기면 톱니가 걸쇠에 걸려 그 자리에 멈춰요.', view: { pos: [0, 0.5, 1.5], target: [0, 0.5, 0] } },
      { id: 'teeth', label: '톱니', hint: '걸쇠가 톱니를 받쳐 손을 떼도 손잡이가 내려오지 않아요.', view: { pos: [-0.18, 0.45, 0.5], target: [-0.15, 0.44, 0] } },
      { id: 'cable', label: '케이블', hint: '해제 단추를 누르면 걸쇠가 비켜 용수철이 손잡이를 되돌려요.', view: { pos: [0.2, 0.6, 0.5], target: [0.2, 0.55, 0] } }
    ],
    setStage,
    controls: [
      { id: 'brake', label: '손잡이', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'rel', label: '해제', min: 0, max: 100, step: 100, value: 0, unit: '' }
    ],
    presets: [
      { label: '안쪽', values: { brake: 0, rel: 0 } },
      { label: '당김', values: { brake: 100, rel: 0 } },
      { label: '해제', values: { brake: 100, rel: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'brake') brakeV = Math.max(0, Math.min(100, v));
      else if (id === 'rel') relV = Math.max(0, Math.min(100, v));
      else return;
      manual = true;
      blend = null;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: brakeV / 100, r: relV / 100, t0: tm };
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
    view: { pos: [0, 0.5, 1.5], target: [0, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
