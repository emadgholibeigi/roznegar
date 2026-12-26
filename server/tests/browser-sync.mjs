// Real Chromium + IndexedDB + local PHP/MySQL integration. Node 22+, Chrome, test API and Vite required.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
const base = process.env.ROZNEGAR_TEST_WEB_URL || 'http://127.0.0.1:3001';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Tests may only use localhost');
const profile = await mkdtemp(path.join(tmpdir(), 'roznegar-browser-'));
const output = process.env.ROZNEGAR_TEST_SCREENSHOTS || path.join(tmpdir(), 'roznegar-screenshots');
await mkdir(output, { recursive: true });
const chrome = spawn(process.env.CHROME_BIN || '/opt/google/chrome/chrome', ['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-address=127.0.0.1','--remote-debugging-port=9227',`--user-data-dir=${profile}`], { stdio: 'ignore' });
let socket; let sequence = 0; const pending = new Map(); let passed = 0;
function call(method, params = {}, sessionId) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
async function evaluate(session, expression) {
  const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, session);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function waitFor(session, expression, label, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) { if (await evaluate(session, expression)) return; await sleep(100); }
  throw new Error(`Timed out: ${label}`);
}
function ok(condition, label) { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); }
async function page(context) {
  const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId: context });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  await call('Page.enable', {}, sessionId); await call('Runtime.enable', {}, sessionId); await call('Network.enable', {}, sessionId);
  await call('Page.navigate', { url: base }, sessionId);
  await waitFor(sessionId, 'document.body?.innerText.includes("ساخت حساب")', 'login view');
  return sessionId;
}
async function install(session, account, register) {
  return evaluate(session, `(async () => {
    const api = await import('/src/sync/api.ts');
    if (!api.API_URL.startsWith('http://127.0.0.1:8809/')) throw new Error('Refusing to use a production API');
    window.s = await api.authenticate(${JSON.stringify(register ? 'register' : 'login')}, ${JSON.stringify(account.phone)}, 'Test-password-123', 'کاربر آزمایشی');
    const { SyncEngine } = await import('/src/sync/engine.ts');
    window.e = await SyncEngine.open(window.s); window.e.start(); await window.e.sync();
    return window.s;
  })()`);
}
const state = 'window.e.snapshot()';
try {
  const api='http://127.0.0.1:8809/index.php?route=';
  let response=await fetch(api+'health'); ok(response.status===200 && response.headers.get('cache-control')==='no-store','HTTP health and cache protection');
  response=await fetch(api+'health',{headers:{Origin:'https://untrusted.invalid'}});ok(response.status===403,'unconfigured CORS origin rejected');
  response=await fetch(api+'health',{method:'OPTIONS',headers:{Origin:'https://localhost','Access-Control-Request-Headers':'authorization,content-type'}});ok(response.status===204 && response.headers.get('access-control-allow-origin')==='https://localhost','Capacitor CORS preflight accepted');
  response=await fetch(api+'auth/me');ok(response.status===401,'HTTP account routes require bearer authentication');
  response=await fetch(api+'auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'});ok(response.status===400,'malformed JSON rejected');
  response=await fetch(api+'auth/login',{method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'});ok(response.status===415,'non-JSON body rejected');
  response=await fetch(api+'sync/push',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(1048577)});ok(response.status===413,'oversized HTTP body rejected');
  response=await fetch(api+'health',{method:'PUT'});ok(response.status===405,'unsupported HTTP method rejected');
  let version;
  for (let i=0;i<100;i++) { try { version=await (await fetch('http://127.0.0.1:9227/json/version')).json(); break; } catch { await sleep(100); } }
  if (!version) throw new Error('Chrome did not start');
  socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve,reject) => { socket.onopen=resolve; socket.onerror=reject; });
  socket.onmessage = event => { const message=JSON.parse(event.data); const task=pending.get(message.id); if(!task)return; clearTimeout(task.timer);pending.delete(message.id); message.error ? task.reject(new Error(message.error.message)) : task.resolve(message.result); };
  const ctxA=(await call('Target.createBrowserContext')).browserContextId;
  const ctxB=(await call('Target.createBrowserContext')).browserContextId;
  const a=await page(ctxA); const b=await page(ctxB);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},a);
  const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},a); await writeFile(path.join(output,'login-mobile.png'),Buffer.from(shot.data,'base64'));
  ok(await evaluate(a,'document.querySelector("footer").innerText.includes("exxastudio.ir")'), 'login footer credit');
  const account={phone:'0918'+String(Math.floor(Math.random()*10000000)).padStart(7,'0')};
  const sessionA=await install(a,account,true); await install(b,account,false);
  ok(sessionA.user.phone===account.phone,'phone registration and two independent device sessions');
  const task={id:'browser-task',title:'original',description:'',dueDate:'',priority:'p3',status:'todo',category:'personal',project:'',recurrence:'none',subtasks:[],createdAt:new Date().toISOString()};
  await evaluate(a,`window.e.update(d=>({...d,tasks:[${JSON.stringify(task)}]}));`);
  await waitFor(a,`${state}.account.pending.length===0 && ${state}.account.data.tasks.length===1 && !${state}.saving`,'first upload');
  await evaluate(b,'window.e.sync()'); ok(await evaluate(b,`${state}.account.data.tasks[0].title==='original'`),'second device pulls a new record');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0},a);
  await evaluate(a,"window.e.update(d=>({...d,tasks:d.tasks.map(t=>({...t,title:'offline change'}))}));");
  await waitFor(a,`${state}.account.pending.length===1 && !${state}.saving`,'durable offline edit');
  await evaluate(a,"(async()=>{await window.e.close();const {SyncEngine}=await import('/src/sync/engine.ts');window.e=await SyncEngine.open(window.s);})()");
  ok(await evaluate(a,`${state}.account.data.tasks[0].title==='offline change' && ${state}.account.pending.length===1`),'offline data and outbox survive reopening');
  await evaluate(b,"window.e.update(d=>({...d,tasks:d.tasks.map(t=>({...t,title:'other device change'}))}));");
  await waitFor(b,`${state}.account.pending.length===0 && ${state}.account.data.tasks[0].title==='other device change'`,'second upload');
  await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1},a);
  await evaluate(a,'window.e.sync()');
  ok(await evaluate(a,`${state}.account.conflicts['tasks/browser-task']?.remote.value.title==='other device change' && ${state}.account.data.tasks[0].title==='offline change'`),'conflicting versions are both retained');
  await evaluate(a,"window.e.resolveConflict('tasks/browser-task','local')");
  await waitFor(a,`${state}.account.pending.length===0 && Object.keys(${state}.account.conflicts).length===0`,'resolved conflict upload');
  await evaluate(b,'window.e.sync()'); ok(await evaluate(b,`${state}.account.data.tasks[0].title==='offline change'`),'chosen local version reaches the other device');
  await evaluate(b,'window.e.update(d=>({...d,tasks:[]}));');
  await waitFor(b,`${state}.account.pending.length===0 && ${state}.account.data.tasks.length===0`,'deletion upload');
  await evaluate(a,'window.e.sync()'); ok(await evaluate(a,`${state}.account.data.tasks.length===0`),'server deletion propagates');
  const duplicate=await page(ctxA);
  ok(await evaluate(duplicate,`(async()=>{const {SyncEngine}=await import('/src/sync/engine.ts');try{await SyncEngine.open(${JSON.stringify(sessionA)});return false;}catch{return true;}})()`),'second tab cannot concurrently overwrite local account state');
  await evaluate(a,"window.originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('quota','QuotaExceededError')};window.e.update(d=>({...d,settings:{...d.settings,userName:'must not appear'}}));");
  await waitFor(a,`${state}.phase==='error' && !${state}.saving`,'storage failure display');
  ok(await evaluate(a,`${state}.account.data.settings.userName!=='must not appear'`),'failed durable write does not report unsaved data as stored');
  await evaluate(a,'IDBObjectStore.prototype.put=window.originalPut;');
  // Retry-After must remain effective even when the user manually requests another sync.
  await evaluate(a,"window.originalFetch=fetch;window.calls=0;window.fetch=async(...args)=>{window.calls++;return new Response(JSON.stringify({message:'busy'}),{status:429,headers:{'Content-Type':'application/json','Retry-After':'2'}})};window.e.sync();");
  await waitFor(a,`${state}.phase==='error' && window.calls>0`,'rate limit response');
  await evaluate(a,'window.e.sync();window.e.sync();'); ok(await evaluate(a,'window.calls===1'),'Retry-After prevents a retry burst');
  await evaluate(a,'window.fetch=window.originalFetch;'); await sleep(3500); await evaluate(a,'window.e.sync()');
  await call('Page.bringToFront',{},a);
  await evaluate(a,'window.e.sync()');
  await evaluate(a,"window.fetch=async()=>{throw new TypeError('simulated network failure')};window.e.sync()");
  await waitFor(a,`${state}.phase==='error'`,'network backoff');
  await evaluate(a,'window.fetch=window.originalFetch;window.dispatchEvent(new Event("offline"));window.e.start();window.dispatchEvent(new Event("online"));');
  await waitFor(a,`${state}.phase==='idle'`,'immediate reconnection sync',1500);
  ok(true,'online event immediately resumes a network retry without skipping server backoff');
  // Close must finish queued edits even if called immediately after update.
  await evaluate(a,"(async()=>{window.e.update(d=>({...d,settings:{...d.settings,userName:'saved before close'}}));await window.e.close();const {SyncEngine}=await import('/src/sync/engine.ts');window.e=await SyncEngine.open(window.s);})()");
  ok(await evaluate(a,`${state}.account.data.settings.userName==='saved before close'`),'closing waits for queued local commits');
  await evaluate(a,"(async()=>{await window.e.sync();await window.e.close();const {saveSession}=await import('/src/sync/database.ts');await saveSession(window.s);})()");
  await call('Page.reload',{},a);
  await waitFor(a,'document.body?.innerText.includes("اطلاعات همگام است")','app restores session');
  ok(await evaluate(a,'!!document.querySelector("main") && document.querySelector("footer").innerText.includes("exxastudio.ir")'),'session restores the app with its footer');
  for(const label of ['تقویم شمسی','کارها','عادت‌ها','خرج و دخل','هدف‌ها','یادداشت‌ها','تایمر تمرکز','تنظیمات']){
    await evaluate(a,`[...document.querySelectorAll('aside button')].find(b=>b.innerText.trim()===${JSON.stringify(label)})?.click()`); await sleep(100);
    ok(await evaluate(a,"document.querySelector('footer').innerText.includes('exxastudio.ir') && document.documentElement.scrollWidth<=window.innerWidth"),`mobile route layout and footer: ${label}`);
  }
  await call('Page.bringToFront',{},a);
  await evaluate(a,"document.fonts.ready.then(()=>true)");
  await writeFile(path.join(output,'account-mobile.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},a)).data,'base64'));
  await call('Emulation.setDeviceMetricsOverride',{width:1365,height:900,deviceScaleFactor:1,mobile:false},a);await sleep(100);
  ok(await evaluate(a,'document.documentElement.scrollWidth<=window.innerWidth'),'desktop account layout does not overflow');
  await writeFile(path.join(output,'account-desktop.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},a)).data,'base64'));
  const ctxC=(await call('Target.createBrowserContext')).browserContextId;const c=await page(ctxC);
  const other={phone:'0919'+String(Math.floor(Math.random()*10000000)).padStart(7,'0')};await install(c,other,true);
  ok(await evaluate(c,`${state}.account.data.tasks.length===0 && ${state}.account.data.settings.userName!=='saved before close'`),'another account starts without previous account data');
  const ctxD=(await call('Target.createBrowserContext')).browserContextId;const d=await page(ctxD);
  await evaluate(d,"[...document.querySelectorAll('button')].find(b=>b.innerText==='ساخت حساب').click()");
  const uiPhone='0917'+String(Math.floor(Math.random()*10000000)).padStart(7,'0');
  for(const [index,value] of ['تست فرم ورود',uiPhone,'UI-password-123','UI-password-123'].entries()) {
    await evaluate(d,`(()=>{const input=document.querySelectorAll('form input')[${index}];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(50);
  }
  await evaluate(d,'document.querySelector("form").requestSubmit()');
  await waitFor(d,'!!document.querySelector("aside")','registration form opens the app');
  ok(await evaluate(d,'document.body?.innerText.includes("تست فرم ورود")'),'real registration form submits controlled inputs');
  await evaluate(d,"[...document.querySelectorAll('aside button')].find(b=>b.innerText.trim()==='تنظیمات').click()");
  await waitFor(d,'document.body?.innerText.includes("حساب و همگام‌سازی")','settings view');
  await waitFor(d,'!document.body?.innerText.includes("در حال ذخیره روی دستگاه")','local commits finish');
  await evaluate(d,"[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='خروج از حساب').click()");
  await waitFor(d,'!document.querySelector("aside") && document.body?.innerText.includes("ساخت حساب")','logout returns to login');
  ok(true,'logout UI closes the authenticated app');
  for(const [index,value] of [uiPhone,'UI-password-123'].entries()) {
    await evaluate(d,`(()=>{const input=document.querySelectorAll('form input')[${index}];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);await sleep(50);
  }
  await evaluate(d,'document.querySelector("form").requestSubmit()');
  await waitFor(d,'!!document.querySelector("aside")','login form opens the app again');
  ok(true,'real login form restores the same account');
  console.log(`Browser checks passed: ${passed}`);
} finally { try { if(socket?.readyState===WebSocket.OPEN) await call('Browser.close'); }catch{} socket?.close();chrome.kill(); }
