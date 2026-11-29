// Computer layout, display scales, Extensions, number arrows and the offer / trade result popups.
// Everything here is display only: the engine (00-55) never calls into this file, so the sim, the market,
// trades and the economy behave exactly as before. Phone layout = the original screens in 61-64.

// ---------- team overall (display scale) ----------
// Position-weighted starters, stars count more than depth (convex curve). Calibrated once per game so the
// best team shows about 92, an average team about 80-82 and the worst about 70. The engine keeps using
// teamRating() for everything it decides.
var TEAM_W = { QB: [3.2], OT: [1.1, 1.0], EDGE: [1.1, 0.9], WR: [0.95, 0.8, 0.5], CB: [0.95, 0.8, 0.5], DL: [0.8, 0.6], IOL: [0.75, 0.65, 0.6], S: [0.65, 0.55], LB: [0.6, 0.45], TE: [0.6], RB: [0.45], K: [0.2], P: [0.12] };
function teamScoreFrom(byPos) {
  var num = 0, den = 0;
  Object.keys(TEAM_W).forEach(function (pos) {
    var s = (byPos(pos) || []).slice().sort(function (a, b) { return b - a; });
    TEAM_W[pos].forEach(function (w, i) { var o = s[i] != null ? s[i] : 50; num += w * Math.pow(Math.max(0, o - 55) / 44, 1.7); den += w; });
  });
  return num / den;
}
function teamScore(abbr) { return teamScoreFrom(function (pos) { return starters(abbr, pos).map(function (p) { return p.ovr; }); }); }
function calibrate(scores) {
  var n = scores.length, m = sumBy(scores, function (x) { return x; }) / n, sd = Math.sqrt(sumBy(scores, function (x) { return (x - m) * (x - m); }) / n) || 1;
  return { m: m, sd: sd, zmax: Math.max(0.5, (Math.max.apply(null, scores) - m) / sd), zmin: Math.min(-0.5, (Math.min.apply(null, scores) - m) / sd) };
}
function scaled(score, c) { var z = (score - c.m) / c.sd; return Math.round(clamp(80 + (z >= 0 ? z * 12 / c.zmax : z * 10 / -c.zmin), 55, 99)); }
function teamScale() { if (!S.tscale) S.tscale = calibrate(TEAMS.map(function (t) { return teamScore(t.abbr); })); return S.tscale; }
function teamOvr(abbr) { return scaled(teamScore(abbr), teamScale()); }
function unitOvr(abbr) { var r = teamRating(abbr); return { off: dOvr(r.off), def: dOvr(r.def) }; }
// the pick-a-team dialog, before a game exists: the same formula on the data file's rosters
var _startScale = null;
function startTeamOvr(abbr) {
  if (!window.DATA) return '';
  var byTeam = function (a) { var ps = DATA.players.filter(function (p) { return p.t26 === a && !p.ir26; }); return function (pos) { return ps.filter(function (p) { return p.pos === pos; }).map(function (p) { return p.ovr; }); }; };
  if (!_startScale) _startScale = calibrate(TEAMS.map(function (t) { return teamScoreFrom(byTeam(t.abbr)); }));
  return scaled(teamScoreFrom(byTeam(abbr)), _startScale);
}
function tchip(o) { return '<span class="tovr t' + tier(o) + '">' + o + '</span>'; }
function ovrCell(o) { var d = dOvr(o); return '<span class="ovr t' + tier(d) + '">' + d + '</span>'; }

// ---------- layout: Auto / Computer / Phone, remembered on this device ----------
var LAYOUT_KEY = 'gridiron-layout', WIDE_MIN = 1100;
function layoutPref() { try { return (typeof localStorage !== 'undefined' && localStorage.getItem(LAYOUT_KEY)) || 'auto'; } catch (e) { return 'auto'; } }
function setLayoutPref(v) { try { localStorage.setItem(LAYOUT_KEY, v); } catch (e) { } }
function screenW() { return typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 0; }
function isComputer() {
  if (UI.forceLayout) return UI.forceLayout === 'computer';
  var p = layoutPref();
  return p === 'computer' || (p === 'auto' && screenW() >= WIDE_MIN);
}
function applyLayout() {
  if (typeof document === 'undefined') return;
  var c = isComputer();
  document.body.classList.toggle('computer', c);
  document.body.classList.toggle('w1920', c && screenW() >= 1800);
}
var GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
function gearHtml() { return '<button class="gear" data-act="settings" aria-label="Settings" aria-expanded="' + !!UI.settings + '">' + GEAR_SVG + '</button>'; }
function settingsPopHtml() {
  if (!UI.settings) return '';
  var p = layoutPref(), now = isComputer() ? 'Computer' : 'Phone';
  return '<div class="pop" role="dialog" aria-label="Settings"><h4>Settings</h4><div class="lbl">Layout</div><div class="segs">' + [['auto', 'Auto'], ['computer', 'Computer'], ['phone', 'Phone']].map(function (x) {
    return '<button class="' + (p === x[0] ? 'on' : '') + '" data-act="layout" data-l="' + x[0] + '" aria-pressed="' + (p === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<p>Auto uses the Computer layout on screens at least ' + WIDE_MIN + ' px wide and the Phone layout below that. This screen: ' + now + '. Your choice is remembered on this device.</p>' +
    '<div class="lbl">Save</div><div class="btns"><button class="btn sm" data-act="export">Export save</button><button class="btn sm" data-act="import">Import save</button></div></div>';
}

// ---------- tooltips (Computer layout, mouse only) ----------
function tipAttr(text) { return ' data-tip="' + esc(text) + '"'; }
function playerTip(p) {
  var pi = potInfo(p), subs = subList(p).slice(0, 3);
  return p.name + ' · ' + p.pos + ' · OVR ' + dOvr(p.ovr) + '\nPotential ' + pi.grade + ' (' + potRange(pi) + '), ' + pi.trait + ' dev' + (subs.length ? '\n' + subs.map(function (s) { return s[0] + ' ' + s[1]; }).join(' · ') : '');
}
var _tipEl = null;
function showTip(el) {
  if (!isComputer()) return;
  if (!_tipEl) { _tipEl = document.createElement('div'); _tipEl.className = 'tip'; _tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(_tipEl); }
  var lines = el.getAttribute('data-tip').split('\n');
  _tipEl.innerHTML = '<b>' + esc(lines[0]) + '</b>' + lines.slice(1).map(function (l) { return '<br>' + esc(l); }).join('');
  var r = el.getBoundingClientRect();
  _tipEl.style.display = 'block';
  var left = Math.min(window.innerWidth - _tipEl.offsetWidth - 8, Math.max(8, r.left));
  _tipEl.style.left = left + window.scrollX + 'px';
  _tipEl.style.top = r.bottom + 8 + window.scrollY + 'px';
}
function hideTip() { if (_tipEl) _tipEl.style.display = 'none'; }

// ---------- keyboard (Computer layout): arrows move through players, Enter opens, C continues ----------
function onDesktopKey(e) {
  if (!S || !isComputer() || e.metaKey || e.ctrlKey || e.altKey) return false;
  var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
  if (typing) return false;
  if ((e.key === 'c' || e.key === 'C') && !UI.modal) { var b = document.querySelector('.bar .cont'); if (b) { e.preventDefault(); b.click(); return true; } }
  var table = UI.view === 'roster' && UI.ctab !== 'cards' && !UI.modal && UI._order && UI._order.length;
  if (table && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    var i = UI._order.indexOf(UI.sel); i = clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, UI._order.length - 1);
    UI.sel = UI._order[i]; render();
    var row = document.querySelector('.ttable tr.sel'); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    return true;
  }
  if (table && e.key === 'Enter' && UI.sel) { e.preventDefault(); UI.ptab = 'overview'; openModal(playerModal(UI.sel), 'slide'); render(); return true; }
  if (!UI.modal && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    var items = [].slice.call(document.querySelectorAll('main [data-act="player"][tabindex], main tr.click[data-act="player"]'));
    if (!items.length) return false;
    e.preventDefault();
    var j = items.indexOf(document.activeElement);
    var next = items[clamp(j < 0 ? 0 : j + (e.key === 'ArrowDown' ? 1 : -1), 0, items.length - 1)];
    next.focus(); return true;
  }
  if (e.key === 'Enter' && t && t.matches && t.matches('tr[data-act]')) { e.preventDefault(); t.click(); return true; }
  return false;
}

// ---------- Extensions ----------
// Eligible: your players in the final year of their deal, and rookie-deal players who have played 3 seasons.
function extReason(p) {
  if (!p || !p.team || p.prospect) return '';
  var left = Cap.yearsLeft(p, S.year), rookie = p.draft && p.draft[1] && p.signed === p.draft[0];
  if (left === 1) return 'final';
  if (rookie && (p.exp || 0) >= 3 && left >= 1 && left <= 2) return 'rookie';
  return '';
}
function extEligible(p) { return !!extReason(p) && p.team === S.user; }
function extList() { return roster(S.user).concat(reserve(S.user)).filter(extEligible).sort(byKey(function (p) { return p.ovr; }, true)); }
VIEWS.ext = function () {
  var list = extList();
  var h = movesHead('ext', plural(list.length, 'player') + ' eligible: final-year contracts and rookie deals after the 3rd season. Open all year except during the draft.');
  if (!list.length) return h + '<section class="panel pad"><p class="muted">Nobody is eligible right now.</p></section>';
  return h + '<section class="panel tablewrap"><table class="ttable extable"><thead><tr><th></th><th>Player</th><th>Pos</th><th class="r">Age</th><th' + tipAttr('Overall rating') + '>OVR</th><th' + tipAttr('Potential: letter grade and range') + '>POT</th><th>Why</th><th class="r">Current deal</th><th class="r"' + tipAttr('What he asks for a new deal\nPer year, length and guarantees') + '>Asking</th><th></th></tr></thead><tbody>' +
    list.map(function (p) {
      var a = Market.demand(p, marketCap(), S.year), pi = potInfo(p), left = Cap.yearsLeft(p, S.year), rk = extReason(p) === 'rookie';
      return '<tr class="click" data-act="player" data-id="' + p.id + '" tabindex="0"><td>' + avatar(p, 30, { shield: false }) + '</td><td><span class="pn"' + tipAttr(playerTip(p)) + '>' + esc(p.name) + '</span><small class="ph">' + p.pos + ' · ' + p.age + ' · ' + (rk ? 'rookie deal' : 'final year') + '</small></td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td><b>' + pi.grade + '</b> <span class="muted small">' + potRange(pi) + '</span></td>' +
        '<td>' + (rk ? '<span class="extag rk">Rookie deal, 3 seasons in</span>' : '<span class="extag">Final year</span>') + '</td><td class="r">' + fmtM(Cap.capHit(p, S.year)) + ' <span class="muted small">· ' + plural(left, 'yr') + ' left</span></td>' +
        '<td class="r ask"><b>' + fmtM(a.apy) + '/yr</b><small>' + plural(a.years, 'yr') + ' · ' + fmtM(a.gtd) + ' gtd</small></td><td class="r"><button class="btn acc sm" data-act="offer" data-id="' + p.id + '" data-mode="extend">Extend</button></td></tr>';
    }).join('') + '</tbody></table></section>';
};

// ---------- offers: one evaluation for the live chips, the reasons and "what it would take" ----------
// Reasons and the suggestion both come from Market.evaluate with the same context. The suggestion keeps the
// offered length, raises guarantees to his ask's share if they were short, then raises money from the offer
// upward (never below it) until he accepts. So money is only "too low" when more money is actually needed.
function offerVerdict(p, offer, abbr) {
  abbr = abbr || S.user;
  var ctx = offerCtx(p, abbr), ev = Market.evaluate(p, offer, ctx), d = ev.ask, yrs = Math.max(1, offer.years);
  var askGtd = Math.min(d.apy * yrs, d.gtd / d.years * yrs), gOffered = Math.max(offer.gtd || 0, offer.bonus || 0);
  var gtdShort = gOffered < askGtd * 0.9;
  var note = function (k) { return (ev.notes.filter(function (n) { return n.k === k; })[0] || { good: true }).good; };
  var lenOk = note('length'), contOk = note('contender');
  if (ev.accept) return { accept: true, ev: ev, ask: d, need: null, reasons: [['money', true], ['guarantees', true], ['length', true], ['contender', true]] };
  var gNeed = gtdShort ? Math.ceil(askGtd * 0.9 / 100) * 100 : gOffered;
  var mk = function (total) { total = Math.round(total); var g = Math.min(total, gNeed); return { years: yrs, total: total, bonus: Math.min(offer.bonus || 0, g), gtd: g }; };
  var ok = function (o) { return Market.evaluate(p, o, ctx).accept; };
  var need = null, lo = offer.total, hi = Math.max(offer.total, gNeed) * 1.0;
  if (ok(mk(Math.max(lo, gNeed)))) need = mk(Math.max(lo, gNeed));
  else {
    hi = Math.max(hi, d.apy * yrs) * 1.5 + 1000;
    for (var k = 0; k < 6 && !ok(mk(hi)); k++) hi *= 1.6;
    if (ok(mk(hi))) {
      lo = Math.max(lo, gNeed);
      for (var i = 0; i < 30 && hi - lo > 50; i++) { var mid = (lo + hi) / 2; if (ok(mk(mid))) hi = mid; else lo = mid; }
      var t = Math.ceil(hi / 100) * 100; need = mk(t); if (!ok(need)) need = mk(hi);
    }
  }
  var moneyShort = !need || need.total > offer.total;
  return { accept: false, ev: ev, ask: d, need: need, reasons: [['money', !moneyShort], ['guarantees', !gtdShort], ['length', lenOk], ['contender', contOk]] };
}
var REASON_TXT = { money: ['OK', 'Too low'], guarantees: ['OK', 'Not enough guaranteed'], length: ['OK', 'Wrong length'], contender: ['OK', 'Wants a contender'] };

// ---------- number arrows: instant, no full redraw, press-and-hold repeats ----------
var OFFER_STEP = { years: 1, total: 0.5, bonus: 0.5, gtd: 0.5 }, OFFER_MAX = { years: 7, total: 600, bonus: 300, gtd: 600 };
function setOfferField(k, v) {
  if (!UI.offer || isNaN(v)) return;
  UI.offer[k] = k === 'years' ? clamp(Math.round(v), 1, OFFER_MAX.years) : clamp(Math.round(v * 10) / 10, 0, OFFER_MAX[k]);
  UI.offerErr = null;
}
function stepOffer(k, dir) { if (!UI.offer) return null; setOfferField(k, UI.offer[k] + dir * OFFER_STEP[k]); return UI.offer[k]; }
function offerTerms(o) { return { years: o.years, total: Math.round(o.total * 1000), bonus: Math.round(o.bonus * 1000), gtd: Math.round(o.gtd * 1000) }; }
// the part of the offer dialog that changes with the numbers
function offerLiveHtml() {
  var o = UI.offer; if (!o) return '';
  var p = P(o.id), mode = o.mode, abbr = S.user, offer = offerTerms(o);
  var yrs = mode === 'extend' ? buildExtensionYears(p, offer) : Cap.buildContract(offer, S.year, p.exp);
  var v = offerVerdict(p, offer, abbr), ev = v.ev;
  var hitNow = (Cap.row({ years: yrs }, S.year) || { cap: 0 }).cap - (mode === 'extend' ? Cap.capHit(p, S.year) : 0);
  var mood = v.accept ? ['g', 'Likely to accept', 'var(--good)'] : ev.mood >= 0.93 ? ['w', 'Close', 'var(--warn)'] : ['b', 'Not close', 'var(--bad)'];
  var h = '';
  if (mode !== 'extend' && ev.lateFloor) h += '<p class="warnbox">Late market: he\'ll sign for ' + fmtM(ev.lateFloor) + ' a year or more (' + (S.phase === 'season' ? '12%' : '25%') + ' of his ask), the same prove-it terms AI teams get.</p>';
  if (mode === 'extend') h += '<p class="note">Extension starts ' + extensionStart() + '. Prorated bonus already on the books stays in its years.</p>';
  h += '<div class="mood"><span class="verdict ' + mood[0] + '">' + mood[1] + '</span><div class="bar"><i style="width:' + clamp(ev.mood * 80, 4, 100).toFixed(0) + '%;background:' + mood[2] + '"></i></div></div>';
  h += '<div class="notes">' + v.reasons.map(function (r) { return '<span class="' + (r[1] ? 'g' : 'b') + '">' + r[0] + (r[1] ? ' ✓' : ' ✗') + '</span>'; }).join('') + '</div>';
  h += '<h3 class="sec">Contract</h3><div class="tablewrap"><table class="dense"><thead><tr><th>Year</th><th class="r">Base</th><th class="r">Bonus</th><th class="r">Cap hit</th><th class="r hide-sm">Gtd</th><th class="r">Dead if cut</th></tr></thead><tbody>';
  var tmp = { years: yrs };
  yrs.filter(function (r) { return r.y >= S.year; }).forEach(function (r) {
    h += '<tr class="' + (r.void ? 'void' : '') + '"><td>' + r.y + (r.void ? ' (void)' : '') + '</td><td class="r">' + fmtM(r.base) + '</td><td class="r">' + fmtM(r.pro) + '</td><td class="r"><b>' + fmtM(r.cap) + '</b></td><td class="r hide-sm">' + fmtM(r.gtd) + '</td><td class="r">' + fmtM(Cap.releaseCost(tmp, r.y, false).dead[r.y] || 0) + '</td></tr>';
  });
  h += '</tbody></table></div><div class="kv" style="margin-top:12px"><span>Cap space after <em class="ap">approx.</em></span><b class="' + (space(abbr) - hitNow < 0 ? 'neg' : '') + '">' + fmtM(space(abbr) - hitNow) + '</b></div>';
  var fillShort = offerShortfall(p, mode, hitNow);
  if (fillShort > 0) h += '<p class="warnbox">This leaves you ' + fmtM(fillShort) + ' short of filling your roster (' + ROSTER_MAX + ' players at week 1).</p>';
  if (UI.offerErr) h += '<p class="badbox">' + esc(UI.offerErr) + '</p>';
  return h;
}
// update the inputs and the live part in place (the dialog itself is not rebuilt)
function refreshOffer(skipField) {
  if (typeof document === 'undefined' || !UI.offer) return;
  ['years', 'total', 'bonus', 'gtd'].forEach(function (k) {
    var el = document.querySelector('[data-field="' + k + '"]');
    if (el && k !== skipField) el.value = UI.offer[k];
    var dn = document.querySelector('.stp[data-step="' + k + '"][data-dir="-1"]'), up = document.querySelector('.stp[data-step="' + k + '"][data-dir="1"]');
    if (dn) dn.disabled = UI.offer[k] <= (k === 'years' ? 1 : 0);
    if (up) up.disabled = UI.offer[k] >= OFFER_MAX[k];
  });
  var live = document.getElementById('offer-live'); if (live) live.innerHTML = offerLiveHtml();
}
function stepperHtml(k, label, v) {
  return '<label>' + label + '<div class="stepper"><button type="button" class="stp" data-step="' + k + '" data-dir="-1" aria-label="Less ' + label.toLowerCase() + '"' + (v <= (k === 'years' ? 1 : 0) ? ' disabled' : '') + '>−</button>' +
    '<input type="number" inputmode="decimal" data-field="' + k + '" value="' + v + '" min="' + (k === 'years' ? 1 : 0) + '" max="' + OFFER_MAX[k] + '" step="' + (k === 'years' ? 1 : 0.1) + '">' +
    '<button type="button" class="stp" data-step="' + k + '" data-dir="1" aria-label="More ' + label.toLowerCase() + '"' + (v >= OFFER_MAX[k] ? ' disabled' : '') + '>+</button></div></label>';
}
var _hold = null;
function holdStop() { if (_hold) { clearTimeout(_hold.t); clearInterval(_hold.i); _hold = null; } }
function onStepperDown(e) {
  var b = e.target.closest && e.target.closest('.stp');
  if (!b || b.disabled || (e.button != null && e.button !== 0)) return;
  e.preventDefault(); holdStop();
  var k = b.getAttribute('data-step'), dir = +b.getAttribute('data-dir');
  var tick = function () { var before = UI.offer && UI.offer[k]; stepOffer(k, dir); refreshOffer(); if (UI.offer && UI.offer[k] === before) holdStop(); };
  tick();
  var n = 0;
  _hold = { t: setTimeout(function () { _hold.i = setInterval(function () { n++; tick(); if (n === 12 && _hold) { clearInterval(_hold.i); _hold.i = setInterval(tick, 45); } }, 90); }, 380) };
}
function onStepperKeyClick(e) {
  // keyboard activation (Enter / Space on a focused arrow) arrives as a click with no pointer
  var b = e.target.closest && e.target.closest('.stp');
  if (!b) return false;
  if (e.detail === 0 && !b.disabled) { stepOffer(b.getAttribute('data-step'), +b.getAttribute('data-dir')); refreshOffer(); }
  return true;
}

// ---------- result popups ----------
function resultModal(html) { var f = function () { return '<div class="result">' + html() + '</div>'; }; f.kind = 'dialog'; return f; }
function offerAcceptedHtml(p, offer, mode, wasRights) {
  var rows = (p.years || []).filter(function (r) { return r.y >= S.year; });
  var what = mode === 'extend' ? 'extension signed' : wasRights ? 're-signed' : 'signed with ' + TEAM[S.user].name;
  return '<span class="badge ok">✓ Accepted</span><div class="who">' + avatar(p, 64, { s: 28 }) + '<div><b>' + esc(p.name) + '</b><span>' + p.pos + ' · age ' + p.age + ' · ' + what + '</span></div></div>' +
    '<div class="ps-row res4"><div class="stat"><span>' + (mode === 'extend' ? 'Years added' : 'Years') + '</span><b>' + offer.years + '</b></div><div class="stat"><span>Total</span><b>' + fmtM(offer.total) + '</b></div><div class="stat"><span>Per year</span><b>' + fmtM(offer.total / offer.years) + '</b></div><div class="stat"><span>Guaranteed</span><b>' + fmtM(Math.max(offer.gtd, offer.bonus)) + '</b></div></div>' +
    '<div class="tablewrap" style="margin-top:12px"><table class="dense"><thead><tr><th>Year</th><th class="r">Base</th><th class="r">Bonus</th><th class="r">Cap hit</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr class="' + (r.void ? 'void' : '') + '"><td>' + r.y + (r.void ? ' (void)' : '') + '</td><td class="r">' + fmtM(r.base) + '</td><td class="r">' + fmtM(r.pro) + '</td><td class="r"><b>' + fmtM(r.cap) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
    '<div class="kv" style="margin-top:10px"><span>Cap space now <em class="ap">approx.</em></span><b class="' + (space(S.user) < 0 ? 'neg' : '') + '">' + fmtM(space(S.user)) + '</b></div><div class="btns end" style="margin-top:14px"><button class="btn pri" data-act="close">Done</button></div>';
}
function offerDeclinedHtml(p, offer, v) {
  var d = v.ask, n = v.need;
  var why = v.reasons.map(function (r) {
    var txt = r[1] ? 'OK' : r[0] === 'length' ? 'Wants about ' + plural(d.years, 'year') : REASON_TXT[r[0]][1];
    return '<li><b>' + r[0] + '</b><span class="' + (r[1] ? 'v' : 'bad') + '">' + txt + '</span></li>';
  }).join('');
  var take = n ? 'Roughly what it would take: <b>' + fmtM(n.total / n.years) + '/yr</b> over ' + plural(n.years, 'year') + ' (' + fmtM(n.total) + ' total) with about <b>' + fmtM(n.gtd) + '</b> guaranteed.' : 'He won\'t sign with you right now at any price.';
  return '<span class="badge no">✕ Declined</span><div class="who">' + avatar(p, 64, { s: 28 }) + '<div><b>' + esc(p.name) + '</b><span>You offered ' + plural(offer.years, 'year') + ', ' + fmtM(offer.total) + ' (' + fmtM(offer.total / offer.years) + '/yr), ' + fmtM(Math.max(offer.gtd, offer.bonus)) + ' guaranteed</span></div></div>' +
    '<ul class="why">' + why + '</ul><div class="take">' + take + '</div>' +
    '<div class="btns end" style="margin-top:16px"><button class="btn" data-act="offer-back">Back to the offer</button>' + (n ? '<button class="btn pri" data-act="offer-that">Offer that</button>' : '') + '</div>';
}
// Submit the offer in UI.offer. Opens the result popup (accepted or declined) unless the numbers are invalid
// or the deal can't be registered (cap, roster), which stay as an error inside the offer dialog.
function submitOffer() {
  var o = UI.offer, p = P(o.id);
  if (!(o.total > 0) || o.years < 1) { UI.offerErr = 'Enter a total and number of years.'; return; }
  if (o.bonus > o.total || o.gtd > o.total) { UI.offerErr = 'Bonus and guarantees can\'t exceed the total.'; return; }
  var offer = offerTerms(o); offer.gtd = Math.max(offer.gtd, offer.bonus);
  var ev = Market.evaluate(p, offer, offerCtx(p, S.user));
  if (!ev.accept) {
    p.rej = (p.rej || 0) + 1;                          // counted before the suggestion, so "Offer that" works
    var v = offerVerdict(p, offer, S.user);
    UI.lastOffer = { id: o.id, mode: o.mode, need: v.need };
    openModal(resultModal(function () { return offerDeclinedHtml(p, offer, v); }));
    return;
  }
  var wasRights = p.rights === S.user;
  var r = o.mode === 'extend' ? extend(p, offer) : sign(p, S.user, offer);
  if (!r.ok) { UI.offerErr = r.msg; return; }
  UI.offer = null; UI.lastOffer = null;
  openModal(resultModal(function () { return offerAcceptedHtml(p, offer, o.mode, wasRights); }));
}
function tradeAcceptedHtml(ai, gave, got) {
  var list = function (side) { return side.players.map(function (id) { var p = P(id); return '<div class="rowl p">' + avatar(p, 34, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + p.pos + ' · ' + p.age + '</small></span><span></span>' + ovrCell(p.ovr) + '</div>'; }).join('') +
    side.picks.map(function (id) { var k = S.picks.filter(function (x) { return x.id === id; })[0]; return k ? '<span class="ptok">' + pickLabel(k) + '</span>' : ''; }).join('') || '<p class="muted">Nothing</p>'; };
  return '<span class="badge ok">✓ Accepted</span><div class="who">' + tchip(teamOvr(ai)) + '<div><b>Trade with ' + esc(TEAM[ai].name) + '</b><span>Done. Your depth chart was updated.</span></div></div>' +
    '<div class="tgrid"><div><div class="lbl">You get</div>' + list(got) + '</div><div><div class="lbl">You send</div>' + list(gave) + '</div></div>' +
    '<div class="kv" style="margin-top:12px"><span>Your cap space now <em class="ap">approx.</em></span><b class="' + (space(S.user) < 0 ? 'neg' : '') + '">' + fmtM(space(S.user)) + '</b></div><div class="kv"><span>' + ai + ' cap space now <em class="ap">approx.</em></span><b>' + fmtM(space(ai)) + '</b></div>' +
    '<div class="btns end" style="margin-top:14px"><button class="btn pri" data-act="close">Done</button></div>';
}
function tradeDeclinedHtml(ai, ev, w) {
  var need = ev.give + 1500 + Math.abs(ev.give) * 0.06;
  var why = '<li><b>Value</b><span class="' + (ev.get >= need ? 'v' : 'bad') + '">' + ai + ' values your side at ' + fmtM(ev.get) + ' and wants about ' + fmtM(need) + '</span></li>';
  if (ev.msg) why += '<li><b>' + (ev.feasible ? 'Condition' : 'Blocked') + '</b><span class="bad">' + esc(ev.msg) + '</span></li>';
  var opts = w && w.options ? w.options : [];
  var take = !ev.feasible ? 'Fix what\'s blocking it first.' : opts.length ? 'What it would take: add <b>' + opts.map(function (o) { return esc(o.label); }).join('</b> or <b>') + '</b>.' : 'Nothing single on your side gets this done. Ask for less or take on salary.';
  return '<span class="badge no">✕ Declined</span><div class="who">' + tchip(teamOvr(ai)) + '<div><b>' + esc(TEAM[ai].name) + ' said no</b><span>Interest ' + Math.round(clamp(ev.ratio, 0, 1.2) * 100) + ' (100 gets it done)</span></div></div>' +
    '<ul class="why">' + why + '</ul><div class="take">' + take + '</div>' +
    '<div class="btns end" style="margin-top:16px"><button class="btn" data-act="close">Back to the deal</button>' + (ev.feasible && opts.length ? '<button class="btn pri" data-act="trade-add" data-kind="' + opts[0].kind + '" data-id="' + opts[0].id + '">Add ' + esc(opts[0].label) + '</button>' : '') + '</div>';
}
function proposeTrade() {
  var t = tradeState(), ai = t.ai, ev = aiTradeEval(ai, t.give, t.get);
  if (ev.accept) {
    var gave = { players: t.give.players.slice(), picks: t.give.picks.slice() }, got = { players: t.get.players.slice(), picks: t.get.picks.slice() };
    executeTrade(ai, t.give, t.get);
    UI.trade = { ai: ai, give: { players: [], picks: [] }, get: { players: [], picks: [] }, result: null };
    openModal(resultModal(function () { return tradeAcceptedHtml(ai, gave, got); }));
    return;
  }
  var w = ev.feasible ? whatWouldItTake(ai, t.give, t.get) : null;
  t.result = { ok: false, text: ev.msg || ai + ' turned it down.' };
  openModal(resultModal(function () { return tradeDeclinedHtml(ai, ev, w); }));
}

// ---------- Home dashboard (Computer) ----------
function dp(title, body, more, sub) { return '<section class="dp"><h3><span>' + title + (sub ? ' <small>' + sub + '</small>' : '') + '</span>' + (more || '') + '</h3>' + body + '</section>'; }
function moreBtn(label, act, data) { return '<button class="dmore" data-act="' + act + '"' + Object.keys(data || {}).map(function (k) { return ' data-' + k + '="' + data[k] + '"'; }).join('') + '>' + label + ' ›</button>'; }
function hubComputer() {
  var U = S.user, exp = expiring(), nextGame = nextGameOf(), lastYear = roster(U).filter(function (p) { return Cap.yearsLeft(p, S.year) === 1; });
  var ns = nextStep(exp, nextGame), team = T(U), capT = Cap.teamCap(team, S.year), dead = Cap.teamDead(team, S.year), free = capT - committed(U) - dead, wide = screenW() >= 1800;
  var next = '<section class="dp nextp' + (ns.bad ? ' bad' : '') + '">' + (ns.star ? avatar(ns.star, 96, { s: 36 }) : '<div class="bigwk">' + (ns.big || '') + '</div>') + '<div><div class="k">Next action</div><h4>' + ns.title + '</h4><p>' + ns.sub + '</p><div class="btns">' + ns.btn.replace(/class="btn pri"/g, 'class="btn pri sm"').replace(/class="btn"/g, 'class="btn sm"') + '</div></div></section>';
  var u = unitOvr(U);
  var cap = dp('Cap', '<div class="capnum' + (free < 0 ? ' neg' : '') + '">' + fmtM(free) + '</div><div class="muted small">space <em class="ap">approx.</em></div>' + capBar() +
    '<div class="kvc"><span>Dead money</span><b class="' + (dead ? 'neg' : '') + '">' + fmtM(dead) + '</b></div>' + roomLine().replace(/class="kv/g, 'class="kvc') +
    '<div class="kvc"><span>Roster</span><b>' + roster(U).length + ' / ' + rosterMax() + '</b></div><div class="kvc"><span>Team overall</span><b>' + teamOvr(U) + ' <small class="muted">off ' + u.off + ' · def ' + u.def + '</small></b></div>' +
    '<div class="kvc"><span>' + (S.year + 1) + ' space, projected <em class="ap">approx.</em></span><b>' + fmtM(space(U, S.year + 1)) + '</b></div>', moreBtn('Cap', 'view', { v: 'cap' }), capLabel());
  var td = todo(exp, lastYear, nextGame);
  var upnext = dp('Up next', td.length ? '<ul class="todo">' + td.slice(0, 6).join('') + '</ul>' : '<p class="muted">Nothing pressing. Press Continue when you\'re ready.</p>', S.quickSummary && S.quickSummary.year === S.year && S.phase === 'season' && S.week < 3 ? moreBtn('Offseason recap', 'recap') : '');
  var games = [];
  if (S.phase === 'season') for (var w = S.week; w < Math.min(WEEKS, S.week + (wide ? 8 : 6)); w++) games.push([w, S.schedule[w].filter(function (x) { return x.h === U || x.a === U; })[0]]);
  var upcoming = games.length ? dp('Upcoming', games.map(function (x) {
    if (!x[1]) return '<div class="rowl g"><span class="wkn">' + (x[0] + 1) + '</span><span class="muted">Bye</span><span></span><span></span></div>';
    var o = x[1].h === U ? x[1].a : x[1].h;
    return '<div class="rowl g"><span class="wkn">' + (x[0] + 1) + '</span><span class="nm">' + chip(o) + (x[1].h === U ? 'vs ' : 'at ') + esc(TEAM[o].name) + '<small>' + recStr(S.teams[o].rec) + '</small></span><span' + tipAttr(TEAM[o].name + ' · team overall ' + teamOvr(o)) + '>' + tchip(teamOvr(o)) + '</span><span class="r muted small">' + (x[1].h === U ? 'Home' : 'Away') + '</span></div>';
  }).join(''), moreBtn('Schedule', 'view', { v: 'schedule' }), S.year + ' schedule') : dp('The year ahead', '<ul class="todo">' + timeline(S.phase, S.week).map(function (x) { return '<li class="' + (x.state === 'now' ? 'bad0' : '') + '"><b>' + x.label + '</b> · ' + x.sub + '</li>'; }).join('') + '</ul>');
  var div = divisionStandings().filter(function (d) { return d.teams.indexOf(U) >= 0; })[0], sd = seeds(TEAM[U].conf);
  var stand = dp(TEAM[U].conf + ' ' + TEAM[U].div, '<table class="mini-t"><thead><tr><th>Team</th><th class="r">W-L</th><th class="r">PF</th><th class="r">PA</th><th class="r"' + tipAttr('Team overall\nPosition-weighted starters; stars count most') + '>OVR</th></tr></thead><tbody>' +
    div.teams.map(function (a) { var r = S.teams[a].rec; return '<tr class="' + (a === U ? 'me' : '') + '"><td>' + teamLink(a) + '</td><td class="r">' + recStr(r) + '</td><td class="r">' + r.pf + '</td><td class="r">' + r.pa + '</td><td class="r">' + teamOvr(a) + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<div class="lbl" style="margin:14px 0 6px">' + TEAM[U].conf + ' playoff picture</div><table class="mini-t"><tbody>' + sd.map(function (a, i) { return '<tr class="' + (a === U ? 'me' : '') + '"><td class="seed">' + (i + 1) + '</td><td>' + teamLink(a) + '</td><td class="r">' + recStr(S.teams[a].rec) + '</td></tr>'; }).join('') +
    (sd.indexOf(U) < 0 ? '<tr class="me"><td class="seed">–</td><td>' + teamLink(U) + '</td><td class="r">' + recStr(S.teams[U].rec) + '</td></tr>' : '') + '</tbody></table>', moreBtn('League', 'dest', { d: 'league' }));
  var top = roster(U).sort(byKey(function (p) { return p.ovr; }, true)).slice(0, 7);
  var players = dp('Top players', top.map(function (p) { return '<div class="rowl p click" data-act="player" data-id="' + p.id + '" role="button" tabindex="0"' + tipAttr(playerTip(p)) + '>' + avatar(p, 34, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + p.pos + ' · ' + p.age + ' · ' + potInfo(p).trait + '</small></span><span class="r small muted">' + fmtM(Cap.capHit(p, S.year)) + '</span>' + ovrCell(p.ovr) + '</div>'; }).join(''), moreBtn('Team', 'dest', { d: 'team' }));
  var el = extList(), extOpen = screenOpen('ext');
  var exts = dp('Extensions', el.length ? el.slice(0, 4).map(function (p) { var a = Market.demand(p, marketCap(), S.year); return '<div class="rowl xr">' + avatar(p, 34, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + p.pos + ' · ' + p.age + ' · asks ' + fmtM(a.apy) + '/yr</small></span>' + ovrCell(p.ovr) + (extOpen ? '<button class="btn sm acc" data-act="offer" data-id="' + p.id + '" data-mode="extend">Extend</button>' : '<span></span>') + '</div>'; }).join('') : '<p class="muted">Nobody is eligible right now.</p>', extOpen ? moreBtn('All', 'view', { v: 'ext' }) : '', plural(el.length, 'eligible player'));
  var news = dp('News', newsList(S.news.slice(0, wide ? 9 : 6)), moreBtn('All news', 'view', { v: 'news' }));
  var lead = function (k, label) { var l = S.players.filter(function (p) { return p.s && p.s[k]; }).sort(byKey(function (p) { return p.s[k]; }, true)).slice(0, wide ? 5 : 3); return l.length ? '<div class="lbl" style="margin:10px 0 4px">' + label + '</div>' + l.map(function (p) { return '<div class="rowl p click" data-act="player" data-id="' + p.id + '" role="button" tabindex="0">' + avatar(p, 28, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + (p.team || '') + '</small></span><span></span><b class="r">' + p.s[k] + '</b></div>'; }).join('') : ''; };
  var lb = lead('pyd', 'Passing yards') + lead('sk', 'Sacks') + lead('ryd', 'Receiving yards');
  var leaders = lb ? dp('League leaders', lb, moreBtn('Leaders', 'view', { v: 'leaders' })) : '';
  var cols = wide ? [[next, upnext, upcoming], [cap, players], [stand, exts], [news, leaders]] : [[next, upnext, upcoming, news], [cap, players, leaders], [stand, exts]];
  return '<div class="dash' + (wide ? ' c4' : '') + '">' + cols.map(function (c) { return '<div class="dcol">' + c.join('') + '</div>'; }).join('') + '</div>';
}

// ---------- Team: dense sortable table + docked player card (Computer) ----------
var TCOLS = [['name', 'Player'], ['pos', 'Pos'], ['age', 'Age', 'r'], ['ovr', 'OVR'], ['pot', 'POT'], ['dev', 'Dev'], ['cap', 'Cap hit', 'r'], ['yrs', 'Yrs', 'r'], ['slot', 'Slot']];
var TCOLS_WIDE = [['gtd', 'Gtd left', 'r'], ['dead', 'Dead if cut', 'r'], ['keys', 'Key ratings']];
var TCOL_TIP = { ovr: 'Overall rating', pot: 'Potential\nLetter grade and range; narrows as he plays', dev: 'Development trait\nHow fast he improves', cap: 'Cap hit this season', yrs: 'Contract years left, this one included', slot: 'Depth chart starting slot', gtd: 'Guaranteed money still owed', dead: 'Dead money if released before June 1', keys: 'Top position ratings' };
var DEV_ORDER = { Elite: 4, Fast: 3, Normal: 2, Slow: 1, Unknown: 0 };
function rosterComputer() {
  if (UI.ctab === 'cards') return rosterToggle(VIEWS._rosterPhone());
  var U = S.user, wide = screenW() >= 1800, slots = slotMap(U), all = roster(U).concat(reserve(U)), q = (UI.q || '').trim().toLowerCase();
  var ros = all.filter(function (p) { return inGroup(p, UI.rgroup) && (!q || p.name.toLowerCase().indexOf(q) >= 0); });
  var k = UI.tsort || 'ovr', dir = UI.tdir || -1;
  var val = { name: function (p) { return lastName(p.name); }, pos: function (p) { return POSITIONS.indexOf(p.pos); }, age: function (p) { return p.age; }, ovr: function (p) { return p.ovr; }, pot: function (p) { return p.pot; },
    dev: function (p) { return DEV_ORDER[potInfo(p).trait] || 0; }, cap: function (p) { return Cap.capHit(p, S.year); }, yrs: function (p) { return Cap.yearsLeft(p, S.year); }, slot: function (p) { return slots[p.id] ? POSITIONS.indexOf(p.pos) * 10 + (+slots[p.id].replace(/\D/g, '') || 1) : 999; },
    gtd: function (p) { return Cap.gtdLeft(p, S.year); }, dead: function (p) { return releasePreview(p, false).now; }, keys: function (p) { return p.ovr; } }[k] || function (p) { return p.ovr; };
  ros.sort(function (a, b) { var x = val(a), y = val(b), c = x > y ? 1 : x < y ? -1 : 0; if (typeof x === 'string') c = -c; return c ? c * dir : b.ovr - a.ovr; });
  UI._order = ros.map(function (p) { return p.id; });
  if (!UI.sel || UI._order.indexOf(UI.sel) < 0) UI.sel = UI._order[0] || null;
  var cols = TCOLS.concat(wide ? TCOLS_WIDE : []);
  var head = '<tr><th></th>' + cols.map(function (c) { return '<th class="' + (c[2] || '') + (k === c[0] ? ' sorted' + (dir > 0 ? ' up' : '') : '') + '" data-act="tsort" data-k="' + c[0] + '"' + (TCOL_TIP[c[0]] ? tipAttr(c[1] + '\n' + TCOL_TIP[c[0]]) : '') + ' aria-sort="' + (k === c[0] ? (dir > 0 ? 'ascending' : 'descending') : 'none') + '">' + c[1] + '</th>'; }).join('') + '</tr>';
  var rows = ros.map(function (p) {
    var pi = potInfo(p), n = Cap.yearsLeft(p, S.year);
    return '<tr class="' + (p.id === UI.sel ? 'sel' : '') + '" data-act="psel" data-id="' + p.id + '"><td>' + avatar(p, 30, { shield: false }) + '</td><td><span class="pn"' + tipAttr(playerTip(p)) + '>' + esc(p.name) + '</span>' + statusStr(p) + (extEligible(p) ? ' <span class="extag' + (extReason(p) === 'rookie' ? ' rk' : '') + '">Ext</span>' : '') + '</td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td><b>' + pi.grade + '</b> <span class="muted small">' + potRange(pi) + '</span></td><td>' + devBadge(p) + '</td>' +
      '<td class="r">' + fmtM(Cap.capHit(p, S.year)) + '</td><td class="r' + (n === 1 ? ' warnc' : '') + '">' + (n || '—') + '</td><td>' + (slots[p.id] ? '<span class="slot">' + slots[p.id] + '</span>' : '') + '</td>' +
      (wide ? '<td class="r">' + fmtM(Cap.gtdLeft(p, S.year)) + '</td><td class="r">' + fmtM(releasePreview(p, false).now) + '</td><td class="muted small">' + subList(p).slice(0, 3).map(function (s) { return s[0] + ' ' + s[1]; }).join(' · ') + '</td>' : '') + '</tr>';
  }).join('');
  var h = titleRow('Team', segs(TEAM_SCREENS, 'roster'), roster(U).length + ' players · ' + fmtM(committed(U)) + ' committed' + (top51(S.year) ? ' (top 51)' : '') + ' · ' + Object.keys(slots).length + ' starters');
  h += '<div class="toolbar2">' + RGROUPS.map(function (g) { return '<button class="fchip' + (UI.rgroup === g[0] ? ' on' : '') + '" data-act="rgroup" data-p="' + g[0] + '">' + g[1] + '</button>'; }).join('') +
    '<div class="segs"><button class="on" data-act="ctab" data-t="table" aria-pressed="true">Table</button><button data-act="ctab" data-t="cards" aria-pressed="false">Cards</button></div><input class="search" type="search" data-search="roster" placeholder="Find a player" value="' + esc(UI.q || '') + '" aria-label="Find a player"></div>';
  h += '<div class="teamgrid2"><div class="panel tablewrap"><table class="ttable"><thead>' + head + '</thead><tbody>' + (rows || '<tr><td colspan="12" class="muted">Nobody here.</td></tr>') + '</tbody></table></div>' +
    '<aside class="dock" style="' + teamVars(U) + '" aria-label="Player card">' + (UI.sel ? playerModal(UI.sel)() : '') + '</aside></div>';
  return h;
}
function rosterToggle(html) {
  return html.replace('<div class="filters">', '<div class="filters"><div class="segs ctab"><button data-act="ctab" data-t="table" aria-pressed="false">Table</button><button class="on" data-act="ctab" data-t="cards" aria-pressed="true">Cards</button></div>');
}

// ---------- Trade: both rosters and the deal at once (Computer) ----------
function tradeSide3(abbr, side, key, title) {
  var c = TEAM_COLORS[abbr], post = isPostJune(), f = (UI.tf || {})[key] || 'ALL', picks = picksOf(abbr);
  var ros = roster(abbr).filter(function (p) { return f === 'ALL' || (f === 'OFF' ? OFF.indexOf(p.pos) >= 0 : f === 'DEF' ? DEF.indexOf(p.pos) >= 0 : true); }).sort(byKey(function (p) { return p.ovr; }, true));
  var years = []; picks.forEach(function (k) { if (years.indexOf(k.year) < 0) years.push(k.year); });
  var pickSel = years.map(function (y) { var left = picks.filter(function (k) { return k.year === y && side.picks.indexOf(k.id) < 0; }); return left.length ? '<select class="ptok add" data-act="trade-pick" data-side="' + key + '" aria-label="Add a ' + y + ' pick"><option value="">+ ' + y + ' pick</option>' + left.map(function (k) { return '<option value="' + k.id + '">' + pickLabel(k) + '</option>'; }).join('') + '</select>' : ''; }).join('');
  return '<section class="side3"><div class="tside-h" style="--s1:' + (abbr === S.user ? 'var(--tc1)' : deepTeam(c[0])) + ';--s2:' + c[1] + '"><h3>' + title + '</h3><span>' + fmtM(space(abbr)) + ' space · OVR ' + teamOvr(abbr) + '</span></div>' +
    '<div class="toolbar2 tf">' + [['ALL', 'All'], ['OFF', 'Off'], ['DEF', 'Def']].map(function (x) { return '<button class="fchip' + (f === x[0] ? ' on' : '') + '" data-act="tfilter" data-side="' + key + '" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<span class="picks">' + pickSel + '</span></div>' +
    '<div class="scroll"><table class="ttable"><thead><tr><th></th><th></th><th>Player</th><th>Pos</th><th class="r">Age</th><th>OVR</th><th class="r"' + tipAttr('Cap if traded\nThe salary the receiving team takes on this season. It can differ from the cap hit on the Team screen because signing bonus already paid stays with the old team.') + '>Cap if traded</th><th class="r yrs">Yrs</th></tr></thead><tbody>' +
    ros.map(function (p) {
      var on = side.players.indexOf(p.id) >= 0;
      return '<tr class="' + (on ? 'sel' : '') + '" data-act="trade-toggle" data-side="' + key + '" data-kind="players" data-id="' + p.id + '" aria-pressed="' + on + '"><td><span class="cb">' + (on ? '✓' : '') + '</span></td><td>' + avatar(p, 26, { shield: false }) + '</td><td><span class="pn"' + tipAttr(playerTip(p)) + '>' + esc(p.name) + '</span></td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td class="r">' + fmtM(Cap.tradeCost(p, S.year, post).newHit) + '</td><td class="r yrs">' + Cap.yearsLeft(p, S.year) + '</td></tr>';
    }).join('') + '</tbody></table></div></section>';
}
function tradeComputer() {
  var tr = tradeState(), ai = tr.ai, ev = aiTradeEval(ai, tr.give, tr.get), post = isPostJune();
  var item = function (id, key) { var p = P(id); if (!p) return ''; return '<div class="tcard tc' + tier(dOvr(p.ovr)) + '">' + avatar(p, 40, { s: 22 }) + '<div class="pc-main"><div class="pc-name' + nameCls(p.name) + '">' + nameHtml(p.name) + '</div><div class="pc-meta"><b>' + p.pos + '</b> · ' + p.age + ' · ' + fmtM(Cap.tradeCost(p, S.year, post).newHit) + ' if traded</div></div><button class="rm" data-act="trade-toggle" data-side="' + key + '" data-kind="players" data-id="' + p.id + '" aria-label="Remove ' + esc(p.name) + '">✕</button></div>'; };
  var pick = function (id, key) { var k = S.picks.filter(function (x) { return x.id === id; })[0]; return k ? '<button class="ptok" data-act="trade-toggle" data-side="' + key + '" data-kind="picks" data-id="' + k.id + '" aria-label="Remove ' + pickLabel(k) + '">' + pickLabel(k) + ' <small>✕</small></button>' : ''; };
  var deal = '<div class="lbl">You send</div>' + (tr.give.players.length || tr.give.picks.length ? tr.give.players.map(function (id) { return item(id, 'give'); }).join('') + tr.give.picks.map(function (id) { return pick(id, 'give'); }).join('') : '<div class="empty">Tick players on the left</div>') +
    '<div class="lbl">' + ai + ' sends</div>' + (tr.get.players.length || tr.get.picks.length ? tr.get.players.map(function (id) { return item(id, 'get'); }).join('') + tr.get.picks.map(function (id) { return pick(id, 'get'); }).join('') : '<div class="empty">Tick players on the right</div>');
  return tradeHead(tr) + '<div class="trade3">' + tradeSide3(S.user, tr.give, 'give', 'You send') + '<section class="sum3">' + tradeMeterInner(tr, ev, deal) + '</section>' + tradeSide3(ai, tr.get, 'get', ai + ' send') + '</div>';
}

// ---------- the Computer versions take over these screens ----------
VIEWS._rosterPhone = VIEWS.roster; VIEWS._hubPhone = VIEWS.hub; VIEWS._tradePhone = VIEWS.trade;
VIEWS.hub = function () { return isComputer() ? hubComputer() : VIEWS._hubPhone(); };
VIEWS.roster = function () { return isComputer() ? rosterComputer() : VIEWS._rosterPhone(); };
VIEWS.trade = function () { return isComputer() ? tradeComputer() : VIEWS._tradePhone(); };
