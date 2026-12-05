const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const app=express();app.use(express.json({limit:'8mb'}));app.use(express.static(path.join(__dirname,'public')));
/* ---------- SQLite storage (file: stardorm.db) ----------
   Open stardorm.db in VS Code with a SQLite extension to view / edit / delete rows.
   The server reloads automatically whenever the file changes. */
const {DatabaseSync}=require('node:sqlite');
const F=path.join(__dirname,'stardorm.db'),OLD=path.join(__dirname,'data.json');
const sql=new DatabaseSync(F);
sql.exec('PRAGMA busy_timeout=3000;PRAGMA foreign_keys=ON;');
const S={ 
  users:['id TEXT PRIMARY KEY','role TEXT','name TEXT','email TEXT','phone TEXT','org TEXT','allowance REAL','dormId TEXT','room TEXT','joined TEXT','salt TEXT','hash TEXT','photo TEXT'],
  dorms:['id TEXT PRIMARY KEY','landlordId TEXT REFERENCES users(id) ON DELETE CASCADE','name TEXT','branch TEXT','address TEXT','type TEXT','capacity INTEGER','rent REAL','contact TEXT','code TEXT','photo TEXT'],
  rooms:['dormId TEXT REFERENCES dorms(id) ON DELETE CASCADE','name TEXT','pos INTEGER'],
  bills:['id TEXT PRIMARY KEY','dormId TEXT REFERENCES dorms(id) ON DELETE CASCADE','name TEXT','category TEXT','frequency TEXT','amount REAL','due TEXT'],
  pays:['id TEXT PRIMARY KEY','billId TEXT REFERENCES bills(id) ON DELETE CASCADE','userId TEXT REFERENCES users(id) ON DELETE CASCADE','status TEXT','method TEXT','receipt TEXT','at TEXT','paidAt TEXT'],
  maint:['id TEXT PRIMARY KEY','no TEXT','dormId TEXT REFERENCES dorms(id) ON DELETE CASCADE','userId TEXT REFERENCES users(id) ON DELETE CASCADE','room TEXT','category TEXT','title TEXT','description TEXT','status TEXT','date TEXT','resolvedAt TEXT'],
  shared:['id TEXT PRIMARY KEY','dormId TEXT REFERENCES dorms(id) ON DELETE CASCADE','creatorId TEXT REFERENCES users(id) ON DELETE CASCADE','creator TEXT','title TEXT','total REAL','due TEXT','split TEXT'],
  shared_contribs:['sharedId TEXT REFERENCES shared(id) ON DELETE CASCADE','userId TEXT REFERENCES users(id) ON DELETE CASCADE','share REAL','status TEXT'],
  reminders:['id TEXT PRIMARY KEY','userId TEXT REFERENCES users(id) ON DELETE CASCADE','dormId TEXT REFERENCES dorms(id) ON DELETE CASCADE','level TEXT','count INTEGER','amount REAL','bills TEXT','sender TEXT','at TEXT'],
  exp:['id TEXT PRIMARY KEY','userId TEXT REFERENCES users(id) ON DELETE CASCADE','name TEXT','amount REAL','date TEXT','category TEXT']};
const names=t=>S[t].map(c=>c.split(' ')[0]);
for(const t in S)sql.exec(`CREATE TABLE IF NOT EXISTS ${t}(${S[t].join(',')})`);
if(!sql.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='photo'))sql.exec('ALTER TABLE users ADD COLUMN photo TEXT');
const db={users:[],dorms:[],bills:[],pays:[],maint:[],shared:[],exp:[],reminders:[]};
const rows=t=>sql.prepare(`SELECT * FROM ${t}`).all().map(r=>Object.fromEntries(Object.entries(r).filter(([,v])=>v!==null)));
let stamp=0;
const mtime=()=>fs.statSync(F).mtimeMs;
const load=()=>{
  for(const k of ['users','bills','pays','maint','exp','reminders'])db[k]=rows(k);
  const rm=rows('rooms').sort((a,b)=>a.pos-b.pos),sc=rows('shared_contribs');
  db.dorms=rows('dorms').map(d=>({...d,rooms:rm.filter(r=>r.dormId===d.id).map(r=>r.name)}));
  db.shared=rows('shared').map(s=>({...s,contribs:sc.filter(c=>c.sharedId===s.id).map(({sharedId,...c})=>c)}));

  const has=(a,id)=>a.some(x=>x.id===id);
  db.dorms=db.dorms.filter(d=>has(db.users,d.landlordId));
  db.users.forEach(u=>{if(u.dormId&&!has(db.dorms,u.dormId)){u.dormId=null;u.room=null}});
  db.bills=db.bills.filter(b=>has(db.dorms,b.dormId));
  db.pays=db.pays.filter(p=>has(db.bills,p.billId)&&has(db.users,p.userId));
  db.maint=db.maint.filter(m=>has(db.dorms,m.dormId)&&has(db.users,m.userId));
  db.shared=db.shared.filter(s=>has(db.dorms,s.dormId)&&has(db.users,s.creatorId));
  db.shared.forEach(s=>s.contribs=s.contribs.filter(c=>has(db.users,c.userId)));
  db.exp=db.exp.filter(e=>has(db.users,e.userId));
  db.reminders=db.reminders.filter(r=>has(db.users,r.userId)&&has(db.dorms,r.dormId));
  stamp=mtime();
};
const save=()=>{
  const ins=(t,o)=>sql.prepare(`INSERT INTO ${t}(${names(t)}) VALUES(${names(t).map(()=>'?')})`).run(...names(t).map(c=>o[c]??null));
  sql.exec('BEGIN');
  try{
    for(const t of Object.keys(S).reverse())sql.exec(`DELETE FROM ${t}`);
    db.users.forEach(o=>ins('users',o));
    db.dorms.forEach(d=>{ins('dorms',d);d.rooms.forEach((n,i)=>ins('rooms',{dormId:d.id,name:n,pos:i}))});
    db.bills.forEach(o=>ins('bills',o));db.pays.forEach(o=>ins('pays',o));db.maint.forEach(o=>ins('maint',o));
    db.shared.forEach(s=>{ins('shared',s);s.contribs.forEach(c=>ins('shared_contribs',{...c,sharedId:s.id}))});
    db.reminders.forEach(o=>ins('reminders',o));
    db.exp.forEach(o=>ins('exp',o));
    sql.exec('COMMIT');
  }catch(e){sql.exec('ROLLBACK');throw e}
  stamp=mtime();
};
load();
if(!db.users.length&&fs.existsSync(OLD)){Object.assign(db,JSON.parse(fs.readFileSync(OLD)));save();console.log('Imported old data.json into stardorm.db')}
app.use('/api',(req,res,next)=>{if(mtime()!==stamp)load();next()}); // pick up edits made in the SQL editor
const today=()=>new Date().toISOString().slice(0,10);
const uid=()=>crypto.randomBytes(5).toString('hex'),sessions={};
const hp=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const code=()=>String(crypto.randomInt(100000,1000000));
const sum=a=>a.reduce((s,x)=>s+x.amount,0);
const pub=u=>{const{hash,salt,...r}=u;return r};
const err=(res,m,c=400)=>res.status(c).json({error:m});
const mkUser=(o,pw)=>{const salt=uid(),u={id:uid(),salt,hash:hp(pw,salt),joined:today(),...o};db.users.push(u);return u};
// Known email services are accepted right away. Any other domain (school, company, etc.)
// is accepted if it really exists, meaning it has mail (MX) or address (A/AAAA) records in DNS.
const MAIL=['gmail.com','yahoo.com','yahoo.com.ph','outlook.com','hotmail.com','live.com','icloud.com','proton.me','protonmail.com'];
const dns=require('dns').promises,domainCache=new Map();
const MAILFMT=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const domainExists=async d=>{
  if(domainCache.has(d))return domainCache.get(d);
  const lookup=async f=>{try{const r=await Promise.race([f(),new Promise((_,j)=>setTimeout(()=>j(Object.assign(new Error('timeout'),{code:'ETIMEOUT'})),4000))]);return Array.isArray(r)&&r.length>0}catch(e){return e&&['ENOTFOUND','ENODATA'].includes(e.code)?false:null}};
  const mx=await lookup(()=>dns.resolveMx(d));
  let ok=mx;
  if(ok!==true){const a=await lookup(()=>dns.resolve4(d)),a6=a===true?true:await lookup(()=>dns.resolve6(d));ok=a===true||a6===true?true:(mx===null||a===null||a6===null?null:false)}
  if(ok!==null)domainCache.set(d,ok); // do not cache lookup failures (e.g. no internet)
  return ok};
const realMail=async e=>{if(!MAILFMT.test(e))return false;const d=e.split('@')[1];
  if(MAIL.includes(d))return true;
  return (await domainExists(d))===true};
const MAILMSG='Use an email address that exists, such as Gmail, Yahoo, Outlook, iCloud, or your school or company email';
const mkRooms=n=>Array.from({length:n},(_,i)=>'Room '+((1+Math.floor(i/8))*100+(i%8)+1));
const months=()=>{const d=new Date();return Array.from({length:6},(_,i)=>{const x=new Date(d.getFullYear(),d.getMonth()-5+i,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')})};
const auth=role=>(req,res,next)=>{const id=sessions[(req.headers.authorization||'').slice(7)],u=db.users.find(x=>x.id===id);
  if(!u)return err(res,'Please log in again',401);if(role&&u.role!==role)return err(res,'Not allowed',403);
  req.u=u;req.dorm=db.dorms.find(d=>d.id===u.dormId);next()};
const needDorm=(req,res,next)=>req.dorm?next():err(res,'Join a dormitory first using your landlord\'s code',409);
const A=r=>[auth(r),needDorm];
const st=(b,u)=>{const p=db.pays.find(x=>x.billId===b.id&&x.userId===u);return p?p.status:(b.due<today()?'overdue':'unpaid')};
const tenantsOf=d=>db.users.filter(x=>x.role==='dormer'&&x.dormId===d.id);
const login=u=>{const t=crypto.randomBytes(24).toString('hex');sessions[t]=u.id;return{token:t,user:pub(u)}};

app.post('/api/register',async(req,res)=>{const b=req.body||{},role=b.role,email=String(b.email||'').trim().toLowerCase();
  if(!['dormer','landlord'].includes(role))return err(res,'Choose an account type');
  if(!String(b.name||'').trim()||!/^\S+@\S+\.\S+$/.test(email))return err(res,'Enter your name and a valid email');
  if(!/^(\+63|0)9\d{9}$/.test(String(b.phone||'').replace(/\s/g,'')))return err(res,'Enter a valid PH mobile number (e.g. +63 917 123 4567)');
  if(String(b.password||'').length<6)return err(res,'Password needs at least 6 characters');
  if(b.password!==b.confirm)return err(res,'Passwords do not match');
  if(!await realMail(email))return err(res,MAILMSG);
  if(db.users.some(x=>x.email===email))return err(res,'That email is already registered');
  const o={role,name:b.name.trim(),email,phone:b.phone.trim()};
  if(role==='dormer'){if(!String(b.org||'').trim())return err(res,'Tell us your school or workplace');o.org=b.org.trim();o.allowance=0}
  else{const n=+b.rooms,c=+b.capacity,r=+b.rent;
    if(!String(b.dormName||'').trim()||!String(b.address||'').trim())return err(res,'Enter your dormitory name and address');
    if(!(n>0&&n<=200)||!(c>0&&c<=20)||!(r>0))return err(res,'Rooms, capacity and monthly rent must be positive numbers')}
  const u=mkUser(o,b.password);
  if(role==='landlord'){const d={id:uid(),landlordId:u.id,name:b.dormName.trim(),address:b.address.trim(),type:b.type||'Student dormitory',rooms:mkRooms(+b.rooms),capacity:+b.capacity,rent:+b.rent,contact:u.phone,code:code()};db.dorms.push(d);u.dormId=d.id}
  save();res.json(login(u))});
app.post('/api/login',(req,res)=>{const b=req.body||{};if(!MAILFMT.test(String(b.email||'').trim().toLowerCase()))return err(res,'Enter a valid email address');
  const u=db.users.find(x=>x.email===String(b.email||'').trim().toLowerCase()&&x.role===b.role);
  if(!u||!crypto.timingSafeEqual(Buffer.from(hp(String(b.password||''),u.salt)),Buffer.from(u.hash)))return err(res,'Incorrect email or password. Please check your account type too.',401);
  res.json(login(u))});
app.get('/api/me',auth(),(req,res)=>res.json(pub(req.u)));
app.put('/api/me',auth(),(req,res)=>{const name=String(req.body.name||'').trim(),phone=String(req.body.phone||'').trim();
  if(!name)return err(res,'Enter your name');
  if(!/^(\+63|0)9\d{9}$/.test(phone.replace(/\s/g,'')))return err(res,'Enter a valid PH mobile number (e.g. +63 917 123 4567)');
  Object.assign(req.u,{name,phone});save();res.json(pub(req.u))});
app.put('/api/me/photo',auth(),(req,res)=>{const p=String(req.body.photo||'');
  if(p){if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(p))return err(res,'Choose a PNG or JPG photo');if(p.length>3e6)return err(res,'Photo is too large (max 2 MB)')}
  if(p)req.u.photo=p;else delete req.u.photo;save();res.json(pub(req.u))});
app.post('/api/join',auth('dormer'),(req,res)=>{const d=db.dorms.find(x=>x.code===String(req.body.code||'').replace(/\s/g,''));
  if(!d)return err(res,'That joining code does not match any dormitory');req.u.dormId=d.id;req.u.room=null;save();res.json(pub(req.u))});

app.get('/api/dorm',auth(),needDorm,(req,res)=>{const d=req.dorm,ts=tenantsOf(d),ll=db.users.find(x=>x.id===d.landlordId);
  res.json({dorm:{...d,code:req.u.role==='landlord'?d.code:undefined,landlord:ll.name},rooms:d.rooms.map(r=>({name:r,tenants:ts.filter(t=>t.room===r).map(t=>t.name)}))})});
app.put('/api/dorm',...A('landlord'),(req,res)=>{const b=req.body,d=req.dorm;
  if(!String(b.name||'').trim()||!String(b.address||'').trim()||!(+b.rent>0)||!(+b.capacity>0))return err(res,'Fill in all required fields');
  Object.assign(d,{name:b.name.trim(),address:b.address.trim(),type:b.type,contact:b.contact,rent:+b.rent,capacity:+b.capacity});save();res.json({ok:1})});
app.put('/api/dorm/photo',...A('landlord'),(req,res)=>{const p=String(req.body.photo||'');
  if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(p))return err(res,'Choose a PNG or JPG photo');
  if(p.length>7e6)return err(res,'Photo is too large (max 5 MB)');
  req.dorm.photo=p;save();res.json({ok:1})});
app.post('/api/dorm/rooms',...A('landlord'),(req,res)=>{const r=String(req.body.room||'').trim();
  if(!r||r.length>30)return err(res,'Enter a room name (up to 30 characters)');
  if(req.dorm.rooms.some(x=>x.toLowerCase()===r.toLowerCase()))return err(res,'That room already exists');
  if(req.dorm.rooms.length>=200)return err(res,'Room limit reached');
  req.dorm.rooms.push(r);save();res.json({ok:1})});
app.post('/api/dorm/regen',...A('landlord'),(req,res)=>{req.dorm.code=code();save();res.json({code:req.dorm.code})});

/* ---- Landlord branches: a landlord can own several dorms/branches ---- */
const ownedBy=u=>db.dorms.filter(d=>d.landlordId===u.id);
const branchInfo=(d,u)=>({id:d.id,name:d.name,branch:d.branch||'',address:d.address,rooms:d.rooms.length,dormers:tenantsOf(d).length,
  paid:sum(db.pays.filter(p=>p.status==='paid'&&db.bills.some(b=>b.id===p.billId&&b.dormId===d.id)).map(p=>db.bills.find(b=>b.id===p.billId))),active:d.id===u.dormId});
app.get('/api/branches',auth('landlord'),(req,res)=>res.json(ownedBy(req.u).map(d=>branchInfo(d,req.u))));
app.post('/api/branches',auth('landlord'),(req,res)=>{const b=req.body||{},name=String(b.name||'').trim(),branch=String(b.branch||'').trim(),address=String(b.address||'').trim(),contact=String(b.contact||'').trim(),ph=String(b.photo||'');
  if(!name||!branch||!address||!contact)return err(res,'Fill in the dorm name, branch name, address and contact number');
  if(!/^(\+63|0)9\d{9}$/.test(contact.replace(/\s/g,'')))return err(res,'Enter a valid PH mobile number (e.g. +63 917 123 4567)');
  if(ph){if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(ph))return err(res,'Choose a PNG or JPG photo');if(ph.length>7e6)return err(res,'Photo is too large (max 5 MB)')}
  const d={id:uid(),landlordId:req.u.id,name,branch,address,type:'Student dormitory',rooms:[],capacity:3,rent:4500,contact,code:code()};
  if(ph)d.photo=ph;db.dorms.push(d);req.u.dormId=d.id;save();res.json({ok:1,id:d.id})});
app.put('/api/branches/:id/switch',auth('landlord'),(req,res)=>{const d=ownedBy(req.u).find(x=>x.id===req.params.id);
  if(!d)return err(res,'Branch not found',404);req.u.dormId=d.id;save();res.json({ok:1})});
app.delete('/api/branches/:id',auth('landlord'),(req,res)=>{const mine=ownedBy(req.u),d=mine.find(x=>x.id===req.params.id),pw=String(req.body?.password||'');
  if(!d)return err(res,'Branch not found',404);
  if(!pw||!crypto.timingSafeEqual(Buffer.from(hp(pw,req.u.salt)),Buffer.from(req.u.hash)))return err(res,'Incorrect password. The branch was not deleted.',403);
  if(mine.length<2)return err(res,'You need at least one dormitory. Add another branch before deleting this one.');
  const billIds=db.bills.filter(b=>b.dormId===d.id).map(b=>b.id);
  db.bills=db.bills.filter(b=>b.dormId!==d.id);db.pays=db.pays.filter(p=>!billIds.includes(p.billId));
  db.maint=db.maint.filter(m=>m.dormId!==d.id);db.shared=db.shared.filter(s=>s.dormId!==d.id);
  db.users.forEach(x=>{if(x.role==='dormer'&&x.dormId===d.id){x.dormId=null;x.room=null}});
  db.dorms=db.dorms.filter(x=>x.id!==d.id);
  if(req.u.dormId===d.id)req.u.dormId=db.dorms.find(x=>x.landlordId===req.u.id).id;
  save();res.json({ok:1})});

app.get('/api/tenants',...A('landlord'),(req,res)=>{const d=req.dorm,bills=db.bills.filter(b=>b.dormId===d.id);
  const tenants=tenantsOf(d).map(t=>{const s=bills.map(b=>st(b,t.id));
    return{id:t.id,name:t.name,email:t.email,photo:t.photo,room:t.room,joined:t.joined,status:s.includes('overdue')?'overdue':s.includes('unpaid')?'unpaid':s.includes('pending')?'pending':'paid'}});
  res.json({tenants,rooms:d.rooms,code:d.code,capacity:d.capacity})});
app.put('/api/tenants/:id',...A('landlord'),(req,res)=>{const t=tenantsOf(req.dorm).find(x=>x.id===req.params.id),r=req.body.room||null;
  if(!t)return err(res,'Tenant not found',404);
  if(r){if(!req.dorm.rooms.includes(r))return err(res,'Unknown room');if(tenantsOf(req.dorm).filter(x=>x.room===r&&x.id!==t.id).length>=req.dorm.capacity)return err(res,r+' is already full')}
  t.room=r;save();res.json({ok:1})});
app.delete('/api/tenants/:id',...A('landlord'),(req,res)=>{const t=tenantsOf(req.dorm).find(x=>x.id===req.params.id);if(!t)return err(res,'Tenant not found',404);t.dormId=null;t.room=null;save();res.json({ok:1})});

/* ---- Payment reminders: landlord presses Notify, the dormer sees it in Notifications ---- */
const REMIND_GAP=60*60*1000; // one reminder per dormer per hour 
const remind=(d,t,from)=>{const o=db.bills.filter(b=>b.dormId===d.id&&['unpaid','overdue'].includes(st(b,t.id)));
  if(!o.length)return t.name+' has nothing unpaid or overdue';
  const last=Math.max(0,...db.reminders.filter(r=>r.userId===t.id&&r.dormId===d.id).map(r=>Date.parse(r.at)));
  if(Date.now()-last<REMIND_GAP)return t.name+' was already reminded in the last hour';
  db.reminders.push({id:uid(),userId:t.id,dormId:d.id,level:o.some(b=>st(b,t.id)==='overdue')?'overdue':'unpaid',count:o.length,amount:sum(o),bills:o.map(b=>b.name).join(', '),sender:from.name,at:new Date().toISOString()});
  return null};
app.post('/api/tenants/remind-all',...A('landlord'),(req,res)=>{let sent=0,skipped=0;
  tenantsOf(req.dorm).forEach(t=>remind(req.dorm,t,req.u)?skipped++:sent++);
  if(sent)save();res.json({sent,skipped})});
app.post('/api/tenants/:id/remind',...A('landlord'),(req,res)=>{const t=tenantsOf(req.dorm).find(x=>x.id===req.params.id);
  if(!t)return err(res,'Tenant not found',404);
  const m=remind(req.dorm,t,req.u);if(m)return err(res,m);save();res.json({ok:1})});
app.get('/api/reminders',auth('dormer'),(req,res)=>res.json(db.reminders.filter(r=>r.userId===req.u.id&&r.dormId===req.u.dormId).sort((a,b)=>a.at<b.at?1:-1)));

app.get('/api/bills',...A(),(req,res)=>{const d=req.dorm,ts=tenantsOf(d),list=db.bills.filter(b=>b.dormId===d.id).sort((a,b)=>a.due<b.due?1:-1);
  if(req.u.role==='dormer')return res.json(list.map(b=>{const p=db.pays.find(x=>x.billId===b.id&&x.userId===req.u.id);return{...b,status:st(b,req.u.id),paidOn:p?p.paidAt||p.at:null}}));
  res.json(list.map(b=>{const s=ts.map(t=>st(b,t.id)),paid=s.filter(x=>x==='paid').length;
    return{...b,paid,total:ts.length,status:ts.length&&paid===ts.length?'paid':s.includes('overdue')?'overdue':'unpaid'}}))});
/* ---- Per-bill tenant list + reminders: landlord clicks "x of y tenants" on a bill ---- */
const remindBill=(d,b,t,from)=>{const s=st(b,t.id);
  if(!['unpaid','overdue'].includes(s))return t.name+' has nothing unpaid for this bill';
  const last=Math.max(0,...db.reminders.filter(r=>r.userId===t.id&&r.dormId===d.id&&r.bills===b.name).map(r=>Date.parse(r.at)));
  if(Date.now()-last<REMIND_GAP)return t.name+' was already reminded about this bill in the last hour';
  db.reminders.push({id:uid(),userId:t.id,dormId:d.id,level:s,count:1,amount:b.amount,bills:b.name,sender:from.name,at:new Date().toISOString()});
  return null};
const billOf=req=>db.bills.find(x=>x.id===req.params.id&&x.dormId===req.dorm.id);
app.get('/api/bills/:id/tenants',...A('landlord'),(req,res)=>{const b=billOf(req);if(!b)return err(res,'Bill not found',404);
  res.json(tenantsOf(req.dorm).map(t=>({id:t.id,name:t.name,room:t.room,photo:t.photo,status:st(b,t.id)})))});
app.post('/api/bills/:id/remind-all',...A('landlord'),(req,res)=>{const b=billOf(req);if(!b)return err(res,'Bill not found',404);
  let sent=0,skipped=0;tenantsOf(req.dorm).forEach(t=>{if(st(b,t.id)==='paid'||st(b,t.id)==='pending')return;remindBill(req.dorm,b,t,req.u)?skipped++:sent++});
  if(sent)save();res.json({sent,skipped})});
app.post('/api/bills/:id/remind/:tenantId',...A('landlord'),(req,res)=>{const b=billOf(req),t=tenantsOf(req.dorm).find(x=>x.id===req.params.tenantId);
  if(!b||!t)return err(res,'Not found',404);
  const m=remindBill(req.dorm,b,t,req.u);if(m)return err(res,m);save();res.json({ok:1})});
app.post('/api/bills',...A('landlord'),(req,res)=>{const b=req.body;
  if(!String(b.name||'').trim()||!(+b.amount>0)||!/^\d{4}-\d\d-\d\d$/.test(b.due||''))return err(res,'Enter a bill name, an amount above zero and a due date');
  if(!['Rent','Electricity','Water','Internet'].includes(b.category))return err(res,'Choose a category');
  db.bills.push({id:uid(),dormId:req.dorm.id,name:b.name.trim(),category:b.category,frequency:b.frequency||'Monthly',amount:+b.amount,due:b.due});save();res.json({ok:1})});
app.post('/api/bills/:id/pay',...A('dormer'),(req,res)=>{const b=db.bills.find(x=>x.id===req.params.id&&x.dormId===req.dorm.id),r=String(req.body.receipt||'');
  if(!b)return err(res,'Bill not found',404);
  if(!/^data:(image\/(png|jpeg)|application\/pdf);base64,[A-Za-z0-9+\/=]+$/.test(r))return err(res,'Upload your receipt as a PNG, JPG or PDF');
  if(r.length>6e6)return err(res,'Receipt is too large (max about 4 MB)');
  if(db.pays.some(p=>p.billId===b.id&&p.userId===req.u.id))return err(res,'You already submitted this bill');
  db.pays.push({id:uid(),billId:b.id,userId:req.u.id,status:'pending',method:req.body.method||'Online transfer / e-wallet',receipt:r,at:today()});save();res.json({ok:1})});
app.get('/api/approvals',...A('landlord'),(req,res)=>res.json(db.pays.filter(p=>p.status==='pending').map(p=>{const b=db.bills.find(x=>x.id===p.billId),u=db.users.find(x=>x.id===p.userId);
  return b&&b.dormId===req.dorm.id?{id:p.id,tenant:u.name,room:u.room,bill:b.name,amount:b.amount,method:p.method,receipt:p.receipt,at:p.at}:null}).filter(Boolean)));
app.post('/api/approvals/:id',...A('landlord'),(req,res)=>{const p=db.pays.find(x=>x.id===req.params.id&&x.status==='pending'),b=p&&db.bills.find(x=>x.id===p.billId);
  if(!b||b.dormId!==req.dorm.id)return err(res,'Payment not found',404);
  if(req.body.approve){p.status='paid';p.paidAt=today()}else db.pays=db.pays.filter(x=>x!==p);save();res.json({ok:1})});

app.get('/api/dashboard',...A(),(req,res)=>{const d=req.dorm,u=req.u,cur=today().slice(0,7),bills=db.bills.filter(b=>b.dormId===d.id);
  if(u.role==='dormer'){const rows=bills.map(b=>({...b,s:st(b,u.id)})),open=rows.filter(r=>r.s!=='paid').sort((a,b)=>a.due<b.due?-1:1),ex=db.exp.filter(e=>e.userId===u.id);
    return res.json({dorm:d.name,room:u.room,paid:sum(rows.filter(r=>r.s==='paid'&&r.due.startsWith(cur))),due:sum(open),next:open[0]||null,allowance:u.allowance||0,
      spent:sum(ex.filter(e=>e.date.startsWith(cur))),monthly:months().map(m=>({m,v:sum(ex.filter(e=>e.date.startsWith(m)))})),
      latest:rows.sort((a,b)=>a.due<b.due?1:-1).slice(0,4).map(r=>({name:r.name,amount:r.amount,due:r.due,status:r.s}))})}
  const ts=tenantsOf(d),rows=[];bills.forEach(b=>ts.forEach(t=>rows.push({b,t,s:st(b,t.id)})));
  const p=r=>r.filter(x=>x.s==='paid'),ms=db.maint.filter(m=>m.dormId===d.id),cm=rows.filter(r=>r.b.due.startsWith(cur)),soon=new Date(Date.now()+3*864e5).toISOString().slice(0,10);
  const late=ts.map(t=>{const o=rows.filter(r=>r.t.id===t.id&&r.s==='overdue');return{id:t.id,name:t.name,room:t.room,count:o.length,amount:sum(o.map(r=>r.b))}}).filter(x=>x.count).sort((a,b)=>b.amount-a.amount||b.count-a.count).slice(0,5);
  const done=ms.filter(m=>m.resolvedAt);
  res.json({dorm:d.name,tenants:ts.length,occupied:ts.length,capacity:d.rooms.length*d.capacity,
    collected:sum(p(cm).map(r=>r.b)),outstanding:sum(rows.filter(r=>r.s!=='paid').map(r=>r.b)),open:ms.filter(m=>m.status!=='Resolved').length,
    dueSoon:rows.filter(r=>r.s==='unpaid'&&r.b.due<=soon).length,overdueAccounts:new Set(rows.filter(r=>r.s==='overdue').map(r=>r.t.id)).size,
    donut:{paid:p(cm).length,unpaid:cm.filter(r=>r.s==='unpaid'||r.s==='pending').length,overdue:cm.filter(r=>r.s==='overdue').length},late,
    income:months().map(m=>{const r=rows.filter(x=>x.b.due.startsWith(m));return{m,collected:sum(p(r).map(x=>x.b)),rate:r.length?Math.round(100*p(r).length/r.length):0}}),
    maint:{Pending:ms.filter(m=>m.status==='Pending').length,'In Progress':ms.filter(m=>m.status==='In Progress').length,Resolved:ms.filter(m=>m.status==='Resolved').length},
    cats:ms.reduce((o,m)=>(o[m.category]=(o[m.category]||0)+1,o),{}),
    avgDays:done.length?+(done.reduce((s,m)=>s+(new Date(m.resolvedAt)-new Date(m.date))/864e5,0)/done.length).toFixed(1):null})});

app.get('/api/maint',...A(),(req,res)=>res.json(db.maint.filter(m=>m.dormId===req.dorm.id&&(req.u.role==='landlord'||m.userId===req.u.id)).sort((a,b)=>a.no<b.no?1:-1).map(m=>({...m,by:db.users.find(x=>x.id===m.userId)?.name}))));
app.post('/api/maint',...A('dormer'),(req,res)=>{const b=req.body;
  if(!String(b.title||'').trim()||!String(b.description||'').trim())return err(res,'Add a title and a short description');
  const n=db.maint.filter(m=>m.dormId===req.dorm.id).length+1;
  db.maint.push({id:uid(),no:'MR-'+String(n).padStart(3,'0'),dormId:req.dorm.id,userId:req.u.id,room:req.u.room||'Unassigned',category:b.category,title:b.title.trim(),description:b.description.trim(),status:'Pending',date:today()});save();res.json({ok:1})});
app.put('/api/maint/:id',...A('landlord'),(req,res)=>{const m=db.maint.find(x=>x.id===req.params.id&&x.dormId===req.dorm.id);
  if(!m||!['Pending','In Progress','Resolved'].includes(req.body.status))return err(res,'Invalid request');
  m.status=req.body.status;m.resolvedAt=m.status==='Resolved'?today():null;save();res.json({ok:1})});

app.get('/api/mates',...A('dormer'),(req,res)=>res.json(tenantsOf(req.dorm).map(t=>({id:t.id,name:t.name,room:t.room}))));
app.get('/api/shared',...A('dormer'),(req,res)=>res.json(db.shared.filter(s=>s.dormId===req.dorm.id&&s.contribs.some(c=>c.userId===req.u.id)).sort((a,b)=>a.due<b.due?1:-1)
  .map(s=>({...s,contribs:s.contribs.map(c=>({...c,name:db.users.find(x=>x.id===c.userId)?.name}))}))));
app.post('/api/shared',...A('dormer'),(req,res)=>{const b=req.body,total=+b.total;
  if(!String(b.title||'').trim()||!(total>0)||!/^\d{4}-\d\d-\d\d$/.test(b.due||''))return err(res,'Fill in a title, total and due date');
  const ids=[...new Set([req.u.id,...(b.contributors||[])])].filter(i=>db.users.some(x=>x.id===i&&x.dormId===req.dorm.id));
  if(ids.length<2)return err(res,'Pick at least one roommate to share with');
  let sh;if(b.split==='custom'){sh=ids.map(i=>+(b.shares||{})[i]||0);if(Math.abs(sum(sh.map(a=>({amount:a})))-total)>0.01)return err(res,'Custom shares must add up to the total')}
  else{const base=Math.floor(total*100/ids.length);sh=ids.map((_,i)=>(base+(i===0?Math.round(total*100)-base*ids.length:0))/100)}
  db.shared.push({id:uid(),dormId:req.dorm.id,creatorId:req.u.id,creator:req.u.name,title:b.title.trim(),total,due:b.due,split:b.split==='custom'?'Custom split':'Equally split',
    contribs:ids.map((i,k)=>({userId:i,share:sh[k],status:i===req.u.id?'paid':'unpaid'}))});save();res.json({ok:1})});
app.post('/api/shared/:id/pay',...A('dormer'),(req,res)=>{const c=db.shared.find(x=>x.id===req.params.id)?.contribs.find(x=>x.userId===req.u.id);
  if(!c||c.status==='paid'||c.status==='pending')return err(res,'Nothing to mark as paid');c.status='pending';save();res.json({ok:1})});
app.post('/api/shared/:id/:uid/review',...A('dormer'),(req,res)=>{const s=db.shared.find(x=>x.id===req.params.id&&x.creatorId===req.u.id),c=s?.contribs.find(x=>x.userId===req.params.uid&&x.status==='pending');
  if(!c)return err(res,'Only the creator can review a pending share',403);c.status=req.body.approve?'paid':'rejected';save();res.json({ok:1})});

app.get('/api/allowance',auth('dormer'),(req,res)=>res.json({allowance:req.u.allowance||0,expenses:db.exp.filter(e=>e.userId===req.u.id).sort((a,b)=>a.date<b.date?1:-1)}));
app.put('/api/allowance',auth('dormer'),(req,res)=>{if(!(+req.body.allowance>=0))return err(res,'Enter a valid amount');req.u.allowance=+req.body.allowance;save();res.json({ok:1})});
app.post('/api/expenses',auth('dormer'),(req,res)=>{const b=req.body;
  if(!String(b.name||'').trim()||!(+b.amount>0)||!/^\d{4}-\d\d-\d\d$/.test(b.date||''))return err(res,'Enter a name, an amount above zero and a date');
  db.exp.push({id:uid(),userId:req.u.id,name:b.name.trim(),amount:+b.amount,date:b.date,category:b.category});save();res.json({ok:1})});
app.delete('/api/expenses/:id',auth('dormer'),(req,res)=>{db.exp=db.exp.filter(e=>!(e.id===req.params.id&&e.userId===req.u.id));save();res.json({ok:1})});

if(!db.users.length){ // demo data: juandelacruz@gmail.com / sofiareyes.stardorm@gmail.com, password demo123
  const off=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
  const L=mkUser({role:'landlord',name:'Juan Delacruz',email:'juandelacruz@gmail.com',phone:'+639171234567'},'demo123');
  const D={id:uid(),landlordId:L.id,name:'Lavender House',address:'24 Maginhawa Street, Diliman, Quezon City',type:'Student dormitory',rooms:mkRooms(16),capacity:3,rent:4500,contact:L.phone,code:code()};
  db.dorms.push(D);L.dormId=D.id;
  const T=['Sofia Reyes','Nathan Cruz','Isabella Santos','Ethan Garcia'].map((n,i)=>mkUser({role:'dormer',name:n,email:n.replace(/ /g,'').toLowerCase()+'.stardorm@gmail.com',phone:'+639171110000',org:'UP Diliman',dormId:D.id,room:D.rooms[i],allowance:10000},'demo123'));
  [['Rent last month','Rent',4500,-27],['Rent this month','Rent',4500,3],['Electricity','Electricity',650,5],['Water','Water',200,-3]].forEach(([name,category,amount,d],i)=>{
    const b={id:uid(),dormId:D.id,name,category,frequency:'Monthly',amount,due:off(d)};db.bills.push(b);
    if(i%3===0)T.slice(0,3).forEach(t=>db.pays.push({id:uid(),billId:b.id,userId:t.id,status:'paid',paidAt:off(d),at:off(d)}))});
  db.maint.push({id:uid(),no:'MR-001',dormId:D.id,userId:T[2].id,room:T[2].room,category:'Plumbing',title:'Leaking bathroom faucet',description:'The faucet keeps dripping even when fully closed.',status:'Pending',date:off(-1)});
  save()}
app.listen(process.env.PORT||3000,()=>console.log('Stardorm running at http://localhost:'+(process.env.PORT||3000)));
