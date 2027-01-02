// 기계공방 507 — 3D 화면. 레벨 데이터와 정답 판정은 2D 게임의 G507 을 그대로 쓰고, 그림만 3D 로 바꾼다.
//   ?level=N         자유롭게 해 보기(로그인·점수 저장 없음, 모든 레벨을 고를 수 있다)
//   ?level=N&play=1  게임의 한 판: 2D 와 같은 규칙으로 점수를 저장하고, 끝나면 2D 게임의 #/next/N 으로 돌아간다
import * as THREE from 'three';
import { DEFAULT_VIEW, SceneManager } from '../scene/SceneSetup';
import { guessQuality } from '../state/settings';
import { isRot } from './3d/drive';
import { g507, type Assignment, type G507Api, type Level, type SimResult } from './3d/g507';
import { translatePage } from './3d/en';
import { tr } from './3d/kit';
import { modelOf } from './3d/registry';
import { buildModel, Rig } from './3d/rig';
import { disposeTree } from './3d/util';
import { bindQuality } from './quality';

const GAME = '/game507/index.html';
const FAIL_WAIT = 2.6; // 기계가 막히는 모습을 먼저 보여 준 뒤 이유를 알려 준다
const OK_WAIT: Record<string, number> = { saw: 7, lathe: 6, water_tank: 5.5 };
const query = new URLSearchParams(location.search);
const PLAY = query.get('play') === '1';
/** 2D 로 풀고 3D 로 보기: 정답을 놓은 채로 바로 돌린다. 다시 풀지 않고 점수도 저장하지 않는다 */
const WATCH = PLAY && query.get('watch') === '1';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const errorText = (e: unknown): string => ((e as { friendly?: boolean })?.friendly ? (e as Error).message : tr('문제가 생겼어요. 잠시 후 다시 시도해 주세요.'));

async function main(G: G507Api): Promise<void> {
  translatePage();
  const levels = G.levels.slice().sort((a, b) => a.id - b.id);
  const byId = (id: number): Level | undefined => levels.find((l) => l.id === id);
  const want = Number(query.get('level'));
  let total = 0;
  let best = 0; // 이 레벨의 이전 최고 점수
  if (PLAY) { // 로그인·잠금 규칙은 2D 지도와 같다
    if (!G.db || !G.score) throw new Error('저장 모듈이 없습니다');
    const db = G.db;
    if (!(await db.currentUser())) { location.replace(GAME); return; }
    const [progress, set] = await Promise.all([db.getProgress(), db.getSettings?.().catch(() => null) ?? null]);
    const pick = set?.levels ? levels.filter((l) => set.levels!.includes(l.id)) : levels;
    const list = pick.length ? pick : levels;
    const i = list.findIndex((l) => l.id === want);
    if (i < 0 || !(i === 0 || progress[want] || progress[list[i - 1]!.id])) { location.replace(`${GAME}#/map`); return; }
    total = Object.values(progress).reduce((s, r) => s + r.score, 0);
    best = progress[want]?.score ?? 0;
  }

  const mgr = new SceneManager(canvas, { theme: 'light', quality: guessQuality() });
  bindQuality(mgr);
  mgr.setFovOverride(32);
  mgr.controls.maxDistance = 60;
  mgr.controls.minDistance = 2.5;
  const fog = mgr.scene.fog as THREE.Fog;
  fog.near = 44;
  fog.far = 95;

  let level!: Level;
  let rig: Rig | null = null;
  let assign: Record<string, number> = {}; // 칸 → 부품 상자의 몇 번째 카드(같은 부품이 두 장일 수 있다)
  let picked: number | null = null;
  let target: string | null = null; // 고른 빈 칸
  let sim: SimResult | null = null;
  let clock = 0;
  let shown = false;
  let attempts = 0;
  let hinted = false;
  let began = 0;
  let timeSec = 0;
  let view = -1; // -1 = 전체, 0.. = 한 칸씩 가까이 보기

  const ids = (): Assignment => Object.fromEntries(Object.entries(assign).map(([s, i]) => [s, level.tray[i]!]));
  const name = (i: number): string => G.parts[level.tray[i]!]!.name;

  // ───── 부품 카드 그림: 같은 3D 모형을 작은 화면으로 한 번 찍는다 ─────
  const thumbs = new Map<string, string>();
  function shoot(list: string[]): void {
    for (const id of list) if (!modelOf('parts', id)) thumbs.set(id, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(G.parts[id]!.icon)}`); // 모형이 없으면 2D 그림
    const todo = [...new Set(list)].filter((id) => !thumbs.has(id));
    if (!todo.length) return;
    const r = mgr.renderer;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef3fa);
    scene.environment = mgr.scene.environment;
    scene.environmentIntensity = 0.8;
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(3, 5, 6);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(26, 256 / 148, 0.1, 60);
    const ratio = r.getPixelRatio();
    const size = r.getSize(new THREE.Vector2());
    r.setPixelRatio(1);
    r.setSize(256, 148, false);
    for (const id of todo) {
      const P = G.parts[id]!;
      const inSig = G.sig({ kind: P.accepts[0]!, dir: 1, speed: 8, force: 1 });
      const o = P.transform(inSig, { level: null, index: 0 });
      const outSig = o && !o.fail ? G.sig(o) : null;
      const { m } = buildModel(G, 'parts', id, { inSig, outSig, need: {}, look: '', ropeIn: false, thumb: true, stand: () => undefined });
      m.update(0, { in: 0, out: 0, phase: 0, outPhase: 0, dt: 0, mem: {}, p: 0, lo: 0, hi: 0, mode: 'idle', ok: false, show: '' });
      scene.add(m.group);
      const b = new THREE.Box3().setFromObject(m.group);
      const c = b.getCenter(new THREE.Vector3());
      const s = b.getSize(new THREE.Vector3());
      const d = (Math.max(s.y / 2, s.x / 2 / cam.aspect) / Math.tan((13 * Math.PI) / 180)) * 1.1 + s.z / 2;
      cam.position.set(c.x + d * 0.36, c.y + d * 0.26, c.z + d * 0.9);
      cam.lookAt(c);
      r.render(scene, cam);
      thumbs.set(id, canvas.toDataURL('image/png'));
      scene.remove(m.group);
      disposeTree(m.group);
    }
    r.setPixelRatio(ratio);
    r.setSize(size.x, size.y, false);
  }

  // ───── 화면 글자 ─────
  const say = (text: string): void => { $('msg').textContent = text; };
  const slots = (): string[] => level.chain.filter((c) => c.slot).map((c) => c.slot!);
  const full = (): boolean => slots().every((s) => assign[s] !== undefined);

  function renderTray(): void {
    const used = new Set(Object.values(assign));
    const done = shown && !!sim?.ok; // 정답을 맞힌 뒤에도 보기를 남겨 고른 부품의 이름을 다시 볼 수 있게 한다
    $('tray').replaceChildren(...level.tray.map((id, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'part' + (done && used.has(i) ? ' mine' : '');
      b.dataset.part = id;
      b.disabled = used.has(i) || sim !== null;
      b.setAttribute('aria-pressed', String(picked === i));
      const img = document.createElement('img');
      img.src = thumbs.get(id) ?? '';
      img.alt = '';
      b.append(img, document.createTextNode(G.parts[id]!.name));
      if (done && used.has(i)) { const t = document.createElement('small'); t.textContent = tr('내가 고른 정답'); b.append(t); }
      b.onclick = () => pick(i);
      return b;
    }));
    const box = done ? $('resultTray') : $('trayHome');
    if ($('tray').parentElement !== box) box.append($('tray'));
  }

  // ───── 3D 위에 붙는 표시 ─────
  const marks = $('marks');
  let slotEls: { i: number; el: HTMLButtonElement }[] = [];
  let chipEls: { i: number; el: HTMLElement }[] = [];
  let stopEl: HTMLElement | null = null;
  const fmt = (x: number): string => (x < 0.95 ? `1/${Math.round(1 / x)}` : String(Math.round(x * 10) / 10));

  function renderMarks(): void {
    marks.replaceChildren();
    slotEls = [];
    chipEls = [];
    stopEl = null;
    let no = 0;
    if (!sim) level.chain.forEach((c, i) => {
      if (!c.slot) return;
      no++;
      const slot = c.slot;
      const k = assign[slot];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (k !== undefined ? '' : ' empty') + (target === slot ? ' pick' : '');
      b.dataset.slot = slot;
      b.textContent = k !== undefined ? `${name(k)} ✕` : slots().length > 1 ? tr('{n}번 칸', { n: no }) : tr('빈칸');
      b.setAttribute('aria-label', k !== undefined ? tr('{part} 빼기', { part: name(k) }) : tr('{n}번 칸에 놓기', { n: no }));
      b.onclick = () => tapSlot(slot);
      marks.append(b);
      slotEls.push({ i, el: b });
    });
    else {
      const reach = sim.ok ? level.chain.length : sim.failAt;
      for (let i = 0; i <= reach; i++) {
        const s = sim.signals[i]!;
        const el = document.createElement('div');
        el.className = 'chip';
        const way = isRot(s) ? (s.dir > 0 ? '↻' : '↺') : s.kind === 'recip' ? '↔' : s.kind === 'lin' ? (s.dir > 0 ? '→' : '←') : s.kind === 'flow' ? '💧' : s.kind === 'steam' ? '♨' : '🔥';
        el.textContent = isRot(s) || s.kind === 'recip' || s.kind === 'lin' ? `${way} ${tr('빠르기 {speed} · 힘 {force}', { speed: fmt(s.speed), force: fmt(s.force) })}` : `${way} ${tr('힘 {n}', { n: fmt(s.force) })}`;
        marks.append(el);
        chipEls.push({ i, el });
      }
    }
  }

  const v = new THREE.Vector3();
  function put(el: HTMLElement, p: THREE.Vector3): void {
    p.project(mgr.camera);
    const w = innerWidth;
    const px = ((p.x + 1) / 2) * w;
    const x = Math.min(w - el.offsetWidth / 2 - 4, Math.max(el.offsetWidth / 2 + 4, px));
    el.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - p.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
    el.style.visibility = p.z < 1 && px > -40 && px < w + 40 ? 'visible' : 'hidden';
  }
  /** 겹치는 표시를 dir(위 -1, 아래 +1)로 밀어 놓는다 */
  function spread(els: HTMLElement[], dir: 1 | -1, top: number, left: number): void {
    const done: { l: number; r: number; t: number; b: number }[] = [];
    for (const el of els) {
      el.style.marginTop = '0';
      const q = el.getBoundingClientRect();
      if (el.style.visibility === 'hidden') continue;
      let y = q.top;
      if (q.left < left && y < top) y = top;
      for (let k = 0; k < 12; k++) {
        const hit = done.find((d) => q.left < d.r + 3 && q.right > d.l - 3 && y < d.b + 2 && y + q.height > d.t - 2);
        if (!hit) break;
        y = dir < 0 ? hit.t - q.height - 3 : hit.b + 3;
        if (y < top && q.left < left) { y = hit.b + 3; dir = 1; }
      }
      el.style.marginTop = `${y - q.top}px`;
      done.push({ l: q.left, r: q.right, t: y, b: y + q.height });
    }
  }
  function placeMarks(): void {
    if (!rig) return;
    mgr.camera.updateMatrixWorld();
    for (const s of slotEls) put(s.el, rig.slotAnchor(s.i, v));
    spread(slotEls.map((s) => s.el), 1, 0, 0);
    const card = document.querySelector('.mission')!.getBoundingClientRect();
    const hide = shown && !!sim?.ok && innerWidth < 600 && chipEls.length > 4; // 좁은 화면의 긴 기계는 성공 뒤 표시를 걷어 기계를 보여 준다
    for (const c of chipEls) { put(c.el, rig.nodeAnchor(c.i, v)); if (hide) c.el.style.visibility = 'hidden'; }
    if (stopEl && sim) put(stopEl, rig.failAnchor(sim.failAt, v));
    spread([...chipEls.map((c) => c.el), ...(stopEl && sim ? [stopEl] : [])], -1, card.bottom + 4, card.right);
  }

  // ───── 놓기·빼기 ─────
  const guide = (): string => tr('부품을 누르고, 빛나는 칸을 누르면 놓여요. 화면을 끌면 기계를 돌려 볼 수 있어요.');
  function pick(i: number): void {
    if (sim) return;
    if (target) { putPart(target, i); return; }
    const free = slots().filter((s) => assign[s] === undefined);
    picked = picked === i ? null : i;
    if (picked !== null) G.emit?.('pick');
    say(picked !== null ? `${G.parts[level.tray[i]!]!.desc} ${free.length ? tr('빛나는 칸을 눌러 놓아 보세요.') : tr('먼저 놓인 부품을 눌러 빼 주세요.')}` : guide());
    changed();
  }
  function tapSlot(slot: string): void {
    if (sim) return;
    const k = assign[slot];
    if (k !== undefined) {
      delete assign[slot];
      if (picked !== null) { putPart(slot, picked); return; }
      say(tr('‘{part}’을(를) 뺐어요. 다른 부품을 골라 보세요.', { part: name(k) }));
      changed();
      G.emit?.('remove');
    } else if (picked !== null) putPart(slot, picked);
    else {
      target = target === slot ? null : slot;
      say(target ? tr('이 칸에 놓을 부품을 아래에서 골라 주세요.') : guide());
      changed();
    }
  }
  function putPart(slot: string, i: number): void {
    assign[slot] = i;
    picked = null;
    target = null;
    say(full() ? tr('준비됐어요! [작동!]을 눌러 보세요.') : tr('좋아요! 남은 칸도 채워 주세요.'));
    changed();
    G.emit?.('place');
  }

  function changed(): void {
    const was = rig?.size;
    rig?.setAssignment(ids());
    if (rig && was !== rig.size) frameView(false); // 기계 길이가 달라지면 화면도 맞춘다
    rig?.highlight(target, picked !== null);
    renderTray();
    renderMarks();
    $('story').hidden = sim !== null; // 작동 중에는 기계를 가리지 않게 설명을 줄인다
    $('run').textContent = sim ? tr('멈추기') : tr('작동!');
    $<HTMLButtonElement>('hint').disabled = sim !== null;
  }

  function hint(): void {
    hinted = true; // 2D 와 같이 여러 번 눌러도 한 번으로 센다
    say(`💡 ${level.hint}`);
    G.emit?.('hint');
  }

  // ───── 작동 ─────
  function run(): void {
    if (!rig) return;
    if (sim) { if (PLAY && sim.ok) return; reset(guide()); return; }
    if (!full()) { say(tr('아직 빈칸이 있어요. 부품을 모두 놓은 다음 작동해 보세요.')); G.emit?.('warn'); return; }
    picked = null;
    target = null;
    attempts++;
    const a = ids();
    rig.setAssignment(a);
    sim = G.simulate(level, a);
    if (sim.ok) timeSec = Math.round((performance.now() - began) / 1000);
    rig.start(sim);
    clock = 0;
    shown = false;
    say(tr('기계가 움직여요. 어디까지 힘이 이어지는지 살펴보세요!'));
    changed();
    $<HTMLButtonElement>('run').disabled = PLAY && sim.ok;
    G.emit?.('run');
  }
  function reset(text: string): void {
    if (sim) G.emit?.('stop');
    sim = null;
    shown = false;
    rig?.stop();
    $('result').hidden = true;
    $('play').hidden = false;
    $<HTMLButtonElement>('run').disabled = false;
    say(text);
    changed();
    refit();
  }
  let folded = false;
  function showResult(r: SimResult): void {
    shown = true;
    const box = $('result');
    box.className = `panel ${r.ok ? 'good' : 'bad'}${folded ? ' folded' : ''}`;
    $('resultTitle').textContent = r.ok ? (WATCH ? tr('3D로 보면 이렇게 움직여요') : tr('성공!')) : tr('앗, 아직이에요');
    $('resultText').textContent = r.ok ? level.explain : r.fail;
    $('again').textContent = r.ok ? tr('다시 해 보기') : tr('고쳐서 다시 해 보기');
    $('again').className = r.ok ? 'btn btn-sub' : 'btn btn-main';
    $('again').hidden = PLAY && r.ok;
    $('next').hidden = !r.ok || (!PLAY && !levels.some((l) => l.id > level.id));
    $('record').hidden = true;
    $('play').hidden = true;
    box.hidden = false;
    renderTray();
    if (!r.ok) {
      stopEl = document.createElement('div');
      stopEl.className = 'stop';
      stopEl.textContent = '!';
      marks.append(stopEl);
    }
    if (!WATCH) G.emit?.(r.ok ? 'success' : 'fail', { stuck: !r.mismatch && (r.show === 'jam' || r.show === 'weak') });
    if (r.ok && PLAY && !WATCH) void record();
    refit();
  }

  // ───── 점수 저장(play=1): 2D 게임의 finish() 와 같은 계산·같은 저장 ─────
  let unsaved: { levelId: number; score: number; stars: number; attempts: number; hintsUsed: number; timeSec: number } | null = null;
  async function record(): Promise<void> {
    const hintsUsed = hinted ? 1 : 0;
    const c = G.score!.calc({ baseScore: level.baseScore, attempts, hintsUsed, timeSec });
    unsaved = { levelId: level.id, score: c.score, stars: c.stars, attempts, hintsUsed, timeSec };
    $('stars').textContent = '★'.repeat(c.stars) + '☆'.repeat(3 - c.stars);
    $('stars').setAttribute('aria-label', tr('별 {n}개', { n: c.stars }));
    $('score').textContent = tr('{n}점', { n: c.score });
    $('record').hidden = false;
    G.emit?.('stars', { n: c.stars });
    const sum = total - best + Math.max(best, c.score);
    if (G.score!.titleFor(sum).index > G.score!.titleFor(total).index) G.emit?.('title');
    await save();
  }
  async function save(): Promise<void> {
    if (!unsaved) return;
    const el = $('saveState');
    el.textContent = tr('점수를 저장하는 중…');
    $('retry').hidden = true;
    $('next').classList.add('wait');
    try {
      await G.db!.saveResult(unsaved);
      unsaved = null;
      el.textContent = tr('점수를 저장했어요.');
    } catch (e) {
      console.warn(e);
      el.textContent = `${tr('점수가 아직 저장되지 않았어요.')} ${errorText(e)}`;
      $('retry').hidden = false;
    }
    $('next').classList.remove('wait');
  }

  // ───── 카메라: 위·아래 판 사이 빈자리에 기계가 꼭 맞게 ─────
  let shift = 0;
  const framed = new THREE.Vector3();
  // 넓은 화면에서는 설명 카드가 왼쪽 위 구석만 차지하므로 그 옆 빈자리를 쓴다(긴 기계는 왼쪽 끝이 카드에 가리므로 카드 아래를 쓴다)
  const topInset = (): number => (innerWidth >= 1000 && level.chain.length < 4 ? document.querySelector('.bar')!.getBoundingClientRect().bottom + 36 : $('top').getBoundingClientRect().bottom + 8);
  const wantShift = (): number => (innerHeight - $('bottom').getBoundingClientRect().top - topInset()) / 2;
  function applyShift(s: number): void {
    shift = s;
    mgr.camera.setViewOffset(innerWidth, innerHeight, 0, s, innerWidth, innerHeight);
  }
  function frameView(immediate: boolean): void {
    if (!rig) return;
    const cam = mgr.camera;
    const free = Math.max(0.25, (innerHeight - topInset() - $('bottom').getBoundingClientRect().height - 24) / innerHeight);
    const keepP = cam.position.clone();
    const keepQ = cam.quaternion.clone();
    cam.clearViewOffset();
    let pts = rig.focus;
    if (view >= 0) {
      const b = rig.boxes[view]!;
      pts = Array.from({ length: 8 }, (_, k) => new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z));
    }
    const box = new THREE.Box3().setFromPoints(pts);
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 긴 기계일수록 비스듬히 본다: 화면 가로에 다 들어오면서 각 칸이 커 보인다
    const room = (innerWidth / (innerHeight * free)) * 1.15;
    const long = Math.min(1, Math.max(0, (size.x / Math.max(1, size.y) / room - 1) / 1.6));
    // 가로축으로 이어진 짧은 기계는 부하가 부품 앞에 온다: 왼쪽에서 보아야 뒤의 부품이 가리지 않는다
    const az = (rig.stacked && rig.length < 10.5 ? -32 : (view >= 0 ? 24 : 20 + long * (innerWidth < 600 ? 38 : 24))) * Math.PI / 180;
    const el = ((14 + long * 10) * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
    const up = new THREE.Vector3().crossVectors(dir, right);
    let hi = 58;
    for (let pass = 0; pass < 3; pass++) { // 맞춘 뒤 화면 가운데로 옮겨 다시 맞춘다
      let lo = 2;
      hi = 58;
      for (let k = 0; k < 18; k++) {
        const d = (lo + hi) / 2;
        cam.position.copy(c).addScaledVector(dir, d);
        cam.lookAt(c);
        cam.updateMatrixWorld(true);
        const ok = pts.every((p) => { v.copy(p).project(cam); return Math.abs(v.x) <= 0.95 && Math.abs(v.y) <= free * 0.95 && v.z <= 1; });
        if (ok) hi = d; else lo = d;
      }
      let x0 = 9; let x1 = -9; let y0 = 9; let y1 = -9;
      for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const h = Math.tan((16 * Math.PI) / 180) * hi;
      c.addScaledVector(right, ((x0 + x1) / 2) * h * cam.aspect).addScaledVector(up, ((y0 + y1) / 2) * h);
    }
    cam.position.copy(keepP);
    cam.quaternion.copy(keepQ);
    applyShift(immediate ? wantShift() : shift);
    const p = c.clone().addScaledVector(dir, hi + 0.2);
    framed.copy(p);
    mgr.flyTo({ pos: [p.x, p.y, p.z], target: [c.x, c.y, c.z] }, immediate);
  }
  /** 아래 판의 높이가 달라졌을 때 다시 맞춘다. 학생이 직접 돌려 보던 중이면 그대로 둔다 */
  function refit(): void { if (rig && mgr.camera.position.distanceTo(framed) < 0.6) frameView(false); }
  function look(step: number): void {
    const n = level.chain.length + 2;
    view = step === 0 ? -1 : view < 0 ? (step > 0 ? 0 : n - 1) : view + step;
    if (view >= n || view < -1) view = -1;
    $('viewName').textContent = view < 0 ? tr('전체 보기') : view === 0 ? G.sources[level.source]!.name : view === n - 1 ? loadName(level) : (() => { const id = rig!.partId(view - 1); return id ? G.parts[id]!.name : tr('빈칸'); })();
    frameView(false);
  }
  const loadName = (l: Level): string => { const L = G.loads[l.load]!; return L.looks?.[l.look ?? ''] ?? L.name; };

  // ───── 레벨 바꾸기 ─────
  function load(id: number): void {
    const l = byId(id);
    if (!l) return;
    rig?.dispose();
    level = l;
    assign = {};
    picked = null;
    target = null;
    attempts = 0;
    hinted = false;
    view = -1;
    began = performance.now();
    shoot(l.tray);
    rig = new Rig(G, l);
    mgr.add(rig.group);
    $('title').textContent = tr('레벨 {n}. {title}', { n: l.id, title: l.title });
    $('story').textContent = l.story;
    $('goal').textContent = tr('목표: {goal}', { goal: l.goal });
    $('viewName').textContent = tr('전체 보기');
    $<HTMLSelectElement>('picker').value = String(id);
    $<HTMLButtonElement>('prevLevel').disabled = levels[0] === l;
    $<HTMLButtonElement>('nextLevel').disabled = levels[levels.length - 1] === l;
    if (!PLAY) history.replaceState(null, '', `${location.pathname}?level=${id}`);
    reset(guide());
    $('tray').scrollLeft = 0;
    frameView(true);
    if (WATCH) { // 정답 부품을 놓고 바로 작동
      for (const [s, id] of Object.entries(l.solution)) assign[s] = l.tray.findIndex((t, k) => t === id && !Object.values(assign).includes(k));
      changed();
      run();
    }
  }
  const step = (d: number): void => { const l = levels[levels.indexOf(level) + d]; if (l) load(l.id); };

  // 결과 설명 접기: 한 번 접으면 다음 레벨에서도 접힌 채로 둔다
  const paintFold = (): void => {
    $('result').classList.toggle('folded', folded);
    $('fold').textContent = folded ? tr('설명 보기 ▴') : tr('설명 숨기기 ▾');
    $('fold').setAttribute('aria-expanded', String(!folded));
  };
  $('fold').onclick = () => { folded = !folded; paintFold(); refit(); };
  paintFold();
  $('run').onclick = run;
  $('hint').onclick = hint;
  $('again').onclick = () => reset(sim?.ok ? guide() : tr('놓은 부품을 눌러 빼고, 다른 부품으로 바꿔 보세요.'));
  $('retry').onclick = () => void save();
  $('next').onclick = () => { if (PLAY) location.assign(`${GAME}#/next/${level.id}`); else step(1); };
  $('next').textContent = PLAY ? tr('다음 →') : tr('다음 레벨 →');
  $('viewPrev').onclick = () => look(-1);
  $('viewNext').onclick = () => look(1);
  $('viewName').onclick = () => look(0);
  const back = $<HTMLAnchorElement>('back');
  back.textContent = PLAY ? tr('← 지도') : tr('← 게임으로');
  back.href = PLAY ? `${GAME}#/map` : GAME;
  $('levels').hidden = PLAY;
  const sel = $<HTMLSelectElement>('picker');
  for (let b = 0; b * 20 < levels.length; b++) {
    const g = document.createElement('optgroup');
    g.label = `${b * 20 + 1}~${b * 20 + 20}`;
    for (const l of levels.slice(b * 20, b * 20 + 20)) g.append(new Option(`Lv.${l.id} ${l.title}`, String(l.id)));
    sel.append(g);
  }
  sel.onchange = () => load(Number(sel.value));
  $('prevLevel').onclick = () => step(-1);
  $('nextLevel').onclick = () => step(1);
  window.addEventListener('resize', () => frameView(true));

  // 눌렀다 바로 떼면 칸 고르기, 끌면 카메라
  const ray = new THREE.Raycaster();
  let down: { x: number; y: number; id: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    if (!rig || sim || !d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    mgr.camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), mgr.camera);
    const hit = ray.intersectObjects(rig.hits.map((h) => h.mesh), false)[0];
    const slot = hit && rig.hits.find((h) => h.mesh === hit.object)?.slot;
    if (slot) tapSlot(slot);
  });

  let frame = 0;
  let last = 0;
  const wait = (): number => (sim!.ok ? (level.chain.some((_, i) => G.parts[rig!.partId(i) ?? '']?.clutch) ? 6.2 : OK_WAIT[level.load] ?? 3.6) : FAIL_WAIT);
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 0;
    last = now;
    const dt = Math.min(raw, 0.05);
    mgr.update(dt);
    rig?.update(dt);
    if (sim && !shown) {
      clock += dt;
      if (clock > wait()) showResult(sim);
    }
    const w = wantShift();
    if (Math.abs(w - shift) > 0.5) applyShift(shift + (w - shift) * Math.min(1, dt * 6));
    mgr.render();
    placeMarks();
  };
  const sync = (): void => { // 보이지 않는 탭에서는 그리지 않는다
    const on = document.visibilityState === 'visible';
    if (on && !frame) { last = 0; frame = requestAnimationFrame(tick); }
    else if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
  };
  document.addEventListener('visibilitychange', sync);

  mgr.flyTo(DEFAULT_VIEW, true);
  $('play').hidden = false;
  load(byId(want) ? want : 3);
  $('loading').hidden = true;
  if (G.options) $('tools').append(G.options.tools());
  G.options?.noticeOnce('3d');
  sync();
  if (import.meta.env.DEV) { // 개발용: 시험 스크립트가 쓰는 손잡이(three-authoring 문서 참고)
    Object.assign(window, { __s3d: {
      THREE, mgr, G, rig: () => rig, load, run, shown: () => shown, sim: () => sim,
      place: (a: Assignment) => { assign = {}; for (const [s, id] of Object.entries(a)) { const i = level.tray.findIndex((t, k) => t === id && !Object.values(assign).includes(k)); assign[s] = i; } changed(); },
      view: (i: number) => { view = i; frameView(true); },
      /** 그리지 않고 시간을 보낸다 */
      skip: (sec: number) => { for (let t = 0; t < sec; t += 1 / 60) { rig?.update(1 / 60); if (sim && !shown) { clock += 1 / 60; if (clock > wait()) showResult(sim); } } }
    } });
  }
}

function broken(e: unknown): void {
  console.error('[game507-3d]', e);
  $('loading').textContent = (e as { friendly?: boolean })?.friendly ? errorText(e) : tr('3D 화면을 열지 못했어요. 새로고침하거나, 2D 게임으로 해 보세요.');
  $('loading').hidden = false;
}
try {
  const G = g507();
  if (!G?.levels?.length) throw new Error('G507 을 불러오지 못했습니다');
  main(G).catch(broken);
} catch (e) { broken(e); }
