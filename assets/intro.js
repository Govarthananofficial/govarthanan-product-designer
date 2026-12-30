/* Runs before the page is drawn: the signature curtain plays on a first visit and on a refresh,
   but not every time someone comes back to Home from another page in the same tab. */
(function () {
  try {
    var n = performance.getEntriesByType('navigation')[0];
    if (sessionStorage.getItem('intro') && !(n && n.type === 'reload')) document.documentElement.classList.add('no-intro');
    sessionStorage.setItem('intro', '1');
  } catch (e) { document.documentElement.classList.add('no-intro'); }
})();
