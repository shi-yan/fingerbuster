<template>
  <main class="studio">
    <header>
      <svg width="42" height="46" viewBox="0 0 40 44" aria-hidden="true">
        <path fill="#7ee2bf" d="M3 11C7 2 34 0 37 10S28 40 21 41 0 20 3 11"/>
        <path stroke="#282039" stroke-width="3" fill="none" stroke-linecap="round" d="M13 14v3m12-3v3m-11 6q6 7 11-1"/>
      </svg>
      <div class="grow"><small>TAB STUDIO</small>
        <input class="title" v-model="title" maxlength="64" aria-label="Tab name" placeholder="Name your tab" @input="dirty=true">
      </div>
      <div class="views" role="group" aria-label="Visible guitar tabs">
        <button v-for="g in guitars" :key="g" :aria-pressed="!both && part===g"
          :disabled="recording && part!==g" @click="showPart(g)">{{names[g]}}</button>
        <button :aria-pressed="both" @click="both=true">Both</button>
      </div>
      <select class="preset" aria-label="Preset" @change="choosePreset($event.target as HTMLSelectElement)">
        <option value="">Presets</option>
        <option value="faded">Faded · Fingerstyle duet</option>
        <option value="fadedSlides">Faded · Slide practice</option>
        <option value="houLai">后来 · 刘若英 · E♭ · Frets 8–12</option>
        <option value="roadA">平凡之路 · A · Do A12</option>
        <option value="roadCustom">平凡之路 · B♭ · Do A13</option>
        <option value="roadPosition">平凡之路 · 12th position · Original pitches</option>
        <option value="road">平凡之路 · 朴树 · Full song</option>
        <option value="duet">Duet · G → Em → C → D</option>
        <option value="excerpt">Fingerstyle · 17–26</option>
        <option value="picking">G → Em → C → D · 3×</option>
      </select>
      <button @click="save" :disabled="!title.trim() || !!invalid">Save</button>
      <button @click="openLibrary">Load</button>
      <button @click="openPiece('blank')">＋ New</button>
    </header>
    <div class="strip">
      <button class="play" @click="busy ? stop() : play()" :disabled="recording || !!invalid">{{busy ? '■ Stop' : '▶ Play'}}</button>
      <button :aria-pressed="loop" @click="loop=!loop" :disabled="recording">↻ Loop</button>
      <label>♩ {{tempo}} BPM <input aria-label="Tempo" type="range" min="40" max="220" v-model.number="tempo" :disabled="busy" @input="dirty=true"></label>
      <label>Meter <select aria-label="Time signature" :value="meter" :disabled="busy || recording || invalid"
        @change="changeMeter($event.target as HTMLSelectElement)">
        <option v-for="signature in meters" :key="signature">{{signature}}</option>
      </select></label>
      <span class="grouping" title="Eighth notes per group">♪ {{grouping}}</span>
      <span class="grow" role="status">{{draftError || error || (sampler.isLoading.value ? 'Loading guitar…' : message || (dirty ? 'Draft saved locally' : ''))}}</span>
      <button @click="resetDraft" :disabled="!dirty && !draftError">Reset</button>
      <button v-if="!recording" @click="undo" :disabled="!history.length">↶ Undo</button>
    </div>
    <section v-for="g in visibleParts" :key="g" class="track" :class="{backing:g===1}" :aria-label="names[g]">
      <div class="trackhead">
        <b>{{g+1}} · {{names[g]}}</b>
        <label>Capo <select :aria-label="names[g]+' capo'" :value="capos[g]" :disabled="busy || recording" @change="setCapo(g,$event)">
          <option v-for="n in 13" :key="n" :value="n-1" :disabled="n-1>maxCapo[g]!">{{n===1?'Off':n-1}}</option>
        </select></label>
        <button v-if="g===1" :aria-pressed="showLabels" @click="showLabels=!showLabels">Chord labels</button>
        <button :aria-pressed="muted[g]" :disabled="busy" @click="muted[g]=!muted[g]">{{muted[g]?'Unmute':'Mute'}}</button>
      </div>
      <div class="score" :class="{fine:steps>10}" :style="{'--steps':steps}">
        <article v-for="b in visible" :key="b" :class="{chosen:part===g && sel.b===b}">
          <div v-if="g===1" class="line">
            <b v-if="patterns[b]?.tab">{{[patterns[b]?.name,patterns[b]?.second,patterns[b]?.third].filter(Boolean).join(' → ')}} · Tab fill</b>
            <select v-else :aria-label="'Chord for bar '+(firstBar+b)" :value="patterns[b]?.name || ''"
              :disabled="busy || recording" @change="chooseShape(b,$event.target as HTMLSelectElement)">
              <option value="" disabled>Chord</option>
              <option v-for="shape in chords" :key="shape.name" :value="shape.name">{{shape.name}}</option>
            </select>
            <template v-if="patterns[b]?.second && !patterns[b]?.tab">
              → <select :aria-label="'Beat 3 chord for bar '+(firstBar+b)" :value="patterns[b]?.second"
                :disabled="busy || recording" @change="chooseShape(b,$event.target as HTMLSelectElement,true)">
                <option v-for="shape in chords" :key="shape.name" :value="shape.name">{{shape.name}}</option>
              </select>
            </template>
            <span v-if="patterns[b]?.strum" title="Read from the first string struck to the last">↗ Down · ↘ Up</span>
            <input v-else-if="!patterns[b]?.tab" :aria-label="'Pattern for bar '+(firstBar+b)" :value="patterns[b]?.pattern ?? ''"
              :disabled="busy || recording || !patterns[b]" maxlength="32" placeholder="Picking pattern"
              @input="changePattern(b,($event.target as HTMLInputElement).value)" />
            <span v-if="capos[1] && patterns[b]?.name">Sounds as {{sounding(patterns[b]!.name)}}{{patterns[b]?.second ? ' → '+sounding(patterns[b]!.second!) : ''}}{{patterns[b]?.third ? ' → '+sounding(patterns[b]!.third!) : ''}}</span>
            <span v-if="patterns[b]?.pinch || (!patterns[b]?.tab && patterns[b]?.pairs?.length)">1+2 pinch</span>
            <span v-if="patterns[b]?.fill">→ Tab fill</span>
            <button v-if="patterns[b]" :disabled="busy || recording" @click="clearPattern(b)">Clear</button>
          </div>
          <p v-if="g===1 && patternError(b)" role="alert">{{patternError(b)}}</p>
          <div class="ruler"><strong>{{firstBar+b}}</strong><span v-for="v in steps" :key="v" :class="{pulse:(v-1)%groupWidth===0,shade:Math.floor((v-1)/groupWidth)%2===0}">{{countLabel(v-1)}}</span></div>
        <div class="staff" :class="{swept:g===1 && patterns[b]?.strum}">
          <div v-if="g===1 && patterns[b]?.strum" class="sweeps" aria-hidden="true">
            <div v-for="(sweep,c) in sweeps[b]" :key="c" :class="{playing:active===b*steps+c}">
              <svg v-if="sweep" :class="{reverse:sweep.up}" :style="{top:sweep.first*24+'px',height:(sweep.last-sweep.first+1)*24+'px'}"
                :viewBox="'-12 0 24 '+(sweep.last-sweep.first+1)*24" preserveAspectRatio="none">
                <path :d="'M -6 '+((sweep.last-sweep.first+1)*24-12)+' L 6 8'" />
                <path class="tip" d="M 0 9 L 7 0 L 11 11 Z"/>
              </svg>
            </div>
          </div>
        <div class="string" v-for="(row,s) in tracks[g][b]" :key="s" :style="{'--weight':(1+s*.24)+'px'}">
          <strong>{{'eBGDAE'[s]}}</strong>
          <button v-for="(f,c) in row" :key="c" :data-tab-slot="g*totalSteps+b*steps+c"
            :style="g===1 && sweeps[b]?.[c] ? sweepStyle(b,c,s) : undefined"
            :title="g===1 && f!=null && sweeps[b]?.[c] ? (sweeps[b]![c]!.up?'Upstroke · treble to bass':'Downstroke · bass to treble') : undefined"
            :class="{...noteClasses(g,s,b*steps+c),pulse:c%groupWidth===0,hit:active===b*steps+c,
              cursor:g===part && recording && sel.b===b && sel.c===c, drop:hoverSlot===g*totalSteps+b*steps+c && hoverString===s}"
            :aria-label="names[g]+', bar '+(b+firstBar)+', step '+(c+1)+', string '+(s+1)+', '+(rowRest(b,c,g)?'rest':f===null?(spanAt(g,s,b*steps+c)?'sustain':'empty'):'fret '+f)"
            @click="selectNote(g,b,s,c)"
            @keydown.shift.right.prevent="selectNote(g,b,s,c);setLength(duration+1)"
            @keydown.shift.left.prevent="selectNote(g,b,s,c);setLength(duration-1)">
            <span class="rest" v-if="f===-1">R</span><span v-else-if="f!==null || spanAt(g,s,b*steps+c)" class="pill">{{f ?? (c===0 ? spanAt(g,s,b*steps+c)?.fret : null)}}
              <small v-if="f!=null && marks[g]![((b*steps+c)*6+s)]" class="tech"
                :title="marks[g]![((b*steps+c)*6+s)]!.label">{{marks[g]![((b*steps+c)*6+s)]!.symbol}}</small>
              <em v-if="!busy && !recording && !marks[g]![(b*steps+c)*6+s]?.target && !(g===1 && patterns[b]?.strum) && (spanAt(g,s,b*steps+c)?.end ?? b*steps+c)===b*steps+c"
                class="grip" title="Drag to change duration" @pointerdown.stop.prevent="beginLength($event,g,s,b*steps+c)" @click.stop></em>
            </span><i v-else>+</i>
          </button>
        </div>
        </div>
        <div v-if="g===1 && showLabels" class="chordLane">
          <button v-for="span in chordSpans(b,steps,patterns[b],chordLabels)" :key="span.start"
            :style="{gridColumn:(span.start+1)+' / span '+(span.end-span.start)}"
            :class="{unknown:!span.name,playing:active>=b*steps+span.start && active<b*steps+span.end}"
            :disabled="busy || recording" :title="(span.name||'Add label')+' · Steps '+(span.start+1)+'–'+span.end"
            :aria-label="'Chord label, bar '+(b+firstBar)+', steps '+(span.start+1)+'–'+span.end+', '+(span.name||'unlabeled')"
            @click="editLabel(b,span)">{{span.name || (span.end-span.start>3?'＋ Label':'＋')}}</button>
        </div>
        </article>
      </div>
    </section>
    <div class="strip nav">
      <button aria-label="Previous bars" :disabled="invalid || page===0 || busy || recording" @click="select(page-pageSize,0,0,false)">‹</button>
      <b>{{firstBar+page}}<template v-if="visible.length>1">–{{firstBar+page+visible.length-1}}</template> / {{firstBar+bars.length-1}}</b>
      <button aria-label="Next bars" :disabled="invalid || page+pageSize>=bars.length || busy || recording" @click="select(page+pageSize,0,0,false)">›</button>
      <select v-if="sections.length" aria-label="Song section" :value="sectionStart"
        :disabled="invalid || busy || recording" @change="select(Number(($event.target as HTMLSelectElement).value),0,0,false)">
        <option v-for="section in sections" :key="section.start" :value="section.start">{{section.start+1}} · {{section.label}}</option>
      </select>
      <button v-if="sections.length" :disabled="busy || recording || invalid" @click="play(undefined,sel.b)">▶ From {{sel.b+1}}</button>
      <button @click="addBar" :disabled="invalid || busy || recording">＋ Bar</button>
      <span class="grow">{{meter}} · {{division===8?'Eighth notes':'Sixteenth notes'}}</span>
      <div class="length" v-if="!recording && fret!==null && fret>=0 && !(part===1 && patterns[sel.b]?.strum)">
        <select aria-label="Technique" :disabled="busy" :value="marks[part]![selectedKey]?.mark??''"
          @change="setTechnique(($event.target as HTMLSelectElement).value as Technique|'')">
          <option value="">Plain</option>
          <optgroup :label="destination ? 'To fret '+destination.fret+' on this string' : 'Add another note on this string'">
            <option v-for="name in linked" :key="name" :value="name" :disabled="!allowed(name,fret,destination?.fret)">{{labels[name]}}</option>
          </optgroup>
          <optgroup label="On a fretted note">
            <option v-for="name in single" :key="name" :value="name" :disabled="!allowed(name,fret)">{{labels[name]}}</option>
          </optgroup>
        </select>
        <b v-if="marks[part]![selectedKey]?.target">→ fret {{destination?.fret}}</b>
        <template v-else>
        <button aria-label="Shorten note" :disabled="busy || duration<=1" @click="setLength(duration-1)">−</button>
        <b>{{duration}}/{{division}}</b>
        <button aria-label="Extend note" :disabled="busy || boundedLength(part,selectedKey,duration+1)<=duration" @click="setLength(duration+1)">+</button>
        </template>
      </div>
      <button @click="erase" :disabled="(fret===null && !rowRest(sel.b,sel.c)) || recording">Erase</button>
      <button @click="play(sel.b)" :disabled="busy || recording">▶ Bar {{sel.b+firstBar}}</button>
    </div>
    <section class="deck">
      <div class="mode">
        <button v-if="recording" @click="undo" :disabled="!history.length">↶ Undo</button>
        <button v-else aria-pressed="true" @click="finishRecording">✥ Drag</button>
        <button class="rec" :aria-pressed="recording" @click="toggleRecording">{{recording?'■ Stop recording':'● Record'}}</button>
        <button @click="rest(1)" :disabled="busy">{{division===8?'Rest 1/8':'Rest 1/16'}}</button>
        <button @click="rest(2)" :disabled="busy">{{division===8?'Rest 1/4':'Rest 1/8'}}</button>
        <b>{{names[part]}} · Bar {{firstBar+sel.b}} · Step {{sel.c+1}}</b>
        <span>{{advance?'Next step starts a new bar.':recording?'Each click replaces one step.':'Drag a fret to a beat. Click to listen.'}}</span>
      </div>
      <p v-if="capo" class="hint">Tab 0 = fret {{capo}} · {{22-capo}} frets available above the capo</p>
      <TabNeck :capo="capo" :recording="recording" :notes="shownNotes" @pick="pick" @place="place"
        @hover="(slot,s)=>{hoverSlot=slot;hoverString=s}"/>
    </section>
    <dialog ref="labelDialog" class="labelDialog">
      <form @submit.prevent="applyLabel(false)">
        <h2>Chord label · Bar {{edit.bar+firstBar}}</h2>
        <p>Labels only affect the display. Leave the name blank to hide it.</p>
        <label>Chord name<input v-model="edit.name" autofocus maxlength="24" placeholder="e.g. G or Em7"></label>
        <div class="bounds">
          <label>From step<select v-model.number="edit.start">
            <option v-for="n in steps" :key="n" :value="n" :disabled="n>edit.end">{{n}}</option>
          </select></label>
          <label>Through step<select v-model.number="edit.end">
            <option v-for="n in steps" :key="n" :value="n" :disabled="n<edit.start">{{n}}</option>
          </select></label>
        </div>
        <div class="bounds">
          <button type="button" @click="applyLabel(true)">Auto</button>
          <button type="button" @click="labelDialog?.close()">Cancel</button>
          <button class="play">Apply</button>
        </div>
      </form>
    </dialog>
    <dialog ref="library">
      <div class="mode"><h2 class="grow">Your tabs</h2><button @click="library?.close()">Close</button></div>
      <p>Saved in this browser</p>
      <p v-if="!saved.length">No saved tabs yet.</p>
      <button v-for="item in saved" :key="item.id" @click="openPiece(item)">{{item.title}} · {{item.bars.length}} bars</button>
      <p>Examples</p>
      <button @click="openPiece('picking','duet')">Duet · Melody over G → Em → C → D</button>
      <button @click="openPiece('excerpt')">Fingerstyle · 17–26</button>
      <button @click="openPiece('picking')">G → Em → C → D · 3×</button>
    </dialog>
  </main>
</template>
<script setup lang="ts">
import {ref, computed, onUnmounted, watch} from 'vue'
import {NOTE_NAMES} from '../utils/noteNames'
import TabNeck from './TabNeck.vue'
import {faded,fadedLength,fadedSections} from '../data/faded'
import {houLai,houLaiDelay,houLaiLength,houLaiSections} from '../data/houLai'
import baseChords from '../data/chords.json'
import {allowed,gesture,houLaiTechniques,nextNote,symbols,type Techniques,type Technique} from '../data/tabTechniques'
import type {PitchPoint} from '../audio/guitarEngine'
import {chordSpans,type ChordLabels,type ChordSpan} from '../data/chordLabels'
import {indexHolds,limitLength,melodyLengths,type Holds} from '../data/tabHolds'
import {ordinaryRoad,roadLength,roadSections,type RoadFingering} from '../data/ordinaryRoad'
import test from '../data/pickingTest.json'
import sheet from '../data/imagestg.json'
import {useGuitarSampler} from '../composables/useGuitarSampler'

type Bar = (number|null)[][]
const extraShapes:Record<string,(number|null)[]>={Dm7:[1,1,2,0,null,null],Fm:[1,1,1,3,3,1]}
const chords=[...baseChords,...Object.keys(extraShapes).map(name=>({name}))]
type Pattern = {tab?:string;third?:string;pairs?:number[];name:string;pattern:string;strum?:boolean;pinch?:boolean;second?:string;fill?:Record<number,number>}
type Patterns = Record<number,Pattern>
type Capos = [number,number]
const meters=['2/4','3/4','4/4','3/8','6/8'] as const
type Meter=typeof meters[number]
type Piece = {chordLabels?:ChordLabels;techniques?:Techniques;holds?:Holds;meter?:Meter;capos?:Capos;backing?:Bar[];patterns?:Patterns;capo?:number;changes?:Record<number,string>;id:string;title:string;bars:Bar[];tempo:number;kind:'blank'|'picking'|'excerpt'|'road'|'houLai'|'faded'}
type Position = {b:number;s:number;c:number}
const sampler=useGuitarSampler()
const blank=(width:number):Bar=>Array.from({length:6},()=>Array(width).fill(null))
const guitars=[0,1] as const
const names=['Melody','Chords'] as const
const muted=ref([false,false])
const part=ref<0|1>(0)
const both=ref(false)
const visibleParts=computed(()=>both.value ? guitars : [part.value])
function showPart(g:0|1){
  both.value=false
  if(part.value!==g)advance.value=false
  part.value=g
}
const tracks=ref<[Bar[],Bar[]]>([[blank(8),blank(8)],[blank(8),blank(8)]])
const bars=computed(()=>tracks.value[part.value])
const totalSteps=computed(()=>bars.value.length*steps.value)
const capos=ref<Capos>([0,0])
const capo=computed(()=>capos.value[part.value])
const patterns=ref<Patterns>({})
const maxCapo=computed(()=>tracks.value.map(track=>{
  let highest=0
  for(const bar of track)for(const row of bar)for(const f of row)highest=Math.max(highest,f??0)
  return Math.min(12,22-highest)
}))
function setCapo(g:0|1,event:Event){
  stop()
  remember()
  part.value=g
  capos.value[g]=Number((event.target as HTMLSelectElement).value)
}
function sounding(name:string){
  const root=NOTE_NAMES.indexOf(name[0]!)
  const pitch=NOTE_NAMES[(root+capos.value[1])%12]!
  const flats:Record<string,string>={'A#':'B♭','D#':'E♭','G#':'A♭'}
  return (capos.value[1]===3 ? flats[pitch]??pitch : pitch)+name.slice(1)
}
function shapeFrets(name:string){
  if(extraShapes[name])return extraShapes[name]
  const shape=baseChords.find(ch=>ch.name===name)!
  return Array.from({length:6},(_,index)=>{
    const note=shape[`string_${index+1}` as keyof typeof shape]
    return note && typeof note==='object' && 'play' in note && note.play ? note.fret : null
  })
}
// Fingerpicking digits stay on eighth notes even with a sixteenth-note melody.
const song=computed(()=>kind.value==='road' || kind.value==='houLai')
const monophonic=computed(()=>song.value || kind.value==='faded')
const pickingSteps=computed(()=>song.value ? steps.value/2 : steps.value)
function chordAt(entry:Pattern,i:number){
  return entry.second && i>=4 ? entry.second : entry.name
}
function patternError(b:number){
  const entry=patterns.value[b]
  if(!entry || entry.strum || entry.tab)return ''
  if(entry.pattern.length!==pickingSteps.value || /[^1-6-]/.test(entry.pattern))
    return 'Enter '+pickingSteps.value+' strings (1–6) or dashes.'
  for(const [i,digit] of Array.from(entry.pattern).entries()){
    const name=chordAt(entry,i)
    if(digit!=='-' && shapeFrets(name)[Number(digit)-1]===null)
      return name+' mutes string '+digit+'. Choose another string.'
  }
  return ''
}
// Two bass strokes, a full sweep, then a quick down/up pair per half-bar.
const strokes=['bass','','bass','','down','','down','up'] as const
// Tab puts the low strings at the bottom, so a downstroke travels upward.
const sweeps=computed(()=>tracks.value[1].map((bar,b)=>{
  if(!patterns.value[b]?.strum)return null
  return Array.from({length:steps.value},(_,c)=>{
    if(!strokes[c%8])return null
    const strings=bar.map((row,s)=>(row[c]??-1)>=0?s:-1).filter(s=>s>=0)
    if(strings.length<2)return null
    return {first:strings[0]!,last:strings[strings.length-1]!,up:strokes[c%8]==='up'}
  })
}))
function sweepStyle(b:number,c:number,s:number){
  const {first,last,up}=sweeps.value[b]![c]!
  return {'--shift':((s-first)/(last-first)-.5)*(up?1:-1)}
}
function pickingBar(entry:Pattern){
  const bar=blank(steps.value)
  if(entry.tab){
    entry.tab.split(' ').forEach((token,c)=>{
      if(token==='.')return
      if(token==='*'){
        shapeFrets(chordAt(entry,c/2)).forEach((f,s)=>bar[s]![c]=f)
      }else for(const note of token.split('+')){
        bar[Number(note[0])-1]![c]=Number(note.slice(1))
      }
    })
    return bar
  }
  if(entry.strum){
    for(let c=0;c<steps.value;c++){
      const stroke=strokes[c%8]
      if(!stroke)continue
      shapeFrets(chordAt(entry,c/2)).forEach((f,s)=>{
        if(stroke==='bass' && s<2 || stroke==='up' && s>3)return
        bar[s]![c]=f
      })
    }
    return bar
  }
  Array.from(entry.pattern).forEach((digit,i)=>{
    const c=i*steps.value/pickingSteps.value
    if(digit==='-')bar[0]![c]=-1
    else{
      if(entry.pairs?.includes(i) || (entry.pinch && i%4===2))bar[0]![c]=shapeFrets(chordAt(entry,i))[0]!
      const s=Number(digit)-1
      bar[s]![c]=entry.fill?.[i] ?? shapeFrets(chordAt(entry,i))[s]!
    }
  })
  return bar
}
const invalid=computed(()=>Object.keys(patterns.value).some(b=>patternError(Number(b))))
function applyPattern(b:number,entry:Pattern){
  remember()
  part.value=1
  patterns.value[b]=entry
  select(b,0,0,false)
  if(!patternError(b)){
    clearLengths(1,b)
    bars.value[b]=pickingBar(entry)
  }
}
function chooseShape(b:number,input:HTMLSelectElement,second=false){
  const name=input.value
  const previous=patterns.value[b]
  if(!previous && tracks.value[1][b]!.some(row=>row.some(f=>f!==null)) &&
    !confirm('Replace the accompaniment in this bar with a picking pattern?')){
    input.value=''
    return
  }
  const bass=6-shapeFrets(name).reverse().findIndex(f=>f!==null)
  const defaultPattern=String(bass)+(name==='G'?'4231323':'3231323')
  const pattern=previous?.pattern ?? defaultPattern.repeat(Math.ceil(pickingSteps.value/8)).slice(0,pickingSteps.value)
  applyPattern(b,second ? {...previous!,second:name} : {...previous,name,pattern,fill:undefined})
}
function changePattern(b:number,text:string){
  const entry=patterns.value[b]!
  const pattern=text.replace(/\s/g,'')
  applyPattern(b,{...entry,pattern,pairs:entry.pairs?.filter(i=>pattern[i]==='2'),pinch:entry.pinch && pattern===entry.pattern,fill:pattern===entry.pattern ? entry.fill : undefined})
}
function clearPattern(b:number){
  remember()
  delete patterns.value[b]
  clearLengths(1,b)
  tracks.value[1][b]=blank(steps.value)
}
const kind=ref<Piece['kind']>('blank')
const meter=ref<Meter>('4/4')
const defaultMeter=(k:Piece['kind']):Meter=>k==='excerpt'?'3/8':'4/4'
const resolution=(k:Piece['kind'])=>k==='road' || k==='houLai' || k==='excerpt' ? 16 : 8
const division=computed(()=>resolution(kind.value))
function gridWidth(k:Piece['kind'],signature=defaultMeter(k)){
  const [beats,unit]=signature.split('/')
  return Number(beats)*resolution(k)/Number(unit)
}
const steps=computed(()=>gridWidth(kind.value,meter.value))
const grouping=computed(()=>({'2/4':'2 + 2','3/4':'2 + 2 + 2','4/4':'2 + 2 + 2 + 2','3/8':'1 + 1 + 1','6/8':'3 + 3'})[meter.value])
const groupWidth=computed(()=>division.value/8*(meter.value==='6/8'?3:meter.value==='3/8'?1:2))
function countLabel(column:number){
  const perBeat=division.value/Number(meter.value.split('/')[1])
  const offset=column%perBeat
  if(!offset)return column/perBeat+1
  return perBeat===4 ? ['','e','+','a'][offset] : '+'
}
function changeMeter(input:HTMLSelectElement){
  const next=input.value as Meter
  const oldWidth=steps.value,width=gridWidth(kind.value,next)
  const regroup=width!==oldWidth && (Object.keys(chordLabels.value).length>0 || tracks.value.some(track=>
    track.some(bar=>bar.some(row=>row.some(f=>f!==null)))))
  if(regroup && !confirm('Regroup both guitars into '+next+' bars? Notes and rests keep their timing. Chord patterns become individual tab notes.')){
    input.value=meter.value
    return
  }
  remember()
  meter.value=next
  if(width===oldWidth)return
  const slot=sel.value.b*oldWidth+sel.value.c
  const count=regroup ? Math.ceil(bars.value.length*oldWidth/width) : bars.value.length
  for(const g of guitars){
    const source=tracks.value[g]
    tracks.value[g]=Array.from({length:count},(_,b)=>blank(width).map((row,s)=>row.map((_,c)=>{
      const i=b*width+c
      return source[Math.floor(i/oldWidth)]?.[s]?.[i%oldWidth] ?? null
    })))
  }
  for(const [b,pattern] of Object.entries(patterns.value)){
    for(const span of chordSpans(Number(b),oldWidth,pattern,chordLabels.value)){
      for(let c=span.start;c<span.end;c++)chordLabels.value[Number(b)*oldWidth+c]=span.name
    }
  }
  patterns.value={}
  sel.value={b:Math.min(count-1,Math.floor(slot/width)),s:sel.value.s,c:slot%width}
  advance.value=false
}
const firstBar=computed(()=>kind.value==='excerpt'?17:1)
const sel=ref<Position>({b:0,s:0,c:0})
// A -1 in the top row is an explicit rest. Empty columns let strings ring.
function rowRest(b:number,c:number,g=part.value){return tracks.value[g][b]?.[0]?.[c]===-1}
const holds=ref<Holds>([{},{}])
const techniques=ref<Techniques>([{},{}])
const showLabels=ref(true)
const chordLabels=ref<ChordLabels>({})
const labelDialog=ref<HTMLDialogElement>()
const edit=ref({bar:0,start:1,end:1,name:''})
function editLabel(bar:number,span:ChordSpan){
  edit.value={bar,start:span.start+1,end:span.end,name:span.name}
  labelDialog.value?.showModal()
}
function applyLabel(auto:boolean){
  const {bar,start,end,name}=edit.value
  remember()
  for(let c=start-1;c<end;c++){
    const slot=bar*steps.value+c
    if(auto)delete chordLabels.value[slot]
    else chordLabels.value[slot]=name.trim()
  }
  labelDialog.value?.close()
}
const history=ref<Array<{chordLabels:ChordLabels;techniques:Techniques;holds:Holds;meter:Meter;capos:Capos;patterns:Patterns;pos:Position;part:0|1;before:[Bar[],Bar[]];advance:boolean}>>([])
const advance=ref(false)
const copyBars=(track:Bar[])=>track.map(bar=>bar.map(row=>row.slice()))
function remember(){
  history.value.push({chordLabels:{...chordLabels.value},techniques:[{...techniques.value[0]},{...techniques.value[1]}],holds:[{...holds.value[0]},{...holds.value[1]}],meter:meter.value,capos:[...capos.value],patterns:{...patterns.value},pos:sel.value,part:part.value,before:[copyBars(tracks.value[0]),copyBars(tracks.value[1])],advance:advance.value})
  if(history.value.length>100)history.value.shift()
  dirty.value=true
  message.value=''
}
const fret=computed(()=>bars.value[sel.value.b]?.[sel.value.s]?.[sel.value.c] ?? null)
const tempo=ref(75), loop=ref(false), active=ref(-1), busy=ref(false), error=ref('')
const recording=ref(false),hoverSlot=ref<number|null>(null),hoverString=ref(0)
const focusSlot=computed(()=>active.value>=0?active.value:sel.value.b*steps.value+sel.value.c)
const fullRoad=computed(()=>kind.value==='road' && steps.value===16 && bars.value.length===roadLength)
const fullHouLai=computed(()=>kind.value==='houLai' && steps.value===16 && bars.value.length===houLaiLength)
const fullFaded=computed(()=>kind.value==='faded' && meter.value==='4/4' && bars.value.length===fadedLength)
const sections=computed(()=>fullFaded.value ? fadedSections : fullRoad.value ? roadSections : fullHouLai.value ? houLaiSections : [])
const sectionStart=computed(()=>{
  const b=Math.floor(focusSlot.value/steps.value)
  return sections.value.find(section=>b>=section.start && b<section.start+section.length)?.start
})
const viewport=ref(window.innerWidth)
const pageSize=computed(()=>viewport.value<=700 || (steps.value>10 && viewport.value<1050) ? 1 : 2)
function resize(){viewport.value=window.innerWidth}
window.addEventListener('resize',resize)
onUnmounted(()=>window.removeEventListener('resize',resize))
const page=computed(()=>Math.floor(focusSlot.value/(steps.value*pageSize.value))*pageSize.value)
const visible=computed(()=>Array.from({length:pageSize.value},(_,i)=>page.value+i).filter(b=>b<bars.value.length))
const spans=computed(()=>guitars.map(g=>indexHolds(tracks.value[g],steps.value,holds.value[g],g===0 && monophonic.value)))
function clearLengths(g:0|1,b:number,c?:number){
  const start=(b*steps.value+(c??0))*6
  for(let i=0;i<(c===undefined?steps.value:1)*6;i++){
    delete holds.value[g][start+i]
    delete techniques.value[g][start+i]
  }
}
function spanAt(g:0|1,s:number,slot:number){return spans.value[g]![slot*6+s]}
const shownNotes=computed(()=>bars.value[Math.floor(focusSlot.value/steps.value)]!.map((row,s)=>
  spanAt(part.value,s,focusSlot.value)?.fret??row[focusSlot.value%steps.value]??null))
const selectionSlot=computed(()=>sel.value.b*steps.value+sel.value.c)
const selectedKey=computed(()=>selectionSlot.value*6+sel.value.s)
const linked=['hammer','pull','slide'] as const
const single=['half','bend','vibrato'] as const
const labels={hammer:'Hammer-on',pull:'Pull-off',slide:'Slide',half:'Bend ½ step',bend:'Bend 1 step',vibrato:'Vibrato'}
function targetFor(g:0|1,key:number){
  const width=steps.value
  return nextNote(tracks.value[g],width,key,g===0 && monophonic.value,slot=>{
    const pattern=patterns.value[Math.floor(slot/width)]
    return g===1 && !!(pattern?.strum || pattern?.tab?.split(' ')[slot%width]==='*')
  })
}
const destination=computed(()=>targetFor(part.value,selectedKey.value))
type Mark={mark:Technique;symbol:string;label:string;target?:number}
const marks=computed(()=>guitars.map(g=>{
  const result:Record<number,Mark>={}
  for(const [id,mark] of Object.entries(techniques.value[g])){
    const key=Number(id),slot=Math.floor(key/6),b=Math.floor(slot/steps.value)
    const from=tracks.value[g][b]?.[key%6]?.[slot%steps.value]
    if(from==null || from<0 || (g===1 && patterns.value[b]?.strum))continue
    const target=single.some(t=>t===mark)?undefined:targetFor(g,key)
    if(!allowed(mark,from,target?.fret))continue
    result[key]={mark,target:target?.key,symbol:mark==='slide' && target!.fret<from?'↘':symbols[mark],
      label:labels[mark]+(target?' to fret '+target.fret:'')}
  }
  return result
}))
function setTechnique(mark:Technique|''){
  remember()
  const key=selectedKey.value,g=part.value
  if(!mark)delete techniques.value[g][key]
  else techniques.value[g][key]=mark
  if(fret.value!=null)hear(sel.value.s,fret.value)
}
const duration=computed(()=>{
  const span=spanAt(part.value,sel.value.s,selectionSlot.value)
  return span ? span.end-span.start+1 : 1
})
function noteClasses(g:0|1,s:number,slot:number){
  const span=spanAt(g,s,slot)
  const start=span?.start??slot,end=span?.end??slot
  return {
    selected:g===part.value && sel.value.s===s && selectionSlot.value===start,
    joinedLeft:start<slot && slot%steps.value!==0,
    joinedRight:end>slot && (slot+1)%steps.value!==0,
    carry:start<slot && slot%steps.value===0,
    onward:end>slot && (slot+1)%steps.value===0,
    lit:active.value>=slot && active.value<=end,
  }
}
function selectNote(g:0|1,b:number,s:number,c:number){
  part.value=g
  const slot=b*steps.value+c
  const start=recording.value ? slot : spanAt(g,s,slot)?.start??slot
  select(Math.floor(start/steps.value),s,start%steps.value)
}
function boundedLength(g:0|1,key:number,length:number){
  return limitLength(tracks.value[g],steps.value,key,length,g===0 && monophonic.value)
}
function setLength(length:number){
  if(marks.value[part.value]![selectedKey.value]?.target || fret.value===null || fret.value<0 || recording.value || busy.value || (part.value===1 && patterns.value[sel.value.b]?.strum))return
  remember()
  holds.value[part.value][selectedKey.value]=boundedLength(part.value,selectedKey.value,length)
}
let dragLength:{g:0|1;key:number;pointer:number;changed:boolean}|undefined
function beginLength(event:PointerEvent,g:0|1,s:number,slot:number){
  if(event.button!==0 || busy.value || recording.value)return
  const start=spanAt(g,s,slot)?.start??slot
  part.value=g
  select(Math.floor(start/steps.value),s,start%steps.value,false)
  dragLength={g,key:start*6+s,pointer:event.pointerId,changed:false}
  window.addEventListener('pointermove',moveLength)
  window.addEventListener('pointerup',endLength)
  window.addEventListener('pointercancel',endLength)
}
function moveLength(event:PointerEvent){
  if(!dragLength || event.pointerId!==dragLength.pointer)return
  const {g,key}=dragLength
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-tab-slot]')
  if(!cell)return
  const slot=Number(cell.dataset.tabSlot)-g*totalSteps.value
  if(slot<0 || slot>=totalSteps.value)return
  const length=boundedLength(g,key,slot-Math.floor(key/6)+1)
  if(length===duration.value)return
  if(!dragLength.changed){remember();dragLength.changed=true}
  holds.value[g][key]=length
}
function endLength(){
  dragLength=undefined
  window.removeEventListener('pointermove',moveLength)
  window.removeEventListener('pointerup',endLength)
  window.removeEventListener('pointercancel',endLength)
}
onUnmounted(endLength)
const title=ref('Untitled'),dirty=ref(false),message=ref(''),id=ref('')
const library=ref<HTMLDialogElement>(),saved=ref<Piece[]>([])
const key='tab-studio.v1'
function read():Piece[]{
  return JSON.parse(localStorage.getItem(key)??'[]')
}
function currentPiece():Piece{
  return {chordLabels:chordLabels.value,techniques:techniques.value,holds:holds.value,meter:meter.value,capos:capos.value,patterns:patterns.value,id:id.value,title:title.value,bars:tracks.value[0],
    backing:tracks.value[1],tempo:tempo.value,kind:kind.value}
}
function save(){
  finishRecording()
  try{
    const list=read()
    const current=list.find(p=>p.id===id.value)
    const name=title.value.trim()
    const uid=current?.title===name ? current.id : crypto.randomUUID()
    const item={...currentPiece(),id:uid,title:name}
    localStorage.setItem(key,JSON.stringify([item,...list.filter(p=>p.id!==uid)]))
    id.value=uid
    dirty.value=false
    error.value=''
    message.value='Saved in this browser'
  }catch{error.value='Unable to save. Check browser storage.'}
}
function openLibrary(){
  stop()
  finishRecording()
  try{saved.value=read();library.value?.showModal()}
  catch{error.value='Unable to read browser storage.'}
}
function choosePreset(input:HTMLSelectElement){
  const preset=input.value
  input.value=''
  if(preset==='faded' || preset==='fadedSlides'){
    const slides=preset==='fadedSlides'
    const score=faded(slides)
    openPiece({kind:'faded',id:'',title:slides?'Faded · Slide practice':'Faded · Fingerstyle duet',
      tempo:160,meter:'4/4',capos:[3,3],bars:score.bars,patterns:score.patterns,techniques:[score.marks,{}]})
  }
  else if(preset==='houLai' || preset==='road' || preset==='picking' || preset==='excerpt')openPiece(preset)
  else if(preset==='roadA')openPiece('road','verticalA')
  else if(preset==='roadCustom')openPiece('road','custom')
  else if(preset==='roadPosition')openPiece('road','position12')
  else if(preset==='duet')openPiece('picking','duet')
}
function openPiece(source:Piece|Piece['kind'],variant:RoadFingering|'duet'='sheet'){
  if(dirty.value && !confirm('Discard the current draft and switch tabs?'))return
  loadPiece(source,variant)
}
function loadPiece(source:Piece|Piece['kind'],variant:RoadFingering|'duet'='sheet'){
  stop()
  library.value?.close()
  finishRecording()
  history.value=[]
  chordLabels.value=typeof source==="string"?{}:{...source.chordLabels}
  kind.value=typeof source==='string'?source:source.kind
  meter.value=typeof source==='string'?defaultMeter(source):source.meter??defaultMeter(source.kind)
  id.value=''
  capos.value=typeof source==='string' ? [0,0] : source.capos ?? [source.capo??0,source.capo??0]
  patterns.value=typeof source==='string'?{}:{...source.patterns}
  part.value=0
  muted.value=[false,false]
  tempo.value=75
  if(typeof source!=='string'){
    tracks.value[0]=source.bars
    title.value=source.title
    id.value=source.id
    tempo.value=source.tempo
    if(source.kind==='faded' && !source.id)both.value=true
  }else if(source==='houLai'){
    const score=houLai()
    title.value='后来 · 刘若英 · E♭ · Frets 8–12'
    capos.value=[0,3]
    both.value=true
    tracks.value[0]=score.bars
    score.patterns.forEach((entry,b)=>patterns.value[b]=entry)
  }else if(source==='road'){
    const fingering=variant==='duet'?'sheet':variant
    const road=ordinaryRoad(fingering)
    title.value='平凡之路 · '+{sheet:'朴树 · Full song',custom:'B♭ · Do A13',verticalA:'A · Do A12',position12:'12th position'}[fingering]
    capos.value=road.capos
    both.value=true
    tracks.value[0]=road.bars
    road.patterns.forEach((entry,b)=>patterns.value[b]=entry)
  }else if(source==='excerpt'){
    title.value='Fingerstyle · 17–26'
    tracks.value[0]=sheet.map(bar=>bar.map(row=>Array.from(row,ch=>ch==='-'?null:Number(ch))))
  }else if(source==='picking'){
    title.value='G → Em → C → D · 3×'
    tracks.value[0]=Array.from({length:3},()=>test).flat().map(({name,pattern},b)=>{
      patterns.value[b]={name,pattern}
      const chord=baseChords.find(c=>c.name===name)!
      const bar=blank(8)
      Array.from(pattern,Number).forEach((s,c)=>{
        const stringKey=`string_${s}` as keyof typeof chord
        const note=chord[stringKey]
        if(note && typeof note==='object' && 'fret' in note)bar[s-1]![c]=note.fret
      })
      return bar
    })
  }else{
    title.value='Untitled'
    tracks.value[0]=[blank(8),blank(8)]
  }
  // Recover string sequences from older tabs with one chord marker per bar.
  if(typeof source!=='string' && source.changes && !source.patterns){
    bars.value.forEach((bar,b)=>{
      const name=source.changes?.[b*steps.value]
      if(!name)return
      const frets=shapeFrets(name)
      const digits=Array.from({length:steps.value},(_,c)=>{
        const s=bar.findIndex(row=>row[c]!==null)
        if(rowRest(b,c))return '-'
        return s>=0 && bar[s]![c]===frets[s] && bar.filter(row=>row[c]!==null).length===1 ? String(s+1) : ''
      }).join('')
      if(digits.length===steps.value)patterns.value[b]={name,pattern:digits}
    })
  }
  // Older drafts stored generated picking bars in the only available staff.
  const backing=typeof source!=='string' && source.kind==='faded' && !source.backing
    ? tracks.value[0].map((_,b)=>patterns.value[b]?pickingBar(patterns.value[b]!):blank(steps.value))
    : source==='road' || source==='houLai' ? tracks.value[0].map((_,b)=>pickingBar(patterns.value[b]!))
    : typeof source==='string'?undefined:source.backing
  tracks.value[1]=backing ?? tracks.value[0].map((bar,b)=>{
    if(!patterns.value[b])return blank(steps.value)
    tracks.value[0][b]=blank(steps.value)
    return bar
  })
  if(variant==='duet'){
    title.value='Duet · G → Em → C → D'
    const melody=[[3,5,7,3],[0,3,7,5],[3,0,3,5],[2,5,2,3]]
    tracks.value[0].forEach((bar,b)=>{
      melody[b%4]!.forEach((fret,i)=>bar[0]![i*2]=fret)
    })
  }
  holds.value=typeof source!=='string' && source.holds ? source.holds :
    [monophonic.value ? melodyLengths(tracks.value[0],steps.value) : {},{}]
  techniques.value=typeof source!=='string' && source.techniques ? source.techniques :
    [{},fullHouLai.value ? houLaiTechniques() : {}]
  if(typeof source!=='string' && fullFaded.value && !source.holds){
    holds.value[1][(155*8)*6+5]=16
    holds.value[0][(155*8)*6+1]=16
  }
  const hasNotes=(track:Bar[])=>track.some(bar=>bar.some(row=>row.some(f=>f!==null && f>=0)))
  if(!hasNotes(tracks.value[0]) && hasNotes(tracks.value[1]))part.value=1
  sel.value={b:0,s:0,c:0}
  loop.value=false
  dirty.value=false
  error.value=message.value=''
}
watch([dirty,title,tempo],()=>{if(dirty.value)message.value=''})
let generation=0,timer=0
function stop(){
  generation++
  window.clearTimeout(timer)
  sampler.stopAll()
  active.value=-1
  busy.value=false
}
async function prepare(playing:boolean){
  if(playing || busy.value)stop()
  const request=++generation
  busy.value=playing
  error.value=''
  try{
    await sampler.ensureReady()
    return request===generation
  }catch{
    if(request===generation){stop();error.value='Audio unavailable. Try again.'}
    return false
  }
}
function phrase(g:0|1,key:number,last:number,at:(slot:number)=>number){
  const start=Math.floor(key/6),s=key%6,base=at(start)
  const read=(slot:number)=>tracks.value[g][Math.floor(slot/steps.value)]![s]![slot%steps.value]!
  const origin=read(start)
  const points:PitchPoint[]=[]
  let slot=start
  while(slot<last){
    const info=marks.value[g]![slot*6+s]
    if(!info)break
    const target=info.target==null?undefined:Math.floor(info.target/6)
    if(target!=null && target>=last)break
    const end=target??Math.min(last,(spanAt(g,s,slot)?.end??slot)+1)
    const from=(read(slot)-origin)*100
    points.push(...gesture(info.mark,at(slot)-base,at(end)-at(slot),from,target==null?from:(read(target)-origin)*100))
    if(target==null)break
    slot=target
  }
  return {points,through:slot}
}
async function hear(s:number,f:number){
  const guitar=part.value, physicalFret=f+capos.value[guitar]
  const pitch=!recording.value && fret.value===f && sel.value.s===s ?
    phrase(guitar,selectedKey.value,totalSteps.value,i=>i*240/division.value/tempo.value).points : []
  if(await prepare(false))sampler.playString(s+1,physicalFret,{fingers:true,guitar,pitch})
}
function select(b:number,s:number,c:number,listen=true){
  advance.value=false
  if(busy.value)stop()
  sel.value={b,s,c}
  if(listen && fret.value!==null && fret.value>=0)hear(s,fret.value)
}
function place(slot:number,s:number,f:number){
  const target=slot>=totalSteps.value?1:0
  // Preserve the physical pitch when dragging between guitars.
  const relativeFret=f+capo.value-capos.value[target]
  if(relativeFret<0){
    message.value='Choose a fret at or above the '+names[target]+' capo (fret '+capos.value[target]+').'
    return
  }
  remember()
  part.value=target
  slot%=totalSteps.value
  const b=Math.floor(slot/steps.value), c=slot%steps.value
  const bar=bars.value[b]!
  if(rowRest(b,c))bar[0]![c]=null
  if(part.value===1)delete patterns.value[b]
  delete techniques.value[target][slot*6+s]
  delete holds.value[target][slot*6+s]
  bar[s]![c]=relativeFret
  select(b,s,c)
}
function erase(){
  const {b,s,c}=sel.value
  remember()
  if(part.value===1)delete patterns.value[b]
  delete techniques.value[part.value][selectedKey.value]
  delete holds.value[part.value][selectedKey.value]
  bars.value[b]![rowRest(b,c)?0:s]![c]=null
  advance.value=false
  stop()
}
function addBar(){
  remember()
  tracks.value.forEach(track=>track.push(blank(steps.value)))
  select(bars.value.length-1,0,0,false)
}
function undo(){
  const entry=history.value.pop()
  if(!entry)return
  stop()
  chordLabels.value=entry.chordLabels
  techniques.value=entry.techniques
  holds.value=entry.holds
  meter.value=entry.meter
  patterns.value=entry.patterns
  part.value=entry.part
  capos.value=entry.capos
  tracks.value=entry.before
  sel.value=entry.pos
  advance.value=entry.advance
  dirty.value=true
  message.value=''
}
function finishRecording(){
  recording.value=false
  advance.value=false
}
function toggleRecording(){
  if(recording.value)return finishRecording()
  stop()
  recording.value=true
}
function writeStep(s:number,f:number){
  if(advance.value){
    tracks.value.forEach(track=>track.push(blank(steps.value)))
    sel.value={b:bars.value.length-1,s,c:0}
    advance.value=false
  }
  const {b,c}=sel.value
  const bar=bars.value[b]!
  clearLengths(part.value,b,c)
  bar.forEach(row=>row[c]=null)
  if(part.value===1)delete patterns.value[b]
  bar[s]![c]=f
  if(c+1<steps.value)sel.value={b,s,c:c+1}
  else if(b+1<bars.value.length)sel.value={b:b+1,s,c:0}
  else advance.value=true
}
function rest(count:number){
  stop()
  remember()
  for(let i=0;i<count;i++)writeStep(0,-1)
}
function pick(s:number,f:number){
  if(recording.value){
    remember()
    writeStep(s,f)
  }
  hear(s,f)
}
async function play(bar?:number,from=0){
  if(invalid.value || !await prepare(true))return
  const width=steps.value
  const first=(bar??from)*width, length=bar===undefined ? (bars.value.length-from)*width : width
  const interval=(240/division.value)/tempo.value, start=sampler.currentTime()+.08
  // The printed ritardando is in the last measure. Use one shared timeline
  // for both guitars and the playhead, including on subsequent loop passes.
  const offsets=[0]
  for(let i=0;i<length;i++){
    const finalBar=fullRoad.value && first+i>=(roadLength-1)*width
    offsets.push(offsets[i]!+interval*(finalBar ? 1+.6*(i%width)/(width-1) : 1))
  }
  const playbackSpans=spans.value
  const timeAt=(i:number)=>start+Math.floor(i/length)*offsets[length]!+offsets[i%length]!
  // Only suppress attacks actually reached from this playback start.
  const through=guitars.map(()=>Array<number>(6).fill(-1))
  let cursor=-1
  let next=0
  let end=loop.value ? Infinity : length
  function tick(){
    const now=sampler.currentTime()

    if(loop.value) end=Infinity
    else if(!Number.isFinite(end)) end=Math.max(1,Math.ceil(next/length))*length
    if(Number.isFinite(end) && now>=timeAt(end)){
      busy.value=false
      active.value=-1
      return
    }
    while(timeAt(cursor+1)<=now)cursor++
    active.value=cursor<0 ? -1 : first+cursor%length
    while(next<end && timeAt(next)<now+.1+(fullHouLai.value?interval/3:0)){
      const slot=first+next%length
      const b=Math.floor(slot/width), c=slot%width
      for(const guitar of guitars){
        if(muted.value[guitar])continue
        const delay=fullHouLai.value && (guitar===0 || patterns.value[b]?.tab) ? houLaiDelay(b,c,guitar) : 0
        const when=timeAt(next)+delay*interval
        const ringing=through[guitar]!
        if(next%length===0)ringing.fill(-1)
        const sustained=playbackSpans[guitar]!
        for(let s=0;s<6;s++){
          if(ringing[s]!<slot && next>0 && sustained[(slot-1)*6+s]?.end===slot-1)sampler.muteString(s+1,when,guitar)
        }
        const boundary=guitar===1
          ? (c===0 && next>0) || (c===8 && patterns.value[b]?.second && !patterns.value[b]?.third) || ((c===4 || c===12) && patterns.value[b]?.third)
          : (kind.value==='excerpt' && slot===48) ||
            (monophonic.value && tracks.value[0][b]!.some(row=>(row[c]??-1)>=0))
        if(rowRest(b,c,guitar) || boundary || (next>0 && next%length===0)){
          for(let s=1;s<=6;s++){
            if(ringing[s-1]!>=slot)continue
            const span=sustained[slot*6+s-1]
            if(!span || span.start===slot || next%length===0)sampler.muteString(s,when,guitar)
          }
        }
        const rows=tracks.value[guitar][b]!
        const roll=guitar===1 && patterns.value[b]?.tab?.split(' ')[c]==='*'
        if(guitar===1 && (patterns.value[b]?.strum || roll)){
          const stroke=roll ? 'down' : strokes[c%8]
          if(stroke && when>=now-.05){
            const strings=rows.flatMap((row,s)=>{
              const fret=row[c]
              return fret!=null && fret>=0 ? [{string:s+1,fret:fret+capos.value[1]}] : []
            })
            sampler.playChord(strings,{guitar,when,direction:stroke==='up'?'up':'down',
              spread:Math.min(.012,interval/8),velocity:stroke==='up'?.51:c%8===4?.68:.60})
          }
          continue
        }
        rows.forEach((row,s)=>{
          const note=row[c]??(next%length===0 ? sustained[slot*6+s]?.fret : null)
          if(note!=null && note>=0 && when>=now-.05){
            const velocity=(guitar===0 ? .76 : s>=3 ? .68 : .6)+(c===0 ? .05 : 0)
            if(ringing[s]!>=slot)return
            const {points,through}=phrase(guitar,slot*6+s,first+length,i=>{
              const measure=Math.floor(i/width)
              const shift=fullHouLai.value && (guitar===0 || patterns.value[measure]?.tab)
                ? houLaiDelay(measure,i%width,guitar) : 0
              return timeAt(next+i-slot)+shift*interval
            })
            ringing[s]=through
            sampler.playString(s+1,note+capos.value[guitar],{when,fingers:true,velocity,guitar,pitch:points})
          }
        })
      }
      if(next+1===end){
        for(const g of guitars)for(let s=0;s<6;s++){
          if(playbackSpans[g]![slot*6+s])sampler.muteString(s+1,timeAt(end),g)
        }
      }
      next++
    }
    timer=window.setTimeout(tick,20)
  }
  tick()
}
const draftKey='tab-studio.draft.v1'
const draftError=ref('')
type Draft={piece:Piece;part:0|1;both:boolean;pos:Position;advance:boolean}

function resetDraft(){
  try{
    const original=id.value ? read().find(item=>item.id===id.value) : undefined
    if(!confirm(original ? 'Discard this draft and restore the last saved version?' :
      'Discard this draft and start with a blank tab? Saved tabs will be kept.'))return
    loadPiece(original ?? 'blank')
    clearDraft()
  }catch{draftError.value='Unable to reset. Check browser storage.'}
}
function clearDraft(){
  try{
    localStorage.removeItem(draftKey)
    draftError.value=''
  }catch{draftError.value='Could not remove the local draft.'}
}
function restoreDraft(){
  try{
    const raw=localStorage.getItem(draftKey)
    if(!raw)return
    const draft:Draft=JSON.parse(raw)
    const {piece,pos}=draft
    const width=gridWidth(piece.kind,piece.meter)
    if(!piece.bars.length || piece.backing?.length!==piece.bars.length ||
       ![piece.bars,piece.backing].every(track=>track.every(bar=>bar.length===6 && bar.every(row=>row.length===width))) ||
       !guitars.includes(draft.part) || !piece.bars[pos.b]?.[pos.s] || pos.c<0 || pos.c>=width)
      throw new Error('Invalid draft')
    loadPiece(piece)
    part.value=draft.part
    both.value=draft.both
    sel.value=pos
    advance.value=draft.advance
    dirty.value=true
  }catch{draftError.value='Could not restore the draft. Reset to discard it.'}
}
restoreDraft()
// Vue batches edits so a recorded step and its cursor movement are saved together.
watch(()=>dirty.value ? {
  piece:currentPiece(),part:part.value,both:both.value,pos:sel.value,advance:advance.value
} : null,draft=>{
  if(!draft)return clearDraft()
  try{
    localStorage.setItem(draftKey,JSON.stringify(draft))
    draftError.value=''
  }catch{draftError.value='Draft not saved. Check browser storage.'}
},{deep:true})
onUnmounted(stop)
</script>
<style scoped>
.studio{background:#fffcf3;color:#29253c;border:1px solid #d5d1cb;border-radius:20px;max-width:1080px;margin:auto;container-type:inline-size}
header,.mode,.strip{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:14px 20px}
header{background:#29253c;color:#fffaf0;border-radius:19px 19px 0 0;}
small{font-size:11px;letter-spacing:1.5px;color:#94edd0;font-weight:bold}
h2{font-size:20px;margin:0}
.grow{flex:1;min-width:160px}
button,select{font:600 14px system-ui;border:1px solid #aaa4bb;border-radius:12px;padding:9px 13px;background:white;color:#29253c;cursor:pointer}
button:disabled{opacity:.5}
header button{background:#413958;color:white;border-color:#746c87}
.views{display:flex;background:#1d192e;border-radius:13px;padding:3px}
.views button{border:0;background:transparent;padding:7px 12px;border-radius:10px;font-size:13px}
.views button:hover:not(:disabled):not([aria-pressed=true]){background:#413958}
@container(max-width:800px){
  .views{order:1;width:100%}
  .views button{flex:1}
  header .grow{min-width:100px}
}
header button[aria-pressed=true]{background:#7ee2bf;color:#282039}
.play{background:#ffcf61;color:#282039;box-shadow:0 3px #bc772e;border:0;min-width:88px}
input{display:block;accent-color:#ffcf61;width:115px}
.strip,footer p{color:#635973;font-size:13px}
.score{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:0 16px 16px}
article{border:1px solid #e0dbd0;border-radius:14px;padding:8px 8px 13px;background:#fffef9}
article.current{border-color:#744be3;background:#faf7ff}
.string,.ruler{display:grid;grid-template-columns:28px repeat(var(--steps),1fr);text-align:center;align-items:center;font:600 13px monospace}
.ruler{color:#756d87;height:30px}
.chord{font-weight:700;color:#6542ba;padding:4px 8px}
.ruler strong{color:#744be3;font-size:15px}
.string button{position:relative;border:none;border-radius:0;padding:0;background:transparent;height:clamp(28px,4vh,38px)}
.string button:before{content:'';height:var(--weight);background:#b7b1a8;position:absolute;left:0;right:0;top:50%}
.string button.pulse{border-left:1px solid #c6b9df}
.ruler span{line-height:18px}
.ruler span.shade{background:#eee9fa}
.ruler span.pulse{border-left:1px solid #b5a5d8;color:#5635a2;font-weight:900}
.grouping{font-weight:650;color:#5635a2;background:#eee9fa;border-radius:9px;padding:4px 8px;white-space:nowrap}
.string span,.string i{position:relative;display:inline-grid;place-items:center;background:#ffcf61;width:24px;height:24px;border-radius:45% 55% 48% 53%;font:800 14px system-ui;box-shadow:0 2px #453a54}
.string:nth-child(n+6) span{background:#7ee2bf}
.string i{opacity:0;background:#eee7ff}
.string button:hover i,.string button.selected i{opacity:1}
.string .selected :is(span,i){outline:2px solid #744be3;outline-offset:1px}
.string .hit{background:#e7deff}
.string .hit span{transform:translateY(-3px) rotate(-9deg);background:#ff967e}
:global(body){margin:0;background:#eae7f3;font:14px system-ui;color:#29253c}
:global(*){box-sizing:border-box}
.studio{margin:clamp(8px,3vh,40px) auto;max-width:1200px;width:96%;box-shadow:0 12px 40px #392e6014}
.title{background:transparent;color:#fff;border:none;width:100%;font:bold 21px system-ui;padding:0}
header .grow{min-width:210px}
.strip label{display:flex;gap:8px;align-items:center;font-weight:bold}
.strip select{padding:5px 8px}
.strip input{accent-color:#744be3}
.strip{padding:12px 18px}
.strip button[aria-pressed=true],.mode button[aria-pressed=true]{background:#6741cd;color:white}
.mode button.rec[aria-pressed=true]{background:#bf354b}
.mode span{font-size:13px;color:#635973}
.mode{padding:0 0 8px}
.score{padding-bottom:0}
.string button.cursor{background:#ffe0de}
.string button.drop{background:#bcf4dd;outline:2px dashed #167952}
.string button.drop i{opacity:1}
.nav{font-size:13px}
.nav button{padding:6px 11px}
.deck{background:#f0ebff;border-radius:0 0 19px 19px;padding:14px 18px 8px}
dialog{border:0;background:#fffcf3;border-radius:18px;color:#29253c;width:min(92%,420px);padding:24px}
dialog::backdrop{background:#29253c77}
dialog>button{display:block;width:100%;margin:6px 0;text-align:left}
dialog h2{margin:0}
@container(max-width:650px){
  .score{grid-template-columns:1fr;gap:4px;padding:0 6px}
  .string button{height:26px}
  .string span,.string i{width:21px;height:21px}
  .strip,.deck,header{padding:8px;gap:6px}
  .strip .grow{min-width:0}
  .mode{gap:6px}
  button{padding:7px 9px}
  .strip input{width:80px}
}
.string button span.rest{background:#e7defb;border-radius:6px;font:bold 13px system-ui}
@media(max-height:800px), (max-width:700px){
  .studio{margin:2px auto}
  header,.strip,.deck{padding:4px 8px}
  header svg{height:34px}
  .string button{height:23px}
  .ruler{height:21px}
  article{padding:2px 5px 4px}
  .mode{padding-bottom:0}
  .mode span,.nav .grow{display:none}
  .strip button,.mode button,header button{padding:5px 7px}
  .strip .grow:empty{display:none}
  .string span,.string i{width:20px;height:20px}
}
.hint{font-size:12px;margin:0 0 4px}
.trackhead label{font-size:12px;font-weight:600}
@media(max-height:650px){.harmony{height:25px}.strip input{width:60px}.strip label{gap:3px}}
.trackhead,.line{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.trackhead{margin:4px 18px;color:#684521}
.backing .trackhead{color:#226857}
.trackhead button,.trackhead select,.line button,.line select{font-size:12px;padding:4px 9px}
.trackhead button[aria-pressed=true]{background:#453a54;color:white}
.line input{width:154px;max-width:45%;border:1px solid #b9accf;border-radius:8px;font:bold 15px monospace;padding:4px 8px;letter-spacing:.15em}
.track .string span:not(.rest){background:#ffcf61}
.backing .string span:not(.rest){background:#7ee2bf}
.track .string .hit span:not(.rest){background:#ff967e}
.track .string button{height:24px}
.track .string span,.track .string i{width:20px;height:20px;font-size:13px}
.track article{padding:4px 8px 6px}
.track article.chosen{border-color:#9173d3}
.track .ruler{height:20px}
.track p{color:#a52a43;margin:2px}
.line{font-size:12px}
@container(max-width:500px){
  header svg{display:none}
  header .grow{min-width:78px}
  .title{font-size:16px}
  .strip,.mode,header{gap:5px}
  .strip .grow{min-width:0}
  .strip .play{min-width:0}
  .mode button,.strip button,header button{font-size:12px;padding:6px}
  .mode b{font-size:12px}
  .line{gap:4px}
  .line input{width:120px;letter-spacing:.08em}
  .strip input{width:55px}
}
.preset{background:#413958;color:white;border-color:#746c87;width:104px}

.fine .line{min-height:34px}
@media(max-width:1049px){.score.fine{grid-template-columns:1fr}}
@container(max-width:500px){
  .preset{width:78px;font-size:12px;padding:6px 3px}
  .fine .string,.fine .ruler{grid-template-columns:21px repeat(var(--steps),minmax(0,1fr))}
  .track .fine .string span,.track .fine .string i{width:16px;height:18px;font-size:11px}
}
.length{display:flex;align-items:center;gap:5px;font-variant-numeric:tabular-nums}
.length button{padding:4px 8px}
.track .string button .pill{border-radius:12px;vertical-align:middle;transform:none;user-select:none}
.track .string button:is(.joinedLeft,.joinedRight,.carry,.onward) .pill{width:calc(100% + 2px);margin-left:-1px}
.track .string button.joinedLeft .pill{border-top-left-radius:0;border-bottom-left-radius:0}
.track .string button.joinedRight .pill{border-top-right-radius:0;border-bottom-right-radius:0}
.track .string button.selected .pill{outline:none;box-shadow:0 2px #744be3,0 -2px #744be3}
.track .string button.lit .pill:not(.rest){background:#ff967e}
.carry .pill:before,.onward .pill:after{content:'›';position:absolute;font-size:12px;opacity:.65}
.carry .pill:before{left:1px;font-size:10px}
.track .string button.carry .pill{padding-left:5px}
.onward .pill:after{right:1px}
.grip{position:absolute;right:-4px;top:0;width:9px;height:100%;cursor:ew-resize;touch-action:none;z-index:2}
.grip:hover:after,.selected .grip:after{content:'';position:absolute;left:4px;top:20%;height:60%;width:3px;border-radius:3px;background:#6741cd}
.staff{position:relative}
.sweeps{position:absolute;inset:0 0 0 28px;display:grid;grid-template-columns:repeat(var(--steps),1fr);pointer-events:none}
.sweeps>div{position:relative}
.sweeps svg{position:absolute;left:50%;width:24px;transform:translateX(-50%);color:#226857;overflow:visible}
.sweeps svg.reverse{transform:translateX(-50%) scaleY(-1);color:#7040ba}
.sweeps path{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round}
.sweeps .tip{fill:currentColor;stroke-width:1;transform:translateY(-5px)}
.sweeps .playing svg{color:#cf4b24}
.track .swept .string button .pill{transform:translateX(calc(var(--shift,0)*12px));box-shadow:0 1px #2a544b}
.swept .string button:before{opacity:.55}
.track .swept .string button .pill{width:18px;height:18px}
.swept{margin:6px 0}
@container(max-width:480px){
  .sweeps svg{width:14px}
  .track .swept .string button .pill{width:15px;height:16px;font-size:11px;transform:translateX(calc(var(--shift,0)*7px))}
}
@container(max-width:500px){
  .fine .sweeps{left:21px}
}
.length select{font-size:12px;padding:5px 7px}
.pill .tech{position:absolute;left:80%;top:-6px;z-index:3;pointer-events:none;background:#543493;color:#fff;
  font:700 10px/13px system-ui;letter-spacing:0;min-width:13px;border-radius:6px;padding:0 2px}
.string .pill:has(.tech){z-index:1}
.chordLane{display:grid;grid-template-columns:repeat(var(--steps),minmax(0,1fr));margin:5px 0 1px 28px}
.chordLane button{min-width:0;margin:0 2px;padding:1px 0;height:22px;border:1px solid #94d2be;
  color:#155446;background:#dbf6ec;font:bold 13px system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.chordLane button.unknown{background:transparent;border:1px dashed #becac5;color:#61726f;font-size:11px}
.chordLane button.playing:not(.unknown){background:#226857;color:white}
.chordLane button:hover{border-color:#226857}
.chordLane button:disabled{opacity:1;cursor:default}
.labelDialog label{display:grid;gap:4px;font-weight:600}
.labelDialog input{width:100%;padding:10px;border:1px solid #aaa4bb;border-radius:10px;font:inherit}
.bounds{display:flex;gap:10px;justify-content:flex-end;margin-top:16px}
.bounds label{flex:1}
.bounds button:first-child{margin-right:auto}
@container(max-width:500px){.fine .chordLane{margin-left:21px}}
</style>
