import {app,BrowserWindow,ipcMain,net,shell} from 'electron';
import {fileURLToPath} from 'node:url';
import {RailAPI,scan,bundledStations,resolveStation,dateCN,stationOptions} from './rail.mjs';
let active=null;
function create(){
 const win=new BrowserWindow({width:1280,height:850,minWidth:900,minHeight:620,title:'沿途余票',backgroundColor:'#f4f6fa',webPreferences:{preload:fileURLToPath(new URL('./preload.cjs',import.meta.url)),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.loadFile(fileURLToPath(new URL('./index.html',import.meta.url)));
 win.on('closed',()=>active?.abort());
}
app.whenReady().then(create);app.on('window-all-closed',()=>app.quit());
ipcMain.handle('stations',()=>({options:stationOptions(bundledStations),today:dateCN()}));
ipcMain.handle('cancel',()=>active?.abort());
ipcMain.handle('official',()=>shell.openExternal('https://www.12306.cn/'));
ipcMain.handle('scan',async(e,args)=>{
 if(active)return {error:'已有查询正在进行'};
 let from=resolveStation(args?.from),to=resolveStation(args?.to);
 const controller=new AbortController();active=controller;
 const emit=event=>{if(!e.sender.isDestroyed())e.sender.send('scan:event',event);};
 try{await scan(new RailAPI((url,options)=>net.fetch(url,options)),{from,to,date:String(args?.date??'')},emit,controller.signal);return {ok:true};}
 catch(err){emit({type:controller.signal.aborted?'cancelled':'error',text:controller.signal.aborted?'已停止，保留已查询结果。':err.message});return {error:err.message};}
 finally{active=null;}
});
