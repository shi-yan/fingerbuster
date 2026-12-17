export type ChordLabels = Record<number,string>
type Harmony = {name:string; second?:string; third?:string; fill?:Record<number,number>}
export type ChordSpan = {name:string; start:number; end:number}

export function chordSpans(bar:number,width:number,pattern:Harmony|undefined,labels:ChordLabels){
  const spans:ChordSpan[]=[]
  for(let c=0;c<width;c++){
    let name=pattern?.name??''
    if(pattern?.third && c>=12)name=pattern.third
    else if(pattern?.second && c>=(pattern.third?4:8))name=pattern.second
    // Written fill notes replace chord picking at their eighth-note positions.
    if(pattern?.fill?.[Math.floor(c*8/width)]!=null)name=''
    // A deliberately empty label hides the shape without changing the music.
    name=labels[bar*width+c]??name
    const previous=spans[spans.length-1]
    if(previous && previous.name===name)previous.end=c+1
    else spans.push({name,start:c,end:c+1})
  }
  return spans
}
