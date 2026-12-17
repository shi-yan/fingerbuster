// 平凡之路, page 1. Each group is one beat in numbered notation.
// A dot continues the previous sound (including ties), 0 starts a rest.
const intro = '0... 0... 0... 0...'
const verse = [
  '0.3. 3.66 ..1. 2.33',
  '.... 0... 0... 0...',
  '0.3. 3.66 ...5 5...',
  '43.. 0... 0... 0...',
]
const melody = [
  intro, intro, intro, intro,
  ...verse,
  '0.3. 3.6. ..1. 2.3.',
  '3... 0... 0... 0...',
  '0.3. 3.1. 3.44 ..3.',
  '1... 0... 0... 0...',
  ...verse,
]

// G major shapes, relative to capo 2. Degrees 1–6 sound A3–F#4.
const degrees:Record<string,[number,number]>={
  1:[3,0], 2:[3,2], 3:[2,0], 4:[2,1], 5:[2,3], 6:[1,0],
}
export function ordinaryRoad(){
  const bars=melody.map(line=>{
    const bar=Array.from({length:6},()=>Array<number|null>(16).fill(null))
    Array.from(line.replace(/ /g,'')).forEach((digit,c)=>{
      if(digit==='.')return
      if(digit==='0'){bar[0]![c]=-1;return}
      const [string,fret]=degrees[digit]!
      bar[string-1]![c]=fret
    })
    return bar
  })
  const patterns=bars.map((_,b)=>b%2===0
    ? {name:'Em',second:'C',pattern:'64235423'}
    // The last four notes are a written fill on strings 4,3,3,4.
    : {name:'G',pattern:'64234334',fill:{4:4,5:0,6:2,7:0}})
  return {bars,patterns}
}
