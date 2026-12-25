// mass-bessemer-blow 「전로에 공기 불어 넣기」(주인) — 받침 위 왼쪽에 앞쪽 반을 잘라 낸 전로(쇳물 단면이 보임, 아래 바람 상자와 송풍기),
// 입구 위 불꽃(겹친 원뿔 한 메시)과 불티·공기 방울(InstancedMesh 하나), 가운데 탄소 막대(강철 띠는 쉬움에서만), 오른쪽 쇳물 온도 막대(색과 높이만, 숫자 없음),
// 오른쪽 끝 스피겔 바구니.
// 체험: 온도 물음에 답하기 → 「공기 불기」(규소 단계: 불티 조금 → 탄소 단계: 흰 불꽃 → 잦아듦) → 「멈추기」 → 탄소가 강철 띠보다 적으면 「스피겔 넣기」.
// 실패: 답하기 전에 불기(안내) · 「내려가요」(온도 막대에 고리) · 너무 일찍 멈춤(탄소가 많음) · 스피겔을 넣어 띠를 넘음.
// 시범 보기: 불티 → 흰 불꽃 → 잦아듦 → 멈춤 → 스피겔 한 번 → 성공. 글은 data.ts 의 BLOW(M2-099~101, M2-112~119).
// 탄소 곡선(3.5% → 0.05%)·불기 시간(1분 남짓)·스피겔 한 번에 +0.4% 는 체험용 숫자(꼬리표 「실제보다 빠르게」「체험용 숫자」).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, row, resultLine, levelRow, infoInto, setHook, rigid, hangPhoto, tag, A_COLOR, FLAME, clamp01, smooth, lerp, ease, rng } from '../common';
import { BLOW, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, frontView, world, box, cyl, converterProfile } from './base';

const T = BLOW.exp;
const L = BLOW.labels;
/** 전로 크기(모형) */
const CR = 0.3;
const CH = 0.7;
const CW = 0.045;
/** 전로 자리(모형 좌표, 바닥 높이) */
const CX = -0.5;
const CY = 0.07;
const CZ = -0.05;
/** 쇳물 높이(전로 안, 통 높이 비율) */
const LEVEL = 0.42;
/** 막대 자리·크기 */
const BAR_C = 0.3;
const BAR_T = 0.8;
const BAR_Y = 0.05;
const BAR_H = 0.8;
const C_MAX = 4;
/** 강철 띠(%) */
const BAND: [number, number] = [0.15, 1.7];
const C0 = 3.5;
/** 다 부는 데 걸리는 시간(초, 체험용) */
const DUR = 66;
/** 스피겔 한 번에 되돌리는 탄소(%, 체험용) */
const SPG = 0.4;
/** 스피겔 바구니 */
const BASKET: [number, number, number] = [1.1, 0, 0.25];
const MOUTH: [number, number, number] = [CX, CY + CH + 0.02, CZ];
const NS = 44; // 불티
const NB = 22; // 공기 방울

/** 진행 u(0~1) → 탄소(%) */
function carbonAt(u: number): number {
  if (u < 0.25) return lerp(C0, 3.3, u / 0.25);
  if (u < 0.75) return lerp(3.3, 0.3, (u - 0.25) / 0.5);
  return lerp(0.3, 0.05, Math.min(1, (u - 0.75) / 0.25));
}
/** 불꽃 단계(0 불티 · 1 흰 불꽃 · 2 잦아듦) */
function phaseAt(u: number): number {
  return u < 0.25 ? 0 : carbonAt(u) > 0.3 ? 1 : 2;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, BLOW.title, BLOW.part, 1.4);
  const g = f.g;
  const M = c.M;
  const P = c.P;
  const body = new THREE.Group();
  g.add(body);

  // ── 전로(앞쪽 반을 잘라 낸 단면) ──
  const ironDS = P.get('ms:a:ironDS', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x3d4144 : 0x2e3134, metalness: 0.65, roughness: 0.55, side: THREE.DoubleSide }));
  const brickDS = P.get('ms:a:brickDS', () => new THREE.MeshStandardMaterial({ color: 0xb98a5a, metalness: 0, roughness: 0.9, side: THREE.DoubleSide }));
  const prof = converterProfile(CR, CH, CW);
  const atC = (m: THREE.Mesh): THREE.Mesh => {
    m.position.set(CX, CY, CZ);
    body.add(m);
    return m;
  };
  atC(new THREE.Mesh(new THREE.LatheGeometry(prof, 28, Math.PI / 2, Math.PI), ironDS));
  // 안쪽 내화 벽돌 면(속 벽보다 살짝 안) + 잘린 면(통 벽 단면) 두 장
  const inner = prof.slice(8).map((v) => new THREE.Vector2(Math.max(0, v.x - 0.006), v.y + (v.y < CW + 0.001 ? 0.004 : 0)));
  atC(new THREE.Mesh(mergeGeometries([new THREE.LatheGeometry(inner, 28, Math.PI / 2, Math.PI), capGeo(prof, Math.PI / 2), capGeo(prof, (3 * Math.PI) / 2)], false)!, brickDS));
  // 굴대 받침(양옆)과 굴대
  for (const sx of [-1, 1]) {
    body.add(box(M.girder, [0.06, CY + CH * 0.5, 0.12], [CX + sx * (CR + 0.08), (CY + CH * 0.5) / 2, CZ]));
    body.add(cyl(M.steel, 0.025, 0.1, [CX + sx * (CR + 0.03), CY + CH * 0.5, CZ], 'x', 12));
  }
  // 바람 상자(바닥 아래) → 관 → 송풍기
  body.add(cyl(M.steelDark, 0.17, 0.06, [CX, 0.035, CZ], 'y', 20));
  body.add(cyl(M.steel, 0.025, 0.42, [CX - 0.38, 0.035, CZ], 'x', 10));
  body.add(box(M.blue, [0.2, 0.2, 0.22], [-1.14, 0.1, CZ]));
  body.add(cyl(M.steelDark, 0.06, 0.03, [-1.14, 0.12, CZ + 0.12], 'z', 16));

  // 쇳물(반쪽 단면, 반투명 — 안의 공기 방울이 비친다)
  const moltenMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: c.bright ? 1.4 : 2.4, roughness: 0.4, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  const lv = CH * LEVEL;
  const mprof = moltenProfile(lv);
  // 윗면(뒤쪽 반원)
  const topGeo = new THREE.CircleGeometry(mprof[mprof.length - 2]!.x, 20, 0, Math.PI);
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(0, lv, 0);
  const molten = new THREE.Mesh(mergeGeometries([new THREE.LatheGeometry(mprof, 24, Math.PI / 2, Math.PI), capGeo(mprof, Math.PI / 2), capGeo(mprof, (3 * Math.PI) / 2), topGeo], false)!, moltenMat);
  molten.position.set(CX, CY, CZ);
  g.add(molten);

  // ── 불꽃(겹친 원뿔 셋 → 한 메시, 꼭짓점 색) ──
  const flameGeo = mergeGeometries(
    [
      coneCol(0.12, 0.4, 0xff8a2a),
      coneCol(0.085, 0.32, 0xffcf6a),
      coneCol(0.05, 0.24, FLAME)
    ],
    false
  )!;
  const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(...MOUTH);
  flame.renderOrder = 2;
  flame.visible = false;
  g.add(flame);

  // ── 불티 + 공기 방울(InstancedMesh 하나) ──
  const dotMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), dotMat, NS + NB);
  dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dots.frustumCulled = false;
  const sparkCol = new THREE.Color(0xffc35a);
  const bubbleCol = new THREE.Color(0xfff2d8);
  for (let i = 0; i < NS + NB; i++) dots.setColorAt(i, i < NS ? sparkCol : bubbleCol);
  g.add(dots);
  const rnd = rng(77);
  const sp = Array.from({ length: NS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }));
  const bb = Array.from({ length: NB }, () => ({ x: 0, z: 0, y: 0, v: 0, on: false }));
  const mtx = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();

  // ── 탄소 막대·강철 띠 / 쇳물 온도 막대 ──
  body.add(box(M.white, [0.15, BAR_H + 0.05, 0.03], [BAR_C, BAR_Y + BAR_H / 2, -0.05]));
  body.add(box(M.white, [0.15, BAR_H + 0.05, 0.03], [BAR_T, BAR_Y + BAR_H / 2, -0.05]));
  body.add(box(M.steelDark, [0.17, 0.03, 0.06], [BAR_C, 0.015, -0.05]), box(M.steelDark, [0.17, 0.03, 0.06], [BAR_T, 0.015, -0.05]));
  const cGroup = new THREE.Group();
  g.add(cGroup);
  const barGeo = new THREE.BoxGeometry(0.1, 1, 0.02);
  barGeo.translate(0, 0.5, 0);
  const cFill = new THREE.Mesh(barGeo, M.coal);
  cFill.position.set(BAR_C, BAR_Y, -0.025);
  const bandMat = new THREE.MeshBasicMaterial({ color: 0x3fbf6a, transparent: true, opacity: 0.45, depthWrite: false });
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.15, ((BAND[1] - BAND[0]) / C_MAX) * BAR_H, 0.01), bandMat);
  band.position.set(BAR_C, BAR_Y + (((BAND[0] + BAND[1]) / 2) / C_MAX) * BAR_H, -0.008);
  band.renderOrder = 2;
  const bandTag = tag(L.band, 0.055, 0x3fbf6a);
  bandTag.position.set(0.45, 0.06, 0.56);
  cGroup.add(cFill, band, bandTag);
  const tempMat = new THREE.MeshBasicMaterial({ color: 0xb0301a, toneMapped: false });
  const tFill = new THREE.Mesh(barGeo, tempMat);
  tFill.position.set(BAR_T, BAR_Y, -0.025);
  g.add(tFill);
  const tCold = new THREE.Color(0xa8301a);
  const tHot = new THREE.Color(0xfff0c0);

  // ── 스피겔 바구니 + 넣을 덩이 ──
  const [bx, , bz] = BASKET;
  body.add(box(M.iron, [0.3, 0.02, 0.24], [bx, 0.01, bz]));
  body.add(box(M.iron, [0.3, 0.1, 0.015], [bx, 0.06, bz - 0.115]), box(M.iron, [0.3, 0.1, 0.015], [bx, 0.06, bz + 0.115]));
  body.add(box(M.iron, [0.015, 0.1, 0.24], [bx - 0.145, 0.06, bz]), box(M.iron, [0.015, 0.1, 0.24], [bx + 0.145, 0.06, bz]));
  const lumpGeo = new THREE.DodecahedronGeometry(0.035, 0);
  for (const [dx, dz] of [
    [-0.07, -0.04],
    [0.05, -0.05],
    [-0.02, 0.05],
    [0.08, 0.04]
  ] as [number, number][]) {
    const m = new THREE.Mesh(lumpGeo, M.steelDark);
    m.position.set(bx + dx, 0.05, bz + dz);
    body.add(m);
  }
  const lump = new THREE.Mesh(lumpGeo, M.steelDark);
  lump.visible = false;
  g.add(lump);

  // 사진 액자(막대 뒤 위) + 세움대
  const ph = hangPhoto(c, BLOW.id, world(f, [0.85, 1.58, -0.68]), s.yaw, 0.55);
  if (ph) body.add(cyl(M.steelDark, 0.012, 1.4, [0.85, 0.7, -0.71], 'y', 6));

  // 이름표(구역 한 판)
  const at = (p: [number, number, number]): [number, number, number] => world(f, p);
  tags.add(L.converter, at([CX, 0.06, 0.56]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.spark, at([-1.02, 0.98, 0]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.flame, at([-0.08, 1.05, 0]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.carbon, at([0.28, 0.96, 0]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.temp, at([0.84, 0.96, 0]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.spiegel, at([bx, 0.22, bz + 0.02]), { yaw: s.yaw, color: A_COLOR });

  rigid([body]);

  const marker = new Marker(0.07);
  const tl = new Timeline();

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let answered = false;
  let blowing = false;
  let stopped = false;
  let done = false;
  let failed = false;
  let u = 0;
  let carbon = C0;
  let extra = 0; // 스피겔로 되돌린 탄소
  let lumpT = -1; // 스피겔 덩이 나는 중(0~1)
  let fast = 1;
  // 보이는 값(부드럽게)
  let flameK = 0;
  let sparkRate = 0;
  let tempK = 0.5;
  let shownC = C0;
  let lastPhase = -1;
  let spAcc = 0;
  let ui: { res: ReturnType<typeof resultLine>; count: HTMLElement } | null = null;

  const curC = (): number => carbon + extra;
  const paint = (): void => {
    // 보통은 부는 동안만 탄소를 가리고, 멈춘 뒤에는 맞았는지 막대로 보여 준다
    const show = easy || stopped;
    cGroup.visible = show;
    if (!ui) return;
    // 불꽃 글은 부는 동안에만(멈추면 불꽃도 없다)
    const ph = blowing ? T.phases[phaseAt(u)]! : '';
    const parts = [show ? fill(T.carbon, { 값: fmtC(curC()) }) : '', ph].filter(Boolean);
    ui.count.textContent = parts.join(' · ');
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    answered = false;
    blowing = stopped = done = failed = false;
    u = 0;
    carbon = C0;
    extra = 0;
    lumpT = -1;
    lump.visible = false;
    lastPhase = -1;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const answer = (i: number): void => {
    if (blowing || done) return;
    answered = true;
    if (i === 0) {
      ui?.res.set('bad', T.askBad);
      marker.at(g, [BAR_T, BAR_Y + BAR_H + 0.06, 0.02]);
    } else {
      marker.hide();
      ui?.res.set('ok', T.askOk);
    }
  };
  const blow = (): void => {
    if (done || failed || lumpT >= 0) return;
    if (!answered) {
      ui?.res.set('info', T.askFirst);
      return;
    }
    if (blowing) return;
    marker.hide();
    blowing = true;
    stopped = false;
    extra = 0;
    lastPhase = -1;
    paint();
  };
  const stop = (): void => {
    if (!blowing) {
      if (!done && !failed && lumpT < 0 && !stopped) ui?.res.set('info', answered ? T.how : T.askFirst);
      return;
    }
    blowing = false;
    stopped = true;
    const cc = curC();
    if (cc > BAND[1]) {
      ui?.res.set('bad', T.failEarly);
      marker.at(g, [CX, CY + lv * 0.6, CZ + 0.05]);
    } else if (cc >= BAND[0]) {
      done = true;
      ui?.res.set('ok', T.okBand);
    } else ui?.res.set('info', T.lowNeedSpiegel);
    paint();
  };
  const spiegel = (): void => {
    if (blowing || failed || lumpT >= 0) return;
    // 알맞게 맞춘 뒤에도 더 넣을 수 있다 — 너무 많이 넣으면 띠를 넘는다(failSpiegel)
    if (!stopped || curC() > BAND[1]) {
      ui?.res.set('info', T.how);
      return;
    }
    lumpT = 0;
    lump.visible = true;
  };
  const landLump = (): void => {
    lump.visible = false;
    lumpT = -1;
    extra += SPG;
    const cc = curC();
    if (cc > BAND[1]) {
      failed = true;
      done = false;
      ui?.res.set('bad', T.failSpiegel);
      marker.at(g, [CX, CY + lv * 0.6, CZ + 0.05]);
    } else if (cc >= BAND[0]) {
      // 스피겔 없이 이미 띠 안에 맞춘 뒤라면 앞의 글을 그대로 둔다
      if (!done) ui?.res.set('ok', T.ok);
      done = true;
    } else ui?.res.set('info', T.lowNeedSpiegel);
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    answered = true;
    ui?.res.set('info', T.demo);
    blowing = true;
  };

  const view = frontView(f, 2.65, 1.3, 0.5, -0.05);
  const exp = new Exp({
    title: BLOW.title,
    line: BLOW.line,
    desc: BLOW.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      p.text(T.ask, 'mk-exp-note');
      row(p.body, T.askOpts.map((t, i) => [t, () => answer(i)] as [string, () => void]));
      row(p.body, [
        [T.blow, blow, true],
        [T.stop, stop],
        [T.spiegel, spiegel]
      ]);
      const count = el('p', 'ms-count');
      p.body.appendChild(count);
      const res = resultLine(p.body);
      ui = { res, count };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('faster'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      reset();
      setHook('__msA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[BLOW.id], A_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__msA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: BLOW.id,
      easy,
      demo,
      answered,
      blowing,
      stopped,
      done,
      failed,
      u: Math.round(u * 1000) / 1000,
      carbon: Math.round(curC() * 1000) / 1000,
      phase: phaseAt(u),
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? '',
      count: ui?.count.textContent ?? ''
    })
  };
  c.kit.station({ id: BLOW.id, title: BLOW.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: BLOW.desc });

  return {
    update(dt0, t) {
      const dt = Math.min(0.1, dt0) * fast * (demo ? 3 : 1);
      tl.update(dt);
      marker.update(t);
      if (blowing) {
        u = Math.min(1.15, u + dt / DUR);
        carbon = carbonAt(u);
        const phs = phaseAt(u);
        if (phs !== lastPhase) {
          lastPhase = phs;
          if (!demo) ui?.res.set('info', T.phases[phs]!);
        }
        if (demo && curC() <= 0.1) {
          stop();
          tl.add(1.2, () => spiegel());
        }
      }
      // 불꽃·불티 세기(단계마다)
      const phs = phaseAt(u);
      const fk = blowing ? [0.3, 1, 0.22][phs]! : 0;
      const sr = blowing ? [9, 45, 4][phs]! : 0;
      flameK = ease(flameK, fk, dt0, 3);
      sparkRate = ease(sparkRate, sr, dt0, 3);
      flame.visible = flameK > 0.02;
      if (flame.visible) {
        const w = 0.85 + 0.15 * flameK + 0.07 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
        flame.scale.set(w, 0.15 + flameK * (0.9 + 0.08 * Math.sin(t * 29)), w);
        flameMat.opacity = 0.35 + 0.55 * flameK;
      }
      // 쇳물 온도: 불수록 오른다(탄소가 타는 열)
      tempK = ease(tempK, 0.5 + 0.45 * smooth(0, 0.8, u), dt0, 2);
      tFill.scale.y = BAR_H * tempK;
      tempMat.color.copy(tCold).lerp(tHot, smooth(0.45, 1, tempK));
      moltenMat.emissiveIntensity = (c.bright ? 1.2 : 2.1) + 0.9 * smooth(0.5, 1, tempK);
      shownC = ease(shownC, curC(), dt0, 5);
      cFill.scale.y = Math.max(0.002, (BAR_H * shownC) / C_MAX);
      // 스피겔 덩이: 바구니 → 입구(포물선)
      if (lumpT >= 0) {
        lumpT = Math.min(1, lumpT + dt / 1.0);
        const k = lumpT;
        lump.position.set(lerp(bx, MOUTH[0], k), lerp(0.12, MOUTH[1], k) + Math.sin(k * Math.PI) * 0.45, lerp(bz, MOUTH[2], k));
        lump.rotation.set(k * 6, k * 4, 0);
        if (lumpT >= 1) landLump();
      }
      // 불티
      spAcc += sparkRate * dt0;
      for (let i = 0; i < NS; i++) {
        const o = sp[i]!;
        if (o.life <= 0 && spAcc >= 1) {
          spAcc -= 1;
          o.life = 0.6 + rnd() * 0.5;
          o.p.set(MOUTH[0] + (rnd() - 0.5) * 0.06, MOUTH[1], MOUTH[2] + (rnd() - 0.5) * 0.06);
          const big = phs === 1 ? 1.25 : 0.75;
          o.v.set((rnd() - 0.5) * 0.5, (0.7 + rnd() * 0.6) * big, (rnd() - 0.5) * 0.5);
        }
        if (o.life > 0) {
          o.life -= dt0;
          o.v.y -= 1.6 * dt0;
          o.p.addScaledVector(o.v, dt0);
        }
        const r = o.life > 0 ? 0.008 + 0.006 * clamp01(o.life) : 0;
        sc.setScalar(r);
        mtx.compose(o.p, q0, sc);
        dots.setMatrixAt(i, mtx);
      }
      spAcc = Math.min(spAcc, 3);
      // 공기 방울(쇳물 뒤쪽 반 안에서 떠오른다)
      for (let i = 0; i < NB; i++) {
        const o = bb[i]!;
        if (!o.on && blowing && rnd() < dt0 * 6) {
          o.on = true;
          const a = Math.PI / 2 + rnd() * Math.PI;
          const rr = rnd() * (CR - CW - 0.06);
          o.x = Math.sin(a) * rr;
          o.z = Math.cos(a) * rr;
          o.y = CW + 0.01;
          o.v = 0.25 + rnd() * 0.2;
        }
        if (o.on) {
          o.y += o.v * dt0;
          if (o.y > lv) o.on = false;
        }
        sc.setScalar(o.on ? 0.012 : 0);
        pv.set(CX + o.x, CY + o.y, CZ + o.z);
        mtx.compose(pv, q0, sc);
        dots.setMatrixAt(NS + i, mtx);
      }
      dots.instanceMatrix.needsUpdate = true;
      if (ui && (blowing || lumpT >= 0)) paint();
    },
    dispose() {
      setHook('__msA', null);
    }
  };
}

function fmtC(v: number): string {
  return v >= 1 ? v.toFixed(1) : v.toFixed(2);
}

/** 전로 안 쇳물 옆모습(바닥 → 쇳물 높이 lv, 윗면 가장자리까지) */
function moltenProfile(lv: number): THREE.Vector2[] {
  const r = CR;
  const h = CH;
  const w = CW + 0.008;
  const rAt = (y: number): number => {
    // converterProfile 안쪽 벽(0.14h 에서 0.95r, 0.35h 에서 r, 0.55h 에서 0.97r) 사이를 잇는다
    if (y < h * 0.14) return lerp(r * 0.72, r * 0.95, y / (h * 0.14)) - w;
    if (y < h * 0.35) return lerp(r * 0.95, r, (y - h * 0.14) / (h * 0.21)) - w;
    return lerp(r, r * 0.97, (y - h * 0.35) / (h * 0.2)) - w;
  };
  const pts: [number, number][] = [
    [0, CW + 0.004],
    [rAt(CW + 0.004), CW + 0.004],
    [rAt(h * 0.14), h * 0.14],
    [rAt(h * 0.3), h * 0.3],
    [rAt(lv), lv],
    [0, lv]
  ];
  return pts.map(([a, b]) => new THREE.Vector2(a, b));
}

/** 옆모습 다각형을 돌림 각 phi 자리의 잘린 면으로 */
function capGeo(prof: THREE.Vector2[], phi: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(prof.map((v) => new THREE.Vector2(v.x, v.y)));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateY(phi - Math.PI / 2);
  return geo;
}

/** 밑면이 y 0 인 열린 원뿔(꼭짓점 색 하나) */
function coneCol(r: number, h: number, color: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(r, h, 14, 1, true);
  geo.translate(0, h / 2, 0);
  const n = geo.attributes.position!.count;
  const col = new Float32Array(n * 3);
  const cc = new THREE.Color(color);
  for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
