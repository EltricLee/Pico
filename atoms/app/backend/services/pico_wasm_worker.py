"""只在短命的隔离解释器中运行；固定输入，无源代码参数。"""
import hashlib
import os
from pathlib import Path
import resource
import sys
import time

MIB = 1 << 20
PINS = {
    'wasmtime': 'f5717c895f96cd3c504189dde54a6655825c102dc859114d1568e18aef25d0b8',
    'quickjs_rs': 'b48b432784395125210e74755ce976a5812ae7805a981e9f4b90056e0c01a8e3',
}


def limit(kind, value):
    _, hard = resource.getrlimit(kind)
    cap = min(value, hard) if hard != resource.RLIM_INFINITY else value
    resource.setrlimit(kind, (cap, cap))


def packages():
    # 不加载 site、.pth 或父进程的应用代码；只接受固定轮包中的代码与二进制。
    for name, directory in zip(PINS, sys.argv[1:3], strict=True):
        root = Path(directory) / name
        digest = hashlib.sha256()
        for file in sorted(root.rglob('*')):
            if file.suffix in ('.py', '.wasm', '.so'):
                digest.update(str(file.relative_to(root)).encode() + b'\0' + hashlib.sha256(file.read_bytes()).digest())
        if digest.hexdigest() != PINS[name]:
            raise ValueError
    import importlib.util
    for name, directory in zip(PINS, sys.argv[1:3], strict=True):
        spec = importlib.util.spec_from_file_location(name, Path(directory) / name / '__init__.py')
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)


def configure():
    import wasmtime as w
    from quickjs_rs import _wasmtime, _engine
    config = w.Config()
    config.parallel_compilation = False
    config.memory_init_cow = False
    config.memory_reservation = 48 * MIB
    config.memory_reservation_for_growth = 0
    config.memory_guard_size = 2 * MIB
    config.cranelift_opt_level = 'none'
    engine = w.Engine(config)
    _wasmtime._SHARED_ENGINE = engine

    # 0.4.0 默认继承 stdout/stderr。丢弃传入配置，改用没有继承项和预打开目录的空配置。
    class LimitedStore(w.Store):
        def set_wasi(self, ignored):
            self.set_limits(memory_size=48 * MIB, instances=2, memories=1)
            super().set_wasi(w.WasiConfig())

    w.Store = LimitedStore
    artifact = _engine._quickjs_artifact()
    allowed = {'clock_time_get', 'random_get', 'environ_get', 'environ_sizes_get',
               'fd_close', 'fd_fdstat_get', 'fd_seek', 'fd_write', 'proc_exit'}
    imports = {(i.module, i.name) for i in artifact.module.imports}
    expected = {('wasi_snapshot_preview1', key) for key in allowed}
    expected.update(('env', key) for key in ('host_interrupt', 'host_call', 'host_module_normalize', 'host_module_load'))
    if imports != expected:
        raise RuntimeError
    # 仅运行时中断轮询需要 Python；其他 env 导入一律陷阱，不转发给 Python。
    traps = w.Module(engine, '''(module
      (func (export "host_call") (param i32 i32 i32 i32 i32) (result i32) unreachable)
      (func (export "host_module_normalize") (param i32 i32 i32 i32 i32) (result i32) unreachable)
      (func (export "host_module_load") (param i32 i32 i32) (result i32) unreachable))''')

    def instantiate(store, module):
        if not isinstance(store, LimitedStore) or module is not artifact.module:
            raise RuntimeError
        local = w.Linker(engine)
        local.define_wasi()
        local.define(store, 'env', 'host_interrupt', artifact.linker.get(store, 'env', 'host_interrupt'))
        local.define_instance(store, 'env', w.Instance(store, traps, []))
        return local.instantiate(store, module)

    artifact.linker.instantiate = instantiate


# 固定 0.4.0 的完整全局名称集合；包括语言内建、编解码、微任务和时钟。
GLOBALS = 'AggregateError,Array,ArrayBuffer,AsyncDisposableStack,BigInt,BigInt64Array,BigUint64Array,Boolean,DOMException,DataView,Date,DisposableStack,Error,EvalError,FinalizationRegistry,Float16Array,Float32Array,Float64Array,Function,Infinity,Int16Array,Int32Array,Int8Array,InternalError,Iterator,JSON,Map,Math,NaN,Number,Object,Promise,Proxy,RangeError,ReferenceError,Reflect,RegExp,Set,SharedArrayBuffer,String,SuppressedError,Symbol,SyntaxError,TypeError,URIError,Uint16Array,Uint32Array,Uint8Array,Uint8ClampedArray,WeakMap,WeakRef,WeakSet,atob,btoa,decodeURI,decodeURIComponent,encodeURI,encodeURIComponent,escape,eval,globalThis,isFinite,isNaN,parseFloat,parseInt,performance,queueMicrotask,undefined,unescape'


def restrict():
    limit(resource.RLIMIT_CPU, 6)
    limit(resource.RLIMIT_AS, 1024 * MIB)  # 虚拟地址上限，不是 RSS。
    limit(resource.RLIMIT_CORE, 0)
    limit(resource.RLIMIT_FSIZE, 0)
    limit(resource.RLIMIT_NOFILE, 48)


def run():
    restrict()
    packages()
    os.write(1, b'P')
    configure()
    os.write(1, b'E')
    import quickjs_rs as js
    sys.path.append(str(Path(__file__).resolve().parent))
    from pico_assets import trusted
    with js.Runtime(memory_limit=24 * MIB) as rt:
        with rt.new_context(timeout=0.5) as a, rt.new_context(timeout=0.5) as b:
            instances = list(rt._engine_rt._instances)
            if len(instances) != 2 or instances[0].store is instances[1].store:
                return
            for ctx in (a, b):
                if ctx._host_registry or ctx.eval('Object.getOwnPropertyNames(globalThis).sort().join(",")') != GLOBALS:
                    return
            a.eval('globalThis.marker=42;Object.prototype.localOnly=1;globalThis.self=globalThis.window=globalThis;void 0;')
            if not b.eval('typeof marker==="undefined" && !({}).localOnly'):
                return
            os.write(1, b'I')
            for name in ('react.js', 'ssr.js'):
                a.eval(trusted(name) + '\n;void 0;')
            if a.eval('ReactDOMServer.renderToString(React.createElement(function App(){return React.createElement("b",null,React.useState(marker)[0])}))') != '<b>42</b>':
                return
            os.write(1, b'R')
        with rt.new_context(timeout=0.5) as mem:
            try:
                mem.eval('new ArrayBuffer(32*1024*1024);void 0')
            except js.MemoryLimitError:
                os.write(1, b'M')
            else:
                return
        with rt.new_context(timeout=0.05) as slow:
            try:
                slow.eval('for(;;){}')
            except js.TimeoutError:
                os.write(1, b'T')
            else:
                return
        # 固定挂起场景：父进程必须实测墙钟截止后 kill + wait。
        time.sleep(30)


if __name__ == '__main__':
    try:
        run()
    except BaseException:
        os._exit(2)
    os._exit(1)
