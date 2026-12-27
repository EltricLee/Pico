# Atoms 部署（v9 私有候选）

此分支保留已在 Atoms 私有预览完整验证的业务代码。生产部署曾因隔离 worker 启动前失败而回退，详见 [RETEST-V9.md](../RETEST-V9.md)。

将 app 下业务源码覆盖到官方 Atoms Vite + FastAPI 模板，保留官方 SDK 与服务端 AI 服务、配置注入，使用 app/frontend/package.json 与 pnpm-lock.yaml、两份后端 requirements；不得上传平台默认凭据、认证或其他内部脚手架。在官方 AIHubService.gentxt 异常分支将上游例外正文日志换成固定文本（见补丁）。应用原路由白名单补丁，其他模板路由不开放。

后端 worker 依赖 CPython 3.10–3.12 Linux x86_64 QuickJS 1.19.4、内核 seccomp，其他架构/环境明确拒绝执行。React/ReactDOMServer 18.3.1 与 DOM 适配源码内嵌并校验摘要；原始文件及许可证保留。

测试（在已有依赖的官方模板、Linux x86_64）：
- `cd app/backend && python -m unittest test_pico`（不连模型）
- `python check_pico_package.py`（从 PyPI 取固定 wheel 封装测试；需联网）
- `cd ../frontend && pnpm install --frozen-lockfile && pnpm build`
- 后端 `python pico_regression.py`（需要 Playwright Python 和 Chromium，测试固定数据，不调用模型）
- 私有预览与生产必须分别访问 /api/v1/sandbox/status 确认实际 ok/reaped/禁网/禁文件以及 modelReady，再完成真模型生成和续改，不把开发测试当生产。
