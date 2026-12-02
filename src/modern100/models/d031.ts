// 031 마우스 휠 — 휠과 함께 도는 살이 달린 원판이 빛을 막았다 통과시키고, 살 간격의 1/4 만큼 어긋난 두 센서로 굴린 방향을 안다.
// 설계표 docs/modern100-sheets/031.md · 식은 kit/k031.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작: 「휠 굴린 칸」(−10~+10 칸)을 만지면 같은 θ 식에 θ = 45·칸 을 넣는다.
// 마우스 앞은 −x. θ = 앞에서(+z) 본 시계 반대 방향(앞으로 굴리면 윗부분이 −x 로). 원판은 x-y 평면에서 만들고 z 로만 옮긴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k031';
import { boxGeo, boxMesh, cylGeo, cylMesh, named } from '../kit/k001b';
import { arrowGeo } from '../kit/k007';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const DARK = 0x4a545d;

/** 살이 달린 원판: 안쪽 원 r 0.48 + 살 8개(45k+11.25°~45k+33.75°, 끝 r 0.78). 호는 2.25° 간격 */
function discGeo(): THREE.BufferGeometry {
  const pts: V2[] = [];
  const p = (aDeg: number, r: number): V2 => [r * Math.cos(aDeg * K.DEG), r * Math.sin(aDeg * K.DEG)];
  for (let k = 0; k < 8; k++) {
    const a0 = 45 * k + 11.25;
    if (k === 0) pts.push(p(a0, 0.78));
    for (let j = 1; j <= 10; j++) pts.push(p(a0 + 2.25 * j, 0.78));
    pts.push(p(a0 + 22.5, 0.48));
    for (let j = 1; j <= 10; j++) pts.push(p(a0 + 22.5 + 2.25 * j, 0.48));
    pts.push(p(a0 + 45, 0.78));
  }
  const geo = extrude(shapeFrom(pts), 0.04, 0, 24);
  geo.translate(0, 0, 1.02);
  return geo;
}

/** 골이 있는 바퀴: ρ(φ) = 0.25 − 0.012·cos 8φ, 180점, z 1.12~1.24 */
function notchGeo(): THREE.BufferGeometry {
  const pts: V2[] = [];
  for (let i = 0; i < 180; i++) {
    const ph = (i / 180) * 360;
    const rr = K.notchRho(ph);
    pts.push([rr * Math.cos(ph * K.DEG), rr * Math.sin(ph * K.DEG)]);
  }
  const geo = extrude(shapeFrom(pts), 0.12, 0, 24);
  geo.translate(0, 0, 1.18);
  return geo;
}

/** 축 받침 판 하나: 네모(±0.14, y 0.178~1.42) + 위쪽 반원(r 0.14) + 축 구멍 r 0.085 */
function supportGeo(zMid: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.14, 0.178);
  s.lineTo(-0.14, 1.42);
  s.absarc(0, 1.42, 0.14, Math.PI, 0, true);
  s.lineTo(0.14, 0.178);
  s.closePath();
  s.holes.push(circlePath(0, 1.42, 0.085));
  const geo = extrude(s, 0.08, 0, 24);
  geo.translate(0, 0, zMid);
  return geo;
}

/** 힘 화살표(+y 로 뻗음, 회전으로 방향). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const me = mesh(arrowGeo(len), m);
  me.castShadow = false;
  me.receiveShadow = false;
  me.renderOrder = 8;
  grp.add(me);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD031(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matShell = paint(0x3f86a8);
  const matSeam = paint(0x234b5f);
  const matWheel = plastic(0x39434d);
  const matTire = rubber();
  const matMark = paint(0xf7f7f2);
  const matSteel = paint(0x8995a1);
  const matStand = plastic(0xc5d0d8);
  const matDisc = paint(0xd3dae1); // 검은 휠 앞에서 살이 또렷하게 보이는 밝은 회색
  const matEmitter = paint(0x6a2f8a);
  const matSensorA = paint(BLUE);
  const matSensorB = paint(ORANGE);
  const matBoard = plastic(0x2f8a52);
  const matNotch = paint(0xe8c020);
  const matPanel = plastic(0x1d2b36);
  const matPanelLine = paint(0x8a959e);
  /** 켜짐/꺼짐을 emissive 로 바꾸는 재질(렌즈 1.2 · 램프 1.4, 꺼지면 어두운 색) */
  const mkLit = (color: number): THREE.MeshPhysicalMaterial => {
    const m = paint(color);
    m.emissive.set(color);
    m.emissiveIntensity = 0;
    return m;
  };
  const matLensA = mkLit(BLUE);
  const matLensB = mkLit(ORANGE);
  const matLampA = mkLit(BLUE);
  const matLampB = mkLit(ORANGE);
  const matPLampA = mkLit(BLUE);
  const matPLampB = mkLit(ORANGE);

  // ═════════════ 늘 보이는 것: 축 받침 둘 + 도는 그룹 rotor ═════════════
  g.add(named(mesh(merge([supportGeo(-0.38), supportGeo(0.38)]), matStand), 'axleSupports'));

  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(0, 1.42, 0);
  g.add(rotor);
  rotor.add(cylMesh('z', 0.08, -0.46, 1.25, 0, 0, matSteel, 'axle', 24));
  rotor.add(cylMesh('z', 1.12, -0.205, 0.205, 0, 0, matWheel, 'wheelBody', 48));
  rotor.add(named(mesh(extrude(annularSector(1.10, 1.20, 0, Math.PI * 2), 0.45, 0.004, 64), matTire), 'tireRing'));
  {
    const marks: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 24; k++) {
      const a = 15 * k * K.DEG;
      const bg = new THREE.BoxGeometry(0.030, 0.008, 0.32);
      bg.rotateZ(a);
      bg.translate(1.202 * Math.cos(a), 1.202 * Math.sin(a), 0);
      marks.push(bg);
    }
    rotor.add(named(mesh(merge(marks), matMark), 'wheelMarks'));
  }

  // ───────────── rotorInner: 1·2단계에만(원판·표시·허브·골 바퀴) ─────────────
  const rotorInner = new THREE.Group();
  rotorInner.name = 'rotorInner';
  rotor.add(rotorInner);
  rotorInner.add(named(mesh(discGeo(), matDisc), 'shutterDisc'));
  {
    const toothG = extrude(annularSector(0.56, 0.76, 60 * K.DEG, 75 * K.DEG), 0.004, 0, 24);
    toothG.translate(0, 0, 1.042);
    rotorInner.add(named(mesh(toothG, matNotch), 'toothMark')); // 살 k=1 의 앞면 표시
  }
  rotorInner.add(cylMesh('z', 0.14, 0.96, 1.12, 0, 0, matSteel, 'discHub', 24));
  rotorInner.add(named(mesh(notchGeo(), matNotch), 'notchWheel'));

  // ═════════════ 0단계에만: 마우스 겉 shell ═════════════
  const shellG = new THREE.Group();
  shellG.name = 'shell';
  g.add(shellG);
  {
    const wall = roundedRect(-1.65, -1.80, 1.85, 1.80, 0.60);
    wall.holes.push(roundedRect(-1.57, -1.72, 1.77, 1.72, 0.52));
    const wallGeo = extrude(wall, 2.042, 0, 24);
    wallGeo.rotateX(-Math.PI / 2);
    wallGeo.translate(0, 0.178 + 1.021, 0);
    shellG.add(named(mesh(wallGeo, matShell), 'shellWall'));
    const top = roundedRect(-1.65, -1.80, 1.85, 1.80, 0.60);
    top.holes.push(roundedRect(-0.95, -0.28, 1.00, 0.28, 0.10));
    const topGeo = extrude(top, 0.08, 0, 24);
    topGeo.rotateX(-Math.PI / 2);
    topGeo.translate(0, 2.26, 0);
    shellG.add(named(mesh(topGeo, matShell), 'shellTop'));
    shellG.add(
      named(
        mesh(
          merge([
            boxGeo(-1.64, -0.96, 2.298, 2.304, -0.012, 0.012),
            boxGeo(1.02, 1.044, 2.298, 2.304, -1.78, -0.30),
            boxGeo(1.02, 1.044, 2.298, 2.304, 0.30, 1.78)
          ]),
          matSeam
        ),
        'buttonSeams'
      )
    );
  }

  // ═════════════ 1·2단계 고정 부품 innards ═════════════
  const innards = new THREE.Group();
  innards.name = 'innards';
  g.add(innards);
  innards.add(boxMesh(0.64, 0.73, 0.178, 1.30, 0.54, 0.62, matStand, 'irPost'));
  innards.add(boxMesh(0.62, 0.76, 1.29, 1.55, 0.50, 0.66, matEmitter, 'irBox'));
  innards.add(
    named(mesh(merge([cylGeo('z', 0.025, 0.655, 0.68, K.LIGHT_X, K.Y_A, 16), cylGeo('z', 0.025, 0.655, 0.68, K.LIGHT_X, K.Y_B, 16)]), glow(0xff5a4a, 0.8)), 'irLenses')
  );
  innards.add(boxMesh(0.64, 0.735, 0.178, 1.26, 1.50, 1.558, matStand, 'sensorPost'));
  innards.add(boxMesh(0.62, 0.755, 1.25, 1.59, 1.518, 1.56, matBoard, 'sensorBoard'));
  innards.add(boxMesh(0.635, 0.74, 1.2944, 1.4104, 1.38, 1.52, matSensorA, 'sensorA'));
  innards.add(boxMesh(0.635, 0.74, 1.4296, 1.5456, 1.38, 1.52, matSensorB, 'sensorB'));
  innards.add(cylMesh('z', 0.028, 1.36, 1.385, K.LIGHT_X, K.Y_A, matLensA, 'lensA', 16));
  innards.add(cylMesh('z', 0.028, 1.36, 1.385, K.LIGHT_X, K.Y_B, matLensB, 'lensB', 16));
  innards.add(cylMesh('z', 0.040, 1.555, 1.60, K.LIGHT_X, K.Y_A, matLampA, 'lampA', 20));
  innards.add(cylMesh('z', 0.040, 1.555, 1.60, K.LIGHT_X, K.Y_B, matLampB, 'lampB', 20));
  innards.add(
    named(
      mesh(
        merge([
          boxGeo(-0.06, 0.06, 0.178, 0.65, 1.12, 1.24),
          (() => {
            const t = lathe(tubeProfile(0.022, 0.06, 0.64, 0.85));
            t.translate(0, 0, 1.18);
            return t;
          })()
        ]),
        matStand
      ),
      'ballPost'
    )
  );

  // ═════════════ 걸림 구슬과 용수철 ═════════════
  const follower = new THREE.Group();
  follower.name = 'follower';
  g.add(follower);
  follower.add(
    named(
      mesh(merge([new THREE.SphereGeometry(0.045, 24, 16), cylGeo('y', 0.018, -0.45, 0, 0, 0, 12), cylGeo('y', 0.052, -0.10, -0.07, 0, 0, 16)]), matSteel),
      'detentBall'
    )
  );
  const detentSpring = coilSpring('detentSpring', 5, 0.036, 0.008, 0x2fae5a);
  detentSpring.group.name = 'detentSpringG';
  detentSpring.group.position.set(0, 0.85, 1.18);
  detentSpring.group.rotation.z = Math.PI / 2;
  g.add(detentSpring.group);

  // ═════════════ 신호 그림판(실제 부품이 아니라 신호 그림) ═════════════
  const panelPost = cylMesh('y', 0.03, 0.178, 1.01, -1.331, 1.409, matStand, 'panelPost', 16);
  g.add(panelPost);
  const signalPanel = new THREE.Group();
  signalPanel.name = 'signalPanel';
  signalPanel.position.set(-1.32, 1.45, 1.42);
  signalPanel.rotation.y = Math.PI / 4;
  g.add(signalPanel);
  signalPanel.add(boxMesh(-0.625, 0.625, -0.45, 0.45, -0.030, 0, matPanel, 'panelBoard'));
  signalPanel.add(
    named(mesh(merge([boxGeo(-0.50, 0.50, 0.127, 0.133, 0, 0.004), boxGeo(-0.50, 0.50, -0.333, -0.327, 0, 0.004)]), matPanelLine), 'panelLines')
  );
  signalPanel.add(boxMesh(-0.5925, -0.5375, 0.2025, 0.2575, 0, 0.010, matSensorA, 'chipA'));
  signalPanel.add(boxMesh(-0.5925, -0.5375, -0.2575, -0.2025, 0, 0.010, matSensorB, 'chipB'));
  signalPanel.add(cylMesh('z', 0.030, 0, 0.015, 0.565, 0.23, matPLampA, 'panelLampA', 16));
  signalPanel.add(cylMesh('z', 0.030, 0, 0.015, 0.565, -0.23, matPLampB, 'panelLampB', 16));

  const waveGeo = new THREE.BoxGeometry(0.0070, K.WAVE_H, 0.008);
  const mkWave = (color: number, name: string): THREE.InstancedMesh => {
    const w = new THREE.InstancedMesh(waveGeo, glow(color, 1.1), K.WAVE_N);
    w.name = name;
    w.frustumCulled = false;
    w.userData.noAO = true;
    setMM(w, { kind: 'flow' });
    signalPanel.add(w);
    return w;
  };
  const waveA = mkWave(BLUE, 'waveA');
  const waveB = mkWave(ORANGE, 'waveB');

  // ═════════════ 적외선 점선(빛은 막히면 살 앞에서 끝난다) ═════════════
  const dashGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.070, 8);
  dashGeo.rotateX(Math.PI / 2);
  const irDashes = new THREE.InstancedMesh(dashGeo, glow(0xff3a2a, 1.6), 2 * K.IR_LINE);
  irDashes.name = 'irDashes';
  irDashes.frustumCulled = false;
  irDashes.userData.noAO = true;
  setMM(irDashes, { kind: 'flow' });
  innards.add(irDashes);

  // ═════════════ 화살표 ═════════════
  const fingerArrow = makeArrow(0.45, 0x7a4fd0, 'fingerArrow');
  g.add(fingerArrow);
  const turnForward = rotArrow(0.36, true);
  const turnBack = rotArrow(0.36, false);
  for (const [t, nm] of [
    [turnForward, 'turnForward'],
    [turnBack, 'turnBack']
  ] as const) {
    t.name = nm;
    t.position.set(0, 1.42, 1.30);
    t.traverse((o) => {
      if ((o as THREE.Mesh).isMesh === true) {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.color.set(0x2fae5a);
        m.emissive.set(0x2fae5a);
      }
    });
    g.add(t);
  }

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
    target: string;
    /** 제자리에서 도는 부품 — 선 끝을 처음 자리에 고정 */
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '마우스 휠', x: 0.10, y: 3.05, z: 0, target: 'wheelBody', still: true },
    { stage: 0, text: '누름 단추', x: -1.25, y: 2.75, z: 0.9, target: 'buttonSeams' },
    { stage: 0, text: '마우스 몸통', x: 1.75, y: 2.62, z: 0.2, target: 'shellTop' },
    { stage: 1, text: '마우스 휠', x: 0.85, y: 2.30, z: -0.35, target: 'wheelBody', still: true },
    { stage: 1, text: '살이 달린 원판', x: -0.75, y: 2.42, z: 1.05, target: 'shutterDisc', still: true },
    { stage: 1, text: '빛 내는 곳', x: 0.98, y: 1.86, z: 0.40, target: 'irBox' },
    { stage: 1, text: '빛 센서 둘', x: 1.10, y: 0.98, z: 1.45, target: 'sensorA' },
    { stage: 1, text: '걸림 용수철', x: 0.10, y: 0.50, z: 1.75, target: 'detentSpringEnd' },
    { stage: 1, text: '신호 그림판', x: -1.32, y: 2.08, z: 1.42, target: 'panelBoard' },
    { stage: 2, text: '센서 가', x: 0.86, y: 1.12, z: 1.62, target: 'lampA' },
    { stage: 2, text: '센서 나', x: 0.82, y: 1.74, z: 1.62, target: 'lampB' },
    { stage: 2, text: '적외선 내는 곳', x: 0.72, y: 1.86, z: 0.45, target: 'irBox' },
    { stage: 2, text: '원판의 살', x: -0.38, y: 2.30, z: 1.05, target: 'shutterDisc', still: true },
    { stage: 2, text: '신호 그림판', x: -1.32, y: 2.08, z: 1.42, target: 'panelBoard' }
  ];
  const TAG_SCALE = [0.75, 0.6, 0.48];
  const tagWraps: THREE.Group[] = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.scale.set(TAG_SCALE[d.stage]!, TAG_SCALE[d.stage]!, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const eTab = K.makeETable();
  const cur = { p: 0, th: 0, onA: true, onB: true, dir: 0 };
  const tmpM = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  const qId = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const stretch = new THREE.Vector3(1, K.WAVE_STRETCH, 1);
  const zero = new THREE.Vector3(0, 0, 0);
  const waveAv = new Uint8Array(K.WAVE_N);
  const waveBv = new Uint8Array(K.WAVE_N);

  // ───────────── 조작: 휠을 굴린 칸 수(한 칸 = 45°, 앞으로 + / 몸 쪽으로 −) ─────────────
  // 자동 움직임과 같은 θ 를 쓰므로 원판·센서·구슬·점선·파형·화살표가 모두 같은 식으로 바뀐다.
  const BLEND = 0.5;
  const CELL_MAX = 10;
  let manual = false;
  // 실제 휠은 걸림 때문에 칸 사이에 멈추지 않는다: 조작 값은 정수 칸(목표)이고, θ 는 한 칸 0.15 초의 빠르기로 목표까지 돈다
  const SPIN = 300; // 도/초 (한 칸 45° = 0.15 초)
  const M = { target: 0, th: 0, lastDir: 0, age: 99 };
  let fromTh = 0;
  let blendT = BLEND;
  let acc = 0;
  const hist = new Float64Array(K.WAVE_N); // 수동 중 과거 θ: hist[i] 는 0.025·i 초 전
  const tail = new Float64Array(K.WAVE_N); // 자동으로 돌아온 직후, 돌아오기 전 기록(tail[j] 는 돌아오기 j·0.025 초 전)
  let tailOn = false;

  /** 자동 상태에서 0.025·i 초 전의 θ. 돌아온 직후에는 그 이전 부분을 수동 때의 기록으로 잇는다 */
  const autoWaveTh = (i: number): number => {
    const ago = K.WAVE_DT * i;
    if (tailOn && ago > tm) return tail[Math.min(K.WAVE_N - 1, Math.round((ago - tm) / K.WAVE_DT))]!;
    return K.thetaOf(K.mod(K.mod(tm, K.T) - ago, K.T));
  };

  const apply = (): void => {
    const p = K.mod(tm, K.T);
    let th: number;
    let dir: number;
    if (manual) {
      th = M.th;
      const gap = 45 * M.target - M.th;
      dir = Math.abs(gap) > 1e-6 ? (gap > 0 ? 1 : -1) : M.age < 0.6 ? M.lastDir : 0;
      hist[0] = th;
    } else {
      th = K.thetaOf(p);
      if (blendT < BLEND) th = fromTh + (th - fromTh) * K.S(blendT / BLEND);
      dir = K.rollDir(p);
    }
    const onA = K.sensorOn(K.A_ANGLE, th);
    const onB = K.sensorOn(K.B_ANGLE, th);
    cur.p = p;
    cur.th = th;
    cur.onA = onA;
    cur.onB = onB;
    cur.dir = dir;

    rotor.rotation.z = th * K.DEG;
    // 구슬 높이는 접촉 표에서
    const c = K.AXLE_Y - K.eOf(eTab, th);
    follower.position.set(0, c, 1.18);
    detentSpring.set(c - 0.95);

    matLensA.emissiveIntensity = onA ? 1.2 : 0;
    matLensB.emissiveIntensity = onB ? 1.2 : 0;
    matLampA.emissiveIntensity = onA ? 1.4 : 0;
    matLampA.color.set(onA ? BLUE : DARK);
    matLampB.emissiveIntensity = onB ? 1.4 : 0;
    matLampB.color.set(onB ? ORANGE : DARK);
    matPLampA.emissiveIntensity = onA ? 1.4 : 0;
    matPLampA.color.set(onA ? BLUE : DARK);
    matPLampB.emissiveIntensity = onB ? 1.4 : 0;
    matPLampB.color.set(onB ? ORANGE : DARK);

    // 적외선 점선
    for (let j = 0; j < 2; j++) {
      const on = j === 0 ? onA : onB;
      const y = j === 0 ? K.Y_A : K.Y_B;
      for (let k = 0; k < K.IR_LINE; k++) {
        const z = K.irZ(k, p);
        let vis = z - 0.035 >= K.IR_Z0 && z + 0.035 <= 1.36;
        if (vis && !on && z + 0.035 > 1.0) vis = false; // 살이 막으면 살 앞에서 끝남
        if (vis) {
          tmpV.set(K.LIGHT_X, y, z);
          tmpM.compose(tmpV, qId, one);
        } else {
          tmpM.compose(tmpV, qId, zero);
        }
        irDashes.setMatrixAt(j * K.IR_LINE + k, tmpM);
      }
    }
    irDashes.instanceMatrix.needsUpdate = true;

    // 파형: 오른쪽이 지금, 왼쪽이 과거
    for (let i = 0; i < K.WAVE_N; i++) {
      const tth = manual ? hist[i]! : autoWaveTh(i);
      waveAv[i] = K.sensorOn(K.A_ANGLE, tth) ? 1 : 0;
      waveBv[i] = K.sensorOn(K.B_ANGLE, tth) ? 1 : 0;
    }
    for (let i = 0; i < K.WAVE_N; i++) {
      const x = K.WAVE_X0 - K.WAVE_DX * i;
      const a = waveAv[i] === 1;
      const an = i + 1 < K.WAVE_N ? waveAv[i + 1] === 1 : a;
      const b = waveBv[i] === 1;
      const bn = i + 1 < K.WAVE_N ? waveBv[i + 1] === 1 : b;
      tmpV.set(x, a !== an ? K.waveMid(false) : K.waveY(a, false), 0.012);
      tmpM.compose(tmpV, qId, a !== an ? stretch : one);
      waveA.setMatrixAt(i, tmpM);
      tmpV.set(x, b !== bn ? K.waveMid(true) : K.waveY(b, true), 0.012);
      tmpM.compose(tmpV, qId, b !== bn ? stretch : one);
      waveB.setMatrixAt(i, tmpM);
    }
    waveA.instanceMatrix.needsUpdate = true;
    waveB.instanceMatrix.needsUpdate = true;

    // 화살표: 손가락은 모든 단계, 도는 방향 표시는 1·2단계
    fingerArrow.visible = dir !== 0;
    fingerArrow.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    fingerArrow.position.set(0, 2.64, 0);
    turnForward.visible = stage >= 1 && dir === 1;
    turnBack.visible = stage >= 1 && dir === -1;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    shellG.visible = stage === 0;
    rotorInner.visible = stage >= 1;
    innards.visible = stage >= 1;
    follower.visible = stage >= 1;
    detentSpring.group.visible = stage >= 1;
    signalPanel.visible = stage >= 1;
    panelPost.visible = stage >= 1;
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '굴리는 방향', value: cur.dir === 1 ? '앞으로' : cur.dir === -1 ? '몸 쪽으로' : '멈춤(걸린 자리)' });
    out.push({ label: '가·나 센서', value: `${cur.onA ? '켜짐' : '꺼짐'} · ${cur.onB ? '켜짐' : '꺼짐'}` });
    out.push({ label: '두 자리 신호', value: `${cur.onA ? 1 : 0}${cur.onB ? 1 : 0}` });
    out.push({
      label: '신호 순서',
      value: cur.dir === 1 ? '00 → 10 → 11 → 01(가가 먼저 켜짐)' : cur.dir === -1 ? '00 → 01 → 11 → 10(나가 먼저 켜짐)' : '그대로'
    });
    out.push({
      label: '굴린 칸',
      value: manual ? `${M.th >= 0 ? '앞으로' : '몸 쪽으로'} ${Math.abs(M.th / 45).toFixed(1)}칸(목표 ${M.target}칸)` : K.cellsNote(cur.p)
    });
    if (manual) out.push({ label: '휠이 돈 각', value: `${M.th.toFixed(1)}°` });
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '휠이 돌면 원판의 살이 빛을 막았다 통과시켜요. 빛이 깜빡인 횟수로 굴린 양을 알아요'
          : '두 센서는 살 간격의 1/4만큼 어긋나 있어요. 앞으로 굴리면 센서 「가」가, 몸 쪽으로 굴리면 센서 「나」가 먼저 켜져요'
    });
    out.push({
      label: '메모',
      value: '적외선은 실제로 눈에 보이지 않아요. 붉은 점선으로 아주 느리게 나타냈어요. 살의 수를 줄이고 센서 사이를 벌려 크게 그렸어요'
    });
    out.push({ label: '메모', value: '골이 있는 바퀴에 용수철이 구슬을 눌러 톡톡 걸리는 느낌을 내요. 이 부품이 없어도 빛으로 방향을 알 수 있어요' });
    out.push({ label: '메모', value: '빛 대신 전기 접점이나 자석을 쓰는 휠도 있어요. 걸리는 횟수와 화면이 움직이는 양은 제품과 설정에 따라 달라요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '휠을 앞으로 세 칸, 다시 몸 쪽으로 세 칸 굴려요. 보라 화살표는 손가락이 미는 힘이에요.', view: { pos: [2.72, 4.85, 5.73], target: [0.05, 1.2, 0] } },
      { id: 'inside', label: '속 보기', hint: '휠과 함께 도는 원판을 보세요. 살이 빛을 막으면 센서의 불이 꺼져요.', view: { pos: [2.82, 2.84, 4.02], target: [-0.27, 1.42, 0.93] } },
      { id: 'light', label: '빛과 두 센서', hint: '굴리는 방향을 바꾸면 파랑과 주황 중 먼저 켜지는 센서가 바뀌어요. 붉은 점선은 눈에 안 보이는 적외선이에요.', view: { pos: [2.33, 2.57, 3.74], target: [-0.22, 1.54, 1.19] } }
    ],
    setStage,
    controls: [{ id: 'wheel', label: '휠 굴린 칸', min: -CELL_MAX, max: CELL_MAX, step: 1, value: 0, unit: '칸' }],
    presets: [
      { label: '한 칸 앞', values: { wheel: 1 } },
      { label: '한 칸 뒤', values: { wheel: -1 } },
      { label: '세 칸 앞', values: { wheel: 3 } },
      { label: '처음', values: { wheel: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wheel') return;
      const nv = Math.round(Math.max(-CELL_MAX, Math.min(CELL_MAX, v)));
      if (!manual) {
        // 지금 보이는 θ 에서 이어서 시작(과거 파형은 지금까지의 기록을 그대로 쓴다)
        let th0 = K.thetaOf(K.mod(tm, K.T));
        if (blendT < BLEND) th0 = fromTh + (th0 - fromTh) * K.S(blendT / BLEND);
        for (let i = 0; i < K.WAVE_N; i++) hist[i] = autoWaveTh(i);
        M.th = th0;
        M.lastDir = 0;
        M.age = 99;
        tailOn = false;
        manual = true;
        acc = 0;
      }
      const d = 45 * nv - M.th;
      if (Math.abs(d) > 1e-6) {
        M.lastDir = d > 0 ? 1 : -1;
        M.age = 0;
      }
      M.target = nv;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 한 바퀴(360°) 단위로 줄여 가장 가까운 자세에서 자동 움직임(θ = 0)으로 부드럽게 돌아간다. 파형은 기록을 그대로 흘려보낸다
      fromTh = M.th - 360 * Math.round(M.th / 360);
      tail.set(hist);
      tailOn = true;
      blendT = 0;
      manual = false;
      tm = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (blendT < BLEND) blendT = Math.min(BLEND, blendT + dt);
      if (tailOn && tm >= K.WAVE_N * K.WAVE_DT) tailOn = false;
      if (manual) {
        M.age += dt;
        const gap = 45 * M.target - M.th;
        const stepD = SPIN * dt;
        M.th = Math.abs(gap) <= stepD ? 45 * M.target : M.th + Math.sign(gap) * stepD;
        acc += dt;
        let n = 0;
        while (acc >= K.WAVE_DT && n < K.WAVE_N) {
          acc -= K.WAVE_DT;
          hist.copyWithin(1, 0, K.WAVE_N - 1);
          n++;
        }
        if (acc > K.WAVE_DT) acc = 0;
      }
      apply();
    },
    view: { pos: [2.72, 4.85, 5.73], target: [0.05, 1.2, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
