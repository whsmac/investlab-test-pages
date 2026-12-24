import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectAudioHeader,inspectPrivateAudio,privateAudioReference,readPrivateAudioReference,appendPrivateAudioReference,AUDIO_FILE_LIMIT} from '../src/analysis/knowledge-audio-reference.mjs';
// Header/zero-byte fixture only: no voice content, no recorded user data.
function wav(){const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);return b;}
function m4a(){const b=Buffer.alloc(24);b.writeUInt32BE(24);b.write('ftypM4A ',4);b.write('isomM4A ',16);return b;}
function mp3(){const b=Buffer.alloc(24);b.set([0xff,0xfb,0x90,0x64]);return b;}
test('private audio fingerprint uses exact selected file bytes and supported header',async()=>{
 for(const [format,b,mime] of [['wav',wav(),'audio/wav'],['m4a',m4a(),'audio/mp4'],['mp3',mp3(),'audio/mpeg']]){
  const f=new File([b],'private.'+format,{type:mime});assert.equal(inspectAudioHeader(b,format),true);
  assert.deepEqual(await inspectPrivateAudio(f),{format,size:b.length,sha256:createHash('sha256').update(b).digest('hex')});
 }
});
test('reject mismatched headers, media type, oversized files without reading',async()=>{
 assert.equal(inspectAudioHeader(wav(),'m4a'),false);assert.equal(inspectAudioHeader(Buffer.alloc(24),'mp3'),false);
 const invalid=wav();invalid.writeUInt32LE(999,40);assert.equal(inspectAudioHeader(invalid,'wav'),false);
 await assert.rejects(inspectPrivateAudio(new File([wav()],'test.mp3',{type:'audio/mpeg'})));
 await assert.rejects(inspectPrivateAudio(new File([wav()],'test.wav',{type:'video/mp4'})));
 let read=false;await assert.rejects(inspectPrivateAudio({name:'x.wav',type:'audio/wav',size:AUDIO_FILE_LIMIT+1,arrayBuffer:()=>{read=true;}}));assert.equal(read,false);
});
test('one exact reference only, no name or recording bytes in body',async()=>{
 const m=await inspectPrivateAudio(new File([wav()],'personal-name.wav',{type:'audio/wav'}));
 const body=appendPrivateAudioReference('연구 메모',m);assert.equal(body,'연구 메모\n'+privateAudioReference(m));assert.deepEqual(readPrivateAudioReference(body),m);
 assert.equal(appendPrivateAudioReference(body,m),body);assert.equal(appendPrivateAudioReference(body,{...m,size:m.size+1}),null);
 assert.equal(readPrivateAudioReference(body+'\n'+privateAudioReference(m)),undefined);assert.equal(readPrivateAudioReference('음성 원본 지문: fake'),undefined);
 assert.equal(readPrivateAudioReference('지문 없음'),null);assert.equal(appendPrivateAudioReference('',m),'음성 연구자료\n'+privateAudioReference(m));assert.equal(appendPrivateAudioReference('x'.repeat(5000),m),null);
 assert.doesNotMatch(body,/personal-name|RIFF/);
});
