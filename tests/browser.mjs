import fs from 'node:fs';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

if (typeof WebSocket !== 'function') throw Error('Use Node.js 22 or newer.');
const APP=fileURLToPath(new URL('../ai-lab.html',import.meta.url));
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
async function nav(url){await call('Page.navigate',{url});for(let i=0;i<100;i++){await sleep(50);if(await js(`document.readyState==='complete'&&!!document.querySelector('.concept')`))return}throw Error('Navigation timed out')}
async function shot(name,width=1280,height=1000){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});if(name.endsWith('-visual'))await js(`document.querySelector('.visual').scrollIntoView({block:'start'})`);await sleep(60);let r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(OUT+'/'+name+'.png',Buffer.from(r.data,'base64'))}
async function upload(path){await js(`document.querySelector('#import-file').value=''`);const doc=await call('DOM.getDocument');const el=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#import-file'});await call('DOM.setFileInputFiles',{nodeId:el.nodeId,files:[path]});await sleep(100)}
try{
 let targets;for(let i=0;i<100;i++){if(chromeError)throw chromeError;try{const port=fs.readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];targets=await(await fetch('http://127.0.0.1:'+port+'/json')).json();break}catch{await sleep(80)}}
 if(!targets)throw Error('Chrome did not start within 8 seconds. Check its installation and sandbox support; restricted containers may need CHROME_NO_SANDBOX=1.');
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else events.push(m)};
 await call('Page.enable');await call('Runtime.enable');await call('DOM.enable');await call('Network.enable');await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:OUT});
 await nav(BASE);
 check('App renders at the GitHub Pages project subpath',await js(`location.pathname==='/fieldwork/'&&document.querySelector('#main-title').textContent==='Build AI you can defend.'`));
 check('Test server rejects accidental root-relative app paths',(await fetch(new URL('/index.html',BASE))).status===404);
 check('Initial app renders 21 sessions',await js(`LESSONS.length===21&&document.querySelectorAll('.daylink').length===21`));
 check('All sessions have six Bloom categories',await js(`LESSONS.every(l=>l.questions.length===6&&l.questions.map(q=>q.level).join(',')==='Remember,Understand,Apply,Analyze,Evaluate,Create')`));
 check('Distinct current app storage key',await js(`KEY==='fieldwork-sde-ai-v1'`));
 await js(`localStorage.setItem('ai-learning-tracker-test-sentinel','preserved')`);
 await shot('desktop-initial');
 // Every lesson and every pane render without exceptions; inputs and images stay within viewport.
 let traversed=await js(`(()=>{let n=0;for(const l of LESSONS){openDay(l.id,false);for(const t of ['learn','practice','bloom','notes']){setTab(t);if(!document.querySelector('#panel').textContent.trim())throw Error('Empty panel');n++}}openDay(1,false);return n})()`);
 check('All 84 session views render',traversed===84,String(traversed));
 await click('#tab-practice');await click('[data-task="0"]');await click('[data-gate="build"]');await click('#completed');
 check('Completion updates independently of gate',await js(`dayState().completed&&dayState().gate.build&&!dayState().gate.explain&&document.querySelector('#core-count').textContent==='1 / 18'`));
 await click('#tab-bloom');const malicious='</textarea><img src=x onerror="window.PWNED=1"> & evidence';await input('#response-0',malicious);await click('#tab-notes');await input('#notes','Prediction: schema validity is not truth.\nEvidence: 8/10. '+malicious);await input('#minutes','90');
 await js(`document.querySelector('#pace').value='10';document.querySelector('#pace').dispatchEvent(new Event('change'))`);
 await nav(BASE);await click('#tab-bloom');
 check('Answers and progress persist after reload',await js(`document.querySelector('#response-0').value===${JSON.stringify(malicious)}&&dayState().completed&&dayState().tasks[0]&&state.settings.hoursPerWeek===10&&dayState().minutes===90`));
 check('User text is safely rendered',await js(`!window.PWNED&&!document.querySelector('#panel img')`));
 await click('#tab-notes');check('Notes persist after reload',(await js(`document.querySelector('#notes').value`)).includes('Evidence: 8/10.'));
 // Keyboard tab pattern.
 await js(`document.querySelector('#tab-learn').focus();document.querySelector('#tab-learn').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`);
 check('Keyboard arrows activate and focus next tab',await js(`activeTab==='practice'&&document.activeElement.id==='tab-practice'&&document.querySelector('#tab-practice').tabIndex===0`));
 // Export and inspect true downloaded files.
 await click('#backup');await click('#download');for(let i=0;i<60;i++){if(fs.existsSync(OUT+'/fieldwork-sde-progress.json')&&fs.existsSync(OUT+'/fieldwork-ai-sde.html'))break;await sleep(80)}
 const backup=JSON.parse(fs.readFileSync(OUT+'/fieldwork-sde-progress.json','utf8'));
 check('JSON backup downloads current progress',backup.days['1'].notes.includes('Evidence: 8/10.')&&backup.days['1'].responses[0]===malicious);
 const standalone=fs.readFileSync(OUT+'/fieldwork-ai-sde.html','utf8');check('Standalone app download excludes personal progress',standalone.includes('Build AI you can defend.')&&!standalone.includes('Evidence: 8/10.')&&!standalone.includes(malicious));
 // Import validation, cancellation, confirmation, and HTML-text safety.
 const imported=structuredClone(backup);imported.days['1'].notes='Restored only after confirmation '+malicious;imported.selectedDay=2;fs.writeFileSync(OUT+'/valid.json',JSON.stringify(imported));
 await upload(OUT+'/valid.json');check('Valid import shows confirmation, not immediate replacement',await js(`document.querySelector('#restore-dialog').open&&state.selectedDay===1`));await click('#cancel-restore');check('Cancel leaves current progress intact',await js(`state.selectedDay===1&&dayState().notes.startsWith('Prediction:')`));await upload(OUT+'/valid.json');await click('#confirm-restore');check('Confirmed restore updates state and selected lesson',await js(`state.selectedDay===2&&state.days['1'].notes.startsWith('Restored only')`));
 fs.writeFileSync(OUT+'/bad.json',JSON.stringify({format:'earlier-tracker',version:1}));await upload(OUT+'/bad.json');check('Wrong-app import rejected without mutation',await js(`state.selectedDay===2&&document.querySelector('#toast').textContent.startsWith('Import rejected:')&&!document.querySelector('#restore-dialog').open`));
 const bad=structuredClone(imported);bad.days['1'].completed='true';fs.writeFileSync(OUT+'/bad-values.json',JSON.stringify(bad));await upload(OUT+'/bad-values.json');check('Malformed field types rejected',await js(`document.querySelector('#toast').textContent.includes('Invalid completion')`));
 fs.writeFileSync(OUT+'/bad-proto.json',JSON.stringify(imported).replace('"days":{','"days":{"__proto__":{},'));await upload(OUT+'/bad-proto.json');check('Prototype-like session keys rejected',await js(`document.querySelector('#toast').textContent.startsWith('Import rejected:')&&state.selectedDay===2&&!({}).polluted`));
 check('Earlier-tracker sentinel untouched',await js(`localStorage.getItem('ai-learning-tracker-test-sentinel')==='preserved'`));
 // Mobile checks, including meaningful visuals and controls.
 await js(`openDay(5,false);document.querySelector('#toast').style.display='none';document.querySelector('#lesson-title').scrollIntoView()`);await shot('mobile-learn',375,950);check('Mobile learn view does not overflow',await js(`document.documentElement.scrollWidth<=375`));await click('#tab-bloom');await shot('mobile-bloom',375,950);check('Mobile questions do not overflow',await js(`document.documentElement.scrollWidth<=375`));await js(`openDay(16,false)`);await shot('mobile-economics',375,950);check('Mobile economics diagram fits',await js(`document.documentElement.scrollWidth<=375`));await js(`document.querySelector('.visual').scrollIntoView()`);await shot('mobile-economics-visual',375,950);await js(`openDay(6,false);document.querySelector('.visual').scrollIntoView()`);await shot('mobile-retrieval-visual',375,950);await js(`openDay(13,false);document.querySelector('.visual').scrollIntoView()`);await shot('desktop-training-visual',1280,1000);
 // Offline standalone file, with dark OS preference but deliberately light own brand.
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await nav(pathToFileURL(join(OUT,'fieldwork-ai-sde.html')).href);await shot('offline-file-dark-os',1280,1000);check('Downloaded HTML works offline',await js(`LESSONS.length===21&&document.querySelector('#lesson-title').textContent.length>0&&getComputedStyle(document.body).backgroundColor==='rgb(247, 249, 252)'`));
 await click('#tab-notes');await input('#notes','Offline local note');await nav(pathToFileURL(join(OUT,'fieldwork-ai-sde.html')).href);check('File-origin persistence works in this browser',await js(`dayState().notes==='Offline local note'`));
 // Simulate blocked storage in a live browser using initial-script override.
 await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});const block=await call('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})`});await nav(BASE);check('Blocked storage warns but lessons render',await js(`!storageOK&&document.querySelector('#storage-status').classList.contains('warning')&&LESSONS.length===21`));await click('#tab-notes');await input('#notes','In-memory survival');check('Blocked storage retains in-memory edits',await js(`dayState().notes==='In-memory survival'&&document.querySelector('#storage-message').textContent.includes('memory only')`));await click('#backup');await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:block.identifier});
 // Recovery and concurrency must not destroy existing data or focused edits.
 await nav(BASE);await js(`localStorage.setItem(KEY,'{broken but potentially recoverable');`);await nav(BASE);await click('#next');check('Invalid stored progress protected from routine navigation',await js(`storageLocked&&localStorage.getItem(KEY)==='{broken but potentially recoverable'&&!document.querySelector('#recover-data').hidden`));await click('#recover-data');await sleep(100);check('Rejected raw data can be downloaded',fs.readFileSync(OUT+'/fieldwork-rejected-storage.txt','utf8')==='{broken but potentially recoverable');
 await upload(OUT+'/valid.json');await click('#confirm-restore');await click('#tab-notes');await input('#notes','Local conflict edit');await js(`document.querySelector('#notes').focus();window.dispatchEvent(new StorageEvent('storage',{key:KEY,newValue:'{}'}))`);check('Cross-tab conflict preserves focus and unsaved edits',await js(`document.activeElement.id==='notes'&&dayState().notes==='Local conflict edit'&&storageLocked`));
 // Worst-case legal escaped text: exported bytes must fit the import ceiling.
 const maxBytes=await js(`(()=>{let m=blank();for(let id=1;id<=21;id++)m.days[id]={tasks:[false,false,false],gate:{build:false,explain:false,debug:false},responses:Array(6).fill('\\u0000'.repeat(20000)),notes:'\\u0000'.repeat(40000),completed:false,minutes:0,lastDate:''};validate(m);download('max-capacity.json',JSON.stringify(m,null,2),'application/json');return new Blob([JSON.stringify(m,null,2)]).size})()`);await sleep(300);check('Worst-case legal backup fits import limit',maxBytes<25000000&&maxBytes>20000000,String(maxBytes)+' bytes');await upload(OUT+'/max-capacity.json');check('Maximum-capacity backup validates in real restore UI',await js(`document.querySelector('#restore-dialog').open&&document.querySelector('#restore-summary').textContent.includes('21 session records')`));await click('#cancel-restore');
 const errors=events.filter(e=>e.method==='Runtime.exceptionThrown');check('No uncaught browser JavaScript errors',errors.length===0,JSON.stringify(errors));
 console.log('ALL '+results.length+' CHECKS PASSED');
} catch(e){console.error(e);process.exitCode=1}finally{fs.rmSync(join(OUT,'max-capacity.json'),{force:true});fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors:events.filter(e=>e.method==='Runtime.exceptionThrown')},null,2));try{ws?.close()}catch{}server.close();chrome.kill('SIGTERM')}
