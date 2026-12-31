(function(){
'use strict';
const $app=document.getElementById('app'), $bg=document.getElementById('bg'), $cats=document.getElementById('cats');
const L=window.LESSONS;
// левая/правая граница свободного места для текста на кнопках (в % ширины)
const BTN=[null,[36,20],[32,24],[33,22],[30,20],[33,24],[34,26],[34,24],[4,24],[28,26],[32,22]];
const norm=t=>t.toLowerCase().replace(/ё/g,'ё').replace(/[^а-яёa-z0-9 ]/g,'').trim().replace(/\s+/g,'_');
const clean=t=>t.replace(/[.,!?…:;"«»()]/g,'');

/* ---------- озвучка ---------- */
const player=new Audio(); player.preload='auto';
const missing=new Set(); let seq=0, voices=[];
function loadVoices(){ try{voices=speechSynthesis.getVoices()}catch(e){} }
if('speechSynthesis' in window){ loadVoices(); speechSynthesis.onvoiceschanged=loadVoices; }
function fileUrl(key){ return 'audio/'+encodeURIComponent(key)+'.mp3'; }
function playFile(key){
  return new Promise(res=>{
    if(missing.has(key)) return res(false);
    let done=false; const fin=v=>{ if(!done){done=true;res(v)} };
    player.onended=()=>fin(true);
    player.onerror=()=>{ missing.add(key); fin(false); };
    player.src=fileUrl(key);
    const p=player.play(); if(p&&p.catch) p.catch(()=>fin(false));
  });
}
function tts(text,rate){
  return new Promise(res=>{
    if(!('speechSynthesis' in window)) return res();
    try{
      const u=new SpeechSynthesisUtterance(text); u.lang='ru-RU'; u.rate=rate;
      const v=voices.find(v=>/^ru/i.test(v.lang)); if(v) u.voice=v;
      u.onend=u.onerror=()=>res(); speechSynthesis.speak(u);
    }catch(e){res()}
  });
}
function stopAll(){ try{player.pause()}catch(e){} try{speechSynthesis.cancel()}catch(e){} }
// сказать text: сначала файл с твоим голосом, если нет - голос телефона
async function sayUnit(text,slow){
  const key=norm(text); const ok=await playFile(key);
  if(!ok) await tts(text, slow===true?0.6:(typeof slow==='number'?slow:0.85));
}
const sfxPool={};
function sfx(name){ try{ const P=sfxPool[name]||(sfxPool[name]={a:[],i:0}); if(!P.a.length){ for(let k=0;k<3;k++){ const x=new Audio('audio/sfx_'+name+'.mp3'); x.preload='auto'; x.volume=.8; P.a.push(x); } }
  const a=P.a[P.i++%P.a.length]; try{a.currentTime=0}catch(e){} const p=a.play(); if(p&&p.catch)p.catch(()=>{}); }catch(e){} }
const LSAY={'ь':'мягкий знак','ъ':'твёрдый знак','?':'вопрос'};
function sayLetter(ch){ ++seq; stopAll(); sayUnit(LSAY[ch]||ch,1); }
// не даём экрану увеличиваться от двойных нажатий
let _lt=0; document.addEventListener('touchend',e=>{ const n=Date.now(); if(n-_lt<350&&e.target.closest&&e.target.closest('button,.key,.chip,.fish,.pcat,.kitty'))e.preventDefault(); _lt=n; },{passive:false});
['gesturestart','gesturechange','dblclick'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
function flash(el,on){ if(el) el.classList.toggle('on',on); }
const wait=ms=>new Promise(r=>setTimeout(r,ms));

async function tapUnit(el,text,slow){
  const my=++seq; stopAll(); flash(el,true);
  await sayUnit(text,slow); if(my===seq) flash(el,false); else flash(el,false);
}
async function playRow(rowEl,tokens){
  const my=++seq; stopAll();
  const chips=[...rowEl.querySelectorAll('.chip')];
  if(tokens.length===1 && tokens[0].includes('-')){ // слово по слогам: слоги по очереди, потом целиком
    const syl=tokens[0].split('-').map(clean);
    for(let i=0;i<syl.length;i++){ if(my!==seq)return; flash(chips[i],true); await sayUnit(syl[i],true); flash(chips[i],false); await wait(120); }
    if(my!==seq)return; chips.forEach(c=>flash(c,true)); await sayUnit(syl.join(''),false); chips.forEach(c=>flash(c,false)); return;
  }
  // обычная строка: сначала всё целиком (если записано), иначе слово за словом
  const whole=tokens.map(t=>clean(t).replace(/-/g,'')).join(' ');
  if(tokens.length>1 && !missing.has(norm(whole))){
    chips.forEach(c=>flash(c,true));
    const ok=await playFile(norm(whole)); chips.forEach(c=>flash(c,false));
    if(ok||my!==seq) return;
  }
  for(let i=0;i<tokens.length;i++){ if(my!==seq)return; const c=chips[i]; flash(c,true); await sayUnit(clean(tokens[i]).replace(/-/g,''),false); flash(c,false); await wait(80); }
}

/* ---------- мяу ---------- */
let ac;
function synthMeow(){
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==='suspended') ac.resume();
    const t=ac.currentTime, dur=.55+Math.random()*.25, base=360+Math.random()*130;
    const o=ac.createOscillator(); o.type='sawtooth';
    o.frequency.setValueAtTime(base,t); o.frequency.linearRampToValueAtTime(base*1.9,t+dur*.35); o.frequency.linearRampToValueAtTime(base*1.05,t+dur);
    const lfo=ac.createOscillator(), lg=ac.createGain(); lfo.frequency.value=22; lg.gain.value=9; lfo.connect(lg); lg.connect(o.frequency);
    const f=ac.createBiquadFilter(); f.type='bandpass'; f.Q.value=3.5;
    f.frequency.setValueAtTime(750,t); f.frequency.linearRampToValueAtTime(1900,t+dur*.4); f.frequency.linearRampToValueAtTime(900,t+dur);
    const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=3800;
    const g=ac.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(1.6,t+.07); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(f); f.connect(lp); lp.connect(g); g.connect(ac.destination);
    o.start(t); lfo.start(t); o.stop(t+dur+.05); lfo.stop(t+dur+.05);
  }catch(e){}
}
const CATSND=['cat_meow','cat_spring','cat_laser']; let lastSnd=-1;
function meow(){
  let i; do{ i=Math.floor(Math.random()*CATSND.length); }while(i===lastSnd&&CATSND.length>1); lastSnd=i;
  try{
    const a=new Audio('audio/'+CATSND[i]+'.mp3'); a.volume=.9;
    a.onerror=()=>synthMeow(); const p=a.play(); if(p&&p.catch) p.catch(()=>{});
  }catch(e){ synthMeow(); }
}

function synthChomp(){
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==='suspended') ac.resume();
    const t0=ac.currentTime;
    for(let k=0;k<3;k++){
      const t=t0+k*.17, len=Math.floor(ac.sampleRate*.09), buf=ac.createBuffer(1,len,ac.sampleRate), d=buf.getChannelData(0);
      for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2);
      const src=ac.createBufferSource(); src.buffer=buf;
      const f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=900+k*160; f.Q.value=1.2;
      const g=ac.createGain(); g.gain.value=1; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t);
    }
  }catch(e){}
}
function chomp(){
  try{ const a=new Audio('audio/chomp.mp3'); a.onerror=synthChomp; const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){ synthChomp(); }
}

/* ---------- котята ---------- */
const CATS=[
  {img:'img/cat1.webp', w:120, pos:'left:2%'},
  {img:'img/cat2.webp', w:150, pos:'left:calc(50% - 75px)'},
  {img:'img/cat3.webp', w:105, pos:'right:2%'},
];
let live=new Set(), noCats=false;
function spawnCat(i){
  if(noCats||live.has(i)||document.hidden) return;
  const c=CATS[i], im=document.createElement('img');
  im.src=c.img; im.className='kitty'; im.alt=''; im.draggable=false; im.style.cssText='width:'+c.w+'px;'+c.pos;
  $cats.appendChild(im); live.add(i);
  requestAnimationFrame(()=>requestAnimationFrame(()=>im.classList.add('up')));
  im.addEventListener('click',()=>{
    meow(); im.classList.remove('wig'); void im.offsetWidth; im.classList.add('wig');
    const b=document.createElement('div'); b.className='say'; b.textContent=['Мяу!','Мур-мяу!','Мяяу!'][Math.floor(Math.random()*3)];
    const r=im.getBoundingClientRect(); b.style.left=Math.max(6,Math.min(innerWidth-90,r.left+r.width/2-30))+'px'; b.style.top=(r.top-34)+'px';
    document.body.appendChild(b); setTimeout(()=>b.remove(),1000);
  });
  setTimeout(()=>{ im.classList.remove('up'); setTimeout(()=>{im.remove();live.delete(i)},800); }, 5500+Math.random()*4000);
}
function catLoop(){
  const free=[0,1,2].filter(i=>!live.has(i));
  if(free.length && live.size<2) spawnCat(free[Math.floor(Math.random()*free.length)]);
  setTimeout(catLoop, 3500+Math.random()*5000);
}
setTimeout(()=>{spawnCat(1); setTimeout(catLoop,4000)},1200);

/* ---------- подгонка размера текста ---------- */
function fitAll(){
  document.querySelectorAll('.card:not(.f0)').forEach(c=>{
    let fs=40; c.style.setProperty('--fs',fs+'px');
    while(fs>18 && c.scrollWidth>c.clientWidth+1){ fs-=2; c.style.setProperty('--fs',fs+'px'); }
  });
  document.querySelectorAll('.lbtn').forEach(b=>{
    const t=b.querySelector('.lt'); if(!t) return; const cs=getComputedStyle(b);
    const avail=b.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
    let fs=34; t.style.fontSize=fs+'px';
    while(fs>14 && t.scrollWidth>avail){ fs-=1; t.style.fontSize=fs+'px'; }
  });
  document.querySelectorAll('.fit1').forEach(c=>{
    let fs=44; c.style.fontSize=fs+'px';
    while(fs>16 && c.scrollWidth>c.clientWidth+1){ fs-=2; c.style.fontSize=fs+'px'; }
  });
}
window.addEventListener('resize',fitAll);
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fitAll);

/* ---------- экраны ---------- */
const SPK='<svg viewBox="0 0 64 64" width="32" height="32"><path d="M9 25h10l17-13v40L19 39H9z" fill="#ffd0e2" stroke="#2a2230" stroke-width="4" stroke-linejoin="round"/><path d="M45 23c4.5 4.5 4.5 13 0 18M52 15c8.5 8.5 8.5 25 0 34" fill="none" stroke="#2a2230" stroke-width="4" stroke-linecap="round"/></svg>';
const el=(h)=>{const d=document.createElement('div'); d.innerHTML=h.trim(); return d.firstChild;};
function setBg(n){ $bg.style.backgroundImage='url(img/bg'+n+'.jpg)'; }
function home(){
  stopAll(); setBg(5); $app.innerHTML='';
  noCats=false; $app.className='';
  const ht=el('<div class="top" style="margin-top:2px"><div class="banner f5" style="flex:1"><div class="bigtitle fit1">Читаем по-русски</div></div><button class="spk" aria-label="диктант">'+SPK+'</button></div>');
  ht.querySelector('.spk').onclick=()=>{location.hash='dict'}; $app.appendChild(ht);
  const box=el('<div class="home-btns"></div>');
  { const [pl,pr]=BTN[9]; const vb=el('<button class="lbtn" style="background-image:url(img/btn9.webp);aspect-ratio:'+BTNAR[9]+';padding-left:'+pl+'%;padding-right:'+pr+'%"><span class="lt">Гласные</span></button>'); vb.onclick=()=>{location.hash='vowels'}; box.appendChild(vb); }
  L.forEach(l=>{
    const [pl,pr]=BTN[l.btn]||[30,22];
    const b=el('<button class="lbtn" style="background-image:url(img/btn'+l.btn+'.webp);aspect-ratio:'+BTNAR[l.btn]+';padding-left:'+pl+'%;padding-right:'+pr+'%"><span class="lt">'+l.title+'</span></button>');
    b.onclick=()=>{location.hash='l-'+l.id};
    box.appendChild(b);
  });
  $app.appendChild(box);
  $app.appendChild(el('<div class="hint"><a href="#audio-list">🎙 что озвучить</a></div>'));
  window.scrollTo(0,0); fitAll();
}
const BTNAR={1:'700/196',2:'700/188',3:'700/192',4:'700/202',5:'691/208',6:'700/192',7:'700/189',8:'700/176',9:'700/190',10:'700/178'};
function lesson(l){
  stopAll(); setBg(l.bg); $app.innerHTML='';
  const top=el('<div class="top"><button class="back" aria-label="назад">←</button><div class="title-banner"></div></div>');
  top.querySelector('.back').onclick=()=>{location.hash='home'};
  const tb=el('<div class="banner lbtn" style="background-image:url(img/btn'+l.btn+'.webp);aspect-ratio:'+BTNAR[l.btn]+';padding-left:'+(BTN[l.btn]||[30,22])[0]+'%;padding-right:'+(BTN[l.btn]||[30,22])[1]+'%;cursor:default"><span class="lt">'+l.title+'</span></div>');
  top.querySelector('.title-banner').appendChild(tb);
  const sp=el('<button class="spk" aria-label="диктант">'+SPK+'</button>'); sp.onclick=()=>{location.hash='dict-'+l.id}; top.appendChild(sp);
  noCats=false; $app.className=''; $app.appendChild(top);
  let fi=0;
  l.families.forEach(fam=>{
    const fe=el('<div class="fam"></div>');
    fam.forEach(txt=>{
      const tokens=txt.split(' ');
      const nchips=tokens.reduce((n,t)=>n+(t.includes('-')?t.split('-').length:1),0);
      const frame=(tokens.length>2||nchips>5)?0:((fi++)%5)+1;
      const row=el('<div class="row"><button class="play" aria-label="послушать">▶</button><div class="card banner f'+frame+'"></div></div>');
      const card=row.querySelector('.card');
      let ci=0;
      tokens.forEach(tk=>{
        if(tk.includes('-')){
          const wrap=el('<span class="syls"></span>');
          tk.split('-').forEach(s=>{
            const c=el('<span class="chip c'+(ci++%4)+'">'+s+'</span>');
            c.onclick=()=>tapUnit(c,clean(s),true); wrap.appendChild(c);
          });
          card.appendChild(wrap);
        }else{
          const c=el('<span class="chip w">'+tk+'</span>');
          c.onclick=()=>tapUnit(c,clean(tk),false); card.appendChild(c);
        }
      });
      row.querySelector('.play').onclick=()=>playRow(row,tokens);
      fe.appendChild(row);
    });
    $app.appendChild(fe);
  });
  window.scrollTo(0,0); fitAll();
}

/* ---------- диктант ---------- */
const VOW='аеёиоуыэюя';
const KB=[ 'йцукенгшщзх'.split(''), 'фывапролджэ'.split(''), 'ячсмитьбю'.split('') ];
const norm2=t=>t.normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/[^а-я? ]/g,'').replace(/\s+/g,' ').trim();
let dlevel=1, dscore=0, dq=[];
const DONE_N=8;
const LVDESC={0:'все слова вперемешку',1:'короткие и частые слова и фразы',2:'слова подлиннее и короткие фразы',3:'длинные слова и фразы',4:'самые длинные слова и фразы'};
const RARE=new Set(['цветной','полиция','станция','лестница','красавица','умница','концерт','объятия','соскучилась','огурец','молодец']);
function levelOf(plain){
  const words=plain.split(' '), letters=plain.replace(/[^а-яё]/gi,'').length;
  if(words.length===1){ let l=letters<=5?1:letters<=7?2:letters<=9?3:4; if(RARE.has(plain.toLowerCase())) l=Math.min(4,l+1); return l; }
  const sc=letters+2*(words.length-1); return sc<=9?1:sc<=11?2:sc<=14?3:4;
}
let prog={done:{},ok:{},fish:0,eaten:0,fed:0,lastFed:0};
try{ prog=Object.assign(prog,JSON.parse(localStorage.getItem('rus_levels')||'null')||{}); }catch(e){}
function saveProg(){ try{localStorage.setItem('rus_levels',JSON.stringify(prog))}catch(e){} }
function dictPool(lid,level){
  const seen=new Set(), out=[];
  L.filter(l=>!lid||l.id===lid).forEach(l=>l.families.forEach(f=>f.forEach(txt=>{
    const tk=txt.split(' '), plain=tk.map(t=>t.replace(/-/g,'')).join(' ');
    const k=norm2(plain); if(!k||seen.has(k)) return;
    const lv=levelOf(clean(plain)); if(level&&lv!==level) return;
    seen.add(k); out.push({say:plain,ans:plain,hint:txt,lv});
  })));
  return out;
}
function shuffle(a){ for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
const VSETS=[{label:'Е И',l:['е','и']},{label:'Е У',l:['е','у']},{label:'И У',l:['и','у']},{label:'У Ю',l:['у','ю']},{label:'Ю Е',l:['ю','е']},{label:'все',l:['а','е','и','о','у','ы','э','ю','я']}];
let vset=0, vblind=false;
function genPattern(){
  const L=VSETS[vset].l, lens=[1,2,2,3,4,5], gcount=vblind?1:(Math.random()<.5?2:3), groups=[]; let total=0;
  if(vblind){ const n=2+Math.floor(Math.random()*5), arr=[]; for(let i=0;i<n;i++) arr.push(L[Math.floor(Math.random()*L.length)]);
    if(L.length>1 && new Set(arr).size<2) return genPattern(); return {say:arr.join(''),ans:arr.join(''),hint:arr.join(''),groups:[arr]}; }
  for(let g=0;g<gcount;g++){ let n=lens[Math.floor(Math.random()*lens.length)]; if(total+n>8) n=Math.max(1,8-total); if(total>=8) break;
    const arr=[]; for(let i=0;i<n;i++) arr.push(L[Math.floor(Math.random()*L.length)]); groups.push(arr); total+=n; }
  const ans=groups.map(g=>g.join('')).join(' ');
  if(L.length>1 && new Set(ans.replace(/ /g,'')).size<2) return genPattern();
  return {say:ans,ans:ans,hint:ans,groups:groups};
}
function dictation(lid,T){
  try{ new Image().src='img/keycat.webp'; }catch(e){}
  stopAll(); noCats=true; setBg(5); $app.innerHTML=''; $app.className='dictmode';
  const root=el('<div class="dict"></div>');
  const top=el('<div class="top"><button class="back" aria-label="назад">←</button><div class="banner f5" style="flex:1"><div class="bigtitle fit1">'+(T?'Гласные':'Диктант')+'</div></div><div class="score">🐾 <span id="sc">0</span></div></div>');
  top.querySelector('.back').onclick=()=>{location.hash=lid?('l-'+lid):'home'};
  root.appendChild(top);
  const modes=el('<div class="modes"></div>');
  if(T){
    VSETS.forEach((st,i)=>{ const b=el('<button class="mode'+(vset===i?' sel':'')+'">'+st.label+'</button>'); b.onclick=()=>{ vset=i; dictation(lid,T); }; modes.appendChild(b); });
  }
  (T?[]:[1,2,3,4,0]).forEach(m=>{
    const done=m&&prog.done[m];
    const b=el('<button class="mode'+(dlevel===m?' sel':'')+'">'+(m?m:'все')+(done?' ⭐':'')+'</button>');
    b.onclick=()=>{ dlevel=m; dq=[]; dictation(lid); }; modes.appendChild(b);
  });
  root.appendChild(modes);
  if(T){ const mm=el('<div class="modes"></div>');
    [['👀 Смотри',false],['👂 Слушай',true]].forEach(([t,bl])=>{ const b=el('<button class="mode'+(vblind===bl?' sel':'')+'">'+t+'</button>'); b.onclick=()=>{ vblind=bl; dictation(lid,T); }; mm.appendChild(b); });
    root.appendChild(mm); }
  const dtop=el('<div class="dtop"><div class="fishbox"></div><div class="fcount"></div><button class="spk big" aria-label="послушать">'+SPK.replace('width="32" height="32"','width="46" height="46"')+'</button><button class="spk skip" aria-label="дальше">➜</button><img class="pcat" src="img/cat3solo.webp" alt="" draggable="false"></div>');
  root.appendChild(dtop);
  const inp=el('<div class="banner f1 dinput"><div class="typed"></div></div>'); let tgt=null; if(T){ tgt=el('<div class="target"></div>'); root.appendChild(tgt); } root.appendChild(inp);
  const ldesc=el('<div class="ldesc"></div>'); root.appendChild(ldesc);
  const msg=el('<div class="dmsg"></div>'); root.appendChild(msg);
  const kb=el('<div class="kb"></div>'); root.appendChild(kb);
  $app.appendChild(root);

  let pool=T?[]:dictPool(lid,dlevel); if(!T&&pool.length<3) pool=dictPool(lid,0);
  function showDesc(){ if(T){ ldesc.textContent=vblind?'Слушай буквы и набирай':'Смотри на буквы и нажимай: каждая звучит'; return; } const n=prog.ok[dlevel]||0; ldesc.textContent=(dlevel?('Уровень '+dlevel+': '):'')+LVDESC[dlevel]+(dlevel?(' · '+Math.min(n,DONE_N)+'/'+DONE_N):''); }
  showDesc();
  let cur=null, buf='', pos=0, tries=0, status=null, locked=false;
  let locks=0, pendingSpeak=false;   // пока котик ест или мурлычет, вопрос не озвучивается
  const lock=()=>{ locks++; };
  const unlock=()=>{ locks=Math.max(0,locks-1); if(!locks&&pendingSpeak){ pendingSpeak=false; setTimeout(()=>{ if(!locks) speak(); },350); } };
  function speakSoon(){ if(locks){ pendingSpeak=true; return; } setTimeout(()=>{ if(locks) pendingSpeak=true; else speak(); },250); }
  const spk=dtop.querySelector('.big'), typed=inp.querySelector('.typed'), sc=top.querySelector('#sc'); sc.textContent=dscore;
  function render(){
    typed.innerHTML='';
    const chars=[...buf];
    const cur_=()=>el('<span class="cur"></span>');
    chars.forEach((ch,i)=>{
      if(i===pos && !locked) typed.appendChild(cur_());
      let c;
      if(ch===' ') c=el('<span class="sp"></span>');
      else c=el('<span class="ch '+(VOW.includes(ch)?'v':'c')+(status?(' '+status[i]):'')+'">'+ch+'</span>');
      c.dataset.i=i; typed.appendChild(c);
    });
    if(pos>=chars.length && !locked) typed.appendChild(cur_());
    let fs=42; typed.style.fontSize=fs+'px';
    while(fs>16 && typed.scrollWidth>typed.clientWidth+1){ fs-=2; typed.style.fontSize=fs+'px'; }
  }
  // нажатие на текст ставит курсор туда
  typed.addEventListener('click',e=>{
    if(locked) return; const t=e.target.closest('[data-i]');
    if(t){ const r=t.getBoundingClientRect(); pos=(+t.dataset.i)+(e.clientX>r.left+r.width/2?1:0); }
    else pos=[...buf].length;
    render();
  });
  async function speak(){ const my=++seq; stopAll(); spk.classList.add('on');
    if(T){ for(let gi=0;gi<cur.groups.length;gi++){ for(const ch of cur.groups[gi]){ if(my!==seq) return; await sayUnit(ch,1); await wait(450); } await wait(700); } if(my===seq) spk.classList.remove('on'); return; }
    await sayUnit(cur.say,0.7); if(my===seq) spk.classList.remove('on'); else spk.classList.remove('on'); }
  function next(){
    if(!T&&!dq.length) dq=shuffle(pool.slice());
    cur=T?genPattern():dq.pop(); buf=''; pos=0; tries=0; status=null; locked=false; msg.textContent=''; msg.className='dmsg'; render();
    if(T){ tgt.innerHTML=vblind?'<span class="q">👂 ?</span>':cur.groups.map(g=>'<span class="g">'+g.map(c=>'<span class="tc">'+c+'</span>').join('')+'</span>').join(''); }
    if(!T||vblind) speakSoon();
  }
  function addKey(ch){ if(locked) return; status=null; const c=[...buf]; if(c.length<40){ c.splice(pos,0,ch); buf=c.join(''); pos++; } render(); }
  function back(){ if(locked) return; status=null; if(pos>0){ const c=[...buf]; c.splice(pos-1,1); buf=c.join(''); pos--; } render(); }
  function check(){
    if(locked||!buf.trim()) return;
    const noQ=t=>norm2(t).replace(/\?/g,'').replace(/\s+/g,' ').trim();
    if(noQ(buf)===noQ(cur.ans)){
      locked=true; status=[...buf].map(()=>'good'); render(); sfx('bubble'); dscore++; sc.textContent=dscore;
      msg.className='dmsg ok'; msg.textContent='Молодец! '+cur.ans+((cur.ans.includes('?')&&!buf.includes('?'))?'  (не забудь «?»)':'');
      let up=false;
      if(dlevel&&!T){ prog.ok[dlevel]=(prog.ok[dlevel]||0)+1; showDesc();
        if(prog.ok[dlevel]>=DONE_N && !prog.done[dlevel]){ prog.done[dlevel]=1; up=dlevel<4; msg.textContent='Уровень '+dlevel+' пройден! 🎉'+(up?' Переходим на '+(dlevel+1):''); } }
      saveProg(); dropFish();
      if(up){ setTimeout(()=>{ dlevel++; dq=[]; dictation(lid); },2600); } else setTimeout(next,2200);
    }else{
      tries++; const fold=c=>(c||'').toLowerCase().replace('ё','е'), A=[...cur.ans];
      status=[...buf].map((ch,i)=>(fold(ch)===fold(A[i])?'good':'bad')); render();
      typed.classList.remove('shake'); void typed.offsetWidth; typed.classList.add('shake');
      msg.className='dmsg bad';
      msg.textContent=tries>=2?('Подсказка: '+cur.hint.replace(/-/g,'·')):'Ещё раз! Послушай и проверь буквы.';
    }
  }
  /* рыбки и котик-тамагочи */
  const pcat=dtop.querySelector('.pcat'), fbox=dtop.querySelector('.fishbox'), fcount=dtop.querySelector('.fcount');
  const H12=12*3600*1000, CATIMG=['img/cat3solo.webp','img/catfat1.webp','img/catfat2.webp','img/catfat2.webp'];
  const STAGEMSG=['','Ням! Стал пухлее','Ещё толще!','Мур-р-р! Погладь меня'];
  function decay(){ if(prog.lastFed && Date.now()-prog.lastFed>H12){ prog.fed=0; prog.lastFed=0; saveProg(); } }
  const stageOf=()=>{ const f=prog.fed||0; return f>=9?3:f>=6?2:f>=3?1:0; };
  function showCat(){ const st=stageOf(); const src=CATIMG[st]; if(!pcat.src.endsWith(src)) pcat.src=src; pcat.dataset.st=st; }
  function bubble(text,x,y){ const b=document.createElement('div'); b.className='say'; b.textContent=text; b.style.left=Math.max(6,Math.min(innerWidth-170,x))+'px'; b.style.top=y+'px'; document.body.appendChild(b); setTimeout(()=>b.remove(),1400); }
  decay(); showCat(); clearInterval(window._dti); window._dti=setInterval(()=>{ decay(); showCat(); },60000);
  const FC=['#ffb36b','#ff8fb1','#7fd1ff','#9be3a8','#c9a7ff','#ffd95e'];
  const fishSVG=c=>'<svg viewBox="0 0 84 50" width="100%" height="100%"><path d="M58 25L80 8Q73 25 80 42Z" fill="'+c+'" stroke="#2a2230" stroke-width="3" stroke-linejoin="round"/><ellipse cx="34" cy="25" rx="28" ry="18" fill="'+c+'" stroke="#2a2230" stroke-width="3"/><path d="M30 8Q38 0 46 9" fill="'+c+'" stroke="#2a2230" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M42 14q4 11 0 22M50 17q3 8 0 16" fill="none" stroke="#2a2230" stroke-opacity=".3" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="21" r="5" fill="#fff" stroke="#2a2230" stroke-width="2"/><circle cx="19" cy="21.5" r="2.2" fill="#2a2230"/><path d="M12 30q4 4 8 0" fill="none" stroke="#2a2230" stroke-width="2.5" stroke-linecap="round"/><circle cx="27" cy="30" r="3" fill="#ff7aa8" fill-opacity=".55"/></svg>';
  const SLOTS=6;
  function freeSlot(){ const used=new Set([...fbox.querySelectorAll('.fish:not(.eating)')].map(f=>+f.dataset.slot)); for(let i=0;i<SLOTS;i++) if(!used.has(i)) return i; return -1; }
  function addFish(animate){
    const slot=freeSlot(); if(slot<0) return;
    const f=document.createElement('div'); f.className='fish'; f.dataset.slot=slot;
    const rot=Math.round(Math.random()*24-12); f.dataset.rot=rot;
    const col=slot%2, row=Math.floor(slot/2);
    f.style.left=(col*46+Math.random()*4)+'%'; f.style.bottom=(row*36+2+Math.random()*4)+'px'; f.style.transform='rotate('+rot+'deg)';
    f.innerHTML=fishSVG(FC[Math.floor(Math.random()*FC.length)]);
    f.onclick=()=>eat(f); fbox.appendChild(f);
    if(animate){
      f.style.pointerEvents='none';
      const dist=f.getBoundingClientRect().top+90;
      const an=f.animate([{transform:'translateY('+(-dist)+'px) rotate('+(rot-50)+'deg)'},{transform:'translateY(0) rotate('+rot+'deg)'}],{duration:Math.min(1100,500+dist),easing:'cubic-bezier(.35,.05,.7,1.25)'});
      an.onfinish=()=>{ f.style.pointerEvents=''; };
    }
  }
  function syncFish(){
    const want=Math.min(prog.fish||0,SLOTS);
    while(fbox.querySelectorAll('.fish:not(.eating)').length<want) addFish(false);
    fcount.textContent=(prog.fish>SLOTS)?('+'+(prog.fish-SLOTS)):'';
  }
  function eat(f){
    if(f.classList.contains('eating')) return; f.classList.add('eating');
    lock(); if(spk.classList.contains('on')){ pendingSpeak=true; } stopAll(); spk.classList.remove('on');
    setTimeout(unlock,440+2450);
    const fr=f.getBoundingClientRect(), cr=pcat.getBoundingClientRect(), rot=+f.dataset.rot||0;
    const dx=(cr.left+cr.width*.4)-(fr.left+fr.width/2), dy=(cr.top+cr.height*.55)-(fr.top+fr.height/2);
    const an=f.animate([{transform:'rotate('+rot+'deg)'},{transform:'translate('+dx*.5+'px,'+(dy-40)+'px) rotate('+(rot+20)+'deg)',offset:.5},{transform:'translate('+dx+'px,'+dy+'px) scale(.25)',opacity:.3}],{duration:560,easing:'ease-in',fill:'forwards'});
    setTimeout(()=>{ chomp(); pcat.classList.remove('chew','munch'); void pcat.offsetWidth; pcat.classList.add('munch'); },440);
    an.onfinish=()=>{
      f.remove(); decay();
      const before=stageOf();
      prog.fish=Math.max(0,(prog.fish||0)-1); prog.eaten=(prog.eaten||0)+1; prog.fed=(prog.fed||0)+1; prog.lastFed=Date.now(); saveProg();
      const st=stageOf(); showCat(); syncFish();
      const r=pcat.getBoundingClientRect();
      if(st>before){ setTimeout(()=>{ pcat.classList.remove('munch','chew','grow'); void pcat.offsetWidth; pcat.classList.add('grow'); const r2=pcat.getBoundingClientRect(); bubble(STAGEMSG[st],r2.left-40,r2.top-30); if(st===3) setTimeout(purr,700); },2000); }
      else bubble('Ням!',r.left+10,r.top-26);
    };
  }
  let purring=false;
  function purr(){
    if(purring) return; purring=true; lock(); pcat.classList.add('purr');
    const a=new Audio('audio/cat_purr.mp3'); a.volume=.9;
    let ended=false; const end=()=>{ if(ended) return; ended=true; purring=false; pcat.classList.remove('purr'); unlock(); };
    a.onended=end; a.onerror=end; const p=a.play(); if(p&&p.catch) p.catch(end);
    setTimeout(end,4600);
  }
  pcat.onclick=()=>{
    decay(); showCat();
    if(stageOf()>=3) purr(); else { meow(); pcat.classList.remove('chew'); void pcat.offsetWidth; pcat.classList.add('chew'); }
  };
  function dropFish(){
    prog.fish=(prog.fish||0)+1; saveProg();
    if(freeSlot()>=0) addFish(true);
    fcount.textContent=(prog.fish>SLOTS)?('+'+(prog.fish-SLOTS)):'';
    setTimeout(()=>{ pcat.classList.remove('chew'); void pcat.offsetWidth; pcat.classList.add('chew'); },700);
  }
  // клавиатура
  let ki=0;
  function mk(label,cls,fn,vc,nopop){
    const b=el('<button class="key k'+(ki%5)+' ic'+(ki%4)+(cls?' '+cls:'')+(vc?' '+vc:'')+'">'+label+'</button>'); ki++;
    const wide=/w2|w4|w5/.test(cls||'');
    b.onclick=()=>{ if(!nopop) sfx('pop'); fn(); if(!wide){ b.classList.add('cat'); clearTimeout(b._t); b._t=setTimeout(()=>b.classList.remove('cat'),230); } }; return b;
  }
  const letterKey=ch=>mk(ch,'',()=>{ addKey(ch); sayLetter(ch); }, VOW.includes(ch)?'v':(ch==='ь'||ch==='ъ'?'sg':'c'), true);
  KB.forEach(r=>{ const row=el('<div class="kr"></div>'); r.forEach(ch=>row.appendChild(letterKey(ch))); kb.appendChild(row); });
  const r4=el('<div class="kr"></div>');
  r4.appendChild(letterKey('ё')); r4.appendChild(letterKey('ъ'));
  r4.appendChild(mk('?','',()=>{ addKey('?'); sayLetter('?'); },'sg',true));
  r4.appendChild(mk('пробел','w4 small',()=>{ if(buf&&!buf.endsWith(' ')) addKey(' '); },'c'));
  r4.appendChild(mk('⌫','w2 del',back,'c'));
  r4.appendChild(mk('✓','w2 okk',check,'c'));
  kb.appendChild(r4);
  syncFish();
  if(location.search.includes('dbg')) window._cur=()=>cur;
  spk.onclick=speak;
  dtop.querySelector('.skip').onclick=()=>{ sfx('pop'); next(); };
  window.scrollTo(0,0); fitAll(); next();
}

function units(){
  const s=new Set(), w=new Set(), p=new Set();
  L.forEach(l=>l.families.forEach(f=>f.forEach(txt=>{
    const tk=txt.split(' ');
    tk.forEach(t=>{ if(t.includes('-')){ t.split('-').forEach(x=>s.add(clean(x).toLowerCase())); } w.add(clean(t).replace(/-/g,'').toLowerCase()); });
    if(tk.length>1) p.add(tk.map(t=>clean(t).replace(/-/g,'')).join(' ').toLowerCase());
  })));
  return {s:[...s],w:[...w],p:[...p]};
}
function audioList(){
  stopAll(); setBg(5); $app.innerHTML='';
  const top=el('<div class="top"><button class="back">←</button><div class="banner f5" style="flex:1"><div class="bigtitle fit1">Что озвучить</div></div></div>');
  top.querySelector('.back').onclick=()=>{location.hash='home'}; $app.appendChild(top);
  const u=units(); const box=el('<div class="listbox"><div>Файлы: <code>название.mp3</code> . Пока файла нет — читает голос телефона.</div></div>');
  [['Слоги',u.s],['Слова',u.w],['Фразы',u.p]].forEach(([h,arr])=>{
    box.appendChild(el('<h3>'+h+' ('+arr.length+')</h3>'));
    const d=el('<div></div>');
    arr.forEach(x=>{
      const sp=el('<div>• '+x+' <span class="no">…</span></div>'); d.appendChild(sp);
      fetch(fileUrl(norm(x)),{method:'HEAD'}).then(r=>{ const m=sp.querySelector('span'); if(r.ok){m.className='ok';m.textContent='✓'} }).catch(()=>{});
    });
    box.appendChild(d);
  });
  $app.appendChild(box); window.scrollTo(0,0);
}
function route(){
  const h=location.hash.replace('#','');
  if(h.startsWith('l-')){ const l=L.find(x=>'l-'+x.id===h); if(l) return lesson(l); }
  if(h==='audio-list') return audioList();
  if(h==='vowels') return dictation(null,true);
  if(h==='dict') return dictation(null);
  if(h.startsWith('dict-')){ const id=h.slice(5); if(L.find(x=>x.id===id)) return dictation(id); }
  home();
}
window.addEventListener('hashchange',route); route();
})();
