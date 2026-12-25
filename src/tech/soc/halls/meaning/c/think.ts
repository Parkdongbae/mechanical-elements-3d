// meaning-think 「생각해 보기: 영향을 미리 내다봐요」(작업자) — 둥근 받침 위 「영향 평가 둥근 탁자」: 가운데 새 기술 카드 자리, 둘레 다섯 칸
// (경제·사회·윤리·문화·환경) 판, 뒤쪽에 세운 「줄일 방법」 메모 판. 체험: 새 기술 카드를 고르면(가운데 카드가 바뀌고 다섯 칸이 켜짐)
// 칸마다 초록(좋은 영향)·주황(걱정되는 영향) 스티커를 붙인다(3D 칸 위에 스티커 원판이 붙음, 한 가지당 칸마다 두 장까지 — 다시 누르면 0 으로).
// 줄일 방법 한 줄은 고를 수 있게(input.mn-input) — 적으면 메모 판에 보인다. 「끝내기」: 기술을 안 골랐으면 needTech, 칸이 하나라도 비면 badEmpty
// (빈 칸이 판에 붉게), 다 채우면 성공 + 창 안 막대(칸마다 스티커 수). 정답·채점 없음. 글은 data.ts 의 THINK(V1-058, V1-062~073, 판정 3·13).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Board, el, resultLine, levelRow, infoInto, setHook, light, row, plinthFor, wrapText, Timeline, C_COLOR, GOOD as GOOD_C, type ResLine } from '../common';
import { FONT } from '../../../../../musk/kit/text';
import { THINK, STATIONS, UI, NOTE_SYMBOL } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const T = THINK.exp;
const CELLS = THINK.cells;
/** 스티커 한 가지당 칸마다 최대 장 수 */
const PER = 2;
const ORANGE = 0xe08a2a;
/** 판 반지름(m) · 가운데 카드 반지름 · 칸 안쪽/바깥 */
const R = 1.0;
const R0 = 0.36;
const R1 = 0.4;
/** 칸 k 의 가운데 각(판 위에서 본 각, +x 에서 +z 쪽으로) — 칸 2 가 앞(통로 쪽) 가운데 */
const ang = (k: number): number => Math.PI / 2 + (k - 2) * ((Math.PI * 2) / 5);

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  light(c, [x, 5.0, z + 1.8], [x, top, z], { intensity: 150, angle: 0.4 });
  // 탁자 판(평평, 조명 영향 없음) — 판 위쪽이 먼 쪽(북쪽)
  const PX = 1024;
  const table = new Board(PX, PX, R * 2, R * 2, () => undefined, 0.9);
  (table.mesh.material as THREE.MeshBasicMaterial).alphaTest = 0.5;
  table.mesh.geometry.rotateX(-Math.PI / 2);
  table.mesh.position.set(x, top + 0.008, z);
  c.kit.root.add(table.mesh);
  // 줄일 방법 메모 판(뒤쪽에 세움, 남쪽을 봄)
  const memo = new Board(512, 160, 0.9, 0.28, () => undefined, 0.9);
  memo.mesh.position.set(x, top + 0.2, z - 0.86);
  memo.mesh.rotation.x = -0.25;
  c.kit.root.add(memo.mesh);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.32, 0.03), c.M.woodDark);
  stand.position.set(x, top + 0.19, z - 0.88);
  stand.rotation.x = -0.25;
  c.statics.add(stand);
  // 스티커 원판(InstancedMesh 하나)
  const stickerMat = c.P.get('mn:c:sticker', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
  const stickers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 20), stickerMat, CELLS.length * PER * 2);
  stickers.frustumCulled = false;
  for (let i = 0; i < stickers.instanceMatrix.count; i++) stickers.setColorAt(i, new THREE.Color(0xffffff));
  stickers.count = 0;
  c.kit.root.add(stickers);
  const marker = new Marker(0.12);
  // 이름표
  tags.add(THINK.title, [x, top + 1.25, z - 0.9], { yaw: 0, color: C_COLOR, scale: 1.5 });
  tags.add(THINK.labels.memo, [x, top + 0.42, z - 0.84], { yaw: 0, color: C_COLOR });
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let tech = -1;
  let memoText = '';
  let flagged: string[] = [];
  let done = false;
  const cnt: Record<string, [number, number]> = {};
  const clearCnt = (): void => {
    for (const k of CELLS) cnt[k.id] = [0, 0];
  };
  clearCnt();
  let ui: {
    res: ResLine;
    techs: HTMLButtonElement[];
    cells: Map<string, { ask: HTMLElement; btns: HTMLButtonElement[] }>;
    input: HTMLInputElement;
    bars: HTMLCanvasElement;
  } | null = null;

  const filled = (id: string): boolean => cnt[id]![0] + cnt[id]![1] > 0;

  function drawTable(): void {
    table.setDraw((g, w) => {
      const cx = w / 2;
      const k = w / (R * 2);
      g.beginPath();
      g.arc(cx, cx, R * k - 4, 0, Math.PI * 2);
      g.fillStyle = '#efe6d6';
      g.fill();
      const on = tech >= 0;
      CELLS.forEach((cl, i) => {
        const a = ang(i);
        const half = Math.PI / 5;
        g.beginPath();
        g.arc(cx, cx, R * k - 14, a - half + 0.02, a + half - 0.02);
        g.arc(cx, cx, R1 * k, a + half - 0.02, a - half + 0.02, true);
        g.closePath();
        const [gn, wn] = cnt[cl.id]!;
        g.fillStyle = !on ? '#ddd3c2' : gn + wn ? (gn >= wn ? 'rgba(63,160,96,.28)' : 'rgba(224,138,42,.3)') : '#fbf6ec';
        g.fill();
        g.lineWidth = flagged.includes(cl.id) ? 12 : 5;
        g.strokeStyle = flagged.includes(cl.id) ? '#e0402a' : on ? '#3f9a6a' : '#b3a690';
        g.stroke();
        g.fillStyle = on ? '#1d1a16' : '#8a7f70';
        g.font = `900 64px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const rr = 0.83 * k;
        g.fillText(cl.name, cx + Math.cos(a) * rr, cx + Math.sin(a) * rr);
      });
      // 가운데 새 기술 카드 자리
      g.beginPath();
      g.arc(cx, cx, R0 * k, 0, Math.PI * 2);
      g.fillStyle = on ? '#fff6e4' : '#e6dccb';
      g.fill();
      g.lineWidth = 6;
      g.setLineDash(on ? [] : [18, 12]);
      g.strokeStyle = on ? '#c8733a' : '#a89a86';
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = on ? '#2a1c10' : '#8a7f70';
      g.font = `900 ${on ? 50 : 40}px ${FONT}`;
      g.textBaseline = 'top';
      const txt = on ? T.techs[tech]! : THINK.labels.center;
      const lines = Math.min(3, Math.ceil(g.measureText(txt).width / (R0 * k * 1.6)));
      g.textAlign = 'center';
      wrapText(g, txt, cx, cx - (lines * 58) / 2, R0 * k * 1.6, 58, 3);
    });
  }
  function drawMemo(): void {
    memo.setDraw((g, w, h) => {
      g.fillStyle = '#fbf3df';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8733a';
      g.fillRect(0, 0, 10, h);
      g.fillStyle = '#7a6a56';
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(T.memoLabel, 26, 14);
      g.fillStyle = '#1d1a16';
      g.font = `800 34px ${FONT}`;
      if (memoText) wrapText(g, memoText, 26, 60, w - 46, 42, 2);
      else {
        g.strokeStyle = '#c9bca6';
        g.lineWidth = 3;
        g.setLineDash([10, 8]);
        g.beginPath();
        g.moveTo(26, 110);
        g.lineTo(w - 24, 110);
        g.stroke();
        g.setLineDash([]);
      }
    });
  }
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  function layStickers(): void {
    let n = 0;
    CELLS.forEach((cl, i) => {
      const a = ang(i);
      const [gn, wn] = cnt[cl.id]!;
      const put = (j: number, color: number, kind: number): void => {
        const da = (j - 0.5) * 0.24;
        const rr = kind === 0 ? 0.54 : 0.68;
        m4.makeTranslation(x + Math.cos(a + da) * rr, top + 0.016, z + Math.sin(a + da) * rr);
        stickers.setMatrixAt(n, m4);
        stickers.setColorAt(n, col.set(color));
        n++;
      };
      for (let j = 0; j < gn; j++) put(j, GOOD_C, 0);
      for (let j = 0; j < wn; j++) put(j, ORANGE, 1);
    });
    stickers.count = n;
    stickers.instanceMatrix.needsUpdate = true;
    if (stickers.instanceColor) stickers.instanceColor.needsUpdate = true;
  }
  function drawBars(): void {
    if (!ui) return;
    const cv = ui.bars;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(128,128,128,.12)';
    g.fillRect(0, 0, W, H);
    g.font = `800 15px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const bw = W / CELLS.length;
    const base = H - 26;
    const unit = (base - 18) / PER;
    CELLS.forEach((cl, i) => {
      const [gn, wn] = cnt[cl.id]!;
      const x0 = i * bw + bw / 2;
      g.fillStyle = '#3fa060';
      g.fillRect(x0 - 17, base - gn * unit, 15, gn * unit);
      g.fillStyle = '#e08a2a';
      g.fillRect(x0 + 2, base - wn * unit, 15, wn * unit);
      g.fillStyle = getComputedStyle(cv).color || '#888';
      g.fillText(cl.name, x0, H - 7);
      g.font = `800 12px ${FONT}`;
      if (gn) g.fillText(String(gn), x0 - 9.5, base - gn * unit - 3);
      if (wn) g.fillText(String(wn), x0 + 9.5, base - wn * unit - 3);
      g.font = `800 15px ${FONT}`;
    });
    g.strokeStyle = 'rgba(128,128,128,.6)';
    g.beginPath();
    g.moveTo(4, base + 0.5);
    g.lineTo(W - 4, base + 0.5);
    g.stroke();
  }
  const paint = (): void => {
    drawTable();
    layStickers();
    if (!ui) return;
    ui.techs.forEach((b, i) => b.classList.toggle('sel', tech === i));
    for (const cl of CELLS) {
      const u = ui.cells.get(cl.id)!;
      u.ask.style.display = easy ? '' : 'none';
      u.btns.forEach((b, k) => {
        const v = cnt[cl.id]![k] ?? 0;
        b.querySelector('small')!.textContent = String(v);
        b.classList.toggle('sel', v > 0);
        b.classList.toggle('bad', flagged.includes(cl.id));
      });
    }
    ui.bars.style.display = done ? '' : 'none';
    if (done) drawBars();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    tech = -1;
    memoText = '';
    flagged = [];
    done = false;
    clearCnt();
    marker.hide();
    if (ui) {
      ui.res.set('', '');
      ui.input.value = '';
    }
    drawMemo();
    paint();
  };
  const pickTech = (i: number): void => {
    if (!ui || i < 0 || i >= T.techs.length) return;
    if (tech !== i) {
      clearCnt();
      flagged = [];
      done = false;
      marker.hide();
    }
    tech = i;
    // 마지막 카드(생성형 인공지능, V1-071)는 무엇을 하는지 한 줄을 보인다
    const gen = i === T.techs.length - 1;
    ui.res.set(gen ? 'info' : '', gen ? T.genAi : '');
    paint();
  };
  /** 'econ:good' | 'econ:worry' — 다시 누르면 늘고, 최대를 넘으면 0 으로 */
  const stick = (id: string, kind: 0 | 1): boolean => {
    if (!ui || !cnt[id]) return false;
    if (tech < 0) {
      ui.res.set('bad', T.needTech);
      return false;
    }
    const v = cnt[id]!;
    v[kind] = (v[kind] + 1) % (PER + 1);
    flagged = flagged.filter((f) => f !== id);
    if (!flagged.length) marker.hide();
    if (done && !CELLS.every((cl) => filled(cl.id))) done = false;
    if (!demo && ui.res.kind() === 'bad') ui.res.set('', '');
    paint();
    return true;
  };
  const setMemo = (t: string): void => {
    memoText = t.trim().slice(0, 40);
    if (ui && ui.input.value !== t) ui.input.value = t;
    drawMemo();
  };
  const finish = (): boolean => {
    if (!ui) return false;
    if (tech < 0) {
      ui.res.set('bad', T.needTech);
      return false;
    }
    const empty = CELLS.filter((cl) => !filled(cl.id)).map((cl) => cl.id);
    if (empty.length) {
      flagged = empty;
      done = false;
      const k = CELLS.findIndex((cl) => cl.id === empty[0]);
      marker.at(c.kit.root, [x + Math.cos(ang(k)) * 0.62, top + 0.06, z + Math.sin(ang(k)) * 0.62]);
      marker.mesh.rotation.x = -Math.PI / 2;
      ui.res.set('bad', T.badEmpty);
      paint();
      return false;
    }
    flagged = [];
    marker.hide();
    done = true;
    demo = false;
    ui.res.set('ok', T.success);
    paint();
    return true;
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    tl.add(0.4, () => {
      pickTech(1);
      ui?.res.set('info', T.demo[0]!);
    });
    tl.add(1.6, () => ui?.res.set('info', T.demo[1]!));
    const plan: [string, 0 | 1][] = [
      ['econ', 0],
      ['soc', 0],
      ['eth', 1],
      ['cult', 0],
      ['env', 1],
      ['soc', 1]
    ];
    tl.add(1.4, () => ui?.res.set('info', T.demo[2]!));
    for (const [id, k] of plan) tl.add(0.55, () => stick(id, k));
    tl.add(0.6, () => setMemo(T.memoHint.replace(/^예:\s*/, '')));
    tl.add(1.2, () => finish());
  };

  const view = { pos: [x, top + 1.9, z + 2.0] as [number, number, number], target: [x, top + 0.05, z - 0.1] as [number, number, number] };
  const exp = new Exp({
    title: THINK.title,
    line: THINK.line,
    desc: THINK.desc,
    view,
    orbit: [1.4, 5.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.pick);
      const stop = (): void => {
        if (demo) {
          tl.cancel();
          demo = false;
        }
      };
      p.body.appendChild(el('p', 'mn-sec', T.techLabel));
      const chips = el('div', 'mn-chips');
      const techs = T.techs.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          stop();
          pickTech(i);
        });
        chips.appendChild(b);
        return b;
      });
      p.body.appendChild(chips);
      const cells = new Map<string, { ask: HTMLElement; btns: HTMLButtonElement[] }>();
      for (const cl of CELLS) {
        p.body.appendChild(el('p', 'mn-sec', cl.name));
        const ask = el('p', 'mk-exp-note', cl.ask);
        p.body.appendChild(ask);
        const r = el('div', 'mn-chips');
        const btns = ([T.stickers.good, T.stickers.worry] as const).map((lab, k) => {
          const b = el('button', '', lab);
          b.type = 'button';
          b.style.borderColor = k === 0 ? 'rgba(63,160,96,.8)' : 'rgba(224,138,42,.8)';
          b.append(' ', el('small'));
          b.addEventListener('click', () => {
            stop();
            stick(cl.id, k as 0 | 1);
          });
          r.appendChild(b);
          return b;
        });
        p.body.appendChild(r);
        cells.set(cl.id, { ask, btns });
      }
      p.body.appendChild(el('p', 'mn-sec', T.memoLabel));
      const input = el('input', 'mn-input');
      input.type = 'text';
      input.maxLength = 40;
      input.placeholder = T.memoHint;
      input.value = memoText;
      input.addEventListener('input', () => {
        stop();
        setMemo(input.value);
      });
      input.addEventListener('keydown', (e) => e.stopPropagation());
      p.body.appendChild(input);
      const res = resultLine(p.body);
      row(p.body, [[UI.finish, () => (stop(), finish()), true]]);
      p.body.appendChild(el('p', 'mn-sec', T.bars));
      const bars = el('canvas');
      bars.width = 320;
      bars.height = 130;
      bars.style.cssText = 'width:100%;max-width:340px;height:auto;display:block;margin:4px 0';
      p.body.appendChild(bars);
      ui = { res, techs, cells, input, bars };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(T.note), ' ', noteEl(NOTE_SYMBOL));
      p.body.appendChild(n);
      if (done) res.set('ok', T.success);
      paint();
      setHook('__mnC', hook);
    },
    after: (_x, p) => {
      const a = el('div', 'mn-rule');
      a.appendChild(el('b', '', T.asksTitle));
      for (const q of T.asks) a.appendChild(el('p', '', q));
      p.body.appendChild(a);
      infoInto(p, STATIONS[THINK.id], C_COLOR);
    },
    exit: () => {
      tl.cancel();
      demo = false;
      marker.hide();
      ui = null;
      setHook('__mnC', null);
    }
  });
  const hook = {
    tech: (i: number) => pickTech(i),
    /** 'econ:good' | 'env:worry' */
    stick: (a: string) => {
      const [id, k] = a.split(':');
      return stick(id ?? '', k === 'worry' ? 1 : 0);
    },
    memo: (t: string) => setMemo(String(t ?? '')),
    finish: () => finish(),
    demo: () => startDemo(),
    reset: () => reset(),
    state: () => ({ station: THINK.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', easy, demo, tech: tech >= 0 ? T.techs[tech] : '', cnt: JSON.parse(JSON.stringify(cnt)) as Record<string, [number, number]>, stickers: stickers.count, memo: memoText, flagged: [...flagged], done })
  };
  c.kit.station({ id: THINK.id, title: THINK.title, pos: [x, z + 1.35], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: THINK.verb, experience: exp, desc: THINK.desc });
  drawMemo();
  paint();

  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
    },
    dispose() {
      tl.cancel();
      table.tex.dispose();
      memo.tex.dispose();
      setHook('__mnC', null);
    }
  };
}
