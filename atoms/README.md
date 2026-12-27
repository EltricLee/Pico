# Atoms 部署接入

此目录包含已集成到 Atoms 项目的 Pico 自有业务源码；不再分发平台通用脚手架、日志、身份认证实现或默认密钥。独立 Node.js 版本位于仓库根目录，可直接运行。

在 Atoms 官方 Vite + FastAPI 项目中，保留官方 SDK 和原生 AI 服务模块。将 app 下的 Pico 业务文件按原相对路径覆盖；客户端 SDK 由 `@metagptx/web-sdk` 提供，服务端 `AIHubService`、`GenTxtRequest`、`ChatMessage` 由官方 AI 模板提供，模型凭据由平台注入。不能将这些凭据放到仓库。

部署安全配置：后端自动路由发现仅注册 `routers.generate`（保留框架健康检测），避免公开未使用的通用 AI、存储或认证接口。请应用 `app/backend/pico-route-allowlist.patch` 或按其中逻辑调整官方模板；生成路由含 40 次/UTC 日/进程的限额及单并发、85 秒超时、无自动重试。该限额不跨实例及重启持久化，需要平台硬预算配合。

通过独立浏览器验证在线首页、非模板生成、追问修改、状态持久化和导出。详见根目录验证记录。
