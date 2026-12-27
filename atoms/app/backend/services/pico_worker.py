"""仅运行两个内置样例，不读取请求、环境变量或标准输入。"""
import importlib.util
import os
from pathlib import Path
import resource
import sys


def restrict():
    for kind, cap in ((resource.RLIMIT_AS, 128 << 20), (resource.RLIMIT_STACK, 4 << 20),
                      (resource.RLIMIT_CPU, 1), (resource.RLIMIT_CORE, 0),
                      (resource.RLIMIT_FSIZE, 0), (resource.RLIMIT_NOFILE, 16),
                      (resource.RLIMIT_NPROC, 0)):
        _, hard = resource.getrlimit(kind)
        cap = cap if hard == resource.RLIM_INFINITY else min(cap, hard)
        resource.setrlimit(kind, (cap, cap))


def run():
    restrict()
    sys.path.append(str(Path(__file__).parent))
    from pico_assets import trusted
    from pico_kernel import lock_down
    scripts = [trusted(name) for name in ('react.js', 'ssr.js')]
    os.write(1, b'assets:')
    spec = importlib.util.spec_from_file_location('_quickjs', sys.argv[1])
    native = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(native)
    ctx = native.Context()
    ctx.set_memory_limit(24 << 20)
    ctx.set_max_stack_size(512 << 10)
    ctx.set_time_limit(0.6)
    os.write(1, b'binding:')
    lock_down()  # 只有 socket 和 open 都实测 EPERM 才会返回。
    os.write(1, b'blocked:')
    ctx.eval('globalThis.self=globalThis.window=globalThis;')
    for script in scripts:
        ctx.eval(script)
    ctx.eval('Object.freeze(React);Object.freeze(ReactDOMServer);globalThis.eval=globalThis.Function=undefined;')
    if sys.argv[2] == 'normal':
        output = ctx.eval('ReactDOMServer.renderToString(React.createElement(function App(){return React.createElement("b",null,React.useState(42)[0])}))')
        if output == '<b>42</b>':
            os.write(1, b'ok')
    elif sys.argv[2] == 'timeout':
        ctx.set_time_limit(0.05)
        try:
            ctx.eval('ReactDOMServer.renderToString(React.createElement(function App(){for(;;){}}))')
        except native.JSException as error:
            if str(error).splitlines()[0] == 'InternalError: interrupted':
                os.write(1, b'timeout')


if __name__ == '__main__':
    try:
        os.write(1, b'start:')
        run()
    except BaseException:
        os._exit(2)
    os._exit(0)
