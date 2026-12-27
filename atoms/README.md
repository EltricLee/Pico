# Atoms 部署（正式 v13）

本目录的业务文件来自正式 v13 项目归档，叠加到官方 Atoms Vite + FastAPI 模板；不分发平台内部模板或凭据。使用 frontend/package.json、pnpm-lock.yaml，backend/requirements.txt 与 requirements.default；保留官方 SDK/AI 服务/配置注入。应用路由白名单和固定异常日志补丁，不开放其他模板业务端点。

生产依赖 CPython >=3.11 Linux x86_64、固定校验的 QuickJS-rs 0.4.0 和 Wasmtime 51.0.0；生产验证环境 Python 3.13.11。pico_execution.py 管理独立短命 worker，pico_wasm_worker.py 配置 Wasmtime Store 及无宿主能力的 WASI，pico_run.py 执行 SSR 或 DOM 子集；不回退到裸宿主执行。开发兼容路径受开发环境、Python 3.10、非 Lambda 及真实 seccomp 检查约束。React 18.3.1 / ReactDOMServer 与 DOM 适配源码内嵌并校验摘要，许可证保留。

在官方模板、目标 Linux 环境安装固定依赖并构建前端：`cd app/frontend && pnpm install --frozen-lockfile && pnpm build`。后端 `python pico_regression.py` 使用固定模型响应，需要 Playwright Python + Chromium 与已有前端 dist。固定探针 GET /api/v1/sandbox/wasm-status 必须实际返回 ok/wasm/reaped，且 network/filesystem/hostAPI not-exposed，不消耗模型额度。旧 /api/v1/sandbox/status 仅用于 native 兼容诊断，在 Lambda 上 kernel-unavailable，不是生产通过标准。

[详细 v13 验收](../RETEST-V13.md)。该归档的业务源码不包含 Atoms 通用认证、令牌交换、日志、凭据；使用平台官方模板运行。