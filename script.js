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

  // Sticky bar: fills in once the big logo scrolls away; the button opens the menu.
  var bar = document.querySelector("[data-site-bar]");
  if (bar) {
    var toggle = bar.querySelector("button");
    var menu = document.getElementById("site-menu");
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

  // Reviews: cards from reviews.js first, then live ones from Google. Only 5-star reviews are shown.
  var reviewSection = document.querySelector("[data-reviews]");
  if (reviewSection) {
    var reviewList = reviewSection.querySelector("ul");
    var shownNames = {};
    var add = function (parent, tag, className, text) {
      var el = document.createElement(tag);
      el.className = className;
      el.textContent = text || "";
      return parent.appendChild(el);
    };
    var addLink = function (parent, className, text, href) {
      var a = add(parent, "a", className, text);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      return a;
    };
    var addReview = function (r) {
      if (r.rating !== 5 || shownNames[r.name]) return false;
      shownNames[r.name] = true;
      var card = add(reviewList, "li", "review");
      var stars = add(card, "p", "review__stars", "★★★★★");
      stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", "5 out of 5 stars");
      var text = add(card, "p", "review__text", r.text);
      if (r.text.length > 320) {
        text.classList.add("is-clamped");
        var more = add(card, "button", "review__more", "Read more");
        more.type = "button";
        more.addEventListener("click", function () {
          more.textContent = text.classList.toggle("is-clamped") ? "Read more" : "Show less";
        });
      }
      var by = add(card, "div", "review__by");
      if (r.photo) {
        var photo = add(by, "img", "review__photo");
        photo.alt = "";
        photo.referrerPolicy = "no-referrer";
        photo.src = r.photo;
      }
      var who = add(by, "div", "");
      if (r.profile) addLink(who, "review__name", r.name, r.profile);
      else add(who, "span", "review__name", r.name);
      if (r.date) add(who, "span", "review__date", r.date);
      if (r.link) {   // live from Google: its rules ask for a link back to each review
        card.classList.add("review--live");
        var links = add(card, "p", "review__links");
        addLink(links, "", "Google Maps", r.link).setAttribute("translate", "no");
        if (r.report) addLink(links, "", "Report", r.report);
      }
      return true;
    };
    (window.LEDO_REVIEWS || []).forEach(addReview);
    reviewSection.hidden = !reviewList.children.length;

    // Each request counts toward Google's monthly quota, so ask only when a visitor gets close.
    var liveLoader = new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting) return;
      liveLoader.disconnect();
      fetch("/api/reviews")
        .then(function (res) { return res.ok ? res.json() : { reviews: [] }; })
        .then(function (data) {
          if (!data.reviews.filter(addReview).length) return;
          reviewSection.querySelector("[data-live-note]").hidden = false;
          reviewList.dispatchEvent(new Event("scroll"));   // refreshes the arrow buttons
        })
        .catch(function () { /* the reviews from reviews.js are still there */ });
    }, { rootMargin: "400px 0px" });
    if (location.protocol !== "file:") liveLoader.observe(reviewSection);
  }

  // Carousels (gallery and reviews): arrow buttons step one item; the counter follows scrolling too.
  document.querySelectorAll(".gallery__strip").forEach(function (strip) {
    if (!strip.children.length) return;
    var section = strip.closest("section");
    var items = strip.children;   // live list: reviews can be added later
    var prev = section.querySelector("[data-prev]");
    var next = section.querySelector("[data-next]");
    var current = section.querySelector("[data-current]");
    var total = section.querySelector("[data-total]");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (total) total.textContent = items.length;

    var index = function () {
      var left = strip.scrollLeft;
      var best = 0;
      Array.prototype.forEach.call(items, function (li, i) {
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
  });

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
