// 006 토스터의 튀어 오르는 받침 — 손잡이를 누르면 용수철이 눌리고, 전자석이 쇠판을 붙잡는 동안 빵이 구워지며, 전류가 끊기면 용수철이 받침을 밀어 올린다.
// 설계표 docs/modern100-sheets/006.md · 식은 kit/k006.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초). 조작: 레버를 누른 깊이(걸림 이후는 같은 식을 시각으로).
// 세계 좌표를 그대로 쓴다(x 오른쪽, y 위, z 앞). 받침 묶음은 position.y = c(미끄럼 통 아랫면의 높이).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, lathe, merge, mesh, roundedRect, tubeProfile } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k006';
import { boxGeo, boxMesh, cylGeo, cylMesh, named, rboxMesh } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 꺾은선을 따라 가는 원기둥 + 꼭짓점마다 공(한 지오메트리로 합침) */
function tubeGeo(lines: readonly (readonly K.V3[])[], r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const d = new THREE.Vector3();
  const seen = new Set<string>();
  const ball = (p: K.V3): void => {
    const key = p.map((x) => x.toFixed(4)).join(',');
    if (seen.has(key)) return;
    seen.add(key);
    const s = new THREE.SphereGeometry(r, 8, 6);
    s.translate(p[0], p[1], p[2]);
    parts.push(s);
  };
  for (const pts of lines) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = d.length();
      if (len < 1e-6) continue;
      const c = new THREE.CylinderGeometry(r, r, len, 8, 1, true);
      q.setFromUnitVectors(up, d.clone().normalize());
      c.applyQuaternion(q);
      c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      parts.push(c);
      ball(a);
      ball(b);
    }
  }
  return merge(parts);
}

export default function buildD006(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.4));

  // ───────────── 재질 ─────────────
  const matShell = paint(0x3f86a8);
  const matInner = paint(0xd9dee2);
  const matBlack = plastic(0x39434d);
  const matIron = paint(0x77838f);
  const matCarriage = paint(0x34506e);
  const matCopper = paint(0xc9793a);
  const matCut = paint(CUT, { roughness: 0.6 });

  // ───────────── caseBack: 늘 보이는 통 ─────────────
  const caseBack = new THREE.Group();
  caseBack.name = 'caseBack';
  g.add(caseBack);
  {
    const feet: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) feet.push(boxGeo(sx < 0 ? -1.35 : 1.15, sx < 0 ? -1.15 : 1.35, 0.178, 0.302, sz < 0 ? -0.35 : 0.2, sz < 0 ? -0.2 : 0.35));
    caseBack.add(named(mesh(merge(feet), matBlack), 'feet'));
    caseBack.add(boxMesh(-1.52, 1.52, 0.3, 0.36, -0.45, 0.45, matBlack, 'floorPlate'));
    caseBack.add(boxMesh(-1.52, 1.52, 0.36, 1.79, -0.45, -0.4, matInner, 'backPanel'));
    caseBack.add(named(mesh(merge([boxGeo(-1.52, -1.46, 0.36, 1.79, -0.4, 0), boxGeo(1.46, 1.52, 0.36, 1.79, -0.4, -0.05)]), matShell), 'endWalls'));
    caseBack.add(boxMesh(-1.52, 1.52, 1.79, 1.85, -0.45, -0.12, matShell, 'topBack'));
    caseBack.add(named(mesh(merge([boxGeo(-1.52, -1.12, 1.79, 1.85, -0.12, 0), boxGeo(0.3, 1.52, 1.79, 1.85, -0.12, 0)]), matShell), 'topEndsBack'));
    caseBack.add(cylMesh('y', 0.03, 0.355, 1.725, 0.92, 0, matIron, 'guideRod', 16));
    caseBack.add(boxMesh(0.86, 0.98, 1.72, 1.8, -0.15, 0.06, matIron, 'guideTop'));
  }

  // ───────────── caseFront: 0 단계에만 ─────────────
  const caseFront = new THREE.Group();
  caseFront.name = 'caseFront';
  g.add(caseFront);
  {
    caseFront.add(boxMesh(-1.52, 1.52, 0.36, 1.79, 0.4, 0.45, matShell, 'frontPanel'));
    caseFront.add(named(mesh(merge([boxGeo(-1.52, -1.46, 0.36, 1.79, 0, 0.4), boxGeo(1.46, 1.52, 0.36, 1.79, 0.05, 0.4)]), matShell), 'frontWalls'));
    caseFront.add(boxMesh(-1.52, 1.52, 1.79, 1.85, 0.12, 0.45, matShell, 'topFront'));
    caseFront.add(named(mesh(merge([boxGeo(-1.52, -1.12, 1.79, 1.85, 0, 0.12), boxGeo(0.3, 1.52, 1.79, 1.85, 0, 0.12)]), matShell), 'topEndsFront'));
  }

  // ───────────── innards: 1·2 단계에만 ─────────────
  const innards = new THREE.Group();
  innards.name = 'innards';
  g.add(innards);
  const matCoil = paint(0xc9793a);
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matHeater = new THREE.MeshStandardMaterial({ color: 0x7a4a3a, emissive: 0xff3a0a, emissiveIntensity: 0, roughness: 0.5, metalness: 0.2 });
  const matLamp = plastic(0xffb030, { grain: false });
  matLamp.emissive.set(0xffb030);
  matLamp.emissiveIntensity = 0.05;
  const upperLeaf = new THREE.Group();
  upperLeaf.name = 'upperLeaf';
  {
    const capGroup = new THREE.Group();
    capGroup.name = 'cutCaps';
    for (const [x0, x1, y0, y1] of [[-1.52, -1.46, 0.36, 1.79], [-1.52, -1.12, 1.79, 1.85], [0.3, 1.52, 1.79, 1.85]] as [number, number, number, number][]) {
      const m = boxMesh(x0, x1, y0, y1, 0, 0.004, matCut, 'cutCap');
      m.castShadow = false;
      capGroup.add(m);
    }
    innards.add(capGroup);
    innards.add(boxMesh(0.42, 0.46, 0.46, 1.79, -0.4, -0.06, matInner, 'partition'));
    const mic: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [[-1.07, -1.03], [0.23, 0.27]]) for (const [z0, z1] of [[0.185, 0.2], [-0.2, -0.185]]) mic.push(boxGeo(x0!, x1!, 0.36, 1.7, z0!, z1!));
    innards.add(named(mesh(merge(mic), paint(0xd8c9a0, { roughness: 0.7, metalness: 0 })), 'mica'));
    const hg = tubeGeo([K.heaterVerts(0.175)], 0.012);
    innards.add(named(mesh(hg, matHeater), 'heaterFront'));
    innards.add(named(mesh(tubeGeo([K.heaterVerts(-0.175)], 0.012), matHeater), 'heaterBack'));
    innards.add(
      named(
        mesh(
          merge([
            boxGeo(1.06, 1.42, 0.355, 0.44, -0.07, 0.07),
            boxGeo(1.06, 1.1, 0.44, 0.64, -0.07, 0.07),
            boxGeo(1.38, 1.42, 0.44, 0.64, -0.07, 0.07),
            boxGeo(1.2, 1.28, 0.44, 0.64, -0.06, 0.06)
          ]),
          paint(0x59656f)
        ),
        'magnetCore'
      )
    );
    const coil: THREE.BufferGeometry[] = [cylGeo('y', 0.11, 0.45, 0.61, 1.24, 0, 32)];
    for (let k = 0; k < 6; k++) {
      const t = new THREE.TorusGeometry(0.11, 0.012, 8, 32);
      t.rotateX(Math.PI / 2);
      t.translate(1.24, 0.465 + 0.026 * k, 0);
      coil.push(t);
    }
    innards.add(named(mesh(merge(coil), matCoil), 'magnetCoil'));
    innards.add(boxMesh(0.5, 0.8, 1.0, 1.45, -0.4, -0.36, paint(0x2f8a52), 'timerBoard'));
    innards.add(cylMesh('z', 0.025, -0.36, -0.335, 0.74, 1.39, matLamp, 'timerLamp', 16));
    innards.add(boxMesh(0.48, 0.54, 0.355, 0.62, -0.06, 0.06, matBlack, 'switchBlock'));
    innards.add(named(mesh(merge([boxGeo(0.53, 0.76, 0.47, 0.485, -0.03, 0.03), cylGeo('y', 0.015, 0.485, 0.5045, 0.709, 0, 16)]), matCopper), 'lowerLeaf'));
    upperLeaf.position.set(0.54, 0.575, 0);
    upperLeaf.add(named(mesh(merge([boxGeo(-0.01, 0.22, -0.0075, 0.0075, -0.03, 0.03), cylGeo('y', 0.015, -0.0275, -0.0075, 0.18, 0, 16)]), matCopper), 'upperLeafMesh'));
    innards.add(upperLeaf);
    innards.add(boxMesh(-1.42, -1.22, 0.355, 0.5, -0.06, 0.06, matBlack, 'terminal'));
    innards.add(named(mesh(tubeGeo(K.WIRE_LINES, 0.012), paint(0xc94b3f, { roughness: 0.6, metalness: 0 })), 'wires'));
  }

  // ───────────── 받침 묶음 ─────────────
  const carriage = new THREE.Group();
  carriage.name = 'carriage';
  g.add(carriage);
  {
    const sl = merge([lathe(tubeProfile(0.034, 0.09, 0, 0.22), 48), lathe(tubeProfile(0.034, 0.125, 0, 0.03), 48)]);
    sl.translate(0.92, 0, 0);
    carriage.add(named(mesh(sl, matCarriage), 'slider'));
    carriage.add(boxMesh(-1.12, 0.86, 0, 0.05, -0.04, 0.04, paint(ORANGE, { roughness: 0.5, metalness: 0 }), 'breadTray'));
    carriage.add(named(mesh(merge([boxGeo(0.668, 0.692, -0.138, 0.01, -0.03, 0.03), cylGeo('z', 0.012, -0.03, 0.03, 0.68, -0.138, 16)]), matBlack), 'switchTab'));
    carriage.add(boxMesh(0.99, 1.66, 0.04, 0.1, -0.03, 0.03, matCarriage, 'knobArm'));
    carriage.add(boxMesh(1.21, 1.27, -0.01, 0.05, -0.03, 0.03, matCarriage, 'plateHanger'));
    carriage.add(boxMesh(1.06, 1.42, -0.06, -0.01, -0.09, 0.09, paint(0xaeb9c3), 'ironPlate'));
    carriage.add(rboxMesh(1.62, 1.86, 0, 0.14, -0.14, 0.14, 0.05, paint(0xd8432f, { roughness: 0.5, metalness: 0 }), 'pushKnob'));
  }

  // ───────────── 용수철 ─────────────
  const spring = coilSpring('mainSpring', 9, 0.095, 0.014, 0x2fae5a);
  spring.group.name = 'mainSpringG';
  spring.group.position.set(0.92, 0.36, 0);
  spring.group.rotation.z = Math.PI / 2;
  g.add(spring.group);

  // ───────────── 빵 ─────────────
  const bread = new THREE.Group();
  bread.name = 'bread';
  g.add(bread);
  const matCrust = plastic(0xb5793c, { grain: false });
  const matFace = plastic(0xf6e3b4, { grain: false });
  for (const m of [matCrust, matFace]) {
    m.transparent = true;
    m.depthWrite = true;
  }
  {
    const crust = named(mesh(extrude(roundedRect(-0.61, 0, 0.61, 0.85, 0.16), 0.11, 0, 16), matCrust), 'breadCrust');
    crust.position.x = -0.41;
    const face = named(mesh(extrude(roundedRect(-0.55, 0.06, 0.55, 0.79, 0.13), 0.14, 0, 16), matFace), 'breadFace');
    face.position.x = -0.41;
    bread.add(crust, face);
  }
  const crustA = new THREE.Color(0xb5793c);
  const crustB = new THREE.Color(0x7a4522);
  const faceA = new THREE.Color(0xf6e3b4);
  const faceB = new THREE.Color(0xb9783a);

  // ───────────── 전류 점 ─────────────
  const nH = K.HEAT_PATH.count;
  const nM = K.MAG_PATH.count;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0xffd23a, 1.2), nH + nM);
  dots.name = 'currentDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ───────────── 힘 화살표 ─────────────
  const arrowLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const makeArrow = (name: string, color: number, len: number, dir: 1 | -1): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = name;
    const m = glow(color, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const sh = len - 0.12;
    const sg = new THREE.CylinderGeometry(0.022, 0.022, sh, 12);
    sg.translate(0, (dir * sh) / 2, 0);
    const hg = new THREE.ConeGeometry(0.06, 0.12, 16);
    if (dir < 0) hg.rotateX(Math.PI);
    hg.translate(0, dir * (sh + 0.06), 0);
    for (const geo of [sg, hg]) {
      const me = mesh(geo, m);
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
      grp.add(me);
    }
    arrowLayer(grp);
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    return grp;
  };
  const pressArrow = makeArrow('pressArrow', 0x7a4fd0, 0.36, -1);
  const liftArrow = makeArrow('liftArrow', 0x7a4fd0, 0.36, 1);
  const putArrow = makeArrow('putArrow', 0x7a4fd0, 0.3, -1);
  const holdArrow = makeArrow('holdArrow', BLUE, 0.36, -1);
  const springArrow = makeArrow('springArrow', ORANGE, 0.26, 1);

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    x: number;
    y: number;
    z: number;
    /** y 에 c 를 더하는가 */
    c: boolean;
    target: string;
    /** 식빵 이름표 */
    bread?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '누름 손잡이', x: 1.62, y: 0.5, z: 0.2, c: true, target: 'pushKnob' },
    { stage: 0, text: '식빵', x: -1.25, y: 1.05, z: 0.1, c: true, target: 'breadCrust', bread: true },
    { stage: 0, text: '빵 넣는 틈', x: 0.85, y: 2.2, z: 0, c: false, target: 'topBack' },
    { stage: 1, text: '누름 손잡이', x: 1.62, y: 0.5, z: 0.2, c: true, target: 'pushKnob' },
    { stage: 1, text: '식빵', x: -1.25, y: 0.98, z: 0.1, c: true, target: 'breadCrust', bread: true },
    { stage: 1, text: '빵 받침', x: -1.3, y: -0.16, z: 0.25, c: true, target: 'breadTray' },
    { stage: 1, text: '열선', x: -0.45, y: 0.58, z: 0.3, c: false, target: 'heaterFront' },
    { stage: 1, text: '밀어 올리는 용수철', x: 0.92, y: 0.12, z: 0.5, c: false, target: 'mainSpringEnd' },
    { stage: 1, text: '전자석', x: 1.74, y: 0.55, z: 0.2, c: false, target: 'magnetCore' },
    { stage: 1, text: '전자 타이머', x: 0.62, y: 1.99, z: 0.1, c: false, target: 'timerBoard' },
    { stage: 2, text: '누름 손잡이', x: 1.7, y: 0.22, z: 0.1, c: true, target: 'pushKnob' },
    { stage: 2, text: '밀어 올리는 용수철', x: 0.92, y: 0.27, z: 0.2, c: false, target: 'mainSpringEnd' },
    { stage: 2, text: '쇠판', x: 1.64, y: -0.13, z: 0.1, c: true, target: 'ironPlate' },
    { stage: 2, text: '전자석', x: 1.66, y: 0.4, z: 0.1, c: false, target: 'magnetCore' },
    { stage: 2, text: '스위치', x: 0.62, y: 0.8, z: 0.1, c: false, target: 'lowerLeaf' },
    { stage: 2, text: '전자 타이머', x: 0.62, y: 1.57, z: 0.1, c: false, target: 'timerBoard' },
    { stage: 2, text: '빵 받침', x: 0.44, y: -0.14, z: 0.1, c: true, target: 'breadTray' }
  ];
  const TAG_SCALE = [0.7, 0.6, 0.5];
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(TAG_SCALE[d.stage]!, TAG_SCALE[d.stage]!, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { p: 0, c: K.C_TOP, spring: 0 };
  const dotOut: [number, number, number] = [0, 0, 0];
  const tmpMat = new THREE.Matrix4();

  // ───────────── 조작: 레버를 누른 깊이(%) ─────────────
  // 같은 식(c·δ·굽기·전류·튀어 오름)을 쓰되, 레버를 끝까지 누르는 순간(걸림)부터의 시간만 학생 조작이 정한다.
  // ph 0 = 손으로 누르는 중(걸리지 않음: 용수철이 미는 만큼 손이 버팀), 1 = 걸쇠(전자석)가 붙잡고 굽는 중,
  // 2 = 시간이 다 되어 놓고 튀어 오른 뒤 빵을 바꾸는 중. 자동 움직임의 p = tm − t0 와 같은 시각을 쓴다.
  const CTL0 = { lever: 0 };
  let manual = false;
  let ph = 0;
  let t0 = 0;
  let q = CTL0.lever;
  let wasBelow = true; // 걸리려면 한 번은 끝까지 안 누른 상태에서 눌러야 한다
  let dir = 0;
  // 손을 떼면(값이 지금 자세보다 작아지면) 용수철이 레버를 올린다: 실제 시계 rt 로 S 곡선을 따라 올라간다(정지 중에도 보임)
  let rt = 0;
  let retOn = false;
  let retFrom = 0;
  let retTo = 0;
  let retT0 = 0;
  const stepReturn = (): void => {
    if (!retOn) return;
    const dur = 0.15 + 0.6 * ((retFrom - retTo) / 100);
    const x = K.S((rt - retT0) / dur);
    q = retFrom + (retTo - retFrom) * x;
    if (x >= 1) retOn = false;
  };
  const cHand = (v: number): number => K.C_TOP - (K.C_TOP - K.C_LOW) * (v / 100);
  const stepManual = (): void => {
    if (ph === 2 && tm - t0 >= 13.3) ph = 0;
    if (ph === 0 && q >= 100 - 1e-9 && wasBelow) {
      ph = 1;
      t0 = tm - 1.8;
      wasBelow = false;
    }
    if (ph === 1 && tm - t0 >= 9) {
      // 전자석이 놓으면 용수철이 레버를 밀어 올린다(손은 걸린 뒤에 이미 떠났다고 본다). 다시 누르려면 한 번 더 누른다
      ph = 2;
      q = 0;
      wasBelow = true;
      dir = -1;
      retOn = false;
    }
  };

  const apply = (): void => {
    let p: number;
    let c: number;
    if (manual) {
      stepReturn();
      stepManual();
      p = ph === 0 ? 0 : tm - t0;
      c = ph === 0 ? cHand(q) : ph === 1 ? K.cOf(p) : Math.min(K.cOf(p), cHand(q));
    } else {
      p = K.mod(tm, K.T);
      c = K.cOf(p);
    }
    cur.p = p;
    cur.c = c;
    cur.spring = Math.max(0, Math.round(((K.C_TOP - c) / 0.6) * 100));
    carriage.position.y = c;
    spring.set(c - 0.36);
    const delta = K.deltaOf(c);
    upperLeaf.rotation.z = -delta;

    // 빵
    const lift = K.liftOf(p);
    bread.position.y = c + 0.05 + lift;
    const bk = K.bakeOf(p);
    matCrust.color.lerpColors(crustA, crustB, bk);
    matFace.color.lerpColors(faceA, faceB, bk);
    const op = K.opacityOf(p);
    matCrust.opacity = op;
    matFace.opacity = op;
    bread.visible = !(p >= 12 && p < 12.3);
    const breadTop = c + 0.05 + lift + 0.85;

    // 열선·전자석·타이머 램프
    matHeater.emissiveIntensity = 2 * K.heatOf(p);
    matCoil.emissiveIntensity = K.magnetOn(p) ? 0.8 : 0;
    matLamp.emissiveIntensity = K.magnetOn(p) ? 1.5 : 0.05;

    // 전류 점
    if (stage >= 1) {
      for (let i = 0; i < nH; i++) {
        K.dotAt(K.HEAT_PATH, i, p, delta, dotOut);
        tmpMat.makeTranslation(dotOut[0], dotOut[1], dotOut[2]);
        dots.setMatrixAt(i, tmpMat);
      }
      for (let i = 0; i < nM; i++) {
        K.dotAt(K.MAG_PATH, i, p, delta, dotOut);
        tmpMat.makeTranslation(dotOut[0], dotOut[1], dotOut[2]);
        dots.setMatrixAt(nH + i, tmpMat);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 화살표
    pressArrow.visible = manual ? ph === 0 && dir > 0 && q > 0.5 : p >= 0.4 && p <= 1.95;
    pressArrow.position.set(1.74, c + 0.14, 0.16);
    liftArrow.visible = stage <= 1 && p >= 11.1 && p <= 11.9;
    liftArrow.position.set(-0.41, breadTop, 0.1);
    putArrow.visible = stage <= 1 && p >= 12.5 && p <= 13.2;
    putArrow.position.set(-0.41, breadTop, 0.1);
    holdArrow.visible = stage === 2 && p >= 1.8 && p < 9;
    holdArrow.position.set(1.36, 0.69, 0.12);
    springArrow.visible = stage === 2 && (manual ? (ph === 0 ? c < 1.2 : p <= 9.3) : p >= 0.9 && p <= 9.3);
    springArrow.position.set(0.92, c + 0.03, 0.15);

    // 이름표
    const away = p >= 11.2 && p <= 13.3;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.stage === stage;
      if (vis && d.bread === true && (away || (stage === 0 && c < 1.1))) vis = false;
      tagWraps[i]!.visible = vis;
      if (d.c) tagWraps[i]!.position.y = d.y + c;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    caseFront.visible = stage === 0;
    innards.visible = stage >= 1;
    dots.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur.p;
    const now = manual && ph === 0
      ? q < 0.5
        ? '빵을 넣은 채 기다림'
        : q >= 100 - 1e-9
          ? '손으로 끝까지 누르는 중(전자석은 꺼져 있음)'
          : retOn
            ? '손을 떼어 용수철이 받침을 올리는 중'
            : dir < 0
              ? '레버를 반쯤 눌러 둠(아직 걸리지 않음)'
              : '손잡이를 누르는 중(아직 걸리지 않음)'
      : p < 0.6 ? '빵을 넣은 채 기다림' : p < 1.8 ? '손잡이를 누르는 중' : p < 9 ? '빵을 굽는 중' : p < 9.4 ? '전자석이 놓아 받침이 튀어 오름' : p < 11.2 ? '다 구워짐' : p < 12.3 ? '빵을 꺼내는 중' : p < 13.3 ? '새 빵을 넣는 중' : '기다림';
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: now });
    out.push({ label: '전자석', value: K.magnetOn(p) ? '쇠판을 붙잡음' : '꺼짐' });
    out.push({ label: '열선', value: K.heaterOn(p) ? '켜짐' : '꺼짐' });
    out.push({ label: '용수철', value: `${cur.spring}% 눌림` });
    if (manual) {
      out.push({
        label: '누른 깊이',
        value:
          ph === 1
            ? q < 100 - 1e-9
              ? '손은 떼어도 받침은 전자석에 걸려 있어요'
              : '전자석에 걸려 있어요(굽는 중)'
            : ph === 2
              ? q < 0.5
                ? '튀어 올랐어요. 다시 누르려면 「끝까지(걸림)」를 다시 눌러요'
                : q >= 100 - 1e-9
                  ? '손으로 눌러 두는 중(빵을 바꾸는 동안이라 끝나면 곧 걸려요)'
                  : `레버 ${Math.round(q)}%(손으로 누르는 중)`
              : `레버 ${Math.round(q)}%(끝까지 누르면 전자석에 걸려요)`
      });
    }
    out.push({
      label: '원리',
      value: stage <= 1 ? '손이 용수철을 누르고 전자석이 받침을 붙잡아요. 전류가 끊기면 용수철이 받침을 밀어 올려요' : '전류가 흐르는 동안에만 전자석이 쇠판을 붙잡아요. 전자석은 용수철이 미는 힘을 이길 만큼 세요'
    });
    out.push({ label: '메모', value: '몇 분 걸리는 굽기를 약 7초로 줄였어요. 전자석과 스위치는 조금 크게, 회로는 단순하게 그렸어요' });
    out.push({ label: '메모', value: '여기서는 전자 타이머가 시간을 재요. 예전에는 열을 받으면 휘는 두 금속판이나 태엽을 쓴 제품도 있었어요' });
    out.push({ label: '메모', value: '당기는 용수철을 쓰는 제품도 있어요. 되풀이할 때마다 새 빵으로 바꿔요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '빨간 손잡이를 누르면 빵이 내려가요. 시간이 되면 빵이 톡 튀어 올라요.', view: { pos: [0.55, 2.6, 5.1], target: [0.17, 1.5, 0] } },
      { id: 'inside', label: '속 보기', hint: '열선이 붉어지고 빵 색이 변하는 것을 보세요. 노란 전류 점은 두 갈래로 흘러요.', view: { pos: [0.17, 2.15, 4.8], target: [0.17, 1.45, 0] } },
      { id: 'hold', label: '전자석과 용수철', hint: '전자석이 쇠판을 붙잡고 있어요. 전류가 끊기면 눌린 용수철이 받침을 밀어 올려요.', view: { pos: [1.23, 1.3, 2.25], target: [1.16, 0.94, 0] } }
    ],
    setStage,
    controls: [{ id: 'lever', label: '레버', min: 0, max: 100, step: 1, value: CTL0.lever, unit: '%' }],
    presets: [
      { label: '반쯤', values: { lever: 50 } },
      { label: '끝까지(걸림)', values: { lever: 100 } },
      { label: '손 떼기', values: { lever: 0 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'lever') return;
      const v = Math.max(0, Math.min(100, value));
      if (!manual) {
        // 자동 움직임에서 넘어오는 순간: 지금의 자세와 시간을 이어받는다
        const p0 = K.mod(tm, K.T);
        const c0 = K.cOf(p0);
        if (p0 >= 1.8 && p0 < 13.3) {
          ph = p0 < 9 ? 1 : 2;
          t0 = tm - p0;
          q = ph === 1 ? 100 : 0;
          wasBelow = false;
        } else {
          ph = 0;
          q = ((K.C_TOP - c0) / (K.C_TOP - K.C_LOW)) * 100;
          wasBelow = q < 100 - 1e-9;
        }
        dir = 0;
        retOn = false;
        manual = true;
      }
      if (v > q || ph === 1) {
        // 누르는 쪽은 손을 따라 바로 간다(걸려 있는 동안은 손이 어디에 있든 받침은 그대로)
        dir = v > q ? 1 : -1;
        retOn = false;
        q = v;
      } else if (v < q) {
        // 손을 뗀 쪽은 용수철이 시간에 따라 올린다
        dir = -1;
        retOn = true;
        retFrom = q;
        retTo = v;
        retT0 = rt;
      }
      if (v < 100) wasBelow = true;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 지금 자세와 같은 자동 움직임의 시각으로 이어 붙인다(튀지 않게)
      let p: number;
      if (ph === 0) {
        const c = cHand(q);
        p = c >= K.C_TOP - 1e-9 ? 0 : 0.6 + 1.2 * K.sInv((K.C_TOP - c) / 0.6);
      } else p = tm - t0;
      manual = false;
      retOn = false;
      q = CTL0.lever;
      ph = 0;
      tm = Math.floor(tm / K.T) * K.T + p;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      rt += dt;
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.55, 2.6, 5.1], target: [0.17, 1.5, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
