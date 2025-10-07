// Smart Study Planner - app.js
const STORAGE_KEY = "smart_study_planner_tasks_v1";
let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

const elements = {
  form: document.getElementById("taskForm"),
  title: document.getElementById("title"),
  subject: document.getElementById("subject"),
  notes: document.getElementById("notes"),
  due: document.getElementById("due"),
  priority: document.getElementById("priority"),
  reminder: document.getElementById("reminder"),
  taskList: document.getElementById("taskList"),
  timeline: document.getElementById("timeline"),
  filterSubject: document.getElementById("filterSubject"),
  filterPriority: document.getElementById("filterPriority"),
  search: document.getElementById("search"),
  exportBtn: document.getElementById("exportBtn"),
  importBtn: document.getElementById("importBtn"),
  clearBtn: document.getElementById("clearBtn"),
  fileinput: document.getElementById("fileinput"),
  addSample: document.getElementById("addSample"),
  listViewBtn: document.getElementById("listViewBtn"),
  timelineViewBtn: document.getElementById("timelineViewBtn"),
  progressFill: document.getElementById("progressFill"),
  progressText: document.getElementById("progressText"),
  themeSelect: document.getElementById("themeSelect"),
};

function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  render();
}

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

function addTask(task){
  tasks.push(task);
  save();
  if(task.reminder) scheduleReminder(task);
}

function updateTask(id, patch){
  tasks = tasks.map(t => t.id === id ? {...t,...patch} : t);
  save();
}

function removeTask(id){
  tasks = tasks.filter(t => t.id !== id);
  save();
}

function render(){
  // populate subject filter
  const subjects = Array.from(new Set(tasks.map(t=>t.subject).filter(Boolean)));
  elements.filterSubject.innerHTML = '<option value="">All Subjects</option>' + subjects.map(s=>`<option>${s}</option>`).join('');
  // filter & search
  const q = elements.search.value.trim().toLowerCase();
  const subjectFilter = elements.filterSubject.value;
  const priorityFilter = elements.filterPriority.value;
  const filtered = tasks.filter(t=>{
    if(subjectFilter && t.subject !== subjectFilter) return false;
    if(priorityFilter && t.priority !== priorityFilter) return false;
    if(q && !(t.title.toLowerCase().includes(q) || (t.notes||'').toLowerCase().includes(q) || (t.subject||'').toLowerCase().includes(q))) return false;
    return true;
  }).sort((a,b)=> new Date(a.due||0) - new Date(b.due||0));

  elements.taskList.innerHTML = filtered.map(t=>taskCard(t)).join('') || '<p>No tasks. Add one!</p>';
  renderTimeline(filtered);
  renderProgress();
}

function taskCard(t){
  const due = t.due ? new Date(t.due).toLocaleString() : "No due date";
  const checked = t.done ? 'style="text-decoration:line-through;opacity:0.7"' : '';
  return `<div class="task">
    <div class="meta">
      <strong ${checked}>${escapeHtml(t.title)}</strong>
      <small>${escapeHtml(t.subject||'')} • ${due} • ${t.priority}</small>
      <div><small>${escapeHtml(t.notes||'')}</small></div>
    </div>
    <div class="actions">
      <button onclick="toggleDone('${t.id}')">${t.done ? 'Undo' : 'Done'}</button>
      <button onclick="editTask('${t.id}')">Edit</button>
      <button onclick="removeTask('${t.id}')">Delete</button>
    </div>
  </div>`;
}

function renderTimeline(list){
  if(!list.length){ elements.timeline.innerHTML = '<p style="color:#666">No timeline items</p>'; return; }
  // Group by date
  const groups = {};
  list.forEach(t=>{
    const day = t.due ? (new Date(t.due)).toLocaleDateString() : 'No Date';
    groups[day] = groups[day] || [];
    groups[day].push(t);
  });
  elements.timeline.innerHTML = Object.entries(groups).map(([day,items])=>{
    return `<div style="margin-bottom:12px"><h4>${day}</h4>${items.map(it=>`<div style="padding:8px;border-radius:6px;border:1px solid #eee;margin:6px 0"><strong>${escapeHtml(it.title)}</strong> <small style="display:block">${escapeHtml(it.subject||'')} • ${it.priority}</small></div>`).join('')}</div>`;
  }).join('');
}

function renderProgress(){
  if(!tasks.length){ elements.progressFill.style.width='0%'; elements.progressText.textContent='0% complete'; return; }
  const done = tasks.filter(t=>t.done).length;
  const pct = Math.round((done / tasks.length) * 100);
  elements.progressFill.style.width = pct + '%';
  elements.progressText.textContent = pct + '% complete';
}

function scheduleReminder(task){
  // request permission if needed
  if(!("Notification" in window)) return;
  if(Notification.permission === "default") Notification.requestPermission();
  if(Notification.permission !== "granted") return;
  if(!task.due) return;
  const ms = new Date(task.due) - Date.now();
  if(ms <= 0) return;
  setTimeout(()=> {
    new Notification("Study Reminder: " + task.title, {body: task.notes || 'Time to study!', icon: 'assets/icon.svg'});
  }, Math.min(ms, 2147483647)); // cap for setTimeout
}

elements.form.addEventListener('submit', e=>{
  e.preventDefault();
  const t = {
    id: uid(),
    title: elements.title.value.trim(),
    subject: elements.subject.value.trim(),
    notes: elements.notes.value.trim(),
    due: elements.due.value || null,
    priority: elements.priority.value,
    reminder: elements.reminder.checked,
    done: false,
    createdAt: new Date().toISOString()
  };
  addTask(t);
  elements.form.reset();
});

elements.addSample.addEventListener('click', ()=>{
  const sample = {id: uid(), title: "Math — Integrals practice", subject: "Math", notes: "Practice integrals and definite integrals (1 hour)", due: new Date(Date.now()+86400000).toISOString(), priority:"High", reminder:true, done:false, createdAt:new Date().toISOString()};
  addTask(sample);
});

elements.search.addEventListener('input', render);
elements.filterSubject.addEventListener('change', render);
elements.filterPriority.addEventListener('change', render);

window.toggleDone = function(id){
  const t = tasks.find(x=>x.id===id);
  if(t) updateTask(id, {done: !t.done});
};

window.editTask = function(id){
  const t = tasks.find(x=>x.id===id);
  if(!t) return alert("Task not found");
  // populate form for editing (simple approach: remove and populate)
  elements.title.value = t.title;
  elements.subject.value = t.subject;
  elements.notes.value = t.notes;
  elements.due.value = t.due ? new Date(t.due).toISOString().slice(0,16) : '';
  elements.priority.value = t.priority;
  elements.reminder.checked = t.reminder;
  removeTask(id);
};

elements.exportBtn.addEventListener('click', ()=>{
  const dataStr = JSON.stringify(tasks, null, 2);
  const blob = new Blob([dataStr], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'smart_study_planner_tasks.json';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
});

elements.importBtn.addEventListener('click', ()=> elements.fileinput.click());
elements.fileinput.addEventListener('change', (e)=>{
  const f = e.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = ()=> {
    try{
      const imported = JSON.parse(reader.result);
      if(Array.isArray(imported)){
        tasks = imported;
        save();
        alert('Imported ' + imported.length + ' tasks');
      } else alert('Invalid file format');
    }catch(err){ alert('Failed to import: ' + err.message) }
  };
  reader.readAsText(f);
});

elements.clearBtn.addEventListener('click', ()=>{
  if(confirm('Clear ALL tasks?')){ tasks = []; save(); }
});

elements.listViewBtn.addEventListener('click', ()=>{
  elements.listViewBtn.classList.add('active');
  elements.timelineViewBtn.classList.remove('active');
  elements.taskList.classList.remove('hidden');
  elements.timeline.classList.add('hidden');
});
elements.timelineViewBtn.addEventListener('click', ()=>{
  elements.timelineViewBtn.classList.add('active');
  elements.listViewBtn.classList.remove('active');
  elements.timeline.classList.remove('hidden');
  elements.taskList.classList.add('hidden');
});

function escapeHtml(s){ if(!s) return ''; return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// initial schedule for existing tasks
tasks.forEach(t=> { if(t.reminder) scheduleReminder(t); });
render();

// Theme switching logic
function setTheme(theme) {
  document.body.classList.remove("theme-default", "theme-light", "theme-dark");
  document.body.classList.add("theme-" + theme);
  localStorage.setItem("smart_study_planner_theme", theme);
}

elements.themeSelect.addEventListener("change", function() {
  setTheme(this.value);
});

// Load theme from localStorage
const savedTheme = localStorage.getItem("smart_study_planner_theme") || "default";
elements.themeSelect.value = savedTheme;
setTheme(savedTheme);
