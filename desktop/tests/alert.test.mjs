import test from 'node:test';import assert from 'node:assert/strict';
import {TicketAlert,createBuzzer} from '../src/alert.mjs';
const train={key:'a',no:'G101',from:'上海虹桥',to:'南京南',toCode:'NJH',departure:'08:00',arrival:'10:00',seats:{'二等座':'3','一等座':'无'}};
test('only available seats alert; direct and target stop deduplicate',()=>{
 const a=new TicketAlert();assert.equal(a.observe({...train,seats:{'二等座':'0','一等座':'候补'}}),false);
 assert.equal(a.observe(train),true);assert.equal(a.observe(train,{code:'NJH',relation:'目标站',status:'ok',name:'南京南',seats:train.seats}),false);
 assert.deepEqual([...a.results.values()][0].seats,[['二等座','3']]);
});
test('new segment updates results while manual silence stays latched',()=>{
 const a=new TicketAlert();a.observe(train);a.silence();assert.equal(a.observe(train,{code:'SZH',name:'苏州',status:'pending',seats:train.seats}),false);
 assert.equal(a.observe(train,{code:'SZH',name:'苏州',relation:'目标前',status:'ok',seats:train.seats}),true);
 assert.equal(a.muted,true);assert.equal(a.results.size,2);a.rearm();assert.equal(a.muted,false);a.reset();assert.equal(a.results.size,0);
});
test('buzzer loops one buffer, stops explicitly, supports repeat and delayed audio unlock',async()=>{
 let starts=0,stops=0,ctx;
 globalThis.AudioContext=class{constructor(){ctx=this;this.sampleRate=1000;this.state='suspended';this.destination={};}async resume(){this.state='running';}createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}createBufferSource(){return {connect(){},disconnect(){},start(){assert.equal(this.loop,true);starts++},stop(){stops++}}}};
 try{const b=createBuzzer();b.start();assert.equal(starts,0);b.unlock();await Promise.resolve();assert.equal(starts,1);b.start();assert.equal(starts,1);b.stop();assert.equal(stops,1);b.start();assert.equal(starts,2);b.stop();assert.equal(stops,2);}finally{delete globalThis.AudioContext;}
});

test('seat selections gate notifications without discarding unselected results',()=>{
 const a=new TicketAlert(),selected=new Set(['一等座']);
 assert.equal(a.observe(train,null,selected),false);
 assert.equal(a.results.size,1);assert.equal(a.matching(selected).length,0);
 assert.equal(a.matching(new Set(['二等座'])).length,1);
 assert.equal(a.observe(train,{code:'NJH',name:'南京南',status:'ok',seats:{'一等座':'有','二等座':'3'}},selected),true);
 assert.deepEqual(a.matching(selected)[0].seats,[['一等座','有']]);
 assert.equal(a.observe(train,{code:'NJH',name:'南京南',status:'ok',seats:{'一等座':'有'}},selected),false);
 assert.equal(a.matching(new Set()).length,0);
});
