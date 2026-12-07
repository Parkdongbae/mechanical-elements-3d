// 110 여행 가방의 늘어나는 손잡이 — 단추를 누르면 관 속의 긴 막대가 내려가고, 막대 끝 돌기가 잠금 핀의 비스듬한 홈을 밀어 핀을 안으로 끌어들인다.
// 핀이 바깥 관 구멍에서 빠지면 안쪽 관이 미끄러지고, 단추를 놓으면 핀 용수철이 핀을 밀어 다음 구멍에서 딸깍 잠긴다.
// 설계표 docs/modern100-sheets/110.md · 식은 kit/k110.ts. 자동은 시각 t 만의 닫힌 식(T = 16 초), 조작은 단추 b 와 손잡이 위치 e 를 적분한다.
// 오른쪽(x > 0)을 만들고 왼쪽은 scale.x = −1 로 복제한다(재질은 양면). 1·2단계는 관·손잡이의 앞쪽 벽과 위 고리를 감춘다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k110';
import { mdPluck } from '../sound';

const PURPLE = 0x7a4fd0;
const GREEN = 0x3aa55a;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ds = <M extends THREE.Material>(m: M): M => {
  m.side = THREE.DoubleSide;
  return m;
};

// ───────────── 모양 만들기 ─────────────

/** 위에서 본 판(x z 범위), 높이 y0~y1, 구멍들 [x0, x1, z0, z1] */
function slabXZ(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, holes: [number, number, number, number][] = []): THREE.BufferGeometry {
  // 모양 좌표 (x, w), w = −z
  const sh = shapeFrom([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]]);
  for (const [a, b, c, d] of holes) sh.holes.push(shapeFrom([[a, -d], [b, -d], [b, -c], [a, -c]]));
  const g = extrude(sh, y1 - y0, 0, 4);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 옆벽(x0~x1, y0~y1, z0~z1)에 y 가 hc ± hy, z 가 hz0~hz1 인 구멍들을 낸 상자 조각 묶음 */
function wallWithHoles(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hcs: readonly number[], hy: number, hz0: number, hz1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  let y = y0;
  for (const c of hcs) {
    parts.push(boxGeo(x0, x1, y, c - hy, z0, z1));
    parts.push(boxGeo(x0, x1, c - hy, c + hy, z0, hz0));
    parts.push(boxGeo(x0, x1, c - hy, c + hy, hz1, z1));
    y = c + hy;
  }
  parts.push(boxGeo(x0, x1, y, y1, z0, z1));
  return merge(parts);
}

/** 잠금 핀: (x, y) 윤곽을 깊이 .03 으로 민 것. 몸통 x 0~.05 · y ±.04, 코 x .05~.075 · y ±.015, 비스듬한 홈은 (.013, .025)~(.038, −.025) 둥근 끝 홈(폭 .011) */
function pinGeo(): THREE.BufferGeometry {
  const sh = shapeFrom([
    [0, -0.04],
    [0.05, -0.04],
    [0.05, -0.015],
    [0.075, -0.015],
    [0.075, 0.015],
    [0.05, 0.015],
    [0.05, 0.04],
    [0, 0.04]
  ]);
  sh.holes.push(stadiumShape(0.013, 0.025, 0.038, -0.025, 0.0055));
  return extrude(sh, 0.03, 0, 12);
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** +x 방향 화살표(길이는 setArrow 로). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, kind: 'arrow' | 'flow', thick = 1): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014 * thick, 0.014 * thick, 1, 10);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04 * thick, 1, 14);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.5, 0, 0);
  const bar = mesh(barG, m);
  const head = mesh(headG, m);
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind });
  return { grp, bar, head };
}

const AX = v3(1, 0, 0);
const tmpD = v3(0, 0, 0);
function setArrow(a: Arrow, from: [number, number, number], to: [number, number, number]): void {
  tmpD.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = Math.max(0.02, tmpD.length());
  tmpD.multiplyScalar(1 / len);
  a.grp.position.set(from[0], from[1], from[2]);
  a.grp.quaternion.setFromUnitVectors(AX, tmpD);
  const hl = Math.min(0.08, 0.5 * len);
  a.bar.scale.x = Math.max(0.001, len - hl);
  a.head.scale.x = hl;
  a.head.position.x = len - hl;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  /** 이름표 자리(e = 0 일 때). 카메라가 따라가는 만큼 위로 올라간다 */
  pos: [number, number, number];
  tip: THREE.Object3D;
  /** 보이는 조건(없으면 늘 보임) */
  when?: (e: number) => boolean;
}

/** 단계별로 카메라가 e 의 몇 배만큼 따라 올라가는가 */
const FOLLOW = [0.5, 1.0, 1.0];
/** 단계 카메라(손잡이가 접힌 e = 0 일 때의 구도 — 늘어나면 FOLLOW 만큼 올라간다) */
const VIEW0 = { pos: [1.75, 2.45, 4.6] as [number, number, number], target: [0, 1.5, -0.2] as [number, number, number] };
const VIEW1 = { pos: [1.2, 2.2, 3.47] as [number, number, number], target: [0.2, 1.65, 0.07] as [number, number, number] };
// 앱의 가장 가까운 거리(0.4)에 가깝게 둔다 — 핀·홈·돌기·용수철·구멍(폭 약 0.15)이 화면 폭의 40% 쯤
const VIEW2 = { pos: [0.712, 0.62, 0.461] as [number, number, number], target: [0.565, 0.57, 0.07] as [number, number, number] };

export default function buildD110(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.0, 1.6));

  // ───────────── 재질 ─────────────
  const matCase = paint(0x2f6b6b, { roughness: 0.5, metalness: 0 });
  const matCaseLine = paint(0x244f4f, { roughness: 0.6, metalness: 0 });
  const matCaster = plastic(0x2a3138);
  const matOuter = ds(paint(0xc9d1d7, { metalness: 0.5, roughness: 0.35 }));
  const matInner = ds(paint(0xa9b3bb, { metalness: 0.5, roughness: 0.35 }));
  const matDark = ds(paint(0x55606a, { metalness: 0.5, roughness: 0.4 }));
  const matGrip = ds(paint(0x2a3138, { metalness: 0.2, roughness: 0.5 }));
  const matBar = ds(paint(0x8e979f, { metalness: 0.6, roughness: 0.35 }));
  const matBtn = ds(paint(0xd0453a, { roughness: 0.45, metalness: 0 }));
  const matPin = ds(paint(0xd8b04a, { metalness: 0.4, roughness: 0.35 }));

  // ───────────── 묶음 ─────────────
  const innerG = named(new THREE.Group(), 'innerG'); // position.y = e
  const pushG = named(new THREE.Group(), 'pushG'); // innerG 안, position.y = −0.05p
  const arrowG = named(new THREE.Group(), 'arrows');
  const tagRoot = named(new THREE.Group(), 'tags');
  innerG.add(pushG);
  g.add(innerG, arrowG, tagRoot);

  // ───────────── 가방 · 바퀴 ─────────────
  g.add(named(mesh(rboxGeo(-0.75, 0.75, 0.3, 1.95, -0.6, 0, 0.06), matCase), 'case'));
  g.add(named(mesh(merge([boxGeo(-0.26, -0.24, 0.4, 1.85, 0, 0.003), boxGeo(0.24, 0.26, 0.4, 1.85, 0, 0.003)]), matCaseLine), 'caseLines'));
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      for (const z of [-0.08, -0.52]) {
        const xc = sx * 0.68;
        parts.push(cylGeo('x', 0.06, xc - 0.025, xc + 0.025, 0.24, z, 28));
        parts.push(boxGeo(xc - 0.03, xc + 0.03, 0.28, 0.3, z - 0.05, z + 0.05));
      }
    }
    g.add(named(mesh(merge(parts), matCaster), 'caster'));
  }

  // ───────────── 한쪽 묶음(오른쪽 x > 0, 왼쪽은 scale.x = −1 복제) ─────────────
  interface Side {
    pin: THREE.Mesh;
    spring: ReturnType<typeof coilSpring>;
    hideNear: THREE.Object3D[];
  }
  const sides: Side[] = [];
  const makeSide = (sg: 1 | -1): Side => {
    const n = sg > 0 ? 'R' : 'L';
    const fixed = named(new THREE.Group(), `fixed${n}`);
    const inner = named(new THREE.Group(), `inner${n}`);
    const push = named(new THREE.Group(), `push${n}`);
    for (const o of [fixed, inner, push]) o.scale.x = sg;
    g.add(fixed);
    innerG.add(inner);
    pushG.add(push);

    // 바깥 관: 밑판 · 먼 벽 · 안 옆벽 · 바깥 옆벽(구멍 셋) / 가까운 벽은 따로(1·2단계에서 감춘다)
    fixed.add(
      named(
        mesh(
          merge([
            boxGeo(0.47, 0.63, 0.4, 0.41, 0.03, 0.11),
            boxGeo(0.47, 0.63, 0.41, 1.92, 0.03, 0.038),
            boxGeo(0.47, 0.478, 0.41, 1.92, 0.038, 0.102),
            wallWithHoles(0.622, 0.63, 0.41, 1.92, 0.038, 0.102, K.HOLE_Y, 0.018, 0.052, 0.088)
          ]),
          matOuter
        ),
        `outer${n}`
      )
    );
    const outerNear = named(mesh(boxGeo(0.47, 0.63, 0.41, 1.92, 0.102, 0.11), matOuter), `outerNear${n}`);
    fixed.add(outerNear);
    fixed.add(named(mesh(merge([boxGeo(0.47, 0.63, 0.4, 0.46, 0, 0.03), boxGeo(0.47, 0.63, 1.86, 1.92, 0, 0.03)]), matDark), `bracket${n}`));
    const collar = named(mesh(slabXZ(0.46, 0.64, 0, 0.12, 1.92, 1.97, [[0.478, 0.622, 0.038, 0.102]]), matGrip), `collar${n}`);
    fixed.add(collar);

    // 안쪽 관(innerG): 먼 벽 · 안 옆벽 · 바깥 옆벽(구멍 하나) / 가까운 벽은 따로, 아래 끝은 핀 받침이 막는다
    inner.add(
      named(
        mesh(
          merge([
            boxGeo(0.48, 0.62, 0.5, 2.0, 0.04, 0.046),
            boxGeo(0.48, 0.486, 0.5, 2.0, 0.046, 0.094),
            wallWithHoles(0.614, 0.62, 0.5, 2.0, 0.046, 0.094, [0.56], 0.016, 0.052, 0.088)
          ]),
          matInner
        ),
        `innerTube${n}`
      )
    );
    const innerNear = named(mesh(boxGeo(0.48, 0.62, 0.5, 2.0, 0.094, 0.1), matInner), `innerNear${n}`);
    inner.add(innerNear);
    inner.add(named(mesh(boxGeo(0.486, 0.614, 0.5, 0.52, 0.046, 0.094), matDark), `guide${n}`));

    // 잠금 핀(구멍과 비스듬한 홈이 정말 뚫려 있다)과 핀 용수철
    const pin = named(mesh(pinGeo(), matPin), `pin${n}`);
    pin.position.set(K.pinX(0), 0.56, 0.07);
    inner.add(pin);
    const spring = coilSpring(`pinSpring${n}`, 4, 0.012, 0.003, 0x8e979f);
    spring.group.position.set(0.486, 0.56, 0.07);
    spring.set(K.pinX(0) - 0.486);
    inner.add(spring.group);

    // 미는 막대와 끝 돌기(pushG)
    push.add(named(mesh(cylGeo('y', 0.004, 0.585, 2.08, 0.574, 0.05, 10), matBar), `rod${n}`));
    push.add(named(mesh(cylGeo('z', 0.005, 0.048, 0.09, 0.574, 0.585, 12), matDark), `peg${n}`));

    return { pin, spring, hideNear: [outerNear, innerNear, collar] };
  };
  const sideR = makeSide(1);
  const sideL = makeSide(-1);
  sides.push(sideR, sideL);

  // ───────────── 손잡이(innerG) · 단추 · 가로대(pushG) ─────────────
  const gripNear = named(mesh(boxGeo(-0.64, 0.64, 1.98, 2.15, 0.11, 0.12), matGrip), 'gripNear');
  innerG.add(gripNear);
  innerG.add(
    named(
      mesh(
        merge([
          slabXZ(-0.64, 0.64, 0.02, 0.12, 2.15, 2.18, [[-0.125, 0.125, 0.04, 0.1]]),
          slabXZ(-0.64, 0.64, 0.02, 0.12, 1.97, 1.98, [[0.478, 0.622, 0.038, 0.102], [-0.622, -0.478, 0.038, 0.102]]),
          boxGeo(-0.64, 0.64, 1.98, 2.15, 0.02, 0.03),
          boxGeo(0.63, 0.64, 1.98, 2.15, 0.03, 0.11),
          boxGeo(-0.64, -0.63, 1.98, 2.15, 0.03, 0.11)
        ]),
        matGrip
      ),
      'grip'
    )
  );
  pushG.add(named(mesh(boxGeo(-0.12, 0.12, 2.11, 2.23, 0.045, 0.095), matBtn), 'button'));
  pushG.add(named(mesh(boxGeo(-0.585, 0.585, 2.08, 2.11, 0.044, 0.056), matBar), 'crossbar'));

  // ───────────── 화살표 ─────────────
  const pressBtn = makeArrow('pressBtn', PURPLE, 'arrow');
  const pullUp = makeArrow('pullUp', PURPLE, 'arrow');
  const pushDown = makeArrow('pushDown', PURPLE, 'arrow');
  const pinMove = makeArrow('pinMove', GREEN, 'flow', 0.3); // 핀 코(높이 .03)보다 작게
  arrowG.add(pressBtn.grp, pullUp.grp, pushDown.grp, pinMove.grp);

  // ───────────── 이름표 ─────────────
  const pinR = sideR.pin;
  const tips = {
    grip0: tipMesh('tipGrip0', innerG, -0.4, 2.18, 0.07),
    btn0: tipMesh('tipBtn0', pushG, 0, 2.23, 0.07),
    inner0: tipMesh('tipInner0', innerG, 0.62, 1.9, 0.07),
    outer0: tipMesh('tipOuter0', g, 0.63, 1.3, 0.07),
    case0: tipMesh('tipCase0', g, -0.4, 1.2, 0),
    caster0: tipMesh('tipCaster0', g, 0.705, 0.24, -0.08),
    btn1: tipMesh('tipBtn1', pushG, 0, 2.125, 0.095),
    cross1: tipMesh('tipCross1', pushG, -0.2, 2.095, 0.056),
    rod1: tipMesh('tipRod1', pushG, 0.574, 1.5, 0.054),
    // 핀 몸통 앞면 오른쪽 위(코는 관 벽 구멍 속에 있어 핀이 움직이면 벽 뒤로 숨는다)
    pin1: tipMesh('tipPin1', pinR, 0.035, 0.03, 0.015),
    spring1: tipMesh('tipSpring1', sideR.spring.group, 0.003, 0, 0.015),
    // 바깥 관은 움직이지 않고 카메라는 손잡이를 따라 올라가므로, 이 둘의 선 끝은 apply 에서 핀 높이 가까이로 옮긴다
    hole1: tipMesh('tipHole1', g, 0.63, 0.56, 0.095),
    inner1: tipMesh('tipInner1', innerG, 0.55, 1.3, 0.046),
    outer1: tipMesh('tipOuter1', g, 0.63, 1.15, 0.095),
    pin2: tipMesh('tipPin2', pinR, 0.035, 0.03, 0.015),
    // 홈 아래 끝의 오른쪽 가장자리(돌기는 홈 가운데 선을 따라 내려오므로 돌기의 선과 엇갈리지 않는 자리)
    groove2: tipMesh('tipGroove2', pinR, 0.042, -0.018, 0.015),
    peg2: tipMesh('tipPeg2', pushG, 0.574, 0.585, 0.09),
    rod2: tipMesh('tipRod2', pushG, 0.574, 0.66, 0.054),
    spring2: tipMesh('tipSpring2', sideR.spring.group, 0.003, 0, 0.015),
    hole2: tipMesh('tipHole2', g, 0.63, 0.53, 0.07)
  };
  const TAGS: TagDef[] = [
    { stage: 0, text: '손잡이', k: 0.75, pos: [-0.95, 2.75, 0.4], tip: tips.grip0 },
    { stage: 0, text: '단추', k: 0.75, pos: [0.45, 2.85, 0.4], tip: tips.btn0 },
    { stage: 0, text: '안쪽 관', k: 0.75, pos: [1.15, 2.25, 0.4], tip: tips.inner0, when: (e) => e > 0.2 },
    { stage: 0, text: '바깥 관', k: 0.75, pos: [1.15, 1.3, 0.4], tip: tips.outer0 },
    { stage: 0, text: '여행 가방', k: 0.75, pos: [-1.3, 1.2, 0.3], tip: tips.case0 },
    { stage: 0, text: '바퀴', k: 0.7, pos: [1.05, 0.42, 0.4], tip: tips.caster0 },
    { stage: 1, text: '단추', k: 0.55, pos: [-0.25, 2.75, 0.3], tip: tips.btn1 },
    { stage: 1, text: '가로대', k: 0.55, pos: [-0.6, 2.45, 0.3], tip: tips.cross1 },
    { stage: 1, text: '미는 막대', k: 0.55, pos: [1.05, 1.6, 0.3], tip: tips.rod1 },
    { stage: 1, text: '잠금 핀', k: 0.55, pos: [1.1, 0.75, 0.3], tip: tips.pin1 },
    { stage: 1, text: '핀 용수철', k: 0.55, pos: [0.05, 0.65, 0.3], tip: tips.spring1 },
    // 바깥 관 구멍: 핀이 구멍 가까이 있을 때만(구멍 사이를 지나는 동안은 가리킬 구멍이 핀에서 멀어 선이 다른 선과 엇갈린다)
    { stage: 1, text: '바깥 관 구멍', k: 0.55, pos: [1.15, 0.98, 0.3], tip: tips.hole1, when: (e) => K.dmin(e) < 0.04 },
    { stage: 1, text: '안쪽 관', k: 0.55, pos: [-0.1, 1.4, 0.3], tip: tips.inner1 },
    { stage: 1, text: '바깥 관', k: 0.55, pos: [1.2, 1.25, 0.3], tip: tips.outer1 },
    // 잠금 핀 단계는 카메라가 핀에서 약 0.42 떨어져 있어 이름표도 작게(높이 약 0.03) 둔다
    { stage: 2, text: '잠금 핀', k: 0.09, pos: [0.69, 0.625, 0.09], tip: tips.pin2 },
    { stage: 2, text: '비스듬한 홈', k: 0.09, pos: [0.58, 0.455, 0.09], tip: tips.groove2 },
    { stage: 2, text: '막대 끝 돌기', k: 0.09, pos: [0.49, 0.625, 0.09], tip: tips.peg2 },
    { stage: 2, text: '미는 막대', k: 0.09, pos: [0.65, 0.68, 0.09], tip: tips.rod2 },
    { stage: 2, text: '핀 용수철', k: 0.09, pos: [0.45, 0.515, 0.09], tip: tips.spring2 },
    { stage: 2, text: '바깥 관 구멍', k: 0.09, pos: [0.705, 0.5, 0.09], tip: tips.hole2, when: (e) => K.dmin(e) < 0.04 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0; // 자동 시각
  let stage = 0;
  let manual = false;
  let bM = 0; // 조작: 단추(0~1)
  let eM = 0; // 조작: 손잡이 늘어난 길이
  let tgtE = 0; // 조작: 목표 높이
  let lastSpeed = -1;
  let lastUpd = -1e9;
  // 정지 단추를 누르면 update 가 오지 않는다: 마지막 update 뒤 250ms 가 지났으면 정지로 보고 조작을 바로 목표 자세로 놓는다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const realS = (): number => performance.now() / 1000;
  // 손 화살표: 손잡이가 실제로 움직인 뒤 0.8초 동안만(실제 시각으로 재서 정지 중에도 사라진다)
  let moveStamp = -1e9;
  let moveDir = 0;
  let pUpStamp = -1e9;
  let lastP = 0;
  let sndP = 0;
  const cur = { b: 0, e: 0, p: 0 };
  const follow: [number, number, number] = [0, 0, 0];

  // 「자동으로 보기」로 돌아갈 때: 손으로 둔 자세에서 자동 자세로 0.4초(실제 시각) 동안 부드럽게 옮긴다
  const BLEND = 0.4;
  let blendT0 = -1e9;
  const blendFrom = { b: 0, e: 0 };
  const blending = (): boolean => !manual && realS() - blendT0 < BLEND;
  const readState = (): void => {
    cur.b = manual ? bM : K.autoB(tm);
    cur.e = manual ? eM : K.autoE(tm);
    if (blending()) {
      const s = K.S((realS() - blendT0) / BLEND);
      cur.b = blendFrom.b + (cur.b - blendFrom.b) * s;
      cur.e = blendFrom.e + (cur.e - blendFrom.e) * s;
    }
    cur.p = K.pOf(cur.b, cur.e);
  };

  const apply = (): void => {
    readState();
    const { b, e, p } = cur;
    innerG.position.y = e;
    pushG.position.y = -K.PRESS * p;
    const px = K.pinX(p);
    for (const s of sides) {
      s.pin.position.x = px;
      s.spring.set(px - 0.486);
    }
    follow[1] = FOLLOW[stage]! * e;

    // 화살표
    let up: boolean;
    let down: boolean;
    let pUp: boolean;
    if (manual) {
      const live = realS() - moveStamp < 0.8;
      up = live && moveDir > 0;
      down = live && moveDir < 0;
      if (p > lastP + 1e-4) pUpStamp = realS();
      pUp = realS() - pUpStamp < 0.4;
    } else {
      const dE = (K.autoE(tm + 0.02) - e) / 0.02;
      up = dE > 0.02;
      down = dE < -0.02;
      pUp = (K.pOf(K.autoB(tm + 0.02), K.autoE(tm + 0.02)) - p) / 0.02 > 0.05;
    }
    lastP = p;
    pressBtn.grp.visible = b > 0.02;
    if (pressBtn.grp.visible) setArrow(pressBtn, [0, 2.5 + e, 0.07], [0, 2.235 + e - K.PRESS * p, 0.07]);
    pullUp.grp.visible = up;
    if (up) setArrow(pullUp, [-0.35, 2.19 + e, 0.07], [-0.35, 2.54 + e, 0.07]);
    pushDown.grp.visible = down;
    if (down) setArrow(pushDown, [-0.35, 2.54 + e, 0.07], [-0.35, 2.19 + e, 0.07]);
    pinMove.grp.visible = stage === 2 && pUp;
    if (pinMove.grp.visible) setArrow(pinMove, [0.665, 0.59 + e, 0.09], [0.615, 0.59 + e, 0.09]);

    // 지시선 자리: 핀과 가장 가까운 바깥 관 구멍(관 속 단계는 구멍 옆 벽면, 잠금 핀 단계는 구멍 아래 벽면), 바깥 관은 핀보다 조금 위(관 위 끝 1.92 안)
    const hy = K.nearestHoleY(0.56 + e);
    tips.hole1.position.y = hy;
    tips.hole2.position.y = hy - 0.03;
    tips.outer1.position.y = Math.min(1.88, 1.15 + e);

    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis && def.when !== undefined) vis = def.when(e);
      if (vis) w.position.set(def.pos[0], def.pos[1] + FOLLOW[stage]! * e, def.pos[2]);
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const showNear = stage === 0;
    for (const s of sides) for (const o of s.hideNear) o.visible = showNear;
    gripNear.visible = showNear;
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const startManual = (): void => {
    if (manual) return;
    readState(); // 지금 보이는 자세(자동으로 돌아가는 중이면 그 중간)에서 시작한다
    manual = true;
    eM = cur.e;
    bM = 0;
  };
  const setControl = (id: string, v: number): void => {
    if (id === 'press') {
      startManual();
      bM = K.cl(v / 100);
    } else if (id === 'height') {
      startManual();
      tgtE = K.EK[Math.max(0, Math.min(2, Math.round(v)))]!;
    } else return;
    if (stopped()) {
      // 정지 중이면 update 가 오지 않으므로 바로 닿을 자리에 놓는다
      const ne = K.stepE(eM, bM, tgtE, 100);
      if (Math.abs(ne - eM) > 1e-9) {
        moveDir = Math.sign(ne - eM);
        moveStamp = realS();
        eM = ne;
      }
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    if (manual || blending()) apply(); // 정지 중에도 손 화살표가 꺼지고, 자동으로 돌아가는 옮김이 끝나게
    readState();
    const { b, e, p } = cur;
    const out: MovementNote[] = [];
    out.push({ label: '단추', value: `${Math.round(100 * b)}%` });
    const hv = e < 0.01 ? '접힘' : Math.abs(e - 0.5) < 0.01 ? '가운데' : e > 0.94 ? '끝까지' : `움직이는 중(${e.toFixed(2)})`;
    out.push({ label: '손잡이 높이', value: hv });
    const al = K.aligned(e);
    let pinText: string;
    if (b >= K.BREL) pinText = '안으로 들어감(풀림)';
    else if (!al) pinText = '바깥 관 벽에 눌려 있음';
    else if (p < 0.05) pinText = '바깥 관 구멍에 끼움(잠김)';
    else pinText = '구멍에 끼운 채 조금 들어감';
    out.push({ label: '잠금 핀', value: pinText });
    if (manual && b < K.BREL && al && Math.abs(tgtE - e) > 1e-6) out.push({ label: '잠김', value: '단추를 56% 넘게 눌러야 움직여요' });
    const principle = [
      '단추를 누른 동안만 손잡이가 움직여요. 놓으면 다음 높이의 구멍에서 핀이 끼워져 잠겨요.',
      '단추와 가로대, 관 속의 긴 막대는 한 몸이에요. 단추를 누르면 막대가 내려가 맨 아래의 잠금 핀을 끌어들여요. 왼쪽과 오른쪽 관에서 함께 일어나요.',
      '비스듬한 홈이 위아래 움직임을 옆 움직임으로 바꿔요. 막대가 0.05 내려가면 핀은 0.025 들어가요. 손을 떼면 핀 용수철이 핀을 밀고, 홈이 돌기를 밀어 단추도 올라와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '색: 노랑 = 잠금 핀, 빨강 = 단추, 은색 = 바깥 관, 짙은 은색 = 안쪽 관, 보라 화살표 = 손의 힘, 초록 화살표 = 핀이 가는 쪽.' });
    const memo2 = [
      '관·핀·단추를 크게 그렸고 관을 가방 밖에 붙였어요. 관이 셋인 손잡이도 많아요. 안쪽 관은 손잡이가 늘어날 때만 밖으로 나와요.',
      '관 속이 보이게 바깥 관과 안쪽 관, 손잡이의 앞쪽(카메라 쪽) 벽과 위 고리를 감췄어요. 관·핀·단추를 크게 그렸고 관을 가방 밖에 붙였어요.',
      '핀이 보이게 바깥 관과 안쪽 관, 손잡이의 앞쪽(카메라 쪽) 벽과 위 고리를 감췄어요. 핀과 홈을 크게 그렸고, 손잡이가 늘어나면 카메라도 함께 올라가요.'
    ];
    out.push({ label: '메모', value: memo2[stage]! });
    out.push({ label: '메모', value: '손잡이를 접을 때 관 사이에 손가락이 끼지 않게 조심하세요. 잠기지 않은 채 들어 올리면 손잡이가 빠질 수 있어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '단추를 누른 채 손잡이를 끌어올리고, 놓으면 다음 높이에서 딸깍 잠겨요.', view: VIEW0 },
      { id: 'inside', label: '관 속', hint: '단추를 누르면 관 속의 긴 막대가 내려가 아래의 노란 잠금 핀을 끌어당겨요.', view: VIEW1 },
      { id: 'pin', label: '잠금 핀', hint: '막대 끝 돌기가 비스듬한 홈을 밀면 핀이 옆으로 들어가 구멍에서 빠져요.', view: VIEW2 }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'press', label: '단추 누르기', min: 0, max: 100, step: 10, value: 0, unit: '%' },
      { id: 'height', label: '손잡이 높이', min: 0, max: 2, step: 1, value: 0, unit: '칸' }
    ],
    presets: [
      { label: '눌러서 끝까지', values: { press: 100, height: 2 } },
      { label: '눌러서 접기', values: { press: 100, height: 0 } },
      { label: '단추 놓기', values: { press: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 손으로 둔 자세와 가장 비슷한 시각에서 이어서 움직인다(움직이는 도중이면 같은 자세가 없어, 남는 차이는 0.4초 동안 옮긴다)
      let best = 0;
      let bestD = Infinity;
      for (let t = 0; t < K.T; t += 0.05) {
        const d = Math.abs(K.autoE(t) - eM) + 0.5 * Math.abs(K.autoB(t) - bM);
        if (d < bestD - 1e-9) {
          bestD = d;
          best = t;
        }
      }
      blendFrom.b = bM;
      blendFrom.e = eM;
      blendT0 = realS();
      manual = false;
      tm = best;
      apply();
    },
    isManual: () => manual,
    followPoint: () => follow,
    notes,
    update(dt: number, speed: number): void {
      const sp = Math.max(0, speed);
      lastSpeed = speed;
      lastUpd = performance.now();
      if (manual) {
        const ne = K.stepE(eM, bM, tgtE, dt * sp);
        if (Math.abs(ne - eM) > 1e-9) {
          moveDir = Math.sign(ne - eM);
          moveStamp = realS();
          eM = ne;
        }
      } else tm += dt * sp;
      apply();
      // 딸깍: 핀이 구멍과 맞으면서 절반 아래로 돌아오는 순간 한 번(시각이 건너뛴 때는 내지 않는다)
      const { p, e } = cur;
      if (sp > 0 && dt * sp < 0.5 && !blending() && sndP >= 0.5 && p < 0.5 && K.aligned(e)) mdPluck(1200, 0.5);
      sndP = p;
    },
    view: VIEW0,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
