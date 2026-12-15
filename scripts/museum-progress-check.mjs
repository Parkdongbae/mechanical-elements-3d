// 박물관 진행 저장 회귀 검사: 예전 musk-progress-v1 값을 넣고 머스크·정주영 박물관을 오가며 진행이 유지·분리되는지 본다.
//  node scripts/museum-progress-check.mjs   (개발 서버 http://localhost:5274)
import { chromium } from 'playwright';
const BASE = 'http://localhost:5274/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` }));
// 예전 진행 값(관 2개 본 것, 배지 1개)
const OLD = { v: 1, seen: { tesla: ['model3', 'battery'], lobby: ['timeline'], optimus: ['a', 'b'] }, stations: { tesla: ['model3', 'battery', 'motor'], optimus: ['a', 'b'], lobby: ['timeline'] }, titles: { tesla: ['모델 3', '배터리', '모터'], optimus: ['A', 'B'], lobby: ['연표'] }, quizTotal: { tesla: 3 }, quiz: { tesla: 2 }, badges: ['optimus'] };
await page.goto(BASE);
await page.evaluate((o) => { localStorage.setItem('musk-progress-v1', JSON.stringify(o)); localStorage.removeItem('chung-progress-v1'); }, OLD);
await page.goto(BASE + '#/');
await page.reload();
await page.waitForSelector('.home-musk');
const homeMeta = await page.evaluate(() => [document.querySelector('.home-musk .home-mm-meta')?.textContent?.replace(/\s+/g, ' ').trim(), document.querySelector('.home-chung .home-mm-meta')?.textContent?.replace(/\s+/g, ' ').trim()]);
console.log('home musk/chung meta:', JSON.stringify(homeMeta));
await page.click('.home-musk');
await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'lobby', null, { timeout: 60000 });
await page.waitForTimeout(800);
let s = await page.evaluate(() => ({ same: window.__musk === window.__museum, museum: window.__musk.state().museum, progress: window.__musk.state().progress, timelineSeen: window.__musk.state().stations.find((x) => x.id === 'timeline')?.seen }));
console.log('musk lobby:', JSON.stringify(s));
await page.click('.mk-chip-book');
await page.waitForTimeout(500);
console.log('notebook sum:', await page.evaluate(() => document.querySelector('.mk-nb-sum')?.textContent?.replace(/\s+/g, ' ').trim()), '| head:', await page.evaluate(() => document.querySelector('.mk-nb .mk-modal-head small')?.textContent));
await page.click('.mk-modal .mk-x');
// 테슬라 관 들어가 전시대 하나 열기 → 저장
await page.evaluate(() => window.__musk.goto('door:tesla'));
await page.waitForTimeout(300);
await page.keyboard.press('e');
await page.waitForFunction(() => window.__musk?.state().ready && window.__musk.state().hall === 'tesla', null, { timeout: 60000 });
await page.waitForTimeout(600);
const first = await page.evaluate(() => window.__musk.state().stations.filter((x) => !x.extra).map((x) => x.id));
await page.evaluate((id) => window.__musk.open(id), first[2]);
await page.waitForTimeout(1200);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
const raw = await page.evaluate(() => JSON.parse(localStorage.getItem('musk-progress-v1')));
console.log('musk store after open:', 'tesla seen', JSON.stringify(raw.seen.tesla), 'optimus seen kept', JSON.stringify(raw.seen.optimus), 'badges', JSON.stringify(raw.badges), 'quiz', JSON.stringify(raw.quiz), 'chung key', await page.evaluate(() => localStorage.getItem('chung-progress-v1')));
// 정주영 박물관 → 연표 열기 → 저장 키 따로
await page.evaluate(() => (location.hash = '#/chung'));
await page.waitForFunction(() => window.__museum?.state().ready && window.__museum.state().museum === 'chung' && window.__museum.state().hall === 'lobby', null, { timeout: 60000 });
await page.waitForTimeout(600);
await page.evaluate(() => window.__museum.open('timeline'));
await page.waitForTimeout(900);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const c = await page.evaluate(() => ({ chung: JSON.parse(localStorage.getItem('chung-progress-v1')), muskLobby: JSON.parse(localStorage.getItem('musk-progress-v1')).seen.lobby, same: window.__musk === window.__museum, theme: localStorage.getItem('musk-theme-v1') }));
console.log('chung store:', JSON.stringify(c.chung.seen), 'stations', JSON.stringify(c.chung.stations), '| musk lobby seen unchanged', JSON.stringify(c.muskLobby), '| hooks same', c.same, '| theme', c.theme);
// 머스크로 돌아가 진행 그대로인지
await page.evaluate(() => (location.hash = '#/musk'));
await page.waitForFunction(() => window.__museum?.state().ready && window.__museum.state().museum === 'musk' && window.__museum.state().hall === 'lobby', null, { timeout: 60000 });
console.log('back to musk progress:', JSON.stringify(await page.evaluate(() => window.__musk.state().progress)));
await page.evaluate(() => (location.hash = '#/'));
await page.waitForTimeout(1200);
console.log('home after:', JSON.stringify(await page.evaluate(() => [document.querySelector('.home-musk .home-mm-meta')?.textContent?.replace(/\s+/g, ' ').trim(), document.querySelector('.home-chung .home-mm-meta')?.textContent?.replace(/\s+/g, ' ').trim()])));
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no console errors');
await browser.close();
