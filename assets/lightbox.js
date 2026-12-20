/* Case studies: click any image to see it large. Arrow keys / buttons move between images, Esc closes. */
(function () {
  'use strict';
  var d = document, root = d.querySelector('.st-body') ? '.st-body img, .st-cover img' : 'main img'; if (!d.querySelector('main')) return;
  var imgs = [].slice.call(d.querySelectorAll(root)).filter(function (i) {
    return !i.closest('a, button, .glitch, .st-shot-sc, [role="button"]') && i.naturalWidth !== 1;
  });
  if (!imgs.length) return;
  var box = d.createElement('div'); box.className = 'lbx'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Image viewer'); box.hidden = true;
  box.innerHTML = '<button type="button" class="lbx-x" aria-label="Close image">&times;</button><button type="button" class="lbx-p" aria-label="Previous image">&#8249;</button><figure class="lbx-f"><img alt=""><figcaption></figcaption></figure><button type="button" class="lbx-n" aria-label="Next image">&#8250;</button>';
  d.body.appendChild(box);
  var big = box.querySelector('img'), cap = box.querySelector('figcaption'), cur = 0, last = null;
  function src(i) {                                          /* the largest version available */
    var ss = i.getAttribute('srcset'), best = i.currentSrc || i.src, bw = 0;
    if (ss) ss.split(',').forEach(function (p) { var t = p.trim().split(/\s+/), n = parseInt(t[1], 10) || 0; if (n >= bw) { bw = n; best = t[0]; } });
    return best;
  }
  function show(n) {
    cur = (n + imgs.length) % imgs.length; var i = imgs[cur];
    big.src = src(i); big.alt = i.alt || '';
    var f = i.closest('figure'), fc = f && f.querySelector('figcaption');
    cap.textContent = (fc && fc.textContent.trim()) || i.alt || '';
    box.classList.toggle('lbx-one', imgs.length < 2);
  }
  function open(n) { last = d.activeElement; show(n); box.hidden = false; d.documentElement.classList.add('lbx-on'); box.querySelector('.lbx-x').focus(); }
  function close() { box.hidden = true; d.documentElement.classList.remove('lbx-on'); big.removeAttribute('src'); if (last) last.focus(); }
  imgs.forEach(function (i, n) {
    i.classList.add('lbx-able'); i.setAttribute('tabindex', '0'); i.setAttribute('role', 'button');
    i.setAttribute('aria-label', 'View larger: ' + (i.alt || 'image'));
    i.addEventListener('click', function () { open(n); });
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(n); } });
  });
  box.addEventListener('click', function (e) {
    if (e.target.closest('.lbx-p')) show(cur - 1); else if (e.target.closest('.lbx-n')) show(cur + 1);
    else if (e.target !== big) close();
  });
  d.addEventListener('keydown', function (e) {
    if (box.hidden) return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(cur - 1); else if (e.key === 'ArrowRight') show(cur + 1);
  });
})();
