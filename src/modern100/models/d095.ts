// 095 낙하 놀이기구의 자석 브레이크 — 좌석 틀의 영구 자석이 기둥의 금속판 옆을 지나가며 판에 전류를 만들고, 그 전류가 움직임을 막는 힘을 낸다.
// 느려지면 힘도 약해져 무게와 같아지고(정해지는 빠르기 vt = mG/C), 마지막은 완충기가 세운다. 설계표 docs/modern100-sheets/095.md · 식은 kit/k095.ts.
// 모든 움직임은 시각 t 만의 닫힌 식이다(T = 15초). 조작 값 m(무게)이 바뀌면 자석 구간의 시간표(RK4)를 다시 만든다.
// 좌표: 바닥 floorStand(3.4, 2.3), 탑은 z −.5~−.16, 좌석은 +z 쪽, 오른쪽 +x. 2단계는 중심 (0, 1.72, 0)의 확대 그림.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k095';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HAND = 0x7a4fd0;
const GREEN = 0x2fae5a;
const BLUE = 0x2f7fd8;
const RED = 0xe03a2e;
const YEL = 0xf2b619;

// ───────────── 도우미 ─────────────
/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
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

function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  hl: number;
  len: number;
}
/** 위·아래를 가리키는 화살표. 밑 = 그룹 원점, 위쪽 방향이 +y. 막대 r, 원뿔 r·길이 min(최대, .55 길이) */
function makeArrow(name: string, color: number, shaftR = 0.016, coneR = 0.045, coneH = 0.09): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const sg = new THREE.CylinderGeometry(shaftR, shaftR, 1, 12);
  sg.translate(0, 0.5, 0);
  const hg = new THREE.ConeGeometry(coneR, coneH, 16);
  hg.translate(0, coneH / 2, 0);
  const shaft = mesh(sg, m);
  const head = mesh(hg, m);
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const me = o as THREE.Mesh;
    if (me.isMesh === true) {
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head, hl: coneH, len: 0 };
}
/** 밑 (x, y, z), 위쪽이면 up, 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, up: boolean, len: number): void {
  const hl = Math.min(a.hl, 0.55 * len);
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = up ? 0 : Math.PI;
  a.shaft.scale.y = Math.max(0.001, len - hl);
  a.head.scale.y = hl / a.hl;
  a.head.position.y = len - hl;
  a.len = len;
}

/** 축이 x 인 회전체(바퀴): (r, 축 방향) 단면 */
function wheelGeo(rBore: number, rRim: number, half: number, rGroove: number, gw: number): THREE.BufferGeometry {
  const prof: V2[] = [
    [rBore, -half],
    [rRim, -half],
    [rRim, -gw],
    [rGroove, -gw],
    [rGroove, gw],
    [rRim, gw],
    [rRim, half],
    [rBore, half],
    [rBore, -half]
  ];
  const g = lathe(prof, 48);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** 바퀴 테 위의 눈금 막대(돎이 보이게). 축 x, 반지름 방향 막대를 각 angs(도)에 */
function ribGeo(xs: number[][], r: number, angs: number[]): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const a of angs) {
    for (const [x0, x1] of xs) {
      const b = boxGeo(x0!, x1!, -0.01, 0.01, r - 0.0005, r + 0.006);
      b.rotateX(a * DEG);
      list.push(b);
    }
  }
  return merge(list);
}

interface LoopObj {
  grp: THREE.Group;
  band: THREE.Mesh;
  border: THREE.Mesh;
  bandPos: Float32Array;
  borderPos: Float32Array;
  chev: THREE.Mesh[];
  mats: THREE.MeshBasicMaterial[];
}
const NSEG = 64;
const LOOP_A = 0.58;
const LOOP_Z = 0.08;

export default function buildD095(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 2.3));
  const world = named(new THREE.Group(), 'world');
  g.add(world);
  const eddy = named(new THREE.Group(), 'eddy');
  eddy.position.set(0, 1.72, 0);
  g.add(eddy);

  // ───────────── 재질 ─────────────
  const matTower = plastic(0x647f90, { grain: false, roughness: 0.5 });
  const matSteel = steel({ grain: false });
  // 검은 무게 화살표가 뒤의 부품과 구별되게 쇠판·모터·받침은 밝은 회청색으로 한다(설계표의 짙은 회색 대신)
  const matDark = plastic(0x4d5a64, { grain: false, roughness: 0.55 });
  const matMidGray = plastic(0xa9b6c0, { grain: false, roughness: 0.5 });
  const matFin = paint(0xc87545, { roughness: 0.4, metalness: 0.4 });
  // 설계표의 좌석 틀 파랑은 아래의 파란 완충기 힘 화살표와 같은 색이라 주황으로 바꿨다
  const matCarrier = plastic(0xf08c1e, { grain: false, roughness: 0.45 });
  const matLight = plastic(0xd8dde2, { grain: false, roughness: 0.45 });
  const matYellow = plastic(YEL, { grain: false, roughness: 0.45 });
  const matCable = plastic(0x8793a0, { grain: false, roughness: 0.6 });
  const matN = plastic(0xd8362f, { grain: false, roughness: 0.4 });
  const matS = plastic(BLUE, { grain: false, roughness: 0.4 });
  const matSeat = plastic(0x2fae5a, { grain: false, roughness: 0.5 });
  const matPerson = plastic(0xcfd4d8, { grain: false, roughness: 0.6 });
  const matBrown = plastic(0x5a3410, { grain: false, roughness: 0.6 });

  // ───────────── 탑: 기둥·가로대·윗틀 ─────────────
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const z of [-0.21, -0.5]) posts.push(cylGeo('y', 0.05, 0.18, 2.94, sx * 0.34, z, 24));
    world.add(named(mesh(merge(posts), matTower), 'towerPosts'));
    const bars: THREE.BufferGeometry[] = [];
    for (const y of [0.5, 1.05, 1.6, 2.15, 2.7]) {
      bars.push(boxGeo(-0.295, 0.295, y - 0.015, y + 0.015, -0.23, -0.2));
      bars.push(boxGeo(-0.295, 0.295, y - 0.015, y + 0.015, -0.515, -0.485));
      for (const sx of [-1, 1]) bars.push(boxGeo(sx * 0.34 - 0.015, sx * 0.34 + 0.015, y - 0.015, y + 0.015, -0.455, -0.255));
    }
    world.add(named(mesh(merge(bars), matTower), 'towerBars'));
    world.add(named(mesh(merge([boxGeo(0.06, 0.4, 2.94, 3.0, -0.55, 0.06), boxGeo(-0.4, -0.06, 2.94, 3.0, -0.55, 0.06)]), matTower), 'topFrame'));
  }

  // ───────────── 윗 도르래와 드럼 ─────────────
  const sheave = named(new THREE.Group(), 'topSheave');
  sheave.position.set(0, 3.12, 0.05);
  world.add(sheave);
  sheave.add(named(mesh(wheelGeo(0.015, 0.1, 0.045, 0.09, 0.012), matSteel), 'topSheaveWheel'));
  sheave.add(named(mesh(ribGeo([[0.02, 0.04], [-0.04, -0.02]], 0.1, [0, 120, 240]), matDark), 'topSheaveRibs'));
  world.add(
    named(
      mesh(merge([cylGeo('x', 0.015, -0.055, 0.055, 3.12, 0.05, 16), boxGeo(0.05, 0.07, 3.0, 3.18, -0.01, 0.11), boxGeo(-0.07, -0.05, 3.0, 3.18, -0.01, 0.11)]), matSteel),
      'sheavePlates'
    )
  );
  const drum = named(new THREE.Group(), 'motorDrum');
  drum.position.set(0, 0.34, -0.15);
  world.add(drum);
  drum.add(named(mesh(wheelGeo(0.02, 0.1, 0.055, 0.09, 0.012), matDark), 'motorDrumWheel'));
  drum.add(named(mesh(ribGeo([[0.02, 0.045], [-0.045, -0.02]], 0.1, [0, 90, 180, 270]), matLight), 'motorDrumRibs'));
  world.add(named(mesh(merge([boxGeo(-0.27, -0.1, 0.24, 0.44, -0.25, -0.125), boxGeo(-0.27, -0.1, 0.18, 0.24, -0.25, -0.125)]), matMidGray), 'motor'));
  world.add(named(mesh(cylGeo('x', 0.02, -0.1, 0.1, 0.34, -0.15, 16), matSteel), 'drumShaft'));
  world.add(named(mesh(boxGeo(0.1, 0.15, 0.18, 0.4, -0.2, -0.1), matMidGray), 'drumBearing'));

  // ───────────── 금속 브레이크 판과 받침 ─────────────
  {
    const fins: THREE.BufferGeometry[] = [];
    const rails: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      fins.push(boxGeo(sx * 0.17 - 0.015, sx * 0.17 + 0.015, 0.45, K.YF, -0.14, 0.08));
      rails.push(boxGeo(Math.min(sx * 0.14, sx * 0.2), Math.max(sx * 0.14, sx * 0.2), 0.45, K.YF, -0.2, -0.14));
    }
    world.add(named(mesh(merge(fins), matFin), 'brakeFins'));
    world.add(named(mesh(merge(rails), matTower), 'finRails'));
  }

  // ───────────── 완충기 ─────────────
  const caps: THREE.Group[] = [];
  {
    const tube: V2[] = [
      [0.032, 0.18],
      [0.055, 0.18],
      [0.055, 0.29],
      [0.032, 0.29],
      [0.032, 0.18]
    ];
    const bodies: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const b = lathe(tube, 32);
      b.translate(sx * 0.36, 0, 0.15);
      bodies.push(b);
    }
    world.add(named(mesh(merge(bodies), matDark), 'bufferBodies'));
    for (const sx of [-1, 1]) {
      const cg = named(new THREE.Group(), sx < 0 ? 'bufferCapL' : 'bufferCapR');
      cg.position.set(sx * 0.36, 0, 0.15);
      cg.add(named(mesh(merge([cylGeo('y', 0.028, 0.28, 0.41, 0, 0, 16), cylGeo('y', 0.06, 0.41, 0.44, 0, 0, 24)]), matYellow), 'bufferCap'));
      world.add(cg);
      caps.push(cg);
    }
  }

  // ───────────── 좌석 틀(carrier) ─────────────
  const carrier = named(new THREE.Group(), 'carrier');
  world.add(carrier);
  {
    const fr: THREE.BufferGeometry[] = [boxGeo(-0.8, 0.8, 0.22, 0.28, 0.12, 0.18), boxGeo(-0.8, 0.8, -0.28, -0.22, 0.12, 0.18)];
    for (const sx of [-1, 1]) {
      fr.push(boxGeo(Math.min(sx * 0.62, sx * 0.7), Math.max(sx * 0.62, sx * 0.7), -0.22, 0.22, 0.12, 0.18));
      for (const sy of [-1, 1]) fr.push(boxGeo(Math.min(sx * 0.3, sx * 0.38), Math.max(sx * 0.3, sx * 0.38), Math.min(sy * 0.22, sy * 0.28), Math.max(sy * 0.22, sy * 0.28), -0.155, 0.12));
    }
    carrier.add(named(mesh(merge(fr), matCarrier), 'carrierFrame'));

    const mags = named(new THREE.Group(), 'magnetPairs');
    const red: THREE.BufferGeometry[] = [];
    const blue: THREE.BufferGeometry[] = [];
    const backs: THREE.BufferGeometry[] = [];
    for (const e of [-1, 1]) {
      const cx = e * 0.17;
      red.push(boxGeo(cx + 0.022, cx + 0.0485, -0.17, 0.17, -0.11, 0.1), boxGeo(cx - 0.075, cx - 0.0485, -0.17, 0.17, -0.11, 0.1));
      blue.push(boxGeo(cx + 0.0485, cx + 0.075, -0.17, 0.17, -0.11, 0.1), boxGeo(cx - 0.0485, cx - 0.022, -0.17, 0.17, -0.11, 0.1));
      backs.push(boxGeo(cx + 0.075, cx + 0.105, -0.28, 0.28, -0.12, 0.12), boxGeo(cx - 0.105, cx - 0.075, -0.28, 0.28, -0.12, 0.12));
    }
    mags.add(named(mesh(merge(red), matN), 'magnetN'));
    mags.add(named(mesh(merge(blue), matS), 'magnetS'));
    carrier.add(mags);
    carrier.add(named(mesh(merge(backs), matMidGray), 'magnetBacks'));

    const seatG: THREE.BufferGeometry[] = [];
    const barG: THREE.BufferGeometry[] = [];
    const per: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const cx = sx * 0.5;
      seatG.push(boxGeo(cx - 0.125, cx + 0.125, -0.08, 0.28, 0.18, 0.25), boxGeo(cx - 0.125, cx + 0.125, -0.12, -0.07, 0.18, 0.45));
      barG.push(boxGeo(cx - 0.12, cx + 0.12, 0.06, 0.1, 0.45, 0.47), boxGeo(cx - 0.11, cx - 0.09, 0.07, 0.09, 0.25, 0.45), boxGeo(cx + 0.09, cx + 0.11, 0.07, 0.09, 0.25, 0.45));
      per.push(cylGeo('y', 0.065, -0.07, 0.17, cx, 0.315, 20), new THREE.SphereGeometry(0.055, 20, 14).translate(cx, 0.23, 0.315));
    }
    carrier.add(named(mesh(merge(seatG), matSeat), 'seats'));
    carrier.add(named(mesh(merge(barG), matYellow), 'safetyBars'));
    carrier.add(named(mesh(merge(per), matPerson), 'personMarks'));

    const ears: THREE.BufferGeometry[] = [];
    const pins: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      ears.push(boxGeo(Math.min(sx * 0.225, sx * 0.255), Math.max(sx * 0.225, sx * 0.255), 0.28, 0.36, 0.12, 0.18));
      pins.push(cylGeo('z', 0.022, 0.18, 0.21, sx * 0.24, 0.36, 16));
    }
    carrier.add(named(mesh(merge(ears), matCarrier), 'catchEars'));
    carrier.add(named(mesh(merge(pins), matSteel), 'catchPins'));
  }

  // ───────────── 올림 틀(lifterGroup)·걸쇠·줄 ─────────────
  const lifter = named(new THREE.Group(), 'lifterGroup');
  world.add(lifter);
  const latches: THREE.Group[] = [];
  {
    lifter.add(named(mesh(boxGeo(-0.34, 0.34, 0.5, 0.56, 0.12, 0.18), matYellow), 'lifterFrame'));
    const hinges: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      hinges.push(cylGeo('z', 0.008, 0.18, 0.21, sx * 0.29, 0.53, 12));
      // 오른쪽(+): 자루 x −.015~.015, 턱 x −.075~.015(안쪽 = −x). 왼쪽은 x 부호를 바꿔 따로 만든다(음수 scale 을 쓰지 않는다)
      const jawX = sx > 0 ? -0.075 : 0.075;
      const pts: V2[] = [
        [-0.015 * sx, 0],
        [0.015 * sx, 0],
        [0.015 * sx, -0.22],
        [jawX, -0.22],
        [jawX, -0.192],
        [-0.015 * sx, -0.192]
      ];
      const lg = extrude(shapeFrom(pts), 0.02, 0, 4);
      lg.translate(0, 0, 0.195);
      const lt = named(new THREE.Group(), sx > 0 ? 'latchR' : 'latchL');
      lt.position.set(sx * 0.29, 0.53, 0);
      lt.add(named(mesh(lg, matDark), sx > 0 ? 'latchRBody' : 'latchLBody'));
      lifter.add(lt);
      latches.push(lt);
    }
    lifter.add(named(mesh(merge(hinges), matSteel), 'latchHinges'));
  }
  // 줄: 올림 틀 → 앞 도르래 → 윗반원 → 뒤쪽으로 내려와 드럼
  const cableFront = named(mesh(cylGeo('y', 0.01, 0, 1, 0, 0, 8), matCable), 'hoistCableFront');
  cableFront.position.set(0, 3.01, 0.15);
  world.add(cableFront);
  {
    const arc: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI;
      arc.push(v3(0, 3.12 + 0.1 * Math.sin(a), 0.05 + 0.1 * Math.cos(a)));
    }
    world.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 36, 0.01, 8, false), matCable), 'hoistCableTop'));
    world.add(named(mesh(cylGeo('y', 0.01, 0.34, 3.12, 0, -0.05, 8), matCable), 'hoistCableBack'));
  }

  // ───────────── 지시선 끝점(보이지 않는 작은 삼각형) ─────────────
  // 설계표의 y 2.50 은 처음 자세의 좌석 틀 뒤라 가려져 y 2.86(좌석 틀 위, 윗틀 아래)으로 올렸다
  addTip('tip_post', world, -0.34, 2.86, -0.159);
  const tipRope = addTip('tip_rope', world, 0, 3.08, 0.161);
  addTip('tip_frame0', carrier, -0.66, 0, 0.181);
  addTip('tip_fin0', world, 0.17, 1.38, 0.081);
  addTip('tip_bufR', world, 0.407, 0.24, 0.181);
  addTip('tip_motor', world, -0.18, 0.42, -0.124);
  addTip('tip_mag1', carrier, -0.115, 0.06, 0.101);
  addTip('tip_frame1', carrier, 0.66, -0.12, 0.181);
  addTip('tip_fin1', world, -0.17, 1.375, 0.081);
  addTip('tip_bufL', world, -0.36, 0.24, 0.206);

  // ───────────── 2단계: 자석을 기준으로 본 확대 그림 ─────────────
  const plateGeo = new THREE.BoxGeometry(1.7, 1, 0.09);
  const plateMesh = named(mesh(plateGeo, matFin), 'plateEnlarged');
  eddy.add(plateMesh);
  const bracketMesh = named(mesh(new THREE.BoxGeometry(0.15, 1, 0.09), matTower), 'plateBracket');
  bracketMesh.position.x = 0.925;
  eddy.add(bracketMesh);
  const plateLines: THREE.Mesh[] = [];
  {
    const lg = boxGeo(-0.85, 0.85, -0.006, 0.006, 0.045, 0.047);
    for (let i = 0; i < 6; i++) {
      const l = named(mesh(lg, matBrown), `plateLine${i}`);
      l.castShadow = false;
      eddy.add(l);
      plateLines.push(l);
    }
  }
  {
    const bm = named(new THREE.Group(), 'backMagnet');
    bm.add(named(mesh(boxGeo(-0.5, 0.5, -0.6, 0.6, -0.34, -0.205), matN), 'backMagnetN'));
    bm.add(named(mesh(boxGeo(-0.5, 0.5, -0.6, 0.6, -0.205, -0.07), matS), 'backMagnetS'));
    eddy.add(bm);
    eddy.add(named(mesh(boxGeo(-1.1, 1.1, -0.72, 0.72, -0.39, -0.34), matDark), 'backPlate'));
    const rim = merge([
      boxGeo(-0.5, 0.5, 0.582, 0.6, 0.061, 0.079),
      boxGeo(-0.5, 0.5, -0.6, -0.582, 0.061, 0.079),
      boxGeo(-0.5, -0.482, -0.582, 0.582, 0.061, 0.079),
      boxGeo(0.482, 0.5, -0.582, 0.582, 0.061, 0.079)
    ]);
    eddy.add(named(mesh(rim, matN), 'frontMagnetRim'));
  }
  // ⊗ 표시 네 개(화면 안쪽을 향하는 자기장)
  {
    const mk = new THREE.MeshBasicMaterial({ color: 0x15191d, side: THREE.DoubleSide, toneMapped: false });
    const ringG = new THREE.RingGeometry(0.058, 0.075, 28);
    const bar = boxGeo(-0.062, 0.062, -0.007, 0.007, -0.002, 0.002);
    const grp = named(new THREE.Group(), 'fieldMarks');
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const one = new THREE.Group();
        one.position.set(sx * 0.32, sy * 0.3, 0.08);
        const r = new THREE.Mesh(ringG, mk);
        const b1 = new THREE.Mesh(bar, mk);
        const b2 = new THREE.Mesh(bar, mk);
        b1.rotation.z = Math.PI / 4;
        b2.rotation.z = -Math.PI / 4;
        one.add(r, b1, b2);
        grp.add(one);
      }
    }
    grp.traverse((o) => {
      o.userData.noAO = true;
      const me = o as THREE.Mesh;
      if (me.isMesh === true) {
        me.castShadow = false;
        me.receiveShadow = false;
      }
    });
    setMM(grp, { kind: 'flow' });
    eddy.add(grp);
  }
  // 열이 나는 곳(자석 테 안쪽 전체)
  const heatMat = new THREE.MeshBasicMaterial({ color: 0xff5b24, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const heatPatch = named(new THREE.Mesh(new THREE.PlaneGeometry(0.964, 1), heatMat), 'heatPatch');
  heatPatch.position.z = 0.046;
  heatPatch.userData.noAO = true;
  heatPatch.castShadow = false;
  heatPatch.receiveShadow = false;
  setMM(heatPatch, { kind: 'flow' });
  eddy.add(heatPatch);
  // 전류 고리 둘(정점을 미리 만들어 두고 중심·세로 반지름만 바꾼다)
  const chevGeo = new THREE.ShapeGeometry(shapeFrom([[0.13, 0], [-0.07, 0.056], [-0.035, 0], [-0.07, -0.056]]));
  const makeLoop = (name: string): LoopObj => {
    const grp = named(new THREE.Group(), name);
    const mkBand = (color: number, offset: number, nm: string): { me: THREE.Mesh; pos: Float32Array; mat: THREE.MeshBasicMaterial } => {
      const pos = new Float32Array((NSEG + 1) * 2 * 3);
      for (let k = 0; k <= NSEG; k++) {
        pos[k * 6 + 2] = LOOP_Z + offset;
        pos[k * 6 + 5] = LOOP_Z + offset;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const idx: number[] = [];
      for (let k = 0; k < NSEG; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 - offset * 1000, polygonOffsetUnits: -2 });
      const me = named(new THREE.Mesh(geo, mat), nm);
      me.frustumCulled = false;
      me.castShadow = false;
      me.receiveShadow = false;
      grp.add(me);
      return { me, pos, mat };
    };
    const bo = mkBand(0x5a3a12, 0, `${name}Border`);
    const ba = mkBand(0xffd84d, 0.0004, `${name}Band`);
    const cm = new THREE.MeshBasicMaterial({ color: 0x5a3a12, side: THREE.DoubleSide, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const chev: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const c = named(new THREE.Mesh(chevGeo, cm), `${name}Arrow${i}`);
      c.position.z = LOOP_Z + 0.001;
      c.renderOrder = 3; // 반투명한 띠보다 나중에 그린다
      c.castShadow = false;
      c.receiveShadow = false;
      grp.add(c);
      chev.push(c);
    }
    grp.traverse((o) => {
      o.userData.noAO = true;
    });
    setMM(grp, { kind: 'flow' });
    eddy.add(grp);
    return { grp, band: ba.me, border: bo.me, bandPos: ba.pos, borderPos: bo.pos, chev, mats: [bo.mat, ba.mat, cm] };
  };
  const loopLow = makeLoop('frontLoop');
  const loopHigh = makeLoop('rearLoop');
  const CHEV_PHI = [90, 210, 330];
  const writeLoop = (L: LoopObj, cy: number, b: number, ccw: boolean, inten: number): void => {
    const A = LOOP_A;
    for (let pass = 0; pass < 2; pass++) {
      const pos = pass === 0 ? L.borderPos : L.bandPos;
      const hw = pass === 0 ? 0.0325 : 0.0225;
      for (let k = 0; k <= NSEG; k++) {
        const ph = (k / NSEG) * 2 * Math.PI;
        const c = Math.cos(ph);
        const s = Math.sin(ph);
        const nx = b * c;
        const ny = A * s;
        const nl = Math.hypot(nx, ny) || 1;
        const px = A * c;
        const py = cy + b * s;
        const o = k * 6;
        pos[o] = px + (nx / nl) * hw;
        pos[o + 1] = py + (ny / nl) * hw;
        pos[o + 3] = px - (nx / nl) * hw;
        pos[o + 4] = py - (ny / nl) * hw;
      }
      ((pass === 0 ? L.border : L.band).geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
    for (let i = 0; i < 3; i++) {
      const ph = CHEV_PHI[i]! * DEG;
      const tx = -A * Math.sin(ph) * (ccw ? 1 : -1);
      const ty = b * Math.cos(ph) * (ccw ? 1 : -1);
      const ch = L.chev[i]!;
      ch.position.x = A * Math.cos(ph);
      ch.position.y = cy + b * Math.sin(ph);
      ch.rotation.z = Math.atan2(ty, tx);
    }
    // 세기는 띠로 나타내고, 방향을 알리는 화살촉(mats[2])은 약할 때도 또렷하게 둔다
    for (let i = 0; i < L.mats.length; i++) L.mats[i]!.opacity = i === 2 ? Math.min(1, 5 * inten) : inten;
    L.grp.visible = inten > 0.01;
  };

  // ───────────── 화살표 ─────────────
  const aWeight0 = makeArrow('weightArrow0', 0x27313a);
  const aPull0 = makeArrow('pullArrow0', HAND);
  const aWeight1 = makeArrow('weightArrow1', 0x27313a);
  const aMag1 = makeArrow('magnetArrow1', GREEN);
  const aBuf1 = makeArrow('bufferArrow1', BLUE);
  const aMag2 = makeArrow('magnetForceArrow2', GREEN);
  const aPlate2 = makeArrow('plateForceArrow2', RED);
  const aGo2 = makeArrow('goArrow2', 0xffffff, 0.034, 0.085, 0.12);
  // 흰 화살표는 밝은 바닥 앞에서 잘 안 보여 어두운 테두리 화살표를 바로 뒤에 겹쳐 그린다
  const aGoEdge = makeArrow('goArrow2Edge', 0x27313a, 0.046, 0.1, 0.14);
  aGoEdge.grp.traverse((o) => {
    const me = o as THREE.Mesh;
    if (me.isMesh === true) me.renderOrder = 7;
  });
  for (const a of [aWeight0, aPull0, aWeight1, aMag1, aBuf1]) g.add(a.grp);
  for (const a of [aMag2, aPlate2, aGoEdge, aGo2]) eddy.add(a.grp);
  const tipPlate = addTip('tip_plate', eddy, 0.4, 1.3, 0.046);
  addTip('tip_rim', eddy, -0.499, -0.3, 0.082);
  addTip('tip_backPlate', eddy, -1.04, -0.55, -0.339);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let m = K.M_DEF;
  let pr = K.makeProfile(m);
  const st = K.newSt();
  // 2단계 계산값
  const e2 = { pt: -9, plateOn: false, tipY: 0, iLow: 0, iHigh: 0, rampLow: 0, rampHigh: 0, falling: true, i0: 0, l: 0, forceUp: true, magY: 0, plateY: 0 };
  // 1단계 화살표 길이
  const e1 = { wLen: 0, gLen: 0, gUp: true, bLen: 0, capTop: 0, wOn: false };
  const e0 = { wOn: false, pOn: false };

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target?: string;
    scale: number;
    when?: () => boolean;
    at?: () => [number, number, number];
  }
  const finHidden = (): boolean => st.y > 0.98 && st.y < 1.75;
  const TAGS: TagDef[] = [
    { stage: 0, text: '기둥', pos: [-0.85, 2.95, -0.2], target: 'tip_post', scale: 0.7 },
    { stage: 0, text: '끌어 올리는 줄', pos: [0.85, 3.12, 0.1], target: 'tip_rope', scale: 0.7 },
    { stage: 0, text: '좌석 틀', pos: [-1.12, 0, 0.3], target: 'tip_frame0', scale: 0.7, at: () => [-1.12, st.y + 0.02, 0.3] },
    { stage: 0, text: '금속 브레이크 판', pos: [1.12, 1.42, 0.1], target: 'tip_fin0', scale: 0.7, when: () => !finHidden() },
    { stage: 0, text: '완충기', pos: [1.15, 0.3, 0.3], target: 'tip_bufR', scale: 0.7 },
    { stage: 0, text: '모터', pos: [-0.95, 0.3, -0.2], target: 'tip_motor', scale: 0.7 },
    { stage: 0, text: '무게', pos: [0.22, 0, 0.62], scale: 0.6, when: () => e0.wOn, at: () => [0.22, st.y - 0.4, 0.62] },
    { stage: 0, text: '줄이 당기는 힘', pos: [0.52, 0, 0.2], scale: 0.6, when: () => e0.pOn, at: () => [0.52, st.y + 0.88, 0.2] },
    { stage: 1, text: '영구 자석 쌍', pos: [-1.0, 0, 0.2], target: 'tip_mag1', scale: 0.45, when: () => st.y <= 1.35, at: () => [-1.0, st.y + 0.36, 0.2] },
    { stage: 1, text: '좌석 틀', pos: [1.0, 0, 0.3], target: 'tip_frame1', scale: 0.45, when: () => st.y <= 1.8, at: () => [1.0, st.y - 0.14, 0.3] },
    { stage: 1, text: '금속 브레이크 판', pos: [-0.42, 1.9, 0.1], target: 'tip_fin1', scale: 0.45, when: () => !finHidden() },
    { stage: 1, text: '완충기', pos: [-0.95, 0.27, 0.2], target: 'tip_bufL', scale: 0.45 },
    { stage: 1, text: '무게', pos: [-0.17, 0, 0.62], scale: 0.42, when: () => e1.wOn, at: () => [0, st.y - e1.wLen - 0.06, 0.62] },
    {
      stage: 1,
      text: '자석이 막는 힘',
      pos: [0.44, 0, 0.25],
      scale: 0.42,
      when: () => e1.gLen >= 0.04,
      at: () => [0.44, e1.gUp ? st.y + e1.gLen - 0.05 : st.y - e1.gLen + 0.05, 0.25]
    },
    { stage: 1, text: '완충기가 받치는 힘', pos: [-0.64, 0, 0.25], scale: 0.4, when: () => e1.bLen >= 0.04, at: () => [-0.64, e1.capTop + e1.bLen + 0.08, 0.25] },
    { stage: 2, text: '금속 브레이크 판', pos: [1.28, 3.0, 0.2], target: 'tip_plate', scale: 0.6, when: () => e2.plateOn && e2.tipY >= -0.6 },
    { stage: 2, text: '앞 자석의 자리', pos: [-1.42, 1.36, 0.2], target: 'tip_rim', scale: 0.55 },
    { stage: 2, text: '뒤 자석의 쇠판', pos: [-1.42, 1.08, 0.1], target: 'tip_backPlate', scale: 0.55 },
    { stage: 2, text: '낮은 곳의 앞쪽 전류', pos: [1.42, 0.88, 0.2], scale: 0.55, when: () => e2.falling && e2.iLow > 0.08 },
    { stage: 2, text: '낮은 곳의 뒤쪽 전류', pos: [1.42, 0.88, 0.2], scale: 0.55, when: () => !e2.falling && e2.iLow > 0.08 },
    { stage: 2, text: '높은 곳의 뒤쪽 전류', pos: [1.42, 2.52, 0.2], scale: 0.55, when: () => e2.falling && e2.iHigh > 0.08 },
    { stage: 2, text: '높은 곳의 앞쪽 전류', pos: [1.42, 2.52, 0.2], scale: 0.55, when: () => !e2.falling && e2.iHigh > 0.08 },
    { stage: 2, text: '화면 안쪽 자기장', pos: [1.5, 1.78, 0.2], scale: 0.5 },
    { stage: 2, text: '자석이 받는 힘', pos: [-1.32, 0, 0.3], scale: 0.55, when: () => e2.l > 0.08, at: () => [-1.32, 1.72 + e2.magY, 0.3] },
    { stage: 2, text: '판이 받는 힘', pos: [0.98, 0, 0.3], scale: 0.5, when: () => e2.l > 0.08, at: () => [0.98, 1.72 + e2.plateY, 0.3] },
    // 흰 화살표 바로 아래(내려갈 때는 화살표 끝 아래, 올라갈 때는 화살표 밑 아래)
    { stage: 2, text: '자석이 가는 쪽', pos: [-1.22, 0.19, 0.3], scale: 0.55, when: () => Math.abs(st.v) > 0.03, at: () => [-1.22, st.v < 0 ? 0.19 : 0.5, 0.3] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.stage}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target ?? noLeader));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 한 장면 그리기 ─────────────
  const apply = (): void => {
    const p = K.mod(tm, K.T);
    K.stateAt(p, pr, st);
    const v = Math.abs(st.v);
    const falling = st.v < 0;

    carrier.position.y = st.y;
    lifter.position.y = st.yl;
    // latches[0] = 왼쪽(−x, 음의 z 회전), latches[1] = 오른쪽(+x, 양의 z 회전)
    latches[0]!.rotation.z = -st.open * DEG;
    latches[1]!.rotation.z = st.open * DEG;
    cableFront.position.y = st.yl + 0.56;
    cableFront.scale.y = 3.12 - (st.yl + 0.56);
    sheave.rotation.x = -(st.yl - K.Y0) / 0.1;
    drum.rotation.x = (st.yl - K.Y0) / 0.1;
    for (const c of caps) c.position.y = -st.bc;
    tipRope.position.y = Math.min(3.08, st.yl + 0.65);

    world.visible = stage < 2;
    eddy.visible = stage === 2;

    // 0단계 화살표
    e0.wOn = p > K.T_WAIT && (st.phase === K.PH_FALL || st.phase === K.PH_MAGNET);
    e0.pOn = p >= K.T_LIFT && p < K.T_LIFT_END && st.y <= 2.0;
    aWeight0.grp.visible = stage === 0 && e0.wOn;
    if (e0.wOn) putArrow(aWeight0, 0, st.y, 0.62, false, 0.3);
    aPull0.grp.visible = stage === 0 && e0.pOn;
    if (e0.pOn) putArrow(aPull0, 0, st.y + 0.56, 0.2, true, 0.28);

    // 1단계 화살표(무게·자석이 막는 힘·완충기가 받치는 힘은 같은 배율)
    e1.wLen = 0.001 * m;
    e1.wOn = st.y <= 1.8;
    e1.gLen = (0.001 * Math.abs(st.fb)) / K.G;
    e1.gUp = st.fb > 0;
    e1.bLen = (0.001 * st.ff) / K.G;
    e1.capTop = 0.44 - st.bc;
    aWeight1.grp.visible = stage === 1 && e1.wOn;
    if (e1.wOn) putArrow(aWeight1, 0, st.y, 0.62, false, e1.wLen);
    const gOn = e1.gLen >= 0.04;
    aMag1.grp.visible = stage === 1 && gOn;
    if (gOn) putArrow(aMag1, 0.17, st.y, 0.25, e1.gUp, e1.gLen);
    const bOn = e1.bLen >= 0.04;
    aBuf1.grp.visible = stage === 1 && bOn;
    if (bOn) putArrow(aBuf1, -0.36, e1.capTop, 0.25, true, e1.bLen);

    // 2단계: 판은 자석에 대해 움직이는 쪽으로 지나간다
    const pt = (K.YF - st.y) * K.SC;
    e2.pt = pt;
    e2.falling = falling;
    const H = Math.min(1.45, pt);
    e2.plateOn = pt > -1.47 + 0.002;
    plateMesh.visible = e2.plateOn;
    bracketMesh.visible = e2.plateOn;
    if (e2.plateOn) {
      const hgt = H + 1.47;
      plateMesh.scale.y = hgt;
      plateMesh.position.y = (H - 1.47) / 2;
      bracketMesh.scale.y = hgt;
      bracketMesh.position.y = (H - 1.47) / 2;
    }
    for (let i = 0; i < 6; i++) {
      const yy = -1.47 + K.mod(pt + 1.47 - 0.5 * i, 2.92);
      const l = plateLines[i]!;
      l.visible = e2.plateOn && yy + 0.006 <= H && yy - 0.006 >= -1.47;
      l.position.y = yy;
    }
    e2.tipY = Math.min(pt - 0.04, 1.4);
    tipPlate.position.y = e2.tipY;
    const i0 = Math.sqrt(st.o * Math.min(1, v / K.V1));
    e2.i0 = i0;
    // 낮은 고리: 위 끝 L1, 아래 끝 −1.10
    const L1 = Math.min(-0.06, pt - 0.1);
    e2.rampLow = K.clamp((L1 + 0.7) / 0.2, 0, 1);
    e2.rampHigh = K.clamp((pt - 1.15) / 0.25, 0, 1);
    e2.iLow = e2.plateOn ? e2.rampLow * i0 : 0;
    e2.iHigh = e2.plateOn ? e2.rampHigh * i0 : 0;
    if (stage === 2) {
      writeLoop(loopLow, (L1 - 1.1) / 2, (L1 + 1.1) / 2, falling, e2.iLow);
      writeLoop(loopHigh, 0.58, 0.52, !falling, e2.iHigh);
      const hp = 0.65 * st.o * Math.min(1, (v / K.V1) * (v / K.V1));
      // 자석 테 안쪽 가운데 판이 지나는 곳(아래 −.582 ~ 판의 위 끝, 최대 .582)에만 열이 난다
      const top = Math.min(0.582, pt);
      const hh = top + 0.582;
      heatMat.opacity = hp;
      heatPatch.visible = hp >= 0.02 && hh > 0.004;
      if (hh > 0.004) {
        heatPatch.scale.y = hh;
        heatPatch.position.y = (top - 0.582) / 2;
      }
    }
    e2.l = 0.62 * st.o * v;
    e2.forceUp = falling;
    const on2 = e2.l > 0.08;
    e2.magY = falling ? e2.l : -e2.l;
    e2.plateY = falling ? -e2.l : e2.l;
    aMag2.grp.visible = stage === 2 && on2;
    aPlate2.grp.visible = stage === 2 && on2;
    if (on2) {
      putArrow(aMag2, -1.02, 0, 0.3, falling, e2.l);
      putArrow(aPlate2, 0.7, 0, 0.3, !falling, e2.l);
    }
    const goOn = v > 0.03;
    aGo2.grp.visible = stage === 2 && goOn;
    aGoEdge.grp.visible = stage === 2 && goOn;
    if (goOn) {
      const up = st.v > 0;
      putArrow(aGo2, -1.22, -1.1, 0.3, up, 0.3);
      putArrow(aGoEdge, -1.22, up ? -1.1 - 0.015 : -1.1 + 0.015, 0.299, up, 0.33);
    }

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = tagWraps[i]!;
      const show = d.stage === stage && (d.when === undefined || d.when());
      w.visible = show;
      if (show && d.at) {
        const q = d.at();
        w.position.set(q[0], q[1], q[2]);
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const nowText = (): string => {
    switch (st.phase) {
      case K.PH_WAIT:
      case K.PH_TOP:
        return '꼭대기에서 기다림';
      case K.PH_FALL:
        return '무게로 점점 빨라짐';
      case K.PH_MAGNET: {
        const ratio = st.fb / (m * K.G);
        if (ratio > 1.05) return '자석의 힘으로 느려지는 중';
        if (ratio < 1 && st.o < 1) return '자석의 힘이 커지는 중';
        return '거의 일정한 빠르기로 내려가는 중';
      }
      case K.PH_BUFFER:
        return '완충기가 멈추는 중';
      case K.PH_REST:
        return '완충기에 멈춤';
      case K.PH_HOOK:
        return '올림 틀을 거는 중';
      default:
        return '모터와 줄이 끌어 올리는 중';
    }
  };
  const loopText = (inten: number, ramp: number, ccwNow: boolean): string => {
    if (!e2.plateOn || ramp <= 0) return '보이지 않음';
    if (inten <= 0.0005) return '흐르지 않음';
    return ccwNow ? '반시계 방향' : '시계 방향';
  };
  const notes = (): MovementNote[] => {
    const v = Math.abs(st.v);
    const out: MovementNote[] = [];
    out.push({ label: '무게(빈 좌석 = 100)', value: `${m}` });
    out.push({ label: '무게와 자석의 힘이 같아지는 빠르기(100일 때 = 100%)', value: `${m}%` });
    out.push({ label: '지금 빠르기(떨어지기 시작해 판에 닿을 때 = 100%)', value: `${Math.round((100 * v) / K.V1)}%` });
    out.push({ label: '자석이 막는 힘', value: `무게의 ${Math.round((100 * K.C * st.o * v) / (m * K.G))}%` });
    out.push({ label: '지금', value: nowText() });
    if (stage === 1) out.push({ label: '마지막에 좌석을 멈추는 부품', value: '완충기' });
    if (stage === 2) {
      out.push({ label: '낮은 고리의 전류', value: loopText(e2.iLow, e2.rampLow, e2.falling) });
      out.push({ label: '높은 고리의 전류', value: loopText(e2.iHigh, e2.rampHigh, !e2.falling) });
      out.push({ label: '움직임의 에너지가 바뀌는 곳', value: v < 1e-6 ? '움직임이 없어 바뀌지 않음' : st.phase === K.PH_BUFFER ? '판의 열과 완충기의 열' : '금속판의 열' });
    }
    const principle = [
      '자석과 금속판이 서로 움직이면 판에 전류가 생겨요. 전류는 움직임을 막는 힘을 내요. 느려지면 이 힘도 약해져 무게와 같아지므로 완충기가 있어야 멈춰요.',
      '막는 힘이 무게보다 크면 좌석이 느려져요. 두 힘이 같아지면 일정한 빠르기로 내려와요. 좌석이 멈추면 자석의 힘은 0이므로 완충기가 무게를 받쳐야 해요.',
      '자석의 앞쪽에서는 판의 자기장이 커지고 뒤쪽에서는 작아져요. 그래서 두 전류 고리의 방향이 반대예요. 두 고리 모두 좌석의 움직임을 막는 쪽으로 힘을 줘요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '영구 자석은 정전이 되어도 자기장을 잃지 않아요. 그래도 실제 장치는 여러 안전장치와 정기 점검이 필요해요. 직원의 안내를 따르세요. 자석과 판의 자리는 제품마다 달라요.' });
    out.push({ label: '메모', value: '자석의 힘이 빠르기에 비례하는 것은 느릴 때의 간단한 식이에요. 아주 빠르면 힘이 더 커지지 않고 줄어들 수도 있어요. 모형의 크기, 빠르기와 힘은 실제 값이 아니에요.' });
    const stageMemo = [
      '떨어지고 완충기에 멈춘 다음 빈 올림 틀이 내려와 좌석을 걸고 천천히 올려요. 올라갈 때도 자석은 움직임을 막아요. 올리는 시간은 줄였어요. 줄의 보라 화살표 길이는 힘의 크기가 아니에요. 사람은 간단한 표시이며 다리는 뺐어요.',
      '무게와 자석, 완충기의 힘은 같은 배율의 화살표예요. 세 힘을 옆으로 벌려 그렸어요. 초록 힘은 네 자석의 힘을, 파란 힘은 완충기 두 개의 힘을 모은 것이에요. 멈출 때는 초록이 사라지고 파란 힘이 무게와 같아져요.',
      '“힘의 비교”의 오른쪽에서 본 그림이며 오른쪽이 기둥 쪽이에요. 앞 자석을 빼고 테두리만 남겼어요. 자석은 크게 그리고 화면에 멈춰 둔 채 판을 움직여요. 노란 띠는 퍼져 있는 전류의 일부예요. 주황빛은 지금 열이 생기는 정도이며 온도가 아니에요. 흰 화살표는 자석이 가는 쪽이며 힘이 아니에요. 실제 자석은 극을 번갈아 여러 쌍 놓기도 해요.'
    ];
    out.push({ label: '메모', value: stageMemo[stage]! });
    if (manual) out.push({ label: '메모', value: '무게를 바꾸면 같은 시각의 좌석 자리가 바로 달라져요. 실제 좌석의 무게가 움직이는 중에 갑자기 바뀌는 장면은 아니에요. 이 값으로 실제 놀이기구의 안전을 판단하면 안 돼요.' });
    return out;
  };

  const views = [
    { pos: [1.35, 2.25, 5.35] as [number, number, number], target: [0, 1.7, 0] as [number, number, number] },
    { pos: [0.95, 1.78, 3.1] as [number, number, number], target: [0, 0.95, 0.05] as [number, number, number] },
    { pos: [0.55, 2.0, 4.65] as [number, number, number], target: [-0.02, 1.72, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '떨어지고 멈추기', hint: '좌석이 판 근처에서 느려져도 혼자 멈추지는 않아요. 마지막에는 무엇이 멈추는지 보세요.', view: views[0]! },
      { id: 'forces', label: '힘의 비교', hint: '초록 힘과 검은 무게의 길이를 비교하세요. 두 힘이 같아지면 어떻게 움직일까요?', view: views[1]! },
      { id: 'eddy', label: '판 속의 전류', hint: '자석을 따라가며 본 그림이에요. 앞쪽과 뒤쪽 전류의 방향을 비교해 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'weight', label: '무게 (빈 좌석 = 100)', min: 100, max: 200, step: 20, value: K.M_DEF }],
    presets: [
      { label: '빈 좌석', values: { weight: 100 } },
      { label: '처음 값', values: { weight: 140 } },
      { label: '두 배', values: { weight: 200 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'weight') return;
      manual = true;
      m = K.clamp(value, 100, 200);
      pr = K.makeProfile(m);
      apply();
    },
    resetControls(): void {
      manual = false;
      m = K.M_DEF;
      pr = K.makeProfile(m);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
