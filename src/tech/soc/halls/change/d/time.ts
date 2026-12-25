// change-time 「기술이 바뀌는 빠르기와 일자리」 — 받침 위 「기술 연표 두루마리」(굽이진 긴 두루마리, 시대 칸 다섯이 산업 혁명 뒤로 점점 좁아짐) + 뒤에 세운 사회 표 판(사회 넷).
// 체험: 시대 막대(누르면 그 칸이 빛남, 때는 쉬움에서 보임) + 「직업을 사회에 놓기」(직업 카드 열 장 → 사회 칸 셋, 놓은 직업은 표 판에 쓰임). 글은 data.ts 의 TIME·STATIONS.
// 그리기: 두루마리 판 1 + 표 판 1 + 정적 묶음 1(합침) = 3. 그림자 없음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT, css } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, Board, Timeline, el, row, resultLine, infoInto, setHook, rigid, frame, frontView, box, cyl, rng, D_COLOR, PAPER_C } from '../common';
import { STATIONS, TIME, UI, fill } from '../data';
import type { Slot } from '../zone';
import { wrapText } from './util';

const T = TIME.exp;
/** 시대 칸 폭(합 1) — 산업 혁명 뒤로 점점 좁아진다(실제 비례가 아니다) */
const WIDTHS = [0.32, 0.24, 0.18, 0.14, 0.12];
const ERA_COLORS = [0xa77a3c, 0x8a6a48, 0x6a7f8f, 0x4a7fb5, 0x3d7fd0];
const BIN_COLORS = [0xb7793f, 0x8a6a48, 0x3d7fd0, 0x7a58c8];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TIME.title, TIME.parts.scroll, 1.68);
  const M = c.M;
  const G = new THREE.Group();
  f.g.add(G);

  // ── 받침 위: 판, 두루마리 막대, 표 판 다리 ──
  G.add(box(M.woodDark, [2.5, 0.05, 1.0], [0, 0.025, 0]));
  for (const x of [-1.16, 1.16]) {
    G.add(cyl(M.woodLight, 0.065, 0.62, [x, 0.36, 0.12]));
    G.add(cyl(M.brass, 0.085, 0.03, [x, 0.69, 0.12]), cyl(M.brass, 0.085, 0.03, [x, 0.06, 0.12]));
  }
  for (const x of [-0.85, 0.85]) G.add(box(M.woodDark, [0.05, 0.78, 0.05], [x, 0.44, -0.625])); // 눕힌 판 뒤(판 앞으로 뚫고 나오지 않게)

  // ── 두루마리(굽이진 띠) ──
  let selEra = -1;
  let drawnEra = -2;
  const scroll = new Board(2048, 256, 2.24, 0.52, (g, w, h) => drawScroll(g, w, h), 0.85);
  const ribbon = ribbonGeo();
  scroll.mesh.geometry.dispose();
  scroll.mesh.geometry = ribbon;
  (scroll.mesh.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  G.add(scroll.mesh);
  function drawScroll(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = css(PAPER_C);
    g.fillRect(0, 0, w, h);
    let x0 = 0;
    TIME.eras.forEach((e, i) => {
      const cw = WIDTHS[i]! * w;
      g.fillStyle = css(ERA_COLORS[i]!);
      g.fillRect(x0 + 4, 14, cw - 8, h - 28);
      if (selEra >= 0 && i !== selEra) {
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(x0 + 4, 14, cw - 8, h - 28);
      }
      if (i === selEra) {
        g.fillStyle = 'rgba(255,255,255,0.2)';
        g.fillRect(x0 + 4, 14, cw - 8, h - 28);
        g.strokeStyle = '#ffd84a';
        g.lineWidth = 12;
        g.strokeRect(x0 + 10, 20, cw - 20, h - 40);
      }
      g.fillStyle = '#fffaf0';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.font = `800 ${cw > 400 ? 66 : cw > 280 ? 54 : 44}px ${FONT}`;
      const fs = cw > 400 ? 66 : cw > 280 ? 54 : 44;
      wrapText(g, e.name, x0 + cw / 2, h / 2 - fs * 0.9, cw - 40, fs * 1.2, 2);
      x0 += cw;
    });
  }

  // ── 사회 표 판 ──
  let flashBin = -1;
  const placed = new Map<string, number>();
  let expOn = false;
  let easy = true;
  const soc = new Board(1536, 540, 1.9, 0.668, (g, w, h) => drawSoc(g, w, h));
  soc.mesh.position.set(0, 0.98, -0.62);
  soc.mesh.rotation.x = -0.28;
  G.add(soc.mesh);
  function drawSoc(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#0c1a24';
    g.fillRect(0, 0, w, h);
    const pad = 14;
    const cw = (w - pad * 5) / 4;
    TIME.societies.forEach((so, i) => {
      const x = pad + i * (cw + pad);
      const bin = i < 3 ? i : -1;
      const got = bin >= 0 ? T.jobs.filter((j) => placed.get(j.key) === bin) : [];
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(x, pad, cw, h - pad * 2);
      g.fillStyle = css(BIN_COLORS[i]!);
      g.fillRect(x, pad, cw, 92);
      g.fillStyle = '#fffaf0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 50px ${FONT}`;
      g.fillText(so.name, x + cw / 2, pad + 48);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#d9e4ec';
      g.font = `700 29px ${FONT}`;
      const showMean = !expOn || easy;
      if (showMean) wrapText(g, so.mean, x + 18, pad + 148, cw - 36, 38, 5);
      g.fillStyle = '#ffd27a';
      g.font = `800 31px ${FONT}`;
      if (!expOn || bin < 0) wrapText(g, so.jobs, x + 18, 352, cw - 36, 40, 5);
      else got.forEach((j, k) => g.fillText(j.text, x + 18, 352 + k * 44));
      if (expOn && bin >= 0 && got.length) {
        g.strokeStyle = '#46e07a';
        g.lineWidth = 8;
        g.strokeRect(x + 4, pad + 4, cw - 8, h - pad * 2 - 8);
      }
      if (flashBin === bin && bin >= 0) {
        g.strokeStyle = '#ff5a40';
        g.lineWidth = 14;
        g.strokeRect(x + 4, pad + 4, cw - 8, h - pad * 2 - 8);
      }
    });
  }
  rigid([G]);

  // ───────── 상태 ─────────
  const tl = new Timeline();
  let demo = false;
  let fast = 1;
  let selJob = -1;
  let flashT = 0;
  const order = T.jobs.map((_, i) => i);
  {
    const r = rng(5);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
  }
  let ui: {
    res: ReturnType<typeof resultLine>;
    count: HTMLElement;
    tip: HTMLElement;
    eraBtns: HTMLButtonElement[];
    jobBtns: HTMLButtonElement[];
    binBtns: HTMLButtonElement[];
  } | null = null;

  const paint = (): void => {
    if (!ui) return;
    ui.count.textContent = fill(T.placed, { 수: placed.size });
    ui.jobBtns.forEach((b, i) => {
      const used = placed.has(T.jobs[i]!.key);
      b.classList.toggle('used', used);
      b.classList.toggle('sel', i === selJob);
      b.disabled = used;
    });
    ui.binBtns.forEach((b) => (b.disabled = selJob < 0));
    ui.eraBtns.forEach((b, i) => b.classList.toggle('sel', i === selEra));
    ui.tip.textContent = easy && selEra >= 0 ? `${TIME.eras[selEra]!.name}: ${TIME.eras[selEra]!.when}` : '';
    soc.redraw();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    placed.clear();
    selJob = -1;
    selEra = -1;
    flashBin = -1;
    flashT = 0;
    ui?.res.set('', '');
    paint();
  };
  const putJob = (ji: number, bin: number): void => {
    const j = T.jobs[ji]!;
    if (placed.has(j.key)) return;
    if (j.bin === bin) {
      placed.set(j.key, bin);
      selJob = -1;
      if (placed.size === T.jobs.length) ui?.res.set('ok', T.ok);
      else ui?.res.set('', '');
    } else {
      ui?.res.set('bad', j.key === 'worker' && bin === 0 ? T.failWorkerFarm : T.failBin[j.bin]!);
      flashBin = bin;
      flashT = 0.9;
    }
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    for (const ji of order) {
      tl.add(0.55, () => {
        selJob = ji;
        paint();
      });
      tl.add(0.35, () => putJob(ji, T.jobs[ji]!.bin));
    }
    tl.add(0.2, () => (demo = false));
  };

  const view = frontView(f, 3.0, 1.35, 0.45);
  const exp = new Exp({
    title: STATIONS[TIME.id].title,
    line: STATIONS[TIME.id].line,
    desc: STATIONS[TIME.id].desc ?? [],
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      expOn = true;
      easy = true;
      const help = el('p', 'mk-exp-note', T.easy);
      p.choices(UI.levels, (i) => {
        easy = i === 0;
        help.textContent = easy ? T.easy : T.normal;
        ui?.binBtns.forEach((b, bi) => {
          b.querySelector('small')?.remove();
          if (easy) b.appendChild(el('small', '', TIME.societies[bi]!.mean));
        });
        reset();
      });
      p.body.appendChild(help);
      // 시대 막대
      p.body.appendChild(el('p', 'cg-sec', TIME.parts.bar));
      p.body.appendChild(el('p', '', TIME.barHow));
      const eraBox = el('div', 'cg-pick');
      const eraBtns = TIME.eras.map((e, i) => {
        const b = el('button', '', e.name);
        b.type = 'button';
        b.addEventListener('click', () => {
          selEra = i;
          paint();
        });
        eraBox.appendChild(b);
        return b;
      });
      p.body.appendChild(eraBox);
      const tip = el('div', 'cg-tip');
      p.body.appendChild(tip);
      const sn = el('p', 'mk-exp-note', TIME.scrollNote);
      sn.append(' ', noteEl('exp'));
      p.body.appendChild(sn);
      // 직업을 사회에 놓기
      p.body.appendChild(el('p', 'cg-sec', T.title));
      p.body.appendChild(el('p', '', T.how));
      const jobBox = el('div', 'cg-pick');
      const jobBtns = order.map((ji) => {
        const b = el('button', '', T.jobs[ji]!.text);
        b.type = 'button';
        b.dataset.key = T.jobs[ji]!.key;
        b.addEventListener('click', () => {
          selJob = ji;
          paint();
        });
        jobBox.appendChild(b);
        return b;
      });
      // 단추는 섞은 차례로 놓였으니 T.jobs 번호 차례로 다시 맞춘다(paint 가 쓴다)
      const byJob: HTMLButtonElement[] = [];
      order.forEach((ji, k) => (byJob[ji] = jobBtns[k]!));
      p.body.appendChild(jobBox);
      // 뜻이 길어 한 줄에 하나씩: 이름 위, 뜻 아래
      const binBox = el('div');
      Object.assign(binBox.style, { display: 'grid', gap: '6px', margin: '6px 0' });
      const binBtns = T.bins.map((name, bi) => {
        const b = el('button', 'mk-btn');
        b.type = 'button';
        Object.assign(b.style, { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', whiteSpace: 'normal', textAlign: 'left', width: '100%' });
        b.appendChild(el('span', '', name));
        if (easy) b.appendChild(el('small', '', TIME.societies[bi]!.mean));
        b.addEventListener('click', () => {
          if (selJob >= 0) putJob(selJob, bi);
        });
        binBox.appendChild(b);
        return b;
      });
      p.body.appendChild(binBox);
      const count = el('p', 'cg-count');
      p.body.appendChild(count);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', TIME.scaleNote);
      p.body.appendChild(n);
      ui = { res, count, tip, eraBtns, jobBtns: byJob, binBtns };
      reset();
      setHook('__cgD', hook);
    },
    after: (_x, p) => {
      infoInto(p, STATIONS[TIME.id], D_COLOR);
      p.body.appendChild(el('p', 'cg-sec', TIME.think.title));
      const ol = el('div');
      for (const q of TIME.think.items) ol.appendChild(el('p', '', q));
      p.body.appendChild(ol);
    },
    exit: () => {
      expOn = false;
      tl.cancel();
      demo = false;
      placed.clear();
      selEra = -1;
      flashBin = -1;
      ui = null;
      drawnEra = -2;
      soc.redraw();
      setHook('__cgD', null);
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
      id: TIME.id,
      easy,
      demo,
      era: selEra,
      selJob,
      placed: [...placed.keys()],
      count: placed.size,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  c.kit.station({ id: TIME.id, title: TIME.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[TIME.id].desc });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      if (!expOn) {
        // 전시 중: 시대 칸이 차례로 빛난다
        selEra = Math.floor(t / 2.4) % TIME.eras.length;
      }
      if (flashT > 0) {
        flashT = Math.max(0, flashT - dt);
        if (flashT === 0) {
          flashBin = -1;
          soc.redraw();
        } else if (flashT + dt >= 0.9 - 1e-6) soc.redraw();
      }
      if (drawnEra !== selEra) {
        drawnEra = selEra;
        scroll.redraw();
      }
    },
    dispose() {
      setHook('__cgD', null);
    }
  };
}

/** 굽이진 띠(뒤에서 보면 글이 뒤집히지만 양면). 가로 x −1.12 ~ 1.12, 높이 0.1 ~ 0.62, 앞뒤 z 가 사인으로 굽이침 */
function ribbonGeo(): THREE.BufferGeometry {
  const N = 120;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = -1.12 + 2.24 * u;
    const z = 0.12 + 0.2 * Math.sin(u * Math.PI * 3);
    pos.push(x, 0.1, z, x, 0.62, z);
    uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
