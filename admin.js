// Admin panel. Himoya server tomonida (RLS): bu fayldagi kod hech qanday huquq bermaydi.
(function () {
  "use strict";
  const { CATEGORIES, STATUSES, db, $, el, date, badge, toast, loading, errorText, run, initCommon } = window.MO;
  initCommon();
  let proposals = [], votes = [], comments = [], history = [], codes = [];

  const options = (sel, first, pairs) => {
    sel.replaceChildren(...(first ? [el("option", { value: "" }, first)] : []),
      ...pairs.map(([v, t]) => el("option", { value: v }, t)));
  };
  const grades = Array.from({ length: 11 }, (_, i) => [i + 1, `${i + 1}-sinf`]);
  const cats = CATEGORIES.map((c, i) => [i + 1, c]);
  options($("#fStatus"), "Barcha holatlar", Object.entries(STATUSES));
  options($("#fGrade"), "Barcha sinflar", grades);
  options($("#fCat"), "Barcha yo'nalishlar", cats);
  options($("#codeForm").grade, null, grades);
  options($("#codeGrade"), "Barcha sinflar", grades);

  const voteCount = (id) => votes.filter((v) => v.proposal_id === id).length;
  const author = (p) => (p.is_anonymous ? "Anonim" : p.author_name || "Ism ko'rsatilmagan");

  // Supabase bir so'rovda 1000 qatorgacha beradi, shuning uchun bo'lib yuklaymiz
  async function all(table, order) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const part = await run((c) => {
        let q = c.from(table).select("*");
        for (const col of order) q = q.order(col);
        return q.range(from, from + 999);
      });
      rows.push(...part);
      if (part.length < 1000) return rows;
    }
  }

  async function load() {
    loading(true);
    try {
      [proposals, votes, comments, history, codes] = await Promise.all([
        all("proposals", ["created_at", "id"]), all("votes", ["proposal_id", "voter_code_id"]),
        all("proposal_comments", ["id"]), all("proposal_status_history", ["id"]),
        all("voter_codes", ["grade", "code"])]);
      proposals.reverse();
      render();
    } catch (e) { toast(errorText(e), true); }
    finally { loading(false); }
  }

  const filtered = () => {
    const q = $("#search").value.trim().toLowerCase(), s = $("#fStatus").value,
      g = Number($("#fGrade").value), c = Number($("#fCat").value);
    return proposals.filter((p) => (!s || p.status === s) && (!g || p.grade === g) && (!c || p.category === c) &&
      (p.public_id + " " + p.title + " " + p.body).toLowerCase().includes(q));
  };

  function render() { renderCounters(); renderItems(); renderStats(); renderCodes(); }

  function renderCounters() {
    const n = (s) => proposals.filter((p) => p.status === s).length;
    const tiles = [["", "Jami", proposals.length], ["new", "Yangi", n("new")], ["reviewing", "Ko'rilmoqda", n("reviewing")],
      ["accepted", "Qabul qilingan", n("accepted")], ["in_progress", "Bajarilmoqda", n("in_progress")],
      ["done", "Bajarilgan", n("done")], ["rejected", "Rad etilgan", n("rejected")]];
    $("#counters").replaceChildren(...tiles.map(([s, t, v]) => el("button", { type: "button", class: "tile",
      onclick: () => { $("#fStatus").value = s; renderItems(); } }, el("b", {}, v), el("span", {}, t))));
  }

  function renderItems() {
    const rows = filtered();
    $("#items").replaceChildren(...(rows.length ? rows.map((p) => el("article", { class: "card" },
      el("h3", {}, p.title), badge(p.status),
      el("p", { class: "muted" }, `${p.public_id} · ${p.grade}-sinf · ${author(p)} · ${date(p.created_at)}`),
      el("p", { class: "muted" }, `${CATEGORIES[p.category - 1]} · 👍 ${voteCount(p.id)} · ${p.is_public ? "Ommada" : "Yashirin"}`),
      el("button", { type: "button", class: "btn gold", onclick: () => openEditor(p.id) }, "Ochish")))
      : [el("p", { class: "muted" }, "Taklif yo'q.")]));
  }
  ["#search", "#fStatus", "#fGrade", "#fCat"].forEach((s) => $(s).addEventListener("input", renderItems));

  async function act(fn, okText, id) {
    loading(true);
    try {
      await run(fn); toast(okText); await load();
      if (id) openEditor(id);
    } catch (e) { toast(errorText(e), true); }
    finally { loading(false); }
  }

  const ACTIONS = { created: "Yuborildi", status: "Holat o'zgardi", edit: "Tahrirlandi", visibility: "Ko'rinish o'zgardi" };
  const histText = (h) => h.action === "status" ? `${STATUSES[h.old_value]} → ${STATUSES[h.new_value]}`
    : h.action === "visibility" ? (h.new_value === "true" ? "ommaga chiqarildi" : "yashirildi")
    : h.action === "edit" ? "oldingi matn: " + h.old_value : "";

  function openEditor(id) {
    const p = proposals.find((x) => x.id === id), box = $("#editor");
    if (!p) return;
    const title = el("input", { maxlength: 120 }); title.value = p.title;
    const body = el("textarea", { rows: 6, maxlength: 3000 }); body.value = p.body;
    const expected = el("textarea", { rows: 3, maxlength: 1000 }); expected.value = p.expected_result;
    const cat = el("select"); options(cat, null, cats); cat.value = p.category;
    const status = el("select"); options(status, null, Object.entries(STATUSES)); status.value = p.status;
    const note = el("textarea", { rows: 3, maxlength: 1000, placeholder: "O'quvchiga ko'rinadigan izoh yoki javob" });
    box.replaceChildren(
      el("button", { type: "button", class: "btn", onclick: () => box.close() }, "✕ Yopish"),
      el("h3", {}, p.public_id), el("p", { class: "muted" }, `${p.grade}-sinf · ${author(p)} · 👍 ${voteCount(p.id)}`),
      el("h4", {}, "Holat va javob"), status, note,
      el("button", { type: "button", class: "btn gold", onclick: () => {
        const text = note.value.trim();
        if (status.value === p.status) {
          if (!text) return toast("Holatni o'zgartiring yoki izoh yozing", true);
          return act((c) => c.rpc("admin_add_comment", { p_id: id, p_comment: text }), "Izoh yuborildi", id);
        }
        if (status.value === "rejected" && !text) return toast("Rad etish uchun izoh yozing", true);
        act((c) => c.rpc("admin_set_status", { p_id: id, p_status: status.value, p_comment: text }), "Saqlandi", id);
      } }, "Holat / izohni saqlash"),
      el("button", { type: "button", class: "btn", disabled: p.status === "rejected", onclick: () => {
        if (!p.is_public && !confirm("Ommaga chiqarishdan oldin matnda ism-familiya yoki shaxsiy ma'lumot yo'qligini tekshirdingizmi?")) return;
        act((c) => c.from("proposals").update({ is_public: !p.is_public }).eq("id", id),
          p.is_public ? "Yashirildi" : "Ommaga chiqarildi", id);
      } }, p.is_public ? "Ommadan yashirish" : "Ommaga ko'rsatish"),
      el("h4", {}, "Matnni tahrirlash (moderatsiya)"), title, body, expected, cat,
      el("button", { type: "button", class: "btn", onclick: () => act((c) => c.from("proposals").update({
        title: title.value.trim(), body: body.value.trim(), expected_result: expected.value.trim(), category: Number(cat.value)
      }).eq("id", id), "Tahrir saqlandi", id) }, "Tahrirni saqlash"),
      el("h4", {}, "Izohlar"),
      ...comments.filter((c) => c.proposal_id === id).map((c) => el("p", { class: "comment pre" }, `${date(c.created_at)}: ${c.body}`)),
      el("h4", {}, "Tarix"),
      ...history.filter((h) => h.proposal_id === id).map((h) =>
        el("p", { class: "muted pre" }, `${date(h.created_at)} · ${ACTIONS[h.action]} ${histText(h)}`)));
    if (!box.open) box.showModal();
  }

  // ---------- Tahlil ----------
  function bars(title, pairs) {
    const max = Math.max(1, ...pairs.map((p) => p[1]));
    return el("div", { class: "card" }, el("h3", {}, title), pairs.map(([name, n]) => {
      const bar = el("i"); bar.style.width = (n / max) * 100 + "%";
      return el("div", { class: "bar" }, el("span", {}, `${name}: ${n}`), bar);
    }));
  }
  function renderStats() {
    const top = proposals.map((p) => [`${p.public_id} ${p.title}`, voteCount(p.id)])
      .filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const used = new Set(votes.map((v) => v.voter_code_id)).size;
    $("#tab-stats").replaceChildren(
      el("div", { class: "card" }, el("h3", {}, "Ovozlar statistikasi"),
        el("p", {}, `Jami ovoz: ${votes.length}`), el("p", {}, `Ovoz bergan o'quvchilar (kodlar): ${used} / ${codes.length}`)),
      bars("Yo'nalishlar kesimida", cats.map(([i, n]) => [n, proposals.filter((p) => p.category === i).length])),
      bars("Sinflar kesimida", grades.map(([i, n]) => [n, proposals.filter((p) => p.grade === i).length])),
      bars("Eng ko'p ovoz olganlar", top));
  }

  // ---------- Hisobotlar ----------
  const HEAD = ["ID", "Sana", "Sinf", "Muallif", "Yo'nalish", "Sarlavha", "Mazmuni", "Kutilayotgan natija", "Holat", "Ommada", "Ovozlar", "Izohlar"];
  const reportRows = () => filtered().map((p) => [p.public_id, date(p.created_at), p.grade, author(p), CATEGORIES[p.category - 1],
    p.title, p.body, p.expected_result, STATUSES[p.status], p.is_public ? "Ha" : "Yo'q", voteCount(p.id),
    comments.filter((c) => c.proposal_id === p.id).map((c) => c.body).join(" | ")]);

  $("#excel").addEventListener("click", () => {
    if (!window.XLSX) return toast("Excel kutubxonasi yuklanmadi. Sahifani yangilang.", true);
    const sheet = XLSX.utils.aoa_to_sheet([HEAD, ...reportRows()]);
    sheet["!cols"] = [14, 11, 6, 20, 24, 30, 50, 35, 18, 8, 8, 40].map((wch) => ({ wch }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Takliflar");
    XLSX.writeFile(book, "mening-ovozim-hisobot.xlsx");
  });

  // PDF: brauzerning "PDF sifatida saqlash" oynasi (o'zbekcha va kirill harflari buzilmaydi)
  function print(...nodes) { $("#report").replaceChildren(...nodes); window.print(); }
  $("#pdf").addEventListener("click", () => {
    const rows = reportRows();
    print(el("h2", {}, "MENING OVOZIM — takliflar hisoboti"),
      el("p", {}, `Yangiqo'rg'on tumani 3-maktab · ${date(new Date())} · Jami: ${rows.length}`),
      ...rows.map((r) => el("div", { class: "rep" }, el("h3", {}, `${r[0]} — ${r[5]}`),
        el("p", {}, `${r[1]} · ${r[2]}-sinf · ${r[3]} · ${r[4]} · ${r[8]} · ${r[10]} ovoz`),
        el("p", { class: "pre" }, r[6]), el("p", {}, "Kutilayotgan natija: " + r[7]),
        r[11] && el("p", {}, "Izohlar: " + r[11]))),
      el("p", {}, "Mas'ul: maktab maslahatchisi O. Raxmonov ____________"));
  });

  // ---------- Ovoz kodlari ----------
  const shownCodes = () => codes.filter((c) => !Number($("#codeGrade").value) || c.grade === Number($("#codeGrade").value));
  function renderCodes() {
    $("#codes").replaceChildren(...shownCodes().map((c) => el("div", { class: "card row" },
      el("span", { class: "code" + (c.is_active ? "" : " off") }, c.code), el("span", {}, c.grade + "-sinf"),
      el("button", { type: "button", class: "small", onclick: () => act((d) =>
        d.from("voter_codes").update({ is_active: !c.is_active }).eq("id", c.id), "Saqlandi") },
        c.is_active ? "O'chirish" : "Yoqish"))));
  }
  $("#codeGrade").addEventListener("change", renderCodes);
  $("#codeForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = ev.target;
    act((c) => c.rpc("admin_create_codes", { p_grade: Number(f.grade.value), p_count: Number(f.count.value) }), "Kodlar yaratildi");
  });
  $("#printCodes").addEventListener("click", () => print(el("div", { class: "slips" },
    shownCodes().filter((c) => c.is_active).map((c) => el("div", { class: "slip" },
      el("b", {}, "MENING OVOZIM"), el("div", { class: "code" }, c.code), el("small", {}, `${c.grade}-sinf · ovoz kodi. Hech kimga bermang.`))))));

  // ---------- QR ----------
  const siteUrl = location.href.split(/[?#]/)[0].replace(/admin(\.html)?$/, "");
  function drawQr() {
    if (!window.QRCode) return toast("QR kutubxonasi yuklanmadi.", true);
    $("#qr").replaceChildren();
    new QRCode($("#qr"), { text: siteUrl, width: 640, height: 640, correctLevel: QRCode.CorrectLevel.M });
    $("#qrUrl").textContent = siteUrl;
  }
  $("#qrSave").addEventListener("click", () => {
    const src = $("#qr canvas");
    if (!src) return;
    const out = el("canvas", { width: 720, height: 720 }), g = out.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 720, 720); g.drawImage(src, 40, 40);
    el("a", { href: out.toDataURL("image/png"), download: "mening-ovozim-qr.png" }).click();
  });

  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("active", x === b));
    ["list", "stats", "codes", "qr"].forEach((t) => { $("#tab-" + t).hidden = t !== b.dataset.t; });
    if (b.dataset.t === "qr") drawQr();
  }));

  // ---------- Kirish / chiqish ----------
  function showPanel(on) { $("#login").hidden = on; $("#panel").hidden = !on; }
  async function enter() {
    const admin = await run((c) => c.rpc("is_admin"));
    if (admin !== true) { await db.auth.signOut(); throw new Error("NOT_ADMIN"); }
    showPanel(true); await load();
  }
  $("#login").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    loading(true);
    try {
      await run((c) => c.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }));
      f.password.value = "";
      await enter();
    } catch (e) { toast(errorText(e), true); }
    finally { loading(false); }
  });
  $("#logout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });
  $("#refresh").addEventListener("click", load);

  if (db) db.auth.getSession().then(({ data }) => { if (data.session) enter().catch((e) => toast(errorText(e), true)); });
})();
