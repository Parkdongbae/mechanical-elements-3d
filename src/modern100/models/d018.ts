// 018 쇼핑 카트의 바퀴 — 비껴 달린 바퀴가 바닥의 옆 방향 마찰을 받아 저절로 진행 방향 뒤로 돌아 선다.
// 설계표 docs/modern100-sheets/018.md · 식은 kit/k018.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초, 조작 없음).
// 평면 좌표 X = x, Y = −z. swivel.rotation.y = α, 바퀴는 rotation.z = +w/R(주황 끌린 바퀴는 −(P.X + L/2)/R).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, extrude, merge, mesh, stadiumShape, tint } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k018';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const YF = 0.20; // 바닥 타일 윗면
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const PURPLE = 0x7a4fd0;
const RED = 0xe03a2e;
const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 두 점 사이의 빈 원기둥(끝은 다른 부품에 닿거나 겹쳐 숨는다) */
function strut(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): THREE.BufferGeometry {
  const d = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 8, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

/** +x 방향 화살표. 길이를 매 프레임 바꾼다(0.09 보다 짧으면 숨긴다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): { grp: THREE.Group; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0); // 몸통 x 0~1 — scale.x 로 길이를 정한다
  const hg = new THREE.ConeGeometry(0.05, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.045, 0, 0); // 머리 x 0~0.09
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(hg, m), `${name}Head`);
  grp.add(shaft, head);
  const set = (len: number): void => {
    grp.visible = len > 0.09;
    if (len <= 0.09) return;
    shaft.scale.x = Math.max(0.001, len - 0.09);
    head.position.x = len - 0.09;
  };
  set(0);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, set };
}

/** 바닥에 깔린 띠(평면 점열을 폭 w 로 잇는 닫힌 고리) */
function ribbon(pts: readonly (readonly [number, number])[], w: number, y: number): THREE.BufferGeometry {
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const half = w / 2;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n]!;
    const b = pts[(i + 1) % n]!;
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const nx = -dz * half;
    const nz = dx * half;
    pos.push(pts[i]![0] + nx, y, pts[i]![1] + nz, pts[i]![0] - nx, y, pts[i]![1] - nz);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(2 * i, 2 * i + 1, 2 * j + 1, 2 * i, 2 * j + 1, 2 * j);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

interface CasterGeo {
  fork: THREE.BufferGeometry;
  tire: THREE.BufferGeometry;
  hub: THREE.BufferGeometry;
  dots: THREE.BufferGeometry;
  top: THREE.BufferGeometry;
  plate: THREE.BufferGeometry | null;
  pin: THREE.BufferGeometry | null;
}

/** 바퀴 묶음 지오메트리 한 벌(같은 크기면 여러 개가 나눠 쓴다). 숫자는 R 의 배수 */
function casterGeo(e: number, R: number, withPlate: boolean): CasterGeo {
  const c = Math.min(0.004, 0.03 * R); // 압출 모따기
  const side = (z: number): THREE.BufferGeometry => {
    const g = extrude(stadiumShape(e, R, 0.15 * R, 2.28 * R, 0.18 * R), 0.12 * R, c, 12);
    g.translate(0, 0, z);
    return g;
  };
  const tireParts: THREE.BufferGeometry[] = [];
  const dotParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const a0 = k * 72 * DEG; // 어두운 조각 64° + 흰 조각 8° 를 5번
    tireParts.push(
      tint(extrude(annularSector(0.66 * R, R, a0, a0 + 64 * DEG), 0.5 * R, c, 10), 0x2b3138),
      tint(extrude(annularSector(0.66 * R, R, a0 + 64 * DEG, a0 + 72 * DEG), 0.5 * R, c, 6), 0xffffff)
    );
    const a = (k * 72 + 68) * DEG; // 흰 조각의 가운데 각
    for (const sg of [1, -1]) {
      dotParts.push(
        sg > 0
          ? cylGeo('z', 0.09 * R, 0.22 * R, 0.22 * R + 0.006, 0.42 * R * Math.cos(a), 0.42 * R * Math.sin(a), 8)
          : cylGeo('z', 0.09 * R, -(0.22 * R + 0.006), -0.22 * R, 0.42 * R * Math.cos(a), 0.42 * R * Math.sin(a), 8)
      );
    }
  }
  return {
    fork: merge([
      side(0.39 * R),
      side(-0.39 * R),
      boxGeo(-0.42 * R, e > 0 ? 0.55 * R : 0.42 * R, 2.1 * R, 2.46 * R, -0.45 * R, 0.45 * R), // 윗판
      cylGeo('y', 0.42 * R, 2.46 * R, 2.6 * R, 0, 0, 24), // 아래 회전판
      cylGeo('z', 0.14 * R, 0.45 * R, 0.52 * R, e, R, 12), // 바퀴 축 머리
      cylGeo('z', 0.14 * R, -0.52 * R, -0.45 * R, e, R, 12)
    ]),
    tire: merge(tireParts),
    hub: merge([cylGeo('z', 0.66 * R, -0.22 * R, 0.22 * R, 0, 0, 28), cylGeo('z', 0.16 * R, -0.33 * R, 0.33 * R, 0, 0, 16)]),
    dots: merge(dotParts),
    top: cylGeo('y', 0.48 * R, 2.6 * R, 2.78 * R, 0, 0, 28),
    plate: withPlate ? boxGeo(-0.26, 0.26, 2.78 * R, 2.96 * R, -0.26, 0.26) : null,
    pin: withPlate ? cylGeo('y', 0.14 * R, 2.96 * R, 3.32 * R, 0, 0, 16) : null
  };
}

interface Caster {
  group: THREE.Group;
  swivel: THREE.Group;
  wheel: THREE.Group;
}

function makeCaster(geo: CasterGeo, e: number, R: number, color: number, base: string): Caster {
  const group = named(new THREE.Group(), `${base}Bundle`);
  const swivel = named(new THREE.Group(), `${base}Swivel`);
  const wheel = named(new THREE.Group(), `${base}Wheel`);
  const tireMat = plastic(0xffffff, { grain: false, roughness: 0.55 });
  tireMat.vertexColors = true;
  wheel.add(
    named(mesh(geo.tire, tireMat), `${base}Tire`),
    named(mesh(geo.hub, paint(0xd5dde2, { grain: false })), `${base}Hub`),
    named(mesh(geo.dots, paint(BLUE, { grain: false })), `${base}Dots`)
  );
  wheel.position.set(e, R, 0);
  swivel.add(named(mesh(geo.fork, paint(color, { grain: false })), `${base}Fork`), wheel);
  group.add(swivel, named(mesh(geo.top, paint(0x8f9ba6, { grain: false })), `${base}Top`));
  if (geo.plate !== null) group.add(named(mesh(geo.plate, paint(0xb9c6cf, { grain: false })), `${base}Plate`));
  if (geo.pin !== null) group.add(named(mesh(geo.pin, paint(0xf2b619, { grain: false })), `${base}Pin`));
  return { group, swivel, wheel };
}

export default function buildD018(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.0));

  // ───────────── 크기(설계표의 검산값) ─────────────
  const CFG0 = K.makeCfg(0.07, 0.09, 0.8887232405540264);
  const CFG1 = K.makeCfg(0.3, 0.36, 1.4847512178669224);
  const CFG2 = K.makeCfg(0.24, 0.3, 1.1021623781869154);

  // ───────────── 바닥 타일(세 단계 공통, 한 메시) ─────────────
  const tilesG = named(new THREE.Group(), 'tiles');
  {
    const matTiles = plastic(0xffffff, { grain: false, roughness: 0.9 });
    matTiles.vertexColors = true;
    const cells: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 9; j++) {
        cells.push(
          tint(boxGeo(-2 + 0.4 * i, -2 + 0.4 * (i + 1), YF - 0.02, YF, -1.8 + 0.4 * j, -1.8 + 0.4 * (j + 1)), (i + j) % 2 === 0 ? 0xc7d3db : 0xaebfca)
        );
      }
    }
    tilesG.add(named(mesh(merge(cells), matTiles), 'floorTiles'));
  }
  g.add(tilesG);
  // 직접 밀 때 카트가 바닥 안쪽에 머물면 바닥 무늬가 흐른다: 같은 체크무늬(0.4 칸, 두 색)를 입힌 한 장의 판. 자동 움직임에서는 숨긴다
  const floorTex = ((): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const cx = cv.getContext('2d')!;
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        cx.fillStyle = (i + j) % 2 === 0 ? '#c7d3db' : '#aebfca';
        cx.fillRect(i * 64, j * 64, 64, 64);
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 4.5);
    t.offset.set(0, 0.5);
    t.anisotropy = 4;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const floorGeo = new THREE.PlaneGeometry(4.0, 3.6);
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, YF, 0);
  const floorMat = plastic(0xffffff, { grain: false, roughness: 0.9 });
  floorMat.map = floorTex;
  floorMat.needsUpdate = true;
  const floorScroll = named(mesh(floorGeo, floorMat), 'floorScroll');
  floorScroll.castShadow = false;
  floorScroll.visible = false;
  g.add(floorScroll);

  // ───────────── 단계 그룹 ─────────────
  const lookG = named(new THREE.Group(), 'look');
  const turnG = named(new THREE.Group(), 'turn');
  const pairG = named(new THREE.Group(), 'pair');
  g.add(lookG, turnG, pairG);

  // ═════════════ 0단계: 겉모습(카트) ═════════════
  const cart = named(new THREE.Group(), 'cart');
  lookG.add(cart);
  const geo0 = casterGeo(CFG0.e, CFG0.R, false);
  const casters0: Caster[] = [];
  for (const [sx, sz, base] of [
    [1, 1, 'casterFR'],
    [1, -1, 'casterFL'],
    [-1, 1, 'casterBR'],
    [-1, -1, 'casterBL']
  ] as const) {
    const c = makeCaster(geo0, CFG0.e, CFG0.R, BLUE, base);
    c.group.position.set(sx * 0.52, YF, sz * 0.3);
    cart.add(c.group);
    casters0.push(c);
  }
  cart.add(named(mesh(boxGeo(-0.7, 0.7, 0.4502, 0.5, -0.4, 0.4), paint(0x8f9ba6, { grain: false })), 'cartBase'));
  {
    const parts: THREE.BufferGeometry[] = [boxGeo(-0.6, 0.6, 0.93, 0.95, -0.36, 0.36)]; // 밑판
    for (const sz of [1, -1]) {
      parts.push(strut(-0.68, 1.5, sz * 0.42, 0.78, 1.5, sz * 0.42, 0.018)); // 윗테 긴 변
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        parts.push(strut(-0.6 + 1.2 * t, 0.95, sz * 0.36, -0.68 + 1.46 * t, 1.5, sz * 0.42, 0.009)); // 살
      }
    }
    for (const xt of [-0.68, 0.78]) parts.push(strut(xt, 1.5, -0.42, xt, 1.5, 0.42, 0.018)); // 윗테 짧은 변
    for (const sx of [-1, 1]) {
      const xb = sx * 0.6;
      const xt = sx < 0 ? -0.68 : 0.78;
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        parts.push(strut(xb, 0.95, -0.36 + 0.72 * t, xt, 1.5, -0.42 + 0.84 * t, 0.009));
      }
    }
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) parts.push(strut(sx * 0.5, 0.5, sz * 0.32, sx * 0.5, 0.94, sz * 0.32, 0.022)); // 기둥
    }
    for (const sz of [1, -1]) parts.push(strut(-0.68, 1.5, sz * 0.42, -0.815, 1.57, sz * 0.42, 0.018)); // 손잡이 이음 막대
    cart.add(named(mesh(merge(parts), paint(0xd5dde2, { grain: false })), 'basket'));
  }
  cart.add(named(mesh(cylGeo('z', 0.028, -0.45, 0.45, -0.84, 1.58, 16), paint(0xd8362f, { grain: false })), 'handle'));
  cart.add(
    named(mesh(boxGeo(-0.4, -0.05, 0.95, 1.22, -0.22, 0.12), paint(0xf6c667, { grain: false })), 'boxYellow'),
    named(mesh(boxGeo(0.08, 0.36, 0.95, 1.15, -0.1, 0.22), paint(0x66b58a, { grain: false })), 'boxGreen')
  );
  const arrowPush0 = makeArrow('pushArrow0', PURPLE);
  lookG.add(arrowPush0.grp);

  // ═════════════ 1단계: 축 뒤로 돌기 ═════════════
  const pivotG = named(new THREE.Group(), 'pivot');
  turnG.add(pivotG);
  const caster1 = makeCaster(casterGeo(CFG1.e, CFG1.R, true), CFG1.e, CFG1.R, BLUE, 'caster');
  caster1.group.position.set(0, YF, 0);
  pivotG.add(caster1.group);

  /** 깊이 검사를 끄고 위에 얹는 표시(renderOrder 6, 그림자 없음) */
  const overlayMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, order: number): THREE.Mesh => {
    const m = mesh(geo, mat);
    m.name = name;
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = order;
    m.userData.noAO = true;
    return m;
  };
  {
    const barMat = paint(0xf2b619, { grain: false });
    barMat.depthTest = false;
    const bar = overlayMesh(boxGeo(0, CFG1.e, 0.004, 0.01, -0.0175, 0.0175), barMat, 'offsetBar', 6);
    markAnchor(bar);
    caster1.swivel.add(bar);
    const dotMat = (color: number): THREE.MeshStandardMaterial => {
      const m = glow(color, 0.8);
      m.depthTest = false;
      return m;
    };
    const axisDot = overlayMesh(cylGeo('y', 0.035, 0.004, 0.01, 0, 0, 16), dotMat(0xf2b619), 'axisDot', 6);
    const contactDot = overlayMesh(cylGeo('y', 0.03, 0.004, 0.01, CFG1.e, 0, 16), dotMat(0xd8362f), 'contactDot', 6);
    setMM(axisDot, { kind: 'flow' });
    setMM(contactDot, { kind: 'flow' });
    const dashes: THREE.BufferGeometry[] = [];
    const topY = 2.1 * CFG1.R;
    for (let y = 0; y < topY - 0.02; y += 0.08) dashes.push(cylGeo('y', 0.007, y, Math.min(y + 0.05, topY), 0, 0, 8));
    const lineMat = paint(0x44535e, { grain: false });
    lineMat.depthTest = false;
    const axisLine = overlayMesh(merge(dashes), lineMat, 'axisLine', 6);
    setMM(axisLine, { kind: 'flow' });
    caster1.swivel.add(axisDot, contactDot, axisLine);
    // 이름표 지시선을 붙일 자리: 바퀴 겉면과 같은 크기의 보이지 않는 원기둥. 바퀴는 도는데 이름표 선 끝이 따라 돌지 않게, 돌지 않는 갈래(swivel)에 단다
    const anchorMat = paint(0xffffff, { grain: false });
    anchorMat.visible = false;
    const tireAnchor = overlayMesh(cylGeo('z', CFG1.R, -0.25 * CFG1.R, 0.25 * CFG1.R, CFG1.e, CFG1.R, 24), anchorMat, 'tireAnchor', 0);
    caster1.swivel.add(tireAnchor);
    // 「바퀴 갈래」 선 끝: 갈래 윗덩어리의 한가운데(어느 쪽으로 돌아도 화면에서 파란 덩어리 위에 온다)
    const forkAnchor = overlayMesh(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute([0, 2.22 * CFG1.R, 0, 0.002, 2.22 * CFG1.R, 0, 0, 2.22 * CFG1.R + 0.002, 0], 3)
      ),
      anchorMat,
      'forkAnchor',
      0
    );
    caster1.swivel.add(forkAnchor);
  }
  // 지나는 길(바닥에 그려 둔 선, 만들 때 한 번)
  const pathMat = (color: number): THREE.MeshStandardMaterial => {
    const m = plastic(color, { grain: false, roughness: 0.85 });
    m.side = THREE.DoubleSide;
    return m;
  };
  const planeToWorld = (p: readonly [number, number]): [number, number] => [p[0], -p[1]];
  const pivotPath = overlayMesh(ribbon(K.cyclePath(CFG1, false).map(planeToWorld), 0.014, YF + 0.002), pathMat(0x5b6b76), 'pivotPath', 0);
  const contactPath = overlayMesh(ribbon(K.cyclePath(CFG1, true).map(planeToWorld), 0.02, YF + 0.003), pathMat(BLUE), 'contactPath', 0);
  setMM(pivotPath, { kind: 'flow' });
  setMM(contactPath, { kind: 'flow' });
  turnG.add(pivotPath, contactPath);

  const arrowPush1 = makeArrow('pushArrow1', PURPLE);
  turnG.add(arrowPush1.grp);
  const arrowFric1 = makeArrow('fricArrow1', RED);
  arrowFric1.grp.position.set(CFG1.e, 0.02, 0);
  arrowFric1.grp.rotation.y = Math.PI / 2; // swivel 로컬 −z 쪽
  caster1.swivel.add(arrowFric1.grp);

  // ═════════════ 2단계: 비교하기 ═════════════
  const frameG = named(new THREE.Group(), 'frame');
  pairG.add(frameG);
  const casterA = makeCaster(casterGeo(CFG2.e, CFG2.R, false), CFG2.e, CFG2.R, BLUE, 'casterA');
  const casterB = makeCaster(casterGeo(0, CFG2.R, false), 0, CFG2.R, ORANGE, 'casterB');
  casterA.group.position.set(-0.8, YF, 0);
  casterB.group.position.set(0.8, YF, 0);
  casterB.swivel.rotation.y = 0; // 주황 바퀴는 방향이 그대로
  frameG.add(casterA.group, casterB.group);
  frameG.add(named(mesh(boxGeo(-1.05, 1.05, YF + 0.834, YF + 0.888, -0.1, 0.1), paint(0xb9c6cf, { grain: false })), 'frameBar'));
  const rubMat = glow(RED, 0.9);
  rubMat.depthTest = false;
  const rubMark = overlayMesh(cylGeo('y', 0.09, YF + 0.003, YF + 0.009, 0.8, 0, 24), rubMat, 'rubMark', 6);
  setMM(rubMark, { kind: 'flow' });
  rubMark.visible = false;
  frameG.add(rubMark);
  const arrowPush2 = makeArrow('pushArrow2', PURPLE);
  pairG.add(arrowPush2.grp);
  const arrowFric2 = makeArrow('fricArrow2', RED);
  arrowFric2.grp.position.set(CFG2.e, 0.02, 0);
  arrowFric2.grp.rotation.y = Math.PI / 2;
  casterA.swivel.add(arrowFric2.grp);
  const arrowDrag = makeArrow('dragArrow', RED);
  arrowDrag.grp.position.set(0.8, YF + 0.02, 0);
  frameG.add(arrowDrag.grp);

  // ───────────── 이름표 ─────────────
  // 힘 이름표는 지시선이 없다: 대상을 부품이 하나도 없는 빈 그룹으로 정해 자동 고르기가 카트·바퀴로 선을 긋지 못하게 한다
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const mkLabel = (parent: THREE.Group, text: string, target: string | null, scale: number, still = false): THREE.Group => {
    const w = named(new THREE.Group(), `label_${text}`);
    const sp = tag(text, v3(0, 0, 0));
    if (still) sp.userData.leaderStill = true; // 제자리에서 도는 둥근 부품 — 선 끝을 처음 자리에 고정
    w.add(leaderTo(sp, target === null ? noLeader : target));
    w.scale.set(scale, scale, 1);
    w.userData.box = [(0.55 + 0.14 * text.length) * scale * 0.42, 0.34 * scale * 0.42]; // 이름표의 월드 크기(가로, 세로). 0.42 는 이름표 그림의 공통 배율
    parent.add(w);
    return w;
  };
  const S0 = 0.7;
  const S1 = 0.6;
  const S2 = 0.6;
  const lbCart = mkLabel(lookG, '쇼핑 카트', 'basket', S0);
  const lbWheel0 = mkLabel(lookG, '저절로 도는 바퀴', 'casterFRFork', S0);
  const lbPush0 = mkLabel(lookG, '미는 힘', null, S0);
  const lbPin = mkLabel(turnG, '세로 회전축', 'casterPin', S1);
  const lbFork1 = mkLabel(turnG, '바퀴 갈래', 'forkAnchor', S1);
  const lbTire = mkLabel(turnG, '바퀴', 'tireAnchor', S1);
  const lbOffset = mkLabel(turnG, '비껴난 거리', 'offsetBar', S1);
  const lbPush1 = mkLabel(turnG, '미는 힘', null, S1);
  const lbFric1 = mkLabel(turnG, '바닥의 마찰', null, S1);
  const lbA = mkLabel(pairG, '비껴난 바퀴', 'casterAFork', S2);
  const lbB = mkLabel(pairG, '비껴나지 않은 바퀴', 'casterBFork', S2);
  const lbPush2 = mkLabel(pairG, '미는 힘', null, S2);
  const lbFric2 = mkLabel(pairG, '돌리는 마찰', null, S2);
  const lbDrag2 = mkLabel(pairG, '끌릴 때의 마찰', null, S2);

  // 단계마다 카메라의 방향(yaw: 앞에서 오른쪽으로 벌어진 각, sinp: 내려다보는 각의 sin) — 화면에서 이름표 자리를 셈하는 데 쓴다
  // 카메라(단계 view 와 같은 값). follow 이면 보는 점이 P 를 따라가므로 P 의 자리(ox, oz)를 더해 셈한다
  type V3 = readonly [number, number, number];
  const ASP = 4 / 3; // 4:3 화면
  const TAN = Math.tan((20 * Math.PI) / 180); // 세로 화각 40°
  interface Cam {
    pos: V3;
    follow: boolean;
    fwd: V3;
    right: V3;
    up: V3;
    ox: number;
    oz: number;
  }
  const mkCam = (pos: V3, tgt: V3, follow: boolean): Cam => {
    const f = new THREE.Vector3(tgt[0] - pos[0], tgt[1] - pos[1], tgt[2] - pos[2]).normalize();
    const r = new THREE.Vector3().crossVectors(f, v3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    return { pos, follow, fwd: [f.x, f.y, f.z], right: [r.x, r.y, r.z], up: [u.x, u.y, u.z], ox: 0, oz: 0 };
  };
  const VIEW0 = { pos: [1.95, 2.15, 3.3], target: [-0.02, 0.8, 0.05] } as const;
  const VIEW1 = { pos: [0.36, 2.56, 2.24], target: [0.1, 0.8, 0.05] } as const;
  const VIEW2 = { pos: [-0.13, 3.03, 1.68], target: [-0.13, 0.45, -0.12] } as const;
  const CAM0 = mkCam(VIEW0.pos, VIEW0.target, false);
  const CAM1 = mkCam(VIEW1.pos, VIEW1.target, true);
  const CAM2 = mkCam(VIEW2.pos, VIEW2.target, true);
  interface Rect {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
  }
  /** 월드 → 화면(−1~1, 가로는 4:3 로 맞춤)과 깊이 */
  const scr = (cam: Cam, x: number, y: number, z: number): [number, number, number] => {
    const rx = x - cam.pos[0] - cam.ox;
    const ry = y - cam.pos[1];
    const rz = z - cam.pos[2] - cam.oz;
    const depth = rx * cam.fwd[0] + ry * cam.fwd[1] + rz * cam.fwd[2];
    return [
      (rx * cam.right[0] + ry * cam.right[1] + rz * cam.right[2]) / (depth * TAN * ASP),
      (rx * cam.up[0] + ry * cam.up[1] + rz * cam.up[2]) / (depth * TAN),
      depth
    ];
  };
  /** 이름표가 차지하는 화면 상자(조금 넓힌다) */
  const rectAt = (lb: THREE.Group, cam: Cam, c: V3): Rect => {
    const [bw, bh] = lb.userData.box as [number, number];
    const [sx, sy, d] = scr(cam, c[0], c[1], c[2]);
    const hx = (bw * 0.56) / (d * TAN * ASP) + 0.004;
    const hy = (bh * 0.6) / (d * TAN) + 0.004;
    return { x0: sx - hx, x1: sx + hx, y0: sy - hy, y1: sy + hy };
  };
  /** 검사 대상: pts = [화면 가로, 세로, 가로 반지름, 세로 반지름](가리면 안 되는 점), rects = 이미 놓인 이름표, view = 화면 안쪽 범위 */
  interface Obs {
    pts: [number, number, number, number][];
    rects: Rect[];
    view: Rect;
  }
  const newObs = (cam: Cam, px: number, pz: number): Obs => {
    cam.ox = cam.follow ? px : 0;
    cam.oz = cam.follow ? pz : 0;
    return { pts: [], rects: [], view: { x0: -0.97, x1: 0.97, y0: -0.95, y1: 0.95 } };
  };
  const addPt = (o: Obs, cam: Cam, x: number, y: number, z: number, r: number): void => {
    const [sx, sy, d] = scr(cam, x, y, z);
    o.pts.push([sx, sy, r / (d * TAN * ASP), r / (d * TAN)]);
  };
  /** 화면에 찍을 점들을 모은다(선분을 n 등분) */
  const addSeg = (o: Obs, cam: Cam, a: V3, b: V3, n: number, r: number): void => {
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      addPt(o, cam, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, r);
    }
  };
  /** 바퀴(원판) 둘레와 가운데 */
  const addDisc = (o: Obs, cam: Cam, cx: number, cy: number, cz: number, ux: number, uz: number, R: number): void => {
    addPt(o, cam, cx, cy, cz, 0.1);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      addPt(o, cam, cx + ux * 0.8 * R * Math.cos(a), cy + 0.8 * R * Math.sin(a), cz + uz * 0.8 * R * Math.cos(a), 0.05);
    }
  };
  /** 겹치는 개수(0 이면 놓을 만하다) */
  const hits = (r: Rect, o: Obs): number => {
    let n = 0;
    for (const p of o.pts) if (p[0] > r.x0 - p[2] && p[0] < r.x1 + p[2] && p[1] > r.y0 - p[3] && p[1] < r.y1 + p[3]) n++;
    for (const q of o.rects) if (r.x0 < q.x1 && q.x0 < r.x1 && r.y0 < q.y1 && q.y0 < r.y1) n += 4;
    if (r.x0 < o.view.x0 || r.x1 > o.view.x1 || r.y0 < o.view.y0 || r.y1 > o.view.y1) n += 6;
    return n;
  };
  /** 후보 자리 중 앞에서부터 겹침이 없는 첫 자리(없으면 겹침이 가장 적은 자리)에 놓고, 그 상자를 검사 대상에 올린다 */
  const choose = (lb: THREE.Group, cam: Cam, cands: readonly V3[], o: Obs): void => {
    let best = cands[0]!;
    let bn = Infinity;
    for (const c of cands) {
      const n = hits(rectAt(lb, cam, c), o);
      if (n < bn) {
        bn = n;
        best = c;
        if (n === 0) break;
      }
    }
    lb.position.set(best[0], best[1], best[2]);
    o.rects.push(rectAt(lb, cam, best));
  };
  /**
   * 화살표 끝(tx, ty, tz)에서 방향 (dx, dz)(수평 단위 벡터) 쪽으로 이름표가 놓일 자리.
   * 화면에서 이름표 상자의 가장자리가 끝에서 gap 만큼 떨어지게 가운데를 정한다.
   */
  const besidePos = (lb: THREE.Group, cam: Cam, tx: number, ty: number, tz: number, dx: number, dz: number, gap: number): V3 => {
    const [px, py, pd] = scr(cam, tx, ty, tz);
    const gx = gap / (pd * TAN * ASP);
    const gy = gap / (pd * TAN);
    let c: V3 = [tx + dx * 0.03, ty, tz + dz * 0.03];
    for (let tau = 0.03; tau < 1.6; tau += 0.015) {
      c = [tx + dx * tau, ty, tz + dz * tau];
      const r = rectAt(lb, cam, c);
      // 끝 점이 상자(와 gap)의 밖으로 나오면 그 자리
      if (px < r.x0 - gx || px > r.x1 + gx || py < r.y0 - gy || py > r.y1 + gy) return c;
    }
    return c;
  };
  /** 화살표 끝 바로 옆(화살표가 가는 쪽)이 첫째 후보, 막히면 끝을 중심으로 돌려 가며 후보를 만든다 */
  const tipCands = (lb: THREE.Group, cam: Cam, tx: number, ty: number, tz: number, dx: number, dz: number, gap: number): V3[] =>
    [0, 40, -40, 80, -80, 125, -125, 180, 20, -20, 60, -60, 100, -100].map((deg, i) => {
      const a = deg * DEG;
      // 앞 8개는 끝 바로 옆, 뒤는 조금 더 떨어진 자리
      return besidePos(lb, cam, tx, ty, tz, dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a), i < 8 ? gap + 0.03 : gap + 0.13);
    });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const drv0 = K.newDrive();
  const drv1 = K.newDrive();
  const drv2 = K.newDrive();
  const follow: [number, number, number] = [0, 0, 0];

  const PUSH0 = 0.55;
  const PUSH1 = 0.8;
  const PUSH2 = 0.5;
  /** 고정 자리 이름표(P 에서의 차이 x, y, z). tire·offset 은 축 둘레로 도는 틀 (u: 바퀴 쪽, f: 마찰 화살표 쪽, y) */
  const LB = {
    cart: [0.1, 1.95, 0],
    wheel0: [0.25, 0.22, 0.72],
    pin: [0.2, 1.6, 0],
    // 아래 셋은 후보 자리(앞에서부터 겹치지 않는 첫 자리를 쓴다)
    fork: [
      [-0.8, 1.0, 0],
      [0.9, 1.0, 0],
      [-0.8, 1.0, 0.5],
      [0.9, 1.0, 0.5],
      [-0.7, 1.45, 0],
      [0.9, 1.45, 0]
    ],
    tire: [
      [0.3, -0.55, 0.6],
      [0.3, -0.55, 0.95],
      [0.95, -0.25, 0.55],
      [0.3, -0.9, 0.6],
      [-0.3, -0.6, 0.6],
      [0.3, -0.55, 0.3]
    ],
    offset: [
      [-0.5, 0, 0.22],
      [0.15, -0.55, 0.22],
      [-0.5, -0.4, 0.22],
      [-0.5, 0.4, 0.22],
      [1.0, 0, 0.22],
      [0.15, -0.8, 0.22],
      [0.15, 0.6, 0.22]
    ],
    a: [
      [-0.8, 1.55, 0],
      [-0.8, 1.3, 0],
      [-0.6, 1.3, 0]
    ],
    b: [
      [0.55, 1.5, 0],
      [0.5, 1.3, 0],
      [0.4, 1.2, 0]
    ]
  } as const;

  /** 이름표 자리(평면 자리 P + (ox, oy, oz)) */
  const putLabel = (lb: THREE.Group, d: K.Drive, ox: number, oy: number, oz: number): void => {
    lb.position.set(d.px + ox, oy, -d.py + oz);
  };

  // 조작: 미는 방향 ψ(−180~180°). 자동 움직임과 같은 식(K.manDrive)으로 그 방향으로 밀어, 바퀴가 시간에 따라 새 방향의 뒤로 돌아 선다
  const CFGS = [CFG0, CFG1, CFG2] as const;
  const DRVS = [drv0, drv1, drv2] as const;
  let manual = false;
  let psiM = 0;
  const bases: K.ManBase[] = CFGS.map(() => ({ px: 0, py: 0, alpha: 0, w: 0, rb: 0, t0: 0 }));
  const RESUME = 0.8;
  let resumeT = -1;
  const resumeFrom = CFGS.map(() => ({ px: 0, py: 0, alpha: 0, w: 0, rb: 0 }));
  // 직접 밀 때 카트는 상자 K.BOUND 안에서만 움직이고, 넘어선 만큼(exX, exY: 평면 X, Y)은 바닥 무늬가 반대로 흐른다. raw 는 자르기 전의 자리
  const rawX = [0, 0, 0];
  const rawY = [0, 0, 0];
  const exX = [0, 0, 0];
  const exY = [0, 0, 0];
  const resumeEx = [
    [0, 0],
    [0, 0],
    [0, 0]
  ];
  const PERIOD_TILE = 0.8; // 체크무늬는 0.8 마다 같은 그림
  const foldTile = (v: number): number => v - PERIOD_TILE * Math.round(v / PERIOD_TILE);
  /** 단계 i 의 지금 움직임(직접 밀기 · 자동 · 자동으로 돌아오는 중) */
  const evalDrive = (i: number): K.Drive => {
    const cfg = CFGS[i]!;
    const out = DRVS[i]!;
    if (manual) {
      K.manDrive(tm, cfg, bases[i]!, psiM, out);
      rawX[i] = out.px;
      rawY[i] = out.py;
      const [bx, by] = K.BOUND[i]!;
      out.px = Math.max(-bx, Math.min(bx, out.px));
      out.py = Math.max(-by, Math.min(by, out.py));
      exX[i] = rawX[i]! - out.px;
      exY[i] = rawY[i]! - out.py;
      return out;
    }
    K.drive(tm, cfg, out);
    exX[i] = 0;
    exY[i] = 0;
    if (resumeT >= 0) {
      const w = Math.max(0, Math.min(1, (tm - resumeT) / RESUME));
      if (w >= 1) resumeT = -1;
      else {
        const sm = w * w * (3 - 2 * w);
        K.blendDrive(out, resumeFrom[i]!, cfg, sm);
        exX[i] = foldTile(resumeEx[i]![0]!) * (1 - sm);
        exY[i] = foldTile(resumeEx[i]![1]!) * (1 - sm);
      }
    }
    return out;
  };

  const apply = (): void => {
    const d0 = evalDrive(0);
    const d1 = evalDrive(1);
    const d2 = evalDrive(2);
    const D = stage === 0 ? d0 : stage === 1 ? d1 : d2;
    // 바닥: 직접 밀 때(와 자동으로 돌아오는 동안)는 흐르는 무늬 판, 아니면 고정 타일. 판 무늬는 카트가 간 방향의 반대로 흐른다
    const scrolling = manual || resumeT >= 0;
    floorScroll.visible = scrolling;
    tilesG.visible = !scrolling;
    floorTex.offset.set(exX[stage]! / PERIOD_TILE, 0.5 + exY[stage]! / PERIOD_TILE);
    follow[0] = D.px;
    follow[1] = 0;
    follow[2] = -D.py;

    // 0단계: 카트가 (P.X, 0, −P.Y) 로 움직인다(돌지 않는다). 네 바퀴의 α·w 는 같다
    cart.position.set(d0.px, 0, -d0.py);
    for (const c of casters0) {
      c.swivel.rotation.y = d0.alpha;
      c.wheel.rotation.z = d0.w / CFG0.R;
    }
    arrowPush0.grp.position.set(d0.px, 1.56, -d0.py);
    arrowPush0.grp.rotation.y = d0.psi;
    arrowPush0.set(d0.mv ? PUSH0 : 0);

    // 1단계: 바퀴 묶음 하나가 P 를 따라간다. 바닥에 그려 둔 길은 자동 움직임의 길이라 직접 밀 때는 숨긴다
    pivotPath.visible = !manual;
    contactPath.visible = !manual;
    pivotG.position.set(d1.px, 0, -d1.py);
    caster1.swivel.rotation.y = d1.alpha;
    caster1.wheel.rotation.z = d1.w / CFG1.R;
    arrowPush1.grp.position.set(d1.px, 1.235, -d1.py);
    arrowPush1.grp.rotation.y = d1.psi;
    arrowPush1.set(d1.mv ? PUSH1 : 0);
    arrowFric1.set(d1.mv && Math.abs(d1.theta) > 8 * DEG ? 0.55 * Math.abs(Math.sin(d1.theta)) : 0);
    arrowFric1.grp.rotation.y = d1.theta < 0 ? Math.PI / 2 : -Math.PI / 2; // 마찰은 늘 바퀴가 돌아갈 쪽(θ 가 0 에 가까워지는 쪽): θ < 0 이면 로컬 −z, θ > 0 이면 +z
    const sg1 = d1.theta < 0 ? 1 : -1;

    // 2단계: 파란 바퀴는 α 로 돌고, 주황 바퀴는 방향 그대로 x 성분만 구른다
    frameG.position.set(d2.px, 0, -d2.py);
    casterA.swivel.rotation.y = d2.alpha;
    casterA.wheel.rotation.z = d2.w / CFG2.R;
    casterB.wheel.rotation.z = d2.rb;
    arrowPush2.grp.position.set(d2.px, 1.06, -d2.py);
    arrowPush2.grp.rotation.y = d2.psi;
    arrowPush2.set(d2.mv ? PUSH2 : 0);
    arrowFric2.set(d2.mv && Math.abs(d2.theta) > 8 * DEG ? 0.55 * Math.abs(Math.sin(d2.theta)) : 0);
    arrowFric2.grp.rotation.y = d2.theta < 0 ? Math.PI / 2 : -Math.PI / 2;
    const sg2 = d2.theta < 0 ? 1 : -1;
    // 주황 바퀴가 옆으로 끌리는 쪽: 미는 방향의 y 성분(sin ψ)이 있으면 세계 z 쪽이 sin ψ 의 부호(120°: +z, 240°: −z)
    const sinP = Math.sin(d2.psi);
    const dragZ = Math.abs(sinP) > 0.1 ? (sinP > 0 ? 1 : -1) : 0;
    arrowDrag.set(dragZ !== 0 && d2.mv ? 0.45 : 0);
    arrowDrag.grp.rotation.y = dragZ > 0 ? -Math.PI / 2 : Math.PI / 2;
    rubMark.visible = dragZ !== 0 && d2.mv;

    // 이름표(움직이는 부품을 따라간다). 힘 이름표는 화살표의 실제 끝(월드 좌표)에서 화살표가 가는 쪽 바로 옆에 놓고,
    // 다른 화살표·바퀴·이름표와 겹치면 끝을 중심으로 돌려 가며 비는 자리를 찾는다(시각 t 만으로 정해진다).
    putLabel(lbCart, d0, LB.cart[0], LB.cart[1], LB.cart[2]);
    putLabel(lbWheel0, d0, LB.wheel0[0], LB.wheel0[1], LB.wheel0[2]);
    {
      const c0 = Math.cos(d0.psi);
      const s0 = Math.sin(d0.psi);
      const q = besidePos(lbPush0, CAM0, d0.px + PUSH0 * c0, 1.56, -d0.py - PUSH0 * s0, c0, -s0, 0.08);
      lbPush0.position.set(q[0], q[1], q[2]);
      lbPush0.visible = arrowPush0.grp.visible;
    }

    // 1단계: u = 바퀴 쪽(α), f = 마찰 화살표 쪽(α + 90°). 닿는 점 C = P + e·u, 마찰 화살표는 C 에서 f 쪽으로 0.55·|sin θ|
    {
      const ca = Math.cos(d1.alpha);
      const sa = Math.sin(d1.alpha);
      const c1 = Math.cos(d1.psi);
      const s1 = Math.sin(d1.psi);
      const px = d1.px;
      const pz = -d1.py;
      const cx = px + CFG1.e * ca;
      const cz = pz - CFG1.e * sa;
      const fl = 0.55 * Math.abs(Math.sin(d1.theta));
      const fx = -sg1 * sa; // 마찰 화살표가 가는 쪽(월드)
      const fz = -sg1 * ca;
      const o = newObs(CAM1, px, pz);
      addDisc(o, CAM1, cx, YF + CFG1.R, cz, ca, -sa, CFG1.R);
      addSeg(o, CAM1, [px, YF, pz], [cx, YF, cz], 3, 0.05);
      addSeg(o, CAM1, [px, YF, pz], [px, YF + 2.1 * CFG1.R, pz], 4, 0.04);
      addPt(o, CAM1, px, YF + 2.3 * CFG1.R, pz, 0.2); // 갈래 윗부분
      addPt(o, CAM1, px, YF + 3.5 * CFG1.R, pz, 0.28); // 카트 바닥 조각(회색 판)
      if (arrowPush1.grp.visible) addSeg(o, CAM1, [px, 1.235, pz], [px + PUSH1 * c1, 1.235, pz - PUSH1 * s1], 6, 0.04);
      if (arrowFric1.grp.visible) addSeg(o, CAM1, [cx, 0.22, cz], [cx + fl * fx, 0.22, cz + fl * fz], 4, 0.04);
      const pin: V3 = [px + LB.pin[0], LB.pin[1], pz + LB.pin[2]];
      lbPin.position.set(pin[0], pin[1], pin[2]);
      o.rects.push(rectAt(lbPin, CAM1, pin));
      if (arrowPush1.grp.visible) choose(lbPush1, CAM1, tipCands(lbPush1, CAM1, px + PUSH1 * c1, 1.235, pz - PUSH1 * s1, c1, -s1, 0.04), o);
      lbPush1.visible = arrowPush1.grp.visible;
      if (arrowFric1.grp.visible) choose(lbFric1, CAM1, tipCands(lbFric1, CAM1, cx + fl * fx, 0.24, cz + fl * fz, fx, fz, 0.04), o);
      lbFric1.visible = arrowFric1.grp.visible;
      // 틀 안의 자리(a: u 쪽, b: f 쪽, y)
      const inFrame = (a: number, b: number, y: number): V3 => [px + ca * a - sa * b, y, pz - sa * a - ca * b];
      choose(lbTire, CAM1, LB.tire.map((t) => inFrame(t[0], t[1], t[2])), o);
      choose(lbOffset, CAM1, LB.offset.map((t) => inFrame(t[0], t[1], t[2])), o);
      choose(lbFork1, CAM1, LB.fork.map((t) => [px + t[0], t[1], pz + t[2]] as V3), o);
    }

    // 2단계
    {
      const c2 = Math.cos(d2.psi);
      const s2 = Math.sin(d2.psi);
      const ca = Math.cos(d2.alpha);
      const sa = Math.sin(d2.alpha);
      const px = d2.px;
      const pz = -d2.py;
      const cx = px - 0.8 + CFG2.e * ca; // 파란 바퀴의 닿는 점
      const cz = pz - CFG2.e * sa;
      const fl = 0.55 * Math.abs(Math.sin(d2.theta));
      const fx = -sg2 * sa;
      const fz = -sg2 * ca;
      const dz = dragZ !== 0 ? dragZ : 1; // 끌릴 때의 마찰: 세계 +z(120°쪽) 또는 −z(240°쪽)로 0.45
      const o = newObs(CAM2, px, pz);
      addDisc(o, CAM2, cx, YF + CFG2.R, cz, ca, -sa, CFG2.R);
      addDisc(o, CAM2, px + 0.8, YF + CFG2.R, pz, 1, 0, CFG2.R);
      if (arrowPush2.grp.visible) addSeg(o, CAM2, [px, 1.06, pz], [px + PUSH2 * c2, 1.06, pz - PUSH2 * s2], 5, 0.04);
      if (arrowFric2.grp.visible) addSeg(o, CAM2, [cx, 0.22, cz], [cx + fl * fx, 0.22, cz + fl * fz], 4, 0.04);
      if (arrowDrag.grp.visible) addSeg(o, CAM2, [px + 0.8, 0.22, pz], [px + 0.8, 0.22, pz + dz * 0.45], 4, 0.04);
      choose(lbA, CAM2, LB.a.map((t) => [px + t[0], t[1], pz + t[2]] as V3), o);
      choose(lbB, CAM2, LB.b.map((t) => [px + t[0], t[1], pz + t[2]] as V3), o);
      // 두 이름표의 지시선(이름표에서 갈래 윗면까지)도 다른 이름표가 가리지 않게 한다
      addSeg(o, CAM2, [lbA.position.x, lbA.position.y, lbA.position.z], [px - 0.8, 0.98, pz], 6, 0.03);
      addSeg(o, CAM2, [lbB.position.x, lbB.position.y, lbB.position.z], [px + 0.8, 0.98, pz], 6, 0.03);
      if (arrowPush2.grp.visible) choose(lbPush2, CAM2, tipCands(lbPush2, CAM2, px + PUSH2 * c2, 1.06, pz - PUSH2 * s2, c2, -s2, 0.04), o);
      lbPush2.visible = arrowPush2.grp.visible;
      if (arrowFric2.grp.visible) choose(lbFric2, CAM2, tipCands(lbFric2, CAM2, cx + fl * fx, 0.24, cz + fl * fz, fx, fz, 0.04), o);
      lbFric2.visible = arrowFric2.grp.visible;
      if (arrowDrag.grp.visible) choose(lbDrag2, CAM2, tipCands(lbDrag2, CAM2, px + 0.8, 0.24, pz + dz * 0.45, 0, dz, 0.04), o);
      lbDrag2.visible = arrowDrag.grp.visible;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    turnG.visible = stage === 1;
    pairG.visible = stage === 2;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const DIR_NAMES = ['오른쪽', '왼쪽 뒤', '왼쪽 앞'];
  /** 화면에 쓰는 방향 각(−180 은 슬라이더와 같게 180) */
  const degOf = (psi: number): number => {
    const d = Math.round(K.wrapPi(psi) / DEG);
    return d === -180 ? 180 : d;
  };
  const notes = (): MovementNote[] => {
    const D = stage === 0 ? drv0 : stage === 1 ? drv1 : drv2;
    const out: MovementNote[] = [];
    const offDeg = Math.abs(D.theta / DEG);
    const sideSlip = Math.abs(Math.sin(D.psi)) > 0.1;
    if (stage <= 1) {
      out.push({
        label: '지금 미는 방향',
        value: manual ? `${degOf(D.psi)}° (0°는 카트 앞쪽, 위에서 볼 때 반시계가 +)` : DIR_NAMES[D.k]!
      });
      out.push({ label: '축 바로 뒤에서 벗어난 각', value: `${Math.round(offDeg)}°` });
      if (stage === 1) out.push({ label: '이 방향으로 민 거리', value: `비껴난 거리의 ${(D.s / CFG1.e).toFixed(1)}배` });
    } else {
      out.push({ label: '파란 바퀴가 벗어난 각', value: `${Math.round(offDeg)}°` });
      out.push({ label: '주황 바퀴', value: D.mv ? (sideSlip ? '옆으로 끌리는 중' : '구르는 중') : '멈춤' });
    }
    if (manual) {
      out.push({ label: '조작', value: `미는 방향을 ${degOf(psiM)}°로 직접 정했어요. 방향을 바꾸면 지금 자세에서 그 쪽으로 계속 밀어요.` });
      out.push({ label: '메모', value: '카트가 가운데 있고 바닥이 뒤로 흘러요.' });
    }
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '바퀴가 옆으로 미끄러지려 하면 바닥이 반대쪽으로 마찰을 줘요. 마찰이 축에서 떨어진 곳을 밀어 바퀴를 축 둘레로 돌려요. 바로 뒤에 서면 옆으로 미끄러지려 하지 않아서 그대로 굴러요.'
          : '파란 바퀴는 마찰의 선이 축에서 떨어져 있어서 돌아요. 주황 바퀴는 마찰의 선이 축을 바로 지나서 돌지 못해요. 문을 경첩 쪽으로 똑바로 밀면 열리지 않는 것과 같아요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '네 바퀴가 모두 도는 카트예요. 뒷바퀴의 방향이 고정된 카트도 있어요.'
          : stage === 1 && manual
            ? '직접 밀 때는 바닥의 길 표시를 숨겼어요. 비껴난 거리를 조금 길게 그리고, 바퀴는 「겉모습」 단계보다 약 4배 크게 그렸어요. 축 속의 구슬과 나사는 생략했어요.'
          : stage === 1
            ? '바닥의 회색 삼각형은 회전축이 지나간 길이고, 파란 곡선은 바퀴가 바닥에 닿은 점이 지나간 길이에요. 비껴난 거리를 조금 길게 그리고, 바퀴는 「겉모습」 단계보다 약 4배 크게 그렸어요. 축 속의 구슬과 나사는 생략했어요.'
            : '비껴난 거리를 조금 길게 그리고, 바퀴는 「겉모습」 단계보다 약 4배 크게 그렸어요. 축 속의 구슬과 나사는 생략했어요.'
    });
    out.push({ label: '메모', value: '축이 가볍게 돌고 바퀴가 미끄러지지 않는다고 보았어요. 실제로는 빠르게 밀면 바퀴가 좌우로 떨기도 해요.' });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '여러 곳을 미는 힘을 화살표 하나로 모았어요. 마찰 화살표의 길이는 힘의 크기가 아니에요. 주황 바퀴는 방향이 그대로라고 보았어요.'
          : '여러 곳을 미는 힘을 화살표 하나로 모았어요. 마찰 화살표의 길이는 힘의 크기가 아니에요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '미는 방향이 바뀌는 순간, 네 바퀴가 저마다 세로 축 둘레로 돌아가는 것을 보세요.', view: { pos: [...VIEW0.pos], target: [...VIEW0.target] } },
      { id: 'turn', label: '축 뒤로 돌기', hint: '빨간 마찰 화살표가 바퀴를 돌려요. 바퀴가 축 바로 뒤로 가면 화살표가 사라져요.', view: { pos: [...VIEW1.pos], target: [...VIEW1.target] } },
      { id: 'pair', label: '비교하기', hint: '파란 바퀴는 뒤로 돌아가 굴러요. 주황 바퀴는 마찰의 선이 축을 지나서 돌지 못하고 끌려요.', view: { pos: [...VIEW2.pos], target: [...VIEW2.target] } }
    ],
    setStage,
    controls: [{ id: 'dir', label: '방향', min: -180, max: 180, step: 15, value: 0, unit: '°' }],
    presets: [
      { label: '앞으로', values: { dir: 0 } },
      { label: '비스듬히', values: { dir: 45 } },
      { label: '옆으로', values: { dir: 90 } },
      { label: '뒤로', values: { dir: 180 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'dir') return;
      const psi = (Math.max(-180, Math.min(180, v)) * Math.PI) / 180;
      // 지금 상태(자동이든 직접이든)를 새 시작 상태로 잡아 튀지 않게 잇는다
      const wasManual = manual;
      const nb = CFGS.map((_cfg, i): K.ManBase => {
        const d = evalDrive(i);
        // 직접 밀던 중이면 자르기 전의 자리를 이어 받는다(바닥 무늬의 흐름도 이어진다)
        return { px: wasManual ? rawX[i]! : d.px, py: wasManual ? rawY[i]! : d.py, alpha: d.alpha, w: d.w, rb: d.rb, t0: tm };
      });
      for (let i = 0; i < 3; i++) bases[i] = nb[i]!;
      manual = true;
      resumeT = -1;
      psiM = psi;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      for (let i = 0; i < 3; i++) {
        const d = DRVS[i]!;
        resumeFrom[i] = { px: d.px, py: d.py, alpha: d.alpha, w: d.w, rb: d.rb };
        resumeEx[i] = [exX[i]!, exY[i]!];
      }
      manual = false;
      resumeT = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    followPoint():readonly [number, number, number] | null {
      return stage >= 1 ? follow : null; // 1·2단계는 카메라가 축(두 바퀴의 가운데)을 따라간다
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.95, 2.15, 3.3], target: [-0.02, 0.8, 0.05] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
