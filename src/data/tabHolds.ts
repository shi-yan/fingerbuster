// Keys are absolute six-string positions, so changing the meter keeps timing.
type Track = (number|null)[][][]
export type Lengths = Record<number,number>
export type Holds = [Lengths,Lengths]
export type Span = {start:number; end:number; fret:number}

export function melodyLengths(track:Track,width:number){
  const lengths:Lengths={}
  let next=track.length*width
  for(let slot=next-1;slot>=0;slot--){
    const rows=track[Math.floor(slot/width)]!
    const string=rows.findIndex(row=>row[slot%width]!=null)
    if(string<0)continue
    if(rows[string]![slot%width]!>=0)lengths[slot*6+string]=next-slot
    next=slot
  }
  return lengths
}

export function limitLength(track:Track,width:number,key:number,length:number,mono:boolean){
  const start=Math.floor(key/6),s=key%6
  let n=1
  for(;n<length && start+n<track.length*width;n++){
    const b=Math.floor((start+n)/width),c=(start+n)%width
    const rows=track[b]!
    if(rows[0]![c]===-1 || rows[s]![c]!=null || (mono && rows.some(row=>row[c]!=null)))break
  }
  return n
}

export function indexHolds(track:Track,width:number,lengths:Lengths,mono:boolean){
  const spans:Record<number,Span>={}
  for(const [id,length] of Object.entries(lengths)){
    const key=Number(id),start=Math.floor(key/6)
    const fret=track[Math.floor(start/width)]?.[key%6]?.[start%width]
    if(fret==null || fret<0)continue
    const count=limitLength(track,width,key,length,mono)
    const span={start,end:start+count-1,fret}
    for(let i=0;i<count;i++)spans[key+i*6]=span
  }
  return spans
}
