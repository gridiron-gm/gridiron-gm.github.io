// Boot: load data, restore save, wire events.
var DATA = null;
(function boot() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  // number arrows: act on press (instant), repeat while held, stop on release
  document.addEventListener('pointerdown', onStepperDown);
  ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) { window.addEventListener(ev, holdStop); });
  document.addEventListener('pointerout', function (e) { if (e.target.closest && e.target.closest('.stp')) holdStop(); });
  // tooltips (Computer layout)
  document.addEventListener('mouseover', function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); if (t) showTip(t); else hideTip(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (UI.modal || UI.sheet || UI.settings)) { UI.modal = null; UI.offer = null; UI.sheet = null; UI.settings = false; render(); return; }
    if (onDesktopKey(e)) return;
    onKey(e);
  });
  // Auto layout follows the window size
  var lastLayout = null;
  window.addEventListener('resize', function () { var c = isComputer() + '|' + (screenW() >= 1800); if (S && c !== lastLayout) { lastLayout = c; render(); } });
  fetch('data.json').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; window.DATA = d; BASE = d.meta;
    render();
  }).catch(function () {
    document.getElementById('app').innerHTML = '<div class="startpage"><div class="start"><h1 class="logo">Gridiron GM</h1><p class="bad">Could not load player data. Reload the page to try again.</p></div></div>';
  });
})();
