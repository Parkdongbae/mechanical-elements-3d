// signal-semaphore-play 탑의 팔로 낱말 보내기: 부호책(체험용 작은 책)에서 낱말을 고르고 → 손잡이로 막대·팔 모양을 맞추고 → 보내면
// 옆 탑이 망원경으로 읽어 같은 모양을 만들고 → 다음 탑이 이어 받아 마지막 탑에서 낱말로 읽어요. 쉬움: 부호책에 모양 그림, 보통: 숫자와 한 줄 글만.
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, Demo, OK_COLOR, addNote, addStation, creamBack, hangPhoto, inkCss, levelChoice, light, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, btnRow, cyl, easelAt, loc, mesh, panelView, stand } from './util';
import { type Shape, TowerSet, addTowerBody, MAST_TOP, sameShape, shapeCanvas } from './tower';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.semPlay;
const SLOT = SLOTS['signal-semaphore-play']!;
const XS = [-1.0, 0.1, 1.2];
const SC = 0.6;

export function buildPlay(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.75, 0.7, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(3.4, 0.05, 1.3, M.grass, 0, 0.025, 0, st);
  const sky = c.P.get('sg:skyPanel', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xbcd2e0 : 0x2a3a48, roughness: 0.9 }));
  box(3.5, 1.5, 0.05, sky, 0, 0.75, -0.6, st);
  for (const x of XS) addTowerBody(c, st, x, 0.05, 0, SC);
  // 망원경(옆 탑 둘의 발치) — 놋쇠 통
  for (const x of XS.slice(1)) {
    const t = cyl(0.025, 0.03, 0.3, M.brass, x - 0.35, 0.2, 0.35, st, 10);
    t.rotation.z = Math.PI / 2 - 0.1;
    box(0.04, 0.16, 0.04, M.wood, x - 0.3, 0.13, 0.35, st);
  }

  const towers = new TowerSet(c, XS.map((x) => [x, 0.05, 0] as [number, number, number]), SC);
  dyn.add(towers.group);

  // 말풍선판(내 탑: 고른 낱말, 옆 탑·마지막 탑: 읽은 숫자와 낱말)
  const bub = XS.map((x) => {
    const info = { l1: '', l2: '' };
    const b = new Board(512, 200, 0.95, 0.37, (g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.fillStyle = inkCss(c.bright);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 62px ${FONT}`;
      g.fillText(info.l1, w / 2, h * 0.4);
      g.font = `700 38px ${FONT}`;
      g.fillText(info.l2, w / 2, h * 0.78);
    });
    b.mesh.position.set(x, 0.05 + MAST_TOP * SC + 0.45, 0);
    b.mesh.visible = false;
    dyn.add(b.mesh);
    return {
      b,
      info,
      show(l1: string, l2 = ''): void {
        info.l1 = l1;
        info.l2 = l2;
        b.mesh.visible = !!l1;
        b.redraw();
      }
    };
  });

  const yw = yaw;
  const tg = (t: string, x: number, z: number, y = 0.7): void => tags.add(t, loc(px, PH, pz, yw, x, y, z), { yaw: yw, color: C_COLOR });
  tg(S.tags.mine, XS[0]!, 0.55);
  tg(S.tags.next, XS[1]!, 0.55);
  tg(TEXT.semLimit.tags.lille, XS[2]!, 0.55);
  tg(S.tags.scope, XS[1]! - 0.35, 0.35, 0.42);
  // 부호책 받침(체험용)
  box(0.34, 0.03, 0.24, M.wood, XS[0]! + 0.55, 0.06, 0.45, st);
  box(0.3, 0.03, 0.2, M.hanji, XS[0]! + 0.55, 0.09, 0.45, st);
  tg(S.tags.book, XS[0]! + 0.55, 0.45, 0.28);

  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.7), px, pz, yaw, 2.1, 0.15);
  light(c, [px + Math.sin(yaw) * 2.2, 3.9, pz + Math.cos(yaw) * 2.2], [px, PH + 0.6, pz], { intensity: 150, angle: 0.5, lens: 'cool', color: 0xf0f4ff });

  // ── 체험 상태 ──
  const stt = { lv: 0 as 0 | 1, word: -1, shape: [0, 0, 0] as Shape, focus: 80, busy: false };
  const seq = new Demo();
  const demo = new Demo();
  let ui: null | {
    status: ReturnType<typeof statusTop>;
    sl: { set(v: number): void }[];
    book: HTMLElement;
    sendBtn: HTMLButtonElement;
    demoBtn: HTMLButtonElement;
    focusSl: { set(v: number): void };
  } = null;

  const lookup = (sh: Shape) => TX.book.find((b) => sameShape(sh, b.s as Shape));
  const reset = (clearMine = true): void => {
    towers.set(1, [0, 0, 0]);
    towers.set(2, [0, 0, 0]);
    bub[1]!.show('');
    bub[2]!.show('');
    stt.busy = false;
    seq.stop();
    if (clearMine) {
      towers.set(0, [0, 0, 0]);
      stt.shape = [0, 0, 0];
      bub[0]!.show('');
    }
  };
  const paintBook = (): void => {
    if (!ui) return;
    ui.book.innerHTML = '';
    TX.book.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mk-btn${i === stt.word ? ' mk-btn-primary' : ''}`;
      b.style.cssText = 'display:flex;align-items:center;gap:8px;text-align:left;padding:6px 10px;';
      if (stt.lv === 0) b.appendChild(shapeCanvas(e.s, 44, c.bright));
      const t = document.createElement('span');
      t.innerHTML = `<b>${e.n} · ${e.w}</b><br><small style="opacity:.8">${TX.shapeLine(e.s)}</small>`;
      b.appendChild(t);
      b.addEventListener('click', () => pick(i));
      ui!.book.appendChild(b);
    });
  };
  const pick = (i: number): void => {
    if (stt.busy || !ui) return;
    stt.word = i;
    reset(false);
    const e = TX.book[i]!;
    bub[0]!.show(e.w, `숫자 ${e.n}`);
    ui.status.set(TX.found(e.n), 'info');
    paintBook();
  };
  const setShape = (k: number, v: number): void => {
    stt.shape[k] = v;
    towers.set(0, [...stt.shape] as Shape);
  };

  const finish = (): void => {
    stt.busy = false;
    if (!ui) return;
    const want = TX.book[stt.word]!;
    const got = lookup(towers.get(2));
    if (!got) {
      ui.status.set(TX.badUnknown, 'bad');
    } else if (got.n === want.n) {
      ui.status.set(S.ok, 'ok');
    } else {
      ui.status.set(`${S.badShape} ${TX.badWord(want.w, got.w)}`, 'bad');
    }
  };
  const send = (): void => {
    if (!ui || stt.busy) return;
    if (stt.word < 0) {
      ui.status.set(TX.pickFirst, 'bad');
      return;
    }
    reset(false);
    if (stt.focus < 60) {
      bub[1]!.show('…', '흐려서 읽지 못해요');
      ui.status.set(S.badBlur, 'bad');
      return;
    }
    stt.busy = true;
    ui.status.set(TX.sending, 'info');
    const mine = [...stt.shape] as Shape;
    const readAt = (i: number): void => {
      const e = lookup(towers.get(i));
      bub[i]!.show(e ? e.w : '?', e ? TX.read(e.n, e.w) : TX.unknownShape);
    };
    seq.start([
      { at: 0.8, run: () => towers.set(1, mine) },
      { at: 2.0, run: () => readAt(1) },
      { at: 2.6, run: () => towers.set(2, towers.get(1)) },
      { at: 3.8, run: () => readAt(2) },
      { at: 4.2, run: finish }
    ]);
  };
  const rightShape = (): void => {
    const e = TX.book[stt.word]!;
    for (let k = 0; k < 3; k++) {
      ui!.sl[k]!.set(e.s[k]!);
      setShape(k, e.s[k]!);
    }
  };
  const startDemo = (): void => {
    if (!ui || stt.busy) return;
    reset(true);
    stt.word = -1;
    paintBook();
    ui.focusSl.set(80);
    stt.focus = 80;
    for (let k = 0; k < 3; k++) ui.sl[k]!.set(0);
    const ds = TX.demoPlay;
    ui.status.set(ds[0]!, 'info');
    demo.start([
      { at: 0.2, run: () => pick(0) },
      { at: 2.0, run: () => ui!.status.set(ds[1]!, 'info') },
      { at: 2.1, run: () => rightShape() },
      { at: 4.2, run: () => ui!.status.set(ds[2]!, 'info') },
      { at: 4.3, run: () => send() },
      { at: 8.6, run: () => ui!.status.set(TEXT.ui.demoEnd, 'info') }
    ]);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 4.3, 1.4, 0.05, 0.55),
      viewPhone: panelView(px, PH, pz, yaw, 5.0, 1.7, 0, 0.5),
      six: S.six,
      notes: ['size'],
      more: S.more,
      orbit: [1.8, 7],
      build(x, p) {
        const status = statusTop(p);
        status.set(TX.start, 'info');
        levelChoice(p, (lv) => {
          stt.lv = lv;
          paintBook();
        }, 0);
        subHead(p, TX.bookTitle);
        addNote(p, S.bookNote);
        const book = document.createElement('div');
        book.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:6px 0;';
        p.body.appendChild(book);
        subHead(p, TX.made);
        const mk = (k: number, max: number): { set(v: number): void } =>
          p.slider({
            label: TX.armName[k]!,
            min: 0,
            max,
            step: 45,
            value: 0,
            format: TX.deg,
            onInput: (v) => {
              if (stt.busy) return;
              setShape(k, v);
            }
          });
        const sl = [mk(0, 135), mk(1, 315), mk(2, 315)];
        const focusSl = p.slider({ label: TX.focus, min: 0, max: 100, step: 5, value: 80, format: (v) => `${v}%`, ends: TX.focusEnds, onInput: (v) => (stt.focus = v) });
        const [sendBtn, demoBtn] = btnRow(p, [
          { label: S.send, onClick: send, primary: true },
          {
            label: TEXT.ui.demo,
            onClick: () => {
              if (demo.running) {
                demo.stop();
                reset(true);
              } else startDemo();
            }
          },
          {
            label: TEXT.ui.reset,
            onClick: () => {
              demo.stop();
              reset(true);
              stt.word = -1;
              for (const s of sl) s.set(0);
              status.set(TX.start, 'info');
              paintBook();
            }
          }
        ]) as [HTMLButtonElement, HTMLButtonElement];
        ui = { status, sl, book, sendBtn, demoBtn, focusSl };
        paintBook();
        void x;
      },
      update(dt) {
        towers.update(dt);
        seq.update(dt);
        demo.update(dt);
      },
      exit() {
        demo.stop();
        reset(true);
        stt.word = -1;
        stt.focus = 80;
        ui = null;
      }
    },
    S.id
  );
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.3 });
  void OK_COLOR;
  void mesh;
  return {
    stations: 1,
    update(dt) {
      towers.update(dt);
    }
  };
}
