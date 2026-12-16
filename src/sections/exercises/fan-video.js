/* Supplied Excercises clips, same fan slots/keyframes. Decode only visible cards. */
(() => {
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches||new URLSearchParams(location.search).get('motion')==='off',visible=new Set();
 // Full paths: the build only finds, hashes and checks an asset whose path is written out.
 const CLIPS=['/sections/exercises/media/fan-1.mp4','/sections/exercises/media/fan-2.mp4','/sections/exercises/media/fan-3.mp4','/sections/exercises/media/fan-4.mp4','/sections/exercises/media/fan-5.mp4','/sections/exercises/media/fan-6.mp4'];
 const POSTERS=['/sections/exercises/media/fan-1.png','/sections/exercises/media/fan-2.png','/sections/exercises/media/fan-3.png','/sections/exercises/media/fan-4.png','/sections/exercises/media/fan-5.png','/sections/exercises/media/fan-6.png'];
 function sync(v){if(visible.has(v)&&!document.hidden&&!reduced)v.play().catch(()=>{});else v.pause();}
 const observer=new IntersectionObserver(es=>es.forEach(e=>{e.isIntersecting?visible.add(e.target):visible.delete(e.target);sync(e.target);}),{threshold:.05});
 document.addEventListener('visibilitychange',()=>visible.forEach(sync));
 window.DopafitFanVideo={create(i){const v=document.createElement('video');v.src=CLIPS[i];v.poster=POSTERS[i];v.setAttribute('aria-label',window.DopafitContent.fan[i]);v.muted=true;v.loop=true;v.playsInline=true;v.preload='none';observer.observe(v);return v;}};
})();
