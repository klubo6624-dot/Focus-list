// FocusList PWA logic
const qs = (sel)=>document.querySelector(sel);
const qsa = (sel)=>Array.from(document.querySelectorAll(sel));

const STORE_KEY = 'focuslist_v1';
const QUOTES = [
  "Small steps every day lead to big results.",
  "Discipline beats motivation when motivation fades.",
  "Start where you are. Use what you have. Do what you can.",
  "Done is better than perfect.",
  "Focus on the next actionable step."
];

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e)=>{
  e.preventDefault();
  deferredPrompt = e;
});

const state = {
  tasks: [], // {id,title,deadline,done,completedAt}
  goals: [], // {id,title,deadlineUtc,done,completedAt}
  stats: {tasksCompleted:0, goalsCompleted:0, points:0}
};

function save(){
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  render();
}

function load(){
  const raw = localStorage.getItem(STORE_KEY);
  if(raw){
    try {
      const s = JSON.parse(raw);
      Object.assign(state, s);
    } catch(e){ console.error(e); }
  }
  render();
}

function addTask(){
  const title = qs('#task-title').value.trim();
  const deadline = qs('#task-deadline').value;
  if(!title) return;
  const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  state.tasks.push({id,title,deadline,done:false});
  qs('#task-title').value='';
  qs('#task-deadline').value='';
  save();
}

function removeTask(id){
  state.tasks = state.tasks.filter(t=>t.id!==id);
  save();
}

function toggleTask(id){
  const t = state.tasks.find(t=>t.id===id);
  if(!t) return;
  t.done = !t.done;
  if(t.done){
    t.completedAt = Date.now();
    state.stats.tasksCompleted += 1;
    state.stats.points += 5; // task points
    showQuote();
  }
  save();
}

function addGoal(){
  const title = qs('#goal-title').value.trim();
  const days = Number(qs('#goal-days').value);
  if(!title || !days || days < 1 || days > 730) return;
  const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const deadlineUtc = Date.now() + days*24*60*60*1000;
  state.goals.push({id,title,deadlineUtc,done:false});
  qs('#goal-title').value='';
  qs('#goal-days').value='';
  save();
}

function toggleGoal(id){
  const g = state.goals.find(g=>g.id===id);
  if(!g) return;
  g.done = !g.done;
  if(g.done){
    g.completedAt = Date.now();
    state.stats.goalsCompleted += 1;
    state.stats.points += 20; // goal bonus
    showQuote();
  }
  save();
}

function removeGoal(id){
  state.goals = state.goals.filter(g=>g.id!==id);
  save();
}

function fmtCountdown(ms){
  if(!ms || isNaN(ms)) return '—';
  if(ms < 0) return 'overdue';
  const s = Math.floor(ms/1000);
  const d = Math.floor(s/86400);
  const h = Math.floor((s%86400)/3600);
  const m = Math.floor((s%3600)/60);
  const sec = s%60;
  return `${d}d ${h}h ${m}m ${sec}s`;
}

function render(){
  // Stats
  qs('#stat-tasks-completed').textContent = state.stats.tasksCompleted;
  qs('#stat-goals-completed').textContent = state.stats.goalsCompleted;
  qs('#stat-points').textContent = state.stats.points;

  // Tasks
  const tList = qs('#task-list');
  tList.innerHTML='';
  state.tasks.sort((a,b)=> (a.done - b.done) || ((a.deadline||'')>(b.deadline||'')?1:-1));
  state.tasks.forEach(t=>{
    const li = document.createElement('li');
    const left = document.createElement('div');
    left.style.flex='1';

    const title = document.createElement('div');
    title.textContent = t.title;
    if(t.done){ title.style.textDecoration='line-through'; title.style.opacity='0.7'; }

    const meta = document.createElement('div');
    meta.className='meta';
    let pill = '';
    if(t.deadline){
      const ms = new Date(t.deadline).getTime() - Date.now();
      const cls = ms < 0 ? 'danger' : (ms < 24*3600*1000 ? 'warn' : 'ok');
      pill = `<span class="pill ${cls}">${fmtCountdown(ms)}</span>`;
    } else {
      pill = `<span class="pill">no deadline</span>`;
    }
    meta.innerHTML = pill;

    left.appendChild(title);
    left.appendChild(meta);

    const controls = document.createElement('div');
    const btnDone = document.createElement('button');
    btnDone.className='complete-btn';
    btnDone.textContent = t.done ? 'Undo' : 'Done';
    btnDone.onclick = ()=> toggleTask(t.id);

    const btnDel = document.createElement('button');
    btnDel.className='danger-btn';
    btnDel.textContent='Delete';
    btnDel.onclick = ()=> removeTask(t.id);

    controls.appendChild(btnDone);
    controls.appendChild(btnDel);

    li.appendChild(left);
    li.appendChild(controls);
    tList.appendChild(li);
  });
  qs('#task-count').textContent = state.tasks.length;

  // Goals
  const gList = qs('#goal-list');
  gList.innerHTML='';
  state.goals.sort((a,b)=> (a.done - b.done) || (a.deadlineUtc - b.deadlineUtc));
  state.goals.forEach(g=>{
    const li = document.createElement('li');
    const left = document.createElement('div');
    left.style.flex='1';

    const title = document.createElement('div');
    title.textContent = g.title;
    if(g.done){ title.style.textDecoration='line-through'; title.style.opacity='0.7'; }

    const meta = document.createElement('div');
    meta.className='meta';
    const ms = g.deadlineUtc - Date.now();
    const cls = ms < 0 ? 'danger' : (ms < 7*24*3600*1000 ? 'warn' : 'ok');
    meta.innerHTML = `<span class="pill ${cls}">${fmtCountdown(ms)}</span>`;

    left.appendChild(title);
    left.appendChild(meta);

    const controls = document.createElement('div');
    const btnDone = document.createElement('button');
    btnDone.className='complete-btn';
    btnDone.textContent = g.done ? 'Undo' : 'Completed';
    btnDone.onclick = ()=> toggleGoal(g.id);

    const btnDel = document.createElement('button');
    btnDel.className='danger-btn';
    btnDel.textContent='Delete';
    btnDel.onclick = ()=> removeGoal(g.id);

    controls.appendChild(btnDone);
    controls.appendChild(btnDel);

    li.appendChild(left);
    li.appendChild(controls);
    gList.appendChild(li);
  });
  qs('#goal-count').textContent = state.goals.length;
}

function showQuote(){
  const q = QUOTES[Math.floor(Math.random()*QUOTES.length)];
  qs('#quote').textContent = "“"+q+"”";
}

// Tabs
qsa('.tab').forEach(t=> t.addEventListener('click', ()=>{
  qsa('.tab').forEach(x=>x.classList.remove('active'));
  t.classList.add('active');
  const name = t.dataset.tab;
  qsa('main section').forEach(s=> s.classList.add('hidden'));
  qs('#tab-'+name).classList.remove('hidden');
}));

// Buttons
qs('#add-task').addEventListener('click', addTask);
qs('#add-goal').addEventListener('click', addGoal);
qs('#btn-clear').addEventListener('click', ()=>{
  if(confirm('This will erase all FocusList data. Continue?')){
    localStorage.removeItem(STORE_KEY);
    location.reload();
  }
});
qs('#btn-export').addEventListener('click', ()=>{
  const data = localStorage.getItem(STORE_KEY) || JSON.stringify(state);
  const blob = new Blob([data], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'focuslist-backup.json';
  a.click();
});
qs('#file-import').addEventListener('change', (e)=>{
  const f = e.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try {
      const s = JSON.parse(reader.result);
      localStorage.setItem(STORE_KEY, JSON.stringify(s));
      load();
    } catch(err){
      alert('Invalid backup file.');
    }
  };
  reader.readAsText(f);
});
qs('#btn-install').addEventListener('click', async ()=>{
  if(deferredPrompt){
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  } else {
    alert('Use browser menu → Add to Home screen');
  }
});

// live countdowns
setInterval(()=>{
  // re-render countdown sections quickly without rewriting whole list for perf? Keep simple:
  render();
}, 1000);

load();
