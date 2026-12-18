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

    var squareSize = 3;
    var gridGap = 3;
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
      cols = Math.floor(width / (squareSize + gridGap));
      rows = Math.floor(height / (squareSize + gridGap));
      squares = [];
      for (var i = 0; i < cols; i++) {
        for (var j = 0; j < rows; j++) {
          squares.push({
            x: i * (squareSize + gridGap),
            y: j * (squareSize + gridGap),
            opacity: Math.random() * 0.15,
            target: Math.random() * 0.15,
            speed: 0.005 + Math.random() * 0.02
          });
        }
      }
    }

    function drawSquare(s) {
      ctx.beginPath();
      ctx.rect(s.x * dpr, s.y * dpr, squareSize * dpr, squareSize * dpr);
      ctx.fillStyle = "rgba(" + rgbColor + ", " + s.opacity + ")";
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
            s.target = Math.random() * 0.2;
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

    // Register the hit (fire and forget, non-blocking)
    var hitUrl = endpoint + "/api/hit";
    var payload = JSON.stringify({
      page: page,
      referrer: document.referrer || ""
    });

    if (navigator.sendBeacon) {
      try {
        navigator.sendBeacon(
          hitUrl,
          new Blob([payload], { type: "application/json" })
        );
      } catch (e) {
        fetch(hitUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true
        }).catch(function () {});
      }
    } else {
      fetch(hitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true
      }).catch(function () {});
    }

    // Fetch and display the count
    var countUrl =
      endpoint +
      "/api/count?page=" +
      encodeURIComponent(page);

    fetch(countUrl)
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

  /* ---------- Init ---------- */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initGrid();
      initCounter();
    });
  } else {
    initGrid();
    initCounter();
  }
})();
