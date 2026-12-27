# Pico · React 与后端隔离复测候选（Atoms v9）
 
**状态**：私有预览端到端实测通过，曾发布到生产，但生产 Lambda 固定自检在 worker 启动前失败，已按回退计划恢复旧公开 Demo。此分支仅作为复测候选，不能宣称其沙箱已经上线。主分支与当前公网版本仍为原 v6 行为。

## 后端
每次生成将实际生成程序交给独立短命 QuickJS 1.19.4 worker，清空环境、不暴露宿主回调；Linux no_new_privs + seccomp 白名单，网络 socket 和打开文件经真实探针确认 EPERM，过滤失败即拒绝执行，不回退到宿主执行。JS 堆 24 MiB、栈 512 KiB、CPU 600 ms、墙钟 2000 ms、进程内存 128 MiB、进程 CPU 1 秒、栈 4 MiB、FD 16；父进程 kill/wait 回收。每个版本记录 taskId、模式、状态、限制、耗时、退出/回收，无请求正文或凭据。React 执行真实 SSR；HTML 执行受限 DOM 初始化；浏览器仍有 CSP 和 sandbox iframe。此方案非完整 OS 容器、非完整浏览器自动化。
 
## React
选择 React 或在需求中指定 React，真实 React 18.3.1 的 App.js（React.createElement + hooks）及 CSS 源码，继承 framework 与上版结构；实际本地打包 ReactDOM 预览。支持 ZIP 工程导出（锁定 React、ReactDOM、Vite）、独立 HTML 导出及查看文件。状态仍由 IndexedDB 和现有 window.pico 桥保留。
 
## 实际验收
- 私有 v9 实际生成 2048，移动合并得 4 分；追问更改暮色主题，生成 v2，刷新仍保留 4 分与最高分 4。React 源码可查看。
- 两条独立任务 a5c6864a44932e7123c9e35de72a7aac（57.55 ms）、261969b4ea0642a2b0c868becfebfb41（56.4 ms）均 socket:EPERM、open:EPERM、status ok、exit 0、cleanup reaped。
- 私有真实 HTML 晚间待办生成成功（DOM 子集 ok，46.87 ms）；固定输入的浏览器测试覆盖待办新增、刷新、恢复、续改及旧 HTML 恢复。
- 11 项隔离测试、4 项错误分类测试通过；固定 React 2048 改版及导出 ZIP 解包并构建、独立 HTML 交互通过。100 ms 父进程强制超时测试实际 103.46 ms，退出 -9，回收完成。
- 私有固定自检 build pico-kernel-1.0.1、modelReady true、libseccomp、47.91 ms、ok、reaped。
- 生产同一 build 返回 task 622d69a94f8a082419bc6bdc2a91f0cf、modelReady true、status unavailable、cleanup not-started、elapsed 0.4 ms，说明启动隔离进程前失败，具体原因未确认。旧 Demo 已恢复并实际生成计数器。

## 部署边界
在 Atoms 模板中应用 `atoms/app/` 的业务文件、依赖清单和路由白名单补丁。平台 AI 服务的异常日志使用固定文本，不记录上游正文。生产必须先通过 GET /api/v1/sandbox/status 再用新代码接入生成。该接口执行固定测试，30 秒每进程限频，不接受用户代码、不调用 AI。主目录 Node 工作台是早期独立 HTML 实现；此候选新增功能只在 atoms/app 中。平台通用 auth、token 交换、日志、凭据和完整模板不包含在公开仓库。


---

## 既有 v6 历史验证

# Pico · 验证记录（2026-12-27）

## 当前实现与验收范围

Pico 是基于自然语言的单页应用生成工作台。既有本地模板与源码编辑器保留，云端私有预览接入 Atoms Cloud 的 deepseek-v4-flash。模型生成接口为 POST /api/generate，请求包含 prompt 和 previous；成功返回 title、summary、html。主要联调在私有预览环境完成；公网验证另行记录，不把开发预览当作正式公网 Demo。

## 验证结果

| 场景 | 依据 | 结果 |
|---|---|---|
| Node 本地自动化 | Node.js 24.19.0，npm test，28 项 | 通过 |
| v3 工作台整合 | Atoms 构建报告、实际进入画廊与模板工作台 | 通过 |
| 待办模板交互 | 完成进度 3/5 → 4/5 | 通过 |
| 待办预览刷新 | 刷新后保持 4/5 | 通过 |
| v3 真实模型生成 | 前端报缺少完整 HTML；未保存错误版本 | 已发现问题 |
| v4 修复 | 单个 atoms.js 适配器变更，增加 SDK 响应形态与错误处理；无自动重试 | 构建通过 |
| v4 真模型新建 | 自然语言生成非模板分组积分牌 | 通过 |
| 添加队伍和排序 | Blue、Red 初始 0；Red 加 1 后排序第一 | 通过 |
| 加减分与持久化 | 加减后刷新，Red 1、Blue 0 | 通过 |
| 第二轮真实模型修改 | 添加撤销按钮，v1 → v2，已有两队及积分保留 | 通过 |
| 撤销与刷新 | Red 1→2→撤销→1，再刷新仍保持 | 通过 |
| 历史版本 | 回看 v1 显示只读提示和原功能；返回 v2 保留数据 | 通过 |
| v4 HTML 下载 | 分组积分牌 HTML 下载完成，8,100 字节 | 通过 |

## 取舍与边界

- 本地模板不消耗模型额度；真实模型生成发送需求和上一版源码，不主动发送用户在应用中录入的独立状态。
- 预览在 sandbox=allow-scripts 的 iframe 中执行，CSP 限制网络，消息校验后保存 JSON 状态。服务端不执行生成的程序。导出后的独立 HTML 需在可信环境中使用。
- Atoms 适配器保留单次请求、超时、取消与安全错误提示。不因错误自动再调用模型。后端有文档完整性校验和请求并发限制。
- 不同预览域和浏览器的 IndexedDB 数据不自动迁移，历史状态与源代码独立。
- 本地源码 ZIP 为 Node 工作台和 Atoms 前端接入清单，可运行本地模板与自动测试；Atoms 平台工程已私有备份。公开仓库 atoms/app/ 仅包含实际 Pico 业务代码和原生 SDK 接入所需文件，平台模板由官方环境提供。离线版仅支持本地模板，不等同于真实模型服务。
- 公开部署须额外核验匿名访问、实际生成与额度限制；平台级钱包是跨实例成本边界。未向招聘方提交文档。


## 公网正式版 v6 验收（2026-12-27）

- [正式线上 Demo](https://1aifywe.pub.atoms.world)，At​oms 显示在线及已是最新，另一个浏览器无需登录即可打开。
- v5 首次上线发现 `/api/generate` 被生产路由当作前端路径；v6 将 SDK 调用映射到 `/api/v1/generate`。重新部署后实际真实模型生成成功，无额外自动重试。
- 输入库存计数牌需求，生成 v1，添加 Pico Demo、加量两次，总库存变为 2。整页刷新后物品与数量保持。
- 追问增加名称搜索，生成 v2，物品和数量保持为 2；输入不匹配文本显示无匹配项，清除后整页刷新仍保留物品及数量。以上两次请求均为公网测试。
- 根目录 `npm test` 28/28 通过（包含生产 API 路径断言）。公开仓库仅含业务源码、独立 Node 实现与 Atoms 接入说明，不含平台通用脚手架及日志。未向招聘方提交。
