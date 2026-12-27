# Pico v13 正式版复测（2026-12-27）
正式 Demo：https://1aifywe.pub.atoms.world/
生产固定自检：https://1aifywe.pub.atoms.world/api/v1/sandbox/wasm-status
## 三项反馈逐项完成
1. 后端沙箱：生产实际使用 QuickJS-rs 0.4.0 / Wasmtime 51.0.0，独立短命 worker + 每任务独立 WASM instance。24 MiB JS 堆、48 MiB 线性内存、单次求值500ms、父进程墙钟9s、CPU6s、虚拟地址空间1024MiB（不是RSS）、48 fd。空 WASI 配置、无宿主函数/模块加载、无网络/文件能力，失败关闭。固定探针实际返回 status ok, isolation wasm, contexts isolated, reactSSR ok, memory limited, timeout interrupted, wallTimeout true, killed true, cleanup reaped, network/filesystem/hostAPI not-exposed。不是 OS 容器，也不声称内核禁网。
2. 真实 React：线上真实模型生成精简版2048；左移、上移合并得4分，最高分4。真实续改标题及深色主题“暮色2048”，v2；整页刷新保持4分、最高分4、棋盘及四方向按钮。真实 React 18.3.1 组件（App.js + CSS）、分文件源码与 ZIP 导出按钮。固定输入的工程 ZIP 解包并构建成功、独立 HTML 交互通过。
   - v1 task b91e47df65acd6e95c3ce9544127c458, 6374.79ms
   - v2 task f7ec0719c14a36d394112acd1a43602e, 1392.36ms
   - 均 mode React 18.3.1 SSR, isolation wasm, engine quickjs-rs 0.4.0 / Wasmtime 51.0.0, status ok, exit 0, cleanup reaped, network/filesystem/hostAPI not-exposed, killed false, timeout false。
3. 原待办：线上真模型生成晚间待办清单 v1（DOM子集 ok 1377.32ms）。添加 QA1827 并勾选，整页刷新完成1/1；真模型改“今晚计划”v2且保持勾选；恢复 v1 为 v3，数据保持；真模型续改“晚间复验清单”v4，整页刷新标题和勾选均正确；删除 QA1827，整页刷新显示0/0。
## 固定输入额外回归
在 CPython3.13.11 Linux x86_64 用实际 API 处理器和固定模型结果测试（非计费真实模型）：React SSR 1016ms、续改1035ms、HTML DOM初始化1085ms、无限循环timeout1555ms、超额内存limit1040ms、抛错exception1058ms，六任务均回收。独立任务不串状态；WASM 固定探针强杀、回收、限频和额度拒绝；浏览器固定输入验证真实 React 计分、二次修改、刷新、失败不提交、旧HTML恢复、待办恢复与续改、ZIP解包构建、独立HTML交互。类型/Lint/构建通过。
## 边界
旧 v9 原生 QuickJS+seccomp 私有验证通过，但生产 Python3.13.11 / x86_64 实际 kernel-unavailable；先回退，后采用 WebAssembly guest 作隔离边界，生产 v12 固定探针验证通过，v13 接回真生成。已下载正式 v13 项目归档并按实际归档核对、同步 Pico 自有业务文件；归档 SHA-256：`964f0c8e163680f0c4d91fae70273278e6c7fac2a0546b1975668c2d568d83eb`。未上传完整平台模板、认证/凭据、日志及私有归档。GitHub 提交不等于 Atoms 构建标识。无充值；原每进程每日上限40、一次操作一次模型调用保留。跨浏览器/设备数据不自动同步，DOM子集与SSR不是完整浏览器，不执行任意后端服务。