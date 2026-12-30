/* Home hero opening. The motion itself is CSS (flow.css): the portrait opens from a smaller frame while it settles back.
   This file only starts it when the portrait is on screen, because on a phone it sits below the headline. */
(function () {
  'use strict';
  var box = document.querySelector('.hero .hero-img'), img = box && box.querySelector('img');
  if (!img) return;
  function begin() {
    if (!('IntersectionObserver' in window)) { box.classList.add('is-in'); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].intersectionRatio < .3) return;
      io.disconnect(); box.classList.add('is-in');
    }, { threshold: [0, .3, .5] });
    io.observe(box);
  }
  if (img.complete) begin(); else { img.addEventListener('load', begin, { once: true }); img.addEventListener('error', begin, { once: true }); }
})();
