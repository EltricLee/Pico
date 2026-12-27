"""固定 WASM 探针。父进程仅解析阶段字节，不导入任何引擎。"""
from importlib import metadata
import os
from pathlib import Path
from selectors import DefaultSelector, EVENT_READ
import subprocess
import sys
from time import monotonic

WORKER = Path(__file__).resolve().with_name('pico_wasm_worker.py')
STEPS = (('P', 'package-unverified'), ('E', 'engine-unavailable'),
         ('I', 'isolation-unverified'), ('R', 'ssr-failed'),
         ('M', 'memory-unverified'), ('T', 'timeout-unverified'))


def observe(proc, report, deadline):
    with DefaultSelector() as events:
        events.register(proc.stdout, EVENT_READ)
        for marker, stage in STEPS:
            report['stage'] = stage
            if not events.select(max(0, deadline - monotonic())):
                report['stage'] = 'wall-timeout'
                return
            if os.read(proc.stdout.fileno(), 1) != marker.encode():
                return
            if marker == 'I':
                report.update(contexts='isolated', network='not-exposed', filesystem='not-exposed', hostAPI='not-exposed')
            elif marker == 'R':
                report['reactSSR'] = 'ok'
            elif marker == 'M':
                report['memory'] = 'limited'
            elif marker == 'T':
                report['timeout'] = 'interrupted'
        report['stage'] = 'cleanup-unverified'
        if deadline - monotonic() >= 0.1 and not events.select(0.1) and proc.poll() is None:
            report['wallTimeout'] = True


def package_roots():
    roots = []
    for name, version in [('wasmtime', '51.0.0'), ('quickjs-rs', '0.4.0')]:
        dist = metadata.distribution(name)
        if dist.version != version:
            raise RuntimeError
        roots.append(str(Path(dist.locate_file('')).resolve()))
    return roots


def diagnose():
    report = dict(status='unavailable', stage='python-unsupported', isolation='wasm',
                  kernel='not-required-for-wasm', network='unverified', filesystem='unverified',
                  hostAPI='unverified', contexts='unverified', reactSSR='not-run', memory='unverified',
                  timeout='not-run', wallTimeout=False, killed=False, cleanup='not-started')
    if sys.version_info < (3, 11) or sys.platform != 'linux' or os.uname().machine != 'x86_64':
        return report
    try:
        report['stage'] = 'package-unavailable'
        roots = package_roots()
        report['stage'] = 'worker-missing'
        if not WORKER.is_file():
            return report
        report['stage'] = 'exec-unavailable'
        deadline = monotonic() + 9
        with subprocess.Popen([sys.executable, '-I', '-S', '-B', str(WORKER), *roots],
                              cwd='/', env={}, close_fds=True, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
            report['cleanup'] = 'pending'
            try:
                observe(proc, report, deadline)
            finally:
                if proc.poll() is None:
                    proc.kill()
                report['killed'] = proc.wait() == -9
                report['cleanup'] = 'reaped'
        if report['wallTimeout'] and report['killed']:
            report.update(status='ok', stage=None)
    except Exception:
        pass
    return report
