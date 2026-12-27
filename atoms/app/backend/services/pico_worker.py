"""仅由 pico_task 以隔离模式启动。JS 无 Python 回调，返回值限固定状态。"""
import importlib.util
import json
from pathlib import Path
import resource
import os
import sys

ROOT = Path(__file__).parent
# -I -S 隔离启动，只加入可信 worker 文件所在目录。
sys.path.append(str(ROOT))
from pico_assets import trusted
from pico_kernel import lock_down


def restrict(limits):
    for kind, cap in [(resource.RLIMIT_AS, limits['processMiB'] << 20),
                      (resource.RLIMIT_STACK, limits['processStackMiB'] << 20),
                      (resource.RLIMIT_CPU, limits['processCpuSec']),
                      (resource.RLIMIT_CORE, 0), (resource.RLIMIT_FSIZE, 0),
                      (resource.RLIMIT_NOFILE, limits['fds']), (resource.RLIMIT_NPROC, 0)]:
        _, hard = resource.getrlimit(kind)
        cap = cap if hard == resource.RLIM_INFINITY else min(cap, hard)
        resource.setrlimit(kind, (cap, cap))


def run():
    limits, program = json.load(sys.stdin)
    restrict(limits)
    spec = importlib.util.spec_from_file_location('_quickjs', sys.argv[1])
    native = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(native)
    ctx = native.Context()
    ctx.set_memory_limit(limits['heapMiB'] << 20)
    ctx.set_max_stack_size(limits['stackKiB'] << 10)
    ctx.set_time_limit(limits['cpuMs']/1000)
    react = program['framework'] == 'react'
    scripts = [trusted(name) for name in (('react.js', 'ssr.js') if react else ('pico_dom.js',))]
    dom = '' if react else json.dumps(program['nodes'])
    kernel = lock_down()
    os.write(1, kernel.encode('ascii') + b':')
    ctx.eval('globalThis.self=globalThis.window=globalThis;let saved=null;window.pico={load:()=>saved,save:v=>{saved=JSON.parse(JSON.stringify(v))}};')
    if react:
        for script in scripts:
            ctx.eval(script)
        ctx.eval('Object.freeze(React); Object.freeze(ReactDOMServer);')
    else:
        ctx.eval('const domData='+dom+';')
        ctx.eval(scripts[0])
    ctx.eval('globalThis.eval=globalThis.Function=undefined;')
    try:
        if react:
            # 只接受整个源文件恰好是 App 定义；在调用组件前比对引擎解析出的函数源码。
            source = program['app'].strip()
            ctx.eval('const picoSourceOf=(function(){}).toString.call.bind((function(){}).toString);')
            ctx.module('"use strict";\n'+source+'\n;globalThis.__picoApp=App;')
            if ctx.eval('picoSourceOf(globalThis.__picoApp)') != source:
                return 'exception'
            valid = ctx.eval('ReactDOMServer.renderToString(React.createElement(globalThis.__picoApp)).trim().startsWith("<")')
            if not valid:
                return 'exception'
        else:
            for script in program['scripts']:
                ctx.eval(script)
            ctx.eval('document.dispatchEvent({type:"DOMContentLoaded"});window.dispatchEvent({type:"load"});')
        for _ in range(64):
            if not ctx.execute_pending_job():
                return 'ok'
        return 'limit'
    except native.JSException as error:
        reason = str(error).split('\n', 1)[0]
        if reason == 'InternalError: interrupted':
            return 'timeout'
        if 'out of memory' in reason or 'stack overflow' in reason:
            return 'limit'
        return 'exception'
    except (ValueError, OverflowError, SystemError, MemoryError):
        return 'limit'


if __name__ == '__main__':
    try:
        result = run()
        os.write(1, result.encode('ascii'))
        os._exit(0 if result == 'ok' else 1)
    except BaseException:
        os._exit(2)
