/* Minimal DOM stub so the Rozaneh modules can run in Node (no browser).
   It implements exactly the DOM surface the app uses: getElementById,
   querySelector(All) for [data-*] / button / #chartV / #chartDot,
   classList, style, attributes, listeners, focus/activeElement. */
export class ClassList {
  constructor(){ this._s = new Set(); }
  add(...c){ c.forEach((x) => this._s.add(x)); }
  remove(...c){ c.forEach((x) => this._s.delete(x)); }
  toggle(c, force){
    if (force === undefined) force = !this._s.has(c);
    if (force) this._s.add(c); else this._s.delete(c);
    return force;
  }
  contains(c){ return this._s.has(c); }
  clear(){ this._s.clear(); }
}

/* Parsed elements are cached per parent so the SAME stub object is returned
   on every query — the app attaches listeners to these stubs, and the test
   must be able to click the very same objects. Classes are refreshed from
   the latest innerHTML on each query. */
function parseDataEls(html, key, val, parent){
  const out = [];
  const re = new RegExp(`<([a-z]+)[^>]*\\s${key}="([^"]*)"[^>]*>`, "g");
  let m;
  while ((m = re.exec(html))) {
    if (val !== undefined && m[2] !== val) continue;
    const cacheKey = `${m[1]}|${key}=${m[2]}`;
    let el = parent._elCache[cacheKey];
    if (!el) {
      el = new StubEl(parent._doc, "");
      el.tag = m[1];
      el.setAttribute(key, m[2]);
      parent._elCache[cacheKey] = el;
    }
    const cls = /class="([^"]*)"/.exec(m[0]);
    el.classList.clear();
    if (cls) cls[1].split(/\s+/).forEach((c) => c && el.classList.add(c));
    out.push(el);
  }
  return out;
}

export class StubEl {
  constructor(doc, id){
    this._doc = doc;
    this.id = id || "";
    this.tag = "div";
    this._innerHTML = "";
    this.textContent = "";
    this.value = "";
    this.disabled = false;
    this.className = "";
    this.classList = new ClassList();
    this.style = { setProperty(){}, removeProperty(){} };
    this._listeners = {};
    this._attrs = {};
    this.children = [];
    this._elCache = {};
  }
  get innerHTML(){ return this._innerHTML; }
  set innerHTML(v){
    this._innerHTML = String(v);
    // assigning innerHTML destroys the old child elements and their
    // listeners (like a real browser); parsed children are re-created
    // by the next querySelectorAll, which re-attaches exactly one listener.
    for (const k of Object.keys(this._elCache)) {
      this._elCache[k]._listeners = {};
      this._elCache[k].textContent = "";
      this._elCache[k].className = "";
    }
  }
  setAttribute(k, v){ this._attrs[k] = String(v); }
  getAttribute(k){ return k in this._attrs ? this._attrs[k] : null; }
  addEventListener(t, fn){ (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener(){}
  dispatch(type, ev = {}){
    const e = { target: this, currentTarget: this, preventDefault(){ this._pd = true; }, ...ev };
    (this._listeners[type] || []).forEach((fn) => fn.call(this, e));
    return e;
  }
  click(){ return this.dispatch("click", { target: this }); }
  focus(){ this._doc.activeElement = this; }
  setPointerCapture(){}
  getBoundingClientRect(){ return { left: 0, top: 0, width: 600, height: 220, right: 600, bottom: 220 }; }
  contains(el){ return el instanceof StubEl; }
  closest(sel){
    if (sel.startsWith("[data-")) {
      const key = sel.slice(1, -1).split("=")[0];
      if (key in this._attrs) return this;
    }
    return null;
  }
  querySelector(sel){
    const all = this.querySelectorAll(sel);
    return all.length ? all[0] : null;
  }
  querySelectorAll(sel){
    if (sel === "button") return this.children.filter((c) => c.tag === "button");
    const m = sel.match(/^\[data-([a-z]+)(?:="([^"]*)")?\]$/);
    if (m) return parseDataEls(this._innerHTML, "data-" + m[1], m[2], this);
    if (sel === "#chartV" || sel === "#chartDot") {
      const ck = sel;
      if (!this._elCache[ck]) this._elCache[ck] = new StubEl(this._doc, sel.slice(1));
      return [this._elCache[ck]];
    }
    return [];
  }
}

export function createLocalStorage(){
  const m = new Map();
  return {
    getItem(k){ return m.has(k) ? m.get(k) : null; },
    setItem(k, v){ m.set(k, String(v)); },
    removeItem(k){ m.delete(k); },
    clear(){ m.clear(); },
  };
}

export function createDocument(){
  const doc = {
    _els: {},
    _all: [],
    activeElement: null,
    _listeners: {},
    documentElement: null,
    body: null,
  };
  doc.getElementById = (id) => {
    if (!doc._els[id]) {
      const el = new StubEl(doc, id);
      doc._els[id] = el; doc._all.push(el);
    }
    return doc._els[id];
  };
  doc.querySelectorAll = (sel) => {
    if (sel === "#themeRow button") return doc.getElementById("themeRow").children;
    return [];
  };
  doc.querySelector = (sel) => { const a = doc.querySelectorAll(sel); return a[0] || null; };
  doc.addEventListener = (t, fn) => { (doc._listeners[t] = doc._listeners[t] || []).push(fn); };
  doc.dispatchKey = (key, opts = {}) => {
    const e = { key, shiftKey: !!opts.shiftKey, preventDefault(){ this._pd = true; }, ...opts };
    (doc._listeners.keydown || []).forEach((fn) => fn(e));
    return e;
  };
  doc.contains = (el) => el instanceof StubEl;
  doc.documentElement = new StubEl(doc, "html");
  doc.body = new StubEl(doc, "body");
  doc._all.push(doc.documentElement, doc.body);
  return doc;
}

/* The static stubs the app expects to exist in the HTML: theme buttons,
   chart range pills, and the modal's focusable buttons. */
export function setupStaticStubs(doc){
  const themeRow = doc.getElementById("themeRow");
  ["auto", "spring", "summer", "autumn", "winter", "dark", "light"].forEach((v) => {
    const b = new StubEl(doc, "");
    b.tag = "button"; b.setAttribute("data-theme", v);
    themeRow.children.push(b); doc._all.push(b);
  });
  const pills = doc.getElementById("chartPills");
  [7, 30, 365, 1825, 3650, 0].forEach((d) => {
    const b = new StubEl(doc, "");
    b.tag = "button"; b.setAttribute("data-days", String(d));
    if (d === 30) b.classList.add("on");
    pills.children.push(b); doc._all.push(b);
  });
  const modal = doc.getElementById("chartModal");
  const closeBtn = doc.getElementById("chartClose");
  closeBtn.tag = "button";
  modal.children = [closeBtn, ...pills.children];
  doc.getElementById("convAmt").value = "10";
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
