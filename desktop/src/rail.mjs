import {RequestPacer} from './pacing.mjs';
import bundledStations from './stations.json' with { type: 'json' };
export {bundledStations};
const checkAbort=signal=>{if(signal?.aborted)throw signal.reason??new DOMException('Aborted','AbortError');};
const ORIGIN = 'https://kyfw.12306.cn';
export const seatNames = ['商务座','一等座','二等座','软卧','硬卧','硬座','无座'];
export const dateCN = (date=new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function stationOptions(rows=bundledStations){
  const cities=new Map();
  for(const [name,code,city] of rows) if(city && !cities.has(city)) cities.set(city,code);
  for(const [name,code,city] of rows) if(name===city) cities.set(city,code);
  return [...[...cities].map(([name,code])=>({label:name+'（全城）',name,code,city:true})),
    ...rows.map(([name,code,city])=>({label:name+'（车站）',name,code,city:false,area:city}))];
}
export function resolveStation(value,rows=bundledStations){
 const s=String(value??'').trim(), opts=stationOptions(rows);
 return opts.find(x=>x.label===s)??opts.find(x=>x.name===s&&x.city)??opts.find(x=>x.name===s)??null;
}
// Match actual railway station names, not administrative city membership.
export function resolveStationSelection(value,locked=false,rows=bundledStations){
 let name=String(value??'').trim().replace(/（(?:全城|车站)）$/,'').trim();
 if(!name)return null;
 if(name.endsWith('站')&&!rows.some(([station])=>station===name)&&rows.some(([station])=>station===name.slice(0,-1)))name=name.slice(0,-1);
 const actual=rows.filter(([station])=>locked?station===name:station.includes(name));
 if(!actual.length)return null;
 const groups=new Map();
 for(const row of actual){const city=row[2]||row[1];if(!groups.has(city))groups.set(city,[]);groups.get(city).push(row);}
 const queryCodes=[...new Set([...groups].flatMap(([city,group])=>{
  // A recognised city's main code expands to all city stations. When the keyword
  // is specific or no main code exists, query the exact matching station(s).
  const representative=rows.find(([station,,area])=>station===city&&area===city);
  return !locked&&group.length>1&&representative?[representative[1]]:group.map(row=>row[1]);
 }))];
 return {name,code:queryCodes[0],city:false,locked,codes:actual.map(row=>row[1]),queryCodes};
}
export function parseStationsJS(text){
 const data=text.match(/'(@[^']+)'|"(@[^"]+)"/);
 if(!data) throw Error('车站数据格式无效');
 const rows=(data[1]??data[2]).split('@').filter(Boolean).map(x=>x.split('|')).filter(x=>x.length>=8&&/^[A-Z]{3}$/.test(x[2])).map(x=>[x[1],x[2],x[7],x[3]]);
 if(rows.length<1000) throw Error('车站数据不完整');
 return rows;
}
export function parseTickets(raw,rows=bundledStations){
 if(raw?.status!==true || !Array.isArray(raw?.data?.result)) throw Error('12306 未返回有效余票数据，请稍后在官方页面核对。');
 const codes=new Map(rows.map(x=>[x[1],x[0]])), map=raw.data.map??{};
 const place=c=>map[c]??codes.get(c)??c;
 return raw.data.result.map(line=>{
  const p=line.split('|');
  if(p.length<33||!p[2]||!p[3]) throw Error('车次数据格式发生变化');
  const seats=Object.fromEntries(seatNames.map((n,i)=>[n,p[[32,31,30,23,28,29,26][i]]||'—']));
  return {id:p[2],no:p[3],fromCode:p[6],toCode:p[7],from:place(p[6]),to:place(p[7]),departure:p[8],arrival:p[9],duration:p[10],seats,bookable:p[11]==='Y'};
 });
}
export function parseStops(raw, train, rows=bundledStations){
 if(raw?.status!==true||!Array.isArray(raw?.data?.data)) throw Error('12306 未返回有效经停站数据');
 const names=new Map(rows.map(x=>[x[0],x[1]]));
 const stops=raw.data.data.map(x=>({name:x.station_name,code:x.station_telecode||names.get(x.station_name)||null,arrival:x.arrive_time,departure:x.start_time,day:x.arrive_day_diff??null}));
 const start=stops.findIndex(s=>s.code===train.fromCode||s.name===train.from);
 const end=stops.findIndex((s,i)=>i>start&&(s.code===train.toCode||s.name===train.to));
 if(start<0||end<0) throw Error('经停站无法核对实际上下车站');
 return stops.slice(start+1).map((s,i)=>({...s,relation:i+start+1===end?'目标站':i+start+1<end?'目标前':'目标后'}));
}
export const hasSeats=seats=>Object.values(seats??{}).some(x=>x==='有'||(/^\d+$/.test(x)&&Number(x)>0));
export class RailAPI {
 constructor(fetcher=fetch,{interval,pacer,onWait=()=>{}}={}){this.fetch=fetcher;this.pacer=pacer??new RequestPacer(interval===undefined?{}:{min:interval,max:interval,batch:0});this.onWait=onWait;this.queryPath='/otn/leftTicket/queryG';this.rows=bundledStations;}
 async get(path,params={},signal,expect='json'){
  checkAbort(signal);
  await this.pacer.before(signal,this.onWait);
  checkAbort(signal);
  const url=new URL(path,ORIGIN);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  // Compatible with older macOS WebKit: use a normal AbortController.
  const controller=new AbortController();
  const abort=()=>controller.abort(signal?.reason);
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
  const timer=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await this.fetch(url.toString(),{signal:controller.signal,headers:{Accept:expect==='json'?'application/json, text/plain, */*':'text/html, */*'}});
   if(response.status===403||response.status===429||response.status===503){this.pacer.block(response.headers.get('Retry-After'));throw Error('12306 暂时限制访问或服务繁忙，已停止查询。请稍后在官方页面核对。');}
   if(!response.ok)throw Error('12306 响应 HTTP '+response.status);
   const body=await response.text();
   if(expect==='text')return body;
   try{return JSON.parse(body.replace(/^\uFEFF/,''));}catch{this.pacer.block();throw Error('12306 返回了非数据页面，已停止查询。请在官方页面核对或稍后再试。');}
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);this.pacer.finish();}
 }
 async init(signal){
  const html=await this.get('/otn/leftTicket/init',{},signal,'text');
  const p=html.match(/CLeftTicketUrl\s*=\s*['"]leftTicket\/(query[A-Za-z0-9]*)['"]/);
  if(!p){this.pacer.block();throw Error('12306 未返回正常查询入口，已停止。请在官方页面核对。');}
  this.queryPath='/otn/leftTicket/'+p[1];
 }
 async tickets(from,to,date,signal){return parseTickets(await this.get(this.queryPath,{'leftTicketDTO.train_date':date,'leftTicketDTO.from_station':from,'leftTicketDTO.to_station':to,purpose_codes:'ADULT'},signal),this.rows);}
 async stops(t,date,signal){return parseStops(await this.get('/otn/czxx/queryByTrainNo',{train_no:t.id,from_station_telecode:t.fromCode,to_station_telecode:t.toCode,depart_date:date},signal),t,this.rows);}
}
export async function scan(api,request,emit,signal){
 const {from,to,date,startTime="00:00",endTime="23:59"}=request;
 const validTime=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
 if(!validTime(startTime)||!validTime(endTime)||startTime>endTime)throw Error("请选择有效的出发时间范围，开始不能晚于结束。");
 if(!from||!to||from.name===to.name||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<dateCN())throw Error('请选择不同的出发/到达站及有效乘车日期。');
 const rows=api.rows??bundledStations;
 const matches=(selection,code)=>selection.codes?selection.codes.includes(code):selection.city?rows.some(x=>x[1]===code&&x[2]===selection.name):code===selection.code;
 const out=event=>{checkAbort(signal);emit(event);};
 const directPairs=[...new Set((from.queryCodes??[from.code]).flatMap(a=>(to.queryCodes??[to.code]).filter(b=>a!==b).map(b=>a+'|'+b)))];
 if(!directPairs.length)throw Error('请选择不同的出发和到达车站。');
 if(directPairs.length>12)throw Error('站名匹配范围过广，请输入更具体的站名或使用精确锁定。');
 out({type:'phase',text:'查询全部直达车次…'});
 await api.init(signal);
 const cache=new Map(),plan=new Map(),initial=[];
 for(const [i,key] of directPairs.entries()){
  if(directPairs.length>1)out({type:'phase',text:'查询直达站对 '+(i+1)+' / '+directPairs.length,done:i,total:directPairs.length});
  const [a,b]=key.split('|'),list=await api.tickets(a,b,date,signal);
  checkAbort(signal);cache.set(key,list);initial.push(...list);
 }
 // Keep only actual matching station names, even when an official city query expands.
 const trains=[...new Map(initial.filter(t=>matches(from,t.fromCode)&&matches(to,t.toCode)&&validTime(t.departure)&&t.departure>=startTime&&t.departure<=endTime).map(t=>[t.id+'|'+t.fromCode+'|'+t.toCode,t])).values()].sort((a,b)=>a.departure.localeCompare(b.departure));
 for(const t of trains){t.key=t.id+'|'+t.fromCode+'|'+t.toCode;t.stops=[];}
 out({type:'trains',trains});
 for(let i=0;i<trains.length;i++){
  const t=trains[i];out({type:'phase',text:'读取经停站 '+(i+1)+' / '+trains.length+' · '+t.no,done:i,total:trains.length});
  const stops=await api.stops(t,date,signal);
  for(const s of stops){
   if(s.code===t.toCode){s.status='ok';s.seats=t.seats;}
   else if(!s.code){s.status='unknown-station';}
   else {s.status='pending';const key=t.fromCode+'|'+s.code;if(!plan.has(key))plan.set(key,[]);plan.get(key).push({t,s});}
  }
  t.stops=stops;out({type:'route',key:t.key,stops});
 }
 let done=0;for(const [key,items] of plan){
  const [a,b]=key.split('|');out({type:'phase',text:'沿途余票 '+done+' / '+plan.size+' · '+items[0].t.from+' → '+items[0].s.name,done,total:plan.size});
  let list=cache.get(key);if(!list){list=await api.tickets(a,b,date,signal);cache.set(key,list);}
  for(const {t,s} of items){
   // Match train identity AND exact boarding/alighting station, not the city or public train number alone.
   const hit=list.find(x=>x.id===t.id&&x.fromCode===a&&x.toCode===b);
   s.status=hit?'ok':'not-listed';s.seats=hit?.seats??null;
   out({type:'segment',key:t.key,stop:s});
  }
  done++;
 }
 out({type:'complete',trains:trains.length,segments:done});
 return trains;
}
