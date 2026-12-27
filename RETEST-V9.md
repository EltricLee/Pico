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

## 生产兼容性诊断补充

在不修改原 v6 生成入口的诊断版上线固定非用户代码探针，生产实际报告 CPython 3.13.11、x86_64；QuickJS-NG abi3 固定包元数据、扩展、worker、解释器均存在，但 `status=unavailable`、`stage=kernel-unavailable`、`cleanup=reaped`。这是生产隔离失败的实际阶段，不能把语言沙箱当内核沙箱。原 Demo 继续保留旧版生成行为。正在验证以独立 WASM guest 为实际安全边界的生产兼容方案；验证通过之前不能声称已经上线新版。
