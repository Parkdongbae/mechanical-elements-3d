// 「4행정 엔진 단면」(engine-four-stroke): 사람 키보다 큰 실린더 하나의 단면(앞쪽 반을 잘라 냄).
// 크랭크축·커넥팅 로드·피스톤·흡기/배기 밸브·캠·점화 플러그가 실제 순서대로 움직이고, 실린더 안 기체 색이 행정마다 바뀐다.
// 체험: 한 행정씩 넘기기 / 저절로 돌리기, 크랭크축 바퀴 수·폭발 수 세기, 탐구 실험실 엔진 실험으로 가는 단추.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots, glowSprite } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, roundPlinth, light, tagSheet, farHide, CAR_COLOR } from '../common';
import { TEXT } from '../data';

export const ENG_POS: [number, number] = [-5.9, -11.5];
const PED = 0.3;
// 치수(m) — 지름 0.6 m 실린더(실물보다 크게)
const BORE = 0.6;
const CR = 0.22; // 크랭크 반지름
const ROD = 0.78; // 커넥팅 로드 길이
const Y0 = 0.62; // 크랭크축 높이(받침 위)
const PIN_UP = 0.16; // 피스톤 핀에서 피스톤 윗면까지
const PH = 0.34; // 피스톤 높이
const DECK = Y0 + CR + ROD + PIN_UP + 0.1; // 실린더 머리 아랫면

export function buildEngine4(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.engine;
  const P = c.P;
  const [ex, ez] = ENG_POS;
  const cut = P.get('car:cutFace', () => new THREE.MeshStandardMaterial({ color: 0xb8402c, metalness: 0.2, roughness: 0.55 }));
  const cast = P.get('car:castIron', () => new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }));
  const bright = P.get('car:pistonBig', () => new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.9, roughness: 0.25 }));
  const dark = P.get('car:engDark', () => new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.7, roughness: 0.4 }));
  const blueV = P.get('car:valveIn', () => new THREE.MeshStandardMaterial({ color: 0x3a7bd5, metalness: 0.6, roughness: 0.35 }));
  const redV = P.get('car:valveEx', () => new THREE.MeshStandardMaterial({ color: 0xd0563a, metalness: 0.6, roughness: 0.35 }));
  roundPlinth(c, ex, ez, 1.15, PED, true);

  const root = new THREE.Group();
  root.position.set(ex, PED, ez);
  c.kit.root.add(root);
  const S = new THREE.Group(); // 정적(나중에 합침)
  root.add(S);

  // ── 실린더(뒤쪽 반 원통 벽) + 잘린 면 ──
  const wall = 0.06;
  const cylH = DECK - (Y0 + CR - 0.05);
  const cylY = Y0 + CR - 0.05 + cylH / 2;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(BORE / 2 + wall, BORE / 2 + wall, cylH, 40, 1, true, Math.PI / 2, Math.PI), cast);
  back.position.y = cylY;
  S.add(back);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(BORE / 2, BORE / 2, cylH, 40, 1, true, Math.PI / 2, Math.PI), cast);
  inner.position.y = cylY;
  S.add(inner);
  for (const sx of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(wall, cylH, 0.012), cut);
    face.position.set(sx * (BORE / 2 + wall / 2), cylY, 0.006);
    S.add(face);
  }
  // 크랭크실(아래, 뒤쪽 반)
  const cc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 32, 1, true, -Math.PI / 2, Math.PI), cast);
  cc.rotation.x = Math.PI / 2;
  cc.position.set(0, Y0, -0.25);
  S.add(cc);
  const ccBack = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32, 0, Math.PI * 2), cast);
  ccBack.position.set(0, Y0, -0.5);
  S.add(ccBack);
  const ccFace = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.5, 32, 1, Math.PI, Math.PI), cut);
  ccFace.position.set(0, Y0, 0.004);
  S.add(ccFace);
  // 받침 다리
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, Y0 - 0.1, 0.4), dark);
    leg.position.set(sx * 0.42, (Y0 - 0.1) / 2, -0.2);
    S.add(leg);
  }
  // ── 실린더 머리(잘린 상자) + 흡기·배기 통로 ──
  const headH = 0.34;
  const head = new THREE.Mesh(new THREE.BoxGeometry(BORE + 0.5, headH, 0.5), cast);
  head.position.set(0, DECK + headH / 2, -0.25);
  S.add(head);
  const headFace = new THREE.Mesh(new THREE.PlaneGeometry(BORE + 0.5, headH), cut);
  headFace.position.set(0, DECK + headH / 2, 0.003);
  S.add(headFace);
  // 통로(잘린 면에 어둡게 그린 구멍 모양) — 흡기는 왼쪽(-x) 위로, 배기는 오른쪽(+x) 위로
  const portMat = P.get('car:port', () => new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 }));
  for (const sx of [-1, 1]) {
    const port = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.5), portMat);
    port.position.set(sx * 0.34, DECK + 0.14, 0.006);
    port.rotation.z = -sx * 0.95;
    S.add(port);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.55, 18, 1, true, Math.PI / 2, Math.PI), sx < 0 ? blueV : redV);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(sx * (BORE / 2 + 0.25 + 0.27), DECK + headH * 0.62, -0.08);
    S.add(pipe);
  }
  // 캠축 받침(머리 위 상자)
  const camBox = new THREE.Mesh(new THREE.BoxGeometry(BORE + 0.4, 0.3, 0.42), cast);
  camBox.position.set(0, DECK + headH + 0.15, -0.3);
  S.add(camBox);
  const camFace = new THREE.Mesh(new THREE.PlaneGeometry(BORE + 0.4, 0.3), cut);
  camFace.position.set(0, DECK + headH + 0.15, -0.09 + 0.002);
  S.add(camFace);
  // 점화 플러그(가운데 위)
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10), bright);
  plug.position.set(0, DECK + 0.12, 0.03);
  S.add(plug);
  const plugTop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6), P.get('car:white', () => new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.5 })));
  plugTop.position.set(0, DECK + 0.3, 0.03);
  S.add(plugTop);

  // ── 움직이는 부품 ──
  const crank = new THREE.Group();
  crank.position.set(0, Y0, 0);
  root.add(crank);
  // 평형추(반원판)는 크랭크 핀의 반대쪽에 — 커넥팅 로드 아래 끝(핀)을 가리지 않는다
  const web = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 40, 1, false, -Math.PI / 2, Math.PI), dark);
  web.rotation.x = Math.PI / 2;
  web.position.z = -0.13;
  crank.add(web);
  const webArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, CR + 0.06, 0.07), dark);
  webArm.position.set(0, CR / 2, -0.13);
  crank.add(webArm);
  // 주축은 로드 뒤에서 끝난다(로드가 지나갈 때 앞으로 뚫고 나오지 않게)
  const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.58, 18), bright);
  mainShaft.rotation.x = Math.PI / 2;
  mainShaft.position.z = -0.37;
  crank.add(mainShaft);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), bright);
  pin.rotation.x = Math.PI / 2;
  pin.position.set(0, CR, -0.04);
  crank.add(pin);
  // 크랭크 바퀴 표시(바퀴 수를 눈으로 셀 수 있게 흰 점)
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), P.get('car:white', () => new THREE.MeshStandardMaterial({ color: 0xe8e6e0 })));
  mark.position.set(0, -0.22, -0.09);
  crank.add(mark);

  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.08, ROD, 0.06), bright);
  root.add(rod);
  const piston = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(BORE / 2 - 0.01, BORE / 2 - 0.01, PH, 40, 1, false, Math.PI / 2, Math.PI), bright);
  pBody.position.y = PIN_UP - PH / 2;
  piston.add(pBody);
  const pFace = new THREE.Mesh(new THREE.PlaneGeometry(BORE - 0.02, PH), P.get('car:pistonCut', () => new THREE.MeshStandardMaterial({ color: 0x8e959c, metalness: 0.6, roughness: 0.4 })));
  pFace.position.set(0, PIN_UP - PH / 2, 0.002);
  piston.add(pFace);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(BORE - 0.02, 0.012, 0.004), dark);
    ring.position.set(0, PIN_UP - 0.04 - i * 0.04, 0.005);
    piston.add(ring);
  }
  root.add(piston);
  // 실린더 안 기체(색이 바뀌는 반투명 기둥)
  const gasMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x6fb4ff, emissiveIntensity: 1, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE / 2 - 0.012, BORE / 2 - 0.012, 1, 40, 1, false, Math.PI / 2, Math.PI), gasMat);
  root.add(gas);
  // 밸브(줄기 + 머리), 캠
  const valve = (mat: THREE.Material, sx: number): THREE.Group => {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), mat);
    stem.position.y = 0.21;
    g.add(stem);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.03, 0.04, 20), mat);
    disc.position.y = 0.0;
    g.add(disc);
    g.position.set(sx * 0.15, DECK, 0.035);
    root.add(g);
    return g;
  };
  const vIn = valve(blueV, -1);
  const vEx = valve(redV, 1);
  const camShape = new THREE.Shape();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = 0.07 + 0.045 * Math.pow(Math.max(0, Math.cos(a)), 3);
    if (i === 0) camShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else camShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const camGeo = new THREE.ExtrudeGeometry(camShape, { depth: 0.05, bevelEnabled: false });
  camGeo.translate(0, 0, -0.025);
  const camIn = new THREE.Mesh(camGeo, blueV);
  const camEx = new THREE.Mesh(camGeo, redV);
  camIn.position.set(-0.15, DECK + 0.42 + 0.075, 0.04);
  camEx.position.set(0.15, DECK + 0.42 + 0.075, 0.04);
  root.add(camIn, camEx);
  // 불꽃
  const spark = glowSprite(0xffd27a, 0.5, 0.95);
  spark.position.set(0, DECK - 0.04, -0.02);
  spark.visible = false;
  root.add(spark);
  // 흡기·배기 흐름
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const inFlow = new FlowDots(new THREE.CatmullRomCurve3([v(-0.95, DECK + headH * 0.62, 0.02), v(-0.45, DECK + 0.26, 0.02), v(-0.2, DECK + 0.05, 0.02), v(-0.05, DECK - 0.25, 0.02)]), { count: 18, color: 0x5fb0ff, size: 0.06, speed: 0.6 });
  const exFlow = new FlowDots(new THREE.CatmullRomCurve3([v(0.05, DECK - 0.25, 0.02), v(0.2, DECK + 0.05, 0.02), v(0.45, DECK + 0.26, 0.02), v(0.95, DECK + headH * 0.62, 0.02)]), { count: 18, color: 0x9a8f86, size: 0.07, speed: 0.6 });
  root.add(inFlow, exFlow);

  // 이름표
  const L = T.labels;
  const tags = tagSheet(
    [
      { text: L.intake, pos: [-0.95, DECK + headH + 0.5, 0.05], color: 0x3a7bd5 },
      { text: L.exhaust, pos: [0.95, DECK + headH + 0.5, 0.05], color: 0xd0563a },
      { text: L.plug, pos: [0, DECK + headH + 0.62, 0.05], color: CAR_COLOR },
      { text: L.piston, pos: [-0.72, DECK - 0.45, 0.05], color: CAR_COLOR },
      { text: L.rod, pos: [0.72, Y0 + 0.55, 0.05], color: CAR_COLOR },
      { text: L.crank, pos: [-0.72, Y0 - 0.05, 0.05], color: CAR_COLOR },
      { text: L.cyl, pos: [0.75, DECK - 0.2, 0.05], color: CAR_COLOR }
    ],
    0.085
  );
  root.add(tags);

  light(c, [ex + 1.5, 6.4, ez + 4.2], [ex, 1.6, ez], { intensity: 300, angle: 0.36, lens: 'warm', cone: 0.06 });

  // ── 움직임: 크랭크 각 th(0 = 흡입 시작, 피스톤 맨 위) ──
  let th = 0;
  let target = 0;
  let auto = false;
  let explosions = 0;
  let lastStroke = 0;
  const gasCols = [new THREE.Color(0x5fb0ff), new THREE.Color(0x8a7dff), new THREE.Color(0xff8a2a), new THREE.Color(0x8c8279)];
  const pose = (dt: number): void => {
    const a = th;
    crank.rotation.z = -a; // 앞에서 보아 시계 방향
    const px = Math.sin(a) * CR;
    const py = Math.cos(a) * CR;
    const pinY = Y0 + py + Math.sqrt(ROD * ROD - px * px);
    piston.position.set(0, pinY, 0);
    const cx = px;
    const cy = Y0 + py;
    rod.position.set(cx / 2, (cy + pinY) / 2, -0.02);
    rod.rotation.z = Math.atan2(cx, pinY - cy);
    // 행정
    const cyc = ((a % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4);
    const stroke = Math.min(3, Math.floor(cyc / Math.PI));
    const f = (cyc - stroke * Math.PI) / Math.PI;
    const lift = Math.sin(f * Math.PI) * 0.09;
    vIn.position.y = DECK - (stroke === 0 ? lift : 0);
    vEx.position.y = DECK - (stroke === 3 ? lift : 0);
    // 캠은 크랭크의 반 빠르기
    // 캠 돌기가 아래(밸브 쪽)를 볼 때 밸브가 가장 많이 열린다: 흡기는 흡입 한가운데, 배기는 배기 한가운데
    camIn.rotation.z = -a / 2 - Math.PI / 4;
    camEx.rotation.z = -a / 2 + Math.PI * 1.25;
    // 기체 기둥: 실린더 머리 아랫면 ~ 피스톤 윗면
    const top = DECK - 0.002;
    const bot = pinY + PIN_UP + 0.002;
    gas.scale.y = Math.max(0.01, top - bot);
    gas.position.y = (top + bot) / 2;
    const col = gasCols[stroke]!.clone();
    let em = 0.8;
    if (stroke === 1) em = 0.6 + f * 1.2;
    if (stroke === 2) {
      col.lerp(new THREE.Color(0x8c8279), f);
      em = 2.6 - f * 2;
    }
    gasMat.emissive.copy(col);
    gasMat.emissiveIntensity = c.bright ? em * 0.8 : em;
    spark.visible = stroke === 2 && f < 0.12;
    inFlow.visible = stroke === 0;
    exFlow.visible = stroke === 3;
    if (inFlow.visible) inFlow.update(dt);
    if (exFlow.visible) exFlow.update(dt);
    if (stroke === 2 && lastStroke !== 2) explosions++;
    lastStroke = stroke;
  };
  pose(0);
  mergeStatic(S);
  // 함께 움직이는 부품 묶음도 재질별로 합친다(묶음의 회전·이동은 그대로)
  for (const grp of [crank, piston, vIn, vEx]) mergeStatic(grp);
  // 멀리서는 작은 움직이는 부품·이름표를 숨긴다(실린더 단면 몸통 S 는 늘 보임)
  farHide(c.kit, root.children.filter((o) => o !== S), ex, ez, 26);

  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let count: HTMLElement | null = null;
  let autoBtn: HTMLButtonElement | null = null;
  let shown = -1;
  const refresh = (): void => {
    const cyc = ((th % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4);
    const stroke = Math.min(3, Math.floor(cyc / Math.PI + 1e-6));
    if (card && stroke !== shown) {
      shown = stroke;
      card.set(`${stroke + 1} · ${T.strokes[stroke]!.t}`, T.strokes[stroke]!.n);
    }
    if (count) count.innerHTML = `<p>${T.count.replace('{r}', (th / (Math.PI * 2)).toFixed(1)).replace('{e}', String(explosions))}</p>`;
  };
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      th = 0;
      target = 0;
      explosions = 0;
      lastStroke = 0;
      shown = -1;
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      card = x.panel.card();
      count = x.panel.text(['']);
      x.panel.button(T.next, () => {
        auto = false;
        if (autoBtn) autoBtn.textContent = T.auto;
        target = (Math.floor(th / Math.PI + 1e-6) + 1) * Math.PI;
      }, true);
      autoBtn = x.panel.button(T.auto, () => {
        auto = !auto;
        if (autoBtn) autoBtn.textContent = auto ? T.stop : T.auto;
      });
      x.panel.text([T.principle]);
      x.panel.button(T.lab, () => x.kit.navigate('lab/cycle'));
      x.panel.text([T.know], 'mk-exp-note');
      refresh();
      x.focus({ pos: [ex + 0.6, PED + 1.6, ez + 3.6], target: [ex, PED + 1.35, ez] });
      x.setOrbitLimits(1.8, 7);
    },
    update(): void {},
    exit(): void {
      auto = false;
      card = null;
      count = null;
      autoBtn = null;
      th = target = 0;
      explosions = 0;
      lastStroke = 0;
      pose(0);
    }
  };
  c.kit.station({
    id: 'engine-four-stroke',
    title: T.title,
    pos: ENG_POS,
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: 3.0,
    verb: T.verb,
    experience: exp
  });

  // 걷는 동안에는 천천히 저절로 돈다
  let idle = true;
  return {
    update(dt: number): void {
      const inExp = !!card;
      if (!inExp) {
        if (!idle) idle = true;
        th += dt * 1.2;
        pose(dt);
        return;
      }
      idle = false;
      if (auto) {
        th += dt * 2.4;
        target = th;
      } else if (target > th) {
        th = Math.min(target, th + dt * 3.2);
      }
      pose(dt);
      refresh();
    }
  };
}
