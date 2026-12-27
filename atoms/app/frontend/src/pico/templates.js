import { landscape, flower } from './art.js';

export const catalog = [
  [
    'tasks',
    '今日待办',
    '效率工具',
    '做一个待办清单，支持添加、勾选、筛选和删除任务，显示今天的进度。',
    '任务|待办|清单|todo|to.do',
    '#7255e9',
  ],
  [
    'timer',
    '山间专注',
    '番茄时钟',
    '做一个有日落山景的番茄钟，专注 25 分钟，支持暂停、重置和休息。',
    '专注|计时|倒计|番茄|timer|pomodoro',
    '#8974ef',
  ],
  [
    'folio',
    'Luna Studio',
    '个人作品集',
    '设计一个暖色系设计师个人作品集，带项目列表、项目详情和联系方式。',
    '个人网站|个人主页|个人介绍|简历|设计师|作品|主页|portfolio|landing',
    '#f45b2b',
  ],
  [
    'money',
    '轻记账',
    '财务管理',
    '做一个绿色个人记账本，展示余额、收支趋势，能添加和删除明细。',
    '财务|记帐|记账|账本|支出|消费|收支|预算|finance|expense',
    '#007858',
  ],
  [
    'notes',
    '灵感便笺',
    '笔记工具',
    '生成一个彩色便利贴墙，支持新增、搜索、编辑和删除。',
    '便[签笺]|笔记|便利贴|备忘|notes?',
    '#d46233',
  ],
  [
    'colors',
    '拾色',
    '配色工具',
    '做一个配色工具，能锁定喜欢的颜色、随机生成其他颜色并查看色值。',
    '颜色生成|调色|配色|色板|palette',
    '#7656ef',
  ],
  [
    'habit',
    '日常打卡',
    '习惯养成',
    '创建一个每周习惯打卡表，能新建习惯并按日期打卡。',
    '打卡|习惯|habit',
    '#2477e8',
  ],
  [
    'calc',
    '简算',
    '计算器',
    '做一台简洁的计算器，支持四则运算、清空和退格。',
    '计算器|calculator',
    '#ed781b',
  ],
];
const styles = `
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:820px;padding:46px 44px;margin:auto}h1,h2,p{margin:0}h1{font-size:34px;letter-spacing:-1px}h2{font-size:22px}
.flex,form,.row{display:flex;align-items:center;gap:12px}.row{justify-content:space-between}.stack{display:grid;gap:14px}
button,input,textarea,select{font:inherit;color:inherit;border:0;background:transparent;padding:0;min-width:0}
button{cursor:pointer;transition:.16s}button:hover{filter:brightness(.92);transform:translateY(-1px)}
input,textarea,select,.box{border:1px solid #8882;border-radius:16px;background:var(--card);padding:16px}
input,textarea{flex:1;outline-color:var(--a)}.box{padding:24px}.btn{background:var(--a);color:white;padding:13px 22px;border-radius:13px;font-weight:600;white-space:nowrap}
small,.muted{opacity:.64}small{font-size:14px}.tag{font-size:14px;padding:6px 14px;background:color-mix(in srgb,var(--a) 10%,var(--card));color:var(--a);border-radius:24px}
.close{opacity:.54;font-size:22px;padding:0 6px}strong{overflow-wrap:anywhere}section{margin-top:24px}
@media(max-width:580px){main{padding:24px 16px}.box{padding:16px}h1{font-size:27px}.row,form{gap:8px}.btn{padding:12px 14px}input,select{padding:12px}}
`;
function shared() {
  window.$ = (id) => document.getElementById(id);
  window.el = (tag, txt, cls = '', fn) => {
    const n = document.createElement(tag);
    n.textContent = txt;
    n.className = cls;
    if (fn) n.onclick = fn;
    return n;
  };
  window.add = (parent, ...children) => {
    parent.append(...children);
    return parent;
  };
  window.save = (v) => window.pico?.save(v);
  window.data = window.pico?.load() ?? null;
}
const tasks = {
  bg: '#f6f5fd',
  css: `.hero{background:var(--a);color:white;position:relative;overflow:hidden;padding:30px 36px;border-radius:24px}.hero:before,.hero:after{content:"";position:absolute;border:45px solid #ffffff0d;border-radius:50%;width:320px;height:320px;right:-35px;top:-110px}.hero:after{right:-135px;top:-70px}.ring{width:116px;aspect-ratio:1;border-radius:100%;display:grid;place-items:center;flex:none}.ring b{display:grid;place-items:center;width:94px;height:94px;border-radius:50%;background:var(--a);font-size:23px}.todo{background:var(--card);padding:18px 22px;border-radius:16px;box-shadow:0 4px 20px #47399707}.todo button:first-child{display:flex;text-align:left;align-items:center;gap:16px;flex:1;overflow-wrap:anywhere}.todo i{font-style:normal;flex:none;width:23px;height:23px;border:2px solid #aaa7c5;border-radius:8px;display:grid;place-content:center;color:white}.done i{background:var(--a);border-color:var(--a)}.done{text-decoration:line-through;opacity:.6}#filter{padding:7px 12px}@media(max-width:500px){.hero{padding:20px}.ring{width:84px}.ring b{width:68px;height:68px;font-size:18px}}`,
  body: `<div class="hero row"><div><p id="date"></p><h1 style="margin:7px 0">TITLE</h1><p id="progress"></p></div><div class="ring" id="ring"><b id="percent"></b></div></div>
 <section class="row"><h2>任务列表</h2><div class="flex"><select id="filter" aria-label="筛选"><option>全部</option><option>未完成</option><option>已完成</option></select><button class="btn" id="new">＋ 添加任务</button></div></section><div id="form" style="display:none;margin-top:12px"><input id="name" maxlength="100" placeholder="下一件要做的事" required><button type="button" id="addTask" class="btn">添加</button></div><section class="stack" id="list"></section>`,
  run() {
    let list = data ?? [
      ['和设计团队同步本周计划', '工作', false],
      ['完成首页交互原型', '设计', false],
      ['阅读 30 分钟', '生活', true],
      ['整理本周灵感', '设计', true],
      ['晨间跑步', '生活', true],
    ];
    $('date').textContent = new Date().toLocaleDateString('zh-CN', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
    function draw() {
      $('list').replaceChildren();
      const n = list.filter((x) => x[2]).length;
      const pct = Math.round((n * 100) / (list.length || 1)) + '%';
      $('progress').textContent = '已完成 ' + n + ' / ' + list.length + ' 项任务';
      $('percent').textContent = pct;
      $('ring').style.background = 'conic-gradient(white ' + pct + ',#ffffff44 0)';
      list.forEach(([txt, label, done], i) => {
        if ($('search') && !txt.toLowerCase().includes($('search').value.toLowerCase())) return;
        if ($('filter').selectedIndex && ($('filter').selectedIndex === 2) !== done) return;
        const toggle = add(
          el('button', '', done ? 'done' : '', () => {
            list[i][2] = !done;
            draw();
          }),
          el('i', done ? '✓' : ''),
          el('strong', txt),
        );
        const tag = el('span', label, 'tag');
        if (label === '设计') tag.style.cssText = 'background:#ffecdb;color:#be6128';
        add(
          $('list'),
          add(
            el('div', '', 'todo flex'),
            toggle,
            tag,
            el('button', '×', 'close', () => {
              list.splice(i, 1);
              draw();
            }),
          ),
        );
      });
      if (!$('list').childElementCount) $('list').textContent = '这里还没有任务';
      save(list);
    }
    if ($('search')) $('search').oninput = draw;
    $('filter').onchange = draw;
    $('new').onclick = () => {
      $('form').style.display = 'flex';
      $('name').focus();
    };
    $('name').onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) $('addTask').click();
    };
    $('addTask').onclick = () => {
      if (!$('name').value.trim()) return;
      list.unshift([$('name').value.trim(), '日常', false]);
      $('name').value = '';
      $('filter').selectedIndex = 0;
      $('form').style.display = 'none';
      draw();
    };
    draw();
  },
};
const timer = {
  css: `body{color:white;background:#202b59}main{max-width:none;text-align:center;min-height:100vh;position:relative;display:grid;place-items:center}article{position:relative;text-shadow:0 2px 24px #26124055}#time{font:600 clamp(70px,15vw,130px)/1.28 "Segoe UI",sans-serif;letter-spacing:-5px;font-variant-numeric:tabular-nums}nav{display:inline-flex;background:#26244a55;border-radius:40px;padding:6px}nav button{padding:9px 21px;border-radius:40px}.sel{background:#ffffff44}#start{background:white;color:#322d51;border-radius:40px;min-width:145px}#reset{border:1px solid #fff8;border-radius:50%;width:50px;height:50px;font-size:27px}`,
  body:
    landscape() +
    `<article><p style="letter-spacing:5px;font-weight:600;margin:0 0 24px">TITLE</p><nav><button id="work">专注</button><button id="rest">短休息</button><button id="long">长休息</button></nav><div id="time"></div><div class="flex" style="justify-content:center;margin-top:16px"><button class="btn" id="start">▶　开始专注</button><button id="reset" aria-label="重置">↻</button></div></article>`,
  run() {
    const names = ['work', 'rest', 'long'];
    let mode = data?.mode || 0,
      end = data?.duration === minutes ? data.end : 0,
      remaining = data?.duration === minutes ? data.remaining : minutes * 60;
    function reset(i) {
      mode = i;
      end = 0;
      remaining = [minutes, 5, 15][i] * 60;
      draw();
    }
    function draw() {
      if (end) {
        remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        if (!remaining) end = 0;
      }
      $('time').textContent = [Math.floor(remaining / 60), remaining % 60]
        .map((x) => String(x).padStart(2, '0'))
        .join(':');
      $('start').textContent = end
        ? 'Ⅱ　暂停'
        : !remaining
          ? '✓　再来一次'
          : remaining === [minutes, 5, 15][mode] * 60
            ? '▶　开始' + (mode ? '休息' : '专注')
            : '▶　继续';
      names.forEach((id, i) => ($(id).className = i === mode ? 'sel' : ''));
      save({ mode, end, remaining, duration: minutes });
    }
    names.forEach((id, i) => ($(id).onclick = () => reset(i)));
    $('reset').onclick = () => reset(mode);
    $('start').onclick = () => {
      if (!remaining) reset(mode);
      end = end ? 0 : Date.now() + remaining * 1000;
      draw();
    };
    setInterval(() => {
      if (end) draw();
    }, 1000);
    draw();
  },
};
const folio = {
  bg: '#fff6df',
  ink: '#241f17',
  css: `main{max-width:1080px}.art{width:44%;flex:none}h1{font-family:Georgia,serif;font-size:clamp(56px,9vw,116px);font-weight:500;letter-spacing:-.07em;line-height:.98;margin-bottom:22px}header{border-bottom:1.5px solid;padding-bottom:22px}header b{font-size:24px;letter-spacing:-1px}.btn{border-radius:40px;background:var(--ink);color:var(--bg)}.project{display:block;border-top:1px solid #8886;width:100%;text-align:left;padding:20px 0;font-size:24px}dialog{max-width:min(90%,460px);padding:32px;border:none;border-radius:20px;background:var(--bg);color:inherit}dialog::backdrop{background:#0006}@media(max-width:550px){article.row{flex-direction:column-reverse;align-items:flex-start}.art{width:160px;align-self:center}header b{font-size:18px}}`,
  body:
    `<header class="row"><b>✳ TITLE</b><div class="flex"><button id="projects">作品</button><button id="contact" class="btn">联系我 ↗</button></div></header><article class="row" style="margin:36px 0"><div><h1>Hello,<br>I'm Luna<span style="color:var(--a)">.</span></h1><p>独立视觉设计师 & 插画师</p><p style="margin:6px 0 24px">用明亮的色彩，描绘有趣的日常。</p><button class="btn" id="see">查看作品 ↓</button></div><div class="art">` +
    flower() +
    `</div></article><section id="items"><h2 style="margin:16px 0">Selected work</h2></section><dialog id="detail"><h2 id="label"></h2><p style="margin:22px 0" id="info"></p><button id="dismiss" class="btn">关闭</button></dialog>`,
  run() {
    const show = (label, info) => {
      $('label').textContent = label;
      $('info').textContent = info;
      $('detail').showModal();
    };
    $('contact').onclick = () => show('一起合作', '联系邮箱 · hello@example.com（示例）');
    $('projects').onclick = $('see').onclick = () => $('items').scrollIntoView({ behavior: 'smooth' });
    ['01　Bloom · 花开', '02　Daylight · 日光', '03　Green · 青芽'].forEach((name, i) =>
      add(
        $('items'),
        el('button', name + ' ↗', 'project', () =>
          show(
            name,
            [
              '以花朵为原型的咖啡品牌标识和杯套设计。',
              '为城市漫步节绘制的一组日出海报。',
              '灵感来自阳台小花园的植物插画集。',
            ][i],
          ),
        ),
      ),
    );
  },
};
const money = {
  bg: '#edf5ef',
  ink: '#153c31',
  css: `.balance{position:relative;overflow:hidden;background:var(--a);color:white;border-radius:24px;padding:30px 34px}.balance svg{width:55%;position:absolute;right:0;bottom:0}.balance h1{font-size:46px;margin:4px 0 14px}#form{flex-wrap:wrap}#form input{min-width:100px}#form input[type=number]{max-width:160px}.badge{display:grid;place-items:center;width:46px;height:46px;font-size:22px;background:#f9ede0;color:#c97727;border-radius:50%}@media(max-width:520px){.balance svg{opacity:.45}.balance h1{font-size:34px}}`,
  body: `<header class="row"><h2>◒　TITLE</h2><button class="btn" id="new">＋ 记一笔</button></header><section class="balance"><p>账户余额 (CNY)</p><h1 id="total"></h1><div class="flex"><div>收入<br><b id="in"></b></div><div style="margin-left:20px">支出<br><b id="out"></b></div></div><svg viewBox="0 0 380 180"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#c9ff99" stop-opacity=".5"/><stop offset="1" stop-color="#c9ff99" stop-opacity="0"/></linearGradient></defs><path id="fill" fill="url(#g)"/><path id="line" stroke="#cbfe9a" fill="none" stroke-width="4" stroke-linejoin="round"/></svg></section><form id="form" style="display:none;margin-top:18px"><select id="type" aria-label="类型"><option>支出</option><option>收入</option></select><input id="name" placeholder="备注" maxlength="36" required><input id="amt" placeholder="金额" type="number" min=".01" step=".01" max="99999999" required><button class="btn">保存</button></form><section class="box stack" id="list"></section>`,
  run() {
    let rows = data ?? [
      ['午餐', -38],
      ['设计稿收入', 2400],
      ['咖啡', -28],
      ['地铁', -6],
      ['购物', -820],
      ['项目尾款', 3200],
      ['日常采购', -740],
      ['兼职', 1500],
      ['房租', -2100],
      ['工资', 9500],
    ];
    const price = (n) =>
      '¥ ' +
      Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function draw() {
      let sum = 0,
        inc = 0,
        exp = 0;
      const trend = rows
        .slice()
        .reverse()
        .map(([, v]) => {
          if (v > 0) inc += v;
          else exp -= v;
          return (sum += v);
        });
      const low = Math.min(...trend),
        high = Math.max(...trend);
      const d = trend.length
        ? 'M' +
          trend
            .map(
              (n, i) =>
                (i * 380) / Math.max(1, trend.length - 1) +
                ' ' +
                (151 - (121 * (n - low)) / (high - low || 1)),
            )
            .join(' L')
        : 'M0 150';
      $('line').setAttribute('d', d);
      $('fill').setAttribute('d', d + ' L380 180 H0Z');
      $('total').textContent = (sum < 0 ? '-' : '') + price(sum);
      $('in').textContent = price(inc);
      $('out').textContent = price(exp);
      $('list').replaceChildren(el('h2', '收支明细'));
      rows.forEach(([name, v], i) => {
        const amt = el('strong', (v > 0 ? '+' : '−') + price(v));
        if (v > 0) amt.style.color = 'var(--a)';
        add(
          $('list'),
          add(
            el('div', '', 'row'),
            add(el('div', '', 'flex'), el('b', v > 0 ? '↙' : '↗', 'badge'), el('strong', name)),
            add(
              el('div', '', 'flex'),
              amt,
              el('button', '×', 'close', () => {
                rows.splice(i, 1);
                draw();
              }),
            ),
          ),
        );
      });
      save(rows);
    }
    $('new').onclick = () => {
      $('form').style.display = 'flex';
      $('name').focus();
    };
    $('form').onsubmit = (e) => {
      e.preventDefault();
      if (!$('name').value.trim()) return;
      rows.unshift([
        $('name').value.trim(),
        Number($('amt').value) * ($('type').selectedIndex ? 1 : -1),
      ]);
      $('form').reset();
      $('form').style.display = 'none';
      draw();
    };
    draw();
  },
};
const notes = {
  bg: '#fffbf3',
  css: `#grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px}textarea{color:#2f2519;width:100%;line-height:1.7;background:none;border:none;font-size:21px;resize:vertical;min-height:160px}article{border-radius:16px;padding:14px;color:#282116;transform:rotate(-1deg)}article:nth-child(even){transform:rotate(1deg)}`,
  body: `<header class="row"><h1>TITLE</h1><button class="btn" id="new">＋ 新便笺</button></header><section class="flex"><input id="q" placeholder="搜索便笺"></section><section id="grid"></section>`,
  run() {
    const notes = data ?? [
      '☼ 周末计划\n逛花市、买咖啡豆\n去河边骑车',
      '✳ 新灵感\n试试手绘风的包装设计',
      '本月想读\n《小王子》',
      '旅行清单\n相机、防晒霜、充电线',
    ];
    function draw() {
      $('grid').replaceChildren();
      notes.forEach((n, i) => {
        if (!n.includes($('q').value)) return;
        const area = el('textarea', n);
        area.maxLength = 3000;
        area.oninput = () => {
          notes[i] = area.value;
          save(notes);
        };
        const a = add(
          el('article', ''),
          add(
            el('div', '', 'row'),
            el('small', 'NOTE　0' + (i + 1)),
            el('button', '×', 'close', () => {
              notes.splice(i, 1);
              draw();
            }),
          ),
          area,
        );
        a.style.background = ['#ffe797', '#e4d8ff', '#ffcab3', '#ccedce'][i % 4];
        add($('grid'), a);
      });
      save(notes);
    }
    $('q').oninput = draw;
    $('new').onclick = () => {
      notes.unshift('');
      $('q').value = '';
      draw();
      $('grid').querySelector('textarea').focus();
    };
    draw();
  },
};
const colors = {
  css: `#strip{display:flex;overflow:hidden;border-radius:22px}#strip button{flex:1;padding:120px 0;text-shadow:0 1px 8px #0008;color:white;font-weight:700;font-size:20px}@media(max-width:600px){#strip{flex-direction:column}#strip button{padding:18px}}`,
  body: `<header class="row"><h1>TITLE</h1><button class="btn" id="new">换一组 ↻</button></header><section id="strip"></section><section>点击色块锁定或解锁，换一组时保留已锁定的颜色。</section>`,
  run() {
    let rows =
      data ?? ['#FF9966', '#F77986', '#AA83FF', '#6756C9', '#20214B'].map((hex) => [hex, false]);
    function draw() {
      $('strip').replaceChildren();
      rows.forEach((row) => {
        const btn = el('button', row[0] + (row[1] ? ' ✓' : ''), '', () => {
          row[1] = !row[1];
          draw();
        });
        btn.style.background = row[0];
        add($('strip'), btn);
      });
      save(rows);
    }
    $('new').onclick = () => {
      for (const row of rows)
        if (!row[1])
          row[0] =
            '#' +
            Math.floor(Math.random() * 16777216)
              .toString(16)
              .padStart(6, '0')
              .toUpperCase();
      draw();
    };
    draw();
  },
};
const habit = {
  css: `.days{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;gap:6px}.days button{padding:15px 0;border-radius:12px;background:#90929716}.days .yes{color:white;background:var(--a)}`,
  body: `<header class="row"><h1>TITLE</h1><span class="tag" id="date"></span></header><section class="stack" id="list"></section><section><form id="form"><input id="name" placeholder="输入一个新习惯" maxlength="40" required><button class="btn">＋ 添加</button></form></section>`,
  run() {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    const keys = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(date);
      d.setDate(d.getDate() + i);
      return d.toLocaleDateString('zh-CN');
    });
    $('date').textContent = keys[0] + ' 起';
    let rows =
      data ?? ['每日阅读', '慢跑 3 公里', '早起'].map((name, i) => [name, keys.slice(0, i + 2)]);
    function draw() {
      $('list').replaceChildren();
      rows.forEach(([name, days], i) => {
        const g = el('div', '', 'days');
        keys.forEach((k, j) => {
          const ok = days.includes(k);
          const btn = el('button', '一二三四五六日'[j] + (ok ? ' ✓' : ''), ok ? 'yes' : '', () => {
            if (ok) days.splice(days.indexOf(k), 1);
            else days.push(k);
            draw();
          });
          btn.title = k;
          add(g, btn);
        });
        add(
          $('list'),
          add(
            el('div', '', 'box stack'),
            add(
              el('div', '', 'row'),
              el('h2', name),
              el('button', '×', 'close', () => {
                rows.splice(i, 1);
                draw();
              }),
            ),
            g,
          ),
        );
      });
      save(rows);
    }
    $('form').onsubmit = (e) => {
      e.preventDefault();
      if ($('name').value.trim()) {
        rows.push([$('name').value.trim(), []]);
        $('name').value = '';
        draw();
      }
    };
    draw();
  },
};
const calc = {
  bg: '#1d1d20',
  ink: '#fff',
  css: `main{max-width:500px;padding:26px}#display{text-align:right;font-size:52px;overflow:auto}#keys{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}#keys button{padding:14px;background:#ffffff20;font-size:24px;border-radius:40px}#keys .op{background:var(--a)}`,
  body: `<header class="row"><h2>TITLE</h2><small id="op"></small></header><div id="display"></div><section id="keys"></section>`,
  run() {
    let val = data || '0',
      prev = null,
      op = '',
      fresh = true;
    function draw() {
      $('display').textContent = val;
      $('op').textContent = op ? prev + ' ' + op : '';
      save(val);
    }
    for (const k of [
      'AC',
      '⌫',
      '±',
      '÷',
      '7',
      '8',
      '9',
      '×',
      '4',
      '5',
      '6',
      '−',
      '1',
      '2',
      '3',
      '+',
      '0',
      '.',
      '=',
    ]) {
      let btn = el('button', k, '÷×−+='.includes(k) ? 'op' : '', () => {
        if (k === 'AC' || val === '错误') {
          val = '0';
          op = '';
          prev = null;
          fresh = true;
        } else if (k === '⌫') val = val.slice(0, -1).replace(/^[-]$/, '') || '0';
        else if (k === '±') val = String(-Number(val));
        else if (/[0-9.]/.test(k)) {
          if (fresh) val = '0';
          fresh = false;
          if (k === '.' && val.includes('.')) return;
          if (val.length < 14) val = (val === '0' && k !== '.' ? '' : val) + k;
        } else {
          const v = Number(val);
          if (op && !fresh) {
            const result = { '+': prev + v, '−': prev - v, '×': prev * v, '÷': prev / v }[op];
            val = Number.isFinite(result) ? String(Number(result.toPrecision(12))) : '错误';
          }
          prev = Number(val);
          op = k === '=' ? '' : k;
          fresh = true;
        }
        draw();
      });
      if (k === '0') btn.style.gridColumn = 'span 2';
      add($('keys'), btn);
    }
    draw();
  },
};
const modules = { tasks, timer, folio, money, notes, colors, habit, calc };
const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const shades = {
  粉: '#d64b88',
  紫: '#7454e7',
  橙: '#e26327',
  蓝: '#2769d9',
  绿: '#098561',
  红: '#cd3940',
  黑: '#222232',
  黄: '#bb8500',
  青: '#078c97',
};
export function compile(prompt, previous = '') {
  const old = previous.match(/<!--pico:([a-z]+):(\d+)-->/);
  const found = catalog.find((r) => new RegExp(r[4], 'i').test(prompt));
  const id = old?.[1] || found?.[0],
    mod = modules[id];
  if (!mod || (previous && !old))
    throw Error(
      '本地模式支持待办、番茄钟、作品集、记账、便笺、配色、打卡和计算器。其他需求请配置云端模型，或直接编辑源码。',
    );
  const [, name, , , , primary] = catalog.find((x) => x[0] === id);
  const rename = prompt
    .match(
      /(?:标题|名称|名字|叫做|取名|命名|改名|叫)(?:改成|改为|为|是|成|设为)?[：:“「"'\s]*([^，。；、！？”」"'\n]{1,30})/,
    )?.[1]
    ?.trim();
  const title = rename || previous.match(/<title>(.*?)<\/title>/)?.[1] || name;
  const color =
    prompt.match(/#[a-f\d]{6}\b/i)?.[0] ||
    shades[prompt.match(/([粉紫橙蓝绿红黑黄青])(?:色|调|主题)/)?.[1]];
  const dark = /深色|暗色|夜间|黑色背景|dark/i.test(prompt),
    light = /浅色|日间|亮色|白色背景|light/i.test(prompt);
  const mins = id === 'timer' && prompt.match(/(\d{1,3})\s*分钟/)?.[1];
  const minutes = Math.max(1, Math.min(180, Number(mins || old?.[2] || 25)));
  const search = id === 'tasks' && /搜索|查找|search/i.test(prompt);
  const changes = [
    rename && '标题',
    color && '主题色',
    (dark || light) && '明暗风格',
    mins && '专注时长',
    search && '任务搜索',
  ].filter(Boolean);
  const vars = `--a:${color || primary};--bg:${mod.bg || '#f6f7fa'};--ink:${mod.ink || '#1d1d2d'};--card:#fff;`;
  let html =
    previous ||
    `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<!--pico:${id}:${minutes}--><title>${escape(title)}</title>
<style>:root{${vars}}${styles}${mod.css}</style></head>
<body><main>${mod.body.replace('TITLE', () => '<span id="app-title">' + escape(title) + '</span>')}</main>
<script>const minutes=${minutes};(${shared})();(function ${mod.run.toString()})();</script></body></html>`;
  if (previous) {
    if (!changes.length)
      throw Error(
        '本地模式能修改标题、主题色、深浅风格和番茄钟时长。例如“标题改为读书计划，换成蓝色”。其他功能请使用云端模型或源码编辑。',
      );
    if (rename)
      html = html
        .replace(/<title>.*?<\/title>/, () => '<title>' + escape(rename) + '</title>')
        .replace(
          /<span id="app-title">.*?<\/span>/,
          () => '<span id="app-title">' + escape(rename) + '</span>',
        );
    if (mins)
      html = html
        .replace(old[0], `<!--pico:timer:${minutes}-->`)
        .replace(/const minutes=\d+;/, 'const minutes=' + minutes + ';');
  }
  if (search) {
    const bar =
      '<input id="search" type="search" placeholder="搜索任务" style="margin-top:16px;width:100%">';
    if (/去掉|关闭|移除|删除/.test(prompt)) html = html.replace(bar, '');
    else if (!html.includes('id="search"'))
      html = html.replace(
        '<section class="stack" id="list">',
        bar + '<section class="stack" id="list">',
      );
  }
  if (color) html = html.replace(/--a:[^;]+;/, '--a:' + color + ';');
  if (dark || light)
    html = html.replace(
      /--bg:[^;]+;--ink:[^;]+;--card:[^;]+;/,
      dark ? '--bg:#171822;--ink:#f7f7fb;--card:#252635;' : vars.slice(vars.indexOf('--bg:')),
    );
  if (id === 'timer') {
    html = html
      .replace(/<article(?: style="[^"]*")?>/, '<article style="--accent:var(--a)">')
      .replace('background:#ffffff44', 'background:var(--a)')
      .replace('color:#322d51', 'color:var(--a)');
    if (dark || light)
      html = html
        .replace(/<main[^>]*>/, '<main style="background:black">')

        .replace(/pointer-events:none[^"]*/, 'pointer-events:none;opacity:' + (dark ? '.54' : '1'));
  }
  if (html === previous) throw Error('当前版本已应用这些设置，请换个颜色或标题试试。');
  return {
    title,
    html,
    summary: previous
      ? '已更新' + changes.join('、') + '。可在版本记录中还原。'
      : '已用本地模板生成「' + name + '」。可继续修改标题、颜色和明暗风格，或直接编辑源码。',
  };
}
