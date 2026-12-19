/* Theme toggle + flickering grid background + view counter */
(function () {
  "use strict";

  /* ---------- Theme ---------- */
  function getStoredTheme() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }

  function setTheme(theme) {
    var root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.style.colorScheme = theme;
    try { localStorage.setItem("theme", theme); } catch (e) {}
    updateToggleIcon(theme);
  }

  function preferredTheme() {
    var stored = getStoredTheme();
    if (stored === "dark" || stored === "light") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function updateToggleIcon(theme) {
    var sun = document.getElementById("icon-sun");
    var moon = document.getElementById("icon-moon");
    if (!sun || !moon) return;
    if (theme === "dark") {
      sun.style.display = "";
      moon.style.display = "none";
    } else {
      sun.style.display = "none";
      moon.style.display = "";
    }
  }

  window.__toggleTheme = function () {
    var current = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    setTheme(current === "dark" ? "light" : "dark");
  };

  // Apply stored theme immediately (also done inline in head to prevent FOUC,
  // this is a safety net).
  setTheme(preferredTheme());

  /* ---------- Flickering grid background ---------- */
  function initGrid() {
    var container = document.getElementById("grid-bg");
    if (!container) return;

    var canvas = document.createElement("canvas");
    container.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var squareSize = 7;
    var gridGap = 5;
    var cols = 0;
    var rows = 0;
    var squares = [];
    var dpr = window.devicePixelRatio || 1;
    var animationFrame = null;
    var lastTime = 0;
    var fps = 12;
    var interval = 1000 / fps;

    function memoizedColor() {
      var dark = document.documentElement.classList.contains("dark");
      return dark ? "149, 164, 190" : "100, 116, 139";
    }

    var rgbColor = memoizedColor();

    function setup() {
      var width = container.clientWidth;
      var height = container.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      cols = Math.ceil(width / (squareSize + gridGap));
      rows = Math.ceil(height / (squareSize + gridGap));
      squares = [];
      for (var i = 0; i < cols; i++) {
        for (var j = 0; j < rows; j++) {
          squares.push({
            x: i * (squareSize + gridGap),
            y: j * (squareSize + gridGap),
            opacity: Math.random() * 0.22,
            target: Math.random() * 0.22,
            speed: 0.005 + Math.random() * 0.02
          });
        }
      }
    }

    function flagColor(s) {
      var parts = rgbColor.split(",");
      var r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
      var w = canvas.width / dpr;
      var t = w > 0 ? s.x / w : 0.5;
      var strength = 0.65;
      var k;
      if (t < 0.5) {
        k = (0.5 - t) * 2 * strength;
        r += (58 - r) * k; g += (105 - g) * k; b += (228 - b) * k;
      } else {
        k = (t - 0.5) * 2 * strength;
        r += (228 - r) * k; g += (76 - g) * k; b += (76 - b) * k;
      }
      var mid = Math.max(0, 1 - Math.abs(t - 0.5) * 4) * 0.48;
      r += (242 - r) * mid; g += (242 - g) * mid; b += (248 - b) * mid;
      return Math.round(r) + "," + Math.round(g) + "," + Math.round(b);
    }

    function drawSquare(s) {
      ctx.beginPath();
      ctx.rect(s.x * dpr, s.y * dpr, squareSize * dpr, squareSize * dpr);
      ctx.fillStyle = "rgba(" + flagColor(s) + ", " + s.opacity + ")";
      ctx.fill();
    }

    function animate(time) {
      animationFrame = requestAnimationFrame(animate);
      if (time - lastTime < interval) return;
      lastTime = time;

      // Update color if theme changed
      var newColor = memoizedColor();
      if (newColor !== rgbColor) rgbColor = newColor;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var i = 0; i < squares.length; i++) {
        var s = squares[i];
        if (Math.abs(s.opacity - s.target) < 0.01) {
          if (Math.random() < 0.02) {
            s.target = Math.random() * 0.3;
          }
        } else {
          s.opacity += (s.target - s.opacity) * s.speed * 10;
        }
        drawSquare(s);
      }
    }

    setup();
    animationFrame = requestAnimationFrame(animate);

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(setup, 200);
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        cancelAnimationFrame(animationFrame);
      } else {
        animationFrame = requestAnimationFrame(animate);
      }
    });
  }

  /* ---------- View counter ---------- */
  function initCounter() {
    var el = document.querySelector("[data-view-counter]");
    if (!el) return;

    // Empty endpoint means same-origin (reverse-proxied /api). A non-empty
    // endpoint is an absolute base URL for a separately-hosted counter.
    var endpoint = (el.getAttribute("data-counter-endpoint") || "").replace(/\/$/, "");

    var page = el.getAttribute("data-counter-page") || window.location.pathname;

    var hitUrl = endpoint + "/api/hit";
    var countUrl = endpoint + "/api/count?page=" + encodeURIComponent(page);
    var payload = JSON.stringify({
      page: page,
      referrer: document.referrer || ""
    });

    function showCount() {
      fetch(countUrl, { cache: "no-store" })
        .then(function (r) {
          if (!r.ok) throw new Error("bad response");
          return r.json();
        })
        .then(function (data) {
          var target = el.querySelector("[data-counter-value]");
          if (target && typeof data.count === "number") {
            target.textContent = data.count.toLocaleString();
          }
        })
        .catch(function () {
          el.style.display = "none";
        });
    }

    // Register the hit, then refresh the count so it includes this view.
    // text/plain keeps this a CORS-safelisted "simple" request (no preflight);
    // the server parses the JSON body regardless of content type.
    fetch(hitUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: payload,
      keepalive: true
    })
      .catch(function () {})
      .then(showCount);
  }

  /* ---------- Email reveal (anti-scraper) ---------- */
  function initEmailReveal() {
    var wraps = document.querySelectorAll("[data-email-reveal]");
    Array.prototype.forEach.call(wraps, function (wrap) {
      var btn = wrap.querySelector("[data-email-btn]");
      var val = wrap.querySelector("[data-email-value]");
      if (!btn || !val) return;
      btn.addEventListener("click", function () {
        var u = wrap.getAttribute("data-u") || "";
        var d = wrap.getAttribute("data-d") || "";
        var addr = u + "@" + d;
        val.textContent = addr;
        val.href = "mailto:" + addr;
        val.hidden = false;
        btn.style.display = "none";
      });
    });
  }

  /* ---------- GitHub stats (no API key, cached for a day) ---------- */
  function initGithubStats() {
    var tiles = document.querySelectorAll("[data-github]");
    Array.prototype.forEach.call(tiles, function (tile) {
      var user = tile.getAttribute("data-github-user");
      var statsEl = tile.querySelector("[data-github-stats]");
      if (!user || !statsEl) return;
      var cacheKey = "ghstats:" + user;
      var DAY = 24 * 3600 * 1000;

      function render(data) {
        var r = tile.querySelector("[data-gh-repos]");
        var s = tile.querySelector("[data-gh-stars]");
        var f = tile.querySelector("[data-gh-followers]");
        if (r) r.textContent = data.repos;
        if (s) s.textContent = data.stars;
        if (f) f.textContent = data.followers;
        statsEl.hidden = false;
      }

      try {
        var cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
        if (cached && cached.t && Date.now() - cached.t < DAY && cached.d) {
          render(cached.d);
          return;
        }
      } catch (e) {}

      var headers = { Accept: "application/vnd.github+json" };
      fetch("https://api.github.com/users/" + encodeURIComponent(user), { headers: headers })
        .then(function (res) {
          if (!res.ok) throw new Error("user");
          return res.json();
        })
        .then(function (u) {
          return fetch(
            "https://api.github.com/users/" + encodeURIComponent(user) + "/repos?per_page=100",
            { headers: headers }
          )
            .then(function (res) {
              if (!res.ok) throw new Error("repos");
              return res.json();
            })
            .then(function (repos) {
              var stars = 0;
              (repos || []).forEach(function (rp) {
                stars += rp.stargazers_count || 0;
              });
              var data = {
                repos: u.public_repos,
                stars: stars,
                followers: u.followers
              };
              try {
                localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), d: data }));
              } catch (e) {}
              render(data);
            });
        })
        .catch(function () {
          /* keep stats hidden on failure */
        });
    });
  }

  /* ---------- Client-side router (no full reload; grid persists) ---------- */
  function updateDockActive() {
    var path = window.location.pathname;
    var links = document.querySelectorAll(".dock-wrapper a.dock-item[href]");
    Array.prototype.forEach.call(links, function (a) {
      if (a.target === "_blank") return;
      var u;
      try { u = new URL(a.href, window.location.href); } catch (e) { return; }
      if (u.origin !== window.location.origin) return;
      var up = u.pathname.replace(/\/$/, "") || "/";
      var active = up === "/" ? path === "/" : path.indexOf(up) === 0;
      a.classList.toggle("active", active);
    });
  }

  function spaceCornerLogos() {
    var cards = document.querySelectorAll(".card-corner");
    Array.prototype.forEach.call(cards, function (card) {
      var img = card.querySelector(".card-logo-corner");
      if (!img) return;
      function set() {
        card.style.setProperty("--logo-w", img.offsetWidth + "px");
      }
      if (img.complete && img.naturalWidth > 0) set();
      else img.addEventListener("load", set, { once: true });
    });
  }

  function reinitPage() {
    initCounter();
    initEmailReveal();
    initGithubStats();
    updateDockActive();
    spaceCornerLogos();
    initGuestbook();
  }

  function initRouter() {
    var container = document.querySelector("main.container");
    if (!container) return;
    if (!window.fetch || !window.DOMParser || !window.history || !history.pushState) return;
    var navigationId = 0;
    var currentUrl = window.location.href;

    window.addEventListener("pageshow", function (e) {
      if (e.persisted) {
        navigationId++;
        currentUrl = window.location.href;
        container.classList.remove("page-exit");
      }
    });

    window.addEventListener("hashchange", function () {
      currentUrl = window.location.href;
    });

    function delay(ms) {
      return new Promise(function (res) { window.setTimeout(res, ms); });
    }

    function updateHead(doc) {
      document.title = doc.title;
      var sels = [
        'meta[name="description"]',
        'meta[property="og:title"]',
        'meta[property="og:description"]',
        'meta[property="og:url"]',
        'meta[property="og:image"]',
        'meta[property="og:type"]',
        'meta[name="twitter:title"]',
        'meta[name="twitter:description"]',
        'meta[name="twitter:image"]',
        'link[rel="canonical"]'
      ];
      Array.prototype.forEach.call(sels, function (sel) {
        var fresh = doc.head.querySelector(sel);
        var cur = document.head.querySelector(sel);
        if (!fresh || !cur) return;
        if (fresh.tagName === "LINK") cur.setAttribute("href", fresh.getAttribute("href"));
        else cur.setAttribute("content", fresh.getAttribute("content"));
      });
      var freshLd = doc.head.querySelector('script[type="application/ld+json"]');
      var curLd = document.head.querySelector('script[type="application/ld+json"]');
      if (freshLd && curLd) curLd.textContent = freshLd.textContent;
    }

    function playEnter() {
      container.classList.remove("page-exit");
      container.style.animation = "none";
      void container.offsetWidth;
      container.style.animation = "";
    }

    function absolutizeUrls(root, base) {
      var els = root.querySelectorAll("[src], a[href]");
      Array.prototype.forEach.call(els, function (el) {
        var attr = el.hasAttribute("src") ? "src" : "href";
        var val = el.getAttribute(attr);
        if (!val || /^(https?:|data:|mailto:|tel:|#|\/)/i.test(val)) return;
        try { el.setAttribute(attr, new URL(val, base).href); } catch (e) {}
      });
    }

    function isRoutablePage(url) {
      if (url.origin !== window.location.origin) return false;
      if (url.pathname.indexOf("/api/") === 0) return false;
      if (url.pathname === "/stats" || url.pathname.indexOf("/stats/") === 0) return false;
      return true;
    }

    function shouldUseRouter(url) {
      if (!isRoutablePage(url)) return false;
      return url.pathname !== window.location.pathname || url.search !== window.location.search;
    }

    function load(url, push, scrollY) {
      var id = ++navigationId;
      container.classList.add("page-exit");
      Promise.all([
        fetch(url, { credentials: "same-origin" }).then(function (r) {
          if (!r.ok) throw new Error("fetch " + r.status);
          return r.text();
        }),
        delay(200)
      ]).then(function (res) {
        if (id !== navigationId) return;
        var doc = new DOMParser().parseFromString(res[0], "text/html");
        var newMain = doc.querySelector("main.container");
        if (!newMain) throw new Error("no main");
        container.innerHTML = newMain.innerHTML;
        absolutizeUrls(container, url);
        updateHead(doc);
        if (push) {
          history.pushState({ scrollY: 0 }, "", url);
          currentUrl = url;
        }
        reinitPage();
        playEnter();
        window.scrollTo(0, typeof scrollY === "number" ? scrollY : 0);
      }).catch(function () {
        if (id !== navigationId) return;
        if (push) window.location.href = url;
        else window.location.reload();
      });
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var t = e.target;
      var a = t && t.closest ? t.closest("a") : null;
      if (!a) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      var href = a.getAttribute("href");
      if (!href || href.charAt(0) === "#") return;
      var url;
      try { url = new URL(a.href, window.location.href); } catch (err) { return; }
      if (!shouldUseRouter(url)) return;
      e.preventDefault();
      try { history.replaceState({ scrollY: window.scrollY }, "", window.location.href); } catch (err) {}
      load(url.href, true, 0);
    });

    window.addEventListener("popstate", function (e) {
      var url;
      var previousUrl;
      try {
        url = new URL(window.location.href);
        previousUrl = new URL(currentUrl);
      } catch (err) { return; }
      var hashOnly = previousUrl.origin === url.origin
        && previousUrl.pathname === url.pathname
        && previousUrl.search === url.search
        && previousUrl.hash !== url.hash;
      currentUrl = url.href;
      if (hashOnly) {
        navigationId++;
        container.classList.remove("page-exit");
        return;
      }
      if (!isRoutablePage(url)) {
        navigationId++;
        window.location.reload();
        return;
      }
      var y = e.state && typeof e.state.scrollY === "number" ? e.state.scrollY : 0;
      load(url.href, false, y);
    });
  }

  function initTocScrollBlur() {
    var blurredArticle = null;
    var blurTimer = null;

    function stopBlur() {
      if (blurTimer) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (blurredArticle) blurredArticle.classList.remove("toc-scrolling");
      blurredArticle = null;
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var t = e.target;
      var link = t && t.closest ? t.closest('.toc a[href^="#"]') : null;
      if (!link) return;
      var href = link.getAttribute("href");
      if (!href || href === "#") return;
      var id = href.slice(1);
      try { id = decodeURIComponent(id); } catch (err) {}
      if (!document.getElementById(id)) return;
      var article = link.closest("article");
      if (!article || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      stopBlur();
      blurredArticle = article;
      void article.offsetWidth;
      article.classList.add("toc-scrolling");
      blurTimer = window.setTimeout(stopBlur, 350);
    });

    document.addEventListener("animationend", function (e) {
      if (e.target === blurredArticle && e.animationName === "toc-scroll-blur") stopBlur();
    });
  }

  /* ---------- Mobile tooltips (shared element on <body>, JS-positioned) ---------- */
  function initMobileTooltip() {
    var mq = window.matchMedia("(max-width: 640px)");
    var canHover = window.matchMedia("(hover: hover)").matches;
    var tip = document.createElement("div");
    tip.id = "mtooltip";
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    var active = null;

    function show(el) {
      if (!mq.matches) return;
      var text = el.getAttribute("data-tooltip");
      if (!text) return;
      active = el;
      tip.textContent = text;
      tip.classList.add("show");
      var r = el.getBoundingClientRect();
      var gap = 10;
      var vh = window.innerHeight;
      var th = tip.offsetHeight;
      var top;
      if (r.top + r.height / 2 > vh / 2) {
        top = r.top - gap - th;
        if (top < 8) top = r.bottom + gap;
      } else {
        top = r.bottom + gap;
        if (top + th > vh - 8) top = Math.max(8, r.top - gap - th);
      }
      tip.style.top = Math.max(8, top) + "px";
    }

    function hide() {
      active = null;
      tip.classList.remove("show");
    }

    function target(e) {
      var t = e.target;
      return t && t.closest ? t.closest("[data-tooltip]") : null;
    }

    if (canHover) {
      document.addEventListener("pointerover", function (e) {
        var el = target(e);
        if (el) show(el);
      });
      document.addEventListener("pointerout", function (e) {
        var el = target(e);
        if (el && el === active) hide();
      });
      document.addEventListener("focusin", function (e) {
        var el = target(e);
        if (el) show(el);
      });
      document.addEventListener("focusout", hide);
    } else {
      document.addEventListener("click", function (e) {
        if (!mq.matches) return;
        var el = target(e);
        if (el && (el.classList.contains("skill-pill") || el.classList.contains("gb-verified"))) {
          if (active === el && tip.classList.contains("show")) hide();
          else show(el);
        } else {
          hide();
        }
      });
    }
    window.addEventListener("scroll", function () {
      if (mq.matches) hide();
    }, { passive: true });
  }

  /* ---------- Link hover hint (blue globe + full URL above the link) ---------- */
  function initLinkHint() {
    if (!window.matchMedia("(hover: hover)").matches) return; // hover devices only
    var hint = document.createElement("div");
    hint.id = "linkhint";
    hint.innerHTML = '<svg class="lh-globe" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg><span class="lh-url"></span>';
    document.body.appendChild(hint);
    var urlSpan = hint.querySelector(".lh-url");
    var active = null;

    function qualifies(a) {
      if (!a || !a.href) return false;
      if (a.closest(".dock-wrapper")) return false;
      if (a.hasAttribute("data-tooltip")) return false;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#") return false;
      return true;
    }

    function show(a) {
      active = a;
      urlSpan.textContent = a.href;
      var r = a.getBoundingClientRect();
      var gap = 8;
      var vw = window.innerWidth;
      var hw = hint.offsetWidth;
      var hh = hint.offsetHeight;
      var top = r.top - gap - hh;
      if (top < 8) top = r.bottom + gap;
      var left = r.left;
      if (left + hw > vw - 8) left = vw - 8 - hw;
      if (left < 8) left = 8;
      hint.style.top = Math.max(8, top) + "px";
      hint.style.left = left + "px";
      hint.classList.add("show");
    }

    function hide() {
      active = null;
      hint.classList.remove("show");
    }

    document.addEventListener("pointerover", function (e) {
      var t = e.target;
      var a = t && t.closest ? t.closest("a[href]") : null;
      if (a && qualifies(a)) show(a);
    });
    document.addEventListener("pointerout", function (e) {
      var t = e.target;
      var a = t && t.closest ? t.closest("a[href]") : null;
      if (a && a === active) hide();
    });
    window.addEventListener("scroll", hide, { passive: true });
  }

  /* ---------- Guestbook ---------- */
  function initGuestbook() {
    var root = document.querySelector("[data-guestbook]");
    if (!root) return;
    var authEl = root.querySelector("[data-gb-auth]");
    var form = root.querySelector("[data-gb-form]");
    var input = root.querySelector("[data-gb-input]");
    var countEl = root.querySelector("[data-gb-count]");
    var errorEl = root.querySelector("[data-gb-error]");
    var listEl = root.querySelector("[data-gb-list]");
    var emptyEl = root.querySelector("[data-gb-empty]");
    var me = null;

    if (!window.__gbPickerClose) {
      window.__gbPickerClose = function () {
        Array.prototype.forEach.call(document.querySelectorAll(".gb-picker"), function (p) { p.hidden = true; });
      };
      document.addEventListener("click", window.__gbPickerClose);
    }

    function api(path, opts) {
      opts = opts || {};
      opts.credentials = "same-origin";
      if (opts.body && !opts.headers) opts.headers = { "Content-Type": "application/json" };
      return fetch(path, opts).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          return { status: r.status, data: data };
        });
      });
    }

    function el(tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    }

    function verifiedBadge() {
      var b = el("span", "gb-verified");
      b.setAttribute("data-tooltip", "Verified");
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="var(--card)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      return b;
    }

    function makeAvatar(username, url) {
      if (url) {
        var img = el("img", "gb-avatar");
        img.src = url;
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        return img;
      }
      return el("span", "gb-avatar gb-avatar-fallback", (username || "?").charAt(0));
    }

    function makeSignInButton() {
      var btn = el("button", "gb-btn gb-signin");
      btn.type = "button";
      btn.appendChild(el("span", "gb-fill"));
      btn.appendChild(el("span", "gb-label", "Sign in with GitHub"));
      var timer = null;
      var done = false;
      function start(e) {
        if (e.button != null && e.button !== 0) return;
        done = false;
        btn.classList.add("holding");
        timer = setTimeout(function () {
          done = true;
          btn.classList.remove("holding");
          window.location.href = "/api/auth/pocket/login";
        }, 3000);
      }
      function cancel() {
        if (timer) { clearTimeout(timer); timer = null; }
        btn.classList.remove("holding");
      }
      btn.addEventListener("pointerdown", start);
      btn.addEventListener("pointerup", cancel);
      btn.addEventListener("pointerleave", cancel);
      btn.addEventListener("pointercancel", cancel);
      btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      btn.addEventListener("click", function (e) {
        if (done) { e.preventDefault(); done = false; return; }
        cancel();
        window.location.href = "/api/auth/github/login";
      });
      return btn;
    }

    function toggleReact(id, type) {
      if (!me) return;
      api("/api/guestbook/messages/" + id + "/react", { method: "POST", body: JSON.stringify({ type: type }) })
        .then(function () { loadMessages(); });
    }

    function renderAuth() {
      authEl.innerHTML = "";
      if (me) {
        var wrap = el("span", "gb-user");
        wrap.appendChild(makeAvatar(me.username, me.avatar));
        wrap.appendChild(el("span", null, "Signed in as "));
        wrap.appendChild(el("strong", null, me.username));
        if (me.isAdmin) wrap.appendChild(verifiedBadge());
        var out = el("button", "gb-btn gb-btn-sm", "Sign out");
        out.type = "button";
        out.addEventListener("click", function () {
          api("/api/auth/logout", { method: "POST", body: "{}" }).then(function () {
            me = null;
            renderAuth();
            loadMessages();
          });
        });
        authEl.appendChild(wrap);
        authEl.appendChild(out);
        form.hidden = false;
      } else {
        authEl.appendChild(makeSignInButton());
        form.hidden = true;
      }
      loadBans();
    }

    var REACTIONS = {
      heart: "❤️",
      up: "👍",
      down: "👎",
      laugh: "😂",
      wow: "😮",
      sad: "😢",
      angry: "😡",
      check: "✅",
      cross: "❌"
    };

    function timeAgo(created) {
      var t = new Date(created.replace(" ", "T") + "Z").getTime();
      var s = Math.max(1, Math.floor((Date.now() - t) / 1000));
      if (s < 60) return s + "s ago";
      var m = Math.floor(s / 60);
      if (m < 60) return m + "m ago";
      var h = Math.floor(m / 60);
      if (h < 24) return h + "h ago";
      var d = Math.floor(h / 24);
      if (d < 30) return d + "d ago";
      return new Date(t).toLocaleDateString();
    }

    function renderMessages(messages) {
      listEl.innerHTML = "";
      emptyEl.hidden = messages.length > 0;
      messages.forEach(function (m) {
        var item = el("div", "gb-message");
        var head = el("div", "gb-message-head");
        var nameWrap = el("span", "gb-name-wrap");
        nameWrap.appendChild(makeAvatar(m.username, m.avatar));
        if (m.url) {
          var nameLink = el("a", "gb-name gb-name-link", m.username);
          nameLink.href = m.url;
          nameLink.target = "_blank";
          nameLink.rel = "noopener noreferrer";
          nameWrap.appendChild(nameLink);
        } else {
          nameWrap.appendChild(el("span", "gb-name", m.username));
        }
        if (m.verified) nameWrap.appendChild(verifiedBadge());
        head.appendChild(nameWrap);
        head.appendChild(el("span", "gb-time", timeAgo(m.created)));
        if (m.own || (me && me.isAdmin)) {
          var del = el("button", "gb-icon-btn");
          del.type = "button";
          del.setAttribute("title", "Delete message");
          del.setAttribute("aria-label", "Delete message");
          del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';
          del.addEventListener("click", function () {
            api("/api/guestbook/messages/" + m.id, { method: "DELETE" }).then(function () { loadMessages(); loadBans(); });
          });
          head.appendChild(del);
        }
        if (me && me.isAdmin) {
          var ban = el("button", "gb-del gb-ban", "Ban");
          ban.type = "button";
          ban.setAttribute("title", "Ban this user from posting for 7 days");
          ban.addEventListener("click", function () {
            api("/api/guestbook/messages/" + m.id + "/ban", { method: "POST", body: "{}" }).then(function () { loadMessages(); loadBans(); });
          });
          head.appendChild(ban);
        }
        item.appendChild(head);
        item.appendChild(el("div", "gb-body", m.body));
        var react = el("div", "gb-reactions");
        Object.keys(REACTIONS).forEach(function (type) {
          var count = m.reactions[type] || 0;
          var mine = m.mine.indexOf(type) >= 0;
          if (count === 0 && !mine) return;
          var pill = el("button", "gb-react" + (mine ? " active" : ""));
          pill.type = "button";
          if (!me) pill.setAttribute("title", "Sign in to react");
          pill.appendChild(el("span", "gb-react-emoji", REACTIONS[type]));
          pill.appendChild(el("span", "gb-react-count", String(count)));
          pill.addEventListener("click", function () { toggleReact(m.id, type); });
          react.appendChild(pill);
        });
        var pickerWrap = el("span", "gb-picker-wrap");
        var pickBtn = el("button", "gb-react gb-picker-btn");
        pickBtn.type = "button";
        pickBtn.setAttribute("title", me ? "Add reaction" : "Sign in to react");
        pickBtn.innerHTML = '<svg class="gb-picker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11v1a10 10 0 1 1-9-10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/><path d="M16 5h6"/><path d="M19 2v6"/></svg>';
        var popup = el("span", "gb-picker");
        popup.hidden = true;
        Object.keys(REACTIONS).forEach(function (type) {
          var opt = el("button", "gb-picker-opt");
          opt.type = "button";
          opt.appendChild(el("span", "gb-react-emoji", REACTIONS[type]));
          opt.addEventListener("click", function (e) {
            e.stopPropagation();
            popup.hidden = true;
            toggleReact(m.id, type);
          });
          popup.appendChild(opt);
        });
        pickBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          var willOpen = popup.hidden;
          Array.prototype.forEach.call(document.querySelectorAll(".gb-picker"), function (p) { p.hidden = true; });
          popup.hidden = !willOpen;
        });
        pickerWrap.appendChild(pickBtn);
        pickerWrap.appendChild(popup);
        react.appendChild(pickerWrap);
        item.appendChild(react);
        listEl.appendChild(item);
      });
    }

    function loadMessages() {
      return api("/api/guestbook/messages").then(function (res) {
        renderMessages(res.data.messages || []);
      });
    }

    function banReasonText(b) {
      var reason = (b.reason || "").split(",").map(function (part) {
        return part.trim().replace(/_/g, " ");
      }).filter(function (part) { return part.length > 0; }).join(", ");
      var details = (b.details || "").trim();
      if (!reason && !details) return "No reason recorded";
      if (!reason) return details;
      if (!details) return reason;
      return reason + ": " + details;
    }

    function loadBans() {
      var bansEl = root.querySelector("[data-gb-bans]");
      if (!bansEl) return;
      if (!me || !me.isAdmin) { bansEl.hidden = true; bansEl.innerHTML = ""; return; }
      api("/api/guestbook/bans").then(function (res) {
        var bans = res.data.bans || [];
        bansEl.innerHTML = "";
        if (!bans.length) { bansEl.hidden = true; return; }
        bansEl.hidden = false;
        bansEl.appendChild(el("div", "gb-bans-title", "Banned users"));
        bans.forEach(function (b) {
          var row = el("div", "gb-ban-row");
          row.appendChild(el("span", "gb-ban-user", b.username || b.user_id));
          row.appendChild(el("span", "gb-ban-reason", banReasonText(b)));
          row.appendChild(el("span", "gb-ban-until", "until " + b.until));
          var un = el("button", "gb-del", "Unban");
          un.type = "button";
          un.addEventListener("click", function () {
            api("/api/guestbook/unban", { method: "POST", body: JSON.stringify({ user_id: b.user_id }) })
              .then(function () { loadBans(); loadMessages(); });
          });
          row.appendChild(un);
          bansEl.appendChild(row);
        });
      });
    }

    input.addEventListener("input", function () {
      countEl.textContent = input.value.length + " / 1000";
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      errorEl.hidden = true;
      api("/api/guestbook/messages", { method: "POST", body: JSON.stringify({ body: input.value }) }).then(function (res) {
        if (res.status === 200) {
          input.value = "";
          countEl.textContent = "0 / 1000";
          loadMessages();
        } else {
          errorEl.textContent = res.data.error || "Could not post your message.";
          errorEl.hidden = false;
        }
      });
    });

    api("/api/auth/me").then(function (res) {
      me = res.data.user || null;
      renderAuth();
      loadMessages();
    });
  }

  /* ---------- Init ---------- */
  function boot() {
    initGrid();
    initRouter();
    initTocScrollBlur();
    initMobileTooltip();
    initLinkHint();
    reinitPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
