"""构建期离线组装探针增量包；仅从目标架构已安装的发行包复制，运行期不安装。"""
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import json

from services.pico_task import ROOT, FILES, installed, VERSION, DIGEST
import os


def stage(dest):
    dist = installed('quickjs-ng')
    if not dist or dist.version != VERSION or installed('quickjs'):
        raise RuntimeError('必须独占安装固定版本 quickjs-ng')
    binary = Path(dist.locate_file('_quickjs.abi3.so'))
    if hashlib.sha256(binary.read_bytes()).hexdigest() != DIGEST[os.uname().machine]:
        raise RuntimeError('扩展摘要不匹配')
    dest.mkdir(exist_ok=False)
    (dest / 'services').mkdir()
    for name in (*FILES, 'pico_task.py', 'react.LICENSE', 'react-dom.LICENSE'):
        shutil.copyfile(ROOT / name, dest / 'services' / name)
    shutil.copyfile(binary, dest / binary.name)
    info = 'quickjs_ng-' + VERSION + '.dist-info'
    for folder in (info, 'quickjs'):
        shutil.copytree(dist.locate_file(folder), dest / folder, ignore=shutil.ignore_patterns('__pycache__','direct_url.json'))
    if not (dest / info / 'METADATA').is_file():
        raise RuntimeError('缺少元数据')


def check(dest, stage_name=None):
    code = ('import sys,json;sys.path.insert(0,sys.argv[1]);'
            'from services.pico_task import diagnose;print(json.dumps(diagnose()))')
    output = subprocess.check_output([sys.executable, '-I', '-S', '-B', '-c', code, str(dest.resolve())],
                                     env={}, cwd='/', timeout=8)
    data = json.loads(output)
    print(data)
    assert data['stage'] == stage_name
    if stage_name:
        assert data['status'] == 'unavailable' and data['cleanup'] == 'not-started'
    else:
        assert data['status'] == data['normal'] == 'ok' and data['timeout'] == 'timeout'
        assert data['cleanup'] == 'reaped' and data['socket'] == data['open'] == 'EPERM'


if __name__ == '__main__':
    if len(sys.argv) == 2:
        stage(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory() as temp:
            dest = Path(temp) / 'overlay'
            stage(dest)
            check(dest, None if os.uname().machine == 'x86_64' else 'kernel-unavailable')
            for item, reason in [('services/pico_worker.py','worker-missing'),
                                 ('_quickjs.abi3.so','binding.extension-missing'),
                                 ('quickjs_ng-' + VERSION + '.dist-info','binding.metadata-missing')]:
                original = dest / item
                hidden = original.rename(dest / 'absent')
                check(dest, reason)
                hidden.rename(original)
            (dest / '_quickjs.abi3.so').write_bytes(b'invalid')
            check(dest, 'binding.version-mismatch')
