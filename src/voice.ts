import {useEffect,useRef,useState} from 'react';
import {Alert,AppState} from 'react-native';
import {requireNativeModule, type NativeModule} from 'expo-modules-core';
import {AudioModule} from 'expo-audio';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import {ExpoSpeechRecognitionModule as native} from 'expo-speech-recognition';
import {key} from './api';
import {config} from './config';
import {current} from './storage';
interface Capture extends NativeModule<{frame:(e:{pcm:string})=>void;failure:()=>void}> {
  start:(ms:number)=>Promise<void>;stop:()=>Promise<void>;
}
export function speak(text:string,done?:()=>void){
  void Speech.stop().then(()=>Speech.speak(text,{language:current().language==='ml'?'ml-IN':'en-IN',rate:config.rate,
    onDone:done,onStopped:done,onError:done}));
}
export function useVoice(onFinal:(s:string)=>void) {
  const [phase,setPhase]=useState<'idle'|'opening'|'listening'|'processing'>('idle');
  const [heard,setHeard]=useState('');
  const session=useRef(0), cleanup=useRef<()=>void>(()=>{}), finish=useRef<()=>void>(()=>{}), consent=useRef(false);
  const callback=useRef(onFinal);callback.current=onFinal;
  function cancel(){session.current++;cleanup.current();cleanup.current=()=>{};setPhase('idle');}
  useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s!=='active')cancel()});return ()=>{sub.remove();session.current++;cleanup.current();}},[]);
  async function start(){
    cancel();const turn=session.current;
    const ml=current().language==='ml',language=ml?'ml-IN':'en-IN';
    const alive=()=>turn===session.current;
    function fail(){if(alive()){cancel();setHeard(ml?'ശബ്ദം ലഭിച്ചില്ല. ബട്ടൺ ഉപയോഗിക്കാം.':'Voice unavailable. Use the buttons.');}}
    function result(text:string,final:boolean){
      if(!alive())return;setHeard(text);
      if(final){cancel();if(text.trim())callback.current(text);else fail();}
    }
    setHeard('');setPhase('opening');
    try {
      await Speech.stop();void Haptics.selectionAsync();
      if(config.native){
        const permission=await native.requestPermissionsAsync();
        if(!alive())return;if(!permission.granted)throw Error('permission');
        const subscriptions=[native.addListener('result',e=>result(e.results[0]?.transcript||'',e.isFinal)),
          native.addListener('error',fail),native.addListener('end',()=>{if(alive())cancel()}),
          native.addListener('start',()=>{if(alive())setPhase('listening')})];
        cleanup.current=()=>{subscriptions.forEach(s=>s.remove());native.abort();};
        finish.current=()=>native.stop();
        native.start({lang:language,interimResults:true,requiresOnDeviceRecognition:true,continuous:false});
      } else {
        if(!config.endpoint)throw Error('config');
        const token=await key(),permission=await AudioModule.requestRecordingPermissionsAsync();
        if(!alive())return;if(!permission.granted || !token)throw Error('setup');
        const pcm=requireNativeModule<Capture>('HoldPcm');
        const ws=new WebSocket(config.endpoint.replace(/^http/,'ws')+'/speech');
        const frame=pcm.addListener('frame',e=>{if(alive() && ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(e))});
        const error=pcm.addListener('failure',fail);
        cleanup.current=()=>{frame.remove();error.remove();ws.onclose=null;ws.onerror=null;ws.close();void pcm.stop().catch(()=>{});};
        finish.current=()=>{void pcm.stop();ws.send(JSON.stringify({done:true}));};
        ws.onopen=async()=>{if(!alive())return;try{ws.send(JSON.stringify({key:token,language:ml?'ml':'en'}));await pcm.start(config.frameMs);if(alive())setPhase('listening');}catch{fail()}};
        ws.onmessage=e=>{try{const r=JSON.parse(e.data);result(r.text,r.final);}catch{fail()}};
        ws.onerror=fail;ws.onclose=fail;
      }
    } catch {fail();}
  }
  function toggle(){
    if(phase==='listening'){setPhase('processing');finish.current();return;}
    if(phase!=='idle'){cancel();return;}
    if(!config.native && !consent.current){
      const ml=current().language==='ml';
      Alert.alert(ml?'ശബ്ദം കമ്പ്യൂട്ടറിലേക്ക് അയയ്ക്കട്ടെ?':'Send command audio to your configured PC?',config.endpoint,
        [{text:ml?'വേണ്ട':'Cancel'},{text:ml?'അനുവദിക്കുക':'Allow',onPress:()=>{consent.current=true;void start()}}]);return;
    }
    void start();
  }
  return {phase,heard,toggle,cancel};
}
