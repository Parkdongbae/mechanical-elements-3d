// 기계공방 507 — 3D 샘플(3레벨). 레벨 데이터와 정답 판정은 2D 게임의 G507 을 그대로 쓰고, 그림만 3D 로 바꾼 비교용 화면.
// 로그인·점수 저장은 없다.
import * as THREE from 'three';
import { DEFAULT_VIEW, SceneManager } from '../scene/SceneSetup';
import { guessQuality } from '../state/settings';
import { g507, type Assignment, type G507Api, type Level, type SimResult } from './3d/g507';
import { buildPart3D } from './3d/parts';
import { Rig, type RigSpec } from './3d/rig';
import { disposeTree } from './3d/util';
import { bindQuality } from './quality';

const SPECS: Record<number, RigSpec> = {
  3: { D: 3.2, Y: 1.75, az: 17, el: 13 },
  42: { D: 2, Y: 1.95, az: 20, el: 13, wheel: 1.68 },
  23: { D: 2.2, Y: 2.1, az: 44, el: 21, wheel: 1.84 }
};
const ORDER = [3, 42, 23];
const FAIL_WAIT = 2.6; // 기계가 막히는 모습을 먼저 보여 준 뒤 이유를 알려 준다
const OK_WAIT: Record<string, number> = { saw: 7, lathe: 6, fan: 3.2 };

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;

function main(G: G507Api): void {
  const mgr = new SceneManager(canvas, { theme: 'light', quality: guessQuality() });
  bindQuality(mgr);
  mgr.setFovOverride(32);
  mgr.controls.maxDistance = 45;
  mgr.controls.minDistance = 3;
  const fog = mgr.scene.fog as THREE.Fog;
  fog.near = 34;
  fog.far = 75;

  let level!: Level;
  let rig: Rig | null = null;
  let assign: Assignment = {};
  let picked: string | null = null; // 고른 부품 카드
  let target: string | null = null; // 고른 빈 칸
  let sim: SimResult | null = null;
  let clock = 0;
  let shown = false;

  // ───── 부품 카드 그림: 같은 3D 모형을 작은 화면으로 한 번 찍는다 ─────
  const thumbs = new Map<string, string>();
  function shoot(ids: string[]): void {
    const todo = ids.filter((id) => !thumbs.has(id));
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
      const p = buildPart3D(id, id.startsWith('belt') || id === 'chain_drive' ? 2.6 : 2, 1.05);
      p.update(0, 0);
      scene.add(p.group);
      const b = new THREE.Box3().setFromObject(p.group);
      const c = b.getCenter(new THREE.Vector3());
      const s = b.getSize(new THREE.Vector3());
      const d = Math.max(s.y / 2, s.x / 2 / cam.aspect) / Math.tan((13 * Math.PI) / 180) * 1.08 + s.z / 2;
      cam.position.set(c.x + d * 0.3, c.y + d * 0.2, c.z + d * 0.94);
      cam.lookAt(c);
      r.render(scene, cam);
      thumbs.set(id, canvas.toDataURL('image/png'));
      scene.remove(p.group);
      disposeTree(p.group);
    }
    r.setPixelRatio(ratio);
    r.setSize(size.x, size.y, false);
  }

  // ───── 화면 글자 ─────
  function say(text: string): void {
    $('msg').textContent = text;
  }
  const slots = (): string[] => level.chain.filter((c) => c.slot).map((c) => c.slot!);
  const full = (): boolean => slots().every((s) => assign[s]);

  function renderTabs(): void {
    $('tabs').replaceChildren(...ORDER.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `Lv.${id}`;
      b.title = G.levels.find((l) => l.id === id)?.title ?? '';
      b.setAttribute('aria-label', `레벨 ${id} ${b.title}`);
      b.setAttribute('aria-pressed', String(id === level.id));
      b.onclick = () => load(id);
      return b;
    }));
  }

  function renderTray(): void {
    const used = new Set(Object.values(assign));
    $('tray').replaceChildren(...level.tray.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'part';
      b.dataset.part = id;
      b.disabled = used.has(id) || sim !== null;
      b.setAttribute('aria-pressed', String(picked === id));
      const img = document.createElement('img');
      img.src = thumbs.get(id) ?? '';
      img.alt = '';
      b.append(img, document.createTextNode(G.parts[id]!.name));
      b.onclick = () => pick(id);
      return b;
    }));
  }

  // ───── 3D 위에 붙는 표시 ─────
  const marks = $('marks');
  let slotEls: { i: number; el: HTMLButtonElement }[] = [];
  let chipEls: { i: number; el: HTMLElement }[] = [];
  let stopEl: HTMLElement | null = null;

  function renderMarks(): void {
    marks.replaceChildren();
    slotEls = [];
    chipEls = [];
    stopEl = null;
    let no = 0;
    level.chain.forEach((c, i) => {
      if (!c.slot) return;
      no++;
      const slot = c.slot;
      const id = assign[slot];
      if (sim) return; // 작동 중에는 기계가 잘 보이게 숨긴다
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (id ? '' : ' empty') + (target === slot ? ' pick' : '');
      b.dataset.slot = slot;
      b.textContent = id ? `${G.parts[id]!.name} ✕` : slots().length > 1 ? `${no}번 칸` : '빈칸';
      b.setAttribute('aria-label', id ? `${G.parts[id]!.name} 빼기` : `${no}번 칸에 놓기`);
      b.onclick = () => tapSlot(slot);
      marks.append(b);
      slotEls.push({ i, el: b });
    });
    if (sim) {
      const reach = sim.ok ? level.chain.length : sim.failAt;
      for (let i = 0; i <= reach; i++) {
        const s = sim.signals[i]!;
        const el = document.createElement('div');
        el.className = 'chip';
        const way = s.kind === 'rot' ? (s.dir > 0 ? '↻' : '↺') : s.kind === 'recip' ? '↔' : s.dir > 0 ? '→' : '←';
        el.textContent = `${way} 빠르기 ${fmt(s.speed)} · 힘 ${fmt(s.force)}`;
        marks.append(el);
        chipEls.push({ i, el });
      }
    }
  }
  const fmt = (v: number): string => (v < 1 ? `1/${Math.round(1 / v)}` : String(Math.round(v * 10) / 10));

  const v = new THREE.Vector3();
  function put(el: HTMLElement, p: THREE.Vector3): void {
    p.project(mgr.camera);
    const w = innerWidth;
    const x = Math.min(w - el.offsetWidth / 2 - 4, Math.max(el.offsetWidth / 2 + 4, ((p.x + 1) / 2) * w));
    el.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - p.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
    el.style.visibility = p.z < 1 ? 'visible' : 'hidden';
  }
  function placeMarks(): void {
    if (!rig) return;
    mgr.camera.updateMatrixWorld();
    let above: DOMRect | null = null;
    for (const s of slotEls) { // 칸 단추끼리 겹치면 아래로 내린다
      put(s.el, rig.slotAnchor(s.i, v));
      s.el.style.marginTop = '0';
      let b = s.el.getBoundingClientRect();
      if (above && b.left < above.right + 4 && b.top < above.bottom + 4) {
        s.el.style.marginTop = `${above.bottom + 4 - b.top}px`;
        b = s.el.getBoundingClientRect();
      }
      above = b;
    }
    const card = document.querySelector('.mission')!.getBoundingClientRect();
    let prev: { l: number; r: number; y: number } | null = null;
    for (const c of chipEls) { // 좁은 화면에서 겹치면 위로 한 줄 올린다
      put(c.el, rig.nodeAnchor(c.i, v));
      c.el.style.marginTop = '0';
      const b = c.el.getBoundingClientRect();
      let y = b.top;
      if (b.left < card.right && y < card.bottom + 4) { // 설명 카드 밑으로 들어가지 않게
        y = card.bottom + 4;
        c.el.style.marginTop = `${y - b.top}px`;
      }
      if (prev && b.left < prev.r + 4 && b.right > prev.l - 4 && Math.abs(y - prev.y) < b.height + 2) {
        y = prev.y - b.height - 3;
        c.el.style.marginTop = `${y - b.top}px`;
      }
      prev = { l: b.left, r: b.right, y };
    }
    if (stopEl) put(stopEl, rig.failAnchor(v));
  }

  // ───── 놓기·빼기 ─────
  function pick(id: string): void {
    if (sim) return;
    if (target) { putPart(target, id); return; }
    const free = slots().filter((s) => !assign[s]);
    picked = picked === id ? null : id;
    if (picked) G.emit?.('pick');
    say(picked ? `${G.parts[id]!.desc} ${free.length ? '빛나는 칸을 눌러 놓아 보세요.' : '먼저 놓인 부품을 눌러 빼 주세요.'}` : guide());
    changed();
  }
  function tapSlot(slot: string): void {
    if (sim) return;
    if (assign[slot]) {
      const id = assign[slot]!;
      delete assign[slot];
      if (picked) { putPart(slot, picked); return; }
      say(`‘${G.parts[id]!.name}’을(를) 뺐어요. 다른 부품을 골라 보세요.`);
      changed();
      G.emit?.('remove');
    } else if (picked) putPart(slot, picked);
    else {
      target = target === slot ? null : slot;
      say(target ? '이 칸에 놓을 부품을 아래에서 골라 주세요.' : guide());
      changed();
    }
  }
  function putPart(slot: string, id: string): void {
    assign[slot] = id;
    picked = null;
    target = null;
    say(full() ? '준비됐어요! [작동!]을 눌러 보세요.' : '좋아요! 남은 칸도 채워 주세요.');
    changed();
    G.emit?.('place');
  }
  const guide = (): string => '부품을 누르고, 빛나는 칸을 누르면 놓여요. 화면을 끌면 기계를 돌려 볼 수 있어요.';

  function changed(): void {
    const was = rig?.loadShift;
    rig?.setAssignment(assign);
    if (rig && was !== rig.loadShift) frameView(false); // 톱이 옆으로 비켜서면 화면도 맞춘다
    rig?.highlight(target, picked !== null);
    renderTray();
    renderMarks();
    $('story').hidden = sim !== null; // 작동 중에는 기계를 가리지 않게 설명을 줄인다
    $<HTMLButtonElement>('run').textContent = sim ? '멈추기' : '작동!';
  }

  // ───── 작동 ─────
  function run(): void {
    if (!rig) return;
    if (sim) { reset(guide()); return; }
    if (!full()) { say('아직 빈칸이 있어요. 부품을 모두 놓은 다음 작동해 보세요.'); G.emit?.('warn'); return; }
    picked = null;
    target = null;
    rig.setAssignment(assign);
    sim = G.simulate(level, assign);
    rig.start(sim);
    clock = 0;
    shown = false;
    say('기계가 움직여요. 어디까지 힘이 이어지는지 살펴보세요!');
    changed();
    G.emit?.('run');
  }
  function reset(text: string): void {
    if (sim) G.emit?.('stop');
    sim = null;
    shown = false;
    rig?.stop();
    $('result').hidden = true;
    $('play').hidden = false;
    say(text);
    changed();
  }
  function showResult(r: SimResult): void {
    shown = true;
    const box = $('result');
    box.className = `panel ${r.ok ? 'good' : 'bad'}`;
    $('resultTitle').textContent = r.ok ? '성공!' : '앗, 아직이에요';
    $('resultText').textContent = r.ok ? level.explain : r.fail;
    $('again').textContent = r.ok ? '다시 해 보기' : '고쳐서 다시 해 보기';
    $('again').className = r.ok ? 'btn btn-sub' : 'btn btn-main';
    $('next').hidden = !r.ok;
    $('play').hidden = true;
    box.hidden = false;
    if (!r.ok) {
      stopEl = document.createElement('div');
      stopEl.className = 'stop';
      stopEl.textContent = '!';
      marks.append(stopEl);
    }
    G.emit?.(r.ok ? 'success' : 'fail', { stuck: !r.mismatch && (r.show === 'jam' || r.show === 'weak') });
  }

  // ───── 카메라: 위·아래 판 사이 빈자리에 기계가 꼭 맞게 ─────
  let shift = 0;
  // 넓은 화면에서는 설명 카드가 왼쪽 위 구석만 차지하므로 그 옆 빈자리를 쓴다
  const topInset = (): number => (innerWidth >= 1000 ? document.querySelector('.bar')!.getBoundingClientRect().bottom + 36 : $('top').getBoundingClientRect().bottom + 8);
  const wantShift = (): number => {
    const top = topInset();
    const bot = innerHeight - $('bottom').getBoundingClientRect().top;
    return (bot - top) / 2;
  };
  function applyShift(s: number): void {
    shift = s;
    mgr.camera.setViewOffset(innerWidth, innerHeight, 0, s, innerWidth, innerHeight);
  }
  function frameView(immediate: boolean): void {
    if (!rig) return;
    const cam = mgr.camera;
    const top = topInset();
    const free = Math.max(0.25, (innerHeight - top - $('play').getBoundingClientRect().height - 24) / innerHeight);
    const keepP = cam.position.clone();
    const keepQ = cam.quaternion.clone();
    cam.clearViewOffset();
    const pts = rig.focus.map((p) => p.clone());
    if (rig.loadShift) for (const p of rig.focus) pts.push(p.clone().setX(p.x + rig.loadShift));
    const c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    const narrow = innerWidth < 600;
    const az = ((rig.spec.az + (narrow ? 14 : 0)) * Math.PI) / 180;
    const el = ((rig.spec.el + (narrow ? 4 : 0)) * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    let lo = 3;
    let hi = 44;
    for (let k = 0; k < 22; k++) {
      const d = (lo + hi) / 2;
      cam.position.copy(c).addScaledVector(dir, d);
      cam.lookAt(c);
      cam.updateMatrixWorld(true);
      let ok = true;
      for (const p of pts) {
        v.copy(p).project(cam);
        if (Math.abs(v.x) > 0.96 || Math.abs(v.y) > free * 0.96 || v.z > 1) { ok = false; break; }
      }
      if (ok) hi = d; else lo = d;
    }
    cam.position.copy(keepP);
    cam.quaternion.copy(keepQ);
    applyShift(immediate ? wantShift() : shift);
    const p = c.clone().addScaledVector(dir, hi);
    mgr.flyTo({ pos: [p.x, p.y, p.z], target: [c.x, c.y, c.z] }, immediate);
  }

  // ───── 레벨 바꾸기 ─────
  function load(id: number): void {
    const l = G.levels.find((x) => x.id === id);
    if (!l) return;
    rig?.dispose();
    level = l;
    assign = {};
    picked = null;
    target = null;
    shoot(l.tray);
    rig = new Rig(l, SPECS[id]!);
    mgr.add(rig.group);
    $('title').textContent = `레벨 ${l.id}. ${l.title}`;
    $('story').textContent = l.story;
    $('goal').textContent = `목표: ${l.goal}`;
    renderTabs();
    reset(guide());
    $('tray').scrollLeft = 0;
    frameView(true);
  }

  $('run').onclick = run;
  $('again').onclick = () => reset(sim?.ok ? guide() : '놓은 부품을 눌러 빼고, 다른 부품으로 바꿔 보세요.');
  $('next').onclick = () => load(ORDER[(ORDER.indexOf(level.id) + 1) % ORDER.length]!);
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
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 0;
    last = now;
    const dt = Math.min(raw, 0.05);
    mgr.update(dt);
    rig?.update(dt);
    if (sim && !shown) {
      clock += dt;
      if (clock > (sim.ok ? OK_WAIT[level.load] ?? 3 : FAIL_WAIT)) showResult(sim);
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
  const want = Number(new URLSearchParams(location.search).get('level'));
  $('play').hidden = false;
  load(ORDER.includes(want) ? want : ORDER[0]!);
  $('loading').hidden = true;
  const home = G.options?.homeLink();
  if (home) $('home').append(home);
  if (G.options) $('tools').append(G.options.tools());
  G.options?.noticeOnce('3d');
  sync();
  if (import.meta.env.DEV) Object.assign(window, { __s3d: { rig: () => rig, mgr } });
}

try {
  const G = g507();
  if (!G?.levels?.length) throw new Error('G507 을 불러오지 못했습니다');
  main(G);
} catch (e) {
  console.error('[game507-3d]', e);
  $('loading').textContent = '3D 화면을 열지 못했어요. 새로고침하거나, 2D 게임으로 해 보세요.';
  $('loading').hidden = false;
}
