const $=id=>document.getElementById(id)
const paths=[
'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
'M2 17h20M5 21h14M6 17a6 6 0 1 1 12 0M12 3v4M4 8l2 2m14-2-2 2',
'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
'M15 6l-6 6 6 6','M9 6l6 6-6 6',
'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6']
const icon=i=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'
const slots=['上午','下午','晚上'], weekdays=Array.from('一二三四五六日')
const tag=i=>'<span class="tag '+'abc'[i]+'">'+icon(i)+slots[i]+'</span>'
$('prev').innerHTML=icon(3)
$('next').innerHTML=icon(4)
$('data').innerHTML=icon(5)+'备份'
$('legend').innerHTML=slots.map((_,i)=>tag(i)).join('')
$('week').innerHTML=weekdays.map(x=>'<span>周'+x+'</span>').join('')
$('fields').innerHTML=slots.map((s,i)=>'<label for="slot'+i+'">'+tag(i)+'</label><textarea id="slot'+i+'" rows="2" placeholder="填写'+s+'的实验安排"></textarea>').join('')
const fields=slots.map((_,i)=>$('slot'+i))
const key='sylvinne.lab-calendar.v1'
const pad=n=>String(n).padStart(2,'0')
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
function parse(str){
 const obj=JSON.parse(str)
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||!Object.entries(obj).every(([k,v])=>/^[1-9]\d{3}-\d\d-\d\d$/.test(k)&&iso(new Date(k+'T12:00:00'))===k&&Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='string'||(typeof x?.text==='string'&&typeof x.help==='boolean'&&typeof x.show==='boolean'))))throw Error()
 for(const k in obj)obj[k]=obj[k].map(x=>typeof x==="string"?{text:x,help:false,show:false}:x)
 return obj
}
let view=new Date(),plans={},snapshot,original
function read(){
 try{
  snapshot=localStorage.getItem(key)
  const saved=decodeBackup(snapshot??'{}');plans=saved.plans;tasks=saved.tasks
  $('status').innerHTML=icon(6)+'本地保存'
 }catch{$('status').textContent='本地数据读取失败';snapshot=undefined}
}
function save(obj,nextTasks=tasks){
 try{
  if(snapshot!==localStorage.getItem(key)){alert('数据已变更或无法读取，请先备份当前输入并刷新页面。');return false}
  const value=JSON.stringify(pack(obj,nextTasks))
  localStorage.setItem(key,value)
  snapshot=value;plans=obj;tasks=nextTasks
  $('status').innerHTML=icon(6)+'已保存到本地'
  return true
 }catch{alert('本地保存失败，请检查浏览器存储权限和剩余空间。');return false}
}
function render(){
 const y=view.getFullYear(),m=view.getMonth(),today=iso(new Date())
 const offset=(new Date(y,m,1).getDay()+6)%7
 const rows=Math.ceil((offset+new Date(y,m+1,0).getDate())/7)
 $('month').textContent=y+'年'+(m+1)+'月'
 $('days').replaceChildren()
 $('days').style.setProperty('--rows',rows)
 let count=0
 const grouped=shared?{}:taskGroups()
 for(let i=0;i<rows*7;i++){
  const date=new Date(y,m,i+1-offset),k=iso(date),out=date.getMonth()!==m
  const cell=document.createElement('button')
  cell.className='day'+(i%7>4?' weekend':'')+(out?' out':'')+(k===today?' today':'')
  cell.innerHTML='<span class="num">'+date.getDate()+'</span>'
  let desc=k+' 星期'+weekdays[i%7]
  for(const task of grouped[k]||[]){
   const chip=document.createElement('span')
   const state=taskState(task)
   chip.className='deadline '+state.css
   chip.textContent=(task.done?'✓ ':'DDL ')+task.time+' '+task.name
   chip.title=state.label+' · '+chip.textContent
   desc+=' '+chip.title
   cell.append(chip)
  }
  const items=shared?(events[k]||[]).map(e=>[e.title+(e.help?' · '+e.count+'人':''),e.slot,e.help&&!e.locked&&!isPast(k)]).sort((a,b)=>a[1]-b[1]):(plans[k]||[]).map((v,j)=>[v.text,j,v.help])
  items.forEach(([v,j,help])=>{
   if(!v.trim())return
   if(!out)count++
   const e=document.createElement('span')
   e.className='event '+'abc'[j]
   e.innerHTML=icon(j)+'<span></span>'
   e.lastChild.textContent=v
   if(help)e.insertAdjacentHTML('afterbegin','<b>需人手</b>')
   e.title=slots[j]+' · '+(help?'需要人手 · ':shared?'仅展示 · ':'')+v
   desc+=' '+e.title
   cell.append(e)
  })
  cell.setAttribute('aria-label',desc)
  cell.onclick=()=>shared?details(k):edit(k)
  $('days').append(cell)
 }
 if(!shared)renderTasks()
 $('count').textContent=shared?(loaded?'本月 '+count+' 场活动':''):'本月已安排 '+count+' 个时段'
}
function navigate(delta){
 const d=new Date(view.getFullYear(),view.getMonth()+delta,1)
 if(d.getFullYear()>=1000&&d.getFullYear()<=9999){view=d;render()}
}
$('prev').onclick=()=>navigate(-1)
$('next').onclick=()=>navigate(1)
$('today').onclick=()=>{view=new Date();render()}
$('add').onclick=()=>edit(iso(iso(view).slice(0,7)===iso(new Date()).slice(0,7)?new Date():view))
function values(){return fields.map((f,i)=>({text:f.value,help:$('help'+i).checked,show:$('show'+i).checked}))}
function fill(day){
 fields.forEach((f,i)=>{
  f.value=day?.[i]?.text||''
  $('help'+i).checked=!!day?.[i]?.help
  $('show'+i).checked=!!day?.[i]?.show
  updateOptions(i)
 })
}
function edit(k){
 $('date').value=k
 original=k
 fill(plans[k])
 renderDayTasks(k)
 $('heading').textContent='星期'+weekdays[(new Date(k+'T12:00:00').getDay()+6)%7]+' · 实验安排'
 if(!$('editor').open)$('editor').showModal()
}
$('date').onchange=()=>{
 if(!$('date').validity.valid)return
 if(values().some((s,i)=>s.text!==(plans[original]?.[i]?.text||'')||s.help!==!!plans[original]?.[i]?.help||s.show!==!!plans[original]?.[i]?.show)&&!confirm('切换日期会放弃未保存的修改，继续吗？')){$('date').value=original;return}
 edit($('date').value)
}
$('clear').onclick=()=>{if(confirm('清空当天三个时段？点击保存后生效。'))fill()}
$('form').onsubmit=e=>{
 e.preventDefault()
 const obj={...plans},v=values().map(x=>({text:x.text.trim(),help:!!x.text.trim()&&x.help,show:!!x.text.trim()&&x.show}))
 if(v.some(x=>x.text))obj[original]=v
 else delete obj[original]
 if(save(obj)){
  view=new Date(original+'T12:00:00')
  $('editor').close();render()
 }
}
$('data').onclick=()=>$('backup').showModal()
$('download').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(pack(plans,tasks),null,2)],{type:'application/json'}))
 a.download='实验日历-'+iso(new Date())+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('restore').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{
  const {plans:obj,tasks:incoming}=decodeBackup(await f.text())
  const n=Object.keys(obj).filter(k=>plans[k]).length
  if(confirm('导入 '+Object.keys(obj).length+' 天的安排，覆盖其中 '+n+' 天已有的记录。合并 '+incoming.length+' 项 DDL，同一任务将覆盖。继续吗？')&&save({...plans,...obj},mergeTasks(incoming))){
   $('backup').close();render()
  }
 }catch{alert('无法读取，请选择实验日历导出的 JSON 文件。')}
}
window.addEventListener('storage',e=>{if((!e.key||e.key===key)&&!$('editor').open&&!$('ddlEditor').open){read();render()}})


$('mail').onclick=()=>{
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
 const upcoming=Object.fromEntries(Object.entries(plans)
  .filter(([date])=>date>=today)
  .map(([date,records])=>[date,records.map(({text,help})=>({text,help}))]))
 const data=JSON.stringify(upcoming)
 const tooLarge=new TextEncoder().encode(data).length>48000
 $('mailSummary').textContent='预览本机安排 · '+Object.keys(upcoming).length+' 天'
 $('mailPreview').value=data
 $('mailPreview').parentElement.open=false
 $('copyPlans').disabled=tooLarge||snapshot===undefined
 $('copyStatus').textContent=snapshot===undefined?'无法读取本机日程。':tooLarge?'数据超出容量，暂时无法复制。':''
 $('reminders').showModal()
}
$('copyPlans').onclick=async()=>{
 try{
  await navigator.clipboard.writeText($('mailPreview').value)
  $('copyStatus').textContent='已复制。请在 GitHub 保存 PRIVATE_PLANS 才能完成同步。'
 }catch{
  $('mailPreview').parentElement.open=true
  $('mailPreview').select()
  $('copyStatus').textContent='请手动复制选中的内容。'
 }
}

$('todo').onclick=()=>{
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
 const list=$('todoDays')
 list.replaceChildren()
 const due=taskGroups(tasks.filter(t=>!t.done))
 const days=[...new Set([...Object.keys(plans),...Object.keys(due)])].filter(d=>d>=today&&(due[d]||plans[d]?.some(x=>x.text.trim()))).sort()
 const taskLines=d=>(due[d]||[]).map(t=>'DDL '+t.time+' '+t.name)
 const button=$('todoExport')
 button.disabled=true
 const selected=()=>Array.from(list.querySelectorAll('input:checked'),box=>box.value)
 const update=()=>{
  const n=selected().length
  button.disabled=!n
  button.textContent='下载所选安排（'+n+' 天）'
 }
 for(const day of days){
  const label=document.createElement('label'),box=document.createElement('input'),text=document.createElement('span')
  box.type='checkbox';box.value=day;box.onchange=update
  text.textContent=[day,...taskLines(day),...(plans[day]||[]).map((x,i)=>x.text?slots[i]+' '+(x.help?'【需要人手】':'')+x.text:'').filter(Boolean)].join('\n')
  label.append(box,text);list.append(label)
 }
 if(!days.length)list.textContent='今天及以后暂无本机安排。'
 update()
 button.onclick=()=>{
  const data={format:'lab-todo-v1',days:selected().map(date=>({date,deadlines:taskLines(date),slots:plans[date]?.map(x=>(x.help?'【需要人手】':'')+x.text)||['','','']}))}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  link.download='Lab-ToDo-'+today+'.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 }
 $('todoDialog').showModal()
}
