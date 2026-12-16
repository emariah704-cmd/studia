/* Studia — aplicativo acadêmico pessoal, estático, dados locais.
   Persistência: localStorage (dados estruturados) + IndexedDB (arquivos).
   Sem servidor, sem login real, sem IA externa. O "assistente" é local e avisa isso. */
'use strict';
const KEY='studia_data_v1';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const uid=()=> 'id_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayStr=()=>{const d=new Date();return d.toISOString().slice(0,10)};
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
const VIEWS=[['inicio','Início'],['academica','Vida acadêmica'],['cronograma','Cronograma'],['biblioteca','Biblioteca e caderno digital'],['estudos','Central de estudos'],['chat','Chat com IA'],['desempenho','Desempenho'],['horas','Horas complementares'],['config','Configurações']];
const TITLES={inicio:['Início','Resumo do seu dia e do período atual.'],academica:['Vida acadêmica','Períodos, disciplinas, frequência, notas e calendário.'],cronograma:['Cronograma','Tarefas, planejamento e check-ins.'],biblioteca:['Biblioteca e caderno digital','Materiais, arquivos e seus textos.'],estudos:['Central de estudos','Banco de questões, simulados e revisão.'],chat:['Chat com IA','Assistente local — baseado nos seus materiais.'],desempenho:['Desempenho','Domínio dos conteúdos e evolução.'],horas:['Horas complementares','Atividades, validação e lista de interesse.'],config:['Configurações','Perfil, tema, metas, foco, notificações e backup.']};
let currentView='inicio', calMode='dia', schedMode='dia', openDiscId=null, openDiscTab='overview', currentChatId=null;
let dashDay=todayStr();
const IC={
inicio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
academica:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v5"/></svg>',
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

function go(view){currentView=view;$$('.view').forEach(v=>v.classList.remove('active'));const el=$('#view-'+view);if(el)el.classList.add('active');$('#page-title').textContent=TITLES[view][0];$('#page-sub').textContent=TITLES[view][1];$$('#sidebar-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$$('#bottom-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));const vh=$('#view-header');if(vh)vh.classList.toggle('hidden',view==='inicio');closeDrawer();window.scrollTo({top:0});renderAll()}
function renderNav(){const nav=$('#sidebar-nav');nav.innerHTML=VIEWS.map(([id,l])=>`<button type="button" data-view="${id}" class="${id===currentView?'active':''}">${l}</button>`).join('');
const mainNav=[['inicio','Início'],['academica','Disciplinas'],['cronograma','Cronograma'],['chat','Chat com IA']];
$('#bottom-nav').innerHTML=mainNav.map(([id,l])=>`<button type="button" data-view="${id}" class="${id===currentView?'active':''}">${IC[id]}<span>${l}</span></button>`).join('');
const dl=$('#drawer-list');if(dl)dl.innerHTML=VIEWS.map(([id,l])=>`<button type="button" class="drawer-item ${id===currentView?'active':''}" data-view="${id}">${IC[id]}<span>${l}</span>${id===currentView?'<span class="dot"></span>':''}</button>`).join('');
$$('#sidebar-nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
$$('#bottom-nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
$$('#drawer-list .drawer-item').forEach(b=>b.onclick=()=>go(b.dataset.view));
const dName=$('#drawer-name');if(dName)dName.textContent=(data.profile.name||'').trim()||'Seu espaço';
const dCourse=$('#drawer-course');if(dCourse)dCourse.textContent=(data.profile.course||'').trim()||'Seu espaço acadêmico';
const dAv=$('#drawer-avatar');if(dAv){const nm=(data.profile.name||'').trim();dAv.textContent=nm?nm.charAt(0).toUpperCase():'E'}
const av=$('#avatar-initial');if(av){const nm=(data.profile.name||'').trim();av.textContent=nm?nm.charAt(0).toUpperCase():'E'}}
function resolvedTheme(){return data.settings.theme==='auto'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(data.settings.theme||'light')}
function applyTheme(){const t=resolvedTheme();document.documentElement.dataset.theme=t;$('#theme-btn').textContent=t==='dark'?'Tema claro':'Tema escuro';const s=$('#theme-select');if(s)s.value=data.settings.theme||'light'}
function toggleTheme(){data.settings.theme=resolvedTheme()==='dark'?'light':'dark';save();applyTheme();toast('Tema atualizado.')}
// Cálculos — testados em BUILD_REPORT.md
function parseSchedule(text){const out=[];if(!text)return out;String(text).split(';').forEach(part=>{const m=part.trim().toLowerCase().match(/(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);if(m){const day=WEEKDAYS.indexOf(m[1].replace('terca','terça').replace('sabado','sábado'));if(day>=0)out.push({weekday:day,start:m[2],end:m[3]})}});return out}
function attendanceFor(discId){const recs=data.attendance.filter(a=>a.disciplineId===discId);const valid=recs.filter(a=>a.status!=='cancelada');const present=valid.filter(a=>a.status==='presente').length;const total=valid.length;return{present,total,pct:total?Math.round(present/total*100):null,recs}}
function weightedAvg(discId){const gs=data.grades.filter(g=>g.disciplineId===discId);if(!gs.length)return null;let num=0,den=0;gs.forEach(g=>{const w=Number(g.weight)||1;num+=Number(g.score)*w;den+=w});return den?num/den:null}
function neededGrade(discId,target){const gs=data.grades.filter(g=>g.disciplineId===discId);let num=0,den=0;gs.forEach(g=>{const w=Number(g.weight)||1;num+=Number(g.score)*w;den+=w});const remaining=10-den; // supõe peso total 10 quando configurado assim; se não, usa peso restante informado
  // Fórmula geral: (num + x*wRest) / (den+wRest) = target  =>  x = (target*(den+wRest)-num)/wRest
  const wRest=remaining>0?remaining:1;const x=(target*(den+wRest)-num)/wRest;return{needed:Math.max(0,x),possible:x<=10,current:den?num/den:null,wRest}}
function discName(id){const d=data.disciplines.find(x=>x.id===id);return d?d.name:'Sem disciplina'}
const DISC_COLORS=['#B9A0D8','#E8B4C8','#A8C8B8','#F2C894','#A8C4E8','#D8C8A8','#C8A8D8','#E8A8A8'];
function discColor(d){if(d&&d.color)return d.color;const i=data.disciplines.findIndex(x=>d&&x.id===d.id);return DISC_COLORS[(i<0?0:i)%DISC_COLORS.length]}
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
 const dd=$('#dash-date');if(dd)dd.textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+(p?' · '+periodName(p.id):'');
 const dg=$('#dash-greeting');if(dg)dg.textContent=greetingWord();
 const ps=$('#dash-period');if(ps)ps.innerHTML=data.periods.map(x=>`<option value="${x.id}" ${x.id===data.profile.currentPeriodId?'selected':''}>${esc(periodName(x.id))}</option>`).join('')||'<option value="">Sem período</option>';
 const hero=$('#dash-hero');if(hero)hero.classList.toggle('hidden',!vis('resumo'));
 const iaHero=$('#dash-ia');if(iaHero)iaHero.classList.toggle('hidden',!vis('chat'));
 // --- Stats 2x2 (valores reais) ---
 const pending=data.tasks.filter(t=>t.status!=='concluida');
 const att=data.disciplines.map(d=>attendanceFor(d.id)).filter(a=>a.total>0);
 const avgAtt=att.length?Math.round(att.reduce((s,a)=>s+a.pct,0)/att.length):null;
 const avg=overallAvg();
 const stats=[];
 if(vis('resumo'))stats.push({label:'Disciplinas ativas',chip:'lilac',icon:IC.biblioteca,value:String(data.disciplines.length),sub:data.disciplines.length?'No período atual':'Sua jornada começa aqui'});
 if(vis('freq'))stats.push({label:'Frequência geral',chip:'green',icon:IC.check,value:avgAtt===null?'—':avgAtt+'%',sub:avgAtt===null?'Nenhuma aula registrada':avgAtt>=75?'Você ainda pode faltar com calma':'Média das disciplinas — sem cobrança'});
 if(vis('tarefas'))stats.push({label:'Tarefas pendentes',chip:'amber',icon:IC.clock,value:String(pending.length),sub:pending.length?'Para organizar hoje':'Tudo em dia por enquanto'});
 if(vis('desempenho'))stats.push({label:'Média do período',chip:'lilac',icon:IC.desempenho,value:avg===null?'—':avg.toFixed(1).replace('.',','),sub:avg===null?'Pra sua meta, eu te mostro quanto precisa':'Média ponderada — quanto precisa está na disciplina'});

 // --- Hoje (acolhedor, dados reais) ---
 const hojeEl=$('#dash-hoje');
 if(hojeEl){
  const todayIso2=todayStr();
  const classes=classesOn(todayIso2);
  const tasksToday=data.tasks.filter(t=>t.due===todayIso2);
  const doneTasks=tasksToday.filter(t=>t.status==='concluida').length;
  const presentToday=classes.filter(({disc})=>data.attendance.some(a=>a.disciplineId===disc.id&&a.date===todayIso2&&a.status==='presente')).length;
  const totalHoje=tasksToday.length+classes.length;
  const doneHoje=doneTasks+presentToday;
  const pctHoje=totalHoje?Math.round(doneHoje/totalHoje*100):0;
  const nextGrade=data.grades.filter(g=>g.date&&g.date>=todayIso2).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const nextTask=data.tasks.filter(t=>t.status!=='concluida'&&t.due&&t.due>=todayIso2).sort((a,b)=>a.due.localeCompare(b.due))[0];
  let items='';
  if(classes.length)items+=classes.map(({disc,times})=>{const present=data.attendance.some(a=>a.disciplineId===disc.id&&a.date===todayIso2&&a.status==='presente');return `<div class="hoje-item"><button type="button" class="round-check ${present?'done':''}" aria-label="Aula de ${esc(disc.name)}" onclick="go('academica')">${present?'✓':''}</button><div><strong>Aula de hoje · ${esc(disc.name)}</strong><br><span class="muted">${times.map(t=>t.start+'–'+t.end).join(', ')}${disc.teacher?' · '+esc(disc.teacher):''}</span></div></div>`}).join('');
  else items+=`<div class="hoje-item"><span class="round-check" aria-hidden="true"></span><div><strong>Nenhuma aula por aqui hoje</strong><br><span class="muted">Um respiro para revisar, planejar ou aprender algo novo.</span></div></div>`;
  if(tasksToday.length)items+=tasksToday.map(t=>`<div class="hoje-item"><button type="button" class="round-check ${t.status==='concluida'?'done':''}" aria-label="Concluir tarefa ${esc(t.title)}" onclick="toggleTask('${t.id}')">${t.status==='concluida'?'✓':''}</button><div><strong>${esc(t.title)}</strong><br><span class="muted">${esc(discName(t.disciplineId))} · para hoje</span></div></div>`).join('');
  if(nextGrade)items+=`<div class="hoje-item"><span class="round-check" aria-hidden="true"></span><div><strong>Próxima entrega · ${esc(nextGrade.title)}</strong><br><span class="muted">${esc(nextGrade.type)} · ${esc(discName(nextGrade.disciplineId))} · ${fmtDate(nextGrade.date)} — uma prioridade só, pra não pesar</span></div></div>`;
  else if(nextTask&&nextTask.due!==todayIso2)items+=`<div class="hoje-item"><span class="round-check" aria-hidden="true"></span><div><strong>Próxima entrega · ${esc(nextTask.title)}</strong><br><span class="muted">${esc(discName(nextTask.disciplineId))} · ${fmtDate(nextTask.due)} — uma prioridade só, pra não pesar</span></div></div>`;
  items+=`<div class="hoje-item"><span class="round-check" aria-hidden="true"></span><div class="spacer"><strong>Revisar 10 minutinhos</strong><br><span class="muted">Mínimo viável pra dia ruim também conta</span></div><button class="btn secondary small" type="button" onclick="go('config')">Foco 40/10</button></div>`;
  hojeEl.innerHTML=`<div class="hoje-head"><h3>Hoje</h3><span class="hoje-pct">Hoje · ${pctHoje}% — ${doneHoje} de ${totalHoje}</span></div><div class="progress" style="margin:12px 0 6px"><i style="width:${pctHoje}%"></i></div>${items}`;
 }
 const sg=$('#dash-stats');if(sg)sg.innerHTML=stats.map(s=>`<div class="stat-card"><div class="stat-top"><span class="stat-label">${s.label}</span><span class="icon-chip ${s.chip}">${s.icon}</span></div><div class="stat-value">${s.value}</div><p class="stat-sub">${s.sub}</p></div>`).join('');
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
  mtEl.innerHTML=`<div class="card-head"><h3>${IC.estudos}Metas acadêmicas</h3><button class="btn small" type="button" onclick="go('config')">+ Nova meta</button></div>${body}`;}
 }
}

// ---------- Vida acadêmica ----------
function renderPeriods(){
 $('#periods-list').innerHTML=data.periods.length?data.periods.map(p=>`<div class="card" style="margin:8px 0"><strong>${p.year} — ${esc(p.semester)}</strong> ${p.archived?'<span class="badge">Arquivado</span>':'<span class="badge ok">Ativo</span>'}<br><span class="muted">${fmtDate(p.start)} a ${fmtDate(p.end)} · ${esc(p.notes||'')}</span><br><button class="btn ghost small" onclick="setCurrentPeriod('${p.id}')">Definir como atual</button> <button class="btn ghost small" onclick="toggleArchivePeriod('${p.id}')">${p.archived?'Desarquivar':'Arquivar / encerrar'}</button> <button class="btn danger small" onclick="delItem('periods','${p.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhum período cadastrado. Use o formulário abaixo — comece pelo período atual.</p>';
}
function renderDisciplines(){
 const sel=$('#disc-period');sel.innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('')||'<option value="">— cadastre um período primeiro —</option>';
 $('#disciplines-list').innerHTML=data.disciplines.length?data.disciplines.map(d=>{const a=attendanceFor(d.id),avg=weightedAvg(d.id),color=discColor(d);const status=a.pct===null?'<span class="badge">sem registro</span>':a.pct>=75?'<span class="badge ok">em dia</span>':'<span class="badge warn">revisar</span>';return `<div class="card disc-card" style="margin:10px 0;border-left-color:${color}"><strong style="font-size:17px"><span class="disc-dot" style="background:${color}"></span>${esc(d.name)}</strong> <span class="badge">${esc(periodName(d.periodId))}</span> ${status}<br><span class="muted">${esc(d.teacher||'')} · ${d.workload||'—'}h · ${esc(d.scheduleText||'')}</span><div class="disc-freq-bar"><i style="width:${a.pct===null?0:a.pct}%;background:${color}"></i></div>Frequência: <strong>${a.pct===null?'sem registro':a.pct+'%'}</strong> (${a.present}/${a.total}) · Média: <strong>${avg===null?'—':avg.toFixed(2)}</strong><br><button class="btn small" onclick="openDiscipline('${d.id}')">Abrir página da disciplina</button> <button class="btn danger small" onclick="delItem('disciplines','${d.id}')">Excluir</button></div>`}).join(''):'<div class="empty-state"><div class="empty-icon">'+IC.academica+'</div><h4>Nenhuma disciplina ainda</h4><p>Cadastre a primeira abaixo, cada uma ganha sua cor.</p></div>';
}
function renderCalendar(){
 const dateVal=$('#cal-date').value||todayStr();const items=[];
 data.disciplines.forEach(d=>{parseSchedule(d.scheduleText).forEach(s=>{const dt=new Date(dateVal+'T12:00:00');if(calMode==='dia'&&dt.getDay()!==s.weekday)return;if(calMode==='semana'){/* semana da data */}items.push({date:dateVal,label:`Aula: ${d.name} ${s.start}–${s.end}`,kind:'aula'})})});
 data.grades.filter(g=>!g.date||g.date===dateVal||calMode!=='dia').forEach(g=>items.push({date:g.date||'',label:`${g.type}: ${g.title} — ${discName(g.disciplineId)}`,kind:'avaliação'}));
 data.tasks.filter(t=>!t.due||t.due===dateVal||calMode!=='dia').forEach(t=>items.push({date:t.due||'',label:`Tarefa: ${t.title} (${t.status})`,kind:'tarefa'}));
 data.attendance.filter(a=>a.status==='cancelada'&&(a.date===dateVal||calMode!=='dia')).forEach(a=>items.push({date:a.date,label:`Aula cancelada: ${discName(a.disciplineId)}`,kind:'cancelamento'}));
 $('#calendar-view').innerHTML=items.length?items.map(i=>`<p>• <span class="badge">${esc(i.kind)}</span> ${esc(i.label)} ${i.date?`· ${fmtDate(i.date)}`:''}</p>`).join(''):`<p class="muted">Nada registrado para ${calMode==='dia'?'este dia':'este período'}.</p><p class="muted">Cadastre disciplinas com dias/horários, avaliações e tarefas para vê-las aqui.</p>`;
}
function openDiscipline(id){openDiscId=id;openDiscTab='overview';renderDisciplineDetail();document.getElementById('discipline-detail').scrollIntoView({behavior:'smooth'})}
function renderDisciplineDetail(){
 const box=$('#discipline-detail');if(!openDiscId){box.innerHTML='';return}
 const d=data.disciplines.find(x=>x.id===openDiscId);if(!d){box.innerHTML='';return}
 const a=attendanceFor(d.id),avg=weightedAvg(d.id);const tabs=[['overview','Visão geral'],['freq','Frequência'],['notas','Notas e avaliações'],['materiais','Materiais'],['caderno','Caderno digital'],['simulados','Simulados e questões'],['chat','Chat com IA'],['progresso','Progresso dos conteúdos']];
 let body='';
 if(openDiscTab==='overview')body=`<p><strong>Professor:</strong> ${esc(d.teacher||'—')} · <strong>Carga horária:</strong> ${d.workload||'—'}h · <strong>Período:</strong> ${esc(periodName(d.periodId))}</p><p>${esc(d.notes||'')}</p><p>Critério: ${esc(d.criteria||'Não configurado')}</p><p>Frequência: <strong>${a.pct===null?'sem registro':a.pct+'%'}</strong> · Média ponderada: <strong>${avg===null?'—':avg.toFixed(2)}</strong></p>`;
 if(openDiscTab==='freq')body=`<p><strong>${a.present}/${a.total}</strong> presenças · <strong>${a.pct===null?'—':a.pct+'%'}</strong> — canceladas não contam.</p><form id="att-form"><div class="row"><div><label>Data<input name="date" type="date" value="${todayStr()}" required></label></div><div><label>Sessão<input name="session" placeholder="Ex.: 08:00–10:00"></label></div></div><div class="row"><div><label>Status<select name="status"><option value="presente">Presente</option><option value="ausente">Ausente</option><option value="cancelada">Aula cancelada</option></select></label></div><div><label>Tipo<select name="type"><option value="normal">Normal</option><option value="reposicao">Reposição</option><option value="extra">Aula extra</option></select></label></div></div><button class="btn" type="submit">Registrar frequência</button></form><div>${a.recs.slice().reverse().map(r=>`<p>• ${fmtDate(r.date)} ${esc(r.session||'')} — <span class="badge ${r.status==='presente'?'ok':r.status==='ausente'?'bad':'warn'}">${esc(r.status)}</span> ${esc(r.type)} <button class="btn ghost small" onclick="delItem('attendance','${r.id}')">Excluir</button></p>`).join('')||'<p class="muted">Sem registros.</p>'}</div>`;
 if(openDiscTab==='notas'){const gs=data.grades.filter(g=>g.disciplineId===d.id);body=`<p>Média ponderada atual: <strong>${avg===null?'—':avg.toFixed(2)}</strong> ${d.criteria?`· Critério: ${esc(d.criteria)}`:''}</p><form id="grade-form"><div class="row"><div><label>Tipo<select name="type"><option>Prova</option><option>Trabalho</option><option>Apresentação</option><option>Atividade</option></select></label></div><div><label>Título *<input name="title" required></label></div></div><div class="row"><div><label>Nota (0–10)<input name="score" type="number" min="0" max="10" step="0.1" required></label></div><div><label>Peso<input name="weight" type="number" min="0" step="0.1" value="1"></label></div></div><div class="row"><div><label>Data<input name="date" type="date"></label></div><div><label>Descrição<input name="desc"></label></div></div><button class="btn" type="submit">Salvar avaliação</button></form><div>${gs.map(g=>`<p>• ${esc(g.type)}: ${esc(g.title)} — <strong>${g.score}</strong> (peso ${g.weight}) ${fmtDate(g.date)} <button class="btn ghost small" onclick="delItem('grades','${g.id}')">Excluir</button></p>`).join('')||'<p class="muted">Sem avaliações.</p>'}</div><h4>Simular nota futura</h4><form id="sim-form"><div class="row"><div><label>Média desejada<input name="target" type="number" min="0" max="10" step="0.1" value="7" required></label></div><div><label>Peso restante (se o peso total for 10)<input name="wrest" type="number" min="0" step="0.1" value="3"></label></div></div><button class="btn secondary" type="submit">Calcular quanto preciso tirar</button></form><div id="sim-result"></div>`}
 if(openDiscTab==='materiais'){const fs=data.filesMeta.filter(f=>f.disciplineId===d.id);body=fs.length?fs.map(f=>`<p>• ${esc(f.name)} <span class="badge">${esc(f.kind)}</span> ${esc(f.subject||'')} <button class="btn ghost small" onclick="downloadFile('${f.id}')">Baixar</button></p>`).join(''):'<p class="muted">Nenhum material nesta disciplina. Envie em Biblioteca.</p>'}
 if(openDiscTab==='caderno'){const ns=data.notes.filter(n=>n.disciplineId===d.id);body=ns.length?ns.map(n=>`<div class="card" style="margin:8px 0"><strong>${esc(n.title)}</strong><p>${esc(n.body.slice(0,300))}</p></div>`).join(''):'<p class="muted">Nenhum documento nesta disciplina. Crie em Biblioteca → Caderno digital.</p>'}
 if(openDiscTab==='simulados'){const qs=data.questions.filter(q=>q.disciplineId===d.id);body=`<p>${qs.length} questão(ões) nesta disciplina. Monte um simulado em Central de estudos.</p>`+qs.map(q=>`<p>• ${esc(q.statement.slice(0,120))} <span class="badge">${esc(q.difficulty)}</span></p>`).join('')}
 if(openDiscTab==='chat')body=`<p>Use o Chat com IA escolhendo esta disciplina no seletor. <button class="btn small" onclick="go('chat')">Abrir chat</button></p>`;
 if(openDiscTab==='progresso'){const cs=data.contents.filter(c=>c.disciplineId===d.id);body=cs.length?cs.map(c=>`<p>• ${esc(c.title)} — <span class="badge">${esc(c.status)}</span> (${c.correct||0} acertos)</p>`).join(''):'<p class="muted">Nenhum conteúdo cadastrado. Cadastre em Desempenho.</p>'}
 box.innerHTML=`<div class="card" style="margin-top:14px"><h3>${esc(d.name)}</h3><div class="tabs">${tabs.map(([id,l])=>`<button type="button" data-dtab="${id}" class="${openDiscTab===id?'active':''}">${l}</button>`).join('')}</div>${body}</div>`;
 $$('#discipline-detail [data-dtab]').forEach(b=>b.onclick=()=>{openDiscTab=b.dataset.dtab;renderDisciplineDetail()});
 const af=$('#att-form');if(af)af.onsubmit=e=>{e.preventDefault();const f=new FormData(af);data.attendance.push({id:uid(),disciplineId:d.id,date:f.get('date'),session:f.get('session'),status:f.get('status'),type:f.get('type')});save();renderAll();toast('Frequência registrada.')};
 const gf=$('#grade-form');if(gf)gf.onsubmit=e=>{e.preventDefault();const f=new FormData(gf);const s=Number(f.get('score'));if(s<0||s>10){toast('Nota deve ser de 0 a 10.','error');return}data.grades.push({id:uid(),disciplineId:d.id,type:f.get('type'),title:f.get('title'),score:s,weight:Number(f.get('weight'))||1,date:f.get('date'),desc:f.get('desc')});save();renderAll();toast('Avaliação salva.')};
 const sf=$('#sim-form');if(sf)sf.onsubmit=e=>{e.preventDefault();const f=new FormData(sf);const target=Number(f.get('target'));const gs=data.grades.filter(g=>g.disciplineId===d.id);let num=0,den=0;gs.forEach(g=>{num+=Number(g.score)*(Number(g.weight)||1);den+=Number(g.weight)||1});const wRest=Number(f.get('wrest'))||1;const need=(target*(den+wRest)-num)/wRest;$('#sim-result').innerHTML=`<div class="notice">Média atual: <strong>${den? (num/den).toFixed(2):'—'}</strong>. Para chegar a <strong>${target}</strong>, você precisa de <strong>${need.toFixed(2)}</strong> nas próximas avaliações (peso restante ${wRest}). ${need>10?'Isso não é possível só com as próximas avaliações — revise o plano com o professor ou foque em recuperar pontos.':need<=0?'Você já está acima da meta. 🎉':'É alcançável — bom foco!'}</div>`};
}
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
 $('#tasks-list').innerHTML=list.length?list.map(t=>`<div class="card" style="margin:8px 0"><strong>${esc(t.title)}</strong> <span class="badge ${t.priority==='Alta'?'bad':t.priority==='Média'?'warn':'ok'}">${esc(t.priority)}</span> <span class="badge">${esc(t.status)}</span><br><span class="muted">${esc(discName(t.disciplineId))} · ${t.due?fmtDate(t.due):'sem prazo'} ${t.goalQty?`· Meta: ${t.goalQty} ${t.goalUnit}`:''} ${esc(t.notes||'')}</span><br><button class="btn ghost small" onclick="toggleTask('${t.id}')">${t.status==='concluida'?'Reabrir':'Concluir'}</button> <button class="btn ghost small" onclick="moveTask('${t.id}')">Mover para amanhã</button> <button class="btn danger small" onclick="delItem('tasks','${t.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhuma tarefa. Crie a primeira abaixo.</p>';
 $('#checkins-list').innerHTML=data.checkins.slice().reverse().map(c=>`<div class="card" style="margin:8px 0"><strong>${esc(c.type)} — ${fmtDate(c.date)}</strong><p>Feito: ${esc(c.done)}</p><p>Pendente: ${esc(c.pending||'—')}</p><p>Dificuldades: ${esc(c.difficulties||'—')}</p><p>Reorganizar: ${esc(c.reorg||'—')}</p></div>`).join('')||'<p class="muted">Nenhum check-in ainda.</p>';
}
window.toggleTask=id=>{const t=data.tasks.find(x=>x.id===id);t.status=t.status==='concluida'?'pendente':'concluida';save();renderAll()};
window.moveTask=id=>{const t=data.tasks.find(x=>x.id===id);const d=new Date();d.setDate(d.getDate()+1);t.due=d.toISOString().slice(0,10);t.status='pendente';save();renderAll();toast('Tarefa movida para amanhã.')};
// ---------- Biblioteca / Caderno ----------
function renderFiles(){
 const disc=$('#lib-filter-disc').value||'', type=$('#lib-filter-type').value||'', q=($('#lib-search').value||'').toLowerCase();
 const list=data.filesMeta.filter(f=>(!disc||f.disciplineId===disc)&&(!type||f.kind===type)&&(!q||(f.name+f.subject).toLowerCase().includes(q)));
 $('#files-list').innerHTML=list.length?list.map(f=>`<div class="card file-card kind-${esc(f.kind||'original')}" style="margin:10px 0"><strong>${esc(f.name)}</strong> <span class="badge">${esc(kindLabel(f.kind))}</span> ${f.favorite?'<span class="badge">★ Favorito</span>':''}<br><span class="muted">${esc(discName(f.disciplineId))} · ${esc(f.subject||'')} · ${esc(f.fileType||'')} · ${fmtDate(f.date)} · ${(f.size/1024).toFixed(0)} KB</span><br><button class="btn ghost small" onclick="downloadFile('${f.id}')">Baixar</button> <button class="btn ghost small" onclick="toggleFavFile('${f.id}')">Favoritar</button> <button class="btn danger small" onclick="delFile('${f.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhum arquivo com esses filtros.</p>';
}
window.downloadFile=async id=>{const blob=await idbGet(id);const meta=data.filesMeta.find(f=>f.id===id);if(!blob){toast('Arquivo não encontrado neste aparelho.','error');return}const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=meta.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
window.toggleFavFile=id=>{const f=data.filesMeta.find(x=>x.id===id);f.favorite=!f.favorite;save();renderFiles()};
window.delFile=id=>{confirmDlg('Excluir este arquivo da biblioteca?',()=>{data.filesMeta=data.filesMeta.filter(f=>f.id!==id);idbDel(id);save();renderFiles();toast('Arquivo excluído.')})};
function renderNotes(){
 const q=($('#note-search').value||'').toLowerCase();
 const list=data.notes.filter(n=>!q||(n.title+n.body+n.subject).toLowerCase().includes(q)).slice().reverse();
 $('#notes-list').innerHTML=list.length?list.map(n=>`<div class="card note-card ${n.favorite?'favorite':''}" style="margin:10px 0"><strong>${esc(n.title)}</strong> <span class="badge">Meu resumo</span> ${n.favorite?'<span class="badge">★ Favorita</span>':''}<br><span class="muted">${esc(discName(n.disciplineId))} · ${esc(n.subject||'')} · ${fmtDate(n.updated)}</span><p>${esc(n.body.slice(0,400))}</p><button class="btn ghost small" onclick="editNote('${n.id}')">Editar</button> <button class="btn ghost small" onclick="toggleFavNote('${n.id}')">Favoritar</button> <button class="btn danger small" onclick="delItem('notes','${n.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhum documento ainda. Escreva o primeiro abaixo.</p>';
}
window.editNote=id=>{const n=data.notes.find(x=>x.id===id);const f=$('#note-form');f.title.value=n.title;f.body.value=n.body;f.subject.value=n.subject||'';f.disciplineId.value=n.disciplineId||'';f.dataset.editId=id;window.scrollTo({top:f.offsetTop});toast('Editando documento — salve para confirmar.')};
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
 $('#questions-list').innerHTML=data.questions.length?data.questions.slice().reverse().map(q=>`<div class="card" style="margin:8px 0"><strong>${esc(q.subject)}</strong> <span class="badge">${esc(q.qtype)}</span> <span class="badge">${esc(q.difficulty)}</span> ${q.favorite?'<span class="badge">★</span>':''} ${q.error?'<span class="badge bad">Errou antes</span>':''} ${q.errorType?`<span class="badge">${esc(q.errorType)}</span>`:''}<p>${esc(q.statement)}</p><p class="muted">${esc(discName(q.disciplineId))} · ${esc(q.explanation||'')}</p><button class="btn ghost small" onclick="toggleFavQ('${q.id}')">Favoritar</button> <button class="btn danger small" onclick="delItem('questions','${q.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhuma questão salva. Cadastre questões do professor ou crie as suas.</p>';
 $('#quiz-history').innerHTML='<h4>Histórico de simulados</h4>'+(data.quizzes.length?data.quizzes.slice().reverse().map(q=>`<p>• ${fmtDate(q.date)} — ${esc(q.title)}: <strong>${q.score}/${q.total}</strong> (${Math.round(q.score/q.total*100)}%)</p>`).join(''):'<p class="muted">Nenhum simulado ainda.</p>');
 const errQs=data.questions.filter(q=>q.error);
 const ets=$('#error-type-summary');
 if(ets){const counts=ERROR_TYPES.map(t=>({t,n:errQs.filter(q=>q.errorType===t).length}));const unclassified=errQs.filter(q=>!q.errorType).length;
  ets.innerHTML=errQs.length?`<div class="error-types">${counts.map(c=>`<div class="error-type"><strong>${c.n}</strong><span>${c.t}</span></div>`).join('')}</div>${unclassified?`<p class="muted">${unclassified} erro(s) ainda sem classificação — classifique abaixo, sem pressa.</p>`:''}`:'<p class="muted">Quando errar uma questão, ela aparece aqui agrupada por tipo: conceito, interpretação, chute, tempo ou conta.</p>';}
 $('#wrong-review').innerHTML=errQs.length?errQs.map(q=>`<div class="card" style="margin:10px 0"><p>${esc(q.statement)}</p><p class="muted">Gabarito: ${esc(q.explanation||'Veja a questão no banco.')}</p><label>Tipo de erro<select onchange="setErrorType('${q.id}',this.value)"><option value="" ${!q.errorType?'selected':''}>Não classificar agora</option>${ERROR_TYPES.map(t=>`<option ${q.errorType===t?'selected':''}>${t}</option>`).join('')}</select></label><button class="btn small" onclick="clearErrorQ('${q.id}')">Marcar como revisada</button></div>`).join(''):'<p class="muted">Nenhuma questão errada pendente de revisão. 🎉</p>';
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
function getChat(){if(!currentChatId||!data.chats.find(c=>c.id===currentChatId)){const c={id:uid(),title:'Nova conversa',disciplineId:'',subject:'',periodId:'',mode:'materiais',archived:false,messages:[],created:todayStr()};data.chats.push(c);currentChatId=c.id;save()}return data.chats.find(c=>c.id===currentChatId)}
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
 $('#chat-box').innerHTML=c.messages.length?c.messages.map(m=>`<div class="msg ${m.role}">${esc(m.text)}${m.source?`<span class="source-label">Fonte: ${esc(m.source)}</span>`:''}<br><small>${fmtDate(m.date)}</small></div>`).join(''):'<p class="muted">Olá! Sou o assistente local do Studia. Pergunte sobre seus materiais ou use uma ferramenta rápida acima.</p>';
 $('#chat-box').scrollTop=99999;
 $('#chat-history').innerHTML='<h4>Histórico de conversas</h4>'+data.chats.map(ch=>`<p>• ${esc(ch.title)} (${esc(ch.mode)}) ${ch.archived?'<span class="badge">Arquivada</span>':''} <button class="btn ghost small" onclick="openChat('${ch.id}')">Retomar</button> <button class="btn ghost small" onclick="renameChat('${ch.id}')">Renomear</button> <button class="btn ghost small" onclick="archiveChat('${ch.id}')">Arquivar</button> <button class="btn danger small" onclick="delItem('chats','${ch.id}')">Excluir</button></p>`).join('');
}
window.openChat=id=>{currentChatId=id;renderChat()};
window.renameChat=id=>{const n=prompt('Novo nome da conversa:');if(n){data.chats.find(c=>c.id===id).title=n;save();renderChat()}};
window.archiveChat=id=>{const c=data.chats.find(x=>x.id===id);c.archived=!c.archived;save();renderChat()};

// ---------- Desempenho / Horas / Metas ----------
function renderContents(){
 $('#contents-list').innerHTML=data.contents.length?data.contents.map(c=>`<div class="card" style="margin:8px 0"><strong>${esc(c.title)}</strong> <span class="badge ${c.status==='Dominado'?'ok':c.status==='Precisa de revisão'?'bad':'warn'}">${esc(c.status)}</span><br><span class="muted">${esc(discName(c.disciplineId))} · ${c.correct||0} acerto(s) consistente(s) · ${c.total||0} tentativa(s)</span><br><button class="btn ghost small" onclick="setContentStatus('${c.id}','Dominado')">Dominado</button> <button class="btn ghost small" onclick="setContentStatus('${c.id}','Em desenvolvimento')">Em desenvolvimento</button> <button class="btn ghost small" onclick="setContentStatus('${c.id}','Precisa de revisão')">Precisa de revisão</button> <button class="btn danger small" onclick="delItem('contents','${c.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhum conteúdo cadastrado.</p>';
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
 $('#hours-summary').innerHTML=`<p>Total exigido: <strong>${req}h</strong> · Feito é diferente de validado, e aqui fica clarinho.</p><div class="hours-cards"><div class="hours-card"><div class="hours-num">${done}h</div><div class="hours-label">concluídas</div></div><div class="hours-card validated"><div class="hours-num">${valid}h</div><div class="hours-label">validadas</div></div></div><div class="progress"><i style="width:${req?Math.min(100,valid/req*100):0}%"></i></div><p class="muted">A barra mostra as horas validadas oficialmente, não só as concluídas. A lista de interesse não conta como hora até concluir.</p>`;
 $('#hour-cat').innerHTML=data.hours.categories.map(c=>`<option>${esc(c)}</option>`).join('');
 $('#hours-list').innerHTML=data.activities.length?data.activities.map(a=>`<p>• ${esc(a.name)} — ${a.hours}h · ${esc(a.category)} · ${fmtDate(a.date)} · <span class="badge ${a.status.includes('Validado')?'ok':a.status.includes('Não aceito')?'bad':'warn'}">${esc(a.status)}</span> ${esc(a.cert||'')} <button class="btn danger small" onclick="delItem('activities','${a.id}')">Excluir</button></p>`).join(''):'<p class="muted">Nenhuma atividade registrada.</p>';
 $('#wish-list').innerHTML=data.wishlist.length?data.wishlist.map(w=>`<p>• ${esc(w.name)} — ${esc(w.institution||'')} · ${w.hours||'—'}h · ${esc(w.status)} ${w.link?`<a href="${esc(w.link)}" target="_blank" rel="noopener">link</a>`:''} <button class="btn danger small" onclick="delItem('wishlist','${w.id}')">Excluir</button></p>`).join(''):'<p class="muted">Lista vazia.</p>';
}
function renderGoals(){
 $('#goals-list').innerHTML=data.goals.length?data.goals.slice().reverse().map(g=>`<div class="card" style="margin:8px 0"><strong>${esc(g.title)}</strong> <span class="badge">${esc(g.period)}</span> <span class="badge">${esc(g.priority)}</span> ${g.done?'<span class="badge ok">Concluída</span>':''}<p class="muted">${esc(g.desc||'')} · ${esc(discName(g.disciplineId))} · prazo ${fmtDate(g.deadline)}</p><div class="progress"><i style="width:${g.progress}%"></i></div><p>${g.progress}% concluído</p><button class="btn ghost small" onclick="toggleGoal('${g.id}')">${g.done?'Reabrir':'Concluir'}</button> <button class="btn danger small" onclick="delItem('goals','${g.id}')">Excluir</button></div>`).join(''):'<p class="muted">Nenhuma meta. Crie a primeira abaixo.</p>';
}
window.toggleGoal=id=>{const g=data.goals.find(x=>x.id===id);g.done=!g.done;if(g.done)g.progress=100;save();renderGoals();renderDashboard()};
// ---------- Foco ----------
let focusLeft=25*60, focusInt=null, focusDisc='', swStart=null, swInt=null, swElapsed=0;
let focusMode='livre', focusPhase='foco';
function setFocusLabel(){const el=$('#focus-mode-label');if(el)el.textContent=focusMode==='4010'?(focusPhase==='foco'?'Foco 40/10 · hora de focar':'Foco 40/10 · pausa de 10'):'Momento de foco · 40/10'}
function fmtClock(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function renderFocusHistory(){
 const byDisc={};data.sessions.forEach(s=>{byDisc[s.disciplineId]=(byDisc[s.disciplineId]||0)+Number(s.minutes||0)});
 $('#focus-history').innerHTML='<h4>Histórico de sessões</h4>'+(data.sessions.length?data.sessions.slice().reverse().slice(0,10).map(s=>`<p>• ${fmtDate(s.date)} — ${esc(discName(s.disciplineId))}: ${fmtHours(s.minutes)} (${esc(s.type)})</p>`).join(''):'<p class="muted">Nenhuma sessão registrada.</p>')+Object.entries(byDisc).map(([k,v])=>`<p>Tempo total em ${esc(discName(k))}: <strong>${fmtHours(v)}</strong></p>`).join('');
}
function logSession(minutes,type){if(minutes<1)return;data.sessions.push({id:uid(),disciplineId:$('#focus-disc').value||'',date:todayStr(),minutes,type});save();renderFocusHistory()}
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
 $('#daily-summary').innerHTML=`<strong>Resumo diário:</strong> ${today.length} aula(s) hoje · ${due.length} tarefa(s) para hoje · ${data.grades.filter(g=>g.date===todayStr()).length} avaliação(ões) hoje. Lembretes ativos: ${Object.entries(data.settings.notifications).filter(([k,v])=>v===true).map(([k])=>k).join(', ')||'nenhum'}. Horário: ${data.settings.notifications.time||'08:00'} · Silêncio a partir de ${data.settings.notifications.quietStart||'22:00'}. Notificação push não é possível no GitHub Pages sem servidor — os lembretes aparecem aqui dentro do app.`;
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
 $('#setup-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.profile.name=f.get('name');data.profile.course=f.get('course');data.profile.institution=f.get('institution');const pid=uid();data.periods.push({id:pid,year:Number(f.get('year'))||2026,semester:f.get('semester'),start:todayStr(),end:'',notes:'',archived:false});data.profile.currentPeriodId=pid;data.profile.setupDone=true;save();$('#setup-root').innerHTML='';renderAll();toast('Studia pronto! Bem-vinda 💜')};
}
function checkPin(){
 if(!data.settings.pin||sessionStorage.getItem('studia_unlocked'))return;
 const pin=prompt('Digite seu PIN local do Studia (4 dígitos):');if(pin===data.settings.pin){sessionStorage.setItem('studia_unlocked','1')}else{alert('PIN incorreto. O app vai abrir em modo somente leitura nesta sessão — recarregue para tentar de novo.');}
}
// ---------- Preenchimentos e render geral ----------
function fillSelects(){
 const opts=data.disciplines.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('');
 const withEmpty='<option value="">—</option>'+opts;
 ['#task-disc','#file-disc','#note-disc','#q-disc','#quiz-disc','#content-disc','#goal-disc','#focus-disc','#chat-disc'].forEach(s=>{const el=$(s);if(el)el.innerHTML=s==='#chat-disc'||s==='#focus-disc'?withEmpty:opts});
 $('#lib-filter-disc').innerHTML='<option value="">Todas as disciplinas</option>'+opts;
 $('#note-period').innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('');
 $('#profile-period').innerHTML=data.periods.map(p=>`<option value="${p.id}">${esc(periodName(p.id))}</option>`).join('');
 $('#cal-date').value=$('#cal-date').value||todayStr();
}
function renderAll(){renderNav();applyTheme();fillSelects();renderDashboard();renderPeriods();renderDisciplines();renderCalendar();renderDisciplineDetail();renderTasks();renderFiles();renderNotes();renderQuestions();renderChat();renderContents();renderHours();renderGoals();renderFocusHistory();renderSettings();$('#focus-display').textContent=fmtClock(focusLeft)}
// ---------- Eventos ----------
function bind(){
 $('#menu-btn').onclick=openDrawer;
 $('#brand-home').onclick=()=>go('inicio');
 $('#profile-chip').onclick=()=>go('config');
 $$('[data-close-drawer]').forEach(b=>b.onclick=closeDrawer);
 $('#hero-start').onclick=()=>{go('academica');setTimeout(()=>{const i=$('#discipline-form input[name=name]');if(i)i.focus()},150)};
 $('#ia-chat-btn').onclick=()=>go('chat');
 $('#foco-start-btn').onclick=()=>{go('config');setTimeout(()=>{const d=$('#focus-display');if(d){d.scrollIntoView({behavior:'smooth',block:'center'});const b=$('#focus-start');if(b)b.click()}},300)};
 $('#dash-period').onchange=e=>{if(e.target.value)setCurrentPeriod(e.target.value)};
 $('#global-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();doSearch(e.target.value.trim())}});
 $('#theme-btn').onclick=toggleTheme;$('#theme-select').onchange=e=>{data.settings.theme=e.target.value;save();applyTheme()};
 $('#quick-add-btn').onclick=()=>{go('cronograma');setTimeout(()=>{const i=$('#task-form input[name=title]');if(i)i.focus()},100)};
 $$('#cal-tabs button').forEach(b=>b.onclick=()=>{calMode=b.dataset.cal;$$('#cal-tabs button').forEach(x=>x.classList.toggle('active',x===b));renderCalendar()});
 $('#cal-date').onchange=renderCalendar;
 $$('#sched-tabs button').forEach(b=>b.onclick=()=>{schedMode=b.dataset.sched;$$('#sched-tabs button').forEach(x=>x.classList.toggle('active',x===b));renderTasks()});
 $('#period-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.periods.push({id:uid(),year:Number(f.get('year')),semester:f.get('semester'),start:f.get('start'),end:f.get('end'),notes:f.get('notes'),archived:false});save();e.target.reset();renderAll();toast('Período salvo.')};
 $('#discipline-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);if(!f.get('periodId')){toast('Cadastre um período primeiro.','error');return}data.disciplines.push({id:uid(),periodId:f.get('periodId'),name:f.get('name'),teacher:f.get('teacher'),workload:Number(f.get('workload'))||0,scheduleText:f.get('scheduleText'),notes:f.get('notes'),criteria:f.get('criteria'),color:f.get('color')||''});save();e.target.reset();renderAll();toast('Disciplina salva.')};
 $('#task-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.tasks.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),due:f.get('due'),priority:f.get('priority'),status:'pendente',goalQty:Number(f.get('goalQty'))||0,goalUnit:f.get('goalUnit'),notes:f.get('notes')});save();e.target.reset();renderAll();toast('Tarefa adicionada.')};
 $('#checkin-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.checkins.push({id:uid(),type:f.get('type'),date:f.get('date')||todayStr(),done:f.get('done'),pending:f.get('pending'),difficulties:f.get('difficulties'),reorg:f.get('reorg')});save();e.target.reset();renderAll();toast('Check-in salvo — as sugestões já consideram ele.')};
 $('#file-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const file=f.get('file');if(!file||!file.size){toast('Escolha um arquivo.','error');return}const id=uid();const ok=await idbPut(id,file);if(!ok){toast('Não foi possível salvar o arquivo neste navegador.','error');return}data.filesMeta.push({id,disciplineId:f.get('disciplineId'),periodId:data.profile.currentPeriodId,subject:f.get('subject'),kind:f.get('kind'),name:file.name,fileType:file.type||'arquivo',size:file.size,date:todayStr(),favorite:f.get('favorite')==='yes'});save();e.target.reset();renderFiles();toast('Arquivo salvo na biblioteca.')};
 $('#lib-filter-disc').onchange=renderFiles;$('#lib-filter-type').onchange=renderFiles;$('#lib-search').oninput=renderFiles;
 $('#note-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const editId=e.target.dataset.editId;if(editId){const n=data.notes.find(x=>x.id===editId);Object.assign(n,{title:f.get('title'),disciplineId:f.get('disciplineId'),subject:f.get('subject'),periodId:f.get('periodId'),body:f.get('body'),updated:todayStr()});delete e.target.dataset.editId}else{data.notes.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),subject:f.get('subject'),periodId:f.get('periodId'),body:f.get('body'),favorite:false,updated:todayStr()})}save();e.target.reset();renderNotes();toast('Documento salvo.')};
 $('#note-search-btn').onclick=renderNotes;$('#note-search').oninput=renderNotes;
 $('#summarize-btn').onclick=()=>{const body=$('#note-form textarea[name=body]').value.trim();if(body.length<50){toast('Escreva um texto maior no caderno para resumir.','error');return}openModal(`<h3>Resumir com ajudante local</h3><p>Escolha o detalhamento. O resumo é extrativo: usa frases do seu próprio texto, sem inventar.</p><div style="display:flex;gap:8px"><button class="btn" onclick="doSummary('curto')">Curto</button><button class="btn secondary" onclick="doSummary('medio')">Médio</button><button class="btn secondary" onclick="doSummary('detalhado')">Detalhado</button></div>`)}; 
 window.doSummary=level=>{const body=$('#note-form textarea[name=body]').value;const r=localSummary(body,level);const box=$('#summary-result');box.classList.remove('hidden');box.innerHTML=`<strong>Prévia do resumo (${level}) — ${r.kept} de ${r.total} frases:</strong><p>${esc(r.summary)}</p><button class="btn small" onclick="approveSummary()">Aprovar e criar documento com este resumo</button> <button class="btn ghost small" onclick="document.getElementById('summary-result').classList.add('hidden')">Rejeitar</button><p class="muted">Nada é alterado sem a sua aprovação.</p>`;$('#modal-root').innerHTML='';window._pendingSummary=r.summary};
 window.approveSummary=()=>{const title=$('#note-form input[name=title]').value||'Resumo (ajudante local)';data.notes.push({id:uid(),title:title+' — resumo local',disciplineId:$('#note-form select[name=disciplineId]').value,subject:$('#note-form input[name=subject]').value,periodId:data.profile.currentPeriodId,body:window._pendingSummary||'',favorite:false,updated:todayStr()});save();$('#summary-result').classList.add('hidden');renderNotes();toast('Resumo aprovado e salvo como novo documento.')};
 $('#question-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const opts=String(f.get('options')||'').split('\n').map(s=>s.trim()).filter(Boolean);data.questions.push({id:uid(),disciplineId:f.get('disciplineId'),subject:f.get('subject'),statement:f.get('statement'),qtype:f.get('qtype'),difficulty:f.get('difficulty'),options:opts,correctIndex:Number(f.get('correctIndex'))||0,concepts:String(f.get('concepts')||'').split(',').map(s=>s.trim()).filter(Boolean),explanation:f.get('explanation'),errorType:f.get('errorType')||'',favorite:false,error:false});save();e.target.reset();renderQuestions();toast('Questão salva no banco.')};
 $('#quiz-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);let pool=data.questions.filter(q=>(!f.get('disciplineId')||q.disciplineId===f.get('disciplineId'))&&(!f.get('difficulty')||q.difficulty===f.get('difficulty'))&&(!f.get('qtype')||q.qtype===f.get('qtype'))&&(!f.get('subject')||q.subject.toLowerCase().includes(f.get('subject').toLowerCase())));if(!pool.length){toast('Nenhuma questão encontrada com esses filtros. Cadastre questões primeiro.','error');return}pool=pool.sort(()=>Math.random()-0.5).slice(0,Number(f.get('count'))||5);startQuiz(pool,Number(f.get('duration'))||30,`Simulado — ${discName(f.get('disciplineId'))||'geral'}`);toast('Simulado iniciado. Boa prova!')};
 $('#chat-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const text=f.get('message').trim();if(!text)return;const c=getChat();c.mode=$('#chat-mode').value;c.disciplineId=$('#chat-disc').value;c.title=c.messages.length?c.title:(text.slice(0,40)||'Nova conversa');c.messages.push({role:'user',text,date:todayStr()});const ans=localAnswer(text,c.mode,c.disciplineId);c.messages.push({role:'ai',text:ans.answer,source:ans.source,date:todayStr()});save();e.target.reset();renderChat()};
 $('#new-chat-btn').onclick=()=>{currentChatId=null;renderChat();toast('Nova conversa criada.')};
 $('#chat-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;const id=uid();await idbPut(id,file);data.filesMeta.push({id,disciplineId:$('#chat-disc').value,periodId:data.profile.currentPeriodId,subject:'Anexo do chat',kind:'original',name:file.name,fileType:file.type,size:file.size,date:todayStr(),favorite:false});save();renderFiles();toast('Arquivo anexado e salvo na Biblioteca.')};
 $('#content-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.contents.push({id:uid(),title:f.get('title'),disciplineId:f.get('disciplineId'),status:f.get('status'),correct:Number(f.get('correct'))||0,total:Number(f.get('correct'))||0});save();e.target.reset();renderAll();toast('Conteúdo salvo.')};
 $('#hours-config-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.hours.required=Number(f.get('required'))||0;data.hours.categories=String(f.get('categories')||'').split(',').map(s=>s.trim()).filter(Boolean);save();renderHours();toast('Configuração de horas salva.')};
 $('#hour-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.activities.push({id:uid(),name:f.get('name'),institution:f.get('institution'),hours:Number(f.get('hours')),date:f.get('date')||todayStr(),category:f.get('category'),status:f.get('status'),cert:f.get('cert')});save();e.target.reset();renderHours();toast('Atividade registrada.')};
 $('#wish-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.wishlist.push({id:uid(),name:f.get('name'),institution:f.get('institution'),hours:Number(f.get('hours'))||0,link:f.get('link'),status:f.get('status')});save();e.target.reset();renderHours();toast('Adicionado à lista de interesse — não conta como horas.')};
 $('#goal-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.goals.push({id:uid(),title:f.get('title'),desc:f.get('desc'),category:f.get('category'),disciplineId:f.get('disciplineId'),deadline:f.get('deadline'),priority:f.get('priority'),progress:Number(f.get('progress'))||0,period:f.get('period'),done:false});save();e.target.reset();renderGoals();renderDashboard();toast('Meta salva.')};
 $('#profile-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);Object.assign(data.profile,{name:f.get('name'),email:f.get('email'),course:f.get('course'),institution:f.get('institution'),currentPeriodId:f.get('currentPeriodId')});const file=f.get('photo');if(file&&file.size){const r=new FileReader();r.onload=()=>{data.profile.photo=r.result;save();renderSettings()};r.readAsDataURL(file)}save();renderAll();toast('Perfil salvo.')};
 $('#notif-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.settings.notifications={attendance:!!f.get('attendance'),exams:!!f.get('exams'),tasks:!!f.get('tasks'),reviews:!!f.get('reviews'),checkins:!!f.get('checkins'),goals:!!f.get('goals'),time:f.get('time'),quietStart:f.get('quietStart')};save();renderSettings();toast('Preferências de notificação salvas.')};
 $('#notify-perm-btn').onclick=async()=>{if(!('Notification' in window)){toast('Este navegador não suporta notificações.','error');return}const p=await Notification.requestPermission();toast(p==='granted'?'Notificações do navegador ativadas. Lembretes push sem servidor não são possíveis — veja o resumo diário no app.':'Permissão de notificação não concedida.')};
 $('#ai-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);data.settings.ai={endpoint:f.get('endpoint'),apiKey:f.get('apiKey'),allowMaterials:!!f.get('allowMaterials')};save();toast('Configuração da IA salva localmente. A chave não vai para o repositório.')};
 $('#pin-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const pin=f.get('pin');if(pin&&!/^\d{4}$/.test(pin)){toast('O PIN deve ter 4 dígitos.','error');return}data.settings.pin=pin||'';save();toast(data.settings.pin?'PIN local salvo.':'PIN removido.')};
 $('#export-btn').onclick=exportBackup;
 const stb=$('#save-test-btn');if(stb)stb.onclick=async()=>{const el=$('#save-test-result');let lsOk=false,idbOk=false;try{localStorage.setItem('studia_test','ok');lsOk=localStorage.getItem('studia_test')==='ok';localStorage.removeItem('studia_test')}catch(e){}idbOk=await idbPutData('studia_test','ok').then(async ok=>{if(!ok)return false;const v=await idbGetData('studia_test');return v==='ok'});const msg=lsOk&&idbOk?'✅ Salvamento funcionando neste aparelho — seus dados ficam guardados ao fechar e reabrir.':(lsOk?'⚠️ Salvamento simples funciona, mas a cópia de segurança falhou — exporte um backup em Configurações.':'❌ Este navegador está bloqueando o salvamento. Verifique Ajustes do iPhone → Safari → “Bloquear Todos os Cookies” precisa estar DESLIGADO, e não use aba privada.');if(el)el.textContent=msg;toast(lsOk&&idbOk?'Teste de salvamento: funcionando ✅':'Teste de salvamento: problema encontrado')};
 $('#import-file').onchange=e=>{const file=e.target.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const incoming=JSON.parse(r.result);confirmDlg('Importar este backup e SUBSTITUIR os dados atuais? Faça um export antes, por segurança.',()=>{data=incoming;save();renderAll();toast('Backup importado.')})}catch(err){toast('Arquivo de backup inválido.','error')}};r.readAsText(file)};
 $('#delete-all-btn').onclick=()=>confirmDlg('Excluir TODOS os dados do Studia neste aparelho? Isso não pode ser desfeito. Exporte um backup antes.',()=>{localStorage.removeItem(KEY);data=defaultData();save();renderAll();showSetup();toast('Todos os dados foram excluídos.')});
 // Foco
 $('#focus-minutes').onchange=e=>{focusMode='livre';focusPhase='foco';setFocusLabel();focusLeft=(Number(e.target.value)||25)*60;$('#focus-display').textContent=fmtClock(focusLeft)};
 function tickFocus(){focusInt=setInterval(()=>{focusLeft--;$('#focus-display').textContent=fmtClock(Math.max(0,focusLeft));if(focusLeft>0)return;clearInterval(focusInt);focusInt=null;
   if(focusMode==='4010'&&focusPhase==='foco'){logSession(40,'foco 40/10');focusPhase='pausa';focusLeft=10*60;setFocusLabel();$('#focus-display').textContent=fmtClock(focusLeft);toast('Foco concluído! Agora pausa de 10 minutos.');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — pausa de 10 minutos');tickFocus();return}
   if(focusMode==='4010'&&focusPhase==='pausa'){focusPhase='foco';focusLeft=40*60;setFocusLabel();$('#focus-display').textContent=fmtClock(focusLeft);toast('Pausa concluída. Pronta pra outro foco de 40?');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — pausa concluída');return}
   const mins=Number($('#focus-minutes').value)||25;logSession(mins,'temporizador');toast('Tempo concluído! Sessão registrada.');if('Notification' in window&&Notification.permission==='granted')new Notification('Studia — tempo concluído!')},1000)}
 $('#focus-start').onclick=()=>{if(focusInt)return;if(focusMode!=='4010'){focusPhase='foco'}setFocusLabel();tickFocus()};
 const f4010=$('#focus-4010-start');if(f4010)f4010.onclick=()=>{if(focusInt){clearInterval(focusInt);focusInt=null}focusMode='4010';focusPhase='foco';focusLeft=40*60;setFocusLabel();$('#focus-display').textContent=fmtClock(focusLeft);toast('Foco 40/10 iniciado: 40 de foco, depois 10 de pausa.');tickFocus()};
 $('#focus-pause').onclick=()=>{clearInterval(focusInt);focusInt=null;toast('Pausado. Retome quando quiser, sem cobrança.')};
 $('#focus-reset').onclick=()=>{clearInterval(focusInt);focusInt=null;focusPhase='foco';focusLeft=focusMode==='4010'?40*60:(Number($('#focus-minutes').value)||25)*60;setFocusLabel();$('#focus-display').textContent=fmtClock(focusLeft)};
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
