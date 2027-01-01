// npm run shot -- "설계도.json" : 공방 화면을 크롬으로 열어 shots/ 에 저장. 크롬 위치가 다르면 환경변수 CHROME
import path from 'path';const files=process.argv.slice(2).map(f=>path.resolve(process.env.INIT_CWD||process.cwd(),f));
const {ROOT}=await import('./root.mjs');const {pathToFileURL}=await import('url');const fs=(await import('fs')).default;const P=(await import('puppeteer-core')).default;
const exe=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome'].find(x=>x&&fs.existsSync(x));if(!exe)throw Error('크롬을 찾지 못했어요. CHROME 환경변수에 경로를 넣으세요.');
const b=await P.launch({executablePath:exe,headless:'new',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});const p=await b.newPage();await p.setViewport({width:1400,height:860});p.on('pageerror',e=>console.log('페이지 오류',e.message));
await p.goto(pathToFileURL(path.join(ROOT,'dist','오토마타 공방.html')).href);await new Promise(r=>setTimeout(r,2500));fs.mkdirSync('shots',{recursive:true});
for(const f of files){await p.evaluate(t=>{document.querySelector('#txt').value=t;document.querySelector('#go').click()},fs.readFileSync(f,'utf8'));await new Promise(r=>setTimeout(r,2500));console.log((await p.evaluate(()=>document.querySelector('#chk').innerText)).split('\n')[0]);const o=`shots/${path.basename(f,'.json')}.png`;await p.screenshot({path:o});console.log(o)}
await b.close();
