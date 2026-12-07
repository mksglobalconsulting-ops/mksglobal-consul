(function () {
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('nav');
  var ddBtn = document.querySelector('.dd__btn');
  var ddMenu = document.getElementById('dd-menu');

  function setDropdown(open) {
    ddMenu.classList.toggle('is-open', open);
    ddBtn.setAttribute('aria-expanded', open);
  }

  ddBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    setDropdown(!ddMenu.classList.contains('is-open'));
  });
  document.addEventListener('click', function (e) {
    if (!ddMenu.contains(e.target)) setDropdown(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { setDropdown(false); ddBtn.focus(); }
  });

  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') {
      nav.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      setDropdown(false);
    }
  });

  /* Onglets des services */
  var tabs = [].slice.call(document.querySelectorAll('#services .tab'));
  var panels = [].slice.call(document.querySelectorAll('#services .panel'));

  function updateRail(panel) {
    var track = panel.querySelector('.rail__track');
    var prev = panel.querySelector('[data-dir="-1"]');
    var next = panel.querySelector('[data-dir="1"]');
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  }

  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      var on = p.id === tab.getAttribute('aria-controls');
      p.hidden = !on;
      if (on) updateRail(p);
    });
    if (focus) tab.focus();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (n) { e.preventDefault(); selectTab(n, true); }
    });
  });

  panels.forEach(function (panel) {
    var track = panel.querySelector('.rail__track');
    panel.querySelectorAll('.rail__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        track.scrollBy({ left: Number(btn.dataset.dir) * track.clientWidth * 0.8, behavior: 'smooth' });
      });
    });
    track.addEventListener('scroll', function () { updateRail(panel); }, { passive: true });
    panel.querySelectorAll('.chip__head').forEach(function (head) {
      head.addEventListener('click', function () {
        head.setAttribute('aria-expanded', head.getAttribute('aria-expanded') !== 'true');
      });
    });
  });
  window.addEventListener('resize', function () {
    panels.forEach(function (p) { if (!p.hidden) updateRail(p); });
  });
  updateRail(panels[0]);

  /* Barre du haut : reste visible, fond ajouté au défilement */
  var topbar = document.querySelector('.topbar');
  var foot = document.querySelector('.footer');
  var mast = document.querySelector('.masthead');
  function onScroll() {
    topbar.classList.toggle('is-scrolled', window.scrollY > 24);
    /* texte sombre dès que la photo de l'entête est passée sous la barre (la barre reste transparente) */
    topbar.classList.toggle('on-light', !!mast && mast.getBoundingClientRect().bottom < topbar.offsetHeight + 30);
    topbar.classList.toggle('on-dark', !!foot && foot.getBoundingClientRect().top < 60);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Notifications : alimentées automatiquement par le contenu (js/content.js) */
  var bellBtn = document.querySelector('.bell__btn');
  var notif = document.getElementById('notif');
  var list = document.getElementById('notif-list');
  var badge = document.querySelector('.bell__badge');
  var dot = document.querySelector('.notif-dot');
  var items = [], seen = [], loaded = false;
  try { seen = JSON.parse(localStorage.getItem('mks_seen') || '[]'); } catch (e) {}
  function saveSeen() { try { localStorage.setItem('mks_seen', JSON.stringify(seen)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function unreadCount() { return items.filter(function (n) { return seen.indexOf(n.id) < 0; }).length; }
  function render() {
    if (!items.length) { list.innerHTML = '<li><span>Aucune notification pour le moment.</span></li>'; return; }
    list.innerHTML = items.map(function (n) {
      var inner = '<strong>' + esc(n.title) + '</strong><span>' + esc(n.message) + '</span>' +
                  (n.date ? '<time>' + esc(n.date) + '</time>' : '');
      var ok = /^(#|https?:\/\/)/.test(n.link || '');
      return '<li class="' + (seen.indexOf(n.id) < 0 ? 'is-new' : '') + '"' + (n.type ? ' data-type="' + esc(n.type) + '"' : '') + '>' +
             (ok ? '<a href="' + esc(n.link) + '">' + inner + '</a>' : inner) + '</li>';
    }).join('');
  }
  function updateBadges() {
    var u = unreadCount();
    badge.hidden = u === 0;
    badge.textContent = u > 9 ? '9+' : u;
    dot.classList.toggle('is-read', u === 0);
    bellBtn.setAttribute('aria-label', 'Notifications, ' + (u ? u + ' non lue' + (u > 1 ? 's' : '') : 'aucune non lue'));
  }
  function setNotif(open) {
    notif.hidden = !open;
    bellBtn.setAttribute('aria-expanded', open);
    if (open) {
      nav.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      setDropdown(false);
      items.forEach(function (n) { if (seen.indexOf(n.id) < 0) seen.push(n.id); });
      saveSeen();
      updateBadges();
    }
  }
  function sync() {
    var before = unreadCount();
    items = window.MKS.notifications();
    render();
    updateBadges();
    if (loaded && unreadCount() > before && notif.hidden) {
      bellBtn.classList.remove('is-ring'); void bellBtn.offsetWidth; bellBtn.classList.add('is-ring');
    }
    loaded = true;
  }
  bellBtn.addEventListener('click', function (e) { e.stopPropagation(); setNotif(notif.hidden); });
  document.addEventListener('click', function (e) { if (!notif.contains(e.target)) setNotif(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNotif(false); });
  window.MKS.onChange(sync);
  sync();
  list.addEventListener('click', function (e) {
    var li = e.target.closest('li[data-type]');
    if (li) window.MKS.focusEvent(li.dataset.type);
    if (e.target.closest('a')) setNotif(false);
  });
  burger.addEventListener('click', function () { setNotif(false); });

  /* Logo flottant : glisser pour le déplacer, il se colle au bord le plus proche */
  var ring = document.querySelector('.brand__ring');
  var slot = ring.parentElement;
  var SIZE = 72, M = 8;
  var floating = false, moved = false, drag = null;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function place(x, y) {
    ring.style.left = clamp(x, M, window.innerWidth - SIZE - M) + 'px';
    ring.style.top = clamp(y, topbar.offsetHeight + M, window.innerHeight - SIZE - M) + 'px';
  }
  function detach() {
    floating = true;
    ring.classList.add('is-floating');
    slot.classList.add('is-vacant');
  }
  function reattach() {
    floating = false;
    ring.classList.remove('is-floating', 'is-dragging');
    slot.classList.remove('is-vacant');
    ring.style.left = ring.style.top = '';
  }
  ring.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var r = ring.getBoundingClientRect();
    moved = false;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY,
             gx: floating ? e.clientX - r.left : SIZE / 2,
             gy: floating ? e.clientY - r.top : SIZE / 2, on: false };
    ring.setPointerCapture(e.pointerId);
  });
  ring.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      drag.on = true; moved = true;
      if (!floating) detach();
      ring.classList.add('is-dragging');
    }
    place(e.clientX - drag.gx, e.clientY - drag.gy);
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var wasDrag = drag.on;
    drag = null;
    if (!wasDrag) return;
    ring.classList.remove('is-dragging');
    var r = ring.getBoundingClientRect();
    var s = slot.getBoundingClientRect();
    var near = Math.hypot((r.left + r.width / 2) - (s.left + s.width / 2),
                          (r.top + r.height / 2) - (s.top + s.height / 2)) < 80 && s.bottom > 0 && s.top < window.innerHeight;
    if (near) { reattach(); return; }
    place(r.left + r.width / 2 < window.innerWidth / 2 ? M : window.innerWidth - SIZE - M, r.top);
  }
  ring.addEventListener('pointerup', release);
  ring.addEventListener('pointercancel', release);
  ring.addEventListener('click', function (e) {
    if (moved) { e.preventDefault(); moved = false; return; }
    if (floating) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  ring.addEventListener('dblclick', function () { if (floating) reattach(); });
  window.addEventListener('resize', function () {
    if (floating) { var r = ring.getBoundingClientRect(); place(r.left, r.top); }
  });

  /* Formulaire de contact : ouvre la messagerie du visiteur */
  var EMAIL = 'mksglobalconsulting@gmail.com';
  var form = document.getElementById('form');
  var msg = form.querySelector('.form__msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form);
    var nom = (d.get('nom') || '').trim();
    var email = (d.get('email') || '').trim();
    var texte = (d.get('message') || '').trim();
    msg.className = 'form__msg';
    if (!nom || !texte || !/^\S+@\S+\.\S+$/.test(email)) {
      msg.textContent = 'Renseignez votre nom, un e-mail valide et votre message.';
      msg.classList.add('is-error');
      return;
    }
    var subject = encodeURIComponent('Demande : ' + d.get('service'));
    var body = encodeURIComponent('Nom : ' + nom + '\nE-mail : ' + email + '\n\n' + texte);
    window.location.href = 'mailto:' + EMAIL + '?subject=' + subject + '&body=' + body;
    msg.textContent = 'Votre messagerie s’ouvre pour finaliser l’envoi.';
    msg.classList.add('is-ok');
  });

  document.getElementById('year').textContent = new Date().getFullYear();
})();
