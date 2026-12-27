"""固定探针；父进程不导入扩展。仅向外返回枚举与布尔值。"""
import hashlib
from importlib import metadata, util
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
WORKER = ROOT / 'pico_worker.py'
FILES = ('pico_worker.py', 'pico_assets.py', 'pico_kernel.py')
VERSION = '0.18.0.1'
DIGEST = {'x86_64': '8dc5cee988c30d0ac80e16f75fa0dd486571b90b1778a332b4a46c9446665fd1',
          'aarch64': '245c5c9bfb3db9d8f7c325c6b9bb0cd6db3ec88169f0dd4323014099a9edf65b'}


def installed(name):
    try:
        return metadata.distribution(name)
    except metadata.PackageNotFoundError:
        return None


def attempt(extension, case, result):
    result['stage'] = 'exec-unavailable'
    with subprocess.Popen([sys.executable, '-I', '-S', '-B', str(WORKER), str(extension), case],
                          cwd='/', env={}, close_fds=True, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as child:
        result['cleanup'] = 'pending'
        try:
            data, _ = child.communicate(timeout=2)
        except subprocess.TimeoutExpired:
            child.kill()
            data, _ = child.communicate()
            result[case] = 'wall-timeout'
        finally:
            if child.poll() is None:
                child.kill()
            child.wait()
            result['cleanup'] = 'reaped'
    if not data.startswith(b'start:'):
        return False
    if not data.startswith(b'start:assets:'):
        result['stage'] = 'worker-missing'
        return False
    if not data.startswith(b'start:assets:binding:'):
        result['stage'] = 'binding.extension-missing'
        return False
    result['stage'] = 'kernel-unavailable'
    prefix = b'start:assets:binding:blocked:'
    if not data.startswith(prefix):
        return False
    result.update(socket='EPERM', open='EPERM')
    result['stage'] = 'worker-failed'
    expected = 'ok' if case == 'normal' else 'timeout'
    if child.returncode or data != prefix + expected.encode():
        return False
    result[case] = expected
    return True


def diagnose():
    arch = os.uname().machine if hasattr(os, 'uname') else 'other'
    result = dict(python='.'.join(map(str, sys.version_info[:3])), architecture=arch if arch in DIGEST else 'other',
                  status='unavailable', stage='binding.metadata-missing', cleanup='not-started',
                  normal='not-run', timeout='not-run', socket='unverified', open='unverified',
                  metadata=False, extension=False, worker=False, interpreter=False)
    try:
        result['worker'] = all((ROOT / name).is_file() for name in FILES)
        result['interpreter'] = bool(sys.executable and Path(sys.executable).is_file() and os.access(sys.executable, os.X_OK))
        spec = util.find_spec('_quickjs')
        extension = Path(spec.origin).resolve() if spec and spec.origin else None
        result['extension'] = bool(extension and extension.is_file())
        dist = installed('quickjs-ng')
        if not dist or not dist.version:
            return result
        result.update(metadata=True, stage='binding.version-mismatch')
        if dist.version != VERSION or installed('quickjs') is not None:
            return result
        result['stage'] = 'binding.extension-missing'
        if not result['extension']:
            return result
        if arch not in DIGEST or sys.platform != 'linux':
            result['stage'] = 'kernel-unavailable'
            return result
        result['stage'] = 'binding.version-mismatch'
        if extension != Path(dist.locate_file('_quickjs.abi3.so')).resolve() or hashlib.sha256(extension.read_bytes()).hexdigest() != DIGEST[arch]:
            return result
        if not result['worker']:
            result['stage'] = 'worker-missing'
        elif not result['interpreter']:
            result['stage'] = 'exec-unavailable'
        elif arch != 'x86_64':
            result['stage'] = 'kernel-unavailable'
        elif attempt(extension, 'normal', result) and attempt(extension, 'timeout', result):
            result.update(status='ok', stage=None)
    except Exception:
        pass
    return result
