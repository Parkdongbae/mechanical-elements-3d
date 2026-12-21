// ship-force-add 「힘 화살표 더하기」: 둥근 받침 위의 나침반 판에 바람·파도·해류 화살표가 있고, 가운데에서 작은 시추선이 합력 쪽으로 미끄러진다.
// 슬라이더 여섯 개(방향·세기 셋)로 화살표를 돌리고 늘이면 합력이 따라 바뀐다. 「이어 붙이기」에서는 화살표가 머리-꼬리로 이어지고
// 처음 꼬리에서 마지막 머리까지가 합력(주황). 합이 0인 예 단추. 숫자 눈금은 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { textSprite } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, canvasTex, clamp01, light, roundPlinth, F_WIND, F_WAVE, F_CURR, F_SUM, SHIP_COLOR } from '../common';
import { WEST } from '../data';
import { Demo, demoButton, focusStation, head, tail } from '../ui';
import { makeArrow } from './arrows';
import { buildDrillship } from './ship';

export const ADD_POS: [number, number] = [-12.4, 2.6];
const R = 1.7;
const TOP = 0.95;
const K = 0.32; // 힘 1 눈금 = 0.32 m
const TOPY = TOP + 0.045;

const name8 = (b: number): string => WEST.add.dirFmt[Math.round((((b % 360) + 360) % 360) / 45) % 8]!;
const vec = (bearing: number, len: number): [number, number] => {
  const a = (bearing * Math.PI) / 180;
  return [Math.sin(a) * len, -Math.cos(a) * len];
};

export function buildAdd(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = WEST.add;
  const [ox, oz] = ADD_POS;
  roundPlinth(c, ox, oz, R + 0.12, TOP, true);
  // 나침반 판(윗면 그림): 짙은 바다색 바탕, 동심원, 여덟 방위 눈금, 북쪽 표시
  const dial = canvasTex(1024, 1024, (g) => {
    g.fillStyle = c.bright ? '#0f3a52' : '#0a2a3c';
    g.beginPath();
    g.arc(512, 512, 506, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(160,215,240,0.35)';
    g.lineWidth = 4;
    for (const r of [0.25, 0.5, 0.75, 0.97]) {
      g.beginPath();
      g.arc(512, 512, 506 * r, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = 3;
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      g.beginPath();
      g.moveTo(512 + Math.sin(a) * 440, 512 - Math.cos(a) * 440);
      g.lineTo(512 + Math.sin(a) * 500, 512 - Math.cos(a) * 500);
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.font = `900 64px 'Pretendard', 'Noto Sans KR', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('북', 512, 70);
    g.fillText('동', 954, 512);
    g.fillText('남', 512, 954);
    g.fillText('서', 70, 512);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.55, metalness: 0.1 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(ox, TOP + 0.03, oz);
  c.statics.add(disc);

  // 가운데 작은 시추선(합력 쪽으로 미끄러짐)
  const sh = buildDrillship(c.P, c.bright, 0.7);
  const ship = new THREE.Group();
  sh.group.rotation.y = Math.PI / 2; // 뱃머리 북쪽(−z)으로: 모형의 +x → −z
  sh.group.scale.setScalar(1.0);
  ship.add(sh.group);
  ship.position.set(ox, TOPY, oz);
  c.kit.root.add(ship);
  sh.group.rotation.y = Math.PI / 2;

  // 화살표 넷 + 이름 글자
  const aW = makeArrow(F_WIND, 0.05);
  const aV = makeArrow(F_WAVE, 0.05);
  const aC = makeArrow(F_CURR, 0.05);
  const aS = makeArrow(F_SUM, 0.07);
  const arrows = [aW, aV, aC];
  c.kit.root.add(aW.group, aV.group, aC.group, aS.group);
  const lbl = [T.tagWind, T.tagWave, T.tagCurr, T.tagSum].map((s, i) => {
    const sp = textSprite(s, 0.085, { size: 56, color: '#ffffff', bg: ['rgba(40,120,180,0.9)', 'rgba(20,130,120,0.9)', 'rgba(110,70,190,0.9)', 'rgba(200,100,20,0.95)'][i]!, pad: 14, radius: 14 });
    sp.visible = false;
    c.kit.root.add(sp);
    return sp;
  });
  const ringM = new THREE.MeshBasicMaterial({ color: F_SUM, transparent: true, opacity: 0.0, depthWrite: false });
  const zeroRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.11, 32), ringM);
  zeroRing.rotation.x = -Math.PI / 2;
  zeroRing.position.set(ox, TOPY + 0.012, oz);
  c.kit.root.add(zeroRing);
  light(c, [ox + 0.6, 10.6, oz + 2.6], [ox, TOP, oz], { intensity: 900, angle: 0.22, lens: 'mid', color: 0xeaf4ff });
  tags.push({ text: T.tagScale, pos: [ox, 0.14, oz + R + 0.3], yaw: 0, pitch: 0.55, color: 0x8a9aa0 });

  // ── 상태 ──
  const st = { wd: 300, wl: 2.0, vd: 20, vl: 1.2, cd: 90, cl: 1.6, chain: 0 };
  const view = { chain: 0, sx: 0, sz: 0 };
  let sliders: { set(v: number): void }[] = [];
  let seg: { set(i: number): void } | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  const demo = new Demo();
  const sumVec = (): [number, number] => {
    const a = vec(st.wd, st.wl);
    const b = vec(st.vd, st.vl);
    const d = vec(st.cd, st.cl);
    return [a[0] + b[0] + d[0], a[1] + b[1] + d[1]];
  };
  const refresh = (): void => {
    const [sx, sz] = sumVec();
    const len = Math.hypot(sx, sz);
    if (len < 0.08) card?.set('0', T.cardTitle, T.zeroNote);
    else {
      const bearing = (Math.atan2(sx, -sz) * 180) / Math.PI;
      card?.set(len.toFixed(1), `${T.sum}: ${name8(bearing)}쪽`, T.sumLen);
    }
    meter?.set(len / 6, `${len.toFixed(1)} ${WEST.dp.unit}`);
  };
  const setAll = (wd: number, wl: number, vd: number, vl: number, cd: number, cl: number): void => {
    Object.assign(st, { wd, wl, vd, vl, cd, cl });
    [wd, wl, vd, vl, cd, cl].forEach((v, i) => sliders[i]?.set(v));
    refresh();
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T, '조선관 · 힘 더하기');
      const S = T.sliders;
      const sl = (label: string, key: 'wd' | 'wl' | 'vd' | 'vl' | 'cd' | 'cl', dir: boolean): { set(v: number): void } =>
        x.panel.slider({
          label,
          min: dir ? 0 : 0,
          max: dir ? 345 : 2.5,
          step: dir ? 15 : 0.1,
          value: st[key],
          format: dir ? (v) => name8(v) : (v) => v.toFixed(1),
          onInput: (v) => (demo.stop(), (st[key] = v), refresh())
        });
      sliders = [sl(S.windDir, 'wd', true), sl(S.windLen, 'wl', false), sl(S.waveDir, 'vd', true), sl(S.waveLen, 'vl', false), sl(S.currDir, 'cd', true), sl(S.currLen, 'cl', false)];
      seg = x.panel.choices([T.chainOn, T.chainOff], (i) => (demo.stop(), (st.chain = i === 0 ? 1 : 0)), st.chain === 1 ? 0 : 1);
      x.panel.button(T.zeroBtn, () => (demo.stop(), setAll(0, 2, 120, 2, 240, 2)));
      demoButton(x, () =>
        demo.start([
          [0, () => ((st.chain = 0), seg?.set(1), setAll(300, 2.0, 20, 1.2, 90, 1.6))],
          [2.5, () => ((st.chain = 1), seg?.set(0))],
          [7, () => setAll(0, 2, 120, 2, 240, 2)],
          [12, () => setAll(300, 2.0, 20, 1.2, 90, 1.6)]
        ])
      );
      meter = x.panel.meter(T.sumLen);
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusStation(x, { pos: [ox + 0.5, TOP + 3.3, oz + 2.5], target: [ox - 0.5, TOP, oz] }, [ox, TOP, oz]);
      x.setOrbitLimits(1.8, 6.5);
    },
    update() {},
    exit() {
      demo.stop();
      sliders = [];
      seg = card = meter = null;
    }
  };
  c.kit.station({ id: 'ship-force-add', title: T.title, pos: [ox, oz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: R + 2.2, bubbleY: 2.2, desc: T.desc, experience: exp });
  void clamp01;
  void SHIP_COLOR;

  return {
    update(dt) {
      demo.update(dt);
      view.chain += (st.chain - view.chain) * Math.min(1, dt * 4);
      const k = view.chain;
      const w = vec(st.wd, st.wl);
      const v = vec(st.vd, st.vl);
      const cc = vec(st.cd, st.cl);
      const y = TOPY + 0.55; // 배 위 공중(배 몸통에 가리지 않게)
      const s = K;
      aW.set(ox, oz, w[0] * s, w[1] * s, y);
      aV.set(ox + k * w[0] * s, oz + k * w[1] * s, v[0] * s, v[1] * s, y + 0.004);
      aC.set(ox + k * (w[0] + v[0]) * s, oz + k * (w[1] + v[1]) * s, cc[0] * s, cc[1] * s, y + 0.008);
      const sum = sumVec();
      aS.set(ox, oz, sum[0] * s, sum[1] * s, y + 0.03);
      // 합력 화살표는 따로 볼 때 옅게, 이어 붙일 때 또렷하게
      aS.mat.opacity = 1;
      // 이름 글자: 화살표 가운데 근처
      const tails: [number, number][] = [
        [ox, oz],
        [ox + k * w[0] * s, oz + k * w[1] * s],
        [ox + k * (w[0] + v[0]) * s, oz + k * (w[1] + v[1]) * s]
      ];
      const vs = [w, v, cc];
      for (let i = 0; i < 3; i++) {
        const sp = lbl[i]!;
        const l = Math.hypot(vs[i]![0], vs[i]![1]);
        sp.visible = l > 0.15;
        sp.position.set(tails[i]![0] + vs[i]![0] * s * 0.5 - vs[i]![1] * s * 0.18 / Math.max(0.3, l) * 0.9, y + 0.1, tails[i]![1] + vs[i]![1] * s * 0.5 + vs[i]![0] * s * 0.18 / Math.max(0.3, l) * 0.9);
      }
      const sl = Math.hypot(sum[0], sum[1]);
      lbl[3]!.visible = sl > 0.15;
      lbl[3]!.position.set(ox + sum[0] * s * 0.5 + 0.0, y + 0.17, oz + sum[1] * s * 0.5 + 0.12);
      // 합이 0 이면 가운데 고리가 나타난다
      ringM.opacity += ((sl < 0.08 ? 0.9 : 0) - ringM.opacity) * Math.min(1, dt * 6);
      // 배가 합력 쪽으로 미끄러진다(최대 0.45 m)
      const lim = 0.5;
      const tx = Math.max(-lim, Math.min(lim, sum[0] * 0.1));
      const tz = Math.max(-lim, Math.min(lim, sum[1] * 0.1));
      view.sx += (tx - view.sx) * Math.min(1, dt * 2.2);
      view.sz += (tz - view.sz) * Math.min(1, dt * 2.2);
      ship.position.set(ox + view.sx, TOPY, oz + view.sz);
      void arrows;
    }
  };
}
