import json
import unittest
from unittest.mock import patch
from services.pico_task import execute
from services.pico_program import prepare_html, parse_react


def html(js):
    return dict(framework='html',nodes=[[0,'body',{},''],[1,'div',{'id':'a'},'']],scripts=[js])


class SandboxTests(unittest.TestCase):
    def check(self,program,status='ok',**options):
        t=execute(program,**options)
        self.assertEqual(t['status'],status,t)
        self.assertEqual(t['cleanup'],'reaped')
        self.assertIsInstance(t['exit'],int)
        return t

    def test_fresh_context(self):
        p=html('if(globalThis.seen || window.pico.load())throw Error();globalThis.seen=1;window.pico.save(2)')
        a,b=self.check(p),self.check(p)
        self.assertNotEqual(a['taskId'],b['taskId'])
        print(json.dumps([a,b],ensure_ascii=False))

    def test_no_capabilities(self):
        self.check(html('for(const k of ["fetch","XMLHttpRequest","require","process","std","os","WebSocket","readFile","open","Deno","Python","WebAssembly"])if(k in globalThis)throw Error()'))
        self.check(html('fetch("/")'),'exception')
        self.check(html('require("fs")'),'exception')

    def test_real_init(self):
        p=prepare_html('<body><div id="a"></div><script>document.addEventListener("DOMContentLoaded",()=>{document.getElementById("a").textContent="ok";throw Error("private")})</script></body>')
        t=self.check(p,'exception');self.assertNotIn('private',str(t))

    def test_deadlines(self):
        self.check(html('while(true){}'),'timeout')
        t=self.check(html('while(true){}'),'timeout',wall_ms=100)
        self.assertTrue(t['killed']);self.assertEqual(t['exit'],-9)
        print(json.dumps(t,ensure_ascii=False))

    def test_ssr(self):
        app='function App(){const [n]=React.useState(3);return React.createElement("div",null,n)}'
        self.check(dict(framework='react',app=app))
        self.check(dict(framework='react',app=app.replace('return','throw Error();return')),'exception')
        self.check(dict(framework='react',app=app+'\nfunction Other(){}'),'exception')
        self.check(dict(framework='react',app='function App(){return null}'),'exception')

    def test_function_declaration(self):
        prepare_html('<script>function init(){} init()</script>')
        with self.assertRaises(ValueError):
            prepare_html('<script>new Function("return 1")</script>')

    def test_invalid(self):
        for code in ('fetch("/")','window.location="/"','document.cookie','eval("0")'):
            with self.assertRaises(ValueError): prepare_html('<script>'+code+'</script>')
        with self.assertRaises(ValueError):parse_react('{"framework":"react"}')

    def test_kernel(self):
        t=self.check(html('document.body.textContent="ok"'))
        self.assertIn(t['kernel'],('libseccomp','seccomp-bpf'))
        self.assertEqual(t['network'],'socket:EPERM')
        self.assertEqual(t['fileOpen'],'open:EPERM')

    def test_kernel_fallback_and_denial(self):
        import subprocess
        import sys
        # 固定子进程测试，不影响运行测试的 Python 进程。
        check='''
from services import pico_kernel as kernel
import os
original=kernel.c.CDLL
def load(name,**kwargs):
    if name=='libseccomp.so.2':raise OSError()
    return original(name,**kwargs)
kernel.c.CDLL=load
if kernel.lock_down()=='seccomp-bpf':
    os.write(1,b'filtered')
    os._exit(0)
os._exit(1)
'''
        self.assertEqual(subprocess.check_output([sys.executable,'-B','-c',check],env={},timeout=2),b'filtered')
        with patch('services.pico_kernel.c.CDLL',side_effect=OSError):
            from services.pico_kernel import lock_down
            with self.assertRaises(OSError):lock_down()

    def test_read_only_check(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from routers import generate
        app=FastAPI()
        app.include_router(generate.router[0])
        endpoint='/api/v1/sandbox/status'
        with TestClient(app) as client, patch.object(generate,'_next_check',0), patch.object(generate.service,'gentxt',side_effect=AssertionError) as model:
            self.assertEqual(client.get(endpoint+'?code=1').status_code,400)
            self.assertEqual(client.request('GET',endpoint,content=b'{}').status_code,400)
            self.assertEqual(client.post(endpoint).status_code,405)
            a=client.get(endpoint)
            self.assertEqual(a.status_code,200,a.json())
            self.assertIs(a.json()['modelReady'],bool(generate.service.client))
            self.assertEqual(a.json()['build'],generate.BUILD_VERSION)
            self.assertEqual(a.headers['cache-control'],'no-store')
            self.assertEqual(a.json()['network'],'socket:EPERM')
            self.assertEqual(a.json()['fileOpen'],'open:EPERM')
            self.assertEqual(a.json()['cleanup'],'reaped')
            self.assertEqual(client.get(endpoint).status_code,429)
            generate._next_check=0
            with patch.object(generate.service,'client',None):
                b=client.get(endpoint)
                self.assertEqual(b.status_code,200)
                self.assertIs(b.json()['modelReady'],False)
            self.assertNotEqual(a.json()['taskId'],b.json()['taskId'])
            generate._next_check=0
            with patch('services.pico_task.binding',side_effect=RuntimeError):
                failed=client.get(endpoint)
                self.assertEqual(failed.status_code,503)
                self.assertEqual(failed.json()['network'],'unverified')
            model.assert_not_called()
            print(a.json())

    def test_closed(self):
        with patch('services.pico_task.binding',side_effect=RuntimeError):
            t=execute(html('1'));self.assertEqual(t['status'],'unavailable');self.assertEqual(t['cleanup'],'not-started')
