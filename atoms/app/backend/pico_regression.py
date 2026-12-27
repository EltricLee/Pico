"""在临时浏览器配置中直接读取磁盘产物；所有 URL 均由内存拦截，不连接预览或模型。"""
import asyncio
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from routers.generate import check_output

FRONT=Path(__file__).resolve().parent.parent/'frontend'
DIST=FRONT/'dist'


def fixtures():
    app=(FRONT/'scripts/grid.fixture.js').read_text()
    versions=[]
    for name in ('2048','2048 改版'):
        data={'title':name,'summary':'固定输入','framework':'react','files':{'App.js':app.replace("'2048'",repr(name)),'style.css':'section{display:grid;grid-template-columns:repeat(4,1fr)}'}}
        result=asyncio.run(check_output(json.dumps(data,ensure_ascii=False),'固定输入',True))
        assert isinstance(result,dict) and result['task']['status']=='ok'
        versions.append(result)
    html='<!doctype html><html><head><title>旧版</title></head><body><b id="oldApp"></b><script>document.getElementById("oldApp").textContent=window.pico.load()||"初始"</script></body></html>'
    native=asyncio.run(check_output(html,'固定输入',False))
    assert native['task']['status']=='ok'
    print('SSR 与 HTML 任务:',[(v['task']['taskId'],v['task']['elapsed']) for v in versions+[native]])
    return versions,html


def test_zip(page,root):
    with page.expect_download() as pending:
        page.click('#zip')
    path=root/'react.zip';pending.value.save_as(path)
    with zipfile.ZipFile(path) as z:
        assert set(z.namelist())=={'index.html','src/App.js','src/main.js','src/style.css','package.json','README.md'}
        z.extractall(root)
    package=json.loads((root/'package.json').read_text())
    for dep,version in {**package['dependencies'],**package['devDependencies']}.items():
        assert json.loads((FRONT/'node_modules'/dep/'package.json').read_text())['version']==version
    (root/'node_modules').symlink_to(FRONT/'node_modules',target_is_directory=True)
    subprocess.run(['node','node_modules/vite/bin/vite.js','build'],cwd=root,check=True)
    assert (root/'dist/index.html').is_file()
    with page.expect_download() as pending:
        page.click('#export')
    file=root/'standalone.html';pending.value.save_as(file)
    doc=page.context.new_page();doc.set_content(file.read_text());doc.get_by_text('左',exact=True).click();expect(doc.locator('output')).to_have_text('4');doc.close()
    print('ZIP 解包构建、独立 HTML 交互通过')


def run():
    versions,old=fixtures()
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        browser=pw.chromium.launch(args=['--disable-background-networking'])
        context=browser.new_context(service_workers='block',accept_downloads=True)
        page=context.new_page();page.set_default_timeout(5000)
        denied=[]
        # 仅在离线测试产物副本中提供固定的服务端已校验结果，不加载 SDK 或发出 API 请求。
        import re
        bundle = next((DIST/'assets').glob('index-*.js'))
        text=bundle.read_text()
        # 保留应用原始构建；为测试独立打包入口，以内存模块替代传输层。
        build = '''import {build} from 'vite';
const result=await build({configFile:false, logLevel:'silent',plugins:[{name:'fixture-only',enforce:'pre',resolveId(id){if(id==='./atoms.js')return '\\x00fixture'},load(id){if(id==='\\x00fixture')return `export async function invokeAtoms(url,init){const body=JSON.parse(init.body);window.sent.push(body);return Response.json(window.results.shift())}`}}],build:{write:false,rollupOptions:{input:'src/pico/main.js'},minify:false}});
process.stdout.write(result.output.find(x=>x.isEntry).code)'''
        assert 'pico-studio' in text
        test_js=subprocess.check_output(['node','--input-type=module','-e',build.replace(chr(0),'\\\\0')],cwd=FRONT)
        def offline(route):
            url=urlsplit(route.request.url)
            file=(DIST/(url.path.strip('/') or 'index.html')).resolve()
            if file==bundle:
                route.fulfill(body=test_js,content_type='application/javascript');return
            if url.hostname=='pico.invalid' and file.is_relative_to(DIST) and file.is_file():
                route.fulfill(path=file)
            else:
                denied.append(url.path);route.abort()
        context.route('**/*',offline)
        page.goto('https://pico.invalid/')
        page.fill('#prompt','用React制作数字游戏');expect(page.locator('#framework')).to_have_value('react')
        page.click('#tasks')
        frame=page.frame_locator('#frame')
        frame.locator('#new').click();frame.locator('#name').fill('保留数据');frame.locator('#addTask').click()
        def todo():expect(frame.locator('#list')).to_contain_text('保留数据')
        todo();page.wait_for_timeout(150);page.reload();todo()
        page.click('#mode');page.click('#local');page.fill('#prompt','标题改为旅行计划');page.click('#send')
        expect(frame.locator('h1')).to_have_text('旅行计划');todo()
        page.click('[data-version="0"]');page.click('#restore');expect(page.locator('#history')).to_have_text('v3');todo()
        print('待办添加、刷新、续改、恢复通过')
        seed='''async ([id,v,state])=>{const db=await new Promise(resolve=>{const req=indexedDB.open('pico-studio',1);req.onsuccess=()=>resolve(req.result)});const tx=db.transaction(['projects','state'],'readwrite');const store=tx.objectStore('projects');const p=await new Promise(resolve=>{const r=store.get(id);r.onsuccess=()=>resolve(r.result)});store.put({id,title:v.title,time:1,versions:[...(p?.versions||[]),{...v,prompt:'测试',source:'固定输入',time:1}]});if(state)tx.objectStore('state').put(state,id);await new Promise(resolve=>tx.oncomplete=resolve);db.close();location.hash=id}'''
        page.evaluate(seed,['legacy',{'title':'旧版','summary':'旧结构','html':old},'旧数据']);expect(frame.locator('#oldApp')).to_have_text('旧数据')
        page.click('#code');page.fill('#source',old.replace('旧版','手动版'));page.click('#apply');page.click('[data-version="0"]');page.click('#restore');expect(page.locator('#history')).to_have_text('v3');expect(frame.locator('#oldApp')).to_have_text('旧数据')
        print('旧 HTML 恢复通过')
        page.goto('https://pico.invalid/');page.evaluate('(rows)=>{window.results=rows;window.sent=[]}',versions)
        page.fill('#prompt','用 React 创建数字合并');page.click('#send');expect(frame.locator('output')).to_have_text('0');frame.get_by_text('左',exact=True).click();expect(frame.locator('output')).to_have_text('4');expect(frame.locator('section b').first).to_have_text('4')
        page.wait_for_timeout(150);page.fill('#prompt','修改标题');page.click('#send');expect(frame.locator('h1')).to_have_text('2048 改版')
        requests=page.evaluate('window.sent');assert len(requests)==2 and requests[1]['framework']=='react' and json.loads(requests[1]['previous'])=={'framework':'react','files':versions[0]['files']}
        page.evaluate('window.results.push({framework:"react",files:{}})')
        page.fill('#prompt','无效输入');page.click('#send');expect(page.locator('#issue')).to_contain_text('未保存');expect(page.locator('#history')).to_have_text('v2');expect(frame.locator('output')).to_have_text('4')
        page.reload();expect(frame.locator('h1')).to_have_text('2048 改版');expect(frame.locator('output')).to_have_text('4');expect(page.locator('#framework')).to_have_value('react');expect(page.locator('.execution')).to_have_count(2)
        page.click('#code');expect(page.locator('#source')).to_have_value(versions[1]['files']['App.js'].join(["import React from 'react';\n",'\nexport default App;']))
        print('React 移动、计分、固定改版、状态、源码通过')
        test_zip(page,Path(tmp));assert not denied,denied
        browser.close();print('离线检查未产生外部请求')


if __name__=='__main__':run()
