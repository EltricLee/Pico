"""单次脚本验证，所有输入来自限长匿名管道。只输出固定字节。"""
import importlib.util
import json
import os
from pathlib import Path
import sys

sys.path.append(str(Path(__file__).resolve().parent))
from pico_assets import trusted


def scripts(program):
    yield '''globalThis.self=globalThis.window=globalThis;
    (()=>{let value=null;window.pico=Object.freeze({load:()=>value,save:v=>{value=JSON.parse(JSON.stringify(v))}})})();'''
    if program['framework'] == 'react':
        yield trusted('react.js')
        yield trusted('ssr.js')
        yield '''Object.freeze(React);Object.freeze(ReactDOMServer);
        const picoSourceOf=Function.prototype.toString.call.bind(Function.prototype.toString);
        globalThis.eval=globalThis.Function=undefined;'''
        source = program['app'].strip()
        yield '"use strict";const picoComponent=(' + source + '\n);'
        yield ('if(picoSourceOf(picoComponent)!==' + json.dumps(source) + ')throw Error();'
               'if(!ReactDOMServer.renderToString(React.createElement(picoComponent)).trim().startsWith("<"))throw Error();')
    elif program['framework'] == 'html':
        yield 'const domData=JSON.parse(' + json.dumps(json.dumps(program['nodes'])) + ');'
        yield trusted('pico_dom.js')
        yield 'globalThis.eval=globalThis.Function=undefined;'
        yield from program['scripts']
        yield 'document.dispatchEvent({type:"DOMContentLoaded"});window.dispatchEvent({type:"load"});'
    else:
        raise ValueError


def wasm(program):
    import pico_wasm_worker as sandbox
    sandbox.restrict()
    sandbox.packages()
    sandbox.configure()
    import quickjs_rs as js
    with js.Runtime(memory_limit=24 << 20) as rt, rt.new_context(timeout=0.5) as ctx:
        if ctx._host_registry or ctx.eval('Object.getOwnPropertyNames(globalThis).sort().join(",")') != sandbox.GLOBALS:
            raise RuntimeError
        os.write(1, b'wasm:')
        try:
            for script in scripts(program):
                ctx.eval(script + '\n;void 0;')
            return b'ok'
        except js.TimeoutError:
            return b'timeout'
        except (js.MemoryLimitError, MemoryError):
            return b'limit'
        except Exception:
            return b'exception'


def development(program):
    from pico_worker import restrict
    from pico_kernel import lock_down
    restrict()
    spec = importlib.util.spec_from_file_location('_quickjs', sys.argv[1])
    native = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(native)
    ctx = native.Context()
    ctx.set_memory_limit(24 << 20)
    ctx.set_max_stack_size(512 << 10)
    ctx.set_time_limit(0.5)
    code = list(scripts(program))
    os.write(1, lock_down().encode('ascii') + b':')
    try:
        for script in code:
            ctx.eval(script + '\n;void 0;')
        for _ in range(64):
            if not ctx.execute_pending_job():
                return b'ok'
        return b'limit'
    except native.JSException as exc:
        reason = str(exc).partition('\n')[0]
        if reason == 'InternalError: interrupted':
            return b'timeout'
        return b'limit' if 'out of memory' in reason else b'exception'


if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(600001)
        if len(raw) > 600000:
            os._exit(2)
        program = json.loads(raw)
        if sys.version_info >= (3, 11) and len(sys.argv) == 3:
            result = wasm(program)
        elif sys.version_info[:2] == (3, 10) and len(sys.argv) == 2:
            result = development(program)
        else:
            os._exit(2)
        os.write(1, result)
        os._exit(0 if result == b'ok' else 1)
    except BaseException:
        os._exit(2)
