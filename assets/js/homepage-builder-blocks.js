(function(){
'use strict';
function initCounters(){
 var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function format(value){return Math.round(value).toLocaleString('fa-IR');}
 function run(el){
  if(el.dataset.jbbCounted==='1')return;
  el.dataset.jbbCounted='1';var target=Number(el.dataset.target);if(!Number.isFinite(target)||target<=0)return;
  var suffix=el.querySelector('small'),textNodes=Array.from(el.childNodes).filter(function(node){return node.nodeType===3;}),numberNode=textNodes[0];
  if(!numberNode){numberNode=document.createTextNode('');el.insertBefore(numberNode,suffix||null);}
  if(reduced){numberNode.textContent=format(target)+' ';return;}
  var start=performance.now();function tick(now){var progress=Math.min(1,(now-start)/900),ease=1-Math.pow(1-progress,3);numberNode.textContent=format(target*ease)+' ';if(progress<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
 }
 var counters=document.querySelectorAll('[data-jbb-counter]');
 if(reduced||!('IntersectionObserver'in window)){counters.forEach(run);return;}
 var observer=new IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){run(entry.target);observer.unobserve(entry.target);}});},{threshold:.25});counters.forEach(function(el){observer.observe(el);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initCounters,{once:true});else initCounters();
document.addEventListener('click',function(e){
 var pin=e.target.closest('[data-jbb-pin]');if(pin){var lookbook=pin.closest('.jbb-lookbook'),card=pin.nextElementSibling;if(!card||!lookbook)return;var opening=card.hidden;lookbook.querySelectorAll('[data-jbb-pin-card]').forEach(function(item){item.hidden=true;item.classList.remove('is-left','is-up');});lookbook.querySelectorAll('[data-jbb-pin]').forEach(function(item){item.setAttribute('aria-expanded','false');});if(opening){card.hidden=false;pin.setAttribute('aria-expanded','true');var cw=card.offsetWidth||320,ch=card.offsetHeight||160,rect=pin.getBoundingClientRect(),bounds=lookbook.getBoundingClientRect();if(window.matchMedia('(max-width: 639px)').matches){card.style.left='';card.style.top='';}else{var left=Math.max(8,Math.min(Math.max(8,bounds.width-cw-8),rect.left-bounds.left-cw/2));var top=(rect.bottom-bounds.top+12+ch<=bounds.height)?(rect.bottom-bounds.top+12):Math.max(8,Math.min(bounds.height-ch-8,rect.top-bounds.top-ch-12));card.style.left=left+'px';card.style.top=top+'px';}}e.preventDefault();return;}
 if(!e.target.closest('.jbb-lookbook__card'))document.querySelectorAll('.jbb-lookbook [data-jbb-pin-card]:not([hidden])').forEach(function(card){card.hidden=true;card.previousElementSibling?.setAttribute('aria-expanded','false');});
});document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('.jbb-lookbook [data-jbb-pin-card]:not([hidden])').forEach(function(card){card.hidden=true;card.previousElementSibling?.setAttribute('aria-expanded','false');});});
document.addEventListener('click',function(e){
 var play=e.target.closest('[data-jbb-video]');if(play){var src=play.getAttribute('data-jbb-video');if(!src||src.indexOf('https://www.aparat.com/')!==0)return;var frame=document.createElement('iframe');frame.src=src+(src.indexOf('?')<0?'?':'&')+'autoplay=1';frame.title='ویدیوی تبلیغاتی';frame.loading='lazy';frame.allow='autoplay; fullscreen; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;frame.className='jbb-video';frame.style.aspectRatio=getComputedStyle(play).getPropertyValue('--jbb-ratio')||'16 / 9';play.replaceWith(frame);return;}
 var coupon=e.target.closest('[data-jbb-copy]');if(coupon){var text=coupon.getAttribute('data-jbb-copy')||'';if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){coupon.dataset.copied='1';coupon.querySelector('span').textContent='کپی شد';setTimeout(function(){coupon.dataset.copied='0';coupon.querySelector('span').textContent='کپی';},1600);});}else{var input=document.createElement('textarea');input.value=text;input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.select();document.execCommand('copy');input.remove();coupon.querySelector('span').textContent='کپی شد';}}
});
})();
