/* Optional browser fixture smoke: npm install playwright or supply PLAYWRIGHT_MODULE.
   Uses demo data only, doesn't contact 12306. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const {pathToFileURL}=require('node:url');const path=require('node:path');const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:1280,height:850}});let errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{
let listener;window.alertRaises=0;const seats={'商务座':'无','一等座':'2','二等座':'无','软卧':'—','硬卧':'—','硬座':'—','无座':'无'};
const trains=[{key:'a',fromCode:'SHH',toCode:'NJH',no:'G100',from:'上海虹桥',to:'南京南',departure:'08:00',arrival:'10:00',duration:'02:00',seats:{...seats,'一等座':'无'},stops:[]},{key:'b',fromCode:'SHH',toCode:'NJH',no:'G200',from:'上海虹桥',to:'南京南',departure:'09:00',arrival:'10:50',duration:'01:50',seats,stops:[]}];
window.rail={stations:async()=>({options:[{label:'上海（全城）'},{label:'南京（全城）'}],today:'2027-01-02'}),listen:cb=>{listener=cb;window.emitFixture=cb;},raiseAlert:async()=>{window.alertRaises++},start:async(args)=>{window.scanArgs=args;listener({type:'trains',trains});await new Promise(r=>window.nextSegment=r);listener({type:'route',key:'a',stops:[{code:'SZH',name:'苏州',arrival:'08:40',relation:'目标前',status:'pending',seats:null},{code:'NJH',name:'南京南',arrival:'10:00',relation:'目标站',status:'ok',seats:trains[0].seats},{code:'HFH',name:'合肥',arrival:'11:00',relation:'目标后',status:'not-listed'}]});listener({type:'route',key:'b',stops:[]});listener({type:'segment',key:'a',stop:{code:'SZH',name:'苏州',arrival:'08:40',relation:'目标前',status:'ok',seats:{...seats,'二等座':'5'}}});await new Promise(r=>window.finishScan=r);listener({type:'complete',trains:2,segments:2});return {ok:true};},cancel:async()=>{},official:async()=>{}};
});
await page.goto(process.env.UI_URL||'http://127.0.0.1:1420/');await page.locator('#date').waitFor();assert.equal(await page.title(),'事已至此，先上车吧 v0.2.5');assert.equal(await page.locator('header strong').textContent(),'事已至此，先上车吧');assert.match(await page.locator('header small').textContent(),/v0\.2\.5/);await page.waitForFunction(()=>document.querySelector('#date').value!=='');assert.equal(await page.locator('#fromLock').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#toLock').getAttribute('aria-pressed'),'false');
await page.locator('#fromLock').click();assert.equal(await page.locator('#fromMode').textContent(),'精确');
await page.locator('#swap').click();assert.equal(await page.locator('#toLock').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#to').inputValue(),'上海');
await page.locator('#swap').click();assert.equal(await page.locator('#fromLock').getAttribute('aria-pressed'),'true');
await page.locator('#startTime').fill('08:00');await page.locator('#endTime').fill('18:00');await page.locator('#start').click();
await page.locator('#ticketAlert').waitFor({state:'visible'});assert.equal(await page.locator('#alertCount').textContent(),'1');assert.equal(await page.locator('#alarmStatus').textContent(),'蜂鸣提醒中');assert.equal(await page.locator('#alertLive').textContent(),'后台继续查询');assert.equal((await page.evaluate(()=>window.scanArgs)).startTime,'08:00');assert.equal((await page.evaluate(()=>window.scanArgs)).fromLocked,true);assert.equal((await page.evaluate(()=>window.scanArgs)).toLocked,false);assert.equal(await page.locator('#fromLock').isDisabled(),true);
await page.locator('#closeAlert').click();assert.equal(await page.locator('#ticketAlert').isVisible(),false);await page.locator('#showAlerts').click();await page.locator('#silenceAlert').click();assert.equal(await page.locator('#alarmStatus').textContent(),'声音已关闭');
await page.evaluate(()=>window.nextSegment());await page.waitForFunction(()=>document.querySelector('#alertCount').textContent==='2');assert.equal(await page.locator('#alarmStatus').textContent(),'声音已关闭');assert.ok(await page.locator('#alertResults').textContent().then(t=>t.includes('苏州')));if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
await page.locator('#silenceAlert').click();await page.evaluate(()=>window.finishScan());await page.waitForFunction(()=>document.querySelector('#alertLive').textContent==='查询已结束');assert.equal(await page.locator('#alarmStatus').textContent(),'蜂鸣提醒中');await page.locator('#silenceAlert').click();await page.locator('#closeAlert').click();
await page.waitForFunction(()=>document.querySelector('#count').textContent==='2');assert.equal(await page.locator('#shortCount').textContent(),'1');assert.equal(await page.locator('#directCount').textContent(),'1');assert.equal(await page.locator('#stops tr').count(),3);assert.match(await page.locator('#stops').textContent(),/目标后/);
assert.equal(await page.locator('#seatFilters button[aria-pressed=true]').count(),7);
await page.locator('[data-seat-filter="一等座"]').click();
assert.equal(await page.locator('[data-seat-filter="一等座"]').getAttribute('aria-pressed'),'false');
assert.equal(await page.locator('#directCount').textContent(),'0');
assert.equal(await page.locator('th[data-seat="一等座"]').isVisible(),false);
assert.equal(await page.locator('#shortCount').textContent(),'1');
await page.locator('#showAlerts').click();assert.equal(await page.locator('#alertCount').textContent(),'1');assert.ok(!(await page.locator('#alertResults').textContent()).includes('一等座'));await page.locator('#closeAlert').click();
await page.locator('[data-seat-filter="二等座"]').click();assert.equal(await page.locator('#shortCount').textContent(),'0');
while(await page.locator('#seatFilters button[aria-pressed=true]').count())await page.locator('#seatFilters button[aria-pressed=true]').first().click();
assert.match(await page.locator('#stops').textContent(),/未选择席别/);
assert.equal(await page.locator('#showAlerts').isVisible(),false);
await page.locator('#resetSeats').click();assert.equal(await page.locator('#seatFilters button[aria-pressed=true]').count(),7);assert.equal(await page.locator('#directCount').textContent(),'1');
await page.locator('#onlyAvailable').check();assert.equal(await page.locator('.train-row').count(),1);await page.locator('#onlyAvailable').uncheck();await page.locator('.train-row').nth(1).click();assert.match(await page.locator('#trainTitle').textContent(),/G200/);await page.locator('.train-row').nth(0).click();
await page.locator('[data-seat-filter="一等座"]').click();await page.locator('#start').click();
await page.waitForFunction(()=>document.querySelector('#count').textContent==='2');
assert.equal(await page.locator('#ticketAlert').isVisible(),false);
assert.equal(await page.locator('#quickMute').isVisible(),false);
await page.evaluate(()=>window.nextSegment());await page.locator('#ticketAlert').waitFor({state:'visible'});
assert.equal(await page.locator('#alertCount').textContent(),'1');assert.match(await page.locator('#alertResults').textContent(),/二等座/);
await page.locator('#closeAlert').click();await page.locator('[data-seat-filter="二等座"]').click();assert.equal(await page.locator('#quickMute').isVisible(),true);
await page.locator('#quickMute').click();assert.equal(await page.locator('#quickMute').isVisible(),false);
await page.evaluate(()=>window.finishScan());await page.waitForFunction(()=>!document.querySelector('#start').disabled);
await page.locator('#resetSeats').click();
// Stress the real render path with long lists at the native minimum and desktop sizes.
await page.evaluate(()=>{
 const stops=Array.from({length:45},(_,i)=>({code:'F'+i,name:'模拟站 '+(i+1),arrival:'10:00',relation:i===20?'目标站':i<20?'目标前':'目标后',status:'ok',seats:{'二等座':i%5===0?'3':'无','一等座':i%7===0?'有':'无'}}));
 const trains=Array.from({length:60},(_,i)=>({key:'long-'+i,no:'G'+(1000+i),from:'上海虹桥',to:'南京南',departure:'08:00',arrival:'10:00',duration:'02:00',seats:{'二等座':'无'},stops:i===0?stops:[]}));
 window.emitFixture({type:'trains',trains});
});
for(const [width,height] of [[1280,850],[900,620],[1440,900]]){
 await page.setViewportSize({width,height});
 const geometry=await page.evaluate(()=>{
  const d=document.documentElement,l=document.querySelector('#trains'),r=document.querySelector('#stopScroll'),f=document.querySelector('footer'),form=document.querySelector('#form');
  return {pageH:d.scrollHeight,pageW:d.scrollWidth,h:d.clientHeight,w:d.clientWidth,left:l.clientHeight,leftAll:l.scrollHeight,right:r.clientHeight,rightAll:r.scrollHeight,footer:f.getBoundingClientRect().bottom,formRight:form.getBoundingClientRect().right};
 });
 assert.ok(geometry.pageH<=geometry.h+1&&geometry.pageW<=geometry.w+1,JSON.stringify(geometry));
 assert.ok(geometry.left>45&&geometry.leftAll>geometry.left,JSON.stringify(geometry));
 assert.ok(geometry.right>45&&geometry.rightAll>geometry.right,JSON.stringify(geometry));
 assert.ok(geometry.footer<=height+1&&geometry.formRight<=width,JSON.stringify(geometry));
 await page.evaluate(()=>{document.querySelector('#trains').scrollTop=180;document.querySelector('#stopScroll').scrollTop=230;});
 const before=await page.evaluate(()=>({left:document.querySelector('#trains').scrollTop,right:document.querySelector('#stopScroll').scrollTop,header:document.querySelector('header').getBoundingClientRect().top,th:document.querySelector('thead th').getBoundingClientRect().top}));
 await page.evaluate(()=>window.emitFixture({type:'segment',key:'long-0',stop:{code:'F3',name:'模拟站 4',arrival:'10:00',relation:'目标前',status:'ok',seats:{'二等座':'无'}}}));
 const after=await page.evaluate(()=>({left:document.querySelector('#trains').scrollTop,right:document.querySelector('#stopScroll').scrollTop,header:document.querySelector('header').getBoundingClientRect().top,th:document.querySelector('thead th').getBoundingClientRect().top}));
 assert.deepEqual(after,before); assert.ok(after.left>0&&after.right>0);
}
await page.setViewportSize({width:1280,height:850});
await page.evaluate(()=>{document.querySelector('#trains').scrollTop=0;document.querySelector('#stopScroll').scrollTop=0;});
if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT.replace(/[^/]+$/,'main-preview.png')});
assert.equal(errors.length,0,errors.join('\n'));console.log('Browser demo UI smoke passed');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
