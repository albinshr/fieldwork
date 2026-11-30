import fs from 'node:fs';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

if (typeof WebSocket !== 'function') throw Error('Use Node.js 22 or newer.');
const APP=fileURLToPath(new URL('../index.html',import.meta.url));
const TEMP=fs.mkdtempSync(join(tmpdir(),'fieldwork-test-'));
const OUT=join(TEMP,'results');fs.mkdirSync(OUT);
console.log('Test output: '+OUT);
const candidates=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const executable=candidates.find(p=>fs.existsSync(p));
if(!executable)throw Error('Chrome/Chromium not found. Set CHROME_BIN to its executable path. No browser is downloaded by this test.');
const profile=join(TEMP,'profile');
const extraArgs=process.env.CHROME_NO_SANDBOX==='1'?['--no-sandbox']:[];
const chrome=spawn(executable,['--headless',...extraArgs,'--disable-dev-shm-usage','--disable-gpu','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let chromeError;chrome.on('error',e=>chromeError=e);
// Serve only the real project subpath so root-relative asset mistakes cannot pass.
const server=http.createServer((req,res)=>{const path=new URL(req.url,'http://localhost').pathname;if(path==='/fieldwork'){res.writeHead(302,{Location:'/fieldwork/'});res.end();return}if(!['/fieldwork/','/fieldwork/index.html'].includes(path)){res.writeHead(404);res.end('Not found');return}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(APP))});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const BASE='http://127.0.0.1:'+server.address().port+'/fieldwork/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws,seq=0;const pending=new Map(),events=[];const results=[];
const check=(name,ok,detail='')=>{results.push({name,pass:!!ok,detail});console.log((ok?'PASS ':'FAIL ')+name+(detail?' '+detail:''));if(!ok)throw Error(name)};
async function call(method,params={}){const id=++seq;const promise=new Promise((resolve,reject)=>pending.set(id,{resolve,reject}));ws.send(JSON.stringify({id,method,params}));return promise}
async function js(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
async function click(selector){return js(`document.querySelector(${JSON.stringify(selector)}).click()`)}
async function input(selector,value){return js(`(()=>{let el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));return el.value})()`)}
async function nav(url){await call('Page.navigate',{url});for(let i=0;i<100;i++){await sleep(50);if(await js(`document.readyState==='complete'&&!!document.querySelector('#lesson-title')`))return}throw Error('Navigation timed out')}
async function shot(name,width=1280,height=1000){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await sleep(60);let r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(OUT+'/'+name+'.png',Buffer.from(r.data,'base64'))}
async function upload(path){await js(`document.querySelector('#import-file').value=''`);const doc=await call('DOM.getDocument');const el=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#import-file'});await call('DOM.setFileInputFiles',{nodeId:el.nodeId,files:[path]});await sleep(100)}
try{
 let targets;for(let i=0;i<100;i++){if(chromeError)throw chromeError;try{const port=fs.readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];targets=await(await fetch('http://127.0.0.1:'+port+'/json')).json();break}catch{await sleep(80)}}
 if(!targets)throw Error('Chrome did not start within 8 seconds. Check its installation and sandbox support; restricted containers may need CHROME_NO_SANDBOX=1.');
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else events.push(m)};
 await call('Page.enable');await call('Runtime.enable');await call('DOM.enable');await call('Network.enable');await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:OUT});
 await nav(BASE);
 const ids=await js(`DAYS.map(d=>d.id)`);
 for(const id of ids){
  await js(`openDay(${JSON.stringify(id)})`);
  const code=await js(`workedCode(DAYS.find(d=>d.id===state.selectedDay))`);
  await input('#starter-code',code);await click('#run-code');
  const start=Date.now();while(await js(`!!activeRun`)){if(Date.now()-start>65000)throw Error('Demo timeout '+id);await sleep(100)}
  check('Browser demonstration '+id,await js(`ds().lastRun.status==='finished'&&ds().lastRun.code===${JSON.stringify(code)}`),await js(`ds().lastRun.status==='finished'?'':ds().lastRun.output.slice(-500)`));
 }
 const errors=events.filter(e=>e.method==='Runtime.exceptionThrown');check('No uncaught demonstration page errors',errors.length===0);console.log('ALL '+results.length+' LESSON DEMO CHECKS PASSED');
} catch(e){console.error(e);process.exitCode=1}finally{fs.rmSync(join(OUT,'max-capacity.json'),{force:true});fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors:events.filter(e=>e.method==='Runtime.exceptionThrown')},null,2));try{ws?.close()}catch{}server.close();chrome.kill('SIGTERM')}
