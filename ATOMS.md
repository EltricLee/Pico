# Atoms 工作台接入

在 pico 目录下用 Node.js 24 运行 `node atoms-build.js`，生成上一级目录的 Pico-frontend.txt。可通过第一个参数指定输出文件。文本内容为 UTF-8 的 JSON 对象，键为相对于 Vite 前端根目录的文件路径，值为完整源码。仅包含 index.html 和 src/pico 下的九个文件，图标已内联。脚本不联网，不上传。

## 运行条件

- 目标为已有 Atoms SDK 和后端路由的 Vite 工程。客户端由 `@/lib/api` 导出 client。接入层使用 client.apiCall.invoke 调用 POST /api/v1/generate（适配运行时原 `/api/generate` 请求；正式 Lambda 仅转发 `/api/v1/` 路径），传入 prompt 和 previous，从 response.data 读取 title、summary、html。
- 在已有工程的独立版本中保留旧入口，再应用前端清单。需要保留项目的 SDK、Vite 别名和平台插件。勿把清单当作网页或直接公开在静态目录。部署前应重新核对项目级权限与运行额度。
- 业务界面入口为 src/pico/main.js。SDK 的请求超时为 95 秒，错误映射为简短提示，取消后忽略迟到的响应。停止等待不保证上游停止计费。
- Atoms 适配层只在该工程内生效。原生 Node 模式仍由服务端的 PICO 前缀配置控制。下载或复制 Atoms 项目文件不会产生可供其他服务使用的 API 密钥。
- Atoms 原型与完整工作台的本地存储格式不同。原型生成的 HTML 可用首页加号导入，旧的对话、历史版本和计分数据不会一起导入。

## 验收

执行 `npm test` 检查本地逻辑。云端联调须从完整工作台的「Atoms AI」模式执行一次非模板生成与一次追问，检查预览可操作、版本和数据持久化以及导出。只打开画廊无法验证模型是否工作。