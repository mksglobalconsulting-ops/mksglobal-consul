/* Contenu dynamique : événements, ressources, actualités, réseaux sociaux, notifications, photos.
   Source : api.php (publication instantanée depuis admin.html), sinon data/content.js (secours). */
(function () {
  'use strict';
  var WA = '237692274316';
  var TYPES = { formation: 'Formations', webinaire: 'Webinaires', atelier: 'Ateliers', conference: 'Conférences' };
  var ONE = { formation: 'Formation', webinaire: 'Webinaire', atelier: 'Atelier', conference: 'Conférence' };
  var EMPTY = { formation: 'Aucune formation n’est programmée pour le moment.', webinaire: 'Aucun webinaire n’est programmé pour le moment.',
    atelier: 'Aucun atelier n’est programmé pour le moment.', conference: 'Aucune conférence n’est programmée pour le moment.' };
  var CATS = { article: 'Articles', guide: 'Guides pratiques', modele: 'Modèles et outils' };
  var ICONS = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
    facebook: '<path d="M17 3h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-7M12 13a3 3 0 0 1 6 0v4"/>',
    tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2 4.2 5 4.4"/>'
  };
  var LABEL = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok' };
  var state = { ev: 'formation', res: null, more: false }, last = '', cbs = [], notifs = [], apiOk = null;
  var $ = function (s) { return document.querySelector(s); };
  function D() { return window.MKS_DATA || {}; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^(https?:\/\/|#|data\/|files\/|uploads\/|mailto:|tel:)/.test(u || '') ? esc(u) : ''; }
  function safeImg(u) { return /^(https?:\/\/|uploads\/|assets\/|files\/)[^\s"'()<>\\]+$/i.test(u || '') ? u : ''; }
  function img(cls, u, alt) { var s = safeImg(u); return s ? '<img class="' + cls + '" src="' + esc(s) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">' : ''; }
  function wa(msg) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg); }
  function fmtDate(iso) { var d = new Date(iso + 'T00:00:00'); return isNaN(d) ? esc(iso) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function money(p) { return p > 0 ? Number(p).toLocaleString('fr-FR') + ' FCFA' : 'Gratuit'; }
  function paragraphs(t) { return String(t || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join(''); }

  /* ---- événements ---- */
  function renderEvents() {
    var tabs = $('#ev-tabs'), panel = $('#ev-panel'); if (!tabs) return;
    var all = (D().events || []).filter(function (e) { return !e.date || e.date >= today(); });
    tabs.innerHTML = Object.keys(TYPES).map(function (k) {
      var n = all.filter(function (e) { return e.type === k; }).length;
      return '<button class="tab tab--s" role="tab" data-k="' + k + '" aria-selected="' + (k === state.ev) + '">' + TYPES[k] + (n ? '<span class="count">' + n + '</span>' : '') + '</button>';
    }).join('');
    var list = all.filter(function (e) { return e.type === state.ev; }).sort(function (a, b) { return (a.date || '9').localeCompare(b.date || '9'); });
    panel.innerHTML = list.length ? '<ul class="evlist">' + list.map(function (e) {
      var d = e.date ? new Date(e.date + 'T00:00:00') : null;
      var badge = d && !isNaN(d) ? '<div class="ev__date"><b>' + d.getDate() + '</b><span>' + d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') + '</span></div>' : '<div class="ev__date"><b>•</b><span>à venir</span></div>';
      var meta = [e.date ? fmtDate(e.date) : '', e.time ? esc(e.time) : '', e.place ? esc(e.place) : '', e.price ? esc(e.price) : ''].filter(Boolean).join(' · ');
      var href = safeUrl(e.link) || wa('Bonjour, je souhaite m’inscrire à : ' + e.title + (e.date ? ' (' + fmtDate(e.date) + ')' : ''));
      var im = img('ev__img', e.image, e.title);
      return '<li class="ev' + (im ? ' has-img' : '') + '">' + im + badge + '<div class="ev__body"><h3>' + esc(e.title) + '</h3>' + (meta ? '<p class="ev__meta">' + meta + '</p>' : '') +
        (e.description ? '<p>' + esc(e.description) + '</p>' : '') + '<a class="btn btn--sm" href="' + href + '" target="_blank" rel="noopener">S’inscrire</a></div></li>';
    }).join('') + '</ul>' : '<p class="empty">' + EMPTY[state.ev] + ' Revenez bientôt ou <a href="#contact">contactez-nous</a> pour être informé.</p>';
  }

  /* ---- ressources ---- */
  function renderResources() {
    var tabs = $('#res-tabs'), panel = $('#res-panel'); if (!tabs) return;
    var all = D().resources || [];
    if (!state.res) { state.res = Object.keys(CATS).filter(function (k) { return all.some(function (r) { return r.cat === k; }); })[0] || 'modele'; }
    tabs.innerHTML = Object.keys(CATS).map(function (k) {
      var n = all.filter(function (r) { return r.cat === k; }).length;
      return '<button class="tab tab--s" role="tab" data-k="' + k + '" aria-selected="' + (k === state.res) + '">' + CATS[k] + (n ? '<span class="count">' + n + '</span>' : '') + '</button>';
    }).join('');
    var list = all.filter(function (r) { return r.cat === state.res; });
    panel.innerHTML = list.length ? '<ul class="reslist">' + list.map(function (r) {
      var paid = r.price > 0, url = safeUrl(r.url), act;
      if (!paid) act = url ? '<a class="btn btn--sm" href="' + url + '" target="_blank" rel="noopener">Ouvrir</a>' : '';
      else act = '<a class="btn btn--sm" href="' + wa('Bonjour, je souhaite acquérir : ' + r.title + ' (' + money(r.price) + ')') + '" target="_blank" rel="noopener">Acheter l’accès</a>' +
        (r.lock ? '<button class="btn btn--sm btn--ghost" type="button" data-unlock="' + esc(r.id) + '">J’ai un code</button>' : '');
      return '<li class="res" data-id="' + esc(r.id) + '">' + img('res__img', r.image, r.title) +
        '<div class="res__top"><span class="res__tag">' + esc(r.tag || (CATS[r.cat] || '').replace(/s$/, '')) + '</span><span class="res__price' + (paid ? ' is-paid' : '') + '">' + money(r.price) + '</span></div>' +
        '<h3>' + esc(r.title) + '</h3><p>' + esc(r.description) + '</p><div class="res__act">' + act + '</div>' +
        (paid && r.lock ? '<form class="unlock" hidden><input type="password" placeholder="Code d’accès" autocomplete="off" aria-label="Code d’accès"><button class="btn btn--sm" type="submit">Débloquer</button><p class="unlock__msg" role="status"></p></form>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="empty">Aucun contenu dans cette catégorie pour le moment. De nouveaux documents seront ajoutés régulièrement.</p>';
  }
  function b64(u) { return Uint8Array.from(atob(u), function (c) { return c.charCodeAt(0); }); }
  function decrypt(lock, code) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(code.trim()), 'PBKDF2', false, ['deriveKey']).then(function (km) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(lock.salt), iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(lock.iv) }, key, b64(lock.data)); })
      .then(function (buf) { return new TextDecoder().decode(buf); });
  }
  function onResClick(e) {
    var tab = e.target.closest('.tab'), ub = e.target.closest('[data-unlock]');
    if (tab) { state.res = tab.dataset.k; renderResources(); return; }
    if (ub) { var f = ub.closest('.res').querySelector('.unlock'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
  }
  function onResSubmit(e) {
    var f = e.target.closest('.unlock'); if (!f) return;
    e.preventDefault();
    var id = f.closest('.res').dataset.id, r = (D().resources || []).filter(function (x) { return x.id === id; })[0], msg = f.querySelector('.unlock__msg');
    if (!window.crypto || !crypto.subtle) { msg.textContent = 'Ouvrez le site en https pour utiliser un code.'; return; }
    msg.textContent = 'Vérification…';
    decrypt(r.lock, f.querySelector('input').value).then(function (url) {
      var safe = safeUrl(url);
      msg.innerHTML = safe ? 'Code valide. <a href="' + safe + '" target="_blank" rel="noopener">Accéder au document</a>' : 'Lien invalide.';
    }).catch(function () { msg.textContent = 'Code incorrect.'; });
  }

  /* ---- actualités ---- */
  function renderNews() {
    var box = $('#news-list'); if (!box) return;
    var list = (D().news || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.added || '').localeCompare(a.added || ''); });
    if (!list.length) { box.innerHTML = '<p class="empty">Les actualités de Mksglobal Consulting seront publiées ici. Revenez bientôt !</p>'; return; }
    var shown = state.more ? list : list.slice(0, 5);
    box.innerHTML = '<ul class="newslist">' + shown.map(function (n) {
      var u = safeUrl(n.link), im = img('news__img', n.image, n.title);
      return '<li class="news' + (im ? ' has-img' : '') + '">' + im + '<div class="news__body"><time>' + (n.date ? fmtDate(n.date) : '') + '</time><h3>' + esc(n.title) + '</h3>' + paragraphs(n.text) +
        (u ? '<a class="more" href="' + u + '" target="_blank" rel="noopener">En savoir plus</a>' : '') + '</div></li>';
    }).join('') + '</ul>' + (list.length > 5 ? '<p class="cta"><button class="btn btn--ghost-d" type="button" id="newsMore">' + (state.more ? 'Voir moins' : 'Voir toutes les actualités (' + list.length + ')') + '</button></p>' : '');
  }

  /* ---- réseaux sociaux ---- */
  function renderSocials() {
    var s = D().socials || {};
    document.querySelectorAll('[data-socials]').forEach(function (box) {
      box.innerHTML = Object.keys(ICONS).filter(function (k) { return s[k]; }).map(function (k) {
        return '<a href="' + esc(s[k]) + '" target="_blank" rel="noopener" aria-label="' + LABEL[k] + '" title="' + LABEL[k] + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg></a>';
      }).join('');
    });
  }

  /* ---- photos : fond de l'entête et photo de profil (modifiables depuis admin.html) ---- */
  function renderSettings() {
    var s = D().settings || {};
    var mb = document.querySelector('.masthead__bg');
    if (mb) {
      var bg = safeImg(s.background);
      mb.style.backgroundImage = bg ? 'url("' + bg.replace(/["'()\\\s]/g, function (c) { return '%' + c.charCodeAt(0).toString(16); }) + '")' : '';
    }
    var pr = safeImg(s.profile);
    document.querySelectorAll('.brand__ring img, .footer__brand img').forEach(function (i) {
      if (!i.dataset.def) i.dataset.def = i.getAttribute('src');
      i.src = pr || i.dataset.def;
    });
    var fav = document.querySelector('link[rel="icon"]');
    if (fav) { if (!fav.dataset.def) fav.dataset.def = fav.getAttribute('href'); fav.href = pr || fav.dataset.def; }
  }

  /* ---- notifications (générées automatiquement depuis le contenu) ---- */
  function buildNotifs() {
    var d = D(), out = [];
    function t(x) { return Date.parse(x.added || '') || 0; }
    (d.notifications || []).forEach(function (n) { out.push({ id: n.id, title: n.title, message: n.message, date: n.date, link: n.link, t: t(n) }); });
    (d.events || []).forEach(function (e) { if (e.notify !== false) out.push({ id: 'evt-' + e.id, title: 'Nouveau : ' + e.title, message: (ONE[e.type] || 'Événement') + (e.date ? ' le ' + fmtDate(e.date) : ''), link: '#evenements', type: e.type, t: t(e) }); });
    (d.news || []).forEach(function (n) { if (n.notify !== false) out.push({ id: 'news-' + n.id, title: 'Actualité : ' + n.title, message: 'Lisez la dernière actualité de Mksglobal Consulting.', link: '#actualites', t: t(n) }); });
    (d.resources || []).forEach(function (r) { if (r.notify !== false) out.push({ id: 'res-' + r.id, title: 'Nouvelle ressource : ' + r.title, message: money(r.price), link: '#centre-ressources', t: t(r) }); });
    return out.sort(function (a, b) { return b.t - a.t; }).slice(0, 10);
  }

  function apply() {
    var sig = JSON.stringify(D());
    if (sig === last) return;
    last = sig;
    renderEvents(); renderResources(); renderNews(); renderSocials(); renderSettings();
    notifs = buildNotifs();
    cbs.forEach(function (f) { f(); });
  }

  /* Lecture : api.php en priorité (instantané), data/content.js en secours */
  function viaScript() {
    var s = document.createElement('script');
    s.src = 'data/content.js?t=' + Date.now();
    s.onload = function () { s.remove(); apply(); };
    s.onerror = function () { s.remove(); };
    document.head.appendChild(s);
  }
  function reload() {
    if (apiOk === false && location.protocol === 'file:') { viaScript(); return; }
    fetch('api.php?action=get&t=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !j.data) throw 0;
        apiOk = true; window.MKS_DATA = j.data; apply();
      })
      .catch(function () { apiOk = false; viaScript(); });
  }

  var evT = $('#ev-tabs'), resT = $('#res-tabs'), resP = $('#res-panel');
  if (evT) evT.addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) { state.ev = b.dataset.k; renderEvents(); } });
  if (resT) resT.addEventListener('click', onResClick);
  if (resP) { resP.addEventListener('click', onResClick); resP.addEventListener('submit', onResSubmit); }
  document.addEventListener('click', function (e) { if (e.target.id === 'newsMore') { state.more = !state.more; renderNews(); } });

  window.MKS = {
    notifications: function () { return notifs; },
    onChange: function (f) { cbs.push(f); },
    focusEvent: function (t) { if (TYPES[t]) { state.ev = t; renderEvents(); } }
  };
  apply();
  reload();
  setInterval(reload, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) reload(); });
})();
