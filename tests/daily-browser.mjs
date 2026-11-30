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
 check('Daily route renders at project subpath',await js(`DAYS.length>0&&document.querySelector('#lesson-title').textContent===DAYS[0].title`));
 check('Distinct daily storage namespace',await js(`KEY==='fieldwork-daily-python-ai-v1'`));
 check('Three clear steps and quiet default view',await js(`document.querySelectorAll('.step').length===3&&document.querySelector('#step-learn h2').textContent==='Step 1Learn'&&document.querySelector('#step-practice h2').textContent==='Step 2Practice'&&document.querySelector('#step-check h2').textContent==='Step 3Check'&&!document.querySelector('#trace-details').open&&!document.querySelector('#bloom-details').open&&!document.querySelector('#checkin-details').open&&!document.querySelector('#solution-details').open&&!document.querySelector('.practice-link').open&&!document.querySelector('#practice-link').classList.contains('primary')`));
 await js(`localStorage.setItem(KEY,JSON.stringify({format:'fieldwork-daily',version:1,selectedDay:'day-02',days:{'day-02':{done:true,'answer-0':'Earlier saved answer',notes:'Earlier saved note'}}}))`);await nav(BASE);
 check('Earlier progress survives the minimal layout update',await js(`state.selectedDay==='day-02'&&ds().done&&document.querySelector('#answer-0').value==='Earlier saved answer'&&ds().notes==='Earlier saved note'&&!document.querySelector('#bloom-details').open`));
 await js(`localStorage.removeItem(KEY)`);await nav(BASE);
 await js(`document.querySelector('#bloom-details>summary').focus()`);await call('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
 check('Keyboard opens deeper questions',await js(`document.querySelector('#bloom-details').open&&document.querySelectorAll('.question').length===6`));await js(`document.querySelector('#bloom-details').open=false`);

 await js(`localStorage.setItem('fieldwork-sde-ai-v1','original-track-sentinel')`);
 check('Every day has teaching, trace, practice, and six Bloom prompts',await js(`DAYS.every(d=>d.sections.length&&d.code&&d.trace.rows.length&&d.practice.length&&d.questions.length===6&&d.questions.map(q=>q.level).join(',')==='Remember,Understand,Apply,Analyze,Evaluate,Create')`));
 check('All learning days render',await js(`(()=>{for(const d of DAYS){openDay(d.id);if(!document.querySelector('pre code')||document.querySelectorAll('.question').length!==6)throw Error('Missing content')}openDay(DAYS[0].id);return true})()`));
 check('All days show guided phases, a test case, and a safe practice link',await js(`(()=>{for(const d of DAYS){openDay(d.id);const a=document.querySelector('#practice-link');if(document.querySelectorAll('.practice-steps>li').length!==d.session.guided.steps.length||!document.querySelector('.example')||a.href!==d.guide.link.url||a.target!=='_blank'||!a.rel.includes('noopener'))throw Error('Missing guide')}openDay(DAYS[0].id);return true})()`));

 check('Every day renders Pomodoro stages, three short breaks, and a pause point',await js(`(()=>{for(const d of DAYS){openDay(d.id);const times=[...document.querySelectorAll('.stage-head>.small')].map(e=>parseInt(e.textContent));if(times.join(',')!=='30,60,30'||!document.querySelector('.pause-point')||document.querySelectorAll('.short-break').length!==2||document.querySelectorAll('.focus-goal').length!==4||document.querySelectorAll('.microsteps').length!==5)throw Error('Missing time plan')}openDay(DAYS[0].id);return true})()`));
 await input('#starter-code','# saved at pause point');await click('.pause-point [data-note]');await input('#notes','Resume at guided step 4; counting state checked.');await nav(BASE);
 check('Split-session notes and code persist without inventing completion or time',await js(`currentCode(DAYS[0])==='# saved at pause point'&&ds().notes==='Resume at guided step 4; counting state checked.'&&!ds().done&&!ds().minutes`));await js(`delete ds().codeDraft;delete ds().notes;save();render()`);
 await js(`openDay('day-07')`);check('Assessment demonstrations stay closed before the fresh attempt',await js(`!!document.querySelector('#assessment-demo')&&!document.querySelector('#assessment-demo').open`));
 await js(`openDay('day-10')`);check('ML package limits are explicit while its demonstration is browser-safe',await js(`document.querySelector('.environment-note').textContent.includes('does not install scikit-learn')&&!workedCode(DAYS[9]).includes('import sklearn')&&starterCode(DAYS[9]).includes('sklearn')`));await js(`openDay(DAYS[0].id)`);
 await shot('daily-desktop',1440,1000);
 const unsafe='</textarea><img src=x onerror="window.PWNED=1"> & practice';
 await input('#answer-0',unsafe);await input('#notes','Synthetic test only '+unsafe);await input('#attempted','Implemented synthetic test');await input('#independent','Dictionary lookup');await input('#help','One hint');await input('#minutes','60');await input('#date','2000-01-01');await click('[data-field="done"]');await click('[data-field="task-0"]');
 check('Check-in prompt includes actual report and public-safe instructions',await js(`prompt().includes('Implemented synthetic test')&&prompt().includes('One hint')&&prompt().includes('2000-01-01')&&prompt().includes('Sanitize secrets')&&prompt().includes('has not been synced')`));
 await nav(BASE);
 check('Answers, checkboxes, and report persist after reload',await js(`ds()['answer-0']===${JSON.stringify(unsafe)}&&ds().done&&ds()['task-0']&&ds().minutes==='60'&&ds().attempted==='Implemented synthetic test'`));
 check('User text is escaped',await js(`!window.PWNED&&!document.querySelector('#lesson img')`));
 check('Original track data untouched',await js(`localStorage.getItem('fieldwork-sde-ai-v1')==='original-track-sentinel'`));
 await call('Browser.grantPermissions',{origin:new URL(BASE).origin,permissions:['clipboardReadWrite','clipboardSanitizedWrite']});await call('Page.bringToFront');
 await click('#copy-starter');await sleep(100);check('Copy starter preserves code and excludes answers',await js(`navigator.clipboard.readText().then(text=>text===starterCode(DAYS[0]))`));
 await click('#copy-worked');await sleep(100);check('Copy worked example preserves code',await js(`navigator.clipboard.readText().then(text=>text===workedCode(DAYS[0]))`));await js(`document.querySelector('#checkin-details').open=true;document.querySelector('#copy-prompt').scrollIntoView();window.focus()`);await click('#copy-prompt');await sleep(300);
 check('Copy check-in works without publishing',await js(`document.querySelector('#toast').textContent.includes('Copied.')`));
 await js(`Object.defineProperty(navigator,'clipboard',{configurable:true,get(){return {writeText(){return Promise.reject(new DOMException('Denied','NotAllowedError'))}}}})`);await click('#copy-starter');await sleep(100);check('Blocked clipboard offers manual copy without losing code',await js(`document.querySelector('#toast').textContent.includes('manually')&&document.querySelector('#starter-code').value.slice(document.querySelector('#starter-code').selectionStart,document.querySelector('#starter-code').selectionEnd)===starterCode(DAYS[0])`));await js(`delete navigator.clipboard`);

 await click('#backup');await click('#download');await click('#save-report');for(let i=0;i<60;i++){if(fs.existsSync(OUT+'/fieldwork-daily-progress.json')&&fs.existsSync(OUT+'/fieldwork-daily.html'))break;await sleep(80)}
 const backup=JSON.parse(fs.readFileSync(OUT+'/fieldwork-daily-progress.json','utf8'));
 check('Backup contains actual local report',backup.days['day-01'].attempted==='Implemented synthetic test');
 const offline=fs.readFileSync(OUT+'/fieldwork-daily.html','utf8');check('Downloaded app contains no synthetic personal data',!offline.includes('Synthetic test only')&&!offline.includes(unsafe)&&!offline.includes('Implemented synthetic test'));
 backup.days['day-01'].notes='Restored safely';fs.writeFileSync(OUT+'/restore.json',JSON.stringify(backup));await upload(OUT+'/restore.json');check('Restore asks before replacement',await js(`document.querySelector('#restore-dialog').open&&ds().notes.startsWith('Synthetic')`));await click('#cancel-restore');check('Cancel preserves drafts',await js(`ds().notes.startsWith('Synthetic')`));await upload(OUT+'/restore.json');await click('#confirm-restore');check('Confirmed restore replaces daily notes',await js(`ds().notes==='Restored safely'`));
 fs.writeFileSync(OUT+'/invalid.json',JSON.stringify({format:'fieldwork-sde',version:1}));await upload(OUT+'/invalid.json');check('Other track backup rejected',await js(`document.querySelector('#toast').textContent.startsWith('Restore rejected:')&&ds().notes==='Restored safely'`));
 await js(`window.scrollTo(0,0);document.querySelector('#toast').hidden=true`);await shot('daily-mobile',375,950);check('Mobile lesson has no page overflow',await js(`document.documentElement.scrollWidth<=375`));await js(`document.querySelector('#trace-details').open=true;document.querySelector('.worked').scrollIntoView()`);await shot('daily-mobile-trace',375,950);await js(`document.querySelector('#checkin-details').open=true;document.querySelector('.checkin').scrollIntoView()`);await shot('daily-mobile-checkin',375,950);check('Mobile check-in has no page overflow',await js(`document.documentElement.scrollWidth<=375`));
 await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await nav(pathToFileURL(OUT+'/fieldwork-daily.html').href);check('Standalone daily route works offline',await js(`DAYS.length>0&&document.querySelectorAll('.question').length===6`));
 await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});const block=await call('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})`});await nav(BASE);await input('#notes','In-memory note');check('Storage failure preserves in-memory work and warns',await js(`!storageOK&&ds().notes==='In-memory note'&&document.querySelector('#storage-message').textContent.includes('memory only')`));await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:block.identifier});await nav(BASE);await js(`localStorage.setItem(KEY,'broken existing data')`);await nav(BASE);await click('#next');check('Corrupt storage is protected from overwrite',await js(`locked&&localStorage.getItem(KEY)==='broken existing data'&&!document.querySelector('#recover').hidden`));
 await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await nav(BASE);await call('Emulation.setDeviceMetricsOverride',{width:375,height:950,deviceScaleFactor:1,mobile:true});check('All expanded lessons fit the mobile page width',await js(`(()=>{for(const d of DAYS){openDay(d.id);if(document.documentElement.scrollWidth>375)throw Error(d.id+' overflow')}return true})()`));
 const errors=events.filter(e=>e.method==='Runtime.exceptionThrown');check('No uncaught browser errors',errors.length===0,JSON.stringify(errors));console.log('ALL '+results.length+' DAILY CHECKS PASSED');
} catch(e){console.error(e);process.exitCode=1}finally{fs.rmSync(join(OUT,'max-capacity.json'),{force:true});fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors:events.filter(e=>e.method==='Runtime.exceptionThrown')},null,2));try{ws?.close()}catch{}server.close();chrome.kill('SIGTERM')}
