'use strict';

/* global $, ajaxify, config, socket, app */

// כניסה ישירה/רענון של /unread בלי מסנן כשהמצב השמור הוא "נושאים חדשים" → מעבר מיידי, לפני שהדף נטען
(function () {
	try {
		const q = new URLSearchParams(location.search);
		if (/\/unread\/?$/.test(location.pathname) && !q.has('filter') && localStorage.getItem('nt-toggle-mode') === 'new') {
			q.set('filter', 'new');
			q.delete('page');
			location.replace(location.pathname + '?' + q.toString() + location.hash);
		}
	} catch (e) { /* ignore */ }
})();

$(document).ready(function () {
	(function () {
		'use strict';

		/* ===== ברירות מחדל (לשינוי: window.NT_TOGGLE_OVERRIDES) ===== */
		const DEFAULTS = {
			btnId: 'nt-toggle-new',
			storageKey: 'nt-toggle-mode', // זוכר את המצב שנבחר (new / all)
			lang: '', // 'he' / 'en' לכפות שפה; ריק = לפי שפת המשתמש בפורום
			// טקסטים שמזהים את שורת הסינון (הכפתור ייכנס אחרי הכפתור שמכיל אחד מהם)
			anchorTexts: ['כל התגיות', 'All tags'],
			siblingRe: /כל הנושאים|כל הקטגוריות|All topics|All categories/,
			i18n: {
				he: {
					btnTopics: 'נושאים חדשים',
					btnPosts: 'פוסטים חדשים',
					titleTopics: 'נושאים שלא נקראו',
					titlePosts: 'פוסטים שלא נקראו',
					loadNew: 'טעינת נושאים חדשים',
					noneTopics: 'אין נושאים שלא נקראו.',
					nonePosts: 'אין פוסטים שלא נקראו.',
				},
				en: {
					btnTopics: 'New topics',
					btnPosts: 'New posts',
					titleTopics: 'Unread Topics',
					titlePosts: 'Unread Posts',
					loadNew: 'Load new topics',
					noneTopics: 'No unread topics.',
					nonePosts: 'No unread posts.',
				},
			},
		};
		/* ============================================================ */

		// התאמות אופציונליות לפורום מסוים: window.NT_TOGGLE_OVERRIDES = { lang, anchorTexts, siblingRe, i18n }
		const SITE_OVERRIDES = window.NT_TOGGLE_OVERRIDES || {};
		const CFG = Object.assign({}, DEFAULTS, SITE_OVERRIDES);
		CFG.i18n = {
			he: Object.assign({}, DEFAULTS.i18n.he, (SITE_OVERRIDES.i18n || {}).he),
			en: Object.assign({}, DEFAULTS.i18n.en, (SITE_OVERRIDES.i18n || {}).en),
		};
		if (typeof CFG.siblingRe === 'string') CFG.siblingRe = new RegExp(CFG.siblingRe);

		const $ = window.$;
		const rel = () => (window.config && window.config.relative_path) || '';
		const L = () => {
			const lang = String(CFG.lang || (window.config && (window.config.userLang || window.config.defaultLang)) || 'en').toLowerCase();
			return lang.startsWith('he') ? CFG.i18n.he : CFG.i18n.en;
		};
		const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

		const isUnreadPage = () => !!(window.ajaxify && ajaxify.data && ajaxify.data.template && ajaxify.data.template.unread);
		const isNewMode = () => {
			if (!isUnreadPage()) return false;
			const sf = ajaxify.data.selectedFilter;
			if (sf && sf.filter) return sf.filter === 'new';
			return new URLSearchParams(location.search).get('filter') === 'new';
		};

		/* ---------- 0. זכירת המצב ---------- */

		function getSavedMode() {
			try { return localStorage.getItem(CFG.storageKey) === 'new' ? 'new' : 'all'; } catch (e) { return 'all'; }
		}
		function saveMode(mode) {
			try { localStorage.setItem(CFG.storageKey, mode); } catch (e) { /* ignore */ }
		}

		// בחירה ידנית = לחיצה על קישור "לא נקרא" בתוך תוכן העמוד (הכפתור שלנו או תפריט הסינון של הפורום).
		// נרשם ב-capture כדי לרוץ *לפני* הטיפול של NodeBB בלחיצה.
		document.addEventListener('click', function (e) {
			const a = e.target && e.target.closest && e.target.closest('#content a[href*="/unread"]');
			if (!a) return;
			try {
				const u = new URL(a.href, location.href);
				if (!/\/unread\/?$/.test(u.pathname)) return;
				saveMode(u.searchParams.get('filter') === 'new' ? 'new' : 'all');
			} catch (err) { /* ignore */ }
		}, true);

		// ניווט פנימי (בלי רענון) ל-/unread בלי מסנן → מתוקן מיד למצב השמור, כך שאין "הבהוב" של פוסטים
		function rewriteUnreadUrl(url) {
			if (typeof url !== 'string' || getSavedMode() !== 'new') return url;
			const m = url.replace(/^https?:\/\/[^/]+/, '').match(/^\/?(.*?)(\?[^#]*)?(#.*)?$/);
			if (!m) return url;
			const path = m[1].replace(new RegExp('^' + esc(rel().replace(/^\//, '')) + '/?'), '');
			if (path.replace(/\/$/, '') !== 'unread') return url;
			const q = new URLSearchParams(m[2] || '');
			if (q.has('filter')) return url;
			q.set('filter', 'new');
			return 'unread?' + q.toString() + (m[3] || '');
		}
		if (window.ajaxify && typeof ajaxify.go === 'function' && !ajaxify.go.__ntWrapped) {
			const origGo = ajaxify.go;
			ajaxify.go = function (url, callback, quiet) {
				return origGo.call(this, rewriteUnreadUrl(url), callback, quiet);
			};
			ajaxify.go.__ntWrapped = true;
		}

		// גיבוי: אם בכל זאת נחתנו על /unread בלי מסנן → מעבר למצב השמור
		function applySavedMode() {
			if (!isUnreadPage()) return false;
			const q = new URLSearchParams(location.search);
			if (q.has('filter') || getSavedMode() !== 'new') return false;
			q.set('filter', 'new');
			q.delete('page');
			ajaxify.go('unread?' + q.toString(), null, true); // quiet = replaceState
			return true;
		}

		/* ---------- 1. הכפתור ---------- */

		function targetPath(toNew) {
			const p = new URLSearchParams(location.search);
			p.delete('page');
			if (toNew) p.set('filter', 'new'); else p.delete('filter');
			const qs = p.toString();
			return 'unread' + (qs ? '?' + qs : '');
		}

		function findAnchor() {
			const root = document.getElementById('content') || document.body;
			for (const el of root.querySelectorAll('.btn-group, .dropdown, a, button')) {
				const text = el.textContent || '';
				if (!CFG.anchorTexts.some((t) => text.includes(t))) continue;
				let node = el;
				while (node.parentElement && node.parentElement !== root) {
					const parent = node.parentElement;
					if ([...parent.children].some((c) => c !== node && CFG.siblingRe.test(c.textContent || ''))) return node;
					node = parent;
				}
				return el;
			}
			return null;
		}

		function renderButton() {
			const old = document.getElementById(CFG.btnId);
			if (!isUnreadPage()) { if (old) old.remove(); return; }

			const newMode = isNewMode();
			const t = L();
			const label = newMode ? t.btnPosts : t.btnTopics;
			const icon = newMode ? 'fa-comments' : 'fa-star';
			if (old && old.dataset.mode === String(newMode) && old.dataset.search === location.search && old.isConnected) return;
			if (old) old.remove();

			const anchor = findAnchor();
			if (!anchor) return;

			const path = targetPath(!newMode);
			const $btn = $(
				'<a id="' + CFG.btnId + '" class="btn btn-ghost btn-sm ff-secondary d-flex gap-2 align-items-center" style="white-space:nowrap">' +
				'<i class="fa fa-fw ' + icon + ' text-primary"></i><span class="d-none d-md-inline fw-semibold"></span></a>'
			);
			$btn.attr({ href: rel() + '/' + path, title: label, 'data-mode': String(newMode), 'data-search': location.search });
			$btn.find('span').text(label);
			$btn.on('click', function (e) {
				e.preventDefault();
				saveMode(newMode ? 'all' : 'new');
				ajaxify.go(path);
			});
			$(anchor).after($btn);
		}

		/* ---------- 2. כותרת הדף ---------- */

		function applyTitle() {
			if (!isUnreadPage()) return;
			const t = L();
			const want = isNewMode() ? t.titleTopics : t.titlePosts;
			const re = new RegExp([t.titleTopics, t.titlePosts].map(esc).join('|'), 'i');
			if (re.test(document.title)) {
				const next = document.title.replace(re, want);
				if (next !== document.title) document.title = next;
			}
			// כותרות בתוך העמוד (אם הערכה מציגה כאלה)
			$('#content h1, #content h2, #content h3').each(function () {
				const txt = $(this).text().trim();
				if (txt && (txt.toLowerCase() === t.titleTopics.toLowerCase() || txt.toLowerCase() === t.titlePosts.toLowerCase()) && txt !== want) {
					$(this).text(want);
				}
			});
		}

		/* ---------- 3. הכפתור "טעינת נושאים חדשים" ---------- */

		function applyLoadAlert() {
			const a = document.getElementById('new-topics-alert');
			if (!a) return;
			if (!a.dataset.origText) {
				const tn = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
				if (!tn) return;
				a.dataset.origText = tn.textContent;
			}
			const tn = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
			if (!tn) return;
			const want = isNewMode() ? ' ' + L().loadNew : a.dataset.origText;
			if (tn.textContent !== want) tn.textContent = want;
		}

		/* ---------- 3ב. הודעת "אין נושאים שלא נקראו" ---------- */

		function applyEmptyMsg() {
			if (!isUnreadPage()) return;
			const el = document.getElementById('category-no-topics');
			if (!el) return;
			const t = L();
			const cur = el.textContent.trim();
			if (cur !== t.noneTopics && cur !== t.nonePosts) return;
			const want = isNewMode() ? t.noneTopics : t.nonePosts;
			if (cur !== want) el.textContent = want;
		}

		/* ---------- 4. המספר הכחול ---------- */

		const counts = { all: null, new: null };
		let overridden = false;

		function setBadge(count) {
			const text = count > 99 ? '99+' : String(Math.max(0, count));
			const link = $('a[href="' + rel() + '/unread"].navigation-link');
			link.find('i').toggleClass('unread-count', count > 0).attr('data-content', text);
			link.find('[component="navigation/count"]').toggleClass('hidden', count <= 0).text(text);
			$('#mobile-menu [data-unread-url="/unread"]').attr('data-content', text);
			$('[component="unread/count"][data-unread-url="/unread"]').toggleClass('hidden', count <= 0).text(text);
		}

		// איזה מספר להציג: בעמוד "לא נקרא" לפי המסנן הנוכחי, ובכל עמוד אחר לפי המצב השמור
		const wantNew = () => (isUnreadPage() ? isNewMode() : getSavedMode() === 'new');

		function applyBadge() {
			if (wantNew()) {
				if (counts.new != null) { setBadge(counts.new); overridden = true; }
			} else if (overridden && counts.all != null) {
				setBadge(counts.all);
			}
		}

		function fetchCount(filter) {
			const url = rel() + '/api/unread/total' + (filter ? '?filter=' + filter : '');
			return fetch(url, { credentials: 'same-origin' })
				.then((r) => (r.ok ? r.json() : null))
				.then((n) => { n = parseInt(n, 10); return isNaN(n) ? null : n; })
				.catch(() => null);
		}

		async function refreshCounts() {
			if (wantNew()) {
				const n = await fetchCount('new');
				if (n != null) counts.new = n;
				applyBadge();
			} else if (overridden) {
				const n = await fetchCount('');
				if (n != null) { counts.all = n; setBadge(n); overridden = false; }
			}
		}

		let rt = null;
		const scheduleRefresh = () => { clearTimeout(rt); rt = setTimeout(refreshCounts, 400); };

		function seedFromPage() {
			if (!isUnreadPage() || !window.ajaxify || typeof ajaxify.data.topicCount !== 'number') return;
			const q = new URLSearchParams(location.search);
			if (q.get('cid') || q.get('tag')) return; // ספירה מסוננת — לא מתאימה למספר הכללי
			if (isNewMode()) counts.new = ajaxify.data.topicCount; else counts.all = ajaxify.data.topicCount;
		}

		/* ---------- חיווט ---------- */

		function onPage() {
			if (applySavedMode()) return;
			seedFromPage();
			renderButton();
			applyTitle();
			applyLoadAlert();
			applyEmptyMsg();
			applyBadge();
			if (wantNew() && counts.new == null) refreshCounts();
			else if (wantNew() || overridden) scheduleRefresh();
		}

		$(window).on('action:ajaxify.end', onPage);
		// NodeBB מעדכן את המספר בעצמו (אחרי כל פוסט חדש / קריאה) — מחילים מחדש את הספירה שלנו מעליו
		$(window).on('action:unread.updateCount', function () {
			applyBadge();
			if (wantNew() || overridden) scheduleRefresh();
		});
		if (window.socket && typeof socket.on === 'function') {
			socket.on('event:new_topic', () => { if (wantNew()) scheduleRefresh(); });
		}
		setInterval(function () {
			if (!document.hidden && (wantNew() || overridden)) refreshCounts();
		}, 30000);

		// כותרת הדף נקבעת ע"י NodeBB באופן אסינכרוני (אחרי התרגום) — עוקבים אחרי <title>
		const titleEl = document.querySelector('title');
		if (titleEl) new MutationObserver(applyTitle).observe(titleEl, { childList: true, characterData: true, subtree: true });

		// ה-DOM של שורת הסינון/ההתראה יכול להיבנות מחדש — בדיקה קלה ומרוסנת
		let dt = null;
		new MutationObserver(function () {
			clearTimeout(dt);
			dt = setTimeout(function () {
				if (!isUnreadPage()) return;
				if (!document.getElementById(CFG.btnId)) renderButton();
				applyLoadAlert();
				applyEmptyMsg();
			}, 150);
		}).observe(document.body, { childList: true, subtree: true });

		onPage();
	})();
});
