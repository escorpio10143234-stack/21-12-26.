/* ========== ESTADO ========== */
const KEY = 'studyhub:v1';
const ORDER_KEY = 'study_tareas_section_order';
const DEFAULT_ORDER = ['schedulePanel','calendarPanel','kanbanPanel','summaryPanel'];
const SECTION_LABELS = {
  schedulePanel: 'Horario semanal',
  calendarPanel: 'Calendario académico',
  kanbanPanel: 'Tablero de tareas',
  summaryPanel: 'Resumen'
};
const BASE_SUBJECTS = ['Matemáticas','Literatura','C. Sociales','Biología','Física','Química',
  'E. Física','Inglés','Filosofía','Música','A. Plásticas','Valores'];
const DEFAULT = {
  tasks: [],
  settings: {
    theme:'dark',
    accent:'#7c5cff',
    accent2:'#22d3ee',
    accentPalette:'violet',
    compact:false,
    reduceMotion:false,
    soonDays:2,
    notifLead:'sameDay',
    onlyExamsDeliveries:false,
    notificationsEnabled:false,
    avisosMovedToSettings:false,
    weekStart:0,
    scheduleTabs:true,
    scheduleRecess:true,
    autoPair:true,
    weekToggleDefault:false,
    greetingHeader:false,
    dateFormat:'short'
  },
  profile: { name:'', course:'', goal:'' },
  customSubjects: [],
  subjectMeta: {},
  schedule: null,
  notifCooldown: {}
};
let state = load();
let sectionOrder = loadOrder();
let activeScheduleDay = null;

function load(){
  try{
    const raw = JSON.parse(localStorage.getItem(KEY)||'{}');
    const merged = {...DEFAULT, ...raw};
    merged.settings = {...DEFAULT.settings, ...(raw.settings||{})};
    merged.profile = {...DEFAULT.profile, ...(raw.profile||{})};
    merged.customSubjects = Array.isArray(raw.customSubjects) ? raw.customSubjects : [];
    merged.subjectMeta = (raw.subjectMeta && typeof raw.subjectMeta === 'object') ? raw.subjectMeta : {};
    merged.tasks = (merged.tasks||[]).map(migrateTask);
    if(merged.schedule === undefined) merged.schedule = null;
    if(merged.notifCooldown === undefined) merged.notifCooldown = {};
    delete merged.sessions;
    return merged;
  }catch{ return structuredClone(DEFAULT); }
}
function loadOrder(){
  try{
    const raw = JSON.parse(localStorage.getItem(ORDER_KEY)||'null');
    if(Array.isArray(raw) && raw.length === DEFAULT_ORDER.length &&
       DEFAULT_ORDER.every(id => raw.includes(id))) return raw;
  }catch{}
  return [...DEFAULT_ORDER];
}
function saveOrder(){ localStorage.setItem(ORDER_KEY, JSON.stringify(sectionOrder)); }
function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
function uid(){ return Math.random().toString(36).slice(2,9); }

function migrateTask(t){
  const out = {...t};
  if(out.subject === undefined) out.subject = out.category || '';
  if(out.description === undefined) out.description = '';
  if(out.dueDate === undefined) out.dueDate = null;
  if(out.status === undefined) out.status = 'todo';
  if(out.priority === undefined) out.priority = 'mid';
  if(out.type === undefined) out.type = 'tarea';
  if(out.createdAt === undefined) out.createdAt = Date.now();
  if(out.completedAt === undefined) out.completedAt = null;
  return out;
}

/* ========== CONSTANTES ========== */
const DAYS = ['Lunes','Martes','Miércoles','Jueves','Viernes'];
const DAYS_SHORT = ['Lun','Mar','Mié','Jue','Vie'];
const DAYS_DATE_SHORT = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const MONTHS_SHORT = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const PERIODS = [1,2,3,4,5,6,7];
const RECESS_AFTER = [2,4];
const STATUSES = ['todo','doing','done'];
const TYPE_LABELS = { tarea:'Tarea', examen:'Examen', entrega:'Entrega', exposicion:'Exposición' };
const PAIR_MAP = { 1:2, 3:4, 5:6 };
const ACCENT_PALETTES = [
  { id:'violet', name:'Violeta-celeste', accent:'#7c5cff', accent2:'#22d3ee', swatch:['#7c5cff','#22d3ee'] },
  { id:'electric', name:'Azul eléctrico', accent:'#2563eb', accent2:'#38bdf8', swatch:['#2563eb','#38bdf8'] },
  { id:'gold', name:'Dorado/neón', accent:'#f59e0b', accent2:'#22c55e', swatch:['#f59e0b','#22c55e'] }
];

/* ========== TOASTS ========== */
const toastContainer = document.getElementById('toastContainer');
function showToast(msg, icon='✅'){
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span class="icon">${icon}</span><span>${escapeHtml(msg)}</span>`;
  toastContainer.appendChild(t);
  setTimeout(()=>{ t.classList.add('out'); setTimeout(()=>t.remove(), 300); }, 3000);
}

/* ========== HELPERS ========== */
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function validateDate(dayStr, monthStr){
  const day = parseInt(dayStr,10);
  const month = parseInt(monthStr,10);
  if(isNaN(day) || day<1 || day>31) return {ok:false, msg:'Día inválido (1-31)'};
  if(isNaN(month) || month<1 || month>12) return {ok:false, msg:'Mes inválido (1-12)'};
  return {ok:true, day, month};
}
function dateToLocalStr(d){
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,'0');
  const day = String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function todayLocalStr(){ return dateToLocalStr(new Date()); }
function taskDueDateObj(task){
  if(!task.dueDate || !task.dueDate.day || !task.dueDate.month) return null;
  const y = 2000 + (task.dueDate.year || 27);
  return new Date(y, task.dueDate.month-1, task.dueDate.day);
}
function daysDiffFromToday(dateObj){
  const today = new Date(); today.setHours(0,0,0,0);
  const d = new Date(dateObj); d.setHours(0,0,0,0);
  return Math.round((d - today) / (24*60*60*1000));
}
function getSubjectOptions(includeHidden=false){
  const base = BASE_SUBJECTS.filter(s=>{
    const meta = state.subjectMeta[s];
    return includeHidden || !(meta && meta.hidden);
  });
  const custom = (state.customSubjects||[]).filter(s=>s && !BASE_SUBJECTS.includes(s)).filter(s=>{
    const meta = state.subjectMeta[s];
    return includeHidden || !(meta && meta.hidden);
  });
  return [...base, ...custom];
}
function getSubjectColor(name){
  const meta = state.subjectMeta[name];
  return (meta && meta.color) || '#7c5cff';
}

/* ========== ORDEN DE SECCIONES ========== */
function applySectionOrder(){
  sectionOrder.forEach((id, idx)=>{
    const el = document.getElementById(id);
    if(el) el.style.order = String(idx + 1);
  });
}

/* ========== PRÓXIMA FECHA SEGÚN HORARIO ========== */
function todayLocalIdx(){
  const jsDay = new Date().getDay();
  if(jsDay === 0 || jsDay === 6) return -1;
  return jsDay - 1;
}
function searchOrder(){
  const today = todayLocalIdx();
  if(today === -1) return [0,1,2,3,4];
  const out = [];
  for(let i=1;i<=5;i++) out.push((today + i) % 5);
  return out;
}
function nextClassForSubject(subject){
  if(!state.schedule || !subject) return { found:false, dayName:'', dayIdx:-1, period:99, rank:99 };
  const s = state.schedule;
  const order = searchOrder();
  for(let rank=0; rank<order.length; rank++){
    const dayIdx = order[rank];
    const dayName = DAYS[dayIdx];
    const dayMap = s[dayName];
    if(!dayMap) continue;
    let bestP = Infinity;
    for(const p of PERIODS){
      if(dayMap[p] === subject && p < bestP) bestP = p;
    }
    if(bestP !== Infinity) return { found:true, dayName, dayIdx, period:bestP, rank };
  }
  return { found:false, dayName:'', dayIdx:-1, period:99, rank:99 };
}
function nextDateForSubject(subject){
  const info = nextClassForSubject(subject);
  if(!info.found) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const jsDay = today.getDay();
  let targetJsDay = info.dayIdx + 1;
  let diff = (targetJsDay - jsDay + 7) % 7;
  if(diff === 0) diff = 0;
  const result = new Date(today);
  result.setDate(result.getDate() + diff);
  return dateToLocalStr(result);
}
function formatDateByPref(dateStr){
  if(!dateStr) return '';
  const parts = dateStr.split('-').map(n=>parseInt(n,10));
  const d = new Date(parts[0], parts[1]-1, parts[2]);
  const pref = state.settings.dateFormat || 'short';
  if(pref === 'iso') return dateStr;
  if(pref === 'long'){
    const MONTHS_LONG = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    const DOW_LONG = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    return `${DOW_LONG[d.getDay()]} ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
  }
  const wd = DAYS_DATE_SHORT[d.getDay()];
  const mon = MONTHS_SHORT[d.getMonth()];
  return `${wd} ${d.getDate()} de ${mon}`;
}
function dueDateFromStr(dateStr){
  if(!dateStr) return null;
  const parts = dateStr.split('-').map(n=>parseInt(n,10));
  if(parts.length !== 3) return null;
  return { day:parts[2], month:parts[1], year:parts[0] - 2000 };
}

/* ========== RECORDATORIOS ========== */
function classifyReminders(){
  const soonDays = state.settings.soonDays || 2;
  const late = [], soon = [], exams = [];
  state.tasks.forEach(t=>{
    const type = t.type || 'tarea';
    const due = taskDueDateObj(t);
    const isDone = t.status === 'done';
    if(type === 'examen' && !isDone) exams.push(t);
    if(!due) return;
    const diff = daysDiffFromToday(due);
    if(!isDone && diff < 0){ late.push(t); }
    else if(!isDone && diff >= 0 && diff <= soonDays){ soon.push(t); }
  });
  return { late, soon, exams };
}
const reminderBanner = document.getElementById('reminderBanner');
const chipLate = document.getElementById('chipLate');
const chipSoon = document.getElementById('chipSoon');
const chipExam = document.getElementById('chipExam');
const reminderList = document.getElementById('reminderList');
const toggleReminderList = document.getElementById('toggleReminderList');
function renderReminders(){
  const { late, soon, exams } = classifyReminders();
  const total = late.length + soon.length + exams.length;
  if(total === 0){ reminderBanner.style.display = 'none'; }
  else {
    reminderBanner.style.display = '';
    chipLate.style.display = late.length ? '' : 'none';
    chipSoon.style.display = soon.length ? '' : 'none';
    chipExam.style.display = exams.length ? '' : 'none';
    chipLate.textContent = `⚠ ${late.length} atrasada${late.length===1?'':'s'}`;
    chipSoon.textContent = `⏰ ${soon.length} próxima${soon.length===1?'':'s'} a vencer`;
    chipExam.textContent = `📝 ${exams.length} examen${exams.length===1?'':'es'}`;
    chipLate.onclick = ()=>openReminderList('late', late);
    chipSoon.onclick = ()=>openReminderList('soon', soon);
    chipExam.onclick = ()=>openReminderList('exam', exams);
    renderReminderList([...late, ...soon, ...exams]);
  }
}
function openReminderList(kind, items){
  renderReminderList(items);
  reminderList.classList.add('open');
  toggleReminderList.textContent = 'Ocultar lista';
}
function renderReminderList(items){
  if(!items.length){ reminderList.innerHTML = '<div class="reminder-item">Sin recordatorios</div>'; return; }
  reminderList.innerHTML = items.map(t=>{
    const type = t.type || 'tarea';
    const due = taskDueDateObj(t);
    const diff = due ? daysDiffFromToday(due) : null;
    let tagClass = 'soon', tagText = '';
    if(type === 'examen'){ tagClass='exam'; tagText='Examen'; }
    if(diff !== null && diff < 0){ tagClass='late'; tagText='Atrasada'; }
    else if(diff !== null && diff >= 0 && diff <= (state.settings.soonDays||2)){ tagClass='soon'; tagText='Próxima'; }
    const meta = due ? `${String(t.dueDate.day).padStart(2,'0')}/${String(t.dueDate.month).padStart(2,'0')}` : '';
    return `<div class="reminder-item" data-reminder-id="${t.id}">
      <span class="ri-tag ${tagClass}">${tagText || TYPE_LABELS[type]}</span>
      <span class="ri-title">${escapeHtml(t.title)}</span>
      <span class="ri-meta">${escapeHtml(t.subject||'')} ${meta?('· '+meta):''}</span>
    </div>`;
  }).join('');
  reminderList.querySelectorAll('[data-reminder-id]').forEach(el=>{
    el.addEventListener('click', ()=>{
      const id = el.dataset.reminderId;
      reminderList.classList.remove('open');
      toggleReminderList.textContent = 'Ver lista';
      focusTaskCard(id);
    });
  });
}
toggleReminderList.addEventListener('click', ()=>{
  if(reminderList.classList.contains('open')){
    reminderList.classList.remove('open');
    toggleReminderList.textContent = 'Ver lista';
  } else {
    const { late, soon, exams } = classifyReminders();
    renderReminderList([...late, ...soon, ...exams]);
    reminderList.classList.add('open');
    toggleReminderList.textContent = 'Ocultar lista';
  }
});
function focusTaskCard(id){
  const card = document.querySelector(`.card[data-id="${id}"]`);
  if(!card){ showToast('La tarea no está visible en el tablero', 'ℹ️'); return; }
  card.scrollIntoView({behavior:'smooth', block:'center'});
  card.classList.add('flash');
  setTimeout(()=>card.classList.remove('flash'), 1000);
}

/* ========== NOTIFICACIONES ========== */
const notifToggle = document.getElementById('notifToggle');
function notifSupported(){ return ('Notification' in window); }
function notifPermission(){ return notifSupported() ? Notification.permission : 'unsupported'; }
function updateNotifUI(){
  const perm = notifPermission();
  const enabled = !!state.settings.notificationsEnabled && perm === 'granted';
  if(notifToggle){
    if(state.settings.avisosMovedToSettings){ notifToggle.style.display = 'none'; }
    else { notifToggle.style.display = ''; notifToggle.textContent = enabled ? '🔔 Avisos ON' : '🔔 Avisos'; }
  }
  const subToggle = document.getElementById('subNotifToggle');
  if(subToggle){
    subToggle.classList.toggle('on', enabled);
    subToggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
  }
  const subState = document.getElementById('subNotifState');
  if(subState){
    if(perm === 'granted'){ subState.className = 'sp-state granted'; subState.textContent = 'Concedido'; }
    else { subState.className = 'sp-state denied'; subState.textContent = 'Denegado'; }
  }
}
function requestAndEnableNotifications(){
  if(!notifSupported()){ showToast('Tu navegador no soporta notificaciones', '⚠️'); return Promise.resolve(false); }
  if(Notification.permission === 'granted'){
    state.settings.notificationsEnabled = true;
    state.settings.avisosMovedToSettings = true;
    save(); updateNotifUI(); showToast('Avisos activados', '🔔');
    sendDailyNotifications();
    return Promise.resolve(true);
  }
  if(Notification.permission === 'denied'){ updateNotifUI(); return Promise.resolve(false); }
  return Notification.requestPermission().then(p=>{
    if(p === 'granted'){
      state.settings.notificationsEnabled = true;
      state.settings.avisosMovedToSettings = true;
      save(); updateNotifUI(); showToast('Avisos activados', '🔔');
      sendDailyNotifications();
      return true;
    }
    updateNotifUI(); return false;
  });
}
function disableNotifications(){
  state.settings.notificationsEnabled = false;
  save(); updateNotifUI(); showToast('Avisos desactivados', '🔕');
}
if(notifToggle){
  notifToggle.addEventListener('click', ()=>{
    const enabled = !!state.settings.notificationsEnabled && notifPermission() === 'granted';
    if(enabled) disableNotifications(); else requestAndEnableNotifications();
  });
}
function sendDailyNotifications(){
  if(!notifSupported() || Notification.permission !== 'granted') return;
  if(!state.settings.notificationsEnabled) return;
  const today = todayLocalStr();
  const { late, soon, exams } = classifyReminders();
  const all = [...late, ...soon, ...exams];
  let sent = 0;
  all.forEach(t=>{
    if(state.notifCooldown[t.id] === today) return;
    if(state.settings.onlyExamsDeliveries && !['examen','entrega'].includes(t.type || 'tarea')) return;
    const due = taskDueDateObj(t);
    const diff = due ? daysDiffFromToday(due) : null;
    let body = '';
    if(t.type === 'examen') body = 'Examen pendiente';
    else if(t.type === 'entrega') body = 'Entrega pendiente';
    else if(diff !== null && diff < 0) body = 'Atrasada';
    else if(diff !== null && diff === 0) body = 'Vence hoy';
    else if(diff !== null && diff === 1) body = 'Vence mañana';
    else if(diff !== null && diff <= (state.settings.soonDays||2)) body = `Vence en ${diff} días`;
    if(!body) return;
    try{
      new Notification(`📚 ${t.title}`, { body: `${t.subject || ''} · ${body}`, tag: `studyhub-${t.id}` });
      state.notifCooldown[t.id] = today; sent++;
    }catch{}
  });
  if(sent > 0){ save(); }
}

/* ========== SORT / LABELS ========== */
function dueTimestamp(task){
  const d = taskDueDateObj(task);
  return d ? d.getTime() : Infinity;
}
function sortTasks(tasks){
  return [...tasks].sort((a,b)=>{
    const na = nextClassForSubject(a.subject);
    const nb = nextClassForSubject(b.subject);
    if(na.rank !== nb.rank) return na.rank - nb.rank;
    if(na.period !== nb.period) return na.period - nb.period;
    const fa = dueTimestamp(a), fb = dueTimestamp(b);
    if(fa !== fb) return fa - fb;
    return (a.createdAt||0) - (b.createdAt||0);
  });
}
function nextClassLabel(subject){
  const n = nextClassForSubject(subject);
  if(!n.found) return { text:'Sin horario', cls:'urgency-nohorario' };
  return {
    text:`Próx: ${n.dayName} · ${n.period}° periodo`,
    cls: n.rank===0 ? 'urgency-hoy' : (n.rank===1 ? 'urgency-manana' : 'urgency-proximo')
  };
}

/* ========== HORARIO SEMANAL ========== */
const schedulePanel = document.getElementById('schedulePanel');
const scheduleTabs = document.getElementById('scheduleTabs');
const scheduleActiveDay = document.getElementById('scheduleActiveDay');
const scheduleModal = document.getElementById('scheduleModal');
const scheduleEditorWrap = document.getElementById('scheduleEditorWrap');
const scheduleSaveBtn = document.getElementById('scheduleSaveBtn');
const scheduleCancelBtn = document.getElementById('scheduleCancelBtn');
const scheduleModalTitle = document.getElementById('scheduleModalTitle');
const scheduleModalSubtitle = document.getElementById('scheduleModalSubtitle');
let editorMode = 'onboarding';
let editorDraft = null;

function emptySchedule(){
  const s = {};
  DAYS.forEach(d=>{ s[d] = {}; PERIODS.forEach(p=>s[d][p] = ''); });
  return s;
}
function ensureScheduleShape(s){
  const out = {};
  DAYS.forEach(d=>{
    out[d] = {};
    PERIODS.forEach(p=>{ out[d][p] = (s && s[d] && s[d][p]) ? s[d][p] : ''; });
  });
  return out;
}
function defaultDayIdx(){
  const jsDay = new Date().getDay();
  if(jsDay >= 1 && jsDay <= 5) return jsDay - 1;
  return 0;
}
function ensureActiveDay(){
  if(activeScheduleDay === null || activeScheduleDay === undefined){
    activeScheduleDay = defaultDayIdx();
  }
}
function renderScheduleView(){
  if(!state.schedule){ schedulePanel.style.display='none'; return; }
  schedulePanel.style.display='';
  const s = ensureScheduleShape(state.schedule);
  ensureActiveDay();

  scheduleTabs.innerHTML = DAYS_SHORT.map((label, idx)=>{
    const isToday = defaultDayIdx() === idx;
    return `<button type="button" class="schedule-tab ${idx===activeScheduleDay?'active':''}"
      role="tab" aria-selected="${idx===activeScheduleDay}" data-day-idx="${idx}">
      ${label}${isToday?'<span class="today-dot"></span>':''}
    </button>`;
  }).join('');
  scheduleTabs.querySelectorAll('.schedule-tab').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      activeScheduleDay = parseInt(btn.dataset.dayIdx, 10);
      renderScheduleView();
    });
  });

  const d = DAYS[activeScheduleDay];
  const dayMap = s[d];
  const subjects = PERIODS.map(p=>dayMap[p]).filter(Boolean);
  const count = subjects.length;
  let html = `<div class="schedule-active-day">
    <div class="schedule-active-head">
      <span class="name">${escapeHtml(d)}</span>
      <span class="badge">${count} materia${count===1?'':'s'}</span>
    </div>
    <div class="schedule-rows">`;
  PERIODS.forEach(p=>{
    const val = dayMap[p] || '';
    html += `<div class="schedule-row">
      <span class="p">${p}°</span>
      <span class="s ${val?'':'empty'}">${val?escapeHtml(val):'—'}</span>
    </div>`;
    if(state.settings.scheduleRecess && RECESS_AFTER.includes(p)){
      html += `<div class="schedule-recess">☕ Recreo</div>`;
    }
  });
  html += `</div></div>`;
  scheduleActiveDay.innerHTML = html;
}

function openScheduleEditor(mode){
  editorMode = mode;
  editorDraft = (mode==='edit' && state.schedule)
    ? ensureScheduleShape(state.schedule) : emptySchedule();
  scheduleModalTitle.textContent = mode==='onboarding'?'Horario semanal':'Editar horario';
  scheduleModalSubtitle.textContent = mode==='onboarding'
    ? 'Configura tus materias por día. Puedes editarlo después.'
    : 'Actualiza tus materias y pulsa Listo para guardar.';
  scheduleCancelBtn.style.display = mode==='edit'?'':'none';
  renderScheduleEditor();
  scheduleModal.classList.add('open');
}
function closeScheduleModal(){ scheduleModal.classList.remove('open'); editorDraft=null; }
scheduleCancelBtn.addEventListener('click', closeScheduleModal);

function renderScheduleEditor(){
  let html = '<table class="schedule-editor"><thead><tr><th>#</th>';
  DAYS.forEach(d=> html += `<th>${d}</th>`);
  html += '</tr></thead><tbody>';
  PERIODS.forEach(p=>{
    html += `<tr><td class="period">${p}</td>`;
    DAYS.forEach(d=>{
      const val = editorDraft[d][p] || '';
      const opts = getSubjectOptions(true);
      const isCustom = val && !opts.includes(val);
      const selectVal = isCustom ? '__custom__' : (val || '');
      const customVal = isCustom ? val : '';
      const options = [
        `<option value="">— Selecciona —</option>`,
        ...opts.map(o=>`<option ${selectVal===o?'selected':''}>${o}</option>`),
        `<option value="__custom__" ${selectVal==='__custom__'?'selected':''}>Personalizado</option>`
      ].join('');
      html += `<td>
        <select data-day="${d}" data-period="${p}">${options}</select>
        <input type="text" class="custom-input ${isCustom?'show':''}"
               data-custom-day="${d}" data-custom-period="${p}"
               placeholder="Escribe materia" value="${escapeHtml(customVal)}">
      </td>`;
    });
    html += '</tr>';
    if(state.settings.scheduleRecess && RECESS_AFTER.includes(p)){
      html += `<tr class="recess"><td colspan="${DAYS.length+1}">
        <span class="recess-line"><span class="r-ic">☕</span><span class="r-txt">Recreo</span></span>
      </td></tr>`;
    }
  });
  html += '</tbody></table>';
  scheduleEditorWrap.innerHTML = html;
  scheduleEditorWrap.querySelectorAll('select[data-day]').forEach(sel=>{ sel.dataset.autofilled = ''; });
  scheduleEditorWrap.querySelectorAll('select[data-day]').forEach(sel=>{
    sel.addEventListener('change', ()=>{
      const day = sel.dataset.day, period = parseInt(sel.dataset.period, 10);
      const ci = scheduleEditorWrap.querySelector(`input[data-custom-day="${day}"][data-custom-period="${period}"]`);
      let value = sel.value;
      if(value === '__custom__'){ ci.classList.add('show'); ci.focus(); value = ci.value.trim(); }
      else { ci.classList.remove('show'); ci.value=''; }
      editorDraft[day][period] = value;
      sel.dataset.autofilled = '';
      if(!state.settings.autoPair) return;
      const pair = PAIR_MAP[period];
      if(pair){
        const pairSel = scheduleEditorWrap.querySelector(`select[data-day="${day}"][data-period="${pair}"]`);
        const pairInput = scheduleEditorWrap.querySelector(`input[data-custom-day="${day}"][data-custom-period="${pair}"]`);
        if(pairSel){
          const pairVal = editorDraft[day][pair] || '';
          const wasAutofilled = pairSel.dataset.autofilled === 'true';
          if(!pairVal || wasAutofilled){
            if(sel.value === '__custom__'){
              pairSel.value = '__custom__'; pairInput.classList.add('show'); pairInput.value = value;
            } else {
              pairSel.value = sel.value; pairInput.classList.remove('show'); pairInput.value = '';
            }
            editorDraft[day][pair] = value;
            pairSel.dataset.autofilled = value ? 'true' : '';
          }
        }
      }
    });
  });
  scheduleEditorWrap.querySelectorAll('input[data-custom-day]').forEach(inp=>{
    inp.addEventListener('input', ()=>{
      const day = inp.dataset.customDay, period = parseInt(inp.dataset.customPeriod, 10);
      editorDraft[day][period] = inp.value.trim();
      const sel = scheduleEditorWrap.querySelector(`select[data-day="${day}"][data-period="${period}"]`);
      if(sel) sel.dataset.autofilled = '';
      if(!state.settings.autoPair) return;
      const pair = PAIR_MAP[period];
      if(pair){
        const pairSel = scheduleEditorWrap.querySelector(`select[data-day="${day}"][data-period="${pair}"]`);
        const pairInput = scheduleEditorWrap.querySelector(`input[data-custom-day="${day}"][data-custom-period="${pair}"]`);
        if(pairSel){
          const pairVal = editorDraft[day][pair] || '';
          const wasAutofilled = pairSel.dataset.autofilled === 'true';
          if(!pairVal || wasAutofilled){
            pairSel.value = '__custom__';
            pairInput.classList.add('show'); pairInput.value = inp.value;
            editorDraft[day][pair] = inp.value.trim();
            pairSel.dataset.autofilled = inp.value.trim() ? 'true' : '';
          }
        }
      }
    });
  });
}
scheduleSaveBtn.addEventListener('click', ()=>{
  scheduleEditorWrap.querySelectorAll('select[data-day]').forEach(sel=>{
    const d = sel.dataset.day, p = parseInt(sel.dataset.period, 10);
    if(sel.value === '__custom__'){
      const inp = scheduleEditorWrap.querySelector(`input[data-custom-day="${d}"][data-custom-period="${p}"]`);
      editorDraft[d][p] = inp ? inp.value.trim() : '';
    } else {
      editorDraft[d][p] = sel.value;
    }
  });
  state.schedule = ensureScheduleShape(editorDraft);
  save(); closeScheduleModal(); renderAll(); refreshAllWeekPreviews();
  showToast(editorMode==='onboarding'?'Horario guardado':'Horario actualizado', '📅');
});
document.getElementById('editScheduleBtn').addEventListener('click', ()=>openScheduleEditor('edit'));
document.getElementById('clearScheduleBtn').addEventListener('click', ()=>{
  if(!state.schedule) return;
  if(confirm('¿Limpiar todo el horario semanal? Esta acción no se puede deshacer.')){
    state.schedule = null; save(); renderAll(); refreshAllWeekPreviews();
    showToast('Horario limpiado', '🧹');
  }
});

/* ========== TOGGLE "PARA ESTA SEMANA" ========== */
function setupWeekToggle(opts){
  const { toggleEl, previewEl, subjectSelect, customInput, dayInput, monthInput } = opts;
  if(!toggleEl) return null;
  function getSelectedSubject(){
    const val = subjectSelect.value;
    if(val === '__custom__') return (customInput.value || '').trim();
    return val;
  }
  function computeDateStr(){
    const subject = getSelectedSubject();
    if(!subject) return null;
    return nextDateForSubject(subject);
  }
  function setPreview(dateStr, subject){
    if(!subject){
      previewEl.className = 'week-toggle-preview';
      previewEl.textContent = 'Actívalo para asignar la próxima fecha según tu horario.';
      return;
    }
    if(dateStr){
      previewEl.className = 'week-toggle-preview ok';
      previewEl.textContent = `Se marcará en el calendario el: ${formatDateByPref(dateStr)}`;
    } else {
      previewEl.className = 'week-toggle-preview warn';
      previewEl.textContent = 'Esa materia aún no está en el horario semanal.';
    }
  }
  function applyCalculatedDate(){
    const subject = getSelectedSubject();
    const dateStr = computeDateStr();
    if(dateStr){
      const parts = dateStr.split('-');
      dayInput.value = parts[2]; monthInput.value = parts[1];
    } else { dayInput.value = ''; monthInput.value = ''; }
    setPreview(dateStr, subject);
  }
  function turnOn(){
    toggleEl.classList.add('on'); toggleEl.setAttribute('aria-checked','true');
    applyCalculatedDate();
  }
  function turnOff(){
    toggleEl.classList.remove('on'); toggleEl.setAttribute('aria-checked','false');
    setPreview(null, getSelectedSubject());
  }
  function isOn(){ return toggleEl.classList.contains('on'); }
  toggleEl.addEventListener('click', ()=>{ if(isOn()) turnOff(); else turnOn(); });
  toggleEl.addEventListener('keydown', e=>{
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggleEl.click(); }
  });
  subjectSelect.addEventListener('change', ()=>{
    if(isOn()) applyCalculatedDate(); else setPreview(null, getSelectedSubject());
  });
  if(customInput){
    customInput.addEventListener('input', ()=>{
      if(isOn()) applyCalculatedDate(); else setPreview(null, getSelectedSubject());
    });
  }
  function onManualDateChange(){
    if(!isOn()) return;
    const dStr = (dayInput.value || '').trim();
    const mStr = (monthInput.value || '').trim();
    if(!dStr && !mStr){ turnOff(); return; }
    const calc = computeDateStr();
    if(!calc){ turnOff(); return; }
    const parts = calc.split('-');
    const sameDay = parseInt(dStr,10) === parseInt(parts[2],10);
    const sameMonth = parseInt(mStr,10) === parseInt(parts[1],10);
    if(!(sameDay && sameMonth)) turnOff();
  }
  dayInput.addEventListener('input', onManualDateChange);
  monthInput.addEventListener('input', onManualDateChange);
  return { isOn, getSelectedSubject, computeDateStr, turnOff,
    refresh(){ if(isOn()) applyCalculatedDate(); else setPreview(null, getSelectedSubject()); }
  };
}
const taskWeekCtl = setupWeekToggle({
  toggleEl: document.getElementById('taskWeekToggle'),
  previewEl: document.getElementById('taskWeekPreview'),
  subjectSelect: document.getElementById('taskSubject'),
  customInput: document.getElementById('taskCustomSubject'),
  dayInput: document.getElementById('taskDay'),
  monthInput: document.getElementById('taskMonth')
});
const editWeekCtl = setupWeekToggle({
  toggleEl: document.getElementById('editWeekToggle'),
  previewEl: document.getElementById('editWeekPreview'),
  subjectSelect: document.getElementById('editSubject'),
  customInput: document.getElementById('editCustomSubject'),
  dayInput: document.getElementById('editDay'),
  monthInput: document.getElementById('editMonth')
});
function refreshAllWeekPreviews(){
  if(taskWeekCtl) taskWeekCtl.refresh();
  if(editWeekCtl) editWeekCtl.refresh();
}

/* ========== PANEL DEL FORMULARIO ========== */
const addTaskToggle = document.getElementById('addTaskToggle');
const taskFormWrap = document.getElementById('taskFormWrap');
const cancelTaskBtn = document.getElementById('cancelTaskBtn');
let prefillDate = null;
function openTaskForm(dateObj){
  taskFormWrap.classList.add('open');
  addTaskToggle.textContent = 'Cerrar';
  if(dateObj){
    prefillDate = dateObj;
    document.getElementById('taskDay').value = String(dateObj.getDate()).padStart(2,'0');
    document.getElementById('taskMonth').value = String(dateObj.getMonth()+1).padStart(2,'0');
  }
  if(taskWeekCtl) taskWeekCtl.refresh();
  setTimeout(()=>document.getElementById('taskTitle').focus(), 200);
}
function closeTaskForm(){
  taskFormWrap.classList.remove('open');
  addTaskToggle.textContent = 'Agregar tarea';
  prefillDate = null;
}
addTaskToggle.addEventListener('click', ()=>{
  if(taskFormWrap.classList.contains('open')) closeTaskForm(); else openTaskForm();
});
cancelTaskBtn.addEventListener('click', ()=>{
  closeTaskForm();
  document.getElementById('taskForm').reset();
  document.getElementById('customSubjectLabel').style.display='none';
  document.getElementById('taskCustomSubject').value='';
  if(taskWeekCtl) taskWeekCtl.turnOff();
  if(taskWeekCtl) taskWeekCtl.refresh();
});

/* ========== FORMULARIO NUEVA TAREA ========== */
const taskForm = document.getElementById('taskForm');
const subjectSelect = document.getElementById('taskSubject');
const customSubjectLabel = document.getElementById('customSubjectLabel');
const customSubjectInput = document.getElementById('taskCustomSubject');
function populateSubjectSelect(selectEl){
  const opts = getSubjectOptions();
  const current = selectEl.value;
  selectEl.innerHTML = `<option value="">— Selecciona —</option>` +
    opts.map(o=>`<option ${current===o?'selected':''}>${escapeHtml(o)}</option>`).join('') +
    `<option value="__custom__" ${current==='__custom__'?'selected':''}>Personalizado</option>`;
}
function refreshSubjectSelects(){
  populateSubjectSelect(document.getElementById('taskSubject'));
  populateSubjectSelect(document.getElementById('editSubject'));
}
subjectSelect.addEventListener('change', ()=>{
  if(subjectSelect.value === '__custom__'){ customSubjectLabel.style.display = 'flex'; customSubjectInput.focus(); }
  else { customSubjectLabel.style.display = 'none'; customSubjectInput.value = ''; }
});
taskForm.addEventListener('submit', e=>{
  e.preventDefault();
  let subject = subjectSelect.value;
  if(subject === '__custom__'){
    subject = customSubjectInput.value.trim();
    if(!subject){ showToast('Escribe la materia personalizada', '⚠️'); return; }
  }
  if(!subject){ showToast('Selecciona una materia', '⚠️'); return; }
  const title = document.getElementById('taskTitle').value.trim();
  if(!title){ showToast('Falta el nombre de la tarea', '⚠️'); return; }
  const desc = document.getElementById('taskDesc').value.trim();
  if(!desc){ showToast('Añade una descripción', '⚠️'); return; }
  const type = document.getElementById('taskType').value || 'tarea';
  let dueDate = null;
  if(taskWeekCtl && taskWeekCtl.isOn()){
    const calc = taskWeekCtl.computeDateStr();
    if(calc){ dueDate = dueDateFromStr(calc); }
    else { showToast('Esa materia no está en el horario semanal', '⚠️'); return; }
  } else {
    const dayStr = document.getElementById('taskDay').value.trim();
    const monthStr = document.getElementById('taskMonth').value.trim();
    if(dayStr || monthStr){
      if(!dayStr || !monthStr){ showToast('Completa día y mes de la fecha (o déjala vacía)', '⚠️'); return; }
      const v = validateDate(dayStr, monthStr);
      if(!v.ok){ showToast(v.msg, '⚠️'); return; }
      dueDate = { day:v.day, month:v.month, year:27 };
    }
  }
  state.tasks.push({
    id: uid(), title, subject, description: desc, type, dueDate,
    status:'todo', createdAt:Date.now(), completedAt:null
  });
  taskForm.reset();
  subjectSelect.value = '';
  customSubjectLabel.style.display = 'none';
  customSubjectInput.value = '';
  if(taskWeekCtl) taskWeekCtl.turnOff();
  closeTaskForm();
  save(); renderAll();
  showToast('Tarea añadida', '✅');
});

/* ========== CONFIRMACIÓN DE VIDRIO ========== */
const glassConfirm = document.getElementById('glassConfirm');
const gcMsg = document.getElementById('gcMsg');
const gcOk = document.getElementById('gcOk');
const gcCancel = document.getElementById('gcCancel');
let pendingMove = null;

/* ===== Nueva regla: Pendiente -> Terminado ===== */
const CONFIRM_RULES = {
  'todo->doing': { msg:'¿Seguro que tu tarea está en progreso?', cancelLabel:'No está en proceso' },
  'doing->done': { msg:'¿Seguro que ya terminaste esta tarea?', cancelLabel:'No está terminada' },
  'todo->done':  { msg:'¿Seguro que ya terminaste esta tarea?', cancelLabel:'No está terminada' }
};

/* Crea (una sola vez) un párrafo de contexto discreto dentro del glass */
function ensureGcContext(){
  let ctx = document.getElementById('gcTaskContext');
  if(!ctx){
    ctx = document.createElement('p');
    ctx.id = 'gcTaskContext';
    ctx.style.cssText = 'position:relative;z-index:1;font-size:11px;color:var(--muted);margin:-6px 0 10px;line-height:1.35;';
    gcMsg.insertAdjacentElement('afterend', ctx);
  }
  return ctx;
}
function setGcContext(task){
  const ctx = ensureGcContext();
  if(!task){ ctx.textContent = ''; ctx.style.display = 'none'; return; }
  const parts = [];
  if(task.subject) parts.push(task.subject);
  if(task.title) parts.push(task.title);
  ctx.textContent = parts.join(' · ');
  ctx.style.display = parts.length ? '' : 'none';
}

function openGlassConfirm({ message, cancelLabel, onConfirm, onCancel, task }){
  if(pendingMove) closeGlassConfirm(true);
  gcMsg.textContent = message;
  gcCancel.textContent = cancelLabel || 'Cancelar';
  gcOk.textContent = 'Estoy seguro';
  setGcContext(task || null);
  glassConfirm.classList.add('show');
  glassConfirm.setAttribute('aria-hidden','false');
  pendingMove = { onConfirm, onCancel };
  setTimeout(()=>gcOk.focus(), 50);
}
function closeGlassConfirm(cancelled){
  if(!pendingMove) return;
  const pm = pendingMove;
  pendingMove = null;
  glassConfirm.classList.remove('show');
  glassConfirm.setAttribute('aria-hidden','true');
  const ctx = document.getElementById('gcTaskContext');
  if(ctx){ ctx.textContent = ''; ctx.style.display = 'none'; }
  if(cancelled && typeof pm.onCancel === 'function') pm.onCancel();
}
gcOk.addEventListener('click', ()=>{
  if(!pendingMove) return;
  const pm = pendingMove;
  pendingMove = null;
  glassConfirm.classList.remove('show');
  glassConfirm.setAttribute('aria-hidden','true');
  const ctx = document.getElementById('gcTaskContext');
  if(ctx){ ctx.textContent = ''; ctx.style.display = 'none'; }
  if(typeof pm.onConfirm === 'function') pm.onConfirm();
});
gcCancel.addEventListener('click', ()=>closeGlassConfirm(true));
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && pendingMove) closeGlassConfirm(true); });

/* Cerrar el glass al hacer clic en el backdrop (fondo del overlay) */
glassConfirm.addEventListener('click', e=>{
  if(e.target === glassConfirm){ closeGlassConfirm(true); }
});

/* ========== MOVIMIENTO DE TAREAS ========== */
function requestMove(taskId, toCol, opts = {}){
  const t = state.tasks.find(x=>x.id===taskId);
  if(!t) return;
  const fromCol = t.status;
  if(fromCol === toCol) return;
  if(pendingMove) closeGlassConfirm(true);
  const key = `${fromCol}->${toCol}`;
  const rule = CONFIRM_RULES[key];
  if(rule){
    openGlassConfirm({
      message: rule.msg,
      cancelLabel: rule.cancelLabel,
      task: t,
      onConfirm: ()=>applyMove(taskId, fromCol, toCol, opts),
      onCancel: ()=>{
        showToast('Movimiento cancelado', '↩️');
        requestAnimationFrame(()=>{
          const c = document.querySelector(`.card[data-id="${taskId}"]`);
          if(c) c.focus();
        });
      }
    });
  } else {
    applyMove(taskId, fromCol, toCol, opts);
  }
}
function applyMove(taskId, fromCol, toCol, opts){
  const t = state.tasks.find(x=>x.id===taskId);
  if(!t) return;
  if(t.status !== fromCol) return;
  t.status = toCol;
  if(toCol==='done' && !t.completedAt) t.completedAt = Date.now();
  if(toCol!=='done') t.completedAt = null;
  save(); renderAll();
  if(toCol === 'done') showToast('Tarea marcada como terminada', '🏁');
  if(opts.focusAfter){
    requestAnimationFrame(()=>{
      const c = document.querySelector(`.card[data-id="${taskId}"]`);
      if(c) c.focus();
    });
  }
}

/* ========== BÚSQUEDA ========== */
const searchInput = document.getElementById('searchInput');
const searchClear = document.getElementById('searchClear');
const emptySearch = document.getElementById('emptySearch');
const emptyClearBtn = document.getElementById('emptyClearBtn');
let searchQuery = '';
function normalize(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function matchesSearch(task, q){
  if(!q) return true;
  const query = normalize(q);
  if(normalize(task.title).includes(query)) return true;
  if(normalize(task.subject).includes(query)) return true;
  if(normalize(task.description).includes(query)) return true;
  return false;
}
searchInput.addEventListener('input', ()=>{
  searchQuery = searchInput.value;
  searchClear.classList.toggle('show', searchQuery.length > 0);
  renderTasks();
});
searchClear.addEventListener('click', ()=>{
  searchInput.value = ''; searchQuery = '';
  searchClear.classList.remove('show'); renderTasks();
});
emptyClearBtn.addEventListener('click', ()=>{
  searchInput.value = ''; searchQuery = '';
  searchClear.classList.remove('show'); renderTasks();
});

/* ========== KANBAN RENDER ========== */
function renderTasks(){
  document.querySelectorAll('.col').forEach(c=>{
    c.querySelectorAll('.card').forEach(x=>x.remove());
  });
  const byStatus = { todo:[], doing:[], done:[] };
  state.tasks.forEach(t=>{ (byStatus[t.status]||byStatus.todo).push(t); });
  let totalVisible = 0;
  STATUSES.forEach(st=>{
    const col = document.querySelector(`.col[data-status="${st}"]`);
    if(!col) return;
    const filtered = byStatus[st].filter(t=>matchesSearch(t, searchQuery));
    const ordered = sortTasks(filtered);
    totalVisible += ordered.length;
    ordered.forEach(t=>{
      const card = document.createElement('div');
      card.className='card'; card.draggable=true; card.dataset.id=t.id;
      card.tabIndex = 0;
      card.setAttribute('role','listitem');
      card.setAttribute('aria-label', `Tarea ${t.title}`);
      const idx = STATUSES.indexOf(t.status);
      const nxt = nextClassLabel(t.subject);
      const typeKey = t.type || 'tarea';
      const typeLabel = TYPE_LABELS[typeKey] || 'Tarea';
      const dateLabel = t.dueDate
        ? `${String(t.dueDate.day).padStart(2,'0')}/${String(t.dueDate.month).padStart(2,'0')}/${t.dueDate.year}`
        : '';
      const descHtml = t.description
        ? `<div class="desc" data-desc>${escapeHtml(t.description)}</div>
           <button type="button" class="desc-toggle" data-toggle-desc>ver más</button>`
        : '';
      card.innerHTML = `
        <div class="menu-wrap">
          <button type="button" class="menu-btn" data-menu-btn aria-label="Más opciones" aria-haspopup="true" aria-expanded="false">⋮</button>
          <div class="menu-dropdown" data-menu>
            <button type="button" data-action="edit">Editar tarea</button>
            <button type="button" class="danger-item" data-action="delete">Eliminar</button>
          </div>
        </div>
        <div class="title">${escapeHtml(t.title)}</div>
        ${descHtml}
        <div class="meta">
          <span class="tag" style="background:${escapeHtml(getSubjectColor(t.subject))}22;color:${escapeHtml(getSubjectColor(t.subject))}">${escapeHtml(t.subject||'Sin materia')}</span>
          <span class="tag type-tag type-${typeKey}">${escapeHtml(typeLabel)}</span>
          <span class="tag urgency ${nxt.cls}">${escapeHtml(nxt.text)}</span>
          ${dateLabel ? `<span class="date-tag">📅 ${escapeHtml(dateLabel)}</span>` : ''}
        </div>
        <div class="card-actions">
          <button type="button" data-move="left"  ${idx===0?'disabled':''} aria-label="Mover a columna anterior">◀</button>
          <button type="button" data-move="right" ${idx===STATUSES.length-1?'disabled':''} aria-label="Mover a columna siguiente">▶</button>
        </div>`;
      const toggle = card.querySelector('[data-toggle-desc]');
      if(toggle){
        toggle.addEventListener('click', e=>{
          e.stopPropagation();
          const d = card.querySelector('[data-desc]');
          const expanded = d.classList.toggle('expanded');
          toggle.textContent = expanded ? 'ver menos' : 'ver más';
        });
      }
      const menuBtn = card.querySelector('[data-menu-btn]');
      const menu = card.querySelector('[data-menu]');
      menuBtn.addEventListener('click', e=>{
        e.stopPropagation(); closeAllMenus();
        const open = menu.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', open?'true':'false');
      });
      menu.querySelector('[data-action="edit"]').addEventListener('click', e=>{
        e.stopPropagation(); closeAllMenus(); openEditModal(t.id);
      });
      menu.querySelector('[data-action="delete"]').addEventListener('click', e=>{
        e.stopPropagation(); closeAllMenus(); openDeleteModal(t.id);
      });
      card.addEventListener('dragstart', e=>{
        e.dataTransfer.setData('text/plain', t.id);
        e.dataTransfer.effectAllowed = 'move';
      });
      card.querySelectorAll('[data-move]').forEach(btn=>{
        btn.addEventListener('click', e=>{
          e.stopPropagation();
          const dir = btn.dataset.move==='left' ? -1 : 1;
          const next = idx + dir;
          if(next < 0 || next >= STATUSES.length) return;
          requestMove(t.id, STATUSES[next], { focusAfter:true });
        });
      });
      card.addEventListener('keydown', e=>{
        if(e.target !== card) return;
        if(e.key==='ArrowLeft'){ e.preventDefault(); const n=idx-1; if(n>=0) requestMove(t.id, STATUSES[n], { focusAfter:true }); }
        if(e.key==='ArrowRight'){ e.preventDefault(); const n=idx+1; if(n<STATUSES.length) requestMove(t.id, STATUSES[n], { focusAfter:true }); }
      });
      col.appendChild(card);
    });
  });
  if(searchQuery.trim() && totalVisible === 0){ emptySearch.style.display = ''; }
  else { emptySearch.style.display = 'none'; }
}
function closeAllMenus(){
  document.querySelectorAll('.menu-dropdown.open').forEach(m=>m.classList.remove('open'));
  document.querySelectorAll('.menu-btn').forEach(b=>b.setAttribute('aria-expanded','false'));
}
document.addEventListener('click', ()=>closeAllMenus());
document.addEventListener('keydown', e=>{
  if(e.key==='Escape'){ closeAllMenus(); closeEditModal(); closeDeleteModal(); closeDayModal(); closeSettingsPopover(); }
});
document.querySelectorAll('.col').forEach(col=>{
  col.addEventListener('dragover', e=>{ e.preventDefault(); col.classList.add('drag-over'); });
  col.addEventListener('dragleave', ()=>col.classList.remove('drag-over'));
  col.addEventListener('drop', e=>{
    e.preventDefault(); col.classList.remove('drag-over');
    const id = e.dataTransfer.getData('text/plain');
    if(!id) return;
    requestMove(id, col.dataset.status, { focusAfter:true });
  });
});

/* ========== MODAL EDITAR TAREA ========== */
const editModal = document.getElementById('editModal');
const editForm = document.getElementById('editForm');
const editSubject = document.getElementById('editSubject');
const editCustomLabel = document.getElementById('editCustomSubjectLabel');
const editCustomInput = document.getElementById('editCustomSubject');
const editCancel = document.getElementById('editCancel');
let editingId = null;
editSubject.addEventListener('change', ()=>{
  if(editSubject.value === '__custom__'){ editCustomLabel.style.display = 'flex'; editCustomInput.focus(); }
  else { editCustomLabel.style.display = 'none'; editCustomInput.value=''; }
});
function openEditModal(id){
  const t = state.tasks.find(x=>x.id===id);
  if(!t) return;
  editingId = id;
  document.getElementById('editId').value = id;
  document.getElementById('editTitleInput').value = t.title || '';
  document.getElementById('editDesc').value = t.description || '';
  document.getElementById('editType').value = t.type || 'tarea';
  document.getElementById('editStatus').value = t.status || 'todo';
  const opts = getSubjectOptions(true);
  if(opts.includes(t.subject)){ editSubject.value = t.subject; editCustomLabel.style.display='none'; editCustomInput.value=''; }
  else if(t.subject){ editSubject.value = '__custom__'; editCustomLabel.style.display='flex'; editCustomInput.value = t.subject; }
  else { editSubject.value=''; editCustomLabel.style.display='none'; editCustomInput.value=''; }
  if(t.dueDate && t.dueDate.day && t.dueDate.month){
    document.getElementById('editDay').value = String(t.dueDate.day).padStart(2,'0');
    document.getElementById('editMonth').value = String(t.dueDate.month).padStart(2,'0');
  } else { document.getElementById('editDay').value=''; document.getElementById('editMonth').value=''; }
  if(editWeekCtl){
    editWeekCtl.turnOff();
    const calc = editWeekCtl.computeDateStr();
    const dStr = document.getElementById('editDay').value.trim();
    const mStr = document.getElementById('editMonth').value.trim();
    if(calc && dStr && mStr){
      const parts = calc.split('-');
      if(parseInt(dStr,10) === parseInt(parts[2],10) &&
         parseInt(mStr,10) === parseInt(parts[1],10)){
        const tg = document.getElementById('editWeekToggle');
        tg.classList.add('on'); tg.setAttribute('aria-checked','true');
      }
    }
    editWeekCtl.refresh();
  }
  editModal.classList.add('open');
  document.getElementById('editTitleInput').focus();
}
function closeEditModal(){ editModal.classList.remove('open'); editingId=null; }
editCancel.addEventListener('click', closeEditModal);
editModal.addEventListener('click', e=>{ if(e.target === editModal) closeEditModal(); });
editForm.addEventListener('submit', e=>{
  e.preventDefault();
  if(!editingId) return;
  const t = state.tasks.find(x=>x.id===editingId);
  if(!t) return;
  let subject = editSubject.value;
  if(subject === '__custom__'){
    subject = editCustomInput.value.trim();
    if(!subject){ showToast('Escribe la materia personalizada', '⚠️'); return; }
  }
  if(!subject){ showToast('Selecciona una materia', '⚠️'); return; }
  const title = document.getElementById('editTitleInput').value.trim();
  if(!title){ showToast('Falta el nombre de la tarea', '⚠️'); return; }
  let dueDate = null;
  if(editWeekCtl && editWeekCtl.isOn()){
    const calc = editWeekCtl.computeDateStr();
    if(calc){ dueDate = dueDateFromStr(calc); }
    else { showToast('Esa materia no está en el horario semanal', '⚠️'); return; }
  } else {
    const dayStr = document.getElementById('editDay').value.trim();
    const monthStr = document.getElementById('editMonth').value.trim();
    if(dayStr || monthStr){
      if(!dayStr || !monthStr){ showToast('Completa día y mes (o deja la fecha vacía)', '⚠️'); return; }
      const v = validateDate(dayStr, monthStr);
      if(!v.ok){ showToast(v.msg, '⚠️'); return; }
      dueDate = { day:v.day, month:v.month, year:27 };
    }
  }
  const newStatus = document.getElementById('editStatus').value;
  const prevStatus = t.status;

  /* ===== Nueva confirmación: Pendiente -> Terminado desde el modal ===== */
  const applyChanges = ()=>{
    t.title = title;
    t.subject = subject;
    t.description = document.getElementById('editDesc').value.trim();
    t.type = document.getElementById('editType').value || 'tarea';
    t.dueDate = dueDate;
    if(newStatus !== prevStatus){
      t.status = newStatus;
      if(t.status==='done' && !t.completedAt) t.completedAt = Date.now();
      if(t.status!=='done') t.completedAt = null;
    }
    save();
    if(editWeekCtl) editWeekCtl.turnOff();
    closeEditModal(); renderAll();
    showToast(newStatus === 'done' && prevStatus !== 'done' ? 'Tarea marcada como terminada' : 'Tarea actualizada', '✏️');
  };

  if(prevStatus === 'todo' && newStatus === 'done'){
    openGlassConfirm({
      message:'¿Seguro que ya terminaste esta tarea?',
      cancelLabel:'No está terminada',
      task: t,
      onConfirm: applyChanges,
      onCancel: ()=>{
        showToast('Cambios no guardados: la tarea sigue en Pendiente', '↩️');
      }
    });
    return;
  }
  applyChanges();
});

/* ========== MODAL ELIMINAR ========== */
const deleteModal = document.getElementById('deleteModal');
const deleteCancel = document.getElementById('deleteCancel');
const deleteConfirm = document.getElementById('deleteConfirm');
let deletingId = null;
function openDeleteModal(id){ deletingId = id; deleteModal.classList.add('open'); }
function closeDeleteModal(){ deleteModal.classList.remove('open'); deletingId=null; }
deleteCancel.addEventListener('click', closeDeleteModal);
deleteModal.addEventListener('click', e=>{ if(e.target === deleteModal) closeDeleteModal(); });
deleteConfirm.addEventListener('click', ()=>{
  if(!deletingId) return;
  state.tasks = state.tasks.filter(x=>x.id!==deletingId);
  save(); closeDeleteModal(); renderAll();
  showToast('Tarea eliminada', '🗑️');
});

/* ========== CALENDARIO ACADÉMICO ========== */
const calMonth = document.getElementById('calMonth');
const calGrid = document.getElementById('calGrid');
const calPrev = document.getElementById('calPrev');
const calNext = document.getElementById('calNext');
const calToday = document.getElementById('calToday');
const calFilters = document.getElementById('calFilters');
const dayModal = document.getElementById('dayModal');
const dayModalTitle = document.getElementById('dayModalTitle');
const dayModalList = document.getElementById('dayModalList');
const dayModalClose = document.getElementById('dayModalClose');
const dayModalAdd = document.getElementById('dayModalAdd');
let calCurrent = new Date();
let calFilterSet = { tarea:true, examen:true, entrega:true, exposicion:true };
let dayModalDate = null;
const MONTH_NAMES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DOW = ['L','M','X','J','V','S','D'];
const MAX_BARS_PER_CELL = 3;
function renderCalendar(){
  calMonth.textContent = `${MONTH_NAMES[calCurrent.getMonth()]} ${calCurrent.getFullYear()}`;
  calGrid.innerHTML = '';
  DOW.forEach(d=>{
    const el = document.createElement('div');
    el.className = 'cal-dow'; el.textContent = d;
    calGrid.appendChild(el);
  });
  const year = calCurrent.getFullYear();
  const month = calCurrent.getMonth();
  const first = new Date(year, month, 1);
  const startWeekday = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  for(let i=startWeekday-1; i>=0; i--){
    const d = prevMonthDays - i;
    calGrid.appendChild(buildCalCell(new Date(year, month-1, d), true));
  }
  for(let d=1; d<=daysInMonth; d++){
    calGrid.appendChild(buildCalCell(new Date(year, month, d), false));
  }
  const totalCells = startWeekday + daysInMonth;
  const remaining = (7 - (totalCells % 7)) % 7;
  for(let d=1; d<=remaining; d++){
    calGrid.appendChild(buildCalCell(new Date(year, month+1, d), true));
  }
}
function tasksForDate(date){
  const ds = dateToLocalStr(date);
  return state.tasks.filter(t=>{
    const d = taskDueDateObj(t);
    return d && dateToLocalStr(d) === ds;
  });
}
function buildCalCell(date, otherMonth){
  const cell = document.createElement('div');
  cell.className = 'cal-cell' + (otherMonth ? ' other-month' : '');
  if(dateToLocalStr(date) === todayLocalStr()) cell.classList.add('today');
  const daynum = document.createElement('div');
  daynum.className = 'cal-daynum'; daynum.textContent = date.getDate();
  cell.appendChild(daynum);
  const eventsBox = document.createElement('div');
  eventsBox.className = 'cal-events';
  const tasks = tasksForDate(date).filter(t=>calFilterSet[t.type || 'tarea']);
  const visible = tasks.slice(0, MAX_BARS_PER_CELL);
  visible.forEach(t=>{
    const key = t.type || 'tarea';
    const bar = document.createElement('button');
    bar.type = 'button';
    bar.className = `cal-event ${key}${t.status === 'done' ? ' done' : ''}`;
    bar.setAttribute('title', `${t.title} · ${t.subject || ''} · ${TYPE_LABELS[key]}`);
    if(key === 'tarea'){
      const mark = document.createElement('span');
      mark.className = 'ev-mark';
      mark.textContent = t.status === 'done' ? '✓' : '○';
      bar.appendChild(mark);
    }
    const text = document.createElement('span');
    text.textContent = t.title || '(sin nombre)';
    text.style.overflow = 'hidden';
    text.style.textOverflow = 'ellipsis';
    text.style.whiteSpace = 'nowrap';
    text.style.flex = '1';
    text.style.minWidth = '0';
    bar.appendChild(text);
    bar.addEventListener('click', e=>{ e.stopPropagation(); openDayModal(date); });
    eventsBox.appendChild(bar);
  });
  if(tasks.length > MAX_BARS_PER_CELL){
    const more = document.createElement('div');
    more.className = 'cal-more';
    more.textContent = `+${tasks.length - MAX_BARS_PER_CELL} más`;
    eventsBox.appendChild(more);
  }
  cell.appendChild(eventsBox);
  cell.addEventListener('click', ()=>openDayModal(date));
  return cell;
}
function openDayModal(date){
  dayModalDate = date;
  dayModalTitle.textContent = `${date.getDate()} de ${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}`;
  const tasks = tasksForDate(date).filter(t=>calFilterSet[t.type || 'tarea']);
  if(tasks.length === 0){
    dayModalList.innerHTML = '<p style="color:var(--muted);font-size:13px;margin:0">Sin actividades para este día.</p>';
  } else {
    dayModalList.innerHTML = tasks.map(t=>{
      const key = t.type || 'tarea';
      const doneCls = t.status === 'done' ? 'style="opacity:.7;text-decoration:line-through"' : '';
      return `<div class="reminder-item" data-modal-task="${t.id}">
        <span class="ri-tag ${key === 'examen' ? 'exam' : (key==='entrega' ? 'soon' : '')}">${TYPE_LABELS[key]}</span>
        <span class="ri-title" ${doneCls}>${escapeHtml(t.title)}</span>
        <span class="ri-meta">${escapeHtml(t.subject||'')}</span>
      </div>`;
    }).join('');
    dayModalList.querySelectorAll('[data-modal-task]').forEach(el=>{
      el.addEventListener('click', ()=>{
        const id = el.dataset.modalTask;
        closeDayModal();
        focusTaskCard(id);
      });
    });
  }
  dayModal.classList.add('open');
}
function closeDayModal(){ dayModal.classList.remove('open'); dayModalDate=null; }
dayModalClose.addEventListener('click', closeDayModal);
dayModal.addEventListener('click', e=>{ if(e.target === dayModal) closeDayModal(); });
dayModalAdd.addEventListener('click', ()=>{
  const date = dayModalDate;
  closeDayModal();
  openTaskForm(date);
});
calPrev.addEventListener('click', ()=>{ calCurrent = new Date(calCurrent.getFullYear(), calCurrent.getMonth()-1, 1); renderCalendar(); });
calNext.addEventListener('click', ()=>{ calCurrent = new Date(calCurrent.getFullYear(), calCurrent.getMonth()+1, 1); renderCalendar(); });
calToday.addEventListener('click', ()=>{ calCurrent = new Date(); renderCalendar(); });
calFilters.querySelectorAll('.cal-filter').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const type = btn.dataset.type;
    if(type === 'all'){
      const allOn = Object.values(calFilterSet).every(v=>v);
      if(allOn){
        Object.keys(calFilterSet).forEach(k=>calFilterSet[k] = false);
        calFilters.querySelectorAll('.cal-filter').forEach(b=>b.classList.remove('active'));
      } else {
        Object.keys(calFilterSet).forEach(k=>calFilterSet[k] = true);
        calFilters.querySelectorAll('.cal-filter').forEach(b=>b.classList.add('active'));
      }
    } else {
      calFilterSet[type] = !calFilterSet[type];
      btn.classList.toggle('active', calFilterSet[type]);
      const allBtn = calFilters.querySelector('[data-type="all"]');
      allBtn.classList.toggle('active', Object.values(calFilterSet).every(v=>v));
    }
    renderCalendar();
  });
});

/* ========== ESTADÍSTICAS + DOUGHNUT ========== */
const donutCanvas = document.getElementById('donutCanvas');
const donutPct = document.getElementById('donutPct');
const donutLbl = document.getElementById('donutLbl');
const donutLegend = document.getElementById('donutLegend');
function readColors(){
  const s = getComputedStyle(document.body);
  return {
    todo:  s.getPropertyValue('--accent').trim()  || '#7c5cff',
    doing: s.getPropertyValue('--accent2').trim() || '#22d3ee',
    done:  s.getPropertyValue('--danger').trim()  || '#ff5c7a',
    muted: s.getPropertyValue('--muted').trim()   || '#9aa0c3',
    text:  s.getPropertyValue('--text').trim()    || '#e8eaf6',
    border:s.getPropertyValue('--border').trim()  || '#262b45',
    bg:    s.getPropertyValue('--bg').trim()      || '#0f1220'
  };
}
function renderStats(){
  const todo  = state.tasks.filter(t=>t.status==='todo').length;
  const doing = state.tasks.filter(t=>t.status==='doing').length;
  const done  = state.tasks.filter(t=>t.status==='done').length;
  const total = state.tasks.length;
  document.getElementById('statTodo').textContent = todo;
  document.getElementById('statDoing').textContent = doing;
  document.getElementById('statDone').textContent = done;
  document.getElementById('statTotal').textContent = total;
  const pct = total === 0 ? 0 : Math.round((done/total)*100);
  donutPct.textContent = pct + '%';
  donutLbl.textContent = total === 0 ? 'Sin tareas' : 'Terminadas';
  const colors = readColors();
  const items = [
    { key:'todo',  name:'Pendiente',  count:todo,  color:colors.todo  },
    { key:'doing', name:'En proceso', count:doing, color:colors.doing },
    { key:'done',  name:'Terminado',  count:done,  color:colors.done  }
  ];
  donutLegend.innerHTML = items.map(it=>`
    <div class="legend-item">
      <span class="legend-dot" style="background:${it.color}"></span>
      <span class="name">${it.name}</span>
      <span class="count">${it.count}</span>
    </div>
  `).join('') + (total===0
    ? `<div class="donut-empty">Aún no hay tareas. Añade una para ver tu progreso.</div>` : '');
  drawDonut({ todo, doing, done, total }, colors);
}
function drawDonut(counts, colors){
  const c = donutCanvas;
  const box = c.parentElement;
  const dpr = window.devicePixelRatio || 1;
  const rect = box.getBoundingClientRect();
  const size = Math.max(100, Math.floor(Math.min(rect.width, rect.height)));
  c.width = size * dpr; c.height = size * dpr;
  c.style.width = size + 'px'; c.style.height = size + 'px';
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,size,size);
  const cx = size/2, cy = size/2;
  const radius = size * 0.38;
  const lineWidth = size * 0.14;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI*2);
  ctx.strokeStyle = colors.border; ctx.lineWidth = lineWidth; ctx.stroke();
  const total = counts.total;
  if(total === 0) return;
  const segments = [
    { value: counts.todo,  color: colors.todo  },
    { value: counts.doing, color: colors.doing },
    { value: counts.done,  color: colors.done  }
  ].filter(s=>s.value>0);
  let start = -Math.PI/2; const gap = 0.02;
  segments.forEach(seg=>{
    const angle = (seg.value/total)*Math.PI*2;
    const end = start + angle;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start+gap/2, end-gap/2);
    ctx.strokeStyle = seg.color; ctx.lineWidth = lineWidth; ctx.lineCap='butt';
    ctx.stroke();
    start = end;
  });
}

/* ========== TEMA, ACENTOS, DENSIDAD, REDUCIR ANIMACIONES ========== */
function applyTheme(){
  document.documentElement.setAttribute('data-theme',
    state.settings.theme==='dark'?'dark':'light');
  document.documentElement.style.setProperty('--accent', state.settings.accent || '#7c5cff');
  document.documentElement.style.setProperty('--accent2', state.settings.accent2 || '#22d3ee');
  document.body.classList.toggle('compact', !!state.settings.compact);
  document.body.classList.toggle('reduce-motion', !!state.settings.reduceMotion);
  updateHeaderGreeting();
}
function toggleTheme(){
  state.settings.theme = state.settings.theme==='dark'?'light':'dark';
  applyTheme(); save(); renderStats();
}
function updateHeaderGreeting(){
  const el = document.getElementById('headerGreeting');
  if(!el) return;
  if(state.settings.greetingHeader && state.profile.name){
    el.textContent = ` · Hola, ${state.profile.name}`;
  } else {
    el.textContent = '';
  }
}

/* ========== SPLASH REUTILIZABLE ========== */
function replaySplash(){
  if(document.getElementById('splash')) return;
  document.body.classList.add('splash-active');
  const splash = document.createElement('div');
  splash.id = 'splash';
  splash.setAttribute('role','status');
  splash.setAttribute('aria-label','Bienvenida');
  splash.innerHTML = `
    <div class="splash-icon" aria-hidden="true">📚</div>
    <h1 class="splash-title">Study · Tareas</h1>
    <p class="splash-sub">Ordena tus tareas</p>
    <p class="splash-note">Hecho para el día a día escolar</p>`;
  document.body.appendChild(splash);
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = ()=>{
    document.body.classList.remove('splash-active');
    splash.classList.add('leaving');
    setTimeout(()=>{ if(splash.parentNode) splash.parentNode.removeChild(splash); }, 520);
  };
  if(reduce || state.settings.reduceMotion){ requestAnimationFrame(finish); return; }
  const autoTimer = setTimeout(finish, 2150);
  const skip = ()=>{ clearTimeout(autoTimer); finish(); };
  splash.addEventListener('click', skip, { once:true });
  document.addEventListener('keydown', function onKey(e){
    if(e.key === 'Escape'){ document.removeEventListener('keydown', onKey); skip(); }
  });
}

/* ========== AJUSTES ========== */
const settingsBtn = document.getElementById('settingsBtn');
const settingsPopover = document.getElementById('settingsPopover');
const settingsClose = document.getElementById('settingsClose');
const settingsBack = document.getElementById('settingsBack');
const settingsTitle = document.getElementById('settingsTitle');
const settingsContent = document.getElementById('settingsContent');
const scrollIndicator = document.getElementById('scrollIndicator');
let settingsOpen = false;
let currentSettingsScreen = 'main';

/* ✅ FIX 1: cortar la propagación de cualquier click dentro del popover */
settingsPopover.addEventListener('click', e => e.stopPropagation());

const SETTINGS_ITEMS = [
  { id:'appearance',    title:'Apariencia',           sub:'Temas, colores y modo oscuro.',
    ic:'<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/><path d="M12 3v18"/></svg>' },
  { id:'notifications', title:'Notificaciones',       sub:'Recordatorios y avisos.',
    ic:'<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9z"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>' },
  { id:'subjects',      title:'Materias',             sub:'Agregar, editar y organizar asignaturas.',
    ic:'<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' },
  { id:'organization',  title:'Organización',         sub:'Inicio de semana, orden de los tableros y preferencias del horario.',
    ic:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/></svg>' },
  { id:'profile',       title:'Perfil de estudiante', sub:'Nombre, curso y objetivos académicos.',
    ic:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>' },
  { id:'about',         title:'Acerca de Study',      sub:'Versión, desarrollador y propósito educativo.',
    ic:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>' }
];

function openSettingsPopover(){
  settingsOpen = true;
  settingsPopover.classList.add('open');
  settingsPopover.setAttribute('aria-hidden','false');
  settingsBtn.setAttribute('aria-expanded','true');
  renderSettingsView('main');
  updateNotifUI();
}
function closeSettingsPopover(){
  settingsOpen = false;
  settingsPopover.classList.remove('open');
  settingsPopover.setAttribute('aria-hidden','true');
  settingsBtn.setAttribute('aria-expanded','false');
}
settingsBtn.addEventListener('click', e=>{
  e.preventDefault();
  e.stopPropagation();
  if(settingsOpen) closeSettingsPopover(); else openSettingsPopover();
});
settingsClose.addEventListener('click', e=>{
  e.preventDefault();
  e.stopPropagation();
  closeSettingsPopover();
});
document.addEventListener('click', e=>{
  if(!settingsOpen) return;
  /* ✅ FIX 3: composedPath() + contains() */
  const path = (typeof e.composedPath === 'function') ? e.composedPath() : [];
  if(path.includes(settingsPopover) || path.includes(settingsBtn)) return;
  if(settingsPopover.contains(e.target) || settingsBtn.contains(e.target)) return;
  closeSettingsPopover();
});
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && settingsOpen) closeSettingsPopover();
});
settingsBack.addEventListener('click', e=>{
  e.preventDefault();
  e.stopPropagation();
  renderSettingsView('main');
});

function renderSettingsView(view){
  /* ✅ FIX 4: estado explícito */
  currentSettingsScreen = view;
  settingsContent.innerHTML = '';
  if(view === 'main'){
    settingsTitle.textContent = '⚙️ Ajustes';
    settingsBack.classList.remove('show');
    renderMainList();
  } else {
    const item = SETTINGS_ITEMS.find(i=>i.id===view);
    settingsTitle.textContent = item ? item.title : 'Ajustes';
    settingsBack.classList.add('show');
    switch(view){
      case 'appearance':    renderAppearance(); break;
      case 'notifications': renderNotifications(); break;
      case 'subjects':      renderSubjects(); break;
      case 'organization':  renderOrganization(); break;
      case 'profile':       renderProfile(); break;
      case 'about':         renderAbout(); break;
    }
  }
  updateScrollIndicator();
}

function renderMainList(){
  const list = document.createElement('div');
  list.className = 'sp-list';
  SETTINGS_ITEMS.forEach(item=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-item';
    btn.dataset.view = item.id;
    btn.innerHTML = `
      <span class="sp-ic">${item.ic}</span>
      <span class="sp-tx">
        <span class="sp-title">${escapeHtml(item.title)}</span>
        <span class="sp-sub">${escapeHtml(item.sub)}</span>
      </span>
      <span class="sp-chev">›</span>`;
    /* ✅ FIX 2: preventDefault + stopPropagation en cada fila */
    btn.addEventListener('click', (e)=>{
      e.preventDefault();
      e.stopPropagation();
      renderSettingsView(item.id);
    });
    list.appendChild(btn);
  });
  settingsContent.appendChild(list);

  const dangerWrap = document.createElement('div');
  dangerWrap.className = 'sp-danger-wrap';
  const dangerBtn = document.createElement('button');
  dangerBtn.type = 'button';
  dangerBtn.className = 'sp-danger';
  dangerBtn.id = 'factoryResetBtn';
  dangerBtn.textContent = '🗑️ Restablecer de fábrica';
  dangerBtn.addEventListener('click', (e)=>{
    e.preventDefault();
    e.stopPropagation();
    closeSettingsPopover();
    resetModal.classList.add('open');
  });
  dangerWrap.appendChild(dangerBtn);
  settingsContent.appendChild(dangerWrap);
}

function updateScrollIndicator(){
  const hasOverflow = settingsPopover.scrollHeight > settingsPopover.clientHeight + 4;
  const atBottom = settingsPopover.scrollTop + settingsPopover.clientHeight >= settingsPopover.scrollHeight - 4;
  scrollIndicator.classList.toggle('show', hasOverflow && !atBottom && settingsOpen);
}
settingsPopover.addEventListener('scroll', updateScrollIndicator);
scrollIndicator.addEventListener('click', (e)=>{
  e.preventDefault();
  e.stopPropagation();
  settingsPopover.scrollTo({ top: settingsPopover.scrollHeight, behavior:'smooth' });
});

/* -------- Apariencia -------- */
function renderAppearance(){
  const body = document.createElement('div');
  body.className = 'sp-body';
  const isDark = state.settings.theme === 'dark';
  body.innerHTML = `
    <div class="sp-row">
      <div>
        <div class="sp-label">Tema</div>
        <div class="sp-sub">${isDark?'Modo oscuro':'Modo claro'}</div>
      </div>
      <div class="sp-toggle ${isDark?'on':''}" id="subThemeToggle" role="switch" aria-checked="${isDark}" tabindex="0"></div>
    </div>
    <div class="sp-row" style="flex-direction:column;align-items:stretch;gap:6px">
      <div><div class="sp-label">Paleta de acento</div><div class="sp-sub">Elige un preajuste o personaliza</div></div>
      <div class="palette-row" id="paletteRow"></div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px">
        <label style="font-size:11px;color:var(--muted)">Principal</label>
        <input type="color" id="subAccent" value="${state.settings.accent}" style="width:44px;height:32px;padding:0;border-radius:10px;border:1px solid var(--border);background:transparent">
        <label style="font-size:11px;color:var(--muted)">Secundario</label>
        <input type="color" id="subAccent2" value="${state.settings.accent2}" style="width:44px;height:32px;padding:0;border-radius:10px;border:1px solid var(--border);background:transparent">
      </div>
    </div>
    <div class="sp-row" style="flex-direction:column;align-items:stretch;gap:6px">
      <div><div class="sp-label">Vista previa mini</div><div class="sp-sub">Colores aplicados en vivo</div></div>
      <div class="mini-preview">
        <span class="mp-btn">Botón</span>
        <span class="mp-tag">Etiqueta</span>
        <span class="mp-circle"></span>
      </div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Densidad compacta</div><div class="sp-sub">Menos padding en móvil</div></div>
      <div class="sp-toggle ${state.settings.compact?'on':''}" id="subCompact" role="switch" aria-checked="${state.settings.compact}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Reducir animaciones</div><div class="sp-sub">Respeta prefers-reduced-motion</div></div>
      <div class="sp-toggle ${state.settings.reduceMotion?'on':''}" id="subReduceMotion" role="switch" aria-checked="${state.settings.reduceMotion}" tabindex="0"></div>
    </div>
  `;
  settingsContent.appendChild(body);

  const paletteRow = body.querySelector('#paletteRow');
  ACCENT_PALETTES.forEach(p=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'palette-btn' + (state.settings.accentPalette===p.id?' active':'');
    b.innerHTML = `<span class="palette-swatch"><span style="background:${p.swatch[0]}"></span><span style="background:${p.swatch[1]}"></span></span>${escapeHtml(p.name)}`;
    b.addEventListener('click', (e)=>{
      e.preventDefault(); e.stopPropagation();
      state.settings.accentPalette = p.id;
      state.settings.accent = p.accent;
      state.settings.accent2 = p.accent2;
      save(); applyTheme();
      renderAppearance();
    });
    paletteRow.appendChild(b);
  });

  const tg = body.querySelector('#subThemeToggle');
  tg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    toggleTheme(); renderAppearance();
  });
  tg.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); tg.click(); } });

  body.querySelector('#subAccent').addEventListener('input', e=>{
    state.settings.accent = e.target.value;
    state.settings.accentPalette = 'custom';
    applyTheme(); save();
  });
  body.querySelector('#subAccent2').addEventListener('input', e=>{
    state.settings.accent2 = e.target.value;
    state.settings.accentPalette = 'custom';
    applyTheme(); save();
  });
  const cTg = body.querySelector('#subCompact');
  cTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.compact = !state.settings.compact;
    save(); applyTheme(); renderAppearance();
  });
  const rmTg = body.querySelector('#subReduceMotion');
  rmTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.reduceMotion = !state.settings.reduceMotion;
    save(); applyTheme(); renderAppearance();
  });
}

/* -------- Notificaciones -------- */
function renderNotifications(){
  const perm = notifPermission();
  const enabled = !!state.settings.notificationsEnabled && perm === 'granted';
  const body = document.createElement('div');
  body.className = 'sp-body';
  body.innerHTML = `
    <div class="sp-row">
      <div><div class="sp-label">Avisos</div><div class="sp-sub">${enabled?'Activados':'Sin activar'}</div></div>
      <div class="sp-toggle ${enabled?'on':''}" id="subNotifToggle" role="switch" aria-checked="${enabled}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Estado del permiso:</div></div>
      <span class="sp-state ${perm==='granted'?'granted':'denied'}" id="subNotifState">${perm==='granted'?'Concedido':'Denegado'}</span>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Recordatorios pendientes</div><div class="sp-sub">Ver tareas atrasadas y próximas</div></div>
      <button type="button" class="sp-btn" id="subOpenReminders">Abrir</button>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Anticipación del aviso</div><div class="sp-sub">Cuándo avisar antes de vencer</div></div>
      <select id="subNotifLead" class="sp-select" style="width:auto">
        <option value="sameDay" ${state.settings.notifLead==='sameDay'?'selected':''}>Mismo día</option>
        <option value="24h" ${state.settings.notifLead==='24h'?'selected':''}>24 h antes</option>
      </select>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Avisar solo exámenes y entregas</div><div class="sp-sub">Filtra las notificaciones</div></div>
      <div class="sp-toggle ${state.settings.onlyExamsDeliveries?'on':''}" id="subOnlyExams" role="switch" aria-checked="${state.settings.onlyExamsDeliveries}" tabindex="0"></div>
    </div>
  `;
  settingsContent.appendChild(body);
  const tg = body.querySelector('#subNotifToggle');
  tg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    const isOn = !!state.settings.notificationsEnabled && notifPermission() === 'granted';
    if(isOn) disableNotifications(); else requestAndEnableNotifications();
    renderNotifications();
  });
  tg.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); tg.click(); } });
  body.querySelector('#subOpenReminders').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    closeSettingsPopover();
    const { late, soon, exams } = classifyReminders();
    renderReminderList([...late, ...soon, ...exams]);
    reminderList.classList.add('open');
    toggleReminderList.textContent = 'Ocultar lista';
    reminderBanner.scrollIntoView({behavior:'smooth', block:'start'});
  });
  body.querySelector('#subNotifLead').addEventListener('change', e=>{
    state.settings.notifLead = e.target.value;
    save();
  });
  const oeTg = body.querySelector('#subOnlyExams');
  oeTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.onlyExamsDeliveries = !state.settings.onlyExamsDeliveries;
    save(); renderNotifications();
  });
}

/* -------- Materias -------- */
function renderSubjects(){
  const body = document.createElement('div');
  body.className = 'sp-body';
  body.innerHTML = `
    <div class="sp-sub" style="margin-bottom:8px">Materias base y personalizadas disponibles en el horario y las tareas.</div>
    <div class="subjects-list" id="subjectsList"></div>
    <div class="subject-add">
      <input type="text" id="newSubjectInput" class="sp-input" placeholder="Nueva materia...">
      <button type="button" class="sp-btn" id="addSubjectBtn">Añadir</button>
    </div>
    <div class="sp-row" style="margin-top:10px">
      <div><div class="sp-label">Limpiar materias no asignadas</div><div class="sp-sub">Elimina personalizadas que no están en el horario</div></div>
      <button type="button" class="sp-btn" id="cleanUnusedBtn">Limpiar</button>
    </div>
  `;
  settingsContent.appendChild(body);
  const listEl = body.querySelector('#subjectsList');
  function renderList(){
    const opts = getSubjectOptions(true);
    listEl.innerHTML = opts.map(s=>{
      const meta = state.subjectMeta[s] || {};
      const hidden = !!meta.hidden;
      const color = meta.color || '#7c5cff';
      return `<div class="subject-item ${hidden?'hidden-subject':''}">
        <div class="s-left">
          <input type="color" class="s-color" data-color="${escapeHtml(s)}" value="${color}" title="Color de la materia">
          <span class="s-name">${escapeHtml(s)}</span>
        </div>
        <div class="s-actions">
          <button type="button" class="s-btn" data-hide="${escapeHtml(s)}">${hidden?'Mostrar':'Ocultar'}</button>
          <button type="button" class="s-btn" data-rename="${escapeHtml(s)}">Renombrar</button>
          <button type="button" class="s-btn del" data-del="${escapeHtml(s)}" aria-label="Eliminar ${escapeHtml(s)}">✕</button>
        </div>
      </div>`;
    }).join('') || '<div class="sp-sub">Sin materias</div>';
    listEl.querySelectorAll('[data-hide]').forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        e.preventDefault(); e.stopPropagation();
        const s = btn.dataset.hide;
        state.subjectMeta[s] = state.subjectMeta[s] || {};
        state.subjectMeta[s].hidden = !state.subjectMeta[s].hidden;
        save(); refreshSubjectSelects(); renderSubjects();
      });
    });
    listEl.querySelectorAll('[data-rename]').forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        e.preventDefault(); e.stopPropagation();
        const oldName = btn.dataset.rename;
        const newName = prompt('Nuevo nombre para la materia:', oldName);
        if(!newName || !newName.trim() || newName.trim() === oldName) return;
        const nn = newName.trim();
        const meta = {...(state.subjectMeta[oldName]||{})};
        delete state.subjectMeta[oldName];
        state.subjectMeta[nn] = meta;
        if(BASE_SUBJECTS.includes(oldName)){
          if(!state.customSubjects.includes(nn)) state.customSubjects.push(nn);
          state.subjectMeta[oldName] = {...(state.subjectMeta[oldName]||{}), hidden:true};
        } else {
          const idx = state.customSubjects.indexOf(oldName);
          if(idx >= 0) state.customSubjects[idx] = nn;
        }
        state.tasks.forEach(t=>{ if(t.subject === oldName) t.subject = nn; });
        if(state.schedule){
          DAYS.forEach(d=>{
            PERIODS.forEach(p=>{
              if(state.schedule[d] && state.schedule[d][p] === oldName) state.schedule[d][p] = nn;
            });
          });
        }
        save(); refreshSubjectSelects(); renderAll(); renderSubjects();
        showToast('Materia renombrada', '✏️');
      });
    });
    listEl.querySelectorAll('[data-del]').forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        e.preventDefault(); e.stopPropagation();
        const s = btn.dataset.del;
        if(BASE_SUBJECTS.includes(s)){
          state.subjectMeta[s] = state.subjectMeta[s] || {};
          state.subjectMeta[s].hidden = true;
        } else {
          state.customSubjects = state.customSubjects.filter(x=>x!==s);
          delete state.subjectMeta[s];
        }
        save(); refreshSubjectSelects(); renderSubjects();
        showToast('Materia eliminada', '🗑️');
      });
    });
    listEl.querySelectorAll('[data-color]').forEach(inp=>{
      inp.addEventListener('input', ()=>{
        const s = inp.dataset.color;
        state.subjectMeta[s] = state.subjectMeta[s] || {};
        state.subjectMeta[s].color = inp.value;
        save(); renderTasks();
      });
    });
  }
  renderList();
  body.querySelector('#addSubjectBtn').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    const inp = body.querySelector('#newSubjectInput');
    const val = (inp.value || '').trim();
    if(!val){ showToast('Escribe el nombre de la materia', '⚠️'); return; }
    if(BASE_SUBJECTS.includes(val) || (state.customSubjects||[]).includes(val)){
      showToast('Esa materia ya existe', 'ℹ️'); return;
    }
    state.customSubjects = [...(state.customSubjects||[]), val];
    save(); refreshSubjectSelects();
    inp.value = '';
    renderSubjects();
    showToast('Materia añadida', '✅');
  });
  body.querySelector('#cleanUnusedBtn').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    const used = new Set();
    if(state.schedule){
      DAYS.forEach(d=>PERIODS.forEach(p=>{
        const v = state.schedule[d] && state.schedule[d][p];
        if(v) used.add(v);
      }));
    }
    state.tasks.forEach(t=>{ if(t.subject) used.add(t.subject); });
    const before = state.customSubjects.length;
    state.customSubjects = state.customSubjects.filter(s=>used.has(s));
    const removed = before - state.customSubjects.length;
    save(); refreshSubjectSelects(); renderSubjects();
    showToast(removed > 0 ? `${removed} materia(s) eliminada(s)` : 'No hay materias sin asignar', '🧹');
  });
}

/* -------- Organización -------- */
function renderOrganization(){
  const body = document.createElement('div');
  body.className = 'sp-body';
  body.innerHTML = `
    <div class="sp-row">
      <div><div class="sp-label">Orden de los tableros</div><div class="sp-sub">Arrastra para reordenar las secciones</div></div>
      <button type="button" class="sp-btn" id="subOpenOrder">Abrir</button>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Inicio de semana</div><div class="sp-sub">Primer día de la semana</div></div>
      <select id="subWeekStart" class="sp-select" style="width:auto">
        <option value="0" ${state.settings.weekStart===0?'selected':''}>Lunes</option>
        <option value="6" ${state.settings.weekStart===6?'selected':''}>Domingo</option>
      </select>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Vista por pestañas (Lun–Vie)</div><div class="sp-sub">Mostrar pestañas por día en el horario</div></div>
      <div class="sp-toggle ${state.settings.scheduleTabs?'on':''}" id="subTabsToggle" role="switch" aria-checked="${state.settings.scheduleTabs}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Franja de recreo</div><div class="sp-sub">Mostrar recreo entre bloques del horario</div></div>
      <div class="sp-toggle ${state.settings.scheduleRecess?'on':''}" id="subRecessToggle" role="switch" aria-checked="${state.settings.scheduleRecess}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Autocompletado de pares</div><div class="sp-sub">1→2, 3→4, 5→6 (7 independiente)</div></div>
      <div class="sp-toggle ${state.settings.autoPair?'on':''}" id="subAutoPairToggle" role="switch" aria-checked="${state.settings.autoPair}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Interruptor "¿Es para esta semana?"</div><div class="sp-sub">Estado por defecto en el formulario</div></div>
      <select id="subWeekToggleDefault" class="sp-select" style="width:auto">
        <option value="off" ${!state.settings.weekToggleDefault?'selected':''}>Desactivado</option>
        <option value="on" ${state.settings.weekToggleDefault?'selected':''}>Activado</option>
      </select>
    </div>
  `;
  settingsContent.appendChild(body);
  body.querySelector('#subOpenOrder').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    closeSettingsPopover(); openOrderModal();
  });
  body.querySelector('#subWeekStart').addEventListener('change', e=>{
    state.settings.weekStart = parseInt(e.target.value, 10);
    save(); renderCalendar();
  });
  const tabsTg = body.querySelector('#subTabsToggle');
  tabsTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.scheduleTabs = !state.settings.scheduleTabs;
    save(); renderScheduleView(); renderOrganization();
  });
  const recTg = body.querySelector('#subRecessToggle');
  recTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.scheduleRecess = !state.settings.scheduleRecess;
    save(); renderScheduleView(); renderOrganization();
  });
  const pairTg = body.querySelector('#subAutoPairToggle');
  pairTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.autoPair = !state.settings.autoPair;
    save(); renderOrganization();
  });
  body.querySelector('#subWeekToggleDefault').addEventListener('change', e=>{
    state.settings.weekToggleDefault = e.target.value === 'on';
    save();
  });
}

/* -------- Perfil de estudiante -------- */
function renderProfile(){
  const body = document.createElement('div');
  body.className = 'sp-body';
  body.innerHTML = `
    <div class="sp-field">
      <label>Nombre</label>
      <input type="text" id="profileName" class="sp-input" placeholder="Tu nombre" value="${escapeHtml(state.profile.name||'')}">
    </div>
    <div class="sp-field">
      <label>Curso / Grado</label>
      <input type="text" id="profileCourse" class="sp-input" placeholder="Ej. 6to grado" value="${escapeHtml(state.profile.course||'')}">
    </div>
    <div class="sp-field">
      <label>Meta corta del trimestre</label>
      <textarea id="profileGoal" class="sp-input" rows="2" placeholder="Ej. Mejorar en matemáticas">${escapeHtml(state.profile.goal||'')}</textarea>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Saludo en el header</div><div class="sp-sub">Mostrar "Hola, {nombre}" junto al título</div></div>
      <div class="sp-toggle ${state.settings.greetingHeader?'on':''}" id="subGreetingToggle" role="switch" aria-checked="${state.settings.greetingHeader}" tabindex="0"></div>
    </div>
    <div class="sp-row">
      <div><div class="sp-label">Formato de fecha</div><div class="sp-sub">Cómo se muestran las fechas</div></div>
      <select id="subDateFormat" class="sp-select" style="width:auto">
        <option value="short" ${state.settings.dateFormat==='short'?'selected':''}>Corto (Mié 30 de dic)</option>
        <option value="long" ${state.settings.dateFormat==='long'?'selected':''}>Largo (Miércoles 30 de diciembre)</option>
        <option value="iso" ${state.settings.dateFormat==='iso'?'selected':''}>ISO (2027-12-30)</option>
      </select>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:8px">
      <button type="button" class="sp-btn" id="profileSave">Guardar</button>
    </div>
  `;
  settingsContent.appendChild(body);
  const gTg = body.querySelector('#subGreetingToggle');
  gTg.addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.settings.greetingHeader = !state.settings.greetingHeader;
    save(); updateHeaderGreeting(); renderProfile();
  });
  body.querySelector('#subDateFormat').addEventListener('change', e=>{
    state.settings.dateFormat = e.target.value;
    save(); refreshAllWeekPreviews();
  });
  body.querySelector('#profileSave').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    state.profile.name = body.querySelector('#profileName').value.trim();
    state.profile.course = body.querySelector('#profileCourse').value.trim();
    state.profile.goal = body.querySelector('#profileGoal').value.trim();
    save(); updateHeaderGreeting();
    showToast('Perfil guardado', '👤');
  });
}

/* -------- Acerca de Study -------- */
function renderAbout(){
  const body = document.createElement('div');
  body.className = 'sp-body';
  body.innerHTML = `
    <div class="sp-row"><div><div class="sp-label">📚 Study · Tareas</div><div class="sp-sub">Organizador escolar offline</div></div></div>
    <div class="sp-row"><div><div class="sp-label">Versión</div><div class="sp-sub">2.0</div></div></div>
    <div class="sp-row"><div><div class="sp-label">Créditos</div><div class="sp-sub">Desarrollado por : F. Daniel Flores R.</div></div></div>
    <div class="sp-row"><div><div class="sp-label">Propósito educativo</div><div class="sp-sub">Ayudar a estudiantes a organizar tareas, horarios, exámenes y recordatorios sin necesidad de conexión a internet ni cuentas.</div></div></div>
    <div class="sp-row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
      <button type="button" class="sp-btn" id="subReplayIntro">▶ Reproducir intro</button>
      <button type="button" class="sp-btn" id="subGuide">📖 Guía rápida</button>
    </div>
    <div id="guideBox" class="sp-sub" style="display:none;margin-top:8px;line-height:1.5"></div>
  `;
  settingsContent.appendChild(body);
  body.querySelector('#subReplayIntro').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    closeSettingsPopover();
    replaySplash();
  });
  body.querySelector('#subGuide').addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    const gb = body.querySelector('#guideBox');
    if(gb.style.display === 'none' || !gb.style.display){
      gb.style.display = 'block';
      gb.innerHTML = `
        <b>Guía rápida:</b><br>
        1. Agrega tareas con materia, nombre, descripción y fecha opcional.<br>
        2. Usa el interruptor "Para esta semana" para asignar la próxima clase según tu horario.<br>
        3. Arrastra tarjetas entre Pendiente, En proceso y Terminado.<br>
        4. El calendario muestra las tareas con fecha; usa los filtros por tipo.<br>
        5. Ajusta el horario semanal y el orden de los tableros desde Ajustes.
      `;
    } else {
      gb.style.display = 'none';
    }
  });
}

/* ========== MODAL "ORDEN DE LOS TABLEROS" ========== */
const orderModal = document.getElementById('orderModal');
const orderRows = document.getElementById('orderRows');
const orderResetBtn = document.getElementById('orderResetBtn');
const orderCancelBtn = document.getElementById('orderCancelBtn');
const orderDoneBtn = document.getElementById('orderDoneBtn');
let orderDraft = null;
let dragState = null;

function openOrderModal(){
  orderDraft = (Array.isArray(sectionOrder) && sectionOrder.length === 4)
    ? [...sectionOrder] : [...DEFAULT_ORDER];
  renderOrderRows();
  orderModal.classList.add('open');
}
function closeOrderModal(){
  orderModal.classList.remove('open');
  orderDraft = null;
  cleanupDragArtifacts();
}
function renderOrderRows(){
  orderRows.innerHTML = orderDraft.map(id=>`
    <div class="order-row" data-id="${id}">
      <span class="grip" aria-hidden="true">⠿</span>
      <span class="order-label">${escapeHtml(SECTION_LABELS[id] || id)}</span>
    </div>
  `).join('');
  attachOrderDrag();
}
function cleanupDragArtifacts(){
  if(!dragState) return;
  const { ghost, placeholder, pointerMove, pointerUp } = dragState;
  document.removeEventListener('pointermove', pointerMove);
  document.removeEventListener('pointerup', pointerUp);
  document.removeEventListener('pointercancel', pointerUp);
  if(ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
  if(placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
  document.body.classList.remove('dragging-order');
  dragState = null;
}
function attachOrderDrag(){
  orderRows.querySelectorAll('.order-row').forEach(row=>{
    const grip = row.querySelector('.grip');
    if(!grip) return;
    grip.addEventListener('pointerdown', (e)=>{
      if(e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      startOrderDrag(row, e);
    });
  });
}
function startOrderDrag(row, downEvent){
  cleanupDragArtifacts();
  const startRect = row.getBoundingClientRect();
  const offsetY = downEvent.clientY - startRect.top;
  const rowHeight = startRect.height;
  const placeholder = document.createElement('div');
  placeholder.className = 'order-row placeholder';
  placeholder.style.height = rowHeight + 'px';
  placeholder.style.padding = '0';
  placeholder.style.background = 'transparent';
  placeholder.style.border = '1px dashed var(--accent)';
  placeholder.style.borderRadius = '12px';
  placeholder.style.flex = '0 0 auto';
  row.style.display = 'none';
  orderRows.insertBefore(placeholder, row);
  const ghost = document.createElement('div');
  ghost.className = 'order-ghost';
  ghost.innerHTML = `<span class="grip" aria-hidden="true">⠿</span>
    <span class="order-label">${escapeHtml(SECTION_LABELS[row.dataset.id] || row.dataset.id)}</span>`;
  ghost.style.width = startRect.width + 'px';
  ghost.style.height = startRect.height + 'px';
  document.body.appendChild(ghost);
  document.body.classList.add('dragging-order');
  function positionGhost(clientY){
    const y = clientY - offsetY;
    ghost.style.transform = `translate(${startRect.left}px, ${y}px)`;
  }
  positionGhost(downEvent.clientY);
  function onPointerMove(e){
    positionGhost(e.clientY);
    const ghostRect = ghost.getBoundingClientRect();
    const ghostCenter = ghostRect.top + ghostRect.height/2;
    const candidates = Array.from(orderRows.children).filter(el=> el !== placeholder);
    let target = null;
    for(const c of candidates){
      const r = c.getBoundingClientRect();
      const center = r.top + r.height/2;
      if(ghostCenter < center){ target = c; break; }
    }
    if(target){
      if(placeholder.nextSibling !== target) orderRows.insertBefore(placeholder, target);
    } else {
      if(orderRows.lastChild !== placeholder) orderRows.appendChild(placeholder);
    }
  }
  function onPointerUp(){
    orderRows.insertBefore(row, placeholder);
    placeholder.parentNode.removeChild(placeholder);
    row.style.display = '';
    ghost.parentNode.removeChild(ghost);
    document.body.classList.remove('dragging-order');
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
    orderDraft = Array.from(orderRows.querySelectorAll('.order-row')).map(r=>r.dataset.id);
    dragState = null;
  }
  dragState = { ghost, placeholder, pointerMove: onPointerMove, pointerUp: onPointerUp };
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
}
orderCancelBtn.addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  closeOrderModal();
});
orderModal.addEventListener('click', e=>{
  /* ✅ FIX 5 */
  if(e.target === orderModal) closeOrderModal();
});
orderResetBtn.addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  orderDraft = [...DEFAULT_ORDER];
  cleanupDragArtifacts();
  renderOrderRows();
});
orderDoneBtn.addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  if(!orderDraft || orderDraft.length !== 4) return;
  sectionOrder = [...orderDraft];
  saveOrder();
  applySectionOrder();
  closeOrderModal();
  showToast('Orden actualizado', '↕');
});
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && orderModal.classList.contains('open')) closeOrderModal();
});

/* ========== RESTABLECER DE FÁBRICA ========== */
const resetModal = document.getElementById('resetModal');
const resetCancel = document.getElementById('resetCancel');
const resetConfirm = document.getElementById('resetConfirm');
resetCancel.addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  resetModal.classList.remove('open');
});
resetModal.addEventListener('click', e=>{
  /* ✅ FIX 5 */
  if(e.target === resetModal) resetModal.classList.remove('open');
});
resetConfirm.addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  try{
    Object.keys(localStorage).forEach(k=>{
      if(k === KEY || k === ORDER_KEY || k.startsWith('studyhub') || k.startsWith('study_tareas')) {
        localStorage.removeItem(k);
      }
    });
    localStorage.removeItem(KEY);
    localStorage.removeItem(ORDER_KEY);
    sessionStorage.clear();
  }catch{}
  resetModal.classList.remove('open');
  location.reload();
});

/* ========== SPLASH INICIAL ========== */
const splash = document.getElementById('splash');
let splashFinished = false;
function finishSplash(){
  if(splashFinished) return;
  splashFinished = true;
  document.body.classList.remove('splash-active');
  if(splash){
    splash.classList.add('leaving');
    setTimeout(()=>{ if(splash && splash.parentNode) splash.parentNode.removeChild(splash); }, 520);
  }
  if(!state.schedule){ openScheduleEditor('onboarding'); }
  if(state.settings.notificationsEnabled && notifSupported() && Notification.permission === 'granted'){
    sendDailyNotifications();
  }
  updateNotifUI();
}
function initSplash(){
  if(!splash){
    if(!state.schedule) openScheduleEditor('onboarding');
    updateNotifUI();
    if(state.settings.notificationsEnabled && notifSupported() && Notification.permission === 'granted') sendDailyNotifications();
    return;
  }
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce || state.settings.reduceMotion){ requestAnimationFrame(finishSplash); return; }
  const autoTimer = setTimeout(finishSplash, 2150);
  const skip = ()=>{ clearTimeout(autoTimer); finishSplash(); };
  splash.addEventListener('click', skip, { once:true });
  document.addEventListener('keydown', function onKey(e){
    if(e.key === 'Escape'){ document.removeEventListener('keydown', onKey); skip(); }
  });
}

/* ========== INIT ========== */
function renderAll(){
  applyTheme();
  applySectionOrder();
  refreshSubjectSelects();
  renderScheduleView();
  renderReminders();
  renderCalendar();
  renderTasks();
  renderStats();
  updateNotifUI();
}
renderAll();
window.addEventListener('resize', ()=>renderStats());
if('ResizeObserver' in window){
  const box = document.querySelector('.donut-canvas-box');
  if(box){
    const ro = new ResizeObserver(()=>renderStats());
    ro.observe(box);
  }
}

initSplash();
