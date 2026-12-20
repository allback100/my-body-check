// src → index.html 한 개로 묶기 (node tools/build.mjs)
import fs from 'fs';import{build}from'esbuild';import{pathToFileURL}from'url';
export async function bundle(){
  const r=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',target:['chrome90','safari15'],minify:true,legalComments:'none',charset:'utf8'});
  const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');const css=fs.readFileSync('src/style.css','utf8');
  return fs.readFileSync('src/index.html','utf8').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>js);
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){const h=await bundle();fs.writeFileSync('index.html',h);console.log('index.html',(Buffer.byteLength(h)/1e6).toFixed(2)+'MB')}
