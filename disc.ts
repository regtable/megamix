import type { ChimeraGene } from './prompts';
import type { ParasiteReport } from './experimentalPrompts';
const short:Record<string,string>={genre:'G',vocal:'V',instrument:'I',style:'S',production_level:'P',wildcard:'W',sound_vibe:'A',lyrical_vibe:'L'};
export function recipe(genes:ChimeraGene[]|null,reports:ParasiteReport[]|null){
 const marks=(reports||[]).map(r=>'C-'+short[r.hostKey]+' I-'+short[r.targetKey]+' S'+r.stage);
 const codes:Record<string,string>={lavenues:'LAV',cerebrex:'CER',collider:'COL',sympohnizia:'SYM',sigil:'SIG',tapehaze:'TAP',cathedral:'CAT',polymeter:'POL',voidKpop:'VOI',antitropeAnime:'ANT',corruptedCd:'CD',tutorialcore:'TUT',microOpera:'MIC',dubSubStation:'DUB',phaseGamelan:'PHA',slackerAntifolk:'SLA',glassVocalChoir:'GLA',hyperJazzFunk:'HYP',vaporMall1994:'VAP',brutalistFoley:'BRU',brokenMelodicDnb:'BRO',acidCounterpoint:'ACI',sleepParalysis:'SLE'};
 const donors=(genes||[]).map(g=>short[g.key]+'-'+(codes[g.sourceId]||g.sourceId));
 return [...(marks.length?['EXP',...marks]:[]),...donors].join(' ');
}
export async function saveCut(url:string,title:string,tag:string){
 const r=await fetch(url); if(!r.ok)throw Error('Audio unavailable');
 const b=await r.blob(); if(!b.size||b.type.includes('html'))throw Error('No audio');
 const ext=b.type.includes('wav')?'wav':b.type.includes('mp4')?'m4a':b.type.includes('ogg')?'ogg':b.type.includes('webm')?'webm':'mp3';
 const a=document.createElement('a');a.href=URL.createObjectURL(b);
 const safe=(x:string)=>x.replace(/[\\/:*?"<>|]/g,'-').trim();
 a.download=safe(title).slice(0,60)+' ['+safe(tag).slice(0,175)+'].'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
export function cdSkip(audio:HTMLAudioElement,stage:number){
 let last=-1;
 const onTime=()=>{
  const t=audio.currentTime;
  if(t<10||audio.paused||audio.seeking||audio.duration-t<2)return;
  const n=Math.floor((t-10)/(stage===2?4:8));
  if(n<=last)return;
  last=n;
  try{audio.currentTime=t-(stage===2?0.64:0.29)}catch{}
 };
 audio.addEventListener('timeupdate',onTime);
 return ()=>audio.removeEventListener('timeupdate',onTime);
}