// Faded · two-part practice arrangement. Standard tuning on both guitars,
// capo 3. Keep the bass pitches on standard low E with F at 1 and G at 3.
import type {Markings} from './tabTechniques'
const sections=[
  ['Intro',8],['Verse 1',16],['Pre-chorus 1',16],['Chorus 1',18],['Hook 1',16],
  ['Verse 2',16],['Pre-chorus 2',16],['Arpeggios',9],['Chorus 2',17],
  ['Hook 2',16],['Outro',11],
] as const
export const fadedSections=sections.map(([label,length],i)=>({
  label,length,start:sections.slice(0,i).reduce((n,[,bars])=>n+bars,0),
}))
export const fadedLength=fadedSections.reduce((n,s)=>n+s.length,0)

// Eighth-note melody. Lowercase letters are on the B string, digits on high E.
// A leading h or p connects to the following attack on the same string.
const intro=['c...c...','c...0...','5...5...','5...3...','0...0...','0...0...','b...b...','b...z...']
const verse=[
  'c...c.c.','c...hc.d.','0...c.c.','..0...b.',
  '0...b...','..c.hc.d.','b...b...','b...c...',
  '....c.c.','c...hc.d.','0...c.c.','p3.0.c.z.',
  '....b...','..c.hc.d.','..b.b...','..0.0.0.',
]
const build=[
  '0.......','........','........','..0.0.0.',
  '0.......','........','........','..0.0.0.',
  '0.......','..cchc.d.','pd.c.c.z.','..0.0.0.',
  '0.......','..c.hc.d.','pd.b.b...','........',
]
const chorus=[
  '0.......','........','........','....3.30',
  '........','....3.30','......d.','..d.d.d.',
  '0.......','....c.b1','........','......3.',
  '0.3.0.3.','h030...d.','1.....b.','1...0...',
]
const hook=[
  '0...0...','0...8.7.','5...5...','3...3...',
  '0...0...','3..31.0.','b...b...','3...0...',
]
const rush=['....c..3','0...c..c','....c..3','0...c..c','....c..3','0...c..c','....b..3','0...b..b','........']
const phrases=[
  intro,verse,build,['........','..0.0.0.',...chorus],[...hook,...hook],
  [...verse.slice(0,15),'........'],
  [...build.slice(0,8),...chorus.slice(0,7),'........'],rush,
  ['..0.0.0.',...chorus],[...hook,...hook],
  [...intro.slice(0,7),'b.......','........','........','........'],
]
const shapes=['Am','F','C','G']
const frets:Record<string,[number,number]>={b:[2,0],c:[2,1],d:[2,3],z:[3,2]}
const bass=['50','61','53','63']
const low=['42','43','42','40']
const middle=['32','32','30','30']
const high=['21','21','21','20']
export function faded(slides=false){
  const marks:Markings={}
  const patterns:Record<number,{name:string;pattern:string;tab:string}>={}
  const melody:string[]=[]

  phrases.forEach((lines,section)=>{
    if(lines.length!==fadedSections[section]!.length)throw Error('Section length mismatch')
    lines.forEach((line,i)=>{
      const pickup=section===3?2:section===8?1:0
      const beat=i-pickup
      const chord=beat<0 || (section===7 && i===8)?3:Math.floor(beat/2)%4
      const root=bass[chord]!, fifth=low[chord]!, inner=middle[chord]!, top=high[chord]!
      let picking=[root,'.',fifth,'.',inner,'.',fifth,'.']
      if(section===0 || section===10)picking=[root,'.',fifth,'.','.','.',fifth,'.']
      else if(section===7)picking=[root,fifth,inner,fifth,'.',inner,fifth,'.']
      else if(section===4 || section===9)picking=[root,'.',fifth,inner,root,'.',fifth,'.']
      else if(section===3 || section===8)picking=[root,'.',fifth,'.',inner,'.',top,'.']
      if(beat<0)picking=beat===-2?[root]:['.','.',top,'.',top,'.',top]
      if(section===7 && i===8 || section===10 && i===7)picking=[root]
      if(section===10 && i>=8)picking=[]
      const bar=melody.length
      if(picking.length)patterns[bar]={name:shapes[chord]!,pattern:'',tab:picking.join(' ')}
      melody.push(line)
      if(slides && (section===4 || section===9) && i%8===1){
        marks[(bar*8+4)*6]='slide'
        marks[(bar*8+6)*6]='slide'
      }
    })
  })
  function blank(){return Array.from({length:6},()=>Array<number|null>(8).fill(null))}
  const bars=melody.map((line,b)=>{
    const bar=blank()
    let c=0,link:Markings[number]|undefined
    for(const token of line){
      if(token==='h'||token==='p'){link=token==='h'?'hammer':'pull';continue}
      if(token!=='.'){
        const [string,fret]=frets[token]??[1,Number(token)]
        bar[string-1]![c]=fret
        if(link)marks[(b*8+c)*6+string-1]=slides && link==='hammer' && fret>0?'slide':link
        link=undefined
      }
      c++
    }
    if(c!==8)throw Error('Invalid rhythm at bar '+(b+1))
    return bar
  })
  return {bars,patterns,marks}
}
