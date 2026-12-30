import fs from 'node:fs';
// Generic helpers extracted from the tested Zhaopin / DSH CUA workflow.
// Set ZHAOPIN_WORKSPACE to the folder containing the cumulative CSVs/workbook.
const _cwd = process.cwd().replace(/\\/g, '/');
export const BASE = (process.env.ZHAOPIN_WORKSPACE || _cwd).replace(/\\/g, '/').replace(/\/?$/, '/');
export const STATE_PATH = process.env.ZHAOPIN_STATE || BASE + '_zhaopin_state.json';
export const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
export const REGION_ORDER=['青海','甘肃','陕西','四川','新疆','西藏'];
export function norm(s){return String(s||'').replace(/\s+/g,'').replace(/[·•・]/g,'').replace(/[（）()\u3000]/g,'').trim();}
export function parseCSVText(text){text=text.replace(/^\uFEFF/,'');let rows=[],row=[],cell='',q=false;for(let i=0;i<text.length;i++){let ch=text[i];if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;}else if(ch==='"')q=true;else if(ch===','){row.push(cell);cell='';}else if(ch==='\n'){row.push(cell);rows.push(row);row=[];cell='';}else if(ch!=='\r')cell+=ch;}if(cell!==''||row.length){row.push(cell);rows.push(row);}return rows;}
export function loadPrior(){let table=parseCSVText(fs.readFileSync(BASE+'智联招聘_下次跳过清单.csv','utf8'));let hdr=table[0];let rows=table.slice(1).filter(r=>r.length===hdr.length).map(r=>Object.fromEntries(hdr.map((h,i)=>[h,r[i]])));return{rows,exact:new Set(rows.map(r=>norm(r['公司名称'])+'|'+norm(r['岗位名称'])+'|'+norm(r['工作地点']))),simple:new Set(rows.map(r=>norm(r['公司名称'])+'|'+norm(r['岗位名称'])))};}
export function parseJobCards(tree){let lines=tree.split('\n'),cards=[];for(let i=0;i<lines.length;i++){let m=lines[i].match(/^(\s*)- \[([^\]]+)\] Group patterns=\["Invoke", "ScrollItem"\] bounds=\[(\d+),(-?\d+),(\d+),(\d+)\]/);if(!m)continue;let w=+m[5],height=+m[6];if(w<600||w>800||height<80)continue;let indent=m[1].length,block=[];for(let j=i+1;j<lines.length;j++){if(lines[j].search(/\S/)<=indent)break;block.push(lines[j]);}let texts=[],links=[],title=null;for(let b of block){let gm=b.match(/\] Group "([^"]+)"/);if(gm&&title===null)title=gm[1];let tm=b.match(/\] Text .*? "(.*?)" = /);if(tm)texts.push(tm[1]);let hm=b.match(/\] Hyperlink .*? "(.*?)" = "https?:.*companydetail/);if(hm&&!links.includes(hm[1]))links.push(hm[1]);}cards.push({id:m[2],y:+m[4],h:height,title:title||texts[0],texts,links});}return cards;}
export function detailParts(tree){let d=tree.split('\n').find(l=>l.includes(' Document '))||'';let p=d.lastIndexOf('收藏');if(p<0)return{ok:false,header:'',body:d};return{ok:true,header:d.slice(Math.max(0,p-450),p),body:d.slice(p)};}
export async function waitFor(w,pred,timeout=7000,step=160){let end=Date.now()+timeout,last=null,err=null;while(Date.now()<end){try{let t=await w.getAccessibilityTree({maxElements:8000,maxDepth:55});last=t;if(pred(t))return t;}catch(e){err=e;}await sleep(step);}if(last)return last;throw err||new Error('no tree');}
export function newState(date=(process.env.ZHAOPIN_DATE || new Date().toLocaleDateString('sv-SE'))){return{date,applied:[],skipped:[],limitReached:false};}
export function readState(){return fs.existsSync(STATE_PATH)?JSON.parse(fs.readFileSync(STATE_PATH,'utf8')):null;}
export function saveState(state){fs.writeFileSync(STATE_PATH,JSON.stringify(state,null,2),'utf8');}
export function addApplied(state,item,verifiedBy){item.date=state.date;item.status='已投递';item.verifiedBy=verifiedBy||'success-dialog';state.applied.push(item);saveState(state);}
export function mechanicalScreen(title,roleText){
 const raw=String(title||''),role=String(roleText||'');
 if(/(软件工程师|软件开发|软件测试|测试工程师|前端工程师|后端工程师|算法工程师|程序员|java开发|python开发|数据开发|实施工程师|网络工程师)/i.test(raw))return{ok:false,reason:'纯软件/软件相关'};
 if(/(建筑|房建|市政|土建|土木|岩土|加固|纠偏|道路|桥梁|隧道|轨道|水利|给排水|暖通|景观|规划)/.test(raw)&&!/机械/.test(raw))return{ok:false,reason:'土建/建筑非机械'};
 if(/(销售|客服|采购|行政|人事|财务|会计|电商|运营|主播|直播|司机|厨师|保安|保洁|普工|仓库|仓储|物流|外贸|翻译|教师|保险|金融|市场|策划)/.test(raw))return{ok:false,reason:'非技术/非机械岗位'};
 const mt=/(机械|结构|模具|机电|设备|装备|液压|动力|热能|焊接|铸造|冲压|数控|CNC|CAM|CAE|有限元|仿真|工装|夹具|治具|制图|绘图|产品设计|工业设计|工艺|机加工|能源装备|车辆工程|汽车工程)/i;
 const ot=/(电气工程师|电气设计|电气技术|电气工程|自动化工程师|自动化设计|电气调试|电气自动化|自控|仪表|嵌入式|电子工程师|硬件工程师|射频|通信工程师|测试员|质检员)/i;
 const mb=/(机械|结构设计|结构工程|钣金|非标设备|工装夹具|夹具设计|SolidWorks|AutoCAD|CREO|UG|CAXA|Catia|Pro\/E|机械制图|工程制图|三维建模|二维绘图|液压|气动|轴承|齿轮|传动|机构设计|公差|机加工|焊接|铸造|冲压|压铸|注塑|装配工艺)/i;
 if(/(结构设计|结构工程)/.test(raw)&&!/(机械|设备|机电|车辆|航空|飞行器)/.test(raw)&&/(建筑|土木|房建|工民建|市政|抗震|混凝土|钢结构|设计院|工程咨询|规划|加固)/.test(role))return{ok:false,reason:'建筑/土木结构非机械'};
 if(mt.test(raw))return{ok:true,reason:'机械/设备/工艺相关'};
 if(ot.test(raw))return{ok:false,reason:'纯电气/自控等非机械'};
 if(mb.test(role))return{ok:true,reason:'职责含机械相关'};
 return{ok:false,reason:'未见机械相关职责'};
}
export function scoreCard(c,region){let t=String(c.title||''),tags=c.texts.slice(1).join(' '),loc=c.texts[c.texts.length-1]||'',s=20;
 if(/(机械结构设计|机械结构工程师|机械结构|结构设计工程师|结构设计|结构研发|机械研发|机械设计工程师|机械设计|产品结构设计|整机结构)/.test(t))s=100;
 else if(/(机械工程师|机械设计师|机械技术|机械制图|机械绘图|机械工艺|工艺工装|机电|机械)/.test(t))s=78;
 else if(/(设备设计|设备工程|设备开发|设备技术|装备|液压|动力|热能|焊接|仿真|有限元|CAE|数控)/.test(t))s=58;
 else if(/(设备管理|设备运维|设备维修|设备维护|机修|维修|售后服务|售后工程师|售后技术|机务|检修|钳工|检验)/.test(t))s=36;
 if(/SolidWorks|CREO|UG|AutoCAD|CAXA|Pro\/E|Catia/i.test(tags))s+=10;
 if(/机械结构图|机械制图|非标设备|钣金|工装夹具|结构设计|整机|仿真分析|有限元|产品研发|三维建模/.test(tags))s+=8;
 if(/5-10年|10年以上|硕士|博士/.test(tags))s-=12;
 if(/高级|资深|总工|主任/.test(t))s-=12;
 if(/实习|培训生|学徒/.test(t))s-=10;
 if(region==='甘肃'&&loc&&!loc.includes('兰州'))s+=5;
 return s;}
export async function ensureOnZhaopin(w){await sleep(450);let tt=await w.getAccessibilityTree({maxElements:1800,maxDepth:25});let sel=tt.split('\n').find(l=>l.includes('TabItem selected=true')&&l.includes('热门职位招聘'));if(sel)return true;let tab=tt.split('\n').find(l=>l.includes('TabItem ')&&l.includes('热门职位招聘'));if(tab){await w.performAction(tab.match(/\[([^\]]+)\]/)[1],'SelectionItem.Select');await sleep(650);return true;}return false;}
export async function applyBatch(w,h,state,prior,cards,region){
 await h.ensureOnZhaopin(w);let res=[];let ordered=cards.slice().sort((a,b)=>h.scoreCard(b,region)-h.scoreCard(a,region));
 for(let i=0;i<ordered.length;i++){
  if(state.limitReached)break;
  let c=ordered[i],loc=c.texts[c.texts.length-1]||'',salary=c.texts[1]||'',comp=c.links[0]||'';
  let simple=h.norm(comp)+'|'+h.norm(c.title),exact=simple+'|'+h.norm(loc);
  if(c.title.includes('模具')){res.push({title:c.title,skip:'标题含模具'});continue;}
  if(prior.simple.has(simple)||prior.exact.has(exact)||state.applied.some(x=>h.norm(x.company)+'|'+h.norm(x.title)===simple)){res.push({title:c.title,skip:'已处理过'});continue;}
  let rr=await w.invoke(c.id);if(!rr.dispatched){try{await w.performAction(c.id,'ScrollItem.ScrollIntoView');}catch(e){}await h.sleep(200);await w.invoke(c.id);}
  let city=loc.split(' ').slice(0,2).join('·');
  let tt=await h.waitFor(w,x=>{let p=h.detailParts(x);return p.ok&&p.header.includes(c.title)&&p.header.includes(salary)&&p.body.includes(city)&&(!comp||p.body.includes(comp));},6000,150);
  await h.sleep(240);tt=await w.getAccessibilityTree({maxElements:8000,maxDepth:55});
  let p=h.detailParts(tt),role=p.body.split('职位发布者')[0];
  if(!p.ok||!p.header.includes(c.title)){res.push({title:c.title,note:'detail-not-confirmed'});break;}
  if(role.includes('模具')){res.push({title:c.title,skip:'模具'});continue;}
  let scr=h.mechanicalScreen(c.title,role);
  if(!scr.ok){state.skipped.push({region,title:c.title,company:comp,reason:scr.reason});h.saveState(state);res.push({title:c.title,skip:scr.reason});continue;}
  let ap=tt.split('\n').find(l=>l.includes('] Button ')&&l.includes('"立即投递"'));
  if(!ap){res.push({title:c.title,note:'无立即投递按钮(可能已投)'});continue;}
  await w.invoke(ap.match(/\[([^\]]+)\]/)[1]);
  let ts=await h.waitFor(w,x=>x.includes('已向对方发送简历和打招呼语')||x.includes('请选择要投递的简历')||x.includes('今日投递已超过上限')||x.includes('投递已达上限'),6500,160);
  if(ts.includes('今日投递已超过上限')||ts.includes('投递已达上限')){state.limitReached=true;h.saveState(state);res.push({title:c.title,limit:true});break;}
  if(ts.includes('请选择要投递的简历')){res.push({title:c.title,select:true});break;}
  if(ts.includes('已向对方发送简历和打招呼语')){
   h.addApplied(state,{region,title:c.title,company:comp,salary,location:loc},'success-dialog');
   let stay=ts.split('\n').find(l=>l.includes('] Button "留在此页"'));
   if(stay){try{let cr=await w.click(stay.match(/\[([^\]]+)\]/)[1]);if(!cr.dispatched)await w.invoke(stay.match(/\[([^\]]+)\]/)[1]);}catch(e){try{await w.invoke(stay.match(/\[([^\]]+)\]/)[1]);}catch(e2){}}}
   await h.waitFor(w,x=>!x.includes('已向对方发送简历和打招呼语'),4500,160);
   res.push({title:c.title,ok:true,score:h.scoreCard(c,region)});await h.ensureOnZhaopin(w);
  }else{
   let tq=await w.getAccessibilityTree({maxElements:8000,maxDepth:55}),dq=tq.split('\n').find(l=>l.includes(' Document '))||'';
   if(dq.includes('今日投递已超过上限')){state.limitReached=true;h.saveState(state);res.push({title:c.title,limit:true});break;}
   let hasImm=tq.split('\n').some(l=>l.includes('] Button ')&&l.includes('"立即投递"'));
   if(!hasImm){h.addApplied(state,{region,title:c.title,company:comp,salary,location:loc},'inferred-by-button');res.push({title:c.title,ok:true,score:h.scoreCard(c,region)});}
   else{res.push({title:c.title,ok:false,note:'no-success-dialog'});break;}
  }
 }
 return res;
}
