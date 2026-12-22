// src → index.html 한 개로 묶기 (node tools/build.mjs)
import fs from 'fs';import path from 'path';import{build,transform}from'esbuild';import{pathToFileURL}from'url';
// MediaPipe 의 불러오기 코드는 전역 변수로만 내놓아서, 묶을 수 있게 내보내기를 붙인다(custom_dbg: 엄격 모드에서 빠지는 기록용 함수)
const vision={name:'vision',setup(b){b.onLoad({filter:/vision_wasm_internal\.js$/},a=>({contents:'const custom_dbg=()=>{};\n'+fs.readFileSync(a.path,'utf8')+'\nexport default ModuleFactory;',loader:'js'}))}};
// 'worker:파일' 은 그 파일을 따로 묶어 글자로 넣는다(화면과 따로 도는 계산. 파일 하나로 동작하도록)
const worker={name:'worker',setup(b){b.onResolve({filter:/^worker:/},a=>({path:path.resolve(a.resolveDir,a.path.slice(7)),namespace:'worker'}));
  b.onLoad({filter:/.*/,namespace:'worker'},async a=>{const r=await build({entryPoints:[a.path],bundle:true,write:false,format:'iife',minify:true,legalComments:'none',charset:'utf8',target:['chrome90','safari15']});return{contents:'export default '+JSON.stringify(r.outputFiles[0].text),loader:'js'}})}};
export async function bundle(){
  const r=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',target:['chrome90','safari15'],minify:true,legalComments:'none',charset:'utf8',external:['fs','path'],plugins:[vision,worker],define:{__VERSION__:JSON.stringify(JSON.parse(fs.readFileSync('package.json','utf8')).version)}});
  const head=(await transform(fs.readFileSync('src/settings.js','utf8'),{minify:true,target:['chrome90','safari15'],charset:'utf8'})).code;
  const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');const css=fs.readFileSync('src/style.css','utf8');
  const html=fs.readFileSync('src/index.html','utf8').replace('/*CSS*/',()=>css).replace('/*HEAD*/',()=>head).replace('/*JS*/',()=>js);
  // 그림: 'img:이름.webp' 를 파일 안에 넣은 data 주소로 바꾼다(파일 하나로 동작하도록)
  return html.replace(/img:([a-z0-9-]+)\.(webp|png)/g,(m,n,e)=>`data:image/${e};base64,`+fs.readFileSync(`src/img/${n}.${e}`).toString('base64'));
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){const h=await bundle();fs.writeFileSync('index.html',h);fs.writeFileSync('version.json',JSON.stringify({version:JSON.parse(fs.readFileSync('package.json','utf8')).version})+'\n');console.log('index.html',(Buffer.byteLength(h)/1e6).toFixed(2)+'MB')}
