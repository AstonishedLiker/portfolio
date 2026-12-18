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

  /* ---------- Page slide transition (grid stays static) ---------- */
  function initPageTransition() {
    var container = document.querySelector("main.container");
    if (!container) return;

    window.addEventListener("pageshow", function (e) {
      if (e.persisted) container.classList.remove("page-exit");
    });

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
      try {
        url = new URL(a.href, window.location.href);
      } catch (err) {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      container.classList.add("page-exit");
      var dest = url.href;
      window.setTimeout(function () {
        window.location.href = dest;
      }, 200);
    });
  }

  /* ---------- Init ---------- */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initGrid();
      initCounter();
      initEmailReveal();
      initGithubStats();
      initPageTransition();
    });
  } else {
    initGrid();
    initCounter();
    initEmailReveal();
    initGithubStats();
    initPageTransition();
  }
})();
