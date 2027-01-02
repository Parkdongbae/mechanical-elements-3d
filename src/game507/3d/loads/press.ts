// 내리치고 누르는 부하: 도장 망치·프레스·펀치·가위·바이스 (2D: public/game507/js/loads.js, loads2.js)
import * as THREE from 'three';
import { mesh } from '../../../models/parts/geom';
import { B, C, clamp, ease, grp, link, M, pin, plate, type P2, S, spray, spun, strut, T, TAU, tr, U, V, sign } from '../kit';
import { burst, COLORS, counter, forceSign, live, pressLever, scatter, swing } from '../loadkit';
import type { Model, ModelMap } from '../types';

const star = (r: number): THREE.Shape => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r; if (i) s.lineTo(q * Math.cos(a), q * Math.sin(a)); else s.moveTo(q * Math.cos(a), q * Math.sin(a)); } s.closePath(); return s; };
const flat = (o: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => { o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); return o; };
/** 공구를 잡아 주는 C 자 틀: 뒤 기둥 + 위 머리 + 공구 막대를 곧게 잡는 안내 고리(guides = 높이들). 막대·지레는 틀 앞(z ≥ -0.1)을 지나간다 */
function frame(g: THREE.Group, x: number, top: number, fl: number, m: THREE.Material, m2: THREE.Material, guides: number[]): void {
  g.add(B(0.26, top + fl, 0.5, m, x, (top - fl) / 2, -0.72), B(0.5, 0.3, 0.86, m2, x, top, -0.54));
  for (const y of guides) g.add(B(0.3, 0.14, 0.62, m, x, y, -0.45), T('y', 0.075, 0.16, 0.2, M.steelD(), x, y, 0));
}

export default {
  stamp_hammer: {
    build(c): Model {
      const g = grp();
      const fl = 150 * U;
      const look = c.look;
      const pound = look === 'mortar' || look === 'tteok';
      const smith = look === 'forge' || look === 'wheel';
      const PY = 88 * U; const HX = 110 * U;
      const Y = (y: number): number => (150 - y) * U;
      // 틀
      g.add(B(0.16, 1.9 + fl, 0.18, M.wood(), 0, (1.9 - fl) / 2, -0.42), B(0.16, 1.9 + fl, 0.18, M.wood(), 2.45, (1.9 - fl) / 2, -0.42), B(3.0, 0.2, 0.24, M.wood(), 1.2, 1.9, -0.42), B(2.45, 0.12, 0.14, M.woodD(), 1.22, Y(103), -0.42), B(0.5, 0.14, 0.5, M.woodD(), HX, Y(103), -0.2), T('y', 0.1, 0.18, 0.2, M.iron(), HX, Y(103), 0), C('z', 0.06, 0.62, M.steelD(), 0, PY, -0.1));
      const lev = grp(g, 0, PY);
      const ls = new THREE.Shape();
      const w = 0.1; ([[-w, w], [1.52, w], [1.52, -w], [w, -w], [w, -1.3], [-w, -1.3]] as P2[]).forEach(([x, y], i) => (i ? ls.lineTo(x, y) : ls.moveTo(x, y))); ls.closePath();
      const slot = (x: number, y: number, a: number, b: number): void => { const h = new THREE.Path(); h.moveTo(x - a, y - b); h.lineTo(x + a, y - b); h.lineTo(x + a, y + b); h.lineTo(x - a, y + b); h.closePath(); ls.holes.push(h); };
      slot(HX - 0.02, 0, 0.14, 0.055); slot(0, -PY - 0.03, 0.055, 0.14);
      lev.add(plate(ls, 0.1, M.brass(), 0, 0, 0.14), C('z', 0.13, 0.18, M.red(), 0, 0, 0.14));
      const bar = C('x', 0.055, 0.5, M.steel(), 0, 0); const p1 = pin(0, 0, 0.1, 0.05, 0.3); g.add(bar, p1);
      const ram = grp(g, HX);
      ram.add(C('y', 0.075, 1.7, M.chrome(), 0, Y(105)), pin(0, PY + 0.0, 0.1, 0.05, 0.3));
      const pn = ram.children[1]!;
      const h0 = Y(232); // 머리 밑면
      if (pound) ram.add(C('y', 0.27, 0.5, M.wood(), 0, h0 + 0.6), C('y', 0.2, 0.4, M.wood(), 0, h0 + 0.2, 0, 0.24), S(0.2, M.wood(), 0, h0 + 0.05, 0, 0.5), T('y', 0.26, 0.285, 0.08, M.woodD(), 0, h0 + 0.7));
      else ram.add(B(0.72, 0.56, 0.6, smith ? M.iron() : M.red(), 0, h0 + 0.46), B(0.54, 0.18, 0.46, M.steelD(), 0, h0 + 0.09), ...(smith ? [B(0.74, 0.07, 0.62, M.steel(), 0, h0 + 0.62)] : []));
      if (!pound) { const q = sign(tr('쿵!'), 0.46, 0.28, smith ? '#4d6076' : '#c94f3b', '#ffffff'); q.position.set(0, h0 + 0.44, 0.305); ram.add(q); }
      const hit = burst(0.5); hit.o.position.set(HX, Y(244), 0); g.add(hit.o);
      const plates: { g: THREE.Group; st: THREE.Mesh }[] = [];
      let work: THREE.Mesh | null = null; let bits: THREE.Mesh[] = []; let sparks: ReturnType<typeof spray> | null = null;
      const top = Y(244);
      if (pound) {
        const bm = look === 'tteok' ? M.stone() : M.woodD();
        g.add(spun([[0, -fl], [0.5, -fl], [0.46, -fl + 0.1], [0.3, -fl + 0.24], [0.66, top - 0.14], [0.72, top + 0.14], [0.62, top + 0.14], [0.5, top - 0.1], [0, top - 0.14]], bm, 44, HX));
        if (look === 'tteok') { work = S(0.5, M.white(), HX, top - 0.05, 0, 0.35); g.add(work); } else bits = Array.from({ length: 26 }, (_, i) => { const a = i * 2.4; const r = 0.1 + 0.36 * Math.sqrt(i / 26); const q = S(0.05, M.paint(0xe9b949), HX + r * Math.cos(a), top - 0.06, r * Math.sin(a), 1.3); g.add(q); return q; });
      } else if (smith) {
        const s = new THREE.Shape(); ([[-0.7, top - 0.14], [0.5, top - 0.14], [0.98, top - 0.2], [0.6, top - 0.36], [0.28, top - 0.4], [0.38, -fl], [-0.38, -fl], [-0.28, top - 0.4], [-0.6, top - 0.3]] as P2[]).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
        g.add(plate(s, 0.5, M.steelD(), HX, 0, 0, 0.02));
        if (look === 'wheel') { const q = grp(g, HX, top - 0.07); q.add(T('y', 0.46, 0.66, 0.14, M.glow()), C('y', 0.14, 0.16, M.glow()), T('y', 0.64, 0.72, 0.05, M.glowY(), 0, -0.04)); for (let i = 0; i < 6; i++) { const h = grp(q); h.rotation.y = (i * TAU) / 6; h.add(B(0.4, 0.09, 0.09, M.glow(), 0.3, 0)); } } else { g.add(B(1.2, 0.14, 0.26, M.glow(), HX + 0.06, top - 0.07), B(0.9, 0.03, 0.1, M.glowY(), HX + 0.06, top + 0.005)); const tg = B(0.8, 0.05, 0.05, M.iron(), HX + 1.0, top + 0.06, 0.03); tg.rotation.z = 0.16; const t2 = tg.clone(); t2.position.z = -0.05; g.add(tg, t2); }
        sparks = scatter(30, 0xffb020, 3, HX, top + 0.02, 0, 0.55, 0.4, 0.5, 0.025); g.add(sparks.o);
      } else {
        g.add(B(2.9, 0.16, 0.7, M.steelD(), 1.45, top - 0.34), B(0.6, top - 0.26 + fl, 0.6, M.iron(), HX, (top - 0.34 - fl) / 2)); for (const x of [0.2, 2.7]) c.stand(x, top - 0.4, 0, 'leg', 0.12);
        g.add(B(2.9, 0.06, 0.66, M.rubber(), 1.45, top - 0.24));
        for (let i = 0; i < 4; i++) { const q = grp(g, 0, top - 0.1); const st = flat(plate(star(0.17), 0.012, M.red()), 0, 0.1, 0); q.add(B(0.62, 0.19, 0.5, M.steel()), st); plates.push({ g: q, st }); }
      }
      let hits = 0; let hi = false; let at = -9;
      return {
        group: g, floor: fl,
        update(t, s) {
          const f = s.in / 88; const low = Math.min(s.lo, s.in) / 88; const lift = 110 * (f - low); // 막대가 x 만큼 밀면 망치 핀은 110·x/88 만큼 올라간다
          if (t === 0 || s.mode !== 'run') { hits = 0; hi = false; at = -9; }
          lev.rotation.z = Math.atan(f);
          ram.position.y = (lift - 12) * U;
          pn.position.y = PY + (12 + 110 * low) * U;
          p1.position.x = s.in * U; bar.position.x = s.in * U - 0.2; 
          if (s.mode === 'run') { const big = Math.min(25, (110 * (s.hi - s.lo)) / 88 * 0.6); if (lift > big) hi = true; if (hi && lift < big * 0.16) { hi = false; hits++; at = t; } }
          const now = t - at < 0.2;
          hit.set(now);
          if (work) { work.scale.set(now ? 1.12 : 1, now ? 0.18 : 0.35, now ? 1.12 : 1); }
          bits.forEach((q, i) => { q.position.y = top - 0.06 + (now ? 0.1 + (i % 3) * 0.08 : 0); });
          sparks?.set(s.dt, t - at < 0.28);
          const sh = hits ? hits - 1 + ease((t - at - 0.12) / 0.4) : 0;
          const first = Math.floor(sh) - 1;
          plates.forEach((q, i) => { const k = first + i; const x = HX + (sh - k) * 0.9; q.g.position.x = x; q.g.visible = x > 0.05 && x < 2.85; q.st.visible = k < hits; });
        }
      };
    }
  },
  press_plate: {
    build(c): Model {
      const g = grp();
      const can = c.look === 'can';
      const fl = 2.15; const bed = -1.78;
      const hitY = can ? bed + 0.22 : bed + 0.14;
      const L = pressLever(g, c, hitY, 0.42, (q) => { q.add(B(0.78, 0.34, 0.66, M.red(), 0, 0.25), B(0.6, 0.12, 0.52, M.steelD(), 0, 0.06)); if (!can) { const s = plate(star(0.14), 0.02, M.yellow(), 0, 0.27, 0.335); q.add(s); } });
      const X = L.x;
      frame(g, X, 0.75, fl, M.teal(), M.tealD(), L.guides);
      g.add(B(1.3, bed + fl, 1.0, M.iron(), X, (bed - fl) / 2, -0.1));
      const q = forceSign(c.need.forceMin ?? 1, 0.5); q.position.set(X, 1.05, -0.5); g.add(q);
      const mark = flat(plate(star(0.2), 0.01, M.red()), X, hitY + 0.006, 0);
      const cans: THREE.Group = grp(g, X, bed);
      if (can) for (const [x, z, k] of [[-0.24, 0.12, 0], [0.02, 0.16, 1], [0.26, 0.1, 2], [-0.12, -0.14, 3], [0.14, -0.13, 4]] as number[][]) { const h = grp(cans, x, 0, z); h.add(C('y', 0.11, 0.36, M.chrome(), 0, 0.18), C('y', 0.113, 0.22, M.paint(COLORS[k!]!), 0, 0.18)); } else { g.add(B(0.9, 0.14, 0.62, c.look === 'steel' ? M.chrome() : M.brass(), X, bed + 0.07), mark); }
      const hit = burst(0.56); hit.o.position.set(X, hitY, 0); g.add(hit.o);
      const cnt = counter();
      let low = 0;
      return {
        group: g, floor: fl, ropeIn: false,
        update(t, s) {
          const d = L.set(s);
          const r = cnt(t, d, live(s));
          if (t === 0 || s.mode !== 'run') low = 0;
          low = Math.max(low, d);
          const lin = c.inSig.kind === 'lin';
          mark.visible = r.n > 0 && !(!lin && t - r.at > 0.25 && d < 0.3);
          cans.scale.y = clamp(1 - (1 - 0.22 / 0.36) * clamp((low - 0.75) / 0.25) , 0.3, 1);
          hit.set(r.n > 0 && t - r.at < 0.25);
        }
      };
    }
  },
  punch: {
    build(c): Model {
      const g = grp();
      const hide = c.look === 'leather';
      const fl = 2.15; const bed = -1.72;
      const body = hide ? M.paint(0xa9643a) : M.steel();
      const top = bed + 0.1;
      const L = pressLever(g, c, top - 0.05, 0.5, (q) => { q.add(C('y', 0.085, 0.3, M.chrome(), 0, 0.15), B(0.36, 0.26, 0.36, M.red(), 0, 0.37)); });
      const X = L.x;
      frame(g, X, 0.75, fl, M.teal(), M.tealD(), L.guides);
      g.add(B(0.9, bed + fl, 0.9, M.iron(), X, (bed - fl) / 2, -0.1)); for (const k of [-1, 1]) { g.add(B(1.1, 0.06, 0.5, M.steelD(), X + k * 0.95, bed - 0.03)); c.stand(X + k * 1.35, bed - 0.04, 0, 'leg', 0.1); }
      const sq = forceSign(c.need.forceMin ?? 1, 0.5); sq.position.set(X, 1.05, -0.5); g.add(sq);
      g.add(B(3.0, 0.1, 0.42, body, X, bed + 0.05));
      if (hide) { for (const z of [-0.17, 0.17]) for (let i = 0; i < 22; i++) g.add(B(0.07, 0.006, 0.014, M.cream(), X - 1.4 + i * 0.133, top + 0.002, z)); g.add(B(0.07, 0.1, 0.6, M.brass(), X - 1.52, bed + 0.08), B(0.07, 0.1, 0.6, M.brass(), X - 1.86, bed + 0.08), B(0.4, 0.1, 0.07, M.brass(), X - 1.69, bed + 0.08, 0.28), B(0.4, 0.1, 0.07, M.brass(), X - 1.69, bed + 0.08, -0.28)); }
      const holes = Array.from({ length: 7 }, () => { const o = C('y', 0.095, 0.006, M.black(), 0, top + 0.002, 0); g.add(o); return o; });
      const slug = C('y', 0.08, 0.06, body, X, 0, 0.3); g.add(slug);
      const hit = burst(0.34); hit.o.position.set(X, top, 0); g.add(hit.o);
      const cnt = counter();
      return {
        group: g, floor: fl,
        update(t, s) {
          const d = L.set(s);
          const r = cnt(t, d, live(s));
          const since = t - r.at;
          const dx = (r.n ? r.n - 1 + ease((since - 0.3) / 0.3) : 0) * 0.3;
          holes.forEach((o, i) => { const k = Math.max(0, r.n - 7) + i; const x = X - k * 0.3 + dx; o.visible = k < r.n && x < X + 1.45; o.position.x = x; });
          slug.visible = r.n > 0 && since < 0.45; slug.position.set(X + 0.1, top - since * since * 3.5, 0.3 + since * 0.9);
          hit.set(r.n > 0 && since < 0.2);
        }
      };
    }
  },
  shears: {
    build(c): Model {
      const root = grp();
      const SH = 0.75; // 가위는 오른쪽으로 물려 놓는다: 들어오는 막대의 이음쇠가 오가는 자리와 지레 상자가 그 앞에 들어간다
      const g = grp(root, SH);
      const fl = 150 * U;
      const X = 106 * U; const Y = -24 * U;
      g.add(B(0.46, fl + Y - 0.1, 0.4, M.woodD(), X, (Y - 0.1 - fl) / 2, -0.28), B(1.3, 0.12, 0.9, M.wood(), X, -fl + 0.06, -0.1), C('z', 0.13, 0.5, M.brass(), X, Y, 0));
      const mk = (m: THREE.Material, arm: THREE.Material, k: number): THREE.Group => { const q = grp(g, X, Y, k * 0.055); q.add(plate([[-0.08, -0.05 * k], [1.5, k * 0.01], [1.46, k * 0.12], [0.1, k * 0.26], [-0.08, k * 0.2]], 0.07, m)); if (k > 0) q.add(B(0.14, 0.84, 0.09, arm, 0, 0.44)); else { const a = B(0.14, 0.7, 0.09, arm, -0.22, -0.34); a.rotation.z = -0.6; q.add(a); } return q; };
      const low = mk(M.steelD(), M.tealD(), -1); const up = mk(M.chrome(), M.red(), 1);
      // 들어오는 막대 → 지레 상자(작은 움직임을 키운다) → 미는 막대 → 이음 막대(길이가 변하지 않는다) → 손잡이 끝의 핀
      const BX0 = 0.62; const BL = 0.5; const LK = 0.5; const HL = 0.72; // 상자 왼쪽 면·길이, 이음 막대 길이, 받침점 → 손잡이 핀
      const bx = grp(root, BX0 + BL / 2, 0, -0.03); bx.add(B(BL, 0.34, 0.4, M.iron()), B(BL - 0.1, 0.03, 0.3, M.steelD(), 0, 0.18, 0), C('z', 0.07, 0.02, M.yellow(), 0, 0, 0.205), T('x', 0.055, 0.1, 0.07, M.brass(), -BL / 2 - 0.02, 0, 0.03), T('x', 0.055, 0.1, 0.07, M.brass(), BL / 2 + 0.02, 0, 0.03)); c.stand(BX0 + BL / 2, -0.15, -0.03, 'leg', 0.12);
      const tipX = (ang: number): number => SH + X - HL * Math.sin(ang) - Math.sqrt(LK * LK - (Y + HL * Math.cos(ang)) ** 2);
      const LO = tipX(0.42) - BX0 - 0.05;
      const i1 = strut(0.05, M.steel()); const out = grp(root); out.add(C('x', 0.05, LO, M.steel(), -LO / 2, 0), B(0.2, 0.16, 0.16, M.steelD()), C('z', 0.04, 0.3, M.steel(), 0, 0, 0.09));
      const rod = link(LK, 0.1, 0.05, M.brass(), 0.16); const pn = pin(0, 0, 0.12, 0.05, 0.2); root.add(i1.o, rod.o, pn);
      // 쇠판: 벤 금을 따라 두 쪽으로 벌어진다
      const x0 = X + 0.5; const W = 1.5;
      const sheet = (k: number): THREE.Mesh => { const o = B(W, 0.03, 0.62, M.steel(), 0, 0, k * 0.31); return o; };
      const ga = grp(g, x0 + W, Y, 0); const gb = grp(g, x0 + W, Y, 0);
      const a = sheet(1); a.position.x = -W / 2; const b = sheet(-1); b.position.x = -W / 2; ga.add(a); gb.add(b);
      g.add(B(0.2, 0.1, 1.1, M.iron(), x0 + W - 0.05, Y - 0.08, 0)); c.stand(SH + x0 + W - 0.05, Y - 0.1, 0.4, 'leg', 0.1); c.stand(SH + x0 + W - 0.05, Y - 0.1, -0.4, 'leg', 0.1);
      const line = B(1, 0.006, 0.02, M.black(), 0, 0.018, 0); const lg = grp(g, x0, Y + 0.002, 0); lg.add(line);
      const sp = spray(20, 0xffb020, 3, (u, k, p) => { p.set(x0 + k * 0.7 + 0.2 * u, Y + 0.4 * u * (1 - u) * 2, (((k * 9) % 1) - 0.5) * 1.1 * u); return 0.022; }); g.add(sp.o);
      const q = sign(tr('싹둑!'), 0.8, 0.36, '#fffdf7', '#d23f31'); q.position.set(x0 + 0.6, Y + 1.0, 0); g.add(q);
      const cnt = counter();
      return {
        group: root, floor: fl,
        update(t, s) {
          const lin = c.inSig.kind === 'lin';
          const d = s.mode !== 'run' ? 0 : ((lin ? clamp(s.p) * 2 - 1 : swing(s)) + 1) / 2 * (s.show === 'weak' ? 0.4 : 1);
          const r = cnt(t, d, live(s));
          const since = t - r.at;
          const ang = 0.42 * (1 - d); // 손잡이를 오른쪽으로 밀면 윗날이 내려온다
          up.rotation.z = ang; low.rotation.z = -ang * 0.35;
          const hx = X - HL * Math.sin(ang); const hy = Y + HL * Math.cos(ang);
          const tx = tipX(ang);
          i1.set(V(Math.min(s.in * U, BX0 - 0.02), 0, 0), V(BX0 + BL / 2, 0, 0)); out.position.x = tx; pn.position.set(SH + hx, hy, 0.12); rod.set([tx, 0], [SH + hx, hy]);
          const k = r.n ? (r.n - 1) % 6 : -1; // 여섯 번에 한 장
          const cut = k < 0 ? 0 : (k + 1) / 6;
          lg.visible = cut > 0 && cut < 1; line.scale.x = cut * W; line.position.x = (cut * W) / 2;
          const open = k === 5 ? clamp((since - 0.1) * 2) : 0;
          ga.rotation.y = -0.07 * cut; gb.rotation.y = 0.07 * cut;
          ga.position.z = open * 0.3; gb.position.z = -open * 0.3; ga.position.y = gb.position.y = Y - open * open * 0.25;
          sp.set(s.dt, r.n > 0 && since < 0.25); q.visible = r.n > 0 && since < 0.35;
        }
      };
    }
  },
  vise: {
    build(c): Model {
      const g = grp();
      const fl = 150 * U;
      const Y = (y: number): number => (150 - y) * U;
      const SH = 0.45; // 바이스를 오른쪽으로 물려 놓는다: 움직이는 턱이 처음 자리에서도 나사 받침(x 0.5)을 삼키지 않게
      const X = (x: number): number => (x - 20) * U + SH;
      g.add(B(3.7 + SH, 0.26, 1.3, M.wood(), X(186) - SH / 2, Y(244), 0)); for (const x of [X(56) - SH, X(312)]) for (const z of [-0.5, 0.5]) c.stand(x, Y(252), z, 'leg', 0.18);
      g.add(B(3.1 + SH + 0.35, 0.2, 0.5, M.steelD(), X(196) - (SH + 0.35) / 2, Y(216), 0), B(0.14, 0.24, 0.64, M.iron(), 0.32, Y(206)), T('x', 0.1, 0.22, 0.24, M.teal(), 0.5, 0), B(0.2, 0.8, 0.3, M.teal(), 0.5, -0.5));
      g.add(plate([[X(256), Y(106)], [X(290), Y(106)], [X(306), Y(208)], [X(256), Y(208)]], 0.8, M.teal(), 0, 0, 0, 0.02), B(0.14, 0.86, 0.86, M.steelD(), X(253), Y(140)));
      const jaw = grp(g);
      jaw.add(plate([[-34 * U, Y(106)], [0, Y(106)], [0, Y(208)], [-48 * U, Y(208)]], 0.8, M.teal(), 0, 0, 0, 0.02), B(0.14, 0.86, 0.86, M.steelD(), 3 * U, Y(140)), C('x', 0.1, 1.5 + SH, M.chrome(), -0.9 - SH / 2, 0));
      for (let i = 0; i < 12; i++) jaw.add(T('x', 0.09, 0.125, 0.03, M.steelD(), -0.45 - i * 0.085, 0));
      const w0 = X(246) - 0.01;
      g.add(B(0.7, 0.84, 0.4, M.steel(), w0 - 0.57, -0.8, 0)); // 공작물을 받치는 받침: 물리기 전에도 공중에 뜨지 않는다
      const work = grp(g);
      const wb = B(1.0, 0.8, 0.6, M.woodL(), 0, 0); work.add(wb); for (const [x, y] of [[-0.1, 0.18], [0.12, -0.04], [-0.06, -0.24]] as P2[]) work.add(B(0.62, 0.02, 0.01, M.woodD(), x, y, 0.302));
      const word = sign(tr('꽉!'), 0.6, 0.38, '#fffdf7', '#d23f31'); word.position.set(X(206), Y(56), 0); g.add(word);
      const lock = grp(g, X(206), Y(86)); const sh = mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20, Math.PI), M.steelD()); sh.position.y = 0.1; lock.add(B(0.32, 0.24, 0.12, M.brass()), sh, C('z', 0.03, 0.14, M.black()));
      const T0 = 70;
      const gap = T0 * U; // 물건에 닿기까지 움직이는 거리
      return {
        group: g, floor: fl,
        update(t, s) {
          const p = clamp(s.p);
          const mv = s.mode === 'run' ? p * gap : 0;
          const x = w0 - 1.0 - 0.1 - gap + mv;
          jaw.position.x = x;
          const drop = s.show === 'leak' && t > 1.4 && p < 0.5;
          work.position.set(w0 - 0.57, drop ? 0.06 : 0.02, 0); work.rotation.z = drop ? 0.16 : 0;
          const held = live(s) && p > 0.96;
          word.visible = lock.visible = held; word.position.y = Y(56) + 0.02 * Math.sin(t * 6);

        }
      };
    }
  }
} satisfies ModelMap;
