// Per-scan deduplication: direct results and their repeated target-station rows are one alert.
export const available=v=>v==='有'||(/^\d+$/.test(v??'')&&Number(v)>0);
export class TicketAlert {
 constructor(){this.reset();}
 reset(){this.results=new Map();this.muted=false;}
 silence(){this.muted=true;}
 rearm(){this.muted=false;}
 matching(selected){return [...this.results.values()].map(row=>({...row,seats:row.seats.filter(([name])=>selected.has(name))})).filter(row=>row.seats.length);}
 observe(train,stop=null,selected=null){
  if(!train||stop&&stop.status!=='ok')return false;
  const seats=Object.entries(stop?stop.seats??{}:train.seats??{}).filter(([,v])=>available(v));
  if(!seats.length)return false;
  const key=JSON.stringify([train.key,stop?.code??train.toCode??train.to]);
  const old=this.results.get(key);
  if(old){const known=new Map(old.seats);const extra=seats.filter(([name])=>!known.has(name));if(!extra.length)return false;old.seats.push(...extra);return !selected||extra.some(([name])=>selected.has(name));}
  this.results.set(key,{no:train.no,from:train.from,to:stop?.name??train.to,departure:train.departure,arrival:stop?.arrival??train.arrival,relation:stop?.relation??'目标站',seats});
  return !selected||seats.some(([name])=>selected.has(name));
 }
}
export function createBuzzer(){
 let ctx=null,loop=null,wanted=false;
 // Simple non-musical alarm; a looping buffer is not dependent on background timer scheduling.
 function play(){
  if(!wanted||!ctx||ctx.state!=='running'||loop)return;
  const len=Math.floor(ctx.sampleRate*1.6),buf=ctx.createBuffer(1,len,ctx.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<len;i++){
   const t=i/ctx.sampleRate, local=t<.22?t:t>=.34&&t<.56?t-.34:-1;
   if(local>=0){const env=Math.min(1,local/.012,(.22-local)/.025);data[i]=.20*env*(Math.sin(2*Math.PI*880*t)+.28*Math.sin(2*Math.PI*1760*t));}
  }
  loop=ctx.createBufferSource();loop.buffer=buf;loop.loop=true;loop.connect(ctx.destination);loop.start();
 }
 return {
  unlock(){try{if(!ctx){const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;ctx=new Audio();ctx.onstatechange=play;}ctx.resume().then(play).catch(()=>{});}catch{}},
  start(){wanted=true;play();},
  stop(){wanted=false;if(loop){loop.stop();loop.disconnect();loop=null;}}
 };
}
