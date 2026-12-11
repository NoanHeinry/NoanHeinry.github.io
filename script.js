/* NoanOS — scripts communs aux versions FR et EN */
(function () {
    'use strict';

    const LANG = document.documentElement.lang === 'en' ? 'en' : 'fr';
    const LOCALE = LANG === 'en' ? 'en-GB' : 'fr-FR';
    const TXT = {
        fr: {
            noResult: 'Aucun résultat',
            restore: 'Restaurer', maximize: 'Agrandir',
            usedIn: 'utilisé dans :', stage: 'Stage chez R2', inStage: ' (stage)',
            coursework: 'Cours et TP du BUT', portfolio: 'Ce portfolio'
        },
        en: {
            noResult: 'No result',
            restore: 'Restore', maximize: 'Maximize',
            usedIn: 'used in:', stage: 'R2 internship', inStage: ' (internship)',
            coursework: 'Degree coursework and labs', portfolio: 'This portfolio'
        }
    }[LANG];

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobileQuery = window.matchMedia('(max-width: 768px)');
    const isMobile = function () { return mobileQuery.matches; };

    const storage = {
        get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
    };

    const initialHash = location.hash;

    // Le bureau ne défile jamais : le navigateur peut tenter de « sauter » vers l'ancre de l'adresse
    // (#projects…) ou vers un élément ciblé, ce qui décalerait tout l'écran sur mobile.
    const desktopEl = document.querySelector('.desktop');
    if (desktopEl) {
        desktopEl.addEventListener('scroll', function () {
            if (desktopEl.scrollTop || desktopEl.scrollLeft) desktopEl.scrollTo(0, 0);
        });
    }
    const windows = Array.prototype.slice.call(document.querySelectorAll('.window'));
    const taskbar = document.querySelector('.taskbar');
    let zTop = 20;

    /* ---------- OUTILS ---------- */

    function windowIdFrom(el) {
        const m = (el.getAttribute('onclick') || '').match(/openWindow\('([^']+)'\)/);
        return m ? m[1] : (el.dataset.open || null);
    }

    function taskButtonsFor(id) {
        return document.querySelectorAll('.task-btn[data-window="' + id + '"]');
    }

    function taskbarHeight() {
        return taskbar ? taskbar.getBoundingClientRect().height : 0;
    }

    function setHash(id) {
        if (!window.history || !history.replaceState) return;
        const url = location.pathname + location.search + (id ? '#' + id : '');
        try { history.replaceState(null, '', url); } catch (e) { /* file:// */ }
    }

    function isOpen(win) { return win.classList.contains('is-open'); }
    function isVisible(win) { return isOpen(win) && !win.classList.contains('is-minimized'); }

    function topVisibleWindow() {
        let best = null;
        windows.forEach(function (w) {
            if (isVisible(w) && (!best || (+w.style.zIndex || 0) > (+best.style.zIndex || 0))) best = w;
        });
        return best;
    }

    function syncTaskbar() {
        const top = topVisibleWindow();
        windows.forEach(function (w) {
            taskButtonsFor(w.id).forEach(function (b) {
                b.classList.toggle('is-open', isOpen(w));
                b.classList.toggle('is-active', w === top);
                if (w === top) b.setAttribute('aria-current', 'true');
                else b.removeAttribute('aria-current');
            });
            w.classList.toggle('is-focused', w === top);
        });
        setHash(top ? top.id : '');
    }

    /* ---------- ANIMATIONS (Web Animations API) ---------- */

    function animate(el, frames, opts) {
        if (reduceMotion || !el.animate) return Promise.resolve();
        const a = el.animate(frames, Object.assign({ duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }, opts));
        return a.finished.catch(function () {});
    }

    // Déplacement relatif d'un point (origine) par rapport au centre de la fenêtre
    function offsetFrom(win, originEl) {
        if (!originEl || !originEl.getBoundingClientRect) return null;
        const o = originEl.getBoundingClientRect();
        const w = win.getBoundingClientRect();
        if (!o.width && !o.height) return null;
        return {
            x: (o.left + o.width / 2) - (w.left + w.width / 2),
            y: (o.top + o.height / 2) - (w.top + w.height / 2)
        };
    }

    function zoomFrames(off, scale) {
        const from = off
            ? 'translate(' + off.x + 'px,' + off.y + 'px) scale(' + scale + ')'
            : 'translateY(16px) scale(.96)';
        return [{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }];
    }

    // Fenêtres : ces animations répondent à un clic du visiteur et restent courtes,
    // elles sont jouées même quand le système demande de réduire les animations.
    function animateWin(el, frames, opts) {
        if (!el.animate) return Promise.resolve();
        const a = el.animate(frames, Object.assign({ duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }, opts));
        return a.finished.catch(function () {});
    }

    // Le dossier du bureau qui correspond à une fenêtre
    function folderOf(id) {
        const icon = document.querySelector('.desktop-icons .icon[data-window="' + id + '"]');
        const img = icon && icon.querySelector('.icon-img');
        if (!img) return null;
        const r = img.getBoundingClientRect();
        return r.width ? { icon: icon, rect: r } : null;
    }

    // Transformation qui ramène la fenêtre à la taille et à la place du dossier
    function folderTransform(win, folder) {
        const w = win.getBoundingClientRect();
        const o = folder.rect;
        if (!w.width || !w.height) return null;
        const s = Math.max(o.width / w.width, o.height / w.height);
        const x = (o.left + o.width / 2) - (w.left + w.width / 2);
        const y = (o.top + o.height / 2) - (w.top + w.height / 2);
        return 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    }

    // Le rabat du dossier s'ouvre pendant que la fenêtre en sort (ou y rentre)
    function openFlap(folder, ms) {
        folder.icon.classList.add('is-opening');
        clearTimeout(folder.icon._flapTimer);
        folder.icon._flapTimer = setTimeout(function () { folder.icon.classList.remove('is-opening'); }, ms);
    }

    function sheetFrames() {
        return [{ transform: 'translateY(100%)', opacity: 1 }, { transform: 'none', opacity: 1 }];
    }

    /* ---------- POSITIONNEMENT ---------- */

    function centerWindow(win) {
        if (isMobile() || win.classList.contains('is-max')) return;
        const vw = window.innerWidth;
        const vh = window.innerHeight - taskbarHeight();
        const r = win.getBoundingClientRect();
        // Petit décalage en cascade quand plusieurs fenêtres sont ouvertes
        const openCount = windows.filter(function (w) { return isVisible(w) && w !== win; }).length;
        const shift = Math.min(openCount, 4) * 28;
        const left = Math.max(8, Math.min((vw - r.width) / 2 + shift, vw - r.width - 8));
        const top = Math.max(8, Math.min((vh - r.height) / 2 + shift, vh - r.height - 8));
        win.style.left = Math.round(left) + 'px';
        win.style.top = Math.round(top) + 'px';
    }

    function clampWindow(win) {
        if (isMobile() || win.classList.contains('is-max') || !isVisible(win)) return;
        const r = win.getBoundingClientRect();
        const maxL = window.innerWidth - Math.min(r.width, 120);
        const maxT = window.innerHeight - taskbarHeight() - 40;
        win.style.left = Math.round(Math.max(Math.min(r.width, 120) - r.width, Math.min(r.left, maxL))) + 'px';
        win.style.top = Math.round(Math.max(0, Math.min(r.top, maxT))) + 'px';
    }

    /* ---------- GESTION DES FENÊTRES ---------- */

    function focusWindow(win) {
        if (!win) return;
        zTop += 1;
        win.style.zIndex = zTop;
        syncTaskbar();
    }

    function openWindow(id, originEl) {
        const win = document.getElementById(id);
        if (!win) return;
        closeStartMenu();
        originEl = originEl || (window.event && window.event.currentTarget) || null;
        if (originEl === window || originEl === document) originEl = null;

        if (isOpen(win) && !win.classList.contains('is-minimized')) {
            focusWindow(win);
            return;
        }

        const wasMinimized = win.classList.contains('is-minimized');
        win.classList.add('is-open');
        win.classList.remove('is-minimized');
        win.style.display = 'flex';
        if (!wasMinimized) {
            const content = win.querySelector('.window-content');
            if (content) content.scrollTop = 0;
            centerWindow(win);
        }
        focusWindow(win);

        const folder = wasMinimized ? null : folderOf(id);
        const fromFolder = folder && folderTransform(win, folder);
        if (fromFolder) {
            // La fenêtre sort de son dossier
            openFlap(folder, 520);
            animateWin(win, [
                { transform: fromFolder, opacity: 0, offset: 0 },
                { opacity: 1, offset: 0.22 },
                { transform: 'none', opacity: 1, offset: 1 }
            ], { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' });
        } else if (isMobile()) {
            animateWin(win, sheetFrames(), { duration: 320 });
        } else {
            const origin = wasMinimized ? taskButtonsFor(id)[0] : originEl;
            animateWin(win, zoomFrames(offsetFrom(win, origin), 0.15), { duration: 320 });
        }

        const closeBtn = win.querySelector('.close-btn');
        if (closeBtn && !isMobile()) closeBtn.focus({ preventScroll: true });
        else if (closeBtn) win.focus({ preventScroll: true });
    }

    function hideWindow(win, frames, after, opts) {
        win.classList.add('is-leaving');
        animateWin(win, frames, Object.assign({ duration: 200, easing: 'cubic-bezier(.4,0,1,1)' }, opts)).then(function () {
            win.classList.remove('is-leaving');
            after();
            syncTaskbar();
            const next = topVisibleWindow();
            if (next) {
                const btn = next.querySelector('.close-btn');
                if (btn) btn.focus({ preventScroll: true });
            }
        });
    }

    function closeWindow(id) {
        const win = document.getElementById(id);
        if (!win || !isOpen(win)) return;
        // La fenêtre rentre dans son dossier
        const folder = folderOf(id);
        const toFolder = folder && folderTransform(win, folder);
        let frames;
        let opts;
        if (toFolder) {
            openFlap(folder, 420);
            frames = [
                { transform: 'none', opacity: 1, offset: 0 },
                { opacity: 1, offset: 0.7 },
                { transform: toFolder, opacity: 0, offset: 1 }
            ];
            opts = { duration: 340, easing: 'cubic-bezier(.5,0,.75,0)' };
        } else {
            frames = isMobile()
                ? [{ transform: 'none' }, { transform: 'translateY(100%)' }]
                : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.96)', opacity: 0 }];
        }
        win.classList.remove('is-open');
        hideWindow(win, frames, function () {
            if (!isOpen(win)) {
                win.style.display = 'none';
                win.classList.remove('is-max', 'is-minimized');
                updateMaxButton(win);
            }
        }, opts);
    }

    function minimizeWindow(id) {
        const win = document.getElementById(id);
        if (!win || !isVisible(win)) return;
        const btn = taskButtonsFor(id)[0];
        const off = offsetFrom(win, btn);
        const frames = off && !isMobile()
            ? [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + off.x + 'px,' + off.y + 'px) scale(.1)', opacity: 0 }]
            : [{ transform: 'none' }, { transform: 'translateY(100%)' }];
        win.classList.add('is-minimized');
        hideWindow(win, frames, function () {
            if (win.classList.contains('is-minimized')) win.style.display = 'none';
        });
    }

    function updateMaxButton(win) {
        const btn = win.querySelector('[data-action="maximize"]');
        if (!btn) return;
        const max = win.classList.contains('is-max');
        btn.setAttribute('aria-label', max ? TXT.restore : TXT.maximize);
        btn.setAttribute('aria-pressed', String(max));
    }

    function toggleMaximize(id) {
        const win = document.getElementById(id);
        if (!win || isMobile()) return;
        const before = win.getBoundingClientRect();
        win.classList.toggle('is-max');
        if (!win.classList.contains('is-max')) clampWindow(win);
        updateMaxButton(win);
        focusWindow(win);
        // Transition fluide entre les deux tailles (technique FLIP)
        const after = win.getBoundingClientRect();
        if (after.width && after.height) {
            animateWin(win, [{
                transformOrigin: 'top left',
                transform: 'translate(' + (before.left - after.left) + 'px,' + (before.top - after.top) + 'px) scale(' +
                    (before.width / after.width) + ',' + (before.height / after.height) + ')'
            }, { transformOrigin: 'top left', transform: 'none' }], { duration: 240 });
        }
    }

    // Exposées pour les attributs onclick existants
    window.openWindow = openWindow;
    window.closeWindow = closeWindow;

    windows.forEach(function (win) {
        win.setAttribute('tabindex', '-1');
        win.addEventListener('pointerdown', function () {
            if (win !== topVisibleWindow()) focusWindow(win);
        });
        win.querySelectorAll('[data-action]').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                if (btn.dataset.action === 'minimize') minimizeWindow(win.id);
                if (btn.dataset.action === 'maximize') toggleMaximize(win.id);
            });
        });

        // Déplacement par la barre de titre
        const bar = win.querySelector('.title-bar');
        if (!bar) return;
        bar.addEventListener('dblclick', function (e) {
            if (!e.target.closest('button')) toggleMaximize(win.id);
        });
        bar.addEventListener('pointerdown', function (e) {
            if (e.button !== 0 || e.target.closest('button') || isMobile() || win.classList.contains('is-max')) return;
            const r = win.getBoundingClientRect();
            const dx = e.clientX - r.left;
            const dy = e.clientY - r.top;
            let moved = false;
            bar.setPointerCapture(e.pointerId);
            function move(ev) {
                if (!moved) { moved = true; win.classList.add('is-dragging'); }
                const maxT = window.innerHeight - taskbarHeight() - 40;
                const left = Math.min(Math.max(ev.clientX - dx, 120 - r.width), window.innerWidth - 120);
                const top = Math.min(Math.max(ev.clientY - dy, 0), maxT);
                win.style.left = Math.round(left) + 'px';
                win.style.top = Math.round(top) + 'px';
            }
            function up() {
                win.classList.remove('is-dragging');
                bar.removeEventListener('pointermove', move);
                bar.removeEventListener('pointerup', up);
                bar.removeEventListener('pointercancel', up);
            }
            bar.addEventListener('pointermove', move);
            bar.addEventListener('pointerup', up);
            bar.addEventListener('pointercancel', up);
        });
    });

    window.addEventListener('resize', function () { windows.forEach(clampWindow); });

    // Barre des tâches : identifier chaque bouton, réduire la fenêtre active au clic
    document.querySelectorAll('.task-btn').forEach(function (btn) {
        const id = windowIdFrom(btn);
        if (!id) return;
        btn.dataset.window = id;
        btn.removeAttribute('onclick');
        btn.addEventListener('click', function () {
            const win = document.getElementById(id);
            if (win && win === topVisibleWindow()) minimizeWindow(id);
            else openWindow(id, btn);
        });
    });

    // Icônes du bureau : clic, Entrée / Espace
    document.querySelectorAll('.desktop-icons .icon').forEach(function (icon) {
        const id = windowIdFrom(icon);
        icon.dataset.window = id;
        icon.removeAttribute('onclick');
        // Un second clic sur le même dossier fait rentrer la fenêtre dedans
        function toggle() {
            const win = document.getElementById(id);
            if (win && isVisible(win)) closeWindow(id);
            else openWindow(id, icon);
        }
        icon.addEventListener('click', toggle);
        icon.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
            }
        });
    });

    /* ---------- LIENS INTERNES : ouvrir une fenêtre et y montrer un élément ---------- */

    // Ouvre les sections repliées (<details>) qui contiennent l'élément visé
    function unfold(el) {
        for (let node = el; node; node = node.parentElement) {
            if (node.tagName === 'DETAILS') node.open = true;
        }
    }

    function revealIn(target) {
        if (!target) return;
        unfold(target);
        const content = target.closest('.window-content');
        setTimeout(function () {
            if (content) {
                // La fenêtre peut encore être en train de s'agrandir : on corrige l'échelle de l'animation
                const box = content.getBoundingClientRect();
                const scale = content.offsetHeight ? box.height / content.offsetHeight : 1;
                const top = content.scrollTop + (target.getBoundingClientRect().top - box.top) / (scale || 1) - 16;
                content.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
            }
            target.classList.remove('search-hit');
            void target.offsetWidth;
            target.classList.add('search-hit');
        }, 220);
    }

    document.addEventListener('click', function (e) {
        const link = e.target.closest('[data-open]');
        if (!link || link.closest('.desktop-icons, .taskbar')) return;
        const id = link.dataset.open;
        const win = document.getElementById(id);
        if (!win || !win.classList.contains('window')) return;
        e.preventDefault();
        openWindow(id, link);
        if (link.dataset.focus) revealIn(document.getElementById(link.dataset.focus));
    });

    /* ---------- COMPÉTENCES : OÙ CHAQUE TECHNOLOGIE A SERVI ---------- */

    function usageItem(token) {
        if (token === 'stage') return { text: TXT.stage, icon: 'fa-solid fa-briefcase', open: 'stage' };
        if (token === 'cours') return { text: TXT.coursework, icon: 'fa-solid fa-graduation-cap' };
        if (token === 'portfolio') return { text: TXT.portfolio, icon: 'fa-solid fa-display' };
        const el = document.getElementById(token);
        const win = el && el.closest('.window');
        if (!win) return null;
        const h = el.querySelector('h3');
        let text = (h ? h.textContent : token).replace(/\s+/g, ' ').trim().split(/ — |, /)[0];
        if (win.id === 'stage') text += TXT.inStage;
        return { text: text, icon: win.id === 'stage' ? 'fa-solid fa-briefcase' : 'fa-solid fa-rocket', open: win.id, focus: token };
    }

    function fillUsage(panel, card) {
        panel.textContent = '';
        const title = document.createElement('p');
        title.className = 'skill-usage-title';
        const name = document.createElement('strong');
        name.textContent = card.querySelector('span').textContent;
        title.appendChild(name);
        title.appendChild(document.createTextNode(' ' + TXT.usedIn));
        const list = document.createElement('ul');
        list.className = 'proof-list';
        card.dataset.used.split(/\s+/).forEach(function (token) {
            const item = usageItem(token);
            if (!item) return;
            const li = document.createElement('li');
            const el = document.createElement(item.open ? 'a' : 'span');
            el.className = item.open ? 'proof' : 'proof is-static';
            if (item.open) {
                el.href = '#' + item.open;
                el.dataset.open = item.open;
                if (item.focus) el.dataset.focus = item.focus;
            }
            const icon = document.createElement('i');
            icon.className = item.icon;
            el.appendChild(icon);
            el.appendChild(document.createTextNode(' ' + item.text));
            li.appendChild(el);
            list.appendChild(li);
        });
        panel.appendChild(title);
        panel.appendChild(list);
    }

    const usageCards = document.querySelectorAll('#skills .skill-card[data-used]');
    usageCards.forEach(function (card) {
        const category = card.closest('.skill-category');
        let panel = category.querySelector('.skill-usage');
        if (!panel) {
            panel = document.createElement('div');
            panel.className = 'skill-usage';
            panel.id = 'skill-usage-' + document.querySelectorAll('.skill-usage').length;
            panel.hidden = true;
            category.appendChild(panel);
        }
        card.setAttribute('aria-expanded', 'false');
        card.setAttribute('aria-controls', panel.id);
        card.addEventListener('click', function () {
            const wasOpen = card.getAttribute('aria-expanded') === 'true';
            usageCards.forEach(function (c) { c.setAttribute('aria-expanded', 'false'); });
            document.querySelectorAll('#skills .skill-usage').forEach(function (pn) { pn.hidden = true; });
            if (wasOpen) return;
            card.setAttribute('aria-expanded', 'true');
            fillUsage(panel, card);
            panel.hidden = false;
            if (panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    });

    /* ---------- MENU DÉMARRER ---------- */

    const startBtn = document.querySelector('.start-btn');
    const startMenu = document.getElementById('start-menu');
    const startApps = document.getElementById('start-apps');

    if (startApps) {
        document.querySelectorAll('.desktop-icons .icon').forEach(function (icon) {
            const id = icon.dataset.window || '';
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'start-app';
            b.appendChild(icon.querySelector('.icon-img').cloneNode(true));
            const label = document.createElement('span');
            label.textContent = icon.textContent.trim();
            b.appendChild(label);
            b.addEventListener('click', function () { openWindow(id, startBtn); });
            startApps.appendChild(b);
        });
    }

    function openStartMenu() {
        if (!startMenu) return;
        startMenu.hidden = false;
        startBtn.setAttribute('aria-expanded', 'true');
        animate(startMenu, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220 });
        const first = startMenu.querySelector('button, a');
        if (first) first.focus({ preventScroll: true });
    }

    function closeStartMenu() {
        if (!startMenu || startMenu.hidden) return;
        startMenu.hidden = true;
        startBtn.setAttribute('aria-expanded', 'false');
    }

    if (startBtn && startMenu) {
        startBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (startMenu.hidden) openStartMenu(); else closeStartMenu();
        });
        document.addEventListener('pointerdown', function (e) {
            if (!startMenu.hidden && !startMenu.contains(e.target) && !startBtn.contains(e.target)) closeStartMenu();
        });
    }

    /* ---------- HORLOGE ---------- */

    const taskClock = document.getElementById('clock');
    let lastMinute = '';

    function updateClock() {
        const now = new Date();
        const timeString = now.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
        if (timeString === lastMinute) return;
        lastMinute = timeString;
        if (taskClock) {
            taskClock.textContent = timeString;
            taskClock.title = now.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        }
    }
    updateClock();
    setInterval(updateClock, 1000);

    /* ---------- CHANGEMENT DE LANGUE ---------- */

    document.querySelectorAll('[data-lang-link]').forEach(function (a) {
        a.addEventListener('click', function () {
            a.href = a.getAttribute('href').split('#')[0] + location.hash;
        });
    });

    /* ---------- WIDGET : DERNIERS DÉPÔTS GITHUB ---------- */

    const ghFeed = document.getElementById('gh-feed');
    const ghList = document.getElementById('gh-list');

    function timeAgo(date) {
        const days = Math.round((Date.now() - date.getTime()) / 86400000);
        if (!window.Intl || !Intl.RelativeTimeFormat) return date.toLocaleDateString(LOCALE);
        const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
        if (days < 1) return rtf.format(0, 'day');
        if (days < 30) return rtf.format(-days, 'day');
        if (days < 365) return rtf.format(-Math.round(days / 30), 'month');
        return rtf.format(-Math.round(days / 365), 'year');
    }

    function renderRepos(repos) {
        if (!repos.length) return;
        ghList.textContent = '';
        repos.forEach(function (r) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = r.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = r.name;
            const meta = document.createElement('small');
            meta.textContent = [r.language, timeAgo(new Date(r.pushed))].filter(Boolean).join(' · ');
            a.appendChild(meta);
            li.appendChild(a);
            ghList.appendChild(li);
        });
    }

    function loadRepos() {
        if (!ghFeed || !ghList || !window.fetch) return;
        const cached = storage.get('noanos-gh');
        if (cached) {
            try {
                const data = JSON.parse(cached);
                if (Date.now() - data.at < 30 * 60000) { renderRepos(data.repos); return; }
            } catch (e) { /* cache illisible : on recharge */ }
        }
        fetch('https://api.github.com/users/' + ghFeed.dataset.user + '/repos?sort=pushed&per_page=10', {
            headers: { Accept: 'application/vnd.github+json' }
        })
            .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
            .then(function (list) {
                const repos = list
                    .filter(function (r) { return !r.fork && !r.archived; })
                    .slice(0, 3)
                    .map(function (r) { return { name: r.name, url: r.html_url, language: r.language, pushed: r.pushed_at }; });
                storage.set('noanos-gh', JSON.stringify({ at: Date.now(), repos: repos }));
                renderRepos(repos);
            })
            .catch(function () { /* hors ligne ou limite atteinte : le lien vers GitHub reste affiché */ });
    }

    // Le widget est masqué sur les petits écrans : on ne charge qu'une fois visible
    const widgetQuery = window.matchMedia('(min-width: 1181px)');
    if (widgetQuery.matches) loadRepos();
    else if (widgetQuery.addEventListener) {
        widgetQuery.addEventListener('change', function onChange(e) {
            if (!e.matches) return;
            widgetQuery.removeEventListener('change', onChange);
            loadRepos();
        });
    }

    /* ---------- ÉCRAN VERROUILLÉ : VUE EXTÉRIEURE, ZOOM, DÉVERROUILLAGE, RETOUR ---------- */

    const lock = document.getElementById('lock');
    let booted = false;

    function finishBoot() {
        if (booted) return;
        booted = true;
        document.body.classList.add('is-ready');
        openWindowFromHash();
    }

    // Les transitions de l'écran verrouillé sont déclenchées par le visiteur lui-même :
    // elles sont jouées même quand le système demande de réduire les animations.
    function play(el, frames, opts) {
        if (!el.animate) return Promise.resolve();
        return el.animate(frames, opts).finished.catch(function () {});
    }

    function hashTargetsWindow() {
        const id = decodeURIComponent(initialHash.slice(1));
        const el = id && document.getElementById(id);
        return !!(el && el.classList.contains('window'));
    }

    function setupLock() {
        if (!lock) { finishBoot(); return; }

        const world = lock.querySelector('.lock-world');
        const room = lock.querySelector('.lock-room');
        const screen = lock.querySelector('.device-screen');
        const enterBtn = lock.querySelector('.lock-enter');
        const realScreen = lock.querySelector(':scope > .lockscreen');
        const behind = Array.prototype.filter.call(document.body.children, function (el) {
            return el !== lock && el.tagName !== 'SCRIPT';
        });
        const ZERO = 'translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)';
        let cam = null, target = null, layers = [], state = 'hidden', tickTimer = 0;

        // Copie de l'écran verrouillé affichée sur l'appareil
        const mini = realScreen.cloneNode(true);
        mini.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
        screen.appendChild(mini);

        // Heure et date, sur la copie comme sur la version plein écran
        const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });
        const dateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
        function tick() {
            const now = new Date();
            const d = dateFmt.format(now);
            lock.querySelectorAll('[data-ls-time]').forEach(function (el) { el.textContent = timeFmt.format(now); });
            lock.querySelectorAll('[data-ls-date]').forEach(function (el) { el.textContent = d.charAt(0).toUpperCase() + d.slice(1); });
        }
        function startTick() { tick(); clearInterval(tickTimer); tickTimer = setInterval(tick, 1000); }
        function stopTick() { clearInterval(tickTimer); }

        function camString(c) {
            return 'translate3d(' + c.x.toFixed(1) + 'px, ' + c.y.toFixed(1) + 'px, ' + c.z.toFixed(1) + 'px) ' +
                'rotateX(' + c.ax.toFixed(2) + 'deg) rotateY(' + c.ay.toFixed(2) + 'deg)';
        }

        // L'écran mesure W × H, la taille de la fenêtre ; tout le reste en découle.
        function layout() {
            const W = window.innerWidth, H = window.innerHeight;
            const phone = W / H < 0.9;
            const u = phone ? H : W;                       // unité de la scène
            const b = phone ? W * 0.045 : W * 0.012;       // bordure noire
            const D = phone ? W * 0.07 : W * 0.03;         // épaisseur
            const r = phone ? W * 0.16 : W * 0.012;
            const standH = phone ? 0 : H * 0.34;           // du bas de l'écran au socle
            const floor = H + b + standH;
            const bw = W * 0.3, bd = W * 0.24, bt = W * 0.008;
            const bzBack = -D - bd * 0.62;
            const armTop = H * 0.42;
            const armDy = floor - bt - armTop, armDz = (bzBack + bd * 0.18) + D;
            const pw = u * 1.8, pd = u * 1.05;
            const pzFront = phone ? H * 0.12 : W * 0.13;
            const px = W / 2 - pw * 0.32;
            const v = {
                '--W': W + 'px', '--H': H + 'px', '--b': b + 'px', '--D': D + 'px',
                '--sr': (phone ? r - b : 3) + 'px',
                '--floor': floor + 'px', '--px': px + 'px', '--pw': pw + 'px', '--pd': pd + 'px',
                '--ph': (u * 0.9) + 'px', '--pz-front': pzFront + 'px', '--pz-back': (pzFront - pd) + 'px',
                '--bw': bw + 'px', '--bd': bd + 'px', '--bt': bt + 'px', '--bz-back': bzBack + 'px',
                '--aw': (W * 0.2) + 'px', '--arm-top': armTop + 'px',
                '--arm-l': Math.hypot(armDy, armDz) + 'px', '--arm-a': (Math.atan2(armDz, armDy) * 180 / Math.PI) + 'deg',
                // ombre du pied et reflet de l'écran sur le socle (coordonnées dans la face du dessus)
                '--sh-x': (W / 2 - px) + 'px',
                '--sh-y': (phone ? pd - pzFront - D / 2 : (bzBack + bd / 2) - (pzFront - pd)) + 'px',
                '--glow-y': (pd - pzFront + W * 0.12) + 'px',
                '--rib': Math.max(10, u * 0.012) + 'px',
                '--persp': (u * 2.2) + 'px'
            };
            Object.keys(v).forEach(function (k) { lock.style.setProperty(k, v[k]); });
            lock.classList.toggle('is-phone', phone);

            // Épaisseur : une bande d'aluminium fine qui fait le tour de l'appareil
            // (quelques facettes étroites au lieu de couches empilées de la taille de l'écran)
            buildEdge(W + b * 2, H + b * 2, -b, -b, (phone ? r - b : 3) + b, D, phone ? 6 : 2);

            // Caméra : vue plongeante de trois quarts, l'appareil à environ la moitié de la largeur
            const p = u * 2.2;
            const z = phone ? -p * 1.25 : -p * 1.05;
            const k = p / (p - z);
            cam = {
                x: (phone ? 0 : W * 0.04) / k,
                y: (phone ? -H * 0.06 : -H * 0.02) / k,
                z: z, ax: -18, ay: phone ? 24 : 30
            };
            cam.base = { ax: cam.ax, ay: cam.ay };
            target = { ax: cam.ax, ay: cam.ay };
            world.style.transform = camString(cam);
        }

        function buildEdge(w, h, x0, y0, R, D, k) {
            layers.forEach(function (l) { l.remove(); });
            layers = [];
            const corners = [[x0 + R, y0 + R, 180], [x0 + w - R, y0 + R, 270], [x0 + w - R, y0 + h - R, 0], [x0 + R, y0 + h - R, 90]];
            const pts = [];
            corners.forEach(function (c) {
                for (let i = 0; i <= k; i++) {
                    const a = (c[2] + 90 * i / k) * Math.PI / 180;
                    pts.push([c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]);
                }
            });
            const frag = document.createDocumentFragment();
            pts.forEach(function (P, i) {
                const Q = pts[(i + 1) % pts.length];
                const dx = Q[0] - P[0], dy = Q[1] - P[1], len = Math.hypot(dx, dy);
                if (len < 0.5) return;
                // lumière venant du haut à gauche : facettes du haut claires, du bas sombres
                const nx = dy / len, ny = -dx / len;
                const lum = Math.max(0, Math.min(1, 0.5 - ny * 0.38 - nx * 0.12));
                const c = function (t) { return Math.round(92 + (232 - 92) * t); };
                const el = document.createElement('div');
                el.className = 'dev-side';
                el.style.width = (len + 0.8).toFixed(2) + 'px';
                el.style.height = D.toFixed(2) + 'px';
                el.style.background = 'linear-gradient(180deg, rgb(' + c(Math.min(1, lum + 0.25)) + ',' + c(Math.min(1, lum + 0.25)) + ',' + (c(Math.min(1, lum + 0.25)) + 4) + ') 0, ' +
                    'rgb(' + c(lum) + ',' + c(lum) + ',' + (c(lum) + 5) + ') 18%, rgb(' + c(lum * 0.7) + ',' + c(lum * 0.7) + ',' + (c(lum * 0.7) + 5) + ') 100%)';
                el.style.transform = 'translate(' + P[0].toFixed(2) + 'px, ' + P[1].toFixed(2) + 'px) rotateZ(' +
                    (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(3) + 'deg) rotateX(-90deg)';
                frag.appendChild(el);
                layers.push(el);
            });
            world.insertBefore(frag, screen);
        }

        function stopAnimations() {
            [world, screen, realScreen, room].forEach(function (el) {
                el.getAnimations().forEach(function (an) { an.cancel(); });
            });
        }

        function setLabel(unlocked) {
            const label = realScreen.querySelector('[data-ls-label]');
            const icon = realScreen.querySelector('[data-ls-icon]');
            if (label) label.textContent = unlocked ? lock.dataset.welcome : lock.dataset.label;
            if (icon) icon.className = 'fa-solid ' + (unlocked ? 'fa-lock-open' : 'fa-lock');
        }

        function setBehind(locked) {
            behind.forEach(function (el) { el.inert = locked; });
        }

        // La caméra suit un peu la souris (vue extérieure seulement), avec un amorti
        let raf = 0;
        function stepTilt() {
            raf = 0;
            if (state !== 'outside') return;
            const dx = target.ax - cam.ax, dy = target.ay - cam.ay;
            cam.ax += dx * 0.08;
            cam.ay += dy * 0.08;
            world.style.transform = camString(cam);
            if (Math.abs(dx) + Math.abs(dy) > 0.01) raf = requestAnimationFrame(stepTilt);
        }
        function onMove(e) {
            if (state !== 'outside') return;
            const mx = e.clientX / window.innerWidth - 0.5;
            const my = e.clientY / window.innerHeight - 0.5;
            target.ay = cam.base.ay - mx * 10;
            target.ax = cam.base.ax + my * 5;
            if (!raf) raf = requestAnimationFrame(stepTilt);
        }
        if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
            window.addEventListener('pointermove', onMove, { passive: true });
        }
        window.addEventListener('resize', function () { if (state === 'outside') layout(); });

        function onClick(e) {
            if (e.target.closest('a')) return;   // lien de langue
            enter();
        }
        function onKey(e) {
            if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].indexOf(e.key) > -1) return;
            if (document.activeElement && document.activeElement.classList.contains('lock-lang') && e.key === 'Enter') return;
            e.preventDefault();
            e.stopPropagation();
            enter();
        }
        function listen(on) {
            lock[on ? 'addEventListener' : 'removeEventListener']('click', onClick);
            document[on ? 'addEventListener' : 'removeEventListener']('keydown', onKey, true);
        }

        // 1. Vue extérieure → la caméra entre dans l'écran
        function enter() {
            if (state !== 'outside') return;
            state = 'moving';
            listen(false);
            storage.set('noanos-unlocked', '1');
            room.getAnimations().forEach(function (an) { an.finish(); });
            lock.classList.add('is-zooming');
            const zoom = { duration: 1500, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' };
            // Fin du zoom : la version plein écran apparaît en fondu par-dessus la copie (coins compris)
            Promise.all([
                play(world, [{ transform: camString(cam) }, { transform: ZERO }], zoom),
                play(realScreen, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 1380, fill: 'forwards' })
            ]).then(unlock);
        }

        // 2. Écran verrouillé plein écran → il remonte et dévoile le bureau
        function unlock() {
            lock.classList.add('is-inside');
            setLabel(true);
            setTimeout(function () {
                setBehind(false);
                finishBoot();
                play(realScreen, [{ transform: 'none' }, { transform: 'translateY(-100%)' }],
                    { duration: 750, easing: 'cubic-bezier(.7, 0, .25, 1)', fill: 'forwards' })
                    .then(function () {
                        lock.hidden = true;
                        stopTick();
                        stopAnimations();
                        state = 'hidden';
                    });
            }, 420);
        }

        // 3. Retour : l'écran verrouillé redescend sur le bureau, puis la caméra recule
        function relock() {
            if (state !== 'hidden') return;
            state = 'moving';
            if (typeof closeStartMenu === 'function') closeStartMenu();
            layout();
            stopAnimations();
            setLabel(false);
            lock.classList.add('is-zooming', 'is-inside');
            lock.hidden = false;
            setBehind(true);
            startTick();
            play(realScreen, [{ transform: 'translateY(-100%)' }, { transform: 'none' }],
                { duration: 650, easing: 'cubic-bezier(.3, 0, .2, 1)' })
                .then(function () { return new Promise(function (r) { setTimeout(r, 350); }); })
                .then(function () {
                    const back = { duration: 1400, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'both' };
                    const anims = [
                        play(world, [{ transform: ZERO }, { transform: camString(cam) }], back),
                        play(realScreen, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' })
                    ];
                    lock.classList.remove('is-inside');
                    return Promise.all(anims);
                })
                .then(function () {
                    stopAnimations();
                    lock.classList.remove('is-zooming');
                    state = 'outside';
                    listen(true);
                    enterBtn.focus({ preventScroll: true, focusVisible: false });
                });
        }

        document.querySelectorAll('[data-lock]').forEach(function (btn) {
            btn.addEventListener('click', function (e) { e.preventDefault(); relock(); });
        });
        window.lockScreen = relock;

        // Une fois par session à l'arrivée ; jamais sur un lien direct vers une fenêtre
        if (storage.get('noanos-unlocked') || hashTargetsWindow()) {
            lock.hidden = true;
            finishBoot();
            return;
        }
        layout();
        setBehind(true);
        lock.hidden = false;
        state = 'outside';
        startTick();
        listen(true);
        enterBtn.focus({ preventScroll: true, focusVisible: false });
        play(room, [{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    }

    /* ---------- RECHERCHE (CTRL + K) ---------- */

    const searchBar = document.querySelector('.search-bar');
    const searchInput = searchBar && searchBar.querySelector('input');
    const results = document.getElementById('search-results');

    function normalize(str) {
        return str.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    }

    function buildIndex() {
        const entries = [];
        const seen = new Set();
        const windowTitles = {};

        document.querySelectorAll('.desktop-icons .icon').forEach(function (icon) {
            const id = icon.dataset.window;
            if (id) windowTitles[id] = icon.textContent.trim();
        });

        function add(label, win, extra) {
            label = (label || '').replace(/\s+/g, ' ').trim();
            if (!label || !document.getElementById(win)) return;
            const key = win + '|' + label;
            if (seen.has(key)) return;
            seen.add(key);
            entries.push({
                label: label,
                win: win,
                section: windowTitles[win] || win,
                haystack: normalize(label + ' ' + (extra || '') + ' ' + (windowTitles[win] || ''))
            });
        }

        // Mots-clés supplémentaires (FR + EN) pour retrouver chaque fenêtre
        const aliases = {
            about: 'cv resume profil profile qualites interets',
            projects: 'projet project portfolio pdf',
            stage: 'stage internship r2 agence agency entreprise company experience wordpress react spot yao alternance',
            skills: 'competences skills langages languages outils tools',
            'but-info': 'but iut diplome degree competences ac apprentissages',
            contact: 'contact email mail linkedin github message',
            summary: 'resume summary recruteur recruiter rapide quick essentiel cv',
            terminal: 'terminal console shell commande command ligne'
        };
        Object.keys(windowTitles).forEach(function (win) { add(windowTitles[win], win, aliases[win]); });

        const rules = [
            ['#projects .project-row', 'projects', 'h3', '.project-desc'],
            ['#stage .stage-mission', 'stage', 'h3', 'p'],
            ['#skills .skill-card', 'skills', 'span', ''],
            ['#skills .skill-category', 'skills', 'h3', ''],
            ['#but-info .but-section', 'but-info', 'h3', '.but-subtitle'],
            ['#contact .action-card', 'contact', '.action-title', '.action-desc'],
            ['#about h3', 'about', null, '']
        ];
        rules.forEach(function (r) {
            document.querySelectorAll(r[0]).forEach(function (el) {
                const labelEl = r[2] ? el.querySelector(r[2]) : el;
                const extraEl = r[3] ? el.querySelector(r[3]) : null;
                add(labelEl && labelEl.textContent, r[1], extraEl && extraEl.textContent);
            });
        });
        return entries;
    }

    if (searchBar && searchInput && results) {
        const index = buildIndex();
        let matches = [];
        let active = -1;

        searchInput.disabled = false;

        function render() {
            results.innerHTML = '';
            if (!matches.length) {
                if (searchInput.value.trim()) {
                    const li = document.createElement('li');
                    li.className = 'search-empty';
                    li.textContent = TXT.noResult;
                    results.appendChild(li);
                    results.hidden = false;
                } else {
                    results.hidden = true;
                }
                searchInput.setAttribute('aria-expanded', String(!results.hidden));
                return;
            }
            matches.forEach(function (m, i) {
                const li = document.createElement('li');
                li.id = 'search-opt-' + i;
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', String(i === active));
                if (i === active) li.classList.add('active');
                const label = document.createElement('span');
                label.textContent = m.label;
                const section = document.createElement('small');
                section.textContent = m.section;
                li.appendChild(label);
                li.appendChild(section);
                li.addEventListener('mousedown', function (e) {
                    e.preventDefault();
                    choose(i);
                });
                results.appendChild(li);
            });
            results.hidden = false;
            searchInput.setAttribute('aria-expanded', 'true');
            if (active >= 0) searchInput.setAttribute('aria-activedescendant', 'search-opt-' + active);
            else searchInput.removeAttribute('aria-activedescendant');
        }

        function search() {
            const q = normalize(searchInput.value);
            active = -1;
            if (!q) { matches = []; render(); return; }
            const terms = q.split(/\s+/);
            matches = index
                .filter(function (e) { return terms.every(function (t) { return e.haystack.indexOf(t) !== -1; }); })
                .sort(function (a, b) {
                    const sa = normalize(a.label).indexOf(q) === 0 ? 0 : 1;
                    const sb = normalize(b.label).indexOf(q) === 0 ? 0 : 1;
                    return sa - sb;
                })
                .slice(0, 6);
            if (matches.length) active = 0;
            render();
        }

        function hide() {
            results.hidden = true;
            searchInput.setAttribute('aria-expanded', 'false');
        }

        function choose(i) {
            const m = matches[i];
            if (!m) return;
            hide();
            searchInput.value = '';
            matches = [];
            searchInput.blur();
            openWindow(m.win, searchBar);
            const win = document.getElementById(m.win);
            const target = Array.prototype.find.call(
                win.querySelectorAll('h2, h3, .skill-card span, .action-title'),
                function (el) { return el.textContent.replace(/\s+/g, ' ').trim() === m.label; }
            );
            if (target) {
                unfold(target);
                const block = target.closest('.skill-card, .project-row, .project-item, .stage-mission, .but-section, .action-card, .skill-category') || target;
                setTimeout(function () {
                    block.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
                    block.classList.remove('search-hit');
                    void block.offsetWidth;
                    block.classList.add('search-hit');
                }, 200);
            }
        }

        searchInput.addEventListener('input', search);
        searchInput.addEventListener('focus', function () { if (searchInput.value) search(); });
        searchInput.addEventListener('blur', hide);
        searchInput.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' && matches.length) {
                e.preventDefault();
                active = (active + 1) % matches.length;
                render();
            } else if (e.key === 'ArrowUp' && matches.length) {
                e.preventDefault();
                active = (active - 1 + matches.length) % matches.length;
                render();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                choose(active >= 0 ? active : 0);
            } else if (e.key === 'Escape') {
                searchInput.value = '';
                matches = [];
                hide();
                searchInput.blur();
                e.stopPropagation();
            }
        });
    }

    /* ---------- RACCOURCIS CLAVIER ---------- */

    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            if (searchInput) {
                e.preventDefault();
                closeStartMenu();
                windows.forEach(function (w) { if (isVisible(w)) minimizeWindow(w.id); });
                searchInput.focus();
                searchInput.select();
            }
        } else if (e.key === 'Escape') {
            if (startMenu && !startMenu.hidden) {
                closeStartMenu();
                startBtn.focus();
                return;
            }
            const top = topVisibleWindow();
            if (top) closeWindow(top.id);
        }
    });

    function openWindowFromHash() {
        const id = decodeURIComponent((location.hash || initialHash).slice(1));
        const win = id && document.getElementById(id);
        if (win && win.classList.contains('window')) openWindow(id, null);
    }
    window.addEventListener('hashchange', openWindowFromHash);

    setupLock();
})();
