// server.js - Express + SQLite simple backend
const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3');
const bcrypt = require('bcrypt');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');

const DB_FILE = path.join(__dirname, 'db.sqlite');
const ADMIN_PASSWORD_ENV = process.env.ADMIN_PASSWORD || 'changeme'; // Ubah via env untuk produksi

const app = express();
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database(DB_FILE);

// Initialize DB
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS panels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    data TEXT,
    challenge TEXT,
    answer_hash TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    panel_id INTEGER,
    revealed INTEGER DEFAULT 0,
    timestamp TEXT,
    remote_info TEXT,
    answer_given TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY, pw_hash TEXT)`);

  // Ensure admin password set (hash ADMIN_PASSWORD_ENV)
  db.get('SELECT * FROM admin WHERE id=1', (err,row) => {
    if(err) return console.error(err);
    if(!row){
      bcrypt.hash(ADMIN_PASSWORD_ENV, 10).then(hash => {
        db.run('INSERT INTO admin(id, pw_hash) VALUES(1,?)', [hash]);
        console.log('Admin password initialized. Change ADMIN_PASSWORD env for production.');
      });
    }
  });
});

// Helpers
function checkAdminPassword(plain, cb){
  db.get('SELECT pw_hash FROM admin WHERE id=1', (err,row) => {
    if(err) return cb(err,false);
    if(!row) return cb(new Error('no admin'), false);
    bcrypt.compare(plain, row.pw_hash, (e,res) => cb(e,res));
  });
}

// Public API: list panels (no secret data)
app.get('/api/panels', (req,res)=>{
  db.all('SELECT id, title, description, challenge FROM panels', (err,rows)=>{
    if(err) return res.status(500).json({error: 'db error'});
    res.json({panels: rows});
  });
});

// Claim endpoint: submit answer (answer is checked against stored hash)
app.post('/api/claim', (req,res)=>{
  const { panelId, answer } = req.body || {};
  if(!panelId || typeof answer !== 'string') return res.status(400).json({error:'missing fields'});

  db.get('SELECT * FROM panels WHERE id=?', [panelId], (err,row)=>{
    if(err) return res.status(500).json({error:'db'});
    if(!row) return res.status(404).json({error:'panel not found'});

    bcrypt.compare(answer.trim(), row.answer_hash, (e, match)=>{
      const ts = new Date().toISOString();
      const remote = req.ip || req.headers['x-forwarded-for'] || 'unknown';
      db.run('INSERT INTO claims(panel_id, revealed, timestamp, remote_info, answer_given) VALUES(?,?,?,?,?)', [panelId, match?1:0, ts, remote, answer.slice(0,200)], (inserr)=>{
        if(inserr) console.error(inserr);
        if(match){
          // Return panel data
          res.json({ok:true, revealed:true, data: row.data});
        } else {
          res.json({ok:true, revealed:false, message:'Jawaban salah'});
        }
      });
    });
  });
});

// Admin API - authenticate via password in body (simple)
app.post('/api/admin/login', (req,res)=>{
  const { password } = req.body || {};
  if(!password) return res.status(400).json({error:'missing password'});
  checkAdminPassword(password, (err,ok)=>{
    if(err) return res.status(500).json({error:'internal'});
    if(!ok) return res.status(401).json({error:'wrong password'});
    res.json({ok:true});
  });
});

// Admin add panel
app.post('/api/admin/panels', (req,res)=>{
  const { password, title, description, data, challenge, answer } = req.body || {};
  if(!password) return res.status(400).json({error:'no auth'});
  checkAdminPassword(password, (err,ok)=>{
    if(err) return res.status(500).json({error:'internal'});
    if(!ok) return res.status(401).json({error:'wrong pw'});
    if(!title || !answer) return res.status(400).json({error:'missing title or answer'});
    bcrypt.hash(answer.trim(), 10).then(hash=>{
      db.run('INSERT INTO panels(title, description, data, challenge, answer_hash) VALUES(?,?,?,?,?)', [title, description||'', data||'', challenge||'', hash], function(err){
        if(err) return res.status(500).json({error:'db insert'});
        res.json({ok:true, id:this.lastID});
      });
    }).catch(()=>res.status(500).json({error:'hash error'}));
  });
});

// Admin edit panel
app.put('/api/admin/panels/:id', (req,res)=>{
  const pid = req.params.id;
  const { password, title, description, data, challenge, answer } = req.body || {};
  if(!password) return res.status(400).json({error:'no auth'});
  checkAdminPassword(password, (err,ok)=>{
    if(err) return res.status(500).json({error:'internal'});
    if(!ok) return res.status(401).json({error:'wrong pw'});

    const updates = [];
    const params = [];
    if(title!==undefined){ updates.push('title=?'); params.push(title); }
    if(description!==undefined){ updates.push('description=?'); params.push(description); }
    if(data!==undefined){ updates.push('data=?'); params.push(data); }
    if(challenge!==undefined){ updates.push('challenge=?'); params.push(challenge); }

    function finishUpdate(){
      if(updates.length===0) return res.json({ok:true});
      params.push(pid);
      db.run(`UPDATE panels SET ${updates.join(',')} WHERE id=?`, params, function(err){
        if(err) return res.status(500).json({error:'db update'});
        res.json({ok:true});
      });
    }

    if(answer!==undefined){
      bcrypt.hash(answer.trim(), 10).then(hash=>{
        updates.push('answer_hash=?'); params.push(hash);
        finishUpdate();
      }).catch(()=>res.status(500).json({error:'hash'}));
    } else {
      finishUpdate();
    }
  });
});

// Admin list claims
app.post('/api/admin/claims', (req,res)=>{
  const { password } = req.body || {};
  if(!password) return res.status(400).json({error:'no auth'});
  checkAdminPassword(password, (err,ok)=>{
    if(err) return res.status(500).json({error:'internal'});
    if(!ok) return res.status(401).json({error:'wrong pw'});
    db.all('SELECT c.*, p.title FROM claims c LEFT JOIN panels p ON p.id = c.panel_id ORDER BY c.id DESC LIMIT 1000', (err,rows)=>{
      if(err) return res.status(500).json({error:'db'});
      res.json({ok:true, claims:rows});
    });
  });
});

// Admin delete panel
app.delete('/api/admin/panels/:id', (req,res)=>{
  const { password } = req.body || {};
  const pid = req.params.id;
  if(!password) return res.status(400).json({error:'no auth'});
  checkAdminPassword(password, (err,ok)=>{
    if(err) return res.status(500).json({error:'internal'});
    if(!ok) return res.status(401).json({error:'wrong pw'});
    db.run('DELETE FROM panels WHERE id=?', [pid], function(err){
      if(err) return res.status(500).json({error:'db'});
      res.json({ok:true});
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log('Server listening on', PORT));
