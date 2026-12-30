// 154 현관 도어락의 빗장 — 모터의 회전이 기어 3:1 로 감속되고, 캠 핀이 빗장 홈(스카치 요크)을 밀어 빗장을 문틀로 내보낸다.
// 설계표 docs/modern100-sheets/154.md · 식은 kit/k154.ts. 자동 T = 6초, 조작 잠그기는 모든 단계에서 위치만으로 그린다.
// 겉모습: 문 안쪽 면에 붙은 도어락 본체(덮개·돌림 손잡이·단추)와 문틀의 걸쇠 상자. 나머지 단계: 덮개와 걸쇠 상자 앞판을 뺀 속.
// 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, circlePts, extrude, lathe, loft, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k154';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [GX, GY] = K.G;
const [MX, MY] = K.M_C;

// 깊이(z) 차례
const DOOR_Z = -0.12; // 문·문틀의 실내 쪽 면
const TRAY_Z = -0.07; // 바닥판 앞면
const TRAY_TOP = 0.14; // 바닥판 둘레 벽의 끝 = 덮개와 만나는 선
const COVER_IN = 0.4;
const COVER_Z = 0.46; // 덮개 앞면
const GEAR0 = 0.13;
const GEAR1 = 0.2;
const YOKE0 = 0.215; // 홈 판(기어 앞면과 0.015 틈)
const YOKE1 = 0.26;
const BOLT0 = 0.022;

// 본체·걸쇠 상자 둘레
const CX0 = -1.6;
const CX1 = 0.66;
const CY0 = 1.44;
const CY1 = 2.72;
const SX0 = K.STRIKE_X;
const SX1 = 1.22;
const SY0 = GY - 0.31;
const SY1 = GY + 0.31;

/** 모양을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0.006, segs = 6): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, segs, c > 0.015 ? 4 : 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** (z, y) 평면의 모양을 x0 ~ x1 두께로(모양의 x = 세계 z) */
function plateX(shape: THREE.Shape, x0: number, x1: number, c = 0.006): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, 12, 2);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 축이 z 인 회전체: 단면 (r, z), 가운데 (x, y) */
function lathZ(profile: V2[], x = 0, y = 0, segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** 십자 홈 나사 머리(z0 위에 얹힌다): 둥근 머리 + 어두운 십자 */
function screwHeads(spots: [number, number, number, number][]): { head: THREE.BufferGeometry; slot: THREE.BufferGeometry } {
  const heads: THREE.BufferGeometry[] = [];
  const slots: THREE.BufferGeometry[] = [];
  for (const [x, y, z, r] of spots) {
    heads.push(lathZ([[0, z], [r, z], [r, z + r * 0.25], [r * 0.8, z + r * 0.5], [r * 0.4, z + r * 0.6], [0, z + r * 0.6]], x, y, 28));
    for (const q of [0.4, 0.4 + Math.PI / 2]) {
      const b = extrude(roundedRect(-r * 0.6, -r * 0.11, r * 0.6, r * 0.11, r * 0.05), 0.002, 0, 4);
      b.rotateZ(q);
      b.translate(x, y, z + r * 0.6 + 0.001);
      slots.push(b);
    }
  }
  return { head: merge(heads), slot: merge(slots) };
}

/** 둥근 네모 둘레의 점(오른쪽 변 가운데에서 시작해 반시계로 한 바퀴) */
function rectPts(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const out: V2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]] as const) {
    for (let i = 0; i <= 8; i++) {
      const q = (a + i / 8) * (Math.PI / 2);
      out.push([cx + r * Math.cos(q), cy + r * Math.sin(q)]);
    }
  }
  return out;
}

/** 상자의 둘레 벽(두께 w) */
function wallShape(x0: number, y0: number, x1: number, y1: number, r: number, w: number): THREE.Shape {
  const s = shapeFrom(rectPts(x0, y0, x1, y1, r));
  s.holes.push(new THREE.Path(rectPts(x0 + w, y0 + w, x1 - w, y1 - w, Math.max(0.01, r - w)).map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}

/** 한쪽 옆(오른쪽 또는 왼쪽)에 빗장 구멍 g0 ~ g1 이 트인 둘레 벽 */
function gapWall(x0: number, y0: number, x1: number, y1: number, r: number, w: number, g0: number, g1: number, side: 'right' | 'left'): THREE.Shape {
  const outer = rectPts(x0, y0, x1, y1, r);
  const inner = rectPts(x0 + w, y0 + w, x1 - w, y1 - w, Math.max(0.01, r - w));
  let pts: V2[] = [[x1, g1], ...outer, [x1, g0], [x1 - w, g0], ...inner.reverse(), [x1 - w, g1]];
  if (side === 'left') pts = pts.map(([x, y]): V2 => [x0 + x1 - x, y]).reverse();
  return shapeFrom(pts);
}

/** 굽은 전선·손잡이 */
function tube(pts: [number, number, number][], r: number, segs = 24, radial = 8): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), segs, r, radial);
}

/** 자물쇠 그림(열림/잠김) — 면 z 에 도드라진 표시 */
function lockIcon(x: number, y: number, open: boolean, z = COVER_Z): THREE.BufferGeometry {
  const body = plateZ(roundedRect(x - 0.05, y - 0.055, x + 0.05, y + 0.02, 0.012), z - 0.002, z + 0.008, 0.002, 6);
  const s = new THREE.Shape();
  const sx = open ? x + 0.055 : x; // 열린 고리는 옆으로 비켜 있다
  const top = y + 0.045;
  s.moveTo(sx + 0.036, open ? y + 0.03 : y + 0.018);
  s.lineTo(sx + 0.036, top);
  s.absarc(sx, top, 0.036, 0, Math.PI, false);
  s.lineTo(sx - 0.036, y + 0.018);
  s.lineTo(sx - 0.022, y + 0.018);
  s.lineTo(sx - 0.022, top);
  s.absarc(sx, top, 0.022, Math.PI, 0, true);
  s.lineTo(sx + 0.022, open ? y + 0.03 : y + 0.018);
  s.closePath();
  return merge([body, plateZ(s, z - 0.002, z + 0.008, 0, 12)]);
}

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

/** 힘 화살표(몸통·촉을 따로 두고 길이를 scale 로 정한다) */
function makeArrow(name: string, color: number, r = 0.013): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(r, r, 1, 16), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(r * 2.77, 1, 20), m), `${name}Head`);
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
function setArrow(grp: THREE.Group, len: number, head0 = 0.07): void {
  const h = Math.min(head0, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

export default function buildD154(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.3, 1.7));
  const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 재질 ─────────────
  const matDoor = paint(0xcfc6b4, { roughness: 0.55, metalness: 0 });
  const matFrame = paint(0x8f9aa3, { roughness: 0.5, metalness: 0.05 });
  const matSeal = rubber();
  const matCase = plastic(0x343b45, { roughness: 0.5 });
  const matTray = plastic(0x7b8894, { roughness: 0.55 });
  const matCover = plastic(0x3c4450, { roughness: 0.42 });
  const matStrike = aluminum({ color: 0xbfc6cc, roughness: 0.42 });
  const matBolt = steel({ color: 0xc3d3e6, roughness: 0.26, metalness: 0.88 });
  const matBrass = brass({ roughness: 0.3 });
  const matPinion = copper({ color: 0xd07f45, roughness: 0.3 });
  const matPin = chrome({ color: 0xe5484d, roughness: 0.25, metalness: 0.45 }); // 캠 핀 = 배울 부품(빨강)
  const matDark = darkSteel({ color: 0x5b646e });
  const matMotor = steel({ color: 0xb6bec7, roughness: 0.34 });
  const matChrome = chrome({ roughness: 0.16 });
  const matSlot = plastic(0x1b1d21);
  const matBoard = plastic(0x2f7a55, { roughness: 0.5 });
  const matBatt = paint(0x3d6fa8, { roughness: 0.35, metalness: 0.25 });

  // ───────────── 문(도어락 둘레만 잘라 낸 토막) · 문틀 ─────────────
  add('doorLeft', plateZ(roundedRect(-1.95, 0.18, 0.72, 3.2, 0.012), -0.42, DOOR_Z, 0.01), matDoor);
  {
    // 문틀: 앞면은 문과 나란하고, 바깥쪽에 문이 닿는 턱이 있다
    const s = shapeFrom([[0.8, 0.12], [1.56, 0.12], [1.56, 0.62], [0.6, 0.62], [0.6, 0.47], [0.8, 0.47]]);
    const f = extrude(s, 3.02, 0.01, 4);
    f.rotateX(-Math.PI / 2); // 모양 y → 세계 −z
    f.translate(0, 1.69, 0);
    add('frameUp', f, matFrame);
    add('doorSeal', plateZ(roundedRect(0.62, 0.2, 0.7, 3.18, 0.01), -0.47, -0.42, 0.008), matSeal);
  }
  // 문 손잡이(맥락): 받침 원판 + 굽은 막대
  {
    const hx = 0.4;
    const hy = 0.98;
    add('handleRose', lathZ([[0, DOOR_Z], [0.17, DOOR_Z], [0.17, -0.09], [0.155, -0.07], [0.09, -0.06], [0.075, -0.03], [0, -0.03]], hx, hy), matChrome);
    add('doorHandle', merge([tube([[hx, hy, -0.031], [hx, hy, 0.06], [hx - 0.03, hy, 0.13], [hx - 0.12, hy, 0.16], [hx - 0.4, hy, 0.16], [hx - 0.74, hy - 0.01, 0.15]], 0.052, 64, 24), new THREE.SphereGeometry(0.052, 24, 16).translate(hx - 0.74, hy - 0.01, 0.15)]), matChrome);
  }

  // ───────────── 도어락 바닥판(고정): 판 + 둘레 벽(오른쪽에 빗장 구멍) ─────────────
  const gy0 = GY - 0.125;
  const gy1 = GY + 0.125;
  add('trayFloor', plateZ(shapeFrom(rectPts(CX0, CY0, CX1, CY1, 0.16)), DOOR_Z, TRAY_Z, 0), matTray);
  add('trayWall', merge([plateZ(wallShape(CX0, CY0, CX1, CY1, 0.16, 0.045), TRAY_Z, 0.01, 0), plateZ(gapWall(CX0, CY0, CX1, CY1, 0.16, 0.045, gy0, gy1, 'right'), 0.01, TRAY_TOP, 0)]), matTray);
  // 바닥판의 보강 리브와 나사 기둥
  {
    const parts: THREE.BufferGeometry[] = [];
    const spots: [number, number, number, number][] = [];
    for (const [x, y] of [[0.5, 1.6], [0.5, 2.56], [-0.62, 2.59]] as const) {
      parts.push(lathZ(tubeProfile(0.028, 0.07, TRAY_Z, 0.06, 0.006), x, y, 32));
      spots.push([x, y, 0.06, 0.055]);
    }
    for (const x of [0.1, 0.3]) {
      parts.push(plateZ(roundedRect(x - 0.012, CY0 + 0.045, x + 0.012, GY - 0.17, 0.004), TRAY_Z, -0.02, 0), plateZ(roundedRect(x - 0.012, GY + 0.17, x + 0.012, CY1 - 0.045, 0.004), TRAY_Z, -0.02, 0));
    }
    add('trayRibs', merge(parts), matTray);
    const sc = screwHeads(spots);
    add('trayScrews', sc.head, matDark);
    add('trayScrewSlots', sc.slot, matSlot);
  }

  // ───────────── 건전지 넷 · 회로판 · 전선 ─────────────
  const BY0 = 2.0;
  const BY1 = 2.6;
  {
    const r = 0.088;
    const shells: THREE.BufferGeometry[] = [];
    const caps: THREE.BufferGeometry[] = [];
    const cz = TRAY_Z + 0.012 + r;
    for (let i = 0; i < 4; i++) {
      const x = -1.43 + 0.186 * i;
      const up = i % 2 === 0;
      const flip = (b: THREE.BufferGeometry): THREE.BufferGeometry => {
        if (!up) b.rotateX(Math.PI);
        b.translate(x, (BY0 + BY1) / 2, cz);
        return b;
      };
      shells.push(flip(lathe([[0, -0.28], [r - 0.006, -0.28], [r, -0.274], [r, 0.16]], 40)));
      caps.push(flip(lathe([[r, 0.16], [r, 0.262], [r - 0.008, 0.27], [0.034, 0.27], [0.034, 0.292], [0.028, 0.297], [0, 0.297]], 40)));
    }
    add('batteries', merge(shells), matBatt);
    add('batteryTops', merge(caps), matBrass);
    // 건전지 칸(아래 받침과 양 끝의 쇠 접점)
    const hx0 = -1.535;
    const hx1 = -0.765;
    add('batteryHolder', merge([
      plateZ(roundedRect(hx0, BY0 - 0.035, hx1, BY1 + 0.035, 0.02), TRAY_Z, TRAY_Z + 0.01, 0),
      plateZ(roundedRect(hx0, BY0 - 0.035, hx1, BY0 - 0.012, 0.006), TRAY_Z, 0.1, 0.003),
      plateZ(roundedRect(hx0, BY1 + 0.012, hx1, BY1 + 0.035, 0.006), TRAY_Z, 0.1, 0.003)
    ]), matSlot);
    const contacts: THREE.BufferGeometry[] = [];
    // 넷을 한 줄로 잇는다(직렬): 위쪽 1–2·3–4, 아래쪽 2–3 을 한 조각으로, 아래 양 끝은 전선으로(첫째 −, 넷째 +)
    const strip = (i0: number, i1: number, y0: number, y1: number): void => {
      contacts.push(plateZ(roundedRect(-1.43 + 0.186 * i0 - 0.06, y0, -1.43 + 0.186 * i1 + 0.06, y1, 0.003), -0.04, 0.08, 0, 1));
    };
    strip(0, 1, BY1 + 0.001, BY1 + 0.012);
    strip(2, 3, BY1 + 0.001, BY1 + 0.012);
    strip(0, 0, BY0 - 0.012, BY0 - 0.001);
    strip(1, 2, BY0 - 0.012, BY0 - 0.001);
    strip(3, 3, BY0 - 0.012, BY0 - 0.001);
    add('batteryContacts', merge(contacts), matMotor);

    // 회로판
    const bx0 = -1.51;
    const bx1 = -0.92;
    const by0 = 1.52;
    const by1 = 1.89;
    add('circuitBoard', merge([
      plateZ(roundedRect(bx0, by0, bx1, by1, 0.02), -0.03, -0.012, 0),
      ...[[bx0 + 0.04, by0 + 0.04], [bx1 - 0.04, by0 + 0.04], [bx0 + 0.04, by1 - 0.04], [bx1 - 0.04, by1 - 0.04]].map(([x, y]) => lathZ(rodProfile(0.02, TRAY_Z, -0.03), x!, y!, 16))
    ]), matBoard);
    add('boardChips', merge([
      plateZ(roundedRect(-1.46, 1.66, -1.36, 1.8, 0.008), -0.012, 0.018, 0.004),
      plateZ(roundedRect(-1.03, 1.65, -0.94, 1.78, 0.006), -0.012, 0.05, 0.004),
      lathZ(rodProfile(0.03, -0.012, 0.075, 0.004, 0.008), -1.0, 1.59, 28),
      lathZ(rodProfile(0.03, -0.012, 0.075, 0.004, 0.008), -1.42, 1.59, 28)
    ]), matSlot);
    const legs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const y = 1.678 + 0.026 * i;
      for (const x of [-1.472, -1.348]) legs.push(plateZ(roundedRect(x - 0.015, y - 0.005, x + 0.015, y + 0.005, 0.002), -0.012, -0.004, 0, 1));
    }
    // 스위치의 다리 넷
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) legs.push(plateZ(roundedRect(K.BTN[0] + sx * 0.115 - 0.02, K.BTN[1] + sy * 0.055 - 0.012, K.BTN[0] + sx * 0.115 + 0.02, K.BTN[1] + sy * 0.055 + 0.012, 0.003), -0.012, -0.002, 0, 1));
    add('boardLegs', merge(legs), matMotor);
    // 누름 스위치(단추 바로 뒤, 회로판에 붙음): 가운데 구멍으로 단추 막대가 들어간다
    const sw = roundedRect(K.BTN[0] - 0.1, K.BTN[1] - 0.1, K.BTN[0] + 0.1, K.BTN[1] + 0.1, 0.02);
    sw.holes.push(circlePath(K.BTN[0], K.BTN[1], 0.05));
    add('switchBody', plateZ(sw, -0.012, 0.11, 0.004, 24), matSlot);
  }
  // 전선 네 가닥(전기가 흐르는 차례): 건전지 + → 회로판 → 모터 → 회로판 → 건전지 −
  const wirePts = [
    [[-0.872, 1.966, 0.04], [-0.872, 1.935, 0.075], [-0.915, 1.895, 0.06], [-0.955, 1.865, -0.012]],
    [[-0.94, 1.75, 0.02], [-0.922, 1.75, 0.022], [-0.9, 1.755, 0.075], [-0.875, 1.752, 0.075], [-0.852, 1.742, 0.03], [-0.834, 1.738, 0.028]],
    [[-0.812, 1.664, 0.028], [-0.83, 1.655, 0.03], [-0.86, 1.645, 0.075], [-0.895, 1.655, 0.075], [-0.922, 1.685, 0.022], [-0.94, 1.685, 0.02]],
    [[-1.4, 1.865, -0.012], [-1.4, 1.895, 0.06], [-1.43, 1.935, 0.075], [-1.43, 1.966, 0.04]]
  ] as [number, number, number][][];
  add('wireRed', merge([tube(wirePts[0]!, 0.012), tube(wirePts[1]!, 0.012)]), paint(0xd8362f, { roughness: 0.5 }));
  add('wireBlack', merge([tube(wirePts[2]!, 0.012), tube(wirePts[3]!, 0.012)]), matSeal);
  // 전기 알갱이: 모터가 도는 동안만 보인다. 열 때는 모터 쪽 두 가닥의 방향이 바뀐다
  const NDOT = 3;
  const wireCurves = wirePts.map((w) => new THREE.CatmullRomCurve3(w.map((p) => v3(...p))));
  const elec = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 12, 8), glow(0xffc21a, 1.1), NDOT * 4), 'electric');
  elec.frustumCulled = false;
  elec.castShadow = false;
  elec.userData.noAO = true;
  setMM(elec, { kind: 'flow' });
  g.add(elec);
  const elecP = v3(0, 0, 0);
  const elecM = new THREE.Matrix4();
  const setElec = (u: number, dir: number): void => {
    for (let c = 0; c < 4; c++) {
      const run = (c === 1 || c === 2 ? 1 : dir) * u * 7; // 건전지 쪽은 늘 +에서 나가고 −로 돌아온다
      for (let i = 0; i < NDOT; i++) {
        wireCurves[c]!.getPoint(K.mod(run + i / NDOT, 1), elecP);
        elec.setMatrixAt(c * NDOT + i, elecM.makeTranslation(elecP.x, elecP.y, elecP.z));
      }
    }
    elec.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 모터(고정) · 핀기어 · 큰 기어(+캠 핀) ─────────────
  {
    const c: V2 = [MX, MY];
    add('motor', merge([
      lathZ([[0, TRAY_Z], [0.183, TRAY_Z], [0.195, TRAY_Z + 0.012], [0.195, 0.085], [0.183, 0.1], [0.06, 0.1], [0.055, 0.118], [0, 0.118]], ...c)
    ]), matMotor);
    add('motorCap', lathZ([[0.195, -0.045], [0.201, -0.04], [0.201, 0.0], [0.195, 0.005]], ...c), matSlot);
    // 붙임 귀 둘과 나사
    const ex = 0.25 * Math.cos((160 * Math.PI) / 180);
    const ey = 0.25 * Math.sin((160 * Math.PI) / 180);
    const ear = stadiumShape(MX + ex, MY + ey, MX - ex, MY - ey, 0.042);
    ear.holes.push(circlePath(MX, MY, 0.062));
    add('motorEars', plateZ(ear, 0.1, 0.112, 0.003, 20), matDark);
    const posts: THREE.BufferGeometry[] = [];
    const spots: [number, number, number, number][] = [];
    for (const s of [-1, 1]) {
      posts.push(lathZ(rodProfile(0.036, TRAY_Z, 0.1), MX + s * ex, MY + s * ey, 24));
      spots.push([MX + s * ex, MY + s * ey, 0.112, 0.026]);
    }
    add('motorPosts', merge(posts), matTray);
    add('motorScrews', screwHeads(spots).head, matMotor);
    add('axleMotor', lathZ(rodProfile(0.027, 0.118, 0.208, 0, 0.004), ...c, 24), matDark);
  }
  /** 이 윤곽을 압출한 기어 한 개(가운데 z 0) */
  const toothRing = (teeth: number, hole: number, w: number): THREE.BufferGeometry => {
    const rp = (teeth * K.MOD) / 2;
    const ra = rp + K.MOD;
    const ch = 0.006;
    return loft(involuteOutline(teeth, ra, rp - 1.25 * K.MOD), [circlePts(hole, 56)], [
      { z: -w / 2, s: (ra - ch) / ra, hs: (hole + ch) / hole },
      { z: -w / 2 + ch, s: 1, hs: 1 },
      { z: w / 2 - ch, s: 1, hs: 1 },
      { z: w / 2, s: (ra - ch) / ra, hs: (hole + ch) / hole }
    ]);
  };
  const GW = GEAR1 - GEAR0;
  const GEAR_Z = (GEAR0 + GEAR1) / 2;
  const gearMM = (o: THREE.Object3D, teeth: number): void => {
    const rp = (teeth * K.MOD) / 2;
    setMM(o, { kind: 'gear', fn: 'spurGear', teeth, module: K.MOD, internal: false, rp, ra: rp + K.MOD, rf: rp - 1.25 * K.MOD, width: GW, axis: 'z' });
  };
  const pinion = named(new THREE.Group(), 'pinion');
  add('pinionTeeth', toothRing(K.Z1, 0.028, GW), matPinion, pinion);
  pinion.position.set(MX, MY, GEAR_Z);
  gearMM(pinion, K.Z1);
  const gearOut = named(new THREE.Group(), 'gearOut');
  {
    // 이 테 + 얇은 살(구멍 셋) + 가운데 통 + 핀 자리
    const web = new THREE.Shape();
    web.absarc(0, 0, 0.3, 0, Math.PI * 2, false);
    web.holes.push(circlePath(0, 0, 0.049));
    for (const q of [90, 180, 270]) web.holes.push(circlePath(0.185 * Math.cos((q * Math.PI) / 180), 0.185 * Math.sin((q * Math.PI) / 180), 0.062));
    add('gearOutBody', merge([
      toothRing(K.Z2, 0.292, GW),
      plateZ(web, -0.018, 0.016, 0, 40),
      lathZ(tubeProfile(0.049, 0.095, -0.04, GW / 2, 0.005)),
      lathZ([[0, 0], [0.062, 0], [0.062, GW / 2 - 0.004], [0.058, GW / 2], [0, GW / 2]], K.PIN_R, 0)
    ]), matBrass, gearOut);
    add('camPin', lathZ(rodProfile(K.PIN_D, GW / 2 - 0.002, 0.31 - GEAR_Z, 0, 0.008), K.PIN_R, 0, 32), matPin, gearOut);
  }
  gearOut.position.set(GX, GY, GEAR_Z);
  gearMM(gearOut, K.Z2);
  g.add(pinion, gearOut);
  add('axleGear', lathZ([[0, TRAY_Z], [0.085, TRAY_Z], [0.085, 0.112], [0.045, 0.116], [0.045, 0.201], [0.041, 0.206], [0, 0.206]], GX, GY), matDark);

  // ───────────── 빗장(움직임): 원점 = 홈 중심. 홈 판 + 굵은 쇠막대 + 리벳 ─────────────
  const boltG = named(new THREE.Group(), 'boltG');
  {
    const x0 = 0.59; // 쇠막대 왼 끝
    const s = new THREE.Shape();
    s.moveTo(-0.04, -0.1);
    s.lineTo(0.14, -0.1);
    s.lineTo(x0 + 0.13, -0.1);
    s.quadraticCurveTo(x0 + 0.15, -0.1, x0 + 0.15, -0.08);
    s.lineTo(x0 + 0.15, 0.08);
    s.quadraticCurveTo(x0 + 0.15, 0.1, x0 + 0.13, 0.1);
    s.lineTo(0.17, 0.1);
    s.quadraticCurveTo(0.09, 0.1, 0.09, 0.18);
    s.lineTo(0.09, 0.225);
    s.absarc(0.035, 0.225, 0.055, 0, Math.PI / 2, false);
    s.lineTo(-0.035, 0.28);
    s.absarc(-0.035, 0.225, 0.055, Math.PI / 2, Math.PI, false);
    s.lineTo(-0.09, -0.05);
    s.absarc(-0.04, -0.05, 0.05, Math.PI, Math.PI * 1.5, false);
    s.closePath();
    // 세로 홈: 폭 0.074(핀 0.07), 둥근 끝
    const slot = new THREE.Path();
    const w = K.PIN_D + 0.002;
    slot.moveTo(w, -0.01);
    slot.lineTo(w, 0.19);
    slot.absarc(0, 0.19, w, 0, Math.PI, false);
    slot.lineTo(-w, -0.01);
    slot.absarc(0, -0.01, w, Math.PI, Math.PI * 2, false);
    s.holes.push(slot);
    const plate = plateZ(s, YOKE0, YOKE1, 0.005, 16);
    plate.translate(0, GY, 0);
    add('bolt', plate, matBolt, boltG);
    // 쇠막대: 모서리를 둥글린 네모 막대, 끝은 살짝 깎임
    const sec = roundedRect(BOLT0, GY - 0.115, YOKE0, GY + 0.115, 0.022);
    add('tipBlock', plateX(sec, x0, K.BOLT_L, 0.014), matBolt, boltG);
    const rv: THREE.BufferGeometry[] = [];
    for (const y of [-0.05, 0.05]) rv.push(lathZ([[0, YOKE1], [0.028, YOKE1], [0.025, YOKE1 + 0.01], [0.014, YOKE1 + 0.017], [0, YOKE1 + 0.019]], x0 + 0.075, GY + y, 28));
    add('boltRivets', merge(rv), matDark, boltG);
  }
  g.add(boltG);
  // 빗장 길(고정): 쇠막대를 받치는 ㄷ 자 홈쇠
  {
    const y0 = GY - 0.15;
    const y1 = GY + 0.15;
    const ch = shapeFrom([[TRAY_Z, y0], [0.15, y0], [0.15, GY - 0.12], [0.02, GY - 0.12], [0.02, GY + 0.12], [0.15, GY + 0.12], [0.15, y1], [TRAY_Z, y1]]);
    add('boltGuide', plateX(ch, 0.14, 0.61, 0.003), matDark);
  }

  // ───────────── 문틀의 걸쇠 상자(고정): 바닥 판 + 둘레 벽(왼쪽 구멍) + 앞판 ─────────────
  {
    const base = roundedRect(SX0, SY0 - 0.13, SX1, SY1 + 0.13, 0.06);
    const h0 = 0.0;
    const h1 = 0.27;
    add('strikeBase', plateZ(base, DOOR_Z, -0.08, 0.006), matStrike);
    add('strikeBox', merge([
      plateZ(wallShape(SX0, SY0, SX1, SY1, 0.04, 0.045), -0.08, h0, 0),
      plateZ(gapWall(SX0, SY0, SX1, SY1, 0.04, 0.045, GY - 0.135, GY + 0.135, 'left'), h0, h1, 0),
      plateZ(wallShape(SX0, SY0, SX1, SY1, 0.04, 0.045), h1, 0.33, 0)
    ]), matStrike);
    add('strikeDark', plateZ(roundedRect(SX0 + 0.045, SY0 + 0.045, SX1 - 0.045, SY1 - 0.045, 0.01), -0.08, -0.074, 0), matDark);
    const sc = screwHeads([[(SX0 + SX1) / 2, SY0 - 0.066, -0.08, 0.04], [(SX0 + SX1) / 2, SY1 + 0.066, -0.08, 0.04]]);
    add('strikeScrews', sc.head, matMotor);
    add('strikeScrewSlots', sc.slot, matSlot);
  }
  // 앞판을 잘라 낸 자리(살구색) — 빗장이 들어가는 것이 모든 단계에서 보인다
  add('strikeCut', plateZ(wallShape(SX0, SY0, SX1, SY1, 0.04, 0.045), 0.33, 0.336, 0), paint(0xf2c79b, { roughness: 0.7, metalness: 0 }));

  // ───────────── 덮개(겉모습 단계에만): 둘레 + 앞판 + 건전지 뚜껑 + 돌림 손잡이 ─────────────
  const cover = named(new THREE.Group(), 'cover');
  g.add(cover);
  const BTN: V2 = K.BTN;
  {
    const front = shapeFrom(rectPts(CX0, CY0, CX1, CY1, 0.16));
    front.holes.push(circlePath(BTN[0], BTN[1], 0.148), circlePath(GX, GY, 0.06)); // 단추와 손잡이 축이 지나는 구멍
    add('coverShell', merge([
      plateZ(gapWall(CX0, CY0, CX1, CY1, 0.16, 0.045, gy0, gy1, 'right'), TRAY_TOP + 0.004, 0.285, 0),
      plateZ(wallShape(CX0, CY0, CX1, CY1, 0.16, 0.045), 0.285, COVER_IN, 0),
      plateZ(front, COVER_IN, COVER_Z, 0.034, 24)
    ]), matCover, cover);
    // 건전지 뚜껑: 가는 홈으로 둘린 판과 손가락 홈
    const lid = roundedRect(CX0 + 0.07, 1.97, -0.86, CY1 - 0.08, 0.08);
    add('batteryLidGap', plateZ(roundedRect(CX0 + 0.058, 1.958, -0.848, CY1 - 0.068, 0.09), COVER_Z - 0.004, COVER_Z + 0.002, 0, 14), matSlot, cover);
    add('batteryLid', plateZ(lid, COVER_Z - 0.002, COVER_Z + 0.02, 0.008, 14), matCase, cover);
    const grips: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) grips.push(plateZ(roundedRect(-1.33 + 0.02 * i, 2.03 + 0.045 * i, -1.06 - 0.02 * i, 2.048 + 0.045 * i, 0.008), COVER_Z + 0.018, COVER_Z + 0.032, 0.005, 8));
    add('lidGrips', merge(grips), matCover, cover);
    add('lockIcons', merge([lockIcon(GX - 0.42, GY, true), lockIcon(GX + 0.4, GY, false)]), paint(0xf2f4f6, { roughness: 0.5, metalness: 0 }), cover);
    // 손잡이 둘레 고리와 단추 둘레 고리
    add('coverRings', merge([
      lathZ([[0.25, COVER_Z - 0.002], [0.31, COVER_Z - 0.002], [0.31, COVER_Z + 0.01], [0.295, COVER_Z + 0.024], [0.265, COVER_Z + 0.024], [0.25, COVER_Z + 0.01], [0.25, COVER_Z - 0.002]], GX, GY, 64),
      lathZ([[0.182, COVER_Z - 0.002], [0.215, COVER_Z - 0.002], [0.215, COVER_Z + 0.012], [0.205, COVER_Z + 0.022], [0.192, COVER_Z + 0.022], [0.182, COVER_Z + 0.012], [0.182, COVER_Z - 0.002]], ...BTN, 64)
    ]), matChrome, cover);
  }
  // 단추(파랑, 모든 단계에서 보인다): 누르면 0.065 들어가고, 뒤의 막대가 회로판의 스위치 속으로 들어간다. 용수철이 되민다
  const BTN_TOP = COVER_Z + 0.095;
  const BTN_BACK = COVER_Z - 0.05;
  const button = named(new THREE.Group(), 'button');
  add('buttonCap', lathZ([[0, BTN_BACK], [0.134, BTN_BACK], [0.14, BTN_BACK + 0.006], [0.14, BTN_TOP - 0.022], [0.134, BTN_TOP - 0.008], [0.12, BTN_TOP], [0, BTN_TOP]], ...BTN, 64), plastic(0x2f7fd8, { roughness: 0.35 }), button);
  add('buttonStem', lathZ(rodProfile(0.044, 0.062, BTN_BACK + 0.004, 0.006, 0), ...BTN, 32), matCase, button);
  {
    const icon = lockIcon(0, 0, false, 0);
    icon.scale(1.45, 1.45, 1);
    icon.translate(BTN[0], BTN[1] - 0.01, BTN_TOP);
    add('buttonIcon', icon, paint(0xf2f4f6, { roughness: 0.5, metalness: 0 }), button);
  }
  g.add(button);
  const btnSpring = coilSpring('buttonSpring', 6, 0.075, 0.009, 0xc7ccd2);
  btnSpring.group.rotation.y = -Math.PI / 2; // 로컬 +x → 세계 +z
  btnSpring.group.position.set(BTN[0], BTN[1], 0.11);
  g.add(btnSpring.group);
  // 단추 둘레의 불빛 고리: 모터가 도는 동안 초록
  const ledGeo = lathZ([[0.15, COVER_Z - 0.002], [0.181, COVER_Z - 0.002], [0.181, COVER_Z + 0.01], [0.15, COVER_Z + 0.01], [0.15, COVER_Z - 0.002]], ...BTN, 64);
  const ledOff = add('ledOff', ledGeo, matSlot, cover);
  const ledOn = add('ledOn', ledGeo, glow(0x36c27a, 1.1), cover);
  // 돌림 손잡이: 뒤쪽 팔이 캠 핀에 걸려 큰 기어와 함께 돈다(축은 큰 기어 축의 연장선). 주황 줄 = 가리키는 쪽
  const knob = named(new THREE.Group(), 'knob');
  {
    const grip = new THREE.Shape();
    grip.absarc(0.17, 0, 0.034, -Math.PI / 2, Math.PI / 2, false);
    grip.bezierCurveTo(0.08, 0.075, -0.08, 0.075, -0.17, 0.05);
    grip.absarc(-0.17, 0, 0.05, Math.PI / 2, Math.PI * 1.5, false);
    grip.bezierCurveTo(-0.08, -0.075, 0.08, -0.075, 0.17, -0.034);
    const arm = stadiumShape(0, 0, K.PIN_R, 0, 0.062);
    arm.holes.push(circlePath(K.PIN_R, 0, 0.038));
    add('knobBody', merge([
      lathZ([[0, 0.34], [0.05, 0.34], [0.05, COVER_Z - 0.002], [0.24, COVER_Z - 0.002], [0.24, COVER_Z + 0.03], [0.222, COVER_Z + 0.05], [0, COVER_Z + 0.055]], 0, 0, 56),
      plateZ(grip, COVER_Z + 0.04, COVER_Z + 0.2, 0.016, 16),
      plateZ(arm, 0.29, 0.345, 0.003, 20)
    ]), matChrome, knob);
    add('knobMark', plateZ(roundedRect(0.075, -0.011, 0.18, 0.011, 0.01), COVER_Z + 0.198, COVER_Z + 0.206, 0.002, 6), paint(0xf08c1e), knob);
    knob.position.set(GX, GY, 0);
    cover.add(knob);
  }

  // ───────────── 힘 화살표 ─────────────
  // 모터 회전 방향(잠글 때 반시계, 열 때 시계) — 두 개를 두고 하나만 보인다
  const rotCcw = named(rotArrow(0.245, true), 'rotCcw');
  const rotCw = named(rotArrow(0.245, false), 'rotCw');
  for (const r of [rotCcw, rotCw]) {
    r.position.set(MX, MY, 0.24);
    g.add(r);
  }
  const boltArrow = makeArrow('boltArrow', 0x2f7fd8); // 빗장 밀리는 힘(잠글 때 +x, 열 때 −x)
  g.add(boltArrow);
  const pressArrow = makeArrow('pressArrow', 0x7a4fd0, 0.03); // 손가락이 단추를 누르는 힘(보라)
  pressArrow.rotation.x = -Math.PI / 2; // +y → −z
  const PRESS_LEN = 0.85;
  setArrow(pressArrow, PRESS_LEN, 0.2);
  g.add(pressArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const t_door0 = addTip('t_door0', g, -0.35, 0.62, DOOR_Z);
  const t_frame0 = addTip('t_frame0', g, 1.35, 2.75, DOOR_Z);
  const tBolt0 = addTip('t_bolt0', boltG, K.BOLT_L - 0.04, GY + 0.05, YOKE0);
  const tBody0 = addTip('t_body0', cover, -0.3, 2.62, COVER_Z);
  const tKnob0 = addTip('t_knob0', cover, GX + 0.1, GY - 0.2, COVER_Z + 0.05);
  const tBtn0 = addTip('t_btn0', button, BTN[0] - 0.03, BTN[1] - 0.115, BTN_TOP);
  const tPress = addTip('t_press', g, BTN[0], BTN[1], BTN_TOP + PRESS_LEN * 0.8);
  const tSwitch1 = addTip('t_switch1', g, BTN[0] - 0.075, BTN[1] + 0.09, 0.11);
  const t_motor1 = addTip('t_motor1', g, MX - 0.125, MY - 0.12, 0.1);
  const t_pinion1 = addTip('t_pinion1', g, MX + 0.03, MY - 0.08, GEAR1);
  const tGear1 = addTip('t_gear1', g, GX + 0.2, GY - 0.27, GEAR1);
  const tBolt1 = addTip('t_bolt1', boltG, 0.45, GY + 0.05, YOKE1);
  const t_strike1 = addTip('t_strike1', g, 1.11, GY - 0.17, -0.074);
  const tBatt1 = addTip('t_batt1', g, -1.24, 2.45, TRAY_Z + 0.19);
  const tCam2 = addTip('t_cam2', gearOut, K.PIN_R, 0, 0.31 - GEAR_Z);
  const tMotorArrow2 = addTip('t_motorArrow2', g, MX + 0.245 * Math.cos(-1.1), MY + 0.245 * Math.sin(-1.1), 0.25);
  const tForce2 = addTip('t_force2', g, GX, GY + 0.2, 0.3);
  const tBoltSlot2 = addTip('t_boltSlot2', boltG, -0.06, GY + 0.2, YOKE1);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 화살표와 함께 보이는 이름표 */
    arrow?: boolean;
    /** 손의 힘 화살표와 함께 보이는 이름표 */
    press?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '문 안쪽 면', target: t_door0, k: 0.72, x: -0.75, y: 0.62, z: 0.2 },
    { st: 0, text: '문틀', target: t_frame0, k: 0.72, x: 1.35, y: 3.0, z: 0.2 },
    { st: 0, text: '빗장', target: tBolt0, k: 0.72, x: 0.78, y: 1.42, z: 0.45 },
    { st: 0, text: '도어락 본체', target: tBody0, k: 0.72, x: -0.3, y: 2.98, z: 0.35 },
    { st: 0, text: '돌림 손잡이', target: tKnob0, k: 0.72, x: 0.0, y: 1.5, z: 0.6 },
    { st: 0, text: '단추', target: tBtn0, k: 0.85, x: -1.35, y: 1.2, z: 0.6 },
    { st: 0, text: '누르는 힘', target: tPress, k: 0.72, x: -1.0, y: 1.99, z: 1.2, press: true },
    { st: 1, text: '누르는 힘', target: tPress, k: 0.62, x: -1.5, y: 1.03, z: 0.6, press: true },
    { st: 1, text: '건전지', target: tBatt1, k: 0.62, x: -1.3, y: 2.9, z: 0.3 },
    { st: 1, text: '단추', target: tBtn0, k: 0.7, x: -1.5, y: 1.3, z: 0.45 },
    { st: 1, text: '스위치', target: tSwitch1, k: 0.62, x: -1.78, y: 1.93, z: 0.2 },
    { st: 1, text: '모터', target: t_motor1, k: 0.62, x: -1.08, y: 1.29, z: 0.35 },
    { st: 1, text: '작은 기어', target: t_pinion1, k: 0.62, x: -0.63, y: 1.29, z: 0.35 },
    { st: 1, text: '큰 기어(캠)', target: tGear1, k: 0.62, x: 0.0, y: 1.29, z: 0.35 },
    { st: 1, text: '빗장(홈 판)', target: tBolt1, k: 0.62, x: 0.1, y: 2.9, z: 0.35 },
    { st: 1, text: '걸쇠 홈', target: t_strike1, k: 0.62, x: 1.05, y: 1.5, z: 0.35 },
    { st: 2, text: '모터 회전 힘', target: tMotorArrow2, k: 0.44, x: -0.45, y: 1.38, z: 0.4, arrow: true },
    { st: 2, text: '빗장 밀리는 힘', target: tForce2, k: 0.44, x: 0.44, y: 2.62, z: 0.4, arrow: true },
    { st: 2, text: '캠 핀', target: tCam2, k: 0.44, x: -0.1, y: 2.62, z: 0.4 },
    { st: 2, text: '빗장 홈', target: tBoltSlot2, k: 0.44, x: -0.6, y: 2.62, z: 0.4 }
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
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let lock = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let prevU = -1;
  let lockDir = 1; // 1 잠금(+x·핀기어 반시계), −1 열림
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = lock / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curU = u;
    // 방향: 자동은 시각으로(건너뛰어도 같은 그림), 조작 중에는 마지막 변화로
    if (!manual && blend === null) lockDir = K.mod(tm, K.T) < K.T / 2 ? 1 : -1;
    else if (prevU >= 0 && Math.abs(u - prevU) > 1e-9) lockDir = u > prevU ? 1 : -1;
    prevU = u;
    const pose = K.poseOf(u);

    gearOut.rotation.z = pose.gearTh * (Math.PI / 180);
    pinion.rotation.z = pose.pinionTh * (Math.PI / 180);
    knob.rotation.z = gearOut.rotation.z; // 손잡이 뒤쪽 팔이 캠 핀에 걸려 함께 돈다
    boltG.position.x = pose.boltX;
    tBolt0.position.x = Math.min(pose.tip, K.STRIKE_X - 0.01) - 0.03 - pose.boltX; // 본체와 걸쇠 상자 사이에 보이는 면

    const moving = u > 0.02 && u < 0.98;
    rotCcw.visible = moving && stage > 0 && lockDir > 0;
    rotCw.visible = moving && stage > 0 && lockDir < 0;
    ledOn.visible = moving;
    ledOff.visible = !moving;
    // 단추: 자동은 시간표대로, 막대로 옮길 때는 빗장이 움직이는 사이에 눌려 있다 — 누르지 않았는데 움직이는 일이 없다
    const press = manual || blend !== null ? K.pressOf(u) : K.pressAt(tm);
    const dz = -K.BTN_TRAVEL * press;
    button.position.z = dz;
    btnSpring.set(BTN_BACK + dz - 0.11);
    pressArrow.visible = stage < 2 && press > 0.02;
    pressArrow.position.set(BTN[0], BTN[1], BTN_TOP + 0.012 + PRESS_LEN + dz);
    elec.visible = moving && stage > 0;
    if (elec.visible) setElec(u, lockDir);
    cover.visible = stage === 0;
    boltArrow.visible = moving && stage > 0;
    if (boltArrow.visible) {
      const len = 0.3;
      setArrow(boltArrow, len);
      boltArrow.rotation.z = lockDir > 0 ? -Math.PI / 2 : Math.PI / 2;
      // 핀이 홈의 옆면을 미는 자리에서 시작한다(잠글 때 오른쪽 면, 열 때 왼쪽 면)
      boltArrow.position.set(pose.boltX + 0.05 * lockDir, pose.pinY, 0.29);
      tForce2.position.set(pose.boltX + 0.2 * lockDir, pose.pinY + 0.013, 0.3);
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === true) vis = moving;
      if (vis && d.press === true) vis = pressArrow.visible;
      if (vis && d.target === tBolt0) vis = pose.tip > 0.72; // 겉모습에서 빗장이 본체 속에 있으면 가리킬 면이 없다
      wraps[i]!.visible = vis;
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
    out.push({ label: '단추', value: button.position.z < -K.BTN_TRAVEL / 2 ? '눌림' : '떼어짐' });
    out.push({ label: '잠그기', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '큰 기어 각', value: `${(180 - pose.th).toFixed(0)}°/180°` });
    out.push({ label: '빗장 나간 거리', value: (pose.tip - K.TIP0).toFixed(3) });
    out.push({ label: '잇수비', value: '3:1(감속)' });
    out.push({ label: '끝단-걸쇠 홈', value: pose.tip > K.STRIKE_X ? `들어감 ${(pose.tip - K.STRIKE_X).toFixed(2)}` : '안 들어감' });
    const principle = [
      '단추를 누르면 모터가 돌고, 기어가 빗장을 밀어 문틀로 내보내요.',
      '단추 뒤의 막대가 스위치를 누르면 전기가 모터로 가요. 작은 기어가 세 바퀴 돌 때 큰 기어는 한 바퀴 돌아서, 느려진 만큼 돌리는 힘(토크)이 커져요.',
      '큰 기어 면의 핀이 빗장 홈 안을 위아래로 지나면서 빗장을 좌우로 밀어요(스카치 요크).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '기구는 덮개 속에 있어요. 「기어와 핀」부터는 덮개를 뺐어요. 걸쇠 상자는 빗장이 들어가는 것이 보이게 앞판을 잘라 냈어요(자른 자리는 살구색).' });
    out.push({ label: '메모', value: '기어의 이와 단추가 들어가는 깊이는 크게, 모터는 느리게 그렸어요.' });
    out.push({ label: '메모', value: '막대로 옮길 때는 빗장이 움직이는 동안 단추를 계속 누르고 있는 것으로 그렸어요. 실제는 한 번 눌렀다 떼면 끝까지 움직여요.' });
    out.push({ label: '메모', value: '돌림 손잡이는 큰 기어와 이어져 함께 돌아요. 건전지가 다 닳으면 손으로 돌려 열 수 있어요.' });
    out.push({ label: '메모', value: '노란 알갱이는 전기의 흐름이에요. 잠글 때와 열 때 모터로 가는 방향이 반대라서 모터도 반대로 돌아요.' });
    out.push({ label: '메모', value: '실제는 기어 둘 이상이 쓰이기도 하고, 빗장 대신 후크(걸쇠)가 달린 제품도 있어요.' });
    out.push({ label: '메모', value: '다 잠기면 캠 핀이 기어 중심과 나란한 자리에 와요. 그래서 빗장 끝을 눌러도 기어가 돌지 않아요.' });
    out.push({ label: '메모', value: '문과 문틀은 도어락 둘레만 잘라 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [1.7, 2.75, 3.85] as [number, number, number], target: [-0.2, 1.85, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '파란 단추를 누르면 빗장이 문틀 쪽으로 나가 문이 잠겨요. 한 번 더 누르면 빗장이 들어와 열려요.', view: VIEW0 },
      { id: 'gear', label: '기어와 핀', hint: '단추가 스위치를 누르면 모터가 돌아요. 작은 기어가 큰 기어를 천천히 돌리고, 빨간 핀이 빗장을 밀어요.', view: { pos: [0.9, 2.8, 3.55], target: [-0.22, 2.03, 0.05] } },
      { id: 'yoke', label: '요크와 걸쇠', hint: '빨간 핀이 세로 홈 안을 오르내리며 빗장을 옆으로 밀어요. 다 잠기면 빗장 끝이 걸쇠 홈 속에 있어요.', view: { pos: [0.75, 2.5, 2.55], target: [0.2, 2.06, 0.1] } }
    ],
    setStage,
    controls: [{ id: 'lock', label: '잠그기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { lock: 0 } },
      { label: '반', values: { lock: 50 } },
      { label: '잠금', values: { lock: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lock') return;
      manual = true;
      blend = null;
      lock = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: lock / 100, t0: tm };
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
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
