// Ikkala sahifa uchun umumiy kod
(function () {
  "use strict";
  const CATEGORIES = ["Ta'lim va fan", "Madaniyat va san'at", "Sport va sog'lom turmush",
    "IT va sun'iy intellekt", "Ekologiya va obodonlashtirish", "Maktab tadbirlari",
    "O'quvchilar kengashi", "Ijtimoiy tashabbuslar", "Yangi to'garaklar", "Boshqa takliflar"];
  const STATUSES = { new: "Yangi yuborildi", reviewing: "Ko'rib chiqilmoqda", accepted: "Qabul qilindi",
    in_progress: "Amalga oshirilmoqda", done: "Amalga oshirildi", rejected: "Rad etildi" };

  const cfg = window.MO_CONFIG || {};
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.SUPABASE_URL || "") &&
    !/SIZNING/.test(cfg.SUPABASE_URL) && !!cfg.SUPABASE_ANON_KEY && !/ANON_KALIT/.test(cfg.SUPABASE_ANON_KEY);
  // service_role / secret kalit adashib qo'yilsa, ulanmaymiz
  function isSecretKey(k) {
    if (/^sb_secret_/.test(k)) return true;
    try { return JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role"; }
    catch (e) { return false; }
  }
  const secret = configured && isSecretKey(cfg.SUPABASE_ANON_KEY);
  const db = configured && !secret && window.supabase
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  const $ = (s, r) => (r || document).querySelector(s);
  // Xavfsiz element yaratish: matn faqat textContent orqali (XSS bo'lmaydi)
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : String(kid));
    return n;
  }
  const date = (s) => { const d = new Date(s), p = (x) => String(x).padStart(2, "0");
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`; };
  const badge = (s) => el("span", { class: "badge s-" + s }, STATUSES[s] || s);

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  function toast(msg, bad) {
    const t = el("div", { class: "toast" + (bad ? " bad" : ""), role: "status" }, msg);
    (document.querySelector("dialog[open]") || document.body).append(t);
    setTimeout(() => t.remove(), 4500);
  }
  const loading = (on) => { $("#loader").hidden = !on; };

  function errorText(e) {
    const m = String((e && e.message) || e);
    if (m.includes("TOO_MANY")) return "Hozir juda ko'p taklif yuborildi. 10 daqiqadan keyin urinib ko'ring.";
    if (m.includes("INVALID_INPUT")) return "Maydonlar noto'g'ri to'ldirilgan.";
    if (m.includes("COMMENT_REQUIRED")) return "Rad etish uchun izoh yozish shart.";
    if (m.includes("NOT_ADMIN")) return "Sizda admin huquqi yo'q.";
    if (m.includes("Invalid login")) return "Email yoki parol noto'g'ri.";
    if (/fetch|network/i.test(m)) return "Serverga ulanib bo'lmadi. Internetni tekshiring.";
    return "Xatolik: " + m;
  }

  // Barcha server chaqiruvlari shu yerdan o'tadi. Xato bo'lsa, "muvaffaqiyat" ko'rsatilmaydi.
  async function run(query) {
    if (!db) throw new Error("Ma'lumotlar bazasi ulanmagan");
    if (!navigator.onLine) throw new Error("network");
    const { data, error } = await query(db);
    if (error) throw error;
    return data;
  }

  function initCommon() {
    const apply = (t) => { document.documentElement.dataset.theme = t; };
    apply(store.get("mo_theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    $("#themeBtn").addEventListener("click", () => {
      const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      apply(t); store.set("mo_theme", t);
    });
    const net = () => { $("#offline").hidden = navigator.onLine; };
    addEventListener("online", net); addEventListener("offline", net); net();
    if (!db) {
      const w = $("#setup");
      w.hidden = false;
      w.textContent = secret ? "XAVFLI: config.js ga maxfiy (service_role) kalit qo'yilgan. Uni darhol almashtiring!"
        : configured ? "Supabase kutubxonasi yuklanmadi. Internetni tekshirib, sahifani yangilang."
        : "Ma'lumotlar bazasi hali ulanmagan. Hozircha hech narsa saqlanmaydi.";
    }
  }

  window.MO = { CATEGORIES, STATUSES, db, $, el, date, badge, store, toast, loading, errorText, run, initCommon };
})();
