# Zhaopin CUA 操作手册

本手册配合 `scripts/zhaopin_runner.mjs` 使用。假设 skill 位于当前工作目录，环境变量 `ZHAOPIN_WORKSPACE` 指向累计表目录。

## 1. 连接 Edge 并打开自己的标签

```js
const caps = await cua.getCapabilities();
if (caps.sessionLocked) throw new Error('桌面已锁定');
const ed = await cua.getApp('MSEdge');
let wins = await ed.getWindows();
const win = await ed.getWindow(wins[0].windowId);
// 若窗口被用户最小化：暂停，等用户说继续
```

打开自己的标签页，不接管用户现有标签。新建标签后用地址栏 `setValue` 到推荐页：

```js
await win.pressKey('t', ['ctrl']);
let t = await win.getAccessibilityTree({maxElements:1800,maxDepth:25});
let addr = t.split('\n').find(l=>l.includes('地址和搜索栏'));
await win.setValue(addr.match(/\[([^\]]+)\]/)[1], 'https://www.zhaopin.com/jobs/?pageMode=recommend');
await win.pressKey('Enter');
```

## 2. 加载状态并开始

```js
const h = await import('file:///绝对路径/scripts/zhaopin_runner.mjs');
let state = h.readState() || h.newState('YYYY-MM-DD');
h.saveState(state);
const prior = h.loadPrior();
```

优先从已有 `_state.json` 恢复；若文件不存在，初始化空 state。当天 `date` 要和表格/新增 sheet 日期一致。

## 3. 地区选择（自动重试）

```js
globalThis.switchRegion = async function (win, region) {
  for (let attempt = 0; attempt < 4; attempt++) {
    let t = await win.getAccessibilityTree({maxElements:8000,maxDepth:55,details:true});
    const pickerOpen = t.split('\n').some(l=>l.includes('] Edit ')&&l.includes('搜索城市名'));
    if (!pickerOpen) {
      let ls = t.split('\n');
      let prow = ls.find(l=>l.includes('] Text ') && new RegExp('"(青海|甘肃|陕西|四川|新疆|西藏)"').test(l) && l.includes(',449,'));
      if (!prow) prow = ls.find(l=>l.includes('] Text ') && /"(青海|甘肃|陕西|四川|新疆|西藏)"/.test(l));
      let i = ls.indexOf(prow);
      await win.invoke(ls[i-1].match(/\[([^\]]+)\]/)[1]);
      await h.sleep(750);
      let t2 = await win.getAccessibilityTree({maxElements:5000,maxDepth:45});
      let se = t2.split('\n').find(l=>l.includes('] Edit ')&&l.includes('搜索城市名'));
      await win.setValue(se.match(/\[([^\]]+)\]/)[1], region);
      await h.sleep(950);
    }
    for (let k=0;k<4;k++) {
      await win.click([555,278]); // 取最新截图后才可用坐标；如失败重读状态
      await h.sleep(1400);
      let t3=await win.getAccessibilityTree({maxElements:8000,maxDepth:55,details:true});
      let d=t3.split('\n').find(l=>l.includes(' Document '))||'';
      let m=d.slice(0,600).match(/搜索[\s\S]{0,8}(青海|甘肃|陕西|四川|新疆|西藏|内蒙古)[\s\S]{0,10}薪资/);
      if (m && m[1]===region) {
        let cs=h.parseJobCards(t3);
        if (cs.length) return cs;
      }
    }
  }
  throw new Error('切换地区失败 '+region);
};
```

坐标 [555,278] 基于 1680×1003 预览的搜索下拉首项；若屏幕缩放不同，先 screenshot 调整坐标或用 UIA 文字项点击。

## 4. 调用 applyBatch

```js
let cards = await switchRegion(win, '青海');
let stateNow = h.readState();           // 关键：每次取新鲜对象
let result = await h.applyBatch(win, h, stateNow, prior, cards, '青海');
console.log(result.filter(x=>x.ok).length, h.readState().limitReached);
```

`applyBatch` 已经处理排序、详情二次筛选、点击、成功确认、外部标签返回。若返回 `detail-not-confirmed`，换下一个地区或重试该地区；不要把未确认当成功。

## 5. 刷新循环

```js
async function refreshCards(win) {
  let t = await win.getAccessibilityTree({maxElements:2000,maxDepth:30});
  let b = t.split('\n').find(l=>l.includes('Button "刷新"'));
  if (!b) throw new Error('刷新按钮未找到');
  await win.invoke(b.match(/\[([^\]]+)\]/)[1]);
  await h.sleep(2500);
  let t2 = await win.getAccessibilityTree({maxElements:8000,maxDepth:55,details:true});
  return h.parseJobCards(t2);
}

for (const region of ['青海','甘肃','陕西','四川','新疆','西藏']) {
  if (h.readState().limitReached) break;
  await win.getScreenshot(); // 刷新/切换前确保有最新截图
  let cards = await switchRegion(win, region);
  let stateNow = h.readState();
  let out = await h.applyBatch(win, h, stateNow, prior, cards, region);
  if (out.some(x=>x.limit)) break;
}
```

完整轮次之间调用 `refreshCards` 后必须重新从青海开始 `switchRegion`（刷新可能回到默认甘肃）。

## 6. 结束时核对与报表

```js
let final = h.readState();
console.log(final.applied.length, final.limitReached);
// 对照字段是否缺 company/salary；verifiedBy 分类计数
```

若当天上限未到而候选耗尽：可刷新多轮；仍无新候选就如实报告“未达上限、暂无新匹配岗位”，不要放松筛选硬凑数量。若出现界面上限：设 `limitReached=true`，绝不再投。

随后更新累计 Excel/CSV：见主 SKILL.md 的收尾清单。保留原始状态到报表完成；最后清理临时 `_day*` 文件。
