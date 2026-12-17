// 平凡之路 · 朴树. Each group is a beat of sixteenths. A dot sustains
// (including across a tie), 0 rests, and A–F are degrees 1–6 one octave up.
const rest = '0... 0... 0... 0...'
const intro = [rest, rest, rest, rest]
const verse = [
  '0.3. 3.66 ..1. 2.33',
  '.... 0... 0... 0...',
  '0.3. 3.66 ...5 5...',
  '43.. 0... 0... 0...',
]
const response = [
  '0.3. 3.6. ..1. 2.3.',
  '3... 0... 0... 0...',
  '0.3. 3.1. 3.44 ..3.',
  '1... 0... 0... 0...',
]
const leadIn = [
  ...verse,
  '0.3. 3.66 ..11 2.3.',
  '.... 0... 0... 0...',
  '0.3. 3.1. 3.44 ..3.',
  '1... 0... 0.5. 6.7.',
]
const chorus = [
  'A.7A .56. 6... 5.43',
  '..3. 3.32 ..5. 6.7.',
  'A.7A .56. 6... 6.7A',
  '..A. A.AB ...5 6.7.',
  'A.7A .C.. F.E. ..D.',
  'C... C.B. 0... 6.7.',
  'A... A.BA ...A 7.AB',
  '.... A.7. A... ....',
]
const call = '0.A. A.A. ..A. A.A.'
const answer = '..A. A.A. ..7. 7.A.'
const bridge = [
  call, answer, call, answer,
  call, '..A. A.A. ..77 7.A.',
  call, '..A. A.A. ..5. 6.7.',
]
const refrain = [
  ...chorus.slice(0,4),
  'A.7A .C.. F.D. ..C.',
  ...chorus.slice(5,7),
  '.... A.7. A.5. 6.7.',
]
const outro = [
  '0.3. 3.66 ..1. 2.3.',
  ...verse.slice(1),
  '0.3. 3.66 ..11 2.3.',
  '.... 0... 0... 0...',
  '0.3. 3.1. 3.44 ..3.',
  '1... .... .... ....',
]

// The D.S. returns to page 1. At the coda sign skip to its fourth system.
// The repeat across pages 3–4 has three lyric lines and a pickup into each repeat.
const sections = [
  ['Intro',intro,'pick'],
  ['Verse 1',[...verse,...response,...leadIn],'pick'],
  ['Chorus 1',chorus,'chorus'],
  ['D.S. · Intro',intro,'pick'],
  ['Verse 2',leadIn,'pick'],
  ['Chorus 2',chorus,'chorus'],
  ['Interlude',intro,'pick'],
  ['Bridge',bridge,'pinch'],
  ['Strum 1',refrain,'strum'],
  ['Strum 2',refrain,'strum'],
  ['Strum 3',[...refrain.slice(0,7),chorus[7]!],'strum'],
  ['Outro',outro,'pick'],
] as const

export const roadSections=sections.map(([label,lines],i)=>({
  label, start:sections.slice(0,i).reduce((n,[,bars])=>n+bars.length,0), length:lines.length,
}))
export const roadLength=roadSections.reduce((n,s)=>n+s.length,0)

// G shapes relative to capo 2. Keep the high passage on the first string.
type Fingering=Record<string,[number,number]>
const sheet:Fingering={
  1:[3,0], 2:[3,2], 3:[2,0], 4:[2,1], 5:[2,3], 6:[1,0], 7:[1,2],
  A:[1,3], B:[1,5], C:[1,7], D:[1,8], E:[1,10], F:[1,12],
}
// Absolute fret positions in standard tuning, melody capo off.
const position12:Fingering={
  1:[5,12], 2:[5,14], 3:[4,11], 4:[4,12], 5:[4,14], 6:[3,11], 7:[3,13],
  A:[3,14], B:[2,12], C:[2,14], D:[2,15], E:[1,12], F:[1,14],
}
// Preserve the same string choices when transposing the vertical chart.
const custom:Fingering={
  1:[5,13], 2:[4,10], 3:[4,12], 4:[4,13], 5:[4,15], 6:[3,12], 7:[3,14],
  A:[3,15], B:[2,13], C:[2,15], D:[1,11], E:[1,13], F:[1,15],
}
const verticalA:Fingering={}
for(const [degree,[string,fret]] of Object.entries(custom)){
  verticalA[degree]=[string,fret-1]
}
const fingerings={sheet,position12,custom,verticalA}
export type RoadFingering=keyof typeof fingerings
function melodyBar(line:string,degrees:Fingering){
  const bar=Array.from({length:6},()=>Array<number|null>(16).fill(null))
  if(!/^([.0-7A-F]{4} ){3}[.0-7A-F]{4}$/.test(line))throw new Error('Invalid measure '+line)
  Array.from(line.replace(/ /g,'')).forEach((digit,c)=>{
    if(digit==='.')return
    if(digit==='0'){bar[0]![c]=-1;return}
    const [string,fret]=degrees[digit]!
    bar[string-1]![c]=fret
  })
  return bar
}

type RoadStyle=typeof sections[number][2]
function accompaniment(style:RoadStyle,b:number){
  const turnaround=b===7 && (style==='chorus'||style==='strum')
  const [name,second]=turnaround ? ['D','G'] as const :
    b%2===0 ? ['Em','C'] as const : ['G','D'] as const
  if(style==='strum')return {name,second,pattern:'',strum:true}
  if(style==='pinch')return {name,second,pattern:b%2===0?'63235323':'63234323',pinch:true}
  if(turnaround)return {name,second,pattern:'43236423'}
  if(b%2===0)return {name,second,pattern:'64235423'}
  return {name,pattern:'64234334',fill:{4:4,5:0,6:2,7:0}}
}

export function ordinaryRoad(fingering:RoadFingering='sheet'){
  return {
    // The backing uses G shapes. Capo 3 gives B-flat, capo 2 gives A.
    capos:[fingering==='sheet'?2:0,fingering==='custom'?3:2] as [number,number],
    bars:sections.flatMap(([,lines])=>lines.map(line=>melodyBar(line,fingerings[fingering]))),
    patterns:sections.flatMap(([,lines,style])=>lines.map((_,b)=>accompaniment(style,b))),
  }
}
