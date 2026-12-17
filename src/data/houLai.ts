// 后来 · 刘若英. One group per quarter note. Dots continue the preceding
// note, 0 is silence, A–F are the upper octave, x is the raised fifth.
const positions:Record<string,[number,number]>={
  2:[5,8],3:[5,10],4:[5,11],5:[4,8],x:[4,9],6:[4,10],7:[4,12],
  A:[3,8],B:[3,10],C:[2,8],D:[2,9],E:[2,11],F:[1,8],
}
const rest='0... 0... 0... 0...'
type Measure=[melody:string,harmony:string,tab?:string]
// In written fills, each token is one sixteenth, e.g. 53+10 means
// string 5 fret 3 plus open high E. '*' sweeps the current chord.
const intro:Measure[]=[
  [rest,'C','53+10 . 30 . 10 . 11 . 53+10 . 30 . 10 . 11 .'],
  [rest,'C G','53+10 . 30 . 10 . 11 . * . . . 30 . 21 .'],
  [rest,'F','43+15 . . . 35 . 15 . 60+13 . 30 . 15 13 11 10'],
  ['0... 0... 0... C.BA','Dm7 G','40+11 . 32 . 21 10 11 10 63+30+23 . . . . . . .'],
]
const hook:Measure[]=[
  ['A... ..A. A.B. C.D.','C'],
  ['C... ..D. B.AB ..77','Em'],
  ['A... .667 A... A.B.','Am'],
  ['C.77 .... .... A.76','Em'],
  ['6... ..F. E.D. C.D.','F G'],
  ['E... ..7. A... ..DC','Em Am'],
]
const opening:Measure[]=[
  ...hook,['D... ..CD C.B. A.7A','Dm7 G'],['.... .... .... ....','C'],
]
const verse:Measure[]=[
  ['0... A.7A .... 3.4.','C'],
  ['5... .... .... ....','Em'],
  ['0... 6.6. 6.5. 4.6.','Am'],
  ['5.23 .... .... 0.3.','Em'],
  ['4... ..5. 5... ..3.','F G'],
  ['5... ..6. 6... ....','Em Am'],
  ['0... 4.6. 6.A. 0.AB','F'],
  ['7.6. 6.5. .... ....','G'],
  ['0.A. A.7A ..A. 3.45','C'],
  ['.... .... 6.5. 4.3.','Em'],
  ['4... ..34 x.x. .5.4','F Fm'],
  ['x.5. .... .... ....','G'],
  ['0... 6.7. A.A. A.B.','Am'],
  ['C... ..C. D.C. B.A.','Em'],
]
const endings:Measure[]=[
  ['B... ..66 7... 7A.B','Dm G'],
  ['.... ..AA .... ....','C'],
]
const secondEnding:Measure[]=[
  endings[0]!,['B.AA .... .... 0.66','C'],
]
const bridge:Measure[]=[
  ['D.C. DA7. .... 0666','F G'],
  ['E.D. E.DC .... 0CCB','Em Am'],
  ['A... .667 A.6. A.C.','F'],
  ['C.BB .... .... C.BA','G'],
]
const chorus:Measure[]=[
  ...hook,['D... ..DD C.B. A.7.','Dm G'],
]
const instrumental:Measure[]=[
  ['BA.. .... .... ....','C','53 . 30 . 10+21 . 30 . * . . 30 21 23 10 11'],
  [rest,'C','53+13 . 40 . 30 . 13 . 53 . 30 . 13 11 . 10'],
  [rest,'G','63+23 . 40 . 30 . 23 . 63 . 30 . 23 10 . 11'],
  [rest,'Am','50+10 . 32 . 21 . 10 . 50 . 32 . 10 23 . 21'],
  [rest,'Em','60+20 . 52 . 42 . 30 32 60+30 . 32 . 43 32 . 20'],
  [rest,'F G Em','43 23 . 10 63+23 . 40 . 30 . 20 . 60+10 11 . 13'],
  [rest,'Am Dm7','32+11 10 . 23 50+10 . 23 10 40+11 . 32 . 21 . 10 .'],
  ['0... 0... 0... 0.66','G C','63+23 . 40 . 30 . 21 . * . . . . . . .'],
]
const coda:Measure[]=[
  ['BA.. .... .... ....','C'],
  ['5... ..A. A... 5.E.','C'],
  ['D.CD .... .... 0.AA','F'],
  ['D.DD .... D... .CBA','Dm G'],
  ['7A.A .... .... ....','C'],
  [rest,'C','* . . . . . . . . . . . . . . .'],
]
// Expand the two sets of alternate endings, then D.S. al Coda.
const sections:[string,Measure[]][]=[
  ['Intro',intro],['Opening',opening],
  ['Verse 1',[...verse,...endings]],['Verse 2',[...verse,...secondEnding]],
  ['Bridge 1',bridge],['Chorus 1',chorus],['Interlude',instrumental],
  ['Bridge 2',bridge],['Chorus 2',[...chorus,['BA.. .... .... C.BA','C']]],
  ['D.S. · Chorus',chorus],['Coda',coda],
]
export const houLaiSections=sections.map(([label,lines],i)=>({
  label,start:sections.slice(0,i).reduce((n,[,bars])=>n+bars.length,0),length:lines.length,
}))
export const houLaiLength=houLaiSections.reduce((n,s)=>n+s.length,0)

const bass:Record<string,string>={C:'5',Em:'6',Am:'5',F:'4',G:'6',Dm:'4',Dm7:'4',Fm:'6'}
export function houLai(){
  const measures=sections.flatMap(([,lines])=>lines)
  const bars=measures.map(([line])=>{
    if(!/^([.02-7A-Fx]{4} ){3}[.02-7A-Fx]{4}$/.test(line))throw Error('Invalid measure '+line)
    const bar=Array.from({length:6},()=>Array<number|null>(16).fill(null))
    Array.from(line.replace(/ /g,'')).forEach((digit,c)=>{
      if(digit==='.')return
      if(digit==='0'){bar[0]![c]=-1;return}
      const [string,fret]=positions[digit]!
      bar[string-1]![c]=fret
    })
    return bar
  })
  const patterns=measures.map(([,harmony,tab])=>{
    const [name,second,third]=harmony.split(' ') as [string,string?,string?]
    const pattern=bass[name]!+'323'+(second?bass[second]:'2')+'323'
    if(tab && tab.split(' ').length!==16)throw Error('Invalid fill '+tab)
    return {name,second,third,pattern,pairs:second?[2,6]:[2,4,6],tab}
  })
  return {bars,patterns}
}

// The printed triplets are evenly spaced in playback. Their tab positions
// use the nearest distinct cells in the sixteenth-note editor.
export function houLaiDelay(bar:number,c:number,guitar:0|1){
  if(guitar===0){
    if((bar===26 || bar===42) && c===13)return 1/3
    if((bar===26 || bar===42) && c===15)return -1/3
    return 0
  }
  if(bar===3 && c>=5 && c<=7)return (8-c)/3
  const beat=c-c%4
  if((bar>=56 && bar<=59 && beat===12) ||
     (bar===60 && (beat===0 || beat===12)) || (bar===61 && beat===0)){
    return c%4===1 ? 1/3 : c%4===3 ? -1/3 : 0
  }
  return 0
}
