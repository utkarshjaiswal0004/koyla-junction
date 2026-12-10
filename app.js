// Koyla Junction website, the menu is already in the HTML; this adds search, diet filter, section chips and motion.
(function () {
  "use strict";

  var REVEAL_SELECTOR = ".sec-head, .tile, .m-head, .grp, .story-pics, .story-copy > *, .visit-card, .map, .faq-item, .menu-dl";
  var STAGGER_MS = 70;
  var MAX_STAGGER_STEPS = 5;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Common spellings people type, mapped to the spelling the menu uses.
  var SPELLINGS = {
    paratha: "parantha", parathas: "parantha", parotha: "parantha", biriyani: "biryani", briyani: "biryani",
    panner: "paneer", panir: "paneer", chiken: "chicken", chikken: "chicken", kabab: "kebab", kabob: "kebab",
    kababs: "kebab", tikkas: "tikka", momos: "momo", chowmein: "noodles", chowmin: "noodles", daal: "dal",
    nan: "naan", lollipop: "drums", coke: "soft", pepsi: "soft", icecream: "ice cream"
  };

  /** @param {string} query @returns {string[]} lower-case search words in the menu's spelling */
  function toWords(query) {
    return query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map(function (word) {
      return SPELLINGS[word] || word;
    });
  }

  /** Every word must appear; a plural also matches its singular. @param {string} text @param {string[]} words @returns {boolean} */
  function matchesWords(text, words) {
    return words.every(function (word) {
      if (text.indexOf(word) !== -1) return true;
      return word.length > 3 && word.slice(-1) === "s" && text.indexOf(word.slice(0, -1)) !== -1;
    });
  }

  /**
   * Dish name plus the leading word of its section ("Chinese", "Tandoori", "Rice"), as plain lower-case words.
   * Only the leading word is used so that "biryani" does not pull in every dish under "Rice & Biryani".
   * @param {HTMLElement} row @returns {string}
   */
  function headText(row) {
    var section = row.closest(".m-sec");
    var lead = section ? section.querySelector("h3").textContent.trim().split(/\s+/)[0] : "";
    return (row.querySelector(".row-name").textContent + " " + lead).toLowerCase().replace(/[^a-z0-9]+/g, " ");
  }

  /**
   * Shows the rows that match. Dish names and section titles are tried first; descriptions are only
   * used when no name matches, so "butter chicken" does not list every curry finished with butter.
   * @param {HTMLElement} root @param {{words:string[],diet:string}} state @returns {number} visible rows
   */
  function applyFilter(root, state) {
    var rows = Array.prototype.slice.call(root.querySelectorAll(".row"));
    var inDiet = rows.filter(function (row) { return state.diet === "all" || row.dataset.mark.indexOf(state.diet) !== -1; });
    var byName = inDiet.filter(function (row) { return matchesWords(headText(row), state.words); });
    var visible = byName.length ? byName : inDiet.filter(function (row) { return matchesWords(row.dataset.text, state.words); });
    rows.forEach(function (row) { row.hidden = visible.indexOf(row) === -1; });
    root.querySelectorAll(".grp").forEach(function (grp) {
      grp.hidden = !grp.querySelector(".row:not([hidden])");
      if (!grp.hidden) grp.classList.add("in");
    });
    root.querySelectorAll(".m-sec").forEach(function (sec) { sec.hidden = !sec.querySelector(".row:not([hidden])"); });
    return visible.length;
  }

  /** @param {HTMLElement} cats */
  function watchActiveSection(cats) {
    if (!("IntersectionObserver" in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        cats.querySelectorAll(".chip").forEach(function (chip) {
          var isOn = chip.getAttribute("href") === "#" + entry.target.id;
          chip.classList.toggle("is-on", isOn);
          if (isOn) cats.scrollTo({ left: chip.offsetLeft - cats.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
        });
      });
    }, { rootMargin: "-25% 0px -70% 0px" });
    document.querySelectorAll(".m-sec").forEach(function (sec) { observer.observe(sec); });
  }

  function initMenu() {
    var root = document.getElementById("menu-root");
    var cats = document.getElementById("menu-cats");
    var empty = document.getElementById("menu-empty");
    var search = document.getElementById("menu-search");
    if (!root || !cats || !empty || !search) return;

    var count = document.getElementById("menu-count");
    var clear = document.getElementById("menu-clear");
    var state = { words: [], diet: "all" };
    function refresh(next) {
      state = Object.assign({}, state, next);
      var shown = applyFilter(root, state);
      var filtering = state.words.length > 0 || state.diet !== "all";
      empty.hidden = shown > 0;
      if (count) {
        count.hidden = !filtering || shown === 0;
        count.textContent = shown + (shown === 1 ? " dish" : " dishes") + " found";
      }
      if (clear) clear.hidden = search.value === "";
      cats.querySelectorAll(".chip").forEach(function (chip) {
        var target = document.getElementById(chip.getAttribute("href").slice(1));
        chip.hidden = !target || target.hidden;
      });
    }
    function runSearch() {
      refresh({ words: toWords(search.value) });
      var url = new URL(window.location.href);
      if (search.value.trim()) url.searchParams.set("q", search.value.trim());
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }
    search.addEventListener("input", runSearch);
    search.addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); root.scrollIntoView({ block: "start" }); search.blur(); }
      if (event.key === "Escape") { search.value = ""; runSearch(); }
    });
    if (clear) clear.addEventListener("click", function () { search.value = ""; runSearch(); search.focus(); });
    var initialQuery = new URLSearchParams(window.location.search).get("q");
    if (initialQuery) { search.value = initialQuery.slice(0, 60); runSearch(); }
    document.querySelectorAll(".diet .chip").forEach(function (button) {
      button.addEventListener("click", function () {
        document.querySelectorAll(".diet .chip").forEach(function (other) {
          other.classList.toggle("is-on", other === button);
          other.setAttribute("aria-pressed", String(other === button));
        });
        refresh({ diet: button.dataset.diet || "all" });
      });
    });
    watchActiveSection(cats);
  }

  /** Fade and lift blocks into place as they scroll into view. */
  function initReveal() {
    var blocks = document.querySelectorAll(REVEAL_SELECTOR);
    if (reducedMotion || !("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("motion");
    var observer = new IntersectionObserver(function (entries) {
      var step = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty("--delay", Math.min(step, MAX_STAGGER_STEPS) * STAGGER_MS + "ms");
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
        step += 1;
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    blocks.forEach(function (block) {
      block.classList.add("reveal");
      observer.observe(block);
    });
  }

  /** Scroll progress bar, compact header and a gentle parallax on the hero plates. */
  function initScrollEffects() {
    var root = document.documentElement;
    var nav = document.querySelector(".nav");
    var ticking = false;
    function update() {
      var max = root.scrollHeight - window.innerHeight;
      root.style.setProperty("--progress", max > 0 ? String(window.scrollY / max) : "0");
      if (!reducedMotion) root.style.setProperty("--sy", String(Math.min(window.scrollY, window.innerHeight)));
      if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 40);
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  /** Signature tiles lean towards the pointer. */
  function initTilt() {
    if (reducedMotion || !window.matchMedia("(hover: hover)").matches) return;
    document.querySelectorAll(".tile").forEach(function (tile) {
      tile.addEventListener("pointermove", function (event) {
        var box = tile.getBoundingClientRect();
        tile.style.setProperty("--rx", ((event.clientY - box.top) / box.height - 0.5) * -6 + "deg");
        tile.style.setProperty("--ry", ((event.clientX - box.left) / box.width - 0.5) * 6 + "deg");
      });
      tile.addEventListener("pointerleave", function () {
        tile.style.setProperty("--rx", "0deg");
        tile.style.setProperty("--ry", "0deg");
      });
    });
  }

  /** Native share sheet where the browser has one, plus copy-link with a visible confirmation. */
  function initShare() {
    var shareUrl = window.location.origin + window.location.pathname;
    var status = document.getElementById("share-status");
    var nativeButton = document.getElementById("share-native");
    var copyButton = document.getElementById("share-copy");
    function say(message) { if (status) status.textContent = message; }
    if (nativeButton && navigator.share) {
      nativeButton.hidden = false;
      nativeButton.addEventListener("click", function () {
        navigator.share({ title: "Koyla Junction", text: "Koyla Junction menu and location", url: shareUrl })
          .catch(function (error) { if (error && error.name !== "AbortError") say("Could not open sharing. Use Copy link instead."); });
      });
    }
    if (copyButton) {
      copyButton.addEventListener("click", function () {
        if (!navigator.clipboard) { say("Copy this link: " + shareUrl); return; }
        navigator.clipboard.writeText(shareUrl)
          .then(function () { say("Link copied."); })
          .catch(function () { say("Copy this link: " + shareUrl); });
      });
    }
  }

  var STOKE_MS = 1800;

  /** Tapping the coal bed stokes it: the embers flare and sparks fly for a moment. */
  function initCoal() {
    Array.prototype.forEach.call(document.querySelectorAll(".coalbed"), function (bed) {
      var timer = 0;
      bed.addEventListener("click", function () {
        bed.classList.add("is-stoked");
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { bed.classList.remove("is-stoked"); }, STOKE_MS);
      });
    });
  }

  var WELCOME_KEY = "kj-welcomed";

  /** Every visitor gets a short welcome once per visit; a QR scan (?src=qr) always shows it. */
  function initWelcome() {
    var dialog = document.getElementById("welcome");
    var url = new URL(window.location.href);
    if (!dialog || typeof dialog.showModal !== "function") return;
    var fromQr = url.searchParams.get("src") === "qr";
    var seen = false;
    try {
      seen = window.sessionStorage.getItem(WELCOME_KEY) === "1";
      window.sessionStorage.setItem(WELCOME_KEY, "1");
    } catch (error) {
      seen = false; // private browsing can block storage; showing the welcome again is harmless
    }
    if (!fromQr && seen) return;
    if (fromQr) {
      var kicker = document.getElementById("welcome-kicker");
      if (kicker) kicker.textContent = "Thanks for scanning";
      url.searchParams.delete("src");
      window.history.replaceState(null, "", url);
    }
    dialog.showModal();
    dialog.addEventListener("click", function (event) {
      var closer = event.target.closest("[data-close]");
      if (!closer && event.target !== dialog) return;
      dialog.close();
      var target = closer && closer.dataset.go ? document.querySelector(closer.dataset.go) : null;
      // Wait a frame: closing the dialog returns focus, which would cancel a scroll started in the same tick.
      if (target) window.requestAnimationFrame(function () { target.scrollIntoView({ block: "start" }); });
    });
  }

  function init() {
    initMenu();
    initWelcome();
    initCoal();
    initShare();
    initReveal();
    initScrollEffects();
    initTilt();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
