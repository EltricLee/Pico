# Atoms 工作台接入（正式 v13）

当前公网 v13 使用生产 WebAssembly 运行时与真正 React 生成；[复测记录](RETEST-V13.md)、[部署说明](atoms/README.md)。v9 原生 seccomp 兼容性失败只作为[历史记录](RETEST-V9.md)。

旧的 atoms-build.js 是根目录 Node/HTML 接入包，不包含 v13 React 和后端沙箱。