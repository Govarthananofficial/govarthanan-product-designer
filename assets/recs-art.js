/* Home, recommendations: the two 3D loops (a ball held between two heavy plates, liquid metal merging with an exact cube).
   Decoration only. Each video is fetched when its panel is near, plays only while it can be seen, and leans a little toward the
   mouse. Under reduced motion or Data Saver only the still picture is shown. */
(function () {
  'use strict';
  var vids = [].slice.call(document.querySelectorAll('video.rec-art'));
  if (!vids.length || !('IntersectionObserver' in window)) return;
  if ((window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection && navigator.connection.saveData)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { var p = e.target.play(); if (p && p.catch) p.catch(function () { /* the still picture stays */ }); } else e.target.pause();
    });
  }, { rootMargin: '120px 0px' });
  vids.forEach(function (v) {
    var card = v.closest('.rec'); v.muted = true; io.observe(v);
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var b = card.getBoundingClientRect();
      v.style.setProperty('--mx', ((e.clientX - b.left) / b.width * 2 - 1).toFixed(3)); v.style.setProperty('--my', ((e.clientY - b.top) / b.height * 2 - 1).toFixed(3));
    });
    card.addEventListener('pointerleave', function () { v.style.setProperty('--mx', 0); v.style.setProperty('--my', 0); });
  });
})();
