(()=>{'use strict';
/* ================= utils ================= */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5,CFG=window.FB_CFG||{mode:'student',range:[23,28]};let OFF=0;try{if(CFG.mode==='parent')OFF=+localStorage.getItem('fb-off')||0}catch(e){}
const now=()=>Date.now()+OFF;
const cap=s=>String(s).replace(/^([^A-Za-z]*)([a-z])/,(m,a,b)=>a+b.toUpperCase());
const joinS=(pre,mid,post)=>{pre=String(pre||'').replace(/^\([a-z]\)\s*/,'');let m=String(mid||'');if(!pre.trim()||/[.!?]['"]?$/.test(pre.trim())||pre.trim()==='"')m=cap(m);return [pre,m,post].filter(Boolean).join(' ').replace(/ ([.,?!])/g,'$1').replace(/^" /,'"')};
const inRange=n=>n>=CFG.range[0]&&n<=CFG.range[1];
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const md=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+'（'+'日月火水木金土'[d.getDay()]+'）'};
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pct=(a,b)=>b?Math.round(a/b*100):0;
const root=document.getElementById('root');
let toastT=null;
function toast(m){let el=$('.toast');if(!el){el=document.createElement('div');el.className='toast';document.body.appendChild(el)}el.textContent=m;clearTimeout(toastT);toastT=setTimeout(()=>el.remove(),3200)}

/* ================= data ================= */
const ITEMS={};
U.forEach(u=>{u.items.forEach((it,i)=>{it.id=u.n+'-'+(i+1);it.u=u.n;ITEMS[it.id]=it});
 u.recall=[];u.pts.forEach(p=>p.ex.forEach((x,j)=>{const r={id:u.n+'r'+p.k+(j+1),u:u.n,p:p.k,ty:'recall',en:x[0],ja:x[1],key:x[2]};ITEMS[r.id]=r;u.recall.push(r)}))});
const UN=Object.fromEntries(U.map(u=>[u.n,u]));
VERBS.forEach(v=>{ITEMS['v:'+v.b]={id:'v:'+v.b,ty:'verb',u:0,v}});
const PT=(n,k)=>(UN[n]?.pts||[]).find(p=>p.k===k);
const TYN={rw:'書き換え',rs:'書き換え（全文）',fill:'空所補充',choice:'選択',order:'並べ替え',ordt:'並べ替え（タイピング）',trans:'和文英訳',comb:'2文を1文に',recall:'例文の想起',verb:'不規則動詞'};
const WHY={timeout:'時間切れ',spell:'スペルミス',order:'語順',miss:'語の過不足',word:'語の選択',blank:'未回答',form:'活用ミス',ai:'意味・文法'};
const VT={AAA:'AAA型（全部同じ）',ABB:'ABB型（過去＝過去分詞）',ABA:'ABA型（原形＝過去分詞）',ABC:'ABC型（全部ちがう）',AAB:'AAB型（原形＝過去）'};

/* ================= state & sync ================= */
const KEY='fbtest-'+CFG.mode+'-v1',LKEY='fbtest-'+CFG.mode+'-log-v1';
const fresh=()=>({v:1,nick:'',it:{},vb:{},units:{},tests:[],gen:{},pron:{},set:{sfx:true,bgmTrack:'bgm3',bgmVol:.3,voice:true,autoVoice:true,qVoice:true,timer:true},upd:0});
let S=fresh(),LOG={};
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&r.v===1)S=Object.assign(fresh(),r,{set:Object.assign(fresh().set,r.set||{})})}catch(e){}
try{LOG=JSON.parse(localStorage.getItem(LKEY)||'{}')||{}}catch(e){LOG={}}
function regGen(){for(const n in S.gen)for(const g of S.gen[n]){g.u=+n;g.gen=1;ITEMS[g.id]=g}}
regGen();
const DB={db:null,uid:null,ref:null,ro:false,owner:false,user:null,sample:null,dict:null,dl:null,tts:null,state:'local',days:new Set()};
const SYNCT={local:'この端末に保存',wait:'接続中…',ok:'同期済み',err:'再接続中…',ro:'閲覧のみ（保存不可）'};
const LS_OK=(()=>{try{localStorage.setItem('fb-t','1');const ok=localStorage.getItem('fb-t')==='1';localStorage.removeItem('fb-t');return ok}catch(e){return false}})();
let errSince=0;
function setSync(s){DB.state=s;if(s==='err'){if(!errSince)errSince=Date.now()}else errSince=0;const el=$('#sync');if(el){el.dataset.s=s;el.querySelector('span').textContent=SYNCT[s]}warnSave()}
/* 記録が保存されない状態は、画面上部の帯ではっきり知らせる */
function warnSave(){let msg='';
 if(DB.state==='ro')msg='⚠ この開き方では記録がサーバーに保存されません（閲覧のみ）。保護者に知らせてください。';
 else if(DB.state==='local'&&!LS_OK)msg='⚠ この端末では記録を保存できません（プライベートブラウズになっていないか確認してください）。';
 else if(DB.state==='local'&&!DB.db)msg='⚠ サーバーにつながっていないため、記録はこの端末にしか残っていません。';
 else if(DB.state==='err'&&errSince&&Date.now()-errSince>20000)msg='⚠ 記録をサーバーに保存できていません。通信を確認してください（回復すると自動で保存されます）。';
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
function devId(){let id='';try{id=localStorage.getItem('fb-dev')||''}catch(e){}
 if(!/^d_[a-z0-9]{8,}$/.test(id)){id='d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{localStorage.setItem('fb-dev',id)}catch(e){}}
 return id}
const hasData=()=>Object.keys(S.it).length||Object.keys(S.vb).length||S.nick;
async function initCaps(){
 const c=window.claude;if(!c||typeof c.use!=='function'){setSync('local');return}
 setSync('wait');
 c.use('sample').then(s=>{DB.sample=s||null;softRender()}).catch(()=>{});
 c.use('downloads').then(d=>{DB.dl=d||null}).catch(()=>{});
 c.use('tts').then(t=>{if(!t)return;DB.tts=t;try{t.onState(({state})=>{if(state==='speaking'){speaking=true;duck(true);stopSfx()}else if(state==='idle'){speaking=false;duck(false);setTimeout(kick,150)}})}catch(e){}}).catch(()=>{});
 c.use('dictation').then(d=>{if(!d)return;DB.dict=d;
  try{d.onFinal(({text})=>{if(PR){PR.txt=(PR.txt?PR.txt+' ':'')+text;PR.partial='';updPron()}});
   d.onPartial(({text})=>{if(PR){PR.partial=text;updPron()}});
   d.onState(({state})=>{if(PR){const was=PR.on;PR.on=state==='listening';if(was&&!PR.on)scorePron();updPron()}})}catch(e){}
  softRender()}).catch(()=>{});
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
  if(snap.exists){const{ch,mine}=mergeRemote(snap.data()||{});regGen();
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
const SFX_FILES={correct:'sfx/correct.mp3',wrong:'sfx/wrong.mp3',timeup:'sfx/timeup.mp3',medal:'sfx/medal.mp3',tap:'sfx/tap.mp3'};
const BGM_TRACKS=[{id:'bgm3',name:'街とフィールド',sub:'ポケモン ソード・シールド'},{id:'bgm2',name:'Walking – Night',sub:'Pokémon GO'},{id:'bgm1',name:'Raid Entry',sub:'Pokémon GO'},{id:'bgm4',name:'Loveあこがれ',sub:''},{id:'bgm5',name:'黄昏 Sunset',sub:'Yuhei Komatsu'},{id:'bgm6',name:'Get Outside!',sub:''}];
let AC=null;const BUF={};let bufLoading=false;
function ac(){try{if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume().catch(()=>{})}catch(e){AC=null}if(AC)loadSfx();return AC}
function loadSfx(){if(bufLoading||!AC)return;bufLoading=true;for(const k in SFX_FILES){fetch(SFX_FILES[k]).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((res,rej)=>AC.decodeAudioData(b,res,rej))).then(d=>{BUF[k]=d}).catch(()=>{})}}
/* 効果音はまとめて1本の音量つまみ（SFXBUS）を通す。iPadでは読み上げが始まると音が一時停止し、
   読み上げ後に止まっていた効果音の残り（正解音など）が「ピー」と鳴ってしまう。読み上げ開始時にこの束ごと消す */
let SFXBUS=null;
function sfxBus(){if(!AC)return null;if(!SFXBUS){SFXBUS=AC.createGain();SFXBUS.gain.value=1;SFXBUS.connect(AC.destination)}return SFXBUS}
function stopSfx(){if(!SFXBUS)return;try{SFXBUS.gain.value=0;SFXBUS.disconnect()}catch(e){}SFXBUS=null}
function playBuf(k){const b=BUF[k];if(!b||!AC)return false;try{const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=k==='tap'?.45:.9;s.buffer=b;s.connect(g);g.connect(sfxBus());s.start();return true}catch(e){return false}}
function tone(f,t,d,type,g){const c=AC,o=c.createOscillator(),v=c.createGain();o.type=type||'sine';o.frequency.value=f;v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g||.18,t+.015);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v);v.connect(sfxBus());o.start(t);o.stop(t+d+.05)}
function sfx(k){if(!S.set.sfx)return;const c=ac();if(!c)return;
 /* iPad対策：音声コンテキストが止まっている間に鳴らすと、再開した瞬間（問題を解いている途中）に遅れて鳴る。止まっていたら再開を試み、すぐ戻らなければ鳴らさない */
 if(c.state!=='running'){if(speaking)return;const t0=performance.now();try{c.resume().then(()=>{if(performance.now()-t0<250&&c.state==='running')sfxNow(k)}).catch(()=>{})}catch(e){}return}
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
 fetch('bgm/'+id+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>new Promise((res,rej)=>c.decodeAudioData(a,res,rej)))
  .then(buf=>{if(bgmLoading===id)bgmLoading='';for(const k in BGMBUF)delete BGMBUF[k];BGMBUF[id]=buf;startBgm(id)}).catch(()=>{if(bgmLoading===id)bgmLoading=''})}
function kick(){if(!AC||document.hidden||speaking)return;try{if(AC.state!=='running'&&AC.state!=='closed')AC.resume().catch(()=>{})}catch(e){}
 if(bgmOn&&!bgmSrc&&!bgmLoading&&!document.querySelector('.ov'))bgm()}
function duck(on){setVol(on?Math.min(.06,bgmVol()):bgmVol())}
['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,kick,true));
setInterval(kick,2500);
document.addEventListener('visibilitychange',()=>{if(!AC)return;try{if(document.hidden)AC.suspend().catch(()=>{});else kick()}catch(e){}});
let VOICE=null;
function pickVoice(){try{const vs=speechSynthesis.getVoices();VOICE=vs.find(v=>/en[-_]US/i.test(v.lang)&&/Samantha|Google US|Aria|Jenny|Ava/i.test(v.name))||vs.find(v=>/^en[-_]US/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null}catch(e){}}
if('speechSynthesis' in window){pickVoice();try{speechSynthesis.onvoiceschanged=pickVoice}catch(e){}}
function unlockTTS(){if(ttsUnlocked||!('speechSynthesis' in window))return;ttsUnlocked=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}}
/* ================= 録音済み音声（英文） =================
   iPad の読み上げ機能は BGM・効果音とぶつかって途切れや「ピー」音が出るため、
   英文はあらかじめ音声ファイル（voice/）にしておき、効果音と同じ仕組みで鳴らす。ファイルにない英文だけ読み上げ機能を使う */
const VC=window.FB_VOICE||null,VFILE={},VDEC=new Map();let clipSrc=null,clipTok=0,CLIPBUS=null;
function vfile(u){if(!VC||!VC.files[u])return null;if(!VFILE[u])VFILE[u]=fetch(VC.files[u]).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error('voice'))).catch(e=>{delete VFILE[u];throw e});return VFILE[u]}
function clipBus(){if(!CLIPBUS&&AC){CLIPBUS=AC.createGain();CLIPBUS.gain.value=1;CLIPBUS.connect(AC.destination)}return CLIPBUS}
function stopClip(){clipTok++;if(clipSrc){try{clipSrc.stop()}catch(e){}clipSrc=null}}
function playClip(text){const k=VC&&VC.clips[text];if(!k)return false;const c=ac();if(!c)return false;
 try{if(c.state!=='running')c.resume().catch(()=>{})}catch(e){}
 stopClip();const tok=clipTok;speaking=true;duck(true);
 const end=()=>{if(tok===clipTok){clipSrc=null;speaking=false;duck(false)}};
 const go=buf=>{if(tok!==clipTok)return;try{const s=c.createBufferSource();s.buffer=buf;s.connect(clipBus());s.onended=end;s.start();clipSrc=s}catch(e){end()}};
 if(VDEC.has(text)){go(VDEC.get(text));return true}
 const f=vfile(k[0]);if(!f){speaking=false;duck(false);return false}
 f.then(ab=>new Promise((res,rej)=>c.decodeAudioData(ab.slice(k[1],k[1]+k[2]),res,rej))).then(b=>{VDEC.set(text,b);if(VDEC.size>80)VDEC.delete(VDEC.keys().next().value);go(b)}).catch(end);
 return true}
function stopSpeak(){stopClip();clearTimeout(spkT);try{if(DB.tts)DB.tts.stop()}catch(e){}try{if('speechSynthesis' in window&&(speechSynthesis.speaking||speechSynthesis.pending))speechSynthesis.cancel()}catch(e){}speaking=false}
/* 読み上げ：Claudeの音声（tts）が使える人はそちら、使えない人（共有先など）は端末の英語音声 */
function speak(text,rate,delay){if(!S.set.voice||!text)return;clearTimeout(spkT);
 const browser=()=>{if(!('speechSynthesis' in window))return;try{const busy=speechSynthesis.speaking||speechSynthesis.pending;if(busy)speechSynthesis.cancel();
  const say=()=>{const u=new SpeechSynthesisUtterance(text);window.__fbUtt=u;speaking=true;duck(true);stopSfx();
   /* iPad/iPhone：読み上げにiPad側が割り込んで音を止めると、復帰時に「ピー」などの雑音が出ることがある。自分で先に一時停止しておき、読み上げ後に再開する */
   if(APPLE_TOUCH&&AC&&AC.state==='running'){try{AC.suspend().catch(()=>{})}catch(e){}}u.lang='en-US';if(VOICE)u.voice=VOICE;u.rate=rate||.92;
   u.onstart=()=>{speaking=true;duck(true);stopSfx()};
   u.onend=u.onerror=()=>{if(window.__fbUtt===u)window.__fbUtt=null;speaking=false;duck(false);setTimeout(kick,150);setTimeout(kick,900)};
   speechSynthesis.speak(u);setTimeout(()=>{try{if(speechSynthesis.paused)speechSynthesis.resume()}catch(e){}},150);
   setTimeout(()=>{if(speaking&&!speechSynthesis.speaking&&!speechSynthesis.pending){speaking=false;duck(false);kick()}},Math.max(15000,text.length*150))};
  busy?setTimeout(say,120):say()}catch(e){speaking=false}};
 const go=()=>{if(playClip(text))return;if(DB.tts){try{DB.tts.speak(text,{language:'en',rate:rate||.92}).catch(e=>{const c=e&&e.code;if(c==='not_granted'){DB.tts=null;browser()}else if(c!=='viewer_stopped'&&c!=='busy'&&c!=='interrupted')browser()})}catch(e){browser()}}else browser()};
 delay?spkT=setTimeout(go,delay):go()}

/* ================= 録音（スピーキング練習：お手本→自分の声を録音→聞き比べ） ================= */
let REC=null;
let recBlocked=false;
/* アーティファクトの枠でマイクが許可されていなければ出さない（Chrome系は事前に判定、iPadは一度試して失敗したら隠す） */
const canRec=()=>{if(recBlocked||!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder))return false;try{if(document.featurePolicy&&!document.featurePolicy.allowsFeature('microphone'))return false}catch(e){}return true};
function recHTML(){const st=REC?REC.state:'';const has=REC&&(REC.buf||REC.url);
 return `<div class="small muted" style="margin-bottom:6px">スピーキング練習：お手本を聞いてまねして録音し、聞き比べ</div><div class="row">
 <button class="btn ${st==='rec'?'':'sec'}" data-act="rec" style="${st==='rec'?'background:var(--ng)':''}">${IC.mic.replace('<svg','<svg width="18" height="18"')}${st==='rec'?'止める（録音中）':has?'録り直す':'録音する'}</button>
 <button class="btn sec" data-act="recmodel">${IC.spk.replace('<svg','<svg width="18" height="18"')}お手本</button>
 <button class="btn sec" data-act="recplay" ${has?'':'disabled'}>▶ 自分の声</button></div>`}
function updRec(){const w=$('#rec');if(w)w.innerHTML=recHTML()}
function recReset(){if(REC){try{if(REC.mr&&REC.mr.state==='recording')REC.mr.stop()}catch(e){}try{REC.st&&REC.st.getTracks().forEach(t=>t.stop())}catch(e){}try{REC.src&&REC.src.stop()}catch(e){}if(REC.url)URL.revokeObjectURL(REC.url);clearTimeout(REC.to)}REC=null;setVol(bgmVol())}
async function recToggle(){if(REC&&REC.state==='rec'){try{REC.mr.stop()}catch(e){}return}
 if(!canRec()){toast('この端末・画面では録音が使えません');return}
 recReset();stopSpeak();
 let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
 catch(e){recBlocked=true;$('#rec')?.remove();toast('この画面ではマイクが使えないため、録音できません');return}
 setVol(0);
 const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch(e){return false}})||'';
 let mr;try{mr=new MediaRecorder(st,mime?{mimeType:mime}:undefined)}catch(e){st.getTracks().forEach(t=>t.stop());setVol(bgmVol());toast('この画面では録音が使えません');return}
 const ch=[];REC={mr,st,state:'rec',buf:null,url:''};const me=REC;
 mr.ondataavailable=e=>{if(e.data&&e.data.size)ch.push(e.data)};
 mr.onstop=async()=>{try{st.getTracks().forEach(t=>t.stop())}catch(e){}clearTimeout(me.to);setVol(bgmVol());if(REC!==me)return;me.state='done';
  const blob=new Blob(ch,{type:mr.mimeType||mime||'audio/webm'});
  try{const c=ac();const ab=await blob.arrayBuffer();me.buf=await new Promise((res,rej)=>c.decodeAudioData(ab,res,rej))}catch(e){me.url=URL.createObjectURL(blob)}
  updRec();recPlay()};
 mr.start();me.to=setTimeout(()=>{try{if(mr.state==='recording')mr.stop()}catch(e){}},20000);updRec()}
function recPlay(){if(!REC)return;stopSpeak();try{REC.src&&REC.src.stop()}catch(e){}
 if(REC.buf&&AC){kick();const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=1;s.buffer=REC.buf;s.connect(g);g.connect(AC.destination);duck(true);s.onended=()=>duck(false);s.start();REC.src=s}
 else if(REC.url){const a=new Audio(REC.url);a.play().catch(()=>{})}}

/* ================= grading ================= */
const CONTR={"i'm":'i am',"you're":'you are',"he's":'he is',"she's":'she is',"it's":'it is',"we're":'we are',"they're":'they are',"that's":'that is',"there's":'there is',"what's":'what is',"who's":'who is',"i've":'i have',"you've":'you have',"we've":'we have',"they've":'they have',"i'll":'i will',"you'll":'you will',"he'll":'he will',"she'll":'she will',"we'll":'we will',"they'll":'they will',"it'll":'it will',"i'd":'i would',"don't":'do not',"doesn't":'does not',"didn't":'did not',"isn't":'is not',"aren't":'are not',"wasn't":'was not',"weren't":'were not',"haven't":'have not',"hasn't":'has not',"hadn't":'had not',"can't":'cannot',"couldn't":'could not',"won't":'will not',"wouldn't":'would not',"shouldn't":'should not',"mustn't":'must not',"let's":'let us'};
function norm(s,keepComma){s=String(s||'').toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”"『』「」]/g,'').replace(/\u3000/g,' ').replace(/\s+/g,' ').trim();
 s=s.replace(/\bcan not\b/g,'cannot').replace(/[a-z]+'[a-z]+/g,w=>CONTR[w]||w);
 s=s.replace(keepComma?/[.!?;:]/g:/[.,!?;:]/g,' ');
 if(keepComma)s=s.replace(/\s*,\s*/g,' , ').replace(/(\d) , (\d)/g,'$1,$2');
 return s.replace(/\s+/g,' ').trim()}
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function lcsMask(a,b){const m=a.length,n=b.length,L=Array.from({length:m+1},()=>new Array(n+1).fill(0));for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);const ma=new Array(m).fill(false),mb=new Array(n).fill(false);let i=0,j=0;while(i<m&&j<n){if(a[i]===b[j]){ma[i]=mb[j]=true;i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}return{ma,mb,len:L[0][0]}}
function classify(u,a){if(!u)return'blank';const uw=u.split(' '),aw=a.split(' ');if(uw.slice().sort().join(' ')===aw.slice().sort().join(' '))return'order';if(lev(u,a)<=2)return'spell';if(uw.length!==aw.length)return'miss';return'word'}
function gradeSentence(ans,answers,kc){const u=norm(ans,kc);let best=answers[0],bd=1e9;for(const a of answers){const n=norm(a,kc);if(n===u)return{ok:true,best:a};const d=lev(u,n);if(d<bd){bd=d;best=a}}return{ok:false,best,why:classify(u,norm(best,kc))}}
const keepC=it=>(it.u===28&&it.p==='B')||!!(it.w&&it.w.includes(','));
const fillS=(s,arr)=>{let i=0;return s.replace(/\( \)/g,()=>arr[i++]??'＿')};
function modelOf(it,ty){
 if(it.ty==='fill')return fillS(it.s,it.a.map(x=>x[0])).split('\n').pop().replace(/^\([a-d]\)\s*/,'');
 if(it.ty==='choice')return fillS(it.s,[it.o[it.a]]).replace(/ ,/g,',');
 if(it.ty==='order'||it.ty==='rw')return joinS(it.pre,it.a[0],it.post);
 if(it.ty==='trans'||it.ty==='comb'||it.ty==='rs')return it.a[0];
 if(it.ty==='recall')return it.en;
 if(it.ty==='verb')return it.v.b+', '+it.v.p+', '+it.v.pp.split('/')[0];
 return ''}
function diffHTML(user,model,kc){const a=norm(user,kc).split(' ').filter(Boolean),b=norm(model,kc).split(' ').filter(Boolean);const{ma,mb}=lcsMask(a,b);
 return{u:a.map((w,i)=>ma[i]?esc(w):'<span class="m">'+esc(w)+'</span>').join(' ')||'（未回答）',m:b.map((w,i)=>mb[i]?esc(w):'<span class="a">'+esc(w)+'</span>').join(' ')}}

/* ================= progress rules ================= */
const ust=n=>S.units[n]||{};
const st=id=>S.it[id];
const exOk=n=>UN[n].items.filter(it=>st(it.id)?.ok).length;
function retryIds(n){const L=[...UN[n].items,...UN[n].recall,...(S.gen[n]||[])];return L.filter(it=>st(it.id)&&st(it.id).ok===false).map(it=>it.id)}
const allRetry=()=>U.flatMap(u=>retryIds(u.n));
function stdOpen(n){const u=ust(n);if(!u.clear)return{ok:false,why:'演習を全問正解すると、その4日後に受けられます'};
 const at=day0(u.clear)+4*DAY;if(now()<at)return{ok:false,why:md(at)+'から受けられます',at};
 if(u.failStd&&!u.silver){const r=retryIds(n).length;if(r)return{ok:false,why:'解き直しを終えると再受験できます（あと'+r+'問）'};const a2=day0(u.failStd)+DAY;if(now()<a2)return{ok:false,why:md(a2)+'から再受験できます',at:a2}}
 return{ok:true}}
function advOpen(n){const u=ust(n);if(!u.silver)return{ok:false,why:'標準モードで銀をとると挑戦できます'};
 const at=day0(u.silver.ts)+DAY;if(now()<at)return{ok:false,why:md(at)+'から挑戦できます',at};
 if(u.failAdv&&!u.gold){const r=retryIds(n).length;if(r)return{ok:false,why:'解き直しを終えると再挑戦できます（あと'+r+'問）'};const a2=day0(u.failAdv)+DAY;if(now()<a2)return{ok:false,why:md(a2)+'から再挑戦できます',at:a2}}
 return{ok:true}}
function record(id,ok,why,ms,mode,hint){
 const it=ITEMS[id];if(!it)return;
 if(it.ty==='verb'){recVerb(it.v.b,ok,why,ms,mode,hint);return}
 if(id[0]!=='x'){const x=Object.assign({n:0,c:0,w:0},S.it[id]||{});x.n++;x.t=now();
  if(ok&&!hint){x.c++;x.ok=true;delete x.why}else if(ok&&hint){x.h=(x.h||0)+1}else{x.w++;x.ok=false;x.why=why}
  S.it[id]=x}
 logAns(id,ok,ms,ok&&hint?'hint':why,mode);
 if(UN[it.u]&&!it.gen&&id[0]!=='x'){const u=S.units[it.u]||(S.units[it.u]={});if(!u.clear&&exOk(it.u)===UN[it.u].items.length){u.clear=now();Q&&(Q.cleared=it.u)}}
 save()}
function recVerb(b,ok,why,ms,mode,hint){const x=Object.assign({n:0,c:0,st:'new'},S.vb[b]||{});x.n++;x.t=now();
 if(ok&&!hint){x.c++;if(x.st==='new'||x.st==='wrong'){x.st='wait';x.due=day0(now())+4*DAY}else if(x.st==='wait'&&now()>=x.due){x.st='done';delete x.due}}
 else if(!ok){x.st='wrong';delete x.due;x.why=why}
 S.vb[b]=x;logAns('v:'+b,ok,ms,ok&&hint?'hint':why,mode);save()}
const vcat=b=>{const x=S.vb[b];if(!x)return'new';if(x.st==='wait')return now()>=x.due?'due':'wait';return x.st};

/* ================= icons & bits ================= */
const sv=(d,extra='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const IC={home:sv('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),verb:sv('<path d="M4 4h10a5 5 0 0 1 5 5v11H9a5 5 0 0 1-5-5z"/><path d="M8 9h7M8 13h5"/>'),table:sv('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 4v16"/>'),chart:sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),heart:sv('<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'),spk:sv('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 8a5 5 0 0 1 0 8"/>'),mic:sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),gear:sv('<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),back:sv('<path d="M15 5l-7 7 7 7"/>')};
function medal(kind,on){const c=kind==='gold'?['#efe0b4','#c9a24a','#8a6a22']:['#f1f2f5','#a7adb8','#5f6673'];
 if(!on)return`<svg class="medal" viewBox="0 0 44 52" role="img" aria-label="${kind==='gold'?'金':'銀'}（まだ）"><circle cx="22" cy="33" r="15" fill="none" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M15 2h5l-2 13h-5zM24 2h5l2 13h-5z" fill="none" stroke="var(--line)" stroke-width="1.2"/></svg>`;
 return`<svg class="medal pop" viewBox="0 0 44 52" role="img" aria-label="${kind==='gold'?'金':'銀'}"><path d="M13 1h8l-3 15h-8z" fill="#22386a"/><path d="M23 1h8l3 15h-8z" fill="#83283f"/><circle cx="22" cy="33" r="16" fill="${c[1]}"/><circle cx="22" cy="33" r="12.5" fill="${c[0]}" stroke="${c[2]}" stroke-width=".6" stroke-opacity=".5"/><path d="M22 25.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="${c[2]}"/></svg>`}
/* 問題文の英語（答えが分からない形）。空所は間を空けて読む */
function qAudio(it,ty){const en=t=>String(t||'').replace(/\(([a-z])\)\s*/g,'').replace(/[（(][^）)]*[\u3040-\u30ff\u4e00-\u9fff][^）)]*[）)]/g,'').replace(/[\u3040-\u30ff\u4e00-\u9fff\u3000-\u303f\uff01-\uff5e][\s\S]*$/,'').replace(/\(\s*\)/g,' … ').replace(/\s+/g,' ').trim();
 let t='';if(ty==='fill'||ty==='choice')t=it.s.split('\n').map(en).join(' ');else if(ty==='rw'||ty==='rs'||ty==='comb')t=en(it.s);else if(ty==='order'||ty==='ordt')t=(it.pre||it.post)?en((it.pre||'')+' … '+(it.post||'')):'';
 return /[a-z]{2,}.*[a-z]{2,}/i.test(t.replace(/…/g,''))?t:''}
const sayBtn=t=>`<button class="say" data-act="say" data-t="${esc(t)}" aria-label="音声を再生">${IC.spk}</button>`;

/* ================= shell & routing ================= */
let view='home',param=null,Q=null,PR=null,PAR=null;
function route(){const h=(location.hash||'#home').slice(1);const m=h.match(/^u-(\d+)$/);if(m&&UN[+m[1]]){view='unit';param=+m[1]}else if(['home','verbs','stats','analysis','parent'].includes(h)){view=h;param=null}else{view='home'}render()}
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
function softRender(){if(view!=='quiz'&&view!=='result'&&!$('.sheet'))render()}
function shell(main,opt={}){
 const tabs=[['home','ホーム',IC.home],['verbs','不規則動詞',IC.verb],['stats','成績表',IC.table],['analysis','分析',IC.chart]];if(DB.owner)tabs.push(['parent','保護者',IC.heart]);
 const cur=view==='unit'?'home':view;
 return`<header class="top"><div class="brand"><b>論表</b>グラマー<small>${CFG.mode==='parent'?'<span class="tag lime">保護者・確認用</span>':'FACTBOOK'}</small></div><div class="sync" id="sync" data-s="${DB.state}"><i></i><span>${SYNCT[DB.state]}</span></div><button class="iconbtn" data-act="settings" aria-label="設定">${IC.gear}</button></header>
 <main class="wrap">${main}</main>
 ${opt.quiz?'':`<nav class="tabs" aria-label="メニュー"><div class="in">${tabs.map(([k,l,i])=>`<button data-act="go" data-to="${k}" ${cur===k?'aria-current="page"':''}>${i}${l}</button>`).join('')}</div></nav>`}`}
function render(){stopTimer();
 if(view==='home')root.innerHTML=shell(vHome());
 else if(view==='unit')root.innerHTML=shell(vUnit(param));
 else if(view==='verbs')root.innerHTML=shell(vVerbs());
 else if(view==='stats')root.innerHTML=shell(vStats(S));
 else if(view==='analysis')root.innerHTML=shell(vAnalysis(S,LOG));
 else if(view==='parent')root.innerHTML=shell(vParent());
 if(view==='parent'&&DB.owner&&DB.db&&!PAR)loadStudents()}

/* ================= home ================= */
function streak(Lg){let n=0;let d=day0(now());if(!(Lg[ymd(d)]||[]).length)d-=DAY;while((Lg[ymd(d)]||[]).length){n++;d-=DAY}return n}
function vHome(){
 const rt=allRetry().length,today=(LOG[ymd(now())]||[]).length;
 const openStd=U.filter(u=>stdOpen(u.n).ok&&!ust(u.n).silver),openAdv=U.filter(u=>advOpen(u.n).ok&&!ust(u.n).gold);
 const vdue=VERBS.filter(v=>vcat(v.b)==='due').length;
 const RU=U.filter(u=>inRange(u.n));const next=RU.find(u=>!ust(u.n).clear);
 const silver=U.filter(u=>ust(u.n).silver).length,gold=U.filter(u=>ust(u.n).gold).length;
 const ms=[];
 if(rt)ms.push(`<button class="mbtn" data-act="retryAll"><div>解き直し<br><span>間違えたままの問題</span></div><em>${rt}問</em></button>`);
 openStd.forEach(u=>ms.push(`<button class="mbtn" data-act="test" data-k="std" data-n="${u.n}"><div>修了判定・標準<br><span>第${u.n}章 ${esc(u.t)}（9割で銀）</span></div><em>受験OK</em></button>`));
 openAdv.forEach(u=>ms.push(`<button class="mbtn" data-act="test" data-k="adv" data-n="${u.n}"><div>修了判定・発展<br><span>第${u.n}章＋前の章（9割で金）</span></div><em>受験可</em></button>`));
 const vw=VERBS.filter(v=>vcat(v.b)==='wrong').length;if(vw)ms.push(`<button class="mbtn" data-act="vmode" data-m="wrong"><div>不規則動詞の解き直し<br><span>間違えたままの動詞</span></div><em>${vw}語</em></button>`);
 if(vdue)ms.push(`<button class="mbtn" data-act="vmode" data-m="due"><div>不規則動詞<br><span>4日後チェック</span></div><em>${vdue}語</em></button>`);
 if(next)ms.push(`<button class="mbtn" data-act="go" data-to="u-${next.n}"><div>続きの演習<br><span>第${next.n}章 ${esc(next.t)}</span></div><em>${exOk(next.n)}/${next.items.length}</em></button>`);
 if(!ms.length)ms.push(`<button class="mbtn" data-act="go" data-to="verbs"><div>今日のミッションはクリア<br><span>不規則動詞で復習できます</span></div><em>開く</em></button>`);
 return`<section class="hero"><span class="deco"></span><span class="deco2"></span>
 <div style="position:relative"><p class="small" style="font-weight:800">${S.nick?esc(S.nick)+'の':''}文法ダイアリー</p><h1>思い出して、<br>使えるまで。</h1><p>今回の範囲：${esc(rangeLabel())}。答えを見る前に、まず自分の頭で思い出す。</p>
 <div class="streak"><div><b>${streak(LOG)}</b><span>連続日数</span></div><div><b>${today}</b><span>今日の解答</span></div><div><b>${silver}<small style="font-size:14px">銀</small> ${gold}<small style="font-size:14px">金</small></b><span>修得</span></div></div></div>
 <div class="mission"><p style="margin:0;font-weight:900">今日のミッション</p>${ms.slice(0,5).join('')}</div></section>
 <h2>今回の範囲</h2><div class="grid">${RU.map(u=>uCard(u)).join('')}</div>
 <h2>ほかの単元</h2><p class="small muted">修了判定・発展（金）には、前の章の問題も出ます。</p>${groups().map(g=>`<h3>${esc(g.name)}</h3><div class="grid mini">${g.list.map(u=>uCard(u,true)).join('')}</div>`).join('')}
 <h2>トレーニング</h2><div class="grid">
 <button class="ucard" data-act="go" data-to="verbs"><div><div class="no">付録</div><div class="tt">不規則動詞</div></div><div class="meds"><span class="tag lime">${VERBS.filter(v=>vcat(v.b)==='done').length}/${VERBS.length}</span></div><div class="sb">過去形・過去分詞をタイピング。4日後に正解で修得。</div></button>
 <button class="ucard" data-act="go" data-to="analysis"><div><div class="no">分析</div><div class="tt">間違いの傾向</div></div><div class="meds">${IC.chart.replace('<svg','<svg width="36" height="36" style="color:var(--lil)"')}</div><div class="sb">スペル・語順・時間切れなど、ミスの種類と弱点を集計。</div></button></div>`}
const rangeLabel=()=>{const R=U.filter(u=>inRange(u.n));return R.length?(R[0].t+(R.length>1?'〜'+R[R.length-1].t:'')):''};
function groups(){const G=[];for(const u of U){if(inRange(u.n))continue;const nm=u.t.replace(/\(\d+\)$/,'');let g=G.find(x=>x.name===nm);if(!g)G.push(g={name:nm,list:[]});g.list.push(u)}return G}
function uCard(u,mini){const n=u.n,ok=exOk(n),tot=u.items.length,r=retryIds(n).length,s=ust(n);
 const tags=[];if(s.gold)tags.push('<span class="tag lime">金 修得</span>');else if(s.silver)tags.push('<span class="tag">銀 修得</span>');
 if(r)tags.push(`<span class="tag ng">解き直し ${r}</span>`);
 const so=stdOpen(n);if(!s.silver){if(so.ok)tags.push('<span class="tag pk">判定OK</span>');else if(s.clear&&so.at)tags.push(`<span class="tag">判定 ${md(so.at)}〜</span>`)}
 return`<button class="ucard${mini?' mini':''}" data-act="go" data-to="u-${n}"><div><div class="no">第${n}章</div><div class="tt">${esc(u.t)}</div></div><div class="meds">${medal('silver',!!s.silver)}${medal('gold',!!s.gold)}</div>
 <div class="sb">${esc(u.sub)}</div><div class="bar" title="演習 ${ok}/${tot}"><i style="width:${pct(ok,tot)}%;background:var(--pk)"></i><i style="width:${pct(r,tot)}%;background:var(--ng);opacity:.5"></i></div>
 <div class="chips"><span class="tag pk">演習 ${ok}/${tot}</span>${tags.join('')}</div></button>`}

/* ================= unit ================= */
function vUnit(n){const u=UN[n],s=ust(n),ok=exOk(n),r=retryIds(n).length,so=stdOpen(n),ao=advOpen(n);
 const rcOk=u.recall.filter(x=>st(x.id)?.ok).length,gn=(S.gen[n]||[]).length;
 const md2=(k,t,sub,hot,lock)=>`<button class="mode ${hot?'hot':''} ${lock?'lock':''}" data-act="mode" data-m="${k}" data-n="${n}" ${lock?'disabled':''}><strong>${t}</strong><span>${sub}</span></button>`;
 return`<div class="row" style="margin-top:14px"><button class="btn sec" data-act="go" data-to="home">${IC.back.replace('<svg','<svg width="20" height="20"')}ホーム</button><span class="tag">FACTBOOK 第${n}章</span></div>
 <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h1 style="margin-right:auto">${esc(u.t)}<br><span class="muted" style="font-size:16px">${esc(u.sub)}</span></h1><div class="row">${medal('silver',!!s.silver)}${medal('gold',!!s.gold)}</div></div>
 <p class="muted small">${s.clear?'演習クリア：'+md(s.clear):'演習を全問正解（解き直し込み）すると、4日後に修了判定が受けられます'}${s.silver?' ／ 銀：'+md(s.silver.ts)+'（'+s.silver.sc+'点）':''}${s.gold?' ／ 金：'+md(s.gold.ts)+'（'+s.gold.sc+'点）':''}</p>
 <div class="modes" style="margin-top:12px">
 ${md2('recall','① 思い出す',`例文を日本語から英語で再生 ${rcOk}/${u.recall.length}`,!s.clear)}
 ${md2('ex','② 演習',`教科書のExercise ${ok}/${u.items.length}`,!s.clear&&ok<u.items.length)}
 ${md2('retry','③ 解き直し',r?r+'問 残っています':'残りなし',r>0,!r)}
 ${md2('sim','④ 類題',DB.sample?'AIが新しい問題を作ります':'例文を並べ替え・穴埋めにアレンジ',false)}
 ${md2('std','修了判定・標準（銀）',so.ok?(s.silver?'受験済み・何度でも挑戦可':'受験できます（25問・9割で合格）'):so.why,so.ok&&!s.silver,!so.ok)}
 ${md2('adv','修了判定・発展（金）',ao.ok?(s.gold?'受験済み・何度でも挑戦可':'前の章も混ざる25問・9割で合格'):ao.why,ao.ok&&!s.gold,!ao.ok)}
 </div>
 ${gn?`<p class="small muted">AI類題のストック：${gn}問（解き直しにも入ります）</p>`:''}
 <h2>ポイント</h2><p class="small muted">まず①で思い出してから開くと、記憶に残りやすくなります。</p>
 ${u.pts.map(p=>`<details class="pt"><summary>${p.k}　${esc(p.t)}</summary><ul>${p.memo.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>${p.ex.map(x=>`<div class="ex">${sayBtn(x[0])}<div><div class="en">${esc(x[0])}</div><div class="small muted">${esc(x[1])}</div></div></div>`).join('')}</details>`).join('')}`}

/* ================= quiz engine ================= */
function limitOf(it,ty){if(ty==='choice')return 30;if(ty==='fill')return 15+12*it.a.length;if(ty==='order')return 30+5*it.w.length;if(ty==='ordt')return 45+5*it.w.length;if(ty==='verb')return 20;if(ty==='rw')return Math.round(35+4.5*String(it.a[0]).split(/\s+/).length);
 const w=(modelOf(it)||'').split(/\s+/).length;return Math.round(45+8*w)}/* 英作文：英検2級ライティングの目安（意見論述 80〜100語/20分＝約12〜15秒/語）に合わせる */
function startQuiz(o){Q=Object.assign({i:0,res:[],t0:now()},o);if(!Q.list.length){toast('出題できる問題がありません');Q=null;return}view='quiz';showQ()}
function modeStart(m,n){const u=UN[n];
 if(m==='recall'){const g=k=>shuf(u.recall.filter(x=>(st(x.id)?.ok===false?'w':st(x.id)?.ok?'o':'n')===k));startQuiz({mode:'recall',unit:n,title:'思い出す',list:[...g('w'),...g('n'),...g('o')].map(x=>({id:x.id}))})}
 else if(m==='ex'){const not=u.items.filter(x=>!st(x.id)?.ok),done=u.items.filter(x=>st(x.id)?.ok);startQuiz({mode:'ex',unit:n,title:'演習',list:(not.length?not:shuf(done)).map(x=>({id:x.id}))})}
 else if(m==='retry')startQuiz({mode:'retry',unit:n,title:'解き直し',list:shuf(retryIds(n)).map(id=>({id}))});
 else if(m==='sim')similar(n);
 else if(m==='std'||m==='adv')testStart(m,n)}
function testStart(k,n){const o=k==='std'?stdOpen(n):advOpen(n);if(!o.ok){toast(o.why);return}
 const u=UN[n];let list;
 if(k==='std')list=shuf([...shuf(u.items).slice(0,20).map(x=>({id:x.id})),...shuf(u.recall).slice(0,5).map(x=>({id:x.id}))]);
 else{const past=U.filter(x=>x.n<n);const tt=x=>({id:x.id,ty:x.ty==='order'?'ordt':x.ty});
  const cur=shuf(u.items).slice(0,past.length?15:20).map(tt);const pp=past.length?shuf(past.flatMap(x=>[...x.items,...x.recall])).slice(0,10).map(tt):shuf(u.recall).slice(0,5).map(tt);list=shuf([...cur,...pp])}
 startQuiz({mode:k,unit:n,test:true,kind:k,title:k==='std'?'修了判定・標準':'修了判定・発展',list})}
function timed(){return Q.test||S.set.timer}
function showQ(){PR=null;const e=Q.list[Q.i],it=ITEMS[e.id];if(it&&VC){const pf=vfile(it.u||0);if(pf)pf.catch(()=>{})}if(!it){Q.i++;return Q.i<Q.list.length?showQ():finish()}
 const ty=e.ty||it.ty;Q.cur={e,it,ty,t0:now(),hint:false,done:false,lim:limitOf(it,ty),tray:[],pool:null};
 const head=it.ty==='verb'?'付録 不規則動詞':(UN[it.u]?`第${it.u}章 ${UN[it.u].t}${it.p&&PT(it.u,it.p)?' ・ '+it.p+' '+PT(it.u,it.p).t:''}`:'');
 let body='';
 if(ty==='fill'){body=`${it.ja?`<p class="qja">${esc(it.ja)}</p>`:''}${it.hint?`<p class="hintw">ヒント語：${esc(it.hint)}</p>`:''}<div class="qs">${it.s.split('\n').map(l=>`<span class="ln">${esc(l).replace(/\( \)/g,()=>`<input class="blank" data-b autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" aria-label="空所">`)}</span>`).join('')}</div>`}
 else if(ty==='choice'){const ord=shuf(it.o.map((_,i)=>i));Q.cur.ord=ord;body=`${it.ja?`<p class="qja">${esc(it.ja)}</p>`:''}<div class="qs">${esc(it.s).replace(/\( \)/g,'<span style="color:var(--pk)">（　　）</span>')}</div><div class="opts">${ord.map(i=>`<button class="opt" data-act="pick" data-k="${i}">${esc(it.o[i])}</button>`).join('')}</div>`}
 else if(ty==='order'){Q.cur.pool=shuf(it.w.map((w,i)=>({w,i})));body=`${it.ja?`<p class="qja">${esc(it.ja)}</p>`:''}<div class="qs">${esc(it.pre||'')} <span style="color:var(--pk)">［ ］</span> ${esc(it.post||'')}</div>${it.x?'<p class="hintw">※使わない語句が1つあります</p>':''}<div class="tray" id="tray" aria-label="答え"></div><div class="pool" id="pool">${Q.cur.pool.map((c,k)=>`<button class="chip" data-act="chip" data-k="${k}">${esc(c.w)}</button>`).join('')}</div>`}
 else if(ty==='ordt'){body=`${it.ja?`<p class="qja">${esc(it.ja)}</p>`:''}<div class="qs">${esc(it.pre||'')} <span style="color:var(--pk)">［ ］</span> ${esc(it.post||'')}</div><p class="hintw">［ ${shuf(it.w).map(esc).join(' / ')} ］の部分をタイピング${it.x?'（1語不要）':''}</p><textarea class="ans" id="ans" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="［ ］に入る英語"></textarea>`}
 else if(ty==='rw'){body=`<div class="qs" style="font-size:19px">${esc(it.s)}</div><div class="qs" style="margin-top:8px">${esc(it.pre||'')} <span style="color:var(--pk)">［ ］</span> ${esc(it.post||'')}</div><textarea class="ans" id="ans" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="［ ］に入る英語"></textarea>`}
 else if(ty==='rs'){body=`<p class="qja">${esc(it.ins)}</p><div class="qs" style="font-size:19px">${esc(it.s)}</div><textarea class="ans" id="ans" rows="3" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="英語でタイピング"></textarea>`}
 else if(ty==='trans'||ty==='comb'||ty==='recall'){
  const lead=ty==='comb'?`<p class="qja">関係代名詞を使って2つの文を1つに</p><div class="qs" style="font-size:19px">${esc(it.s)}</div>`:`<p class="qja" style="font-size:20px">${esc(it.ja)}</p>`+(ty==='recall'&&PT(it.u,it.p)?`<p class="hintw">文法：${esc(PT(it.u,it.p).t)}</p>`:'');
  body=lead+`<textarea class="ans" id="ans" rows="3" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="英語でタイピング"></textarea>`}
 else if(ty==='verb'){const v=it.v;body=`<div class="qs" style="font-size:34px">${esc(v.b)} ${sayBtn(v.b)}</div><p class="qja">${esc(v.ja)}</p><div class="row"><label style="flex:1 1 200px"><span class="small muted">過去形</span><input class="ans" data-b autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label><label style="flex:1 1 200px"><span class="small muted">過去分詞</span><input class="ans" data-b autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label></div>`}
 const canHint=!Q.test&&ty!=='choice';const qa=ty==='verb'?'':qAudio(it,ty);
 root.innerHTML=shell(`<div class="qtop"><button class="btn sec" data-act="quit">やめる</button><span class="tag pk">${esc(Q.title)}</span><span class="pos">${Q.i+1} / ${Q.list.length}</span></div>
 ${timed()?`<div class="timer" id="tm"><i></i></div>`:'<div style="height:16px"></div>'}
 <section class="qcard"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><p class="qkind">${TYN[ty]}　<span class="muted" style="font-weight:700">${esc(head)}</span></p>${qa?`<button class="say" data-act="say" data-t="${esc(qa)}" aria-label="問題文を聞く" title="問題文を聞く">${IC.spk}</button>`:''}</div>${body}<p class="hintw" id="hint" hidden></p>
 <div class="qact" id="qact">${canHint?'<button class="btn sec" data-act="hint">ヒント</button>':''}${ty==='choice'?'':`<button class="btn" data-act="submit" id="sub">答え合わせ</button>`}${ty==='order'?'<button class="btn sec" data-act="resetChips">やり直す</button>':''}</div>
 <div id="fb"></div>${Q.test?'<p class="small muted" style="margin-top:10px">修了判定：ヒントなし・解説は最後にまとめて表示</p>':''}</section>`,{quiz:true});
 const f=$('[data-b],#ans');if(f&&matchMedia('(pointer:fine)').matches)f.focus();
 if(qa&&S.set.qVoice)speak(qa);
 if(timed())startTimer()}
let rafId=0;
function startTimer(){const c=Q.cur,bar=$('#tm i'),box=$('#tm');let warned=false;
 const tick=()=>{if(!Q||Q.cur!==c||c.done)return;const left=c.lim*1000-(now()-c.t0);const r=Math.max(0,left/(c.lim*1000));if(bar)bar.style.transform=`scaleX(${r})`;
  if(left<8000&&!warned){warned=true;box&&box.classList.add('warn')}
  if(left<=0){submit(true);return}rafId=requestAnimationFrame(tick)};rafId=requestAnimationFrame(tick)}
function stopTimer(){cancelAnimationFrame(rafId)}
function chipClick(k){const c=Q.cur;if(c.done)return;const tr=c.tray;const i=tr.indexOf(k);if(i>=0)tr.splice(i,1);else tr.push(k);sfx('tap');drawChips()}
function drawChips(){const c=Q.cur;$('#tray').innerHTML=c.tray.map(k=>`<button class="chip" data-act="chip" data-k="${k}">${esc(c.pool[k].w)}</button>`).join('');$$('#pool .chip').forEach(b=>b.classList.toggle('used',c.tray.includes(+b.dataset.k)))}
function giveHint(){const c=Q.cur,it=c.it,h=$('#hint');if(c.done)return;c.hint=true;sfx('tap');let t='';
 if(c.ty==='fill')t='頭文字：'+it.a.map(x=>x[0][0]+'…').join(' ／ ');
 else if(c.ty==='order'){const first=it.a[0];const k=c.pool.findIndex((p,i)=>!c.tray.includes(i)&&(first===p.w||first.startsWith(p.w+' ')));if(k>=0&&!c.tray.length){c.tray.push(k);drawChips()}t='最初の語句を置きました';}
 else if(c.ty==='ordt'||c.ty==='rw')t='最初は「'+it.a[0].split(' ').slice(0,2).join(' ')+'」';
 else if(c.ty==='rs')t='最初は「'+it.a[0].split(' ').slice(0,3).join(' ')+'」';
 else if(c.ty==='trans'||c.ty==='comb')t='使う語句：'+(it.key||[]).join(' ／ ');
 else if(c.ty==='recall')t='カギ：'+it.key+'　／ 最初は「'+it.en.split(' ').slice(0,2).join(' ')+'」';
 else if(c.ty==='verb')t='頭文字：'+it.v.p[0]+'… ／ '+it.v.pp[0]+'…';
 h.textContent=t+'（ヒントを見た正解は記録が進みません）';h.hidden=false;const hb=$('[data-act=hint]');if(hb)hb.disabled=true}
async function submit(timeout,pick){const c=Q.cur;if(!c||c.done)return;c.done=true;stopTimer();const ms=now()-c.t0,it=c.it;
 let ok=false,why='',yours='',model=modelOf(it,c.ty),bl=null;
 if(c.ty==='fill'){const ins=$$('[data-b]');bl=ins.map((el,i)=>{const v=el.value.trim();const alts=it.a[i]||[];const good=alts.some(a=>norm(a)===norm(v));let w='';if(!good)w=!v?'blank':(lev(norm(v),norm(alts[0]))<=2?'spell':'word');el.classList.add(good?'ok':'ng');el.readOnly=true;return{v,good,w}});
  ok=bl.every(b=>b.good);if(!ok)why=(bl.find(b=>!b.good)||{}).w;yours=bl.map(b=>b.v||'＿').join(' / ')}
 else if(c.ty==='choice'){const k=pick??-1;ok=k===it.a;if(!ok)why=k<0?'blank':'word';yours=k>=0?it.o[k]:'';$$('.opt').forEach(b=>{b.disabled=true;const kk=+b.dataset.k;if(kk===it.a)b.classList.add('ok');else if(kk===k)b.classList.add('ng')})}
 else if(c.ty==='order'){yours=c.tray.map(k=>c.pool[k].w).join(' ');const kc=keepC(it);ok=it.a.some(a=>norm(a,kc)===norm(yours,kc));if(!ok)why=c.tray.length<it.w.length-(it.x||0)?(c.tray.length?'miss':'blank'):(c.tray.length>it.w.length-(it.x||0)?'miss':'order');$$('.chip').forEach(b=>b.disabled=true)}
 else if(c.ty==='verb'){const ins=$$('[data-b]');const want=[[it.v.p],it.v.pp.split('/')];bl=ins.map((el,i)=>{const v=el.value.trim();const good=want[i].some(a=>norm(a)===norm(v));el.style.borderColor=good?'var(--ok)':'var(--ng)';el.readOnly=true;return{v,good,w:!v?'blank':(lev(norm(v),norm(want[i][0]))<=1?'spell':'form')}});
  ok=bl.every(b=>b.good);if(!ok)why=(bl.find(b=>!b.good)||{}).w;yours=bl.map(b=>b.v||'＿').join(', ')}
 else{const el=$('#ans');yours=el?el.value.trim():'';if(el)el.readOnly=true;const answers=c.ty==='recall'?[it.en]:it.a;const kc=keepC(it);const g=gradeSentence(yours,answers,kc);ok=g.ok;model=c.ty==='ordt'?[it.pre,g.best,it.post].filter(Boolean).join(' '):g.best;if(!ok)why=g.why;
  if(c.ty==='ordt'||c.ty==='rw'){const g2=gradeSentence(yours,it.a,kc);ok=g2.ok;why=ok?'':g2.why;c.part=g2.best;model=joinS(it.pre,g2.best,it.post)}
  if(!ok&&!timeout&&yours&&DB.sample&&c.ty!=='ordt'&&c.ty!=='rw'){const fb=$('#fb');fb.innerHTML='<div class="fb"><div class="small muted">AIが答えをチェックしています…</div></div>';
   const r=await aiJudge(it,yours,answers,c.ty);if(!Q||Q.cur!==c)return;if(r){c.ai=r.why||'';if(r.ok===true){ok=true;why=''}else why='ai'}}}
 if(timeout){ok=false;why='timeout'}
 record(it.id,ok,why,ms,Q.mode,c.hint);
 Q.res.push({id:it.id,ty:c.ty,ok,why,yours,model,hint:c.hint});
 sfx(timeout?'timeup':ok?'correct':'wrong');
 const fb=$('#fb'),qa=$('#qact');if(qa)qa.hidden=true;
 const last=Q.i+1>=Q.list.length;
 if(Q.test){fb.innerHTML=`<div class="fb ${ok?'ok':'ng'}"><div class="vd">${ok?'◯ 正解':timeout?'⏱ 時間切れ':'✕ 不正解'}</div><button class="btn block" style="margin-top:12px" data-act="next" id="nx">${last?'結果を見る':'次へ'}</button></div>`}
 else{const kc=keepC(it);const d=(c.ty==='fill'||c.ty==='choice'||c.ty==='verb')?null:diffHTML(yours,(c.ty==='ordt'||c.ty==='rw')?c.part:model,kc);if(d&&(c.ty==='ordt'||c.ty==='rw'))d.m=[esc(String(it.pre||'').replace(/^\([a-z]\)\s*/,'')),d.m,esc(it.post||'')].join(' ');
  const sent=c.ty==='verb'?model:model;
  fb.innerHTML=`<div class="fb ${ok?'ok':'ng'}"><div class="vd">${ok?(c.hint?'◯ 正解（ヒントあり）':'◯ 正解'):timeout?'⏱ 時間切れ':'✕ 不正解'}</div>
  ${why&&!ok?`<span class="tag ng" style="margin-top:6px">${WHY[why]||why}</span>`:''}
  <div class="row" style="margin-top:8px;align-items:flex-start">${sayBtn(sent)}<div style="flex:1"><div class="model">${d?`<span class="diff">${d.m}</span>`:esc(model)}</div>${!ok&&yours?`<div class="yours">あなた：${d?`<span class="diff">${d.u}</span>`:esc(yours)}</div>`:''}</div></div>
  ${c.ai?`<div class="small" style="margin-top:6px">AIのコメント：${esc(c.ai)}</div>`:''}
  ${it.e?`<div class="exp">${esc(it.e)}</div>`:''}${c.ty==='verb'?`<div class="exp">${esc(VT[it.v.t])}：${esc(it.v.b)} – ${esc(it.v.p)} – ${esc(it.v.pp)}（ing形 ${esc(it.v.ing)}）</div>`:''}
  ${DB.dict&&c.ty!=='verb'?`<div class="pron" id="pron"><button class="btn lil" data-act="pron" data-t="${esc(sent)}">${IC.mic.replace('<svg','<svg width="20" height="20"')}発音チェック</button><span class="small muted">英文を音読してください</span></div>`:''}
  ${canRec()&&c.ty!=='verb'?`<div class="recw" id="rec" data-t="${esc(sent)}">${recHTML()}</div>`:''}
  <button class="btn block" style="margin-top:12px" data-act="next" id="nx">${last?'結果を見る':'次へ'}</button></div>`;
  if(S.set.autoVoice)speak(sent)}
 c.ready=true;const nx=$('#nx');if(nx){nx.scrollIntoView({block:'nearest',behavior:'smooth'});if(matchMedia('(pointer:fine)').matches)nx.focus()}}
function next(){stopSpeak();recReset();if(PR&&PR.on&&DB.dict)DB.dict.stop().catch(()=>{});PR=null;Q.i++;if(Q.i<Q.list.length)showQ();else finish()}
function finish(){stopTimer();const r=Q.res,ok=r.filter(x=>x.ok).length,tot=r.length,sc=pct(ok,tot);let medalHTML='',msg='';
 if(Q.kind==='verb'&&tot===Q.list.length){const pass=ok/tot>=.9;S.tests.push({id:'t'+now().toString(36),ts:now(),u:0,kind:'verb',ok,tot,sc,pass,f:Q.vf||'all'});save();sfx(pass?'medal':'wrong');msg=pass?'合格！（9割以上）':'あと'+(Math.ceil(tot*.9)-ok)+'問で合格。間違えた動詞を解き直そう'}
 else if(Q.kind&&Q.kind!=='verb'&&tot===Q.list.length){const pass=ok/tot>=.9,n=Q.unit,u=S.units[n]||(S.units[n]={});
  S.tests.push({id:'t'+now().toString(36),ts:now(),u:n,kind:Q.kind,ok,tot,sc,pass});
  if(Q.kind==='std'){if(pass){if(!u.silver){u.silver={ts:now(),sc};medalHTML=medal('silver',true)}delete u.failStd}else if(!u.silver)u.failStd=now()}
  else{if(pass){if(!u.gold){u.gold={ts:now(),sc};medalHTML=medal('gold',true)}delete u.failAdv}else if(!u.gold)u.failAdv=now()}
  save();sfx(pass?'medal':'wrong');
  msg=pass?(medalHTML?(Q.kind==='std'?'合格！ 銀のシールをゲット':'合格！ 金のシールをゲット'):'合格ライン（9割）クリア'):`あと${Math.ceil(tot*.9)-ok}問で合格。間違えた問題を解き直して、明日また挑戦しよう`}
 else{sfx(sc>=90?'medal':'tap');msg=sc===100?'全問正解！':sc>=80?'いい感じ。間違いだけもう一度':'間違えた問題をすぐ解き直そう'}
 if(Q.cleared){msg+='　／ 演習クリア！ '+md(day0(now())+4*DAY)+'から修了判定が受けられます'}
 const wrong=r.filter(x=>!x.ok);view='result';
 root.innerHTML=shell(`<section style="margin-top:18px"><span class="tag pk">${esc(Q.title)}の結果</span>
 <div class="row" style="margin:10px 0"><div class="score">${ok}<span style="font-size:.4em;color:var(--sub)"> / ${tot}</span></div><div style="width:88px">${medalHTML.replace('class="medal','style="width:88px;height:104px" class="medal')}</div></div>
 <p style="font-size:19px;font-weight:900">${esc(msg)}</p>
 <div class="row" style="margin:14px 0">${wrong.length?`<button class="btn" data-act="again">間違えた${wrong.length}問をもう一度</button>`:''}${Q.unit?`<button class="btn sec" data-act="go" data-to="u-${Q.unit}">単元へ</button>`:''}<button class="btn sec" data-act="go" data-to="${Q.unit===0?'verbs':'home'}">${Q.unit===0?'不規則動詞へ':'ホーム'}</button></div>
 ${wrong.length?`<h2>間違えた問題</h2>${wrong.map(x=>{const it=ITEMS[x.id];return`<div class="revi"><div class="small muted">${TYN[x.ty]}${x.why?'　<span class="tag ng">'+(WHY[x.why]||x.why)+'</span>':''}</div><div style="font-weight:800">${esc(it.ja||it.s||it.v?.b||'')}</div><div class="row" style="align-items:flex-start;margin-top:4px">${sayBtn(x.model)}<div><div style="color:var(--ok);font-weight:900">${esc(x.model)}</div><div class="small muted">あなた：${esc(x.yours||'（未回答）')}</div></div></div>${it.e?`<div class="small" style="margin-top:4px">${esc(it.e)}</div>`:''}</div>`}).join('')}`:''}</section>`,{quiz:false});
 Q.wrongIds=wrong.map(x=>x.id)}

/* ================= AI ================= */
async function callJSON(prompt,tier){const s=DB.sample;if(!s)return null;
 const run=async()=>{if(typeof s.json==='function'){try{return await s.json(prompt,{modelTier:tier})}catch(e){if(e&&e.code)throw e}}const r=await s(prompt,{modelTier:tier});const t=(r&&r.text)||'';const m=t.match(/\{[\s\S]*\}/);return m?JSON.parse(m[0]):null};
 return await Promise.race([run(),new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),45000))])}
async function aiJudge(it,ans,answers,ty){try{
 const r=await callJSON(`あなたは日本の高校の英文法の採点者です。次の答案を判定してください。
問題の種類：${TYN[ty]}
${it.ja?'日本語：'+it.ja+'\n':''}${it.s?'問題文：'+it.s+'\n':''}学習中の文法：${UN[it.u]?.t||''} ${PT(it.u,it.p)?.t||''}
模範解答：${answers.join(' / ')}
生徒の答え：${ans}
文法的に正しく、意味が問題と一致し、学習中の文法を使っていれば ok は true。スペルミス・冠詞や時制や語順の誤り・意味のずれがあれば false。
JSONだけを返す：{"ok": true または false, "why": "日本語40字以内の講評"}`,'quick');
 if(r&&typeof r.ok==='boolean')return r}catch(e){if(e&&e.code==='not_granted')DB.sample=null}return null}
function validGen(n,r){const out=[];const pts=UN[n].pts.map(p=>p.k);const stamp=now().toString(36);
 for(const [i,x] of ((r&&r.items)||[]).entries()){try{const p=pts.includes(x.p)?x.p:pts[0];let it=null;
  if(x.ty==='fill'&&typeof x.s==='string'&&Array.isArray(x.a)){const nb=(x.s.match(/\( \)/g)||[]).length;const a=x.a.map(v=>Array.isArray(v)?v.map(String).filter(Boolean):[String(v)]);if(nb&&nb===a.length&&a.every(v=>v.length))it={ty:'fill',s:x.s,ja:String(x.ja||''),a,e:String(x.e||'')}}
  else if(x.ty==='order'&&Array.isArray(x.w)&&Array.isArray(x.a)&&x.a.length){const w=x.w.map(String);const cw=w.join(' ').split(/\s+/).sort().join(' ');const a=x.a.map(String).filter(s=>s.split(/\s+/).sort().join(' ')===cw);if(w.length>=3&&a.length)it={ty:'order',pre:String(x.pre||''),w,post:String(x.post||''),a,ja:String(x.ja||''),e:String(x.e||'')}}
  else if(x.ty==='choice'&&Array.isArray(x.o)&&x.o.length>=3&&Number.isInteger(x.a)&&x.a>=0&&x.a<x.o.length&&typeof x.s==='string')it={ty:'choice',s:x.s,ja:String(x.ja||''),o:x.o.map(String),a:x.a,e:String(x.e||'')};
  else if(x.ty==='trans'&&typeof x.ja==='string'&&Array.isArray(x.a)&&x.a.length)it={ty:'trans',ja:x.ja,a:x.a.map(String),key:Array.isArray(x.key)?x.key.map(String):[],e:String(x.e||'')};
  if(it){it.p=p;it.id='g'+n+'-'+stamp+i;it.u=n;it.gen=1;out.push(it)}}catch(e){}}
 return out}
async function similar(n){
 if(!DB.sample){startQuiz({mode:'sim',unit:n,title:'類題（例文アレンジ）',list:localSim(n)});return}
 const u=UN[n];view='result';root.innerHTML=shell(`<section class="panel" style="margin-top:24px;text-align:center"><h2>AIが類題を作っています</h2><p class="muted">第${n}章「${esc(u.t)}」の新しい問題を6問。10〜30秒ほどかかります。</p><button class="btn sec" data-act="go" data-to="u-${n}">やめる</button></section>`);
 try{const pts=u.pts.map(p=>`${p.k}: ${p.t} — ${p.memo.join(' / ')}｜例：${p.ex.map(x=>x[0]).join(' | ')}`).join('\n');
  const orig=u.items.map(it=>it.s||it.ja||'').join('\n');
  const r=await callJSON(`あなたは日本の高校生向け英文法問題の作成者です。教材「総合英語FACTBOOK」第${n}章「${u.t}」の類題を6問作ってください。
文法ポイント：
${pts}
条件：
- 下の元の問題と同じ文法ポイントを使い、英文と語彙は新しくする（元の文の流用は禁止）
- 難易度は英検2級程度、語彙は高校レベル
- fill を2問、order を2問、choice を1問、trans を1問
- 解説 e は日本語40字以内。p は文法ポイントの記号（${u.pts.map(p=>p.k).join('/')}）
- fill の ( ) の数と a の要素数を必ず一致させる。order の a は w の語句をすべて1回ずつ空白でつないだもの
JSONだけを返す。形式：
{"items":[
{"ty":"fill","p":"A","s":"英文。空所は ( ) と書く","ja":"日本語の意味","a":[["正解","別解"],["2つ目の正解"]],"e":"解説"},
{"ty":"order","p":"A","pre":"並べ替え部分の前","w":["語句","語句","語句"],"post":"後ろ（句読点含む）","a":["語句をつないだ正解"],"ja":"日本語訳","e":"解説"},
{"ty":"choice","p":"A","s":"英文。空所は ( )","ja":"日本語訳","o":["選択肢","選択肢","選択肢","選択肢"],"a":0,"e":"解説"},
{"ty":"trans","p":"A","ja":"日本語の文","a":["模範解答","別解"],"key":["必ず使う語句"],"e":"解説"}]}
元の問題：
${orig}`,'default');
  const items=validGen(n,r);if(view!=='result')return;if(!items.length)throw{code:'empty'};
  S.gen[n]=(S.gen[n]||[]).concat(items).slice(-36);regGen();save();
  startQuiz({mode:'sim',unit:n,title:'類題（AI）',list:items.map(x=>({id:x.id}))})}
 catch(e){if(e&&e.code==='not_granted')DB.sample=null;if(view!=='result')return;toast('AIの類題が作れませんでした。例文アレンジで出題します');startQuiz({mode:'sim',unit:n,title:'類題（例文アレンジ）',list:localSim(n)})}}
function localSim(n){const out=[];let k=0;
 for(const r of shuf(UN[n].recall)){const en=r.en,low=en.toLowerCase(),key=r.key.toLowerCase();const id='x'+n+'-'+(k++);
  const pos=low.indexOf(key);
  if(pos>=0&&Math.random()<.55){const s=en.slice(0,pos)+key.split(' ').map(()=>'( )').join(' ')+en.slice(pos+key.length);const ans=en.slice(pos,pos+key.length).split(' ').map(w=>[w]);
   ITEMS[id]={id,u:n,p:r.p,ty:'fill',s,ja:r.ja,a:ans,e:'例文：'+en}}
  else{const m=en.match(/^(.*?)([.!?])$/);const core=m?m[1]:en;const words=core.split(' ');const chunks=[];for(let i=0;i<words.length;){const sz=words.length>9&&Math.random()<.5?2:1;chunks.push(words.slice(i,i+sz).join(' '));i+=sz}
   ITEMS[id]={id,u:n,p:r.p,ty:'order',pre:'',w:chunks,post:m?m[2]:'',a:[core],ja:r.ja,e:'例文：'+en}}
  out.push({id})}
 return out.slice(0,10)}

/* ================= pronunciation ================= */
function pronClick(t){const d=DB.dict;if(!d)return;
 if(PR&&PR.on){d.stop().catch(()=>{});return}
 PR={on:true,target:t,txt:'',partial:''};
 try{d.start().catch(e=>{if(PR)PR.on=false;if(e&&e.code==='not_granted'){DB.dict=null;toast('マイクが使えない設定です')}updPron()})}catch(e){PR.on=false}
 updPron()}
function scorePron(){if(!PR)return;const a=norm(PR.target).split(' ').filter(Boolean),b=norm(PR.txt||PR.partial).split(' ').filter(Boolean);if(!b.length){PR.score=0;PR.mask=a.map(()=>false);return}
 const{ma,len}=lcsMask(a,b);PR.score=pct(len,a.length);PR.mask=ma;const id=Q&&Q.cur?Q.cur.it.id:'';if(id){const o=S.pron[id]||{best:0};if(PR.score>o.best){S.pron[id]={best:PR.score,t:now()};save()}}}
function updPron(){const el=$('#pron');if(!el||!PR)return;const words=norm(PR.target).split(' ');
 el.innerHTML=`<button class="btn lil" data-act="pron" data-t="${esc(PR.target)}">${IC.mic.replace('<svg','<svg width="20" height="20"')}${PR.on?'終わったらタップ':'もう一度'}</button>`+
 (PR.on?`<span class="small">聞き取り中… ${esc(PR.txt+' '+(PR.partial||''))}</span>`:PR.score!=null?`<span><b style="font-size:22px;color:var(--lil)">${PR.score}%</b> <span class="small muted">聞き取れた語の割合</span><br>${words.map((w,i)=>`<span class="w ${PR.mask&&PR.mask[i]?'':'x'}">${esc(w)}</span>`).join('')}</span>`:'')}

/* ================= verbs ================= */
let VF='all';
function vVerbs(){const L=VERBS.filter(v=>VF==='all'||v.t===VF);const c={new:0,wrong:0,wait:0,due:0,done:0};VERBS.forEach(v=>c[vcat(v.b)]++);
 return`<h1>不規則動詞</h1><p class="muted">原形と意味を見て、過去形・過去分詞をタイピング。1問20秒。正解した語は4日後にもう一度出て、そこで正解すると修得。</p>
 <div class="kpis"><div class="kpi"><b>${c.done}</b><span>修得 / ${VERBS.length}</span></div><div class="kpi"><b>${c.due}</b><span>今日チェック</span></div><div class="kpi"><b>${c.wait}</b><span>4日待ち</span></div><div class="kpi"><b style="color:var(--ng)">${c.wrong}</b><span>要解き直し</span></div></div>
 <div class="modes" style="margin-top:14px">
 <button class="mode hot" data-act="vmode" data-m="prac"><strong>練習 10語</strong><span>未学習・間違いから優先</span></button>
 <button class="mode ${c.due?'hot':'lock'}" data-act="vmode" data-m="due" ${c.due?'':'disabled'}><strong>4日後チェック</strong><span>${c.due?c.due+'語 できます':'まだありません'}</span></button>
 <button class="mode ${c.wrong?'':'lock'}" data-act="vmode" data-m="wrong" ${c.wrong?'':'disabled'}><strong>解き直し</strong><span>${c.wrong}語</span></button>
 <button class="mode" data-act="vmode" data-m="all"><strong>表示中の型を全部</strong><span>${L.length}語・練習</span></button></div>
 <h2>テスト</h2><p class="small muted">ヒントなし・1語20秒・9割で合格。結果は成績表に残ります。表示中の型から出題。</p>
 <div class="modes">${[20,40,'all'].map(k=>`<button class="mode hot" data-act="vtest" data-k="${k}"><strong>${k==='all'?'全部（'+L.length+'語）':Math.min(k,L.length)+'語テスト'}</strong><span>${k==='all'?'総まとめ':'ランダム出題'}</span></button>`).join('')}</div>
 ${(()=>{const T=S.tests.filter(t=>t.kind==='verb').slice(-5).reverse();return T.length?`<div class="panel" style="margin-top:10px">${T.map(t=>`<div class="row" style="justify-content:space-between;padding:4px 0"><span class="small">${md(t.ts)}　${t.f&&t.f!=='all'?t.f+'型':'全型'}</span><span><b>${t.ok}/${t.tot}</b>（${t.sc}%）${t.pass?' <span class="tag ok">合格</span>':' <span class="tag ng">不合格</span>'}</span></div>`).join('')}</div>`:''})()}
 <h2>型でしぼる</h2><div class="row">${['all','AAA','ABB','ABA','ABC','AAB'].map(k=>`<button class="btn ${VF===k?'':'sec'}" style="min-height:44px;padding:0 14px" data-act="vf" data-k="${k}">${k==='all'?'すべて':k}</button>`).join('')}</div>
 <h2>一覧</h2><div class="scroll"><table><thead><tr><th></th><th>原形</th><th>過去形</th><th>過去分詞</th><th>意味</th><th>状態</th></tr></thead><tbody>
 ${L.map(v=>{const k=vcat(v.b);return`<tr><td>${sayBtn(v.b+', '+v.p+', '+v.pp.split('/')[0])}</td><td><b>${esc(v.b)}</b></td><td>${esc(v.p)}</td><td>${esc(v.pp)}</td><td class="small">${esc(v.ja)}</td><td>${{new:'',wrong:'<span class="tag ng">要解き直し</span>',wait:'<span class="tag">4日待ち</span>',due:'<span class="tag pk">チェック</span>',done:'<span class="tag lime">修得</span>'}[k]}</td></tr>`}).join('')}</tbody></table></div>`}
function vmode(m){const L=VERBS.filter(v=>VF==='all'||v.t===VF);let list;
 if(m==='due')list=shuf(VERBS.filter(v=>vcat(v.b)==='due'));
 else if(m==='wrong')list=shuf(VERBS.filter(v=>vcat(v.b)==='wrong'));
 else if(m==='all')list=shuf(L);
 else{const g=k=>shuf(L.filter(v=>vcat(v.b)===k));list=[...g('wrong'),...g('new'),...g('due'),...g('wait'),...g('done')].slice(0,10)}
 startQuiz({mode:'verb',unit:0,title:m==='due'?'動詞 4日後チェック':'不規則動詞',test:m==='due',list:list.map(v=>({id:'v:'+v.b}))})}
function vtest(k){const L=VERBS.filter(v=>VF==='all'||v.t===VF);const list=k==='all'?shuf(L):shuf(L).slice(0,+k);startQuiz({mode:'vtest',unit:0,test:true,kind:'verb',vf:VF,title:'不規則動詞テスト',list:list.map(v=>({id:'v:'+v.b}))})}

/* ================= stats & analysis ================= */
function analyze(Lg,days){const since=ymd(day0(now())-(days-1)*DAY);const rows=[];for(const d in Lg)if(d>=since)for(const x of Lg[d])rows.push(x);
 const ans=rows.filter(x=>x[3]!=='hint'||x[1]);const tot=ans.length,ok=ans.filter(x=>x[1]&&x[3]!=='hint').length,ms=ans.reduce((s,x)=>s+(x[2]||0),0);
 const byWhy={},byU={},byP={},byT={},miss={};
 for(const x of ans){const it=ITEMS[x[0]];if(!x[1]){const k=x[3]||'word';byWhy[k]=(byWhy[k]||0)+1;miss[x[0]]=(miss[x[0]]||0)+1}
  if(!it)continue;const good=x[1]&&x[3]!=='hint';const add=(o,k)=>{(o[k]=o[k]||[0,0])[0]++;if(good)o[k][1]++};
  add(byU,it.u);if(it.p&&UN[it.u])add(byP,it.u+'|'+it.p);add(byT,it.ty)}
 const trend=[];for(let i=13;i>=0;i--){const d=ymd(day0(now())-i*DAY),a=Lg[d]||[];trend.push({d,n:a.length,ok:a.filter(x=>x[1]&&x[3]!=='hint').length})}
 const sd=Object.keys(Lg).filter(d=>d>=since&&Lg[d].length).length;
 return{tot,ok,acc:pct(ok,tot),avg:tot?Math.round(ms/tot/100)/10:0,min:Math.round(ms/60000),byWhy,byU,byP,byT,miss:Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,10),trend,sd,to:pct(byWhy.timeout||0,tot)}}
const hrow=(l,v,max,txt,col)=>`<div class="hrow"><span>${l}</span><span class="tr"><i style="width:${max?Math.round(v/max*100):0}%;${col?'background:'+col:''}"></i></span><span class="v">${txt}</span></div>`;
function unitRows(St){return U.map(u=>{const n=u.n,s=(St.units||{})[n]||{},it=St.it||{};const ok=u.items.filter(x=>it[x.id]?.ok).length;const att=u.items.reduce((a,x)=>a+(it[x.id]?.n||0),0),cor=u.items.reduce((a,x)=>a+(it[x.id]?.c||0),0);
 const rt=[...u.items,...u.recall].filter(x=>it[x.id]&&it[x.id].ok===false).length;return{n,t:u.t,ok,tot:u.items.length,acc:pct(cor,att),att,rt,clear:s.clear,silver:s.silver,gold:s.gold}})}
function vStats(St,ro){const R=unitRows(St);const vb=St.vb||{};const vc={done:0,wait:0,wrong:0};VERBS.forEach(v=>{const x=vb[v.b];if(x)vc[x.st]=(vc[x.st]||0)+1});
 const tests=(St.tests||[]).slice().reverse().slice(0,15);
 return`${ro?'':'<h1>成績管理表</h1>'}<div class="scroll"><table class="stack"><thead><tr><th>単元</th><th>演習</th><th>正答率</th><th>解き直し残</th><th>演習クリア</th><th>標準（銀）</th><th>発展（金）</th></tr></thead><tbody>
 ${R.map(r=>`<tr><td><b>第${r.n}章</b> ${esc(r.t)}</td><td class="n">${r.ok}/${r.tot}</td><td class="n">${r.att?r.acc+'%':'—'}</td><td class="n">${r.rt?'<span class="tag ng">'+r.rt+'</span>':'0'}</td><td>${r.clear?md(r.clear):'—'}</td><td>${r.silver?'<span class="tag">銀 '+r.silver.sc+'点</span> '+md(r.silver.ts):r.clear?'<span class="small muted">'+md(day0(r.clear)+4*DAY)+'〜</span>':'—'}</td><td>${r.gold?'<span class="tag lime">金 '+r.gold.sc+'点</span> '+md(r.gold.ts):'—'}</td></tr>`).join('')}</tbody></table></div>
 <h2>不規則動詞</h2><div class="kpis"><div class="kpi"><b>${vc.done}</b><span>修得 / ${VERBS.length}</span></div><div class="kpi"><b>${vc.wait}</b><span>4日待ち</span></div><div class="kpi"><b style="color:var(--ng)">${vc.wrong}</b><span>要解き直し</span></div></div>
 <h2>テストの履歴</h2>${tests.length?`<div class="scroll"><table><thead><tr><th>日付</th><th>単元</th><th>モード</th><th>得点</th><th>結果</th></tr></thead><tbody>${tests.map(t=>`<tr><td>${md(t.ts)}</td><td>${t.kind==='verb'?'不規則動詞':'第'+t.u+'章'}</td><td>${t.kind==='std'?'標準':t.kind==='adv'?'発展':'テスト'}</td><td class="n">${t.ok}/${t.tot}（${t.sc}%）</td><td>${t.pass?'<span class="tag ok">合格</span>':'<span class="tag ng">不合格</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">まだありません。演習を全問正解した4日後から受けられます。</p>'}`}
function vAnalysis(St,Lg,ro){const A=analyze(Lg,30);const W=Object.entries(A.byWhy).sort((a,b)=>b[1]-a[1]);const wmax=Math.max(1,...W.map(x=>x[1]));
 const P=Object.entries(A.byP).map(([k,v])=>{const[n,p]=k.split('|');return{l:`${n}${p} ${PT(+n,p)?.t||''}`,acc:pct(v[1],v[0]),n:v[0]}}).filter(x=>x.n>=3).sort((a,b)=>a.acc-b.acc);
 const T=Object.entries(A.byT).map(([k,v])=>({l:TYN[k]||k,acc:pct(v[1],v[0]),n:v[0]})).sort((a,b)=>a.acc-b.acc);
 const tmax=Math.max(1,...A.trend.map(x=>x.n));
 return`${ro?'':'<h1>間違いの分析</h1><p class="muted">直近30日の解答から集計しています。</p>'}
 <div class="kpis"><div class="kpi"><b>${A.tot}</b><span>解答数</span></div><div class="kpi"><b>${A.acc}%</b><span>正答率</span></div><div class="kpi"><b>${A.avg}秒</b><span>平均解答時間</span></div><div class="kpi"><b>${A.to}%</b><span>時間切れ率</span></div><div class="kpi"><b>${A.sd}日</b><span>学習した日</span></div><div class="kpi"><b>${A.min}分</b><span>解答に使った時間</span></div></div>
 <h2>直近14日</h2><div class="panel"><div class="cols">${A.trend.map(x=>`<div title="${x.d} ${x.n}問"><span>${x.n||''}</span><i style="height:${Math.round(x.n/tmax*90)}%;${x.n&&x.ok/x.n<.7?'background:var(--lil)':''}"></i><span>${+x.d.slice(8)}</span></div>`).join('')}</div><p class="small muted" style="margin:6px 0 0">棒の高さ＝解答数。紫の日は正答率70%未満。</p></div>
 <h2>ミスの種類</h2><div class="panel">${W.length?W.map(([k,v])=>hrow(WHY[k]||k,v,wmax,v+'回','var(--ng)')).join(''):'<p class="muted">まだ間違いはありません。</p>'}</div>
 <h2>弱い文法ポイント</h2><div class="panel">${P.length?P.slice(0,8).map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">3問以上解いたポイントから表示します。</p>'}</div>
 <h2>問題の種類別の正答率</h2><div class="panel">${T.length?T.map(x=>hrow(esc(x.l),x.acc,100,x.acc+'%')).join(''):'<p class="muted">データがまだありません。</p>'}</div>
 <h2>よく間違える問題</h2><div class="panel">${A.miss.length?A.miss.map(([id,c])=>{const it=ITEMS[id];if(!it)return'';return`<div class="revi"><span class="tag ng">${c}回</span> <span class="small muted">${it.ty==='verb'?'不規則動詞':'第'+it.u+'章 '+(TYN[it.ty]||'')}</span><div style="font-weight:800">${esc(it.ja||it.s||it.v?.b||'')}</div><div class="small" style="color:var(--ok)">${esc(modelOf(it))}</div></div>`}).join('')+(ro?'':`<button class="btn" style="margin-top:10px" data-act="missDrill">この問題をまとめて解き直す</button>`):'<p class="muted">まだありません。</p>'}</div>`}

/* ================= parent ================= */
async function loadStudents(){PAR={list:null,sel:null,data:null,log:null};
 try{const qs=await DB.db.collection('progress').get();const ids=qs.docs.map(d=>d.id);let prof={};try{if(DB.user&&DB.user.profiles)prof=await DB.user.profiles(ids)||{}}catch(e){}
  PAR.list=qs.docs.map(d=>{const x=d.data()||{};const nm=(x.nick||'')||(prof[d.id]&&prof[d.id].name)||'名前未設定';return{id:d.id,name:nm,me:d.id===DB.uid,data:x}})}
 catch(e){PAR.list=[];PAR.err=true}
 if(view==='parent')render()}
async function pickStudent(id){const s=PAR.list.find(x=>x.id===id);if(!s)return;PAR.sel=id;PAR.data=s.data;PAR.log={};render();
 try{const qs=await DB.db.collection('progress/'+id+'/days').get();qs.docs.forEach(d=>{PAR.log[d.id]=(d.data()||{}).a||[]})}catch(e){}
 for(const n in (s.data.gen||{}))for(const g of s.data.gen[n]){g.u=+n;g.gen=1;ITEMS[g.id]=ITEMS[g.id]||g}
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
 T('英語論表 文法課題 FACTBOOK　進捗レポート',60,80,40,'#fff',900);T(`${name||''}　作成日 ${ymd(now())}（直近30日）`,60,132,26,'#fff',700);
 const A=analyze(Lg,30);let y=230;
 const k=[['解答数',A.tot+'問'],['正答率',A.acc+'%'],['学習した日',A.sd+'日'],['平均解答時間',A.avg+'秒'],['時間切れ率',A.to+'%'],['連続日数',streak(Lg)+'日']];
 k.forEach((v,i)=>{const x=60+(i%3)*380,yy=y+Math.floor(i/3)*120;g.fillStyle='#eef1f6';g.beginPath();if(g.roundRect)g.roundRect(x,yy,350,100,18);else g.rect(x,yy,350,100);g.fill();T(v[0],x+20,yy+36,22,'#6a6e78');T(v[1],x+20,yy+82,40,'#22386a',900)});
 y+=270;T('単元ごとの状況',60,y,30,'#1b2232',900);y+=20;
 const cols=[60,360,520,660,820,1000],hd=['単元','演習','正答率','解き直し','標準（銀）','発展（金）'];g.fillStyle='#eef1f6';g.fillRect(50,y,1140,46);hd.forEach((h,i)=>T(h,cols[i],y+32,20,'#6a6e78'));y+=46;
 unitRows(St).forEach(r=>{y+=48;T(`第${r.n}章 ${r.t}`,cols[0],y,22);T(`${r.ok}/${r.tot}`,cols[1],y,22);T(r.att?r.acc+'%':'—',cols[2],y,22);T(r.rt+'問',cols[3],y,22,r.rt?'#9d2f2c':'#1b2232');T(r.silver?`銀 ${r.silver.sc}点 ${md(r.silver.ts)}`:r.clear?`${md(day0(r.clear)+4*DAY)}〜受験可`:'—',cols[4],y,20);T(r.gold?`金 ${r.gold.sc}点`:'—',cols[5],y,20);g.fillStyle='#e2dccf';g.fillRect(50,y+16,1140,2)});
 y+=70;const vb=St.vb||{};const vc={done:0,wait:0,wrong:0};VERBS.forEach(v=>{const x=vb[v.b];if(x)vc[x.st]=(vc[x.st]||0)+1});
 T(`不規則動詞：修得 ${vc.done} / ${VERBS.length}語　4日待ち ${vc.wait}語　要解き直し ${vc.wrong}語`,60,y,24,'#1b2232',800);
 y+=70;T('ミスの種類',60,y,30,'#1b2232',900);T('弱い文法ポイント',650,y,30,'#1b2232',900);y+=24;
 const Wr=Object.entries(A.byWhy).sort((a,b)=>b[1]-a[1]).slice(0,6),wm=Math.max(1,...Wr.map(x=>x[1]));
 Wr.forEach(([kk,v],i)=>{const yy=y+i*52;T(WHY[kk]||kk,60,yy+30,22);g.fillStyle='#e2dccf';g.fillRect(250,yy+12,260,22);g.fillStyle='#9d2f2c';g.fillRect(250,yy+12,260*v/wm,22);T(v+'回',580,yy+31,20,'#1b2232',700,'right')});
 if(!Wr.length)T('まだ間違いはありません',60,y+30,22,'#6a6e78');
 const P=Object.entries(A.byP).map(([kk,v])=>{const[n,p]=kk.split('|');return{l:`第${n}章${p} ${PT(+n,p)?.t||''}`,acc:pct(v[1],v[0]),n:v[0]}}).filter(x=>x.n>=3).sort((a,b)=>a.acc-b.acc).slice(0,6);
 P.forEach((x,i)=>{const yy=y+i*52;const l=x.l.length>20?x.l.slice(0,20)+'…':x.l;T(l,650,yy+30,20);T(x.acc+'%',1180,yy+30,22,x.acc<70?'#9d2f2c':'#2d6b4c',900,'right')});
 if(!P.length)T('3問以上解いたポイントから表示',650,y+30,22,'#6a6e78');
 y+=6*52+40;T('よく間違える問題',60,y,30,'#1b2232',900);y+=14;
 A.miss.slice(0,5).forEach(([id,c])=>{const it=ITEMS[id];if(!it)return;y+=44;let q=(it.ja||it.s||it.v?.b||'').replace(/\n/g,' ');if(q.length>34)q=q.slice(0,34)+'…';T(`${c}回`,60,y,20,'#9d2f2c',900);T(q,140,y,20)});
 y=Math.max(y+60,H-120);const tests=(St.tests||[]).slice(-4).reverse();
 T('修了判定（最近）：'+(tests.length?tests.map(t=>`第${t.u}章${t.kind==='std'?'標準':'発展'} ${t.sc}% ${t.pass?'合格':'不合格'}`).join('　'):'まだ受けていません'),60,H-110,20,'#1b2232',700);
 T('論表グラマー FACTBOOK｜修得：演習全問正解→4日後の修了判定（9割）で銀、前の章を含む発展で金',60,H-60,18,'#6a6e78',700);
 try{const{jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'mm',format:'a4'});pdf.addImage(cv.toDataURL('image/jpeg',.9),'JPEG',0,0,210,297);const blob=pdf.output('blob');
  await DB.dl.save({filename:`論表グラマー_進捗_${(name||'student').replace(/[\\/:*?"<>|]/g,'')}_${ymd(now())}.pdf`,data:blob});toast('保存しました。LINEやメールで送れます')}
 catch(e){if(e&&e.code==='declined')return;toast('保存できませんでした'+(e&&e.code?'（'+e.code+'）':''))}}

/* ================= 記録の引き継ぎ =================
   Claudeのリンク版（ログインなしだと記録がこのiPadの中だけに残る）から、記録が届く版（github.io）へ移す。
   送る側：設定 ＞ 引き継ぎコードをコピー。受け取る側：設定 ＞ 引き継ぎコードを貼り付け ＞ 取り込む。
   コード＝「FBR1」＋形式1文字（z：圧縮、j：そのまま）＋ {k, s:記録S, l:解答ログLOG} を base64url にしたもの */
const XF_TAG='FBR1',XF_KIND='ronpyo-'+CFG.mode,XF_RECV=!!window.__GS_CFG;
let XFC=null,XFP=null;
function xfB64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function xfUnB64(t){t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
async function xfZip(u8,de){const st=new Blob([u8]).stream().pipeThrough(de?new DecompressionStream('deflate-raw'):new CompressionStream('deflate-raw'));return new Uint8Array(await new Response(st).arrayBuffer())}
async function xfMake(){const u8=new TextEncoder().encode(JSON.stringify({k:XF_KIND,s:S,l:LOG}));
 if(typeof CompressionStream!=='undefined'){try{return XF_TAG+'z'+xfB64(await xfZip(u8,false))}catch(e){}}
 return XF_TAG+'j'+xfB64(u8)}
async function xfRead(code){const t=String(code||'').replace(/\s+/g,''),i=t.indexOf(XF_TAG);if(i<0)throw new Error('nocode');
 const f=t.charAt(i+XF_TAG.length),m=t.slice(i+XF_TAG.length+1).match(/^[A-Za-z0-9_-]+/);if(!m)throw new Error('nocode');
 let u8;try{u8=xfUnB64(m[0])}catch(e){throw new Error('broken')}
 if(f==='z'){if(typeof DecompressionStream==='undefined')throw new Error('old');try{u8=await xfZip(u8,true)}catch(e){throw new Error('broken')}}
 else if(f!=='j')throw new Error('nocode');
 let o;try{o=JSON.parse(new TextDecoder().decode(u8))}catch(e){throw new Error('broken')}
 if(!o||o.k!==XF_KIND||!o.s||o.s.v!==1)throw new Error('other');return o}
const xfToday=L=>((L||{})[ymd(now())]||[]).length;
/* 設定の1行：送る側はコピー、受け取る側は貼り付け */
function xfRow(){if(!XF_RECV)xfPrep();
 return XF_RECV
  ?`<div class="set"><div><div style="font-weight:800">記録の引き継ぎ</div><div class="small muted">Claudeのリンク版でコピーした引き継ぎコードを貼り付けて、記録を合わせます</div></div><button class="btn" data-act="xfOpen">貼り付け</button></div>`
  :`<div class="set"><div><div style="font-weight:800">記録の引き継ぎ</div><div class="small muted">この端末の記録を、記録が届く版へ移すためのコードです</div></div><button class="btn" data-act="xfCopy">引き継ぎコードをコピー</button></div><div id="xfbox"></div>`}
function xfPrep(){XFC=null;XFP=xfMake().then(c=>(XFC=c)).catch(()=>null)}
/* iPadでは、タップの直後でないとコピーできないので、コードは設定を開いたときに先に作っておく */
function xfCopy(b){
 const show=()=>{const box=$('#xfbox');if(!box)return;box.innerHTML=`<p class="small" style="font-weight:700;margin:10px 0 6px">自動でコピーできませんでした。下の文字を長押しして「すべてを選択」→「コピー」してください。</p><textarea class="ans" id="xfout" readonly style="font-size:13px;min-height:120px"></textarea>`;const ta=$('#xfout');ta.value=XFC||'';try{ta.focus();ta.select();ta.setSelectionRange(0,ta.value.length)}catch(e){}};
 const done=()=>{b.textContent='コピーしました';toast('コピーしました。記録が届く版の設定で貼り付けてください')};
 if(!XFC){toast('コードを作っています。もう一度押してください');if(XFP)XFP.then(()=>{b.textContent='引き継ぎコードをコピー'});return}
 let p=null;try{if(navigator.clipboard&&navigator.clipboard.writeText)p=navigator.clipboard.writeText(XFC)}catch(e){p=null}
 if(p){p.then(done).catch(()=>{if(!xfExec())show();else done()});return}
 if(xfExec())done();else show()}
function xfExec(){try{const ta=document.createElement('textarea');ta.value=XFC;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);const ok=document.execCommand('copy');ta.remove();return !!ok}catch(e){return false}}
function xfOpenPaste(){$('.sheet')?.remove();const d=sheet(`<h2 style="margin-top:0">記録の引き継ぎ</h2><p class="small muted">Claudeのリンク版の「設定」で「引き継ぎコードをコピー」を押してから、下の枠を長押しして「ペースト」し、「取り込む」を押してください。</p><textarea class="ans" id="xfin" style="font-size:13px;min-height:120px" placeholder="ここに貼り付け" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="small" id="xfmsg" style="font-weight:700;min-height:1.5em"></p><button class="btn block" data-act="xfGo">取り込む</button><button class="btn sec block" style="margin-top:10px" data-act="closeSheet">閉じる</button>`);setTimeout(()=>$('#xfin',d)?.focus(),50)}
async function xfGo(b){const msg=$('#xfmsg'),say=t=>{if(msg)msg.textContent=t};
 if(b.dataset.busy)return;b.dataset.busy='1';
 try{const o=await xfRead($('#xfin')?.value);const r=xfImport(o);
  say(`取り込みました。コードの中の今日の解答は${r.today}問、そのうち新しく入ったのは${r.added}問です。`);b.textContent='取り込み済み';toast('記録を合わせました')}
 catch(e){const c=e&&e.message;delete b.dataset.busy;
  say(c==='nocode'?'引き継ぎコードが見つかりません。もう一度コピーしてから貼り付けてください。':c==='other'?'これは論表の引き継ぎコードではありません。':c==='old'?'この端末では取り込めません（iPadのソフトウェア・アップデートが必要です）。':'コードが途中で切れているようです。もう一度コピーしてから貼り付けてください。')}}
/* 取り込み：記録は同じ問題なら新しいほう、合格・金銀は残すほう（mergeRemoteと同じ決まり）。解答ログは同じ時刻・同じ問題を1つにまとめる */
function xfImport(o){mergeRemote(o.s||{});regGen();
 const L=o.l||{},days=Object.keys(L).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Array.isArray(L[d])).sort();let added=0;
 for(const d of days){const loc=(LOG[d]||[]).slice(),seen=new Set(loc.map(x=>x[5]+'|'+x[0])),nw=[];
  for(const x of L[d])if(Array.isArray(x)&&x.length>=6&&!seen.has(x[5]+'|'+x[0])){seen.add(x[5]+'|'+x[0]);nw.push(x)}
  if(!nw.length)continue;nw.sort((p,q)=>p[5]-q[5]);added+=nw.length;
  /* 記録が届く版は、解答ログが少しずつ増えたときに1問1行で送る。5問ずつ足して保存し、取り込んだ解答も1問ずつ届くようにする */
  let cur=loc;for(let i=0;i<nw.length;i+=5){cur=cur.concat(nw.slice(i,i+5));LOG[d]=cur;try{localStorage.setItem(LKEY,JSON.stringify(LOG))}catch(e){}}
  LOG[d]=cur.slice().sort((p,q)=>p[5]-q[5]);DB.days.add(d)}
 const ks=Object.keys(LOG).sort();while(ks.length>70)delete LOG[ks.shift()];
 try{localStorage.setItem(LKEY,JSON.stringify(LOG))}catch(e){}
 save();if(DB.db)flushDays();
 return{today:xfToday(L),added}}

/* ================= sheets & gate ================= */
function sheet(html){const d=document.createElement('div');d.className='sheet';d.innerHTML=`<div class="in" role="dialog" aria-modal="true">${html}</div>`;d.addEventListener('click',e=>{if(e.target===d)d.remove()});document.body.appendChild(d);return d}
const swi=(k,l,s)=>`<div class="set"><div><div style="font-weight:800">${l}</div>${s?`<div class="small muted">${s}</div>`:''}</div><button class="sw" role="switch" aria-checked="${!!S.set[k]}" data-act="sw" data-k="${k}" aria-label="${l}"></button></div>`;
function openSettings(){sheet(`<h2 style="margin-top:0">設定</h2>
 ${swi('sfx','効果音','正解・不正解・時間切れ・合格の音')}
 <div style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="font-weight:800">BGM</div><div class="small muted">アプリを閉じるまでくり返し再生</div>
 <div class="tg" style="margin-top:8px">${[{id:'',name:'なし',sub:''},...BGM_TRACKS].map(t=>`<button data-act="track" data-id="${t.id}" aria-pressed="${(S.set.bgmTrack||'')===t.id}">${esc(t.name)}${t.sub?`<br><span class="small muted" style="font-weight:600">${esc(t.sub)}</span>`:''}</button>`).join('')}</div>
 <label class="row" style="margin-top:10px"><span class="small" style="font-weight:800">音量</span><input type="range" id="bgmvol" min="0" max="1" step="0.05" value="${S.set.bgmVol??.3}" style="flex:1;accent-color:var(--pk)"></label></div>${swi('voice','英語の音声')}${swi('qVoice','問題文を自動で読み上げ','英文がある問題で、出題時に読み上げます（リスニング練習）')}${swi('autoVoice','答え合わせのあと自動で読み上げ')}${swi('timer','練習でも制限時間','英検2級ペース。時間切れは不正解。修了判定は常にON')}
 ${xfRow()}
 <div class="set"><div><div style="font-weight:800">ニックネーム</div><div class="small muted">保護者の画面とPDFに表示</div></div><button class="btn sec" data-act="nick">${esc(S.nick||'設定する')}</button></div>
 <div class="set"><div><div style="font-weight:800">保護者にPDFで送る</div><div class="small muted">進捗レポートを保存して、LINEなどで送れます</div></div><button class="btn" data-act="pdf" data-who="me">PDF</button></div>
 <div class="set"><div><div style="font-weight:800">全画面</div></div><button class="btn sec" data-act="fs">全画面にする</button></div>
 ${CFG.mode==='parent'?`<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div style="font-weight:800">確認用ツール（この確認用アプリだけ）</div><div class="small muted">日付を進めて「4日後」の流れを試せます。いまの仮の日付：${md(now())}</div>
 <div class="row" style="margin-top:8px"><button class="btn sec" data-act="dbg" data-k="d1">＋1日</button><button class="btn sec" data-act="dbg" data-k="d4">＋4日</button><button class="btn sec" data-act="dbg" data-k="d0">今日に戻す</button><button class="btn sec" data-act="dbg" data-k="reset" style="color:var(--ng)">記録をリセット</button></div></div>`:''}
 <p class="small muted" style="margin-top:14px">保存：${SYNCT[DB.state]}${DB.state==='ro'?'。保護者に知らせてください。':''}<br>制限時間の目安：選択30秒、空所1つ12秒＋15秒、並べ替え30秒＋1語句5秒、英訳・英作文45秒＋1語8秒、不規則動詞20秒。</p>
 <button class="btn block" style="margin-top:10px" data-act="closeSheet">閉じる</button>`)}
function openNick(){$('.sheet')?.remove();const d=sheet(`<h2 style="margin-top:0">ニックネーム</h2><p class="muted small">保護者の画面とPDFに表示されます。</p><input class="ans" id="nk" maxlength="16" value="${esc(S.nick)}" placeholder="例：まい"><button class="btn block" style="margin-top:12px" data-act="nickSave">決定</button>`);setTimeout(()=>$('#nk',d)?.focus(),50)}
/* iPad/iPhone（Safari・Chromeとも中身はSafari）では、文字入力のキーボードが出ると全画面が強制解除される。
   入力が必須のアプリなので、これらの端末では全画面を使わず、解除による「全画面に戻る」画面も出さない */
const APPLE_TOUCH=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const fsOK=()=>!APPLE_TOUCH&&!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const isFS=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function enterFS(){const el=document.documentElement;try{const f=el.requestFullscreen||el.webkitRequestFullscreen;if(f){const p=f.call(el);if(p&&p.catch)p.catch(()=>{})}}catch(e){}}
function gate(again){$('.ov')?.remove();const d=document.createElement('div');d.className='ov';
 d.innerHTML=`<div class="box"><div class="stk">${medal('silver',true)}${medal('gold',true)}</div><h1>${again?'全画面に戻ります':'論表グラマー'}</h1><p>${again?'このアプリは全画面で使います。':'今回の範囲：'+rangeLabel()+'／不規則動詞。'+(fsOK()?'全画面で始めます。':'')}</p><button class="btn" data-act="start" style="margin-top:16px">${fsOK()?'全画面でスタート':'スタート'}</button></div>`;
 d.addEventListener('click',e=>{if(e.target.closest('[data-act=start]')){ac();unlockTTS();if(fsOK())enterFS();d.remove();bgm();if(!S.nick&&!again)openNick()}});document.body.appendChild(d)}
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{if(fsOK()&&!isFS())gate(true);else $('.ov')?.remove()}));

function dbg(b){const k=b.dataset.k;
 if(k==='d1'||k==='d4'){OFF+=(k==='d1'?1:4)*DAY}else if(k==='d0'){OFF=0}
 else if(k==='reset'){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='本当に消す？';return}S=Object.assign(fresh(),{nick:S.nick});LOG={};try{localStorage.setItem(LKEY,'{}')}catch(e){}if(DB.db&&DB.uid){const ds=Object.keys(LOG);DB.db.collection('progress/'+DB.uid+'/days').get().then(qs=>qs.docs.forEach(d=>DB.db.doc('progress/'+DB.uid+'/days/'+d.id).delete().catch(()=>{}))).catch(()=>{})}save();toast('記録をリセットしました')}
 try{localStorage.setItem('fb-off',String(OFF))}catch(e){}
 $('.sheet')?.remove();render();if(k!=='reset')toast('仮の日付：'+md(now()))}

/* ================= events ================= */
root.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='go'){go(b.dataset.to);return}
 if(a==='say'){speak(b.dataset.t);return}
 if(a==='rec'){recToggle();return}
 if(a==='recplay'){recPlay();return}
 if(a==='recmodel'){const w=$('#rec');if(w)speak(w.dataset.t);return}
 if(a==='pron'){pronClick(b.dataset.t);return}
 if(a==='settings'){openSettings();return}
 if(a==='mode'){modeStart(b.dataset.m,+b.dataset.n);return}
 if(a==='test'){testStart(b.dataset.k,+b.dataset.n);return}
 if(a==='retryAll'){startQuiz({mode:'retry',unit:null,title:'解き直し（全単元）',list:shuf(allRetry()).map(id=>({id}))});return}
 if(a==='missDrill'){const A=analyze(LOG,30);const ids=A.miss.map(x=>x[0]).filter(id=>ITEMS[id]);startQuiz({mode:'retry',unit:null,title:'よく間違える問題',list:ids.map(id=>({id}))});return}
 if(a==='vmode'){vmode(b.dataset.m);return}
 if(a==='vtest'){vtest(b.dataset.k);return}
 if(a==='vf'){VF=b.dataset.k;render();return}
 if(a==='chip'){chipClick(+b.dataset.k);return}
 if(a==='resetChips'){if(!Q.cur.done){Q.cur.tray=[];drawChips()}return}
 if(a==='hint'){giveHint();return}
 if(a==='submit'){submit(false);return}
 if(a==='pick'){if(view==='parent'){pickStudent(b.dataset.id);return}submit(false,+b.dataset.k);return}
 if(a==='next'){next();return}
 if(a==='again'){startQuiz({mode:'retry',unit:Q.unit,title:'間違えた問題をもう一度',list:shuf(Q.wrongIds).map(id=>({id}))});return}
 if(a==='quit'){if(Q.test&&!b.dataset.sure){b.dataset.sure='1';b.textContent='中断する？（記録されません）';return}stopTimer();if(!Q.test&&Q.res.length){finish();return}const u=Q.unit;Q=null;go(u?'u-'+u:u===0?'verbs':'home');if(view!=='quiz')render();return}
 if(a==='pdf'){if(b.dataset.who==='par'){const s=PAR.list.find(x=>x.id===PAR.sel);makePDF(PAR.data,PAR.log||{},s?s.name:'')}else makePDF(S,LOG,S.nick);return}
});
document.addEventListener('click',e=>{const b=e.target.closest('.sheet [data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='xfCopy'){xfCopy(b);return}
 if(a==='xfOpen'){xfOpenPaste();return}
 if(a==='xfGo'){xfGo(b);return}
 if(a==='sw'){const k=b.dataset.k;S.set[k]=!S.set[k];b.setAttribute('aria-checked',S.set[k]);save();if(k==='sfx'&&S.set.sfx)sfx('correct');return}
 if(a==='track'){S.set.bgmTrack=b.dataset.id;save();bgm();$$('.sheet [data-act=track]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.id===S.set.bgmTrack));return}
 if(a==='dbg'){dbg(b);return}
 if(a==='closeSheet'){b.closest('.sheet').remove();softRender();return}
 if(a==='nick'){openNick();return}
 if(a==='nickSave'){S.nick=($('#nk').value||'').trim().slice(0,16);save();b.closest('.sheet').remove();softRender();return}
 if(a==='pdf'){makePDF(S,LOG,S.nick);return}
 if(a==='fs'){enterFS();return}});
root.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;const t=e.target;
 if(Q&&Q.cur&&Q.cur.done){e.preventDefault();if(Q.cur.ready&&view==='quiz')next();return}
 if(t.matches('[data-b]')){e.preventDefault();const all=$$('[data-b]');const i=all.indexOf(t);if(i<all.length-1)all[i+1].focus();else submit(false);return}
 if(t.id==='ans'&&!e.shiftKey){e.preventDefault();submit(false)}});
document.addEventListener('keydown',e=>{if(view==='quiz'&&Q&&Q.cur&&Q.cur.ready&&e.key==='Enter'&&!e.target.closest('input,textarea')){e.preventDefault();next()}});
window.addEventListener('hashchange',()=>{if(view==='quiz'){stopTimer();Q=null}route()});
document.addEventListener('input',e=>{if(e.target.id==='bgmvol'){S.set.bgmVol=+e.target.value;setVol(S.set.bgmVol)}});
document.addEventListener('change',e=>{if(e.target.id==='bgmvol')save()});

/* ================= start ================= */
route();gate(false);initCaps();
setInterval(()=>{if(view==='home'||view==='unit')softRender()},60000);
})();
