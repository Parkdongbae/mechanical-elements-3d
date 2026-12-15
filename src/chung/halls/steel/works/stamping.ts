// 제철관 — 핫스탬핑 체험: 가열로 → 달궈진 강판 → 금형 프레스에서 눌러 → 금형 속 물길로 급히 식힘(값 T06: 900도 이상으로 달궈 금형에 넣고 눌러 급속 냉각).
// 온도·식히는 빠르기에 따라 단단함이 달라진다(조직이 바뀐다는 원리 — 숫자 값 없음, 1.5 GPa급은 설명에서만). 강판 색: 식을수록 노랑 → 주황 → 검붉음 → 회색.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { Particles } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, focusFit, light, tagSheet, heatColor, rod, smooth, clamp01, lerp, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const SX = -12.4;
const SZ = 3.3;
const PX = SX + 1.5; // 프레스 가운데 x
const YP = 0.89; // 강판이 지나가는 높이
const YB = 0.6; // 아래 금형 받침 윗면
const YF = YB + 0.1; // 아래 금형 몸통 윗면(= 플랜지 높이)
const OPEN_Y = 1.7; // 위 금형 바닥(열림)
const CLOSE_Y = YF + 0.03; // 위 금형 바닥(닫힘)
const LEN = 0.9; // 부품 길이(z)

export interface StampApi {
  setTemp(c: number): void;
  setCool(v: number): void;
  press(): void;
  again(): void;
  setManual(m: boolean): void;
  stats(): { stage: number; hard: number; temp: number; result: 'idle' | 'cold' | 'slow' | 'good' };
}

/** 모자 단면(위 평평·양쪽 비스듬한 벽·바깥 플랜지) 부품 모양. 플랜지 면이 y=0, 윗면이 y=depth */
function hatGeo(): THREE.ExtrudeGeometry {
  const w = 0.2; // 위 반폭
  const wb = 0.3; // 아래 반폭
  const fl = 0.5; // 플랜지 끝 반폭
  const d = 0.16;
  const t = 0.014;
  const sh = new THREE.Shape();
  sh.moveTo(-fl, 0);
  sh.lineTo(-wb, 0);
  sh.lineTo(-w, d);
  sh.lineTo(w, d);
  sh.lineTo(wb, 0);
  sh.lineTo(fl, 0);
  sh.lineTo(fl, t);
  sh.lineTo(wb + 0.004, t);
  sh.lineTo(w + 0.004, d + t);
  sh.lineTo(-w - 0.004, d + t);
  sh.lineTo(-wb - 0.004, t);
  sh.lineTo(-fl, t);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: LEN, bevelEnabled: false });
  g.translate(0, 0, -LEN / 2);
  return g;
}

function dieGeo(points: [number, number][]): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.96, bevelEnabled: false });
  g.translate(0, 0, -0.48);
  return g;
}

export function buildStamping(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.hot;
  const M = c.M;
  const S = c.statics;
  const bright = c.bright;

  // 바닥 판
  const plate = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.04, 3.6), M.ink);
  plate.position.set(SX - 0.1, 0.02, SZ);
  S.add(plate);
  // 윗면이 바닥 안내 그림(y 0.016)과 겹치지 않게 그보다 조금 위로
  const edge = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.03, 3.7), M.paintYellow);
  edge.position.set(SX - 0.1, 0.012, SZ);
  S.add(edge);
  kit.collider.addBox(SX - 0.1, SZ, 3.3, 1.8);

  // 가열로: 긴 상자 + 굴뚝 + 동쪽 면의 달궈진 입구
  const FX = SX - 1.9;
  const furn = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.2, 1.3), M.steel);
  furn.position.set(FX, 0.35 + 0.6, SZ);
  S.add(furn);
  const furnTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.1), M.paintOrange);
  furnTop.position.set(FX, 1.6, SZ);
  S.add(furnTop);
  for (const dx of [-1.2, 1.2])
    for (const dz of [-0.5, 0.5]) {
      S.add(rod([FX + dx, 0, SZ + dz], [FX + dx, 0.4, SZ + dz], 0.07, M.steelDark));
    }
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.6, 12), M.steelDark);
  stack.position.set(FX - 0.7, 2.4, SZ - 0.2);
  S.add(stack);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 1.05), M.steelDark);
  doorFrame.position.set(FX + 1.37, YP + 0.05, SZ);
  S.add(doorFrame);
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.4, 0.05), emissiveIntensity: 2.0 });
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.96), slotMat);
  slot.position.set(FX + 1.43, YP + 0.01, SZ);
  kit.root.add(slot);
  // 롤러 컨베이어(가열로 입구 → 금형)
  for (let x = FX + 1.5; x < PX - 0.5; x += 0.22) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), M.steelDark);
    r.rotation.x = Math.PI / 2;
    r.position.set(x, YP - 0.04, SZ);
    S.add(r);
  }
  for (const dz of [-0.58, 0.58]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(PX - FX - 1.4, 0.08, 0.05), M.steelDark);
    side.position.set((FX + 1.45 + PX - 0.5) / 2, YP - 0.1, SZ + dz);
    S.add(side);
  }

  // 프레스: 밑판·네 기둥·윗보·유압 실린더
  const bol = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.6, 1.9), M.steelDark);
  bol.position.set(PX, 0.3, SZ);
  S.add(bol);
  for (const dx of [-1.15, 1.15])
    for (const dz of [-0.78, 0.78]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 12), M.paintOrange);
      col.position.set(PX + dx, 2.1, SZ + dz);
      S.add(col);
    }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.5, 2.0), M.paintOrange);
  crown.position.set(PX, 3.85, SZ);
  S.add(crown);
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 20), M.steel);
  cyl.position.set(PX, 4.55, SZ);
  S.add(cyl);
  const cylCap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.steel);
  cylCap.position.set(PX, 5.0, SZ);
  S.add(cylCap);
  // 아래 금형(펀치): 받침 + 가운데 솟은 부분
  const lowerDie = new THREE.Mesh(
    dieGeo([
      [-0.9, 0],
      [0.9, 0],
      [0.9, 0.1],
      [0.29, 0.1],
      [0.19, 0.26],
      [-0.19, 0.26],
      [-0.29, 0.1],
      [-0.9, 0.1]
    ]),
    c.P.get('st:die', () => new THREE.MeshStandardMaterial({ color: bright ? 0x59616c : 0x4a515b, metalness: 0.85, roughness: 0.35 }))
  );
  lowerDie.position.set(PX, YB, SZ);
  S.add(lowerDie);
  // 금형 속 물길(앞면에 파란 빛 줄) + 물 호스
  const water = new THREE.MeshStandardMaterial({ color: 0x0a2a44, emissive: new THREE.Color(0.1, 0.55, 1.0), emissiveIntensity: 1.4 });
  const wl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.025, 0.02), water);
  wl.position.set(PX, YB + 0.05, SZ + 0.485);
  kit.root.add(wl);
  const wl2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.02), water);
  wl2.position.set(PX - 0.45, YB + 0.17, SZ + 0.485);
  const wl3 = wl2.clone();
  wl3.position.x = PX + 0.45;
  kit.root.add(wl2, wl3);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 20), M.paintYellow);
  tank.position.set(PX + 1.0, 0.5, SZ - 1.45);
  S.add(tank);
  S.add(rod([PX + 0.55, YB + 0.05, SZ - 0.45], [PX + 0.85, 0.5, SZ - 1.3], 0.05, M.steelDark, 6), rod([PX + 0.85, YB + 0.12, SZ - 0.45], [PX + 1.15, 0.85, SZ - 1.3], 0.05, M.steelDark, 6));
  const blueHose = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2f7fd8, roughness: 0.5 }));
  blueHose.position.set(PX + 1.3, YB + 0.05, SZ + 0.55);
  blueHose.visible = false;
  S.add(blueHose);

  // 위 금형(움직임): 미끄럼판 + 금형 + 피스톤
  const slide = new THREE.Group();
  const upperDie = new THREE.Mesh(
    dieGeo([
      [-0.9, 0],
      [-0.31, 0],
      [-0.21, 0.18],
      [0.21, 0.18],
      [0.31, 0],
      [0.9, 0],
      [0.9, 0.3],
      [-0.9, 0.3]
    ]),
    lowerDie.material
  );
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 1.3), M.steelDark);
  slab.position.y = 0.3 + 0.14;
  const rodM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 12), M.steel);
  slide.add(upperDie, slab, rodM);
  slide.position.set(PX, OPEN_Y, SZ);
  kit.root.add(slide);

  // 강판과 부품(온도에 따라 빛나는 재질)
  const hotMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.7, roughness: 0.4, emissive: new THREE.Color(0, 0, 0), emissiveIntensity: 2.0 });
  const blank = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.02, LEN), hotMat);
  blank.castShadow = false;
  const part = new THREE.Mesh(hatGeo(), hotMat);
  part.visible = false;
  kit.root.add(blank, part);

  // 빛·김
  // 가열로 입구 빛과 부품 빛은 점광 하나가 자리를 옮겨 맡는다(빛 개수를 아끼려고)
  const hotLight = new THREE.PointLight(0xff7a30, 0, 6, 1.7);
  hotLight.position.set(FX + 1.7, YP + 0.4, SZ + 0.5);
  kit.root.add(hotLight);
  const steam = new Particles({ kind: 'smoke', color: bright ? 0xe8edf4 : 0xdfe6ee, count: 60, rate: 0, life: [1.0, 2.2], size: [0.3, 1.0], velocity: [0, 1.2, 0], spread: 0.5, gravity: 0.1, drag: 0.5, radius: 0.4, opacity: 0.5 });
  steam.position.set(PX, YF + 0.3, SZ);
  kit.root.add(steam);

  // 이름표
  kit.root.add(
    tagSheet(
      [
        { text: T.labels.furnace, pos: [FX, 1.95, SZ + 0.9], color: STEEL_COLOR2 },
        { text: T.labels.press, pos: [PX, 5.5, SZ + 1.1], color: STEEL_COLOR2 },
        { text: T.labels.quench, pos: [PX + 0.6, 0.38, SZ + 1.3], color: 0x6fb4ff },
        { text: T.labels.part, pos: [PX - 1.2, 1.5, SZ + 1.1], color: STEEL_COLOR2 }
      ],
      0.2
    )
  );
  light(c, [SX + 1, 9.6, SZ + 6.5], [SX, 1.6, SZ], { intensity: 300, angle: 0.4, lens: 'cool', color: 0xe8f0ff });

  // ───────── 모의 실험 ─────────
  // stage: 0 대기(강판이 가열로 입구에), 1 옮기는 중, 2 눌러 내림, 3 눌러 식히는 중, 4 금형 올림, 5 끝
  let stage = 0;
  let manual = false;
  let temp0 = 930; // 가열 온도(℃)
  let cool01 = 0.8; // 식히는 빠르기 0~1
  let Tc = 930; // 지금 강판 온도
  let tStage = 0;
  let result: 'idle' | 'cold' | 'slow' | 'good' = 'idle';
  let hard = 0;
  let timer = 0;

  const hFromTemp = (tt: number): number => clamp01((tt - 250) / 700);
  const colTmp = new THREE.Color();
  const paint = (tt: number): void => {
    const h = hFromTemp(tt);
    heatColor(h, colTmp);
    const k = smooth(0.04, 0.2, h);
    hotMat.emissive.copy(colTmp).multiplyScalar(k);
    hotMat.emissiveIntensity = 1.6 + 1.2 * h;
    // 식은 강판: 푸른 금속 / 달궈진 강판: 어두운 바탕
    // 식은 부품은 어두운 강철 회색(희게 빛나 보이지 않게)
    hotMat.color.setRGB(lerp(0.4, 0.12, k), lerp(0.43, 0.1, k), lerp(0.48, 0.08, k));
  };

  const api: StampApi = {
    setTemp(cc) {
      temp0 = cc;
    },
    setCool(v) {
      cool01 = clamp01(v);
    },
    press() {
      if (stage !== 0) return;
      stage = 1;
      tStage = 0;
      Tc = temp0;
      result = 'idle';
      sfx('whoosh');
    },
    again() {
      stage = 0;
      tStage = 0;
      result = 'idle';
      hard = 0;
      Tc = temp0;
      timer = 0;
    },
    setManual(m) {
      manual = m;
      timer = 0;
    },
    // 단단함은 금형 속에서 식는 동안 생긴다(누르는 순간이 아니라)
    stats: () => ({ stage, hard: stage === 3 ? hard * smooth(0, 3.0, tStage) : stage >= 4 ? hard : 0, temp: Tc, result })
  };

  const FROM = FX + 1.5;
  const bx = (p: number): number => lerp(FROM, PX, smooth(0, 1, p));

  function update(dt: number, t: number): void {
    dt = Math.min(dt, 0.05);
    if (!manual) {
      timer += dt;
      if (stage === 0) {
        temp0 = 930;
        cool01 = 0.85;
        if (timer > 2.4) {
          timer = 0;
          api.press();
        }
      } else if (stage === 5 && timer > 3) {
        api.again();
      }
    }
    tStage += dt;
    // 단계 진행
    if (stage === 0) {
      Tc = temp0;
      blank.visible = true;
      part.visible = false;
      blank.position.set(FROM, YP, SZ);
      slide.position.y += (OPEN_Y - slide.position.y) * Math.min(1, dt * 4);
    } else if (stage === 1) {
      const p = clamp01(tStage / 1.4);
      Tc = temp0 - 30 * p;
      blank.position.set(bx(p), YP, SZ);
      if (p >= 1) {
        stage = 2;
        tStage = 0;
      }
    } else if (stage === 2) {
      const p = clamp01(tStage / 0.9);
      const e = p * p;
      slide.position.y = lerp(OPEN_Y, CLOSE_Y, e);
      // 위 금형이 강판에 닿는 순간 부품 모양으로 바뀐다
      if (slide.position.y < YP + 0.06 && blank.visible) {
        blank.visible = false;
        part.visible = true;
        part.position.set(PX, YF + 0.005, SZ);
        steam.burst(10, 1);
        sfx('whoosh');
      }
      if (p >= 1) {
        stage = 3;
        tStage = 0;
        // 결과(미리 정한다): 900도 이상으로 달궜고 급히 식혔나
        const heated = temp0 >= 900;
        const fast = cool01 >= 0.55;
        if (heated && fast) {
          result = 'good';
          hard = 1;
        } else if (!heated) {
          result = 'cold';
          hard = 0.12 + 0.18 * smooth(500, 900, temp0);
        } else {
          result = 'slow';
          hard = 0.22 + 0.2 * cool01;
        }
        sfx('ok');
      }
    } else if (stage === 3) {
      // 금형 속 물길로 식힌다: 빨리 식히기 = 빠르게 줄어듦
      const k = lerp(0.12, 1.5, cool01);
      Tc = 70 + (Tc - 70) * Math.exp(-k * dt);
      steam.rate = Tc > 200 ? 0.5 + 1.2 * cool01 : 0;
      if (tStage > 3.4) {
        stage = 4;
        tStage = 0;
        steam.rate = 0;
      }
    } else if (stage === 4) {
      const p = clamp01(tStage / 0.9);
      slide.position.y = lerp(CLOSE_Y, OPEN_Y, p * p);
      const k = lerp(0.12, 1.5, cool01) * 0.4;
      Tc = 70 + (Tc - 70) * Math.exp(-k * dt);
      if (p >= 1) {
        stage = 5;
        tStage = 0;
        timer = 0;
      }
    } else if (stage === 5) {
      const k = lerp(0.08, 0.6, cool01) * 0.4;
      Tc = 70 + (Tc - 70) * Math.exp(-k * dt);
    }
    // 피스톤 막대: 윗보에서 미끄럼판까지
    const topY = 3.6;
    const botY = slide.position.y + 0.58;
    rodM.scale.y = Math.max(0.05, topY - botY);
    rodM.position.y = (topY - botY) / 2 + 0.58;
    paint(Tc);
    const h = hFromTemp(Tc);
    // 가열로 입구: 설정 온도로 빛남
    const hs = hFromTemp(temp0);
    heatColor(hs, colTmp);
    slotMat.emissive.copy(colTmp);
    slotMat.emissiveIntensity = 1.2 + 1.6 * hs;
    if (stage >= 2) {
      hotLight.position.set(PX, YF + 0.7, SZ + 0.5);
      hotLight.intensity = (bright ? 18 : 40) * h;
    } else {
      hotLight.position.set(lerp(FX + 1.7, PX, stage === 1 ? clamp01(tStage / 1.4) : 0), YP + 0.4, SZ + 0.5);
      hotLight.intensity = (bright ? 30 : 60) * hs;
    }
    // 물길 빛은 식히는 동안 흐르듯 깜박인다
    water.emissiveIntensity = stage === 3 ? 1.6 + 1.2 * Math.sin(t * 12) * cool01 : 0.9;
  }
  update(0.016, 0);

  // 조종대와 전시대
  const sx = SX + 0.2;
  const sz = SZ + 2.45;
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.36), M.plinth);
  post.position.y = 0.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.6), M.plinthTop);
  top.position.set(0, 1.03, 0.03);
  top.rotation.x = -0.4;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.014, 0.02), M.glowAmber);
  strip.position.set(0, 1.06, 0.3);
  strip.rotation.x = -0.4;
  g.add(post, top, strip);
  g.position.set(sx, 0, sz);
  S.add(g);
  kit.collider.addCircle(sx, sz, 0.5);
  kit.station({
    id: TEXT.hot.id,
    title: TEXT.hot.title,
    pos: [sx, sz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.4,
    bubbleY: 1.9,
    verb: TEXT.hot.verb,
    desc: TEXT.hot.desc,
    experience: new StampExperience(api),
    view: { pos: [SX + 0.8, 4.6, SZ + 5.4], target: [SX + 0.2, 1.5, SZ] }
  });
  return { stations: 1, update };
}


class StampExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private mH: { set(k: number, t?: string): void } | null = null;
  private note: HTMLElement | null = null;
  private bPress: HTMLButtonElement | null = null;
  private bAgain: HTMLButtonElement | null = null;
  private sTemp: { set(v: number): void; input: HTMLInputElement } | null = null;
  private last = '';
  constructor(private api: StampApi) {}
  enter(x: ExperienceCtx): void {
    const H = TEXT.hot;
    this.api.again();
    this.api.setManual(true);
    this.api.setTemp(930);
    this.api.setCool(0.8);
    x.panel.title(H.title, H.kicker);
    x.panel.text(H.intro);
    this.card = x.panel.card();
    this.card.set('930℃', H.states.idle, '');
    this.sTemp = x.panel.slider({
      label: H.temp,
      min: 500,
      max: 950,
      step: 10,
      value: 930,
      ends: H.tempEnds,
      format: (v) => `${v}℃`,
      onInput: (v) => {
        this.api.setTemp(v);
        this.card?.set(`${v}℃`, H.states.idle, '');
      }
    });
    x.panel.slider({
      label: H.cool,
      min: 0,
      max: 100,
      value: 80,
      ends: H.coolEnds,
      format: (v) => (v >= 55 ? H.coolEnds[1] : H.coolEnds[0]),
      onInput: (v) => this.api.setCool(v / 100)
    });
    this.bPress = x.panel.button(H.press, () => this.api.press(), true);
    this.bAgain = x.panel.button(H.again, () => this.api.again());
    this.mH = x.panel.meter(H.metHard);
    this.note = x.panel.text(H.states.idle, 'mk-exp-note');
    x.panel.text([H.grades, H.know, TEXT.simple], 'mk-exp-note');
    focusFit(x, { pos: [SX + 0.8, 4.6, SZ + 5.4], target: [SX + 0.2, 1.5, SZ] }, 1.0);
    x.setOrbitLimits(3.5, 22);
  }
  update(): void {
    const s = this.api.stats();
    const H = TEXT.hot;
    if (this.bPress) this.bPress.disabled = s.stage !== 0;
    if (this.bAgain) this.bAgain.disabled = s.stage === 0;
    if (this.sTemp) this.sTemp.input.disabled = s.stage !== 0;
    this.mH?.set(s.hard, s.stage >= 3 ? `${Math.round(s.hard * 100)}%` : '');
    const key = s.stage >= 4 ? s.result : s.stage === 3 ? 'quench' : 'idle';
    if (key !== this.last) {
      this.last = key;
      const msg = H.states[key];
      if (this.note) this.note.textContent = msg;
      if (s.stage >= 4) this.card?.set(s.result === 'good' ? H.hardYes : H.hardNo, msg, '');
      else if (s.stage === 3) this.card?.set(H.quenchBig, msg, '');
    }
    if (s.stage < 3 && this.card && this.last === 'idle') {
      // 온도 표시는 슬라이더가 한다
    }
  }
  exit(): void {
    this.api.again();
    this.api.setManual(false);
  }
}
