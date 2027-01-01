import test from 'node:test';import assert from 'node:assert/strict';
import {RequestPacer,sleep} from '../src/pacing.mjs';
import {RailAPI} from '../src/rail.mjs';
function fake(opts={}){
 let now=1700000000000;const waits=[];
 const pacer=new RequestPacer({now:()=>now,random:()=>0.5,wait:async ms=>{waits.push(ms);now+=ms;},...opts});
 return {pacer,waits,time:()=>now,advance:ms=>now+=ms};
}
test('3–10s jitter measured from response end and shared across new API instances',async()=>{
 const times=[];const f=fake();const fetcher=async()=>{times.push(f.time());f.advance(500);return new Response('{}');};
 await new RailAPI(fetcher,{pacer:f.pacer}).get('/otn/leftTicket/queryG');
 await new RailAPI(fetcher,{pacer:f.pacer}).get('/otn/leftTicket/queryG');
 assert.equal(times[1]-times[0],7000);assert.deepEqual(f.waits,[6500]);
 for(const [random,expected] of [[()=>0,3000],[()=>0.99999,9999]]){
  const x=fake({random});x.pacer.finish();await x.pacer.before();assert.equal(x.waits[0],expected);
 }
});
test('every 50 completed requests adds a 350-second rest and countdown metadata',async()=>{
 const f=fake();for(let i=0;i<50;i++){await f.pacer.before();f.pacer.finish();}
 let meta;await f.pacer.before(undefined,v=>meta=v);
 assert.equal(f.waits.length,50);assert.equal(f.waits.at(-1),356500);assert.equal(meta.batchRest,true);
});
test('cancelling during sleep prevents the next request',async()=>{
 const pacer=new RequestPacer({min:3000,max:3000});pacer.finish();
 const c=new AbortController();const p=pacer.before(c.signal);c.abort();await assert.rejects(p,{name:'AbortError'});
 await assert.rejects(sleep(3000,c.signal),{name:'AbortError'});
});
test('respects Retry-After and prevents immediate manual restart without auto retries',async()=>{
 const f=fake();let calls=0;
 const api=new RailAPI(async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'120'}});},{pacer:f.pacer});
 await assert.rejects(api.get('/otn/leftTicket/queryG'),/限制访问/);
 await assert.rejects(api.get('/otn/leftTicket/queryG'),/120 秒/);
 assert.equal(calls,1);f.advance(120000);await assert.rejects(api.get('/otn/leftTicket/queryG'),/限制访问/);assert.equal(calls,2);
});
test('invalid initial page stops rather than making further ticket requests',async()=>{
 const f=fake();let calls=0;const api=new RailAPI(async()=>{calls++;return new Response('<html>verification</html>');},{pacer:f.pacer});
 await assert.rejects(api.init(),/未返回正常查询入口/);await assert.rejects(api.init(),/冷却中/);assert.equal(calls,1);
});
