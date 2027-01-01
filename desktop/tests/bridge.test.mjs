import test from 'node:test';import assert from 'node:assert/strict';
import {createRailBridge} from '../src/bridge.mjs';
import {dateCN} from '../src/rail.mjs';
const request={from:'上海',to:'南京',date:dateCN()};
test('bridge provides station options and validates bad inputs without network',async()=>{
 const events=[];const b=createRailBridge(async()=>{throw Error('unexpected network')},async()=>{});
 b.listen(e=>events.push(e));assert.ok((await b.stations()).options.length>3000);
 assert.ok((await b.start({...request,to:'上海'})).error);
 assert.equal(events.at(-1).type,'error');
});
test('bridge cancels in-flight HTTP and permits next scan',async()=>{
 let started;const begin=new Promise(r=>started=r);let calls=0,events=[];
 const b=createRailBridge(async(url,{signal})=>{calls++;started();return new Promise((resolve,reject)=>{if(signal.aborted)reject(signal.reason);else signal.addEventListener('abort',()=>reject(signal.reason),{once:true});});},async()=>{});
 b.listen(e=>events.push(e));const pending=b.start(request);await begin;assert.ok((await b.start(request)).error);await b.cancel();assert.ok((await pending).error);assert.equal(events.at(-1).type,'cancelled');assert.equal(calls,1);
 assert.ok((await b.start({...request,to:'上海'})).error);assert.equal(events.at(-1).type,'error');
});
test('native bridge maps official errors and opens fixed external destination',async()=>{
 let opened=0;const events=[];const b=createRailBridge(async()=>new Response('',{status:429}),async()=>opened++);
 b.listen(e=>events.push(e));await b.official();assert.equal(opened,1);
 assert.ok((await b.start(request)).error);assert.match(events.at(-1).text,/限制访问/);
});

test('locked unmatched station is rejected before any network request',async()=>{
 let calls=0;const b=createRailBridge(async()=>{calls++;throw Error('unexpected network');},async()=>{});
 const result=await b.start({...request,from:'虹桥',fromLocked:true});assert.ok(result.error);assert.equal(calls,0);
});
