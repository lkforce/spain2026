const $=id=>document.getElementById(id)
const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
function button(parent,text,fn,active=false){
 const b=make('button',text)
 b.onclick=fn
 b.classList.toggle('active',active)
 parent.append(b)
 return b
}
let familyNames=['A','B','C']
const named=s=>s.replace(/[ABC]/g,c=>familyNames['ABC'.indexOf(c)]+' ')
let plan={},all=[],items=[],day='',i=0,timer,map,marks=[],line,dates=[],timed=[]
const pad=n=>String(n).padStart(2,'0')
const label=d=>d?'DAY '+pad(1+(Date.parse(d)-Date.parse(dates[0]))/86400000):'날짜 미확인'
const displayTime=p=>p.window||p.time||'시간 미확인'
const stamp=p=>Date.parse(p.date+'T'+p.time+'Z')/1000
const locationName=p=>p.place||p.gps?.join(', ')||'위치 미확인'
const periods=['새벽','아침','오전','점심','오후','저녁','밤']
const period=p=>p.time?periods[[6,9,12,14,18,21,24].findIndex(n=>Number(p.time.slice(0,2))<n)]:'시간 미확인'
function options(id,list){
 const old=$(id).value
 $(id).replaceChildren(...list.map(s=>make('option',s)))
 if(id==='family')for(const o of $(id).options){
 const val=o.value
 o.textContent=named(val.replace('=','정확히 · '))
 o.value=val
 }
 if(list.includes(old))$(id).value=old
}
function modal(title){
 $('heading').textContent=title
 $('body').replaceChildren()
 $('panel').showModal()
 return $('body')
}
function thumb(p){
 const img=new Image()
 img.loading='lazy'
 img.alt=p.name
 img.src='private/'+p.id+'-sm.jpg'
 img.onclick=()=>{$('panel').close();show(items.indexOf(p))}
 return img
}
function prepare(){
 all.sort((a,b)=>(a.date||'9999')>(b.date||'9999')?1:(a.date||'9999')<(b.date||'9999')?-1:(a.time||a.slot||'99').localeCompare(b.time||b.slot||'99'))
 dates=[...all.map(p=>p.date).filter(Boolean),...Object.keys(plan)].sort()
 options('family',['가족 전체','A','B','C','=A','=B','=C','=AB','=AC','=BC','=ABC','풍경','미분류'])
 options('period',['시간 전체',...periods,'시간 미확인'])
 options('place',['장소 전체',...new Set(all.map(locationName))])
 rebuild(localStorage.last)
}
function rebuild(id){
 stop()
 const person=$('family').value
 items=all.filter(p=>(!day||(p.date||'?')===day)&&
 (!$('place').selectedIndex||locationName(p)===$('place').value)&&
 (!$('period').selectedIndex||period(p)===$('period').value)&&
 (!$('family').selectedIndex||(person.startsWith('=')?p.tags===person.slice(1):person==='미분류'?!p.tags:p.tags?.includes(person))))
 $('days').replaceChildren()
 function add(d,t){button($('days'),t,()=>{day=d;rebuild()},day===d)}
 add('','ALL')
 if(dates.length){
 const span=(Date.parse(dates.at(-1))-Date.parse(dates[0]))/86400000
 if(span<366)for(let n=0;n<=span;n++)add(new Date(Date.parse(dates[0])+n*86400000).toISOString().slice(0,10),'DAY '+pad(n+1))
 else for(const d of new Set(dates))add(d,label(d))
 }
 if(all.some(p=>!p.date))add('?','날짜 미확인')
 $('days').scrollLeft=($('days').querySelector('.active')?.offsetLeft||0)-100
 $('film').replaceChildren(...items.map(thumb))
 timed=items.filter(p=>Number.isFinite(stamp(p)))
 $('range').min=timed.length?stamp(timed[0]):0
 $('range').max=timed.length?stamp(timed.at(-1)):1
 $('start').textContent=timed[0]?.time||'—'
 $('end').textContent=timed.at(-1)?.time||'—'
 draw()
 show(Math.max(0,items.findIndex(p=>p.id===id)),true)
}
function draw(){
 const paths=$('stops')
 paths.replaceChildren()
 let prev
 items.forEach((p,j)=>{
  const key=p.date+locationName(p)
  if(key!==prev){
   const el=button(paths,(p.time?.slice(0,5)||p.window||'—')+'  '+locationName(p),()=>show(j))
   el.dataset.start=j
   prev=key
  }
 })
 if(!map)return
 marks.forEach(m=>m.setMap(null))
 line?.setMap(null)
 marks=[]
 const bounds=new google.maps.LatLngBounds(),path=[]
 items.forEach((p,j)=>{
 if(!p.gps){path.push(null);return}
 const [lat,lng]=p.gps,position={lat,lng}
 bounds.extend(position)
 path.push(position)
 const m=new google.maps.Marker({map,position,title:locationName(p),label:String(j+1)})
 m.addListener('click',()=>show(j))
 marks[j]=m
 })
 const segments=[]
 for(let j=1;j<path.length;j++)if(path[j]&&path[j-1])segments.push(new google.maps.Polyline({map,path:path.slice(j-1,j+1),strokeOpacity:0,icons:[{icon:{path:'M 0,-1 0,1',strokeColor:'#b95538',strokeOpacity:1,scale:2},repeat:'12px'}]}))
 line={setMap:m=>segments.forEach(s=>s.setMap(m))}
 if(!bounds.isEmpty())map.fitBounds(bounds,50)
}
function show(j,overview=false){
 const old=items[i]
 i=Math.min(items.length-1,Math.max(0,j))
 const p=items[i]
 $('summary').textContent=plan[day||p?.date]?'일정표  ·  '+(day||p.date)+'   '+plan[day||p.date]:'Spain 2026  /  Our Family Journey'
 const stops=[...$('stops').children]
 const current=stops.filter(b=>Number(b.dataset.start)<=i).at(-1)
 stops.forEach(b=>b.classList.toggle('active',b===current))
 if(current)$('stops').scrollLeft=current.offsetLeft-12
 $('external').hidden=!p?.gps
 const query=p?.gps?.join(',')
 if(query)$('external').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)
 $('routeInfo').textContent=p?.estimate?'사진·일정 기준 추정':query?'입력 위치':'좌표 미확인'
 if(!map&&!localStorage.maps){
  if(query){
   if($('map').dataset.q!==query){
    const frame=document.createElement('iframe')
    frame.title='Google Maps · '+locationName(p)
    frame.referrerPolicy='no-referrer'
    frame.src='https://maps.google.com/maps?q='+encodeURIComponent(query)+'&z='+(p.wide?11:15)+'&hl=ko&output=embed'
    $('map').replaceChildren(frame)
    $('map').dataset.q=query
   }
  }else{
   $('map').dataset.q=''
   $('map').textContent=p?'위치를 특정할 수 없는 사진입니다':'표시할 촬영 위치가 없습니다'
  }
 }
 $('byline').textContent=p?[named(p.tags||'미분류'),p.review?'분류 후보':'',p.note|| (p.adjusted?'시각 추정':'')].filter(Boolean).join(' · '):''
 $('viewer').replaceChildren()
 $('count').textContent=p?label(p.date)+' · '+p.date+' '+displayTime(p)+' · '+(i+1)+' / '+items.length:'OUR FAMILY JOURNEY'
 $('title').textContent=p?locationName(p):all.length?'조건에 맞는 사진이 없습니다':'Spain 2026'
 for(const k of ['prev','next','play','edit'])$(k).disabled=!p
 $('range').disabled=!p||!timed.includes(p)||timed.length<2
 if(!p){$('viewer').textContent=all.length?'필터를 초기화해 주세요':'spain2026 앨범 연결 대기 중';return}
 localStorage.last=p.id
 const img=new Image()
 img.src='private/'+p.id+'.jpg'
 img.alt=p.name
 img.onclick=()=>$('viewer').requestFullscreen?.()
 $('viewer').append(img)
 if(timed.includes(p))$('range').value=stamp(p)
 $('film').querySelector('.active')?.classList.remove('active')
 const t=$('film').children[i]
 t.classList.add('active')
 $('film').scrollLeft=t.offsetLeft-$('film').offsetLeft-$('film').clientWidth/2+48
 marks.forEach((m,n)=>{m.setOpacity(n===i?1:.55);m.setZIndex(n===i?99999:n)})
 if(map&&p.gps&&!overview&&String(old?.gps)!==String(p.gps)){map.panTo(marks[i].getPosition());if(map.getZoom()<12)map.setZoom(14)}
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ 재생'}
$('play').onclick=()=>{
 if(timer)return stop()
 if(i===items.length-1)show(0)
 $('play').textContent='Ⅱ 정지'
 timer=setInterval(()=>i+1<items.length?show(i+1):stop(),Number(localStorage.speed||3)*1000)
}
$('prev').onclick=()=>show(i-1)
$('next').onclick=()=>show(i+1)
let x
$('viewer').ontouchstart=e=>x=e.touches[0].clientX
$('viewer').ontouchend=e=>{const d=x-e.changedTouches[0].clientX;if(Math.abs(d)>50)show(i+Math.sign(d))}
onkeydown=e=>{if(!$('panel').open&&e.target===document.body&&e.key.startsWith('Arrow'))show(i+(e.key==='ArrowLeft'?-1:1))}
$('range').oninput=()=>{const diff=p=>Math.abs(stamp(p)-$('range').value);show(items.indexOf(timed.reduce((a,b)=>diff(a)<diff(b)?a:b)))}
const filters=['family','place','period']
filters.forEach(k=>$(k).onchange=()=>rebuild())
$('reset').onclick=()=>{day='';filters.forEach(k=>$(k).selectedIndex=0);rebuild()}
for(const name of ['지도','일정','장소','가족','사진']){
 button($('menus'),name,()=>{
 stop()
 if(name==='지도'){draw();show(i,true);return}
 const b=modal(name)
 if(!items.length)b.append(plan[day]||'표시할 사진이 없습니다.')
 if(name==='사진')b.append(...items.map(thumb))
 else if(name==='일정'){
 let date
 items.forEach((p,n)=>{
 if(date!==p.date){date=p.date;b.append(make('h3',label(date)+' '+date+' · '+(plan[date]||'')))}
 button(b,displayTime(p)+' · '+locationName(p),()=>{$('panel').close();show(n)})
 })
 }else{
 const k=name==='가족'?'family':'place'
 for(const o of $(k).options)button(b,o.textContent,()=>{$(k).value=o.value;$('panel').close();rebuild()})
 }
 },name==='지도')
}
function field(b,label,value,type='text'){
 const l=make('label',label),a=make('input','')
 a.type=type;a.value=value||''
 l.append(a);b.append(l);return a
}
$('edit').onclick=()=>{
 stop()
 const p=items[i],b=modal('사진 정보 수정')
 const place=field(b,'장소 ',p.place),date=field(b,'날짜 ',p.date,'date'),time=field(b,'시각 ',p.time,'time'),gps=field(b,'위도, 경도 ',p.gps?.join(','))
 time.step=1
 const tags=field(b,'가족 ('+familyNames.map((n,j)=>'ABC'[j]+' '+n).join(', ')+' · 조합 또는 풍경) ',p.tags)
 button(b,'저장',()=>{
 const pair=gps.value.trim()?gps.value.split(',').map(Number):null
 if(pair&&(pair.length!==2||pair.some((n,j)=>!Number.isFinite(n)||Math.abs(n)>[90,180][j]||!gps.value.split(',')[j].trim())))return alert('좌표를 확인하세요')
 if(!/^(풍경|A?B?C?)$/.test(tags.value))return alert('가족 태그를 확인하세요')
 const data={slot:null,window:null,note:null,adjusted:false,review:false,estimate:gps.value===p.gps?.join(',')&&p.estimate,place:place.value.trim(),date:date.value,time:time.value,gps:pair,tags:tags.value}
 localStorage.setItem(p.id,JSON.stringify(data));Object.assign(p,data)
 $('panel').close();prepare()
 })
}
$('settings').onclick=()=>{
 const b=modal('설정')
 b.append('기본 지도는 선택한 좌표를 Google로 보냅니다. 전체 경로를 한 지도에 표시하려면 사이트 제한을 적용한 Maps JavaScript API 키를 사용하세요. 지도 이용 시 지도 영역이 Google에 전달됩니다. 점선은 추정 경로입니다.')
 const key=field(b,'지도 키 ',localStorage.maps,'password'),speed=field(b,'사진당 초 ',localStorage.speed||3,'number')
 button(b,'저장 후 다시 열기',()=>{localStorage.maps=key.value.trim();localStorage.speed=Math.max(1,+speed.value);location.reload()})
}
$('map').innerHTML='<aside><small>GOOGLE MAPS</small><h2>여행 지도 연결</h2>설정에서 지도 키를 등록하세요.</aside>'
if(localStorage.maps){
 window.initMap=()=>{
 $('map').replaceChildren()
 map=new google.maps.Map($('map'),{center:{lat:40,lng:-3},zoom:6,maxZoom:19,mapTypeControl:false,streetViewControl:false})
 draw();show(i,true)
 }
 const script=document.createElement('script')
 script.src='https://maps.googleapis.com/maps/api/js?callback=initMap&key='+encodeURIComponent(localStorage.maps)
 document.head.append(script)
}
Promise.all(['album','plan','names'].map(k=>fetch('private/'+k+'.json').then(r=>r.ok?r.json():null).catch(()=>null))).then(([rows,schedule,names])=>{
 plan=schedule||{};if(names)familyNames=names
 rows=rows||[]
 all=rows.map(p=>Object.assign(p,JSON.parse(localStorage.getItem(p.id)||'{}')))
 prepare()
}).catch(()=>{$('title').textContent='앨범을 읽을 수 없습니다'})
navigator.serviceWorker?.register('./sw.js')
function routeView(){
 stop()
 const b=modal('동선 · 추정 위치')
 const visits=[]
 for(const [idx,p] of items.entries()){
  if(!p.gps||!p.date)continue
  const last=visits.at(-1)
  if(last&&last.place===locationName(p)&&last.date===p.date){if(p.time)last.end=p.time;last.count++;continue}
  visits.push({date:p.date,place:locationName(p),gps:p.gps,time:p.time||p.slot||"",end:p.time||p.slot||"",count:1,idx})
 }
 if(!visits.length){b.append('이 조건에는 위치와 날짜가 있는 사진이 없습니다.');return}
 b.append('번호를 누르면 사진과 지도가 함께 이동합니다. 점선은 방문 순서이며 실제 이동 경로는 확인되지 않았습니다.')
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 640 340')
 svg.style='display:block;background:#e8efee;width:100%;margin:12px auto;border-radius:16px'
 b.append(svg)
 function drawShape(type,attrs,parent=svg){
  const node=document.createElementNS(svg.namespaceURI,type)
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
  parent.append(node);return node
 }
 const xs=visits.map(v=>v.gps[1]*Math.cos(visits[0].gps[0]*Math.PI/180)),ys=visits.map(v=>-v.gps[0])
 const size=a=>Math.max(...a)-Math.min(...a)
 const scale=Math.min(570/(size(xs)||0.00001),270/(size(ys)||0.00001))
 const pos=(a,n)=>scale*(a[n]-(Math.min(...a)+Math.max(...a))/2)
 const points=visits.map((v,n)=>[320+pos(xs,n),170+pos(ys,n)])
 drawShape('polyline',{points:points.join(' '),fill:'none',stroke:'#276b91','stroke-width':3,'stroke-dasharray':'6 5'})
 const used=[]
 for(const [n,v] of visits.entries()){
  const go=()=>{$('panel').close();show(v.idx)}
  const [x,y]=points[n]
  const selected=i>=v.idx&&i<v.idx+v.count
  if(!used.some(([a,c])=>Math.hypot(a-x,c-y)<23)||selected){
   const g=drawShape('g',{transform:'translate('+x+' '+y+')',cursor:'pointer'})
   drawShape('circle',{r:13,fill:selected?'#b95538':'#142b44'},g)
   drawShape('text',{y:5,'text-anchor':'middle',fill:'white','font-size':13},g).textContent=n+1
   g.onclick=go
   used.push([x,y])
  }
  if(!n||visits[n-1].date!==v.date)b.append(make('h3',label(v.date)+' · '+v.date))
  button(b,(n+1)+'  '+v.time.slice(0,5)+(v.time!==v.end?'–'+v.end.slice(0,5):'')+'  '+v.place+' · '+v.count+'장',go,selected)
 }
}
$('route').onclick=routeView
