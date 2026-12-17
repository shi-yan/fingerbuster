import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

// Compile the framework-free engine in memory; no browser or audio download
// is needed to verify what gets scheduled on the Web Audio clock.
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(
  ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
).toString('base64')
const notes = moduleUrl(await readFile(new URL('../src/utils/noteNames.ts', import.meta.url), 'utf8'))
const warm = moduleUrl(await readFile(new URL('../src/audio/warmGuitar.ts', import.meta.url), 'utf8'))
const effects = moduleUrl((await readFile(new URL('../src/audio/guitarEffects.ts', import.meta.url), 'utf8')).replace("'./warmGuitar'", JSON.stringify(warm)))
const source = (await readFile(new URL('../src/audio/guitarEngine.ts', import.meta.url), 'utf8'))
  .replace("'../utils/noteNames'", JSON.stringify(notes))
  .replace("'./warmGuitar'", JSON.stringify(warm))
  .replace("'./guitarEffects'", JSON.stringify(effects))
const { GuitarEngine } = await import(moduleUrl(source))

function strumRecorder(humanize = 0) {
  const engine = new GuitarEngine()
  engine.ctx = { currentTime: 10 }
  engine.humanize = humanize
  const events = []
  engine.pluck = (string, fret, options) => events.push({ string, fret, ...options })
  return { engine, events }
}
const chord = [1, 4, 6, 2, 5, 3].map(string => ({ string, fret: 0 }))

test('down and up sweeps preserve physical order and explicit audio time', () => {
  for (const direction of ['down', 'up']) {
    const { engine, events } = strumRecorder()
    engine.strum(chord, { direction, when: 12, spread: 0.025 })
    assert.deepEqual(events.map(e => e.string), direction === 'down' ? [6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6])
    assert.equal(events[0].when, 12)
    events.forEach((event, i) => assert.ok(Math.abs(event.when - (12 + i * 0.025)) < 1e-9))
    assert.ok(events[0].velocity > events.at(-1).velocity)
  }
})

test('humanization cannot reverse strings, even with alternating extremes', () => {
  const random = Math.random
  let count = 0
  Math.random = () => count++ % 2 ? 0 : 1
  try {
    const { engine, events } = strumRecorder(1)
    engine.strum(chord)
    for (let i = 1; i < events.length; i++) {
      const gap = events[i].when - events[i - 1].when
      assert.ok(gap >= 0.018 && gap <= 0.029)
    }
  } finally {
    Math.random = random
  }
})

test('crossing a muted string takes time without playing it', () => {
  const { engine, events } = strumRecorder()
  engine.strum([{ string: 6, fret: 3 }, { string: 4, fret: 0 }], { when: 12, spread: 0.025 })
  assert.equal(events.length, 2)
  assert.ok(Math.abs(events[1].when - events[0].when - 0.05) < 1e-9)
})

function mockPlayer() {
  const starts = []
  const sources = []
  const param = () => ({ value: 0, ramps: [], setValueAtTime() {}, linearRampToValueAtTime(...args) {this.ramps.push(args)}, setTargetAtTime() {}, cancelScheduledValues() {} })
  const node = () => ({ connect(target) { return target }, disconnect() {} })
  const engine = new GuitarEngine()
  engine.humanize = 0
  engine.input = node()
  engine.samples = [{ midi: 40, velLo: 0.4, velHi: 0.75, buffer: { duration: 8 }, onset: 0.003, lead: 0, norm: 1 }]
  engine.ctx = {
    currentTime: 10,
    createBufferSource() {
      const source = { ...node(), playbackRate: param(), detune: param(), stops: [],
        start(...args) { starts.push(args) }, stop(when) { this.stops.push(when) } }
      sources.push(source)
      return source
    },
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), Q: param(), frequency: param() }),
    createDelay: () => ({ ...node(), delayTime: param() })
  }
  return {engine,starts,sources}
}

test('two guitars can play the same string and mute independently', () => {
  const {engine,starts,sources}=mockPlayer()
  engine.pluck(6, 3, {when:11,guitar:0})
  engine.pluck(6, 0, {when:11,guitar:1})
  assert.deepEqual(starts, [[11,0.003],[11,0.003]])
  assert.deepEqual(sources[0].stops, [])
  engine.mute(6,11.5,1)
  assert.equal(sources[1].stops.length,1)
  assert.deepEqual(sources[0].stops, [])
  engine.pluck(6, 2, {when:12,guitar:0})
  assert.equal(sources[0].stops.length,1)
})

test('replucks damp the previous voice and Stop cancels queued notes', () => {
  const {engine,starts,sources}=mockPlayer()
  engine.pluck(6, 0, { when: 11 })
  engine.pluck(6, 3, { when: 12 })
  assert.deepEqual(starts, [[11, 0.003], [12, 0.003]])
  assert.ok(sources[0].stops[0] > 12 && sources[0].stops[0] < 12.1)
  engine.stopAll()
  assert.equal(sources[0].stops.at(-1), 10)
  assert.equal(sources[1].stops.at(-1), 10)
})

test('velocity layers use the exact Warm boundaries and higher pitches win ties', () => {
  const engine = new GuitarEngine()
  engine.samples = [40, 42].flatMap(midi => [[0, 0.4], [0.4, 0.75], [0.75, 1]].map(([velLo, velHi]) => ({ midi, velLo, velHi })))
  assert.equal(engine.findSample(40, 0.399).velHi, 0.4)
  assert.equal(engine.findSample(40, 0.4).velHi, 0.75)
  assert.equal(engine.findSample(40, 0.75).velHi, 1)
  assert.equal(engine.findSample(41, 0.57).midi, 42)
})

test('bundled Warm bank contains every pinned note in both codecs', async () => {
  const { createHash } = await import('node:crypto')
  const root = new URL('../public/samples/acoustic-seagull/', import.meta.url)
  const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'))
  const sums = new Map((await readFile(new URL('SHA256SUMS', root), 'utf8')).trim().split('\n').map(line => {
    const [hash, name] = line.split('  ')
    return [name, hash]
  }))
  assert.equal(manifest.zones.length, 45)
  for (const zone of manifest.zones) for (const layer of zone.layers) for (const file of layer.files) {
    for (const extension of ['.ogg', '.m4a']) {
      const name = file + extension
      const data = await readFile(new URL(name, root))
      assert.equal(createHash('sha256').update(data).digest('hex'), sums.get(name), name)
    }
  }
})

test('loader retries AAC when Opus decoding fails and keeps layer gains finite', async () => {
  const { loadWarmGuitar } = await import(warm)
  const originalFetch = globalThis.fetch
  const calls = []
  const data = Float32Array.from({ length: 48000 }, (_, i) => i < 100 ? 0 : Math.sin(i * 0.1) * 0.1)
  globalThis.fetch = async url => {
    calls.push(url)
    return { ok: true, json: async () => ({ sampleRate: 48000,
      codecs: { opus: { ext: '.ogg', primingSamples: 0 }, aac: { ext: '.m4a', primingSamples: 1024 } },
      zones: [{ midi: 40, layers: [{ velLo: 0, velHi: 1, files: ['test'], voiceDb: [0] }] }] }),
    arrayBuffer: async () => new Uint8Array([url.endsWith('.ogg') ? 0 : 1]).buffer }
  }
  try {
    const ctx = { decodeAudioData: async bytes => {
      if (new Uint8Array(bytes)[0] === 0) throw new Error('Unsupported codec')
      return { sampleRate: 48000, getChannelData: () => data }
    } }
    const bank = await loadWarmGuitar(ctx, '/samples/')
    assert.deepEqual(calls, ['/samples/manifest.json', '/samples/test.ogg', '/samples/test.m4a'])
    assert.ok(bank[0].norm > 0 && Number.isFinite(bank[0].norm))
    assert.ok(bank[0].onset >= 0 && bank[0].lead >= 0)
  } finally { globalThis.fetch = originalFetch }
})

test('accompaniment strums stay on the second guitar', () => {
  const { engine, events } = strumRecorder()
  engine.strum(chord, { guitar: 1, direction: 'up', when: 12 })
  assert.deepEqual(events.map(e => e.guitar), [1, 1, 1, 1, 1, 1])
})

const road = await import(moduleUrl(await readFile(new URL('../src/data/ordinaryRoad.ts', import.meta.url), 'utf8')))
test('Ordinary Road unfolds the D.S., coda and three chorus passes', () => {
  const { bars, patterns } = road.ordinaryRoad()
  assert.equal(bars.length, 92)
  assert.equal(patterns.length, bars.length)
  assert.equal(road.roadLength, bars.length)
  assert.ok(bars.every(bar => bar.length === 6 && bar.every(row => row.length === 16)))
  assert.deepEqual(bars.slice(28,48), [...bars.slice(0,4), ...bars.slice(12,28)])
  assert.equal(patterns.filter(p => p.pinch).length, 8)
  assert.equal(patterns.filter(p => p.strum).length, 24)
  assert.deepEqual(bars.slice(60,68), bars.slice(68,76))
  assert.equal(bars[67][1][10], 3)
  assert.equal(bars[83][1][10], null)
  assert.equal(bars[91][2][0], 0)
  assert.equal(bars[91].flat().filter(f => f !== null).length, 1)
  bars[0][0][0] = 8
  assert.equal(bars[28][0][0], -1)
})

test('B-flat chart transposes both guitars together and the original alternate preserves pitch', () => {
  const custom = road.ordinaryRoad('custom')
  const original = road.ordinaryRoad()
  const alternate = road.ordinaryRoad('position12')
  assert.deepEqual(custom.patterns, original.patterns)
  assert.deepEqual(custom.capos, [0,3])
  assert.deepEqual(original.capos, [2,2])
  const positions = new Set()
  for (const bar of custom.bars) bar.forEach((row, s) => {
    for (const fret of row) if (fret !== null && fret >= 0) positions.add('eBGDAE'[s] + fret)
  })
  assert.deepEqual(positions, new Set(['A13','D10','D12','D13','D15','G12','G14',
    'G15','B13','B15','e11','e13','e15']))
  const pitches = (bars, capo) => bars.map(bar => bar[0].map((_, c) => {
    const string = bar.findIndex(row => row[c] !== null)
    if (string < 0 || bar[string][c] < 0) return null
    return [64,59,55,50,45,40][string] + bar[string][c] + capo
  }))
  assert.deepEqual(pitches(alternate.bars, 0), pitches(original.bars, 2))
  assert.deepEqual(pitches(custom.bars, custom.capos[0]), pitches(original.bars, original.capos[0]+1))
})

const holds = await import(moduleUrl(await readFile(new URL('../src/data/tabHolds.ts', import.meta.url), 'utf8')))
test('the tied Mi in bars 5–6 spans five sixteenths without a second attack', () => {
  const { bars } = road.ordinaryRoad('custom')
  const lengths = holds.melodyLengths(bars,16)
  const spans = holds.indexHolds(bars,16,lengths,true)
  const key = 79*6+3
  assert.equal(lengths[key],5)
  assert.deepEqual(spans[key],{start:79,end:83,fret:12})
  for (let i=0;i<4;i++){
    assert.equal(bars[5][3][i],null)
    assert.equal(spans[key+(i+1)*6],spans[key])
  }
  assert.equal(spans[key+30],undefined)
  assert.equal(holds.limitLength(bars,16,key,10,true),5)
})

test('holds respect new attacks, rests, independent strings and the song boundary', () => {
  const track = [Array.from({length:6},()=>Array(8).fill(null))]
  track[0][1][0]=0
  track[0][2][2]=3
  track[0][1][5]=1
  assert.equal(holds.limitLength(track,8,1,12,true),2)
  assert.equal(holds.limitLength(track,8,1,12,false),5)
  assert.equal(holds.limitLength(track,8,31,12,false),3)
  track[0][0][4]=-1
  assert.equal(holds.limitLength(track,8,1,12,false),4)
  assert.deepEqual(holds.indexHolds(track,8,{3:2},false),{})
})

test('A12 shifts the vertical melody down one fret on the same strings with capo 2 backing', () => {
  const a = road.ordinaryRoad('verticalA')
  const bb = road.ordinaryRoad('custom')
  assert.deepEqual(a.capos, [0, 2])
  assert.deepEqual(a.patterns, bb.patterns)
  assert.deepEqual(a.bars, bb.bars.map(bar => bar.map(row =>
    row.map(fret => fret === null || fret === -1 ? fret : fret - 1))))
})

const later = await import(moduleUrl(await readFile(new URL('../src/data/houLai.ts', import.meta.url), 'utf8')))
test('后来 keeps both endings, D.S. and coda in order within frets 8–12', () => {
  const { bars, patterns } = later.houLai()
  assert.equal(bars.length, 88)
  assert.equal(patterns.length, later.houLaiLength)
  assert.deepEqual(bars.slice(12,26), bars.slice(28,42))
  assert.notDeepEqual(bars[27],bars[43])
  assert.deepEqual(bars.slice(48,55),bars.slice(75,82))
  assert.equal(bars[3][1][12],8)
  assert.equal(bars[3][2][14],10)
  assert.equal(bars[3][2][15],8)
  assert.deepEqual(new Set(bars.flat(2).filter(n=>n>=0 && n!==null)),new Set([8,9,10,11,12]))
  for(const entry of patterns){
    if(entry.tab)assert.equal(entry.tab.split(' ').length,16)
    else assert.match(entry.pattern,/^[1-6]{8}$/)
  }
  for(const [b,g,cells] of [[3,1,[5,6,7]],[26,0,[12,13,15]],[60,1,[0,1,3]]]){
    const [a,m,z]=cells.map(c=>c+later.houLaiDelay(b,c,g))
    assert.ok(Math.abs((m-a)-(z-m))<1e-8)
  }
})

const techniques=await import(moduleUrl(await readFile(new URL('../src/data/tabTechniques.ts',import.meta.url),'utf8')))
test('linked gestures use one sampled attack and pitch changes relative to the first fret',()=>{
  const {engine,starts,sources}=mockPlayer()
  const pitch=[
    ...techniques.gesture('hammer',0,.15,0,100),
    ...techniques.gesture('pull',.15,.15,100,0),
    ...techniques.gesture('slide',.3,.4,0,-200),
  ]
  engine.pluck(1,5,{when:11,pitch,guitar:1})
  assert.equal(starts.length,1)
  assert.deepEqual(sources[0].detune.ramps.map(([v])=>v),[0,100,100,0,0,-200])
  assert.equal(sources[0].detune.ramps.at(-1)[1],11.7)
  assert.ok(pitch.at(-1).time-pitch.at(-2).time>.2)
})
test('bend and vibrato amounts and connection constraints',()=>{
  const {gesture,allowed,nextNote}=techniques
  assert.equal(gesture('half',0,.5,0,0).at(-1).cents,100)
  assert.equal(gesture('bend',0,.5,0,0).at(-1).cents,200)
  const wave=gesture('vibrato',0,1,0,0)
  assert.equal(wave.at(-1).cents,0)
  assert.ok(wave.some(p=>p.cents>0)&&wave.some(p=>p.cents<0))
  assert.equal(allowed('slide',0,5),false)
  assert.equal(allowed('pull',5,0),true)
  assert.equal(allowed('hammer',5,2),false)
  const track=Array.from({length:2},()=>Array.from({length:6},()=>Array(8).fill(null)))
  track[0][2][6]=2
  track[1][2][1]=5
  assert.deepEqual(nextNote(track,8,38,true,()=>false),{key:56,fret:5})
  track[1][0][0]=-1
  assert.equal(nextNote(track,8,38,false,()=>false),undefined)
  assert.equal(Object.keys(techniques.houLaiTechniques()).length,7)
})

const {chordSpans}=await import(moduleUrl(await readFile(new URL('../src/data/chordLabels.ts',import.meta.url),'utf8')))
test('chord capsules follow full bars, half bars and written three-chord fills',()=>{
  assert.deepEqual(chordSpans(0,8,{name:'G'},{}),[{name:'G',start:0,end:8}])
  assert.deepEqual(chordSpans(0,16,{name:'Em',second:'C'},{}),[
    {name:'Em',start:0,end:8},{name:'C',start:8,end:16},
  ])
  assert.deepEqual(chordSpans(60,16,later.houLai().patterns[60],{}),[
    {name:'F',start:0,end:4},{name:'G',start:4,end:12},{name:'Em',start:12,end:16},
  ])
})
test('manual chord names can replace or hide individual steps without changing a pattern',()=>{
  const pattern=Object.freeze({name:'G'})
  assert.deepEqual(chordSpans(1,4,pattern,{4:'',5:'G7',6:'G7'}),[
    {name:'',start:0,end:1},{name:'G7',start:1,end:3},{name:'G',start:3,end:4},
  ])
  assert.deepEqual(chordSpans(0,8,undefined,{}),[{name:'',start:0,end:8}])
})

const fadedSong = await import(moduleUrl(await readFile(new URL('../src/data/faded.ts', import.meta.url),'utf8')))
test('Faded duet and slide study share timing and have playable same-string links',()=>{
  const original=fadedSong.faded()
  const exercise=fadedSong.faded(true)
  assert.equal(original.bars.length,159)
  assert.equal(fadedSong.fadedLength,159)
  assert.deepEqual(original.bars,exercise.bars)
  assert.deepEqual(original.patterns,exercise.patterns)
  assert.ok(!Object.values(original.marks).includes('slide'))
  assert.equal(exercise.marks[(59*8+6)*6],'slide')
  for(const song of [original,exercise]){
    for(const [id,mark] of Object.entries(song.marks)){
      const key=Number(id), slot=Math.floor(key/6)
      const note=song.bars[Math.floor(slot/8)][key%6][slot%8]
      const target=techniques.nextNote(song.bars,8,key,true,()=>false)
      assert.ok(target && techniques.allowed(mark,note,target.fret))
    }
    for(const {tab} of Object.values(song.patterns)){
      assert.ok(tab.split(' ').length<=8)
      assert.match(tab,/^([1-6][0-9]|\.)( ([1-6][0-9]|\.))*$/)
    }
  }
})

test('平凡之路 labels the G half only, preserving the fill, explicit D chords and manual labels',()=>{
  for(const variant of ['sheet','custom','verticalA','position12']){
    const {patterns}=road.ordinaryRoad(variant)
    const spans=(b,labels={})=>chordSpans(b,16,patterns[b],labels)
    assert.deepEqual(spans(1),[{name:'G',start:0,end:8},{name:'',start:8,end:16}])
    assert.deepEqual(patterns[1].fill,{4:4,5:0,6:2,7:0})
    assert.equal(spans(1,{24:'D'})[1].name,'D')
    assert.deepEqual(spans(53).map(s=>s.name),['G','D'])
    for(const [b,p] of patterns.entries())if(p.fill)assert.equal(spans(b).at(-1).name,'')
  }
})
