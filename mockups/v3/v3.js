// v3 mockup: Computer layout (Home dashboard, Team table + docked card, Trade with both rosters), the layout
// switch, Extensions, and the offer / trade result popups. Real Patriots data; new display scales.
(function () {
  var Q = new URLSearchParams(location.search), SCREEN = Q.get('screen') || 'home', U = 'NE';
  // ---------- display scales (display only; the engine keeps its own numbers) ----------
  // Player: +4 up to 84, then compressed so the top raw rating (97) shows 99. Never reorders players.
  function dOvr(r) { return r <= 84 ? r + 4 : Math.min(99, 88 + Math.round((r - 84) * 11 / 13)); }
  var _shield = shield; shield = function (o, s) { return _shield(dOvr(o), s); };
  var _potInfo = potInfo; potInfo = function (p) { var i = _potInfo(p); return Object.assign({}, i, { lo: dOvr(i.lo), hi: dOvr(i.hi), exact: dOvr(i.lo) === dOvr(i.hi) }); };
  // Team: position-weighted starters, stars count more than depth; best ~92, average 80, worst ~70.
  var TW = { QB: [3.2], OT: [1.1, 1.0], EDGE: [1.1, 0.9], WR: [0.95, 0.8, 0.5], CB: [0.95, 0.8, 0.5], DL: [0.8, 0.6], IOL: [0.75, 0.65, 0.6], S: [0.65, 0.55], LB: [0.6, 0.45], TE: [0.6], RB: [0.45], K: [0.2], P: [0.12] };
  function tscore(a) { var num = 0, den = 0; Object.keys(TW).forEach(function (pos) { var s = starters(a, pos).slice().sort(byKey(function (p) { return p.ovr; }, true)); TW[pos].forEach(function (w, i) { var o = s[i] ? s[i].ovr : 50; num += w * Math.pow(Math.max(0, o - 55) / 44, 1.7); den += w; }); }); return num / den; }
  var TS = null;
  function calib() { var sc = TEAMS.map(function (t) { return tscore(t.abbr); }), m = sc.reduce(function (s, x) { return s + x; }, 0) / 32, sd = Math.sqrt(sc.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / 32); TS = { m: m, sd: sd, zmax: (Math.max.apply(null, sc) - m) / sd, zmin: (Math.min.apply(null, sc) - m) / sd }; }
  function tOvr(a) { var z = (tscore(a) - TS.m) / TS.sd; return Math.round(clamp(80 + (z >= 0 ? z * 12 / TS.zmax : z * 10 / -TS.zmin), 60, 99)); }
  function tchip(o) { return '<span class="tovr t' + tier(o) + '">' + o + '</span>'; }
  function ovrCell(o) { var d = dOvr(o); return '<span class="ovr t' + tier(d) + '">' + d + '</span>'; }

  var W1920 = innerWidth >= 1800;
  document.body.className = 'computer' + (W1920 ? ' w1920' : '');
  var GEAR = '<button class="gear" aria-label="Settings"><svg viewBox="0 0 24 24"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>';
  function shell(dest, body, overlay) {
    UI.view = dest === 'team' ? 'roster' : dest === 'moves' ? 'fa' : dest === 'league' ? 'standings' : 'hub';
    var bar = barHtml().replace(/OVR \d+/, 'OVR ' + tOvr(U)).replace('<button class="cont"', GEAR + '<button class="cont"');
    return '<div class="app" style="' + teamVars(U) + '">' + bar + progHtml() + '<main>' + body + '</main>' + (overlay || '') + '</div>';
  }

  // ---------- Home dashboard ----------
  function home(withPop) {
    var nextG = nextGameOf(), opp = nextG ? (nextG.h === U ? nextG.a : nextG.h) : null;
    var team = T(U), capT = Cap.teamCap(team, S.year), dead = Cap.teamDead(team, S.year), free = capT - committed(U) - dead;
    var next = '<section class="dp nextp"><div class="bigwk">Wk ' + (S.week + 1) + '<small>' + (nextG.h === U ? 'home' : 'away') + '</small></div><div><div class="k">Next action</div><h4>' + (nextG.h === U ? 'vs ' : 'at ') + esc(TEAM[opp].name) + '</h4>' +
      '<p>' + TEAM[opp].abbr + ' ' + recStr(S.teams[opp].rec) + ', team OVR ' + tOvr(opp) + ' · yours ' + tOvr(U) + '. Continue plays the week.</p><div class="btns"><button class="btn pri sm">Continue › Sim week ' + (S.week + 1) + '</button><button class="btn sm">Depth chart</button></div></div></section>';
    var cap = '<section class="dp"><h3>Cap <small>' + capLabel() + '</small></h3><div class="capnum">' + fmtM(free) + '</div><div class="muted small">space approx.</div>' + capBar() +
      '<div class="kvc"><span>Dead money</span><b>' + fmtM(dead) + '</b></div><div class="kvc"><span>' + (S.year + 1) + ' space, projected <em class="ap">approx.</em></span><b>' + fmtM(space(U, S.year + 1)) + '</b></div>' +
      '<div class="kvc"><span>Expiring after ' + S.year + '</span><b>' + roster(U).filter(function (p) { return Cap.yearsLeft(p, S.year) === 1; }).length + ' players</b></div></section>';
    var td = todo([], roster(U).filter(function (p) { return Cap.yearsLeft(p, S.year) === 1; }), nextG).map(function (li) { return li.replace(/(\d+) players are in the last year of their deal:/, '<b>$1 players</b> are in the last year of their deal:').replace(/(last year of their deal:.*)<\/li>$/, '$1 <button class="btn acc sm" style="margin-left:6px">Extend ›</button></li>'); });
    var upnext = '<section class="dp"><h3>Up next</h3><ul class="todo">' + td.join('') + '</ul></section>';
    var games = []; for (var w = S.week; w < Math.min(WEEKS, S.week + 6); w++) { var g = S.schedule[w].filter(function (x) { return x.h === U || x.a === U; })[0]; games.push([w, g]); }
    var upcoming = '<section class="dp"><h3>Upcoming <small>' + S.year + ' schedule</small></h3>' + games.map(function (x) {
      if (!x[1]) return '<div class="rowl g"><span class="wkn">' + (x[0] + 1) + '</span><span class="muted">Bye</span><span></span><span></span></div>';
      var o = x[1].h === U ? x[1].a : x[1].h; return '<div class="rowl g"><span class="wkn">' + (x[0] + 1) + '</span><span class="nm">' + chip(o) + (x[1].h === U ? 'vs ' : 'at ') + esc(TEAM[o].name) + '<small>' + recStr(S.teams[o].rec) + '</small></span>' + tchip(tOvr(o)) + '<span class="r muted small">' + (x[1].h === U ? 'Home' : 'Away') + '</span></div>';
    }).join('') + '</section>';
    var div = divisionStandings().filter(function (d) { return d.teams.indexOf(U) >= 0; })[0], seedsA = seeds(TEAM[U].conf);
    var stand = '<section class="dp"><h3>' + TEAM[U].conf + ' ' + TEAM[U].div + ' <button class="dmore">League ›</button></h3><table class="mini-t"><thead><tr><th>Team</th><th class="r">W-L</th><th class="r">PF</th><th class="r">PA</th><th class="r">OVR</th></tr></thead><tbody>' +
      div.teams.map(function (a) { var r = S.teams[a].rec; return '<tr class="' + (a === U ? 'me' : '') + '"><td>' + teamLink(a) + '</td><td class="r">' + recStr(r) + '</td><td class="r">' + r.pf + '</td><td class="r">' + r.pa + '</td><td class="r">' + tOvr(a) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="lbl" style="margin:14px 0 6px">' + TEAM[U].conf + ' playoff picture</div><table class="mini-t"><tbody>' + seedsA.map(function (a, i) { return '<tr class="' + (a === U ? 'me' : '') + '"><td class="seed">' + (i + 1) + '</td><td>' + teamLink(a) + '</td><td class="r">' + recStr(S.teams[a].rec) + '</td></tr>'; }).join('') +
      (seedsA.indexOf(U) < 0 ? '<tr class="me"><td class="seed">–</td><td>' + teamLink(U) + '</td><td class="r">' + recStr(S.teams[U].rec) + '</td></tr>' : '') + '</tbody></table></section>';
    var top = roster(U).sort(byKey(function (p) { return p.ovr; }, true)).slice(0, 7);
    var players = '<section class="dp"><h3>Top players <button class="dmore">Team ›</button></h3>' + top.map(function (p) { return '<div class="rowl p">' + avatar(p, 34, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + p.pos + ' · ' + p.age + ' · ' + potInfo(p).trait + '</small></span><span class="r small muted">' + fmtM(Cap.capHit(p, S.year)) + '</span>' + ovrCell(p.ovr) + '</div>'; }).join('') + '</section>';
    var ext = extEligible(), exts = '<section class="dp"><h3>Extensions <small>' + ext.length + ' eligible</small> <button class="dmore">Moves ›</button></h3>' + ext.slice(0, 4).map(function (p) { var a = Market.demand(p, marketCap(), S.year); return '<div class="rowl xr">' + avatar(p, 34, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + p.pos + ' · ' + p.age + ' · asks ' + fmtM(a.apy) + '/yr</small></span>' + ovrCell(p.ovr) + '<button class="btn sm acc">Extend</button></div>'; }).join('') + '</section>';
    var news = '<section class="dp"><h3>News</h3>' + newsList(S.news.slice(0, W1920 ? 9 : 6)) + '</section>';
    var lead = function (k, label) { var l = S.players.filter(function (p) { return p.s && p.s[k]; }).sort(byKey(function (p) { return p.s[k]; }, true)).slice(0, 5); return '<div class="lbl" style="margin:10px 0 4px">' + label + '</div>' + l.map(function (p) { return '<div class="rowl p">' + avatar(p, 28, { shield: false }) + '<span class="nm">' + esc(p.name) + '<small>' + (p.team || '') + '</small></span><span></span><b class="r">' + p.s[k] + '</b></div>'; }).join(''); };
    var leaders = '<section class="dp"><h3>League leaders <button class="dmore">League ›</button></h3>' + lead('pyd', 'Passing yards') + lead('sk', 'Sacks') + lead('ryd', 'Receiving yards') + '</section>';
    var cols = W1920 ? [[next, upnext, upcoming], [cap, players], [stand, exts], [news, leaders]] : [[next, upnext, upcoming], [cap, players], [stand, exts, news]];
    var h = '<div class="dash' + (W1920 ? ' c4' : '') + '">' + cols.map(function (c) { return '<div class="dcol">' + c.join('') + '</div>'; }).join('') + '</div>';
    var pop = withPop ? '<div class="pop"><h4>Settings</h4><div class="lbl">Layout</div><div class="segs"><button class="on">Auto</button><button>Computer</button><button>Phone</button></div>' +
      '<p>Auto uses the Computer layout on screens at least 1100 px wide and the Phone layout below that. This screen: Computer. Your choice is remembered on this device.</p>' +
      '<div class="lbl">Save</div><div class="btns"><button class="btn sm">Export save</button><button class="btn sm">Import save</button></div></div>' : '';
    return shell('home', h, pop);
  }

  // ---------- Team: table + docked card ----------
  var GROUPS = ['QB', 'RB', 'WR', 'TE', 'OT', 'IOL', 'EDGE', 'DL', 'LB', 'CB', 'S', 'K', 'P', 'LS'];
  function team() {
    var ros = roster(U), slots = slotMap(U), sel = S.players.filter(function (p) { return p.name === 'Drake Maye'; })[0];
    var cols = '<tr><th></th><th>Player</th><th>Pos</th><th class="r">Age</th><th class="sorted">OVR</th><th>POT</th><th>Dev</th><th class="r">Cap hit</th><th class="r">Yrs</th><th>Slot</th>' + (W1920 ? '<th class="r">Gtd left</th><th class="r">Dead if cut</th><th>Key ratings</th>' : '') + '</tr>';
    var rows = ros.slice().sort(byKey(function (p) { return p.ovr; }, true)).map(function (p) {
      var pi = potInfo(p), subs = subList(p).slice(0, 3);
      return '<tr class="' + (p === sel ? 'sel' : '') + '"><td>' + avatar(p, 30, { shield: false }) + '</td><td><span class="pn">' + esc(p.name) + '</span></td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td><b>' + pi.grade + '</b> <span class="muted small">' + potRange(pi) + '</span></td><td>' + devBadge(p) + '</td>' +
        '<td class="r">' + fmtM(Cap.capHit(p, S.year)) + '</td><td class="r ' + (Cap.yearsLeft(p, S.year) === 1 ? 'warnc' : '') + '">' + Cap.yearsLeft(p, S.year) + '</td><td>' + (slots[p.id] ? '<span class="slot">' + slots[p.id] + '</span>' : '') + '</td>' +
        (W1920 ? '<td class="r">' + fmtM(Cap.gtdLeft(p, S.year)) + '</td><td class="r">' + fmtM(releasePreview(p, false).now) + '</td><td class="muted small">' + subs.map(function (s) { return s[0] + ' ' + s[1]; }).join(' · ') + '</td>' : '') + '</tr>';
    }).join('');
    UI.ptab = 'overview';
    var card = playerModal(sel.id)();
    var h = titleRow('Team', segs(TEAM_SCREENS, 'roster'), ros.length + ' players · ' + fmtM(committed(U)) + ' committed · ' + Object.keys(slotMap(U)).length + ' starters') +
      '<div class="toolbar2">' + ['All', 'Offense', 'Defense', 'Special teams', 'Final year'].map(function (f, i) { return '<button class="fchip' + (i ? '' : ' on') + '">' + f + '</button>'; }).join('') +
      '<div class="segs" style="margin-left:12px"><button class="on">Table</button><button>Cards</button></div><input class="search" placeholder="Find a player"></div>' +
      '<div class="teamgrid2"><div class="panel" style="position:relative"><table class="ttable"><thead>' + cols + '</thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tip" style="left:300px;top:142px"><b>' + esc(sel.name) + ' · OVR ' + dOvr(sel.ovr) + '</b><br>Potential ' + potInfo(sel).grade + ' (' + potRange(potInfo(sel)) + '), Elite dev.<br>Arm ' + sel.sub.arm + ' · Accuracy ' + sel.sub.acc + ' · Mobility ' + sel.sub.mob + '</div></div>' +
      '<aside class="dock" style="' + teamVars(U) + '">' + card + '</aside></div>';
    return shell('team', h);
  }

  // ---------- Trade: both rosters + summary ----------
  function tradeSide(abbr, sel, title) {
    var c = TEAM_COLORS[abbr], ros = roster(abbr).sort(byKey(function (p) { return p.ovr; }, true));
    return '<section class="side3"><div class="tside-h" style="--s1:' + (abbr === U ? 'var(--tc1)' : c[0]) + ';--s2:' + c[1] + '"><h3>' + title + '</h3><span>' + fmtM(space(abbr)) + ' space · OVR ' + tOvr(abbr) + '</span></div>' +
      '<div class="toolbar2" style="padding:8px 10px 0">' + ['All', 'Off', 'Def'].map(function (f, i) { return '<button class="fchip' + (i ? '' : ' on') + '" style="padding:6px 10px;font-size:13px">' + f + '</button>'; }).join('') + '<span class="muted small" style="margin-left:auto">+ picks ▾</span></div>' +
      '<div class="scroll"><table class="ttable"><thead><tr><th></th><th></th><th>Player</th><th>Pos</th><th class="r">Age</th><th class="sorted">OVR</th><th class="r">Cap hit</th><th class="r">Yrs</th></tr></thead><tbody>' +
      ros.map(function (p) { var on = sel.indexOf(p.id) >= 0; return '<tr class="' + (on ? 'sel' : '') + '"><td><span class="cb">' + (on ? '✓' : '') + '</span></td><td>' + avatar(p, 26, { shield: false }) + '</td><td><span class="pn">' + esc(p.name) + '</span></td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td class="r">' + fmtM(Cap.tradeCost(p, S.year, isPostJune()).newHit) + '</td><td class="r">' + Cap.yearsLeft(p, S.year) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function tradeDeal() {
    var target = S.players.filter(function (p) { return p.name === 'Garrett Wilson'; })[0], ai = target.team;
    var give = { players: roster(U).filter(function (p) { return p.name === 'Carlton Davis'; }).map(function (p) { return p.id; }), picks: picksOf(U).filter(function (k) { return k.year === S.year + 1 && k.round === 2; }).map(function (k) { return k.id; }) };
    return { ai: ai, give: give, get: { players: [target.id], picks: [] } };
  }
  function trade(bad) {
    var t = tradeDeal(); if (bad) { t.give.picks = []; t.give.players = roster(U).filter(function (p) { return p.name === 'Tommy DeVito'; }).map(function (p) { return p.id; }); }
    var ev = aiTradeEval(t.ai, t.give, t.get), st = ev.accept ? ['g', 'They would accept'] : ev.ratio > 0.85 ? ['w', 'Close: add a little'] : ['b', 'Not interested yet'];
    var A = Math.PI, pt = function (f, r) { var a = A - A * f; return [(100 + (r || 80) * Math.cos(a)).toFixed(1), (96 - (r || 80) * Math.sin(a)).toFixed(1)]; }, pct = clamp(ev.ratio, 0, 1.2) / 1.2;
    var col = st[0] === 'g' ? 'var(--good)' : st[0] === 'w' ? 'var(--warn)' : 'var(--bad)';
    var gauge = '<svg class="gauge" viewBox="0 0 200 112"><path d="M ' + pt(0).join(' ') + ' A 80 80 0 0 1 ' + pt(1).join(' ') + '" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="16"/><path d="M ' + pt(0).join(' ') + ' A 80 80 0 0 1 ' + pt(Math.max(.01, pct)).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="16"/><text x="100" y="94" text-anchor="middle" fill="#fff" style="font:800 38px var(--display)">' + Math.round(ev.ratio * 100) + '</text><text x="100" y="110" text-anchor="middle" fill="#9aa7ba" style="font:600 10px Inter;letter-spacing:.1em">INTEREST</text></svg>';
    var item = function (id) { var p = P(id); return '<div class="tcard">' + avatar(p, 40, { s: 22 }) + '<div class="pc-main"><div class="pc-name">' + nameHtml(p.name) + '</div><div class="pc-meta"><b>' + p.pos + '</b> · ' + p.age + ' · ' + fmtM(Cap.tradeCost(p, S.year, isPostJune()).newHit) + '</div></div></div>'; };
    var pick = function (id) { var k = S.picks.filter(function (x) { return x.id === id; })[0]; return '<span class="ptok">' + pickLabel(k) + '</span>'; };
    var sum = '<section class="sum3">' + gauge + '<div class="verdict ' + st[0] + '" style="text-align:center">' + st[1] + '</div><p class="why" style="text-align:center">' + t.ai + ' values your side at ' + fmtM(ev.get) + ' vs ' + fmtM(ev.give) + '.</p>' +
      '<div class="lbl">You send</div>' + t.give.players.map(item).join('') + t.give.picks.map(pick).join('') + '<div class="lbl">' + t.ai + ' sends</div>' + t.get.players.map(item).join('') +
      '<div class="caps"><div class="stat"><span>Your cap after</span><b>' + fmtM(space(U) + ev.capUser) + '</b></div><div class="stat"><span>' + t.ai + ' cap after</span><b>' + fmtM(space(t.ai) + ev.capAI) + '</b></div></div>' +
      '<div class="row2"><button class="btn pri">Propose trade</button><div class="kebab"><button>•••</button></div></div></section>';
    var h = titleRow('Moves', segs(['fa', 'trade'], 'trade'), 'Trades close after week ' + TRADE_DEADLINE_WEEK + ' · ' + plural(TRADE_DEADLINE_WEEK - S.week, 'week') + ' left') +
      '<div class="partner"><label class="pick-team" style="--ptc1:' + TEAM_COLORS[t.ai][0] + '"><b>' + t.ai + '</b><span>' + esc(TEAM[t.ai].name) + ' · OVR ' + tOvr(t.ai) + ' · ' + fmtM(space(t.ai)) + ' space</span><span class="car">▾</span></label><div class="teamstrip">' +
      TEAMS.filter(function (x) { return x.abbr !== U; }).map(function (x) { return '<button class="' + (x.abbr === t.ai ? 'on' : '') + '" style="--c:' + TEAM_COLORS[x.abbr][0] + '">' + x.abbr + '</button>'; }).join('') + '</div></div>' +
      '<div class="trade3">' + tradeSide(U, t.give.players, 'You send') + sum + tradeSide(t.ai, t.get.players, t.ai + ' send') + '</div>';
    return { html: h, ev: ev, t: t };
  }
  function tradeResult() {
    var r = trade(true), w = whatWouldItTake(r.t.ai, r.t.give, r.t.get), tg = P(r.t.get.players[0]), gv = P(r.t.give.players[0]);
    var pop = '<div class="overlay"><div class="sheet narrow rise"><div class="result"><span class="badge no">✕ Declined</span><div class="who">' + avatar(tg, 64, { s: 28 }) + '<div><b>' + esc(tg.name) + ' for ' + esc(gv.name) + '</b><span>' + r.t.ai + ' interest ' + Math.round(r.ev.ratio * 100) + ' of 100 needed</span></div></div>' +
      '<ul class="why"><li><b>Value</b><span class="x">' + r.t.ai + ' values your side at ' + fmtM(r.ev.get) + ', needs ' + fmtM(r.ev.give) + '</span></li>' + (r.ev.msg ? '<li><b>Note</b><span>' + esc(r.ev.msg) + '</span></li>' : '') + '</ul>' +
      '<div class="take">What it would take: ' + (w.options && w.options.length ? 'add <b>' + w.options.slice(0, 2).map(function (o) { return o.label; }).join('</b> or <b>') + '</b>' : 'a better player or a first-round pick') + '.</div>' +
      '<div class="btns end" style="margin-top:16px"><button class="btn">Back to the deal</button><button class="btn pri">Add it and propose</button></div></div></div></div>';
    return { html: r.html, pop: pop };
  }

  // ---------- Extensions ----------
  function extEligible() {
    return roster(U).filter(function (p) {
      var left = Cap.yearsLeft(p, S.year), rookie = p.draft && p.draft[1] && p.signed === p.draft[0];
      return left === 1 || (rookie && p.exp >= 3 && left <= 2);
    }).sort(byKey(function (p) { return p.ovr; }, true));
  }
  function extensions() {
    var list = extEligible();
    var h = titleRow('Moves', segs(['fa', 'ext'].map(function (x) { return x; }), 'ext').replace('>ext<', '>Extensions<').replace('data-v="ext"', 'data-v="ext"'), plural(list.length, 'player') + ' eligible · open all year except during the draft') +
      '<section class="panel"><table class="ttable extable"><thead><tr><th></th><th>Player</th><th>Pos</th><th class="r">Age</th><th class="sorted">OVR</th><th>POT</th><th>Why</th><th class="r">Current deal</th><th class="r">Asking</th><th></th></tr></thead><tbody>' +
      list.map(function (p) {
        var a = Market.demand(p, marketCap(), S.year), pi = potInfo(p), left = Cap.yearsLeft(p, S.year), rk = left !== 1;
        return '<tr><td>' + avatar(p, 30, { shield: false }) + '</td><td><span class="pn">' + esc(p.name) + '</span><small class="ph">' + p.pos + ' · ' + p.age + ' · ' + (rk ? 'rookie deal' : 'final year') + '</small></td><td>' + p.pos + '</td><td class="r">' + p.age + '</td><td>' + ovrCell(p.ovr) + '</td><td><b>' + pi.grade + '</b> <span class="muted small">' + potRange(pi) + '</span></td>' +
          '<td>' + (rk ? '<span class="extag rk">Rookie deal, 3 seasons in</span>' : '<span class="extag">Final year</span>') + '</td><td class="r">' + fmtM(Cap.capHit(p, S.year)) + ' <span class="muted small">· ' + plural(left, 'yr') + ' left</span></td>' +
          '<td class="r ask"><b>' + fmtM(a.apy) + '/yr</b><small>' + plural(a.years, 'yr') + ' · ' + fmtM(a.gtd) + ' gtd</small></td><td class="r"><button class="btn acc sm">Extend</button></td></tr>';
      }).join('') + '</tbody></table></section>';
    return h;
  }
  SCREEN_LABEL.ext = 'Extensions';
  // offer result: real evaluation of an extension offer for a Patriots final-year player
  function offerResult(accept) {
    var p = extEligible().filter(function (q) { return Cap.yearsLeft(q, S.year) === 1 && q.ovr >= 70; })[0] || extEligible()[0];
    var d = Market.demand(p, marketCap(), S.year), mk = function (m, gm) { return { years: d.years, total: Math.round(d.apy * d.years * m), bonus: Math.round(d.gtd * 0.5 * gm), gtd: Math.round(d.gtd * gm) }; };
    var offer = accept ? mk(1.02, 1) : mk(0.78, 0.6), ev = Market.evaluate(p, offer, offerCtx(p, U));
    if (accept) {
      var yrs = buildExtensionYears(p, offer);
      return '<div class="overlay"><div class="sheet narrow rise"><div class="result"><span class="badge ok">✓ Accepted</span><div class="who">' + avatar(p, 64, { s: 28 }) + '<div><b>' + esc(p.name) + '</b><span>' + p.pos + ' · age ' + p.age + ' · extension signed</span></div></div>' +
        '<div class="ps-row res4"><div class="stat"><span>Years added</span><b>' + offer.years + '</b></div><div class="stat"><span>Total</span><b>' + fmtM(offer.total) + '</b></div><div class="stat"><span>Per year</span><b>' + fmtM(offer.total / offer.years) + '</b></div><div class="stat"><span>Guaranteed</span><b>' + fmtM(offer.gtd) + '</b></div></div>' +
        '<table class="dense" style="margin-top:12px"><thead><tr><th>Year</th><th class="r">Base</th><th class="r">Bonus</th><th class="r">Cap hit</th></tr></thead><tbody>' + yrs.filter(function (r) { return r.y >= S.year; }).map(function (r) { return '<tr><td>' + r.y + '</td><td class="r">' + fmtM(r.base) + '</td><td class="r">' + fmtM(r.pro) + '</td><td class="r"><b>' + fmtM(r.cap) + '</b></td></tr>'; }).join('') + '</tbody></table>' +
        '<div class="kv" style="margin-top:10px"><span>Cap space after <em class="ap">approx.</em></span><b>' + fmtM(space(U) - ((yrs.filter(function (r) { return r.y === S.year; })[0] || { cap: 0 }).cap - Cap.capHit(p, S.year))) + '</b></div><div class="btns end" style="margin-top:14px"><button class="btn pri">Done</button></div></div></div></div>';
    }
    // roughly what it would take: the smallest total (same years and guarantee share) he accepts
    var lo = 0.5, hi = 2;
    for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (Market.evaluate(p, mk(mid, Math.max(0.6, mid)), offerCtx(p, U)).accept) hi = mid; else lo = mid; }
    var need = mk(hi, Math.max(0.6, hi));
    return '<div class="overlay"><div class="sheet narrow rise"><div class="result"><span class="badge no">✕ Declined</span><div class="who">' + avatar(p, 64, { s: 28 }) + '<div><b>' + esc(p.name) + '</b><span>You offered ' + plural(offer.years, 'year') + ', ' + fmtM(offer.total) + ' (' + fmtM(offer.total / offer.years) + '/yr), ' + fmtM(offer.gtd) + ' guaranteed</span></div></div>' +
      '<ul class="why">' + ev.notes.map(function (n) { return '<li><b>' + n.k + '</b><span class="' + (n.good ? 'v' : 'bad') + '">' + (n.good ? 'OK' : n.k === 'money' ? 'Too low' : n.k === 'guarantees' ? 'Not enough guaranteed' : n.k === 'length' ? 'Wrong length' : 'Not appealing') + '</span></li>'; }).join('') + '</ul>' +
      '<div class="take">Roughly what it would take: <b>' + fmtM(need.total / need.years) + '/yr</b> over ' + plural(need.years, 'year') + ' (' + fmtM(need.total) + ' total) with about <b>' + fmtM(need.gtd) + '</b> guaranteed.</div>' +
      '<div class="btns end" style="margin-top:16px"><button class="btn">Close</button><button class="btn pri">Offer that</button></div></div></div></div>';
  }

  function go(data, mode) {
    window.DATA = window.DATA || data; newGame(data, U, mode === 'week1' ? 7 : 42, mode); reindex(); calib();
    var html;
    if (SCREEN === 'team') html = team();
    else if (SCREEN === 'trade') html = shell('moves', trade(false).html);
    else if (SCREEN === 'trade-result') { var tr = tradeResult(); html = shell('moves', tr.html, tr.pop); }
    else if (SCREEN === 'settings') html = home(true);
    else if (SCREEN === 'extensions') html = shell('moves', extensions());
    else if (SCREEN === 'offer-accepted') html = shell('moves', extensions(), offerResult(true));
    else if (SCREEN === 'offer-declined') html = shell('moves', extensions(), offerResult(false));
    else html = home(false);
    if (innerWidth < 760) document.body.className = '';
    document.getElementById('app').innerHTML = html;
    // report the team scale for the summary
    window.TEAM_SCALE = TEAMS.map(function (t) { return [t.abbr, tOvr(t.abbr), teamRating(t.abbr).ovr]; }).sort(function (a, b) { return b[1] - a[1]; });
    document.fonts.ready.then(function () { setTimeout(function () { var ov = document.querySelector('.overlay .sheet'); document.title = 'H:' + Math.max(document.documentElement.scrollHeight, ov ? ov.offsetHeight + 120 : 0); }, 300); });
  }
  var week1 = SCREEN === 'trade' || SCREEN === 'trade-result';
  Promise.all([fetch('../../src/data.json').then(function (r) { return r.json(); }), week1 ? fetch('../../src/data_w1.json').then(function (r) { return r.json(); }) : null]).then(function (a) {
    window.DATA = a[0]; go(week1 ? a[1] : a[0], week1 ? 'week1' : 'current');
  });
})();
