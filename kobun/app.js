(()=>{'use strict';
/* ================= utils ================= */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5,CFG=window.FB_CFG||{mode:'student'};let OFF=0;try{if(CFG.mode==='parent')OFF=+localStorage.getItem('kb-off')||0}catch(e){}
const now=()=>Date.now()+OFF;
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const md=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+'（'+'日月火水木金土'[d.getDay()]+'）'};
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pct=(a,b)=>b?Math.round(a/b*100):0;
const root=document.getElementById('root');
let toastT=null;
function toast(m){let el=$('.toast');if(!el){el=document.createElement('div');el.className='toast';document.body.appendChild(el)}el.textContent=m;clearTimeout(toastT);toastT=setTimeout(()=>el.remove(),3200)}
/* ================= state & sync ================= */
const KEY='kobun-'+CFG.mode+'-v1',LKEY='kobun-'+CFG.mode+'-log-v1';
const fresh=()=>({v:1,nick:'',it:{},vb:{},units:{},tests:[],gen:{},pron:{},set:{sfx:true,bgmTrack:'bgm3',bgmVol:.3,voice:true,autoVoice:true,qVoice:true,timer:true,rangeCh:1},upd:0});
let S=fresh(),LOG={};
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&r.v===1)S=Object.assign(fresh(),r,{set:Object.assign(fresh().set,r.set||{})})}catch(e){}
try{LOG=JSON.parse(localStorage.getItem(LKEY)||'{}')||{}}catch(e){LOG={}}
const DB={db:null,uid:null,ref:null,ro:false,owner:false,user:null,sample:null,dict:null,dl:null,tts:null,state:'local',days:new Set()};
const SYNCT={local:'自動で記録中',wait:'接続中…',ok:'同期済み',err:'再接続中…',ro:'閲覧のみ（保存不可）'};
const LS_OK=(()=>{try{localStorage.setItem('kb-t','1');const ok=localStorage.getItem('kb-t')==='1';localStorage.removeItem('kb-t');return ok}catch(e){return false}})();
let errSince=0;
function setSync(s){DB.state=s;if(s==='err'){if(!errSince)errSince=Date.now()}else errSince=0;const el=$('#sync');if(el){el.dataset.s=s;el.querySelector('span').textContent=SYNCT[s]}warnSave()}
/* 記録が保存されない状態は、画面上部の帯ではっきり知らせる */
function warnSave(){let msg='';
 if(DB.state==='ro')msg='⚠ この開き方では記録がサーバーに保存されません（閲覧のみ）。保護者に知らせてください。';
 else if(DB.state==='local'&&!LS_OK)msg='⚠ この端末では記録を保存できません（プライベートブラウズになっていないか確認してください）。';
 else if(false)msg='⚠ サーバーにつながっていないため、記録はこの端末にしか残っていません。';
 else if(DB.state==='err'&&errSince&&Date.now()-errSince>20000)msg='通信できないため、記録はこの端末に自動保存中です（つながると自動で同期されます）。';
 let b=document.getElementById('savewarn');
 if(!msg){if(b)b.remove();return}
 if(!b){b=document.createElement('div');b.id='savewarn';b.setAttribute('role','alert');b.style.cssText='position:sticky;top:0;z-index:25;background:var(--ngb);color:var(--ng);border-bottom:1px solid var(--ng);padding:10px max(18px,env(safe-area-inset-left));font-size:14px;font-weight:700;line-height:1.5';document.body.prepend(b)}
 b.textContent=msg}
setInterval(()=>{if(DB.state==='err')warnSave()},5000);
let wT=null,writing=false,dirty=false;
function save(){S.upd=now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}dirty=true;clearTimeout(wT);wT=setTimeout(flush,500)}
async function flush(){
 if(!DB.ref||DB.ro||writing||!dirty)return;writing=true;dirty=false;
 try{await DB.ref.set(JSON.parse(JSON.stringify(S)));setSync('ok')}
 catch(e){const cd=String(e&&(e.code||e.name)||'')+' '+String(e&&e.message||'');if(/invalid_argument|permission|forbidden|denied|unauth|not_allowed|read.?only/i.test(cd)){DB.ro=true;setSync('ro');toast('サーバーに保存できませんでした。保護者に知らせてください')}else{dirty=true;setSync('err');setTimeout(flush,5000)}}
 writing=false;if(dirty)flush();flushDays()}
let dW=false;
async function flushDays(){if(!DB.db||!DB.uid||DB.ro||dW)return;dW=true;
 for(const d of [...DB.days]){DB.days.delete(d);try{await DB.db.doc('progress/'+DB.uid+'/days/'+d).set({a:LOG[d]||[]})}catch(e){DB.days.add(d);break}}
 dW=false}
function logAns(id,ok,ms,why,mode){const d=ymd(now());(LOG[d]=LOG[d]||[]).push([id,ok?1:0,Math.round(ms),why||'',mode||'',now()]);
 const ks=Object.keys(LOG).sort();while(ks.length>70)delete LOG[ks.shift()];
 try{localStorage.setItem(LKEY,JSON.stringify(LOG))}catch(e){}DB.days.add(d)}
function mergeRemote(r){let ch=false,mine=false;
 for(const k of ['it','vb','pron']){const R=r[k]||{};S[k]=S[k]||{};
  for(const id in R){const a=S[k][id],b=R[id];if(!a||(b.t||0)>(a.t||0)){S[k][id]=b;ch=true}}
  for(const id in S[k]){const b=R[id];if(!b||(S[k][id].t||0)>(b.t||0))mine=true}}
 const RU=r.units||{};
 for(const n of new Set([...Object.keys(RU),...Object.keys(S.units)])){const a=S.units[n]||{},b=RU[n]||{},m=Object.assign({},a);
  if(b.clear&&(!a.clear||b.clear<a.clear))m.clear=b.clear;
  for(const f of ['silver','gold'])if(b[f]&&!a[f])m[f]=b[f];
  for(const f of ['failStd','failAdv'])if(b[f]&&(!a[f]||b[f]>a[f]))m[f]=b[f];
  if(JSON.stringify(m)!==JSON.stringify(a)){S.units[n]=m;ch=true}
  if(JSON.stringify(m)!==JSON.stringify(b))mine=true}
 const ids=new Set(S.tests.map(t=>t.id));for(const t of r.tests||[])if(!ids.has(t.id)){S.tests.push(t);ch=true}
 if(S.tests.length!==(r.tests||[]).length)mine=true;
 S.tests.sort((a,b)=>a.ts-b.ts);if(S.tests.length>120)S.tests=S.tests.slice(-120);
 for(const n in r.gen||{}){const have=new Set((S.gen[n]||[]).map(x=>x.id));for(const g of r.gen[n])if(!have.has(g.id)){(S.gen[n]=S.gen[n]||[]).push(g);ch=true}}
 for(const n in S.gen)if((S.gen[n]||[]).length!==((r.gen||{})[n]||[]).length)mine=true;
 if((r.upd||0)>(S.upd||0)){if(r.nick&&r.nick!==S.nick){S.nick=r.nick;ch=true}if(r.set&&JSON.stringify(r.set)!==JSON.stringify(S.set)){S.set=Object.assign(S.set,r.set);ch=true}}
 else if(r.nick!==S.nick||JSON.stringify(r.set)!==JSON.stringify(S.set))mine=true;
 return{ch,mine}}
/* ログインせずに開いた端末は、端末ごとの固定IDで同じ場所に保存する */
function devId(){let id='';try{id=localStorage.getItem('kb-dev')||''}catch(e){}
 if(!/^d_[a-z0-9]{8,}$/.test(id)){id='d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{localStorage.setItem('kb-dev',id)}catch(e){}}
 return id}
const hasData=()=>Object.keys(S.it).length||Object.keys(S.vb).length||S.nick;
async function initCaps(){
 const c=window.claude;if(!c||typeof c.use!=='function'){setSync('local');return}
 setSync('wait');
 c.use('downloads').then(d=>{DB.dl=d||null}).catch(()=>{});
 let user=null;try{user=await c.use('user')}catch(e){}
 DB.user=user;
 if(user){try{DB.owner=!!(await user.isOwner())}catch(e){}try{DB.uid=await user.id()}catch(e){}}
 if(!DB.uid)DB.uid=devId();
 let db=null;try{db=await c.use('db')}catch(e){}
 DB.db=db;
 if(!db||!DB.uid){setSync('local');softRender();return}
 try{DB.ref=db.doc('progress/'+DB.uid)}catch(e){setSync('local');return}
 const to=setTimeout(()=>{if(DB.state==='wait')setSync('err')},10000);
 DB.ref.onSnapshot(snap=>{
  if(!snap.metadata.fromCache)clearTimeout(to);
  if(snap.exists){const{ch,mine}=mergeRemote(snap.data()||{});
   if(ch){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}softRender()}
   if(mine&&!snap.metadata.fromCache)save();
   if(!snap.metadata.fromCache&&!DB.ro)setSync('ok')}
  else if(!snap.metadata.fromCache){if(hasData())save();setSync(DB.ro?'ro':'ok')}
 },()=>{clearTimeout(to);setSync('err')});
 try{const qs=await db.collection('progress/'+DB.uid+'/days').get();let ch=false;const got=new Set();
  for(const d of qs.docs){got.add(d.id);const a=(d.data()||{}).a||[];const loc=(LOG[d.id]||[]).slice();const seen=new Set(loc.map(x=>x[5]+'|'+x[0]));
   for(const x of a)if(!seen.has(x[5]+'|'+x[0])){loc.push(x);ch=true}
   loc.sort((p,q)=>p[5]-q[5]);LOG[d.id]=loc;if(loc.length>a.length)DB.days.add(d.id)}
  for(const d in LOG)if(!got.has(d))DB.days.add(d);
  if(ch){try{localStorage.setItem(LKEY,JSON.stringify(LOG))}catch(e){}softRender()}
  flushDays()}catch(e){}
 softRender()}
/* ================= sound ================= */
const SFX_FILES={correct:'../media/sfx/correct.mp3',wrong:'../media/sfx/wrong.mp3',timeup:'../media/sfx/timeup.mp3',medal:'../media/sfx/medal.mp3',tap:'../media/sfx/tap.mp3'};
const BGM_TRACKS=[{id:'bgm3',name:'街とフィールド',sub:'ポケモン ソード・シールド'},{id:'bgm2',name:'Walking – Night',sub:'Pokémon GO'},{id:'bgm1',name:'Raid Entry',sub:'Pokémon GO'},{id:'bgm4',name:'Loveあこがれ',sub:''},{id:'bgm5',name:'黄昏 Sunset',sub:'Yuhei Komatsu'},{id:'bgm6',name:'Get Outside!',sub:''}];
let AC=null;const BUF={};let bufLoading=false;
function ac(){try{if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume().catch(()=>{})}catch(e){AC=null}if(AC)loadSfx();return AC}
function loadSfx(){if(bufLoading||!AC)return;bufLoading=true;for(const k in SFX_FILES){fetch((window.KB_AUDIO&&window.KB_AUDIO[k])||SFX_FILES[k]).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((res,rej)=>AC.decodeAudioData(b,res,rej))).then(d=>{BUF[k]=d}).catch(()=>{})}}
function playBuf(k){const b=BUF[k];if(!b||!AC)return false;try{const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=k==='tap'?.45:.9;s.buffer=b;s.connect(g);g.connect(AC.destination);s.start();return true}catch(e){return false}}
function tone(f,t,d,type,g){const c=AC,o=c.createOscillator(),v=c.createGain();o.type=type||'sine';o.frequency.value=f;v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g||.18,t+.015);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v);v.connect(c.destination);o.start(t);o.stop(t+d+.05)}
function sfx(k){if(!S.set.sfx)return;const c=ac();if(!c)return;
 /* iPad対策：音声コンテキストが止まっている間に鳴らすと、再開した瞬間（問題を解いている途中）に遅れて鳴る。止まっていたら再開を試み、すぐ戻らなければ鳴らさない */
 if(c.state!=='running'){const t0=performance.now();try{c.resume().then(()=>{if(performance.now()-t0<250&&c.state==='running')sfxNow(k)}).catch(()=>{})}catch(e){}return}
 sfxNow(k)}
function sfxNow(k){const c=AC;if(!c||c.state!=='running')return;if(playBuf(k))return;const t=c.currentTime+.02;
 if(k==='correct'){tone(988,t,.16);tone(1319,t+.12,.42)}
 else if(k==='wrong'){tone(233,t,.2,'square',.05);tone(175,t+.18,.35,'square',.05)}
 else if(k==='timeup'){[660,520,390].forEach((f,i)=>tone(f,t+i*.12,.22,'triangle',.13))}
 else if(k==='medal'){[523,659,784,1047,1319,1568].forEach((f,i)=>tone(f,t+i*.09,.5,'triangle',.15))}
 else tone(720,t,.06,'sine',.06)}
/* BGM：選んだ曲をアプリを閉じるまでループ再生
   方式：効果音と同じ WebAudio（1つの AudioContext）で鳴らす。<audio> 要素は使わない。
   iPad/iPhone で <audio> と WebAudio が混在すると、効果音の瞬間に BGM が止められるため。
   曲ファイルは「前1秒＋本体150秒＋後1秒」のループ素材。loopStart=1, loopEnd=151 で継ぎ目なく繰り返す */
let bgmOn=false,bgmCur='',bgmSrc=null,bgmGain=null,bgmLoading='',speaking=false,spkT=0,ttsUnlocked=false;const BGMBUF={};
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
function bgmVol(){return S.set.bgmVol??.3}
function bgmNode(){const c=ac();if(!c)return null;if(!bgmGain){bgmGain=c.createGain();bgmGain.gain.value=bgmVol();bgmGain.connect(c.destination);
  c.onstatechange=()=>{if(c.state!=='running'&&!document.hidden)setTimeout(kick,300)}}return c}
function setVol(v){if(bgmGain&&AC){try{bgmGain.gain.cancelScheduledValues(AC.currentTime);bgmGain.gain.setTargetAtTime(v,AC.currentTime,.08)}catch(e){bgmGain.gain.value=v}}}
function stopBgm(){if(bgmSrc){try{bgmSrc.stop()}catch(e){}try{bgmSrc.disconnect()}catch(e){}bgmSrc=null}}
function startBgm(id){const c=AC,b=BGMBUF[id];if(!c||!b||bgmCur!==id)return;stopBgm();
 try{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=1;s.loopEnd=Math.min(b.duration-.05,151);s.connect(bgmGain);s.start(0,1);bgmSrc=s}catch(e){bgmSrc=null}}
function bgm(){const id=S.set.bgmTrack||'';bgmOn=!!id;if(!id){stopBgm();bgmCur='';return}
 const c=bgmNode();if(!c)return;setVol(bgmVol());
 if(bgmCur===id&&bgmSrc)return;bgmCur=id;stopBgm();
 if(BGMBUF[id]){startBgm(id);return}
 if(bgmLoading===id)return;bgmLoading=id;
 (window.__bgmFetch||fetch)((window.KB_BGM&&window.KB_BGM[id])||('bgm/'+id+'.mp3')).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>new Promise((res,rej)=>c.decodeAudioData(a,res,rej)))
  .then(buf=>{if(bgmLoading===id)bgmLoading='';for(const k in BGMBUF)delete BGMBUF[k];BGMBUF[id]=buf;startBgm(id)}).catch(()=>{if(bgmLoading===id)bgmLoading=''})}
function kick(){if(!AC||document.hidden)return;try{if(AC.state!=='running'&&AC.state!=='closed')AC.resume().catch(()=>{})}catch(e){}
 if(bgmOn&&!bgmSrc&&!bgmLoading&&!document.querySelector('.ov'))bgm()}
function duck(on){setVol(on?Math.min(.06,bgmVol()):bgmVol())}
['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,kick,true));
setInterval(kick,2500);
document.addEventListener('visibilitychange',()=>{if(!AC)return;try{if(document.hidden)AC.suspend().catch(()=>{});else kick()}catch(e){}});


/* ================= data ================= */
const WD={};WORDS.forEach(w=>WD[w.n]=w);
const CH=[{n:1,t:'読解必修語',from:1,to:50},{n:2,t:'入試必須語',from:51,to:150},{n:3,t:'最重要敬語',from:151,to:180},{n:4,t:'入試重要語',from:181,to:280},{n:5,t:'入試攻略語',from:281,to:330}];
const U=[];CH.forEach(c=>{for(let s=c.from,k=1;s<=c.to;s+=10,k++){const ws=WORDS.filter(w=>w.n>=s&&w.n<=s+9);U.push({n:U.length+1,ch:c.n,cn:c.t,from:s,to:s+9,k,t:'No.'+s+'〜'+(s+9),sub:ws.slice(0,3).map(w=>w.r[0]).join('・')+'…',words:ws})}});
const UN=Object.fromEntries(U.map(u=>[u.n,u]));
const ITEMS={};
U.forEach(u=>{u.items=[];u.prac=[];u.recall=[];u.conj=[];for(const w of u.words){
 const k={id:'w'+w.n+'k',ty:'wk',w:w.n,u:u.n};if(w.cj&&w.cj.length)k.c=w.cj[0];
 const a={id:'w'+w.n+'a',ty:'k2m',w:w.n,u:u.n};
 [k,a].forEach(x=>ITEMS[x.id]=x);u.items.push(k);u.prac.push(a);
 (w.cj||[]).forEach((cc,i)=>{const f={id:'f:'+w.n+':'+i,ty:'cf',w:w.n,i,c:cc,u:u.n};ITEMS[f.id]=f;u.prac.push(f);u.conj.push(cc)})}});
const FR=[['ず','未然形'],['て','連用形'],['と言ふ','終止形'],['とき','連体形'],['ば','已然形'],['。','命令形']];
const POSN={'動':'動詞','形':'形容詞','形動':'形容動詞','名':'名詞','副':'副詞','連語':'連語','連体':'連体詞','感動':'感動詞'};
const TL={'四':'四段','上一':'上一段','上二':'上二段','下一':'下一段','下二':'下二段','カ変':'カ変','サ変':'サ変','ナ変':'ナ変','ラ変':'ラ変','ク':'ク活用','シク':'シク活用','ナリ':'ナリ活用','タリ':'タリ活用'};
const OPT={'動':['四','上一','上二','下一','下二','カ変','サ変','ナ変','ラ変'],'形':['ク','シク'],'形動':['ナリ','タリ']};
const FORMN=['未然形','連用形','終止形','連体形','已然形','命令形'];
const TYN={wk:'意味と活用を書く',k2m:'古語→意味（選択）',m2k:'意味→古語（選択）',type:'意味→古語（入力）',cf:'活用形の空所補充',cj:'活用の種類＋活用表'};
const WHY={mean:'意味のミス',meanconj:'意味・活用の両方ミス',timeout:'時間切れ',spell:'かなのミス（おしい）',word:'別の語・意味',blank:'未回答',ctype:'活用の種類ミス',form:'活用語尾ミス',both:'種類も語尾もミス'};
const GL={};WORDS.forEach(w=>(GL[w.m]=GL[w.m]||[]).push(w));
const spk=w=>w.r[0];
const gsay=s=>String(s).replace(/[〜～]/g,'').replace(/[()（）]/g,'');
const lev=(a,b)=>{if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]};
function lcsMask(a,b){const m=a.length,n=b.length,L=Array.from({length:m+1},()=>new Array(n+1).fill(0));for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);const ma=new Array(m).fill(false),mb=new Array(n).fill(false);let i=0,j=0;while(i<m&&j<n){if(a[i]===b[j]){ma[i]=mb[j]=true;i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}return{ma,mb}}
const chars=s=>[...s];
function diffHTML(user,model){const a=chars(user),b=chars(model);const{ma,mb}=lcsMask(a,b);
 return{u:a.map((w,i)=>ma[i]?esc(w):'<span class="m">'+esc(w)+'</span>').join('')||'（未回答）',m:b.map((w,i)=>mb[i]?esc(w):'<span class="a">'+esc(w)+'</span>').join('')}}

const vt=s=>esc(s).replace(/[（(]/g,'︵').replace(/[）)]/g,'︶');
/* ================= grading ================= */
const kn=s=>String(s||'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s\u3000・、，,.。「」『』（）()]/g,'');
const lenient=s=>kn(s).replace(/ゐ/g,'い').replace(/ゑ/g,'え').replace(/を/g,'お').replace(/づ/g,'ず').replace(/ぢ/g,'じ');
function gradeKana(v,acc){const u=kn(v);if(!u)return{ok:false,w:'blank',best:acc[0]};
 for(const a of acc)if(kn(a)===u)return{ok:true,best:a};
 const lu=lenient(u);for(const a of acc)if(lenient(a)===lu)return{ok:true,best:a,len:true};
 let d=9,best=acc[0];for(const a of acc){const x=lev(lu,lenient(a));if(x<d){d=x;best=a}}
 return{ok:false,best,w:d<=1?'spell':'word'}}
const acceptOf=w=>[...new Set((GL[w.m]||[w]).flatMap(x=>x.r))];
function cjParts(c){const f=c.f;let st=f[0][0];for(const a of f)for(const x of a){while(st&&!x.startsWith(st))st=st.slice(0,-1)}
 return{st,ends:f.map(a=>a.map(x=>x.slice(st.length)))}}
function cfAcc(c,k,P){let al=c.f[k];if(c.t==='ク'||c.t==='シク'){if(k===0)al=al.filter(x=>x.endsWith('から'));else if(k===1||k===3)al=[al[0]]}if(!al.length)al=c.f[k];return{ends:al.map(x=>x.slice(P.st.length)),full:al}}
const cjLine=c=>c.f.map((a,k)=>FORMN[k][0]+'：'+a.join('/')).join('　');
function cjTable(c){return`<div class="scroll"><table><thead><tr>${FORMN.map(n=>`<th>${n}</th>`).join('')}</tr></thead><tbody><tr>${c.f.map(a=>`<td><b>${esc(a.join(' / '))}</b></td>`).join('')}</tr></tbody></table></div>`}
function chapterOf(n){return CH.find(c=>n>=c.from&&n<=c.to).n}
const sharePart=(a,b)=>{const s=new Set(a.split('・'));return b.split('・').some(x=>s.has(x))};
function distract(w,kind){const acc=new Set(acceptOf(w));
 let pool=WORDS.filter(x=>x.n!==w.n&&x.pos===w.pos&&!sharePart(x.m,w.m)&&!x.r.some(r=>acc.has(r)));
 const same=pool.filter(x=>chapterOf(x.n)===chapterOf(w.n));if(same.length>=6)pool=same;
 const seen=new Set([kind==='m'?w.m:w.w]),out=[];
 for(const x of shuf(pool)){const t=kind==='m'?x.m:x.w;if(seen.has(t))continue;seen.add(t);out.push({t,ok:false});if(out.length===3)break}
 return out}
function makeOpts(w,kind){return shuf([{t:kind==='m'?w.m:w.w,ok:true},...distract(w,kind)])}
function modelOf(it){const w=WD[it.w];if(it.ty==='wk')return w.m+(it.c?'／'+TL[it.c.t]+'／'+cjLine(it.c):'');if(it.ty==='k2m')return w.m;if(it.c)return cjLine(it.c);return w.w}
function qText(it){const w=WD[it.w];if(it.ty==='wk')return w.w;if(it.ty==='k2m')return w.w;if(it.c)return it.c.b;return w.m}
/* 意味の自由記述の判定（ゆるめ） */
const nz=s=>kn(String(s||'').replace(/[〜～~]/g,'')).replace(/[ー\-]/g,'');
function senseVars(m){const out=[];String(m).split(/[・、，,／\/]/).forEach(p=>{p=p.trim();if(!p)return;const a=nz(p),b=nz(p.replace(/[（(][^）)]*[）)]/g,''));if(a)out.push(a);if(b&&b!==a)out.push(b)});return out}
function gradeMeaning(v,m){const u=nz(v);if(!u)return{ok:false,w:'blank'};const vs=senseVars(m);
 for(const s of vs){if(s===u)return{ok:true};if(s.length>=3&&u.includes(s))return{ok:true};if(u.length>=3&&s.includes(u)&&u.length>=s.length*.7)return{ok:true};if(s.length>=5&&lev(s,u)<=Math.floor(s.length/5))return{ok:true}}
 return{ok:false,w:'word'}}

/* ================= progress rules ================= */
const ust=n=>S.units[n]||{};
const st=id=>S.it[id];
const exOk=n=>UN[n].items.filter(it=>st(it.id)?.ok).length;
function retryIds(n){return [...UN[n].items].filter(it=>st(it.id)&&st(it.id).ok===false).map(it=>it.id)}
const allRetry=()=>U.flatMap(u=>retryIds(u.n));
function stdOpen(n){const u=ust(n);if(!u.clear)return{ok:false,why:'全語を正解して習得すると、3日後から受けられます'};
 const at=day0(u.clear)+3*DAY;if(now()<at)return{ok:false,why:md(at)+'から受けられます',at};
 if(u.failStd&&!u.gold){const r=retryIds(n).length;if(r)return{ok:false,why:'解き直しを終えると再受験できます（あと'+r+'問）'};const a2=day0(u.failStd)+DAY;if(now()<a2)return{ok:false,why:md(a2)+'から再受験できます',at:a2}}
 return{ok:true}}
function checkClear(n){if(!UN[n])return;const u=S.units[n]||(S.units[n]={});if(!u.clear&&exOk(n)===UN[n].items.length){u.clear=now();Q&&(Q.cleared=n)}}
function record(id,ok,why,ms,mode,hint){
 const it=ITEMS[id];if(!it)return;
 const x=Object.assign({n:0,c:0,w:0},S.it[id]||{});x.n++;x.t=now();
 if(ok&&!hint){x.c++;x.ok=true;delete x.why}else if(ok&&hint){x.h=(x.h||0)+1}else{x.w++;x.ok=false;x.why=why}
 S.it[id]=x;
 logAns(id,ok,ms,ok&&hint?'hint':why,mode);
 checkClear(it.u);
 save()}
/* ================= icons & bits ================= */
const sv=(d,extra='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const IC={home:sv('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),verb:sv('<path d="M4 4h10a5 5 0 0 1 5 5v11H9a5 5 0 0 1-5-5z"/><path d="M8 9h7M8 13h5"/>'),table:sv('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 4v16"/>'),chart:sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),heart:sv('<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'),spk:sv('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 8a5 5 0 0 1 0 8"/>'),gear:sv('<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),back:sv('<path d="M15 5l-7 7 7 7"/>')};
function medal(kind,on){const g=kind==='gold';const P=g?['#fbe9ad','#c99a28','#a87a12']:['#f1eefb','#9a92c0','#7d75a6'];const nm=g?'金':'銀';
 if(!on)return`<svg class="medal" viewBox="0 0 44 52" role="img" aria-label="${nm}（まだ）"><circle cx="22" cy="31" r="15" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="3 4"/><path d="M15 2h5l-2 12h-5zM24 2h5l2 12h-5z" fill="none" stroke="var(--line)" stroke-width="1.2"/></svg>`;
 return`<svg class="medal pop" viewBox="0 0 44 52" role="img" aria-label="${nm}"><path d="M13 1h8l-3 14h-8z" fill="#5b4a9b"/><path d="M23 1h8l3 14h-8z" fill="#d4477a"/><g transform="translate(22 32)">${[0,1,2,3,4].map(k=>`<path d="M0 0C-9-4-9-15 0-17C9-15 9-4 0 0z" transform="rotate(${k*72})" fill="${P[0]}" stroke="${P[1]}" stroke-width="1.3"/>`).join('')}<circle r="4.2" fill="${P[1]}"/><circle r="1.8" fill="${P[2]}"/></g></svg>`}

/* ================= shell & routing ================= */
let view='home',param=null,Q=null,PAR=null;
function route(){const h=(location.hash||'#home').slice(1);const m=h.match(/^u-(\d+)$/);if(m&&UN[+m[1]]){view='unit';param=+m[1]}else if(['home','stats','analysis','parent'].includes(h)){view=h;param=null}else{view='home'}render()}
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
function softRender(){if(view!=='quiz'&&view!=='result'&&!$('.sheet'))render()}
function shell(main,opt={}){
 const tabs=[['home','ホーム',IC.home],['stats','成績表',IC.table],['analysis','分析',IC.chart]];if(DB.owner)tabs.push(['parent','保護者',IC.heart]);
 const cur=view==='unit'?'home':view;
 return`<header class="top"><div class="brand"><b>古文</b>単語330<small>${CFG.mode==='parent'?'<span class="tag lime">保護者・確認用</span>':'FACTBOOK'}</small></div><div class="sync" id="sync" data-s="${DB.state}"><i></i><span>${SYNCT[DB.state]}</span></div><button class="iconbtn" data-act="settings" aria-label="設定">${IC.gear}</button></header>
 <main class="wrap">${main}</main>
 ${opt.quiz?'':`<nav class="tabs" aria-label="メニュー"><div class="in">${tabs.map(([k,l,i])=>`<button data-act="go" data-to="${k}" ${cur===k?'aria-current="page"':''}>${i}${l}</button>`).join('')}</div></nav>`}`}
function render(){stopTimer();
 if(view==='home')root.innerHTML=shell(vHome());
 else if(view==='unit')root.innerHTML=shell(vUnit(param));
 else if(view==='stats')root.innerHTML=shell(vStats(S));
 else if(view==='analysis')root.innerHTML=shell(vAnalysis(S,LOG));
 else if(view==='parent')root.innerHTML=shell(vParent());
 if(view==='parent'&&DB.owner&&DB.db&&!PAR)loadStudents()}

/* ================= home ================= */
function streak(Lg){let n=0;let d=day0(now());if(!(Lg[ymd(d)]||[]).length)d-=DAY;while((Lg[ymd(d)]||[]).length){n++;d-=DAY}return n}
const CHC={1:'#d4477a',2:'#5b4a9b',3:'#c9962f',4:'#23805f',5:'#3b78b5'};
const rangeCh=()=>S.set.rangeCh??1;
const inRange=u=>rangeCh()===0||u.ch===rangeCh();
function vHome(){
 const rt=allRetry().length,today=(LOG[ymd(now())]||[]).length;
 const openStd=U.filter(u=>stdOpen(u.n).ok&&!ust(u.n).gold);
 const RU=U.filter(inRange);const next=RU.find(u=>!ust(u.n).clear);
 const silver=U.filter(u=>ust(u.n).clear).length,gold=U.filter(u=>ust(u.n).gold).length;
 const ms=[];
 if(rt)ms.push(`<button class="mbtn" data-act="retryAll"><div>解き直し<br><span>間違えたままの問題</span></div><em>${rt}問</em></button>`);
 openStd.forEach(u=>ms.push(`<button class="mbtn" data-act="test" data-k="std" data-n="${u.n}"><div>修了判定テスト<br><span>${esc(u.cn)} ${u.t}（9割で完全習得）</span></div><em>受験OK</em></button>`));
 if(next)ms.push(`<button class="mbtn" data-act="go" data-to="u-${next.n}"><div>続きの問題<br><span>${esc(next.cn)} ${next.t}</span></div><em>${exOk(next.n)}/${next.items.length}</em></button>`);
 if(!ms.length)ms.push(`<button class="mbtn" data-act="go" data-to="analysis"><div>今日のミッションはクリア<br><span>分析で弱点を見てみよう</span></div><em>開く</em></button>`);
 const others=CH.filter(c=>rangeCh()!==0&&c.n!==rangeCh());
 return`<section class="hero"><span class="deco"></span><span class="deco2"></span>
 <div style="position:relative"><p class="small" style="font-weight:800">${S.nick?esc(S.nick)+'の':''}古文単語ノート</p><h1>一語ずつ、<br>確かに。</h1><p>古文単語330。意味も活用も、書けてはじめて習得。</p>
 <div class="streak"><div><b>${streak(LOG)}</b><span>連続日数</span></div><div><b>${today}</b><span>今日の解答</span></div><div><b>${silver}<small style="font-size:14px">習得</small> ${gold}<small style="font-size:14px">完全</small></b><span>33単元中</span></div></div></div>
 <div class="mission"><p style="margin:0;font-weight:900">今日のミッション</p>${ms.slice(0,5).join('')}</div></section>
 <h2>今回の範囲</h2><div class="tg" style="margin-bottom:12px">${[...CH.map(c=>[c.n,'第'+c.n+'章 '+c.t]),[0,'全部']].map(([k,l])=>`<button data-act="range" data-k="${k}" aria-pressed="${rangeCh()===k}">${l}</button>`).join('')}</div>
 <div class="grid">${RU.map(u=>uCard(u)).join('')}</div>
 ${others.length?`<h2>ほかの章</h2><p class="small muted">金のシールは、習得から3日後の修了判定テストに合格するともらえます。</p>${others.map(c=>`<h3>第${c.n}章 ${esc(c.t)}</h3><div class="grid mini">${U.filter(u=>u.ch===c.n).map(u=>uCard(u,true)).join('')}</div>`).join('')}`:''}
`}
function uCard(u,mini){const n=u.n,ok=exOk(n),tot=u.items.length,r=retryIds(n).length,s=ust(n);
 const tags=[];if(s.gold)tags.push('<span class="tag lime">完全習得</span>');else if(s.clear)tags.push('<span class="tag">習得</span>');
 if(r)tags.push(`<span class="tag ng">解き直し ${r}</span>`);
 const so=stdOpen(n);if(!s.gold){if(so.ok)tags.push('<span class="tag pk">判定OK</span>');else if(s.clear&&so.at)tags.push(`<span class="tag">判定 ${md(so.at)}〜</span>`)}
 return`<button class="ucard${mini?' mini':''}" style="--cc:${CHC[u.ch]}" data-act="go" data-to="u-${n}"><div><div class="no">第${u.ch}章 ${esc(u.cn)}</div><div class="tt">${u.t}</div></div><div class="meds">${medal('silver',!!s.clear)}${medal('gold',!!s.gold)}</div>
 <div class="sb">${esc(u.sub)}</div><div class="bar" title="習得 ${ok}/${tot}"><i style="width:${pct(ok,tot)}%;background:var(--pk)"></i><i style="width:${pct(r,tot)}%;background:var(--ng);opacity:.5"></i></div>
 <div class="chips"><span class="tag pk">正解 ${ok}/${tot}</span>${tags.join('')}</div></button>`}

/* ================= unit ================= */
function refBlock(){return`<details class="pt"><summary>表を開く（参考）</summary><div class="scroll"><table><thead><tr><th>種類</th><th>例</th>${FORMN.map(n=>`<th>${n}</th>`).join('')}</tr></thead><tbody>${REF.map(r=>`<tr>${r.map((x,i)=>i<2?`<td><b>${esc(x)}</b></td>`:`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <ul class="small"><li>上一段：「ひ・い・き・に・み・ゐ」の語（干る・射る・着る・煮る・見る・居る）など</li><li>下一段：「蹴る」の1語だけ</li><li>カ変：「来（く）」／サ変：「す・おはす」／ナ変：「死ぬ・往ぬ（去ぬ）」</li><li>ラ変：「あり・をり・はべり・いまそかり」</li></ul><p class="small muted">古文文法の基本事項です。語ごとの活用の種類は一般的な古典文法にもとづいて割り当てています。</p></details>`}
function vUnit(n){const u=UN[n],s=ust(n),ok=exOk(n),r=retryIds(n).length,so=stdOpen(n);
 const md2=(k,t,sub,hot,lock)=>`<button class="mode ${hot?'hot':''} ${lock?'lock':''}" data-act="mode" data-m="${k}" data-n="${n}" ${lock?'disabled':''}><strong>${t}</strong><span>${sub}</span></button>`;
 return`<div class="row" style="margin-top:14px"><button class="btn sec" data-act="go" data-to="home">${IC.back.replace('<svg','<svg width="20" height="20"')}ホーム</button><span class="tag">古文単語330 第${u.ch}章</span></div>
 <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h1 style="margin-right:auto">${u.t}<br><span class="muted" style="font-size:16px">${esc(u.cn)}（${u.k}/${CH.find(c=>c.n===u.ch).to/10-CH.find(c=>c.n===u.ch).from/10+1||''}）</span></h1><div class="row">${medal('silver',!!s.clear)}${medal('gold',!!s.gold)}</div></div>
 <p class="muted small">${s.clear?'習得：'+md(s.clear):'10語すべて「意味」と「活用」の両方が正解すると習得（'+ok+'/'+u.items.length+'）'}${s.clear&&!s.gold?'　／　'+(so.ok?'修了判定テストを受けられます':md(day0(s.clear)+3*DAY)+'から修了判定テスト'):''}${s.gold?' ／ 完全習得：'+md(s.gold.ts)+'（'+s.gold.sc+'点）':''}</p>
 <div class="modes" style="margin-top:12px">
 ${md2('write','① 問題を解く',`意味と活用を答える。全問正解で習得 ${ok}/${u.items.length}`,!s.clear)}
 ${md2('retry','② 解き直し',r?r+'問 残っています':'残りなし',r>0,!r)}
 ${md2('std','③ 修了判定テスト',so.ok?(s.gold?'完全習得ずみ・何度でも挑戦可':'受験できます（全'+u.items.length+'語を書く・9割で合格）'):so.why,so.ok&&!s.gold,!so.ok)}
 </div>
 ${u.conj.length?`<h2>活用の種類まとめ</h2>${refBlock()}`:''}
 <h2>単語リスト</h2><p class="small muted">まず①で解いてから開くと、記憶に残りやすくなります。（p.は本書の索引ページ）</p>
 ${u.words.map(w=>`<details class="pt"><summary>${w.n}　${esc(w.w)}　<span class="tag" style="margin-left:8px">${POSN[w.pos]}</span></summary><div class="ex"><div><div class="en">${esc(w.m)}</div><div class="small muted">本書 p.${esc(w.pg)}${w.cj?'　／　活用：'+w.cj.map(c=>(w.cj.length>1?c.b+' ':'')+TL[c.t]).join('・'):''}</div></div></div>${w.cj?w.cj.map(c=>cjTable(c)).join(''):''}</details>`).join('')}`}

/* ================= quiz engine ================= */
function limitOf(it,ty){return 5+(ty==='wk'?(it.c?120:40):ty==='cj'?90:ty==='cf'?25:ty==='k2m'||ty==='m2k'?15:ty==='type'?35:30)}
function startQuiz(o){Q=Object.assign({i:0,res:[],t0:now()},o);if(!Q.list.length){toast('出題できる問題がありません');Q=null;return}view='quiz';showQ()}
function modeStart(m,n){const u=UN[n];
 if(m==='write'){const g=k=>shuf(u.items.filter(x=>(st(x.id)?.ok===false?'w':st(x.id)?.ok?'o':'n')===k));const ls=[...g('w'),...g('n'),...g('o')];startQuiz({mode:'write',unit:n,title:'問題',list:ls.map(x=>({id:x.id}))})}
 else if(m==='prac'){const not=u.prac.filter(x=>!st(x.id)?.ok),done=u.prac.filter(x=>st(x.id)?.ok);startQuiz({mode:'prac',unit:n,title:'練習',list:shuf(not.length?not:done).slice(0,25).map(x=>({id:x.id}))})}
 else if(m==='retry')startQuiz({mode:'retry',unit:n,title:'解き直し',list:shuf(retryIds(n)).map(id=>({id}))});
 else if(m==='std')testStart('std',n)}
function testStart(k,n){const o=stdOpen(n);if(!o.ok){toast(o.why);return}
 const u=UN[n];startQuiz({mode:'std',unit:n,test:true,kind:'std',title:'修了判定テスト',list:shuf(u.items).map(x=>({id:x.id}))})}
function timed(){return Q.test||S.set.timer}
function showQ(){const e=Q.list[Q.i],it=ITEMS[e.id];if(!it){Q.i++;return Q.i<Q.list.length?showQ():finish()}
 const ty=it.ty,w=WD[it.w];Q.cur={e,it,ty,t0:now(),hint:false,done:false,lim:limitOf(it,ty),ctype:null,opts:null};
 const head=`第${UN[it.u].ch}章 ${UN[it.u].cn}　No.${w.n}`;
 const posTag=`<span class="tag">${POSN[w.pos]}</span>`;let body='';
 if(ty==='k2m'){Q.cur.opts=makeOpts(w,'m');body=`<div class="tzw"><span class="${w.w.length>9?'tz h':'tz'}">${vt(w.w)}</span><div class="tzi">${posTag}<span class="small muted">この古語の意味は？</span></div></div><div class="opts">${Q.cur.opts.map((o,i)=>`<button class="opt" data-act="pick" data-k="${i}">${esc(o.t)}</button>`).join('')}</div>`}
 else if(ty==='m2k'){Q.cur.opts=makeOpts(w,'k');body=`<p class="qja" style="font-size:24px;line-height:1.6">${esc(w.m)}</p><p class="qja">${posTag}　この意味の古語は？</p><div class="opts">${Q.cur.opts.map((o,i)=>`<button class="opt" data-act="pick" data-k="${i}">${esc(o.t)}</button>`).join('')}</div>`}
 else if(ty==='type'){const one=w.r.length===1;body=`<p class="qja" style="font-size:24px;line-height:1.6">${esc(w.m)}</p><p class="qja">${posTag}　この意味の古語を、ひらがなで入力${one?'（'+[...w.r[0]].length+'文字）':''}</p><input class="ans" id="ans" data-b autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="ひらがな（歴史的かなづかい）"><p class="hintw">ゐ・ゑ・を・づ・ぢ は、い・え・お・ず・じ で入力しても正解になります</p>`}
 else if(ty==='cf'){const P=cjParts(it.c),k=Math.floor(Math.random()*6);Q.cur.parts=P;Q.cur.k=k;
  body=`<div class="tzw"><span class="${it.c.b.length>9?'tz h':'tz'}">${vt(it.c.b)}</span><div class="tzi">${posTag}<span class="tag pk">${TL[it.c.t]}</span><span class="small muted">${esc(w.m)}</span></div></div><p class="qja">${k===5?'命令形にして、空所に入る活用語尾を入力':'「'+FR[k][0]+'」に続く形にして、空所に入る活用語尾を入力'}</p><div class="fr"><span class="stem">${esc(P.st)}</span><input class="ans" data-b autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="活用語尾" placeholder="${cfAcc(it.c,k,P).ends.includes('')?'なし':''}"><span class="fol">${k===5?'（命令）':FR[k][0]}</span></div><p class="hintw">形容詞は、つなぐ語に合う形（本活用・カリ活用のどちらか）を答えます。語尾がない場合は空欄で。</p>`}
 else if(ty==='wk'){const opts=it.c?(OPT[w.pos]||OPT['動']):null,P=it.c?cjParts(it.c):null;Q.cur.parts=P;
  body=`<div class="tzw"><span class="${w.w.length>9?'tz h':'tz'}">${vt(w.w)}</span><div class="tzi">${posTag}<span class="small muted">${it.c?'活用する語':'活用しない語'}</span></div></div>
  <h3>① 意味を書く</h3><input class="ans" id="mean" data-b autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${it.c?'next':'done'}" placeholder="現代語の意味（複数あれば1つでOK）">
  ${it.c?`<h3>② 活用の種類</h3><div class="tg" id="ctypes">${opts.map(t=>`<button data-act="ctype" data-t="${t}" aria-pressed="false">${TL[t]}</button>`).join('')}</div>
  <h3>③ 活用語尾 <span class="small muted">（語幹「${esc(P.st)}」のあとの部分。形容詞は本活用・カリ活用どちらか一方でOK。語尾なしは空欄）</span></h3>
  <div class="cjg">${FORMN.map((n,k)=>`<label><span class="small muted">${n}　<span class="stem">${esc(P.st)}＋</span></span><input class="ans" data-b autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${k<5?'next':'done'}" aria-label="${n}"></label>`).join('')}</div>`:''}`}
 else if(ty==='cj'){const P=cjParts(it.c),opts=OPT[w.pos]||OPT['動'];Q.cur.parts=P;
  body=`<div class="tzw"><span class="${it.c.b.length>9?'tz h':'tz'}">${vt(it.c.b)}</span><div class="tzi">${posTag}<span class="small muted">${esc(w.m)}</span></div></div>
  <h3>① 活用の種類</h3><div class="tg" id="ctypes">${opts.map(t=>`<button data-act="ctype" data-t="${t}" aria-pressed="false">${TL[t]}</button>`).join('')}</div>
  <h3>② 活用語尾 <span class="small muted">（語幹「${esc(P.st)}」のあとの部分。形容詞は本活用・カリ活用どちらか一方でOK。語尾なしは空欄）</span></h3>
  <div class="cjg">${FORMN.map((n,k)=>`<label><span class="small muted">${n}　<span class="stem">${esc(P.st)}＋</span></span><input class="ans" data-b autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${k<5?'next':'done'}" aria-label="${n}"></label>`).join('')}</div>`}

 const canHint=!Q.test&&(ty==='cj'||ty==='cf'||(ty==='wk'&&!!it.c));
 root.innerHTML=shell(`<div class="qtop"><button class="btn sec" data-act="quit">やめる</button><span class="tag pk">${esc(Q.title)}</span><span class="pos">${Q.i+1} / ${Q.list.length}</span></div>
 ${timed()?`<div class="timer" id="tm"><i></i></div>`:'<div style="height:16px"></div>'}
 <section class="qcard"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><p class="qkind">${TYN[ty]}　<span class="muted" style="font-weight:700">${esc(head)}</span></p></div>${body}<p class="hintw" id="hint" hidden></p>
 <div class="qact" id="qact">${canHint?'<button class="btn sec" data-act="hint">ヒント</button>':''}${ty==='k2m'||ty==='m2k'?'':`<button class="btn" data-act="submit" id="sub">答え合わせ</button>`}</div>
 <div id="fb"></div>${Q.test?'<p class="small muted" style="margin-top:10px">修了判定：ヒントなし・解説は最後にまとめて表示</p>':''}</section>`,{quiz:true});
 const f=$('[data-b]');if(f&&matchMedia('(pointer:fine)').matches)f.focus();
 if(timed())startTimer()}
let rafId=0;
function startTimer(){const c=Q.cur,bar=$('#tm i'),box=$('#tm');let warned=false;
 const tick=()=>{if(!Q||Q.cur!==c||c.done)return;const left=c.lim*1000-(now()-c.t0);const r=Math.max(0,left/(c.lim*1000));if(bar)bar.style.transform=`scaleX(${r})`;
  if(left<5000&&!warned){warned=true;box&&box.classList.add('warn')}
  if(left<=0){submit(true);return}rafId=requestAnimationFrame(tick)};rafId=requestAnimationFrame(tick)}
function stopTimer(){cancelAnimationFrame(rafId)}
function setCtype(t){const c=Q.cur;if(c.done)return;c.ctype=t;sfx('tap');$$('#ctypes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t))}
function giveHint(){const c=Q.cur,it=c.it,w=WD[it.w],h=$('#hint');if(c.done)return;c.hint=true;sfx('tap');let t='';
 if(c.ty==='type'){const r=w.r[0];t='頭文字：'+r[0]+'… ／ '+[...r].length+'文字'}
 else if(c.ty==='cj'||c.ty==='wk'){setCtype(it.c.t);t='活用の種類は「'+TL[it.c.t]+'」です'}
 else if(c.ty==='cf'){t='これは「'+FR[c.k][1]+'」です。語幹のあとの語尾：'+cfAcc(it.c,c.k,c.parts).ends[0]||'なし'}
 h.textContent=t+'（ヒントを見た正解は記録が進みません）';h.hidden=false;const hb=$('[data-act=hint]');if(hb)hb.disabled=true}
function submit(timeout,pick){const c=Q.cur;if(!c||c.done)return;c.done=true;stopTimer();const ms=now()-c.t0,it=c.it,w=WD[it.w];
 let ok=false,why='',yours='',model=modelOf(it),note='',diff=null;
 if(c.ty==='k2m'||c.ty==='m2k'){const k=pick??-1;ok=k>=0&&c.opts[k].ok;if(!ok)why=k<0?'blank':'word';yours=k>=0?c.opts[k].t:'';
  $$('.opt').forEach(b=>{b.disabled=true;const kk=+b.dataset.k;if(c.opts[kk].ok)b.classList.add('ok');else if(kk===k)b.classList.add('ng')})}
 else if(c.ty==='type'){const el=$('#ans');yours=el?el.value.trim():'';if(el)el.readOnly=true;const g=gradeKana(yours,acceptOf(w));ok=g.ok;if(!ok)why=g.w;if(g.len)note='歴史的かなづかいでは「'+w.r[0]+'」と書きます';
  if(!ok&&yours)diff=diffHTML(yours,g.best);if(el){el.style.borderColor=ok?'var(--ok)':'var(--ng)'}}
 else if(c.ty==='cf'){const el=$('[data-b]'),P=c.parts,A2=cfAcc(it.c,c.k,P);yours=el?el.value.trim():'';if(el)el.readOnly=true;const n0=kn(yours);
  if(A2.ends.includes('')&&(n0===''||n0==='なし'||n0==='ー'||n0==='-'))ok=true;
  else if(n0)ok=A2.ends.some(a=>a&&kn(a)===n0)||A2.full.some(a=>kn(a)===n0)||A2.ends.some(a=>a&&lenient(a)===lenient(n0));
  if(!ok)why=n0?(A2.ends.some(a=>lev(lenient(a),lenient(n0))<=1)?'spell':'form'):'blank';
  const e0=A2.ends[0]||'（なし）';model=P.st+e0+(c.k===5?'（命令形）':FR[c.k][0]);note=FR[c.k][1]+'：'+A2.full.join(' / ');
  if(el)el.style.borderColor=ok?'var(--ok)':'var(--ng)'}
 else if(c.ty==='wk'){const mi=$('#mean');const mv=mi?mi.value.trim():'';if(mi){mi.readOnly=true}
  const gm=gradeMeaning(mv,w.m);const okM=gm.ok;if(mi)mi.style.borderColor=okM?'var(--ok)':'var(--ng)';c.mok=okM;
  let okC=true,cwhy='',cy='';
  if(it.c){const ins=$$('.cjg [data-b]'),P=c.parts;const okT=c.ctype===it.c.t;
   const rs=ins.map((el,k)=>{const v=el.value.trim();const acc=P.ends[k];const n0=kn(v);let good=false,wk='';
    if(acc.includes('')&&(n0===''||n0==='なし'||n0==='ー'||n0==='-'))good=true;
    else if(n0){good=acc.some(a=>a&&kn(a)===n0)||it.c.f[k].some(a=>kn(a)===n0)||(lenient(n0)&&acc.some(a=>a&&lenient(a)===lenient(n0)))}
    else wk='blank';
    el.style.borderColor=good?'var(--ok)':'var(--ng)';el.readOnly=true;return{v,good}});
   const okF=rs.every(r=>r.good);okC=okT&&okF;cwhy=!okT&&!okF?'both':!okT?'ctype':'form';
   cy='／種類：'+(c.ctype?TL[c.ctype]:'未選択')+'／語尾：'+rs.map(r=>r.v||'＿').join('・');
   $$('#ctypes button').forEach(b=>{b.disabled=true;if(b.dataset.t===it.c.t)b.classList.add('okb');else if(b.dataset.t===c.ctype)b.classList.add('ngb')})}
  c.cok=okC;ok=okM&&okC;if(!ok)why=!okM&&!okC&&it.c?'meanconj':!okM?(mv?'mean':'blank'):cwhy;
  yours='意味：'+(mv||'＿')+cy;note=''}
 else if(c.ty==='cj'){const ins=$$('[data-b]'),P=c.parts;const okT=c.ctype===it.c.t;
  const rs=ins.map((el,k)=>{const v=el.value.trim();const acc=P.ends[k];const n0=kn(v);let good=false,wk='';
   if(acc.includes('')&&(n0===''||n0==='なし'||n0==='ー'||n0==='-'))good=true;
   else if(n0){good=acc.some(a=>a&&kn(a)===n0)||it.c.f[k].some(a=>kn(a)===n0)||(lenient(n0)&&acc.some(a=>a&&lenient(a)===lenient(n0)))}
   else wk='blank';
   el.style.borderColor=good?'var(--ok)':'var(--ng)';el.readOnly=true;return{v,good,w:good?'':(wk||'form')}});
  const okF=rs.every(r=>r.good);ok=okT&&okF;if(!ok)why=!okT&&!okF?'both':!okT?'ctype':(rs.some(r=>r.w==='blank')&&rs.every(r=>r.w==='blank'||r.good)&&rs.filter(r=>!r.good).length===6?'blank':'form');
  yours='種類：'+(c.ctype?TL[c.ctype]:'未選択')+'／語尾：'+rs.map(r=>r.v||'＿').join('・');
  $$('#ctypes button').forEach(b=>{b.disabled=true;if(b.dataset.t===it.c.t)b.classList.add('okb');else if(b.dataset.t===c.ctype)b.classList.add('ngb')})}
 if(timeout){ok=false;why='timeout'}
 record(it.id,ok,why,ms,Q.mode,c.hint);
 Q.res.push({id:it.id,ty:c.ty,ok,why,yours,model,hint:c.hint});
 sfx(timeout?'timeup':ok?'correct':'wrong');
 const fb=$('#fb'),qa=$('#qact');if(qa)qa.hidden=true;
 const last=Q.i+1>=Q.list.length;
 if(Q.test){fb.innerHTML=`<div class="fb ${ok?'ok':'ng'}"><div class="vd">${ok?'◯ 正解':timeout?'⏱ 時間切れ':'✕ 不正解'}</div><button class="btn block" style="margin-top:12px" data-act="next" id="nx">${last?'結果を見る':'次へ'}</button></div>`}
 else{const exp=c.ty==='wk'?wordCard(w)+(w.cj?w.cj.map(x=>cjTable(x)).join(''):''):c.ty==='cj'||c.ty==='cf'?`<div class="exp"><b>${esc(it.c.b)}</b>は<b>${TL[it.c.t]}</b>${cjTable(it.c)}<div class="small muted" style="margin-top:6px">語幹「${esc(c.parts.st)}」＋語尾</div></div>`:wordCard(w);
  fb.innerHTML=`<div class="fb ${ok?'ok':'ng'}"><div class="vd">${ok?(c.hint?'◯ 正解（ヒントあり）':'◯ 正解'):timeout?'⏱ 時間切れ':'✕ 不正解'}</div>
  ${why&&!ok?`<span class="tag ng" style="margin-top:6px">${WHY[why]||why}</span>`:''}
  <div class="row" style="margin-top:8px;align-items:flex-start"><div style="flex:1">${c.ty==='cj'||c.ty==='wk'?'':`<div class="model">${diff?`<span class="diff">${diff.m}</span>`:esc(model)}</div>`}${!ok&&yours?`<div class="yours">あなた：${diff?`<span class="diff">${diff.u}</span>`:esc(yours)}</div>`:''}${note?`<div class="small" style="color:var(--ok)">${esc(note)}</div>`:''}</div></div>
  ${c.ty==='wk'&&!ok&&c.mok===false&&(c.cok!==false)&&!Q.test?`<button class="btn sec block" style="margin-top:10px" data-act="ovr">意味は言い換えで合っていた</button>`:''}
  ${c.ty==='wk'?`<div class="small" style="margin-top:8px"><b>意味：</b>${esc(w.m)}</div>`:''}
  ${exp}
  <button class="btn block" style="margin-top:12px" data-act="next" id="nx">${last?'結果を見る':'次へ'}</button></div>`;
  }
 c.ready=true;const nx=$('#nx');if(nx){nx.scrollIntoView({block:'nearest',behavior:'smooth'});if(matchMedia('(pointer:fine)').matches)nx.focus()}}
function overrideMeaning(){const c=Q&&Q.cur;if(!c||c.ty!=='wk'||c.cok===false||Q.test)return;const id=c.it.id,x=S.it[id];if(!x||x.ok)return;
 x.ok=true;x.c=(x.c||0)+1;x.w=Math.max(0,(x.w||1)-1);x.ov=(x.ov||0)+1;delete x.why;
 const r=Q.res.find(y=>y.id===id);if(r){r.ok=true;r.why=''}checkClear(c.it.u);save();sfx('correct');
 const b=$('[data-act=ovr]');if(b)b.remove();const v=$('.fb .vd');if(v)v.textContent='◯ 正解（言い換えとして認めました）';const f=$('.fb');if(f){f.classList.remove('ng');f.classList.add('ok')}}
function wordCard(w){return`<div class="exp"><b>${esc(w.w)}</b>　<span class="tag">${POSN[w.pos]}</span>${w.cj?w.cj.map(c=>`<span class="tag pk">${TL[c.t]}</span>`).join(''):''}<br>${esc(w.m)}<span class="small muted">　（本書 p.${esc(w.pg)}）</span></div>`}
function next(){Q.i++;if(Q.i<Q.list.length)showQ();else finish()}
function reviewLine(x){const it=ITEMS[x.id],w=WD[it.w];
 return`<div class="revi"><div class="small muted">${TYN[x.ty]}${x.why?'　<span class="tag ng">'+(WHY[x.why]||x.why)+'</span>':''}</div><div style="font-weight:800">${esc(qText(it))}</div><div class="row" style="align-items:flex-start;margin-top:4px"><div><div style="color:var(--ok);font-weight:900">${esc(x.model)}</div>${it.c&&it.ty!=='wk'?`<div class="small muted">${TL[it.c.t]}</div>`:`<div class="small muted">${POSN[w.pos]}${w.cj?'・'+TL[w.cj[0].t]:''}</div>`}<div class="small muted">あなた：${esc(x.yours||'（未回答）')}</div></div></div></div>`}
function finish(){stopTimer();const r=Q.res,ok=r.filter(x=>x.ok).length,tot=r.length,sc=pct(ok,tot);let medalHTML='',msg='';
 if(Q.kind&&tot===Q.list.length){const pass=ok/tot>=.9,n=Q.unit,u=S.units[n]||(S.units[n]={});
  S.tests.push({id:'t'+now().toString(36),ts:now(),u:n,kind:Q.kind,ok,tot,sc,pass});
  if(pass){if(!u.gold){u.gold={ts:now(),sc};medalHTML=medal('gold',true)}delete u.failStd}else if(!u.gold)u.failStd=now()
  save();sfx(pass?'medal':'wrong');
  msg=pass?(medalHTML?'合格！ 完全習得、金のシールをゲット':'合格ライン（9割）クリア'):`あと${Math.ceil(tot*.9)-ok}問で合格。間違えた語を書いて解き直して、明日また挑戦しよう`}
 else{sfx(sc>=90?'medal':'tap');msg=sc===100?'全問正解！':sc>=80?'いい感じ。間違いだけもう一度':'間違えた問題をすぐ解き直そう'}
 if(Q.cleared){msg+='　／ 習得！ '+md(day0(now())+3*DAY)+'から修了判定テストが受けられます'}
 const wrong=r.filter(x=>!x.ok);view='result';
 root.innerHTML=shell(`<section style="margin-top:18px"><span class="tag pk">${esc(Q.title)}の結果</span>
 <div class="row" style="margin:10px 0"><div class="score">${ok}<span style="font-size:.4em;color:var(--sub)"> / ${tot}</span></div><div style="width:88px">${medalHTML.replace('class="medal','style="width:88px;height:104px" class="medal')}</div></div>
 <p style="font-size:19px;font-weight:900">${esc(msg)}</p>
 <div class="row" style="margin:14px 0">${wrong.length?`<button class="btn" data-act="again">間違えた${wrong.length}問をもう一度</button>`:''}${Q.unit?`<button class="btn sec" data-act="go" data-to="u-${Q.unit}">単元へ</button>`:''}<button class="btn sec" data-act="go" data-to="home">ホーム</button></div>
 ${wrong.length?`<h2>間違えた問題</h2>${wrong.map(reviewLine).join('')}`:''}</section>`,{quiz:false});
 Q.wrongIds=wrong.map(x=>x.id)}

const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ================= conj ================= */
const REF=[['四段','書く','か','き','く','く','け','け'],['上一段','見る','み','み','みる','みる','みれ','みよ'],['上二段','起く','き','き','く','くる','くれ','きよ'],['下一段','蹴る','け','け','ける','ける','けれ','けよ'],['下二段','受く','け','け','く','くる','くれ','けよ'],['カ変','来','こ','き','く','くる','くれ','こ・こよ'],['サ変','す','せ','し','す','する','すれ','せよ'],['ナ変','死ぬ','な','に','ぬ','ぬる','ぬれ','ね'],['ラ変','あり','ら','り','り','る','れ','れ'],['ク活用','高し（たか）','く／から','く／かり','し','き／かる','けれ','かれ'],['シク活用','美し（うつくし）','しく／しから','しく／しかり','し','しき／しかる','しけれ','しかれ'],['ナリ活用','静かなり','なら','なり／に','なり','なる','なれ','なれ'],['タリ活用','堂々たり','たら','たり／と','たり','たる','たれ','たれ']];
/* ================= stats & analysis ================= */
function analyze(Lg,days){const since=ymd(day0(now())-(days-1)*DAY);const rows=[];for(const d in Lg)if(d>=since)for(const x of Lg[d])rows.push(x);
 const ans=rows.filter(x=>x[3]!=='hint'||x[1]);const tot=ans.length,ok=ans.filter(x=>x[1]&&x[3]!=='hint').length,ms=ans.reduce((s,x)=>s+(x[2]||0),0);
 const byWhy={},byU={},byP={},byT={},byK={},miss={};
 for(const x of ans){const it=ITEMS[x[0]];if(!x[1]){const k=x[3]||'word';byWhy[k]=(byWhy[k]||0)+1;miss[x[0]]=(miss[x[0]]||0)+1}
  if(!it)continue;const good=x[1]&&x[3]!=='hint';const add=(o,k)=>{(o[k]=o[k]||[0,0])[0]++;if(good)o[k][1]++};
  if(it.u)add(byU,it.u);add(byP,WD[it.w].pos);add(byT,it.ty);if(it.c)add(byK,it.c.t)}
 const trend=[];for(let i=13;i>=0;i--){const d=ymd(day0(now())-i*DAY),a=Lg[d]||[];trend.push({d,n:a.length,ok:a.filter(x=>x[1]&&x[3]!=='hint').length})}
 const sd=Object.keys(Lg).filter(d=>d>=since&&Lg[d].length).length;
 return{tot,ok,acc:pct(ok,tot),avg:tot?Math.round(ms/tot/100)/10:0,min:Math.round(ms/60000),byWhy,byU,byP,byT,byK,miss:Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,10),trend,sd,to:pct(byWhy.timeout||0,tot)}}
const hrow=(l,v,max,txt,col)=>`<div class="hrow"><span>${l}</span><span class="tr"><i style="width:${max?Math.round(v/max*100):0}%;${col?'background:'+col:''}"></i></span><span class="v">${txt}</span></div>`;
function unitRows(St){return U.map(u=>{const n=u.n,s=(St.units||{})[n]||{},it=St.it||{};const ok=u.items.filter(x=>it[x.id]?.ok).length;const att=u.items.reduce((a,x)=>a+(it[x.id]?.n||0),0),cor=u.items.reduce((a,x)=>a+(it[x.id]?.c||0),0);
 const rt=[...u.items].filter(x=>it[x.id]&&it[x.id].ok===false).length;return{n,ch:u.ch,cn:u.cn,t:u.t,ok,tot:u.items.length,acc:pct(cor,att),att,rt,clear:s.clear,silver:s.silver,gold:s.gold}})}
function cjCount(St){const it=St.it||{};const ids=Object.keys(ITEMS).filter(k=>ITEMS[k].c);return{done:ids.filter(k=>it[k]?.ok).length,tot:ids.length,wrong:ids.filter(k=>it[k]&&it[k].ok===false).length}}
function vStats(St,ro){const R=unitRows(St);const vc=cjCount(St);
 const tests=(St.tests||[]).slice().reverse().slice(0,15);
 return`${ro?'':'<h1>成績管理表</h1>'}<div class="scroll"><table class="stack"><thead><tr><th>単元</th><th>正解した語</th><th>正答率</th><th>解き直し残</th><th>習得</th><th>完全習得（金）</th></tr></thead><tbody>
 ${R.map(r=>`<tr><td><b>第${r.ch}章</b> ${r.t}</td><td class="n">${r.ok}/${r.tot}</td><td class="n">${r.att?r.acc+'%':'—'}</td><td class="n">${r.rt?'<span class="tag ng">'+r.rt+'</span>':'0'}</td><td>${r.clear?'<span class="tag">習得</span> '+md(r.clear):'—'}</td><td>${r.gold?'<span class="tag lime">金 '+r.gold.sc+'点</span> '+md(r.gold.ts):r.clear?'<span class="small muted">'+md(day0(r.clear)+3*DAY)+'〜</span>':'—'}</td></tr>`).join('')}</tbody></table></div>
 <h2>活用つきの語・練習</h2><div class="kpis"><div class="kpi"><b>${vc.done}</b><span>正解済み / ${vc.tot}問</span></div><div class="kpi"><b style="color:var(--ng)">${vc.wrong}</b><span>解き直し待ち</span></div></div>
 <h2>テストの履歴</h2>${tests.length?`<div class="scroll"><table><thead><tr><th>日付</th><th>単元</th><th>モード</th><th>得点</th><th>結果</th></tr></thead><tbody>${tests.map(t=>`<tr><td>${md(t.ts)}</td><td>${UN[t.u]?'第'+UN[t.u].ch+'章 '+UN[t.u].t:''}</td><td>${'修了判定'}</td><td class="n">${t.ok}/${t.tot}（${t.sc}%）</td><td>${t.pass?'<span class="tag ok">合格</span>':'<span class="tag ng">不合格</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">まだありません。習得した3日後から受けられます。</p>'}`}
function vAnalysis(St,Lg,ro){const A=analyze(Lg,30);const W=Object.entries(A.byWhy).sort((a,b)=>b[1]-a[1]);const wmax=Math.max(1,...W.map(x=>x[1]));
 const Pn=Object.entries(A.byP).map(([k,v])=>({l:POSN[k]||k,acc:pct(v[1],v[0]),n:v[0]})).filter(x=>x.n>=3).sort((a,b)=>a.acc-b.acc);
 const Un=Object.entries(A.byU).map(([k,v])=>({l:UN[k]?`第${UN[k].ch}章 ${UN[k].t}`:k,acc:pct(v[1],v[0]),n:v[0]})).filter(x=>x.n>=5).sort((a,b)=>a.acc-b.acc);
 const Kn=Object.entries(A.byK).map(([k,v])=>({l:TL[k]||k,acc:pct(v[1],v[0]),n:v[0]})).filter(x=>x.n>=2).sort((a,b)=>a.acc-b.acc);
 const T=Object.entries(A.byT).map(([k,v])=>({l:TYN[k]||k,acc:pct(v[1],v[0]),n:v[0]})).sort((a,b)=>a.acc-b.acc);
 const tmax=Math.max(1,...A.trend.map(x=>x.n));
 return`${ro?'':'<h1>間違いの分析</h1><p class="muted">直近30日の解答から集計しています。</p>'}
 <div class="kpis"><div class="kpi"><b>${A.tot}</b><span>解答数</span></div><div class="kpi"><b>${A.acc}%</b><span>正答率</span></div><div class="kpi"><b>${A.avg}秒</b><span>平均解答時間</span></div><div class="kpi"><b>${A.to}%</b><span>時間切れ率</span></div><div class="kpi"><b>${A.sd}日</b><span>学習した日</span></div><div class="kpi"><b>${A.min}分</b><span>解答に使った時間</span></div></div>
 <h2>直近14日</h2><div class="panel"><div class="cols">${A.trend.map(x=>`<div title="${x.d} ${x.n}問"><span>${x.n||''}</span><i style="height:${Math.round(x.n/tmax*90)}%;${x.n&&x.ok/x.n<.7?'background:var(--lil)':''}"></i><span>${+x.d.slice(8)}</span></div>`).join('')}</div><p class="small muted" style="margin:6px 0 0">棒の高さ＝解答数。紫の日は正答率70%未満。</p></div>
 <h2>ミスの種類</h2><div class="panel">${W.length?W.map(([k,v])=>hrow(WHY[k]||k,v,wmax,v+'回','var(--ng)')).join(''):'<p class="muted">まだ間違いはありません。</p>'}</div>
 <h2>弱い単元</h2><div class="panel">${Un.length?Un.slice(0,8).map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">5問以上解いた単元から表示します。</p>'}</div>
 <h2>品詞ごとの正答率</h2><div class="panel">${Pn.length?Pn.map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">3問以上解いた品詞から表示します。</p>'}</div>
 <h2>活用の種類ごとの正答率</h2><div class="panel">${Kn.length?Kn.map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">活用トレーニングを解くと表示されます。</p>'}</div>
 <h2>問題の種類別の正答率</h2><div class="panel">${T.length?T.map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">データがまだありません。</p>'}</div>
 <h2>よく間違える語</h2><div class="panel">${A.miss.length?A.miss.map(([id,c])=>{const it=ITEMS[id];if(!it)return'';const w=WD[it.w];return`<div class="revi"><span class="tag ng">${c}回</span> <span class="small muted">${TYN[it.ty]||''}</span><div style="font-weight:800">${esc(it.c?it.c.b:w.w)}</div><div class="small" style="color:var(--ok)">${esc(w.m)}${it.c?'／'+TL[it.c.t]:''}</div></div>`}).join('')+(ro?'':`<button class="btn" style="margin-top:10px" data-act="missDrill">この語をまとめて解き直す</button>`):'<p class="muted">まだありません。</p>'}</div>`}

/* ================= parent ================= */
async function loadStudents(){PAR={list:null,sel:null,data:null,log:null};
 try{const qs=await DB.db.collection('progress').get();const ids=qs.docs.map(d=>d.id);let prof={};try{if(DB.user&&DB.user.profiles)prof=await DB.user.profiles(ids)||{}}catch(e){}
  PAR.list=qs.docs.map(d=>{const x=d.data()||{};const nm=(x.nick||'')||(prof[d.id]&&prof[d.id].name)||'名前未設定';return{id:d.id,name:nm,me:d.id===DB.uid,data:x}})}
 catch(e){PAR.list=[];PAR.err=true}
 if(view==='parent')render()}
async function pickStudent(id){const s=PAR.list.find(x=>x.id===id);if(!s)return;PAR.sel=id;PAR.data=s.data;PAR.log={};render();
 try{const qs=await DB.db.collection('progress/'+id+'/days').get();qs.docs.forEach(d=>{PAR.log[d.id]=(d.data()||{}).a||[]})}catch(e){}
 if(view==='parent')render()}
function vParent(){if(!DB.owner)return'<h1>保護者</h1><p class="muted">この画面はアプリの持ち主だけが見られます。</p>';
 if(!PAR||!PAR.list)return'<h1>保護者</h1><p class="muted">読み込み中…</p>';
 const s=PAR.list.find(x=>x.id===PAR.sel);
 return`<h1>保護者の画面</h1><p class="muted">生徒の進捗をリアルタイムで見られます（閲覧のみ）。</p>
 ${PAR.err?'<p class="muted">データを読み込めませんでした。</p>':''}
 <div class="row">${PAR.list.length?PAR.list.map(x=>`<button class="btn ${x.id===PAR.sel?'':'sec'}" data-act="pick" data-id="${esc(x.id)}">${esc(x.name)}${x.me?'（自分）':''}</button>`).join(''):'<p class="muted">まだ誰も使っていません。</p>'}</div>
 ${s?`<div class="row" style="margin:16px 0"><button class="btn" data-act="pdf" data-who="par">PDFレポートを保存</button><span class="small muted">最終更新：${s.data.upd?md(s.data.upd)+' '+new Date(s.data.upd).toTimeString().slice(0,5):'—'}</span></div>
 <h2>成績管理表</h2>${vStats(s.data,true)}<h2>分析</h2>${PAR.log?vAnalysis(s.data,PAR.log,true):'<p class="muted">読み込み中…</p>'}`:''}`}

/* ================= PDF ================= */
async function makePDF(St,Lg,name){
 if(!window.jspdf){toast('PDFの準備中です。数秒後にもう一度押してください');return}
 if(!DB.dl){toast('この画面ではファイルを保存できません');return}
 toast('PDFを作っています…');
 try{await document.fonts.ready}catch(e){}
 const W=1240,H=1754,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 const F=(s,w)=>`${w||700} ${s}px "Noto Sans JP","Hiragino Sans",sans-serif`;
 const T=(t,x,y,s,c,w,al)=>{g.font=F(s,w);g.fillStyle=c||'#1b2232';g.textAlign=al||'left';g.fillText(String(t),x,y)};
 g.fillStyle='#fff';g.fillRect(0,0,W,H);g.fillStyle='#1b2a4e';g.fillRect(0,0,W,170);g.fillStyle='#c9a24a';g.fillRect(0,166,W,4);
 T('古文単語330 FACTBOOK　進捗レポート',60,80,40,'#fff',900);T(`${name||''}　作成日 ${ymd(now())}（直近30日）`,60,132,26,'#fff',700);
 const A=analyze(Lg,30);let y=230;
 const k=[['解答数',A.tot+'問'],['正答率',A.acc+'%'],['学習した日',A.sd+'日'],['平均解答時間',A.avg+'秒'],['時間切れ率',A.to+'%'],['連続日数',streak(Lg)+'日']];
 k.forEach((v,i)=>{const x=60+(i%3)*380,yy=y+Math.floor(i/3)*120;g.fillStyle='#eef1f6';g.beginPath();if(g.roundRect)g.roundRect(x,yy,350,100,18);else g.rect(x,yy,350,100);g.fill();T(v[0],x+20,yy+36,22,'#6a6e78');T(v[1],x+20,yy+82,40,'#22386a',900)});
 y+=270;T('章ごとの状況（各章の単元は10語ずつ）',60,y,30,'#1b2232',900);y+=20;
 const cols=[60,420,600,760,940],hd=['章','習得','','完全習得','解き直し残'];g.fillStyle='#eef1f6';g.fillRect(50,y,1140,46);hd.forEach((h,i)=>T(h,cols[i],y+32,20,'#6a6e78'));y+=46;
 const R=unitRows(St);
 CH.forEach(c=>{const rs=R.filter(r=>r.ch===c.n);y+=52;T(`第${c.n}章 ${c.t}`,cols[0],y,22);T(`${rs.filter(r=>r.clear).length}/${rs.length}単元`,cols[1],y,22);T('',cols[2],y,22);T(`${rs.filter(r=>r.gold).length}/${rs.length}`,cols[3],y,22);const rt=rs.reduce((a,r)=>a+r.rt,0);T(rt+'問',cols[4],y,22,rt?'#9d2f2c':'#1b2232');g.fillStyle='#e2dccf';g.fillRect(50,y+16,1140,2)});
 y+=70;const vc=cjCount(St);
 T(`活用の問題：正解済み ${vc.done} / ${vc.tot}問　解き直し待ち ${vc.wrong}問`,60,y,24,'#1b2232',800);
 y+=70;T('ミスの種類',60,y,30,'#1b2232',900);T('弱い単元',650,y,30,'#1b2232',900);y+=24;
 const Wr=Object.entries(A.byWhy).sort((a,b)=>b[1]-a[1]).slice(0,6),wm=Math.max(1,...Wr.map(x=>x[1]));
 Wr.forEach(([kk,v],i)=>{const yy=y+i*52;T(WHY[kk]||kk,60,yy+30,22);g.fillStyle='#e2dccf';g.fillRect(300,yy+12,230,22);g.fillStyle='#9d2f2c';g.fillRect(300,yy+12,230*v/wm,22);T(v+'回',590,yy+31,20,'#1b2232',700,'right')});
 if(!Wr.length)T('まだ間違いはありません',60,y+30,22,'#6a6e78');
 const P=Object.entries(A.byU).map(([kk,v])=>({l:UN[kk]?`第${UN[kk].ch}章 ${UN[kk].t}`:kk,acc:pct(v[1],v[0]),n:v[0]})).filter(x=>x.n>=5).sort((a,b)=>a.acc-b.acc).slice(0,6);
 P.forEach((x,i)=>{const yy=y+i*52;T(x.l,650,yy+30,20);T(x.acc+'%',1180,yy+30,22,x.acc<70?'#9d2f2c':'#2d6b4c',900,'right')});
 if(!P.length)T('5問以上解いた単元から表示',650,y+30,22,'#6a6e78');
 y+=6*52+40;T('よく間違える語',60,y,30,'#1b2232',900);y+=14;
 A.miss.slice(0,6).forEach(([id,c])=>{const it=ITEMS[id];if(!it)return;y+=44;const w=WD[it.w];let q=(it.c?it.c.b+'（'+TL[it.c.t]+'）':w.w)+'　'+w.m;if(q.length>34)q=q.slice(0,34)+'…';T(`${c}回`,60,y,20,'#9d2f2c',900);T(q,140,y,20)});
 const tests=(St.tests||[]).slice(-4).reverse();
 T('修了判定（最近）：'+(tests.length?tests.map(t=>`${UN[t.u]?UN[t.u].t:''}${t.sc}% ${t.pass?'合格':'不合格'}`).join('　'):'まだ受けていません'),60,H-110,20,'#1b2232',700);
 T('古文単語330 FACTBOOK｜修得：演習全問正解→4日後の修了判定（9割）で銀、前の単元を含む発展で金',60,H-60,18,'#6a6e78',700);
 try{const{jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'mm',format:'a4'});pdf.addImage(cv.toDataURL('image/jpeg',.9),'JPEG',0,0,210,297);const blob=pdf.output('blob');
  await DB.dl.save({filename:`古文単語330_進捗_${(name||'student').replace(/[\\/:*?"<>|]/g,'')}_${ymd(now())}.pdf`,data:blob});toast('保存しました。LINEやメールで送れます')}
 catch(e){if(e&&e.code==='declined')return;toast('保存できませんでした'+(e&&e.code?'（'+e.code+'）':''))}}

/* ================= offline & backup ================= */
async function saveFile(name,blob){if(DB.dl){try{await DB.dl.save({filename:name,data:blob});return true}catch(e){if(e&&e.code==='declined')return false}}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);return true}catch(e){return false}}
async function buildOffline(){toast('オフライン用ファイルを作っています…');
 try{const get=async p=>{const r=await fetch(p);if(!r.ok)throw new Error(p);return r.text()};
  const b64=async p=>{const r=await fetch(p);if(!r.ok)throw new Error(p);const u=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return'data:audio/mpeg;base64,'+btoa(s)};
  let html=await get('index.html');const app=await get('app.js'),data=await get('data.js');
  const inl={};for(const k in SFX_FILES)inl[k]=await b64(SFX_FILES[k]);
  const tr=S.set.bgmTrack,bg={};if(tr)bg[tr]=await b64('bgm/'+tr+'.mp3');
  const safe=t=>t.replace(/<\/script/gi,'<\\/script');
  html=html.replace('<script src="config.js"></script>',()=>'<script>window.FB_CFG={mode:"student"};window.KB_OFFLINE=true;window.KB_AUDIO='+JSON.stringify(inl)+';window.KB_BGM='+JSON.stringify(bg)+';</'+'script>')
   .replace('<script src="data.js"></script>',()=>'<script>'+safe(data)+'</'+'script>').replace('<script src="app.js"></script>',()=>'<script>'+safe(app)+'</'+'script>');
  const ok=await saveFile('古文単語330_オフライン版.html',new Blob([html],{type:'text/html'}));if(ok)toast('保存しました')}
 catch(e){toast('作成できませんでした')}}
async function backupSave(){const ok=await saveFile('古文単語330_記録_'+ymd(now())+'.json',new Blob([JSON.stringify({kb:1,S,LOG})],{type:'application/json'}));if(ok)toast('記録を保存しました')}
function backupLoad(file){const rd=new FileReader();rd.onload=()=>{try{const o=JSON.parse(rd.result);if(!o||o.kb!==1)throw 0;mergeRemote(o.S||{});for(const d in o.LOG||{}){const loc=(LOG[d]||[]).slice(),seen=new Set(loc.map(x=>x[5]+'|'+x[0]));for(const x of o.LOG[d])if(!seen.has(x[5]+'|'+x[0]))loc.push(x);loc.sort((p,q)=>p[5]-q[5]);LOG[d]=loc;DB.days.add(d)}
  try{localStorage.setItem(LKEY,JSON.stringify(LOG))}catch(e){}save();toast('記録を読み込みました');$('.sheet')?.remove();render()}catch(e){toast('読み込めないファイルです')}};rd.readAsText(file)}

/* ================= sheets & gate ================= */
function sheet(html){const d=document.createElement('div');d.className='sheet';d.innerHTML=`<div class="in" role="dialog" aria-modal="true">${html}</div>`;d.addEventListener('click',e=>{if(e.target===d){LS.on=false;d.remove()}});document.body.appendChild(d);return d}
const swi=(k,l,s)=>`<div class="set"><div><div style="font-weight:800">${l}</div>${s?`<div class="small muted">${s}</div>`:''}</div><button class="sw" role="switch" aria-checked="${!!S.set[k]}" data-act="sw" data-k="${k}" aria-label="${l}"></button></div>`;
function openSettings(){sheet(`<h2 style="margin-top:0">設定</h2>
 ${swi('sfx','効果音','正解・不正解・時間切れ・合格の音')}
 <div style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="font-weight:800">BGM</div><div class="small muted">アプリを閉じるまでくり返し再生</div>
 <div class="tg" style="margin-top:8px">${[{id:'',name:'なし',sub:''},...BGM_TRACKS].map(t=>`<button data-act="track" data-id="${t.id}" aria-pressed="${(S.set.bgmTrack||'')===t.id}">${esc(t.name)}${t.sub?`<br><span class="small muted" style="font-weight:600">${esc(t.sub)}</span>`:''}</button>`).join('')}</div>
 <label class="row" style="margin-top:10px"><span class="small" style="font-weight:800">音量</span><input type="range" id="bgmvol" min="0" max="1" step="0.05" value="${S.set.bgmVol??.3}" style="flex:1;accent-color:var(--pk)"></label></div>${swi('timer','練習でも制限時間','時間切れは不正解。修了判定は常にON')}
 <div class="set"><div><div style="font-weight:800">ニックネーム</div><div class="small muted">保護者の画面とPDFに表示</div></div><button class="btn sec" data-act="nick">${esc(S.nick||'設定する')}</button></div>
 <div class="set"><div><div style="font-weight:800">保護者にPDFで送る</div><div class="small muted">進捗レポートを保存して、LINEなどで送れます</div></div><button class="btn" data-act="pdf" data-who="me">PDF</button></div>
 <div class="set"><div><div style="font-weight:800">全画面</div></div><button class="btn sec" data-act="fs">全画面にする</button></div>
 <div style="padding:12px 0;border-bottom:1px dashed var(--line)"><div style="font-weight:800">記録の自動保存・オフライン</div><div class="small muted">答えるたびにこの端末へ自動保存します。通信できるときはサーバーにも同期されます。${window.KB_OFFLINE?'（このファイルはオフライン版です）':'圏外でも使いたいときは、オフライン用ファイルを保存してください。'}</div><div class="row" style="margin-top:8px">${window.KB_OFFLINE?'':`<button class="btn sec" data-act="offline">オフライン用ファイルを保存</button>`}<button class="btn sec" data-act="bkSave">記録をバックアップ</button><button class="btn sec" data-act="bkLoad">記録を読み込む</button><input type="file" id="bkfile" accept=".json,application/json" hidden></div></div>
 ${CFG.mode==='parent'?`<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div style="font-weight:800">確認用ツール（この確認用アプリだけ）</div><div class="small muted">日付を進めて「4日後」の流れを試せます。いまの仮の日付：${md(now())}</div>
 <div class="row" style="margin-top:8px"><button class="btn sec" data-act="dbg" data-k="d1">＋1日</button><button class="btn sec" data-act="dbg" data-k="d4">＋4日</button><button class="btn sec" data-act="dbg" data-k="d0">今日に戻す</button><button class="btn sec" data-act="dbg" data-k="reset" style="color:var(--ng)">記録をリセット</button></div></div>`:''}
 <p class="small muted" style="margin-top:14px">保存：${SYNCT[DB.state]}${DB.state==='ro'?'。保護者に知らせてください。':''}<br>制限時間：選択15秒、かな入力35秒、活用形の空所25秒、活用表90秒。</p>
 <button class="btn block" style="margin-top:10px" data-act="closeSheet">閉じる</button>`)}
function openNick(){$('.sheet')?.remove();const d=sheet(`<h2 style="margin-top:0">ニックネーム</h2><p class="muted small">保護者の画面とPDFに表示されます。</p><input class="ans" id="nk" maxlength="16" value="${esc(S.nick)}" placeholder="例：まい"><button class="btn block" style="margin-top:12px" data-act="nickSave">決定</button>`);setTimeout(()=>$('#nk',d)?.focus(),50)}
/* iPad/iPhoneでは、文字入力のキーボードが出ると全画面が強制解除される。入力が必須のアプリなので、これらの端末では全画面を使わない */
const APPLE_TOUCH=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const fsOK=()=>!APPLE_TOUCH&&!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const isFS=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function enterFS(){const el=document.documentElement;try{const f=el.requestFullscreen||el.webkitRequestFullscreen;if(f){const p=f.call(el);if(p&&p.catch)p.catch(()=>{})}}catch(e){}}
function gate(again){$('.ov')?.remove();const d=document.createElement('div');d.className='ov';
 d.innerHTML=`<div class="box"><div class="stk">${medal('silver',true)}${medal('gold',true)}</div><h1>${again?'全画面に戻ります':'古文単語330'}</h1><p>${again?'このアプリは全画面で使います。':'330語を、意味と活用まで書いて覚える。'+(fsOK()?'全画面で始めます。':'')}</p><button class="btn" data-act="start" style="margin-top:16px">${fsOK()?'全画面でスタート':'スタート'}</button></div>`;
 d.addEventListener('click',e=>{if(e.target.closest('[data-act=start]')){ac();if(fsOK())enterFS();d.remove();bgm();if(!S.nick&&!again)openNick()}});document.body.appendChild(d)}
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{if(fsOK()&&!isFS())gate(true);else $('.ov')?.remove()}));

function dbg(b){const k=b.dataset.k;
 if(k==='d1'||k==='d4'){OFF+=(k==='d1'?1:4)*DAY}else if(k==='d0'){OFF=0}
 else if(k==='reset'){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='本当に消す？';return}S=Object.assign(fresh(),{nick:S.nick});LOG={};try{localStorage.setItem(LKEY,'{}')}catch(e){}if(DB.db&&DB.uid){DB.db.collection('progress/'+DB.uid+'/days').get().then(qs=>qs.docs.forEach(d=>DB.db.doc('progress/'+DB.uid+'/days/'+d.id).delete().catch(()=>{}))).catch(()=>{})}save();toast('記録をリセットしました')}
 try{localStorage.setItem('kb-off',String(OFF))}catch(e){}
 $('.sheet')?.remove();render();if(k!=='reset')toast('仮の日付：'+md(now()))}

/* ================= events ================= */
root.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='go'){go(b.dataset.to);return}
 if(a==='ovr'){overrideMeaning();return}
 if(a==='settings'){openSettings();return}
 if(a==='mode'){modeStart(b.dataset.m,+b.dataset.n);return}
 if(a==='test'){testStart(b.dataset.k,+b.dataset.n);return}
 if(a==='range'){S.set.rangeCh=+b.dataset.k;save();render();return}
 if(a==='retryAll'){startQuiz({mode:'retry',unit:null,title:'解き直し（全単元）',list:shuf(allRetry()).map(id=>({id}))});return}
 if(a==='missDrill'){const A=analyze(LOG,30);const ids=A.miss.map(x=>x[0]).filter(id=>ITEMS[id]);startQuiz({mode:'retry',unit:null,title:'よく間違える語',list:ids.map(id=>({id}))});return}
 if(a==='ctype'){setCtype(b.dataset.t);return}
 if(a==='hint'){giveHint();return}
 if(a==='submit'){submit(false);return}
 if(a==='pick'){if(view==='parent'){pickStudent(b.dataset.id);return}submit(false,+b.dataset.k);return}
 if(a==='next'){next();return}
 if(a==='again'){startQuiz({mode:'retry',unit:Q.unit,title:'間違えた問題をもう一度',list:shuf(Q.wrongIds).map(id=>({id}))});return}
 if(a==='quit'){if(Q.test&&!b.dataset.sure){b.dataset.sure='1';b.textContent='中断する？（記録されません）';return}stopTimer();if(!Q.test&&Q.res.length){finish();return}const u=Q.unit;Q=null;go(u?'u-'+u:'home');if(view!=='quiz')render();return}
 if(a==='pdf'){if(b.dataset.who==='par'){const s=PAR.list.find(x=>x.id===PAR.sel);makePDF(PAR.data,PAR.log||{},s?s.name:'')}else makePDF(S,LOG,S.nick);return}
});
document.addEventListener('click',e=>{const b=e.target.closest('.sheet [data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='sw'){const k=b.dataset.k;S.set[k]=!S.set[k];b.setAttribute('aria-checked',S.set[k]);save();if(k==='sfx'&&S.set.sfx)sfx('correct');return}
 if(a==='track'){S.set.bgmTrack=b.dataset.id;save();bgm();$$('.sheet [data-act=track]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.id===S.set.bgmTrack));return}
 if(a==='dbg'){dbg(b);return}
 if(a==='offline'){buildOffline();return}
 if(a==='bkSave'){backupSave();return}
 if(a==='bkLoad'){$('#bkfile').click();return}
 if(a==='closeSheet'){b.closest('.sheet').remove();softRender();return}
 if(a==='nick'){openNick();return}
 if(a==='nickSave'){S.nick=($('#nk').value||'').trim().slice(0,16);save();b.closest('.sheet').remove();softRender();return}
 if(a==='pdf'){makePDF(S,LOG,S.nick);return}
 if(a==='fs'){enterFS();return}});
root.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;const t=e.target;
 if(Q&&Q.cur&&Q.cur.done){e.preventDefault();if(Q.cur.ready&&view==='quiz')next();return}
 if(t.matches('[data-b]')){e.preventDefault();const all=$$('[data-b]');const i=all.indexOf(t);if(i<all.length-1)all[i+1].focus();else submit(false);return}});
document.addEventListener('keydown',e=>{if(view==='quiz'&&Q&&Q.cur&&Q.cur.ready&&e.key==='Enter'&&!e.target.closest('input,textarea')){e.preventDefault();next()}});
window.addEventListener('hashchange',()=>{if(view==='quiz'){stopTimer();Q=null}route()});
document.addEventListener('input',e=>{if(e.target.id==='bgmvol'){S.set.bgmVol=+e.target.value;setVol(S.set.bgmVol)}});
document.addEventListener('change',e=>{if(e.target.id==='bgmvol')save();if(e.target.id==='bkfile'&&e.target.files[0])backupLoad(e.target.files[0])});

/* ================= start ================= */
route();gate(false);initCaps();
setInterval(()=>{if(view==='home'||view==='unit')softRender()},60000);
try{window.__FB={ITEMS:ITEMS,TYN:typeof TYN!=='undefined'?TYN:null,WHY:typeof WHY!=='undefined'?WHY:null}}catch(e){}
})();
