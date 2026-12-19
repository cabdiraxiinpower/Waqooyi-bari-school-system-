// Add-ons: settings, subjects, edit student, delete results, promote with pass/fail,
// monthly attendance report, class list, announcements, exam papers, parent messages, forgot password
(function(){
if(typeof V==='undefined'||typeof TABS==='undefined'||typeof SB==='undefined')return;
window.TA='flex:1;min-width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit';
window.BTN='background:var(--board);color:var(--chalk);border-radius:8px;padding:8px 12px;font-weight:700;text-decoration:none;display:inline-block;margin:0 4px 4px 0';
window.fmt=d=>new Date(d).toLocaleDateString();
const st=document.createElement('style');st.textContent='@media print{header,nav,.noprint{display:none!important}body{background:#fff;color:#000}.card{border:0;padding:0}}';document.head.appendChild(st);
['News','Papers','Monthly','Class list'].forEach(t=>{if(!TABS.teacher.includes(t))TABS.teacher.push(t)});
['News','Papers','Messages','Monthly','Class list','Settings'].forEach(t=>{if(!TABS.admin.includes(t))TABS.admin.push(t)});
window.clsAll=sel=>'<option value="">All classes</option>'+opts(C.map(c=>[c.id,c.name]),sel);

/* ---------- Settings ---------- */
window.SET={fee:10,subjects:[]};
window.loadSet=async function(){const r=await SB.from('settings').select('*');(r.data||[]).forEach(x=>{if(x.key==='fee')SET.fee=Number(x.value)||0;if(x.key==='subjects'&&Array.isArray(x.value))SET.subjects=x.value})}
V.Settings=async function(){await loadSet();return `<div class="card"><h2>Monthly fee</h2><div class="row"><input id="sf" type="number" min="0" value="${SET.fee}" aria-label="Monthly fee"><button class="b" onclick="saveFee()">Save</button></div></div><div class="card"><h2>Subjects</h2><p style="margin-top:0;color:var(--mute);font-size:14px">One subject per line. Teachers choose from this list when entering results.</p><div class="row"><textarea id="ss" rows="7" style="${TA}">${esc(SET.subjects.join('\n'))}</textarea></div><button class="b" onclick="saveSubjects()">Save subjects</button></div>`};
window.saveFee=async function(){const v=parseFloat($('#sf').value);if(isNaN(v)||v<0)return alert('Enter the monthly fee.');if(await run(SB.from('settings').upsert({key:'fee',value:v}))){SET.fee=v;alert('Saved.')}};
window.saveSubjects=async function(){const a=[...new Set($('#ss').value.split('\n').map(x=>x.trim()).filter(Boolean))];if(await run(SB.from('settings').upsert({key:'subjects',value:a}))){SET.subjects=a;alert('Saved.')}};

/* ---------- Fees (uses the fee from Settings) ---------- */
V.Fees=async function(){
  const L=list();if(!L.length)return need();await loadSet();
  const f=(await SB.from('fees').select('*').eq('month',month)).data||[];const paid=new Set(f.map(x=>x.student_id));
  const rows=L.map(s=>`<tr><td>${esc(s.name)}</td><td><span class="tag ${paid.has(s.id)?'ok':'no'}">${paid.has(s.id)?'Paid':'Unpaid'}</span></td><td><button class="b" onclick="toggleFee('${s.id}',${paid.has(s.id)})">${paid.has(s.id)?'Undo':'Collect'}</button></td></tr>`).join('');
  return bar()+`<div class="card"><div class="row"><input type="month" value="${month}" onchange="month=this.value||month;show()"></div><p style="margin:0">Monthly fee: <b>$${SET.fee}</b> (change it in Settings) · Collected: <b>${L.filter(s=>paid.has(s.id)).length}</b> of ${L.length} students</p></div><div class="card"><table>${rows}</table></div>`};
toggleFee=async function(id,paid){const q=paid?SB.from('fees').delete().eq('student_id',id).eq('month',month):SB.from('fees').upsert({student_id:id,month:month,amount:SET.fee});if(await run(q))show()};

/* ---------- Results (subject list, delete) ---------- */
V.Results=async function(){
  const L=list();if(!L.length)return need();await loadSet();
  const r=(await SB.from('results').select('*').in('student_id',L.map(s=>s.id)).order('created_at',{ascending:false}).limit(150)).data||[];
  const can=x=>me.role==='admin'||x.entered_by===me.id;
  const rows=r.map(x=>`<tr><td>${sname(x.student_id)}</td><td>${esc(x.year||'')}</td><td>${esc(x.subject)}</td><td>${esc(x.exam||'')}</td><td>${x.score} <span class="tag ${x.score>=PASS?'ok':'no'}">${grade(x.score)}</span></td><td>${can(x)?`<button class="x" aria-label="Delete" onclick="delRes('${x.id}')">×</button>`:''}</td></tr>`).join('');
  const subj=SET.subjects.length?`<select id="rj" aria-label="Subject">${opts(SET.subjects.map(x=>[x,x]))}</select>`:'<input id="rj" placeholder="Subject">';
  return bar()+`<div class="card"><h2>New result</h2><div class="row"><select id="rs">${opts(L.map(s=>[s.id,s.name]))}</select>${subj}</div><div class="row"><input id="re" placeholder="Exam (e.g. Month 1)"><input id="ry" value="${YEAR}" inputmode="numeric" aria-label="Year"><input id="rn" type="number" min="0" max="100" placeholder="Score /100"><button class="b" onclick="addResult()">Save</button></div></div>
  <div class="card"><h2>Latest results</h2>${rows?`<div class="scroll"><table><tr><th>Student</th><th>Year</th><th>Subject</th><th>Exam</th><th>Score</th><th></th></tr>${rows}</table></div>`:'<div class="empty">No results yet.</div>'}</div>`};
window.delRes=async function(id){if(confirm('Delete this result?')&&await run(SB.from('results').delete().eq('id',id)))show()};

/* ---------- Student profile (edit name and class, delete results) ---------- */
V.Profile=async function(){
  const s=S.find(x=>x.id===prof);if(!s)return '<div class="card">Student not found.</div>';
  const [r,a,f,d]=await Promise.all([SB.from('results').select('*').eq('student_id',s.id).order('year',{ascending:false}),SB.from('attendance').select('status').eq('student_id',s.id),SB.from('fees').select('month').eq('student_id',s.id).order('month',{ascending:false}),me.role==='admin'?SB.from('discipline').select('*').eq('student_id',s.id).order('day',{ascending:false}):Promise.resolve({data:[]})]);
  R0=r.data||[];const pr=(a.data||[]).filter(x=>x.status==='present').length,ab=(a.data||[]).length-pr;
  const years=[...new Set(R0.map(x=>x.year))];
  const can=x=>me.role==='admin'||x.entered_by===me.id;
  const yh=years.map(y=>{const rs=R0.filter(x=>x.year===y),av=avg(rs.map(x=>x.score));return `<div class="card"><h2>${esc(y)} · average ${f1(av)} (${grade(av)})</h2><div class="scroll"><table><tr><th>Exam</th><th>Subject</th><th>Class</th><th>Score</th><th>Grade</th><th></th></tr>${rs.map(x=>`<tr><td>${esc(x.exam||'')}</td><td>${esc(x.subject)}</td><td>${esc(x.class_name||'')}</td><td>${x.score}</td><td>${grade(x.score)}</td><td>${can(x)?`<button class="x" aria-label="Delete" onclick="delRes('${x.id}')">×</button>`:''}</td></tr>`).join('')}</table></div><p style="margin:10px 0 0"><button class="b" onclick="card('${esc(y)}')">Report card (PDF)</button></p></div>`}).join('')||'<div class="card empty">No results yet.</div>';
  const adm=me.role==='admin'?`<div class="card"><h2>Edit student</h2><div class="row"><input id="en" value="${esc(s.name)}" placeholder="Name"><select id="ec" aria-label="Class">${opts(C.map(c=>[c.id,c.name]),s.class_id)}</select></div><div class="row"><select id="eg">${opts(GEN,s.gender||'')}</select><input id="ep" value="${esc(s.parent_phone||'')}" placeholder="Parent phone"></div><div class="row"><input id="ef" type="file" accept="image/*" aria-label="Photo"><button class="b" onclick="saveProf()">Save</button></div></div>`:'';
  return `<div class="card"><button class="b" onclick="tab=TABS[me.role][0];show()">← Back</button></div><div class="card"><div class="row" style="align-items:center">${ph(s.id,80)}<div><h2 style="margin:0">${esc(s.name)}</h2>${esc(cname(s.class_id))} · ${esc(s.gender||'gender not set')}<br>${esc(s.parent_phone||'')}</div></div><div class="stat"><div><b>${pr}</b>Present</div><div><b>${ab}</b>Absent</div><div><b>${(f.data||[]).length}</b>Months paid</div></div></div>${adm}${yh}`+
  (d.data&&d.data.length?`<div class="card"><h2>Discipline</h2><table>${d.data.map(x=>`<tr><td>${x.day}</td><td>${esc(x.kind)}${x.note?': '+esc(x.note):''}</td></tr>`).join('')}</table></div>`:'')};
saveProf=async function(){const id=prof,n=$('#en').value.trim();if(!n)return alert('Name is required.');
  await run(SB.from('students').update({name:n,class_id:$('#ec').value||null,gender:$('#eg').value||null,parent_phone:$('#ep').value.trim()}).eq('id',id));
  const f=$('#ef').files[0];if(f)await upPhoto(id,f);await boot();tab='Profile';show()};

/* ---------- Promote (pass/fail selection) ---------- */
window.PR={from:'',to:'',y:YEAR};
promote=function(){PR.from=($('#pf')||{}).value||'';PR.to=($('#pt')||{}).value||'';if(!PR.from||!PR.to||PR.from===PR.to)return alert('Choose two different classes.');tab='Promote';show()};
V.Promote=async function(){
  const L=S.filter(s=>s.class_id===PR.from);
  const R=await allRes(L.map(s=>s.id));
  const rows=L.map(s=>{const av=avg(R.filter(r=>r.student_id===s.id&&r.year===PR.y).map(r=>r.score));const ok=av!=null&&av>=PASS;return `<tr><td><input type="checkbox" class="pk" value="${s.id}" ${ok?'checked':''} style="min-width:0;flex:none"></td><td>${esc(s.name)}</td><td>${f1(av)}</td><td>${av==null?'<span class="tag no">no results</span>':ok?'<span class="tag ok">Pass</span>':'<span class="tag no">Fail</span>'}</td></tr>`}).join('');
  return `<div class="card"><button class="b" onclick="tab='Students';show()">← Back</button></div><div class="card"><h2>Promote ${esc(cname(PR.from))} → ${esc(cname(PR.to))}</h2><div class="row"><input value="${esc(PR.y)}" inputmode="numeric" aria-label="Year" onchange="PR.y=this.value.trim()||YEAR;show()"></div><p style="margin:0;color:var(--mute);font-size:14px">Students who passed (average ${PASS}+) are ticked. Untick the ones who repeat the class. Only ticked students move.</p></div><div class="card"><div class="scroll"><table><tr><th></th><th>Student</th><th>Avg ${esc(PR.y)}</th><th></th></tr>${rows}</table></div><p style="margin:10px 0 0"><button class="b" onclick="doPromote()">Move selected students</button></p></div>`};
window.doPromote=async function(){const ids=[...document.querySelectorAll('.pk:checked')].map(x=>x.value);if(!ids.length)return alert('Tick at least one student.');if(!confirm('Move '+ids.length+' students to '+cname(PR.to)+'?'))return;if(await run(SB.from('students').update({class_id:PR.to}).in('id',ids))){alert('Done.');tab='Students';await boot()}};

/* ---------- Monthly attendance report ---------- */
window.MO={m:month};let LM={rows:[],m:''};
async function attMonth(m){const y=+m.slice(0,4),mo=+m.slice(5,7);const next=mo===12?(y+1)+'-01-01':y+'-'+String(mo+1).padStart(2,'0')+'-01';let o=[],f=0;for(;;){const r=await SB.from('attendance').select('*').gte('day',m+'-01').lt('day',next).range(f,f+999);const d=r.data||[];o=o.concat(d);if(d.length<1000)break;f+=1000}return o}
V.Monthly=async function(){
  const L=list();if(!L.length)return need();
  const m=MO.m,ids=new Set(L.map(s=>s.id));
  const a=(await attMonth(m)).filter(x=>ids.has(x.student_id));
  const days=new Set(a.map(x=>x.day)).size;
  const rows=L.map(s=>{const x=a.filter(r=>r.student_id===s.id),p=x.filter(r=>r.status==='present').length;return {s:s,p:p,ab:x.length-p,n:x.length}});
  LM={rows:rows,m:m};
  const tr=rows.map(r=>`<tr><td>${esc(r.s.name)}</td><td>${r.p}</td><td>${r.ab}</td><td>${r.n?Math.round(100*r.p/r.n)+'%':'-'}</td></tr>`).join('');
  return bar()+`<div class="card noprint"><div class="row"><input type="month" value="${m}" onchange="MO.m=this.value||MO.m;show()"></div><div class="row"><button class="b" onclick="exMonthly()">Download Excel</button><button class="b" onclick="window.print()">Print</button></div></div><div class="card"><h2>Attendance report ${esc(m)} · ${esc(cls?cname(cls):'All classes')}</h2><p style="margin-top:0;color:var(--mute)">${days} school days recorded</p><div class="scroll"><table><tr><th>Student</th><th>Present</th><th>Absent</th><th>%</th></tr>${tr}</table></div></div>`};
window.exMonthly=async function(){await lib('xlsx');const a=[['Student','Present','Absent','Marked days','% present']];LM.rows.forEach(r=>a.push([r.s.name,r.p,r.ab,r.n,r.n?Math.round(100*r.p/r.n):'']));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(a),'Attendance');XLSX.writeFile(wb,'attendance-'+LM.m+'.xlsx')};

/* ---------- Class list (print) ---------- */
V['Class list']=async function(){
  const L=list();if(!L.length)return need();
  const rows=L.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.name)}</td><td>${esc(s.gender||'')}</td><td>${esc(s.parent_phone||'')}</td></tr>`).join('');
  return bar()+`<div class="card noprint"><button class="b" onclick="window.print()">Print</button></div><div class="card"><h2>${esc(cls?cname(cls):'All classes')} · ${L.length} students</h2><div class="scroll"><table><tr><th>#</th><th>Name</th><th>Gender</th><th>Parent phone</th></tr>${rows}</table></div></div>`};
})();
