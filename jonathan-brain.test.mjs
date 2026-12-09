import { createJonathan, parseTime, resolveTime } from './jonathan-brain.js';
const calls=[];
const mk=(name)=>async(slots)=>{calls.push(name);return {ok:true,data:name==='getVerse'?{ref:'Psalm 23:1',text:'The Lord is my shepherd.'}:undefined}};
const names=['setAlarm','listAlarms','cancelAlarm','addScheduleSlot','showSchedule','removeScheduleSlot','startPrayer','startBibleReading','writeDiary','openDiary','searchDiary','getVerse','tellStory','showExercise','startTimer','stopTimer','studyHistory','playSong','stopSong','exportBackup','importBackup','setVoice','setName'];
const actions=Object.fromEntries(names.map(n=>[n,mk(n)]));
const fixed=new Date(2026,11,6,15,0,0);
const J=createJonathan({actions,now:()=>fixed,random:()=>0});
const lines=process.argv.slice(2).length?process.argv.slice(2):[
 'wake me up at 6','set alarm 5:30 am every weekday','hey jonathan can u pls wake me at half past six tomorrow','alarm',
 'remind me to exercise at 6 pm','remind me every day to read the bible','im bored','tell me something inspiring','i feel so worried about my exam',
 'search my diary for peace','what did i write on december 3','open my diary','how r u','good morning','thx','who are you','what time is it',
 'play some music','stop talking','i want to pray','pray for me','i finished studying','banana helicopter','what is the capital of france?','my name is daniel',
 'i dont want to live','delete my 6 am alarm','wake me in 10 minutes','set an alrm for 7','i sinnned again'];
for(const l of lines){
  const r=await J.say(l);
  console.log('>',l,'\n  [',r.intent,r.band,']',r.reply.replace(/\n/g,' ⏎ ').slice(0,150), r.quickReplies?.length?' ⟨'+r.quickReplies.join('|')+'⟩':'');
}
console.log('\nactions called:',calls.join(', '));
