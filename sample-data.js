/* Fills stardorm.db with one year of SAMPLE data for demos. Dates are based on today.
   Run:  node sample-data.js
   Replaces bills, payments, maintenance, shared expenses, reminders and expenses of the
   demo landlord's dormitory. The first run saves your old database as stardorm.backup.db. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const F=path.join(__dirname,'stardorm.db'),BACKUP=path.join(__dirname,'stardorm.backup.db');
if(!fs.existsSync(F)){console.error('stardorm.db not found. Run "npm start" once, stop it, then run this again.');process.exit(1)}
if(!fs.existsSync(BACKUP))fs.copyFileSync(F,BACKUP);
const sql=new DatabaseSync(F);
sql.exec('PRAGMA busy_timeout=3000;PRAGMA foreign_keys=ON;');
const all=(q,...a)=>sql.prepare(q).all(...a),run=(q,...a)=>sql.prepare(q).run(...a);
const add=(t,o)=>run(`INSERT INTO ${t}(${Object.keys(o)}) VALUES(${Object.keys(o).map(()=>'?')})`,...Object.values(o));

let seed=2026;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
const int=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[int(0,a.length-1)];
const uid=()=>crypto.randomBytes(5).toString('hex');
const NOW=new Date(new Date().toISOString().slice(0,10)+'T00:00:00Z'),today=NOW.toISOString().slice(0,10),Y=NOW.getUTCFullYear(),M=NOW.getUTCMonth(),TD=NOW.getUTCDate();
const iso=(mo,day)=>new Date(Date.UTC(Y,M+mo,day)).toISOString().slice(0,10); // mo: 0 = this month, -1 = last month
const shift=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const upTo=d=>d>today?today:d;
const monthText=mo=>new Date(Date.UTC(Y,M+mo,1)).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
const dim=new Date(Date.UTC(Y,M+1,0)).getUTCDate(),near=n=>iso(0,Math.min(dim,Math.max(1,TD+n)));
const METHODS=['Online transfer / e-wallet','Bank deposit','Cash handed to landlord'];
const RECEIPT='data:image/png;base64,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';

const L=all("SELECT * FROM users WHERE role='landlord' AND email IN ('juandelacruz@gmail.com','marielle@email.com','juan@email.com')")[0]||all("SELECT * FROM users WHERE role='landlord'")[0];
if(!L){console.error('No landlord account found in stardorm.db.');process.exit(1)}
const D=all('SELECT * FROM dorms WHERE id=?',L.dormId)[0]||all('SELECT * FROM dorms WHERE landlordId=?',L.id)[0];
const rooms=all('SELECT name FROM rooms WHERE dormId=? ORDER BY pos',D.id).map(r=>r.name),cap=Number(D.capacity),rent=Number(D.rent);

sql.exec('BEGIN');
try{
  /* ---- tenants (all moved in about a year ago) ---- */
  const joined=()=>shift(iso(-11,1),-int(3,28));
  run('UPDATE users SET joined=? WHERE id=?',shift(iso(-11,1),-35),L.id);
  const NAMES=['Sofia Reyes','Nathan Cruz','Isabella Santos','Ethan Garcia','Mia Villanueva','Gabriel Ramos','Chloe Mendoza','Lucas Bautista','Andrea Flores','Joshua Aquino','Bea Navarro','Marco Dizon','Patricia Lim','Daniel Torres','Kyla Fernandez','Adrian Pascual','Janine Castillo','Rafael Soriano','Nicole Aguilar','Carlo Mercado','Trisha Domingo','Vincent Salazar','Alyssa Rivera','Jerome Valdez','Camille Ocampo','Paolo Gutierrez','Erika Manalo','Miguel Tolentino','Hannah Serrano','Kevin Marquez','Denise Abad','Ryan Evangelista','Samantha Uy','Francis Padilla'];
  const ORGS=['UP Diliman','Ateneo de Manila University','Miriam College','FEU Diliman','Technohub, Quezon City'];
  const first=n=>n.replace(/ /g,'').toLowerCase()+'.stardorm@gmail.com';
  /* move old @email.com accounts to Gmail addresses, and set up the landlord account */
  run("UPDATE users SET name='Juan Delacruz',email='juandelacruz@gmail.com' WHERE id=?",L.id);
  Object.assign(L,{name:'Juan Delacruz',email:'juandelacruz@gmail.com'});
  all("SELECT * FROM users WHERE email LIKE '%@email.com'").forEach(u=>run('UPDATE users SET email=? WHERE id=?',first(u.name),u.id));
  NAMES.forEach((name,i)=>{const email=first(name);
    if(all('SELECT id FROM users WHERE email=?',email).length)return;
    const salt=uid();
    add('users',{id:uid(),role:'dormer',name,email,phone:'+63917111'+String(1000+i),org:pick(ORGS),allowance:int(16,24)*500,dormId:D.id,room:null,joined:today,salt,hash:crypto.scryptSync('demo123',salt,32).toString('hex')})});
  const emails=NAMES.map(first);
  const T=all("SELECT * FROM users WHERE role='dormer' AND dormId=?",D.id).sort((a,b)=>(emails.indexOf(a.email)+1||999)-(emails.indexOf(b.email)+1||999));
  const used={};T.forEach(t=>{if(t.room)used[t.room]=(used[t.room]||0)+1});
  const sofia=T.find(t=>t.email===first('Sofia Reyes'))||T[0];
  T.forEach(t=>{let room=t.room;
    if(!room){const order=[sofia.room||rooms[0],...rooms];room=order.find(r=>r&&(used[r]||0)<cap)||null;if(room)used[room]=(used[room]||0)+1}
    t.room=room;t.joined=joined();run('UPDATE users SET room=?,joined=? WHERE id=?',room,t.joined,t.id)});

  /* ---- clear old activity of this dormitory ---- */
  run('DELETE FROM pays WHERE billId IN (SELECT id FROM bills WHERE dormId=?)',D.id);
  run('DELETE FROM shared_contribs WHERE sharedId IN (SELECT id FROM shared WHERE dormId=?)',D.id);
  for(const t of ['bills','maint','shared','reminders'])run(`DELETE FROM ${t} WHERE dormId=?`,D.id);
  T.forEach(t=>run('DELETE FROM exp WHERE userId=?',t.id));

  /* ---- 12 months of bills and payments ---- */
  const others=T.filter(t=>t!==sofia);
  const late=others.slice(-6); // tenants who sometimes pay late
  const pendingNow=others.slice(4,8);
  const HOT=[0,1,2,4,5,4,2,2,1,1,1,0]; // extra electricity use by calendar month
  for(let mo=-11;mo<=0;mo++){
    const cal=new Date(Date.UTC(Y,M+mo,1)).getUTCMonth(),label=monthText(mo);
    [['Monthly rent','Rent',rent,5,2],['Electricity','Electricity',520+HOT[cal]*70+int(0,8)*10,10,5],['Water','Water',180+int(0,8)*10,3,-2],['Internet','Internet',300,15,10]].forEach(([name,category,amount,day,nowOffset])=>{
      const b={id:uid(),dormId:D.id,name:`${name} - ${label}`,category,frequency:'Monthly',amount,due:mo?iso(mo,day):near(nowOffset)};add('bills',b);
      T.forEach((t,i)=>{const li=late.indexOf(t);let status='paid';
        if(mo===0){
          if(t===sofia)status=category==='Water'||category==='Internet'?'paid':null;
          else if(li>=0)status=null;
          else if(pendingNow[({Rent:0,Electricity:1,Water:2,Internet:3})[category]]===t)status='pending';
          else if(rnd()>{Water:.9,Rent:.72,Electricity:.55,Internet:.4}[category])status=null;
        }else if(li>=0){
          if(mo===-1&&li<4&&(category==='Rent'||li<2))status=null;
          else if(mo===-2&&li<2&&category==='Rent')status=null;
          else if(mo<-2&&rnd()<.04)status=null;
        }
        if(!status)return;
        let at=shift(b.due,li>=0?int(-1,9):-int(0,6));
        if(at>today)at=shift(today,-int(0,Math.min(3,TD-1)));
        at=upTo(at);
        add('pays',{id:uid(),billId:b.id,userId:t.id,status,method:pick(METHODS),receipt:status==='pending'?RECEIPT:null,at,paidAt:status==='paid'?at:null})})})}

  /* ---- maintenance requests ---- */
  const ISSUES=[['Plumbing','Leaking bathroom faucet','The faucet keeps dripping even when fully closed.'],['Electrical','Flickering ceiling light','The light keeps flickering at night.'],['Air conditioning','Aircon not cooling','The unit runs but the room stays warm.'],['Furniture','Broken study chair','One chair leg is loose and wobbly.'],['General repairs','Door lock is stiff','The key is hard to turn.'],['Plumbing','Clogged shower drain','Water drains very slowly.'],['Electrical','Outlet not working','The outlet beside the desk has no power.'],['Air conditioning','Aircon is leaking water','Water drips from the indoor unit.'],['Furniture','Damaged cabinet hinge','The cabinet door will not close properly.'],['General repairs','Torn window screen','Mosquitoes are getting in through the tear.'],['Plumbing','Weak water pressure','Very little water comes out in the morning.'],['Electrical','Broken wall switch','The switch does not click into place.']];
  const reqs=[];
  for(let mo=-11;mo<0;mo++)for(let k=int(2,4);k>0;k--){const date=iso(mo,int(1,24));reqs.push({date,status:'Resolved',resolvedAt:upTo(shift(date,int(1,6)))})}
  [[-9,'Resolved'],[-8,'In Progress'],[-5,'In Progress'],[-3,'Pending'],[-1,'Pending'],[0,'Pending']].forEach(([n,status])=>{const date=shift(today,n);reqs.push({date,status,resolvedAt:status==='Resolved'?shift(date,3):null})});
  reqs.sort((a,b)=>a.date<b.date?-1:1).forEach((r,i)=>{const t=i%7===3||i===reqs.length-2?sofia:pick(T),[category,title,description]=ISSUES[(i*5+int(0,1))%ISSUES.length];
    add('maint',{id:uid(),no:'MR-'+String(i+1).padStart(3,'0'),dormId:D.id,userId:t.id,room:t.room||'Unassigned',category,title,description,...r})});

  /* ---- shared expenses between Sofia and roommates ---- */
  const mates=[sofia,...others.filter(t=>t.room===sofia.room),...others.filter(t=>t.room!==sofia.room)].slice(0,3);
  if(mates.length>1)for(let mo=-11;mo<=0;mo++){
    const creator=mo===0?sofia:mo===-1?mates[1]:mates[(mo+11)%mates.length],id=uid(),total=int(6,18)*50*mates.length;
    add('shared',{id,dormId:D.id,creatorId:creator.id,creator:creator.name,title:`${pick(['Shared groceries','Cleaning supplies','Drinking water refills','Kitchen essentials'])} - ${monthText(mo)}`,total,due:mo?iso(mo,20):near(6),split:'Equally split'});
    mates.forEach((t,i)=>add('shared_contribs',{sharedId:id,userId:t.id,share:total/mates.length,status:t===creator||mo<-1?'paid':mo===0?(i===1?'pending':'unpaid'):(t===sofia?'unpaid':'paid')}))}

  /* ---- personal expenses (allowance tracker) ---- */
  const SPEND=[['Groceries','Weekly groceries',600,1100],['Food & drinks','Lunch and coffee',150,380],['Transport','Jeepney and train fare',100,300],['School','School supplies',120,600],['Personal','Toiletries',150,450],['Food & drinks','Dinner with friends',250,600],['Other','Laundry',120,250]];
  T.forEach(t=>{const full=t===sofia;
    for(let mo=full?-11:-5;mo<=0;mo++){const last=mo?28:TD,n=mo?(full?int(11,15):int(5,8)):Math.min(7,TD+1);
      for(let k=0;k<n;k++){const [category,name,lo,hi]=SPEND[k%SPEND.length];
        add('exp',{id:uid(),userId:t.id,name,amount:int(lo/10,hi/10)*(mo?10:7),date:iso(mo,mo?int(1,last):1+(k%last)),category})}}});
  run('UPDATE users SET allowance=10000 WHERE id=?',sofia.id);

  /* ---- reminders the landlord has sent ---- */
  const remind=(t,daysAgo)=>{const open=all('SELECT * FROM bills b WHERE dormId=? AND due<? AND NOT EXISTS(SELECT 1 FROM pays p WHERE p.billId=b.id AND p.userId=?)',D.id,today,t.id);
    if(open.length)add('reminders',{id:uid(),userId:t.id,dormId:D.id,level:'overdue',count:open.length,amount:open.reduce((s,b)=>s+Number(b.amount),0),bills:open.map(b=>b.name).join(', '),sender:L.name,at:new Date(Date.now()-daysAgo*864e5).toISOString()})};
  late.slice(0,4).forEach((t,i)=>remind(t,i+2));
  const soon=all("SELECT * FROM bills WHERE dormId=? AND due>=? AND category IN ('Rent','Electricity') ORDER BY due LIMIT 2",D.id,today);
  if(soon.length)add('reminders',{id:uid(),userId:sofia.id,dormId:D.id,level:'unpaid',count:soon.length,amount:soon.reduce((s,b)=>s+Number(b.amount),0),bills:soon.map(b=>b.name).join(', '),sender:L.name,at:new Date(Date.now()-864e5).toISOString()});

  sql.exec('COMMIT');
  console.log(`Sample year added to "${D.name}": ${T.length} tenants. Landlord: ${L.email}, tenant: ${sofia.email} (new sample accounts use password demo123).`);
}catch(e){sql.exec('ROLLBACK');throw e}
