(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------------------------------------------------------------- sidebar
  var nav = $('#nav');
  var KEY = 'kb-open-parts';
  var stored = {};
  try { stored = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) { stored = {}; }
  $$('details.part', nav).forEach(function (d) {
    var id = d.dataset.part;
    if (stored[id] === true) d.open = true;
    if (stored[id] === false && !$('a.cur', d)) d.open = false;
    d.addEventListener('toggle', function () {
      stored[id] = d.open;
      try { sessionStorage.setItem(KEY, JSON.stringify(stored)); } catch (e) { /* ignore */ }
    });
  });
  var cur = $('a.cur', nav);
  if (cur) {
    var r = cur.getBoundingClientRect(), nr = nav.getBoundingClientRect();
    if (r.top < nr.top || r.bottom > nr.bottom) nav.scrollTop += r.top - nr.top - nr.height / 3;
  }
  $('#menu-btn').addEventListener('click', function () { document.body.classList.toggle('menu-open'); });
  $('#shade').addEventListener('click', function () { document.body.classList.remove('menu-open'); });

  // ---------------------------------------------------------------- table of contents highlight
  var tocLinks = $$('.toc a');
  if (tocLinks.length) {
    var targets = tocLinks.map(function (a) { return document.getElementById(decodeURIComponent(a.hash.slice(1))); });
    var ticking = false;
    var spy = function () {
      ticking = false;
      var on = -1;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i] && targets[i].getBoundingClientRect().top <= 90) on = i;
      }
      tocLinks.forEach(function (a, i) { a.classList.toggle('on', i === on); });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    spy();
  }

  // ---------------------------------------------------------------- search
  var q = $('#q'), box = $('#results'), loaded = false, loading = false, sel = -1;
  function load(cb) {
    if (loaded) return cb();
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = 'assets/search-index.js';
    s.onload = function () {
      window.SEARCH_INDEX.forEach(function (e) { e.l = (e.t + ' ' + e.s + ' ' + e.x).toLowerCase(); });
      loaded = true; cb();
    };
    document.head.appendChild(s);
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mark(text, terms) {
    var out = esc(text);
    terms.forEach(function (t) {
      out = out.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>');
    });
    return out;
  }
  function run() {
    var terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) { box.hidden = true; return; }
    var hits = [];
    window.SEARCH_INDEX.forEach(function (e) {
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], p = e.l.indexOf(t);
        if (p < 0) return;
        score += 1;
        if (e.t.toLowerCase().indexOf(t) >= 0) score += 6;
        if (e.s.toLowerCase().indexOf(t) >= 0) score += 4;
        score += Math.min(3, e.l.split(t).length - 1) * 0.5;
      }
      hits.push([score, e]);
    });
    hits.sort(function (a, b) { return b[0] - a[0]; });
    sel = -1;
    if (!hits.length) { box.innerHTML = '<div class="none">No result</div>'; box.hidden = false; return; }
    box.innerHTML = hits.slice(0, 40).map(function (h) {
      var e = h[1], low = e.x.toLowerCase(), p = low.indexOf(terms[0]);
      var from = Math.max(0, p - 60), snip = (from ? '… ' : '') + e.x.slice(from, from + 170) + '…';
      return '<a href="' + e.p + '.html' + (e.a ? '#' + e.a : '') + '"><span class="r-t">' + mark(e.t, terms) + '</span>' +
        (e.s ? ' <span class="r-s">› ' + mark(e.s, terms) + '</span>' : '') +
        '<span class="r-x">' + mark(snip, terms) + '</span></a>';
    }).join('');
    box.hidden = false;
  }
  var timer;
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { load(run); }, 90); });
  q.addEventListener('focus', function () { load(function () { if (q.value.trim()) run(); }); });
  q.addEventListener('keydown', function (ev) {
    var items = $$('a', box);
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!items.length) return;
      sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach(function (a, i) { a.classList.toggle('sel', i === sel); });
      items[sel].scrollIntoView({ block: 'nearest' });
    } else if (ev.key === 'Enter' && items.length) {
      location.href = items[Math.max(sel, 0)].href;
    } else if (ev.key === 'Escape') {
      q.value = ''; box.hidden = true; q.blur();
    }
  });
  document.addEventListener('click', function (ev) { if (!ev.target.closest('.search')) box.hidden = true; });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); q.focus(); }
  });

  // ---------------------------------------------------------------- figure zoom
  var lb = $('#lightbox'), lbBody = $('.lb-body', lb);
  document.addEventListener('click', function (ev) {
    var svg = ev.target.closest('figure.fig svg.dg');
    if (svg && !lb.contains(svg)) {
      var c = svg.cloneNode(true);
      c.removeAttribute('style'); c.removeAttribute('width'); c.removeAttribute('height');
      var w = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || 800;
      lb.style.setProperty('--lbw', Math.round(w * 1.9) + 'px');
      lbBody.innerHTML = ''; lbBody.appendChild(c); lb.hidden = false; lb.scrollTop = 0;
      return;
    }
    if (ev.target.closest('#lightbox')) lb.hidden = true;
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') lb.hidden = true; });

  // ---------------------------------------------------------------- table filter (index of names)
  var f = $('#symfilter');
  if (f) {
    var rows = $$('#symtable tbody tr').map(function (tr) { return [tr, tr.textContent.toLowerCase()]; });
    f.addEventListener('input', function () {
      var terms = f.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      rows.forEach(function (r) {
        r[0].hidden = !terms.every(function (t) { return r[1].indexOf(t) >= 0; });
      });
    });
  }
})();
