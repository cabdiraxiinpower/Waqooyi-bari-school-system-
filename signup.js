// Self-registration with admin approval
(function(){
if(typeof V==='undefined'||typeof SB==='undefined')return;
const signupBox=()=>`<div class="card"><h2>New teacher? Create an account</h2><p style="margin-top:0;color:var(--mute);font-size:14px">After you register, the admin must approve your account and choose your class.</p><div class="row"><input id="rn1" placeholder="Your full name"></div><div class="row"><input id="re1" type="email" placeholder="Email" autocomplete="username"><input id="rp1" type="password" placeholder="Password (6+ characters)" autocomplete="new-password"></div><button class="b" onclick="signup()">Create account</button></div>`;
window.signup=async function(){
  const n=$('#rn1').value.trim(),e=$('#re1').value.trim(),p=$('#rp1').value;
  if(!n||!e||p.length<6)return alert('Enter your name, email and a password of at least 6 characters.');
  const r=await SB.auth.signUp({email:e,password:p,options:{data:{full_name:n}}});
  if(r.error)return alert(r.error.message);
  if(r.data.session){boot()}else alert('Account created. Check your email to confirm, then log in.');
};
boot=async function(){
  const {data:{session}}=await SB.auth.getSession();
  if(!session){me=null;$('#nav').innerHTML='';$('#who').textContent='School management system';$('#app').innerHTML=loginHtml()+signupBox();return}
  const r=await SB.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  me=r.data;
  if(!me){$('#app').innerHTML='<div class="card">Your profile is not ready. Ask the admin. <button class="b" onclick="out()">Log out</button></div>';return}
  $('#who').textContent=(me.full_name||'')+' · '+me.role;
  if(me.role==='pending'||!TABS[me.role]){$('#nav').innerHTML='';$('#app').innerHTML='<div class="card"><h2>Waiting for approval</h2><p>Your account is created. The admin must approve it and choose your class. Please try again later.</p><div class="row"><button class="b" onclick="boot()">Check again</button><button class="b" onclick="out()">Log out</button></div></div>';return}
  C=(await SB.from('classes').select('*').order('name')).data||[];
  S=(await SB.from('students').select('*').order('name')).data||[];
  if(me.role!=='admin'){const ids=[...new Set(S.map(s=>s.class_id))];C=C.filter(c=>ids.includes(c.id));if(!C.some(c=>c.id===cls))cls=C[0]?.id||''}
  if(!TABS[me.role].includes(tab)&&tab!=='Profile')tab=TABS[me.role][0];
  await loadPhotos();
  show();
};
V.People=async function(){
  const P=(await SB.from('profiles').select('*').order('full_name')).data||[];
  const TC=(await SB.from('teacher_classes').select('*')).data||[];
  const parents=P.filter(p=>p.role==='parent');
  const ROLES=[['pending','Pending (waiting)'],['teacher','Teacher'],['parent','Parent'],['admin','Admin']];
  const one=p=>`<div class="card"><h2>${esc(p.full_name)}</h2><div class="row"><select onchange="setRole('${p.id}',this.value)">${opts(ROLES,p.role)}</select></div>`+
    (p.role==='teacher'?C.map(c=>`<label style="margin-right:12px"><input type="checkbox" style="min-width:0;flex:none" ${TC.some(t=>t.teacher_id===p.id&&t.class_id===c.id)?'checked':''} onchange="setTC('${p.id}','${c.id}',this.checked)"> ${esc(c.name)}</label>`).join(''):'')+'</div>';
  const pend=P.filter(p=>p.role==='pending'),rest=P.filter(p=>p.role!=='pending');
  return `<div class="card"><p style="margin:0;color:var(--mute)">Teachers register themselves on the login page. They appear below as Pending. Choose Teacher, then tick their classes.</p></div>`+
    (pend.length?`<div class="card"><h2>Waiting for approval (${pend.length})</h2></div>`+pend.map(one).join(''):'')+
    rest.map(one).join('')+
    `<div class="card"><h2>Link a parent to a student</h2><div class="row"><select id="lp">${opts(parents.map(p=>[p.id,p.full_name]))}</select><select id="ls">${opts(S.map(s=>[s.id,s.name]))}</select></div><button class="b" onclick="linkParent()">Link</button></div>`;
};
boot();
})();
