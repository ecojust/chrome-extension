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
window.rail={stations:async()=>({options:[{label:'上海（全城）'},{label:'南京（全城）'}],today:'2027-01-02'}),listen:cb=>listener=cb,raiseAlert:async()=>{window.alertRaises++},start:async(args)=>{window.scanArgs=args;listener({type:'trains',trains});await new Promise(r=>window.nextSegment=r);listener({type:'route',key:'a',stops:[{code:'SZH',name:'苏州',arrival:'08:40',relation:'目标前',status:'pending',seats:null},{code:'NJH',name:'南京南',arrival:'10:00',relation:'目标站',status:'ok',seats:trains[0].seats},{code:'HFH',name:'合肥',arrival:'11:00',relation:'目标后',status:'not-listed'}]});listener({type:'route',key:'b',stops:[]});listener({type:'segment',key:'a',stop:{code:'SZH',name:'苏州',arrival:'08:40',relation:'目标前',status:'ok',seats:{...seats,'二等座':'5'}}});await new Promise(r=>window.finishScan=r);listener({type:'complete',trains:2,segments:2});return {ok:true};},cancel:async()=>{},official:async()=>{}};
});
await page.goto(process.env.UI_URL||'http://127.0.0.1:1420/');await page.locator('#date').waitFor();await page.waitForFunction(()=>document.querySelector('#date').value!=='');await page.locator('#startTime').fill('08:00');await page.locator('#endTime').fill('18:00');await page.locator('#start').click();
await page.locator('#ticketAlert').waitFor({state:'visible'});assert.equal(await page.locator('#alertCount').textContent(),'1');assert.equal(await page.locator('#alarmStatus').textContent(),'蜂鸣提醒中');assert.equal(await page.locator('#alertLive').textContent(),'后台继续查询');assert.equal((await page.evaluate(()=>window.scanArgs)).startTime,'08:00');
await page.locator('#closeAlert').click();assert.equal(await page.locator('#ticketAlert').isVisible(),false);await page.locator('#showAlerts').click();await page.locator('#silenceAlert').click();assert.equal(await page.locator('#alarmStatus').textContent(),'声音已关闭');
await page.evaluate(()=>window.nextSegment());await page.waitForFunction(()=>document.querySelector('#alertCount').textContent==='2');assert.equal(await page.locator('#alarmStatus').textContent(),'声音已关闭');assert.ok(await page.locator('#alertResults').textContent().then(t=>t.includes('苏州')));if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
await page.locator('#silenceAlert').click();await page.evaluate(()=>window.finishScan());await page.waitForFunction(()=>document.querySelector('#alertLive').textContent==='查询已结束');assert.equal(await page.locator('#alarmStatus').textContent(),'蜂鸣提醒中');await page.locator('#silenceAlert').click();await page.locator('#closeAlert').click();
await page.waitForFunction(()=>document.querySelector('#count').textContent==='2');assert.equal(await page.locator('#shortCount').textContent(),'1');assert.equal(await page.locator('#directCount').textContent(),'1');assert.equal(await page.locator('#stops tr').count(),3);assert.match(await page.locator('#stops').textContent(),/目标后/);
await page.locator('#onlyAvailable').check();assert.equal(await page.locator('.train-row').count(),1);await page.locator('#onlyAvailable').uncheck();await page.locator('.train-row').nth(1).click();assert.match(await page.locator('#trainTitle').textContent(),/G200/);await page.locator('.train-row').nth(0).click();
assert.equal(errors.length,0,errors.join('\n'));console.log('Browser demo UI smoke passed');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
