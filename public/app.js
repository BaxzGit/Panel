async function fetchPanels(){
  const r = await fetch('/api/panels');
  const j = await r.json();
  return j.panels || [];
}

function startClock(){
  const el = document.getElementById('clock');
  function update(){
    const d = new Date();
    const t = d.toLocaleTimeString();
    const dd = d.toLocaleDateString();
    el.textContent = t + ' • ' + dd + ' • ' + ['Ming','Sel','Rab','Kam','Jum','Sab','Min'][d.getDay()];
  }
  update(); setInterval(update,1000);
}

function makePanelCard(p){
  const div = document.createElement('div');
  div.className='card';
  div.innerHTML = `<h3>${p.title}</h3>
    <p>${p.description || ''}</p>
    <p><strong>Challenge:</strong> ${p.challenge || 'Masukkan jawaban'}</p>
    <input placeholder="Masukkan jawaban" class="ans" />
    <button class="claim">Claim</button>
    <pre class="result" style="display:none"></pre>`;
  div.querySelector('.claim').addEventListener('click', async ()=>{
    const ans = div.querySelector('.ans').value || '';
    const resBox = div.querySelector('.result');
    const resp = await fetch('/api/claim', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({panelId:p.id, answer:ans})});
    const j = await resp.json();
    if(j.revealed) { resBox.style.display='block'; resBox.textContent = j.data; }
    else { resBox.style.display='block'; resBox.textContent = j.message || 'Jawaban salah'; }
  });
  return div;
}

async function render(){
  const list = await fetchPanels();
  const container = document.getElementById('panels');
  container.innerHTML='';
  list.forEach(p=> container.appendChild(makePanelCard(p)));
}

// Theme toggle
function setupTheme(){
  const btn = document.getElementById('toggleTheme');
  btn.addEventListener('click', ()=>{
    document.body.classList.toggle('dark');
  });
}

startClock(); setupTheme(); render();
