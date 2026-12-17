export const symbols={hammer:'H',pull:'P',slide:'↗',half:'½↑',bend:'↑1',vibrato:'∿'}
export type Technique=keyof typeof symbols
export type Markings=Record<number,Technique>
export type Techniques=[Markings,Markings]
export type Link={key:number; fret:number}
type Track=(number|null)[][][]

export function nextNote(track:Track,width:number,key:number,mono:boolean,blocked:(slot:number)=>boolean):Link|undefined{
  const s=key%6
  for(let slot=Math.floor(key/6)+1;slot<track.length*width;slot++){
    const bar=track[Math.floor(slot/width)]!,c=slot%width
    if(bar[0]![c]===-1 || blocked(slot))break
    const fret=bar[s]![c]
    if(fret!=null)return {key:slot*6+s,fret}
    if(mono && bar.some(row=>row[c]!=null))break
  }
}

export function allowed(mark:Technique,from:number,to?:number){
  if(mark==='vibrato'||mark==='bend'||mark==='half')return from>0
  if(to===undefined || to===from)return false
  if(mark==='hammer')return to>from
  if(mark==='pull')return to<from
  return mark==='slide' && from>0 && to>0
}

// Mark the source of each printed H/P pair, including the 0–1–0 triplet.
export function houLaiTechniques():Markings{
  const marks:Markings={}
  for(const [bar,step,string,mark] of [
    [3,13,1,'pull'],[3,15,1,'pull'],[4,6,1,'hammer'],[4,7,1,'pull'],
    [56,13,2,'hammer'],[56,15,1,'hammer'],[60,7,3,'hammer'],
  ] as const)marks[((bar-1)*16+step-1)*6+string-1]=mark
  return marks
}

// A gesture starts at the selected note. Linked notes arrive on their
// written beat. Bends and vibrato occupy the selected note's duration.
export function gesture(mark:Technique,offset:number,duration:number,from:number,to:number){
  const point=(time:number,cents:number)=>({time:offset+time,cents:from+cents})
  if(mark==='vibrato'){
    const cycles=Math.max(1,Math.round(duration*5))
    return Array.from({length:cycles*8+1},(_,i)=>
      point(duration*i/(cycles*8),i===cycles*8?0:22*Math.sin(i*Math.PI/4)))
  }
  if(mark==='bend'||mark==='half'){
    const amount=mark==='bend'?200:100
    return [point(0,0),point(duration*.12,0),point(duration*.62,amount),point(duration,amount)]
  }
  const travel=Math.min(duration*.8,mark==='slide'?.22:.009)
  const end={...point(duration,to-from),contact:mark==='slide'?undefined:mark}
  return [point(duration-travel,0),end]
}
