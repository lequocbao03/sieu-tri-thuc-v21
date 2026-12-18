'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),os=require('node:os'), path=require('node:path');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sieu-tri-thuc-test-'));
process.env.HISTORY_FILE=path.join(tmp,'history.json');
const g=require('./server'), bank=require('./bank');
async function main(){
 assert.equal(bank.length,4000);assert.equal(new Set(bank.map(q=>g.norm(q[1]))).size,4000);
 for(const [input,expected,ok] of [
  ['đất đỏ badan','Đất đỏ bazan',true],['DAT DO BA DAN','Đất đỏ bazan',true],
  ['NgUYEN TRAI','Nguyễn Trãi',true],['tran hung','Trần Hưng Đạo',false],
  ['1.5','15',false],['-5','5',false],['hà nội','Hà Nam',false],
  ['oxy','oxi',true],['Phan xi păng','Fansipan',true],['  Nguyễn  Trãi  ','Nguyễn Trãi',true],
  ['Mặt Trời','mặt trời|thái dương',true],['thái dương','mặt trời|thái dương',true]
 ])assert.equal(g.isCorrect(input,expected),ok,input+' → '+expected);
 let used=new Set(),previous=[];
 for(let i=0;i<90;i++){
  let {topics,questions}=g.draw(used,previous);assert.equal(topics.length,3);assert(topics.every(t=>!previous.includes(t)));
  assert.equal(questions.length,30);assert.equal(questions.filter(q=>q[4]==='WORLD').length,2);
  for(const t of topics)assert.equal(questions.filter(q=>q[0]===t).length,10);
  for(const q of questions){const n=g.norm(q[1]);assert(!used.has(n));used.add(n);}
  previous=topics;
 }
 assert.equal(used.size,2700);
 const ids=g.newRoom('Test','🐉'),r=g.rooms.get(ids.code),p=r.players[0];const now=1000000;
 g.start(r,now);assert.equal(g.state(r,p.id,now).remaining,20000);
 assert.equal(g.answer(r,p,{match:r.match,index:0,answer:'__not_correct__'},now+1000).correct,false);
 let right=r.questions[0][2].split('|')[0];assert.equal(g.answer(r,p,{match:r.match,index:0,answer:right},now+2000).correct,true);
 assert.equal(p.score,900);g.answer(r,p,{match:r.match,index:0,answer:right},now+2500);assert.equal(p.score,900);
 assert.equal(g.state(r,p.id,now+19999).phase,'play');
 assert.equal(g.state(r,p.id,now+20000).phase,'reveal');assert.equal(g.state(r,p.id,now+20000).previous.answer,right);
 assert.equal(g.state(r,p.id,now+22999).phase,'reveal');
 assert.equal(g.state(r,p.id,now+23000).index,1);
 assert.equal(g.state(r,p.id,now+23000).remaining,20000);assert.equal(p.answered,false);
 assert.throws(()=>g.answer(r,p,{match:r.match,index:0,answer:right},now+23000));
 g.advance(r,now+30*23000-1);assert.equal(r.phase,'reveal');assert.equal(r.index,29);
 g.advance(r,now+30*23000);assert.equal(r.phase,'done');assert.equal(p.score,900);
 let oldTopics=r.topics.slice(),oldQuestions=r.questions.map(q=>g.norm(q[1]));g.lobby(r);g.start(r,now+30*23000+1);
 assert(r.topics.every(t=>!oldTopics.includes(t)));assert(r.questions.every(q=>!oldQuestions.includes(g.norm(q[1]))));assert.equal(p.score,0);
 const server=g.makeServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  let url='http://127.0.0.1:'+server.address().port;
  async function api(route,body={},status=200){const r=await fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const s=await r.json();assert.equal(r.status,status,JSON.stringify(s));return s;}
  let health=await(await fetch(url+'/health')).json();assert.equal(health.questions,4000);
  let html=await(await fetch(url+'/')).text();assert(html.includes('ARENA · V21')&&html.includes('Tạo lại phòng')&&html.includes('Trở về'));
  let host=await api('/create',{name:'Chủ phòng',avatar:'🐉'}),guest=await api('/join',{code:host.code,name:'Khách',avatar:'🐼'});
  let s=await api('/start',host),room=g.rooms.get(host.code),previous=room.questions.map(q=>g.norm(q[1])),topics=s.topics.slice();
  assert.equal(s.players.length,2);assert.equal(s.index,0);
  let guestState=await api('/state',guest);assert.equal(guestState.question,s.question);
  await api('/reset',guest,400);
  let a=await api('/answer',{...guest,match:s.match,index:s.index,answer:'__wrong__'});assert.equal(a.receipt.correct,false);
  a=await api('/answer',{...guest,match:s.match,index:s.index,answer:room.questions[0][2].split('|')[0]});assert(a.receipt.correct);assert(a.delta>0);
  let reset=await api('/reset',host);assert.equal(reset.phase,'lobby');assert.equal(reset.code,host.code);assert.equal(reset.players.length,2);assert(reset.players.every(p=>p.score===0));
  let next=await api('/start',host);assert(next.topics.every(t=>!topics.includes(t)));assert(room.questions.every(q=>!previous.includes(g.norm(q[1]))));
  await api('/answer',{...guest,match:s.match,index:s.index,answer:'anything'},400);
  g.advance(room,room.end+30*23000);assert.equal(room.phase,'done');
  let again=await api('/again',host);assert.equal(again.phase,'play');assert.equal(again.match,next.match+1);assert.equal(again.players.length,2);
  // A player leaving is removed from the roster; a departing host hands over control.
  let third=await api('/create',{name:'Phòng khác',avatar:'🐼'});
  let g2=await api('/join',{code:third.code,name:'Người tiếp theo',avatar:'🦊'});
  let g3=await api('/join',{code:third.code,name:'Người thứ ba',avatar:'🐯'});
  assert.equal((await api('/leave',g3)).ok,true);
  assert.equal((await api('/state',third)).players.length,2);
  await api('/state',g3,400);
  assert.equal((await api('/leave',third)).ok,true);
  let remaining=await api('/state',g2);
  assert.equal(remaining.host,true);assert.equal(remaining.players.length,1);
  await api('/state',third,400);
  assert.equal((await api('/leave',g2)).ok,true);
  assert.equal(g.rooms.has(third.code),false);
  // Both players can leave an active match; survivor becomes host.
  assert.equal((await api('/leave',host)).ok,true);
  assert.equal((await api('/state',guest)).host,true);
  assert.equal((await api('/state',guest)).phase,'play');
  assert.equal((await api('/leave',guest)).ok,true);
  assert.equal(g.rooms.has(host.code),false);

 }finally{await new Promise(resolve=>server.close(resolve));}
 console.log('PASS: 4000 câu khác nhau qua chuẩn hóa; 90 ván liên tiếp (2700 câu) không lặp; 20s + 3s; điểm, đáp án, 2 người chơi, reset, replay, rời phòng và chuyển chủ phòng.');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
