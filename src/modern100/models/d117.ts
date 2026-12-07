// 117 영사기의 작은 거울 칩 — 칩 위의 작은 거울이 전극의 끌어당김으로 ±12° 기울어 빛을 렌즈(밝은 점) 또는 흡수판(어두운 점)으로 보낸다.
// 설계표 docs/modern100-sheets/117.md · 식은 kit/k117.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 8 초). 조작(밝기)도 시각만의 식이라 정지 중에도 바로 그려진다.
// 좌표는 모두 세계 좌표. 빛은 z 둘레의 x-y 면에서 오간다. 거울은 가로 축(z)으로 기운다(rotation.z = α).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, boxMesh, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k117';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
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
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.2);
  return a;
}

/** 축 x 로 놓인 회전체: 단면 (r, a) 를 a 가 x 가 되게 돌려 가운데 (cx, cy, 0) 에 둔다 */
function latheX(sec: V2[], cx: number, cy: number, segs = 64): THREE.BufferGeometry {
  const g = lathe(sec, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate(cx, cy, 0);
  return g;
}

/** 화면 판 로컬에서 정사각 테(바깥 반변 ho, 안 반변 hi) */
function squareRing(ho: number, hi: number, depth: number): THREE.BufferGeometry {
  const s = shapeFrom([[-ho, -ho], [ho, -ho], [ho, ho], [-ho, ho]]);
  const hole = new THREE.Path();
  hole.moveTo(-hi, -hi);
  hole.lineTo(-hi, hi);
  hole.lineTo(hi, hi);
  hole.lineTo(hi, -hi);
  hole.closePath();
  s.holes.push(hole);
  return extrude(s, depth, 0, 2);
}

export default function buildD117(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matBlue = paint(0x647f90, { grain: false });
  const matChip = paint(0xd9cfbf, { grain: false });
  const matCmos = paint(0x3d4a66, { grain: false });
  const matPost = paint(0x9aa3b0, { grain: false });
  const matMirror = paint(0xdfe5ea, { grain: false, metalness: 0.8, roughness: 0.22 });
  const matYellow = glow(0xf2b619, 1.3);
  const matLamp = paint(0x4d5a64, { grain: false });
  const matWindow = glow(0xfff1b0, 0.9);
  const matLens = paint(0xbfe3f2, { grain: false, roughness: 0.08, metalness: 0 });
  const matScreen = paint(0x2a3036, { grain: false });
  const matAbs = paint(0x15181c, { grain: false, roughness: 0.9 });
  const matCopper = (): THREE.MeshPhysicalMaterial => paint(0xc98a4b, { grain: false, metalness: 0.5, roughness: 0.35 });
  const matHinge = paint(0xc9d1d8, { grain: false, metalness: 0.5, roughness: 0.3 });
  const matStop = paint(0x4d5a64, { grain: false });
  const OFF = new THREE.Color(0x1c2229);
  const ON = new THREE.Color(0xfff3b8);
  const CHARGED = new THREE.Color(0xff4a2e);

  // 부품은 g 에 바로 둔다(큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게). 단계마다 보일 것만 목록으로 켜고 끈다
  const mainList: THREE.Object3D[] = []; // 0·1단계(칩·램프·렌즈·화면·흡수판)
  const cellList: THREE.Object3D[] = []; // 2단계(거울 하나)
  const adder = (list: THREE.Object3D[]): { add(...os: THREE.Object3D[]): void } => ({
    add(...os: THREE.Object3D[]): void {
      for (const o of os) {
        g.add(o);
        list.push(o);
      }
    }
  });
  const mainG = adder(mainList);
  const cellG = adder(cellList);

  // ═════════ 칩 ═════════
  mainG.add(boxMesh(-1.95, -1.7, 0.18, 2.4, -0.4, 0.4, matBlue, 'chipStand'));
  mainG.add(boxMesh(-1.7, -1.56, 1.08, 2.32, -0.62, 0.62, matChip, 'chipBody'));
  mainG.add(boxMesh(-1.565, -1.53, 1.2, 2.2, -0.5, 0.5, matCmos, 'cmosBase'));
  {
    const posts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) posts.push(boxGeo(-1.535, -1.4965, K.mirrorY(r) - 0.015, K.mirrorY(r) + 0.015, K.mirrorZ(c) - 0.015, K.mirrorZ(c) + 0.015));
    mainG.add(named(mesh(merge(posts), matPost), 'posts'));
  }
  // 고른 거울(조작 칸 「밝기」로 켜고 끄는 거울) 둘레의 노란 테(고정). 거울 사이 틈(0.015)에 선 얇은 막대 넷이라
  // 회로 바닥에서 거울 면 높이까지 올라와 비스듬히 보아도 보인다. 기운 거울 끝(반변 0.0685)과 이웃 거울(0.0815)에 닿지 않는다
  {
    const y0 = K.mirrorY(K.SEL[0]);
    const z0 = K.mirrorZ(K.SEL[1]);
    const a = 0.0705;
    const b = 0.0795;
    const x0 = -1.531;
    const x1 = -1.497;
    const geo = merge([
      boxGeo(x0, x1, y0 + a, y0 + b, z0 - b, z0 + b),
      boxGeo(x0, x1, y0 - b, y0 - a, z0 - b, z0 + b),
      boxGeo(x0, x1, y0 - a, y0 + a, z0 + a, z0 + b),
      boxGeo(x0, x1, y0 - a, y0 + a, z0 - b, z0 - a)
    ]);
    const f = named(mesh(geo, matYellow), 'selFrame');
    f.castShadow = false;
    f.userData.noAO = true;
    mainG.add(f);
  }

  // 거울 36개: 경첩 그룹(x −1.495)이 z 축으로 돈다
  const mirrorGs: THREE.Group[] = [];
  const mirrorGeo = boxGeo(0, K.THICK, -K.MIR / 2, K.MIR / 2, -K.MIR / 2, K.MIR / 2);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const hg = named(new THREE.Group(), `mirrorG_${r}_${c}`);
      hg.position.set(K.HINGE_X, K.mirrorY(r), K.mirrorZ(c));
      hg.add(named(mesh(mirrorGeo, matMirror), `mirror_${r}_${c}`));
      mainG.add(hg);
      mirrorGs.push(hg);
    }
  }
  const selIdx = K.SEL[0] * 6 + K.SEL[1];
  tipMesh('tip_selMirror', mirrorGs[selIdx]!, K.THICK + 0.0003, 0, 0);

  // ═════════ 램프 ═════════
  // 램프: 창 가운데 C 에서 u 방향으로 뒤로 뻗은 상자(창은 앞면 −u 쪽). 로컬 x = u, y = 수직
  // 창이 칩 쪽(왼쪽 아래)을 향해 앞에서 보면 면이 거의 안 보이므로, 앞쪽 0.12 를 통째로 빛나는 유리 덩어리로 만들어
  // 옆에서도 「빛이 나오는 곳」이 밝은 띠로 보이게 한다(검증에서 고침: 전에는 어두운 판과 얇은 선으로만 보였다)
  {
    const body = boxMesh(0.12, 0.36, -0.46, 0.46, -0.66, 0.66, matLamp, 'lampBody');
    const win = boxMesh(-0.004, 0.12, -0.46, 0.46, -0.66, 0.66, matWindow, 'lampWindow'); // 빛나는 창 유리(앞면이 창의 면에서 0.004 앞)
    win.castShadow = false;
    win.userData.noAO = true;
    for (const o of [body, win]) {
      o.position.set(K.LAMP_C[0], K.LAMP_C[1], 0);
      o.rotation.z = K.LIGHT;
      mainG.add(o);
    }
  }
  // 기둥은 램프 뒤쪽 옆(z −0.80, 빛길 밖)에 서고, 짧은 팔이 몸통 옆면(z −0.66)에 닿는다
  mainG.add(boxMesh(0.85, 0.95, 2.35, 2.45, -0.85, -0.66, matBlue, 'lampArm'));
  mainG.add(named(mesh(cylGeo('y', 0.05, 0.18, 2.35, 0.9, -0.8, 24), matBlue), 'lampPost'));

  // ═════════ 투사 렌즈 ═════════
  {
    const R = 0.553;
    const n = 10;
    const front: V2[] = [];
    const back: V2[] = [];
    for (let i = 0; i <= n; i++) {
      const h = (R * i) / n;
      const sag = (K.LENS_HC - K.LENS_HE) * (h / K.LENS_R) ** 2;
      front.push([h, -K.LENS_HC + sag]);
      back.unshift([h, K.LENS_HC - sag]);
    }
    mainG.add(named(mesh(latheX([...front, ...back], K.LENS[0], K.LENS[1]), matLens), 'lens'));
    const rim = latheX(
      [
        [0.55, -0.08],
        [0.62, -0.08],
        [0.62, 0.08],
        [0.55, 0.08],
        [0.55, -0.08]
      ],
      K.LENS[0],
      K.LENS[1]
    );
    mainG.add(named(mesh(rim, matLamp), 'lensRim'));
    mainG.add(named(mesh(cylGeo('y', 0.05, 0.18, 1.1, K.LENS[0], 0, 24), matBlue), 'lensPost'));
  }

  // ═════════ 화면(판 + 점 36개 + 고른 점 테) ═════════
  // 판과 점은 모두 같은 자세(rotation.y = −55°)로 세계에 바로 둔다. 로컬 x = U, y = 위, z = 법선
  const onScreen = (o: THREE.Object3D, u: number, v: number): void => {
    o.position.set(K.SCR_C[0] + u * K.SCR_U[0], K.SCR_C[1] + v, K.SCR_C[2] + u * K.SCR_U[2]);
    o.rotation.y = K.SCR_ROT;
    mainG.add(o);
  };
  onScreen(boxMesh(-0.45, 0.45, -0.45, 0.45, -0.015, 0.015, matScreen, 'screenBoard'), 0, 0);
  mainG.add(named(mesh(cylGeo('y', 0.04, 0.18, 1.26, K.SCR_C[0], 0, 24), matBlue), 'screenPost'));
  const pxMats: THREE.MeshStandardMaterial[] = new Array<THREE.MeshStandardMaterial>(36);
  {
    const pg = boxGeo(-0.06, 0.06, -0.06, 0.06, 0.0125, 0.0225);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const R = 5 - r;
        const C = 5 - c;
        const m = glow(0x1c2229, 0);
        pxMats[r * 6 + c] = m;
        const p = named(mesh(pg, m), `pixel_${R}_${C}`);
        p.castShadow = false;
        onScreen(p, (C - 2.5) * K.SCR_PITCH, (2.5 - R) * K.SCR_PITCH);
      }
    }
    const fr = squareRing(0.068, 0.0605, 0.009);
    fr.translate(0, 0, 0.0165);
    const f = named(mesh(fr, matYellow), 'selPixelFrame');
    f.castShadow = false;
    f.userData.noAO = true;
    onScreen(f, (1 - 2.5) * K.SCR_PITCH, (2.5 - 1) * K.SCR_PITCH);
  }

  // ═════════ 빛 흡수판(앞면에 얕은 홈 5줄) ═════════
  {
    const pts: [number, number][] = [[-0.4, -0.06], [0.4, -0.06], [0.4, 0]];
    for (const gc of [0.3, 0.15, 0, -0.15, -0.3]) pts.push([gc + 0.015, 0], [gc + 0.012, -0.018], [gc - 0.012, -0.018], [gc - 0.015, 0]);
    pts.push([-0.4, 0]);
    const geo = extrude(shapeFrom(pts), 1.2, 0, 2);
    const ab = named(mesh(geo, matAbs), 'absorber');
    ab.position.set(K.ABS_C[0], K.ABS_C[1], 0);
    ab.rotation.z = 42 * DEG; // 로컬 x = 판 방향, 로컬 y = 칩 쪽 법선
    mainG.add(ab);
    // 기둥 윗면은 판 뒷면(기울기 0.9004)에 맞춰 비스듬히 깎아 틈도 박힘도 없이 붙인다
    const post = cylGeo('y', 0.04, 0.18, 1.0, -0.68, 0, 24);
    const pp = post.getAttribute('position') as THREE.BufferAttribute;
    const bx = K.ABS_C[0] - 0.06 * K.ABS_N[0]; // 판 뒷면 가운데
    const by = K.ABS_C[1] - 0.06 * K.ABS_N[1];
    for (let i = 0; i < pp.count; i++) {
      if (pp.getY(i) > 0.9) pp.setY(i, by - (K.ABS_N[0] / K.ABS_N[1]) * (pp.getX(i) - bx) + 0.003);
    }
    post.computeVertexNormals();
    mainG.add(named(mesh(post, matBlue), 'absorberPost'));
  }

  // ═════════ 빛의 점 ═════════
  const MAXD = 720;
  const rays = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xffe9a0, 0.6), MAXD);
  rays.name = 'rays';
  rays.castShadow = false;
  rays.receiveShadow = false;
  rays.frustumCulled = false;
  rays.userData.noAO = true;
  setMM(rays, { kind: 'flow' });
  mainG.add(rays);
  const M4 = new THREE.Matrix4();
  let used = 0;
  let ds = 1; // 점 크기(칩에 다가간 단계에서는 줄여 거울이 가리지 않게)
  let dm = 1; // 구간마다 점 수의 배수(거울 칩 단계는 세로 한 줄만 그리므로 4배로 촘촘히 해 빛줄기가 점선으로 읽히게)
  const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, t: number): void => {
    const nn = n * dm;
    for (let j = 0; j < nn && used < MAXD; j++) {
      const f = K.dotAt(t, j, nn);
      M4.makeScale(ds, ds, ds);
      M4.setPosition(ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f);
      rays.setMatrixAt(used++, M4);
    }
  };

  // ═════════ 2단계: 거울 하나(확대) ═════════
  const OX = K.O[0];
  const OY = K.O[1];
  cellG.add(boxMesh(-1.05, -0.8, 0.85, 2.55, -0.85, 0.85, matCmos, 'cellBase'));
  cellG.add(boxMesh(-1.02, -0.83, 0.18, 0.85, -0.4, 0.4, matBlue, 'cellColumn'));
  const elecMats = [matCopper(), matCopper()];
  cellG.add(boxMesh(-0.805, -0.77, OY + 0.15, OY + 0.55, -0.45, 0.45, elecMats[0]!, 'electrodeUpper'));
  cellG.add(boxMesh(-0.805, -0.77, OY - 0.55, OY - 0.15, -0.45, 0.45, elecMats[1]!, 'electrodeLower'));
  cellG.add(boxMesh(-0.805, OX, OY - 0.05, OY + 0.05, 0.5, 0.6, matPost, 'hingePostNear'));
  cellG.add(boxMesh(-0.805, OX, OY - 0.05, OY + 0.05, -0.6, -0.5, matPost, 'hingePostFar'));
  // 비틀림 경첩: 경첩 기둥(z ±0.50)에 박혀 거울 기둥(z ±0.05)을 지나는 가는 막대. 겹치지 않게 두 토막으로 이어 붙인다
  cellG.add(named(mesh(cylGeo('z', 0.025, 0.05, 0.5, OX, OY, 24), matHinge), 'hingeNear'));
  cellG.add(named(mesh(cylGeo('z', 0.025, -0.5, -0.05, OX, OY, 24), matHinge), 'hingeFar'));
  const cellMirrorG = named(new THREE.Group(), 'cellMirrorG');
  cellMirrorG.position.set(OX, OY, 0);
  cellG.add(cellMirrorG);
  cellMirrorG.add(boxMesh(0, 0.155, -0.05, 0.05, -0.05, 0.05, matPost, 'cellMirrorPost'));
  cellMirrorG.add(boxMesh(0.15, 0.19, -0.65, 0.65, -0.65, 0.65, matMirror, 'cellMirror'));
  tipMesh('tip_cellMirror', cellMirrorG, 0.1903, 0.45, 0);
  // 멈춤 돌기: 꼭짓점이 ±12° 거울 뒷면(dy ±0.6181)에 닿는다
  {
    const x0 = OX - 0.205;
    const x1 = OX + 0.0235;
    const mk = (sy: number): THREE.Mesh => {
      const c = new THREE.ConeGeometry(0.03, x1 - x0, 24);
      c.rotateZ(-Math.PI / 2);
      c.translate((x0 + x1) / 2, OY + sy * 0.6181, 0);
      return named(mesh(c, matStop), sy > 0 ? 'stopUpper' : 'stopLower');
    };
    cellG.add(mk(1), mk(-1));
  }
  // 멈춤 돌기 옆면(카메라 쪽): x = O − 0.1 에서 원뿔 반지름 0.0162. 거울이 닿아 판 뒤로 가려진 돌기 말고 보이는 돌기를 가리킨다
  tipMesh('tip_stopUpper', g, OX - 0.1, OY + 0.6181, 0.0165);
  tipMesh('tip_stopLower', g, OX - 0.1, OY - 0.6181, 0.0165);
  tipMesh('tip_hinge', g, OX, OY + 0.025, 0.45); // 경첩 막대 윗면(거울 판 옆으로 보이는 쪽)
  tipMesh('tip_elecUpper', g, -0.7695, OY + 0.35, 0.4);
  tipMesh('tip_elecLower', g, -0.7695, OY - 0.35, 0.4);
  const pull = makeArrow('pullArrow', 0xe03a2e);
  cellG.add(pull.grp);
  const tipPull = tipMesh('tip_pull', g, 0, 0, 0.3); // 화살표 막대 가운데(apply 에서 따라간다. 화살표 자식은 지시선 대상에서 빠진다)
  const PULL_LEN = 0.2;
  setArrowLen(pull, PULL_LEN);
  const cellRays = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 10, 8), glow(0xffe9a0, 0.6), 20);
  cellRays.name = 'cellRays';
  cellRays.castShadow = false;
  cellRays.receiveShadow = false;
  cellRays.frustumCulled = false;
  cellRays.userData.noAO = true;
  setMM(cellRays, { kind: 'flow' });
  cellG.add(cellRays);

  // ───────────── 지시선 자리(1·0단계) ─────────────
  {
    // 램프 옆면(카메라 쪽 z +0.66): 빛나는 창 유리의 옆면(창에서 u 0.06, v 0.15)
    const lp = (u: number, vv: number): [number, number] => [K.LAMP_C[0] + u * K.U[0] - vv * K.U[1], K.LAMP_C[1] + u * K.U[1] + vv * K.U[0]];
    const a = lp(0.06, 0.15);
    tipMesh('tip_lamp', g, a[0], a[1], 0.6605);
    // 거울 칩 단계: 노란 테가 있는 세로 줄(c = SEL[1])의 빛에 다는 점. 들어오는 빛은 맨 위 거울의 빛줄기 위(거울에서 u 로 0.5)
    const z4 = K.mirrorZ(K.SEL[1]);
    tipMesh('tip_rayIn', g, K.HINGE_X + K.THICK + 0.5 * K.U[0], K.mirrorY(0) + 0.5 * K.U[1], z4);
    tipMesh('tip_chip', g, -1.63, 2.32, 0.3);
    tipMesh('tip_chipEdge', g, -1.56, 2.28, 0.55);
    tipMesh('tip_lens', g, K.LENS[0], K.LENS[1] - 0.62 * Math.cos(14 * DEG), 0.62 * Math.sin(14 * DEG));
    // 화면 판 위쪽 가장자리의 앞면(점이 없는 띠)
    tipMesh('tip_screen', g, K.SCR_C[0] + 0.0152 * K.SCR_NRM[0], K.SCR_C[1] + 0.42, 0.0152 * K.SCR_NRM[2]);
    // 흡수판 앞면(홈과 홈 사이): 판 방향 −0.075
    const t = -0.075;
    tipMesh('tip_absorber', g, K.ABS_C[0] + t * Math.cos(42 * DEG), K.ABS_C[1] + t * Math.sin(42 * DEG), 0.3);
  }
  // 렌즈로 가는 빛 / 흡수판으로 가는 빛: 그 순간 그쪽으로 빛을 보내는 거울(세로 줄에서 맨 위 켜진 거울 / 맨 아래 꺼진 거울)의 빛줄기 위를 따라간다
  // 처음 자리: 맨 위 거울의 켜진 빛줄기 / 가운데 거울의 꺼진 빛줄기(거울 칩 단계에서 apply 가 옮긴다)
  const tipRayOn = tipMesh('tip_rayOn', g, K.HINGE_X + K.THICK + 0.75, K.mirrorY(0), K.mirrorZ(K.SEL[1]));
  const tipRayOff = tipMesh('tip_rayOff', g, K.HINGE_X + K.THICK + 0.3, K.mirrorY(3) - 0.334, K.mirrorZ(K.SEL[1]));

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader117');
  g.add(noLeader);
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    dyn?: 'elecUp' | 'elecLow' | 'stopUp' | 'stopLow' | 'toLens' | 'toAbs' | 'pull' | 'rayOn' | 'rayOff';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '램프', k: 0.62, pos: [0.2, 3.18, 0.4], target: 'tip_lamp' },
    { stage: 0, text: '거울 칩', k: 0.62, pos: [-1.55, 2.72, 0.5], target: 'tip_chip' },
    { stage: 0, text: '투사 렌즈', k: 0.62, pos: [1.45, 0.75, 0.6], target: 'tip_lens' },
    { stage: 0, text: '화면', k: 0.62, pos: [1.95, 2.5, 0.4], target: 'tip_screen' },
    { stage: 0, text: '빛 흡수판', k: 0.62, pos: [-0.55, 0.38, 0.8], target: 'tip_absorber' },
    { stage: 1, text: '고른 거울(노란 테)', k: 0.52, pos: [-1.45, 1.0, 0.8], target: 'tip_selMirror' },
    { stage: 1, text: '들어오는 빛', k: 0.5, pos: [-0.72, 2.5, 0.35], target: 'tip_rayIn' },
    { stage: 1, text: '렌즈로 가는 빛', k: 0.5, pos: [-0.85, 2.0, 0.45], target: 'tip_rayOn', dyn: 'rayOn' },
    { stage: 1, text: '흡수판으로 가는 빛', k: 0.5, pos: [-0.85, 1.2, 0.45], target: 'tip_rayOff', dyn: 'rayOff' },
    { stage: 1, text: '거울 칩', k: 0.5, pos: [-1.62, 2.5, 0.6], target: 'tip_chipEdge' },
    { stage: 2, text: '거울', k: 0.5, pos: [0.05, 2.62, 0.6], target: 'tip_cellMirror' },
    { stage: 2, text: '비틀림 경첩', k: 0.5, pos: [-0.95, 2.62, 0.9], target: 'tip_hinge' },
    { stage: 2, text: '전기를 띤 전극', k: 0.5, pos: [-1.05, 2.45, 0.9], target: 'tip_elecUpper', dyn: 'elecUp' },
    { stage: 2, text: '전기를 띤 전극', k: 0.5, pos: [-1.05, 0.95, 0.9], target: 'tip_elecLower', dyn: 'elecLow' },
    { stage: 2, text: '멈춤 돌기', k: 0.5, pos: [-1.15, 2.05, 0.9], target: 'tip_stopUpper', dyn: 'stopUp' },
    { stage: 2, text: '멈춤 돌기', k: 0.5, pos: [-1.15, 1.3, 0.9], target: 'tip_stopLower', dyn: 'stopLow' },
    { stage: 2, text: '들어오는 빛', k: 0.48, pos: [0.3, 2.45, 0.2], target: null },
    { stage: 2, text: '렌즈로(밝은 점)', k: 0.48, pos: [0.85, 1.92, 0.2], target: null, dyn: 'toLens' },
    { stage: 2, text: '흡수판으로(어두운 점)', k: 0.48, pos: [0.3, 0.78, 0.2], target: null, dyn: 'toAbs' },
    { stage: 2, text: '끌어당기는 힘', k: 0.48, pos: [-1.05, 1.7, 0.9], target: 'tip_pull', dyn: 'pull' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}_${def.dyn ?? ''}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, noLeader) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let duty = 50; // 켜 둔 시간(%)
  const D = (): number => duty / 100;
  // 정지 단추를 누르면 update 가 오지 않는다. 마지막 update 뒤 250ms 가 지나면 정지로 보고, 조작을 바꾸면 바로 목표 자세로 놓는다.
  // 돌아가는 중에 조작을 바꾸거나 자동으로 돌아가면, 거울이 0.12초 동안 지금 자세에서 새 자세로 기운다(한꺼번에 튀지 않게)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const wCur = new Float32Array(36);
  const wFrom = new Float32Array(36);
  let blendT0 = -1e9;
  const wNow = (r: number, c: number): number => {
    const tg = K.wAt(tm, r, c, manual, D());
    const e = tm - blendT0;
    if (e < 0 || e >= 0.12) return tg;
    const f = wFrom[r * 6 + c]!;
    return f + (tg - f) * K.S(e / 0.12);
  };
  const startBlend = (): void => {
    if (stopped()) {
      blendT0 = -1e9;
      return;
    }
    wFrom.set(wCur);
    blendT0 = tm;
  };

  const apply = (): void => {
    for (const o of mainList) o.visible = stage < 2;
    for (const o of cellList) o.visible = stage === 2;
    used = 0;
    ds = stage === 1 ? 0.6 : 1;
    dm = stage === 1 ? 4 : 1; // 거울 6개 × 20점 × 4 = 480 ≤ 720
    let onR = -1; // 거울 칩 단계: 세로 줄에서 맨 위 켜진 거울
    let offR = -1; // 맨 아래 꺼진 거울
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const i = r * 6 + c;
        const w = wNow(r, c);
        wCur[i] = w;
        const a = K.alphaOf(w);
        mirrorGs[i]!.rotation.z = a;
        const pm = pxMats[i]!;
        pm.color.copy(OFF).lerp(ON, w);
        pm.emissive.copy(ON);
        pm.emissiveIntensity = 0.9 * w;
        if (stage >= 2) continue;
        // 거울 칩 단계는 칩에 다가가 빛 점이 거울을 가리므로, 노란 테가 있는 세로 줄(거울 6개)의 빛만 그린다(notes 에 적음)
        if (stage === 1 && c !== K.SEL[1]) continue;
        const m = K.frontCenter(a, r);
        const z = K.mirrorZ(c);
        if (stage === 1) {
          if (w >= 1 && onR < 0) {
            onR = r;
            tipRayOn.position.set(m[0] + 0.75, m[1], z);
          }
          if (w <= 0) {
            offR = r;
            const ro = K.reflect(a);
            tipRayOff.position.set(m[0] + 0.45 * ro[0], m[1] + 0.45 * ro[1], z);
          }
        }
        const s0 = K.windowStart(m);
        seg(s0[0], s0[1], z, m[0], m[1], z, 8, tm);
        if (w >= 1) {
          const rr = K.reflect(a);
          const h = Math.hypot(m[1] - K.LENS[1], z);
          const p1 = (xf: number): [number, number] => {
            const s = (xf - m[0]) / rr[0];
            return [m[0] + s * rr[0], m[1] + s * rr[1]];
          };
          const f = p1(K.lensFront(h));
          const b = p1(K.lensBack(h));
          const e = K.pixelFront(5 - r, 5 - c);
          seg(m[0], m[1], z, f[0], f[1], z, 8, tm);
          seg(b[0], b[1], z, e[0], e[1], e[2], 4, tm);
        } else if (w <= 0) {
          const rr = K.reflect(a);
          const hit = K.absorberHit(m, rr);
          seg(m[0], m[1], z, hit[0], hit[1], z, 8, tm);
        }
      }
    }
    rays.count = used;
    rays.instanceMatrix.needsUpdate = true;

    // 2단계: 확대 거울
    const ws = wCur[selIdx]!;
    const as = K.alphaOf(ws);
    cellMirrorG.rotation.z = as;
    const upCharged = ws >= 0.5;
    elecMats[0]!.emissive.copy(CHARGED);
    elecMats[0]!.emissiveIntensity = upCharged ? 0.8 : 0;
    elecMats[1]!.emissive.copy(CHARGED);
    elecMats[1]!.emissiveIntensity = upCharged ? 0 : 0.8;
    const pb = K.cellBack(as, upCharged ? 0.4 : -0.4);
    pull.grp.position.set(pb[0], pb[1], 0.3);
    pull.grp.rotation.y = Math.PI;
    tipPull.position.set(pb[0] - PULL_LEN / 2, pb[1], 0.3);
    if (stage === 2) {
      const mc = K.cellFront(as);
      let n = 0;
      const put = (ax: number, ay: number, bx: number, by: number): void => {
        for (let j = 0; j < 10; j++) {
          const f = K.dotAt(tm, j, 10);
          M4.makeTranslation(ax + (bx - ax) * f, ay + (by - ay) * f, 0);
          cellRays.setMatrixAt(n++, M4);
        }
      };
      put(mc[0] + 1.6 * K.U[0], mc[1] + 1.6 * K.U[1], mc[0], mc[1]);
      const settled = ws >= 1 || ws <= 0;
      if (settled) {
        const rr = K.reflect(as);
        put(mc[0], mc[1], mc[0] + 1.5 * rr[0], mc[1] + 1.5 * rr[1]);
      }
      cellRays.count = n;
      cellRays.instanceMatrix.needsUpdate = true;
    }

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      switch (def.dyn) {
        case 'elecUp':
          vis = vis && upCharged;
          break;
        case 'elecLow':
          vis = vis && !upCharged;
          break;
        case 'stopUp': // 거울이 아래 돌기에 닿아 있으면(그 돌기는 판 뒤로 가려짐) 보이는 위 돌기를 가리킨다
          vis = vis && !upCharged;
          break;
        case 'stopLow':
          vis = vis && upCharged;
          break;
        case 'toLens':
          vis = vis && ws >= 1;
          break;
        case 'toAbs':
          vis = vis && ws <= 0;
          break;
        case 'pull':
          w.position.set(def.pos[0], pb[1], def.pos[2]);
          break;
        case 'rayOn': // 렌즈로 가는 빛줄기와 같은 높이 오른쪽
          vis = vis && onR >= 0;
          w.position.set(tipRayOn.position.x + 0.3, tipRayOn.position.y + 0.03, def.pos[2]);
          break;
        case 'rayOff': // 흡수판으로 가는 빛줄기의 오른쪽 아래
          vis = vis && offR >= 0;
          w.position.set(tipRayOff.position.x + 0.45, Math.max(1.2, tipRayOff.position.y - 0.1), def.pos[2]); // 아래로 잘리지 않게
          break;
        default:
          break;
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'duty') return;
    startBlend();
    duty = K.clamp(v, 0, 100);
    manual = true;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const ws = wNow(K.SEL[0], K.SEL[1]);
    const label = ws >= 0.9999 ? '켜짐(+12°)' : ws <= 0.0001 ? '꺼짐(−12°)' : '기우는 중';
    out.push({ label: '고른 거울', value: label });
    let cnt = 0;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (wNow(r, c) >= 0.9999) cnt++;
    out.push({ label: '켜진 거울', value: `${cnt}/36개` });
    if (manual) {
      out.push({ label: '켜 둔 시간', value: `${Math.round(duty)}%` });
      out.push({ label: '눈에 보이는 밝기(고른 점)', value: `${Math.round(duty)}%` });
    }
    const principle = [
      '거울 하나가 화면의 점 하나예요. 빛을 렌즈로 보내면 밝은 점, 빛을 흡수판으로 버리면 어두운 점이 돼요.',
      '들어오는 빛은 칩에서 24° 기울어 와요. 거울이 +12° 기울면 빛이 곧게 렌즈로, −12° 기울면 48° 아래의 흡수판으로 가요.',
      '한쪽 전극에 전기를 띠게 하면 거울 끝이 끌려 내려가요. 경첩이 비틀리며 거울이 기울고, 멈춤 돌기에 닿아 늘 같은 각에서 멈춰요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '연노랑 점은 빛이 지나는 길이에요. 노란 테는 고른 거울과 그 거울의 화면 점이고, 빨간 전극은 전기를 띤 쪽, 빨간 화살표는 전극이 거울을 끌어당기는 힘이에요.' });
    if (manual) out.push({ label: '메모', value: '조작하는 동안 노란 테의 거울만 1초에 한 번 깜박이고, 나머지 35개는 테두리 그림에 멈춰요. 고른 점은 켜 둔 시간만큼만 밝아요. 실제로는 1초에 수천 번 깜박여 눈에는 그 비율만큼의 밝기(50%면 반쯤 밝은 점)로 보여요.' });
    out.push({ label: '메모', value: '실제 거울은 머리카락보다 훨씬 작고 한 칩에 수십만 개가 넘어요. 36개만 아주 크게 그렸어요. 「거울 하나」에서는 거울 하나를 그보다 약 10배 더 크게 그렸어요.' });
    out.push({ label: '메모', value: '실제 거울은 1초에 수천 번 넘게 바뀌고, 눈은 켜진 시간의 비율을 밝기로 느껴요. 화면에서는 아주 느리게 바꿨고, 기우는 짧은 동안(0.12초)에는 나가는 빛을 그리지 않았어요.' });
    out.push({ label: '메모', value: '보기 쉽게 거울이 가로 축으로 기울게 그렸어요(실제로는 대각선 축이 흔해요). 색을 만드는 장치·프리즘·유리 창·회로는 뺐어요. 렌즈는 빛을 모아 상을 뒤집어 맺지만, 빛은 곧은 선으로 그렸어요.' });
    if (stage === 0) out.push({ label: '메모', value: '램프의 빛은 칩 쪽을 향한 밝은 유리 창에서 나와요(앞에서 보면 램프 왼쪽 아래의 밝은 띠). 빛 점은 거울 36개가 만든 빛줄기 36개를 모두 그렸어요.' });
    if (stage === 1) out.push({ label: '메모', value: '빛은 거울 36개에 모두 닿지만, 점이 거울을 가리지 않게 노란 테가 있는 세로 한 줄(거울 6개)의 빛만 그렸어요.' });
    if (stage === 2) out.push({ label: '메모', value: '거울 하나의 속을 크게 보이려고 칩·램프·렌즈·화면·흡수판은 숨겼어요. 비틀리는 경첩은 가운데의 거울 기둥만 도는 것으로 간단히 그렸어요. 거울이 닿은 멈춤 돌기는 거울 판 뒤에 가려져서, 이름표는 반대쪽의 보이는 돌기를 가리켜요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '빛의 길', hint: '램프의 빛이 거울 칩에 닿아요. 렌즈로 간 빛만 화면의 밝은 점이 되고, 나머지는 검은 흡수판에서 끝나요.', view: { pos: [0.6, 2.5, 6.2], target: [0.12, 1.68, 0] } },
      { id: 'mirrors', label: '거울 칩', hint: '거울마다 위나 아래로 기울어요. 위로 기운 거울의 빛은 렌즈로, 아래로 기운 거울의 빛은 흡수판으로 가요.', view: { pos: [-0.25, 2.25, 2.5], target: [-1.12, 1.68, 0.05] } },
      { id: 'cell', label: '거울 하나', hint: '전기를 띤 전극이 거울 끝을 끌어당겨 기울여요. 거울은 멈춤 돌기에 닿아 늘 같은 각에서 멈춰요.', view: { pos: [0.8, 2.15, 4.0], target: [-0.15, 1.65, 0] } }
    ],
    setStage,
    controls: [{ id: 'duty', label: '밝기 (켜 둔 시간)', min: 0, max: 100, step: 10, value: 50, unit: '%' }],
    presets: [
      { label: '꺼짐', values: { duty: 0 } },
      { label: '반 밝기', values: { duty: 50 } },
      { label: '켜짐', values: { duty: 100 } }
    ],
    setControl,
    resetControls(): void {
      startBlend();
      duty = 50;
      manual = false;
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
    view: { pos: [0.6, 2.5, 6.2], target: [0.12, 1.68, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
