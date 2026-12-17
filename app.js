/* Studia — aplicativo acadêmico pessoal, estático, dados locais.
   Persistência: localStorage (dados estruturados) + IndexedDB (arquivos).
   Sem servidor, sem login real, sem IA externa. O "assistente" é local e avisa isso. */
'use strict';
const KEY='studia_data_v1';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const uid=()=> 'id_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isoLocal=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayStr=()=>isoLocal(new Date());
const fmtDate=s=>{if(!s)return'—';const p=s.split('-');return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:s};
const fmtHours=m=>{const h=Math.floor(m/60),mm=m%60;return h?`${h}h ${String(mm).padStart(2,'0')}min`:`${mm}min`};
const WEEKDAYS=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
function defaultData(){return{profile:{name:'',email:'',course:'',institution:'',photo:'',currentPeriodId:'',setupDone:false},
settings:{theme:'light',notifications:{attendance:true,exams:true,tasks:true,reviews:true,checkins:true,goals:true,time:'08:00',quietStart:'22:00'},ai:{endpoint:'',apiKey:'',allowMaterials:true},pin:''},
periods:[],disciplines:[],attendance:[],grades:[],tasks:[],checkins:[],contents:[],notes:[],filesMeta:[],questions:[],quizzes:[],chats:[],goals:[],hours:{required:0,categories:['Curso','Palestra','Voluntariado']},activities:[],wishlist:[],sessions:[],
dashboard:[{id:'resumo',label:'Resumo do dia',visible:true,highlight:false},{id:'aulas',label:'Aulas do dia',visible:true,highlight:false},{id:'freq',label:'Frequência',visible:true,highlight:false},{id:'tarefas',label:'Tarefas pendentes',visible:true,highlight:false},{id:'provas',label:'Próximas provas e trabalhos',visible:true,highlight:false},{id:'metas',label:'Metas acadêmicas',visible:true,highlight:false},{id:'progresso',label:'Progresso dos conteúdos',visible:true,highlight:false},{id:'desempenho',label:'Desempenho',visible:true,highlight:false},{id:'chat',label:'Atalho para o chat com IA',visible:true,highlight:true}]}}
let data;
try{data=JSON.parse(localStorage.getItem(KEY))||defaultData()}catch(e){data=defaultData()}
if(!data.dashboard)data=defaultData();
let lastSavedAt=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(data));lastSavedAt=new Date();idbPutData(KEY,JSON.stringify(data));const si=document.querySelector('#storage-info');if(si)si.textContent=storageInfoText()}catch(e){toast('Não foi possível salvar (armazenamento cheio).','error')}};
function storageInfoText(){let n=0;try{n=(localStorage.getItem(KEY)||'').length}catch(e){}return `Dados salvos localmente: ${n.toLocaleString('pt-BR')} caracteres · ${data.filesMeta.length} arquivo(s) na biblioteca`+(lastSavedAt?` · último salvamento às ${lastSavedAt.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'')+' · cópia de segurança também guardada no aparelho.'}
function toast(msg,type){const t=document.createElement('div');t.className='toast';t.textContent=msg;if(type==='error')t.style.background='#b3261e';$('#toast-root').appendChild(t);setTimeout(()=>t.remove(),3200)}
function openModal(html){$('#modal-root').innerHTML=`<div class="modal" role="dialog" aria-modal="true"><div class="modal-box">${html}<div style="text-align:right;margin-top:12px"><button class="btn" onclick="document.getElementById('modal-root').innerHTML=''">Fechar</button></div></div></div>`}
function confirmDlg(msg,onYes){$('#modal-root').innerHTML=`<div class="modal"><div class="modal-box"><p>${esc(msg)}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" onclick="document.getElementById('modal-root').innerHTML=''">Cancelar</button><button class="btn danger" id="confirm-yes">Confirmar</button></div></div></div>`;$('#confirm-yes').onclick=()=>{$('#modal-root').innerHTML='';onYes()}}
// IndexedDB — arquivos
let idb=null;
function openIDB(){return new Promise(res=>{const r=indexedDB.open('studia_files',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('files'))r.result.createObjectStore('files',{keyPath:'id'});if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv',{keyPath:'key'})};r.onsuccess=()=>{idb=r.result;res(true)};r.onerror=()=>res(false)})}
function idbPutData(key,value){return new Promise(res=>{if(!idb)return res(false);try{const t=idb.transaction('kv','readwrite');t.objectStore('kv').put({key,value});t.oncomplete=()=>res(true);t.onerror=()=>res(false)}catch(e){res(false)}})}
function idbGetData(key){return new Promise(res=>{if(!idb)return res(null);try{const r=idb.transaction('kv').objectStore('kv').get(key);r.onsuccess=()=>res(r.result?r.result.value:null);r.onerror=()=>res(null)}catch(e){res(null)}})}
function idbPut(id,blob){return new Promise(res=>{if(!idb)return res(false);const t=idb.transaction('files','readwrite');t.objectStore('files').put({id,blob});t.oncomplete=()=>res(true);t.onerror=()=>res(false)})}
function idbGet(id){return new Promise(res=>{if(!idb)return res(null);const r=idb.transaction('files').objectStore('files').get(id);r.onsuccess=()=>res(r.result?r.result.blob:null);r.onerror=()=>res(null)})}
function idbDel(id){if(!idb)return;idb.transaction('files','readwrite').objectStore('files').delete(id)}
// Navegação
const VIEWS=[['inicio','Início'],['academica','Vida acadêmica'],['cronograma','Agenda'],['foco','Foco'],['biblioteca','Biblioteca e caderno digital'],['estudos','Central de estudos'],['chat','Assistente'],['desempenho','Evolução'],['horas','Horas e metas'],['mais','Mais'],['config','Configurações']];
const TITLES={inicio:['Início','Um passo de cada vez.',''],academica:['Vida acadêmica','Períodos, disciplinas, frequência e notas.',''],cronograma:['Calendário','Sua agenda de aulas, entregas e blocos de estudo.','Agenda'],foco:['Foco','Um tempo só para você e seus estudos.','Pomodoro'],biblioteca:['Biblioteca','Materiais, arquivos e seu caderno digital.','Biblioteca e caderno digital'],estudos:['Central de estudos','Questões, simulados e revisão de erros.','Estudos'],chat:['Assistente','Assistente local — baseado nos seus materiais.','Pergunte aos seus materiais'],desempenho:['Evolução','Domínio dos conteúdos, sem pressa e sem cobrança.','Desempenho'],horas:['Horas complementares','Horas, validação e suas metas.','Evolução'],mais:['Mais','Tudo o resto, organizado e fora do caminho.',''],config:['Configurações','Perfil, tema, notificações, PIN e backup.','Mais'],tempo:['Tempo de estudo','Veja o quanto você já estudou, sem cobrança.','Foco']};
const TAB_OF={inicio:'inicio',academica:'academica',cronograma:'cronograma',foco:'foco',biblioteca:'mais',estudos:'mais',chat:'mais',desempenho:'mais',horas:'mais',mais:'mais',config:'mais',tempo:'foco'};
let currentView='inicio', calMode='dia', schedMode='dia', openDiscId=null, openDiscTab='overview', currentChatId=null;
let dashDay=todayStr();
const IC={
inicio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/></svg>',
foco:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>',
mais:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
academica:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h13a1 1 0 0 1 1 1v15H6a1 1 0 0 1-1-1z"/><path d="M5 19a1 1 0 0 1 1-1h13"/></svg>',
cronograma:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
biblioteca:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4v16M10 4v16M15 4v16M20 4v16"/><path d="M3 20h18"/></svg>',
estudos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/></svg>',
desempenho:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
horas:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-2.5L17 21l-1.5-7.5"/></svg>',
config:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>',
clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
check2:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12.5l5 5L20 6.5"/><path d="M2 17.5l2 2"/></svg>'};
function openDrawer(){const d=$('#app-drawer');if(d)d.classList.remove('hidden')}
function closeDrawer(){const d=$('#app-drawer');if(d)d.classList.add('hidden')}
window.selectDashDay=iso=>{dashDay=iso;renderDashboard()};
function overallAvg(){if(!data.grades.length)return null;let n=0,d=0;data.grades.forEach(g=>{const w=Number(g.weight)||1;n+=Number(g.score)*w;d+=w});return d?n/d:null}
function weekOf(iso){const base=new Date(iso+'T12:00:00');const dow=(base.getDay()+6)%7;base.setDate(base.getDate()-dow);return Array.from({length:7},(_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return d})}
const DOW_PT=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
function classesOn(iso){const dow=new Date(iso+'T12:00:00').getDay();return data.disciplines.filter(d=>parseSchedule(d.scheduleText).some(s=>s.weekday===dow)).map(d=>({disc:d,times:parseSchedule(d.scheduleText).filter(s=>s.weekday===dow)}))}

function go(view){currentView=view;document.body.dataset.view=view;$$('.view').forEach(v=>v.classList.remove('active'));const el=$('#view-'+view);if(el)el.classList.add('active');const t=TITLES[view]||[view,'',''];$('#page-title').textContent=t[0];$('#page-sub').textContent=t[1];const eb=$('#page-eyebrow');if(eb){let eyebrow=t[2]||'';if(view==='academica'){const cp=currentPeriod();eyebrow=cp?cp.year+' · '+cp.semester:'Vida acadêmica'}if(view==='cronograma')eyebrow=new Date().toLocaleDateString('pt-BR',{month:'long'}).replace(/^./,c=>c.toUpperCase());eb.textContent=eyebrow} $$('#sidebar-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$$('#bottom-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===TAB_OF[view]));const vh=$('#view-header');if(vh)vh.classList.toggle('hidden',view==='inicio');closeDrawer();window.scrollTo({top:0});renderAll()}
function renderNav(){const nav=$('#sidebar-nav');nav.innerHTML=VIEWS.map(([id,l])=>`<button type="button" data-view="${id}" class="${id===currentView?'active':''}">${l}</button>`).join('');
const mainNav=[['inicio','Início'],['academica','Disciplinas'],['cronograma','Agenda'],['foco','Foco'],['mais','Mais']];
$('#bottom-nav').innerHTML=mainNav.map(([id,l])=>`<button type="button" data-view="${id}" class="${id===currentView?'active':''}">${IC[id]}<span>${l}</span></button>`).join('');
const dl=$('#drawer-list');if(dl)dl.innerHTML=VIEWS.map(([id,l])=>`<button type="button" class="drawer-item ${id===currentView?'active':''}" data-view="${id}">${IC[id]}<span>${l}</span>${id===currentView?'<span class="dot"></span>':''}</button>`).join('');
$$('#sidebar-nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
$$('#bottom-nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
$$('#drawer-list .drawer-item').forEach(b=>b.onclick=()=>go(b.dataset.view));
const mais=$('#mais-list');if(mais){const rows=[['biblioteca','Biblioteca e caderno digital','Materiais, resumos e anotações'],['estudos','Central de estudos','Questões, simulados e erros'],['chat','Assistente','Pergunte aos seus materiais'],['desempenho','Evolução','Conteúdos e domínio'],['horas','Horas e metas','Horas complementares e metas'],['config','Configurações','Perfil, tema, backup e PIN']];mais.innerHTML=rows.map(([id,l,s])=>`<button type="button" class="mais-row" data-view="${id}">${IC[id]||IC.mais}<span><strong>${l}</strong><small>${s}</small></span><span class="chev">›</span></button>`).join('');$$('#mais-list .mais-row').forEach(b=>b.onclick=()=>go(b.dataset.view));
const mp=$('#mais-profile');if(mp)mp.innerHTML=`<div class="card"><strong style="font-family:var(--serif);font-size:22px">${esc((data.profile.name||'').trim()||'Seu espaço')}</strong><br><span class="muted">${esc((data.profile.course||'').trim()||'Seu espaço acadêmico')}${currentPeriod()?' · '+esc(periodName(currentPeriod().id)):''}</span></div>`}
const dName=$('#drawer-name');if(dName)dName.textContent=(data.profile.name||'').trim()||'Seu espaço';
const dCourse=$('#drawer-course');if(dCourse)dCourse.textContent=(data.profile.course||'').trim()||'Seu espaço acadêmico';
const dAv=$('#drawer-avatar');if(dAv){const nm=(data.profile.name||'').trim();dAv.textContent=nm?nm.charAt(0).toUpperCase():'E'}
const av=$('#avatar-initial');if(av){const nm=(data.profile.name||'').trim();av.textContent=nm?nm.charAt(0).toUpperCase():'E'}}
function resolvedTheme(){return data.settings.theme==='auto'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(data.settings.theme||'light')}
function applyTheme(){const t=resolvedTheme();document.documentElement.dataset.theme=t;$('#theme-btn').textContent=t==='dark'?'Tema claro':'Tema escuro';const s=$('#theme-select');if(s)s.value=data.settings.theme||'light'}
function toggleTheme(){data.settings.theme=resolvedTheme()==='dark'?'light':'dark';save();applyTheme();toast('Tema atualizado.')}
// Cálculos — testados em BUILD_REPORT.md
function parseSchedule(text){const out=[];if(!text)return out;String(text).split(';').forEach(part=>{const m=part.trim().toLowerCase().match(/(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);if(m){const day=WEEKDAYS.indexOf(m[1].replace('terca','terça').replace('sabado','sábado'));if(day>=0)out.push({weekday:day,start:m[2],end:m[3]})}});return out}
function attendanceFor(discId){const recs=data.attendance.filter(a=>a.disciplineId===discId);const valid=recs.filter(a=>a.status==='presente'||a.status==='ausente');const present=valid.filter(a=>a.status==='presente').length;const absent=valid.filter(a=>a.status==='ausente').length;const justified=recs.filter(a=>a.status==='justificada').length;const cancelled=recs.filter(a=>a.status==='cancelada').length;const total=valid.length;return{present,absent,justified,cancelled,total,pct:total?Math.round(present/total*100):null,recs}}
// Faltas restantes (v13): limite configurável por disciplina. Sem limite
// definido, sugere 25% das aulas estimadas pela carga horária — sempre
// rotulado como sugestão, nunca como regra da faculdade.
function suggestedAbsenceLimit(disc){const wl=Number(disc&&disc.workload)||0;if(!wl)return null;const sch=parseSchedule(disc.scheduleText);let mins=0;sch.forEach(s=>{const[a,b]=s.start.split(':').map(Number),[c,e]=s.end.split(':').map(Number);mins+=Math.max(0,(c*60+e)-(a*60+b))});const perClass=sch.length&&mins?mins/sch.length/60:2;const classes=wl/perClass;const lim=Math.floor(classes*0.25);return lim>0?lim:null}
function absenceInfo(disc){const a=attendanceFor(disc.id);const set=Number(disc.absenceLimit)>0?Number(disc.absenceLimit):null;const sug=set?null:suggestedAbsenceLimit(disc);const limit=set||sug;return{used:a.absent,limit,suggested:!set&&!!sug,remaining:limit===null?null:Math.max(0,limit-a.absent)}}
function absenceLine(disc){const i=absenceInfo(disc);if(i.limit===null)return i.used?`${i.used} falta${i.used>1?'s':''} usada${i.used>1?'s':''}`:'';const cls=i.remaining===0?'att-limit-hit':i.remaining===1?'att-limit-warn':'';const rest=i.remaining===0?'limite de faltas atingido':`restam ${i.remaining}`;return `<span class="disc-absences ${cls}">${i.used} de ${i.limit} faltas usadas · ${rest}${i.suggested?' (limite sugerido)':''}</span>`}
function monthAttendanceSummary(ym,discId){const recs=data.attendance.filter(a=>a.date&&a.date.slice(0,7)===ym&&(!discId||a.disciplineId===discId));const p=recs.filter(a=>a.status==='presente').length,f=recs.filter(a=>a.status==='ausente').length,j=recs.filter(a=>a.status==='justificada').length;const tot=p+f;if(!tot&&!j)return null;return{present:p,absent:f,justified:j,pct:tot?Math.round(p/tot*100):null}}
// ---------- Presença: cartãozinho no Início (v12) ----------
// Só aparece em dia de aula da disciplina (scheduleText), sem registro naquele
// dia. Ex.: aula seg/qua/qui -> na sexta não aparece cartão nenhum.
const ATT_LABEL={presente:'Presente',ausente:'Ausente',justificada:'Falta justificada',cancelada:'Cancelada'};
function addDaysIso(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return isoLocal(d)}
function attLowerBound(disc,todayIso){
  let bound=addDaysIso(todayIso,-7);
  const per=data.periods.find(p=>p.id===disc.periodId);
  if(per&&per.start&&per.start>bound)bound=per.start;
  const created=(disc.createdAt||'').slice(0,10);
  if(created&&created>bound)bound=created;
  return bound;
}
function pendingAttendance(todayIso){
  todayIso=todayIso||todayStr();
  const out=[];
  data.disciplines.forEach(disc=>{
    const per=data.periods.find(p=>p.id===disc.periodId);
    if(per&&per.archived)return;
    const sch=parseSchedule(disc.scheduleText);
    if(!sch.length)return;
    const bound=attLowerBound(disc,todayIso);
    for(let iso=bound;iso<=todayIso;iso=addDaysIso(iso,1)){
      const dow=new Date(iso+'T12:00:00').getDay();
      const slot=sch.find(x=>x.weekday===dow);
      if(!slot)continue;
      if(data.attendance.some(a=>a.disciplineId===disc.id&&a.date===iso))continue;
      out.push({disc,iso,slot,isToday:iso===todayIso});
    }
  });
  // Hoje primeiro (é o cartão do dia), depois as pendentes mais antigas.
  return out.sort((a,b)=>(b.isToday-a.isToday)||a.iso.localeCompare(b.iso)||a.disc.name.localeCompare(b.disc.name));
}
function attendanceDots(iso){
  return data.attendance.filter(a=>a.date===iso).slice(0,4)
    .map(a=>`<span class="att-dot ${esc(a.status)}" title="${esc(ATT_LABEL[a.status]||a.status)} · ${esc(discName(a.disciplineId))}"></span>`).join('');
}
const _attAnswering=new Set();
window.answerAttendance=(discId,iso,status)=>{
  const key=discId+'|'+iso;
  if(_attAnswering.has(key))return;
  if(data.attendance.some(a=>a.disciplineId===discId&&a.date===iso)){renderDashboard();return}
  _attAnswering.add(key);
  const disc=data.disciplines.find(d=>d.id===discId);
  const dow=new Date(iso+'T12:00:00').getDay();
  const slot=disc?parseSchedule(disc.scheduleText).find(x=>x.weekday===dow):null;
  data.attendance.push({id:uid(),disciplineId:discId,date:iso,session:slot?slot.start+'–'+slot.end:'',status,type:'normal',source:'cartao-inicio'});
  save();_attAnswering.delete(key);renderAll();
  const name=disc?disc.name:'aula';
  const ai=disc?absenceInfo(disc):null;
  toast(status==='presente'?`Presença salva: ${name}, ${fmtDate(iso)}.`
       :status==='ausente'?`Falta registrada: ${name}, ${fmtDate(iso)}.${ai&&ai.limit!==null?` Restam ${ai.remaining} de ${ai.limit}.`:''} Sem cobrança.`
       :`Aula cancelada registrada: ${name}, ${fmtDate(iso)}. Não conta como falta.`);
};
window.setAttendanceStatus=(id,status)=>{const r=data.attendance.find(a=>a.id===id);if(r){r.status=status;save();renderAll();toast('Frequência atualizada: '+(ATT_LABEL[status]||status)+'.')}};
window.attendanceMenu=id=>{const r=data.attendance.find(a=>a.id===id);if(!r)return;
  menuModal(fmtDate(r.date)+' · '+(ATT_LABEL[r.status]||r.status),
    [['Marcar como presente',`setAttendanceStatus('${id}','presente')`],
     ['Marcar como ausente',`setAttendanceStatus('${id}','ausente')`],
     ['Marcar como falta justificada',`setAttendanceStatus('${id}','justificada')`],
     ['Marcar como cancelada',`setAttendanceStatus('${id}','cancelada')`],
     ['Excluir registro',`delItem('attendance','${id}')`,1]]);};
// Notificação honesta: só com permissão já concedida e app aberto, no máximo
// uma por dia. Sem servidor não existe push com o app fechado — o cartão
// fica esperando no Início até ela responder.
function maybeNotifyAttendance(pending){
  try{
    const today=pending.filter(x=>x.isToday);
    if(!today.length)return;
    const n=data.settings.notifications||{};
    if(n.attendance===false)return;
    if(!('Notification' in window)||Notification.permission!=='granted')return;
    const now=new Date();const hhmm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    if(n.time&&hhmm<n.time)return;
    if(n.quietStart&&hhmm>=n.quietStart)return;
    if(n.lastAttendancePrompt===todayStr())return;
    n.lastAttendancePrompt=todayStr();save();
    const first=today[0];
    new Notification('Studia — presença de hoje',{body:`Você foi à aula de ${first.disc.name} hoje? Toque para responder no Início.`});
  }catch(e){}
}
function renderAttendanceCards(){
  const el=$('#dash-attendance');if(!el)return;
  const pending=pendingAttendance();
  if(!pending.length){el.innerHTML='';el.classList.add('hidden');return}
  el.classList.remove('hidden');
  maybeNotifyAttendance(pending);
  const shown=pending.slice(0,3);const extra=pending.length-shown.length;
  const wd=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  el.innerHTML=shown.map(({disc,iso,slot,isToday})=>{
    const when=isToday?'hoje':`na ${wd[new Date(iso+'T12:00:00').getDay()]}, ${fmtDate(iso).slice(0,5)}`;
    return `<div class="card att-card"><div class="att-head"><span class="hoje-dot" style="background:${discColor(disc)}"></span><div><strong>Você foi à aula de ${esc(disc.name)} ${when}?</strong><small>${slot.start}–${slot.end}${isToday?'':' · pendente'}</small></div></div>
    <div class="att-actions">
      <button type="button" class="att-pill fui" onclick="answerAttendance('${disc.id}','${iso}','presente')">Fui</button>
      <button type="button" class="att-pill nao-fui" onclick="answerAttendance('${disc.id}','${iso}','ausente')">Não fui</button>
      <button type="button" class="att-pill cancelada" onclick="answerAttendance('${disc.id}','${iso}','cancelada')">Foi cancelada</button>
    </div></div>`}).join('')
    +(extra>0?`<p class="muted att-more">+${extra} presença(s) pendente(s) — responda estas e as próximas aparecem aqui.</p>`:'');
}

function weightedAvg(discId){const gs=data.grades.filter(g=>g.disciplineId===discId);if(!gs.length)return null;let num=0,den=0;gs.forEach(g=>{const w=Number(g.weight)||1;num+=Number(g.score)*w;den+=w});return den?num/den:null}
function neededGrade(discId,target){const gs=data.grades.filter(g=>g.disciplineId===discId);let num=0,den=0;gs.forEach(g=>{const w=Number(g.weight)||1;num+=Number(g.score)*w;den+=w});const remaining=10-den; // supõe peso total 10 quando configurado assim; se não, usa peso restante informado
  // Fórmula geral: (num + x*wRest) / (den+wRest) = target  =>  x = (target*(den+wRest)-num)/wRest
  const wRest=remaining>0?remaining:1;const x=(target*(den+wRest)-num)/wRest;return{needed:Math.max(0,x),possible:x<=10,current:den?num/den:null,wRest}}
function discName(id){const d=data.disciplines.find(x=>x.id===id);return d?d.name:'Sem disciplina'}
const DISC_COLORS=['#B9A0D8','#F2A7B8','#9ED1B0','#F4C7A1','#A8C4E8','#D8C8A8','#C8A8D8','#E8A8A8'];
function discColor(d){const legacy={'#E8B4C8':'#F2A7B8','#A8C8B8':'#9ED1B0','#F2C894':'#F4C7A1'};if(d&&d.color)return legacy[d.color]||d.color;const i=data.disciplines.findIndex(x=>d&&x.id===d.id);return DISC_COLORS[(i<0?0:i)%DISC_COLORS.length]}
const ERROR_TYPES=['Conceito','Interpretação','Chute','Tempo','Conta'];
function kindLabel(kind){return{original:'Material original',resumo:'Meu resumo',anotacao:'Anotação',ia:'Documento da IA'}[kind]||kind||'Material'}
function greetingWord(){const h=new Date().getHours();return h<12?'Bom dia':h<18?'Boa tarde':'Boa noite'}
window.setErrorType=(id,type)=>{const q=data.questions.find(x=>x.id===id);if(q){q.errorType=type||'';save();renderQuestions();toast(type?'Tipo de erro salvo: '+type:'Classificação removida.')}};
function periodName(id){const p=data.periods.find(x=>x.id===id);return p?`${p.year} — ${p.semester}`:'—'}
function currentPeriod(){return data.periods.find(p=>p.id===data.profile.currentPeriodId)||data.periods.find(p=>!p.archived)||null}

// ---------- Dashboard ----------
function classesToday(){const dow=new Date().getDay();return data.disciplines.filter(d=>parseSchedule(d.scheduleText).some(s=>s.weekday===dow))}
function renderDashboard(){
 const defIds=defaultData().dashboard.map(c=>c.id);
 defIds.forEach(id=>{if(!data.dashboard.find(c=>c.id===id))data.dashboard.push({id,label:id,visible:true,highlight:false})});
 const vis=id=>true; // dashboard fixa, igual ao Lovable
 const p=currentPeriod();const pc=$('#period-chip');if(pc)pc.textContent=p?`Período atual: ${periodName(p.id)}`:'Sem período';
 const firstName=(data.profile.name||'').trim().split(' ')[0]||'estudante';
 const dn=$('#dash-name');if(dn)dn.textContent=firstName;
 const dd=$('#dash-date');if(dd)dd.textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase());
 const dg=$('#dash-greeting');if(dg)dg.textContent='Olá';
 const ps=$('#dash-period');if(ps)ps.innerHTML=data.periods.map(x=>`<option value="${x.id}" ${x.id===data.profile.currentPeriodId?'selected':''}>${esc(periodName(x.id))}</option>`).join('')||'<option value="">Sem período</option>';
 const hero=$('#dash-hero');if(hero)hero.classList.toggle('hidden',!vis('resumo'));
 const iaHero=$('#dash-ia');if(iaHero)iaHero.classList.toggle('hidden',!vis('chat'));
 // --- Stats 2x2 (valores reais) ---
 const pending=data.tasks.filter(t=>t.status!=='concluida');
 const att=data.disciplines.map(d=>attendanceFor(d.id)).filter(a=>a.total>0);
 const avgAtt=att.length?Math.round(att.reduce((s,a)=>s+a.pct,0)/att.length):null;
 const avg=overallAvg();
 const goalsDone=data.goals.filter(g=>g.done).length;
 const stats=[
  {label:'Frequência',value:avgAtt===null?'—':avgAtt+'%',sub:avgAtt===null?'Sem registro ainda':''},
  {label:'Média',value:avg===null?'—':avg.toFixed(1).replace('.',','),sub:avg===null?'Sem notas ainda':''},
  {label:'Metas',value:goalsDone+'/'+data.goals.length,sub:data.goals.length?'concluídas':'Nenhuma meta ainda'}
 ];

 renderAttendanceCards();
 // --- Hoje (modelo PDF: ponto de cor, tarefa, disciplina, prioridade) ---
 const hojeEl=$('#dash-hoje');
 if(hojeEl){
  const todayIso2=todayStr();
  const tasksToday=data.tasks.filter(t=>t.due===todayIso2);
  const items=tasksToday.length?tasksToday.map(t=>{const d=data.disciplines.find(x=>x.id===t.disciplineId);return `<button type="button" class="hoje-row ${t.status==='concluida'?'done':''}" onclick="toggleTask('${t.id}')" aria-label="${t.status==='concluida'?'Reabrir':'Concluir'} ${esc(t.title)}"><span class="hoje-dot" style="background:${d?discColor(d):'#B9A0D8'}"></span><span class="hoje-text"><strong>${esc(t.title)}</strong><small>${esc(discName(t.disciplineId))}</small></span><span class="priority-pill">${esc(t.priority||'Média')}</span></button>`}).join('')
   :'<p class="muted hoje-empty">Nenhuma tarefa para hoje.</p>';
  hojeEl.innerHTML=`<h3 class="hoje-title">Hoje</h3>${items}`;
 }
 const sg=$('#dash-stats');if(sg)sg.innerHTML=stats.map(s=>`<div class="stat-card"><div class="stat-value">${s.value}</div><div class="stat-label">${s.label}</div></div>`).join('');
 const dft=$('#dash-focus-time');if(dft)dft.textContent=fmtClock(focusLeft);
 // --- Aulas do dia + semana ---
 const aulasEl=$('#dash-aulas');
 if(aulasEl){
  if(!vis('aulas')){aulasEl.classList.add('hidden')}else{aulasEl.classList.remove('hidden');
  const week=weekOf(dashDay);const todayIso=todayStr();
  const strip=week.map(d=>{const iso=d.toISOString().slice(0,10);const isToday=iso===todayIso;const isSel=iso===dashDay;return `<button type="button" class="day-cell ${isToday?'today':''} ${isSel?'selected':''}" onclick="selectDashDay('${iso}')"><span class="dow">${DOW_PT[(d.getDay()+6)%7]}</span><span class="dnum">${d.getDate()}</span></button>`}).join('');
  const list=classesOn(dashDay);const isToday=dashDay===todayIso;
  const body=list.length?list.map(({disc,times})=>`<div class="class-row"><div><strong>${esc(disc.name)}</strong><br><span class="muted">${esc(disc.teacher||'')}</span></div><span class="badge">${times.map(t=>t.start+'–'+t.end).join(', ')}</span></div>`).join('')
   :`<div class="empty-state"><div class="empty-icon">${IC.cronograma}</div><h4>${isToday?'Nenhuma aula por aqui hoje':'Nenhuma aula neste dia'}</h4><p>Um respiro para revisar, planejar ou aprender algo novo.</p><button class="link-btn" type="button" onclick="go('academica')">Organizar minhas disciplinas <span>→</span></button></div>`;
  aulasEl.innerHTML=`<div class="card-head"><h3>${IC.academica}Aulas do dia</h3><button class="link-btn" type="button" onclick="go('academica')">Ver disciplinas <span>→</span></button></div><div class="week-strip">${strip}</div>${body}`;}
 }
 // --- Próximas avaliações ---
 const avEl=$('#dash-avaliacoes');
 if(avEl){
  if(!vis('provas')){avEl.classList.add('hidden')}else{avEl.classList.remove('hidden');
  const upcoming=data.grades.filter(g=>g.date&&g.date>=todayStr()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  const body=upcoming.length?`<div class="mini-list">`+upcoming.map(g=>`<div class="mini-row"><div><strong>${esc(g.title)}</strong><br><span class="muted">${esc(g.type)} · ${esc(discName(g.disciplineId))}</span></div><span class="badge">${fmtDate(g.date)}</span></div>`).join('')+`</div>`
   :`<div class="empty-state"><div class="empty-icon">${IC.cronograma}</div><h4>Sem avaliações agendadas</h4><p>Provas, trabalhos e apresentações, sem deixar nada passar.</p></div>`;
  avEl.innerHTML=`<div class="card-head"><h3>${IC.cronograma}Próximas avaliações</h3><button class="link-btn" type="button" onclick="go('academica')">Ver calendário <span>→</span></button></div>${body}`;}
 }
 // --- Meu aprendizado ---
 const apEl=$('#dash-aprendizado');
 if(apEl){
  if(!vis('progresso')&&!vis('desempenho')){apEl.classList.add('hidden')}else{apEl.classList.remove('hidden');
  const dom=data.contents.filter(c=>c.status==='Dominado').length, dev=data.contents.filter(c=>c.status==='Em desenvolvimento').length, rev=data.contents.filter(c=>c.status==='Precisa de revisão').length;
  const qAvg=data.quizzes.length?Math.round(data.quizzes.reduce((s,q)=>s+q.score/q.total,0)/data.quizzes.length*100):null;
  const empty=!data.contents.length&&!data.quizzes.length;
  const body=empty?`<div class="empty-state"><div class="empty-icon">${IC.desempenho}</div><h4>Seu progresso começa aqui</h4><p>Cada conteúdo estudado é mais um passo na sua jornada.</p></div>`
   :`<div class="mini-list"><div class="mini-row"><div><strong>${dom} dominado(s)</strong><br><span class="muted">${dev} em desenvolvimento · ${rev} precisando de revisão</span></div><span class="badge">${data.contents.length} conteúdo(s)</span></div><div class="mini-row"><div><strong>Simulados: ${data.quizzes.length}</strong><br><span class="muted">Média de acertos nos simulados</span></div><span class="badge">${qAvg===null?'—':qAvg+'%'}</span></div></div>`;
  apEl.innerHTML=`<div class="card-head"><h3>${IC.desempenho}Meu aprendizado</h3><button class="link-btn" type="button" onclick="go('desempenho')">Ver detalhes <span>→</span></button></div>${body}`;}
 }
 // --- Tarefas pendentes ---
 const tfEl=$('#dash-tarefas');
 if(tfEl){
  if(!vis('tarefas')){tfEl.classList.add('hidden')}else{tfEl.classList.remove('hidden');
  const body=pending.length?`<div class="mini-list">`+pending.slice(0,5).map(t=>`<div class="mini-row"><div><strong>${esc(t.title)}</strong><br><span class="muted">${esc(discName(t.disciplineId))}${t.due?' · '+fmtDate(t.due):''}</span></div><button class="btn ghost small" type="button" onclick="toggleTask('${t.id}')">Concluir</button></div>`).join('')+`</div>`
   :`<div class="empty-state"><div class="empty-icon">${IC.check2}</div><h4>Tudo em dia, tudo mais leve</h4><p>Adicione suas próximas tarefas e acompanhe cada pequena conquista.</p></div>`;
  tfEl.innerHTML=`<div class="card-head"><h3>${IC.check2}Tarefas pendentes</h3><button class="btn small" type="button" onclick="go('cronograma')">+ Adicionar</button></div>${body}`;}
 }
 // --- Metas ---
 const mtEl=$('#dash-metas');
 if(mtEl){
  if(!vis('metas')){mtEl.classList.add('hidden')}else{mtEl.classList.remove('hidden');
  const active=data.goals.filter(g=>!g.done).slice(0,3);
  const body=active.length?`<div class="mini-list">`+active.map(g=>`<div style="padding:10px 0;border-bottom:1px solid var(--border-soft)"><strong>${esc(g.title)}</strong><div class="progress" style="margin-top:8px"><i style="width:${g.progress}%"></i></div><span class="muted">${g.progress}% concluído${g.deadline?' · prazo '+fmtDate(g.deadline):''}</span></div>`).join('')+`</div>`
   :`<div class="empty-state"><div class="empty-icon">${IC.estudos}</div><h4>Onde você quer chegar?</h4><p>Dê um propósito aos seus estudos, uma meta de cada vez.</p></div>`;
  mtEl.innerHTML=`<div class="card-head"><h3>${IC.estudos}Metas acadêmicas</h3><button class="btn small" type="button" onclick="go('horas')">+ Nova meta</button></div>${body}`;}
 }
}

// ---------- Vida acadêmica ----------

function periodShort(p){return p.year+'.'+(String(p.semester).startsWith('1')?'1':'2')}
function weeklyHours(periodId){let mins=0;data.disciplines.filter(d=>!periodId||d.periodId===periodId).forEach(d=>parseSchedule(d.scheduleText).forEach(s=>{const[a,b]=s.start.split(':').map(Number),[c,e]=s.end.split(':').map(Number);mins+=Math.max(0,(c*60+e)-(a*60+b))}));return Math.round(mins/60*10)/10}
function fmtShort(s){if(!s)return'';const m=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];const p=s.split('-');return p.length===3?`${p[2]} ${m[Number(p[1])-1]}`:s}
function friendlySchedule(d){const sch=parseSchedule(d.scheduleText);if(!sch.length)return periodName(d.periodId);const names=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];const days=[...new Set(sch.map(s=>names[s.weekday]))];const dayTxt=days.length>1?days.slice(0,-1).join(', ')+' e '+days[days.length-1].toLowerCase():days[0];return `${dayTxt} · ${sch[0].start.slice(0,2)}h`}
window.openPeriodManage=()=>{const cp=currentPeriod();openModal(`<h3 class="sheet-title">Períodos</h3><p class="muted">Encerrar um período arquiva os dados — nada é apagado.</p><div class="menu-list">${data.periods.map(p=>`<div class="menu-row-static"><span><strong>${p.year} — ${esc(p.semester)}</strong><small>${fmtShort(p.start)}${p.start&&p.end?' a ':''}${fmtShort(p.end)}${p.archived?' · Arquivado':''}${cp&&p.id===cp.id?' · Atual':''}</small></span><button type="button" class="dots-btn" onclick="openPeriodActions('${p.id}')" aria-label="Ações do período">…</button></div>`).join('')||'<p class="muted">Nenhum período ainda.</p>'}</div><button class="btn" type="button" style="width:100%;margin-top:14px" onclick="document.getElementById('modal-root').innerHTML='';openSheet('period-form')">+ Novo período</button>`)};
window.openPeriodActions=id=>{const p=data.periods.find(x=>x.id===id);if(!p)return;openModal(`<h3 class="sheet-title">${p.year} — ${esc(p.semester)}</h3><div class="menu-list"><button type="button" class="menu-row" onclick="document.getElementById('modal-root').innerHTML='';setCurrentPeriod('${p.id}')">Definir como atual</button><button type="button" class="menu-row" onclick="document.getElementById('modal-root').innerHTML='';toggleArchivePeriod('${p.id}')">${p.archived?'Desarquivar':'Arquivar / encerrar'}</button><button type="button" class="menu-row destructive" onclick="document.getElementById('modal-root').innerHTML='';delItem('periods','${p.id}')">Excluir período</button></div>`)};
function renderPeriods(){
 const guided=$('#vida-guided');const cp=currentPeriod();
 if(guided){
  if(!data.periods.length){
   guided.innerHTML=`<div class="guided-empty"><div class="guided-book"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2z"/><path d="M12 6v14"/></svg></div><h3>Vamos montar o seu semestre</h3><p class="muted">Três passos rápidos.</p>
   <div class="guided-step first"><span class="guided-num">1</span><div><strong>Crie o período</strong><br><span class="muted">Ex.: 2026 · 2º semestre, com início e fim</span></div></div>
   <div class="guided-step"><span class="guided-num">2</span><div><strong>Adicione as disciplinas</strong><br><span class="muted">Nome, professor, horários e cor</span></div></div>
   <div class="guided-step"><span class="guided-num">3</span><div><strong>Cadastre aulas e avaliações</strong><br><span class="muted">Para acompanhar notas e frequência</span></div></div>
   <button class="btn" type="button" onclick="openSheet('period-form')" style="width:100%">+ Criar meu primeiro período</button></div>`;
  }else{
   const discs=cp?data.disciplines.filter(d=>d.periodId===cp.id):[];
   const wh=weeklyHours(cp?cp.id:'');
   guided.innerHTML=`<div class="period-chips">${data.periods.map(x=>`<button type="button" class="period-chip ${cp&&x.id===cp.id?'active':''}" onclick="${cp&&x.id===cp.id?'openPeriodManage()':`setCurrentPeriod('${x.id}')`}">${periodShort(x)}</button>`).join('')}<button type="button" class="period-chip new" onclick="openSheet('period-form')">+ Novo</button></div>
   ${cp?`<button type="button" class="period-summary" onclick="openPeriodManage()" aria-label="Gerenciar períodos"><span class="atual">Atual</span><small>Período</small><h3>${esc(cp.semester)} de ${cp.year}</h3><small>${fmtShort(cp.start)}${cp.start&&cp.end?' a ':''}${fmtShort(cp.end)}</small><div class="period-nums"><div><strong>${discs.length}</strong><span>disciplinas</span></div><div><strong>${wh?String(wh).replace('.',',')+' h':'—'}</strong><span>por semana</span></div></div></button>`:''}`;
  }
 }
 const noPeriod=!data.periods.length;const sh=document.querySelector('#view-academica .section-head');if(sh)sh.style.display=noPeriod?'none':'';const dl2=$('#disciplines-list');if(dl2)dl2.style.display=noPeriod?'none':'';const fab=$('#vida-add-btn');if(fab)fab.style.display=noPeriod?'none':'';
 $('#periods-list').innerHTML=data.periods.map(p=>`<p>${p.year} — ${esc(p.semester)}</p>`).join('');
}

function renderDisciplines(){
 const sel=$('#disc-period');sel.innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('')||'<option value="">— cadastre um período primeiro —</option>';
 if(currentPeriod())sel.value=currentPeriod().id;
 const cp=currentPeriod();
 const list=(cp&&!window._showAllDisc)?data.disciplines.filter(d=>d.periodId===cp.id):data.disciplines;
 $('#disciplines-list').innerHTML=list.length?list.map(d=>{const color=discColor(d);
  return `<button type="button" class="disc-row" onclick="openDiscipline('${d.id}')" aria-label="Abrir ${esc(d.name)}"><span class="disc-bar" style="background:${color}"></span><span class="disc-row-text"><strong>${esc(d.name)}</strong><small>${esc(d.teacher||'Professor(a) não informado')}${d.workload?' · '+d.workload+' h':''}</small><small class="disc-clock">${IC.clock}${esc(friendlySchedule(d))}</small>${absenceLine(d)?`<small>${absenceLine(d)}</small>`:''}</span><span class="chev">›</span></button>`}).join('')
  :'<p class="muted disc-empty">Nenhuma disciplina ainda. Toque em + Adicionar para cadastrar a primeira.</p>';
}

function renderCalendar(){
 const dateVal=$('#cal-date').value||todayStr();
 const base=new Date(dateVal+'T12:00:00');
 const week=weekOf(dateVal);
 const strip=calMode==='mes'
  ? Array.from({length:new Date(base.getFullYear(),base.getMonth()+1,0).getDate()},(_,i)=>{const d=new Date(base.getFullYear(),base.getMonth(),i+1);const iso=isoLocal(d);return `<button type="button" class="agenda-day ${iso===todayStr()?'today':''}" onclick="selectAgendaDay('${iso}')"><small>${'DSTQQSS'[d.getDay()]}</small><strong>${d.getDate()}</strong><span class="att-dots">${attendanceDots(iso)}</span></button>`}).join('')
  : week.map(d=>{const iso=isoLocal(d);return `<button type="button" class="agenda-day ${iso===dateVal?'today':''}" onclick="selectAgendaDay('${iso}')"><small>${'DSTQQSS'[d.getDay()]}</small><strong>${d.getDate()}</strong><span class="att-dots">${attendanceDots(iso)}</span></button>`}).join('');
 const days=calMode==='dia'?[dateVal]:calMode==='semana'?week.map(d=>isoLocal(d)):Array.from({length:new Date(base.getFullYear(),base.getMonth()+1,0).getDate()},(_,i)=>isoLocal(new Date(base.getFullYear(),base.getMonth(),i+1)));
 const blocks=[];
 days.forEach(iso=>{
  classesOn(iso).forEach(({disc,times})=>times.forEach(t=>blocks.push({iso,time:t.start,title:disc.name,sub:(disc.teacher||'')+' · '+t.start+'–'+t.end,color:discColor(disc)})));
  data.tasks.filter(t=>t.due===iso).forEach(t=>{const d=data.disciplines.find(x=>x.id===t.disciplineId);blocks.push({iso,time:'',title:t.title,sub:discName(t.disciplineId)+' · '+t.priority,color:d?discColor(d):'#B9A0D8'})});
  data.grades.filter(g=>g.date===iso).forEach(g=>{const d=data.disciplines.find(x=>x.id===g.disciplineId);blocks.push({iso,time:'',title:g.type+' · '+g.title,sub:discName(g.disciplineId),color:d?discColor(d):'#F4C7A1'})});
  data.attendance.filter(a=>a.date===iso&&a.status==='cancelada').forEach(a=>blocks.push({iso,time:'',title:'Aula cancelada · '+discName(a.disciplineId),sub:'Não conta como falta',color:'#B8B0C0'}));
  data.attendance.filter(a=>a.date===iso&&a.status==='justificada').forEach(a=>blocks.push({iso,time:'',title:'Falta justificada · '+discName(a.disciplineId),sub:'Atestado/aviso — não conta como falta usada',color:'#E8B34B'}));
 });
 blocks.sort((a,b)=>(a.iso+a.time).localeCompare(b.iso+b.time));
 const shown=calMode==='dia'?blocks:blocks.slice(0,40);
 const _ms=monthAttendanceSummary(dateVal.slice(0,7));const _monthNames=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
 $('#calendar-view').innerHTML=`<div class="agenda-strip" style="${calMode==='mes'?'grid-template-columns:repeat(7,1fr)':''}">${strip}</div>`+(_ms?`<p class="att-month-summary">${_monthNames[base.getMonth()]}: ${_ms.present} presença${_ms.present===1?'':'s'} · ${_ms.absent} falta${_ms.absent===1?'':'s'}${_ms.justified?` · ${_ms.justified} justificada${_ms.justified===1?'':'s'}`:''}${_ms.pct!==null?` · ${_ms.pct}%`:''}</p>`:'')+
  (shown.length?shown.map(b=>`<div class="agenda-row"><span class="agenda-time">${esc(b.time||fmtDate(b.iso).slice(0,5))}</span><div class="agenda-block" style="border-left-color:${b.color};background:color-mix(in srgb,${b.color} 22%,var(--card))">${esc(b.title)}<small>${esc(b.sub||'')}</small></div></div>`).join('')
  :'<div class="empty-state"><div class="empty-icon">'+IC.cronograma+'</div><h4>Nada por aqui neste dia</h4><p>Um respiro para revisar, planejar ou aprender algo novo.</p></div>');
}
window.selectAgendaDay=iso=>{const el=$('#cal-date');if(el)el.value=iso;renderCalendar()};
function openDiscipline(id,tab){openDiscId=id;openDiscTab=tab||'overview';renderDisciplineDetail()}
window.closeDiscipline=()=>{openDiscId=null;renderDisciplineDetail()};
window.openDisciplineTab=(id,tab)=>{openDiscipline(id,tab)};
function renderDisciplineDetail(){
 const box=$('#discipline-detail');if(!openDiscId){box.innerHTML='';box.className='';return}
 const d=data.disciplines.find(x=>x.id===openDiscId);if(!d){box.innerHTML='';box.className='';return}
 const a=attendanceFor(d.id),avg=weightedAvg(d.id);const tabs=[['overview','Visão geral'],['freq','Frequência'],['notas','Notas e avaliações'],['materiais','Materiais'],['caderno','Caderno digital'],['simulados','Simulados e questões'],['chat','Chat com IA'],['progresso','Progresso dos conteúdos']];
 let body='';
 if(openDiscTab==='overview')body=`<p><strong>Nota:</strong> ${avg===null?'—':avg.toFixed(1).replace('.',',')} · <strong>Frequência:</strong> ${a.pct===null?'—':a.pct+'%'}</p><div class="progress" style="margin:8px 0 14px"><i style="width:${a.pct===null?0:a.pct}%;background:${discColor(d)}"></i></div><p><strong>Professor:</strong> ${esc(d.teacher||'—')} · <strong>Carga horária:</strong> ${d.workload||'—'}h · <strong>Período:</strong> ${esc(periodName(d.periodId))}</p><p>${esc(d.notes||'')}</p><p>Critério: ${esc(d.criteria||'Não configurado')}</p><p>Frequência: <strong>${a.pct===null?'sem registro':a.pct+'%'}</strong>${absenceLine(d)?' · '+absenceLine(d):''} · Média ponderada: <strong>${avg===null?'—':avg.toFixed(2)}</strong></p><p style="margin-top:18px"><button class="link-btn destructive-text" type="button" onclick="closeDiscipline();delItem('disciplines','${d.id}')">Excluir disciplina</button></p>`;
 if(openDiscTab==='freq'){const wdF=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  const rows=a.recs.slice().sort((x,y)=>y.date.localeCompare(x.date)).map(r=>`<div class="att-row"><span class="att-dot ${esc(r.status)}"></span><span class="att-row-text"><strong>${fmtDate(r.date)}</strong><small>${wdF[new Date(r.date+'T12:00:00').getDay()]}${r.session?' · '+esc(r.session):''}${r.type&&r.type!=='normal'?' · '+esc(r.type):''}</small></span><span class="att-status ${esc(r.status)}">${esc(ATT_LABEL[r.status]||r.status)}</span><button type="button" class="dots-btn" onclick="attendanceMenu('${r.id}')" aria-label="Ações do registro de ${fmtDate(r.date)}">…</button></div>`).join('');
  const _ai=absenceInfo(d);const _ms=monthAttendanceSummary(todayStr().slice(0,7),d.id);
  body=`<p><strong>${a.present}</strong> presença${a.present===1?'':'s'} · <strong>${a.absent}</strong> falta${a.absent===1?'':'s'}${a.justified?` · <strong>${a.justified}</strong> justificada${a.justified===1?'':'s'}`:''} · <strong>${a.pct===null?'—':a.pct+'%'}</strong></p><p class="muted" style="margin-top:-6px">Canceladas e justificadas não contam como falta.${_ms?` Neste mês: ${_ms.present} presença${_ms.present===1?'':'s'} · ${_ms.absent} falta${_ms.absent===1?'':'s'}${_ms.pct!==null?` · ${_ms.pct}%`:''}.`:''}</p>${absenceLine(d)?`<p>${absenceLine(d)}${_ai.suggested?' <span class="muted">(sugerido: 25% das aulas pela carga horária — ajuste se a sua faculdade usa outro limite)</span>':''}</p>`:`<p class="muted">Sem limite de faltas definido ainda.</p>`}<button class="link-btn" type="button" onclick="document.getElementById('att-limit').classList.toggle('hidden')">Ajustar limite de faltas</button><div id="att-limit" class="hidden"><form id="att-limit-form"><div class="row"><div><label>Limite de faltas (deixe vazio para usar a sugestão)<input name="absenceLimit" type="number" min="0" step="1" value="${Number(d.absenceLimit)>0?d.absenceLimit:''}" placeholder="${_ai.limit!==null?'Sugerido: '+_ai.limit:'Ex.: 5'}"></label></div></div><button class="btn secondary" type="submit">Salvar limite</button></form></div><div class="progress" style="margin:8px 0 14px"><i style="width:${a.pct===null?0:a.pct}%;background:${discColor(d)}"></i></div>${rows||'<p class="muted">Sem registros ainda. Nos dias de aula, o cartãozinho no Início pergunta se você foi.</p>'}<button class="link-btn" type="button" style="margin-top:12px" onclick="document.getElementById('att-manual').classList.toggle('hidden')">+ Registrar manualmente</button><div id="att-manual" class="hidden"><form id="att-form"><div class="row"><div><label>Data<input name="date" type="date" value="${todayStr()}" required></label></div><div><label>Sessão<input name="session" placeholder="Ex.: 08:00–10:00"></label></div></div><div class="row"><div><label>Status<select name="status"><option value="presente">Presente</option><option value="ausente">Ausente</option><option value="justificada">Falta justificada (atestado/aviso)</option><option value="cancelada">Aula cancelada</option></select></label></div><div><label>Tipo<select name="type"><option value="normal">Normal</option><option value="reposicao">Reposição</option><option value="extra">Aula extra</option></select></label></div></div><button class="btn" type="submit">Registrar frequência</button></form></div>`}
 if(openDiscTab==='notas'){const gs=data.grades.filter(g=>g.disciplineId===d.id);body=`<p>Média ponderada atual: <strong>${avg===null?'—':avg.toFixed(2)}</strong> ${d.criteria?`· Critério: ${esc(d.criteria)}`:''}</p><form id="grade-form"><div class="row"><div><label>Tipo<select name="type"><option>Prova</option><option>Trabalho</option><option>Apresentação</option><option>Atividade</option></select></label></div><div><label>Título *<input name="title" required></label></div></div><div class="row"><div><label>Nota (0–10)<input name="score" type="number" min="0" max="10" step="0.1" required></label></div><div><label>Peso<input name="weight" type="number" min="0" step="0.1" value="1"></label></div></div><div class="row"><div><label>Data<input name="date" type="date"></label></div><div><label>Descrição<input name="desc"></label></div></div><button class="btn" type="submit">Salvar avaliação</button></form><div>${gs.map(g=>`<p>• ${esc(g.type)}: ${esc(g.title)} — <strong>${g.score}</strong> (peso ${g.weight}) ${fmtDate(g.date)} <button class="link-btn destructive-text" onclick="delItem('grades','${g.id}')">Excluir</button></p>`).join('')||'<p class="muted">Sem avaliações.</p>'}</div><h4>Simular nota futura</h4><form id="sim-form"><div class="row"><div><label>Média desejada<input name="target" type="number" min="0" max="10" step="0.1" value="7" required></label></div><div><label>Peso restante (se o peso total for 10)<input name="wrest" type="number" min="0" step="0.1" value="3"></label></div></div><button class="btn secondary" type="submit">Calcular quanto preciso tirar</button></form><div id="sim-result"></div>`}
 if(openDiscTab==='materiais'){const fs=data.filesMeta.filter(f=>f.disciplineId===d.id);body=fs.length?fs.map(f=>`<p>• ${esc(f.name)} <span class="badge">${esc(f.kind)}</span> ${esc(f.subject||'')} <button class="btn ghost small" onclick="downloadFile('${f.id}')">Baixar</button></p>`).join(''):'<p class="muted">Nenhum material nesta disciplina. Envie em Biblioteca.</p>'}
 if(openDiscTab==='caderno'){const ns=data.notes.filter(n=>n.disciplineId===d.id);body=ns.length?ns.map(n=>`<div class="card" style="margin:8px 0"><strong>${esc(n.title)}</strong><p>${esc(n.body.slice(0,300))}</p></div>`).join(''):'<p class="muted">Nenhum documento nesta disciplina. Crie em Biblioteca → Caderno digital.</p>'}
 if(openDiscTab==='simulados'){const qs=data.questions.filter(q=>q.disciplineId===d.id);body=`<p>${qs.length} questão(ões) nesta disciplina. Monte um simulado em Central de estudos.</p>`+qs.map(q=>`<p>• ${esc(q.statement.slice(0,120))} <span class="badge">${esc(q.difficulty)}</span></p>`).join('')}
 if(openDiscTab==='chat')body=`<p>Use o Chat com IA escolhendo esta disciplina no seletor. <button class="btn small" onclick="go('chat')">Abrir chat</button></p>`;
 if(openDiscTab==='progresso'){const cs=data.contents.filter(c=>c.disciplineId===d.id);body=cs.length?cs.map(c=>`<p>• ${esc(c.title)} — <span class="badge">${esc(c.status)}</span> (${c.correct||0} acertos)</p>`).join(''):'<p class="muted">Nenhum conteúdo cadastrado. Cadastre em Desempenho.</p>'}
 box.className='detail-sheet';box.innerHTML=`<div class="detail-sheet-box"><div class="sheet-grip"></div><button class="sheet-x" type="button" onclick="closeDiscipline()" aria-label="Fechar">×</button><h3 class="sheet-title">${esc(d.name)}</h3><p class="sheet-sub">${esc(d.teacher||'')}${d.workload?' · '+d.workload+' h':''} · ${esc(friendlySchedule(d))}</p><div class="tabs">${tabs.map(([id,l])=>`<button type="button" data-dtab="${id}" class="${openDiscTab===id?'active':''}">${l}</button>`).join('')}</div>${body}</div>`;
 $$('#discipline-detail [data-dtab]').forEach(b=>b.onclick=()=>{openDiscTab=b.dataset.dtab;renderDisciplineDetail()});
 const af=$('#att-form');if(af)af.onsubmit=e=>{e.preventDefault();const f=new FormData(af);if(data.attendance.some(a=>a.disciplineId===d.id&&a.date===f.get('date'))){toast('Já existe registro dessa disciplina nessa data — corrija pelo … na lista.','error');return}data.attendance.push({id:uid(),disciplineId:d.id,date:f.get('date'),session:f.get('session'),status:f.get('status'),type:f.get('type')});save();renderAll();toast('Frequência registrada.')};
 const alf=$('#att-limit-form');if(alf)alf.onsubmit=e=>{e.preventDefault();const v=new FormData(alf).get('absenceLimit');d.absenceLimit=v===''? '':Math.max(0,Number(v)||0);save();renderAll();toast(d.absenceLimit===''?'Limite de faltas: usando a sugestão.':'Limite de faltas salvo: '+d.absenceLimit+'.')};
 const gf=$('#grade-form');if(gf)gf.onsubmit=e=>{e.preventDefault();const f=new FormData(gf);const s=Number(f.get('score'));if(s<0||s>10){toast('Nota deve ser de 0 a 10.','error');return}data.grades.push({id:uid(),disciplineId:d.id,type:f.get('type'),title:f.get('title'),score:s,weight:Number(f.get('weight'))||1,date:f.get('date'),desc:f.get('desc')});save();renderAll();toast('Avaliação salva.')};
 const sf=$('#sim-form');if(sf)sf.onsubmit=e=>{e.preventDefault();const f=new FormData(sf);const target=Number(f.get('target'));const gs=data.grades.filter(g=>g.disciplineId===d.id);let num=0,den=0;gs.forEach(g=>{num+=Number(g.score)*(Number(g.weight)||1);den+=Number(g.weight)||1});const wRest=Number(f.get('wrest'))||1;const need=(target*(den+wRest)-num)/wRest;$('#sim-result').innerHTML=`<div class="notice">Média atual: <strong>${den? (num/den).toFixed(2):'—'}</strong>. Para chegar a <strong>${target}</strong>, você precisa de <strong>${need.toFixed(2)}</strong> nas próximas avaliações (peso restante ${wRest}). ${need>10?'Isso não é possível só com as próximas avaliações — revise o plano com o professor ou foque em recuperar pontos.':need<=0?'Você já está acima da meta.':'É alcançável — bom foco!'}</div>`};
}
window.menuModal=(title,items)=>{openModal(`<h3 class="sheet-title">${esc(title)}</h3><div class="menu-list">${items.map(([label,fn,destr])=>`<button type="button" class="menu-row ${destr?'destructive':''}" onclick="document.getElementById('modal-root').innerHTML='';${fn}">${esc(label)}</button>`).join('')}</div>`)};
window.taskMenu=id=>{const t=data.tasks.find(x=>x.id===id);menuModal(t?t.title:'Tarefa',[[t&&t.status==='concluida'?'Reabrir':'Concluir',`toggleTask('${id}')`],['Mover para amanhã',`moveTask('${id}')`],['Excluir tarefa',`delItem('tasks','${id}')`,1]])};
window.fileMenu=id=>{const f=data.filesMeta.find(x=>x.id===id);menuModal(f?f.name:'Arquivo',[['Baixar',`downloadFile('${id}')`],[f&&f.favorite?'Desfavoritar':'Favoritar',`toggleFavFile('${id}')`],['Excluir arquivo',`delFile('${id}')`,1]])};
window.noteMenu=id=>{const n=data.notes.find(x=>x.id===id);menuModal(n?n.title:'Documento',[['Editar',`editNote('${id}')`],[n&&n.favorite?'Desfavoritar':'Favoritar',`toggleFavNote('${id}')`],['Excluir documento',`delItem('notes','${id}')`,1]])};
window.questionMenu=id=>{const q=data.questions.find(x=>x.id===id);menuModal(q?q.subject:'Questão',[[q&&q.favorite?'Desfavoritar':'Favoritar',`toggleFavQ('${id}')`],['Excluir questão',`delItem('questions','${id}')`,1]])};
window.contentMenu=id=>{const c=data.contents.find(x=>x.id===id);menuModal(c?c.title:'Conteúdo',[['Marcar como Dominado',`setContentStatus('${id}','Dominado')`],['Marcar como Em desenvolvimento',`setContentStatus('${id}','Em desenvolvimento')`],['Marcar como Precisa de revisão',`setContentStatus('${id}','Precisa de revisão')`],['Excluir conteúdo',`delItem('contents','${id}')`,1]])};
window.goalMenu=id=>{const g=data.goals.find(x=>x.id===id);menuModal(g?g.title:'Meta',[[g&&g.done?'Reabrir':'Concluir',`toggleGoal('${id}')`],['Excluir meta',`delItem('goals','${id}')`,1]])};
window.chatMenu=id=>{const c=data.chats.find(x=>x.id===id);menuModal(c?c.title:'Conversa',[['Renomear',`renameChat('${id}')`],[c&&c.archived?'Desarquivar':'Arquivar',`archiveChat('${id}')`],['Excluir conversa',`delItem('chats','${id}')`,1]])};
window.setCurrentPeriod=id=>{data.profile.currentPeriodId=id;save();renderAll();toast('Período atual atualizado.')};
window.toggleArchivePeriod=id=>{const p=data.periods.find(x=>x.id===id);p.archived=!p.archived;save();renderAll();toast(p.archived?'Período arquivado — dados preservados.':'Período desarquivado.')};
window.delItem=(key,id)=>{confirmDlg('Excluir este item? Esta ação não pode ser desfeita.',()=>{data[key]=data[key].filter(x=>x.id!==id);save();renderAll();toast('Excluído.')})};
window.openDiscipline=openDiscipline;

// ---------- Cronograma ----------
function plannerSuggestions(){
 const sug=[];const overdue=data.tasks.filter(t=>t.due&&t.due<todayStr()&&t.status!=='concluida');
 if(overdue.length)sug.push(`Você tem ${overdue.length} tarefa(s) em atraso — considere mover para hoje ou amanhã, sem culpa.`);
 const high=data.tasks.filter(t=>t.priority==='Alta'&&t.status!=='concluida');if(high.length)sug.push(`${high.length} tarefa(s) de prioridade alta pendente(s). Comece por uma delas.`);
 const last=data.checkins[data.checkins.length-1];if(last&&last.difficulties)sug.push(`No último check-in você citou: “${last.difficulties.slice(0,120)}”. Que tal reservar um bloco de revisão para isso?`);
 const rev=data.contents.filter(c=>c.status==='Precisa de revisão');if(rev.length)sug.push(`${rev.length} conteúdo(s) precisando de revisão — inclua 1 por dia no cronograma.`);
 return sug.length?'<strong>Sugestões locais (não é IA externa):</strong><ul>'+sug.map(s=>`<li>${esc(s)}</li>`).join('')+'</ul>':'<strong>Sugestões locais:</strong> sem pendências urgentes no momento. Cadastre tarefas e check-ins para receber sugestões.';
}
function renderTasks(){
 $('#planner-suggestions').innerHTML=plannerSuggestions();
 const wo=$('#week-overview');
 if(wo){const week=weekOf(todayStr());const todayIso=todayStr();
  const strip=week.map(d=>{const iso=d.toISOString().slice(0,10);const dayTasks=data.tasks.filter(t=>t.due===iso);const done=dayTasks.filter(t=>t.status==='concluida').length;const pct=dayTasks.length?Math.round(done/dayTasks.length*100):null;const isToday=iso===todayIso;return `<div class="day-cell ${isToday?'today':''}"><span class="dow">${DOW_PT[(d.getDay()+6)%7]}</span><span class="dnum">${d.getDate()}</span><span class="dpct">${isToday?'hoje':pct===null?'—':pct+'%'}</span></div>`}).join('');
  const classes=classesOn(todayIso);const tasksToday=data.tasks.filter(t=>t.due===todayIso);
  const blocos=(classes.map(({disc,times})=>`<div class="bloco-row"><span class="disc-dot" style="background:${discColor(disc)}"></span><div><strong>Aula · ${esc(disc.name)}</strong><br><span class="muted">${times.map(t=>t.start+'–'+t.end).join(', ')}</span></div></div>`).join('')+tasksToday.map(t=>`<div class="bloco-row"><button type="button" class="round-check ${t.status==='concluida'?'done':''}" onclick="toggleTask('${t.id}')" aria-label="Concluir ${esc(t.title)}">${t.status==='concluida'?'✓':''}</button><div><strong>${esc(t.title)}</strong><br><span class="muted">${esc(discName(t.disciplineId))} · ${esc(t.priority)}</span></div></div>`).join(''))||'<p class="muted">Nenhum bloco hoje. Um respiro também faz parte do plano.</p>';
  wo.innerHTML=`<h3 style="font-family:var(--serif);margin:6px 0 2px">Sua semana</h3><p class="muted" style="margin:0">Visual, colorida e leve de olhar.</p><div class="week-strip">${strip}</div><strong>Blocos de hoje</strong>${blocos}<p class="muted">Pausa longa no almoço, longe da mesa de estudo.</p>`;}
 const list=data.tasks.slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 $('#tasks-list').innerHTML='<div class="section-head"><h3>Tarefas</h3></div>'+(list.length?list.map(t=>`<div class="list-row"><button type="button" class="round-check ${t.status==='concluida'?'done':''}" onclick="toggleTask('${t.id}')" aria-label="${t.status==='concluida'?'Reabrir':'Concluir'} ${esc(t.title)}">${t.status==='concluida'?'✓':''}</button><span class="list-row-text"><strong class="${t.status==='concluida'?'done-text':''}">${esc(t.title)}</strong><small>${esc(discName(t.disciplineId))} · ${t.due?fmtDate(t.due):'sem prazo'}</small></span><span class="priority-pill">${esc(t.priority)}</span><button type="button" class="dots-btn" onclick="taskMenu('${t.id}')" aria-label="Ações da tarefa">…</button></div>`).join(''):'<p class="muted">Nenhuma tarefa ainda. Toque em + Adicionar.</p>');
 $('#checkins-list').innerHTML='<div class="section-head"><h3>Check-ins</h3></div>'+(data.checkins.length?data.checkins.slice().reverse().map(c=>`<div class="list-row"><span class="list-row-text"><strong>${esc(c.type)} — ${fmtDate(c.date)}</strong><small>Feito: ${esc(c.done)}</small></span></div>`).join(''):'<p class="muted">Nenhum check-in ainda.</p>');
}
window.toggleTask=id=>{const t=data.tasks.find(x=>x.id===id);t.status=t.status==='concluida'?'pendente':'concluida';save();renderAll()};
window.moveTask=id=>{const t=data.tasks.find(x=>x.id===id);const d=new Date();d.setDate(d.getDate()+1);t.due=d.toISOString().slice(0,10);t.status='pendente';save();renderAll();toast('Tarefa movida para amanhã.')};
// ---------- Biblioteca / Caderno ----------
function renderFiles(){
 const disc=$('#lib-filter-disc').value||'', type=$('#lib-filter-type').value||'', q=($('#lib-search').value||'').toLowerCase();
 const list=data.filesMeta.filter(f=>(!disc||f.disciplineId===disc)&&(!type||f.kind===type)&&(!q||(f.name+f.subject).toLowerCase().includes(q)));
 $('#files-list').innerHTML=list.length?list.map(f=>`<div class="list-row"><span class="list-row-text"><strong>${esc(f.name)}${f.favorite?' ★':''}</strong><small>${esc(kindLabel(f.kind))} · ${esc(discName(f.disciplineId))}${f.subject?' · '+esc(f.subject):''}</small></span><button type="button" class="dots-btn" onclick="fileMenu('${f.id}')" aria-label="Ações do arquivo">…</button></div>`).join(''):'<p class="muted">Nenhum material ainda. Toque em + Adicionar.</p>';
}
window.downloadFile=async id=>{const blob=await idbGet(id);const meta=data.filesMeta.find(f=>f.id===id);if(!blob){toast('Arquivo não encontrado neste aparelho.','error');return}const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=meta.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
window.toggleFavFile=id=>{const f=data.filesMeta.find(x=>x.id===id);f.favorite=!f.favorite;save();renderFiles()};
window.delFile=id=>{confirmDlg('Excluir este arquivo da biblioteca?',()=>{data.filesMeta=data.filesMeta.filter(f=>f.id!==id);idbDel(id);save();renderFiles();toast('Arquivo excluído.')})};
function renderNotes(){
 const q=($('#note-search').value||'').toLowerCase();
 const list=data.notes.filter(n=>!q||(n.title+n.body+n.subject).toLowerCase().includes(q)).slice().reverse();
 $('#notes-list').innerHTML=list.length?list.map(n=>`<div class="list-row"><button type="button" class="list-row-main" onclick="editNote('${n.id}')"><span class="list-row-text"><strong>${esc(n.title)}${n.favorite?' ★':''}</strong><small>${esc(discName(n.disciplineId))}${n.subject?' · '+esc(n.subject):''} · ${fmtDate(n.updated)}</small></span></button><button type="button" class="dots-btn" onclick="noteMenu('${n.id}')" aria-label="Ações do documento">…</button></div>`).join(''):'<p class="muted">Nenhum documento ainda. Toque em + Adicionar.</p>';
}
window.editNote=id=>{const n=data.notes.find(x=>x.id===id);const f=$('#note-form');if(window.openSheet)openSheet('note-form');f.title.value=n.title;f.body.value=n.body;f.subject.value=n.subject||'';f.disciplineId.value=n.disciplineId||'';f.dataset.editId=id;window.scrollTo({top:f.offsetTop});toast('Editando documento — salve para confirmar.')};
window.toggleFavNote=id=>{const n=data.notes.find(x=>x.id===id);n.favorite=!n.favorite;save();renderNotes()};
// Resumidor local (extrativo, não inventa)
function localSummary(text,level){
 const sents=text.replace(/\s+/g,' ').match(/[^.!?]+[.!?]+/g)||[text];
 const keep=level==='curto'?Math.max(2,Math.ceil(sents.length*0.2)):level==='detalhado'?Math.max(3,Math.ceil(sents.length*0.6)):Math.max(3,Math.ceil(sents.length*0.4));
 const scored=sents.map((s,i)=>{let sc=0;if(/conceito|definição|importante|portanto|em resumo|diferença|característica/i.test(s))sc+=2;if(s.length>40&&s.length<220)sc+=1;return{s,sc,i}});
 scored.sort((a,b)=>b.sc-a.sc);const chosen=scored.slice(0,keep).sort((a,b)=>a.i-b.i).map(x=>x.s.trim());
 return{summary:chosen.join(' '),kept:chosen.length,total:sents.length};
}
// ---------- Central de estudos ----------
let quizState=null, quizTimer=null;
function renderQuestions(){
 $('#questions-list').innerHTML=data.questions.length?data.questions.slice().reverse().map(q=>`<div class="list-row"><span class="list-row-text"><strong>${esc(q.subject)}${q.favorite?' ★':''}</strong><small>${esc(q.statement.slice(0,110))}</small><small>${esc(discName(q.disciplineId))} · ${esc(q.difficulty)}${q.error?' · Errou antes':''}</small></span><button type="button" class="dots-btn" onclick="questionMenu('${q.id}')" aria-label="Ações da questão">…</button></div>`).join(''):'<p class="muted">Nenhuma questão ainda. Toque em + Adicionar.</p>';
 $('#quiz-history').innerHTML='<h4>Histórico de simulados</h4>'+(data.quizzes.length?data.quizzes.slice().reverse().map(q=>`<p>• ${fmtDate(q.date)} — ${esc(q.title)}: <strong>${q.score}/${q.total}</strong> (${Math.round(q.score/q.total*100)}%)</p>`).join(''):'<p class="muted">Nenhum simulado ainda.</p>');
 const errQs=data.questions.filter(q=>q.error);
 const ets=$('#error-type-summary');
 if(ets){const counts=ERROR_TYPES.map(t=>({t,n:errQs.filter(q=>q.errorType===t).length}));const unclassified=errQs.filter(q=>!q.errorType).length;
  ets.innerHTML=errQs.length?`<div class="error-types">${counts.map(c=>`<div class="error-type"><strong>${c.n}</strong><span>${c.t}</span></div>`).join('')}</div>${unclassified?`<p class="muted">${unclassified} erro(s) ainda sem classificação — classifique abaixo, sem pressa.</p>`:''}`:'<p class="muted">Quando errar uma questão, ela aparece aqui agrupada por tipo: conceito, interpretação, chute, tempo ou conta.</p>';}
 $('#wrong-review').innerHTML=errQs.length?errQs.map(q=>`<div class="card" style="margin:10px 0"><p>${esc(q.statement)}</p><p class="muted">Gabarito: ${esc(q.explanation||'Veja a questão no banco.')}</p><label>Tipo de erro<select onchange="setErrorType('${q.id}',this.value)"><option value="" ${!q.errorType?'selected':''}>Não classificar agora</option>${ERROR_TYPES.map(t=>`<option ${q.errorType===t?'selected':''}>${t}</option>`).join('')}</select></label><button class="btn small" onclick="clearErrorQ('${q.id}')">Marcar como revisada</button></div>`).join(''):'<p class="muted">Nenhuma questão errada pendente de revisão.</p>';
}
window.toggleFavQ=id=>{const q=data.questions.find(x=>x.id===id);q.favorite=!q.favorite;save();renderQuestions()};
window.clearErrorQ=id=>{const q=data.questions.find(x=>x.id===id);q.error=false;save();renderQuestions();toast('Questão marcada como revisada.')};
function startQuiz(list,duration,title){
 quizState={list,answers:{},start:Date.now(),durationMin:duration,title,remaining:duration*60};
 renderQuiz();clearInterval(quizTimer);quizTimer=setInterval(()=>{if(!quizState)return;quizState.remaining--;const el=$('#quiz-timer');if(el)el.textContent=`Tempo restante: ${Math.floor(quizState.remaining/60)}:${String(quizState.remaining%60).padStart(2,'0')}`;if(quizState.remaining<=0){clearInterval(quizTimer);submitQuiz(true)}},1000);
}
function renderQuiz(){
 if(!quizState){$('#quiz-area').innerHTML='';return}
 $('#quiz-area').innerHTML=`<div class="card" style="margin-top:12px"><h4>${esc(quizState.title)} — modo de prova</h4><p id="quiz-timer">Tempo restante: ${quizState.durationMin}:00</p>${quizState.list.map((q,i)=>`<div style="margin:12px 0"><strong>${i+1}. ${esc(q.statement)}</strong>${q.qtype==='objetiva'?q.options.map((o,oi)=>`<label style="display:block;font-weight:400"><input type="radio" name="q${i}" value="${oi}" style="width:auto" onchange="quizState.answers[${i}]=${oi}"> ${esc(o)}</label>`).join(''):`<textarea rows="3" placeholder="Escreva sua resposta com suas palavras…" onchange="quizState.answers[${i}]=this.value"></textarea><p class="muted">Correção discursiva por conceitos-chave — não é exigida reprodução literal.</p>`}</div>`).join('')}<button class="btn" onclick="submitQuiz(false)">Enviar e corrigir</button></div>`;
}
window.submitQuiz=auto=>{
 if(!quizState)return;clearInterval(quizTimer);let score=0;const details=[];
 quizState.list.forEach((q,i)=>{const ans=quizState.answers[i];let ok=false,pts=0,fb='';
  if(q.qtype==='objetiva'){ok=Number(ans)===Number(q.correctIndex);pts=ok?1:0;fb=ok?'Correta.':`Incorreta. Gabarito: ${q.options[q.correctIndex]||'—'}. ${q.explanation||''}`;if(!ok)q.error=true;}
  else{const text=String(ans||'').toLowerCase();const hits=(q.concepts||[]).filter(c=>c&&text.includes(c.toLowerCase().trim()));pts=(q.concepts||[]).length?hits.length/(q.concepts.length):(text.length>20?0.5:0);ok=pts>=0.8;fb=`Conceitos encontrados: ${hits.length}/${(q.concepts||[]).length} (${hits.join(', ')||'nenhum'}). ${q.explanation||''} Pontuação parcial: ${pts.toFixed(2)}.`;if(pts<0.8)q.error=true;
   // Atualiza domínio: só conta acerto consistente
   if(pts>=0.8){const c=data.contents.find(x=>x.disciplineId===q.disciplineId&&x.title.toLowerCase()===q.subject.toLowerCase());if(c){c.correct=(c.correct||0)+1;c.total=(c.total||0)+1;if(c.correct>=3&&c.status!=='Dominado'){c.status='Dominado';fb+=' Conteúdo marcado como Dominado após 3 acertos consistentes.'}}}}
  score+=pts;details.push({q,ok,pts,fb});});
 const total=quizState.list.length;const rounded=Math.round(score);
 data.quizzes.push({id:uid(),title:quizState.title,date:todayStr(),score:rounded,total});save();
 $('#quiz-area').innerHTML=`<div class="card" style="margin-top:12px"><h4>Resultado — ${esc(quizState.title)} ${auto?'(tempo esgotado)':''}</h4><div class="big">${rounded}/${total} (${Math.round(rounded/total*100)}%)</div>${details.map((d,i)=>`<div style="margin:10px 0"><strong>${i+1}. ${esc(d.q.statement)}</strong><br><span class="badge ${d.ok?'ok':'bad'}">${d.ok?'Acerto':'Revisar'}</span> ${esc(d.fb)}</div>`).join('')}</div>`;
 quizState=null;renderQuestions();renderAll();toast('Simulado corrigido.');
};
// ---------- Chat local ----------
function getChat(){const found=currentChatId?data.chats.find(c=>c.id===currentChatId):null;return found||{id:'',title:'Nova conversa',disciplineId:'',subject:'',periodId:'',mode:'materiais',archived:false,messages:[],created:todayStr()}}
function ensureChat(){let c=currentChatId?data.chats.find(x=>x.id===currentChatId):null;if(!c){c={id:uid(),title:'Nova conversa',disciplineId:'',subject:'',periodId:'',mode:'materiais',archived:false,messages:[],created:todayStr()};data.chats.push(c);currentChatId=c.id}return c}
function localAnswer(text,mode,discId){
 const q=text.toLowerCase();const notes=data.notes.filter(n=>!discId||n.disciplineId===discId);
 const hit=notes.find(n=>(n.title+n.body).toLowerCase().includes(q.split(' ').find(w=>w.length>4)||'___'));
 const fromMaterials=notes.map(n=>n.body).join(' ');
 if(mode==='materiais'){if(hit)return{answer:`Encontrei nos seus materiais — em “${hit.title}”:\n${hit.body.slice(0,600)}`,source:'Seus materiais'};return{answer:'Não encontrei essa informação nos seus materiais selecionados. Verifique se o material foi enviado ou se o assunto está escrito de outra forma nos seus textos. Posso ajudar a organizar o que você já tem.',source:'Seus materiais — não encontrado'}}
 if(q.includes('resum')){const src=fromMaterials||'Você ainda não tem textos salvos para esta disciplina.';const s=localSummary(src,'medio');return{answer:`Resumo local (extrativo, sem inventar):\n${s.summary}\n\nBase: ${s.kept} de ${s.total} frases dos seus textos.`,source:'Seus materiais'}}
 if(q.includes('quest')||q.includes('test'))return{answer:'Vamos testar: responda com suas palavras — qual é o conceito principal do assunto que você está estudando e qual exemplo você daria? Depois eu comparo com os conceitos-chave das suas questões salvas.',source:'Assistente local'};
 if(q.includes('compar'))return{answer:'Comparar autores (modelo local): me diga os dois autores/teorias e cole um trecho de cada material. Eu organizo semelhanças, diferenças e o que cada um defende, sem inventar além dos seus textos.',source:'Assistente local'};
 if(q.includes('explic')||q.includes('simples'))return{answer:'Explicação simples (modelo local): divida o assunto em 3 partes — 1) o que é, 2) por que importa, 3) um exemplo do dia a dia. Me diga o tema exato e eu organizo a explicação a partir dos seus textos.',source:'Assistente local'};
 return{answer:mode==='geral'?'No modo Conhecimento geral, esta versão local não acessa a internet nem uma IA externa. Posso ajudar com organização, resumos dos seus textos, exemplos a partir do que você escrever e questões baseadas no seu banco. Me diga o tema e cole um trecho do material, que eu trabalho com ele.':'No modo Combinado, eu usaria seus materiais + conhecimento externo — mas nesta versão estática só tenho acesso aos seus materiais locais. Cole um trecho ou escolha uma disciplina com textos salvos.',source:mode==='geral'?'Conhecimento geral (local, sem internet)':'Combinado (local)'};
}
function renderChat(){
 const c=getChat();const tools=['Explicar simples','Comparar autores','Me testar','Aprofundar o assunto','Criar exemplos','Transformar material em resumo','Gerar questões objetivas e discursivas'];
 $('#chat-tools').innerHTML=tools.map(t=>`<button class="btn ghost small" type="button" data-tool="${esc(t)}">${esc(t)}</button>`).join('');
 $$('#chat-tools button').forEach(b=>b.onclick=()=>{const inp=$('#chat-form input[name=message]');inp.value=b.dataset.tool+': ';inp.focus()});
 const lastMsg=c.messages[c.messages.length-1];
 const suggestion=(lastMsg&&lastMsg.role==='ai'&&lastMsg.source&&!String(lastMsg.source).includes('não encontrado'))?`<div class="msg ai">Quer que eu monte 5 questões sobre isso para o simulado?<br><button class="btn secondary small" type="button" onclick="go('estudos')" style="margin-top:10px">Montar simulado</button></div>`:'';
 $('#chat-box').innerHTML=(c.messages.length?c.messages.map(m=>`<div class="msg ${m.role}">${esc(m.text)}${m.source?`<span class="source-label">Fonte: ${esc(m.source)}</span>`:''}</div>`).join('')+suggestion:'<div class="msg ai">Olá! Pergunte sobre seus materiais — eu respondo do que você salvou aqui.</div>');
 $$('#chat-mode-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.chatMode===($('#chat-mode').value||'materiais')));
 $('#chat-box').scrollTop=99999;
 const hist=data.chats.filter(ch=>ch.messages&&ch.messages.length);
 $('#chat-history').innerHTML=hist.length?hist.slice().reverse().map(ch=>`<div class="list-row"><button type="button" class="list-row-main" onclick="openChat('${ch.id}')"><span class="list-row-text"><strong>${esc(ch.title)}</strong><small>${esc(ch.mode)}${ch.archived?' · Arquivada':''}</small></span></button><button type="button" class="dots-btn" onclick="chatMenu('${ch.id}')" aria-label="Ações da conversa">…</button></div>`).join(''):'<p class="muted">Nenhuma conversa ainda. As conversas aparecem aqui depois da primeira mensagem.</p>';
}
window.openChat=id=>{currentChatId=id;closeSheetEl('sheet-chat-history');renderChat()};
window.renameChat=id=>{const n=prompt('Novo nome da conversa:');if(n){data.chats.find(c=>c.id===id).title=n;save();renderChat()}};
window.archiveChat=id=>{const c=data.chats.find(x=>x.id===id);c.archived=!c.archived;save();renderChat()};

// ---------- Desempenho / Horas / Metas ----------
function renderContents(){
 $('#contents-list').innerHTML=data.contents.length?data.contents.map(c=>`<div class="list-row"><span class="list-row-text"><strong>${esc(c.title)}</strong><small>${esc(discName(c.disciplineId))} · ${c.correct||0} acerto(s) consistente(s)</small></span><span class="badge ${c.status==='Dominado'?'ok':c.status==='Precisa de revisão'?'bad':'warn'}">${esc(c.status)}</span><button type="button" class="dots-btn" onclick="contentMenu('${c.id}')" aria-label="Ações do conteúdo">…</button></div>`).join(''):'<p class="muted">Nenhum conteúdo ainda. Toque em + Adicionar.</p>';
 const by={Dominado:0,'Em desenvolvimento':0,'Precisa de revisão':0};data.contents.forEach(c=>by[c.status]=(by[c.status]||0)+1);
 const total=data.contents.length||1;
 const dotsFor=k=>{const on=k==='Dominado'?3:k==='Em desenvolvimento'?2:1;return '<span class="perf-dots">'+[1,2,3].map(i=>`<span class="${i<=on?'on':'off'}">●</span>`).join('')+'</span>'};
 const noteFor={'Dominado':'Só depois de acertar com constância','Em desenvolvimento':'Tá indo, continua revisando','Precisa de revisão':'Eu te lembro na hora certa'};
 const pctDev=data.contents.length?Math.round((by['Dominado']+by['Em desenvolvimento'])/data.contents.length*100):0;
 $('#perf-charts').innerHTML=Object.entries(by).map(([k,v])=>`<div class="perf-row"><strong>${k}</strong> ${dotsFor(k)}<br><span class="muted">${noteFor[k]||''} · ${v} conteúdo(s)</span><div class="progress" style="margin-top:8px"><i style="width:${Math.round(v/total*100)}%"></i></div></div>`).join('')+(data.contents.length?`<p><strong>${pctDev}%</strong> dos conteúdos em desenvolvimento ou dominados</p>`:'')+`<p class="muted">Simulados feitos: ${data.quizzes.length} · Média de acertos: ${data.quizzes.length?Math.round(data.quizzes.reduce((s,q)=>s+q.score/q.total,0)/data.quizzes.length*100)+'%':'—'}</p>`;
 const recs=data.contents.filter(c=>c.status==='Precisa de revisão').map(c=>c.title);
 $('#perf-recommendations').innerHTML=recs.length?`<strong>Recomendações de revisão:</strong> ${recs.map(esc).join(', ')}. Revise 1 por dia e refaça as questões erradas em Central de estudos.`:'<strong>Recomendações:</strong> nenhum conteúdo marcado para revisão no momento.';
}
window.setContentStatus=(id,st)=>{const c=data.contents.find(x=>x.id===id);c.status=st;save();renderAll();toast('Status atualizado.')};
function renderHours(){
 const req=data.hours.required||0;const done=data.activities.reduce((s,a)=>s+Number(a.hours||0),0);const valid=data.activities.filter(a=>a.status==='Validado pela instituição').reduce((s,a)=>s+Number(a.hours||0),0);
 const pctH=req?Math.min(100,Math.round(valid/req*100)):0;const circ=2*Math.PI*54;
 $('#hours-summary').innerHTML=`<div class="hours-hero"><svg class="hours-ring" viewBox="0 0 132 132" role="img" aria-label="${pctH}% das horas validadas"><circle class="track" cx="66" cy="66" r="54"></circle><circle class="prog" cx="66" cy="66" r="54" stroke-dasharray="${circ}" stroke-dashoffset="${circ*(1-pctH/100)}"></circle><text x="66" y="76" text-anchor="middle">${pctH}%</text></svg><div><strong style="font-size:19px">${valid} de ${req||'—'} h</strong><br><span class="muted">${req?('Faltam '+Math.max(0,req-valid)+' h'):''}</span><br><span class="muted">${done}h concluídas · ${valid}h validadas — feito é diferente de validado.</span></div></div>`;
 $('#hour-cat').innerHTML=data.hours.categories.map(c=>`<option>${esc(c)}</option>`).join('');
 $('#hours-list').innerHTML='<div class="section-head"><h3>Atividades</h3></div>'+(data.activities.length?data.activities.map(a=>`<div class="list-row"><span class="list-row-text"><strong>${esc(a.name)}</strong><small>${a.hours}h · ${esc(a.category)} · ${fmtDate(a.date)}</small></span><span class="badge ${a.status.includes('Validado')?'ok':a.status.includes('Não aceito')?'bad':'warn'}">${esc(a.status)}</span><button type="button" class="dots-btn" onclick="menuModal('${esc(a.name).replace(/'/g,'')}',[['Excluir atividade',\`delItem('activities','${a.id}')\`,1]])" aria-label="Ações da atividade">…</button></div>`).join(''):'<p class="muted">Nenhuma atividade registrada ainda.</p>');
 $('#wish-list').innerHTML='<div class="section-head"><h3>Lista de interesse</h3></div><p class="muted">Não conta como hora até concluir.</p>'+(data.wishlist.length?data.wishlist.map(w=>`<div class="list-row"><span class="list-row-text"><strong>${esc(w.name)}</strong><small>${esc(w.institution||'')} · ${w.hours||'—'}h · ${esc(w.status)}</small></span>${w.link?`<a href="${esc(w.link)}" target="_blank" rel="noopener">link</a>`:''}<button type="button" class="dots-btn" onclick="menuModal('Lista de interesse',[['Excluir item',\`delItem('wishlist','${w.id}')\`,1]])" aria-label="Ações do item">…</button></div>`).join(''):'<p class="muted">Lista vazia.</p>');
}

function renderGoals(){
 const colors=['#B9A0D8','#F2A7B8','#9ED1B0','#F4C7A1'];
 $('#goals-list').innerHTML=data.goals.length?data.goals.slice().reverse().map((g,i)=>`<div class="goal-row"><div class="goal-top"><span>${esc(g.title)}</span><span>${g.progress}%</span></div><div class="progress" style="margin:10px 0"><i style="width:${g.progress}%;background:${colors[i%4]}"></i></div><span class="muted">${esc(g.period)} · ${esc(g.priority)} · ${esc(discName(g.disciplineId))}${g.deadline?' · prazo '+fmtDate(g.deadline):''} ${g.done?'· Concluída':''}</span><button type="button" class="dots-btn goal-dots" onclick="goalMenu('${g.id}')" aria-label="Ações da meta">…</button></div>`).join('')
 :'<div class="empty-state"><div class="empty-icon">'+IC.estudos+'</div><h4>Onde você quer chegar?</h4><p>Dê um propósito aos seus estudos, uma meta de cada vez.</p></div>';
}
window.toggleGoal=id=>{const g=data.goals.find(x=>x.id===id);g.done=!g.done;if(g.done)g.progress=100;save();renderGoals();renderDashboard()};
// ---------- Foco ----------
let focusLeft=40*60, focusInt=null, focusDisc='', swStart=null, swInt=null, swElapsed=0;
let focusMode='4010', focusPhase='foco';
function setFocusLabel(){const el=$('#focus-mode-label');if(el)el.textContent=focusMode==='4010'?(focusPhase==='foco'?'Foco 40/10 · hora de focar':'Foco 40/10 · pausa de 10'):'Momento de foco · 40/10'}
function updateFocusUI(){const total=focusMode==='4010'?(focusPhase==='pausa'?10*60:40*60):(Number(($('#focus-minutes')||{}).value)||25)*60;const pct=total?Math.max(0,Math.min(1,focusLeft/total)):0;const circ=2*Math.PI*96;const prog=$('#focus-ring-prog');if(prog){prog.setAttribute('stroke-dasharray',circ);prog.setAttribute('stroke-dashoffset',circ*(1-pct))}const rt=$('#focus-ring-time');if(rt)rt.textContent=fmtClock(Math.max(0,focusLeft));const rs=$('#focus-ring-sub');if(rs)rs.textContent=focusMode==='4010'?(focusPhase==='pausa'?'Pausa · restam '+Math.ceil(focusLeft/60)+' min':'Foco · restam '+Math.ceil(focusLeft/60)+' min'):'Foco';const dft=$('#dash-focus-time');if(dft)dft.textContent=fmtClock(Math.max(0,focusLeft));const fd=$('#focus-display');if(fd)fd.textContent=fmtClock(Math.max(0,focusLeft));
 const fn=$('#focus-now-name');if(fn){const sel=$('#focus-disc');const d=sel&&data.disciplines.find(x=>x.id===sel.value);fn.innerHTML=d?`<strong>${esc(d.name)}</strong>`:'<strong>Escolha uma disciplina abaixo</strong>'}}
function fmtClock(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function renderFocusHistory(){
 const byDisc={};data.sessions.forEach(s=>{byDisc[s.disciplineId]=(byDisc[s.disciplineId]||0)+Number(s.minutes||0)});
 $('#focus-history').innerHTML='<h4>Histórico de sessões</h4>'+(data.sessions.length?data.sessions.slice().reverse().slice(0,10).map(s=>`<p>• ${fmtDate(s.date)} — ${esc(discName(s.disciplineId))}: ${fmtHours(s.minutes)} (${esc(s.type)})</p>`).join(''):'<p class="muted">Nenhuma sessão registrada.</p>')+Object.entries(byDisc).map(([k,v])=>`<p>Tempo total em ${esc(discName(k))}: <strong>${fmtHours(v)}</strong></p>`).join('');
}
function logSession(minutes,type){if(minutes<1)return;const started=new Date(Date.now()-minutes*60000);data.sessions.push({id:uid(),disciplineId:$('#focus-disc').value||'',date:todayStr(),minutes,type,startedAt:started.toISOString()});save();renderFocusHistory();renderTempo()}

// ---------- Tempo de estudo (v14) ----------
let tempoPeriod='ano';
function sessionMinutes(s){return Number(s&&s.minutes)||0}
function sessionStart(s){if(s&&s.startedAt){const d=new Date(s.startedAt);if(!isNaN(d))return d}if(s&&s.date){const d=new Date(s.date+'T12:00:00');if(!isNaN(d))return d}return null}
function tempoSessions(period){const now=new Date();return (data.sessions||[]).filter(s=>{const d=sessionStart(s);if(!d)return period==='tudo';if(period==='ano')return d.getFullYear()===now.getFullYear();if(period==='mes')return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();return true})}
function tempoEquiv(min){return{episodios:Math.round(min/50),filmes:Math.floor(min/120),reels:Math.round(min*60/30.075)}}
function tempoTotalLabel(min){const h=Math.floor(min/60),m=Math.round(min%60);if(h&&m)return `${h}h ${m}min`;if(h)return `${h}h`;return `${m}min`}
function tempoPattern(list){const timed=list.filter(s=>s.startedAt);if(!timed.length)return '';const parts={madrugada:0,manha:0,'meio-dia':0,tarde:0,noite:0};const dows=[0,0,0,0,0,0,0];timed.forEach(s=>{const d=sessionStart(s),h=d.getHours(),m=sessionMinutes(s);parts[h<6?'madrugada':h<11?'manha':h<14?'meio-dia':h<18?'tarde':'noite']+=m;dows[(d.getDay()+6)%7]+=m});
 const topPart=Object.entries(parts).sort((a,b)=>b[1]-a[1])[0];const topDow=dows.indexOf(Math.max(...dows));
 const partTxt={madrugada:'de madrugada','manha':'pela manhã','meio-dia':'no meio do dia',tarde:'à tarde',noite:'à noite'}[topPart[0]];
 const dowTxt=['na segunda','na terça','na quarta','na quinta','na sexta','no sábado','no domingo'][topDow];
 return `Você estuda ao longo do dia. A maior parte acontece ${partTxt}, e o seu dia mais forte costuma ser ${dowTxt}.`}
function tempoGrid(list){const grid=Array.from({length:7},()=>Array(24).fill(0));let max=0;list.forEach(s=>{if(!s.startedAt)return;const d=sessionStart(s);const r=(d.getDay()+6)%7,c=d.getHours();grid[r][c]+=sessionMinutes(s);if(grid[r][c]>max)max=grid[r][c]});
 const rows=['S','T','Q','Q','S','S','D'];
 let html='<div class="tempo-grid" role="img" aria-label="Mapa dos horários em que você estuda, por dia da semana">';
 rows.forEach((r,i)=>{html+=`<span class="tempo-grid-day">${r}</span>`;for(let c=0;c<24;c++){const v=grid[i][c];const size=v?Math.max(5,Math.round(5+9*Math.sqrt(v/(max||1)))):3;html+=`<span class="tempo-dot${v?' on':''}" style="width:${size}px;height:${size}px" title="${v?tempoTotalLabel(v):''}"></span>`}});
 html+='<span></span><span class="tempo-grid-hour" style="grid-column:2/7">Meia-noite</span><span class="tempo-grid-hour" style="grid-column:8/10">06</span><span class="tempo-grid-hour" style="grid-column:13/17">Meio-dia</span><span class="tempo-grid-hour" style="grid-column:19/21">18</span></div>';
 return html}
const IC_TV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 3l4 4 4-4M9 22h6"/></svg>';
const IC_FILM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="8" r="1.6"/><circle cx="8.5" cy="14" r="1.6"/><circle cx="15.5" cy="14" r="1.6"/></svg>';
const IC_REEL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 8h4M10 12h4M10 16h4"/></svg>';
function renderTempo(){const el=$('#tempo-stats');if(!el)return;
 $$('#tempo-period-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tempoPeriod===tempoPeriod));
 const list=tempoSessions(tempoPeriod);const total=list.reduce((a,s)=>a+sessionMinutes(s),0);
 const periodLabel=tempoPeriod==='ano'?'Este ano':tempoPeriod==='mes'?'Este mês':'Todo o tempo';
 const entry=$('#tempo-entry-sub');if(entry){const y=tempoSessions('ano').reduce((a,s)=>a+sessionMinutes(s),0);entry.textContent=y?tempoTotalLabel(y)+' estudados este ano — veja o quanto você já fez':'Veja o quanto você já estudou'}
 if(!total){el.innerHTML=`<div class="empty-state"><div class="empty-icon">${IC.foco}</div><h4>Seu tempo de estudo começa aqui</h4><p>Faça uma primeira sessão de foco, ou registre um tempo que você já estudou fora do app. Cada minuto conta — e vai dar orgulho de ver.</p><button class="btn" type="button" onclick="go('foco')">Começar um foco</button></div>`;return}
 const eq=tempoEquiv(total);const days=new Set(list.map(s=>s.date).filter(Boolean)).size;
 const maior=Math.max(...list.map(sessionMinutes));const media=Math.round(total/list.length);
 const pattern=tempoPattern(list);
 el.innerHTML=`
 <div class="tempo-card"><p class="tempo-eyebrow">${periodLabel}</p><p class="tempo-big">${tempoTotalLabel(total)}</p>
 ${pattern?`<p class="tempo-pattern">${pattern}</p>`:''}
 ${tempoGrid(list)}</div>
 <div class="tempo-card"><p class="tempo-eyebrow">Tempo de foco</p><p class="tempo-big">${tempoTotalLabel(total)}</p>
 ${total>=10?`<p class="tempo-equiv-title">Isso equivale a</p><div class="tempo-equiv">
  <div>${IC_TV}<strong>${eq.episodios}</strong><small>Episódios de TV</small></div>
  <div>${IC_FILM}<strong>${eq.filmes}</strong><small>${eq.filmes===1?'Filme':'Filmes'}</small></div>
  <div>${IC_REEL}<strong>${eq.reels}</strong><small>Reels</small></div></div>
  <p class="tempo-pride">Você escolheu estudar. Isso é motivo de orgulho.</p>`
 :`<p class="tempo-pattern">Cada minuto conta. Continue, que daqui a pouco esse tempo vira uma conquista daquelas.</p>`}</div>
 <div class="tempo-mini-row">
  <div class="tempo-mini"><strong>${list.length}</strong><small>${list.length===1?'Sessão':'Sessões'}</small></div>
  <div class="tempo-mini"><strong>${tempoTotalLabel(media)}</strong><small>Média por sessão</small></div>
  <div class="tempo-mini"><strong>${tempoTotalLabel(maior)}</strong><small>Maior sessão</small></div>
  <div class="tempo-mini"><strong>${days}</strong><small>${days===1?'Dia estudado':'Dias estudados'}</small></div>
 </div>`}

// ---------- Busca global ----------
function doSearch(q){
 if(!q){toast('Digite algo para buscar.');return}
 const ql=q.toLowerCase();const out=[];
 data.disciplines.filter(d=>(d.name+' '+(d.teacher||'')).toLowerCase().includes(ql)).forEach(d=>out.push({label:'Disciplina: '+d.name,sub:d.teacher||periodName(d.periodId),type:'discipline',id:d.id}));
 data.notes.filter(n=>(n.title+' '+n.body).toLowerCase().includes(ql)).forEach(n=>out.push({label:'Caderno: '+n.title,sub:discName(n.disciplineId),type:'note',id:n.id}));
 data.tasks.filter(t=>t.title.toLowerCase().includes(ql)).forEach(t=>out.push({label:'Tarefa: '+t.title,sub:t.status+(t.due?' · '+fmtDate(t.due):''),type:'task',id:t.id}));
 data.questions.filter(x=>x.statement.toLowerCase().includes(ql)).forEach(x=>out.push({label:'Questão: '+x.statement.slice(0,80),sub:x.subject,type:'question',id:x.id}));
 openModal(`<h3>Resultados para “${esc(q)}”</h3>`+(out.length?out.map(r=>`<p><button class="link-btn" type="button" onclick="goSearchResult('${r.type}','${r.id}')">${esc(r.label)}</button><br><span class="muted">${esc(r.sub||'')}</span></p>`).join(''):'<p class="muted">Nada encontrado em disciplinas, caderno, tarefas ou questões.</p>'));
}
window.goSearchResult=(type,id)=>{$('#modal-root').innerHTML='';if(type==='discipline'){go('academica');openDiscipline(id)}else if(type==='note'){go('biblioteca')}else if(type==='task'){go('cronograma')}else if(type==='question'){go('estudos')}};
// ---------- Config / Backup ----------
function renderSettings(){
 const p=data.profile;const pf=$('#profile-form');if(pf){pf.name.value=p.name||'';pf.email.value=p.email||'';pf.course.value=p.course||'';pf.institution.value=p.institution||'';pf.currentPeriodId.innerHTML=data.periods.map(x=>`<option value="${x.id}" ${x.id===p.currentPeriodId?'selected':''}>${esc(periodName(x.id))}</option>`).join('')}
 $('#photo-preview').innerHTML=p.photo?`<img src="${p.photo}" alt="Foto de perfil" style="width:80px;height:80px;border-radius:50%;object-fit:cover">`:'';
 const nf=$('#notif-form');if(nf){const n=data.settings.notifications;['attendance','exams','tasks','reviews','checkins','goals'].forEach(k=>{if(nf[k])nf[k].checked=!!n[k]});nf.time.value=n.time||'08:00';nf.quietStart.value=n.quietStart||'22:00'}
 const af=$('#ai-form');if(af){af.endpoint.value=data.settings.ai.endpoint||'';af.apiKey.value=data.settings.ai.apiKey||'';af.allowMaterials.checked=!!data.settings.ai.allowMaterials}
 const today=classesToday();const due=data.tasks.filter(t=>t.due===todayStr()&&t.status!=='concluida');
 $('#daily-summary').innerHTML=`<strong>Resumo diário:</strong> ${today.length} aula(s) hoje · ${due.length} tarefa(s) para hoje · ${data.grades.filter(g=>g.date===todayStr()).length} avaliação(ões) hoje. Lembretes ativos: ${Object.entries(data.settings.notifications).filter(([k,v])=>v===true).map(([k])=>k).join(', ')||'nenhum'}. Horário: ${data.settings.notifications.time||'08:00'} · Silêncio a partir de ${data.settings.notifications.quietStart||'22:00'}. O cartão de presença fica esperando no Início até você responder. Notificação do navegador só aparece com a sua permissão e enquanto o navegador permitir — sem servidor, não há aviso com o app totalmente fechado.`;
 try{$('#storage-info').textContent=storageInfoText()}catch(e){}
}
function exportBackup(){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`studia-backup-${todayStr()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Backup exportado. Guarde este arquivo com cuidado.');
}
// ---------- Setup / PIN ----------
function showSetup(){
 if(data.profile.setupDone||data.profile.name)return;
 $('#setup-root').innerHTML=`<div class="modal setup-modal"><div class="modal-box"><div class="setup-brand"><span class="setup-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v5"/></svg></span><span class="setup-brand-text">studia<span class="dot">.</span></span></div><h2 class="setup-title">Bem-vinda ao Studia</h2><p class="setup-sub">Seu espaço acadêmico. Só seu.</p><form id="setup-form"><label>Seu nome<input name="name" placeholder="Ex.: Mariah" required></label><label>Curso<input name="course" placeholder="Ex.: Enfermagem"></label><label>Instituição<input name="institution" placeholder="Ex.: Universidade…"></label><div class="row"><div><label>Ano do período atual<input name="year" type="number" value="2026"></label></div><div><label>Semestre<select name="semester"><option>1º semestre</option><option>2º semestre</option></select></label></div></div><button class="btn" type="submit">Começar a usar o Studia</button></form><p class="setup-note">Sem conta, sem senha, sem servidor — seus dados ficam só neste aparelho.</p></div></div>`;
 const sf=$('#setup-form');
 sf.addEventListener('input',()=>{const f=new FormData(sf);data.profile.name=f.get('name')||'';data.profile.course=f.get('course')||'';data.profile.institution=f.get('institution')||'';try{localStorage.setItem(KEY,JSON.stringify(data));idbPutData(KEY,JSON.stringify(data))}catch(e){}});
 $('#setup-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.profile.name=f.get('name');data.profile.course=f.get('course');data.profile.institution=f.get('institution');const pid=uid();data.periods.push({id:pid,year:Number(f.get('year'))||2026,semester:f.get('semester'),start:todayStr(),end:'',notes:'',archived:false});data.profile.currentPeriodId=pid;data.profile.setupDone=true;save();$('#setup-root').innerHTML='';renderAll();toast('Studia pronto! Bem-vinda')};
}
function checkPin(){
 if(!data.settings.pin||sessionStorage.getItem('studia_unlocked'))return;
 const pin=prompt('Digite seu PIN local do Studia (4 dígitos):');if(pin===data.settings.pin){sessionStorage.setItem('studia_unlocked','1')}else{alert('PIN incorreto. O app vai abrir em modo somente leitura nesta sessão — recarregue para tentar de novo.');}
}
// ---------- Preenchimentos e render geral ----------
function fillSelects(){
 const opts=data.disciplines.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('');
 const withEmpty='<option value="">—</option>'+opts;
 ['#task-disc','#file-disc','#note-disc','#q-disc','#quiz-disc','#content-disc','#goal-disc','#focus-disc','#chat-disc','#session-disc'].forEach(s=>{const el=$(s);if(el)el.innerHTML=s==='#chat-disc'||s==='#focus-disc'||s==='#session-disc'?withEmpty:opts});
 $('#lib-filter-disc').innerHTML='<option value="">Todas as disciplinas</option>'+opts;
 $('#note-period').innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('');
 $('#profile-period').innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('');
 $('#cal-date').value=$('#cal-date').value||todayStr();
}
function renderAll(){renderNav();applyTheme();fillSelects();renderDashboard();renderPeriods();renderDisciplines();renderCalendar();renderDisciplineDetail();renderTasks();renderFiles();renderNotes();renderQuestions();renderChat();renderContents();renderHours();renderGoals();renderFocusHistory();renderTempo();renderSettings();updateFocusUI()}
// ---------- Eventos ----------
function bind(){
 // Folhas que sobem (fluxo guiado, padrão dos PDFs) — formulários existentes, sem remover nada
 const SHEETS={'period-form':['Novo período','Ex.: 2026 · 2º semestre, com início e fim','+ Novo período'],'discipline-form':['Nova disciplina','','+ Nova disciplina'],'profile-form':['Perfil','Nome, curso e instituição','Perfil'],'notif-form':['Tema e notificações','Claro, escuro ou automático','Tema e notificações'],'ai-form':['Assistente / IA','Configuração futura — sem servidor, sem chave no repositório','Assistente / IA'],'pin-form':['Segurança, backup e dados','PIN local, backup e salvamento neste aparelho','Segurança, backup e dados'],'quiz-form':['Montar simulado','Quantidade, duração e filtros','+ Montar simulado'],'hours-config-form':['Configurar horas','Total exigido e categorias','Configurar horas'],'task-form':['Nova tarefa','Uma prioridade de cada vez','+ Nova tarefa'],'checkin-form':['Novo check-in','O que foi feito, o que ficou e o que reorganizar','+ Novo check-in'],'file-form':['Enviar arquivo','Material original, resumo ou anotação','+ Enviar arquivo'],'note-form':['Novo documento','Seu resumo, esquema ou anotação','+ Novo documento'],'question-form':['Nova questão','Para o banco e para os simulados','+ Nova questão'],'content-form':['Novo conteúdo','Para acompanhar o domínio','+ Novo conteúdo'],'hour-form':['Registrar atividade','Horas complementares concluídas','+ Registrar atividade'],'wish-form':['Lista de interesse','Não conta como hora até concluir','+ Adicionar à lista'],'goal-form':['Nova meta','Um propósito de cada vez','+ Nova meta'],'session-form':['Registrar tempo de estudo','Estudou fora do cronômetro? Conta também.','+ Registrar tempo']};
 window.openSheet=id=>{const w=document.getElementById('sheet-'+id);if(w){w.classList.remove('hidden');if(id==='discipline-form'){const cp=currentPeriod();const pill=w.querySelector('.sheet-pill');if(pill)pill.textContent=cp?cp.year+' · '+cp.semester:'';const sel=$('#disc-period');if(sel&&cp)sel.value=cp.id}const i=w.querySelector('input:not([type=hidden]),select,textarea');if(i)setTimeout(()=>i.focus(),80)}};
 window.closeSheetEl=id=>{const w=document.getElementById(id);if(w)w.classList.add('hidden')};
 window.closeSheet=id=>{const w=document.getElementById('sheet-'+id);if(w)w.classList.add('hidden')};
 Object.entries(SHEETS).forEach(([id,[title,sub,label]])=>{
  const form=document.getElementById(id);if(!form||document.getElementById('sheet-'+id))return;
  const host=form.closest('.card');if(host)host.classList.add('sheet-host');
  const wrap=document.createElement('div');wrap.className='sheet-wrap hidden';wrap.id='sheet-'+id;wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',title);
  const box=document.createElement('div');box.className='sheet-box';
  box.innerHTML=`<div class="sheet-grip"></div><button class="sheet-x" type="button" aria-label="Fechar">×</button><div class="sheet-title-row"><h3 class="sheet-title">${title}</h3>${id==='discipline-form'?'<span class="sheet-pill"></span>':''}</div>${sub?`<p class="sheet-sub">${sub}</p>`:''}`;
  wrap.appendChild(box);box.appendChild(form);document.body.appendChild(wrap);
  box.querySelector('.sheet-x').onclick=()=>closeSheet(id);
  wrap.addEventListener('click',e=>{if(e.target===wrap)closeSheet(id)});
  form.addEventListener('submit',()=>setTimeout(()=>closeSheet(id),60));
 });
 // folhas fixas do HTML (opções/histórico do assistente, opções de foco)
 $$('[data-close-sheet]').forEach(b=>b.onclick=()=>closeSheetEl(b.dataset.closeSheet));
 $$('.sheet-wrap').forEach(w=>w.addEventListener('click',e=>{if(e.target===w)w.classList.add('hidden')}));
 const cho=$('#chat-options-btn');if(cho)cho.onclick=()=>{const w=$('#sheet-chat-options');if(w)w.classList.remove('hidden')};
 const chh=$('#chat-history-btn');if(chh)chh.onclick=()=>{renderChat();const w=$('#sheet-chat-history');if(w)w.classList.remove('hidden')};
 const foo=$('#focus-options-btn');if(foo)foo.onclick=()=>{const w=$('#sheet-focus-options');if(w)w.classList.remove('hidden')};
 const te=$('#tempo-entry');if(te)te.onclick=()=>go('tempo');
 $$('#tempo-period-tabs button').forEach(b=>b.onclick=()=>{tempoPeriod=b.dataset.tempoPeriod;renderTempo()});
 const tab=$('#tempo-add-btn');if(tab)tab.onclick=()=>{const d=$('#session-date');if(d&&!d.value)d.value=todayStr();openSheet('session-form')};
 const sf=$('#session-form');if(sf)sf.onsubmit=e=>{e.preventDefault();const f=new FormData(sf);const mins=Math.round(Number(f.get('minutes'))||0);if(mins<1){toast('Informe os minutos estudados.','error');return}const date=f.get('date')||todayStr();const time=f.get('time')||'12:00';const started=new Date(date+'T'+time+':00');data.sessions.push({id:uid(),disciplineId:f.get('disciplineId')||'',date,minutes:mins,type:'manual',startedAt:isNaN(started)?undefined:started.toISOString()});save();sf.reset();renderAll();toast('Tempo de estudo registrado. Orgulho!')};

 $$('#config-list [data-open-sheet]').forEach(b=>b.onclick=()=>openSheet(b.dataset.openSheet));
 // Um Adicionar por área: menu limpo, formulários só nas folhas
 const addMenu=(title,items)=>menuModal(title,items);
 const pickDisc=(tab,label)=>{if(!data.disciplines.length){toast('Cadastre uma disciplina primeiro em + Adicionar.','error');return}menuModal(label,data.disciplines.map(d=>[d.name,`openDisciplineTab('${d.id}','${tab}')`]))};
 window.pickDiscFor=pickDisc;
 const vab2=$('#vida-add-btn');if(vab2)vab2.onclick=()=>addMenu('Adicionar',[['Nova disciplina',"openSheet('discipline-form')"],['Nova aula / frequência',"pickDiscFor('freq','Aula de qual disciplina?')"],['Nova avaliação',"pickDiscFor('notas','Avaliação de qual disciplina?')"],['Nova tarefa',"openSheet('task-form')"],['Novo período',"openSheet('period-form')"]]);
 window.agendaDateMenu=()=>{openModal(`<h3 class="sheet-title">Ir para uma data</h3><label>Data<input type="date" id="agenda-date-input" value="${$('#cal-date').value||todayStr()}"></label><button class="btn" type="button" style="width:100%" onclick="document.getElementById('cal-date').value=document.getElementById('agenda-date-input').value;document.getElementById('modal-root').innerHTML='';renderCalendar()">Ver esse dia</button>`)};
 const agb=$('#agenda-add-btn');if(agb)agb.onclick=()=>addMenu('Adicionar',[['Nova tarefa',"openSheet('task-form')"],['Novo check-in',"openSheet('checkin-form')"],['Ir para uma data',"agendaDateMenu()"]]);
 window.libFilterMenu=()=>{const items=[['Todas as disciplinas',"document.getElementById('lib-filter-disc').value='';renderFiles()"]].concat(data.disciplines.map(d=>[d.name,`document.getElementById('lib-filter-disc').value='${d.id}';renderFiles()`])).concat([['Só materiais originais',"document.getElementById('lib-filter-type').value='original';renderFiles()"],['Só resumos',"document.getElementById('lib-filter-type').value='resumo';renderFiles()"],['Todos os tipos',"document.getElementById('lib-filter-type').value='';renderFiles()"]]);menuModal('Filtrar materiais',items)};
 const bib=$('#bib-add-btn');if(bib)bib.onclick=()=>addMenu('Adicionar',[['Enviar arquivo',"openSheet('file-form')"],['Novo documento',"openSheet('note-form')"],['Filtrar materiais',"libFilterMenu()"]]);
 const esb=$('#estudos-add-btn');if(esb)esb.onclick=()=>addMenu('Adicionar',[['Nova questão',"openSheet('question-form')"],['Montar simulado',"openSheet('quiz-form')"]]);
 const deb=$('#desempenho-add-btn');if(deb)deb.onclick=()=>openSheet('content-form');
 const hob=$('#horas-add-btn');if(hob)hob.onclick=()=>addMenu('Adicionar',[['Registrar atividade',"openSheet('hour-form')"],['Nova meta',"openSheet('goal-form')"],['Adicionar à lista de interesse',"openSheet('wish-form')"],['Configurar horas',"openSheet('hours-config-form')"]]);
 $('#menu-btn').onclick=openDrawer;
 $('#brand-home').onclick=()=>go('inicio');
 $('#profile-chip').onclick=()=>go('config');
 $$('[data-close-drawer]').forEach(b=>b.onclick=closeDrawer);
 const hs=$('#hero-start');if(hs)hs.onclick=()=>{go('academica');setTimeout(()=>openSheet('discipline-form'),150)};
 $('#ia-chat-btn').onclick=()=>go('chat');
 $('#foco-start-btn').onclick=()=>{go('foco');setTimeout(()=>{const b=$('#focus-4010-start');if(b)b.click()},200)};
 $('#dash-period').onchange=e=>{if(e.target.value)setCurrentPeriod(e.target.value)};
 $('#global-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();doSearch(e.target.value.trim())}});
 $('#theme-btn').onclick=toggleTheme;$('#theme-select').onchange=e=>{data.settings.theme=e.target.value;save();applyTheme()};
 $('#quick-add-btn').onclick=()=>{go('cronograma');setTimeout(()=>openSheet('task-form'),150)};
 $$('#cal-tabs button').forEach(b=>b.onclick=()=>{calMode=b.dataset.cal;$$('#cal-tabs button').forEach(x=>x.classList.toggle('active',x===b));renderCalendar()});
 $('#cal-date').onchange=renderCalendar;
 $$('#sched-tabs button').forEach(b=>b.onclick=()=>{schedMode=b.dataset.sched;$$('#sched-tabs button').forEach(x=>x.classList.toggle('active',x===b));renderTasks()});
 $('#period-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.periods.push({id:uid(),year:Number(f.get('year')),semester:f.get('semester'),start:f.get('start'),end:f.get('end'),notes:f.get('notes'),archived:false});save();e.target.reset();renderAll();toast('Período salvo.')};
 $('#discipline-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);if(!f.get('periodId')){toast('Cadastre um período primeiro.','error');return}window.composeDiscForm();const ff=new FormData(e.target);data.disciplines.push({id:uid(),periodId:ff.get('periodId'),name:ff.get('name'),teacher:ff.get('teacher'),workload:Number(ff.get('workload'))||0,minAvg:Number(ff.get('minAvg'))||'',scheduleText:ff.get('scheduleText'),notes:ff.get('notes'),criteria:ff.get('criteria'),color:ff.get('color')||'',absenceLimit:ff.get('absenceLimit')===''||ff.get('absenceLimit')===null?'':Math.max(0,Number(ff.get('absenceLimit'))||0),createdAt:todayStr()});save();e.target.reset();renderAll();toast('Disciplina salva.')};
 $('#task-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.tasks.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),due:f.get('due'),priority:f.get('priority'),status:'pendente',goalQty:Number(f.get('goalQty'))||0,goalUnit:f.get('goalUnit'),notes:f.get('notes')});save();e.target.reset();renderAll();toast('Tarefa adicionada.')};
 $('#checkin-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.checkins.push({id:uid(),type:f.get('type'),date:f.get('date')||todayStr(),done:f.get('done'),pending:f.get('pending'),difficulties:f.get('difficulties'),reorg:f.get('reorg')});save();e.target.reset();renderAll();toast('Check-in salvo — as sugestões já consideram ele.')};
 $('#file-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const file=f.get('file');if(!file||!file.size){toast('Escolha um arquivo.','error');return}const id=uid();const ok=await idbPut(id,file);if(!ok){toast('Não foi possível salvar o arquivo neste navegador.','error');return}data.filesMeta.push({id,disciplineId:f.get('disciplineId'),periodId:data.profile.currentPeriodId,subject:f.get('subject'),kind:f.get('kind'),name:file.name,fileType:file.type||'arquivo',size:file.size,date:todayStr(),favorite:f.get('favorite')==='yes'});save();e.target.reset();renderFiles();toast('Arquivo salvo na biblioteca.')};
 $('#lib-filter-disc').onchange=renderFiles;$('#lib-filter-type').onchange=renderFiles;$('#lib-search').oninput=renderFiles;
 $('#note-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const editId=e.target.dataset.editId;if(editId){const n=data.notes.find(x=>x.id===editId);Object.assign(n,{title:f.get('title'),disciplineId:f.get('disciplineId'),subject:f.get('subject'),periodId:f.get('periodId'),body:f.get('body'),updated:todayStr()});delete e.target.dataset.editId}else{data.notes.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),subject:f.get('subject'),periodId:f.get('periodId'),body:f.get('body'),favorite:false,updated:todayStr()})}save();e.target.reset();renderNotes();toast('Documento salvo.')};
 $('#note-search-btn').onclick=renderNotes;$('#note-search').oninput=renderNotes;
 $('#summarize-btn').onclick=()=>{const body=$('#note-form textarea[name=body]').value.trim();if(body.length<50){toast('Escreva um texto maior no caderno para resumir.','error');return}openModal(`<h3>Resumir com ajudante local</h3><p>Escolha o detalhamento. O resumo é extrativo: usa frases do seu próprio texto, sem inventar.</p><div style="display:flex;gap:8px"><button class="btn" onclick="doSummary('curto')">Curto</button><button class="btn secondary" onclick="doSummary('medio')">Médio</button><button class="btn secondary" onclick="doSummary('detalhado')">Detalhado</button></div>`)}; 
 window.doSummary=level=>{const body=$('#note-form textarea[name=body]').value;const r=localSummary(body,level);const box=$('#summary-result');box.classList.remove('hidden');box.innerHTML=`<strong>Prévia do resumo (${level}) — ${r.kept} de ${r.total} frases:</strong><p>${esc(r.summary)}</p><button class="btn small" onclick="approveSummary()">Aprovar e criar documento com este resumo</button> <button class="btn ghost small" onclick="document.getElementById('summary-result').classList.add('hidden')">Rejeitar</button><p class="muted">Nada é alterado sem a sua aprovação.</p>`;$('#modal-root').innerHTML='';window._pendingSummary=r.summary};
 window.approveSummary=()=>{const title=$('#note-form input[name=title]').value||'Resumo (ajudante local)';data.notes.push({id:uid(),title:title+' — resumo local',disciplineId:$('#note-form select[name=disciplineId]').value,subject:$('#note-form input[name=subject]').value,periodId:data.profile.currentPeriodId,body:window._pendingSummary||'',favorite:false,updated:todayStr()});save();$('#summary-result').classList.add('hidden');renderNotes();toast('Resumo aprovado e salvo como novo documento.')};

// Nova questão (v13): tocar na alternativa correta, sem digitar índice.
function renderCorrectPicker(){const form=$('#question-form');if(!form)return;const box=$('#q-correct-picker');if(!box)return;const opts=String(form.options.value||'').split('\n').map(s=>s.trim()).filter(Boolean);let cur=Number(form.correctIndex.value)||0;if(cur>=opts.length)cur=0;form.correctIndex.value=cur;box.innerHTML=opts.length?'<p class="muted" style="margin:4px 0 8px">Toque na alternativa correta:</p>'+opts.map((o,i)=>`<button type="button" class="q-alt ${i===cur?'correct':''}" onclick="pickCorrect(${i})" aria-pressed="${i===cur}"><span class="q-alt-letter">${'ABCDEFGH'[i]||i+1}</span><span>${esc(o)}</span>${i===cur?'<span class="q-alt-check">Correta</span>':''}</button>`).join(''):'<p class="muted" style="margin:4px 0">Escreva as alternativas acima e toque na correta aqui.</p>'}
window.pickCorrect=i=>{const form=$('#question-form');if(form){form.correctIndex.value=i;renderCorrectPicker()}};
window.renderCorrectPicker=renderCorrectPicker;
 const _qOpts=$('#question-form textarea[name=options]');if(_qOpts)_qOpts.addEventListener('input',renderCorrectPicker);renderCorrectPicker();
 $('#question-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const opts=String(f.get('options')||'').split('\n').map(s=>s.trim()).filter(Boolean);const _ci=Math.min(Math.max(0,Number(f.get('correctIndex'))||0),Math.max(0,opts.length-1));data.questions.push({id:uid(),disciplineId:f.get('disciplineId'),subject:f.get('subject'),statement:f.get('statement'),qtype:f.get('qtype'),difficulty:f.get('difficulty'),options:opts,correctIndex:_ci,concepts:String(f.get('concepts')||'').split(',').map(s=>s.trim()).filter(Boolean),explanation:f.get('explanation'),errorType:f.get('errorType')||'',favorite:false,error:false});save();e.target.reset();renderCorrectPicker();renderQuestions();toast('Questão salva no banco.')};
 $('#quiz-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);let pool=data.questions.filter(q=>(!f.get('disciplineId')||q.disciplineId===f.get('disciplineId'))&&(!f.get('difficulty')||q.difficulty===f.get('difficulty'))&&(!f.get('qtype')||q.qtype===f.get('qtype'))&&(!f.get('subject')||q.subject.toLowerCase().includes(f.get('subject').toLowerCase())));if(!pool.length){toast('Nenhuma questão encontrada com esses filtros. Cadastre questões primeiro.','error');return}pool=pool.sort(()=>Math.random()-0.5).slice(0,Number(f.get('count'))||5);startQuiz(pool,Number(f.get('duration'))||30,`Simulado — ${discName(f.get('disciplineId'))||'geral'}`);toast('Simulado iniciado. Boa prova!')};
 $('#chat-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const text=f.get('message').trim();if(!text)return;const c=ensureChat();c.mode=$('#chat-mode').value;c.disciplineId=$('#chat-disc').value;c.title=c.messages.length?c.title:(text.slice(0,40)||'Nova conversa');c.messages.push({role:'user',text,date:todayStr()});const ans=localAnswer(text,c.mode,c.disciplineId);c.messages.push({role:'ai',text:ans.answer,source:ans.source,date:todayStr()});save();e.target.reset();renderChat()};
 $('#new-chat-btn').onclick=()=>{currentChatId=null;closeSheetEl('sheet-chat-options');renderChat();toast('Nova conversa — ela só é salva quando você enviar a primeira mensagem.')};
 $('#chat-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;const id=uid();await idbPut(id,file);data.filesMeta.push({id,disciplineId:$('#chat-disc').value,periodId:data.profile.currentPeriodId,subject:'Anexo do chat',kind:'original',name:file.name,fileType:file.type,size:file.size,date:todayStr(),favorite:false});save();renderFiles();toast('Arquivo anexado e salvo na Biblioteca.')};
 $('#content-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.contents.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),status:f.get('status'),correct:Number(f.get('correct'))||0,total:Number(f.get('correct'))||0});save();e.target.reset();renderAll();toast('Conteúdo salvo.')};
 $('#hours-config-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.hours.required=Number(f.get('required'))||0;data.hours.categories=String(f.get('categories')||'').split(',').map(s=>s.trim()).filter(Boolean);save();renderHours();toast('Configuração de horas salva.')};
 $('#hour-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.activities.push({id:uid(),name:f.get('name'),institution:f.get('institution'),hours:Number(f.get('hours')),date:f.get('date')||todayStr(),category:f.get('category'),status:f.get('status'),cert:f.get('cert')});save();e.target.reset();renderHours();toast('Atividade registrada.')};
 $('#wish-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.wishlist.push({id:uid(),name:f.get('name'),institution:f.get('institution'),hours:Number(f.get('hours'))||0,link:f.get('link'),status:f.get('status')});save();e.target.reset();renderHours();toast('Adicionado à lista de interesse — não conta como horas.')};
 $('#goal-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.goals.push({id:uid(),title:f.get('title'),desc:f.get('desc'),category:f.get('category'),disciplineId:f.get('disciplineId'),deadline:f.get('deadline'),priority:f.get('priority'),progress:Number(f.get('progress'))||0,period:f.get('period'),done:false});save();e.target.reset();renderGoals();renderDashboard();toast('Meta salva.')};
 $('#profile-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);Object.assign(data.profile,{name:f.get('name'),email:f.get('email'),course:f.get('course'),institution:f.get('institution'),currentPeriodId:f.get('currentPeriodId')});const file=f.get('photo');if(file&&file.size){const r=new FileReader();r.onload=()=>{data.profile.photo=r.result;save();renderSettings()};r.readAsDataURL(file)}save();renderAll();toast('Perfil salvo.')};
 $('#notif-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.settings.notifications={attendance:!!f.get('attendance'),exams:!!f.get('exams'),tasks:!!f.get('tasks'),reviews:!!f.get('reviews'),checkins:!!f.get('checkins'),goals:!!f.get('goals'),time:f.get('time'),quietStart:f.get('quietStart')};save();renderSettings();toast('Preferências de notificação salvas.')};
 $('#notify-perm-btn').onclick=async()=>{if(!('Notification' in window)){toast('Este navegador não suporta notificações.','error');return}const p=await Notification.requestPermission();toast(p==='granted'?'Notificações ativadas. Nos dias de aula, com o app aberto, eu te lembro de responder o cartão de presença. Com o app fechado não há aviso — o cartão fica esperando no Início.':'Permissão de notificação não concedida. Sem problema: o cartão de presença fica esperando no Início.')};
 $('#ai-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.settings.ai={endpoint:f.get('endpoint'),apiKey:f.get('apiKey'),allowMaterials:!!f.get('allowMaterials')};save();toast('Configuração da IA salva localmente. A chave não vai para o repositório.')};
 $('#pin-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const pin=f.get('pin');if(pin&&!/^\d{4}$/.test(pin)){toast('O PIN deve ter 4 dígitos.','error');return}data.settings.pin=pin||'';save();toast(data.settings.pin?'PIN local salvo.':'PIN removido.')};
 $('#export-btn').onclick=exportBackup;
 const stb=$('#save-test-btn');if(stb)stb.onclick=async()=>{const el=$('#save-test-result');let lsOk=false,idbOk=false;try{localStorage.setItem('studia_test','ok');lsOk=localStorage.getItem('studia_test')==='ok';localStorage.removeItem('studia_test')}catch(e){}idbOk=await idbPutData('studia_test','ok').then(async ok=>{if(!ok)return false;const v=await idbGetData('studia_test');return v==='ok'});const msg=lsOk&&idbOk?'Pronto: Salvamento funcionando neste aparelho — seus dados ficam guardados ao fechar e reabrir.':(lsOk?'Atenção: Salvamento simples funciona, mas a cópia de segurança falhou — exporte um backup em Configurações.':'Problema: Este navegador está bloqueando o salvamento. Verifique Ajustes do iPhone → Safari → “Bloquear Todos os Cookies” precisa estar DESLIGADO, e não use aba privada.');if(el)el.textContent=msg;toast(lsOk&&idbOk?'Teste de salvamento: funcionando':'Teste de salvamento: problema encontrado')};
 $('#import-file').onchange=e=>{const file=e.target.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const incoming=JSON.parse(r.result);confirmDlg('Importar este backup e SUBSTITUIR os dados atuais? Faça um export antes, por segurança.',()=>{data=incoming;save();renderAll();toast('Backup importado.')})}catch(err){toast('Arquivo de backup inválido.','error')}};r.readAsText(file)};
 $('#delete-all-btn').onclick=()=>confirmDlg('Excluir TODOS os dados do Studia neste aparelho? Isso não pode ser desfeito. Exporte um backup antes.',()=>{localStorage.removeItem(KEY);data=defaultData();save();renderAll();showSetup();toast('Todos os dados foram excluídos.')});
 const dvt=$('#disc-ver-todas');if(dvt)dvt.onclick=()=>{window._showAllDisc=!window._showAllDisc;dvt.textContent=window._showAllDisc?'Ver do período':'Ver todas';renderDisciplines()};
 // Dias/cor/critérios da disciplina (folha do PDF 2)
 const DAY_NAMES=['segunda','terça','quarta','quinta','sexta','sábado'];const DAY_LETTERS=['S','T','Q','Q','S','S'];
 window.composeDiscForm=()=>{const form=$('#discipline-form');if(!form)return;
  const days=$$('#disc-days .day-chip.on').map(b=>b.dataset.day);
  const time=($('#disc-time')||{}).value||'08:00';const dur=Number(($('#disc-duration')||{}).value)||2;
  const [hh,mm]=time.split(':').map(Number);const endMin=hh*60+mm+dur*60;const end=String(Math.floor(endMin/60)%24).padStart(2,'0')+':'+String(endMin%60).padStart(2,'0');
  if(days.length)form.scheduleText.value=days.map(d=>d+' '+time+'-'+end).join('; ');
  const crit=$$('#discipline-form .criteria-row').map(r=>{const ins=r.querySelectorAll('input');return ins[0].value.trim()?ins[0].value.trim()+' '+ins[1].value.trim():''}).filter(Boolean).join(', ');
  if(crit)form.criteria.value=crit;};
 const dd=$('#disc-days');if(dd){dd.innerHTML=DAY_NAMES.map((d,i)=>`<button type="button" class="day-chip" data-day="${d}" aria-label="${d}">${DAY_LETTERS[i]}</button>`).join('');$$('#disc-days .day-chip').forEach(b=>b.onclick=()=>{b.classList.toggle('on');composeDiscForm()});const tl=document.querySelector('.disc-time-label');if(tl)dd.appendChild(tl)}
 ['disc-time','disc-duration'].forEach(id=>{const el=document.getElementById(id);if(el)el.onchange=window.composeDiscForm});
 const dc=$('#disc-colors');if(dc){dc.innerHTML=DISC_COLORS.map(c=>`<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('');$$('#disc-colors .swatch').forEach(b=>b.onclick=()=>{$$('#disc-colors .swatch').forEach(x=>x.classList.toggle('on',x===b));const sel=$('#disc-color-select');if(sel)sel.value=b.dataset.color})}
 const ca=$('#crit-add');if(ca)ca.onclick=()=>{const row=document.createElement('div');row.className='criteria-row';row.innerHTML='<input placeholder="Critério" aria-label="Critério"><input placeholder="%" aria-label="Peso">';ca.parentNode.insertBefore(row,ca);row.querySelectorAll('input').forEach(i=>i.onchange=window.composeDiscForm)};
 $$('#discipline-form .criteria-row input').forEach(i=>i.onchange=window.composeDiscForm);
 // Assistente: abas Materiais/Geral/Combinado (PDF)
 $$('#chat-mode-tabs button').forEach(b=>b.onclick=()=>{$('#chat-mode').value=b.dataset.chatMode;renderChat()});
 // Foco: abas 40/10 · 25:00 · Cronômetro (PDF)
 $$('#focus-mode-tabs button').forEach(b=>b.onclick=()=>{$$('#focus-mode-tabs button').forEach(x=>x.classList.toggle('active',x===b));
  if(b.dataset.focusMode==='4010'){focusMode='4010';focusPhase='foco';focusLeft=40*60}
  else if(b.dataset.focusMode==='25'){focusMode='livre';focusPhase='foco';$('#focus-minutes').value=25;focusLeft=25*60}
  else{focusMode='cronometro';const sb=$('#stopwatch-btn');if(sb)sb.scrollIntoView({behavior:'smooth',block:'center'});toast('Cronômetro: toque em iniciar/parar abaixo.')}
  setFocusLabel();updateFocusUI()});
 const fdisc=$('#focus-disc');if(fdisc)fdisc.onchange=updateFocusUI;
 // Foco
 $('#focus-minutes').onchange=e=>{focusMode='livre';focusPhase='foco';setFocusLabel();focusLeft=(Number(e.target.value)||25)*60;updateFocusUI()};
 function tickFocus(){focusInt=setInterval(()=>{focusLeft--;updateFocusUI();if(focusLeft>0)return;clearInterval(focusInt);focusInt=null;
   if(focusMode==='4010'&&focusPhase==='foco'){logSession(40,'foco 40/10');focusPhase='pausa';focusLeft=10*60;setFocusLabel();updateFocusUI();toast('Foco concluído! Agora pausa de 10 minutos.');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — pausa de 10 minutos');tickFocus();return}
   if(focusMode==='4010'&&focusPhase==='pausa'){focusPhase='foco';focusLeft=40*60;setFocusLabel();updateFocusUI();toast('Pausa concluída. Pronta pra outro foco de 40?');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — pausa concluída');return}
   const mins=Number($('#focus-minutes').value)||25;logSession(mins,'temporizador');toast('Tempo concluído! Sessão registrada.');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — tempo concluído!')},1000)}
 $('#focus-start').onclick=()=>{if(focusInt)return;if(focusMode!=='4010'){focusPhase='foco'}setFocusLabel();tickFocus()};
 const f4010=$('#focus-4010-start');if(f4010)f4010.onclick=()=>{if(focusInt){clearInterval(focusInt);focusInt=null}focusMode='4010';focusPhase='foco';focusLeft=40*60;setFocusLabel();updateFocusUI();toast('Foco 40/10 iniciado: 40 de foco, depois 10 de pausa.');tickFocus()};
 $('#focus-pause').onclick=()=>{if(focusInt){clearInterval(focusInt);focusInt=null;toast('Pausado. Retome quando quiser, sem cobrança.')}else{if(focusMode==='cronometro'){const sb=$('#stopwatch-btn');if(sb)sb.click()}else tickFocus()}};const fr=$('#focus-ring');if(fr)fr.onclick=()=>{if(!focusInt&&focusMode!=='cronometro')tickFocus()};
 $('#focus-reset').onclick=()=>{clearInterval(focusInt);focusInt=null;focusPhase='foco';focusLeft=focusMode==='4010'?40*60:(Number($('#focus-minutes').value)||25)*60;setFocusLabel();updateFocusUI()};
 $('#stopwatch-btn').onclick=()=>{if(swInt){clearInterval(swInt);swInt=null;logSession(Math.round(swElapsed/60),'cronômetro');toast(`Cronômetro parado: ${fmtClock(swElapsed)} registrado.`);swElapsed=0;$('#stopwatch-display').textContent='00:00'}else{swStart=Date.now()-swElapsed*1000;swInt=setInterval(()=>{swElapsed=Math.floor((Date.now()-swStart)/1000);$('#stopwatch-display').textContent=fmtClock(swElapsed)},1000)}};
}
// Init
document.addEventListener('DOMContentLoaded',async()=>{
 await openIDB();
 try{if(!data.profile.name&&!data.profile.setupDone){const backup=await idbGetData(KEY);if(backup){const restored=JSON.parse(backup);if(restored&&restored.profile&&(restored.profile.name||restored.profile.setupDone)){data=restored;try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){}}}}}catch(e){}
 bind();renderAll();showSetup();checkPin();
 if(window.matchMedia){try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(data.settings.theme==='auto')applyTheme()})}catch(e){}}
 if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}
});
