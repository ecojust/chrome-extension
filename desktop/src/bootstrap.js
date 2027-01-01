import {fetch} from '@tauri-apps/plugin-http';
import {openUrl} from '@tauri-apps/plugin-opener';
import {createRailBridge} from './bridge.mjs';
// Only browser fixture tests inject a bridge. Production runs in Tauri WebView.
if (!window.rail) window.rail=createRailBridge(
 (url,options)=>fetch(url,{...options,maxRedirections:0,connectTimeout:15000}),
 ()=>openUrl('https://www.12306.cn/')
);
import('./ui.js');
