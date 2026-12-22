// 사진 다듬기를 화면과 따로 돌린다(계산하는 동안 화면이 멈추지 않게)
import { layers } from './photo.js';
onmessage = e => { const r = layers(...e.data); postMessage(r) };
