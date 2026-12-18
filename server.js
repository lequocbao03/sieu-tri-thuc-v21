'use strict';
const http = require('http'), fs = require('fs'), crypto = require('crypto'), path=require('path');
const bank = require('./bank');
const QUESTION_MS = 20000, REVEAL_MS = 3000, TOTAL = 30;
const avatars=['🐉','🦊','🐼','🐯','🦁','🐸','🐱','🐶','🦉','🐧','🐙','🦄','🤖','👻','🚀','🌟'];
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const token=()=>crypto.randomBytes(18).toString('hex');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const aliases=[
 ['bazan','badan','basan','ba dan','ba zan','bazalt','basalt'],
 ['oxi','oxy','oxygen','oxigen'],['hidro','hydro','hydrogen','hi dro'],
 ['nitrogen','nito','nitrogenium','ni to'],['cacbon','carbon'],['photpho','phosphor','phosphorus'],
 ['canxi','calcium'],['natri','sodium'],['kali','potassium'],['magie','magnesium'],
 ['silic','silicon'],['glucozo','glucose','glucozơ'],['saccarozo','sucrose','saccharose'],
 ['axit','acid'],['enzym','enzyme','en zim'],['electron','dien tu'],
 ['virus','vi rut','vi rus'],['te bao','cell'],['metan','methane'],
 ['mekong','me kong','me cong'],['fansipan','phan xi pang','phan si pang'],
 ['gene','gen'],['protein','pro te in','protit'],['lipid','lipit']
];
function canonical(s){
 let n=norm(s);
 for(const group of aliases){ const parts=group.map(norm).sort((a,b)=>b.length-a.length);const rx=new RegExp('(?:^| )('+parts.map(x=>x.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|')+')(?= |$)','g');n=n.replace(rx,(m)=> (m.startsWith(' ')?' ':'')+norm(group[0]));}
 return n;
}
function isCorrect(input,answer){
 const raw=String(input??'').trim();if(!raw)return false;
 const a=canonical(raw);
 return String(answer).split('|').some(v=>{
   if(!v.trim())return false;
   // Do not treat different decimal values or signs as equivalent.
   const num=/^[+-]?\d+(?:[.,]\d+)?(?:\s*%)?$/;
   if(num.test(raw)&&num.test(v.trim()))return raw.replace(',','.').replace(/\s+/g,'')===v.trim().replace(',','.').replace(/\s+/g,'');
   const b=canonical(v);
   return a===b || (a.replace(/ /g,'')===b.replace(/ /g,'')&&a.length>=3);
 });
}
const unique=[...new Map(bank.map(x=>[norm(x[1]),x])).values()];
const byCat=new Map();for(const q of unique){if(!byCat.has(q[0]))byCat.set(q[0],[]);byCat.get(q[0]).push(q);}
function draw(used=new Set(), previous=[]){
 const pools=new Map();
 for(const [cat,list] of byCat){if(previous.includes(cat))continue;const qs=list.filter(x=>!used.has(norm(x[1])));pools.set(cat,{vn:qs.filter(x=>x[4]==='VN'),w:qs.filter(x=>x[4]==='WORLD')});}
 const cats=shuffle([...pools.keys()]); const choices=[];
 for(let i=0;i<cats.length;i++)for(let j=i+1;j<cats.length;j++)for(let k=j+1;k<cats.length;k++){
  const topics=[cats[i],cats[j],cats[k]],p=topics.map(t=>pools.get(t));
  for(let a=0;a<=2;a++)for(let b=0;b<=2-a;b++){const counts=[a,b,2-a-b];
    if(p.every((x,i)=>x.vn.length>=10-counts[i]&&x.w.length>=counts[i])){
      // Prefer pools with more remaining questions to slow depletion.
      const weight=p.reduce((v,x,i)=>v+Math.log(Math.max(1,x.vn.length))+ (counts[i]?Math.log(Math.max(1,x.w.length)):0),0);
      choices.push({topics,p,counts,weight:weight+Math.random()*2});
    }
  }
 }
 if(!choices.length)throw Error('Không đủ 30 câu mới thuộc 3 chủ đề khác. Game không dùng lại câu cũ.');
 choices.sort((a,b)=>b.weight-a.weight);const {topics,p,counts}=choices[0];let questions=[];
 p.forEach((x,i)=>{questions.push(...balanced(x.vn,10-counts[i]),...balanced(x.w,counts[i]));});
 return {topics,questions:shuffle(questions)};
}
function balanced(pool,n){
 const result=[];const tiers=['easy','medium','hard','expert']; const groups=tiers.map(k=>shuffle(pool.filter(x=>x[3]===k)));
 for(const desired of [0,1,1,2,0,1,2,1,3,1]){if(result.length>=n)break;let g=groups[desired];if(g.length)result.push(g.pop());}
 if(result.length<n)result.push(...shuffle(groups.flat()).slice(0,n-result.length));return result;
}
const rooms=new Map();
const historyFile=process.env.HISTORY_FILE||path.join(__dirname,'history.json');
let history={};
try{history=JSON.parse(fs.readFileSync(historyFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
function saveHistory(){fs.mkdirSync(path.dirname(historyFile),{recursive:true});fs.writeFileSync(historyFile+'.tmp',JSON.stringify(history));fs.renameSync(historyFile+'.tmp',historyFile);}
function resetPlayers(r,all=false){for(const p of r.players){p.answered=false;p.delta=0;p.lastCorrect=null;p.attempts=0;if(all)p.score=0;}}
function newRoom(name,avatar){let code;do{code=String(crypto.randomInt(100000,1000000))}while(rooms.has(code)||history[code]);const id=token();
 const r={code,host:id,players:[{id,name,avatar,score:0}],phase:'lobby',index:-1,questions:[],topics:[],end:0,match:0,revision:0,touched:Date.now()};rooms.set(code,r);return {code,id};}
function lobby(r){r.phase='lobby';r.index=-1;r.end=0;r.previous=null;r.questions=[];resetPlayers(r,true);r.revision++;}
function start(r,now=Date.now()){
 const h=history[r.code]||{used:[],topics:[]};const used=new Set(h.used);
 const {topics,questions}=draw(used,h.topics);questions.forEach(q=>used.add(norm(q[1])));
 history[r.code]={used:[...used],topics};saveHistory();
 r.topics=topics;r.questions=questions;r.phase='play';r.index=0;r.match++;r.end=now+QUESTION_MS;r.previous=null;resetPlayers(r,true);r.revision++;
}
function advance(r,now=Date.now()){
 while((r.phase==='play'||r.phase==='reveal')&&now>=r.end){
  if(r.phase==='play'){r.phase='reveal';r.end+=REVEAL_MS;const q=r.questions[r.index];r.previous={question:q[1],answer:q[2].split('|')[0]};}
  else if(r.index===TOTAL-1){r.phase='done';r.end=0;}
  else{r.index++;r.phase='play';r.end+=QUESTION_MS;resetPlayers(r);}
  r.revision++;
 }
}
function state(r,id,now=Date.now()){
 advance(r,now);const p=r.players.find(x=>x.id===id);const live=r.phase==='play'||r.phase==='reveal';
 return {code:r.code,host:r.host===id,phase:r.phase,index:r.index,match:r.match,revision:r.revision,remaining:live?Math.max(0,r.end-now):0,question:live?r.questions[r.index]?.[1]:null,category:live?r.questions[r.index]?.[0]:null,previous:r.previous,topics:r.topics,usedCount:history[r.code]?.used.length||0,bankSize:unique.length,answered:p?.answered,lastCorrect:p?.lastCorrect,attempts:p?.attempts||0,delta:p?.delta||0,players:r.players.map(x=>({name:x.name,avatar:x.avatar,score:x.score,answered:x.answered,me:x.id===id}))};
}
function answer(r,p,d,now=Date.now()){
 advance(r,now);let left=r.end-now;
 if(r.phase!=='play'||d.match!==r.match||d.index!==r.index||left<=0||!norm(d.answer))throw Error('Câu hỏi đã hết giờ hoặc đáp án rỗng.');
 p.attempts++;p.lastCorrect=isCorrect(d.answer,r.questions[r.index][2]);if(p.lastCorrect&&!p.answered){p.answered=true;p.delta=Math.min(1000,Math.ceil(left*1000/QUESTION_MS));p.score+=p.delta;}r.revision++;
 return {correct:p.lastCorrect,points:p.delta,attempts:p.attempts};
}
function makeServer(){const page=fs.readFileSync(path.join(__dirname,'index.html'));
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
   if(req.method==='GET'&&req.url.split('?')[0]==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page);}
   if(req.method==='GET'&&req.url==='/health'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ok:true,questions:unique.length}));}
   if(req.method!=='POST')throw Error('Yêu cầu không hợp lệ');
   let b='';for await(const c of req){b+=c;if(b.length>10000)throw Error('Dữ liệu quá dài');}
   let d=JSON.parse(b||'{}'),r=rooms.get(String(d.code)),out;
   const name=String(d.name||'').trim().slice(0,24),avatar=avatars.includes(d.avatar)?d.avatar:avatars[0];
   if(req.url==='/create'){if(rooms.size>=1000)throw Error('Máy chủ đang đầy');if(!name)throw Error('Nhập biệt danh');out=newRoom(name,avatar);}
   else{
    if(!r)throw Error('Không tìm thấy phòng. Hãy tạo hoặc vào phòng mới.');
    advance(r);r.touched=Date.now();
    if(req.url==='/join'){if(r.phase!=='lobby'||r.players.length>=50)throw Error('Phòng đã đầy hoặc đã bắt đầu');if(!name)throw Error('Nhập biệt danh');const id=token();r.players.push({id,name,avatar,score:0});r.revision++;out={code:r.code,id};}
    else{
     const p=r.players.find(p=>p.id===d.id);if(!p)throw Error('Không có quyền');
     if(req.url==='/leave'){
      r.players=r.players.filter(x=>x.id!==d.id);r.revision++;
      if(r.players.length===0)rooms.delete(r.code);
      else if(r.host===d.id)r.host=r.players[0].id;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      return res.end(JSON.stringify({ok:true}));
     }
     let receipt;
     if(req.url==='/start'){if(d.id!==r.host||r.phase!=='lobby'||r.players.length<2)throw Error('Cần chủ phòng và ít nhất 2 người');start(r);}
     else if(req.url==='/again'||req.url==='/reset'){if(d.id!==r.host)throw Error('Chỉ chủ phòng được tạo lại phòng');if(req.url==='/again'){if(r.phase!=='done')throw Error('Trận đấu chưa kết thúc');start(r);}else lobby(r);}
     else if(req.url==='/answer')receipt=answer(r,p,d);
     else if(req.url!=='/state')throw Error('Không tìm thấy chức năng');
     out=state(r,d.id);if(receipt)out.receipt=receipt;
    }
   }
   res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(out));
  }catch(e){res.statusCode=400;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify({error:e.message}));}
 });
}
if(require.main===module){const server=makeServer();server.listen(process.env.PORT||3000,'0.0.0.0');setInterval(()=>{let now=Date.now();for(const [k,r] of rooms){advance(r,now);if(now-r.touched>7200000)rooms.delete(k);}},100).unref();}
module.exports={makeServer,draw,isCorrect,norm,start,advance,answer,state,lobby,rooms,newRoom,QUESTION_MS,REVEAL_MS,TOTAL};
