/* Optional browser fixture smoke: npm install playwright or supply PLAYWRIGHT_MODULE.
   Uses demo data only, doesn't contact 12306. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const {pathToFileURL}=require('node:url');const path=require('node:path');const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:1280,height:850}});let errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{
let listener;const seats={'商务座':'无','一等座':'2','二等座':'无','软卧':'—','硬卧':'—','硬座':'—','无座':'无'};
const trains=[{key:'a',no:'G100',from:'上海虹桥',to:'南京南',departure:'08:00',arrival:'10:00',duration:'02:00',seats:{...seats,'一等座':'无'},stops:[]},{key:'b',no:'G200',from:'上海虹桥',to:'南京南',departure:'09:00',arrival:'10:50',duration:'01:50',seats,stops:[]}];
window.rail={stations:async()=>({options:[{label:'上海（全城）'},{label:'南京（全城）'}],today:'2027-01-02'}),listen:cb=>listener=cb,start:async()=>{listener({type:'trains',trains});listener({type:'route',key:'a',stops:[{code:'SZH',name:'苏州',arrival:'08:40',relation:'目标前',status:'ok',seats:{...seats,'二等座':'5'}},{code:'NJH',name:'南京南',arrival:'10:00',relation:'目标站',status:'ok',seats:trains[0].seats},{code:'HFH',name:'合肥',arrival:'11:00',relation:'目标后',status:'not-listed'}]});listener({type:'route',key:'b',stops:[]});listener({type:'complete',trains:2,segments:2});return {ok:true};},cancel:async()=>{},official:async()=>{}};
});
await page.goto(pathToFileURL(path.resolve('src/index.html')).href);await page.locator('#date').waitFor();await page.waitForFunction(()=>document.querySelector('#date').value!=='');await page.locator('#start').click();
await page.waitForFunction(()=>document.querySelector('#count').textContent==='2');assert.equal(await page.locator('#shortCount').textContent(),'1');assert.equal(await page.locator('#directCount').textContent(),'1');assert.equal(await page.locator('#stops tr').count(),3);assert.match(await page.locator('#stops').textContent(),/目标后/);
await page.locator('#onlyAvailable').check();assert.equal(await page.locator('.train-row').count(),1);await page.locator('#onlyAvailable').uncheck();await page.locator('.train-row').nth(1).click();assert.match(await page.locator('#trainTitle').textContent(),/G200/);await page.locator('.train-row').nth(0).click();
assert.equal(errors.length,0,errors.join('\n'));if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT,fullPage:true});console.log('Browser demo UI smoke passed');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
