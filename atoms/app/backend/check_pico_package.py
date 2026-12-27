"""从固定 wheel 组装最小后端执行包，解包到新目录后在隔离 Python 中测试。"""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

from services.pico_assets import ASSETS, trusted

ROOT = Path(__file__).parent
CHECK = '''
import sys,json
sys.path.insert(0,sys.argv[1])
from services.pico_task import execute,binding
assert binding().startswith(sys.argv[1]+'/')
task=execute({'framework':'react','app':'function App(){return React.createElement("b",null,React.useState(42)[0])}'})
print(json.dumps(task))
'''


def verify():
    assert (ROOT/'requirements.txt').read_bytes()==(ROOT/'requirements.default').read_bytes()
    for name in ASSETS:
        assert trusted(name).encode()==(ROOT/'services'/name).read_bytes()
    with tempfile.TemporaryDirectory() as temp:
        base=Path(temp)
        subprocess.run([sys.executable,'-m','pip','download','--disable-pip-version-check','-q',
                        '--only-binary=:all:','--no-deps','-d',temp,'quickjs==1.19.4'],check=True)
        wheel,=base.glob('*.whl')
        package=base/'runtime.zip'
        with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED) as out,zipfile.ZipFile(wheel) as source:
            for item in source.namelist():
                out.writestr(item,source.read(item))
            out.writestr('services/__init__.py','')
            for filename in ('pico_assets.py','pico_task.py','pico_worker.py','pico_kernel.py','react.LICENSE','react-dom.LICENSE'):
                out.write(ROOT/'services'/filename,'services/'+filename)
        with zipfile.ZipFile(package) as bundle:
            assert not any(name.endswith('.js') for name in bundle.namelist())
            bundle.extractall(base/'unpacked')
        result=subprocess.check_output([sys.executable,'-I','-S','-B','-c',CHECK,str(base/'unpacked')],cwd=temp,env={})
        task=json.loads(result)
        print(wheel.name,package.stat().st_size,task)
        assert task['status']=='ok' and task['cleanup']=='reaped' and task['fileOpen']=='open:EPERM' and task['network']=='socket:EPERM'


if __name__=='__main__':
    verify()
