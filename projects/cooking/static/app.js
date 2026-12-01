// 做饭：菜谱列表、搜索、按手头食材排序、菜谱详情、收藏。
// 所有数据来自 static/recipes.json；收藏和食材勾选只保存在本机（localStorage）。
(function () {
  "use strict";

  // 家里常备的调料，不计入「缺少的食材」
  var STAPLES = ["盐", "食用油", "糖"];
  var STORAGE_KEY = "cooking.v1";

  var recipes = [];
  var pantry = new Set();   // 手头已有的食材名
  var favs = new Set();     // 收藏的菜谱 id
  var query = "";
  var favOnly = false;

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 本地存储：读写失败（隐私模式、被禁用）时就当没存过 ----------
  function loadLocal() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      pantry = new Set(Array.isArray(data.pantry) ? data.pantry : []);
      favs = new Set(Array.isArray(data.favs) ? data.favs : []);
    } catch (e) {
      pantry = new Set();
      favs = new Set();
    }
  }

  function saveLocal() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        pantry: Array.from(pantry),
        favs: Array.from(favs)
      }));
    } catch (e) {
      /* 存不了就算了，本次页面里照常使用 */
    }
  }

  // ---------- 计算 ----------
  function missingOf(recipe) {
    return recipe.ingredients
      .map(function (i) { return i.name; })
      .filter(function (name) {
        return STAPLES.indexOf(name) === -1 && !pantry.has(name);
      });
  }

  function matchesQuery(recipe, q) {
    if (!q) return true;
    if (recipe.name.indexOf(q) !== -1) return true;
    return recipe.ingredients.some(function (i) { return i.name.indexOf(q) !== -1; });
  }

  function visibleRecipes() {
    var q = query.trim();
    var list = recipes.filter(function (r) {
      return matchesQuery(r, q) && (!favOnly || favs.has(r.id));
    });
    // 勾选了食材时，缺得少的排前面；同样缺得少时，耗时短的在前
    list.sort(function (a, b) {
      var diff = missingOf(a).length - missingOf(b).length;
      if (pantry.size > 0 && diff !== 0) return diff;
      return a.minutes - b.minutes;
    });
    return list;
  }

  // ---------- 列表页 ----------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderPantryOptions() {
    var names = [];
    recipes.forEach(function (r) {
      r.ingredients.forEach(function (i) {
        if (STAPLES.indexOf(i.name) === -1 && names.indexOf(i.name) === -1) names.push(i.name);
      });
    });
    names.sort();

    var box = $("pantry-options");
    box.textContent = "";
    names.forEach(function (name) {
      var label = el("label");
      var input = document.createElement("input");
      input.type = "checkbox";
      input.value = name;
      input.checked = pantry.has(name);
      input.addEventListener("change", function () {
        if (input.checked) pantry.add(name); else pantry.delete(name);
        saveLocal();
        updatePantryCount();
        renderList();
      });
      label.appendChild(input);
      label.appendChild(el("span", "", name));
      box.appendChild(label);
    });
    updatePantryCount();
  }

  function updatePantryCount() {
    $("pantry-count").textContent = pantry.size ? "（已选 " + pantry.size + " 样）" : "";
  }

  function renderList() {
    var list = $("recipe-list");
    list.textContent = "";
    var items = visibleRecipes();

    items.forEach(function (r) {
      var li = el("li", "card");
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.addEventListener("click", function () { openDetail(r.id); });
      li.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(r.id); }
      });

      li.appendChild(el("div", "card-icon", r.icon));

      var body = el("div", "card-body");
      var title = el("div", "card-title", r.name);
      var missing = missingOf(r);
      if (pantry.size > 0) {
        var badge = el("span", "badge",
          missing.length === 0 ? "食材齐了" : "还缺 " + missing.length + " 样");
        title.appendChild(badge);
      }
      body.appendChild(title);
      body.appendChild(el("div", "card-meta",
        "约 " + r.minutes + " 分钟 · " + r.difficulty + " · " + r.ingredients.length + " 种食材"));
      li.appendChild(body);

      var star = el("button", "star", favs.has(r.id) ? "★" : "☆");
      star.type = "button";
      star.setAttribute("aria-label", favs.has(r.id) ? "取消收藏" : "收藏");
      star.setAttribute("aria-pressed", favs.has(r.id) ? "true" : "false");
      star.addEventListener("click", function (e) {
        e.stopPropagation();
        toggleFav(r.id);
      });
      li.appendChild(star);

      list.appendChild(li);
    });

    $("empty").hidden = items.length > 0;
  }

  function toggleFav(id) {
    if (favs.has(id)) favs.delete(id); else favs.add(id);
    saveLocal();
    renderList();
  }

  // ---------- 详情页 ----------
  function openDetail(id) {
    var recipe = recipes.find(function (r) { return r.id === id; });
    if (!recipe) return;
    $("list-view").hidden = true;
    $("detail-view").hidden = false;
    window.scrollTo(0, 0);
    renderDetail(recipe);
  }

  function closeDetail() {
    $("detail-view").hidden = true;
    $("list-view").hidden = false;
    renderList();
  }

  function renderDetail(recipe) {
    var root = $("detail");
    root.textContent = "";

    root.appendChild(el("h2", "", recipe.icon + " " + recipe.name));
    root.appendChild(el("div", "card-meta",
      "约 " + recipe.minutes + " 分钟 · " + recipe.difficulty));

    var favBtn = el("button", "chip", favs.has(recipe.id) ? "★ 已收藏" : "☆ 收藏");
    favBtn.type = "button";
    favBtn.style.marginTop = "10px";
    favBtn.setAttribute("aria-pressed", favs.has(recipe.id) ? "true" : "false");
    favBtn.addEventListener("click", function () {
      toggleFav(recipe.id);
      renderDetail(recipe);
    });
    root.appendChild(favBtn);

    root.appendChild(el("h3", "", "食材"));
    var ul = el("ul", "ingredients");
    recipe.ingredients.forEach(function (i) {
      var li = el("li");
      if (STAPLES.indexOf(i.name) === -1 && !pantry.has(i.name)) li.className = "missing";
      li.appendChild(el("span", "name", i.name));
      li.appendChild(el("span", "amount", i.amount));
      ul.appendChild(li);
    });
    root.appendChild(ul);

    root.appendChild(el("h3", "", "做法（点一下标记完成）"));
    var steps = el("ol", "steps");
    recipe.steps.forEach(function (text) {
      var li = el("li", "", text);
      li.addEventListener("click", function () { li.classList.toggle("done"); });
      steps.appendChild(li);
    });
    root.appendChild(steps);

    root.appendChild(el("p", "tip", "完成状态只在本页有效，刷新后会重置。"));
  }

  // ---------- 启动 ----------
  function bind() {
    $("search").addEventListener("input", function (e) {
      query = e.target.value;
      renderList();
    });

    var favToggle = $("fav-only");
    favToggle.addEventListener("click", function () {
      favOnly = !favOnly;
      favToggle.setAttribute("aria-pressed", favOnly ? "true" : "false");
      renderList();
    });

    $("pantry-clear").addEventListener("click", function () {
      pantry.clear();
      saveLocal();
      renderPantryOptions();
      renderList();
    });

    $("back-to-list").addEventListener("click", closeDetail);
  }

  function start() {
    loadLocal();
    bind();
    fetch("static/recipes.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        recipes = data;
        renderPantryOptions();
        renderList();
      })
      .catch(function () {
        $("empty").hidden = false;
        $("empty").textContent = "菜谱加载失败，请刷新页面再试。";
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
