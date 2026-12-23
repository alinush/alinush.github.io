// Keeps URL fragment navigation (e.g., /dkr#some-heading) landed on its
// target across both initial loads and refreshes.
//
// Two things break native fragment scrolling on this site:
//  1. Sidebar pages (.layout--page--sidebar) scroll inside .page__main
//     (overflow: auto; height: 100%) rather than window. On a reload,
//     browsers skip re-scrolling to #hash in favor of history scroll
//     restoration, which restores window.scrollY (always 0) and leaves
//     .page__main back at scrollTop = 0 (the top of the post).
//  2. MathJax (async), web fonts, images and Mermaid diagrams expand the
//     page vertically after the browser's initial fragment jump, pushing
//     the target heading far below the viewport.
(function () {
  var hash = window.location.hash;
  if (!hash || hash.length <= 1) { return; }

  function getTarget() {
    var raw = window.location.hash.slice(1);
    if (!raw) { return null; }
    var id = raw;
    try { id = decodeURIComponent(raw); } catch (e) {}
    return document.getElementById(id) || document.getElementById(raw);
  }

  // Talks/papers/projects cards have their own smooth hash-highlight script
  // in _includes/main/bottom/custom.html; don't fight it.
  var initialTarget = getTarget();
  if (initialTarget && initialTarget.classList.contains('card')) { return; }

  // Prevent browser scroll restoration on reload from overwriting our jump
  // back to scrollTop = 0.
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }

  var userInteracted = false;
  var scrollKeys = {
    ArrowUp: 1, ArrowDown: 1, PageUp: 1, PageDown: 1,
    Home: 1, End: 1, ' ': 1
  };
  function markInteracted() {
    userInteracted = true;
    window.removeEventListener('wheel', markInteracted);
    window.removeEventListener('touchmove', markInteracted);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('click', markInteracted);
    window.removeEventListener('hashchange', markInteracted);
  }
  function onKeyDown(e) {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && scrollKeys[e.key]) {
      markInteracted();
    }
  }
  window.addEventListener('wheel', markInteracted, { passive: true });
  window.addEventListener('touchmove', markInteracted, { passive: true });
  window.addEventListener('keydown', onKeyDown, { passive: true });
  window.addEventListener('click', markInteracted, { passive: true });
  window.addEventListener('hashchange', markInteracted);

  function scrollToHash() {
    if (userInteracted) { return; }
    var target = getTarget();
    if (!target || target.classList.contains('card')) { return; }
    target.scrollIntoView({ block: 'start', inline: 'nearest' });
  }

  function scheduleScroll() {
    if (userInteracted) { return; }
    window.requestAnimationFrame(scrollToHash);
  }

  // 1. Immediate jump (DOM is already parsed here at the bottom of <body>).
  scrollToHash();

  // 2. Re-align after MathJax finishes typesetting (expands display equations
  //    and creates \label equation IDs) and after its CHTML web fonts load.
  if (window.mathJaxDone) {
    window.mathJaxDone.then(function () {
      scheduleScroll();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(scheduleScroll);
      }
    });
  }

  // 3. Re-align after Mermaid diagrams render (if present on the page).
  if (window.mermaidDone) {
    window.mermaidDone.then(scheduleScroll);
  }

  // 4. Re-align after web fonts settle.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleScroll);
  }

  // 5. Re-align after window.load (images loaded, and strictly after any
  //    browser reload scroll-restoration pass).
  var onLoad = function () {
    setTimeout(scheduleScroll, 0);
  };
  if (document.readyState === 'complete') {
    onLoad();
  } else {
    window.addEventListener('load', onLoad, { once: true });
  }
})();
