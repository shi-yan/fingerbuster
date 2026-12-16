<template>
  <div class="neck-scroll">
    <div class="neck" :class="{ recording }">
      <div class="numbers"><span v-for="n in 23" :key="n"><b v-if="capo && n-1===capo" class="zero">{{capo}}↓</b><template v-else>{{n-1}}</template></span></div>
      <div v-for="s in 6" :key="s" class="wire" :style="{'--gauge': (1+(s-1)*.32)+'px'}">
        <button v-for="n in 23" :key="n" type="button"
          :title="label(s,n-1)" :aria-label="label(s,n-1)"
          :disabled="n-1<capo"
          :class="{capo:capo>0 && n-1===capo,marked: notes[s-1]===n-1-capo && n-1>=capo && notes[s-1]!==-1, dot:inlay(s,n-1)}"
          @pointerdown="begin($event,s-1,n-1-capo)" @pointermove="move" @pointerup="finish"
          @pointercancel="cancel" @lostpointercapture="cancel"
          @click="click($event,s-1,n-1-capo)">
          <span>{{n===1 ? 'eBGDAE'[s-1] : getNoteName(getMidiNote(s,n-1)).slice(0,-1)}}</span>
        </button>
      </div>
    </div>
    <div v-if="ghost" class="ghost" :style="{left:ghost.x+'px',top:ghost.y+'px'}">{{ghost.f}}</div>
  </div>
</template>
<script setup lang="ts">
import {ref} from 'vue'
import {getNoteName,getMidiNote} from '../utils/noteNames'
const props=defineProps<{capo:number; recording:boolean; notes:(number|null)[]}>()
const emit=defineEmits<{
  pick:[string:number,fret:number]
  hover:[slot:number|null,string:number]
  place:[slot:number,string:number,fret:number]
}>()
const inlay=(s:number,f:number)=>f===12 ? s===2 || s===4 : s===3 && [3,5,7,9,15,17,19,21].includes(f)
const label=(s:number,f:number)=>'String '+s+', fret '+f+(props.capo && f>=props.capo?' · Tab '+(f-props.capo):'')+' · '+getNoteName(getMidiNote(s,f))
let drag: {id:number;x:number;y:number;s:number;f:number}|null=null
const ghost=ref<{x:number;y:number;f:number}|null>(null)
let suppressClick=false
function begin(e:PointerEvent,s:number,f:number){
  if(!e.isPrimary || e.button!==0)return
  suppressClick=false
  if(props.recording)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,s,f}
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function target(e:PointerEvent){
  const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-tab-slot]')
  return cell ? Number(cell.dataset.tabSlot) : null
}
function move(e:PointerEvent){
  if(!drag || drag.id!==e.pointerId)return
  if(!ghost.value && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
  suppressClick=true
  ghost.value={x:e.clientX,y:e.clientY,f:drag.f}
  emit('hover',target(e),drag.s)
}
function finish(e:PointerEvent){
  if(!drag || drag.id!==e.pointerId)return
  const slot=target(e)
  if(ghost.value && slot!==null)emit('place',slot,drag.s,drag.f)
  cancel()
}
function cancel(){
  if(!drag)return
  emit('hover',null,drag.s)
  ghost.value=null
  drag=null
}
function click(e:MouseEvent,s:number,f:number){
  if(!suppressClick || e.detail===0)emit('pick',s,f)
  suppressClick=false
}
</script>
<style scoped>
.neck-scroll{overflow-x:auto;padding-bottom:8px}
.neck{min-width:736px;user-select:none}
.wire,.numbers{display:grid;grid-template-columns:repeat(23,1fr)}
.numbers{font:bold 12px monospace;color:#655b7a;text-align:center;padding:6px 0}
.wire{background:linear-gradient(#423450,#332942)}
.wire button{background:transparent;color:#fff;position:relative;padding:0;border:0;border-right:2px solid #ad9e98;cursor:grab;height:clamp(27px,4vh,39px);touch-action:pan-x}
.wire button:first-child{border-right:4px solid #f9daac;background:#211c32}
.wire button:before{content:'';position:absolute;top:50%;left:0;width:100%;height:var(--gauge);background:#d7bd96}
.wire button.dot:after{content:'';position:absolute;bottom:-4px;left:calc(50% - 4px);width:8px;height:8px;border-radius:50%;background:#ffefcd;z-index:1}
.wire span{display:inline-grid;position:relative;place-items:center;width:24px;height:24px;font-size:12px;border-radius:50%;opacity:0}
.wire button:first-child span{opacity:1;background:#211c32}
.wire button.marked span,.wire button:is(:hover,:focus-visible) span{opacity:1;background:#7ee2bf;color:#241e38}
.wire button:is(:hover,:focus-visible) span{background:#ffcf61}
.recording button{cursor:crosshair}
.recording button:active span{background:#ff8d81}
.ghost{position:fixed;pointer-events:none;z-index:20;transform:translate(-50%,-115%);background:#ffcf61;color:#282039;font:bold 18px system-ui;padding:6px 12px;border-radius:50%;box-shadow:0 3px #29253c}
@media(max-height:650px){
  .wire button{height:23px}
  .numbers{padding:3px 0}
}
.wire button:disabled{opacity:.28;cursor:not-allowed}
.wire button.capo{background:#8161d4;border-right:4px solid #b59dfc}
.wire button.capo span{opacity:1}
.numbers .zero{color:#5831b1}
</style>
