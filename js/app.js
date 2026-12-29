(function () {
var BUILTIN_NODES = [
  "https://ghfast.top/", "https://proxy.gitwarp.top/", "https://gh-al.gitwarp.top/",
  "https://gh-proxy.org/", "https://gh-proxy.com/", "https://v4.gh-proxy.org/",
  "https://v6.gh-proxy.org/", "https://axisnow.gh-proxy.org/", "https://cdn.gh-proxy.org/",
  "https://git.yylx.win/", "https://fastgit.cc/", "https://ghproxy.felicity.land/"
];
var ALLOWED_HOSTS = ["github.com","www.github.com","raw.githubusercontent.com","gist.github.com","gist.githubusercontent.com","codeload.github.com","objects.githubusercontent.com","release-assets.githubusercontent.com","gitlab.com"];
var TEST_TIMEOUT = 8000, COUNTDOWN_SECONDS = 3;
var STORE_SELECTED = "ghacc.selected", STORE_AUTOPICK = "ghacc.autopick", STORE_CUSTOM = "ghacc.customNodes", THEME_KEY = "ghjs-theme";
function $(id) { return document.getElementById(id); }
var input = $("ghUrl"), clearBtn = $("clearBtn"), inputBox = $("inputBox"), goBtn = $("goBtn"),
  grid = $("nodeGrid"), testBtn = $("testBtn"), testBtnText = $("testBtnText"),
  testSummary = $("testSummary"), autoPick = $("autoPick"), addBtn = $("addBtn"),
  addRow = $("addRow"), addInput = $("addInput"), addConfirm = $("addConfirm"), addCancel = $("addCancel"),
  resultPanel = $("result"), finalLink = $("finalLink"), resultTip = $("resultTip"), copyBtn = $("copyBtn"),
  copyArea = $("copyArea"), countBar = $("countBar"), countText = $("countText"),
  cancelBtn = $("cancelBtn"), jumpNowBtn = $("jumpNowBtn"), toast = $("toast"),
  statusLine = $("statusLine"), themeBtn = $("themeBtn");
var cards = {}; // url -> {el,dot,lat}
var customNodes = loadCustomNodes();
var selected = null;
try { selected = localStorage.getItem(STORE_SELECTED); } catch (e) {}
if (!selected || indexOfArr(allNodes(), selected) < 0) selected = null;
var testing = false, countdownTimer = null, countdownLink = null, toastTimer = null;

function indexOfArr(a, v) { for (var i = 0; i < a.length; i++) if (a[i] === v) return i; return -1; }
function loadCustomNodes() {
  try {
    var arr = JSON.parse(localStorage.getItem(STORE_CUSTOM) || "[]"), out = [], i;
    if (!arr || typeof arr.length !== "number") return [];
    for (i = 0; i < arr.length; i++) if (typeof arr[i] === "string" && /^https?:\/\//i.test(arr[i])) out.push(arr[i]);
    return out;
  } catch (e) { return []; }
}
function saveCustomNodes() { try { localStorage.setItem(STORE_CUSTOM, JSON.stringify(customNodes)); } catch (e) {} }
function allNodes() { return BUILTIN_NODES.concat(customNodes); }
function hostOf(url) { var m = /^https?:\/\/([^\/:?#]+)/i.exec(url); return m ? m[1] : url; }
function showToast(msg, type) {
  toast.textContent = msg; toast.className = "toast" + (type ? " " + type : ""); toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.hidden = true; }, 2600);
}
function setStatus(msg, type) {
  if (!msg) { statusLine.hidden = true; return; }
  statusLine.textContent = msg; statusLine.className = "status-line" + (type ? " " + type : ""); statusLine.hidden = false;
}
function parseUrl(raw) {
  var url = raw.replace(/^\s+|\s+$/g, "");
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  var m = /^(https?):\/\/([^\/:?#]+)(?::\d+)?(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i.exec(url);
  if (!m) return null;
  return { protocol: m[1].toLowerCase() + ":", hostname: m[2].toLowerCase(), pathname: m[3] || "/", href: url };
}
function normalizeUrl(raw) {
  var u = parseUrl(raw);
  if (!u || u.protocol !== "https:") return null;
  if (indexOfArr(ALLOWED_HOSTS, u.hostname) < 0) return null;
  if (!u.pathname || u.pathname === "/") return null;
  return u.href;
}
function normalizeNodeUrl(raw) {
  var u = parseUrl(raw);
  if (!u) return null;
  var href = u.href.split("#")[0];
  return href.replace(/\/?$/, "/");
}
function latencyClass(ms) { return ms <= 300 ? "ok" : ms <= 800 ? "good" : ms <= 1600 ? "slow" : "bad"; }
function setCardState(url, state) {
  var c = cards[url]; if (!c) return;
  c.el.className = "node"; c.dot.className = "dot";
  if (state === "testing") { c.dot.className += " testing"; c.lat.textContent = "..."; }
  else if (state === "idle") { c.lat.textContent = "--"; }
  else if (state === "fail") { c.dot.className += " fail"; c.lat.textContent = "超时"; }
  else { c.dot.className += " " + latencyClass(state); c.lat.textContent = state + "ms"; }
  if (url === selected) c.el.className += " selected";
}
function refreshSelected() {
  var nodes = allNodes(), i;
  for (i = 0; i < nodes.length; i++) {
    var c = cards[nodes[i]]; if (!c) continue;
    c.el.className = "node" + (nodes[i] === selected ? " selected" : "");
  }
}
function selectNode(url) {
  selected = url;
  try { localStorage.setItem(STORE_SELECTED, url); } catch (e) {}
  refreshSelected();
}
function renderGrid() {
  grid.innerHTML = ""; cards = {};
  var nodes = allNodes(), i;
  for (i = 0; i < nodes.length; i++) (function (url) {
    var el = document.createElement("div");
    el.className = "node"; el.tabIndex = 0; el.setAttribute("role", "button");
    var dot = document.createElement("span"); dot.className = "dot";
    var name = document.createElement("span"); name.className = "node-name"; name.textContent = hostOf(url);
    var lat = document.createElement("span"); lat.className = "lat"; lat.textContent = "--";
    el.appendChild(dot); el.appendChild(name); el.appendChild(lat);
    if (indexOfArr(BUILTIN_NODES, url) < 0) {
      var del = document.createElement("button");
      del.type = "button"; del.className = "node-del"; del.title = "删除该线路";
      del.setAttribute("aria-label", "删除该线路"); del.textContent = "×";
      del.onclick = function (e) { if (e && e.stopPropagation) e.stopPropagation(); deleteNode(url); };
      el.appendChild(del);
    }
    el.onclick = function () { selectNode(url); };
    el.onkeydown = function (e) { e = e || window.event; if (e.keyCode === 13 || e.keyCode === 32) { if (e.preventDefault) e.preventDefault(); selectNode(url); } };
    grid.appendChild(el);
    cards[url] = { el: el, dot: dot, lat: lat };
  })(nodes[i]);
  refreshSelected();
}
function deleteNode(url) {
  if (testing) return;
  var out = [], i;
  for (i = 0; i < customNodes.length; i++) if (customNodes[i] !== url) out.push(customNodes[i]);
  customNodes = out; saveCustomNodes();
  if (selected === url) { selected = null; try { localStorage.removeItem(STORE_SELECTED); } catch (e) {} }
  renderGrid(); showToast("已删除线路 " + hostOf(url), "ok");
}
/* Image probe: onload/onerror both mean server responded; only timeout = unreachable. Via-safe. */
function testNode(url, cb) {
  var start = new Date().getTime(), done = false;
  var img = new Image();
  var timer = setTimeout(function () { finish(-1); }, TEST_TIMEOUT);
  function finish(ms) {
    if (done) return; done = true; clearTimeout(timer);
    img.onload = null; img.onerror = null;
    try { img.src = "about:blank"; } catch (e) {}
    cb(ms);
  }
  img.onload = function () { finish(Math.max(1, new Date().getTime() - start)); };
  img.onerror = function () { finish(Math.max(1, new Date().getTime() - start)); };
  img.src = url + "favicon.ico?_t=" + start;
}
function runTest(cb) {
  if (testing) { if (cb) cb(); return; }
  testing = true;
  testBtn.disabled = true; addBtn.disabled = true;
  testBtnText.textContent = "测速中"; testSummary.hidden = true;
  setStatus("正在测速 12+ 条线路，请稍候…");
  var nodes = allNodes(), results = {}, queue = nodes.slice(), active = 0, finished = 0, i;
  for (i = 0; i < nodes.length; i++) setCardState(nodes[i], "testing");
  function launch() {
    while (active < 4 && queue.length) {
      (function (url) {
        active++;
        testNode(url, function (ms) {
          active--; finished++; results[url] = ms;
          setCardState(url, ms >= 0 ? ms : "fail");
          if (finished >= nodes.length) finishAll();
          else launch();
        });
      })(queue.shift());
    }
  }
  function finishAll() {
    var sorted = nodes.slice();
    sorted.sort(function (a, b) {
      var ma = results[a], mb = results[b];
      if (ma < 0 && mb < 0) return 0;
      if (ma < 0) return 1;
      if (mb < 0) return -1;
      return ma - mb;
    });
    var j, ok = [];
    for (j = 0; j < sorted.length; j++) { grid.appendChild(cards[sorted[j]].el); if (results[sorted[j]] >= 0) ok.push(sorted[j]); }
    if (ok.length) {
      testSummary.textContent = "测速完成：" + ok.length + " 条可用 / " + (nodes.length - ok.length) + " 条超时，最快线路 " + hostOf(ok[0]) + "（" + results[ok[0]] + "ms）";
      setStatus("测速完成，最快：" + hostOf(ok[0]) + "（" + results[ok[0]] + "ms）", "success");
      if (autoPick.checked) selectNode(ok[0]);
    } else {
      testSummary.textContent = "测速完成：所有线路均超时，请检查网络后重试";
      setStatus("所有线路均超时，请检查网络后重试", "error");
    }
    testSummary.hidden = false;
    testing = false; testBtn.disabled = false; addBtn.disabled = false;
    testBtnText.textContent = "重新测速";
    if (cb) cb();
  }
  launch();
}
function toggleAddRow(show) {
  addRow.hidden = !show; addBtn.hidden = show;
  if (show) addInput.focus();
}
function addCustomNode() {
  var normalized = normalizeNodeUrl(addInput.value);
  if (!normalized) { showToast("请输入有效的线路地址，如 https://example.workers.dev/", "err"); setStatus("线路地址无效，请检查后重试", "error"); addInput.focus(); return; }
  if (indexOfArr(allNodes(), normalized) >= 0) { showToast("该线路已存在", "err"); return; }
  if (window.location.protocol === "https:" && normalized.indexOf("http:") === 0) showToast("提示：HTTP 线路在 HTTPS 页面下可能无法测速", "err");
  customNodes.push(normalized); saveCustomNodes();
  addInput.value = ""; renderGrid(); toggleAddRow(false);
  showToast("已添加线路 " + hostOf(normalized), "ok");
  testBtn.disabled = true; setCardState(normalized, "testing");
  testNode(normalized, function (ms) {
    setCardState(normalized, ms >= 0 ? ms : "fail");
    testBtn.disabled = false;
  });
}
function stopCountdown(msg) {
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  if (msg) { countText.textContent = msg; resultTip.textContent = "已停止自动跳转，可复制链接手动打开"; }
}
function startCountdown(link) {
  stopCountdown(); countdownLink = link;
  var remain = COUNTDOWN_SECONDS;
  countText.textContent = remain + " 秒后自动跳转";
  countBar.className = ""; countBar.style.transitionDuration = "0s"; countBar.style.width = "100%";
  setTimeout(function () {
    countBar.className = "run"; countBar.style.transitionDuration = remain + "s"; countBar.style.width = "0%";
  }, 50);
  countdownTimer = setInterval(function () {
    remain--;
    if (remain <= 0) { stopCountdown(); window.location.href = countdownLink; }
    else countText.textContent = remain + " 秒后自动跳转";
  }, 1000);
}
function generate() {
  var url = normalizeUrl(input.value);
  if (!url) {
    inputBox.className = "input-box error";
    setTimeout(function () { inputBox.className = "input-box"; }, 500);
    showToast("请输入有效的 GitHub 文件链接", "err");
    setStatus("链接无效：需要 https 且为 GitHub 等白名单域名", "error");
    input.focus(); return;
  }
  if (!selected) {
    showToast("请先选择一条加速线路，正在为您自动测速", "err");
    runTest(function () { if (selected) generate(); });
    return;
  }
  var link = selected.replace(/\/?$/, "/") + url;
  finalLink.textContent = link;
  resultTip.textContent = "若浏览器未自动跳转，请复制链接手动打开";
  resultPanel.hidden = false; copyArea.hidden = true;
  setStatus("加速链接已生成（线路 " + hostOf(selected) + "）", "success");
  startCountdown(link);
  if (resultPanel.scrollIntoView) resultPanel.scrollIntoView();
}
function copyLink() {
  var text = finalLink.textContent;
  if (!text) return;
  copyArea.value = text; copyArea.hidden = false;
  copyArea.focus(); copyArea.select();
  var ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  if (ok) { showToast("链接已复制", "ok"); copyArea.hidden = true; }
  else showToast("已选中链接，请长按复制", "err");
}
input.oninput = function () { clearBtn.hidden = input.value.length === 0; };
input.onkeydown = function (e) { e = e || window.event; if (e.keyCode === 13) generate(); };
clearBtn.onclick = function () { input.value = ""; clearBtn.hidden = true; input.focus(); };
goBtn.onclick = generate;
testBtn.onclick = function () { runTest(); };
autoPick.onchange = function () { try { localStorage.setItem(STORE_AUTOPICK, autoPick.checked ? "1" : "0"); } catch (e) {} };
addBtn.onclick = function () { toggleAddRow(true); };
addCancel.onclick = function () { addInput.value = ""; toggleAddRow(false); };
addConfirm.onclick = addCustomNode;
addInput.onkeydown = function (e) { e = e || window.event; if (e.keyCode === 13) addCustomNode(); };
copyBtn.onclick = copyLink;
cancelBtn.onclick = function () { stopCountdown("已取消自动跳转"); };
jumpNowBtn.onclick = function () { if (countdownLink) window.location.href = countdownLink; };
themeBtn.onclick = function () {
  var light = document.body.className.indexOf("light") < 0;
  document.body.className = light ? "light" : "";
  try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch (e) {}
};
var chips = document.getElementsByTagName("button"), ci;
for (ci = 0; ci < chips.length; ci++) {
  if ((" " + chips[ci].className + " ").indexOf(" chip ") >= 0) (function (chip) {
    chip.onclick = function () {
      input.value = chip.getAttribute("data-ex"); clearBtn.hidden = false; input.focus();
    };
  })(chips[ci]);
}
renderGrid();
try { autoPick.checked = localStorage.getItem(STORE_AUTOPICK) !== "0"; } catch (e) {}
setTimeout(function () { runTest(); }, 350);
})();
