const $ = (id) => document.getElementById(id);
const screens = ['intro','story','memories','themeMessage','thanks','ending'].map($);
let music = $('backgroundMusic'), standbyMusic = $('backgroundMusicNext');
const photo = $('photo'), video = $('video'), stage = $('stage');
video.controls = false;
video.removeAttribute('controls');
const thanksPlayers = [$('thanksVideoA'), $('thanksVideoB')];
const thanksParts = ['assets/parte_00.mp4','assets/parte_01.mp4','assets/parte_02.mov','assets/parte_03.mp4','assets/parte_04.mp4','assets/parte_05.mp4','assets/parte_06.mp4'];
let thanksActiveSlot = 0, thanksClipIndex = -1, thanksTransitionToken = 0;
const BUILD_VERSION = '20261225-23';
let photoProgressInterval = null;
let musicTargetVolume = .68, thanksAudioMode = false, musicShouldRun = false;
let musicAudioContext = null, musicSourceNode = null, musicGainNode = null, musicGraphElement = null;
const MUSIC_START_OFFSET = 2;
let config = {music:'assets/AUDIO-2026-12-21-16-23-53.mp3',photoDuration:5600,musicVolume:.68,videoMusicVolume:.16,items:[]};
let items = [], index = 0, playing = false, timer = null, musicStarted = false, transitionId = 0, musicFadeTimer = null;
const imageCache = new Map();
const PRELOAD_AHEAD = 6;
function preloadImage(src){
 if(!src)return Promise.resolve(null);
 if(imageCache.has(src))return imageCache.get(src);
 const promise=new Promise(resolve=>{
  const img=new Image();img.decoding='async';
  img.onload=async()=>{try{if(img.decode)await img.decode();}catch(e){}resolve(img);};
  img.onerror=()=>{imageCache.delete(src);resolve(null);};
  img.src=src;
  if(img.complete&&img.naturalWidth)resolve(img);
 });
 imageCache.set(src,promise);return promise;
}
function preloadUpcoming(fromIndex=index){
 let queued=0;
 for(let offset=1;offset<items.length&&queued<PRELOAD_AHEAD;offset++){
  const item=items[(fromIndex+offset)%items.length];
  if(item.type==='photo'){preloadImage(item.src);queued++;}
 }
}
const TRANSITION_MS = 320;
function showScreen(id){screens.forEach(s=>s.classList.toggle('active',s.id===id));}
function setStatus(message){const el=$('status');if(el)el.textContent=message;}
function updateProgress(){ $('counter').textContent=items.length?`${Math.min(index+1,items.length)} / ${items.length}`:'0 / 0'; $('progress').style.width=items.length?`${((index+1)/items.length)*100}%`:'0%'; }
function stopTimer(){if(timer){clearTimeout(timer);timer=null;}}
function resetPhotoTimer(){if(photoProgressInterval){clearInterval(photoProgressInterval);photoProgressInterval=null;}const bar=$('photoTimer');bar.classList.remove('running','paused');bar.hidden=true;bar.style.removeProperty('--photo-time');$('photoTimerFill').style.transition='none';$('photoTimerFill').style.width='0%';}
function startPhotoTimer(duration){resetPhotoTimer();const bar=$('photoTimer'),fill=$('photoTimerFill');bar.hidden=false;bar.classList.add('running');const started=performance.now();fill.style.transition='none';fill.style.width='0%';photoProgressInterval=setInterval(()=>{const pct=Math.min(100,((performance.now()-started)/duration)*100);fill.style.width=pct+'%';if(pct>=100){clearInterval(photoProgressInterval);photoProgressInterval=null;}},40);}
function setupAudioMix(){
 if(musicAudioContext&&musicGraphElement===music)return musicAudioContext;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return null;
 if(!musicAudioContext)musicAudioContext=new AudioContextClass();
 if(musicGraphElement!==music){
  musicSourceNode=musicAudioContext.createMediaElementSource(music);
  musicGainNode=musicAudioContext.createGain();
  musicGainNode.gain.value=config.musicVolume;
  musicSourceNode.connect(musicGainNode).connect(musicAudioContext.destination);
  musicGraphElement=music;music.volume=1;
 }
 return musicAudioContext;
}
function clearMusicFade(){}
function rampMusic(target,duration=1200){
 musicTargetVolume=target;
 if(!musicGainNode){music.volume=target;return;}
 if(musicAudioContext&&musicAudioContext.state==='suspended')musicAudioContext.resume().catch(()=>{});
 const now=musicAudioContext.currentTime;
 musicGainNode.gain.cancelScheduledValues(now);
 musicGainNode.gain.setValueAtTime(musicGainNode.gain.value,now);
 musicGainNode.gain.linearRampToValueAtTime(target,now+duration/1000);
}
function fadeMusicTo(target,duration=2500){rampMusic(target,duration);}
function prepareMusic(){
 if(!config.music)return;
 if(music.getAttribute('src')!==config.music){music.src=config.music;music.load();}
 music.loop=true;
 const skipOpening=()=>{try{if(music.currentTime<MUSIC_START_OFFSET)music.currentTime=MUSIC_START_OFFSET;}catch(e){}};
 if(music.readyState>=1)skipOpening();else music.addEventListener('loadedmetadata',skipOpening,{once:true});
}
function keepThemeRunning(){
 if(!musicShouldRun)return;
 if(musicAudioContext&&musicAudioContext.state==='suspended')musicAudioContext.resume().catch(()=>{});
 if(music.paused)music.play().catch(()=>{});
}
function startMusic(){
 if(!config.music)return;
 musicShouldRun=true;
 try{setupAudioMix();}catch(e){setStatus('Não foi possível preparar a mistura da música de fundo neste navegador.');}
 if(musicAudioContext&&musicAudioContext.state==='suspended')musicAudioContext.resume().catch(()=>{});
 prepareMusic();
 if(!musicStarted){
  musicStarted=true;
  if(musicGainNode)musicGainNode.gain.setValueAtTime(0,musicAudioContext.currentTime);else music.volume=0;
  const playback=music.play();
  if(playback&&typeof playback.then==='function')playback.then(()=>rampMusic(config.musicVolume,5000)).catch(()=>{musicStarted=false;setStatus('Toque novamente para iniciar a música.');});
  else rampMusic(config.musicVolume,5000);
 }else keepThemeRunning();
}
music.addEventListener('pause',()=>{if(musicShouldRun&&!music.ended)setTimeout(keepThemeRunning,120);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)keepThemeRunning()});
function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
function waitForImage(img){
 return new Promise(resolve=>{if(img.complete&&img.naturalWidth){resolve(true);return;}
 const done=ok=>{img.removeEventListener('load',onLoad);img.removeEventListener('error',onError);resolve(ok);};
 const onLoad=()=>done(true),onError=()=>done(false);img.addEventListener('load',onLoad,{once:true});img.addEventListener('error',onError,{once:true});
 });
}
async function render(){
 const myTransition=++transitionId;stopTimer();resetPhotoTimer();stage.classList.remove('media-in');stage.classList.add('media-out');
 $('placeholder').hidden=true;$('caption').textContent='';
 const currentItem=items[index];$('loading').hidden=!currentItem||currentItem.type!=='video';
 video.onended=null;video.pause();
 await wait(TRANSITION_MS);if(myTransition!==transitionId)return;
 video.removeAttribute('src');video.load();video.hidden=true;
 if(currentItem&&currentItem.type==='video'){photo.removeAttribute('src');photo.hidden=true;}
 if(!items.length){$('loading').hidden=true;$('placeholder').hidden=false;updateProgress();setStatus('Nenhuma mídia foi encontrada no manifesto.');stage.classList.remove('media-out');return;}
 const item=items[index];$('caption').textContent=item.caption||'';updateProgress();
 if(item.type==='photo')preloadUpcoming(index);
 if(item.type==='video'){
   video.muted=true;video.defaultMuted=true;video.volume=0;video.hidden=false;video.src=item.src;video.load();
   video.onended=()=>{if(playing)next();};
   const ready=await new Promise(resolve=>{if(video.readyState>=2){resolve(true);return;}const ok=()=>resolve(true),bad=()=>resolve(false);video.addEventListener('loadeddata',ok,{once:true});video.addEventListener('error',bad,{once:true});setTimeout(()=>resolve(false),12000);});
   if(myTransition!==transitionId)return;
   if(!ready){$('loading').hidden=true;setStatus('Não foi possível carregar este vídeo. Confira o formato ou o arquivo.');stage.classList.remove('media-out');return;}
 }else{
   photo.hidden=false;
   const cached=await preloadImage(item.src);if(myTransition!==transitionId)return;
   photo.src=cached?cached.src:item.src;
   const ready=await waitForImage(photo);if(myTransition!==transitionId)return;
   if(!ready){photo.hidden=true;$('loading').hidden=true;setStatus('Uma foto não carregou. Confira o arquivo: '+item.src);stage.classList.remove('media-out');return;}
 }
 await wait(40);if(myTransition!==transitionId)return;
 stage.classList.remove('media-out');stage.classList.add('media-in');$('loading').hidden=true;
 if(item.type==='video'){
   video.play().catch(()=>setStatus('Este vídeo não pôde iniciar automaticamente neste navegador.'));
 }else if(playing){const duration=Number(item.duration)||config.photoDuration;startPhotoTimer(duration);timer=setTimeout(next,duration);}
}
function openThemeMessage(){playing=false;stopTimer();resetPhotoTimer();video.pause();$('playButton').innerHTML='Reproduzir <span>▶</span>';showScreen('themeMessage');setStatus('Uma mensagem especial antes do agradecimento.');}
function next(){if(!items.length)return;if(index<items.length-1){index++;render();}else{openThemeMessage();}}
async function waitVideoReady(el){
 if(el.readyState>=3)return true;
 return await new Promise(resolve=>{
  const done=ok=>{el.removeEventListener('canplay',onReady);el.removeEventListener('error',onError);clearTimeout(timeout);resolve(ok);};
  const onReady=()=>done(true),onError=()=>done(false);
  const timeout=setTimeout(()=>done(el.readyState>=2),18000);
  el.addEventListener('canplay',onReady,{once:true});el.addEventListener('error',onError,{once:true});
 });
}
async function loadThanksPart(slot,partIndex){
 const el=thanksPlayers[slot],src=thanksParts[partIndex];
 if(!src)return false;
 el.pause();el.onended=null;el.onerror=null;el.hidden=true;
 el.muted=true;el.volume=0;el.preload='auto';
 el.playsInline=true;el.setAttribute('playsinline','');el.setAttribute('webkit-playsinline','');
 el.src=src;el.load();
 return await waitVideoReady(el);
}
function preloadNextThanksPart(){
 const nextIndex=thanksClipIndex+1;
 if(nextIndex>=thanksParts.length)return;
 const standbySlot=1-thanksActiveSlot;
 loadThanksPart(standbySlot,nextIndex).then(ready=>{
  if(ready&&nextIndex===thanksClipIndex+1) setStatus('Próximo trecho do agradecimento preparado.');
 });
}
function keepThemeMusicDuringThanks(){
 thanksAudioMode=true;musicShouldRun=true;
 rampMusic(.012,1200);keepThemeRunning();
}
thanksPlayers.forEach(player=>{
 player.addEventListener('play',()=>{
  thanksAudioMode=true;musicShouldRun=true;
  rampMusic(.012,1200);keepThemeRunning();
 });
 player.addEventListener('playing',keepThemeRunning);
});
async function beginThanksVideo(){
 const token=++thanksTransitionToken;
 stopTimer();resetPhotoTimer();video.pause();
 keepThemeMusicDuringThanks();
 await wait(2500);if(token!==thanksTransitionToken)return;
 showScreen('thanks');thanksClipIndex=0;thanksActiveSlot=0;
 let ready=thanksPlayers[0].readyState>=3;
 if(!ready)ready=await loadThanksPart(thanksActiveSlot,0);if(token!==thanksTransitionToken)return;
 if(!ready){setStatus('Não foi possível carregar a primeira parte do vídeo de agradecimento.');return;}
 playThanksCurrent(token);
}
async function playThanksCurrent(token=thanksTransitionToken){
 keepThemeRunning();
 const current=thanksPlayers[thanksActiveSlot];
 current.hidden=false;current.muted=false;current.volume=1;
 current.onended=()=>advanceThanksPart(token);
 current.play().catch(()=>setStatus('Toque no vídeo para iniciar o agradecimento.'));
 preloadNextThanksPart();
}
async function advanceThanksPart(token){
 if(token!==thanksTransitionToken)return;
 const nextIndex=thanksClipIndex+1;
 if(nextIndex>=thanksParts.length){
  thanksPlayers.forEach(v=>{v.pause();v.hidden=true;v.removeAttribute('src');v.load();});
  thanksAudioMode=false;fadeMusicTo(config.musicVolume,2200);showScreen('ending');return;
 }
 const nextSlot=1-thanksActiveSlot;
 let ready=thanksPlayers[nextSlot].readyState>=3;
 if(!ready)ready=await waitVideoReady(thanksPlayers[nextSlot]);
 if(token!==thanksTransitionToken)return;
 if(!ready)ready=await loadThanksPart(nextSlot,nextIndex);
 if(token!==thanksTransitionToken)return;
 if(!ready){setStatus('Não foi possível carregar a próxima parte do agradecimento.');return;}
 thanksPlayers[thanksActiveSlot].pause();
 thanksPlayers[thanksActiveSlot].hidden=true;
 thanksActiveSlot=nextSlot;thanksClipIndex=nextIndex;
 keepThemeRunning();
 playThanksCurrent(token);
}
function previous(){if(!items.length)return;index=Math.max(0,index-1);render();}
function pause(){playing=false;stopTimer();if(photoProgressInterval){clearInterval(photoProgressInterval);photoProgressInterval=null;}$('photoTimer').classList.add('paused');video.pause();$('playButton').innerHTML='Reproduzir <span>▶</span>';setStatus('Reprodução pausada.');}
function play(){if(!items.length){$('placeholder').hidden=false;setStatus('Ainda não há fotos ou vídeos cadastrados.');return;}playing=true;$('playButton').innerHTML='Pausar <span>Ⅱ</span>';startMusic();render();setStatus('Revivendo nossa jornada…');}
async function loadSequence(){
 try{const response=await fetch('assets/manifest.json?build='+BUILD_VERSION+'&t='+Date.now(),{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();config={...config,...data};prepareMusic();loadThanksPart(0,0);items=Array.isArray(config.items)?config.items.filter(x=>x&&x.src&&['photo','video'].includes(x.type)):[];setStatus(items.length+' lembranças carregadas.');preloadUpcoming(-1);}
 catch(e){items=[];setStatus('Não foi possível atualizar as lembranças. Verifique sua conexão e tente novamente.');}
 index=0;await render();
}
const storySlides = [
 {eyebrow:'UMA CAMINHADA, MUITAS HISTÓRIAS',title:'Toda caminhada<br><em>tem uma história.</em>',text:'E a nossa foi construída por pessoas, encontros e momentos que marcaram nossas vidas.'},
 {eyebrow:'O QUE NOS UNE',title:'Mais que cantar<br><em>e tocar.</em>',text:'Aprendemos a caminhar juntos, a confiar uns nos outros e a entender que cada pessoa tem um lugar especial nessa história.'},
 {eyebrow:'LIDERANÇA QUE CAMINHA JUNTO',title:'Ninguém precisa<br><em>caminhar sozinho.</em>',text:'Liderar é estar junto: apoiar, cuidar, orientar e incentivar. É seguir lado a lado, celebrando cada conquista e atravessando cada desafio como família.'},
 {eyebrow:'UMA SÓ FAMÍLIA',title:'Cada pessoa<br><em>faz diferença.</em>',text:'Somos diferentes em nossas histórias, talentos e personalidades, mas compartilhamos algo que nos une: o prazer de servir juntos.'},
 {eyebrow:'AGORA, VAMOS REVIVER',title:'Essa é a nossa<br><em>história.</em>',text:'Cada imagem guarda um momento. Cada lembrança carrega um pouco de quem somos. Que bom que construímos tudo isso juntos.'}
];
let storyIndex=0;
function showStorySlide(){
 const s=storySlides[storyIndex];
 $('storyEyebrow').textContent=s.eyebrow;
 $('storyTitle').innerHTML=s.title;
 $('storyText').textContent=s.text;
 document.querySelectorAll('.story-progress i').forEach((dot,i)=>dot.classList.toggle('active',i<=storyIndex));
 $('continueButton').innerHTML=storyIndex===storySlides.length-1?'Ver nossa jornada <span>→</span>':'Continuar <span>→</span>';
 $('storyCopy').classList.remove('story-enter');void $('storyCopy').offsetWidth;$('storyCopy').classList.add('story-enter');
}
$('startButton').addEventListener('click',()=>{startMusic();storyIndex=0;showStorySlide();showScreen('story');});
$('continueButton').addEventListener('click',()=>{if(storyIndex<storySlides.length-1){storyIndex++;showStorySlide();}else{showScreen('memories');loadSequence();}});
$('thanksButton').addEventListener('click',beginThanksVideo);
$('skipToThanksButton').addEventListener('click',openThemeMessage);
$('prevButton').addEventListener('click',previous);$('nextButton').addEventListener('click',next);
$('playButton').addEventListener('click',()=>playing?pause():play());
$('restartButton').addEventListener('click',()=>{thanksTransitionToken++;thanksPlayers.forEach(v=>{v.pause();v.hidden=true;v.removeAttribute('src');v.load();});thanksClipIndex=-1;pause();index=0;musicShouldRun=false;music.pause();music.currentTime=0;music.volume=1;if(musicGainNode&&musicAudioContext)musicGainNode.gain.setValueAtTime(config.musicVolume,musicAudioContext.currentTime);thanksAudioMode=false;musicTargetVolume=config.musicVolume;musicStarted=false;storyIndex=0;showScreen('intro');});
video.addEventListener('error',()=>setStatus('Não foi possível carregar este vídeo. Confira o nome e o formato no manifesto.'));
document.addEventListener('keydown',e=>{if($('memories').classList.contains('active')){if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')previous();if(e.code==='Space'){e.preventDefault();playing?pause():play();}}});
prepareMusic();
loadSequence();
