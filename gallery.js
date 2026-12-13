/* Photo gallery: fade-in on scroll, and a full-screen viewer.
   Each .shot is a photo. Swap the placeholder span for <img src="..." alt=""> and keep --ar (width / height). */
(function () {
  var shots = Array.prototype.slice.call(document.querySelectorAll(".gallery .shot"));
  if (!shots.length) return;

  // 1. Fade in as photos scroll into view
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.transitionDelay = Math.min(k++ * 80, 320) + "ms";
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    shots.forEach(function (s) { io.observe(s); });
  } else {
    shots.forEach(function (s) { s.classList.add("in"); });
  }
  // once a photo has faded in, drop its stagger delay so hover feels instant
  shots.forEach(function (s) {
    s.addEventListener("transitionend", function (e) { if (e.propertyName === "opacity") s.style.transitionDelay = ""; });
  });

  // Dots that show which photo you're on: the current one stretches into a pill. Click a dot to jump to that photo.
  function makeDots(box, n, pick) {
    var dots = [];
    for (var i = 0; i < n; i++) (function (i) {
      var d = document.createElement("button");
      d.type = "button"; d.className = "dot"; d.setAttribute("aria-label", "Photo " + (i + 1));
      d.addEventListener("click", function (e) { e.stopPropagation(); pick(i); });
      box.appendChild(d); dots.push(d);
    })(i);
    var on = -1;
    return function (i) {
      if (i === on) return;
      if (dots[on]) { dots[on].classList.remove("on"); dots[on].removeAttribute("aria-current"); }
      on = i; dots[i].classList.add("on"); dots[i].setAttribute("aria-current", "true");
    };
  }

  // 2. Viewer
  var lb = document.getElementById("lb");
  var stage = document.getElementById("lb-stage");
  var count = document.getElementById("lb-count");
  var cur = 0, opener = null, closing = 0;
  var lbDots = makeDots(document.getElementById("lb-dots"), shots.length, function (i) { show(i); });

  function content(i) {
    var s = shots[i], img = s.querySelector("img"), ar = s.style.getPropertyValue("--ar") || "1.5";
    var wrap = document.createElement("div");
    wrap.className = "lb-item";
    if (img) {
      var big = document.createElement("img");
      big.src = img.getAttribute("data-full") || img.currentSrc || img.src;
      big.alt = img.alt || "";
      wrap.appendChild(big);
    } else {
      var ph = document.createElement("div");
      ph.className = "lb-ph"; ph.style.setProperty("--ar", ar);
      wrap.appendChild(ph);
    }
    return wrap;
  }
  function show(i) {
    cur = (i + shots.length) % shots.length;
    stage.textContent = "";
    stage.appendChild(content(cur));
    count.textContent = "Photo " + (cur + 1) + " of " + shots.length;
    lbDots(cur);
    // warm up the neighbours
    [cur + 1, cur - 1].forEach(function (n) {
      var im = shots[(n + shots.length) % shots.length].querySelector("img");
      if (im) { var p = new Image(); p.src = im.getAttribute("data-full") || im.src; }
    });
  }
  function open(i) {
    clearTimeout(closing);
    opener = document.activeElement;
    show(i);
    lb.hidden = false;
    document.documentElement.classList.add("lb-lock");
    requestAnimationFrame(function () { lb.classList.add("open"); });
    lb.querySelector(".lb-close").focus({ preventScroll: true });
  }
  function close() {
    lb.classList.remove("open");
    document.documentElement.classList.remove("lb-lock");
    closing = setTimeout(function () { lb.hidden = true; stage.textContent = ""; }, 280);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  shots.forEach(function (s, i) { s.addEventListener("click", function () { open(i); }); });
  lb.querySelector(".lb-close").addEventListener("click", close);
  lb.querySelector(".prev").addEventListener("click", function () { show(cur - 1); });
  lb.querySelector(".next").addEventListener("click", function () { show(cur + 1); });
  // click the dark area to close
  stage.addEventListener("click", function (e) { if (e.target === stage) close(); });
  document.addEventListener("keydown", function (e) {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") show(cur + 1);
    else if (e.key === "ArrowLeft") show(cur - 1);
  });

  // swipe on touch screens
  var sx = null, sy = 0;
  stage.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // 3. Filmstrip: a sideways scroller. Two-finger swipe, drag, arrows and arrow keys all move it.
  var film = document.getElementById("film");
  if (film) {
    var scroller = document.getElementById("film-scroll"), track = document.getElementById("film-track");
    var fill = document.getElementById("film-fill"), fcount = document.getElementById("film-count");
    var prevBtn = document.getElementById("film-prev"), nextBtn = document.getElementById("film-next");
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var items = shots.map(function (s, i) {
      var b = document.createElement("button");
      b.className = "fshot"; b.type = "button";
      b.style.setProperty("--ar", s.style.getPropertyValue("--ar") || "1.5");
      b.setAttribute("aria-label", "Open photo " + (i + 1));
      var im = s.querySelector("img"), c;
      if (im) { c = document.createElement("img"); c.src = im.currentSrc || im.src; c.alt = im.alt || ""; c.decoding = "async"; c.draggable = false; }
      if (c) b.appendChild(c);
      b.addEventListener("click", function () { if (!dragged) open(i); });
      track.appendChild(b);
      return { el: b, img: im ? c : null, left: 0, w: 0 };
    });

    var raf2 = 0, viewW = 0, dragged = false, shownAt = -1;
    var filmDots = makeDots(document.getElementById("film-dots"), items.length, function (i) { goTo(i); });
    function measureFilm() {
      if (getComputedStyle(film).display === "none") return;
      viewW = scroller.clientWidth;
      // let the first and last photos reach the middle of the screen too
      var first = items[0].el.offsetWidth, last = items[items.length - 1].el.offsetWidth;
      track.style.paddingLeft = Math.max(0, viewW / 2 - first / 2) + "px";
      track.style.paddingRight = Math.max(0, viewW / 2 - last / 2) + "px";
      items.forEach(function (o) { o.left = o.el.offsetLeft; o.w = o.el.offsetWidth; });
      updateFilm();
    }
    function nearestIndex() {
      if (scroller.scrollLeft >= scroller.scrollWidth - viewW - 2) return items.length - 1;
      var x = scroller.scrollLeft + viewW / 2, idx = 0, best = Infinity;
      items.forEach(function (o, i) { var d = Math.abs(o.left + o.w / 2 - x); if (d < best) { best = d; idx = i; } });
      return idx;
    }
    function updateFilm() {
      raf2 = 0;
      if (getComputedStyle(film).display === "none") return;
      var sl = scroller.scrollLeft, max = Math.max(1, scroller.scrollWidth - viewW);
      fill.style.transform = "scaleX(" + Math.min(1, sl / max) + ")";
      items.forEach(function (o) {
        var off = o.left + o.w / 2 - sl - viewW / 2, t = Math.min(1, Math.abs(off) / (viewW * 0.55));
        var e = t * t * (3 - 2 * t);                 // smooth falloff, gentle: no sudden size jumps while swiping
        var s = 1 - 0.14 * e;
        var tx = -Math.sign(off) * (1 - s) * o.w / 2; // keep the inner edge in place so the gaps stay tight
        o.el.style.opacity = (1 - 0.5 * e).toFixed(3);
        o.el.style.transform = "translate3d(" + tx.toFixed(1) + "px,0,0) scale(" + s.toFixed(4) + ")";
        if (o.img && !calm) o.img.style.transform = "translate3d(" + (-off * 0.025).toFixed(1) + "px,0,0) scale(1.06)";
      });
      var at = nearestIndex();
      if (at !== shownAt) { shownAt = at; fcount.textContent = "Photo " + (at + 1) + " of " + items.length; }
      filmDots(at);
      prevBtn.disabled = at === 0;
      nextBtn.disabled = at === items.length - 1;
    }
    function kickFilm() { if (!raf2) raf2 = requestAnimationFrame(updateFilm); }
    scroller.addEventListener("scroll", kickFilm, { passive: true });
    window.addEventListener("resize", measureFilm);
    window.addEventListener("load", measureFilm);
    measureFilm();

    // One gesture moves exactly one photo: swipes, drags, wheel flicks, arrows and keys all land on the next photo and stop there
    var target = 0, anim = 0;
    function centerOf(i) { var o = items[i]; return Math.max(0, Math.min(scroller.scrollWidth - viewW, o.left + o.w / 2 - viewW / 2)); }
    function goTo(i) {
      target = Math.min(items.length - 1, Math.max(0, i));
      cancelAnimationFrame(anim);
      var from = scroller.scrollLeft, to = centerOf(target), t0 = performance.now(), dur = calm ? 0 : 560;
      if (!dur || Math.abs(to - from) < 1) { scroller.scrollLeft = to; return; }
      (function frame(now) {
        var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);   // quick start, soft landing
        scroller.scrollLeft = from + (to - from) * e;
        if (p < 1) anim = requestAnimationFrame(frame); else anim = 0;
      })(t0);
    }
    function step(dir) { goTo((anim ? target : nearestIndex()) + dir); }
    window.addEventListener("resize", function () { if (!anim) scroller.scrollLeft = centerOf(nearestIndex()); });

    prevBtn.addEventListener("click", function () { step(-1); });
    nextBtn.addEventListener("click", function () { step(1); });
    document.addEventListener("keydown", function (e) {
      if (!lb.hidden || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      if (getComputedStyle(film).display === "none") return;
      var r = film.getBoundingClientRect();
      if (r.top > window.innerHeight || r.bottom < 0) return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    });

    // Trackpad: a sideways swipe moves one photo. The momentum that follows is ignored until it dies down,
    // unless the fingers clearly start a fresh swipe. Up and down still scroll the page.
    var wheelLock = false, wheelTimer = 0, lastMag = 0, lastStep = 0;
    scroller.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      var mag = Math.abs(e.deltaX), now = performance.now();
      var fresh = wheelLock && mag > 12 && mag > lastMag * 2 && now - lastStep > 260;
      if ((!wheelLock || fresh) && mag > 3) { step(e.deltaX > 0 ? 1 : -1); lastStep = now; wheelLock = true; }
      lastMag = mag;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(function () { wheelLock = false; lastMag = 0; }, 160);
    }, { passive: false });

    // Drag with a mouse, or swipe with a finger: the strip follows, then lets go onto the next photo (or back if the drag was small)
    var down = false, sx0 = 0, sy0 = 0, sl0 = 0, t0d = 0, from0 = 0, horiz = false;
    scroller.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      down = true; dragged = false; horiz = false;
      sx0 = e.clientX; sy0 = e.clientY; t0d = performance.now();
      cancelAnimationFrame(anim); anim = 0;
      sl0 = scroller.scrollLeft; from0 = nearestIndex();
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - sx0, dy = e.clientY - sy0;
      if (!horiz) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) { down = false; return; }   // that was a page scroll
        horiz = true; dragged = true; film.classList.add("dragging");
      }
      scroller.scrollLeft = sl0 - dx;
    });
    function endDrag(e) {
      if (!down) return;
      down = false;
      film.classList.remove("dragging");
      if (horiz) {
        var dx = e.clientX - sx0, v = dx / Math.max(1, performance.now() - t0d);
        var dir = Math.abs(dx) > 60 || Math.abs(v) > 0.4 ? (dx < 0 ? 1 : -1) : 0;
        goTo(from0 + dir);
      }
      setTimeout(function () { dragged = false; }, 0);
    }
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    // Filmstrip / View all
    var root = document.documentElement;
    Array.prototype.forEach.call(document.querySelectorAll(".view-tab"), function (t) {
      t.addEventListener("click", function () {
        var grid = t.getAttribute("data-view") === "grid";
        root.classList.toggle("show-all", grid);
        Array.prototype.forEach.call(document.querySelectorAll(".view-tab"), function (x) { x.classList.toggle("on", x === t); });
        if (!grid) measureFilm();
      });
    });
  }
})();
