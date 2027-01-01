# 沿途余票 · Desktop

由本仓库 `extensions/12306` 的沿途票务思路演进而来。独立 Tauri 2 桌面应用（Rust + 系统 WebView，不打包 Chromium 和 Node.js），不依赖 Chrome 插件。旧插件不做改动。

## 本地运行

安装 Node.js 22+、Rust stable 和 [Tauri 平台依赖](https://v2.tauri.app/start/prerequisites/) 后：

```sh
cd desktop
npm ci
npm start
npm test
npm run package
```

输入上海、南京和乘车日期，支持选择全城或实际车站。点击查询后，先显示直达车次（含暂无票的车次），读取每趟车的完整经停站，再逐站查询实际出发车站到所有后续站点的余票（含目的地之后）。右侧显示席别、到站时间、相对目的地的位置，左侧可筛选短区间有票车次。相同站对仅查询一次并复用结果，全部网络请求串行执行，每次响应结束后随机等待 3–10 秒，每 50 次请求额外休息 350 秒；取消或重新开始不会重置节奏。遇到限流至少冷却 60 秒并尊重 Retry-After，不自动重试；支持取消、保留部分结果。没有查到车次不等于售罄，界面分别显示。对官方响应中出现的限流、验证或格式异常停止，不绕过。

数据源为 12306 官方公开查询页面与沿途经停站数据；车站字典来自 ecojust/let-s-go 的车站表快照。官方接口可能变动/限制访问，云端遇到网页响应而不是余票 JSON，**尚未进行真实余票完整验收**。本应用不预订、支付或登录，不保证短票可续乘；请以官方购票和补票规定为准。

macOS/Windows/Linux 可通过本地打包生成应用；GitHub Actions 构建 macOS arm64 的 ZIP 和 Windows x64 的 NSIS 安装程序。macOS 使用系统 WKWebView，Windows 使用 WebView2。预览版未公证。HTTP 插件仅允许访问 12306 的指定查询路径，不加载外部网页。
