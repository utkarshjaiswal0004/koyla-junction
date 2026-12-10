// Koyla Junction website — renders the menu from window.KJ_MENU and wires search, diet filter and section chips.
(function () {
  "use strict";

  /**
   * @param {string} tag
   * @param {string} [className]
   * @param {string} [text]
   * @returns {HTMLElement}
   */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /** @param {string} price @returns {string} */
  function formatPrice(price) {
    return /^\d/.test(price) ? "₹" + price : price;
  }

  /** @param {{name:string,price:string,desc:string,mark:string,tag:string}} item @returns {HTMLElement} */
  function buildRow(item) {
    var row = el("div", "row");
    row.dataset.mark = item.mark;
    row.dataset.text = (item.name + " " + item.desc).toLowerCase();
    var top = el("div", "row-top");
    item.mark.split("").forEach(function (m) {
      var mark = el("i", "mk " + m);
      mark.setAttribute("role", "img");
      mark.setAttribute("aria-label", m === "v" ? "Vegetarian" : "Non-vegetarian");
      top.appendChild(mark);
    });
    top.appendChild(el("span", "row-name", item.name));
    if (item.tag) top.appendChild(el("span", "badge", item.tag));
    top.appendChild(el("span", "row-price", formatPrice(item.price)));
    row.appendChild(top);
    if (item.desc) row.appendChild(el("p", "row-desc", item.desc));
    return row;
  }

  /** @param {{photo:string|null,items:Array}} group @returns {HTMLElement} */
  function buildGroup(group) {
    var many = group.items.length > 1 ? " many" : "";
    var card = el("article", "grp" + many + (group.photo ? "" : " no-pic"));
    if (group.photo) {
      var pic = el("img", "grp-pic");
      pic.src = "img/" + group.photo + ".jpg";
      pic.alt = group.items[0].name;
      pic.loading = "lazy";
      pic.width = 104;
      pic.height = 104;
      card.appendChild(pic);
    }
    var rows = el("div", "rows");
    group.items.forEach(function (item) { rows.appendChild(buildRow(item)); });
    card.appendChild(rows);
    return card;
  }

  /** @param {{id:string,title:string,note:string,groups:Array}} section @returns {HTMLElement} */
  function buildSection(section) {
    var wrap = el("section", "m-sec");
    wrap.id = "sec-" + section.id;
    var head = el("header", "m-head");
    head.appendChild(el("h3", "", section.title));
    if (section.note) head.appendChild(el("span", "m-note", section.note));
    wrap.appendChild(head);
    var groups = el("div", "groups");
    section.groups.forEach(function (group) { groups.appendChild(buildGroup(group)); });
    wrap.appendChild(groups);
    return wrap;
  }

  /** @param {HTMLElement} root @param {{query:string,diet:string}} state @returns {number} visible rows */
  function applyFilter(root, state) {
    var shown = 0;
    root.querySelectorAll(".m-sec").forEach(function (sec) {
      var secShown = 0;
      sec.querySelectorAll(".grp").forEach(function (grp) {
        var grpShown = 0;
        grp.querySelectorAll(".row").forEach(function (row) {
          var okDiet = state.diet === "all" || row.dataset.mark.indexOf(state.diet) !== -1;
          var okText = !state.query || row.dataset.text.indexOf(state.query) !== -1;
          row.hidden = !(okDiet && okText);
          if (!row.hidden) grpShown += 1;
        });
        grp.hidden = grpShown === 0;
        secShown += grpShown;
      });
      sec.hidden = secShown === 0;
      shown += secShown;
    });
    return shown;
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

  function init() {
    var root = document.getElementById("menu-root");
    var cats = document.getElementById("menu-cats");
    var empty = document.getElementById("menu-empty");
    var search = document.getElementById("menu-search");
    var menu = window.KJ_MENU;
    if (!root || !cats || !empty || !search) return;
    if (!menu || !Array.isArray(menu.sections)) {
      empty.hidden = false;
      empty.textContent = "The menu could not be loaded. Please open the PDF menu below or call us.";
      return;
    }

    menu.sections.forEach(function (section) {
      root.appendChild(buildSection(section));
      var chip = el("a", "chip", section.title);
      chip.href = "#sec-" + section.id;
      cats.appendChild(chip);
    });

    var state = { query: "", diet: "all" };
    function refresh(next) {
      state = Object.assign({}, state, next);
      empty.hidden = applyFilter(root, state) > 0;
      cats.querySelectorAll(".chip").forEach(function (chip) {
        var target = document.getElementById(chip.getAttribute("href").slice(1));
        chip.hidden = !target || target.hidden;
      });
    }
    search.addEventListener("input", function () { refresh({ query: search.value.trim().toLowerCase() }); });
    document.querySelectorAll(".diet .chip").forEach(function (button) {
      button.addEventListener("click", function () {
        document.querySelectorAll(".diet .chip").forEach(function (other) { other.classList.toggle("is-on", other === button); });
        refresh({ diet: button.dataset.diet || "all" });
      });
    });
    watchActiveSection(cats);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
