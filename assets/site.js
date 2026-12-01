/* Small progressive enhancements. The site is complete without this file. */
(function () {
  "use strict";

  // Active nav link while scrolling (home page only)
  var links = [].slice.call(document.querySelectorAll(".nav a[href*='#']"));
  if (links.length && "IntersectionObserver" in window && document.body.classList.contains("home")) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").replace(/^.*#/, "")] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute("aria-current"); });
        var a = map[e.target.id]; if (a) a.setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  // Copy-to-clipboard buttons
  var status = document.getElementById("copy-status");
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-copy]");
    if (!b) return;
    var text = b.getAttribute("data-copy"), label = b.getAttribute("data-label") || "Text";
    function done(ok) {
      var old = b.getAttribute("data-old") || b.textContent;
      b.setAttribute("data-old", old);
      b.textContent = ok ? "Copied" : "Press Ctrl+C";
      if (status) status.textContent = ok ? label + " copied to clipboard." : "Select the text and copy it manually.";
      setTimeout(function () { b.textContent = old; }, 1800);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} document.body.removeChild(t); done(ok);
    }
  });

  // Résumé print button
  var pb = document.getElementById("print-btn");
  if (pb) { pb.hidden = false; pb.addEventListener("click", function () { window.print(); }); }

  // Lightbox (photography page)
  var dlg = document.getElementById("lightbox");
  if (dlg && dlg.showModal) {
    var thumbs = [].slice.call(document.querySelectorAll(".thumb")), cur = 0, opener = null;
    var img = document.getElementById("lb-img"), cap = document.getElementById("lb-cap");
    function show(i) {
      cur = (i + thumbs.length) % thumbs.length;
      var t = thumbs[cur];
      img.src = t.getAttribute("data-full"); img.alt = t.getAttribute("data-alt");
      cap.textContent = (cur + 1) + " / " + thumbs.length;
    }
    thumbs.forEach(function (t, i) {
      t.addEventListener("click", function () { opener = t; show(i); dlg.showModal(); document.body.classList.add("lb-open"); });
    });
    document.getElementById("lb-prev").addEventListener("click", function () { show(cur - 1); });
    document.getElementById("lb-next").addEventListener("click", function () { show(cur + 1); });
    document.getElementById("lb-close").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); show(cur - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(cur + 1); }
    });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () { document.body.classList.remove("lb-open"); if (opener) opener.focus(); });
  }
})();
