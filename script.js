const $ = (id) => document.getElementById(id);
const screens = ['intro','story','memories','themeMessage','thanks','ending'].map($);
let music = $('backgroundMusic'), standbyMusic = $('backgroundMusicNext');
const photo = $('photo'), video = $('video'), stage = $('stage');
video.controls = false;
video.removeAttribute('controls');
const thanksPlayers = [$('thanksVideoA'), $('thanksVideoB')];
const thanksParts = ['assets/parte_00.mp4','assets/parte_01.mp4','assets/parte_02.mov','assets/parte_03.mp4','assets/parte_04.mp4','assets/parte_05.mp4','assets/parte_06.mp4'];
let thanksActiveSlot = 0, thanksClipIndex = -1, thanksTransitionToken = 0;
const BUILD_VERSION = '20261224-20';
let photoProgressInterval = null;
let musicCrossfadeTimer = null, musicCrossfading = false, musicTargetVolume = .68;
let thanksAudioMode = false, musicAudioContext = null, musicSourceNode = null, musicGainNode = null, musicGraphElement = null;
const MUSIC_CROSSFADE_MS = 3000, MUSIC_START_OFFSET = 2;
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
function clearMusicFade(){if(musicFadeTimer){clearInterval(musicFadeTimer);musicFadeTimer=null;}}
function fadeMusicTo(target,duration=2500){
 musicTargetVolume=target;clearMusicFade();
 const useGain=musicGraphElement===music&&musicGainNode;
 const start=useGain?musicGainNode.gain.value:music.volume,startedAt=performance.now();
 musicFadeTimer=setInterval(()=>{
  const p=Math.min(1,(performance.now()-startedAt)/duration),value=Math.max(0,Math.min(1,start+(target-start)*p));
  if(useGain)musicGainNode.gain.value=value;else music.volume=value;
  if(p>=1)clearMusicFade();
 },50);
}
function prepareMusic(){
 if(!config.music)return;
 [music,standbyMusic].forEach(audio=>{
  if(audio.getAttribute('src')!==config.music){audio.src=config.music;audio.load();}
 });
 const skipOpening=()=>{try{if(music.currentTime<MUSIC_START_OFFSET)music.currentTime=MUSIC_START_OFFSET;}catch(e){}};
 if(music.readyState>=1)skipOpening();
 else music.addEventListener('loadedmetadata',skipOpening,{once:true});
}
async function beginMusicCrossfade(){
 if(thanksAudioMode||musicCrossfading||!musicStarted||music.paused||!Number.isFinite(music.duration))return;
 if(music.duration-music.currentTime>MUSIC_CROSSFADE_MS/1000)return;
 musicCrossfading=true;
 const outgoing=music,incoming=standbyMusic;
 try{
  if(incoming.readyState<1)await new Promise(resolve=>incoming.addEventListener('loadedmetadata',resolve,{once:true}));
  incoming.currentTime=MUSIC_START_OFFSET;
  incoming.volume=0;
  await incoming.play();
  const startedAt=performance.now();
  musicCrossfadeTimer=setInterval(()=>{
   const p=Math.min(1,(performance.now()-startedAt)/MUSIC_CROSSFADE_MS);
   outgoing.volume=Math.max(0,musicTargetVolume*(1-p));
   incoming.volume=Math.min(musicTargetVolume,musicTargetVolume*p);
   if(p>=1){
    clearInterval(musicCrossfadeTimer);musicCrossfadeTimer=null;
    outgoing.pause();outgoing.currentTime=0;outgoing.volume=0;
    music=incoming;standbyMusic=outgoing;musicCrossfading=false;
   }
  },40);
 }catch(e){musicCrossfading=false;incoming.pause();incoming.volume=0;}
}
[music,standbyMusic].forEach(audio=>audio.addEventListener('timeupdate',()=>{if(audio===music)beginMusicCrossfade();}));
function startMusic(){
 if(!config.music||musicStarted)return;
 musicStarted=true;clearMusicFade();prepareMusic();music.volume=0;
 const skipOpening=()=>{try{if(music.currentTime<2)music.currentTime=2;}catch(e){}};
 if(music.readyState>=1)skipOpening();
 else music.addEventListener('loadedmetadata',skipOpening,{once:true});
 const playback=music.play();
 if(playback&&typeof playback.then==='function')playback.then(()=>fadeMusicTo(config.musicVolume,5000)).catch(()=>{musicStarted=false;music.volume=0;setStatus('Toque novamente para iniciar a música.');});
 else fadeMusicTo(config.musicVolume,5000);
}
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
 el.pause();el.onended=null;el.onerror=null;el.hidden=true;el.removeAttribute('src');el.load();
 el.src=src;el.preload='auto';el.playsInline=true;el.load();
 return await waitVideoReady(el);
}
function keepThemeMusicDuringThanks(){
 const target=config.musicVolume*.08;
 // Congela a alternância de faixas e mantém a faixa que estava efetivamente tocando.
 if(musicCrossfadeTimer){clearInterval(musicCrossfadeTimer);musicCrossfadeTimer=null;}
 musicCrossfading=false;thanksAudioMode=true;
 if(music.paused&&!standbyMusic.paused){const previous=music;music=standbyMusic;standbyMusic=previous;}
 standbyMusic.pause();standbyMusic.volume=0;
 clearMusicFade();musicStarted=true;musicTargetVolume=target;
 try{
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(AudioContextClass){
   if(!musicAudioContext)musicAudioContext=new AudioContextClass();
   if(musicGraphElement!==music){
    musicSourceNode=musicAudioContext.createMediaElementSource(music);
    musicGainNode=musicAudioContext.createGain();
    musicSourceNode.connect(musicGainNode);musicGainNode.connect(musicAudioContext.destination);
    musicGraphElement=music;
   }
   music.volume=1;musicGainNode.gain.setValueAtTime(target,musicAudioContext.currentTime);
   const resumed=musicAudioContext.resume();
   if(resumed&&typeof resumed.catch==='function')resumed.catch(()=>{});
  }else{music.volume=target;}
 }catch(e){music.volume=target;setStatus('O navegador não permitiu misturar as faixas de áudio.');}
 // A chamada ocorre diretamente no toque do botão, antes de qualquer espera.
 const attempt=music.play();
 if(attempt&&typeof attempt.catch==='function')attempt.catch(()=>setStatus('O navegador bloqueou a música de fundo. Toque novamente para tentar.'));
}
async function beginThanksVideo(){
 const token=++thanksTransitionToken;
 stopTimer();resetPhotoTimer();video.pause();
 keepThemeMusicDuringThanks();
 await wait(2500);if(token!==thanksTransitionToken)return;
 showScreen('thanks');thanksClipIndex=0;thanksActiveSlot=0;
 const ready=await loadThanksPart(thanksActiveSlot,0);if(token!==thanksTransitionToken)return;
 if(!ready){setStatus('Não foi possível carregar a primeira parte do vídeo de agradecimento.');return;}
 playThanksCurrent(token);
}
async function playThanksCurrent(token=thanksTransitionToken){
 if(music.paused)music.play().catch(()=>{});
 const current=thanksPlayers[thanksActiveSlot],nextIndex=thanksClipIndex+1,nextSlot=1-thanksActiveSlot;
 current.hidden=false;current.muted=false;current.volume=1;
 current.onended=()=>advanceThanksPart(token);
 current.play().catch(()=>setStatus('Toque no vídeo para iniciar o agradecimento.'));
 if(nextIndex<thanksParts.length)loadThanksPart(nextSlot,nextIndex);
}
async function advanceThanksPart(token){
 if(token!==thanksTransitionToken)return;
 const nextIndex=thanksClipIndex+1;
 if(nextIndex>=thanksParts.length){
  thanksPlayers.forEach(v=>{v.pause();v.hidden=true;v.removeAttribute('src');v.load();});
  fadeMusicTo(config.musicVolume,2200);showScreen('ending');return;
 }
 const nextSlot=1-thanksActiveSlot,nextVideo=thanksPlayers[nextSlot];
 if(nextVideo.readyState<2){
  const ready=await waitVideoReady(nextVideo);
  if(!ready){setStatus('Não foi possível carregar a próxima parte do agradecimento.');return;}
 }
 if(token!==thanksTransitionToken)return;
 thanksPlayers[thanksActiveSlot].pause();thanksPlayers[thanksActiveSlot].hidden=true;
 thanksActiveSlot=nextSlot;thanksClipIndex=nextIndex;
 playThanksCurrent(token);
}
function previous(){if(!items.length)return;index=Math.max(0,index-1);render();}
function pause(){playing=false;stopTimer();if(photoProgressInterval){clearInterval(photoProgressInterval);photoProgressInterval=null;}$('photoTimer').classList.add('paused');video.pause();$('playButton').innerHTML='Reproduzir <span>▶</span>';setStatus('Reprodução pausada.');}
function play(){if(!items.length){$('placeholder').hidden=false;setStatus('Ainda não há fotos ou vídeos cadastrados.');return;}playing=true;$('playButton').innerHTML='Pausar <span>Ⅱ</span>';startMusic();render();setStatus('Revivendo nossa jornada…');}
async function loadSequence(){
 try{const response=await fetch('assets/manifest.json?build='+BUILD_VERSION+'&t='+Date.now(),{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();config={...config,...data};prepareMusic();items=Array.isArray(config.items)?config.items.filter(x=>x&&x.src&&['photo','video'].includes(x.type)):[];setStatus(items.length+' lembranças carregadas.');preloadUpcoming(-1);}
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
$('restartButton').addEventListener('click',()=>{thanksTransitionToken++;thanksPlayers.forEach(v=>{v.pause();v.hidden=true;v.removeAttribute('src');v.load();});thanksClipIndex=-1;pause();index=0;music.pause();standbyMusic.pause();music.currentTime=0;standbyMusic.currentTime=0;music.volume=0;standbyMusic.volume=0;thanksAudioMode=false;if(musicGraphElement===music&&musicGainNode)musicGainNode.gain.value=0;musicTargetVolume=config.musicVolume;if(musicCrossfadeTimer){clearInterval(musicCrossfadeTimer);musicCrossfadeTimer=null;}musicCrossfading=false;musicStarted=false;storyIndex=0;showScreen('intro');});
video.addEventListener('error',()=>setStatus('Não foi possível carregar este vídeo. Confira o nome e o formato no manifesto.'));
document.addEventListener('keydown',e=>{if($('memories').classList.contains('active')){if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')previous();if(e.code==='Space'){e.preventDefault();playing?pause():play();}}});
prepareMusic();
loadSequence();
