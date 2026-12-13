const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'aureon.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, access_code TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT DEFAULT 'Não Se Aplica', phone TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, workload INTEGER NOT NULL DEFAULT 0, description TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS certificates (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id), course_id INTEGER NOT NULL REFERENCES courses(id), issue_date TEXT NOT NULL, code TEXT UNIQUE NOT NULL, workload INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
`);

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '100kb' }));
app.use(session({
  store: new SQLiteStore({ db: 'sessions.sqlite', dir: DATA_DIR }),
  secret: process.env.SESSION_SECRET || 'CHANGE_THIS_SESSION_SECRET_BEFORE_DEPLOYMENT',
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 }
}));
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false });
const requireAuth = (req,res,next) => req.session.adminId ? next() : res.status(401).json({error:'Faça login para continuar.'});

app.post('/api/login', loginLimit, (req,res) => {
  const { accessCode, password } = req.body || {};
  if (typeof accessCode !== 'string' || typeof password !== 'string' || accessCode.length > 100 || password.length > 200) return res.status(400).json({error:'Preencha código e senha.'});
  const admin = db.prepare('SELECT * FROM admins WHERE access_code = ?').get(accessCode.trim());
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) return res.status(401).json({error:'Código ou senha inválidos.'});
  req.session.regenerate(err => {
    if (err) return res.status(500).json({error:'Não foi possível iniciar a sessão.'});
    req.session.adminId = admin.id;
    res.json({ok:true});
  });
});
app.post('/api/logout', (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get('/api/me', (req,res) => res.json({authenticated:!!req.session.adminId}));
app.use('/api', requireAuth);
app.get('/api/summary', (req,res) => res.json({students:db.prepare('SELECT COUNT(*) n FROM students').get().n,courses:db.prepare('SELECT COUNT(*) n FROM courses').get().n,certificates:db.prepare('SELECT COUNT(*) n FROM certificates').get().n}));
app.get('/api/students', (req,res) => res.json(db.prepare('SELECT * FROM students ORDER BY name').all()));
app.post('/api/students', (req,res) => {
 const name=String(req.body.name||'').trim(); if(!name) return res.status(400).json({error:'Informe o nome do aluno.'});
 const info=db.prepare('INSERT INTO students(name,email,phone) VALUES(?,?,?)').run(name,String(req.body.email||'Não Se Aplica').trim()||'Não Se Aplica',String(req.body.phone||'').trim()); res.status(201).json({id:info.lastInsertRowid});
});
app.delete('/api/students/:id', (req,res) => {try{db.prepare('DELETE FROM students WHERE id=?').run(Number(req.params.id));res.json({ok:true})}catch(e){res.status(409).json({error:'Não é possível excluir aluno com certificado emitido.'})}});
app.get('/api/courses', (req,res) => res.json(db.prepare('SELECT * FROM courses ORDER BY name').all()));
app.post('/api/courses', (req,res) => {const name=String(req.body.name||'').trim(), workload=Number(req.body.workload);if(!name||!Number.isInteger(workload)||workload<0||workload>10000)return res.status(400).json({error:'Informe nome e carga horária válida.'});const info=db.prepare('INSERT INTO courses(name,workload,description) VALUES(?,?,?)').run(name,workload,String(req.body.description||''));res.status(201).json({id:info.lastInsertRowid})});
app.delete('/api/courses/:id', (req,res) => {try{db.prepare('DELETE FROM courses WHERE id=?').run(Number(req.params.id));res.json({ok:true})}catch(e){res.status(409).json({error:'Não é possível excluir curso com certificado emitido.'})}});
app.get('/api/certificates', (req,res) => res.json(db.prepare(`SELECT c.*,s.name student_name,co.name course_name FROM certificates c JOIN students s ON s.id=c.student_id JOIN courses co ON co.id=c.course_id ORDER BY c.id DESC`).all()));
app.post('/api/certificates', (req,res) => {
 const studentId=Number(req.body.studentId),courseId=Number(req.body.courseId),issueDate=String(req.body.issueDate||'');
 const student=db.prepare('SELECT id FROM students WHERE id=?').get(studentId),course=db.prepare('SELECT * FROM courses WHERE id=?').get(courseId);
 if(!student||!course||!/^\d{4}-\d{2}-\d{2}$/.test(issueDate))return res.status(400).json({error:'Confira aluno, curso e data.'});
 const code='AUR-'+new Date().getFullYear()+'-'+require('crypto').randomBytes(4).toString('hex').toUpperCase();
 const info=db.prepare('INSERT INTO certificates(student_id,course_id,issue_date,code,workload) VALUES(?,?,?,?,?)').run(studentId,courseId,issueDate,code,course.workload);res.status(201).json({id:info.lastInsertRowid,code});
});
app.get('/api/export', (req,res) => {const data={students:db.prepare('SELECT * FROM students').all(),courses:db.prepare('SELECT * FROM courses').all(),certificates:db.prepare('SELECT * FROM certificates').all()};res.setHeader('Content-Disposition','attachment; filename="aureon-backup.json"');res.json(data)});
app.use(express.static(path.join(__dirname,'public')));
app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT, () => console.log(`AUREON Academy ativo na porta ${PORT}`));
