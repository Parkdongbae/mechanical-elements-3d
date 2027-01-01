// src → dist/오토마타 공방.html(배포용 한 파일), dist/core.mjs(점검용)
import './root.mjs';import {buildSync} from 'esbuild';import fs from 'fs';
buildSync({entryPoints:['src/core.js'],bundle:true,format:'esm',outfile:'dist/core.mjs',logLevel:'error'});
const r=buildSync({entryPoints:['src/ui.js'],bundle:true,format:'iife',minify:true,write:false,charset:'utf8',legalComments:'eof',logLevel:'error'});
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
fs.writeFileSync('dist/오토마타 공방.html',fs.readFileSync('src/page.html','utf8').replace('/*APP*/',()=>js));
console.log('dist/오토마타 공방.html',Math.round(js.length/1024)+'KB');
