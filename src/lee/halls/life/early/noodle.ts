// life-noodle 「국수 뽑기」: 실물 크기 작은 국수 공장(밀가루 통 → 반죽기 → 롤러 셋 → 칼날 롤러 → 건조기)이 한 줄로 서고, 벨트 위로 반죽이 흘러
// 얇아지고 가락이 되고 마른다. 체험은 가운데 롤러 한 쌍의 간격을 직접 정해 반죽을 여러 번 나누어 얇게 펴고(한 번에 너무 좁히면 찢어짐),
// 칼날 롤러 홈 간격을 골라 썰고, 건조기에서 말려 물기가 줄어드는 눈금을 본다. 눈금·두께는 모형 값이라 숫자를 쓰지 않는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, type TagItem, clamp01, lerp, light } from '../common';
import { EARLY } from '../data';
import { Demo, Tweens, demoButton, ease, focusEarly, head, tail } from './ui';
import { ItemFlow, UNIT_BOX, beltLoop, box, cylV, cylX, cylZ, pipeCurve, rodBetween, stand, stripeTex } from './lib';

export const NOODLE_STATION: [number, number] = [-11.4, -8.3];
const Z = -10.3;
const TOP = 0.914; // 벨트 윗면 높이
const RX = [-12.6, -11.4, -10.2]; // 롤러 세 쌍
const R_GAP = [0.06, 0.035, 0.018]; // 평소 간격(모형)
const R_R = 0.1;
const CUT_X = -8.0;
const DRY_X0 = -6.4;
const DRY_X1 = -3.2;
const LANE_A = Z - 0.17; // 공장 줄 가운데 물건
const LANE_B = Z + 0.17; // 체험 반죽 줄

export function buildNoodle(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.noodle;
  const G = EARLY.tags;
  const S = c.statics;
  const dough = c.P.get('lf:dough', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
  const strandTex = [stripeTex(256, 64, 40, '#e7d49a', '#c9b070'), stripeTex(256, 64, 24, '#e7d49a', '#c9b070'), stripeTex(256, 64, 13, '#e7d49a', '#c9b070')];
  const strandMat = c.P.get('lf:strand', () => new THREE.MeshStandardMaterial({ map: strandTex[1]!, color: 0xffffff, roughness: 0.8 }));

  // ── 받침과 벨트 ──
  stand(c, S, -13.9, -2.8, Z, 0.9, 0.7);
  beltLoop(c, S, -13.8, -2.9, Z, 0.8, 0.7, 0.09);
  c.kit.collider.addBox(-8.35, Z, 5.7, 0.6);

  // ── 밀가루 통(깔때기) + 내리막 관 ──
  const hx = -17.4;
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.42, 0.42]) box(S, c.M.iron, 0.09, 1.75, 0.09, hx + sx, 0.875, Z + sz);
  box(S, c.M.iron, 1.0, 0.07, 1.0, hx, 1.75, Z);
  cylV(S, c.M.paintGreen, 0.58, 0.12, 0.85, hx, 2.2, Z, 28);
  cylV(S, c.M.paintGreen, 0.6, 0.58, 0.12, hx, 2.68, Z, 28);
  const flourTop = new THREE.Mesh(new THREE.CircleGeometry(0.54, 28), c.M.flour);
  flourTop.rotation.x = -Math.PI / 2;
  flourTop.position.set(hx, 2.735, Z);
  S.add(flourTop);
  box(S, c.M.sack, 0.62, 0.2, 0.38, hx - 0.9, 0.1, Z - 0.9);
  box(S, c.M.sack, 0.62, 0.2, 0.38, hx - 0.9, 0.3, Z - 0.9);
  box(S, c.M.sack, 0.62, 0.2, 0.38, hx - 0.8, 0.1, Z + 0.95);
  rodBetween(S, c.M.steel, [hx, 1.75, Z], [-14.7, 1.62, Z], 0.075, 10);
  c.kit.collider.addBox(hx, Z, 0.7, 0.7);
  const flourDots = new FlowDots(pipeCurve([[hx, 1.72, Z], [-15.8, 1.68, Z], [-14.75, 1.6, Z]]), { count: 12, color: 0xf3ecd9, size: 0.07, speed: 0.9 });
  c.kit.root.add(flourDots);

  // ── 반죽기(수평 통 + 날개 두 축) ──
  const mx = -14.7;
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.42, 0.42]) box(S, c.M.iron, 0.09, 0.98, 0.09, mx + sx, 0.49, Z + sz);
  box(S, c.M.iron, 1.8, 0.07, 1.0, mx, 0.96, Z);
  box(S, c.M.paintGreen, 1.8, 0.5, 0.06, mx, 1.24, Z - 0.46);
  box(S, c.M.paintGreen, 1.8, 0.5, 0.06, mx, 1.24, Z + 0.46);
  box(S, c.M.paintGreen, 0.06, 0.5, 0.9, mx - 0.87, 1.24, Z);
  box(S, c.M.paintGreen, 0.06, 0.5, 0.9, mx + 0.87, 1.24, Z);
  box(S, c.M.paintGreen, 1.74, 0.04, 0.9, mx, 1.0, Z);
  box(S, c.M.paintRed, 0.5, 0.45, 0.45, mx - 1.2, 0.6, Z + 0.0); // 전동기
  cylX(S, c.M.steel, 0.05, 0.4, mx - 0.98, 1.24, Z - 0.2, 10);
  c.kit.collider.addBox(mx - 0.1, Z, 1.15, 0.6);
  const doughMass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), dough);
  doughMass.scale.set(0.72, 0.22, 0.38);
  doughMass.position.set(mx, 1.14, Z);
  doughMass.material = c.P.get('lf:doughBall', () => new THREE.MeshStandardMaterial({ color: 0xe8d6a2, roughness: 0.85 }));
  c.kit.root.add(doughMass);
  const paddles: THREE.Group[] = [];
  for (const dz of [-0.17, 0.17]) {
    const pg = new THREE.Group();
    cylX(pg, c.M.steel, 0.025, 1.7, 0, 0, 0, 8);
    for (let k = 0; k < 4; k++) {
      const bl = box(pg, c.M.steel, 0.1, 0.26, 0.035, -0.6 + k * 0.4, 0, 0);
      bl.position.y = 0.13 * (k % 2 ? 1 : -1);
      bl.rotation.x = (k % 2 ? 1 : -1) * 0.5;
    }
    mergeStatic(pg);
    pg.position.set(mx, 1.2, Z + dz);
    c.kit.root.add(pg);
    paddles.push(pg);
  }

  // ── 롤러 세 쌍 ──
  const topRollers: THREE.Mesh[] = [];
  const rollerMat = c.M.steel;
  RX.forEach((rx, i) => {
    for (const sz of [-0.46, 0.46]) box(S, c.M.paintGreen, 0.1, 0.7, 0.1, rx, TOP + 0.3, Z + sz);
    box(S, c.M.paintGreen, 0.16, 0.08, 1.08, rx, TOP + 0.66, Z);
    box(S, c.M.paintRed, 0.2, 0.3, 0.22, rx, TOP + 0.4, Z - 0.58);
    cylZ(S, c.M.steel, 0.075, 0.82, rx, 0.8, Z, 20); // 벨트 속 받침 롤러
    const r = new THREE.Mesh(new THREE.CylinderGeometry(R_R, R_R, 0.82, 28), rollerMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(rx, TOP + R_GAP[i]! + R_R, Z);
    c.kit.root.add(r);
    topRollers.push(r);
  });
  c.kit.collider.addBox(-11.4, Z, 1.6, 0.62);

  // ── 칼날 롤러 ──
  for (const sz of [-0.46, 0.46]) box(S, c.M.paintGreen, 0.1, 0.78, 0.1, CUT_X, TOP + 0.34, Z + sz);
  box(S, c.M.paintGreen, 0.16, 0.08, 1.08, CUT_X, TOP + 0.74, Z);
  box(S, c.M.paintRed, 0.2, 0.3, 0.22, CUT_X, TOP + 0.45, Z + 0.58);
  const cutTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 8;
    cv.height = 64;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#cfd5dc';
    g.fillRect(0, 0, 8, 64);
    g.fillStyle = '#4b535c';
    g.fillRect(0, 0, 8, 22);
    const t = new THREE.CanvasTexture(cv);
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const cutMat = new THREE.MeshStandardMaterial({ map: cutTex, metalness: 0.6, roughness: 0.4 });
  const cutter = new THREE.Mesh(new THREE.CylinderGeometry(R_R, R_R, 0.82, 28), cutMat);
  cutter.rotation.x = Math.PI / 2;
  cutter.position.set(CUT_X, TOP + 0.03 + R_R, Z);
  c.kit.root.add(cutter);
  // 빗살(앞면 이빨) 한 줄
  box(S, c.M.steel, 0.03, 0.05, 0.8, CUT_X + 0.12, TOP + 0.03, Z);
  const setCutDensity = (i: number): void => {
    cutTex.repeat.set(1, [14, 9, 5][i]!);
    cutTex.needsUpdate = true;
  };
  setCutDensity(1);

  // ── 건조기(유리 앞면, 안에 팬 셋·가열선·더운 바람) ──
  const dl = DRY_X1 - DRY_X0;
  const dcx = (DRY_X0 + DRY_X1) / 2;
  box(S, c.M.paintGreen, dl, 0.06, 1.56, dcx, 2.38, Z);
  box(S, c.M.paintGreen, dl, 1.4, 0.06, dcx, 1.64, Z - 0.75);
  for (const ex of [DRY_X0, DRY_X1]) {
    box(S, c.M.paintGreen, 0.06, 1.0, 1.56, ex, 1.9, Z);
    box(S, c.M.paintGreen, 0.06, 0.12, 0.5, ex, 1.0, Z - 0.5);
    box(S, c.M.paintGreen, 0.06, 0.12, 0.5, ex, 1.0, Z + 0.5);
  }
  box(S, c.M.iron, dl, 0.05, 0.05, dcx, 0.95, Z + 0.76);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(dl - 0.08, 1.3, 0.02), c.M.glassTank);
  glass.position.set(dcx, 1.64, Z + 0.76);
  c.kit.root.add(glass);
  for (const ey of [1.0, 2.3]) box(S, c.M.steel, dl, 0.05, 0.05, dcx, ey, Z + 0.78);
  for (const ex of [DRY_X0, DRY_X1]) box(S, c.M.steel, 0.05, 1.35, 0.05, ex, 1.65, Z + 0.78);
  const heat = c.P.get('lf:heat', () => new THREE.MeshStandardMaterial({ color: 0xff6a2a, emissive: 0xff5a1a, emissiveIntensity: c.bright ? 1.8 : 3, roughness: 0.5 }));
  for (const hz of [-0.5, 0.5]) box(S, heat, dl - 0.3, 0.035, 0.04, dcx, 1.55, Z + hz);
  const fans: THREE.Group[] = [];
  for (const fx of [dcx - 1.0, dcx, dcx + 1.0]) {
    const f = new THREE.Group();
    cylV(f, c.M.steel, 0.04, 0.04, 0.22, 0, 0.1, 0, 8);
    for (let k = 0; k < 3; k++) {
      const b = box(f, c.M.steel, 0.46, 0.012, 0.12, 0, 0, 0);
      b.rotation.set(0, (k * Math.PI) / 3, 0);
    }
    mergeStatic(f);
    f.position.set(fx, 2.1, Z);
    c.kit.root.add(f);
    fans.push(f);
  }
  const airDots = new FlowDots(pipeCurve([[DRY_X0 + 0.2, 1.95, Z + 0.45], [DCX(0.9), 1.95, Z + 0.45], [DCX(0.9), 1.4, Z], [DRY_X0 + 0.2, 1.4, Z - 0.45]]), { count: 18, color: 0xff9a50, size: 0.06, speed: 0.7, opacity: 0.8 });
  c.kit.root.add(airDots);
  c.kit.collider.addBox(dcx, Z, dl / 2 + 0.1, 0.9);

  // ── 나온 국수 상자 ──
  box(S, c.M.wood, 0.9, 0.05, 0.7, -2.45, 0.025, Z);
  for (const [dx, dz, ry] of [[-0.4, 0, 0], [0.4, 0, 0], [0, 0.34, Math.PI / 2], [0, -0.34, Math.PI / 2]] as const) {
    const w = box(S, c.M.wood, ry ? 0.9 : 0.05, 0.28, ry ? 0.05 : 0.7, -2.45 + dx, 0.19, Z + dz);
    w.rotation.y = 0;
  }
  const bundleMat = new THREE.MeshStandardMaterial({ map: strandTex[1]!, roughness: 0.8 });
  for (let k = 0; k < 3; k++) box(S, bundleMat, 0.7, 0.07, 0.5, -2.45, 0.1 + k * 0.08, Z + (k - 1) * 0.02);
  c.kit.collider.addBox(-2.45, Z, 0.55, 0.45);

  // ── 흐르는 물건(공장은 늘 돌고 있다) ──
  const bx = UNIT_BOX();
  const mixerCol = 0xe3cf98;
  const flow = new ItemFlow(
    c.kit.root,
    bx,
    [dough, strandMat],
    13,
    -13.55,
    -2.9,
    TOP,
    LANE_A,
    (u) => {
      const x = -13.55 + (-2.9 + 13.55) * u;
      if (x < -12.95) return { sx: 0.22, sy: 0.12, sz: 0.24, col: mixerCol, layer: 0 };
      if (x < -12.0) return { sx: 0.34, sy: R_GAP[0]!, sz: 0.3, col: mixerCol, layer: 0 };
      if (x < -10.8) return { sx: 0.48, sy: R_GAP[1]!, sz: 0.3, col: mixerCol, layer: 0 };
      if (x < CUT_X + 0.1) return { sx: 0.7, sy: R_GAP[2]!, sz: 0.3, col: 0xeedaa6, layer: 0 };
      const dry = clamp01((x - DRY_X0) / (DRY_X1 - DRY_X0));
      return { sx: 0.7, sy: lerp(0.016, 0.012, dry), sz: 0.3, col: new THREE.Color(0xf2e2b0).lerp(new THREE.Color(0xfff2c8), dry).getHex(), layer: 1 };
    },
    0.42
  );

  // ── 체험 반죽 한 장(셋째 줄) ──
  const piece = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), c.P.get('lf:pieceDough', () => new THREE.MeshStandardMaterial({ color: 0xf0dca4, roughness: 0.8 })));
  const pieceStrand = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: strandTex[1]!, roughness: 0.8 }));
  const tornBits = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), c.P.get('lf:pieceTorn', () => new THREE.MeshStandardMaterial({ color: 0xc89a6a, roughness: 0.9 })));
    b.scale.set(0.12 + 0.03 * k, 0.03, 0.1 + 0.02 * k);
    b.position.set((k - 1.5) * 0.15, 0.015, ((k * 5) % 3 - 1) * 0.07);
    b.rotation.y = k * 1.3;
    tornBits.add(b);
  }
  const pieceGroup = new THREE.Group();
  pieceGroup.add(piece, pieceStrand, tornBits);
  c.kit.root.add(pieceGroup);

  // 이름표
  tags.push(
    { text: G.flour, pos: [hx, 2.95, Z + 0.05], yaw: 0, color: 0xe3cf98 },
    { text: G.mixer, pos: [mx, 1.75, Z + 0.55], yaw: 0, color: 0x6fae8a },
    { text: G.rollers, pos: [-11.4, 1.95, Z + 0.55], yaw: 0, color: 0x9aa7b4 },
    { text: G.cutter, pos: [CUT_X, 1.95, Z + 0.55], yaw: 0, color: 0x9aa7b4 },
    { text: G.dryer, pos: [dcx, 2.62, Z + 0.1], yaw: 0, color: 0xff9a50 },
    { text: G.noodleOut, pos: [-2.45, 0.78, Z + 0.55], yaw: 0, color: 0xe7d49a }
  );
  light(c, [-11.4, 5.6, Z + 3.2], [-11.4, 1.0, Z], { intensity: 230, angle: 0.5, lens: 'warm', color: 0xffe2b8, shadow: true });
  light(c, [-5.0, 5.6, Z + 3.2], [-5.0, 1.2, Z], { intensity: 170, angle: 0.5, lens: 'warm', color: 0xffe2b8 });
  light(c, [-16, 5.6, Z + 3], [-16, 1.2, Z], { intensity: 150, angle: 0.5, lens: 'warm', color: 0xffe2b8 });

  // ── 체험 상태 ──
  const tw = new Tweens();
  const demo = new Demo();
  const S0 = 0.12; // 처음 반죽 두께(모형 값)
  let thick = S0;
  let stage: 'dough' | 'cut' | 'dried' = 'dough';
  let torn = false;
  let pieceX = -13.1;
  let cutIdx = 1;
  let moisture = 1;
  let gapK = 0.57;
  let inExp = false;
  let busyDry = false;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mThick: { set(k: number, text?: string): void } | null = null;
  let mWater: { set(k: number, text?: string): void } | null = null;
  let sGap: { set(v: number): void } | null = null;
  let cutSeg: { set(i: number): void } | null = null;
  const gapToTh = (k: number): number => 0.015 + 0.105 * k;
  const thicknessText = (): string => (torn ? '—' : thick > 0.1 ? T.thick[0]! : thick > 0.055 ? T.thick[1]! : thick > 0.03 ? T.thick[2]! : T.thick[3]!);
  const placePiece = (): void => {
    pieceGroup.position.set(pieceX, TOP, LANE_B);
    const strands = stage !== 'dough';
    piece.visible = !strands && !torn;
    pieceStrand.visible = strands && !torn;
    tornBits.visible = torn;
    if (piece.visible) {
      const ball = clamp01((thick - 0.03) / (S0 - 0.03));
      piece.scale.set(lerp(0.62, 0.34, ball), thick, lerp(0.3, 0.3, ball));
      piece.position.y = thick / 2;
    }
    if (pieceStrand.visible) {
      pieceStrand.scale.set(0.7, lerp(0.012, 0.016, moisture), 0.3);
      pieceStrand.position.y = pieceStrand.scale.y / 2;
      const m = pieceStrand.material as THREE.MeshStandardMaterial;
      m.color.set(0xffffff).lerp(new THREE.Color(0xf0d890), moisture * 0.5);
    }
    tornBits.position.y = 0;
  };
  const refresh = (): void => {
    mThick?.set(torn ? 0 : 1 - clamp01((thick - 0.015) / (S0 - 0.015)), thicknessText());
    mWater?.set(moisture, moisture > 0.66 ? T.waterTexts[0]! : moisture > 0.3 ? T.waterTexts[1]! : T.waterTexts[2]!);
  };
  const setCard = (k: readonly string[], big: string): void => card?.set(big, k[0]!, k[1]);
  const resetPiece = (): void => {
    tw.clear();
    thick = S0;
    stage = 'dough';
    torn = false;
    moisture = 1;
    pieceX = -13.1;
    busyDry = false;
    placePiece();
    refresh();
    setCard(T.cardStart, '1');
  };
  const doPass = (): void => {
    if (tw.busy || torn || stage !== 'dough') return;
    const target = gapToTh(gapK);
    if (target >= thick - 0.004) {
      setCard(T.cardSameGap, '○');
      return;
    }
    const willTear = target < thick * 0.6;
    const startT = thick;
    pieceX = -13.1;
    placePiece();
    tw.add(
      2.6,
      (k) => {
        const e = ease(k);
        pieceX = lerp(-13.1, -9.7, e);
        const crossing = clamp01((pieceX - (RX[1]! - 0.35)) / 0.7);
        const nt = lerp(startT, willTear ? startT : target, crossing);
        thick = nt;
        if (willTear && crossing > 0.55 && !torn) {
          torn = true;
        }
        placePiece();
        refresh();
      },
      () => {
        if (willTear) {
          torn = true;
          setCard(T.cardTear, '✕');
        } else {
          thick = target;
          setCard(thick <= 0.03 ? T.cardThin : T.cardPass, thick <= 0.03 ? '✓' : '○');
        }
        placePiece();
        refresh();
      }
    );
  };
  const doCut = (): void => {
    if (tw.busy || torn) return;
    if (stage !== 'dough') return;
    if (thick > 0.03) {
      setCard(T.cardNeedThin, '○');
      return;
    }
    pieceStrand.material = new THREE.MeshStandardMaterial({ map: strandTex[cutIdx]!, roughness: 0.8 });
    setCutDensity(cutIdx);
    tw.add(
      2.4,
      (k) => {
        pieceX = lerp(-9.7, -6.9, ease(k));
        if (pieceX > CUT_X && stage === 'dough') stage = 'cut';
        placePiece();
      },
      () => {
        stage = 'cut';
        pieceX = -6.9;
        placePiece();
        setCard(T.cardCut, '✓');
      }
    );
  };
  const doDry = (): void => {
    if (tw.busy || torn) return;
    if (stage === 'dough') {
      setCard(T.cardNeedCut, '○');
      return;
    }
    if (stage === 'dried') return;
    busyDry = true;
    tw.add(
      2.0,
      (k) => {
        pieceX = lerp(-6.9, -4.8, ease(k));
        placePiece();
      },
      () => {
        tw.add(
          4.5,
          (k) => {
            moisture = lerp(1, 0.12, ease(k));
            placePiece();
            refresh();
          },
          () => {
            stage = 'dried';
            busyDry = false;
            setCard(T.cardDone, '✓');
          }
        );
      }
    );
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      inExp = true;
      resetPiece();
      sGap = x.panel.slider({ label: T.gap, min: 0, max: 100, step: 1, value: Math.round(gapK * 100), ends: T.gapEnds, format: () => '', onInput: (v) => (demo.stop(), (gapK = v / 100), applyGap()) });
      x.panel.button(T.pass, () => (demo.stop(), doPass()), true);
      x.panel.text([T.cut], 'mk-exp-note');
      cutSeg = x.panel.choices(T.cutChoices, (i) => ((cutIdx = i), setCutDensity(i)), cutIdx);
      x.panel.button(T.cutBtn, () => (demo.stop(), doCut()));
      x.panel.button(T.dry, () => (demo.stop(), doDry()));
      x.panel.button(T.remake, () => (demo.stop(), resetPiece()));
      demoButton(x, () => {
        resetPiece();
        demo.start([
          [0.3, () => (setGap(0.57), doPass())],
          [3.6, () => (setGap(0.3), doPass())],
          [6.9, () => (setGap(0.14), doPass())], // 한 번에 4할 넘게 좁히면 찢어지므로 0.57 → 0.3 → 0.14 로 나누어 편다
          [10.2, () => (cutSeg?.set(1), (cutIdx = 1), doCut())],
          [13.4, () => doDry()]
        ]);
      });
      mThick = x.panel.meter(T.meterThick);
      mWater = x.panel.meter(T.meterWater);
      card = x.panel.card();
      tail(x, T);
      refresh();
      setCard(T.cardStart, '1');
      applyGap();
      // 좁은 세로 화면(폰): 옆에서 보면 롤러만 들어와서, 동쪽 끝에서 줄을 따라 비스듬히 보아 롤러 셋과 칼날 롤러(반죽 써는 곳)가 함께 보이게 한다
      if (window.innerWidth / Math.max(1, window.innerHeight) < 0.9) x.focus({ pos: [-5.2, 3.4, -8.4], target: [-11.0, 0.9, Z] });
      else focusEarly(x, { pos: [-8.6, 3.0, -6.0], target: [-10.4, 1.0, Z] }, [-9.5, 1.0, Z]);
      x.setOrbitLimits(2.2, 9);
    },
    update() {},
    exit() {
      demo.stop();
      tw.clear();
      inExp = false;
      card = mThick = mWater = sGap = cutSeg = null;
      gapK = 0.57;
      pieceGroup.visible = true;
      resetPiece();
      pieceGroup.visible = false;
    }
  };
  const setGap = (k: number): void => {
    gapK = k;
    sGap?.set(Math.round(k * 100));
    applyGap();
  };
  const applyGap = (): void => {
    const g = inExp ? gapToTh(gapK) : R_GAP[1]!;
    topRollers[1]!.position.y = TOP + g + R_R;
  };
  pieceGroup.visible = false;
  c.kit.station({ id: 'life-noodle', title: T.title, pos: NOODLE_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.0, desc: T.desc, experience: exp });
  const origEnter = exp.enter.bind(exp);
  exp.enter = (x: ExperienceCtx): void => {
    pieceGroup.visible = true;
    origEnter(x);
  };
  const origExit = exp.exit.bind(exp);
  exp.exit = (): void => {
    origExit();
    applyGap();
  };

  let spin = 0;
  return {
    update(dt) {
      demo.update(dt);
      tw.update(dt);
      const fast = busyDry ? 1.8 : 1;
      spin += dt;
      topRollers.forEach((r, i) => (r.rotation.y = -spin * (2.2 + i * 0.4)));
      cutter.rotation.y = -spin * 3.2;
      paddles.forEach((p, i) => (p.rotation.x = spin * (i ? -2.4 : 2.4)));
      fans.forEach((f) => (f.rotation.y = spin * 9 * fast));
      doughMass.scale.y = 0.22 + Math.sin(spin * 2.4) * 0.012;
      flourDots.update(dt);
      airDots.update(dt * fast);
      flow.update(dt);
    }
  };

  function DCX(d: number): number {
    return DRY_X1 - d;
  }
}
