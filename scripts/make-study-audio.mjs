/** Original, deterministic ambient sketches for the player demonstration.
 * Generates PCM WAV masters; encode to MP3 with ffmpeg. No sampled recordings. */
import {writeFile} from 'node:fs/promises';
const rate=22050,duration=48,count=rate*duration;
for(const [name,notes] of [
  ['blue-hour',[[130.81,164.81,196,246.94],[110,130.81,164.81,220],[87.31,130.81,174.61,220],[98,146.83,196,246.94]]],
  ['afterglow',[[146.83,185,220,277.18],[123.47,146.83,185,246.94],[98,146.83,196,246.94],[110,164.81,220,277.18]]],
]){
  const data=Buffer.alloc(44+count*2);data.write('RIFF');data.writeUInt32LE(36+count*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(count*2,40);
  for(let i=0;i<count;i++){
    const t=i/rate,section=Math.floor(t/12),phase=t%12;
    let value=0;
    for(let k=Math.max(0,section-1);k<=Math.min(3,section);k++){
      const local=t-k*12;
      const env=Math.min(1,local/2.3)*Math.max(0,Math.min(1,(15-local)/3));
      notes[k].forEach((hz,j)=>{value+=env*(Math.sin(t*hz*Math.PI*2+j*.7)+.13*Math.sin(t*hz*2*Math.PI*2))*.035;});
    }
    const pingPhase=t%1.5;
    const hz=notes[section][Math.floor(t/1.5)%4]*2;
    value+=Math.sin(pingPhase*hz*2*Math.PI)*Math.exp(-pingPhase*3.5)*Math.min(1,pingPhase*80)*.045;
    const fade=Math.min(1,t/2,(duration-t)/3);
    data.writeInt16LE(Math.round(Math.max(-.8,Math.min(.8,value*fade))*32767),44+i*2);
  }
  await writeFile(`/tmp/${name}.wav`,data);
}
