// 박물관 AppMode(공용) — 박물관 정의(MuseumDef) 하나를 받아 돈다.
//  일론 머스크 박물관: #/musk(로비), #/musk/<관 id>   현대 박물관: #/chung(로비), #/chung/<관 id>
// 관을 고르고(동적 import), 전시장 환경을 켜고/끄고, 걷기·체험·수첩·미니 지도·진행 저장을 맡는다.
// 검증용 전역 훅 window.__museum(= window.__musk, 촬영 스크립트 scripts/musk-shots.mjs·chung-shots.mjs 가 쓴다).

import * as THREE from 'three';
import type { AppMode, ModeContext } from '../modes/types';
import type { CameraView, Experience, ExperienceCtx, Hall, HallId, MuseumDef } from './types';
import type { HallEntry } from './registry';
import { HallKit, type Interactable, type KitHost } from './kit/hallkit';
import { MuseumEnv } from './kit/env';
import { CameraRig, Input, Player } from './kit/player';
import { ExpPanel, MuskUI, type NotebookHall } from './kit/ui';
import type { StationHandle } from './kit/station';
import { AutoTour } from './kit/tour';
import { setFxQuality } from './kit/fx';
import { setMuskSoundOn, sfx, startHum, stopHum } from './kit/audio';
import { setActiveProgress, type ProgressStore } from './progress';
import { saveSettings } from '../state/settings';
import { isBright, reloadMuseumTheme, setMuseumTheme } from './kit/theme';
import { isChunkLoadError, reloadForNewVersion } from './kit/staleReload';
import { holdPrograms, precompile, programsReady, recoverShaders, releasePrograms } from './kit/lightLoop';
import { ICON } from '../ui/icons';

type Target = HallId | 'home';

let sharedPlayer: Player | null = null;
/** 박물관을 아주 떠났을 때(관 옮기기가 아니라) 붙잡아 둔 셰이더를 놓는 때맞춤 */
let releaseTimer = 0;

/** 개발 중 막 아래 단계별 시간 재기(scripts/tech-fade-verify.mjs) */
const mark = (name: string): void => {
  if (import.meta.env.DEV) (window as unknown as { __fadeMarks?: [string, number][] }).__fadeMarks?.push([name, performance.now()]);
};
const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

interface ExpState {
  exp: Experience;
  x: ExperienceCtx;
  panel: ExpPanel;
  h: StationHandle;
  isolated: { obj: THREE.Object3D; vis: boolean }[] | null;
}

interface MuskHook {
  state(): unknown;
  goto(id: string): boolean;
  open(id: string): boolean;
  close(): void;
  interact(): void;
  view(pos: [number, number, number], target: [number, number, number]): void;
  release(): void;
  look(yaw: number, pitch?: number, dist?: number): void;
  frames(reset?: boolean): { n: number; avg: number; p95: number; worst: number; fps: number };
  hud(visible: boolean): void;
  place(x: number, z: number, yaw: number): void;
  debug(k: string, v: number): void;
  info(): unknown;
}

declare global {
  interface Window {
    /** 지금 박물관의 검증 훅 */
    __museum?: MuskHook;
    /** 예전 이름(같은 것을 가리킨다 — 기존 촬영 스크립트용) */
    __musk?: MuskHook;
  }
}

export class Museum implements AppMode {
  /** 관에서 로비로 돌아올 때 그 관 문 앞에 서게 */
  private lastFrom: HallId | null = null;
  private readonly halls: HallEntry[];
  private readonly lobbyColor: number;
  private readonly progress: ProgressStore;

  constructor(private readonly def: MuseumDef) {
    this.halls = def.halls;
    this.lobbyColor = def.lobbyColor;
    this.progress = def.progress;
  }

  private getHall(id: string): HallEntry | undefined {
    return this.halls.find((h) => h.id === id);
  }
  private ctx: ModeContext | null = null;
  private env: MuseumEnv | null = null;
  private input: Input | null = null;
  private ui: MuskUI | null = null;
  private player: Player | null = null;
  private rig: CameraRig | null = null;
  private kit: HallKit | null = null;
  private hall: Hall | null = null;
  private hallId: HallId = 'lobby';
  private exp: ExpState | null = null;
  private near: Interactable | null = null;
  private token = 0;
  private leaving = false;
  /** 관을 짓고 셰이더를 엮는 중(막 아래) — 그리기와 매 프레임 일을 쉰다 */
  private loading = false;
  private mapTimer = 0;
  private frameTimes: number[] = [];
  private offset = { x: 0, y: 0 };
  private tmpV = new THREE.Vector3();
  /** 지금 들어가 있거나 들어가는 중인 곳(왼쪽 위 단추가 어디로 갈지 정한다) */
  private navHall: HallId = 'lobby';
  /** 자동 관람(해설) — 대본이 있는 박물관만 */
  private tour: AutoTour | null = null;
  private nav: { btn: HTMLElement; name: HTMLElement; html: string; aria: string; text: string } | null = null;

  /**
   * 앱 왼쪽 위 단추(#mode-nav): 관 안에서는 「‹ 박물관 로비」(박물관 로비로), 로비에서는 집 아이콘 + 박물관 이름(홈으로 — 앱 기본 동작).
   * 앱 단추의 기본 click(홈으로)보다 먼저(capture) 받아 관 안에서만 가로챈다.
   */
  private onNavClick = (e: Event): void => {
    if (this.navHall === 'lobby') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.exp) this.closeExp(true);
    this.ui?.closeModal();
    this.goTo('lobby');
  };

  private bindNav(): void {
    const btn = document.querySelector<HTMLElement>('#mode-home-btn');
    const name = document.querySelector<HTMLElement>('#mode-name');
    if (!btn || !name) return;
    this.nav = { btn, name, html: btn.innerHTML, aria: btn.getAttribute('aria-label') ?? '', text: name.textContent ?? '' };
    btn.addEventListener('click', this.onNavClick, true);
    name.addEventListener('click', this.onNavClick, true);
    this.syncNav();
  }

  private syncNav(): void {
    const n = this.nav;
    if (!n) return;
    const inHall = this.navHall !== 'lobby';
    n.btn.innerHTML = inHall ? ICON.back : n.html;
    const label = inHall ? '박물관 로비로 가기' : n.aria;
    n.btn.setAttribute('aria-label', label);
    n.btn.title = label;
    n.name.textContent = inHall ? '박물관 로비' : n.text;
    n.name.classList.toggle('mk-nav-link', inHall);
  }

  private unbindNav(): void {
    const n = this.nav;
    if (!n) return;
    n.btn.removeEventListener('click', this.onNavClick, true);
    n.name.removeEventListener('click', this.onNavClick, true);
    n.btn.innerHTML = n.html;
    n.btn.setAttribute('aria-label', n.aria);
    n.btn.removeAttribute('title');
    n.name.textContent = n.text;
    n.name.classList.remove('mk-nav-link');
    this.nav = null;
  }

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    this.leaving = false;
    window.clearTimeout(releaseTimer);
    const sm = ctx.sceneMgr;
    setMuskSoundOn(ctx.settings.sound);
    setActiveProgress(this.progress);
    setFxQuality(sm.getQuality());
    this.env = new MuseumEnv(sm);
    this.env.theme(reloadMuseumTheme() === 'bright');
    this.env.on();
    this.input = new Input(sm.renderer.domElement);
    this.input.onInteract = () => this.interact();
    this.input.onEscape = () => {
      if (this.ui?.modalOpen) this.ui.closeModal();
      else if (this.exp) this.closeExp();
    };
    this.ui = new MuskUI(ctx.root, {
      onNotebook: () => this.openNotebook(),
      onSound: () => this.toggleSound(),
      onTheme: () => this.toggleTheme(),
      onAction: () => this.interact(),
      onStick: (x, y) => {
        if (this.input) this.input.stick = { x, y };
      }
    }, { ...this.def.ui, museum: this.def.title, badgeTotal: this.halls.length, id: this.def.id });
    this.ui.setSound(ctx.settings.sound);
    this.ui.setTheme(isBright());
    this.player = sharedPlayer ??= new Player();
    this.player.object.visible = true;
    this.player.frozen = false;
    sm.add(this.player.object);
    this.rig = new CameraRig(sm.camera);
    const param = ctx.param ?? '';
    const id: HallId = this.getHall(param) ? (param as HallId) : 'lobby';
    this.navHall = id;
    if (this.def.tour) {
      this.tour ??= this.makeTour(this.def.tour);
      this.tour.resume(id);
      this.tour.attach();
      if (import.meta.env.DEV) (window as unknown as { __tour?: AutoTour }).__tour = this.tour;
    }
    this.bindNav();
    void this.load(id);
    this.installHook();
  }

  private makeTour(base: string): AutoTour {
    return new AutoTour({
      base,
      hallIds: () => this.halls.filter((h) => h.stations > 0).map((h) => h.id),
      hallName: (id) => this.getHall(id)?.name ?? id,
      hallId: () => this.hallId,
      ready: () => !!this.kit && !this.loading && !this.leaving && !!this.ui && !this.ui.modalOpen,
      kit: () => this.kit,
      player: () => this.player,
      expId: () => this.exp?.h.spec.id ?? null,
      open: (h) => this.openStation(h),
      close: () => {
        this.ui?.closeModal();
        this.closeExp();
      },
      goTo: (id) => this.goTo(id as HallId),
      hud: () => this.ui?.el ?? null,
      toast: (m) => this.ctx?.toast(m, 'info', 5000)
    });
  }

  private host(): KitHost {
    const ctx = this.ctx!;
    return {
      sceneMgr: ctx.sceneMgr,
      goTo: (to) => this.goTo(to),
      openStation: (h) => this.openStation(h),
      openCustom: (h) => this.startExperience(h, h.spec.experience ?? infoExperience(h)),
      playerPos: () => ({ x: this.player!.pos.x, z: this.player!.pos.z }),
      toast: (m, k, d) => ctx.toast(m, k, d),
      navigate: (p) => (ctx.navigate ? ctx.navigate(p) : (location.hash = `#/${p}`))
    };
  }

  /** keep: 환경 모드를 바꿔 같은 관을 다시 지을 때 — 서 있던 자리·방향을 그대로 쓰고 막·관 이름을 띄우지 않는다 */
  private async load(id: HallId, keep?: { x: number; z: number; yaw: number }): Promise<void> {
    const token = ++this.token;
    const ctx = this.ctx!;
    const sm = ctx.sceneMgr;
    const ui = this.ui!;
    if (keep) ui.busy(true);
    else ui.fade(true, true);
    this.loading = true;
    sm.renderPaused = true;
    let hall: Hall;
    try {
      if (id === 'lobby') hall = this.def.createLobby();
      else {
        const mod = await this.getHall(id)!.load();
        if (token !== this.token) return;
        hall = mod.default();
      }
    } catch (err) {
      console.error(`관을 불러오지 못했어요(${id})`, err);
      if (token !== this.token) return;
      this.loading = false;
      sm.renderPaused = false;
      ui.busy(false);
      // 낡은 탭(새 배포로 청크 이름이 바뀜): 같은 주소로 한 번만 다시 불러온다
      if (isChunkLoadError(err) && reloadForNewVersion((m) => ctx.toast(m, 'info', 3000))) return;
      ctx.toast('관을 불러오지 못했어요. 로비로 돌아갈게요.', 'warn');
      if (id !== 'lobby') this.goTo('lobby');
      return;
    }
    mark('파일');
    const kit = new HallKit(id, hall.name, hall.color, sm.getQuality(), this.host());
    try {
      hall.build(kit);
      kit.finish();
    } catch (err) {
      // 짓다가 멈추면 그리기를 쉰 채 검은 막에 갇힌다 → 풀고 로비로
      console.error(`관을 짓지 못했어요(${id})`, err);
      this.loading = false;
      sm.renderPaused = false;
      ui.busy(false);
      try {
        kit.dispose();
        hall.dispose();
      } catch (e) {
        console.warn(e);
      }
      ctx.toast(id === 'lobby' ? '박물관을 열지 못했어요. 첫 화면으로 돌아갈게요.' : '관을 열지 못했어요. 로비로 돌아갈게요.', 'warn');
      this.leaving = false;
      this.goTo(id === 'lobby' ? 'home' : 'lobby');
      return;
    }
    sm.add(kit.root);
    mark('짓기');
    const counted = kit.stations.filter((s) => !s.spec.extra);
    const quizTotal = counted.reduce((n, s) => n + (s.spec.quiz?.length ?? 0), 0);
    this.progress.registerStations(
      id,
      counted.map((s) => ({ id: s.spec.id, title: s.spec.title })),
      quizTotal
    );
    // 들어설 자리
    // 문 앞 자리(벽에서 1.6 m)는 카메라가 물러날 곳이 없어 캐릭터 머리가 화면을 가린다 →
    // 문에서 방 안쪽으로 2.7 m 더(벽에서 약 4.3 m) 들어선 자리에 선다
    const inside = (d: { front: { x: number; z: number; yaw: number } }) => {
      const push = 2.7; // 문 말풍선 거리(2.4)보다 조금 더 — 들어서자마자 「로비로 나가기」가 뜨지 않게
      return { x: d.front.x + Math.sin(d.front.yaw) * push, z: d.front.z + Math.cos(d.front.yaw) * push, yaw: d.front.yaw };
    };
    const doors = kit.rooms.flatMap((r) => r.doors);
    let sp = kit.spawnPoint;
    let fromDoor = false;
    const lastFrom = this.lastFrom;
    // 로비에서 관으로 온 사람은 관이 정한 첫 자리(첫 구역 쪽)에 선다 — 로비로 나가는 문이 끝 구역에 난 관도 처음부터 둘러보게.
    // 관에서 로비로, 관에서 옆 관으로 넘어올 때는 지나온 문 앞
    const via = lastFrom && lastFrom !== id && lastFrom !== 'lobby' ? doors.find((dd) => dd.spec.to === lastFrom) : undefined;
    if (via) {
      sp = inside(via);
      fromDoor = true;
    } else {
      // 주소로 바로 들어온 경우: 관이 정한 자리가 문 바로 앞(3 m 안)이면 같은 규칙으로 조금 더 안쪽에
      const near = doors.find((dd) => Math.hypot(dd.front.x - sp.x, dd.front.z - sp.z) < 3);
      if (near) {
        const q = inside(near);
        const dWall = (pt: { x: number; z: number }) => (pt.x - near.front.x) * Math.sin(near.front.yaw) + (pt.z - near.front.z) * Math.cos(near.front.yaw);
        if (dWall(sp) < dWall(q)) {
          sp = { x: q.x, z: q.z, yaw: sp.yaw };
          fromDoor = true;
        }
      }
    }
    this.lastFrom = null;
    const player = this.player!;
    if (keep) {
      player.place(keep.x, keep.z, keep.yaw);
      kit.collider.resolve(player.pos, 0.32);
    } else {
      player.place(sp.x, sp.z, sp.yaw);
      if (fromDoor) kit.collider.resolve(player.pos, 0.32);
      this.rig!.snapBehind(player, kit.spawnView);
    }
    this.kit = kit;
    this.hall = hall;
    this.hallId = id;
    // 셰이더를 미리 만들어 첫 걸음이 끊기지 않게(막이 덮여 있는 동안). 그동안 그리기를 쉰다 — 그리면 다 엮일 때까지 화면이 통째로 멈춘다
    const alive = (): boolean => token === this.token;
    const opts = { offscreen: sm.offscreen, alive };
    try {
      await precompile(sm.renderer, sm.scene, sm.camera, [sm.scene], { ...opts, visibleOnly: true, slice: 24 });
      // 이 기기가 되풀이 꼴 빛 셈을 엮지 못했으면 원래 셰이더로 다시
      if (alive() && recoverShaders(sm.renderer, sm.scene)) await precompile(sm.renderer, sm.scene, sm.camera, [sm.scene], { ...opts, visibleOnly: true, slice: 24 });
    } catch (e) {
      console.warn(e);
    }
    if (token !== this.token) return;
    mark(`엮기(셰이더 ${sm.renderer.info.programs?.length ?? 0})`);
    this.loading = false;
    sm.renderPaused = false;
    // 막 아래에서 몇 장면 그려 그림·꼭짓점을 올리고, 관이 첫 장면들에 하는 준비(전용 장면 미리 짓기)까지 덮는다
    for (let i = 0; i < 8; i++) {
      await nextFrame();
      if (token !== this.token) return;
      mark(`장면 ${i}(셰이더 ${sm.renderer.info.programs?.length ?? 0})`);
    }
    // 관이 첫 장면들에 전용 장면을 미리 엮기 시작했으면(warm…) 다 엮고 한 번 그릴 때까지 막을 덮어 둔다(길어야 6초) —
    // 막을 걷은 뒤로 넘기면 첫 걸음에서 1초 넘게 멈춘다
    if (!programsReady(sm.renderer)) {
      const until = performance.now() + 6000;
      while (!programsReady(sm.renderer) && performance.now() < until) {
        await nextFrame();
        if (token !== this.token) return;
      }
      for (let i = 0; i < 3; i++) {
        await nextFrame();
        if (token !== this.token) return;
      }
      mark('전용 장면');
    }
    // 숨어 있는 것(체험에서 나타나는 부품)의 셰이더는 막을 걷은 뒤 조금씩 엮어 둔다
    window.setTimeout(() => {
      if (!alive() || this.exp) return;
      mark('숨은 것 엮기 시작');
      precompile(sm.renderer, sm.scene, sm.camera, [kit.root], { ...opts, alive: () => alive() && !this.exp, visibleOnly: false, slice: 4 }).then(
        () => mark('숨은 것 엮기 끝'),
        () => undefined
      );
    }, 600);
    const color = id === 'lobby' ? this.lobbyColor : hall.color;
    ui.setHallName(hall.name, color);
    this.refreshBook();
    if (keep) {
      ui.busy(false);
      return;
    }
    ui.fade(false);
    ui.showTitle(hall.name, this.def.title, color);
    startHum(id === 'lobby' ? 55 : 49);
  }

  exit(): void {
    this.token++;
    this.unbindNav();
    this.tour?.detach();
    if (this.player) this.player.auto = null;
    if (this.exp) this.closeExp(true);
    const sm = this.ctx?.sceneMgr;
    // 아래에서 무엇이 잘못되어도 다음 화면이 그려지게 먼저 푼다
    if (sm) sm.renderPaused = false;
    if (sm) holdPrograms(sm.renderer);
    try {
      this.kit?.dispose();
      this.hall?.dispose();
    } catch (e) {
      console.warn(e);
    }
    this.kit = null;
    this.hall = null;
    this.loading = false;
    if (sm) {
      // 곧바로 다른 관(박물관)으로 들어가면 enter 가 지운다
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(() => releasePrograms(sm.renderer), 1000);
      if (this.player) sm.remove(this.player.object);
      sm.camera.clearViewOffset();
    }
    this.ui?.dispose();
    this.ui = null;
    this.input?.dispose();
    this.input = null;
    this.env?.off();
    this.env = null;
    stopHum();
    this.near = null;
    if (window.__museum && window.__museum === this.hook) delete window.__museum;
    if (window.__musk && window.__musk === this.hook) delete window.__musk;
    this.hook = null;
    this.ctx = null;
  }

  // ── 이동 ──

  private goTo(to: Target): void {
    if (this.leaving || !this.ctx) return;
    this.leaving = true;
    sfx('whoosh');
    this.ui?.fade(true);
    const ctx = this.ctx;
    const from = this.hallId;
    window.setTimeout(() => {
      this.lastFrom = from;
      if (to === 'home') ctx.goHome();
      else {
        const head = this.def.route ?? this.def.id;
        const path = to === 'lobby' ? head : `${head}/${to}`;
        if (ctx.navigate) ctx.navigate(path);
        else location.hash = `#/${path}`;
      }
    }, 380);
  }

  private interact(): void {
    if (!this.ui || this.ui.modalOpen || this.exp || this.leaving || this.loading || this.tour?.owning) return;
    this.near?.action();
  }

  // ── 체험 ──

  private openStation(h: StationHandle): void {
    if (this.exp || !this.ui || !this.kit) return;
    const spec = h.spec;
    if (!spec.extra) {
      const r = this.progress.markSeen(this.hallId, spec.id);
      h.seen = true;
      if (r.badge && this.hallId !== 'lobby') {
        window.setTimeout(() => {
          this.ui?.badge(this.kit?.name ?? '', this.kit?.color ?? 0xffffff);
          sfx('badge');
        }, 600);
      }
      this.refreshBook();
    } else h.seen = true;
    if (spec.quiz && spec.quiz.length) {
      sfx('open');
      const hallId = this.hallId;
      this.ui.openQuiz(
        spec.title,
        this.kit.color,
        spec.quiz,
        (c) => {
          this.progress.recordQuiz(hallId, c);
          this.refreshBook();
        },
        (ok) => sfx(ok ? 'ok' : 'wrong')
      );
      return;
    }
    this.startExperience(h, spec.experience ?? infoExperience(h));
  }

  private autoView(h: StationHandle): CameraView {
    const box = new THREE.Box3().setFromObject(h.spec.object);
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const rr = Math.max(size.x, size.y * 0.8, size.z) / 2;
    const p = this.player!.pos;
    let dx = p.x - c.x;
    let dz = p.z - c.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const dist = Math.max(2.1, rr * 2.7 + 0.6);
    return { pos: [c.x + dx * dist * 0.94, c.y + dist * 0.36, c.z + dz * dist * 0.94], target: [c.x, c.y - size.y * 0.05, c.z] };
  }

  private startExperience(h: StationHandle, exp: Experience): void {
    if (this.exp || !this.ui || !this.kit || !this.rig || !this.player) return;
    const ui = this.ui;
    const kit = this.kit;
    const rig = this.rig;
    const player = this.player;
    sfx('open');
    player.place(player.pos.x, player.pos.z, player.yaw); // 걷던 속도를 지워 돌아왔을 때 미끄러지지 않게
    player.frozen = true;
    ui.setWalking(false);
    ui.setBubble(null);
    this.near = null;
    const panel = new ExpPanel(ui.el, kit.color, () => this.closeExp());
    panel.title(h.spec.title, kit.name);
    const v = h.spec.view ?? this.autoView(h);
    rig.flyTo({ pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target) });
    player.object.visible = false;
    const state: ExpState = { exp, panel, h, isolated: null, x: null as unknown as ExperienceCtx };
    const x: ExperienceCtx = {
      kit,
      station: h.spec,
      panel,
      layer: ui.layer,
      focus: (view, dur) => rig.flyTo({ pos: new THREE.Vector3(...view.pos), target: new THREE.Vector3(...view.target) }, dur),
      setOrbitLimits: (a, b) => {
        rig.minDist = a;
        rig.maxDist = b;
        rig.dist = THREE.MathUtils.clamp(rig.dist, a, b);
      },
      isolate: (g) => {
        if (!g.parent) kit.root.add(g);
        state.isolated = kit.root.children.map((o) => ({ obj: o, vis: o.visible }));
        for (const o of kit.root.children) o.visible = o === g;
        // 바깥 장면(우주·바다·도로)은 밝은 전시장 배경·안개·노출을 쓰지 않는다
        this.env?.isolateLook();
      },
      close: () => this.closeExp()
    };
    state.x = x;
    this.exp = state;
    exp.enter(x);
  }

  private closeExp(silent = false): void {
    const st = this.exp;
    if (!st) return;
    this.exp = null;
    // 방의 보임 값을 먼저 되돌리고 체험의 exit 를 부른다 — 거꾸로 하면 exit 가 끈 것(빈 점 조명·전용 장면)이 다시 켜진 채 남는다
    if (st.isolated) for (const { obj, vis } of st.isolated) obj.visible = vis;
    try {
      st.exp.exit();
    } catch (e) {
      console.warn(e);
    }
    st.panel.remove();
    if (this.ui) this.ui.layer.innerHTML = '';
    // 배경·안개는 체험이 자기 값을 되돌린 다음에
    if (st.isolated) this.env?.restoreLook();
    if (this.player) {
      this.player.object.visible = true;
      this.player.frozen = false;
      if (!silent) this.rig?.flyBack(this.player);
    }
    this.ui?.setWalking(true);
    if (!silent) sfx('close');
  }

  // ── 수첩·소리 ──

  private refreshBook(): void {
    if (!this.ui) return;
    const st = this.progress.hallStats(this.hallId);
    this.ui.setBookCount(st.total ? `${st.seen}/${st.total}` : '');
  }

  private openNotebook(): void {
    if (!this.ui || this.exp) return;
    sfx('open');
    const p = this.progress.load();
    const list: NotebookHall[] = [{ id: 'lobby', name: '로비', color: this.lobbyColor }, ...this.halls].map((h) => {
      const ids = p.stations[h.id] ?? [];
      const titles = p.titles[h.id] ?? [];
      const seen = p.seen[h.id] ?? [];
      return {
        id: h.id,
        name: h.name,
        color: h.color,
        stations: ids.map((sid, i) => ({ id: sid, title: titles[i] ?? sid, seen: seen.includes(sid) })),
        badge: p.badges.includes(h.id),
        quiz: p.quiz[h.id] ?? 0,
        quizTotal: p.quizTotal[h.id] ?? 0,
        here: h.id === this.hallId,
        ready: !!p.stations[h.id]
      };
    });
    this.ui.openNotebook(list, this.progress.museumStats(), {
      onLobby: this.hallId === 'lobby' ? undefined : () => this.goTo('lobby'),
      onHome: () => this.goTo('home'),
      onHelp: () => this.ui?.showHint()
    });
  }

  private toggleSound(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.settings.sound = !ctx.settings.sound;
    saveSettings(ctx.settings);
    setMuskSoundOn(ctx.settings.sound);
    this.ui?.setSound(ctx.settings.sound);
    if (ctx.settings.sound) {
      sfx('blip');
      startHum(this.hallId === 'lobby' ? 55 : 49);
    } else stopHum();
  }

  /**
   * 밝은 전시장 ↔ 어두운 전시장: 저장하고, 장면 환경을 바꾸고, 지금 관을 그 자리에서 다시 짓는다
   * (관 코드는 지을 때 kit.bright 만 보면 되고, 앞 모드의 재질·조명이 남지 않는다).
   */
  private toggleTheme(): void {
    const ctx = this.ctx;
    if (!ctx || !this.kit || !this.hall || !this.player || this.leaving || this.loading) return;
    const bright = !isBright();
    setMuseumTheme(bright ? 'bright' : 'dark');
    this.ui?.setTheme(bright);
    sfx('blip');
    if (this.exp) this.closeExp();
    this.ui?.closeModal();
    const p = this.player;
    const keep = { x: p.pos.x, z: p.pos.z, yaw: p.yaw };
    this.token++;
    holdPrograms(ctx.sceneMgr.renderer);
    this.kit.dispose();
    this.hall.dispose();
    this.kit = null;
    this.hall = null;
    this.near = null;
    this.ui?.setBubble(null);
    this.env?.theme(bright);
    void this.load(this.hallId, keep);
  }

  // ── 매 프레임 ──

  update(dt: number, t: number): void {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 900) this.frameTimes.shift();
    const kit = this.kit;
    const ctx = this.ctx;
    if (this.loading || !kit || !this.hall || !ctx || !this.player || !this.rig || !this.input || !this.ui) return;
    const sm = ctx.sceneMgr;
    const ui = this.ui;
    recoverShaders(sm.renderer, sm.scene);
    this.input.enabled = !ui.modalOpen && !this.exp && !this.leaving && !this.tour?.owning;
    this.tour?.update(dt);
    if (!this.exp) this.player.update(dt, this.input, this.rig.yaw, kit.collider);
    this.rig.update(dt, this.input, this.player, kit.collider);
    kit.runUpdaters(dt, t);
    this.hall.update(dt, t);
    this.exp?.exp.update(dt, t);
    this.updateViewOffset(dt);

    // 가까운 전시대·문 → 말풍선
    if (this.tour?.owning) {
      this.near = null;
      ui.setBubble(null);
    } else if (!this.exp && !this.leaving) {
      const p = this.player.pos;
      let best: Interactable | null = null;
      let bd = Infinity;
      for (const it of kit.interactables) {
        if (it.enabled === false) continue;
        const d = Math.hypot(p.x - it.x, p.z - it.z);
        if (d < it.reach && d < bd) {
          bd = d;
          best = it;
        }
      }
      if (best !== this.near && best) sfx('blip', 0.4);
      this.near = best;
      if (best && !ui.modalOpen) {
        const v = this.tmpV.copy(best.anchor).project(sm.camera);
        if (v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2) {
          const w = window.innerWidth;
          const h = window.innerHeight;
          ui.setBubble({ x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, label: best.label, kind: best.kind });
        } else ui.setBubble({ x: window.innerWidth / 2, y: window.innerHeight * 0.62, label: best.label, kind: best.kind });
      } else ui.setBubble(null);
    }

    // 반사 바닥(본 렌더 직전)
    for (const f of kit.floors) f.render(sm.renderer, sm.scene, sm.camera);

    this.mapTimer -= dt;
    if (this.mapTimer <= 0) {
      this.mapTimer = 0.1;
      ui.drawMap({ outlines: kit.outlines, marks: kit.minimapMarks, player: { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw }, camYaw: this.rig.yaw });
    }
  }

  /** 체험 조작 칸이 화면 오른쪽(폰은 아래)을 가리므로 3D 그림 중심을 비켜 준다 */
  private updateViewOffset(dt: number): void {
    const cam = this.ctx!.sceneMgr.camera;
    const w = window.innerWidth;
    const h = window.innerHeight;
    let tx = 0;
    let ty = 0;
    if (this.exp) {
      if (w > 760) tx = Math.min(210, w * 0.16);
      else ty = h * 0.2;
    }
    const k = Math.min(1, dt * 6);
    this.offset.x += (tx - this.offset.x) * k;
    this.offset.y += (ty - this.offset.y) * k;
    if (Math.abs(this.offset.x) < 0.5 && Math.abs(this.offset.y) < 0.5 && !this.exp) {
      if (cam.view?.enabled) cam.clearViewOffset();
      return;
    }
    cam.setViewOffset(w, h, this.offset.x, this.offset.y, w, h);
  }

  // ── 검증용 훅 ──

  private hook: MuskHook | null = null;

  private installHook(): void {
    const self = this;
    const findI = (id: string): Interactable | undefined => self.kit?.interactables.find((i) => i.id === id || i.id === `station:${id}` || i.id === `door:${id}` || i.id === `talk:${id}`);
    const hook: MuskHook = {
      state() {
        const k = self.kit;
        return {
          hall: self.hallId,
          ready: !!k && !self.leaving,
          player: self.player ? { x: +self.player.pos.x.toFixed(3), z: +self.player.pos.z.toFixed(3), yaw: +self.player.yaw.toFixed(3) } : null,
          near: self.near?.id ?? null,
          exp: self.exp?.h.spec.id ?? null,
          modal: self.ui?.modalOpen ?? false,
          interactables: k?.interactables.map((i) => ({ id: i.id, x: +i.x.toFixed(2), z: +i.z.toFixed(2) })) ?? [],
          doors: k?.rooms.flatMap((r) => r.doors).map((d) => ({ to: d.spec.to, x: +d.front.x.toFixed(2), z: +d.front.z.toFixed(2), yaw: +d.front.yaw.toFixed(3), open: +d.open.toFixed(2) })) ?? [],
          stations: k?.stations.map((s) => ({ id: s.spec.id, seen: s.seen, extra: !!s.spec.extra })) ?? [],
          museum: self.def.id,
          progress: self.progress.museumStats(),
          quality: self.ctx?.sceneMgr.getQuality(),
          calls: self.ctx?.sceneMgr.renderer.info.render.calls ?? 0,
          cam: self.ctx ? self.ctx.sceneMgr.camera.position.toArray().map((v) => +v.toFixed(2)) : null,
          fov: self.ctx?.sceneMgr.camera.fov
        };
      },
      goto(id) {
        const it = findI(id);
        const p = self.player;
        if (!it || !p || !self.rig) return false;
        // 전시대·로봇은 가운데에서 reach 안쪽, 방 가운데 쪽에 선다. 문은 문 앞 자리
        let x = it.x;
        let z = it.z;
        if (it.kind !== 'door') {
          const sp = self.kit!.spawnPoint;
          let dx = sp.x - it.x;
          let dz = sp.z - it.z;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l;
          dz /= l;
          const r = Math.max(0.8, it.reach - 0.7);
          x = it.x + dx * r;
          z = it.z + dz * r;
        }
        p.place(x, z, Math.atan2(it.x - x, it.z - z) || (it.kind === 'door' ? Math.atan2(-(it.x - x), -(it.z - z)) : 0));
        if (it.kind === 'door') {
          const door = self.kit!.rooms.flatMap((r) => r.doors).find((d) => `door:${d.spec.to}` === it.id);
          if (door) p.place(door.front.x, door.front.z, door.front.yaw + Math.PI);
        }
        self.kit!.collider.resolve(p.pos, 0.32);
        self.rig.snapBehind(p);
        return true;
      },
      open(id) {
        const h = self.kit?.stations.find((s) => s.spec.id === id);
        if (h) {
          self.openStation(h);
          return true;
        }
        const it = findI(id);
        if (it) {
          it.action();
          return true;
        }
        return false;
      },
      close() {
        self.ui?.closeModal();
        self.closeExp();
      },
      interact() {
        self.interact();
      },
      view(pos, target) {
        self.rig?.fix({ pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) });
      },
      release() {
        if (self.rig && self.player) self.rig.snapBehind(self.player);
      },
      look(yaw, pitch, dist) {
        if (!self.rig) return;
        self.rig.yaw = yaw;
        if (pitch !== undefined) self.rig.pitch = pitch;
        if (dist !== undefined) self.rig.dist = dist;
      },
      frames(reset = false) {
        const a = [...self.frameTimes];
        if (reset) self.frameTimes = [];
        if (!a.length) return { n: 0, avg: 0, p95: 0, worst: 0, fps: 0 };
        const s = [...a].sort((x, y) => x - y);
        const avg = a.reduce((x, y) => x + y, 0) / a.length;
        return { n: a.length, avg: +(avg * 1000).toFixed(2), p95: +(s[Math.floor(s.length * 0.95)]! * 1000).toFixed(2), worst: +(s[s.length - 1]! * 1000).toFixed(2), fps: +(1 / avg).toFixed(1) };
      },
      place(x, z, yaw) {
        if (!self.player || !self.rig || !self.kit) return;
        self.player.place(x, z, yaw);
        self.kit.collider.resolve(self.player.pos, 0.32);
        self.rig.snapBehind(self.player);
      },
      hud(visible) {
        self.ui?.el.classList.toggle('is-hidden', !visible);
        const nav = document.querySelector<HTMLElement>('#mode-nav');
        if (nav) nav.style.visibility = visible ? '' : 'hidden';
      },
      debug(k: string, v: number) {
        const sm = self.ctx?.sceneMgr;
        if (!sm) return;
        if (k === 'reflect') for (const f of self.kit?.floors ?? []) f.strength = v;
        if (k === 'ao') sm.setAOEnabled(!!v);
        if (k === 'quality') sm.setQuality(v ? 'high' : 'low');
        if (k === 'hide') {
          const kids = self.kit?.root.children ?? [];
          kids.forEach((o, i) => (o.visible = v < 0 ? true : i < v));
        }
        if (k === 'player') self.player!.object.visible = !!v;
      },
      info() {
        const sm = self.ctx?.sceneMgr;
        if (!sm) return null;
        // 본 장면 한 번을 따로 그려 그리기 호출 수를 센다(반사 바닥 렌더는 빼고)
        const r = sm.renderer.info;
        r.reset();
        // 본 그리기와 같은 꼴(후처리 그림판)로 — 화면에 바로 그리면 셰이더를 모두 한 벌 더 엮는다
        const rt = sm.offscreen ? new THREE.WebGLRenderTarget(sm.renderer.domElement.width, sm.renderer.domElement.height, { type: THREE.HalfFloatType, samples: 4 }) : null;
        const prevRt = sm.renderer.getRenderTarget();
        sm.renderer.setRenderTarget(rt);
        sm.renderer.render(sm.scene, sm.camera);
        sm.renderer.setRenderTarget(prevRt);
        rt?.dispose();
        const groups: Record<string, number> = {};
        self.kit?.root.children.forEach((c) => {
          let n = 0;
          c.traverseVisible((o) => {
            if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) n++;
          });
          const key = c.name || c.type;
          groups[key] = (groups[key] ?? 0) + n;
        });
        const rd = sm.renderer;
        const fog = sm.scene.fog as THREE.Fog | null;
        return {
          groups,
          calls: r.render.calls,
          triangles: r.render.triangles,
          geometries: r.memory.geometries,
          textures: r.memory.textures,
          programs: r.programs?.length ?? 0,
          // 관을 오갈 때 남으면 안 되는 렌더러·장면 상태
          clipping: rd.localClippingEnabled,
          shadow: rd.shadowMap.enabled,
          exposure: +rd.toneMappingExposure.toFixed(3),
          fog: fog ? [+fog.near.toFixed(1), +fog.far.toFixed(1)] : null,
          fov: +sm.camera.fov.toFixed(2),
          sceneKids: sm.scene.children.length,
          domLayer: self.ui?.layer.childElementCount ?? 0
        };
      }
    };
    this.hook = hook;
    window.__museum = hook;
    window.__musk = hook;
  }
}

/** 체험이 없는 전시대: 설명 카드 */
function infoExperience(h: StationHandle): Experience {
  return {
    enter(x) {
      if (h.spec.desc?.length) x.panel.text(h.spec.desc);
    },
    update() {},
    exit() {}
  };
}
