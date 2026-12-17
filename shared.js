const repo='Sylvinne/lab-calendar',base='https://github.com/'+repo+'/issues'
let events={},shared=true,loaded=false,selected,loading=false
const publicUrl=()=>location.href.split('#')[0]+'#public'
function switchMode(){
 shared=location.hash!=='#private'
 document.body.classList.toggle('public',shared)
 $('public').setAttribute('aria-pressed',shared)
 $('private').setAttribute('aria-pressed',!shared)
 $('hint').textContent=shared?'点击有活动的日期查看报名详情':'点击日期编辑，仅保存在本机'
 for(const d of document.querySelectorAll('dialog[open]'))d.close()
 render()
 if(shared)refresh()
}
$('public').onclick=()=>location.hash='public'
$('private').onclick=()=>location.hash='private'
window.onhashchange=switchMode
$('share').onclick=async()=>{
 try{await navigator.clipboard.writeText(publicUrl());$('share').textContent='已复制';setTimeout(()=>$('share').textContent='复制链接',1800)}
 catch{prompt('复制公开日历链接',publicUrl())}
}
function isPast(date){return date<iso(new Date())}
async function refresh(){
 if(loading)return
 loading=true;$('refresh').disabled=true
 $('feed').textContent='正在读取公开安排…'
 try{
  const list={}
  for(let page=1;;page++){
   const res=await fetch('https://api.github.com/repos/'+repo+'/issues?state=open&creator=Sylvinne&per_page=100&page='+page,{cache:'no-store',signal:AbortSignal.timeout(15000)})
   if(!res.ok)throw Error()
   const data=await res.json()
   for(const item of data){
    if(item.pull_request||item.user.login!=='Sylvinne')continue
    const match=item.title.match(/^【(实验|展示)】(\d{4}-\d\d-\d\d) (上午|下午|晚上) (.+)$/)
    if(!match)continue
    const [,type,date,time,title]=match
    const group=list[date]??=[]
    group.push({help:type==="实验",slot:slots.indexOf(time),title,url:base+'/'+item.number,count:item.reactions?.['+1']||0,body:(item.body||'').split('<!-- signup -->')[0].trim(),locked:item.locked})
   }
   if(data.length<100)break
  }
  events=list;loaded=true
  if($("editor").open)fields.forEach((_,i)=>updateOptions(i))
  $('feed').textContent=Object.keys(events).length?'仅「需人手」开放报名 · 按 👍 统计':'暂无公开活动 · 可在「我的日程」发布'
  render()
 }catch{
  $('feed').textContent=loaded?'更新失败，显示上次结果。':'读取失败，请刷新或'
  const link=document.createElement('a');link.href=base;link.textContent='查看活动帖';link.target='_blank';$('feed').append(link)
 }finally{loading=false;$('refresh').disabled=false}
}
$('refresh').onclick=refresh
function details(k){
 selected=k
 $('when').textContent=k+' · 公开安排'
 const box=$('entries')
 box.textContent=events[k]?.length?'':loaded?'当天暂无公开活动。':'暂未获取活动，请稍后刷新。'
 $('signupNote').hidden=true
 for(const e of [...(events[k]||[])].sort((a,b)=>a.slot-b.slot)){
  const section=document.createElement('section')
  section.className='entry'
  section.innerHTML=tag(e.slot)+'<h3></h3><p></p><div class="row"><span></span><a class="primary" target="_blank" rel="noopener noreferrer"></a></div>'
  section.querySelector('h3').textContent=e.title
  section.querySelector('p').textContent=e.body
  const active=e.help&&!isPast(k)&&!e.locked
  if(active)$('signupNote').hidden=false
  section.querySelector('.row span').textContent=!e.help?'无需人手 · 仅展示':(active?'需要人手':'报名已结束')+' · '+e.count+' 人报名'
  const a=section.querySelector('a');a.href=e.url
  if(active)a.textContent='去 GitHub 报名 ↗';else a.remove()
  box.append(section)
 }
 $('details').showModal()
}
$('publish').onclick=()=>{
 $('details').close()
 location.hash='private'
 window.addEventListener('hashchange',()=>edit(selected),{once:true})
}
function publish(i){
 const date=$('date').value
 const {help,show}=values()[i]
 if(!show)return
 if(!$('date').validity.valid||(help&&isPast(date)))return alert('请选择今天或之后的日期。')
 const text=fields[i].value.trim()
 if(!text)return alert('请先填写该时段的活动内容。')
 if(text.length>500)return alert('请将公开活动介绍缩短到 500 字以内。')
 if(!confirm((help?'需要人手，开放报名。':'仅公开展示，不开放报名。')+'将前往 GitHub 创建公开活动帖。仅 Sylvinne 发布的活动会显示。请核对以下信息，勿包含隐私或保密内容。\n\n'+date+' '+slots[i]+'\n'+text+'\n\n提交后返回公开日历刷新。关闭活动帖即可下架。'))return
 const title=(help?'【实验】':'【展示】')+date+' '+slots[i]+' '+Array.from(text.split('\n')[0]).slice(0,70).join('')
 const body=text+'\n\n<!-- signup -->\n---\n'+(help?'需要人手。报名请在本帖首条内容添加 👍，再次点击取消。账号公开，请勿提交个人信息。':'仅公开展示，无需人手，不开放报名。')+'\n\n[返回公开日历](https://sylvinne.github.io/lab-calendar/#public)'
 window.open(base+'/new?'+new URLSearchParams({title,body}),'_blank','noopener,noreferrer')
}
function updateOptions(i){
 const {help,show}=values()[i]
 const button=$('post'+i)
 button.hidden=!show
 button.textContent=help?'发布报名 ↗':'发布展示 ↗'
 const live=$('live'+i)
 live.replaceChildren()
 for(const e of events[original]||[]){
  if(e.slot!==i)continue
  const link=document.createElement('a')
  link.href=e.url;link.target='_blank';link.rel='noopener'
  link.textContent='已公开 · '+(e.help?'需要人手':'仅展示')+' · '+e.title+'（管理或下架 ↗）'
  live.append(link,document.createElement('br'))
 }
 live.hidden=!live.childElementCount
}
fields.forEach((field,i)=>{
 const row=document.createElement('div')
 row.className='options'
 const label=field.previousElementSibling
 label.before(row)
 row.append(label)
 for(const [name,text] of [['help','需要人手'],['show','公开展示']]){
  const option=document.createElement('label')
  const check=document.createElement('input')
  check.type='checkbox';check.id=name+i
  check.setAttribute('aria-label',slots[i]+text)
  check.onchange=()=>updateOptions(i)
  option.append(check,text);row.append(option)
 }
 const button=document.createElement('button')
 button.type='button';button.id='post'+i;button.onclick=()=>publish(i)
 row.append(button)
 const live=document.createElement('div')
 live.id='live'+i;live.className='live'
 field.after(live)
})
read()
if(!location.hash&&(Object.keys(plans).length||tasks.length))history.replaceState(null,'','#private')
switchMode()
if(!shared)refresh()
