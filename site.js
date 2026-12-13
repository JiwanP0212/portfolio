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


  // Every box in the grid drops in from above when you scroll down to it, one after another, left to right.
  // Boxes already on screen when the page opens stay put. Each box drops once.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    var boxSel = [
      "main .cols > *:not(.work-index):not(.work-list)",
      "main .work-index > li", "main .project > .media", "main .project-info > *",
      "main .back", "main .hero-image", "main .figures > *", "main .full", "main .acc",
      "main .view-bar", "main .film", "main .gallery-wrap"
    ].join(",");
    var boxes = Array.prototype.slice.call(document.querySelectorAll(boxSel));
    boxes = boxes.filter(function (el) { return !boxes.some(function (o) { return o !== el && o.contains(el); }); });
    var vh = window.innerHeight;
    boxes = boxes.filter(function (el) { return el.getBoundingClientRect().top >= vh; });   // on screen at open: leave it alone
    boxes.forEach(function (el) { el.classList.add("box-wait"); });
    var bio = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.filter(function (en) { return en.isIntersecting; })
        .sort(function (a, b) { return (a.boundingClientRect.top - b.boundingClientRect.top) || (a.boundingClientRect.left - b.boundingClientRect.left); })
        .forEach(function (en) {
          var el = en.target;
          bio.unobserve(el);
          el.style.animationDelay = Math.min(k++ * 80, 480) + "ms";
          el.classList.remove("box-wait");
          el.classList.add("box-fall");
          el.addEventListener("animationend", function done(ev) {
            if (ev.target !== el) return;
            el.classList.remove("box-fall");
            el.style.animationDelay = "";
            el.removeEventListener("animationend", done);
          });
        });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0 });
    boxes.forEach(function (el) { bio.observe(el); });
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
