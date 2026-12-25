// wheel-joun 곡식을 싣는 배, 조운(작업자 c/) — 네모 받침 위 작은 지도: 왼쪽 서해 바다 · 오른쪽 한강 줄기(굽이쳐 서울 쪽으로) · 두 조창(물가 창고) · 경창(서울의 나라 창고) · 한강 모래톱.
// 조작: 물길 고르기(서해 바닷길 / 한강 줄기) · 배 고르기(1,000석 배 / 바닥이 평평한 200석 배) · 실을 곡식 슬라이더 · 「실어 보내기」 → 곡식 배가 조창에서 경창까지 물길을 따라 간다.
// 갈래: 서해 + 평평한 배 → failMany / 한강 + 큰 배 → failShallow(모래톱에 걸려 멈춤, 붉은 고리) / 맞는 짝 → success(경창에 곡식 가마니 더미). 곡식 양은 「연습용이에요」.
// 쉬움: 고른 물길이 노란 줄로 보인다. 보통: 물길 이름만. 검증 훅 window.__whJoun.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, plinthFor, light, rigid, tagSheet, el, btn, resultLine, levelRow, infoInto, slotView, setHook, Marker, C_COLOR } from '../common';
import { JOUN, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { Frame, hullGeo, woodDS, sailGeo, box } from './kit';

type P2 = [number, number];
// 지도는 위(뒤, −z)가 북쪽: 서해 조창은 한강 어귀보다 남쪽(앞)에 두고, 배는 바닷길을 북쪽으로 올라가 한강으로 들어간다
const SEA: P2[] = [[-0.45, 0.46], [-0.5, 0.24], [-0.38, 0.07],[0.3, 0.12], [0.62, -0.03]];
const RIV_UP: P2[] = [[1.15, -0.14], [0.88, -0.1], [0.7, -0.05], [0.62, -0.03]];
const RIVER: P2[] = [[1.2, -0.14], [0.88, -0.1], [0.7, -0.05], [0.3, 0.12], [-0.25, 0.05]];
const CAP = [1000, 200];
/** 뒤따르는 배와의 물길 거리 */
const GAP = 0.26;

function pathOf(pts: P2[]): { len: number; at(s: number): { x: number; z: number; ang: number } } {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const len = cum[cum.length - 1]!;
  return {
    len,
    at(s: number) {
      const q = Math.max(0, Math.min(len, s));
      let i = 1;
      while (i < pts.length - 1 && cum[i]! < q) i++;
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const u = (q - cum[i - 1]!) / Math.max(1e-6, cum[i]! - cum[i - 1]!);
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      return { x: a[0] + dx * u, z: a[1] + dz * u, ang: Math.atan2(-dx, -dz) };
    }
  };
}

function seg(a: P2, b: P2, w: number, h: number, mat: THREE.Material, y: number): THREE.Mesh {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = box(len, h, w, mat, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]));
  return m;
}

export function buildJoun(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const fr = new Frame(c, s, top);
  fr.plaque(tags, JOUN.title, JOUN.part, 0.8 + 0.012, C_COLOR);
  const grass = c.P.get('wh:grass', () => new THREE.MeshStandardMaterial({ color: 0x6f9a55, roughness: 0.95 }));
  const sand = c.P.get('wh:sand', () => new THREE.MeshStandardMaterial({ color: 0xd8c796, roughness: 0.95 }));
  const wy = top + 0.037;

  // 지도(정적): 땅 · 바다 · 강 · 모래톱 · 건물
  fr.stat.add(box(2.4, 0.03, 1.4, grass, 0, top + 0.015, 0));
  fr.stat.add(box(1.0, 0.04, 1.4, M.water, -0.7, top + 0.02, 0));
  for (let i = 1; i < RIVER.length; i++) fr.stat.add(seg(RIVER[i - 1]!, RIVER[i]!, 0.2, 0.034, M.water, top + 0.017));
  for (const p of RIVER.slice(1, -1)) {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.034, 14), M.water);
    j.position.set(p[0], top + 0.017, p[1]);
    fr.stat.add(j);
  }
  for (const [x, z, w, d] of [[0.88, -0.1, 0.13, 0.08], [0.95, -0.15, 0.06, 0.04], [0.82, -0.06, 0.05, 0.04]] as const) fr.stat.add(box(w, 0.012, d, sand, x, top + 0.033, z));
  const house = (x: number, z: number, w: number, d: number, h: number): void => {
    fr.stat.add(box(w, h, d, M.wood, x, top + 0.03 + h / 2, z));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.7, 4), M.ironDark);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, d / w);
    roof.position.set(x, top + 0.03 + h + h * 0.35, z);
    fr.stat.add(roof);
  };
  house(-0.1, 0.46,0.16, 0.12, 0.09); // 서해 조창
  house(1.1, 0.1, 0.16, 0.12, 0.09); // 한강 조창
  house(0.62, -0.32, 0.3, 0.16, 0.12); // 경창
  fr.bake();

  // 이름표(한 판)
  const L = JOUN.labels;
  const E = JOUN.exp;
  const lab = (t: string, lx: number, y: number, lz: number, col = C_COLOR): { text: string; pos: [number, number, number]; yaw: number; color: number } => ({ text: t, pos: fr.W(lx, y, lz), yaw: s.yaw, color: col });
  const sheet = tagSheet(
    [lab(E.routes[0]!, -0.8, top + 0.14, -0.3), lab(E.routes[1]!, 0.56, top + 0.08, 0.28), lab(L.jochang, 0.24, top + 0.08, 0.55),lab(L.jochang, 1.0, top + 0.34, 0.2), lab(L.gyeong, 0.55, top + 0.4, -0.3)],
    0.05
  );
  sheet.name = 'wh:joun:tags';
  c.kit.root.add(sheet);

  // 길 안내 줄(쉬움, 고른 물길만)
  const lineMat = c.P.get('wh:routeline', () => new THREE.MeshBasicMaterial({ color: 0xffd34a }));
  const mkLine = (pts: P2[]): THREE.Group => {
    const g = new THREE.Group();
    for (let i = 1; i < pts.length; i++) g.add(seg(pts[i - 1]!, pts[i]!, 0.014, 0.004, lineMat, wy + 0.004));
    rigid([g]);
    fr.root.add(g);
    g.visible = false;
    return g;
  };
  const line = [mkLine(SEA), mkLine(RIV_UP)];

  // 배(큰 배 · 바닥이 평평한 배) 각 3척
  const sackM = c.P.get('wh:sack', () => new THREE.MeshStandardMaterial({ color: 0xd9c493, roughness: 0.9 }));
  const mkBoat = (kind: number): THREE.Group => {
    const g = new THREE.Group();
    const h = new THREE.Group();
    if (kind === 0) {
      const hl = new THREE.Mesh(hullGeo({ L: 0.34, B: 0.12, D: 0.07, flat: 0.45, rise: 0.04, lift: 0.01 }), woodDS(c, 'wh:woodDS', 0x8a5a32));
      h.add(hl);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.3, 6), M.oak);
      mast.position.set(0, 0.2, -0.02);
      h.add(mast);
      const sl = new THREE.Mesh(sailGeo(0.17, 0.2, 0.03), M.canvas);
      sl.rotation.y = Math.PI / 2;
      sl.position.set(0, 0.34, -0.02);
      h.add(sl);
    } else {
      h.add(new THREE.Mesh(hullGeo({ L: 0.34, B: 0.13, D: 0.045, flat: 0.85, rise: 0.012, lift: 0 }), woodDS(c, 'wh:woodDS', 0x8a5a32)));
    }
    for (let i = 0; i < 4; i++) h.add(box(0.05, 0.035, 0.06, sackM, (i % 2 ? 0.026 : -0.026), kind === 0 ? 0.08 : 0.055, -0.05 + Math.floor(i / 2) * 0.08));
    rigid([h]);
    h.scale.setScalar(0.7);
    g.add(h);
    g.visible = false;
    fr.root.add(g);
    return g;
  };
  const fleet = [0, 1].map((k) => [mkBoat(k), mkBoat(k), mkBoat(k)]);
  // 경창의 곡식 가마니 더미
  const pile = new THREE.Group();
  for (let i = 0; i < 6; i++) pile.add(box(0.06, 0.04, 0.08, sackM, (i % 3) * 0.065 - 0.065, 0.02 + Math.floor(i / 3) * 0.04, 0));
  rigid([pile]);
  pile.position.set(...fr.W(0.36, top + 0.03, -0.24));
  pile.rotation.y = s.yaw;
  pile.visible = false;
  c.kit.root.add(pile);
  const marker = new Marker(0.07);

  light(c, fr.W(0, 5.4, 2.2), fr.W(0, top, 0), { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  let route = 0;
  let boatKind = 0;
  let grain = 2000;
  let easy = true;
  let fast = 1;
  let mode: 'idle' | 'run' | 'end' = 'idle';
  let sPos = 0;
  let stopAt = 1e9;
  let outcome = '';
  let result = '';
  let demo = -1;
  let demoT = 0;
  const paths = [pathOf(SEA), pathOf(RIV_UP)];
  let ui: { res: ReturnType<typeof resultLine>; need: HTMLElement; rb: { set(i: number): void }; bb: { set(i: number): void } } | null = null;

  const need = (): number => Math.ceil(grain / CAP[boatKind]!);
  const fmtNeed = (): string => E.need.replace('{수}', String(need()));
  const paintNeed = (): void => {
    if (ui) ui.need.textContent = fmtNeed();
  };
  const reset = (): void => {
    mode = 'idle';
    sPos = 0;
    outcome = '';
    result = '';
    stopAt = 1e9;
    pile.visible = false;
    marker.hide();
    ui?.res.set('', '');
    paintNeed();
  };
  const send = (): void => {
    reset();
    if (route === 0 && boatKind === 1) {
      // 서해 바닷길에 작은 배: 배가 너무 많이 필요 — 부두에 줄 선 모습만
      mode = 'end';
      outcome = 'failMany';
      result = E.failMany;
      ui?.res.set('bad', E.failMany);
      return;
    }
    mode = 'run';
    if (route === 1 && boatKind === 0) stopAt = 0.17;
    outcome = '';
  };
  const finish = (): void => {
    mode = 'end';
    if (route === 1 && boatKind === 0) {
      outcome = 'failShallow';
      result = E.failShallow;
      ui?.res.set('bad', E.failShallow);
    } else {
      outcome = 'success';
      result = E.success;
      pile.visible = true;
      ui?.res.set('ok', E.success);
    }
  };

  const exp = new Exp({
    title: JOUN.title,
    line: JOUN.line,
    desc: JOUN.desc,
    view: slotView(s, top, 2.4, 1.5),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      route = 0;
      boatKind = 0;
      grain = 2000;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
      });
      const rb = pp.choices(E.routes, (i) => {
        route = i;
        reset();
      });
      const bb = pp.choices(E.boats, (i) => {
        boatKind = i;
        reset();
      });
      pp.slider({
        label: E.grain.split('{수}')[0]!.trim(),
        min: 1000,
        max: 4000,
        step: 1000,
        value: grain,
        format: (v) => `${v}석`,
        onInput: (v) => {
          grain = v;
          reset();
        }
      });
      const needEl = el('div', 'wh-count');
      pp.body.appendChild(needEl);
      const r = el('div', 'wh-row');
      pp.body.appendChild(r);
      btn(r, E.send, send, true);
      btn(r, UI.demo, () => {
        reset();
        demo = 0;
        demoT = 0;
        route = 1;
        boatKind = 1;
        rb.set(1);
        bb.set(1);
        paintNeed();
        ui?.res.set('info', E.demo);
        send();
      });
      btn(r, UI.reset, reset);
      const res = resultLine(pp.body);
      ui = { res, need: needEl, rb, bb };
      reset();
      setHook('__whJoun', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('practice'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { ...STATIONS[s.id], desc: [] }, C_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whJoun', null);
      demo = -1;
      route = 0;
      boatKind = 0;
      grain = 2000;
      reset();
    }
  });

  const hook = {
    state: () => ({ route, boat: boatKind, grain, need: need(), mode, s: +sPos.toFixed(2), outcome, result, demo }),
    set fast(v: number) {
      fast = v;
    },
    set: (r: number, b: number, g?: number) => {
      route = r;
      boatKind = b;
      if (g) grain = g;
      ui?.rb.set(r);
      ui?.bb.set(b);
      reset();
    },
    send,
    reset
  };

  addStation(c, { id: s.id, title: JOUN.title, pos: [fr.W(0, 0, 1.3)[0], fr.W(0, 0, 1.3)[2]], exp, reach: 2.6, bubbleY: top + 1.2, verb: '실어 보내기' });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.05) * fast;
      marker.update(t);
      if (demo >= 0 && mode === 'end') {
        demoT += d;
        if (demoT > 1.4) {
          if (demo === 0) {
            demo = 1;
            demoT = 0;
            route = 0;
            boatKind = 0;
            ui?.rb.set(0);
            ui?.bb.set(0);
            send();
          } else demo = -1;
        }
      }
      line[0]!.visible = easy && route === 0 && ui !== null;
      line[1]!.visible = easy && route === 1 && ui !== null;
      const P = paths[route]!;
      if (mode === 'run') {
        sPos += d * 0.2;
        const lim = Math.min(P.len, route === 1 && boatKind === 0 ? stopAt : P.len);
        if (sPos >= lim) {
          sPos = lim;
          finish();
        }
      }
      // 배 놓기
      const n = Math.min(3, need());
      for (let k = 0; k < 2; k++)
        for (let i = 0; i < 3; i++) {
          const b = fleet[k]![i]!;
          // 뒤따르는 배는 앞 배와 떨어질 만큼 물길이 생긴 뒤에 나타난다(서로 겹치지 않게)
          const show = k === boatKind && i < n && (i === 0 || outcome === 'failMany' || (mode !== 'idle' && sPos >= i * GAP));
          b.visible = show;
          if (!show) continue;
          const q = P.at(mode === 'idle' ? 0 : sPos - i * GAP);
          b.position.set(q.x, wy - 0.015 + Math.sin(t * 2 + i) * 0.003, q.z);
          b.rotation.y = q.ang;
          b.rotation.z = outcome === 'failShallow' && i === 0 ? 0.14 : 0;
          if (outcome === 'failMany') {
            // 부두에 줄 선 배(가로로)
            b.position.set(-0.4 - i * 0.15, wy - 0.015, 0.46);
            b.rotation.y = 0;
          }
        }
      if (outcome === 'failShallow') marker.at(fleet[0]![0]!, [0, 0.0, 0], 0, true);
      else marker.hide();
    },
    dispose() {
      setHook('__whJoun', null);
    }
  };
}
