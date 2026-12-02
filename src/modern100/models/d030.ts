// 030 기계식 자판 스위치 — 평소에는 누름대의 턱이 판을 밀어 접점을 떼어 놓고, 누르면 턱이 비켜나 판이 탄성으로 돌아와 접점이 닿는다.
// 설계표 docs/modern100-sheets/030.md · 식은 kit/k030.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 7 초, 조작 없음).
// 판은 위쪽 띠의 아랫면에서 매달리고 +θ( rotation.z )이면 아래 끝이 오른쪽으로 간다(떨어짐).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k030';
import { boxGeo, boxMesh, cylGeo, cylMesh, named, rboxMesh } from '../kit/k001b';
import { arrowGeo, pathAt, tubeGeo } from '../kit/k007';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 화살표(+y 로 뻗음, 회전으로 방향). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const m = mesh(arrowGeo(len), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 8;
  grp.add(m);
  grp.rotation.z = Math.PI; // 기본: 아래(누르는 힘)
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD030(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBody = plastic(0xc5d0d8);
  const matCover = paint(0x4f7f97);
  const matKeyCap = paint(0xf4f1e6);
  const matPusher = paint(0xd8432f);
  const matPad = paint(0xa81f1f);
  const matFixed = paint(0x2f7fd8);
  const matLeaf = paint(0xf08c1e);
  const matMetal = paint(0xb98a4a);
  const matTip = paint(0xe8c020);
  const matBoard = plastic(0x2f8a52);
  const matWire = plastic(0xc9793a);
  const matBlack = plastic(0x39434d);
  const matLamp = paint(0x56616a);
  matLamp.emissive.set(0x2fae5a);
  matLamp.emissiveIntensity = 0;

  // ───────────── 늘 보이는 것(frame) ─────────────
  const frame = new THREE.Group();
  frame.name = 'frame';
  g.add(frame);
  const matBoardLegs = matBlack;
  frame.add(
    named(mesh(merge([boxGeo(-1.12, -1.0, 0.178, 0.502, -0.25, 0.12), boxGeo(1.84, 1.94, 0.178, 0.502, -0.25, 0.12)]), matBoardLegs), 'boardLegs')
  );
  frame.add(boxMesh(-1.15, 1.95, 0.5, 0.56, -0.28, 0.16, matBoard, 'circuitBoard'));
  frame.add(boxMesh(-1.05, 1.05, 0.558, 2.1, -0.28, -0.22, matBody, 'caseBack'));
  frame.add(boxMesh(-1.05, 1.05, 0.558, 0.66, -0.22, 0.22, matBody, 'caseFloor'));
  frame.add(named(mesh(merge([boxGeo(-1.05, -0.97, 0.66, 2.02, -0.22, 0.22), boxGeo(0.97, 1.05, 0.66, 2.02, -0.22, 0.22)]), matBody), 'caseWalls'));
  frame.add(named(mesh(merge([boxGeo(-1.05, -0.16, 2.02, 2.1, -0.22, 0.22), boxGeo(0.16, 1.05, 2.02, 2.1, -0.22, 0.22)]), matBody), 'caseTop'));
  frame.add(rboxMesh(1.38, 1.92, 0.558, 1.3, -0.25, 0.1, 0.04, matBlack, 'signalBox'));
  frame.add(cylMesh('z', 0.09, 0.09, 0.17, 1.65, 1.08, matLamp, 'signalLamp', 24));
  frame.add(
    named(
      mesh(
        merge([
          tubeGeo(
            [
              [0.4, 0.3, 0],
              [1.8, 0.3, 0],
              [1.8, 0.5, 0]
            ],
            0.016
          ),
          tubeGeo(
            [
              [0.84, 0.4, 0],
              [1.5, 0.4, 0],
              [1.5, 0.5, 0]
            ],
            0.016
          )
        ]),
        matWire
      ),
      'boardPaths'
    )
  );
  const boxPath = named(
    mesh(
      tubeGeo(
        [
          [1.5, 0.56, 0.11],
          [1.5, 1.08, 0.11],
          [1.8, 1.08, 0.11],
          [1.8, 0.56, 0.11]
        ],
        0.016
      ),
      matWire
    ),
    'boxPath'
  );
  frame.add(boxPath);

  // 0단계에만 보이는 앞덮개
  const frontCover = boxMesh(-1.05, 1.05, 0.558, 2.1, 0.22, 0.28, matCover, 'frontCover');
  g.add(frontCover);

  // ───────────── 1·2단계 고정 부품(innards) ─────────────
  const innards = new THREE.Group();
  innards.name = 'innards';
  g.add(innards);
  innards.add(cylMesh('y', 0.06, 0.65, 1.16, 0, 0, matBody, 'springPost'));
  innards.add(cylMesh('y', 0.03, 0.284, 0.66, 0.4, 0, matMetal, 'fixedPin'));
  innards.add(boxMesh(0.38, 0.42, 0.65, 0.84, -0.08, 0.08, matFixed, 'fixedContact'));
  innards.add(cylMesh('x', 0.03, 0.41, 0.47, 0.79, 0, matTip, 'fixedTip'));
  innards.add(
    named(
      mesh(
        merge([
          boxGeo(0.82, 0.86, 0.65, 1.96, -0.08, 0.08),
          boxGeo(0.5, 0.83, 1.93, 1.96, -0.1, 0.1),
          cylGeo('y', 0.03, 0.384, 0.66, 0.84, 0)
        ]),
        matMetal
      ),
      'leafPost'
    )
  );

  // ───────────── 움직이는 접점 판 ─────────────
  const leafG = new THREE.Group();
  leafG.name = 'leaf';
  g.add(leafG);
  // 휘는 윗부분: 상자 지오메트리 24칸, 매 프레임 꼭짓점만 고쳐 쓴다(가운데 선 ± 법선×0.015, z ±0.10)
  const flexGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array((K.FLEX_N + 1) * 4 * 3);
    flexGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const idx: number[] = [];
    for (let i = 0; i < K.FLEX_N; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (const [p, q] of [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0]
      ] as const) {
        idx.push(a + p, a + q, b + q, a + p, b + q, b + p);
      }
    }
    const e = K.FLEX_N * 4;
    idx.push(0, 1, 2, 0, 2, 3, e, e + 3, e + 2, e, e + 2, e + 1);
    flexGeo.setIndex(idx);
  }
  const leafFlex = named(mesh(flexGeo, matLeaf), 'leafFlex');
  leafFlex.frustumCulled = false;
  leafG.add(leafFlex);

  const flexPts: number[] = new Array((K.FLEX_N + 1) * 2).fill(0);
  const leafLower = new THREE.Group();
  leafLower.name = 'leafLower';
  leafG.add(leafLower);
  leafLower.add(boxMesh(-0.015, 0.015, -K.LOWER_LEN, 0, -0.1, 0.1, matLeaf, 'leafStrip'));
  {
    const bumpGeo = extrude(annularSector(0.04, K.BUMP_R, 64.6 * (Math.PI / 180), 295.4 * (Math.PI / 180)), 0.2);
    bumpGeo.translate(K.BUMP_C[0], K.BUMP_C[1], 0);
    leafLower.add(named(mesh(bumpGeo, matLeaf), 'leafBump'));
  }
  leafLower.add(cylMesh('x', 0.03, -0.045, 0.005, -0.85, 0, matTip, 'movingTip'));

  /** θ 로 판을 그린다: 윗부분 꼭짓점 고치기 + 아랫부분 그룹 자리·회전 */
  const flexPos = flexGeo.getAttribute('position') as THREE.BufferAttribute;
  const drawLeaf = (th: number): void => {
    K.flexCenterline(th, flexPts);
    for (let i = 0; i <= K.FLEX_N; i++) {
      const xi = i / K.FLEX_N;
      const a = th * (2 * xi - xi * xi);
      const nx = Math.cos(a) * 0.015;
      const ny = Math.sin(a) * 0.015;
      const cx = flexPts[2 * i]!;
      const cy = flexPts[2 * i + 1]!;
      flexPos.setXYZ(i * 4, cx + nx, cy + ny, 0.1);
      flexPos.setXYZ(i * 4 + 1, cx - nx, cy - ny, 0.1);
      flexPos.setXYZ(i * 4 + 2, cx - nx, cy - ny, -0.1);
      flexPos.setXYZ(i * 4 + 3, cx + nx, cy + ny, -0.1);
    }
    flexPos.needsUpdate = true;
    flexGeo.computeVertexNormals();
    leafLower.position.set(flexPts[K.FLEX_N * 2]!, flexPts[K.FLEX_N * 2 + 1]!, 0);
    leafLower.rotation.z = th;
  };

  // ───────────── 누름대 ─────────────
  const stemOuter = new THREE.Group();
  stemOuter.name = 'stemOuter';
  g.add(stemOuter);
  stemOuter.add(boxMesh(-0.14, 0.14, 2.01, 2.69, -0.14, 0.14, matPusher, 'pusher'));
  stemOuter.add(rboxMesh(-0.9, 0.9, 2.68, 3.08, -0.28, 0.45, 0.1, matKeyCap, 'keyCap'));

  const stemInner = new THREE.Group();
  stemInner.name = 'stemInner';
  g.add(stemInner);
  stemInner.add(
    named(
      mesh(
        merge([
          boxGeo(-0.24, 0.24, 1.72, 2.02, -0.16, 0.16),
          boxGeo(-0.24, -0.17, 1.3, 1.73, -0.1, 0.1),
          boxGeo(0.17, 0.24, 1.3, 1.73, -0.1, 0.1)
        ]),
        matPusher
      ),
      'stemBody'
    )
  );
  {
    const padGeo = extrude(
      shapeFrom([
        [0.23, 1.46],
        [0.45, 1.46],
        [0.45, 1.686],
        [0.38, 1.786],
        [0.38, 1.98],
        [0.23, 1.98]
      ]),
      0.2
    );
    stemInner.add(named(mesh(padGeo, matPad), 'stemPad'));
  }

  // ───────────── 글쇠 용수철 ─────────────
  const keySpring = coilSpring('keySpring', 7, 0.11, 0.015, 0x2fae5a);
  keySpring.group.name = 'keySpringG';
  keySpring.group.position.set(0, 0.66, 0);
  keySpring.group.rotation.z = Math.PI / 2;
  g.add(keySpring.group);

  // ───────────── 전류 점 ─────────────
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0xffd23a, 1.4), K.DOTS_N);
  dots.name = 'keyDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ───────────── 힘 화살표 ─────────────
  const pressArrow = makeArrow(0.34, 0x7a4fd0, 'pressArrow'); // 아래
  const pressArrow2 = makeArrow(0.26, 0x7a4fd0, 'pressArrow2'); // 아래
  const springArrow = makeArrow(0.3, 0x2fae5a, 'springArrow'); // 아래 → 위
  springArrow.rotation.z = 0;
  const padArrow = makeArrow(0.2, 0xe02f2f, 'padArrow'); // 아래 → 오른쪽
  padArrow.rotation.z = -Math.PI / 2;
  const leafArrow = makeArrow(0.2, 0xf08c1e, 'leafArrow'); // 아래 → 왼쪽
  leafArrow.rotation.z = Math.PI / 2;
  g.add(pressArrow, pressArrow2, springArrow, padArrow, leafArrow);

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    /** y 에 더할 d 계수(0 = 고정) */
    dy: number;
    x: number;
    y: number;
    z: number;
    target: string;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '글쇠 덮개', dy: 1, x: 1.32, y: 2.88, z: 0.1, target: 'keyCap' },
    { stage: 0, text: '스위치 몸통', dy: 0, x: -1.02, y: 1.25, z: 0.35, target: 'frontCover' },
    { stage: 0, text: '회로판', dy: 0, x: -0.75, y: 0.3, z: 0.25, target: 'circuitBoard' },
    { stage: 0, text: '신호 표시등', dy: 0, x: 1.65, y: 1.62, z: 0.1, target: 'signalLamp' },
    { stage: 1, text: '글쇠 덮개', dy: 1, x: 1.32, y: 2.88, z: 0.1, target: 'keyCap' },
    { stage: 1, text: '누름대', dy: 0.6, x: -0.6, y: 1.86, z: 0.1, target: 'stemBody' },
    { stage: 1, text: '글쇠 용수철', dy: 0, x: -0.62, y: 0.95, z: 0.15, target: 'keySpringEnd' },
    { stage: 1, text: '움직이는 접점 판', dy: 0, x: 1.4, y: 1.84, z: 0.1, target: 'leafStrip' },
    { stage: 1, text: '고정 접점', dy: 0, x: 0.42, y: 0.42, z: 0.2, target: 'fixedContact' },
    { stage: 1, text: '회로판', dy: 0, x: -0.85, y: 0.34, z: 0.2, target: 'circuitBoard' },
    { stage: 1, text: '신호 표시등', dy: 0, x: 1.65, y: 1.46, z: 0.1, target: 'signalLamp' },
    { stage: 2, text: '누름대', dy: 0.5, x: -0.08, y: 1.86, z: 0.25, target: 'stemBody' },
    { stage: 2, text: '누름대의 턱', dy: 0.5, x: 0.04, y: 1.38, z: 0.25, target: 'stemPad' },
    { stage: 2, text: '판의 돌기', dy: 0, x: 1.12, y: 1.62, z: 0.1, target: 'leafBump' },
    { stage: 2, text: '움직이는 접점 판', dy: 0, x: 1.1, y: 1.02, z: 0.1, target: 'leafStrip' },
    { stage: 2, text: '고정 접점', dy: 0, x: 0.02, y: 0.6, z: 0.2, target: 'fixedTip' },
    { stage: 2, text: '신호 표시등', dy: 0, x: 1.65, y: 1.47, z: 0.1, target: 'signalLamp' }
  ];
  const TAG_SCALE = [0.7, 0.6, 0.42];
  const tagWraps: THREE.Group[] = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(TAG_SCALE[d.stage]!, TAG_SCALE[d.stage]!, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { p: 0, d: 0, th: 0, on: false };
  // 조작(누름 깊이, mm). 값은 같은 d·θ 식과 같은 부품을 움직인다(d = mm × 0.14).
  let manual = false;
  const MM_PER_D = 0.14;
  let ctlMm = 0;
  let dirMan = 0; // 마지막 조작 방향(+1 누름, −1 놓음)
  let tauMan = 0; // 조작 중 흐른 시간(전류 점)
  let offTau = 0; // 자동으로 돌아올 때 점이 튀지 않게 하는 어긋남
  const TAU_PERIOD = K.DOT_SP / K.DOT_V; // 이만큼 어긋나도 점의 무늬는 같다
  const tmpM = new THREE.Matrix4();
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const tmpP: [number, number] = [0, 0];
  const tmpQ3: [number, number, number] = [0, 0, 0];

  const apply = (): void => {
    const p = K.mod(tm, K.T);
    const d = manual ? Math.min(K.D_MAX, Math.max(0, ctlMm * MM_PER_D)) : K.dOf(p);
    const th = K.thetaOf(d);
    const on = K.onOf(d);
    cur.p = p;
    cur.d = d;
    cur.th = th;
    cur.on = on;

    stemOuter.position.y = -d;
    stemInner.position.y = -d;
    keySpring.set(1.06 - d);
    drawLeaf(th);

    // 표시등
    matLamp.color.set(on ? 0x3ad66a : 0x56616a);
    matLamp.emissiveIntensity = on ? 1.6 : 0;

    // 전류 점(판을 따라가는 구간 포함)
    if (stage >= 1) {
      const tau = manual ? tauMan : K.flowTau(p) + offTau;
      for (let i = 0; i < K.DOTS_N; i++) {
        const q = K.dotArc(i, tau);
        // 접점이 떨어져 있으면 틈 안에 점이 있을 수 없다(조작으로 멈춘 점이 틈에 걸릴 때)
        if (!on && q >= K.GAP_A && q <= K.GAP_B) {
          dots.setMatrixAt(i, zeroM);
          continue;
        }
        let x = 0;
        let y = 0;
        let z = 0.13;
        {
          pathAt(K.ELEC_PATH, q, tmpQ3);
          x = tmpQ3[0];
          y = tmpQ3[1];
          z = tmpQ3[2];
          // ‖ 뒤부터 (0.515, 1.93)까지는 판을 따라간다
          if (q > K.GAP_B && q < K.LEAF_B) {
            if (y <= 1.64) {
              K.lowerAt(x - 0.515, y - 1.64, th, tmpP);
              x = tmpP[0];
              y = tmpP[1];
            } else {
              K.flexAt((1.93 - y) / K.FLEX_LEN, th, tmpP);
              x = tmpP[0];
              y = tmpP[1];
              z = 0.13;
            }
          }
        }
        tmpM.makeTranslation(x, y, z);
        dots.setMatrixAt(i, tmpM);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 화살표
    const pressing = manual ? d > 0.0005 : p >= 0.7 && p <= 4.2;
    pressArrow.visible = stage <= 1 && pressing;
    pressArrow.position.set(0, 3.08 - d, 0.46);
    pressArrow2.visible = stage === 2 && pressing;
    pressArrow2.position.set(-0.1, 2.02 - d, 0.18);
    springArrow.visible = stage === 1 && (manual ? d > 0.0005 : p >= 1.0 && p <= 6.2);
    springArrow.position.set(0, 1.72 - d, 0.2);
    padArrow.visible = stage === 2 && d < 0.19;
    padArrow.position.set(0.45, 1.52, 0.12);
    leafArrow.visible = stage === 2 && (manual ? dirMan >= 0 : p < 3) && d >= 0.19 && !on;
    if (leafArrow.visible) {
      K.lowerAt(0.015, -0.7, th, tmpP);
      leafArrow.position.set(tmpP[0], tmpP[1], 0.12);
    }

    // 이름표(d 가 든 자리는 매 프레임)
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      tagWraps[i]!.visible = t.stage === stage;
      if (t.dy > 0) tagWraps[i]!.position.y = t.y - t.dy * d;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    boxPath.visible = stage >= 1;
    frontCover.visible = stage === 0;
    innards.visible = stage >= 1;
    leafG.visible = stage >= 1;
    stemInner.visible = stage >= 1;
    keySpring.group.visible = stage >= 1;
    dots.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const f1 = (v: number): string => v.toFixed(1);
  const notes = (): MovementNote[] => {
    const p = cur.p;
    const now = manual
      ? cur.d <= 0.0005
        ? '안 누름(턱이 판을 밀고 있음)'
        : cur.d < 0.19
          ? '누름대 이동 중(턱이 판을 밀고 있어 접점은 떨어져 있음)'
          : !cur.on
            ? '턱이 비켜나는 중(판이 움직이는 중, 접점은 아직 떨어져 있음)'
            : cur.d < K.D_MAX - 0.0005
              ? '접점이 닿아 신호가 켜져 있음'
              : '끝까지 누름(신호는 켜져 있음)'
      : p < 1
        ? '안 누름(턱이 판을 밀고 있음)'
        : p < 1.78
          ? '누르는 중(접점은 아직 떨어져 있음)'
          : p < 2.0
            ? '턱이 비켜나 판이 돌아오는 중'
            : p < 3
              ? '계속 누르는 중(신호는 이미 켜짐)'
              : p < 4.2
                ? '끝까지 누름'
                : p < 5.2
                  ? '손을 놓아 올라오는 중(아직 닿아 있음)'
                  : p < 5.42
                    ? '턱이 판을 밀어 접점을 떼는 중'
                    : p < 6.2
                      ? '계속 올라오는 중(접점은 떨어져 있음)'
                      : '안 누름(턱이 판을 밀고 있음)';
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: now });
    out.push({ label: '누른 거리', value: `약 ${f1(cur.d / 0.14)}mm` });
    out.push({ label: '작동점', value: '약 2mm(전체 약 4mm)' });
    out.push({ label: '접점', value: cur.on ? '닿음' : '떨어짐' });
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '누름대를 누르면 턱이 금속 판에서 비켜나요. 판이 탄성으로 돌아와 접점에 닿으면 전기가 흐르고 신호가 켜져요'
          : '평소에는 턱이 판을 밀어 두어요. 턱이 비켜나면 손이 아니라 판의 탄성이 두 접점을 닿게 해요'
    });
    out.push({ label: '메모', value: '약 14배 크게 그렸어요. 판이 벌어지는 거리와 판의 두께는 더 크게 그렸어요. 작동점과 전체 거리는 제품마다 달라요' });
    out.push({ label: '메모', value: '여기서는 누르는 동안 걸리는 느낌이 없는 방식이에요. 누름대 다리에 튀어나온 곳을 두어 걸리는 느낌을 내거나, 딸깍 소리를 내는 부품을 따로 넣은 것도 있어요' });
    out.push({ label: '메모', value: '금속 접점 대신 빛이나 자석을 쓰는 스위치도 있어요. 전류가 흐르는 방향은 한쪽으로만 그렸고, 전원은 신호 상자 안에 있다고 보았어요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '글쇠를 누르는 동안 오른쪽 표시등을 보세요. 끝까지 누르기 전에 켜져요.', view: { pos: [1.15, 2.35, 4.95], target: [0.4, 1.66, 0] } },
      { id: 'inside', label: '속 보기', hint: '평소에는 빨간 턱이 주황색 판을 밀고 있어요. 누르면 판이 어떻게 되는지 보세요.', view: { pos: [0.4, 2.0, 4.85], target: [0.4, 1.64, 0] } },
      { id: 'contact', label: '턱과 접점', hint: '턱이 비켜나면 판이 돌아와 노란 두 접점이 닿아요. 전류가 흐르기 시작하는 순간을 보세요.', view: { pos: [0.8, 1.36, 2.75], target: [0.8, 1.26, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름 깊이', min: 0, max: 4, step: 0.1, value: 0, unit: 'mm' }],
    presets: [
      { label: '떼기', values: { press: 0 } },
      { label: '살짝', values: { press: 1.5 } },
      { label: '신호까지', values: { press: 2 } },
      { label: '끝까지', values: { press: 4 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      const nv = Math.min(4, Math.max(0, v));
      if (!manual) {
        // 자동 움직임의 지금 전류 점 자리를 이어받는다
        tauMan = K.flowTau(K.mod(tm, K.T)) + offTau;
        manual = true;
        dirMan = 0;
      } else if (nv !== ctlMm) dirMan = nv > ctlMm ? 1 : -1;
      ctlMm = nv;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 자동으로 돌아올 때 전류 점이 튀지 않게 어긋남을 저장한다
      offTau = K.mod(tauMan - K.flowTau(K.mod(tm, K.T)), TAU_PERIOD);
      manual = false;
      ctlMm = 0;
      dirMan = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (manual && cur.on) tauMan = K.mod(tauMan + dt * speed, TAU_PERIOD);
      apply();
    },
    view: { pos: [1.15, 2.35, 4.95], target: [0.4, 1.66, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
