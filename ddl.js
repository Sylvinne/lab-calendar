let tasks=[],editingTask
function pack(plans,tasks){return {format:'lab-calendar-v2',plans,tasks}}
function decodeBackup(raw){
 const obj=JSON.parse(raw)
 if(obj?.format!=='lab-calendar-v2')return pack(parse(raw),[])
 const ids=new Set()
 if(!Array.isArray(obj.tasks))throw Error()
 for(const t of obj.tasks){
  if(typeof t.id!=='string'||!/^[-\da-f]{36}$/i.test(t.id)||ids.has(t.id)||
    typeof t.name!=='string'||!t.name.trim()||typeof t.note!=='string'||typeof t.done!=='boolean'||
    !/^[1-9]\d{3}-\d\d-\d\d$/.test(t.date)||iso(new Date(t.date+'T12:00'))!==t.date||
    typeof t.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))throw Error()
  ids.add(t.id)
 }
 return pack(parse(JSON.stringify(obj.plans)),obj.tasks)
}
function mergeTasks(incoming){
 return [...new Map([...tasks,...incoming].map(t=>[t.id,t])).values()]
}
function sortedTasks(items){
 return [...items].sort((a,b)=>Number(a.done)-Number(b.done)||(a.date+a.time).localeCompare(b.date+b.time))
}
function taskGroups(items=tasks){
 const groups={}
 for(const t of sortedTasks(items))(groups[t.date]??=[]).push(t)
 return groups
}
function taskState(t){
 const delta=new Date(t.date+'T'+t.time)-Date.now()
 if(t.done)return {css:'finished',label:'已完成'}
 if(delta<=0)return {css:'overdue',label:'已逾期'}
 if(delta<=86400000)return {css:'soon',label:'剩余 '+(delta<3600000?Math.ceil(delta/60000)+' 分钟':Math.ceil(delta/3600000)+' 小时')}
 return {css:'',label:'待完成'}
}
function taskRow(t){
 const row=document.createElement('div')
 row.className='taskRow'
 const box=document.createElement('input'),btn=document.createElement('button')
 box.type='checkbox';box.checked=t.done;box.setAttribute('aria-label','完成 '+t.name)
 box.onchange=()=>{
  if(!save(plans,mergeTasks([{...t,done:box.checked}]))){box.checked=t.done;return}
  render()
 }
 const state=taskState(t)
 btn.type='button';btn.className=state.css;btn.textContent=t.name
 const meta=document.createElement('small')
 meta.textContent=t.date+' '+t.time+' · '+state.label
 btn.append(meta)
 btn.onclick=()=>openTask(t.date,t)
 row.append(box,btn)
 return row
}
function renderDayTasks(date){
 $('ddlDay').replaceChildren(...sortedTasks(tasks.filter(t=>t.date===date)).map(taskRow))
}
function renderTasks(){
 const pending=tasks.filter(t=>!t.done).length
 const late=tasks.filter(t=>taskState(t).css==='overdue').length
 $('ddlOpen').textContent='DDL 任务'+(pending?' · '+pending:'')
 $('ddlOpen').classList.toggle('urgent',late>0)
 $('ddlSummary').textContent=pending+' 项待完成 · '+late+' 项逾期 · '+(tasks.length-pending)+' 项已完成'
 $('ddlItems').replaceChildren(...sortedTasks(tasks).map(taskRow))
 if(!tasks.length)$('ddlItems').textContent='还没有截止任务，点击下方按钮添加。'
 if($('editor').open)renderDayTasks(original)
}
function openTask(day,t){
 editingTask=t
 $('ddlHeading').textContent=t?'编辑 DDL':'新建 DDL'
 $('ddlName').value=t?.name||''
 $('ddlName').setCustomValidity('')
 $('ddlDate').value=day
 $('ddlTime').value=t?.time||'23:59'
 $('ddlNote').value=t?.note||''
 $('ddlDelete').hidden=!t
 $('ddlEditor').showModal()
 $('ddlName').focus()
}
$('ddlOpen').onclick=()=>{renderTasks();$('ddlList').showModal()}
$('ddlAdd').onclick=()=>openTask(iso(new Date()))
$('ddlAddDay').onclick=()=>{if($('date').reportValidity())openTask($('date').value)}
$('ddlName').oninput=()=>$('ddlName').setCustomValidity('')
$('ddlForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('ddlName').value.trim()
 if(!name){$('ddlName').setCustomValidity('请填写任务名称');$('ddlName').reportValidity();return}
 const t={id:editingTask?.id||crypto.randomUUID(),done:editingTask?.done||false,name,date:$('ddlDate').value,time:$('ddlTime').value,note:$('ddlNote').value.trim()}
 if(save(plans,mergeTasks([t]))){
  view=new Date(t.date+'T12:00')
  $('ddlEditor').close()
  render()
 }
}
$('ddlDelete').onclick=()=>{
 if(editingTask&&confirm('删除任务「'+editingTask.name+'」？')&&save(plans,tasks.filter(t=>t.id!==editingTask.id))){
  $('ddlEditor').close();render()
 }
}
setInterval(()=>{if(!shared&&tasks.length&&!$('ddlEditor').open)render()},60000)
