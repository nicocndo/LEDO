// Shows whether the shop is open right now (New York time) and marks today's hours.
(function () {
  // [open hour, close hour] for each weekday, 0 = Sunday
  var HOURS = { 0: [10, 18], 1: [10, 20], 2: [10, 20], 3: [10, 20], 4: [10, 20], 5: [10, 20], 6: [10, 19] };
  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function nyNow() {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23"
    }).formatToParts(new Date());
    var get = function (t) { return parts.find(function (p) { return p.type === t; }).value; };
    var day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
    return { day: day, hour: Number(get("hour")) + Number(get("minute")) / 60 };
  }

  function fmt(h) { return h > 12 ? (h - 12) + "pm" : h === 12 ? "noon" : h + "am"; }

  var now = nyNow();
  var today = HOURS[now.day];

  document.querySelectorAll(".hours tr[data-days]").forEach(function (row) {
    if (row.dataset.days.split(",").map(Number).indexOf(now.day) !== -1) row.setAttribute("data-today", "");
  });

  var status = document.querySelector("[data-status]");
  if (status) {
    var open = now.hour >= today[0] && now.hour < today[1];
    status.dataset.open = String(open);
    if (open) {
      status.textContent = "Open now until " + fmt(today[1]);
    } else if (now.hour < today[0]) {
      status.textContent = "Opens today at " + fmt(today[0]);
    } else {
      var next = (now.day + 1) % 7;
      status.textContent = "Closed now. Opens " + DAY_NAMES[next] + " at " + fmt(HOURS[next][0]);
    }
  }

  // Mobile bar: fills in once the big logo scrolls away; the button opens the menu.
  var bar = document.querySelector("[data-mobile-bar]");
  if (bar) {
    var toggle = bar.querySelector("button");
    var menu = document.getElementById("mobile-menu");
    var setMenu = function (isOpen) {
      menu.hidden = !isOpen;
      toggle.setAttribute("aria-expanded", String(isOpen));
      bar.classList.toggle("is-open", isOpen);
    };
    bar.hidden = false;
    toggle.addEventListener("click", function () { setMenu(menu.hidden); });
    bar.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", function (e) { if (!bar.contains(e.target)) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { setMenu(false); toggle.focus(); }
    });
    new IntersectionObserver(function (entries) {
      bar.classList.toggle("is-scrolled", !entries[entries.length - 1].isIntersecting);
    }).observe(document.querySelector(".masthead"));
  }

  // Gallery: arrow buttons step one photo; the counter follows scrolling too.
  var strip = document.querySelector(".gallery__strip");
  if (strip) {
    var items = Array.prototype.slice.call(strip.children);
    var prev = document.querySelector("[data-prev]");
    var next = document.querySelector("[data-next]");
    var current = document.querySelector("[data-current]");
    var total = document.querySelector("[data-total]");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (total) total.textContent = items.length;

    var index = function () {
      var left = strip.scrollLeft;
      var best = 0;
      items.forEach(function (li, i) {
        if (Math.abs(li.offsetLeft - strip.offsetLeft - left) < Math.abs(items[best].offsetLeft - strip.offsetLeft - left)) best = i;
      });
      return best;
    };
    var update = function () {
      var i = index();
      var atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
      if (atEnd) i = items.length - 1;
      if (current) current.textContent = i + 1;
      prev.disabled = strip.scrollLeft <= 4;
      next.disabled = atEnd;
    };
    var go = function (step) {
      var target = items[Math.max(0, Math.min(items.length - 1, index() + step))];
      strip.scrollTo({ left: target.offsetLeft - strip.offsetLeft, behavior: reduce ? "auto" : "smooth" });
    };
    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    strip.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });
    update();
  }

  // Fade sections in as they scroll into view. To animate something new, add it to REVEAL.
  var REVEAL = ".story__photo, .story__text > *, .section-head > *, .tile, .gallery__strip, .faq details, " +
    ".closer__inner > h2, .closer__grid > *";
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var revealer = new IntersectionObserver(function (entries) {
      var shown = 0;
      entries.forEach(function (entry) {
        var el = entry.target;
        if (entry.isIntersecting) {
          // Items that arrive together follow one another
          el.style.animationDelay = Math.min(shown++, 5) * 90 + "ms";
          el.classList.add("is-in");
        } else if (entry.boundingClientRect.bottom < 0) {
          el.classList.remove("reveal");   // already scrolled past, e.g. after a reload mid-page
        } else {
          return;
        }
        revealer.unobserve(el);
      });
    }, { rootMargin: "0px 0px -60px 0px" });

    document.querySelectorAll(REVEAL).forEach(function (el) {
      el.classList.add("reveal");
      el.addEventListener("animationend", function (e) {
        if (e.target !== el) return;
        el.classList.remove("reveal", "is-in");
        el.style.animationDelay = "";
      });
      revealer.observe(el);
    });
  }

  var year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();
