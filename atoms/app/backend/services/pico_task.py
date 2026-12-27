"""每个任务只通过匿名管道传送数据，不传环境或使用共享解释器。"""
import importlib.metadata
import importlib.util
import json
from pathlib import Path
import secrets
import subprocess
import sys
import time

WORKER = Path(__file__).with_name('pico_worker.py')
LIMIT = {'heapMiB': 24, 'stackKiB': 512, 'cpuMs': 600, 'wallMs': 2000,
         'processMiB': 128, 'processCpuSec': 1, 'processStackMiB': 4, 'fds': 16}


def binding():
    if sys.platform != 'linux' or importlib.metadata.version('quickjs') != '1.19.4':
        raise RuntimeError
    spec = importlib.util.find_spec('_quickjs')
    if not spec or not spec.origin or not Path(spec.origin).is_file():
        raise RuntimeError
    return spec.origin


def execute(program, *, wall_ms=LIMIT['wallMs']):
    start = time.monotonic()
    limits = dict(LIMIT, wallMs=min(wall_ms, LIMIT['wallMs']))
    task = dict(taskId=secrets.token_hex(16), engine='QuickJS 1.19.4', limit=limits,
                network='unverified', kernel='unverified', fileOpen='unverified',
                status='unavailable', cleanup='not-started',
                mode='React 18.3.1 SSR' if program['framework']=='react' else 'DOM 子集',
                exit=None, killed=False, timeout=False)
    process = None
    try:
        payload = json.dumps([limits, program], allow_nan=False).encode('ascii')
        if len(payload) > 600000:
            raise ValueError
        process = subprocess.Popen([sys.executable, '-I', '-S', '-B', str(WORKER), binding()],
                                   cwd='/', env={}, close_fds=True, stdin=subprocess.PIPE,
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        output, _ = process.communicate(payload, timeout=limits['wallMs']/1000)
        kernel, _, result = output.partition(b':')
        if kernel not in (b'libseccomp', b'seccomp-bpf'):
            return task
        task.update(kernel=kernel.decode('ascii'), network='socket:EPERM', fileOpen='open:EPERM')
        if process.returncode == 0 and result == b'ok':
            task['status'] = 'ok'
        elif process.returncode == 1 and result in (b'timeout', b'exception', b'limit'):
            task['status'] = result.decode('ascii')
        elif process.returncode < 0:
            task['status'] = 'limit'
    except subprocess.TimeoutExpired as exc:
        kernel = (exc.output or b'').partition(b':')[0]
        if kernel in (b'libseccomp', b'seccomp-bpf'):
            task.update(kernel=kernel.decode('ascii'), network='socket:EPERM', fileOpen='open:EPERM')
        task['status'] = 'timeout'
    except (OSError, RuntimeError, ImportError, ValueError, subprocess.SubprocessError):
        task['status'] = 'unavailable'
    finally:
        if process is not None:
            if process.poll() is None:
                process.kill()
                task['killed'] = True
            task['exit'] = process.wait()
            process.stdout.close()
            process.stdin.close()
            task['cleanup'] = 'reaped'
        task['timeout'] = task['status'] == 'timeout'
        task['elapsed'] = round((time.monotonic()-start)*1000, 2)
    return task
