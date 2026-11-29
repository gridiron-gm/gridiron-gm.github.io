// UI behaviour added with the Computer layout: display scales (display only), number arrows, offer and trade
// result popups (reasons and "what it would take" from one evaluation), Extensions, and both layouts rendering.
// Run: node tests/ui.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console, Math, Date, JSON }; vm.createContext(ctx);
for (const f of fs.readdirSync(path.join(__dirname, '../src/js')).sort())
  if (/^(00|05|10|20|30|40|50|55|6\d)-/.test(f)) vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js', f), 'utf8').replace(/^if \(typeof module.*$/m, ''), ctx, { filename: f });
ctx.DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data.json'), 'utf8'));
const run = c => vm.runInContext(c, ctx);
let pass = 0, fail = 0;
const ok = (l, c, extra) => { if (c) pass++; else { fail++; console.log('  FAIL', l, extra || ''); } };
const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

run('newGame(DATA, "NE", 42, "current"); reindex();');

// ---------- 1. display scales ----------
const map = run('(function(){ var o = []; for (var r = 30; r <= 99; r++) o.push(dOvr(r)); return o; })()');
ok('player scale never reverses order (non-decreasing) and tops out at 99', map.every((v, i) => i === 0 || v >= map[i - 1]) && Math.max(...map) === 99);
const st = run('(function(){ var a = []; TEAMS.forEach(function (t) { POSITIONS.forEach(function (pos) { starters(t.abbr, pos).forEach(function (p) { a.push(dOvr(p.ovr)); }); }); }); return a; })()');
const avgStarter = st.reduce((s, x) => s + x, 0) / st.length;
ok(`average starter shows about 80 (${avgStarter.toFixed(1)})`, avgStarter >= 78.5 && avgStarter <= 81.5);
const n99 = run('S.players.filter(function(p){ return p.team && dOvr(p.ovr) === 99; }).length');
ok(`99 stays rare (${n99} players)`, n99 >= 1 && n99 <= 5);
const teams = run('TEAMS.map(function (t) { return [t.abbr, teamOvr(t.abbr)]; }).sort(function (a, b) { return b[1] - a[1]; })');
const tavg = teams.reduce((s, x) => s + x[1], 0) / 32;
console.log('  team overalls: top ' + teams.slice(0, 5).map(t => t.join(' ')).join(', ') + ' · bottom ' + teams.slice(-5).map(t => t.join(' ')).join(', ') + ' · average ' + tavg.toFixed(1));
ok('best team 90-93', teams[0][1] >= 90 && teams[0][1] <= 93);
ok('worst team 68-72', teams[31][1] >= 68 && teams[31][1] <= 72);
ok(`average team 80-82 (${tavg.toFixed(1)})`, tavg >= 79.5 && tavg <= 82.5);
// the team scale is a monotone view of position-weighted starters; the engine's own rating is untouched
ok('engine teamRating is unchanged by the display scale', run('typeof teamRating("NE").ovr') === 'number' && run('teamRating("NE").ovr') < 82);

// rendering every screen in both layouts changes nothing the engine uses
const snap = () => run('JSON.stringify({ p: S.players, t: S.teams, k: S.picks, n: S.news.length, r: RNG.s })');
const before = snap();
for (const lay of ['phone', 'computer']) {
  run(`UI.forceLayout = "${lay}"`);
  for (const v of ['hub', 'roster', 'depth', 'cap', 'fa', 'trade', 'ext', 'standings', 'schedule', 'leaders', 'news']) {
    let html = '', err = null;
    try { html = run(`(UI.view = "${v}", VIEWS["${v}"]())`); } catch (e) { err = e.message; }
    ok(`${lay}: ${v} renders`, !err && html.length > 100, err);
    ok(`${lay}: ${v} has no keyboard hints`, !/\b(press (enter|esc|space|c)|keyboard|shortcut|hotkey|arrow keys)\b/i.test(strip(html)));
  }
}
ok('rendering both layouts leaves the game state exactly as it was', snap() === before);
run('UI.forceLayout = "computer"');
ok('computer Home is a dashboard (next action, cap, up next, upcoming, standings, players, extensions, news)', ['Next action', 'Cap', 'Up next', 'Upcoming', 'playoff picture', 'Top players', 'Extensions', 'News'].every(k => strip(run('VIEWS.hub()')).includes(k)));
const rost = run('(UI.view = "roster", VIEWS.roster())');
ok('computer Team is a table with avatar, name, pos, age, OVR, POT, dev, cap hit, years, slot', ['Player', 'Pos', 'Age', 'OVR', 'POT', 'Dev', 'Cap hit', 'Yrs', 'Slot'].every(k => rost.includes('>' + k + '<')) && /<table class="ttable">/.test(rost));
ok('computer Team keeps the player card docked beside the table', /<aside class="dock"/.test(rost) && /ps-hero/.test(rost));
run('UI.tsort = "age"; UI.tdir = 1;');
const ages = run('(VIEWS.roster(), UI._order.map(function (id) { return P(id).age; }))');
ok('clicking a column sorts the table (age, youngest first)', ages.every((a, i) => i === 0 || a >= ages[i - 1]));
run('UI.tsort = null; UI.tdir = null; UI.ctab = "cards";');
ok('Cards option shows the card view', /class="pcard/.test(run('VIEWS.roster()')));
run('UI.ctab = "table";');
const trade = run('(UI.view = "trade", VIEWS.trade())');
ok('computer Trade shows both rosters and the deal summary at once', (trade.match(/class="side3"/g) || []).length === 2 && /class="sum3"/.test(trade));
ok('trade column is "Cap if traded" with an explanation', /Cap if traded/.test(trade) && /receiving team takes on/.test(trade));
run('UI.forceLayout = "phone"');
ok('phone trade also says cap if traded', /receiving team takes on/.test(run('VIEWS.trade()')));

// ---------- 2. number arrows ----------
const ext0 = run('extList()[0].id');
run(`UI.offer = null; openModal(offerModal("${ext0}", "extend"));`);
for (const [k, step] of [['years', 1], ['total', 0.5], ['bonus', 0.5], ['gtd', 0.5]]) {
  if (k === 'years') run('UI.offer.years = 1');
  const seq = run(`(function(){ var o = []; for (var i = 0; i < 6; i++) o.push(stepOffer("${k}", 1)); return o; })()`);
  const start = seq[0] - step;
  ok(`${k}: every up-arrow click (6 rapid clicks) adds ${step}`, seq.every((v, i) => Math.abs(v - (start + step * (i + 1))) < 1e-9), JSON.stringify(seq));
  const down = run(`(function(){ var o = []; for (var i = 0; i < 3; i++) o.push(stepOffer("${k}", -1)); return o; })()`);
  ok(`${k}: every down-arrow click takes ${step} off`, down.every((v, i) => Math.abs(v - (seq[5] - step * (i + 1))) < 1e-9), JSON.stringify(down));
}
ok('years never go below 1 or above 7', run('(UI.offer.years = 1, stepOffer("years", -1))') === 1 && run('(UI.offer.years = 7, stepOffer("years", 1))') === 7);
ok('money never goes below 0', run('(UI.offer.bonus = 0.2, stepOffer("bonus", -1))') === 0);
const liveA = run('(UI.offer.years = 3, UI.offer.total = 30, UI.offer.bonus = 6, UI.offer.gtd = 12, offerLiveHtml())');
const liveB = run('(stepOffer("total", 1), offerLiveHtml())');
ok('the live part of the dialog follows each click (contract table changes)', liveA !== liveB && /\$30\.5M|30\.5/.test(run('UI.offer.total + ""')));
ok('the offer dialog has arrows for years, total, bonus and guaranteed', ['years', 'total', 'bonus', 'gtd'].every(k => new RegExp('data-step="' + k + '" data-dir="-1"').test(run('UI.modal()')) && new RegExp('data-step="' + k + '" data-dir="1"').test(run('UI.modal()'))));

// ---------- 3. offer result popups ----------
const extId = run('extList().filter(function(p){ return Cap.yearsLeft(p, S.year) === 1; })[0].id');
run(`UI.offer = null; openModal(offerModal("${extId}", "extend")); UI.offer.total = +(UI.offer.total * 0.4).toFixed(1); UI.offer.gtd = +(UI.offer.gtd * 0.3).toFixed(1); UI.offer.bonus = Math.min(UI.offer.bonus, UI.offer.gtd); submitOffer();`);
const dec = strip(run('UI.modal()'));
ok('a rejected extension shows a Declined popup with reasons and what it would take', /Declined/.test(dec) && /money/i.test(dec) && /what it would take/i.test(dec), dec.slice(0, 200));
ok('"Offer that" gets it done', (run('(function(){ var n = UI.lastOffer.need, l = UI.lastOffer; UI.offer = { id: l.id, mode: l.mode, years: n.years, total: n.total / 1000, bonus: n.bonus / 1000, gtd: n.gtd / 1000 }; submitOffer(); return UI.modal(); })()').indexOf('Accepted') >= 0));
ok('an accepted offer shows the final contract summary', /Accepted/.test(strip(run('UI.modal()'))) && /Cap hit/.test(run('UI.modal()')) && /Per year/.test(run('UI.modal()')));
const fa = run('freeAgents().filter(function(p){ return p.ovr >= 60 && Market.demand(p, marketCap(), S.year).apy < 2000; }).sort(byKey(function(p){ return p.ovr; }, true))[0].id');
run('(function(){ var c = roster("NE").sort(byKey(function(p){ return Cap.capHit(p, S.year); }))[0]; release(c, false); })()');
run(`UI.offer = null; openModal(offerModal("${fa}", "sign")); UI.offer.total = +(UI.offer.total * 1.3).toFixed(1); UI.offer.gtd = +(UI.offer.gtd * 1.3).toFixed(1); submitOffer();`);
ok('a free-agent signing at a strong price shows Accepted', /Accepted/.test(strip(run('UI.modal ? UI.modal() : ""'))), run('UI.offerErr'));

// ---------- 4. reasons and suggestion always agree ----------
// For many players, lengths and offer levels: a suggestion is never below the rejected offer, money is "too low"
// exactly when more money is needed, and the suggestion is accepted by the same evaluation.
const cons = run(`(function () {
  var out = { n: 0, bad: [] }, list = S.players.filter(function (p) { return p.team && !p.prospect; }).slice(0, 400);
  list.forEach(function (p, i) {
    var d = Market.demand(p, marketCap(), S.year);
    [0.45, 0.7, 0.85, 0.95].forEach(function (m) {
      [d.years, Math.max(1, d.years - 2), Math.min(7, d.years + 2)].forEach(function (yrs) {
        var total = Math.round(d.apy * yrs * m), gtd = Math.round(d.gtd / d.years * yrs * (i % 2 ? m : 0.4)), offer = { years: yrs, total: total, bonus: Math.round(gtd / 2), gtd: gtd };
        var v = offerVerdict(p, offer, S.user); if (v.accept) return;
        out.n++;
        var money = v.reasons.filter(function (r) { return r[0] === 'money'; })[0][1];
        if (!v.need) return;
        if (v.need.total < offer.total) out.bad.push(p.name + ' suggestion below offer');
        if (!money && !(v.need.total > offer.total)) out.bad.push(p.name + ' money too low but no more money needed');
        if (money && v.need.total > offer.total) out.bad.push(p.name + ' money OK but more money suggested');
        if (!Market.evaluate(p, v.need, offerCtx(p, S.user)).accept) out.bad.push(p.name + ' suggestion not accepted');
        if (v.need.years !== yrs) out.bad.push(p.name + ' suggestion changed the length');
      });
    });
  });
  return out; })()`);
ok(`declined offers: reasons and suggestion agree (${cons.n} declined offers checked)`, cons.n > 200 && cons.bad.length === 0, cons.bad.slice(0, 5).join('; '));
// the Byard case from the mockup: offered more per year than the suggestion while money was "too low"
const byard = run(`(function () {
  var p = S.players.filter(function (q) { return q.name === 'Kevin Byard'; })[0], d = Market.demand(p, marketCap(), S.year);
  var offer = { years: d.years, total: Math.round(d.apy * d.years * 0.78), bonus: Math.round(d.gtd * 0.3), gtd: Math.round(d.gtd * 0.6) };
  var v = offerVerdict(p, offer, S.user); return { accept: v.accept, money: v.reasons[0][1], apy: offer.total / offer.years, need: v.need ? v.need.total / v.need.years : null };
})()`);
ok('Byard-style offer: if declined, the suggestion per year is never below what was offered', byard.accept || byard.need >= byard.apy, JSON.stringify(byard));

// ---------- 5. trade result popups ----------
run('UI.offer = null; UI.modal = null;');
const w1 = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data_w1.json'), 'utf8'));
ctx.W1 = w1; run('newGame(W1, "NE", 7, "week1"); reindex(); UI.trade = null;');
run(`(function(){ var t = tradeState(), w = S.players.filter(function(p){ return p.name === 'Garrett Wilson'; })[0]; t.ai = w.team; t.get.players = [w.id]; t.give.players = roster('NE').filter(function(p){ return p.name === 'Tommy DeVito'; }).map(function(p){ return p.id; }); })()`);
run('proposeTrade()');
const td = strip(run('UI.modal()'));
ok('a rejected trade shows a Declined popup with the reason and what it would take', /Declined/.test(td) && /values your side/.test(td) && /would take|Nothing single|Fix what/.test(td), td.slice(0, 200));
run(`(function(){ var t = tradeState(); t.give.players = []; t.give.picks = []; t.get.players = []; var r = roster(t.ai).sort(byKey(function(p){ return p.ovr; }))[0]; t.get.players = [r.id]; t.give.players = roster('NE').sort(byKey(function(p){ return p.ovr; })).slice(0, 1).map(function(p){ return p.id; }); t.give.picks = picksOf('NE').filter(function(k){ return k.round === 1; }).slice(0, 1).map(function(k){ return k.id; }); })()`);
run('proposeTrade()');
ok('an accepted trade shows an Accepted popup listing both sides', /Accepted/.test(strip(run('UI.modal()'))) && /You get/.test(strip(run('UI.modal()'))) && /You send/.test(strip(run('UI.modal()'))), strip(run('UI.modal()')).slice(0, 300));

// ---------- 6. Extensions ----------
run('newGame(DATA, "NE", 42, "current"); reindex(); UI.modal = null; UI.offer = null;');
const want = run(`roster("NE").concat(reserve("NE")).filter(function (p) {
  var left = Cap.yearsLeft(p, S.year), rookie = p.draft && p.draft[1] && p.signed === p.draft[0];
  return left === 1 || (rookie && p.exp >= 3 && left >= 1 && left <= 2); }).map(function (p) { return p.id; }).sort()`);
const got = run('extList().map(function (p) { return p.id; }).sort()');
ok(`Extensions lists exactly the final-year players and 3rd-season rookie deals (${got.length})`, JSON.stringify(want) === JSON.stringify(got) && got.length > 0);
const exHtml = run('VIEWS.ext()');
ok('every listed player has rating, age, current deal, asking price and an Extend button', got.every(id => exHtml.includes('data-id="' + id + '" data-mode="extend"')) && /Current deal/.test(exHtml) && /Asking/.test(exHtml));
ok('nobody with 2+ years left on a veteran deal is listed', run('extList().every(function (p) { return Cap.yearsLeft(p, S.year) === 1 || (p.draft && p.signed === p.draft[0]); })'));
const notElig = run('roster("NE").filter(function (p) { return !extEligible(p); })[0].id');
ok('Extend shows on eligible players\' cards and not on others', run(`playerActions(P("${got[0]}"))[0][1]`) === 'offer' && !run(`playerActions(P("${notElig}")).some(function (a) { return a[2] && a[2].mode === "extend"; })`));
ok('Home "Up next" links to Extensions', /data-v="ext"/.test(run('(UI.forceLayout = "phone", VIEWS.hub())')));
ok('Extensions are closed during the draft', !run('screenOpen("ext", "draft", 0)') && run('screenOpen("ext", "resign", 0)') && run('screenOpen("ext", "playoffs", 18)'));

// ---------- 7. player card: one row per season ----------
const dup = run(`S.players.filter(function (p) { return p.team && p.s && p.s.g; }).slice(0, 300).filter(function (p) {
  UI.ptab = 'overview'; var h = playerModal(p.id)(); var m = h.match(/<table class="dense seasons"><tbody>(.*?)<\\/tbody>/); if (!m) return false;
  var ys = (m[1].match(/<tr><td>(\\d{4})<\\/td>/g) || []).map(function (x) { return x.replace(/\\D/g, ''); }); return ys.length !== new Set(ys).size; }).map(function (p) { return p.name; })`);
ok('Recent seasons never shows the same year twice', dup.length === 0, dup.slice(0, 5).join(', '));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
