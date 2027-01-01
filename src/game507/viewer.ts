// 게임(별도 정적 사이트)이 <iframe> 으로 띄우는 「507 기계 운동」 임베드 뷰어.
//   /game507-viewer.html?n=<1~507>  [&speed=1]  [&theme=light|dark]
//   부모 창: iframe.contentWindow.postMessage({ type: 'g507-speed', speed }, origin) — 0 정지, 음수 역회전
// 장면·조명은 본 앱의 SceneManager, 모델을 올리는 순서는 mm507/Gallery 와 같다.
import { disposeObject } from '../models/factory';
import { setArrowsVisible, setTagsVisible } from '../mm507/kit/misc';
import { TagLeaders } from '../mm507/leaders';
import { hasModel, loadModel } from '../mm507/registry';
import type { MovementModel } from '../mm507/types';
import { DEFAULT_VIEW, SceneManager, type ThemeId } from '../scene/SceneSetup';
import { guessQuality } from '../state/settings';
import { bindQuality } from './quality';

const TOTAL = 507;
const MAX_SPEED = 3; // MovementModel.update 의 속도 범위

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const caption = document.querySelector<HTMLElement>('#caption')!;
const status = document.querySelector<HTMLElement>('#status')!;

const q = new URLSearchParams(location.search);
const theme: ThemeId = q.get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = theme;

const clampSpeed = (v: number): number => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
const speedArg = Number(q.get('speed') ?? 1);
let speed = Number.isFinite(speedArg) ? clampSpeed(speedArg) : 1;

// 모델을 불러오는 동안 온 메시지도 놓치지 않게 가장 먼저 건다
window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window.parent) return;
  const d = e.data as { type?: unknown; speed?: unknown } | null;
  if (d?.type !== 'g507-speed' || typeof d.speed !== 'number' || !Number.isFinite(d.speed)) return;
  speed = clampSpeed(d.speed);
});

function fail(message: string): void {
  caption.hidden = true;
  status.textContent = message;
  status.hidden = false;
}

async function showCaption(n: number): Promise<void> {
  caption.textContent = `507 기계 운동 #${n}`;
  caption.hidden = false;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}mm507/catalog.json`);
    if (!res.ok) return;
    const list = (await res.json()) as { n: number; title: string }[];
    const title = list.find((e) => e.n === n)?.title;
    if (title) caption.textContent = `507 기계 운동 #${n} · ${title}`;
  } catch {
    // 제목을 못 받아도 번호만으로 계속 보여 준다
  }
}

async function start(n: number): Promise<void> {
  const sceneMgr = new SceneManager(canvas, { theme, quality: guessQuality() });
  const unbindQuality = bindQuality(sceneMgr);
  if (import.meta.env.DEV) Object.assign(window, { __v507: sceneMgr });
  let model: MovementModel | null = null;
  let leaders: TagLeaders | null = null;
  let frame = 0;
  let last = 0;
  let onScreen = true;
  let disposed = false;

  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    sceneMgr.update(dt);
    if (model && speed !== 0) model.update(dt, speed);
    leaders?.update();
    sceneMgr.render();
  };

  /** 탭이나 iframe 이 보이지 않으면 그리기를 멈춘다 */
  const syncLoop = (): void => {
    const run = !disposed && model !== null && onScreen && document.visibilityState === 'visible';
    if (run && !frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
    syncLoop();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', syncLoop);

  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return; // 뒤로 가기 캐시에 남는 페이지는 그대로 둔다
    disposed = true;
    syncLoop();
    observer.disconnect();
    document.removeEventListener('visibilitychange', syncLoop);
    unbindQuality();
    leaders?.dispose();
    if (model) {
      sceneMgr.remove(model.group);
      disposeObject(model.group);
      model.dispose?.();
      model = null;
    }
    sceneMgr.dispose();
  });

  const m = await loadModel(n);
  if (disposed) return;
  sceneMgr.add(m.group);
  sceneMgr.setLabelsVisible(true); // 레이어 1: 이름표·회전 화살표
  setTagsVisible(m.group, true);
  setArrowsVisible(m.group, true);
  sceneMgr.flyTo(m.view ?? DEFAULT_VIEW, true);
  m.update(0, speed); // 정지 상태로 시작해도 첫 자세를 잡는다
  m.group.updateMatrixWorld(true);
  leaders = new TagLeaders(m.group);
  model = m;
  status.hidden = true;
  syncLoop();
}

const raw = q.get('n') ?? '';
const n = /^\d+$/.test(raw) ? Number(raw) : 0;
if (n < 1 || n > TOTAL) {
  fail(`기계 운동 번호를 확인해 주세요. 1부터 ${TOTAL}까지의 번호만 볼 수 있어요.`);
} else if (!hasModel(n)) {
  fail(`${n}번 기계 운동은 아직 3D 모형이 없어요.`);
} else {
  void showCaption(n);
  start(n).catch((e: unknown) => {
    console.error('[game507]', e);
    fail('3D 모형을 불러오지 못했어요. 새로고침해 다시 시도해 주세요.');
  });
}
