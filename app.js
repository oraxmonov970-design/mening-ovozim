// O'quvchi sahifasi
(function () {
  "use strict";
  const { CATEGORIES, db, $, el, date, badge, store, toast, loading, errorText, run, initCommon } = window.MO;
  initCommon();

  const form = $("#sendForm");
  let publicList = null, listError = "", pending = null;

  // ---------- Ro'yxatlar ----------
  form.grade.append(el("option", { value: "" }, "Tanlang"));
  for (let i = 1; i <= 11; i++) form.grade.append(el("option", { value: i }, i + "-sinf"));
  form.category.append(el("option", { value: "" }, "Tanlang"));
  $("#filter").append(el("option", { value: "" }, "Barcha yo'nalishlar"));
  CATEGORIES.forEach((c, i) => {
    form.category.append(el("option", { value: i + 1 }, c));
    $("#filter").append(el("option", { value: i + 1 }, c));
  });

  // ---------- Navigatsiya ----------
  const pages = ["home", "send", "mine", "vote", "top"];
  function route() {
    const p = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
    pages.forEach((x) => { $("#page-" + x).hidden = x !== p; });
    document.querySelectorAll(".bottom a").forEach((a) => a.classList.toggle("active", a.dataset.p === p));
    scrollTo(0, 0);
    if (p === "mine") renderSaved();
    if (["home", "vote", "top"].includes(p)) loadPublic();
  }
  addEventListener("hashchange", route);

  // ---------- Taklif yuborish ----------
  form.anonymous.addEventListener("change", () => {
    $("#nameField").hidden = form.anonymous.checked;
    if (form.anonymous.checked) form.elements.name.value = "";
  });
  const fail = (msg) => { const e = $("#formError"); e.textContent = msg; e.hidden = !msg; };

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = form.elements;
    const d = {
      p_name: f.name.value.trim(), p_anonymous: f.anonymous.checked, p_grade: Number(f.grade.value),
      p_category: Number(f.category.value), p_title: f.title.value.trim(),
      p_body: f.body.value.trim(), p_expected: f.expected.value.trim()
    };
    if (!d.p_grade) return fail("Sinfingizni tanlang.");
    if (!d.p_category) return fail("Yo'nalishni tanlang.");
    if (d.p_title.length < 5) return fail("Sarlavha kamida 5 ta belgi bo'lsin.");
    if (d.p_body.length < 20) return fail("Mazmuni kamida 20 ta belgi bo'lsin.");
    if (!d.p_expected) return fail("Kutilayotgan natijani yozing.");
    if (!db) return fail("Baza ulanmagan: taklif yuborib bo'lmaydi.");
    if (!navigator.onLine) return fail("Internet yo'q. Matningiz shu yerda turibdi, keyinroq yuboring.");
    fail("");
    pending = d;
    $("#confirmText").replaceChildren(
      el("p", {}, el("b", {}, d.p_title)),
      el("p", { class: "pre" }, d.p_body),
      el("p", { class: "muted" }, `${d.p_grade}-sinf · ${CATEGORIES[d.p_category - 1]} · ` +
        (d.p_anonymous ? "Anonim" : d.p_name || "Ism ko'rsatilmagan")));
    $("#confirm").showModal();
  });
  $("#confirmNo").addEventListener("click", () => $("#confirm").close());

  $("#confirmYes").addEventListener("click", async () => {
    $("#confirm").close();
    if (!pending) return;
    const d = pending; pending = null;
    $("#confirmText").replaceChildren();
    loading(true); $("#sendBtn").disabled = true;
    try {
      const r = await run((c) => c.rpc("submit_proposal", d));
      if (!r || !r.public_id || !r.secret) throw new Error("Server javob bermadi");
      const saved = store.get("mo_mine", []);
      saved.unshift({ pid: r.public_id, secret: r.secret, title: d.p_title });
      const kept = store.set("mo_mine", saved.slice(0, 30));
      form.reset(); $("#nameField").hidden = false;
      showSent(r, kept);
    } catch (e) {
      fail(errorText(e) + " Taklif tasdiqlanmadi, matningiz o'chmadi.");
    } finally { loading(false); $("#sendBtn").disabled = false; }
  });

  function showSent(r, kept) {
    const box = $("#sent");
    const text = `ID: ${r.public_id}\nMaxfiy kod: ${r.secret}`;
    box.replaceChildren(
      el("h2", {}, "✅ Taklifingiz qabul qilindi"),
      el("p", {}, "Bu ikkalasini yozib oling yoki skrinshot qiling. Maxfiy kod qayta ko'rsatilmaydi:"),
      el("p", { class: "code" }, "ID: " + r.public_id),
      el("p", { class: "code" }, "Kod: " + r.secret),
      el("p", { class: "muted" }, kept
        ? "Shu telefonda ham saqlandi. Umumiy telefon bo'lsa, \"Takliflarim\" bo'limidan o'chiring."
        : "Bu brauzer kodni saqlay olmadi, albatta yozib oling!"),
      el("button", { class: "btn gold", type: "button", onclick: () =>
        navigator.clipboard.writeText(text).then(() => toast("Nusxalandi"), () => toast("Nusxalanmadi, qo'lda yozib oling", true)) }, "Nusxa olish"),
      el("button", { class: "btn", type: "button", onclick: () => { box.hidden = true; form.hidden = false; } }, "Yana taklif yuborish"));
    box.hidden = false; form.hidden = true; scrollTo(0, 0);
  }

  // ---------- Kuzatish ----------
  async function track(pid, secret) {
    const out = $("#trackResult");
    loading(true);
    try {
      const p = await run((c) => c.rpc("track_proposal", { p_public_id: pid, p_secret: secret }));
      if (!p) return out.replaceChildren(el("p", { class: "card error" }, "Topilmadi. ID va maxfiy kodni tekshiring."));
      out.replaceChildren(el("article", { class: "card" },
        el("h3", {}, p.title), badge(p.status),
        el("p", { class: "muted" }, `${p.public_id} · ${CATEGORIES[p.category - 1]} · ${date(p.created_at)}`),
        el("h4", {}, "Maslahatchi izohlari"),
        p.comments.length ? p.comments.map((c) => el("p", { class: "comment pre" }, `${date(c.created_at)}: ${c.body}`))
          : el("p", { class: "muted" }, "Hozircha izoh yo'q.")));
      out.scrollIntoView({ behavior: "smooth" });
    } catch (e) { out.replaceChildren(el("p", { class: "card error" }, errorText(e))); }
    finally { loading(false); }
  }
  $("#trackForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    if (!f.pid.value.trim() || !f.secret.value.trim()) return toast("ID va maxfiy kodni kiriting", true);
    track(f.pid.value.trim(), f.secret.value.trim());
  });

  function renderSaved() {
    const saved = store.get("mo_mine", []);
    $("#saved").replaceChildren(...(saved.length ? saved.map((s) => el("div", { class: "card" },
      el("b", {}, s.title), el("p", { class: "muted" }, s.pid),
      el("button", { class: "btn gold", type: "button", onclick: () => track(s.pid, s.secret) }, "Holatini ko'rish"),
      el("button", { class: "btn", type: "button", onclick: () => {
        if (!confirm("Bu telefondan o'chirilsinmi? Kodni yozib olmagan bo'lsangiz, kuzata olmaysiz.")) return;
        store.set("mo_mine", store.get("mo_mine", []).filter((x) => x.pid !== s.pid));
        $("#trackResult").replaceChildren(); renderSaved();
      } }, "Telefondan o'chirish")))
      : [el("p", { class: "muted" }, "Hozircha yo'q.")]));
  }

  // ---------- Ommaviy takliflar ----------
  async function loadPublic() {
    if (!db) { listError = "Baza ulanmagan."; return renderPublic(); }
    try {
      publicList = await run((c) => c.rpc("list_public_proposals"));
      listError = "";
    } catch (e) { listError = errorText(e); }
    renderPublic();
  }

  function proposalCard(p, withVote) {
    return el("article", { class: "card" },
      el("h3", {}, p.title), badge(p.status),
      el("p", { class: "muted" }, CATEGORIES[p.category - 1] + (p.grade ? ` · ${p.grade}-sinf` : " · Anonim")),
      el("p", { class: "pre" }, p.body),
      el("p", { class: "votes" }, `👍 ${p.votes} ta ovoz`),
      withVote && el("button", { class: "btn gold", type: "button", onclick: (e) => vote(p.id, e.target) }, "Qo'llab-quvvatlayman"));
  }

  function renderVoteList() {
    const box = $("#voteList");
    if (!publicList) return box.replaceChildren(el("p", { class: "muted" }, listError || "Yuklanmoqda..."));
    const q = $("#search").value.trim().toLowerCase(), cat = Number($("#filter").value);
    const norm = (s) => s.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'");
    const rows = publicList.filter((p) => (!cat || p.category === cat) && norm(p.title + " " + p.body).includes(norm(q)));
    box.replaceChildren(...(listError ? [el("p", { class: "error" }, listError)] : []),
      ...(rows.length ? rows.map((p) => proposalCard(p, true)) : [el("p", { class: "muted" }, "Taklif topilmadi.")]));
  }
  $("#search").addEventListener("input", renderVoteList);
  $("#filter").addEventListener("change", renderVoteList);

  function renderPublic() {
    renderVoteList();
    const list = publicList || [];
    const empty = () => el("p", { class: "muted" }, listError || (publicList ? "Hozircha yo'q." : "Yuklanmoqda..."));
    const fill = (id, items) => $(id).replaceChildren(...(items.length ? items.map((p) => proposalCard(p, false)) : [empty()]));
    const best = (key) => list.filter((p) => p[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 1);
    const top = list.filter((p) => p.votes > 0).slice(0, 5);
    fill("#homeTop", top.slice(0, 3));
    fill("#topAll", top);
    fill("#topWeek", best("votes_week"));
    fill("#topMonth", best("votes_month"));
    fill("#topDone", list.filter((p) => p.status === "done"));
    const cats = CATEGORIES.map((name, i) => {
      const own = list.filter((p) => p.category === i + 1);
      return { name, n: own.length, v: own.reduce((s, p) => s + p.votes, 0) };
    }).filter((c) => c.n).sort((a, b) => b.v - a.v || b.n - a.n).slice(0, 5);
    $("#topCats").replaceChildren(...(cats.length ? cats.map((c) =>
      el("div", { class: "card row" }, el("b", {}, c.name), el("span", {}, `${c.n} taklif · ${c.v} ovoz`))) : [empty()]));
  }

  // ---------- Ovoz berish ----------
  const codeInput = $("#voteCode"), remember = $("#remember");
  codeInput.value = store.get("mo_code", "");
  remember.checked = !!codeInput.value;
  const saveCode = () => store.set("mo_code", remember.checked ? codeInput.value.trim() : "");
  remember.addEventListener("change", saveCode);

  async function vote(id, button) {
    const code = codeInput.value.trim();
    if (!code) { toast("Avval shaxsiy ovoz kodingizni kiriting", true); codeInput.focus(); return; }
    button.disabled = true; loading(true);
    try {
      const r = await run((c) => c.rpc("cast_vote", { p_proposal: id, p_code: code }));
      if (r === "OK") { saveCode(); toast("Ovozingiz qabul qilindi!"); await loadPublic(); }
      else if (r === "ALREADY") toast("Siz bu taklifga allaqachon ovoz bergansiz.", true);
      else if (r === "BAD_CODE") toast("Ovoz kodi noto'g'ri yoki o'chirilgan.", true);
      else toast("Bu taklifga ovoz berib bo'lmaydi.", true);
    } catch (e) { toast(errorText(e), true); }
    finally { button.disabled = false; loading(false); }
  }

  route();
})();
