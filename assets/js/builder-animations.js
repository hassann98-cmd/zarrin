/* Progressive enhancement: content is always visible without this script. */
(function (win, doc) {
 'use strict';
 if (!win.IntersectionObserver || !win.matchMedia) return;
 var reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
 if (reduced.matches) return;
 var nodes = Array.from(doc.querySelectorAll('[data-jvb-animation]:not([data-jvb-animation="none"])'));
 doc.documentElement.classList.add('jvb-anim-ready');
 nodes.forEach(function (node) {
  if (node.getBoundingClientRect().top >= win.innerHeight) node.classList.add('jvb-anim-pending');
 });
 var observer = new win.IntersectionObserver(function (entries) {
  entries.forEach(function (entry) {
   if (entry.isIntersecting) {
    entry.target.classList.remove('jvb-anim-pending');
    entry.target.classList.add('jvb-entering');
    if (entry.target.dataset.jvbRepeat !== '1') observer.unobserve(entry.target);
   } else { entry.target.classList.remove('jvb-entering'); if(entry.target.dataset.jvbRepeat==='1')entry.target.classList.add('jvb-anim-pending'); }
  });
 }, {threshold: 0.08});
 nodes.forEach(function (node) { observer.observe(node); });
 reduced.addEventListener?.('change', function (event) {
  if (event.matches) {
   observer.disconnect();
   doc.documentElement.classList.remove('jvb-anim-ready');
   doc.querySelectorAll('.jvb-entering,.jvb-anim-pending').forEach(function (node) {
    node.classList.remove('jvb-entering','jvb-anim-pending');
   });
  }
 });
})(window, document);
