import {TicketAlert,createBuzzer} from './alert.mjs';
const $=id=>document.getElementById(id), seatNames=['商务座','一等座','二等座','软卧','硬卧','硬座','无座'];
let trains=[],selected=null,running=false,paceTimer=null,phaseLabel='',lastRenderedTrain=null,alarmLatched=false;
const selectedSeats=new Set(seatNames);
const stationLocked={from:false,to:false};
function setStationLock(key,value){stationLocked[key]=value;const b=$(key+'Lock');b.setAttribute('aria-pressed',String(value));b.title=value?'精确匹配；点击解锁':'模糊匹配；点击锁定';$(key+'Mode').textContent=value?'精确':'模糊';}
for(const key of ['from','to'])$(key+'Lock').onclick=()=>setStationLock(key,!stationLocked[key]);
const alerts=new TicketAlert(),buzzer=createBuzzer();
function clearPace(){clearInterval(paceTimer);paceTimer=null;}
const available=v=>v==='有'||(/^\d+$/.test(v??'')&&Number(v)>0);
const has=s=>seatNames.some(name=>selectedSeats.has(name)&&available(s?.[name]));
const matchedAlerts=()=>alerts.matching(selectedSeats);
const short=t=>t.stops.some(s=>s.relation==='目标前'&&s.status==='ok'&&has(s.seats));
const el=(tag,text,cls)=>{let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function render(){
 const cols=2+selectedSeats.size;
 for(const th of document.querySelectorAll('th[data-seat]'))th.hidden=!selectedSeats.has(th.dataset.seat);

 $('count').textContent=trains.length;$('checked').textContent=trains.flatMap(t=>t.stops).filter(s=>s.status==='ok').length;
 $('shortCount').textContent=trains.filter(short).length;$('directCount').textContent=trains.filter(t=>has(t.seats)).length;
 let q=$('filter').value.toUpperCase(),list=trains.filter(t=>(t.no+' '+t.from+' '+t.to).toUpperCase().includes(q)&&(!$('onlyAvailable').checked||short(t)));
 $('listCount').textContent=list.length;const sc=$('trains').scrollTop;$('trains').replaceChildren();
 if(!list.length)$('trains').append(el('div',running?'等待结果…':'暂无匹配车次','empty'));
 for(const t of list){
  const b=el('button',null,'train-row'+(selected===t.key?' active':''));const top=el('div',null,'row-top'),bottom=el('div',null,'row-bottom');
  top.append(el('strong',t.no),el('span',has(t.seats)?'直达有票':short(t)?'短区间有票':'直达暂无票','chip '+(has(t.seats)?'good':short(t)?'short':'')));
  bottom.append(el('span',t.departure+' '+t.from),el('span',t.arrival+' '+t.to));b.append(top,bottom);b.onclick=()=>{selected=t.key;render();};$('trains').append(b);
 }
 $('trains').scrollTop=sc;
 const t=trains.find(t=>t.key===selected),table=$('stopScroll'),sameTrain=lastRenderedTrain===selected,savedTop=sameTrain?table.scrollTop:0,savedLeft=table.scrollLeft;lastRenderedTrain=selected;$('stops').replaceChildren();$('directBadge').replaceChildren();if(!t){$('trainTitle').textContent='请选择车次';$('trainRoute').textContent='查询结果将显示实际出发站到每个后续站点的余票。';const row=el('tr'),cell=el('td','暂无结果','empty');cell.colSpan=cols;row.append(cell);$('stops').append(row);table.scrollTop=0;return;}
 $('trainTitle').textContent=t.no+' · '+t.from+' → '+t.to;$('trainRoute').textContent=t.departure+' 出发 · '+t.arrival+' 到达 · 历时 '+t.duration;$('directBadge').append(el('span',has(t.seats)?'直达有票':'直达暂无票','chip '+(has(t.seats)?'good':'')));
 if(!selectedSeats.size){const row=el('tr'),td=el('td','未选择席别，请点击上方按钮选择','empty');td.colSpan=cols;row.append(td);$('stops').append(row);return;}
 if(!t.stops.length){const row=el('tr'),td=el('td',running?'正在读取经停站…':'经停站未取得','empty');td.colSpan=cols;row.append(td);$('stops').append(row);}
 for(const s of t.stops){
  const row=el('tr',null,s.relation==='目标站'?'target':'');const station=el('td');station.append(el('span',s.name,'stop-name'),el('span',s.relation,'tag'));row.append(station,el('td',s.arrival||'—'));
  for(const name of seatNames){if(!selectedSeats.has(name))continue;const td=el('td'),v=s.status==='ok'?(s.seats?.[name]??'—'):s.status==='pending'?'…':s.status==='not-listed'?'未查到':'待核实';td.append(el('span',v,'seat '+(available(v)?'good':s.status==='ok'?'none':'pending')));row.append(td);}
  $('stops').append(row);
 }
 table.scrollTop=savedTop;table.scrollLeft=savedLeft;
}
function renderAlerts(){
 const matches=matchedAlerts();
 $('alertCount').textContent=matches.length;
 $('alertQuery').textContent=$('date').value+' · '+$('from').value+' → '+$('to').value+' · '+$('startTime').value+'–'+$('endTime').value;
 $('alertLive').textContent=running?'后台继续查询':'查询已结束';
 $('alarmStatus').textContent=alerts.muted?'声音已关闭':alarmLatched?'蜂鸣提醒中':'等待符合席别的余票';
 $('silenceAlert').textContent=alerts.muted?'重新开启提醒':'关闭声音';
 $('showAlerts').hidden=!matches.length&&!alarmLatched;$('quickMute').hidden=!alarmLatched||alerts.muted;
 $('showAlerts').textContent='有票结果 '+matches.length+(alerts.muted?' · 已静音':alarmLatched?' · 蜂鸣中':'');
 const box=$('alertResults'),scroll=box.scrollTop;box.replaceChildren();
 if(!matches.length)box.append(el('div','当前席别没有匹配的余票','empty'));
 for(const r of matches){
  const row=el('div',null,'alert-row'),a=el('div'),b=el('div'),c=el('div',null,'alert-seats');
  a.append(el('div',r.no,'alert-no'),el('div',r.relation==='目标站'?'直达':r.relation==='目标前'?'短区间':'超出目的地','alert-relation'));
  b.append(el('div',r.from+' → '+r.to,'alert-route'),el('div',r.departure+' 出发 · '+(r.arrival||'—')+' 到达','alert-time'));
  for(const [name,v] of r.seats)c.append(el('span',name+' '+v,'alert-seat'));
  row.append(a,b,c);box.append(row);
 }
 box.scrollTop=scroll;
}
function openAlerts(){const wasHidden=$('ticketAlert').hidden;$('ticketAlert').hidden=false;renderAlerts();if(wasHidden){$('silenceAlert').focus();Promise.resolve().then(()=>window.rail.raiseAlert?.()).catch(()=>{});}}
function found(t,s=null){if(!alerts.observe(t,s,selectedSeats))return false;if(!alerts.muted){alarmLatched=true;buzzer.start();}return true;}
function closeAlerts(){$('ticketAlert').hidden=true;$('showAlerts').focus();}
$('showAlerts').onclick=openAlerts;$('closeAlert').onclick=closeAlerts;
$('silenceAlert').onclick=()=>{if(alerts.muted){alerts.rearm();buzzer.unlock();if(matchedAlerts().length){alarmLatched=true;buzzer.start();}}else{alerts.silence();alarmLatched=false;buzzer.stop();}renderAlerts();};
$('quickMute').onclick=()=>{alerts.silence();alarmLatched=false;buzzer.stop();renderAlerts();};
$('ticketAlert').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeAlerts();}else if(e.key==='Tab'){e.preventDefault();(document.activeElement===$('silenceAlert')?$('closeAlert'):$('silenceAlert')).focus();}});
function busy(value){if(!value)clearPace();running=value;$('start').disabled=value;$('cancel').disabled=!value;$('from').disabled=value;$('to').disabled=value;$('date').disabled=value;$('startTime').disabled=value;$('endTime').disabled=value;$('swap').disabled=value;$('fromLock').disabled=value;$('toLock').disabled=value;$('dot').className=value?'busy':'';if(!value)$('progress').hidden=true;if(alerts.results.size)renderAlerts();}
function onEvent(e){
 if(e.type==='phase'){clearPace();phaseLabel=e.text;$('status').textContent=e.text;const p=$('progress');p.hidden=false;if(e.total){p.max=e.total;p.value=e.done??0;}else p.removeAttribute('value');}
 if(e.type==='pace'){clearPace();const end=Date.now()+e.ms;const update=()=>{const seconds=Math.max(0,Math.ceil((end-Date.now())/1000));$('status').textContent=seconds?phaseLabel+' · '+(e.batchRest?'批次休息':'低频等待')+' '+seconds+' 秒':phaseLabel;if(!seconds)clearPace();};paceTimer=setInterval(update,250);update();}
 if(e.type==='trains'){trains=e.trains;selected=trains[0]?.key??null;render();let changed=false;for(const t of trains)if(found(t))changed=true;if(changed)openAlerts();}
 if(e.type==='route'){let t=trains.find(t=>t.key===e.key);if(t)t.stops=e.stops;render();}
 if(e.type==='segment'){let t=trains.find(t=>t.key===e.key);const i=t?.stops.findIndex(s=>s.code===e.stop.code&&s.name===e.stop.name);if(i>=0)t.stops[i]=e.stop;render();if(t&&found(t,e.stop))openAlerts();}
 if(e.type==='complete'){busy(false);$('status').textContent='完成：'+e.trains+' 趟车，'+e.segments+' 个额外区间；余票仅代表查询时刻。';render();}
 if(['error','cancelled'].includes(e.type)){busy(false);$('status').textContent=e.text;$('dot').className=e.type==='error'?'error':'';render();}
}
window.rail.stations().then(result=>{const options=result.options,today=result.today;const names=new Set(options.map(opt=>opt.name??opt.label.replace(/（(?:全城|车站)）$/,'')));for(const name of names){const option=el('option',null);option.value=name;$('stations').append(option);}$('date').min=today;$('date').value=today;});
window.rail.listen(onEvent);
$('form').onsubmit=async e=>{e.preventDefault();if(running)return;if(alarmLatched&&!alerts.muted){openAlerts();return;}alerts.reset();alarmLatched=false;buzzer.stop();buzzer.unlock();$('ticketAlert').hidden=true;renderAlerts();trains=[];selected=null;busy(true);render();try{const res=await window.rail.start({from:$('from').value,to:$('to').value,fromLocked:stationLocked.from,toLocked:stationLocked.to,date:$('date').value,startTime:$('startTime').value,endTime:$('endTime').value});if(running&&res?.error)onEvent({type:'error',text:res.error});}catch(err){onEvent({type:'error',text:err.message});}};
$('swap').onclick=()=>{const old=$('from').value;$('from').value=$('to').value;$('to').value=old;const locked=stationLocked.from;setStationLock('from',stationLocked.to);setStationLock('to',locked);};
$('cancel').onclick=()=>window.rail.cancel();$('official').onclick=()=>window.rail.official();$('filter').oninput=render;$('onlyAvailable').onchange=render;

function syncSeats(){for(const b of $('seatFilters').children)b.setAttribute('aria-pressed',String(selectedSeats.has(b.dataset.seatFilter)));render();renderAlerts();}
for(const name of seatNames){const b=el('button',name);b.type='button';b.dataset.seatFilter=name;b.setAttribute('aria-pressed','true');b.onclick=()=>{if(selectedSeats.has(name))selectedSeats.delete(name);else selectedSeats.add(name);syncSeats();};$('seatFilters').append(b);}
$('resetSeats').onclick=()=>{for(const name of seatNames)selectedSeats.add(name);syncSeats();};
