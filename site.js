/* Site-wide touches: header height (for scroll alignment) and the cursor.
   The cursor is a single ring. Mouse only; touch devices keep their normal behavior. */
(function () {
  var root = document.documentElement;

  // Header height, so full-screen project cards fit exactly under it
  var hdr = document.querySelector(".site-header");
  function setHdr() { if (hdr) root.style.setProperty("--hdr", hdr.offsetHeight + "px"); }
  setHdr();
  window.addEventListener("resize", setHdr);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setHdr);


  // Boxes drop into place as you scroll down to them. The drop follows the scroll: it starts when a box
  // comes up from the bottom of the screen and finishes once it has travelled about a third of the way up.
  // Boxes already on screen when the page opens stay put, and a box that has landed stays landed.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var frame = document.querySelector("main .frame");
    var boxes = [];
    if (frame) Array.prototype.forEach.call(frame.children, function (el) {
      if (el.classList.contains("work")) {                 // the home page project list: drop each project, not the whole list
        Array.prototype.forEach.call(el.querySelectorAll(".work-list > .project"), function (p) { boxes.push(p); });
      } else boxes.push(el);
    });
    var DIST = 110, RANGE = 0.4;
    var state = boxes.map(function (el) { return { el: el, top: 0, p: 0 }; });
    var ready = false, dropRaf = 0;
    function docTop(el) { var t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; }   // ignores transforms
    function measureDrops() {
      state.forEach(function (o) { o.top = docTop(o.el); });
      if (!ready) {
        ready = true;
        var seen = window.scrollY + window.innerHeight * 0.95;
        document.documentElement.classList.add("drops-on");
        state.forEach(function (o, i) {
          o.el.classList.add("dropslot");
          o.el.style.zIndex = state.length - i;            // each box sits above the one after it, so a falling box comes out from underneath
          if (o.top < seen) o.p = 1; else o.el.classList.add("dropbox");
        });
      }
      paintDrops();
    }
    function paintDrops() {
      dropRaf = 0;
      var vh = window.innerHeight, y = window.scrollY;
      var maxY = Math.max(0, document.documentElement.scrollHeight - vh);
      state.forEach(function (o) {
        if (o.p >= 1) {
          if (o.el.classList.contains("dropbox")) { o.el.classList.remove("dropbox"); o.el.style.transform = ""; o.el.style.opacity = ""; }
          return;
        }
        var s0 = o.top - vh, s1 = Math.max(s0 + 40, Math.min(o.top - vh * (1 - RANGE), maxY));
        o.p = Math.max(o.p, Math.min(1, Math.max(0, (y - s0) / (s1 - s0))));
        var e = o.p * o.p * (3 - 2 * o.p);                 // eases in and out, so the fall is visible through the middle of the scroll
        o.el.style.transform = o.p >= 1 ? "" : "translate3d(0," + (-(1 - e) * DIST).toFixed(1) + "px,0)";
        o.el.style.opacity = o.p >= 1 ? "" : (0.35 + 0.65 * e).toFixed(3);
        if (o.p >= 1) o.el.classList.remove("dropbox");
      });
    }
    function kickDrops() { if (!dropRaf) dropRaf = requestAnimationFrame(paintDrops); }
    if (state.length) {
      window.addEventListener("scroll", kickDrops, { passive: true });
      window.addEventListener("resize", measureDrops);
      if (document.readyState === "complete") measureDrops();
      else window.addEventListener("load", measureDrops);
      if ("ResizeObserver" in window) new ResizeObserver(function () { if (ready) measureDrops(); }).observe(document.body);
    }
  }

  // Project images drift a little toward the cursor (the zoom itself is CSS)
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var media = null;
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var m = e.target.closest ? e.target.closest(".media") : null;
      if (m !== media) {
        if (media) { media.style.removeProperty("--mx"); media.style.removeProperty("--my"); }
        media = m;
      }
      if (m) {
        var r = m.getBoundingClientRect();
        m.style.setProperty("--mx", (((e.clientX - r.left) / r.width) - 0.5) * 2);
        m.style.setProperty("--my", (((e.clientY - r.top) / r.height) - 0.5) * 2);
      }
    }, { passive: true });
  }

  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ring = document.createElement("div");
  ring.className = "cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);

  var shown = false, lastX = 0, lastY = 0, KEY = "cursor-pos";
  var showAt = function (x, y) {
    ring.style.transform = "translate(" + x + "px," + y + "px)";
    if (!shown) { shown = true; root.classList.add("has-cursor"); ring.classList.add("on"); }
  };
  // Pick up where the cursor was on the last page, so it doesn't blink out between pages
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && Date.now() - saved.t < 4000) {
      lastX = saved.x; lastY = saved.y;
      ring.style.transition = "none";          // already visible on the first frame, no fade-in
      showAt(saved.x, saved.y);
      ring.getBoundingClientRect();
      requestAnimationFrame(function () { ring.style.transition = ""; });
    }
  } catch (err) {}
  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem(KEY, JSON.stringify({ x: lastX, y: lastY, t: Date.now() })); } catch (err) {}
  });
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    lastX = e.clientX; lastY = e.clientY;
    showAt(e.clientX, e.clientY);
  }, { passive: true });
  // Hover changes after a scroll or a page change come with the pointer's position; use it so the ring never lags behind
  window.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch") return;
    lastX = e.clientX; lastY = e.clientY;
    showAt(e.clientX, e.clientY);
  }, { passive: true });
  var press = function () { ring.classList.add("down"); };
  var release = function () { ring.classList.remove("down"); };
  window.addEventListener("pointerdown", function (e) { if (e.pointerType !== "touch") press(); });
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("mouseup", release);
  window.addEventListener("dragend", release);
  window.addEventListener("contextmenu", release);
  var hide = function () { ring.classList.remove("on"); shown = false; };
  document.addEventListener("pointerleave", hide);
  window.addEventListener("blur", function () { hide(); release(); });
})();
