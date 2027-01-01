// Polite, serial traffic pacing. No background polling or retries.
// Delay is measured from completion of each network request, even cancelled ones.
const abortError=signal=>signal?.reason??new DOMException('Aborted','AbortError');
export function sleep(ms,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(abortError(signal));return;}
  const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(abortError(signal));};
  const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);
  signal?.addEventListener('abort',stop,{once:true});
 });
}
export class RequestPacer{
 constructor({min=3000,max=10000,batch=50,rest=350000,random=Math.random,now=Date.now,wait=sleep}={}){
  Object.assign(this,{min,max,batch,rest,random,now,sleep:wait});
  this.nextAt=0;this.blockedUntil=0;this.count=0;this.batchRest=false;
 }
 async before(signal,onWait=()=>{}){
  if(signal?.aborted)throw abortError(signal);
  const blocked=this.blockedUntil-this.now();
  if(blocked>0)throw Error('12306 请求冷却中，请至少 '+Math.ceil(blocked/1000)+' 秒后再手动查询。');
  while(this.nextAt>this.now()){
   const ms=this.nextAt-this.now();
   onWait({ms,batchRest:this.batchRest});
   await this.sleep(ms,signal);
   if(signal?.aborted)throw abortError(signal);
  }
 }
 finish(){
  this.count++;
  this.batchRest=this.batch>0&&this.count%this.batch===0;
  const interval=Math.floor(this.min+this.random()*(this.max-this.min));
  this.nextAt=this.now()+interval+(this.batchRest?this.rest:0);
 }
 block(retryAfter){
  // Respect explicit server cooldown; never retry automatically.
  const seconds=typeof retryAfter==='string'&&/^\d+$/.test(retryAfter)?Number(retryAfter)*1000:Date.parse(retryAfter??'')-this.now();
  this.blockedUntil=Math.max(this.blockedUntil,this.now()+Math.max(60000,Number.isFinite(seconds)?seconds:0));
 }
}
