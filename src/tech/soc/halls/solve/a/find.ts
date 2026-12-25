// solve-find 「문제 확인과 정보 수집」(첫째 구역 작업자) — 받침 위 「문제 확인 책상」: 작은 책상 위 줄이 꼬인 줄넘기와 기기 한 대,
// 뒤에 여섯 질문 상자(누가 … 왜), 정보 서랍(책·인터넷·전문가 인터뷰), 앞에 「상황 정보」「기술적 정보」 두 바구니.
// 조작 ㄱ: 여섯 질문 상자에 답 카드 놓기(쉬움: 힌트 낱말). 맞으면 상자 뚜껑이 열리고 줄넘기의 한 곳에 빛이 비친다. 틀리면 badWrong.
// 조작 ㄴ: 정보 카드를 두 바구니에 나누기. 기술적 정보를 상황 바구니에 → badMat, 상황 정보를 기술 바구니에 → badSit. 넣으면 서랍 하나가 켜진다.
// 「정확한 문제 만들기」: 「왜」 칸이 비면 badWhy, 다 채우고 나누면 ok.
// 조작 ㄷ 「누구에게 문제일까」: 책상이 문제 / 기기 모양이 문제(둘 다 골라도 됨) → 문제 문장, 고르지 않고 넘어가면 whoBad.
// 그리기 호출(걷는 동안): 뚜껑 1 + 서랍 판 1 + 정보 카드 1 + 빛 1 + 기기 1 + 질문 글 판 1 (+ 정적 묶음).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, Marker, el, btn, resultLine, levelRow, infoInto, setHook, slotView, flatBoard, A_COLOR, BAD_RED } from '../common';
import { FIND, STATIONS, UI, SYMBOL } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { css } from '../../../../../musk/kit/text';
import { frame, box, cyl, fitText, pickRow, slotGrid, setSlot, flash, Steps, instanced, setInst } from './svkit';

const T = FIND.exp;
/** 답 카드가 창에 보이는 차례(섞음) */
const A_ORDER = [2, 5, 0, 3, 1, 4];
/** 질문 상자 x(지역), z */
const BX = [0.1, 0.31, 0.52, 0.73, 0.94, 1.15];
const BZ = -0.5;
const BY = 0.06; // 선반 높이
const BS = 0.17;
/** 바구니 가운데 */
const BASK: [number, number][] = [
  [0.32, 0.38],
  [1.0, 0.38]
];
const DESK_Y = 0.235; // 책상 윗면
/** 줄넘기 줄(꼬인 길) — x, z, 들림 */
const ROPE: [number, number, number][] = [
  [-1.12, 0.4, 0],
  [-1.0, 0.37, 0],
  [-0.86, 0.43, 0],
  [-0.74, 0.34, 0],
  [-0.8, 0.21, 0],
  [-0.92, 0.19, 0],
  [-0.94, 0.31, 0.012],
  [-0.82, 0.37, 0.012],
  [-0.66, 0.28, 0],
  [-0.6, 0.15, 0],
  [-0.7, 0.09, 0],
  [-0.78, 0.15, 0.012],
  [-0.66, 0.21, 0.012],
  [-0.56, 0.31, 0],
  [-0.5, 0.39, 0]
];
/** 질문마다 빛이 비치는 줄 자리(ROPE 번호) */
const SPOT = [0, 2, 4, 11, 8, 14];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, c.M.glowA);
  const M = c.M;
  // ── 정적: 작은 책상, 줄넘기, 질문 상자 몸통과 선반, 서랍장, 바구니 ──
  f.st.add(box(M.wood, [0.82, 0.03, 0.52], [-0.84, DESK_Y - 0.015, 0.26]));
  for (const [x, z] of [[-1.21, 0.04], [-0.47, 0.04], [-1.21, 0.48], [-0.47, 0.48]] as const) f.st.add(box(M.woodDark, [0.03, DESK_Y - 0.03, 0.03], [x, (DESK_Y - 0.03) / 2, z]));
  const ropeMat = c.P.get('sv:rope', () => new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.7 }));
  const rc = new THREE.CatmullRomCurve3(ROPE.map(([x, z, up]) => new THREE.Vector3(x, DESK_Y + 0.008 + up, z)));
  f.st.add(new THREE.Mesh(new THREE.TubeGeometry(rc, 120, 0.007, 6, false), ropeMat));
  for (const [x, z] of [ROPE[0]!, ROPE[ROPE.length - 1]!]) {
    const h = cyl(M.red, 0.016, 0.11, [x + (x < -0.8 ? -0.05 : 0.05), DESK_Y + 0.016, z], 10);
    h.rotation.z = Math.PI / 2;
    f.st.add(h);
  }
  f.st.add(box(M.woodLight, [1.3, BY, 0.26], [0.62, BY / 2, BZ]));
  for (const x of BX) f.st.add(box(M.card, [BS, BS, BS], [x, BY + BS / 2, BZ]));
  // 질문 글 판(상자 앞면)
  const qb = flatBoard(1.3, 0.09, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    BX.forEach((x, j) => {
      const cx = ((x - 0.62 + 0.65) / 1.3) * W;
      g.fillStyle = '#fff6e6';
      g.beginPath();
      g.roundRect(cx - 74, 6, 148, H - 12, 10);
      g.fill();
      g.fillStyle = '#3a2410';
      fitText(g, FIND.q6[j]!.q, cx, H / 2, 136, H - 14, 40, 1, 900);
    });
  });
  (qb.material as THREE.MeshBasicMaterial).transparent = true;
  qb.position.set(0.62, BY + BS / 2, BZ + BS / 2 + 0.004);
  f.st.add(qb);
  // 서랍장(몸통 정적, 앞면은 켜지는 그림판)
  const CAB: [number, number, number] = [-0.84, 0.47, -0.48];
  f.st.add(box(M.woodDark, [0.46, 0.5, 0.3], [CAB[0], CAB[1], CAB[2]]));
  for (const dx of [-0.2, 0.2]) f.st.add(box(M.steelDark, [0.03, CAB[1] - 0.25, 0.26], [CAB[0] + dx, (CAB[1] - 0.25) / 2, CAB[2]]));
  // 바구니
  const bmat = c.P.get('sv:basket', () => new THREE.MeshStandardMaterial({ color: 0xb98a58, roughness: 0.9, side: THREE.DoubleSide }));
  for (const [x, z] of BASK) {
    f.st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.13, 20, 1, true), bmat).translateX(x).translateY(0.065).translateZ(z));
    f.st.add(cyl(M.card, 0.13, 0.01, [x, 0.005, z], 20));
  }

  // ── 움직이는 것 ──
  // 뚜껑 여섯(InstancedMesh)
  const lidMat = c.P.get('sv:find:lid', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  const lids = instanced(new THREE.BoxGeometry(BS + 0.01, 0.018, BS + 0.01), lidMat, 6, [0.62, 0.3, BZ, 0.9]);
  lids.name = 'sv:find:lids';
  f.dy.add(lids);
  // 서랍 앞면 판(셋, 켜지면 밝게)
  const lit = [0, 0, 0];
  const drawer = new Board(256, 280, 0.44, 0.48, (g, W, H) => {
    g.fillStyle = '#3a2618';
    g.fillRect(0, 0, W, H);
    for (let k = 0; k < 3; k++) {
      const y = 8 + k * ((H - 8) / 3);
      const h = (H - 8) / 3 - 8;
      g.fillStyle = lit[k]! > 0 ? css(A_COLOR) : '#7a5a3e';
      g.beginPath();
      g.roundRect(8, y, W - 16, h, 10);
      g.fill();
      g.fillStyle = lit[k]! > 0 ? '#2a1404' : '#f6ecdc';
      fitText(g, FIND.sources[k]!, W / 2, y + h / 2, W - 36, h - 10, 34, 2, 900);
    }
  });
  drawer.mesh.position.set(CAB[0], CAB[1], CAB[2] + 0.152);
  f.dy.add(drawer.mesh);
  // 정보 카드 여섯(바구니에 담기면 보임)
  const cardMat = c.P.get('sv:find:card', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  const infoCards = instanced(new THREE.BoxGeometry(0.13, 0.008, 0.09), cardMat, 6, [0.66, 0.1, 0.38, 0.7]);
  infoCards.name = 'sv:find:cards';
  f.dy.add(infoCards);
  // 빛(줄넘기의 한 곳 · 책상 · 기기를 비춤)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.65, depthWrite: false, toneMapped: false });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.visible = false;
  glow.renderOrder = 4;
  f.dy.add(glow);
  // 기기(책상 위에서 미끄러짐)
  const phone = box(M.plastic, [0.08, 0.012, 0.15], [-1.1, DESK_Y + 0.006, 0.12]);
  phone.name = 'sv:find:phone';
  f.dy.add(phone);

  const marker = new Marker(0.12);

  // ── 이름표 ──
  f.tag(tags, FIND.title, [0, 1.15, -0.6], A_COLOR);
  f.tag(tags, FIND.labels.boxes, [0.62, 0.42, BZ], A_COLOR);
  f.tag(tags, FIND.labels.drawer, [CAB[0], CAB[1] + 0.36, CAB[2]], A_COLOR);
  f.tag(tags, FIND.labels.rope, [-0.75, -0.12, 0.83], A_COLOR);
  f.tag(tags, FIND.sitLabel, [BASK[0]![0], 0.27, BASK[0]![1]], A_COLOR);
  f.tag(tags, FIND.techLabel, [BASK[1]![0], 0.27, BASK[1]![1]], A_COLOR);

  // ── 상태 ──
  let easy = true;
  let selA = -1;
  let selI = -1;
  const ans = [-1, -1, -1, -1, -1, -1];
  const sorted = [-1, -1, -1, -1, -1, -1];
  const who = [false, false];
  let done = false;
  let whoDone = false;
  let demo = false;
  let fast = 1;
  let glowAt: [number, number, number] | null = null;
  let glowT = 0;
  const lidK = [0, 0, 0, 0, 0, 0];
  const lidBad = [0, 0, 0, 0, 0, 0];
  let phoneT = 0;
  const steps = new Steps();
  let ui: {
    res: ReturnType<typeof resultLine>;
    res2: ReturnType<typeof resultLine>;
    answers: HTMLButtonElement[];
    qs: HTMLButtonElement[];
    infos: HTMLButtonElement[];
    baskets: HTMLButtonElement[];
    whoBtns: HTMLButtonElement[];
    whoLines: HTMLElement;
  } | null = null;

  const placeCards = (): void => {
    const n = [0, 0];
    for (let i = 0; i < 6; i++) {
      const b = sorted[i]!;
      if (b < 0) setInst(infoCards, i, [0, -1, 0], [0, 0, 0], [0.001, 0.001, 0.001]);
      else {
        const k = n[b]!++;
        setInst(infoCards, i, [BASK[b]![0] + (k - 1) * 0.015, 0.02 + k * 0.012, BASK[b]![1] + (k % 2) * 0.01], [0, (k - 1) * 0.35, 0]);
        infoCards.setColorAt(i, new THREE.Color(FIND.info[i]!.kind === 's' ? 0xf6f2e8 : 0xcfe4f6));
      }
    }
    infoCards.instanceMatrix.needsUpdate = true;
    if (infoCards.instanceColor) infoCards.instanceColor.needsUpdate = true;
  };
  const paint = (): void => {
    if (!ui) return;
    ui.answers.forEach((b) => {
      const a = Number(b.dataset.k);
      b.classList.toggle('sel', a === selA);
      b.classList.toggle('used', ans.includes(a));
    });
    ui.qs.forEach((b, j) => {
      setSlot(b, FIND.q6[j]!.q, easy ? FIND.q6[j]!.hint : '', ans[j]! >= 0 ? FIND.q6[ans[j]!]!.a : '');
      b.classList.toggle('fill', ans[j]! >= 0);
      b.classList.toggle('sv-blink', easy && selA >= 0 && selA === j && ans[j]! < 0);
    });
    ui.infos.forEach((b, i) => {
      b.classList.toggle('sel', i === selI);
      b.classList.toggle('used', sorted[i]! >= 0);
    });
    ui.baskets.forEach((b, k) => {
      const names = FIND.info.filter((_, i) => sorted[i] === k).map((x) => x.t);
      setSlot(b, '', k === 0 ? FIND.sitLabel : FIND.techLabel, names.join(' · '));
    });
    ui.whoBtns.forEach((b, k) => b.classList.toggle('sv-on', who[k]!));
    ui.whoLines.textContent = [who[0] ? T.whoDeskLine : '', who[1] ? T.whoPhoneLine : ''].filter(Boolean).join(' ');
  };
  const shine = (p: [number, number, number], r = 1): void => {
    glowAt = p;
    glow.position.set(...p);
    glow.scale.setScalar(r);
    glow.visible = true;
    glowT = 0;
  };
  const pickAns = (a: number): void => {
    if (ans.includes(a)) return;
    selA = selA === a ? -1 : a;
    paint();
  };
  const putQ = (j: number): void => {
    if (ans[j]! >= 0) return;
    if (selA < 0) {
      ui?.res.set('info', T.head6);
      return;
    }
    if (selA === j) {
      ans[j] = selA;
      selA = -1;
      marker.hide();
      const [x, z, up] = ROPE[SPOT[j]!]!;
      shine([x, DESK_Y + 0.02 + up, z]);
      ui?.res.set('info', `${FIND.q6[j]!.q} · ${FIND.q6[j]!.a}`);
    } else {
      ui?.res.set('bad', T.badWrong);
      lidBad[j] = 1.2;
      flash(ui?.qs[j]);
    }
    paint();
  };
  const pickInfo = (i: number): void => {
    if (sorted[i]! >= 0) return;
    selI = selI === i ? -1 : i;
    paint();
  };
  const putBasket = (b: number): void => {
    if (selI < 0) {
      ui?.res.set('info', T.headInfo);
      return;
    }
    const kind = FIND.info[selI]!.kind;
    if (b === 0 && kind === 't') {
      ui?.res.set('bad', T.badMat);
      flash(ui?.baskets[b]);
      marker.at(f.dy, [BASK[b]![0], 0.16, BASK[b]![1]], 0);
      marker.mesh.rotation.x = Math.PI / 2;
    } else if (b === 1 && kind === 's') {
      ui?.res.set('bad', T.badSit);
      flash(ui?.baskets[b]);
      marker.at(f.dy, [BASK[b]![0], 0.16, BASK[b]![1]], 0);
      marker.mesh.rotation.x = Math.PI / 2;
    } else {
      sorted[selI] = b;
      lit[selI % 3] = 1;
      drawer.redraw();
      ui?.res.set('info', `${FIND.info[selI]!.t} · ${b === 0 ? FIND.sitLabel : FIND.techLabel}`);
      selI = -1;
      marker.hide();
      placeCards();
    }
    paint();
  };
  const finish = (): void => {
    if (ans[5]! < 0) {
      ui?.res.set('bad', T.badWhy);
      lidBad[5] = 1.6;
      marker.at(f.dy, [BX[5]!, BY + BS + 0.06, BZ], 0);
      flash(ui?.qs[5]);
      return;
    }
    if (ans.some((v) => v < 0)) {
      ui?.res.set('info', T.head6);
      return;
    }
    if (sorted.some((v) => v < 0)) {
      ui?.res.set('info', T.headInfo);
      return;
    }
    done = true;
    marker.hide();
    ui?.res.set('ok', T.ok);
  };
  const pickWho = (k: number): void => {
    who[k] = !who[k];
    if (who[k]) {
      if (k === 0) shine([-0.95, DESK_Y + 0.004, 0.14], 2.2);
      else {
        shine([phone.position.x, DESK_Y + 0.016, phone.position.z], 1.4);
        phoneT = 1.2;
      }
    }
    whoDone = false;
    ui?.res2.set('', '');
    paint();
  };
  const whoNext = (): void => {
    if (!who[0] && !who[1]) {
      ui?.res2.set('bad', T.whoBad);
      return;
    }
    whoDone = true;
    ui?.res2.set('ok', T.whoOk);
  };
  const reset = (): void => {
    steps.cancel();
    demo = false;
    selA = selI = -1;
    ans.fill(-1);
    sorted.fill(-1);
    who[0] = who[1] = false;
    done = whoDone = false;
    lit.fill(0);
    lidK.fill(0);
    lidBad.fill(0);
    glow.visible = false;
    glowAt = null;
    phoneT = 0;
    marker.hide();
    drawer.redraw();
    placeCards();
    ui?.res.set('', '');
    ui?.res2.set('', '');
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', UI.demo);
    for (let j = 0; j < 6; j++) {
      steps.add(0.45, () => {
        selA = j;
        paint();
      });
      steps.add(0.4, () => putQ(j));
    }
    for (let i = 0; i < 6; i++) {
      steps.add(0.35, () => {
        selI = i;
        paint();
      });
      steps.add(0.3, () => putBasket(FIND.info[i]!.kind === 's' ? 0 : 1));
    }
    steps.add(0.6, finish);
    steps.add(0.8, () => pickWho(0));
    steps.add(0.8, () => pickWho(1));
    steps.add(0.6, () => {
      whoNext();
      demo = false;
    });
  };

  const exp = new Exp({
    title: FIND.title,
    line: FIND.line,
    desc: FIND.desc,
    view: slotView(s, f.top, 2.5, 1.5),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(FIND.story, 'sv-tip');
      p.body.appendChild(el('div', 'sv-sec', T.head6));
      const answers = pickRow(p.body, A_ORDER.map((a) => FIND.q6[a]!.a), (i) => pickAns(A_ORDER[i]!));
      answers.forEach((b, i) => (b.dataset.k = String(A_ORDER[i])));
      const qs = slotGrid(p.body, 6, '', putQ);
      p.body.appendChild(el('div', 'sv-sec', T.headInfo));
      p.body.appendChild(el('p', 'sv-four', `${FIND.labels.drawer}: ${FIND.sources.join(', ')}`));
      const infos = pickRow(p.body, FIND.info.map((x) => x.t), pickInfo);
      const baskets = slotGrid(p.body, 2, 'c2', putBasket);
      const res = resultLine(p.body);
      btn(p.body, T.finish, finish, true);
      p.body.appendChild(el('div', 'sv-sec', T.whoHead));
      const wr = el('div', 'sv-row');
      const whoBtns = [btn(wr, T.whoDesk, () => pickWho(0)), btn(wr, T.whoPhone, () => pickWho(1))];
      p.body.appendChild(wr);
      const whoLines = el('p', 'sv-four');
      p.body.appendChild(whoLines);
      btn(p.body, UI.next, whoNext);
      const res2 = resultLine(p.body);
      const row = el('div', 'sv-row');
      btn(row, UI.demo, startDemo);
      btn(row, UI.reset, reset);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note', T.note + ' ');
      n.append(noteEl('size'), ' ', noteEl(SYMBOL));
      p.body.appendChild(n);
      ui = { res, res2, answers, qs, infos, baskets, whoBtns, whoLines };
      reset();
      setHook('__svA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[FIND.id], A_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__svA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: FIND.id, easy, demo, ans: [...ans], sorted: [...sorted], who: [...who], done, whoDone, lit: [...lit], kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', whoKind: ui?.res2.kind() ?? '', whoText: ui?.res2.text() ?? '' }),
    ans: (a: number) => pickAns(a),
    q: (j: number) => putQ(j),
    info: (i: number) => pickInfo(i),
    basket: (b: number) => putBasket(b),
    finish: () => finish(),
    who: (k: number) => pickWho(k),
    next: () => whoNext(),
    demo: () => startDemo(),
    reset: () => reset()
  };
  c.kit.station({ id: s.id, title: FIND.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: FIND.desc });

  const col = new THREE.Color();
  const cLid = new THREE.Color(0xc9a070);
  const cOn = new THREE.Color(A_COLOR);
  const cBad = new THREE.Color(BAD_RED);
  const cHint = new THREE.Color(0xffe2a8);
  placeCards();
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      steps.update(dt);
      marker.update(t);
      for (let j = 0; j < 6; j++) {
        const to = ans[j]! >= 0 ? 1 : 0;
        lidK[j] = lidK[j]! + (to - lidK[j]!) * Math.min(1, dt * 6);
        const th = lidK[j]! * 1.25;
        const hz = BZ - BS / 2 - 0.005;
        setInst(lids, j, [BX[j]!, BY + BS + 0.009 * Math.cos(th) + (BS / 2) * Math.sin(th), hz - 0.009 * Math.sin(th) + (BS / 2 + 0.005) * Math.cos(th)], [-th, 0, 0]);
        col.copy(ans[j]! >= 0 ? cOn : cLid);
        if (easy && selA === j && ans[j]! < 0) col.lerp(cHint, 0.5 + 0.5 * Math.sin(t * 6));
        if (lidBad[j]! > 0) {
          lidBad[j] = Math.max(0, lidBad[j]! - dt);
          col.lerp(cBad, Math.min(1, lidBad[j]! * 2));
        }
        lids.setColorAt(j, col);
      }
      lids.instanceMatrix.needsUpdate = true;
      lids.instanceColor!.needsUpdate = true;
      if (glow.visible && glowAt) {
        glowT += dt;
        glowMat.opacity = 0.4 + 0.3 * (0.5 + 0.5 * Math.sin(t * 5));
      }
      if (phoneT > 0) {
        phoneT = Math.max(0, phoneT - dt);
        phone.position.x = -1.1 + 0.03 * Math.sin((1.2 - phoneT) * 9) * phoneT;
      }
    },
    dispose() {
      setHook('__svA', null);
    }
  };
}
