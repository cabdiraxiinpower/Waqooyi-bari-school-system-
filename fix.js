// Safety fixes: pending accounts + refresh after logout
(function(){
if(typeof show==='undefined'||typeof TABS==='undefined'||typeof V==='undefined')return;
TABS.pending=['Waiting'];
V.Waiting=async function(){return '<div class="card"><h2>Waiting for approval</h2><p>Your account is created. The admin must approve it and choose your class. Please try again later.</p><div class="row"><button class="b" onclick="boot()">Check again</button><button class="b" onclick="out()">Log out</button></div></div>'};
const _show=show;
show=async function(){
  if(!me)return;
  try{await _show()}catch(e){if(me)throw e}
};
})();
