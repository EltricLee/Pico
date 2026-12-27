# Pico · v13 验收记录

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

---

## v6 历史验证（非当前生产实现）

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
