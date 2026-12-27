"""隔离任务调度；标准输出只接受固定协议，绝不转发异常或脚本。"""
import hashlib
import importlib.util
import json
import os
import secrets
import subprocess
import sys
from pathlib import Path
from time import monotonic

WASM_LIMIT = dict(heapMiB=24, linearMiB=48, guestMs=500, wallMs=9000,
                  processCpuSec=6, addressSpaceMiB=1024, fds=48)
DEV_LIMIT = dict(heapMiB=24, stackKiB=512, guestMs=500, wallMs=2000,
                 processCpuSec=1, addressSpaceMiB=128, fds=16)
WORKER = Path(__file__).resolve().with_name('pico_run.py')


def development():
    return (sys.version_info[:2] == (3, 10) and os.getenv('ENVIRONMENT') == 'dev'
            and os.getenv('IS_LAMBDA') == 'false' and not os.getenv('AWS_LAMBDA_FUNCTION_NAME'))


def arguments(dev):
    if sys.platform != 'linux' or os.uname().machine != 'x86_64' or sys.implementation.name != 'cpython':
        raise RuntimeError
    if not dev:
        from services.pico_wasm import package_roots
        if sys.version_info < (3, 11):
            raise RuntimeError
        return package_roots()
    from services.pico_task import DIGEST, VERSION, installed
    dist = installed('quickjs-ng')
    if not dist or dist.version != VERSION or installed('quickjs'):
        raise RuntimeError
    binary = Path(dist.locate_file('_quickjs.abi3.so')).resolve()
    if Path(importlib.util.find_spec('_quickjs').origin).resolve() != binary:
        raise RuntimeError
    if hashlib.sha256(binary.read_bytes()).hexdigest() != DIGEST['x86_64']:
        raise RuntimeError
    return [str(binary)]


def available():
    try:
        return WORKER.is_file() and bool(arguments(development()))
    except Exception:
        return False


def execute(program):
    start = monotonic()
    dev = development()
    limits = DEV_LIMIT if dev else WASM_LIMIT
    task = dict(taskId=secrets.token_hex(16), mode='React 18.3.1 SSR' if program['framework']=='react' else 'DOM 子集',
                engine='quickjs-ng 0.18.0.1' if dev else 'quickjs-rs 0.4.0 / Wasmtime 51.0.0',
                isolation='seccomp' if dev else 'wasm', limit=dict(limits), status='unavailable',
                network='unverified', filesystem='unverified', hostAPI='unverified',
                kernel='unverified' if dev else 'not-required-for-wasm', cleanup='not-started',
                exit=None, killed=False, timeout=False)
    try:
        payload = json.dumps(program, allow_nan=False, separators=(',', ':')).encode('ascii')
        if len(payload) > 600000 or not WORKER.is_file():
            return task
        args = [sys.executable, '-I', '-S', '-B', str(WORKER), *arguments(dev)]
        with subprocess.Popen(args, cwd='/', env={}, close_fds=True, stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as child:
            task['cleanup'] = 'pending'
            data = b''
            try:
                data, _ = child.communicate(payload, timeout=max(0, limits['wallMs']/1000 - (monotonic()-start)))
            except subprocess.TimeoutExpired as exc:
                task['status'] = 'timeout'
                data = exc.output or b''
            finally:
                if child.poll() is None:
                    child.kill()
                    task['killed'] = True
                task.update(exit=child.wait(), cleanup='reaped')
        boundary, _, result = data.partition(b':')
        if dev and boundary in (b'libseccomp', b'seccomp-bpf'):
            task.update(network='socket:EPERM', filesystem='open:EPERM', hostAPI='not-exposed', kernel=boundary.decode())
        elif not dev and boundary == b'wasm':
            task.update(network='not-exposed', filesystem='not-exposed', hostAPI='not-exposed')
        else:
            return task
        if task['status'] != 'timeout':
            if child.returncode == 0 and result == b'ok':
                task['status'] = 'ok'
            elif child.returncode == 1 and result in (b'exception', b'limit', b'timeout'):
                task['status'] = result.decode()
            elif child.returncode < 0:
                task['status'] = 'limit'
    except Exception:
        task['status'] = 'unavailable'
    finally:
        task.update(elapsed=round((monotonic()-start)*1000, 2), timeout=task['status']=='timeout')
    return task
