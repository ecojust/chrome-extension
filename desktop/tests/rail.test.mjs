import test from 'node:test';import assert from 'node:assert/strict';
import {resolveStation,resolveStationSelection,parseTickets,parseStops,scan,hasSeats,dateCN,RailAPI,bundledStations} from '../src/rail.mjs';
const code=n=>resolveStation(n+'（车站）').code;
const date=dateCN();
function train(id,no,from,to,seat='无',departure='08:00'){
return {id,no,from,to,fromCode:code(from),toCode:code(to),departure,arrival:'10:00',duration:'02:00',seats:{'二等座':seat}};
}
const A=train('a','G100','上海虹桥','南京南');const B=train('b','G200','上海虹桥','南京南','有','09:00');const C=train('c','D300','上海','南京','无','10:00');
const stops=t=>[ {name:'苏州',code:code('苏州'),relation:'目标前',arrival:'08:30'}, {name:t.to,code:t.toCode,relation:'目标站',arrival:'10:00'}, {name:'合肥',code:code('合肥'),relation:'目标后',arrival:'11:00'} ];
test('station city and exact station are distinct',()=>{assert.equal(resolveStation('上海').city,true);assert.equal(resolveStation('上海（车站）').city,false);assert.equal(resolveStation('南京').name,'南京');assert.equal(resolveStation('不存在'),null);assert.ok(bundledStations.length>3000);});
test('pipe parsing preserves sold-out, available and not offered statuses',()=>{const p=Array(40).fill('');Object.assign(p,{2:'a',3:'G100',6:A.fromCode,7:A.toCode,8:'08:00',9:'10:00',10:'02:00',11:'N',30:'无',31:'有',32:'2'});const [x]=parseTickets({status:true,data:{result:[p.join('|')],map:{}}});assert.equal(x.from,'上海虹桥');assert.equal(x.seats['二等座'],'无');assert.equal(x.seats['一等座'],'有');assert.equal(x.seats['商务座'],'2');assert.equal(x.seats['软卧'],'—');assert.equal(x.bookable,false);assert.throws(()=>parseTickets({status:false}));});
test('route starts at actual boarding stop, not origin, and includes stops after destination',()=>{const data=['北京','上海虹桥','苏州','南京南','合肥'].map(station_name=>({station_name,arrive_time:'08:30'}));const result=parseStops({status:true,data:{data}},A);assert.deepEqual(result.map(x=>[x.name,x.relation]),[['苏州','目标前'],['南京南','目标站'],['合肥','目标后']]);assert.throws(()=>parseStops({status:true,data:{data}},C));});
test('scan includes sold out trains, actual stations, shared query and exact train match',async()=>{
 const calls=[],events=[];const api={rows:bundledStations,init:async()=>{},stops:async t=>stops(t),tickets:async(a,b)=>{calls.push(a+'|'+b);if(calls.length===1)return structuredClone([A,B,C,A]);if(b===code('苏州')&&a===A.fromCode)return [train('a','G100','上海虹桥','苏州','5'),train('other','G200','上海虹桥','苏州','有')];return [];}};
 const result=await scan(api,{from:resolveStation('上海'),to:resolveStation('南京'),date},e=>events.push(structuredClone(e)));
 assert.equal(result.length,3);assert.equal(result[0].stops[0].seats['二等座'],'5');assert.equal(result[1].stops[0].status,'not-listed');assert.equal(result[0].stops[1].seats['二等座'],'无');assert.equal(result[0].stops[2].relation,'目标后');assert.equal(calls.length,new Set(calls).size);assert.equal(calls.filter(x=>x===A.fromCode+'|'+code('苏州')).length,1);assert.equal(events.at(-1).type,'complete');assert.ok(hasSeats(result[0].stops[0].seats));});
test('cancel stops extra requests and preserves already emitted trains',async()=>{const c=new AbortController();let n=0;const api={init:async()=>{},tickets:async()=>{n++;return structuredClone([A,B]);},stops:async()=>{c.abort();return stops(A);}};await assert.rejects(scan(api,{from:resolveStation('上海'),to:resolveStation('南京'),date},()=>{},c.signal),{name:'AbortError'});assert.equal(n,1);});
test('HTTP limits, HTML response and invalid JSON do not become empty availability',async()=>{for(const response of [new Response('',{status:429}),new Response('<html>blocked</html>'),new Response('{"status":false}')]){const api=new RailAPI(async()=>response,{interval:0});await assert.rejects(api.tickets('SHH','NJH',date));}});
test('empty valid query completes without further requests',async()=>{const events=[];await scan({init:async()=>{},tickets:async()=>[],stops:async()=>{throw Error('unexpected');}},{from:resolveStation('上海'),to:resolveStation('南京'),date},e=>events.push(e));assert.equal(events.at(-1).trains,0);});
test('departure window inclusive, filters before route lookups and rejects reversed times',async()=>{
 let queried=[],requests=0;const api={rows:bundledStations,init:async()=>{requests++},tickets:async()=>structuredClone([A,B,C]),stops:async t=>{queried.push(t.no);return stops(t);}};
 const args={from:resolveStation('上海'),to:resolveStation('南京'),date,startTime:'09:00',endTime:'10:00'};
 const result=await scan(api,args,()=>{});assert.deepEqual(result.map(t=>t.no),['G200','D300']);assert.deepEqual(queried,['G200','D300']);
 await assert.rejects(scan(api,{...args,startTime:'17:00',endTime:'09:00'},()=>{}),/时间范围/);assert.equal(requests,1);
});

test('unlocked keyword matches station names, not whole city membership; locked selects exactly one',()=>{
 const fuzzy=resolveStationSelection('上海'),exact=resolveStationSelection('上海',true);
 assert.deepEqual(fuzzy.codes.sort(),['SHH','SNH','AOH','SXH','IMH'].sort());
 assert.deepEqual(fuzzy.queryCodes,['SHH']);assert.deepEqual(exact.codes,['SHH']);
 assert.deepEqual(resolveStationSelection('上海站',true).codes,['SHH']);
 assert.deepEqual(resolveStationSelection('上海虹桥').queryCodes,['AOH']);
 assert.equal(resolveStationSelection('虹桥',true),null);assert.equal(resolveStationSelection('不存在'),null);
});
test('independent endpoint locks filter actual stations before route lookups',async()=>{
 const unrelated=train('d','G400','安亭北','南京','有');const variants=[A,B,C,unrelated];
 for(const [fromLocked,toLocked,want] of [[false,false,['G100','G200','D300']],[true,false,['D300']],[false,true,['D300']],[true,true,['D300']]]){
  const calls=[],seen=[];const api={rows:bundledStations,init:async()=>{},tickets:async(a,b)=>{calls.push(a+'|'+b);return structuredClone(variants);},stops:async t=>{seen.push(t.no);return stops(t);}};
  const result=await scan(api,{from:resolveStationSelection('上海',fromLocked),to:resolveStationSelection('南京',toLocked),date},()=>{});
  assert.deepEqual(result.map(t=>t.no),want);assert.deepEqual(seen,want);assert.equal(calls[0],'SHH|NJH');assert.equal(calls.length,new Set(calls).size);
 }
});
test('keyword spanning cities queries distinct pairs sequentially and limits overly broad search',async()=>{
 const rows=[['甲','AAA','甲'],['甲东','AAB','甲'],['外甲','AAC','外甲'],['乙','BBB','乙'],['乙南','BBC','乙']];
 const from=resolveStationSelection('甲',false,rows),to=resolveStationSelection('乙',false,rows);
 const calls=[];const api={rows,init:async()=>{},tickets:async(a,b)=>{calls.push(a+'|'+b);return [];},stops:async()=>{throw Error('unexpected');}};
 await scan(api,{from,to,date},()=>{});assert.deepEqual(calls,['AAA|BBB','AAC|BBB']);
 let init=0;await assert.rejects(scan({...api,init:async()=>init++},{from:{name:'多',code:'AAA',queryCodes:Array.from({length:13},(_,i)=>'A'+i)},to,date},()=>{}),/范围过广/);assert.equal(init,0);
});
