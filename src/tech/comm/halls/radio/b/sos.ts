// radio-sos 무선 전신 ④ 에스오에스 보내기(기둥 묶음 4/4 — 여섯 물음 「어떻게 쓰나」「그래서」 + 체험).
// 배 위 무선실(나무 벽 셋 — 둥근 창, 책상 위 전건·수화기·받아 적는 기계, 천장을 뚫고 나가는 안테나 선, 벽의 작은 불꽃 틈).
// 전건을 짧게 누르면 점, 길게 누르면 줄(V2-077·078). 누르는 동안 불꽃 틈이 번쩍이고 안테나 선 끝에서 물결이 나간다.
// 벽의 종이 띠 그림판에 점·줄이 찍히고 아래에 읽힌 글자가 나온다. 영문 모스 부호표만(한글표 없음): S ··· · O −−− · C −·−· · Q −−·− · D −··
// (국제 전기 통신 연합 권고 M.1677 의 글자 — 판정 「표준 문서와 대조」 검증 항목).
// 쉬움: 다음에 누를 부호가 보이고 점·줄 길이 기준 막대가 함께 보임(끊김 판정 없음). 보통: 글자 사이 쉬는 시간이 길면 SOS 가 「S O S」로 갈라짐.
// 점·줄 길이와 쉬는 시간의 기준은 체험용 숫자(꼬리표). SOS 를 풀어 쓴 말은 화면에 두지 않는다(판정).

import * as THREE from 'three';
import {
  packGroup,
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  Demo,
  addStation,
  statusLine,
  holdButton,
  levelChoice,
  subHead,
  addNote,
  light,
  woodPlinth,
  rod,
  sideView,
  tagSheet,
  Board,
  creamBack,
  inkCss,
  testHook,
  hangPhoto,
  panelPhotos,
  WaveRings,
  Spark,
  beep,
  ease,
  B_COLOR,
  WAVE,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT, fill } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { Explode, explodeSlider } from '../../../../shared/explode';
import type { ExpPanel } from '../../../../../musk/kit/ui';

const S = TEXT.sos;
const SLOT = SLOTS['radio-sos']!;
const TOP = 0.6;
/** 체험용 기준(초): 이보다 짧으면 점, DASH 이상이면 줄, 그 사이는 「구별되지 않음」. 쉬는 시간이 SPLIT 넘으면 끊김 */
const DOT = 0.28;
const DASH = 0.42;
const SPLIT = 1.0;
const TARGETS = ['SOS', 'CQD'];

type Sym = '·' | '−';

export function buildSos(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.35, 0.85, TOP, SLOT.yaw);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };

  // ── 무선실: 판자 바닥 + 뒤 벽 + 옆 벽 둘(둥근 창), 천장은 비워 둠(들여다보게) ──
  const wall = c.M.woodSea;
  add(new THREE.BoxGeometry(2.4, 0.03, 1.5), c.M.wood, 0, TOP + 0.015, 0);
  add(new THREE.BoxGeometry(2.4, 1.5, 0.05), wall, 0, TOP + 0.75, -0.73);
  for (const x of [-1.18, 1.18]) add(new THREE.BoxGeometry(0.05, 1.5, 1.5), wall, x, TOP + 0.75, 0);
  for (const x of [-1.15, 1.15]) {
    const port = add(new THREE.TorusGeometry(0.11, 0.02, 8, 24), c.M.brass, x * 1.0, TOP + 1.05, -0.1);
    port.rotation.y = Math.PI / 2;
    const glass = add(new THREE.CircleGeometry(0.1, 20), c.M.sea, x * 0.985, TOP + 1.05, -0.1);
    glass.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  // 책상
  add(new THREE.BoxGeometry(1.7, 0.05, 0.6), c.M.woodLight, 0, TOP + 0.55, -0.38);
  for (const x of [-0.8, 0.8]) add(new THREE.BoxGeometry(0.05, 0.52, 0.5), c.M.wood, x, TOP + 0.29, -0.38);
  const DY = TOP + 0.575; // 책상 윗면
  // 전건(받침 + 누름쇠(움직임) + 접점)
  add(new THREE.BoxGeometry(0.2, 0.025, 0.1), c.M.wood, -0.15, DY + 0.0125, -0.22);
  const lever = new THREE.Group();
  add(new THREE.BoxGeometry(0.18, 0.01, 0.022), c.M.brass, 0.07, 0, 0, lever);
  add(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 12), c.M.ebonite, 0.15, 0.014, 0, lever);
  lever.position.set(-0.23, DY + 0.045, -0.22);
  G.add(lever);
  packGroup(lever);
  const contact = add(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), c.M.brass, -0.09, DY + 0.035, -0.22, G);
  // 수화기(머리띠 + 두 귀통) — 책상 위 걸이
  const phones = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 18, Math.PI), c.M.iron);
  band.position.y = 0.05;
  phones.add(band);
  for (const dx of [-0.07, 0.07]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 14), c.M.ebonite);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(dx, 0.05, 0);
    phones.add(cup);
  }
  phones.position.set(0.25, DY, -0.3);
  st.add(phones);
  // 받아 적는 기계(상자 + 두루마리)
  add(new THREE.BoxGeometry(0.24, 0.1, 0.14), c.M.wood, 0.6, DY + 0.05, -0.4);
  const roll = add(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 14), c.M.paper, 0.52, DY + 0.13, -0.4);
  roll.rotation.x = Math.PI / 2;
  // 벽의 작은 불꽃 틈(송신기) + 안테나 선(천장을 지나 위로)
  const gapP = new THREE.Vector3(-0.86, TOP + 1.0, -0.69);
  for (const dx of [-0.03, 0.03]) add(new THREE.SphereGeometry(0.022, 14, 10), c.M.brass, gapP.x + dx, gapP.y, gapP.z);
  add(new THREE.BoxGeometry(0.2, 0.12, 0.03), c.M.wood, gapP.x, gapP.y - 0.1, gapP.z - 0.005);
  const spark = new Spark(c, gapP.clone().setX(gapP.x - 0.012), gapP.clone().setX(gapP.x + 0.012), 1.1);
  G.add(spark.group);
  const antTop = new THREE.Vector3(-0.8, TOP + 2.05, -0.6);
  st.add(rod([gapP.x + 0.03, gapP.y, gapP.z + 0.01], [-0.8, TOP + 1.5, -0.62], 0.004, c.M.cord, 5));
  st.add(rod([-0.8, TOP + 1.5, -0.62], antTop.toArray() as [number, number, number], 0.004, c.M.cord, 5));
  add(new THREE.CylinderGeometry(0.01, 0.014, 0.9, 6), c.M.rust, 0.9, TOP + 1.95, -0.66);
  st.add(rod(antTop.toArray() as [number, number, number], [0.9, TOP + 2.35, -0.66], 0.003, c.M.cord, 4));
  const rings = new WaveRings(WAVE, 8, 0.03);
  rings.reach = 1.6;
  rings.speed = 1.2;
  rings.every = 0.16;
  rings.mesh.position.copy(antTop);
  G.add(rings.mesh);

  // ── 벽 종이 띠 그림판(찍힌 점·줄 + 읽힌 글자 + 길이 기준 막대) ──
  let syms: { s: Sym | '?'; gapBefore: number }[] = [];
  let holdK = 0; // 누르고 있는 시간(막대)
  let target = 0; // 0 = SOS, 1 = CQD
  let level: 0 | 1 = 0;
  let flash: 0 | 1 | -1 = 0;
  const board = new Board(1200, 560, 1.55, 0.723, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    const ink = inkCss(c.bright);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = ink;
    g.font = `900 40px ${FONT}`;
    g.fillText(S.room, 40, 46);
    // 종이 띠
    g.fillStyle = '#fbf3e2';
    g.fillRect(40, 96, w - 80, 110);
    let x = 70;
    g.fillStyle = '#1a1410';
    for (const sy of syms) {
      if (sy.gapBefore > SPLIT) x += 50;
      if (sy.s === '·') {
        g.beginPath();
        g.arc(x + 14, 151, 14, 0, Math.PI * 2);
        g.fill();
        x += 52;
      } else if (sy.s === '−') {
        roundRect(g, x, 139, 70, 24, 10);
        g.fill();
        x += 96;
      } else {
        g.fillStyle = css(BAD_COLOR);
        roundRect(g, x, 139, 42, 24, 10);
        g.fill();
        g.fillStyle = '#1a1410';
        x += 66;
      }
      if (x > w - 120) break;
    }
    // 읽힌 글자
    g.fillStyle = ink;
    g.font = `900 64px ${FONT}`;
    g.fillText(decode(), 40, 262, w - 80);
    // 부호표(이 체험에 쓰는 글자)
    g.font = `900 44px ${FONT}`;
    const letters = TARGETS[target]!.split('').filter((ch, i, a) => a.indexOf(ch) === i);
    letters.forEach((ch, i) => {
      g.fillText(`${ch}  ${S.codes[ch]!.split('').join(' ')}`, 40 + i * 290, 345);
    });
    // 길이 기준 막대(쉬움): 누르는 동안 차오름 — 점 칸 / 줄 칸
    if (level === 0) {
      const bx = 40;
      const by = 410;
      const bw = w - 80;
      const scale = bw / 0.9;
      g.fillStyle = c.bright ? '#e4d6ba' : '#3a2e22';
      roundRect(g, bx, by, bw, 46, 12);
      g.fill();
      g.fillStyle = css(OK_COLOR) + '55';
      g.fillRect(bx, by, DOT * scale, 46);
      g.fillStyle = css(B_COLOR) + '55';
      g.fillRect(bx + DASH * scale, by, bw - DASH * scale, 46);
      g.fillStyle = css(holdK < DOT ? OK_COLOR : holdK < DASH ? BAD_COLOR : B_COLOR);
      roundRect(g, bx, by + 10, Math.min(bw, holdK * scale), 26, 10);
      g.fill();
      g.fillStyle = ink;
      g.font = `800 26px ${FONT}`;
      g.fillText(S.dot, bx + 12, by + 72);
      g.fillText(S.dash, bx + DASH * scale + 12, by + 72);
    }
    if (flash !== 0) {
      g.strokeStyle = css(flash > 0 ? OK_COLOR : BAD_COLOR);
      g.lineWidth = 14;
      g.strokeRect(7, 7, w - 14, h - 14);
    }
  }, c.bright ? 0.4 : 0.7);
  board.mesh.position.set(0.33, TOP + 1.22, -0.69);
  G.add(board.mesh);

  /** 찍힌 부호를 글자로(끊김이 SPLIT 넘으면 띄어 읽음 — 보통에서만 판정) */
  function groups(): string[][] {
    const out: string[][] = [];
    let cur: string[] = [];
    syms.forEach((sy, i) => {
      if (i > 0 && sy.gapBefore > SPLIT) {
        out.push(cur);
        cur = [];
      }
      cur.push(sy.s);
    });
    if (cur.length) out.push(cur);
    return out;
  }
  function decode(): string {
    const rev: Record<string, string> = {};
    for (const [ch, code] of Object.entries(S.codes)) rev[code] = ch;
    const gs = groups();
    if (gs.length <= 1) {
      // 한 덩어리 — 목표 글자열과 맞춰 읽음
      const all = syms.map((x) => x.s).join('');
      const want = TARGETS[target]!.split('').map((ch) => S.codes[ch]).join('');
      return all && want.startsWith(all) ? TARGETS[target]!.slice(0, countLetters(all)) : all;
    }
    return gs.map((g) => rev[g.join('')] ?? g.join('')).join(' ');
  }
  function countLetters(prefix: string): number {
    let n = 0;
    let acc = '';
    for (const ch of TARGETS[target]!) {
      acc += S.codes[ch];
      if (prefix.length >= acc.length) n++;
    }
    return n;
  }

  const tagMesh = tagSheet(
    [
      { text: S.tags.key, pos: [-0.15, DY + 0.12, -0.1], color: B_COLOR },
      { text: S.tags.phone, pos: [0.25, DY + 0.2, -0.22], color: B_COLOR },
      { text: S.tags.recorder, pos: [0.6, DY + 0.24, -0.3], color: B_COLOR },
      { text: S.tags.antenna, pos: [-0.05, TOP + 1.9, -0.55], color: B_COLOR }
    ],
    0.04
  );
  G.add(tagMesh);
  const ex = new Explode(
    [
      { obj: lever, dir: [0, 1, 0.6], dist: 0.14, label: S.explodeTags.lever },
      { obj: contact, dir: [0.3, 0.6, 1], dist: 0.12, label: S.explodeTags.contact }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.035 }
  );
  G.add(ex.labels);
  light(c, [X + 0.6, ROOM_H - 0.4, Z - 3.0], [X, 1.2, Z], { intensity: 190, angle: 0.44 });
  hangPhoto(c, S.id, [X + 2.2, 1.8, 12.85], Math.PI, 0.8);

  // ── 상태 ──
  let down = false;
  let downT = 0;
  let downAt = 0;
  let upAt = 0; // 마지막으로 뗀 시각(ms)
  let status: Status | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let pickSeg: { set(i: number): void } | null = null;
  let lastMsg = '';
  let sparkT = 0;
  let flashT = 0;
  const demo = new Demo();
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const want = (): Sym[] => TARGETS[target]!.split('').flatMap((ch) => S.codes[ch]!.split('') as Sym[]);
  const reset = (): void => {
    syms = [];
    flash = 0;
    board.redraw();
  };
  const hint = (): void => {
    if (level !== 0) return;
    const w = want();
    const nx = w[syms.length];
    if (nx) say(fill(S.nextSym, { s: nx === '·' ? S.dot : S.dash }));
  };
  const finish = (ok: boolean, msg: string): void => {
    flash = ok ? 1 : -1;
    flashT = 1.6;
    board.redraw();
    say(msg, ok ? 'ok' : 'bad');
  };
  const press = (d: boolean): void => {
    if (d === down) return;
    down = d;
    if (d) {
      if (syms.length >= want().length || flash !== 0) reset();
      downT = 0;
      downAt = performance.now();
      beep(650, 0.1, 0.08);
      return;
    }
    // 뗐을 때: 길이로 점·줄 판정
    const len = (performance.now() - downAt) / 1000;
    const s: Sym | '?' = len < DOT ? '·' : len >= DASH ? '−' : '?';
    syms.push({ s, gapBefore: syms.length ? (downAt - upAt) / 1000 : 0 });
    upAt = performance.now();
    holdK = 0;
    board.redraw();
    if (s === '?') {
      finish(false, S.same);
      return;
    }
    const w = want();
    const i = syms.length - 1;
    if (w[i] !== s) {
      finish(false, S.wrong);
      return;
    }
    if (level === 1 && target === 0 && i > 0 && syms[i]!.gapBefore > SPLIT) {
      finish(false, S.split);
      return;
    }
    if (syms.length === w.length) finish(true, target === 0 ? S.ok : S.okCqd);
    else hint();
  };
  const applyLevel = (l: 0 | 1): void => {
    level = l;
    levelSeg?.set(l);
    reset();
    say(l === 0 ? S.easyNote : S.normalNote);
    hint();
  };

  const step = (dt: number): void => {
    if (down) {
      downT = (performance.now() - downAt) / 1000;
      holdK = downT;
      sparkT -= dt;
      if (sparkT <= 0) {
        sparkT = 0.05 + Math.random() * 0.04;
        spark.flash(1, 1.1);
      }
      rings.emitting = true;
      if (level === 0) board.redraw();
    } else {
      rings.emitting = false;
    }
    lever.rotation.z = ease(lever.rotation.z, down ? -0.14 : 0, dt, 22);
    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) {
        flash = 0;
        board.redraw();
      }
    }
    spark.update(dt);
    rings.update(dt);
    ex.update(dt);
    tagMesh.visible = ex.value < 0.12;
  };

  const tableBox = (p: ExpPanel): void => {
    subHead(p, S.table);
    const t = document.createElement('div');
    Object.assign(t.style, { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 14px', font: `800 16px ${FONT}`, margin: '4px 0' });
    for (const [ch, code] of Object.entries(S.codes)) {
      const a = document.createElement('span');
      a.textContent = ch;
      const b = document.createElement('span');
      b.textContent = code;
      b.style.letterSpacing = '4px';
      t.append(a, b);
    }
    p.body.appendChild(t);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'use',
    notes: ['simple', 'size', S.gapNote],
    more: S.more,
    view: sideView(X, 1.3, Z, SLOT.yaw, 2.9, 0.5, 0.45),
    viewPhone: { pos: [X, 2.5, Z - 5.4], target: [X, 1.2, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      levelSeg = levelChoice(p, (l) => applyLevel(l), level);
      subHead(p, S.pick);
      pickSeg = p.choices(S.pickOpts, (i) => {
        target = i;
        reset();
        hint();
      }, target);
      holdButton(p, S.key, (d) => (demo.stop(), press(d)));
      p.button(S.clear, () => (reset(), hint()));
      tableBox(p);
      addNote(p, S.gapNote);
      explodeSlider(p, ex, TEXT.ui.explode);
      p.button(TEXT.ui.demo, () => {
        target = 0;
        pickSeg?.set(0);
        reset();
        say(S.demoNote);
        const seq: [number, number][] = [];
        let t0 = 0.4;
        for (const s of want()) {
          const len = s === '·' ? 0.14 : 0.55;
          seq.push([t0, len]);
          t0 += len + 0.25;
        }
        demo.start([
          ...seq.flatMap(([at, len]) => [
            { at, run: () => press(true) },
            { at: at + len, run: () => press(false) }
          ]),
          { at: t0 + 0.8, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      panelPhotos(p, S.id);
      applyLevel(level);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      press(false);
      reset();
      ex.set(0, true);
      status = null;
      levelSeg = null;
      pickSeg = null;
      lastMsg = '';
      level = 0;
      target = 0;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.3], exp, reach: 2.8, bubbleY: 2.3 });
  // 검증 훅: 정해진 길이로 누르기를 흉내 낸다
  const play = (seq: [number, number][]): void => {
    let t0 = 0;
    for (const [len, gap] of seq) {
      setTimeout(() => press(true), t0 * 1000);
      setTimeout(() => press(false), (t0 + len) * 1000);
      t0 += len + gap;
    }
  };
  const sosSeq = (gapLetter: number): [number, number][] => {
    const out: [number, number][] = [];
    const w = 'SOS'.split('').map((ch) => S.codes[ch]!.split(''));
    w.forEach((letter, li) =>
      letter.forEach((s, si) => out.push([s === '·' ? 0.12 : 0.55, si === letter.length - 1 && li < w.length - 1 ? gapLetter : 0.2]))
    );
    return out;
  };
  testHook(S.id, {
    ok: () => (applyLevel(1), play(sosSeq(0.3))),
    split: () => (applyLevel(1), play(sosSeq(1.4).slice(0, 4))),
    same: () => (applyLevel(0), play([[0.35, 0.3]]))
  });
  return {
    stations: 1,
    update(dt) {
      step(dt);
    }
  };
}
