let savedPw = null;

async function login(){
  const pw = document.getElementById('adminPw').value;
  const msg = document.getElementById('loginMsg');
  const r = await fetch('/api/admin/login', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({password:pw})});
  const j = await r.json();
  if(j.ok){ savedPw = pw; document.getElementById('loginSection').style.display='none'; document.getElementById('adminSection').style.display='block'; loadPanels(); }
  else { msg.textContent = j.error || 'gagal'; }
}

async function loadPanels(){
  const r = await fetch('/api/panels');
  const j = await r.json();
  const wrap = document.getElementById('adminPanels');
  wrap.innerHTML='';
  j.panels.forEach(p=>{
    const el = document.createElement('div'); el.className='card';
    el.innerHTML = `<h4>${p.title}</h4><p>${p.description||''}</p><button class="edit">Edit</button>`;
    wrap.appendChild(el);
  });
}

async function addPanel(ev){
  ev.preventDefault();
  const f = ev.target;
  const data = { password: savedPw, title: f.title.value, description: f.description.value, data: f.data.value, challenge: f.challenge.value, answer: f.answer.value };
  const r = await fetch('/api/admin/panels', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data)});
  const j = await r.json();
  if(j.ok) { alert('Panel ditambahkan'); loadPanels(); f.reset(); }
  else alert(j.error || 'error');
}

async function loadClaims(){
  const r = await fetch('/api/admin/claims', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({password:savedPw})});
  const j = await r.json();
  if(j.ok){ document.getElementById('claimsArea').textContent = JSON.stringify(j.claims, null, 2); }
  else alert(j.error||'err');
}

// Clock
function startClock(){
  const el = document.getElementById('clock');
  function update(){
    const d = new Date();
    el.textContent = d.toLocaleTimeString() + ' • ' + d.toLocaleDateString();
  }
  update(); setInterval(update,1000);
}

// bind
document.getElementById('btnLogin').addEventListener('click', login);
document.getElementById('addForm').addEventListener('submit', addPanel);
document.getElementById('loadClaims').addEventListener('click', loadClaims);
startClock();
