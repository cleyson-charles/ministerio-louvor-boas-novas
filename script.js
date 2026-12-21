const $ = (id) => document.getElementById(id);
const screens = ['intro','story','memories','ending'].map($);
const music = $('backgroundMusic'), photo = $('photo'), video = $('video'), stage = $('stage');
let config = {music:'assets/AUDIO-2026-12-21-16-23-53.mp3',photoDuration:5600,musicVolume:.68,videoMusicVolume:.16,items:[]};
let items = [], index = 0, playing = false, timer = null, musicStarted = false, transitionId = 0, musicFadeTimer = null;
const TRANSITION_MS = 700;
function showScreen(id){screens.forEach(s=>s.classList.toggle('active',s.id===id));}
function setStatus(message){$('status').textContent=message;}
function updateProgress(){ $('counter').textContent=items.length?`${Math.min(index+1,items.length)} / ${items.length}`:'0 / 0'; $('progress').style.width=items.length?`${((index+1)/items.length)*100}%`:'0%'; }
function stopTimer(){if(timer){clearTimeout(timer);timer=null;}}
function clearMusicFade(){if(musicFadeTimer){clearInterval(musicFadeTimer);musicFadeTimer=null;}}
function fadeMusicTo(target,duration=3500,pauseAtEnd=false){
 clearMusicFade();
 const start=music.volume, startedAt=performance.now();
 musicFadeTimer=setInterval(()=>{
   const progress=Math.min(1,(performance.now()-startedAt)/duration);
   music.volume=Math.max(0,Math.min(1,start+(target-start)*progress));
   if(progress>=1){clearMusicFade();if(pauseAtEnd){music.pause();music.currentTime=0;musicStarted=false;}}
 },50);
}
function setMusicDuck(duck){clearMusicFade();music.volume=config.musicVolume;}
function startMusic(){if(!config.music||musicStarted)return;musicStarted=true;clearMusicFade();if(music.getAttribute('src')!==config.music){music.src=config.music;music.load();}music.volume=0;const skipIntro=()=>{try{if(music.currentTime<3)music.currentTime=3;}catch(e){}};if(music.readyState>=1){skipIntro();}else{music.addEventListener('loadedmetadata',skipIntro,{once:true});}const playback=music.play();if(playback&&typeof playback.then==='function'){playback.then(()=>fadeMusicTo(config.musicVolume,2500)).catch(()=>{musicStarted=false;setStatus('Não foi possível iniciar a música. Toque novamente para tentar.');});}else{fadeMusicTo(config.musicVolume,2500);}}
function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
async function render(){
 const myTransition=++transitionId;
 stopTimer();
 stage.classList.remove('media-in');
 stage.classList.add('media-out');
 $('placeholder').hidden=true;$('caption').textContent='';$('loading').hidden=false;
 await wait(TRANSITION_MS);
 if(myTransition!==transitionId)return;
 video.onended=null;video.pause();video.removeAttribute('src');video.load();
 photo.removeAttribute('src');photo.hidden=true;video.hidden=true;
 if(!items.length){$('loading').hidden=true;$('placeholder').hidden=false;updateProgress();setStatus('As mídias serão exibidas aqui quando forem adicionadas ao arquivo manifest.json.');stage.classList.remove('media-out');return;}
 const item=items[index];$('caption').textContent=item.caption||'';updateProgress();
 if(item.type==='video'){
   video.src=item.src;video.muted=true;video.volume=0;video.hidden=false;setMusicDuck(false);
   video.onended=()=>{setMusicDuck(false);if(playing)next();};
   video.onplay=()=>setMusicDuck(false);
   video.onpause=()=>{setMusicDuck(false);};
   video.load();
 }else{
   photo.src=item.src;photo.hidden=false;setMusicDuck(false);
 }
 await wait(40);
 if(myTransition!==transitionId)return;
 stage.classList.remove('media-out');stage.classList.add('media-in');
 $('loading').hidden=true;
 if(item.type==='video'){
   video.play().catch(()=>setStatus('Toque no vídeo para iniciar sua reprodução.'));
 }else if(playing){
   timer=setTimeout(next,Number(item.duration)||config.photoDuration);
 }
}
function next(){if(!items.length)return;if(index<items.length-1){index++;render();}else{pause();showScreen('ending');}}
function previous(){if(!items.length)return;index=Math.max(0,index-1);render();}
function pause(){playing=false;stopTimer();video.pause();$('playButton').innerHTML='Reproduzir <span>▶</span>';setStatus('Reprodução pausada.');}
function play(){if(!items.length){$('placeholder').hidden=false;setStatus('Ainda não há fotos ou vídeos cadastrados no manifesto.');return;}playing=true;$('playButton').innerHTML='Pausar <span>Ⅱ</span>';startMusic();render();setStatus('Revivendo nossa jornada…');}
async function loadSequence(){try{const response=await fetch('assets/manifest.json',{cache:'no-store'});if(!response.ok)throw new Error('manifest');const data=await response.json();config={...config,...data};items=Array.isArray(config.items)?config.items.filter(x=>x&&x.src&&['photo','video'].includes(x.type)):[];}catch(e){items=[];setStatus('Não foi possível carregar assets/manifest.json.');}index=0;render();}
$('startButton').addEventListener('click',()=>{startMusic();showScreen('story');});
$('continueButton').addEventListener('click',()=>{showScreen('memories');loadSequence();});
$('prevButton').addEventListener('click',previous);$('nextButton').addEventListener('click',next);
$('playButton').addEventListener('click',()=>playing?pause():play());
$('restartButton').addEventListener('click',()=>{pause();index=0;music.pause();music.currentTime=0;musicStarted=false;showScreen('intro');});
video.addEventListener('error',()=>setStatus('Não foi possível carregar este vídeo. Confira o nome do arquivo no manifest.json.'));
document.addEventListener('keydown',e=>{if($('memories').classList.contains('active')){if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')previous();if(e.code==='Space'){e.preventDefault();playing?pause():play();}}});
loadSequence();