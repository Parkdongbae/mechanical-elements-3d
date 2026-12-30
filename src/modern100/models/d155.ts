// 155 문 닫힘 장치 — 손이 문을 당기면 팔이 톱니바퀴를 돌려 톱니 피스톤이 용수철을 누르고, 손을 놓으면 용수철이 펴지며
// 오일이 좁은 길을 지나는 만큼만 천천히 닫힌다. 마지막 구간은 첫째 구멍이 막혀 더 느리다.
// 설계표 docs/modern100-sheets/155.md · 식은 kit/k155.ts. 실물 치수(cm)로 만들고 1칸 = 40 cm 로 줄여 놓는다.
// 겉모습은 몸통 덮개까지, 다른 두 단계는 몸통 윗부분을 잘라 낸다. 문의 자물쇠는 뺐다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { coilSpring } from '../kit/spring';
import { aluminum, chrome, darkSteel, glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k155';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const U = 1 / 70;            // 1 cm (전시 영역 높이 3.3 안에 210 cm 문이 들어가는 크기)
const HX = -0.65;            // 경첩 축(세계)
const HZ = -0.2;             // 문 앞면(세계)
const S = U * 40;            // 이름표 크기·거리 배율
/** 실물 cm 자리 → 세계 자리(카메라용) */
const W = (a: number, y: number, b: number): [number, number, number] => [HX + a * U, 0.18 + y * U, HZ + b * U];
const AXIS = 202;            // 피스톤 축 높이(cm)
const BC = K.SPINDLE[1];     // 실린더 가운데의 b
const CUT = AXIS + 0.3;      // 몸통을 자른 높이
const HANDLE_A = 80;
const HANDLE_B = 8;
const GRIP_Y = 111;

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

/** 위에서 본 윤곽(x, −z)을 y0~y1 로 세운 판 */
function slab(shape: THREE.Shape, y0: number, y1: number, c = 0.1): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 20);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** 둥근 모서리 상자(x0~x1, y0~y1, z0~z1) */
function rbox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.3, c = 0.12): THREE.BufferGeometry {
  const rr = Math.max(0.01, Math.min(r, (x1 - x0) / 2 - 0.02, (z1 - z0) / 2 - 0.02));
  return slab(roundedRect(x0, -z1, x1, -z0, rr), y0, y1, Math.min(c, (y1 - y0) / 3, (x1 - x0) / 3, (z1 - z0) / 3));
}
/** x 축 회전체(모따기) */
function rodX(r: number, x0: number, x1: number, y: number, z: number, c = 0.15, segs = 36): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, x1 - x0, c, c), segs);
  g.rotateZ(-Math.PI / 2);
  g.translate(x0, y, z);
  return g;
}
/** y 축 회전체(모따기) */
function rodY(r: number, y0: number, y1: number, x: number, z: number, c = 0.15, segs = 32): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1, c, c), segs);
  g.translate(x, 0, z);
  return g;
}
/** z 축 회전체(모따기) */
function rodZ(r: number, z0: number, z1: number, x: number, y: number, c = 0.15, segs = 32): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, z1 - z0, c, c), segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z0);
  return g;
}
/** 일자 홈 나사 머리(+y 쪽이 머리) */
function screwHead(r: number, h: number): THREE.BufferGeometry {
  const half = (s: number): THREE.BufferGeometry => {
    const pts: V2[] = [];
    const a0 = Math.asin(0.2);
    for (let i = 0; i <= 14; i++) {
      const a = a0 + ((Math.PI - 2 * a0) * i) / 14;
      pts.push([r * Math.cos(a), s * r * Math.sin(a)]);
    }
    return slab(shapeFrom(pts), 0, h, h * 0.2);
  };
  return merge([half(1), half(-1), rodY(r * 0.96, 0, h * 0.45, 0, 0, h * 0.05)]);
}

function noShadowOverlay(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
    c.castShadow = false;
    c.receiveShadow = false;
  });
}

/** 힘 화살표(+x 로, 길이 len cm) */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = new THREE.CylinderGeometry(0.38, 0.38, len - 1.8, 16);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate((len - 1.8) / 2, 0, 0);
  const head = new THREE.ConeGeometry(0.95, 1.8, 20);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - 0.9, 0, 0);
  for (const [n, g] of [['Shaft', shaft], ['Head', head]] as const) {
    const me = named(mesh(g, m), `${name}${n}`);
    me.renderOrder = 8;
    grp.add(me);
  }
  noShadowOverlay(grp);
  setMM(grp, { kind: 'arrow' });
  return grp;
}

// ───────────── 손 ─────────────
/** 손잡이 막대 둘레의 [a, b] 길 → 관 + 끝 공 */
function fingerGeo(path: V2[], y: number, r: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.map(([a, b]) => v3(a, y, b)), false, 'centripetal');
  const tube = new THREE.TubeGeometry(curve, 24, r, 12, false);
  const p0 = curve.getPoint(0);
  const p1 = curve.getPoint(1);
  const s0 = new THREE.SphereGeometry(r * 1.02, 12, 8).translate(p0.x, p0.y, p0.z);
  const s1 = new THREE.SphereGeometry(r * 1.02, 12, 8).translate(p1.x, p1.y, p1.z);
  return merge([tube, s0, s1]);
}
/** 감아쥔 정도 c(0 편 손 ~ 1 쥔 손)의 손가락 다섯 */
function fingersGeo(c: number): THREE.BufferGeometry {
  const R = 2.2;
  const list: THREE.BufferGeometry[] = [];
  const lens = [8.3, 8.8, 8.5, 7.3];
  [3.1, 1.05, -1.0, -3.0].forEach((y, i) => {
    const knee = 2.8;
    const len = lens[i]!;
    const theta = (c * (len - knee)) / R;
    const path: V2[] = [];
    for (let k = 0; k <= 14; k++) {
      const s = (len * k) / 14;
      if (s <= knee) path.push([R, knee - s]);
      else if (s <= knee + R * theta) {
        const al = (s - knee) / R;
        path.push([R * Math.cos(al), -R * Math.sin(al)]);
      } else {
        const rest = s - knee - R * theta;
        path.push([R * Math.cos(theta) - rest * Math.sin(theta), -R * Math.sin(theta) - rest * Math.cos(theta)]);
      }
    }
    list.push(fingerGeo(path, y, 1.0));
  });
  // 엄지: 막대 앞쪽으로 감아 돈다
  const end = -0.35 + c * 2.4;
  const Rt = 2.6;
  const thumb: V2[] = [[3.6, 5.6], [3.1, 3.2]];
  for (let i = 0; i <= 3; i++) {
    const g = (end * i) / 3 + 0.12 * (1 - i / 3);
    thumb.push([Rt * Math.cos(g), Rt * Math.sin(g)]);
  }
  list.push(fingerGeo(thumb, 5.0, 1.1));
  return merge(list);
}

export default function buildD155(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.4, 2.2);
  stand.position.z = 0.45;
  g.add(stand);
  /** 실물 cm 좌표: x = 경첩에서 문 너비 쪽, y = 바닥에서 높이, z = 문 앞면에서 앞으로 */
  const cm = named(new THREE.Group(), 'cm155');
  cm.position.set(HX, 0.18, HZ);
  cm.scale.setScalar(U);
  g.add(cm);

  // ───────────── 재질 ─────────────
  const matDoor = paint(0xa9744a, { roughness: 0.6, metalness: 0 });
  const matPanel = paint(0x8f5f3a, { roughness: 0.6, metalness: 0 });
  const matFrame = paint(0xd5d8dc, { roughness: 0.6, metalness: 0.02 });
  const matStop = paint(0xaab0b7, { roughness: 0.6, metalness: 0.02 });
  const matBody = aluminum();
  const matCap = paint(0x8d969f, { roughness: 0.38, metalness: 0.65 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matArm = darkSteel({ color: 0x4d5864 });
  const matPin = chrome();
  const matScrew = steel({ color: 0x9aa2aa });
  const matBrass = paint(0xc8a24a, { roughness: 0.35, metalness: 0.7 });
  const matPiston = paint(0x2f7fd8, { roughness: 0.4, metalness: 0.35 });
  const matPinion = paint(0xf08c1e, { roughness: 0.38, metalness: 0.45 });
  const matSeal = paint(0x25282c, { roughness: 0.8, metalness: 0 });
  const matOil = paint(0xd89a12, { roughness: 0.2, metalness: 0.15 });
  const matSkin = paint(0xe6ac89, { roughness: 0.65, metalness: 0 });
  const matSleeve = paint(0x35608f, { roughness: 0.8, metalness: 0 });

  // ───────────── 문틀(고정) ─────────────
  const frameWall = named(
    mesh(merge([rbox(-7, -1.1, 0, 210, -12, 0, 0.6, 0.4), rbox(90.4, 96.4, 0, 210, -12, 0, 0.6, 0.4), rbox(-7, 96.4, 210, 217.5, -12, 0, 0.6, 0.4)]), matFrame),
    'frameWall'
  );
  const frameStop = named(
    mesh(merge([rbox(-1.1, 90.4, 208.6, 210, -6, -4.15, 0.3, 0.2), rbox(88.6, 90.4, 0, 208.6, -6, -4.15, 0.3, 0.2)]), matStop),
    'frameStop'
  );
  cm.add(frameWall, frameStop);

  // 문틀 윗막대 앞면에 나사로 고정한 팔 받침
  const [FA, FB] = K.F;
  const frameBracket = named(
    mesh(merge([rbox(FA - 4.5, FA + 4.5, 211.5, 217, 0, 0.9, 0.3, 0.2), slab(stadiumShape(FA, -0.5, FA, -FB, 2.1), 214, 215.2, 0.25)]), matCap),
    'frameBracket'
  );
  const shoeScrews: THREE.BufferGeometry[] = [];
  for (const dx of [-3.2, 3.2]) {
    const s = screwHead(0.85, 0.6);
    s.rotateX(Math.PI / 2);
    s.translate(FA + dx, 213, 0.9);
    shoeScrews.push(s);
  }
  // 핀 + 받침 혀와 잇는 팔 사이의 와셔
  const framePin = named(mesh(merge([rodY(0.75, 212.2, 215.3, FA, FB), rodY(1.35, 215.2, 216, FA, FB, 0.25), rodY(1.15, 213.65, 214.05, FA, FB, 0.08)]), matPin), 'framePin');
  cm.add(frameBracket, framePin, named(mesh(merge(shoeScrews), matScrew), 'shoeScrews'));

  // ───────────── 문짝 묶음(경첩 둘레 rotation.y — 문과 함께 도는 것 전부의 어머니) ─────────────
  const leafG = named(new THREE.Group(), 'leafG');
  cm.add(leafG);
  leafG.add(named(mesh(rbox(0.9, 89.6, 0.8, 209.5, -4, 0, 0.4, 0.35), matDoor), 'doorLeaf'));
  {
    const frames: THREE.BufferGeometry[] = [];
    for (const [y0, y1] of [[18, 82], [138, 184]] as const) {
      const s = roundedRect(12, y0, 78, y1, 1.2);
      s.holes.push(new THREE.Path(roundedRect(15.5, y0 + 3.5, 74.5, y1 - 3.5, 0.8).getPoints(6).reverse()));
      const e = extrude(s, 0.8, 0.3);
      e.translate(0, 0, 0.3);
      frames.push(e);
    }
    leafG.add(named(mesh(merge(frames), matPanel), 'doorPanels'));
  }
  {
    // 당기는 손잡이: 세로 막대 + 두 기둥 + 둥근 자리
    const parts: THREE.BufferGeometry[] = [rodY(1.2, 94, 128, HANDLE_A, HANDLE_B, 0.5)];
    for (const y of [98, 124]) parts.push(rodZ(0.9, 0, HANDLE_B, HANDLE_A, y, 0.1), rodZ(1.9, 0, 0.8, HANDLE_A, y, 0.25));
    leafG.add(named(mesh(merge(parts), chrome()), 'knob'));
  }
  {
    const hinges: THREE.BufferGeometry[] = [];
    for (const y of [22, 108, 182]) {
      for (let i = 0; i < 3; i++) hinges.push(rodY(1.05, y + i * 4.1, y + i * 4.1 + 3.95, 0, 0.3, 0.25));
      hinges.push(rodY(0.5, y - 0.8, y + 13, 0, 0.3, 0.3));
    }
    leafG.add(named(mesh(merge(hinges), matScrew), 'hinge1'));
    // 경첩 날개: 한쪽은 문틀에 고정, 한쪽은 문짝과 함께 돈다
    const fixed: THREE.BufferGeometry[] = [];
    const moving: THREE.BufferGeometry[] = [];
    for (const y of [22, 108, 182]) {
      fixed.push(rbox(-4.2, -0.5, y, y + 12.2, -0.1, 0.45, 0.15, 0.08));
      moving.push(rbox(0.5, 4.2, y, y + 12.2, -0.1, 0.45, 0.15, 0.08));
    }
    cm.add(named(mesh(merge(fixed), matScrew), 'hingeFixed'));
    leafG.add(named(mesh(merge(moving), matScrew), 'hingeMoving'));
  }

  // ───────────── 클로저 몸통 — 겉모습(덮개까지) ─────────────
  const shellG = named(new THREE.Group(), 'closerShell');
  leafG.add(shellG);
  {
    const body = extrude(roundedRect(0.05, 198.5, 7.35, 206, 1.6), 24.8, 0.2, 10);
    body.rotateY(-Math.PI / 2); // 단면 x → +z(b), 압출 → x(a)
    body.translate(20.25, 0, 0);
    shellG.add(named(mesh(body, matBody), 'closerBody'));
    const caps: THREE.BufferGeometry[] = [];
    for (const [a0, a1] of [[6, 8], [32.5, 34.6]] as const) {
      const c = extrude(roundedRect(0, 198.2, 7.6, 206.2, 1.7), a1 - a0, 0.35, 10);
      c.rotateY(-Math.PI / 2);
      c.translate((a0 + a1) / 2, 0, 0);
      caps.push(c);
    }
    shellG.add(named(mesh(merge(caps), matCap), 'bodyCaps'));
    const top: THREE.BufferGeometry[] = [];
    for (const a of [10.5, 30]) {
      const s = screwHead(0.9, 0.5);
      s.translate(a, 205.95, BC);
      top.push(s);
    }
    shellG.add(named(mesh(merge(top), matScrew), 'lidScrews'));
    const boss = lathe([[0.75, 205.9], [2.7, 205.9], [2.7, 206.7], [2.1, 207.3], [0.75, 207.3], [0.75, 205.9]], 40);
    boss.translate(K.SPINDLE[0], 0, BC);
    shellG.add(named(mesh(boss, matCap), 'spindleBoss'));
    shellG.add(named(mesh(rbox(10.5, 30, 203.4, 204.6, 7.2, 7.55, 0.15, 0.1), matCap), 'bodyStripe'));
  }

  // ───────────── 클로저 몸통 — 속 보기(윗부분을 잘라 냄) ─────────────
  const cutG = named(new THREE.Group(), 'closerCut');
  leafG.add(cutG);
  {
    const walls: THREE.BufferGeometry[] = [];
    const faces: THREE.BufferGeometry[] = [];
    const wall = (a0: number, a1: number, b0: number, b1: number): void => {
      walls.push(rbox(a0, a1, 198.5, CUT - 0.2, b0, b1, 0.12, 0.06));
      faces.push(rbox(a0, a1, CUT - 0.2, CUT, b0, b1, 0.12, 0.04));
    };
    walls.push(rbox(6.2, 34.3, 198.4, 199.6, 0.15, 7.25, 0.8, 0.2)); // 바닥
    wall(8, 32.5, 0.05, 1.15); // 뒷벽
    // 앞 안벽 — 구멍 세 곳(용수철 쪽 · 첫째 · 마지막 구간)
    wall(9.2, K.PORT_SWEEP - 0.45, 5.65, 5.95);
    wall(K.PORT_SWEEP + 0.45, K.PORT_LATCH - 0.22, 5.65, 5.95);
    wall(K.PORT_LATCH + 0.22, 32.5, 5.65, 5.95);
    walls.push(rbox(8, 32.5, 198.5, 200.9, 5.9, 6.8, 0.05, 0.03)); // 좁은 길의 바닥
    wall(8, 32.5, 6.75, 7.35); // 바깥벽
    wall(6, 8, 0.05, 7.35); // 용수철 쪽 끝 마개
    wall(32.5, 34.6, 0.05, 7.35); // 오일 쪽 끝 마개
    cutG.add(named(mesh(merge(walls), matBody), 'bodyLower'), named(mesh(merge(faces), matCut), 'bodyCutFace'));
    cutG.add(
      named(
        mesh(
          merge([
            rbox(8, 32.5, 200.9, 201.55, 5.97, 6.73, 0.1, 0.05),
            rbox(8.05, 9.15, 200.9, 201.55, 5.3, 6.1, 0.05, 0.03),
            rbox(K.PORT_SWEEP - 0.44, K.PORT_SWEEP + 0.44, 199.6, 201.55, 5.62, 6.05, 0.05, 0.03),
            rbox(K.PORT_LATCH - 0.21, K.PORT_LATCH + 0.21, 199.6, 201.55, 5.62, 6.05, 0.05, 0.03)
          ]),
          matOil
        ),
        'oilPath'
      )
    );
  }

  // 조절 나사 둘: 앞벽을 지나 두 구멍 앞까지 바늘 끝이 들어온다
  {
    const needles: THREE.BufferGeometry[] = [];
    const heads: THREE.BufferGeometry[] = [];
    for (const a of [K.PORT_SWEEP, K.PORT_LATCH]) {
      needles.push(rodZ(a === K.PORT_LATCH ? 0.2 : 0.34, 6.05, 7.5, a, 201.6, 0.1, 16));
      const h = screwHead(0.95, 0.75);
      h.rotateX(Math.PI / 2);
      h.translate(a, 201.6, 7.35);
      heads.push(h);
    }
    leafG.add(named(mesh(merge(heads), matBrass), 'valveA'), named(mesh(merge(needles), matBrass), 'valveB'));
  }

  // ───────────── 톱니바퀴와 축(축은 큰 팔과 한 몸) ─────────────
  const pinionG = named(new THREE.Group(), 'pinionG');
  pinionG.position.set(K.SPINDLE[0], 0, BC);
  leafG.add(pinionG);
  {
    // 윤곽의 각은 뒤집혀 들어가므로 +90° 의 이골이 −b(톱니 막대 쪽)를 본다
    const outline = involuteOutline(K.TEETH, K.PINION_R * 1.14, K.PINION_R * 0.83, Math.PI / 2 - Math.PI / K.TEETH);
    const s = shapeFrom(outline);
    s.holes.push(circlePath(0, 0, 0.5));
    pinionG.add(named(mesh(slab(s, 200.9, 203.1, 0.06), matPinion), 'pinion'));
    pinionG.add(named(mesh(rodY(0.2, 203, 203.25, 0.98, 0, 0.05, 16), paint(0xffffff)), 'pinionDot'));
  }
  pinionG.add(named(mesh(merge([rodY(0.65, 199.6, 212.2, 0, 0), rodY(1.0, 199.6, 200.2, 0, 0)]), matPin), 'spindle'));

  // ───────────── 톱니 피스톤(머리 둘 + 톱니 막대 + 한 방향 밸브) ─────────────
  const pistonG = named(new THREE.Group(), 'pistonG');
  leafG.add(pistonG);
  const ball = named(mesh(new THREE.SphereGeometry(0.42, 20, 14), steel({ color: 0xe8ecf0 })), 'checkBall');
  {
    const heads = [rodX(2.2, -K.HALF, -K.HALF + K.HEAD, AXIS, BC, 0.25), rodX(2.2, K.HALF - K.HEAD, K.HALF, AXIS, BC, 0.25)];
    const bar = rbox(-K.HALF + 1, K.HALF - 1, 200.6, 203.2, 1.2, 1.66, 0.08, 0.05);
    pistonG.add(named(mesh(merge([...heads, bar]), matPiston), 'piston'));
    const pitch = (2 * Math.PI * K.PINION_R) / K.TEETH;
    const pl = BC - K.PINION_R;
    const teeth: THREE.BufferGeometry[] = [];
    const x0 = K.SPINDLE[0] - K.AC0; // 닫힘 때 톱니바퀴 이골과 맞는 이
    for (let k = -14; k <= 14; k++) {
      const x = x0 + k * pitch;
      if (x < -3.95 || x > 3.95) continue;
      const tip = pl + 0.2;
      const root = 1.62;
      const hw = (b: number): number => pitch / 4 - 0.012 - (b - pl) * Math.tan((20 * Math.PI) / 180);
      teeth.push(slab(shapeFrom([[x - hw(root), -root], [x + hw(root), -root], [x + hw(tip), -tip], [x - hw(tip), -tip]]), 200.9, 203.1, 0.02));
    }
    pistonG.add(named(mesh(merge(teeth), matPiston), 'rackTeeth'));
    const seals: THREE.BufferGeometry[] = [];
    for (const x of [-K.HALF + K.HEAD / 2, K.HALF - K.HEAD / 2]) {
      const t = new THREE.TorusGeometry(2.14, 0.14, 8, 40);
      t.rotateY(Math.PI / 2);
      t.translate(x, AXIS, BC);
      seals.push(t);
    }
    pistonG.add(named(mesh(merge(seals), matSeal), 'seals'));
    // 오른 머리 위의 한 방향 밸브: 기름 홈 + 자리 고리 + 구슬
    pistonG.add(named(mesh(rbox(K.HALF - K.HEAD - 0.05, K.HALF + 0.05, 204.1, 204.3, BC - 0.5, BC + 0.5, 0.05, 0.03), matOil), 'checkGroove'));
    const seat = new THREE.TorusGeometry(0.36, 0.1, 8, 24);
    seat.rotateY(Math.PI / 2);
    seat.translate(K.HALF - K.HEAD + 0.12, 204.55, BC);
    pistonG.add(named(mesh(seat, matSeal), 'checkSeat'), ball);
  }

  // ───────────── 오일 칸(자른 높이 아래까지 찬 모습, 길이 1 을 scale 로) ─────────────
  const oil = (() => {
    const pts: V2[] = [];
    const R = 2.22;
    const a1 = Math.asin(0.15 / R);
    for (let i = 0; i <= 28; i++) {
      const a = Math.PI - a1 + ((Math.PI + 2 * a1) * i) / 28;
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    const e = extrude(shapeFrom(pts), 1, 0, 8);
    e.rotateY(-Math.PI / 2);
    e.translate(0.5, AXIS, BC);
    return named(mesh(e, matOil), 'oil');
  })();
  leafG.add(oil);

  // ───────────── 용수철 ─────────────
  const spring = coilSpring('spring', 10, 1.85, 0.3, 0x2fae5a);
  leafG.add(spring.group);
  spring.group.position.set(K.SPRING_A, AXIS, BC);

  // ───────────── 좁은 길을 지나는 오일 점(닫힐 때) ─────────────
  const route = (port: number): THREE.Vector3[] => [v3(port, 202.1, 4.3), v3(port, 202.1, 6.35), v3(8.6, 202.1, 6.35), v3(8.6, 202.1, 4.3)];
  const SWEEP = route(K.PORT_SWEEP);
  const LATCH = route(K.PORT_LATCH);
  const NDOT = 16;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 12, 8), glow(0xfff0b0, 0.7), NDOT);
  dots.name = 'oilDots';
  dots.userData.noAO = true;
  dots.castShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  leafG.add(dots);
  const dummy = new THREE.Object3D();
  const setDots = (travel: number, path: THREE.Vector3[]): void => {
    const len = [0];
    for (let k = 1; k < path.length; k++) len.push(len[k - 1]! + path[k - 1]!.distanceTo(path[k]!));
    const L = len[len.length - 1]!;
    for (let i = 0; i < NDOT; i++) {
      // 피스톤이 되돌아갈수록(travel 이 줄수록) 오일 칸 → 용수철 칸으로 나아간다
      const s = K.mod(i / NDOT - travel * 1.6, 1) * L;
      let k = 0;
      while (k < path.length - 2 && s > len[k + 1]!) k++;
      dummy.position.lerpVectors(path[k]!, path[k + 1]!, (s - len[k]!) / (len[k + 1]! - len[k]!));
      dummy.updateMatrix();
      dots.setMatrixAt(i, dummy.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 팔 둘 + 팔꿈치 핀 ─────────────
  const armShape = (len: number, w0: number, w1: number, mid: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0, w0, Math.PI / 2, Math.PI * 1.5, false);
    s.lineTo(len * 0.22, -mid);
    s.lineTo(len - 3, -mid);
    s.absarc(len, 0, w1, -Math.PI / 2 - 0.3, Math.PI / 2 + 0.3, false);
    s.lineTo(len - 3, mid);
    s.lineTo(len * 0.22, mid);
    s.closePath();
    return s;
  };
  const armMain = named(new THREE.Group(), 'armMainG');
  armMain.add(
    named(mesh(slab(armShape(K.ARM_MAIN, 2.3, 1.6, 1.15), 210.4, 211.7, 0.3), matArm), 'armMain'),
    named(mesh(merge([rodY(1.45, 211.7, 212.2, 0, 0), rodY(0.6, 212.2, 212.6, 0, 0)]), matPin), 'armCap')
  );
  armMain.position.set(K.SPINDLE[0], 0, BC);
  leafG.add(armMain);
  const armElbow = named(new THREE.Group(), 'armElbowG');
  armElbow.add(
    named(mesh(slab(armShape(K.ARM_FORE, 1.45, 1.45, 0.75), 212.4, 213.7, 0.25), matArm), 'armElbow'),
    // 길이를 맞추는 끼움 통과 너트
    named(mesh(merge([rodX(1.05, 6.5, 12.5, 213.05, 0, 0.2), rodX(1.35, 12.5, 13.6, 213.05, 0, 0.15, 6)]), matCap), 'armSleeve')
  );
  cm.add(armElbow);
  const elbowPin = named(
    mesh(merge([rodY(0.7, 210.2, 214.1, 0, 0), rodY(1.2, 213.7, 214.4, 0, 0, 0.25), rodY(1.15, 211.65, 212.45, 0, 0, 0.08)]), matPin),
    'elbowPin'
  );
  cm.add(elbowPin);

  // ───────────── 손(당기는 사람) ─────────────
  const handTurn = named(new THREE.Group(), 'handTurn');
  cm.add(handTurn);
  const hand = named(new THREE.Group(), 'hand');
  handTurn.add(hand);
  const fingerStates = [0, 0.25, 0.5, 0.75, 1].map(fingersGeo);
  const fingerBase = fingerStates[0]!;
  fingerBase.morphAttributes.position = fingerStates.slice(1).map((s) => s.getAttribute('position'));
  fingerBase.morphAttributes.normal = fingerStates.slice(1).map((s) => s.getAttribute('normal'));
  const fingers = named(mesh(fingerBase, matSkin), 'fingers');
  fingers.frustumCulled = false;
  hand.add(fingers);
  {
    const palm = extrude(roundedRect(2.3, -4.2, 10.2, 5.2, 3.6), 3.4, 1.5, 16, 4);
    palm.rotateY(-Math.PI / 2);
    palm.translate(4.0, 0, 0);
    hand.add(named(mesh(palm, matSkin), 'palm'));
    const limb = (p: THREE.Vector3, q: THREE.Vector3, r0: number, r1: number): THREE.BufferGeometry => {
      const d = q.clone().sub(p);
      const c = new THREE.CylinderGeometry(r1, r0, d.length(), 28);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()));
      c.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
      return merge([c, new THREE.SphereGeometry(r0, 20, 14).translate(p.x, p.y, p.z), new THREE.SphereGeometry(r1, 20, 14).translate(q.x, q.y, q.z)]);
    };
    hand.add(named(mesh(limb(v3(4.0, -0.6, 8.2), v3(8, -7, 19), 2.5, 3.0), matSkin), 'wrist'));
    hand.add(named(mesh(limb(v3(8, -7, 19), v3(16, -24, 46), 3.9, 5.2), matSleeve), 'sleeve'));
  }
  const setCurl = (c: number): void => {
    const inf = fingers.morphTargetInfluences!;
    const x = K.clamp(c, 0, 1) * 4;
    const k = Math.min(3, Math.floor(x));
    const f = x - k;
    for (let i = 0; i < 4; i++) inf[i] = 0;
    if (k > 0) inf[k - 1] = 1 - f;
    inf[k] = f;
  };

  // ───────────── 힘 화살표 ─────────────
  const ARROW = 5.5;
  const handArrow = makeArrow('handArrow', 0x7a4fd0, 9); // 손이 문을 당기는 힘(+b)
  handArrow.rotation.y = -Math.PI / 2;
  handArrow.position.set(39, 206, 1);
  const springArrow = makeArrow('springArrow', 0x16803c, ARROW); // 용수철이 피스톤을 오일 쪽(+a)으로 민다
  const oilArrow = makeArrow('oilArrow', 0xe03a2e, ARROW); // 오일이 피스톤을 막는 힘(−a)
  oilArrow.rotation.y = Math.PI;
  leafG.add(handArrow, springArrow, oilArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tLeaf = addTip('t_leaf0', leafG, 48, 168, 0.1);
  const tFrame = addTip('t_frame0', cm, 70, 214, 0.1);
  const tCloser = addTip('t_closer0', leafG, 15, 201, 7.6);
  const tArm = addTip('t_arm0', armMain, K.ARM_MAIN * 0.6, 211.8, 0);
  const tPiston = addTip('t_piston1', pistonG, K.HALF - 0.6, AXIS + 2.2, BC + 0.9);
  const tPushed = addTip('t_push2', leafG, 0, AXIS + 3, 8.4); // 자리는 화살표를 따라 옮긴다
  const tResist = addTip('t_resist2', leafG, 0, AXIS + 3, 8.4);
  const tSpring = addTip('t_spring1', leafG, 11, AXIS + 1.9, BC);
  const tOil = addTip('t_oil1', leafG, 31, AXIS + 0.15, BC);
  const tPinion = addTip('t_pinion1', leafG, K.SPINDLE[0] + 0.4, 203.2, BC + 1.1);
  const tPath = addTip('t_path1', leafG, 13, 201.6, 6.35);
  const tValve = addTip('t_valve1', leafG, K.PORT_LATCH, 201.6, 8.1);
  const tCheck = addTip('t_check1', pistonG, K.HALF - 0.5, 204.9, BC);
  const tPull = addTip('t_pull2', leafG, 39, 206, 8);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    /** 대상의 세계 자리에서 이름표까지 */
    d: [number, number, number];
    arrow?: 'hand' | 'spr' | 'oil' | 'rest'; // rest = 화살표가 없을 때(닫힌 문)
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '문짝', target: tLeaf, k: 0.7, d: [0.1, -0.35, 0.4] },
    { st: 0, text: '문틀', target: tFrame, k: 0.7, d: [0.25, 0.3, 0.1] },
    { st: 0, text: '클로저', target: tCloser, k: 0.7, d: [-0.55, -0.45, 0.3] },
    { st: 0, text: '팔', target: tArm, k: 0.7, d: [-0.75, 0.16, 0.2] },
    { st: 1, text: '피스톤', target: tPiston, k: 0.27, d: [0.2, 0.1, 0.34] },
    { st: 1, text: '용수철', target: tSpring, k: 0.27, d: [-0.22, 0.1, -0.16] },
    { st: 1, text: '오일', target: tOil, k: 0.27, d: [0.34, 0.1, 0.1] },
    { st: 1, text: '톱니바퀴', target: tPinion, k: 0.27, d: [0.12, 0.2, -0.32] },
    { st: 1, text: '좁은 길', target: tPath, k: 0.27, d: [-0.26, 0.05, 0.24] },
    { st: 1, text: '조절 나사', target: tValve, k: 0.27, d: [0.14, 0.02, 0.3] },
    { st: 1, text: '한 방향 밸브', target: tCheck, k: 0.27, d: [0.42, 0.16, -0.14] },
    { st: 2, text: '문 여는 손', target: tPull, k: 0.27, d: [0.3, 0.1, 0.06], arrow: 'hand' },
    { st: 2, text: '용수철이 미는 힘', target: tPushed, k: 0.27, d: [-0.14, 0.05, 0.26], arrow: 'spr' },
    { st: 2, text: '오일 저항', target: tResist, k: 0.27, d: [0.26, 0.05, 0.24], arrow: 'oil' },
    { st: 2, text: '용수철', target: tSpring, k: 0.27, d: [-0.22, 0.14, -0.14], arrow: 'rest' }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target));
    w.scale.set(d.k * S, d.k * S, 1);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let open = 0;
  let prevOpen = 0;
  let closeUntil = -1; // 조작으로 닫은 뒤 잠깐 동안 닫히는 중의 표시를 남긴다(시계 tm)
  let openUntil = -1;
  let curU = 0;
  let dir = 0; // notes 가 읽는 진행 방향(+1 열림, −1 닫힘, 0 멈춤)

  const apply = (): void => {
    let u: number;
    let away = 0;
    let curl = 1;
    let handOn = true;
    let handDeg: number | null = null;
    if (manual) {
      u = open / 100;
      handOn = u > 0;
      dir = tm < closeUntil ? -1 : tm < openUntil ? 1 : 0;
    } else {
      u = K.uAt(tm);
      const du = K.uAt(tm + 0.02) - u;
      dir = du > 1e-6 ? 1 : du < -1e-6 ? -1 : 0;
      const h = K.handAt(tm);
      away = h.away;
      curl = h.curl;
      handOn = away < 0.995;
      // 놓은 뒤의 손은 문을 따라가지 않고 놓은 자리에서 내려간다
      const c = K.mod(tm, K.T);
      if (c >= K.TIME.free) handDeg = K.OPEN_DEG;
    }
    curU = u;
    const pose = K.poseOf(u);
    const th = pose.phi * K.DEG;

    leafG.rotation.y = -th;
    pinionG.rotation.y = -pose.turn;
    armMain.rotation.y = -pose.psi;
    armElbow.position.set(FA, 0, FB);
    armElbow.rotation.y = -Math.atan2(pose.E[1] - FB, pose.E[0] - FA);
    elbowPin.position.set(pose.E[0], 0, pose.E[1]);
    pistonG.position.x = pose.piston;
    spring.set(pose.springLen);
    oil.position.x = pose.piston + K.HALF;
    oil.scale.x = pose.oilLen;
    const latched = pose.piston + K.HALF >= K.PORT_SWEEP + 0.449;
    setDots(pose.travel, latched ? LATCH : SWEEP);
    ball.position.set(K.HALF - K.HEAD + (dir > 0 ? 0.95 : 0.5), 204.55, BC);

    handTurn.rotation.y = -(handDeg ?? pose.phi) * K.DEG;
    hand.position.set(HANDLE_A + away * 8, GRIP_Y - away * 62, HANDLE_B + away * 24);
    hand.visible = handOn;
    setCurl(curl);

    const inside = stage !== 0;
    const closing = dir < 0;
    shellG.visible = !inside;
    cutG.visible = inside;
    pistonG.visible = inside;
    spring.group.visible = inside;
    oil.visible = inside;
    dots.visible = inside && closing && u > 0.005;

    handArrow.visible = stage === 2 && handOn && curl > 0.9 && !closing && u > 0.005;
    springArrow.visible = stage === 2 && u > 0.005;
    springArrow.position.set(pose.piston - K.HALF - ARROW, AXIS + 3, 8.4);
    oilArrow.visible = stage === 2 && closing && u > 0.005;
    oilArrow.position.set(pose.piston + K.HALF + ARROW, AXIS + 3, 8.4);

    tPushed.position.x = springArrow.position.x + 1;
    tResist.position.x = oilArrow.position.x - 1;

    cm.updateMatrixWorld(true);
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'hand') vis = handArrow.visible;
      if (vis && d.arrow === 'spr') vis = springArrow.visible;
      if (vis && d.arrow === 'oil') vis = oilArrow.visible;
      if (vis && d.arrow === 'rest') vis = !springArrow.visible;
      wraps[i]!.visible = vis;
      if (!vis) continue;
      d.target.getWorldPosition(wraps[i]!.position);
      g.worldToLocal(wraps[i]!.position);
      wraps[i]!.position.x += d.d[0] * S;
      wraps[i]!.position.y += d.d[1] * S;
      wraps[i]!.position.z += d.d[2] * S;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const pose = K.poseOf(curU);
    const out: MovementNote[] = [];
    out.push({ label: '문 각', value: `${pose.phi.toFixed(0)}°/${K.OPEN_DEG}°` });
    out.push({ label: '피스톤 위치', value: `${pose.travel.toFixed(1)} cm` });
    out.push({ label: '용수철 길이', value: `${pose.springLen.toFixed(1)} cm` });
    out.push({ label: '단계', value: dir > 0 ? '열리는 중' : dir < 0 ? '닫히는 중' : '멈춤' });
    const principle = [
      '문을 열면 클로저 속 용수철이 눌려 에너지가 저장돼요.',
      '손을 떼면 용수철이 펴지면서 피스톤을 밀어 문을 닫아요.',
      '오일이 좁은 길을 지날 때 저항이 생겨 문이 천천히 닫혀요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '문이 거의 닫히면 피스톤이 첫째 구멍을 지나쳐, 오일이 더 좁은 구멍으로만 빠져 더 느려져요.' });
    out.push({ label: '메모', value: '열 때는 피스톤의 한 방향 밸브가 열려 오일이 쉽게 넘어가요.' });
    out.push({ label: '메모', value: '속을 보이는 단계에서는 클로저 몸통의 윗부분을 잘라 냈어요. 문의 자물쇠는 뺐어요.' });
    out.push({ label: '메모', value: '닫힐 때 오일이 옆의 좁은 길을 지나 반대쪽 칸으로 가는 것을 점으로 보였어요. 용수철 쪽 칸의 오일은 그리지 않았어요.' });
    out.push({ label: '메모', value: '당김과 닫히는 시간은 모형 값이에요.' });
    return out;
  };

  const VIEW0 = { pos: W(-44, 206, 162), target: W(34, 170, 22) };
  const inner = { pos: W(8, 255, 48), target: W(17, 203, 17) };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '문을 열면 클로저 안 용수철이 눌려요. 손을 떼면 용수철이 문을 천천히 닫아요.', view: VIEW0 },
      { id: 'body', label: '클로저 속', hint: '피스톤이 오일이 든 칸을 밀면, 오일이 좁은 길을 지나느라 천천히 움직여요.', view: inner },
      { id: 'force', label: '힘과 저항', hint: '초록 화살은 용수철이 미는 힘, 빨강은 오일이 늦추는 저항이에요.', view: inner }
    ],
    setStage,
    controls: [{ id: 'open', label: '문 열기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '닫기', values: { open: 0 } },
      { label: '반', values: { open: 50 } },
      { label: '열기', values: { open: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'open') return;
      prevOpen = manual ? open : curU * 100;
      manual = true;
      open = Math.max(0, Math.min(100, v));
      if (open < prevOpen - 0.01) {
        closeUntil = tm + 0.8;
        openUntil = -1;
      } else if (open > prevOpen + 0.01) {
        openUntil = tm + 0.8;
        closeUntil = -1;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 잡고 있던 손이 그 자리에서 이어서 당긴다(문이 튀지 않는다)
      tm = Math.floor(tm / K.T) * K.T + K.openingTime(open / 100);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
