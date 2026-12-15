// 건설관 검증 보조: 헤드리스 크롬에서 「빼」 같은 글자가 Pretendard 동적 부분 글꼴로 그려지는지 본다(그림은 스크래치 폴더).
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage();
await p.goto('http://localhost:5274/#/', { waitUntil: 'networkidle', timeout: 120000 });
await p.evaluate(() => { const d = document.createElement('div'); d.id='t'; d.style.cssText='font:800 40px var(--font);position:fixed;top:0;left:0;background:#fff;color:#000;z-index:99999'; d.textContent='배 빼기 물을 빼 띄워요 뻐꾸기'; document.body.appendChild(d); });
await p.waitForTimeout(3000);
console.log(await p.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('800 40px "Pretendard Variable"', '빼'), [...document.fonts].filter(f=>f.status==='error').length, [...document.fonts].filter(f=>f.status==='loaded').length]; }));
await p.locator('#t').screenshot({ path: 'C:/Users/USER/AppData/Local/Temp/claude/s/410625508824/scratchpad/font.png' });
await b.close();
