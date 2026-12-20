import type { StyleEntry, RadioMode, FusionMode, GeneratedPromptBundle } from './prompts';
import { applyCorruptedCdInfection } from './experimentalPrompts';
const cd='corruptedCd';
const pick=<T,>(a:T[]):T=>a[Math.floor(Math.random()*a.length)];
export function fuse(pool:StyleEntry[],mode:RadioMode,fusionMode:FusionMode,locks:string[]):GeneratedPromptBundle{
 const instrumental=mode==='instrumental'||(mode==='random'&&Math.random()<0.5);
 const keys=['genre','instrument','style','production_level','wildcard','sound_vibe'];
 if(!instrumental)keys.push('vocal','lyrical_vibe');
 const extreme=fusionMode==='extreme';
 const fixed=pick(pool);
 const other=pool.filter(s=>s.id!==fixed.id);
 const singer=other.length?pick(other):fixed;
 const d:Record<string,StyleEntry>={};
 for(const k of keys)d[k]=extreme?pick(pool):['vocal','lyrical_vibe'].includes(k)?singer:fixed;
 const disc=pool.find(s=>s.id===cd);

 if(disc&&locks.includes(cd)&&!keys.some(k=>d[k].id===cd))d.wildcard=disc;
 if(extreme&&pool.length>1&&keys.every(k=>d[k].id===d.genre.id))d.instrument=pick(pool.filter(s=>s.id!==d.genre.id));
 const chimeraMap=keys.map(key=>({key,sourceId:d[key].id,sourceLabel:d[key].label}));
 const hostKeys=keys.filter(k=>d[k].id===cd);
 const hits=extreme?hostKeys:hostKeys.length?[hostKeys.includes('wildcard')?'wildcard':hostKeys[0]]:[];
 const reports=applyCorruptedCdInfection({},hits,keys).reports;
 const corruption=reports.map(r=>({host:r.hostKey,target:r.targetKey,stage:r.stage,effect:r.stage===2?'After ten clean seconds densely repeat short fragments and freeze decaying echoes on these layers.':'After ten clean seconds repeat tiny slices with brief gaps on these layers only.'}));
 const part=(key:string)=>d[key].schema[key] as Record<string,any>;
 const voice=instrumental?undefined:part('vocal');
 const g=part('genre');
 const prose=[g.primary,...g.secondary,g.tempo,g.groove].join('. ');
 const instrument=instrumental&&d.instrument.id==='glassVocalChoir'
  ? {...part('instrument'),rhythm:['wood pops','brush snare','low drum pulses'],melody:['bowed pads','plucked bass','tuned glass bells']}
  : part('instrument');
 const mood=part('style').mood;
 const feel=String(d.sound_vibe.schema.sound_vibe);
 const sound={genre:prose,instrument,style:part('style'),production_level:part('production_level'),wildcard:part('wildcard'),sound_vibe:feel,
  direction:'Let the chosen parts collide. Preserve incompatible accents, timings and textures. '+(instrumental?'Instrumental only. No singing, speech or vocal samples.':'Use the supplied vocal profile for performance and lyrical_vibe for subject matter.'),
  vocal:voice||'Instrumental only',cd_effect:corruption.length?corruption:undefined};
 const labels=[...new Set(chimeraMap.map(g=>g.sourceLabel))];
 return {soundPrompt:JSON.stringify(sound),
 ...(instrumental?{}:{lyrics:JSON.stringify({vocal:voice,lyrical_vibe:d.lyrical_vibe.schema.lyrical_vibe})}),
 styleLabel:extreme?'Chimera ('+labels.length+')':d.genre.label,
 lyricsLabel:instrumental?'Instrumental':d.vocal.label,sonicFeel:prose+' '+mood,vocalFeel:voice?.lead||'Instrumental',
 overallOutcome:(extreme?'Extreme':'Shuffle')+' · '+labels.join(' × ')+(instrumental?' · instrumental':' · words from '+d.lyrical_vibe.label),fusionMode,chimeraMap,parasiteReports:reports.length?reports:undefined};
}