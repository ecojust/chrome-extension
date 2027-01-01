const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('rail',{stations:()=>ipcRenderer.invoke('stations'),start:args=>ipcRenderer.invoke('scan',args),cancel:()=>ipcRenderer.invoke('cancel'),official:()=>ipcRenderer.invoke('official'),listen:fn=>{const cb=(_,v)=>fn(v);ipcRenderer.on('scan:event',cb);return()=>ipcRenderer.removeListener('scan:event',cb);}});
