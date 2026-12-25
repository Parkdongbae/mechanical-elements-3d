// right-period 「보호 기간 맞추기」 — 받침 위 권리 상자 다섯(특허·실용신안·디자인·상표·저작재산권, FLAG_COLOR) 앞에 모래시계 하나씩,
// 상자 뒤에 「보호 기간 줄자」 판(권리마다 막대). 맞는 기간 카드를 이으면 막대가 채워지고 모래가 흐르기 시작해요.
// 상표 상자 위에는 도는 화살 고리 — 「다시 등록」을 누르면 고리가 돌고 막대가 다음 10년으로 이어져요.
// 체험: 권리(카드 다섯) → 기간 카드(칸 일곱). 덫 카드(1·4·6)는 그 까닭 글, 그 밖 틀림은 그 권리의 바른 문장. 글은 data.ts 의 PERIOD(N2-036~044, N1-120, R-02).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, type Sorter, type SortCard, type SortBin, Exp, Marker, Timeline, Board, el, resultLine, levelRow, row, sorter, noteRow, infoInto, setHook, frame, frontView, frontPos, world, toStatic, box, cyl, rigid, ease, fastK, colorMat, wrapLines, addStation, B_COLOR, FLAG_COLOR } from '../common';
import { PERIOD, STATIONS, UI, fill } from '../data';
import { FONT, css } from '../../../../../musk/kit/text';
import type { Slot } from '../zone';

const T = PERIOD.exp;
const L = PERIOD.labels;
const COL_X = [-0.88, -0.44, 0, 0.44, 0.88];
const BOX_Z = -0.18;
const GLASS_Z = 0.16;
/** 권리마다 막대 길이(20년 = 1) — data.ts 의 바른 문장에 있는 햇수만 */
const BAR: Record<string, { len: number; years: number | null }> = {
  patent: { len: 1, years: 20 },
  utility: { len: 0.5, years: 10 },
  design: { len: 1, years: 20 },
  mark: { len: 0.5, years: 10 },
  copy: { len: 1, years: null }
};

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, PERIOD.title, 1.35, true);
  const g = f.g;
  const M = c.M;
  const R = T.rights;
  // ── 권리 상자 다섯 + 모래시계 틀(정적) ──
  const glassGeo: THREE.BufferGeometry[] = [];
  R.forEach((r, i) => {
    const x = COL_X[i]!;
    const col = colorMat(c, FLAG_COLOR[r.id]!, 0.6, 0.05);
    toStatic(c, f, box(col, [0.3, 0.2, 0.24], [x, 0.1, BOX_Z]), box(M.ink, [0.31, 0.02, 0.25], [x, 0.21, BOX_Z]), box(M.paper, [0.16, 0.05, 0.004], [x, 0.11, BOX_Z + 0.122]));
    // 모래시계 틀: 위·아래 판 + 기둥 셋
    toStatic(c, f, cyl(M.woodDark, 0.06, 0.014, [x, 0.007, GLASS_Z], 'y', 16), cyl(M.woodDark, 0.06, 0.014, [x, 0.207, GLASS_Z], 'y', 16));
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      toStatic(c, f, cyl(M.woodDark, 0.006, 0.2, [x + Math.cos(a) * 0.052, 0.107, GLASS_Z + Math.sin(a) * 0.052], 'y', 6));
    }
    // 유리(위·아래 원뿔) — 정적, 유리 재질 한 메시로 모음
    const up = new THREE.ConeGeometry(0.045, 0.093, 16, 1, true);
    up.rotateX(Math.PI);
    up.translate(x, 0.107 + 0.0465, GLASS_Z);
    const dn = new THREE.ConeGeometry(0.045, 0.093, 16, 1, true);
    dn.translate(x, 0.107 - 0.0465, GLASS_Z);
    glassGeo.push(up, dn);
  });
  {
    const gm = new THREE.Group();
    for (const geo of glassGeo) gm.add(new THREE.Mesh(geo, M.glass));
    rigid([gm]);
    gm.children.forEach((m) => toStatic(c, f, m as THREE.Mesh));
  }
  // ── 모래(움직임): 위 원뿔은 목에서 줄어들고, 아래 원뿔은 바닥에서 쌓인다 ──
  const sand = colorMat(c, 0xe0b45a, 0.8, 0);
  const topGeo = new THREE.ConeGeometry(0.04, 0.083, 14);
  topGeo.rotateX(Math.PI);
  topGeo.translate(0, 0.0415, 0); // 꼭지가 원점(목)
  const botGeo = new THREE.ConeGeometry(0.04, 0.083, 14);
  botGeo.translate(0, 0.0415, 0); // 바닥이 원점
  const sandTop: THREE.Mesh[] = [];
  const sandBot: THREE.Mesh[] = [];
  COL_X.forEach((x) => {
    const a = new THREE.Mesh(topGeo, sand);
    a.position.set(x, 0.11, GLASS_Z);
    const b = new THREE.Mesh(botGeo, sand);
    b.position.set(x, 0.016, GLASS_Z);
    b.scale.set(1, 0.001, 1);
    g.add(a, b);
    sandTop.push(a);
    sandBot.push(b);
  });
  // ── 상표 상자 위 도는 화살 고리(움직임, 한 메시) ──
  const ring = new THREE.Group();
  ring.position.set(COL_X[3]!, 0.36, BOX_Z);
  {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 28, Math.PI * 1.6), colorMat(c, FLAG_COLOR.mark!, 0.4, 0.2));
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 10), colorMat(c, FLAG_COLOR.mark!, 0.4, 0.2));
    head.position.set(0.09 * Math.cos(Math.PI * 1.6), 0.09 * Math.sin(Math.PI * 1.6), 0);
    head.rotation.z = Math.PI * 1.6;
    ring.add(arc, head);
  }
  g.add(ring);
  rigid([ring]);
  toStatic(c, f, cyl(M.steel, 0.006, 0.14, [COL_X[3]!, 0.27, BOX_Z], 'y', 6));

  // ── 보호 기간 줄자 판(상자 뒤) ──
  let easy = true;
  const placed: Record<string, boolean> = {};
  let renewed = false;
  const board = new Board(1024, 300, 2.16, 0.63, (gg, w, h) => {
    gg.fillStyle = 'rgba(22,24,42,0.92)';
    gg.fillRect(0, 0, w, h);
    const cw = w / 5;
    R.forEach((r, i) => {
      const x0 = i * cw + 14;
      const bw = cw - 28;
      gg.fillStyle = css(FLAG_COLOR[r.id]!);
      gg.fillRect(x0, 14, bw, 8);
      gg.fillStyle = '#f4f2fb';
      gg.textAlign = 'center';
      gg.textBaseline = 'top';
      gg.font = `900 38px ${FONT}`;
      gg.fillText(r.t, x0 + bw / 2, 34);
      const b = BAR[r.id]!;
      const on = !!placed[r.id];
      const by = 104;
      const bh = 44;
      const len = bw * (r.id === 'mark' ? 0.5 : b.len);
      // 막대 바탕(빈 줄)
      gg.strokeStyle = 'rgba(255,255,255,0.35)';
      gg.lineWidth = 3;
      gg.strokeRect(x0, by, bw, bh);
      if (on) {
        gg.fillStyle = css(FLAG_COLOR[r.id]!);
        gg.fillRect(x0, by, len, bh);
        if (r.id === 'mark' && renewed) {
          gg.globalAlpha = 0.6;
          gg.fillRect(x0 + len + 4, by, len - 4, bh);
          gg.globalAlpha = 1;
        }
        gg.fillStyle = '#ffffff';
        gg.font = `900 30px ${FONT}`;
        gg.textBaseline = 'middle';
        gg.fillText(b.years ? fill(T.years, { 수: b.years }) : L.life, x0 + Math.max(len, bw * 0.5) / 2, by + bh / 2);
      }
      // 쉬움: 막대 옆 시작·끝 표시
      if (easy || on) {
        gg.fillStyle = '#e6c46a';
        gg.fillRect(x0, by - 8, 4, bh + 16);
        gg.fillRect(x0 + len - 4, by - 8, 4, bh + 16);
        gg.font = `800 22px ${FONT}`;
        gg.textBaseline = 'top';
        gg.textAlign = 'left';
        gg.fillText(L.start, x0, by + bh + 12);
        gg.textAlign = 'right';
        gg.fillText(r.id === 'mark' ? L.renew : L.end, x0 + bw, by + bh + 12);
      }
      // 이은 카드 글(짧게 줄바꿈)
      if (on) {
        gg.fillStyle = '#d8def6';
        gg.font = `700 21px ${FONT}`;
        gg.textAlign = 'left';
        gg.textBaseline = 'top';
        wrapLines(gg, T.cards[r.ok]!, bw).slice(0, 3).forEach((ln, k) => gg.fillText(ln, x0, by + bh + 46 + k * 26));
      }
    });
  });
  board.mesh.position.set(0, 0.72, -0.5);
  g.add(board.mesh);
  toStatic(c, f, box(M.woodDark, [2.22, 0.69, 0.03], [0, 0.72, -0.52]), box(M.woodDark, [0.04, 0.4, 0.04], [-0.9, 0.2, -0.52]), box(M.woodDark, [0.04, 0.4, 0.04], [0.9, 0.2, -0.52]));
  tags.add(L.line, world(f, [0, 1.12, -0.5]), { yaw: s.yaw, color: B_COLOR });

  const marker = new Marker(0.07);
  const tl = new Timeline();
  /** 모래 흐름(0 가득 위 → 1 다 내려옴) */
  const level = [0, 0, 0, 0, 0];
  let spin = 0;
  let done = false;
  let ui: { res: Result; sort: Sorter; renewBtn: HTMLButtonElement } | null = null;

  const idx = (id: string): number => R.findIndex((r) => r.id === id);
  const resetAll = (): void => {
    tl.cancel();
    done = false;
    renewed = false;
    marker.hide();
    for (const k of Object.keys(placed)) delete placed[k];
    level.fill(0);
    ui?.sort.reset();
    ui?.res.set('', '');
    if (ui) ui.renewBtn.disabled = true;
    board.redraw();
  };
  const judge = (card: SortCard, bin: SortBin): { ok: boolean; text: string } => {
    const r = R[idx(card.id)]!;
    const k = Number(bin.id.slice(1));
    if (k === r.ok) return { ok: true, text: `${fill(T.good, { 권리: r.t })} ${T.right[r.id]}${r.id === 'mark' ? ' ' + T.renewHint : ''}` };
    if (k === 1 && ['patent', 'utility', 'design'].includes(r.id)) return { ok: false, text: T.trapReg };
    if (k === 4 && r.id === 'mark') return { ok: false, text: T.trapForever };
    if (k === 6 && r.id === 'copy') return { ok: false, text: T.trapCopyReg };
    return { ok: false, text: T.right[r.id]! };
  };
  const onPlace = (card: SortCard, _bin: SortBin, ok: boolean): void => {
    const i = idx(card.id);
    if (ok) {
      marker.hide();
      placed[card.id] = true;
      if (card.id === 'mark' && ui) ui.renewBtn.disabled = false;
      board.redraw();
    } else marker.at(g, [COL_X[i]!, 0.3, BOX_Z + 0.14]);
  };
  const renew = (): void => {
    if (!placed.mark || !ui) return;
    renewed = true;
    spin = Math.PI * 2;
    level[3] = 0;
    board.redraw();
    if (done) ui.res.set('ok', `${T.renewDone} ${T.ok}`);
    else ui.res.set('info', T.renewDone);
  };
  const startDemo = (): void => {
    resetAll();
    ui?.res.set('info', T.demo);
    tl.add(1.0, () => ui?.sort.place('patent', 'k0'));
    tl.add(1.2, () => ui?.sort.place('utility', 'k2'));
    tl.add(1.2, () => ui?.sort.place('design', 'k0'));
    tl.add(1.2, () => ui?.sort.place('mark', 'k3'));
    tl.add(1.2, renew);
    tl.add(1.4, () => ui?.sort.place('copy', 'k5'));
  };

  const view = frontView(f, 2.4, 1.4, 0.48);
  const exp = new Exp({
    title: PERIOD.title,
    line: PERIOD.line,
    desc: PERIOD.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        board.redraw();
      });
      p.body.appendChild(el('p', '', T.how));
      const res = resultLine(p.body);
      const sort = sorter(
        p.body,
        {
          bins: T.cards.map((t, k) => ({ id: `k${k}`, label: t })),
          cards: R.map((r) => ({ id: r.id, label: r.t, ok: [`k${r.ok}`] })),
          res,
          judge,
          onPlace,
          onDone: () => {
            done = true;
            res.set('ok', `${T.ok} ${T.okMore}`);
          }
        },
        { pick: UI.pickCard, left: UI.left, meaning: UI.meaning }
      );
      const [renewBtn] = row(p.body, [[T.renew, renew]]);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      ui = { res, sort, renewBtn: renewBtn! };
      // 기간은 값 표의 실제 값이라 「체험용 숫자」 꼬리표를 달지 않는다
      noteRow(p.body, ['simple', 'size']);
      sort.setEasy(easy);
      resetAll();
      setHook(PERIOD.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[PERIOD.id]),
    exit: () => {
      tl.cancel();
      marker.hide();
      ui = null;
      setHook(PERIOD.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: PERIOD.id,
      easy,
      done,
      renewed,
      placed: Object.keys(placed),
      sand: level.map((v) => Math.round(v * 100) / 100),
      sort: ui?.sort.state(),
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    }),
    /** place('권리id,카드번호') — 권리: patent·utility·design·mark·copy, 카드 0~6 */
    place: (a: string) => {
      const [card, k] = String(a).split(',');
      ui?.sort.place(card!, `k${k}`);
    },
    renew,
    demo: startDemo,
    reset: resetAll
  };
  addStation(c, { id: PERIOD.id, title: PERIOD.title, pos: frontPos(f, 1.3), exp, desc: PERIOD.desc, bubbleY: f.top + 1.45 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      R.forEach((r, i) => {
        if (placed[r.id]) level[i] = Math.min(1, level[i]! + dt / 6);
        const v = level[i]!;
        const k = Math.max(0.001, Math.cbrt(1 - v));
        sandTop[i]!.scale.setScalar(k);
        sandTop[i]!.visible = v < 0.999;
        sandBot[i]!.scale.set(1, Math.max(0.001, v), 1);
      });
      if (spin > 0) {
        const d = Math.min(spin, dt * 5);
        spin -= d;
        ring.rotation.z -= d;
      } else if (placed.mark) ring.rotation.z = ease(ring.rotation.z, ring.rotation.z - 0.02, dt, 5);
    },
    dispose() {
      setHook(PERIOD.id, null);
    }
  };
}
