import {fetch} from '@tauri-apps/plugin-http';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {openUrl} from '@tauri-apps/plugin-opener';
import {createRailBridge} from './bridge.mjs';
// Only browser fixture tests inject a bridge. Production runs in Tauri WebView.
if (!window.rail) {window.rail=createRailBridge(
 (url,options)=>fetch(url,{...options,maxRedirections:0,connectTimeout:15000}),
 ()=>openUrl('https://www.12306.cn/')
);
window.rail.raiseAlert=async()=>{const w=getCurrentWindow();await w.show();await w.unminimize();await w.maximize();await w.setFocus();};}
import('./ui.js');
