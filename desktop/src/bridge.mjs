import {RailAPI,scan,resolveStation,stationOptions,dateCN} from './rail.mjs';
export function createRailBridge(fetcher,openOfficial){
 let active=null,listener=()=>{};
 return {
  stations:async()=>({options:stationOptions(),today:dateCN()}),
  listen:fn=>{listener=fn;return()=>{if(listener===fn)listener=()=>{};};},
  cancel:async()=>active?.abort(),
  official:async()=>openOfficial(),
  start:async args=>{
   if(active)return {error:'已有查询正在进行'};
   const controller=new AbortController();active=controller;
   try{
    await scan(new RailAPI(fetcher),{from:resolveStation(args?.from),to:resolveStation(args?.to),date:String(args?.date??'')},event=>listener(event),controller.signal);
    return {ok:true};
   }catch(err){
    const text=controller.signal.aborted?'已停止，保留已查询结果。':String(err?.message??err);
    listener({type:controller.signal.aborted?'cancelled':'error',text});
    return {error:text};
   }finally{active=null;}
  }
 };
}
