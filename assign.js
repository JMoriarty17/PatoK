(function () {
    "use strict";
    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const pad = (n, l) => String(n).padStart(l, "0");
    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
    const KNAME = Object.fromEntries(DATA.kec);
    const DNAME = {}; DATA.desa.forEach(d => { DNAME[d[0] + d[1]] = d[2] });
    let rows = store.get("patok.rows", []), mails = store.get("patok.mails", []), selected = new Map();
    $("a-sup").value = store.get("patok.sup", "");
    const save = () => { store.set("patok.rows", rows); store.set("patok.mails", mails) };
    const keyOf = r => r.kec + r.desa + r.sls + r.sub;
    const say = (id, t, c) => { const e = $(id); e.textContent = t; e.className = "msg " + (c || "") };

    function parseList(s, len, max) {
        const vals = [];
        for (const t of s.split(/[,;\s]+/).filter(Boolean)) {
            let m = t.match(/^(\d+)$/);
            if (m) { if (+m[1] > max) return { vals, err: `"${t}" melebihi ${max}` }; vals.push(pad(+m[1], len)); continue }
            m = t.match(/^(\d+)-(\d+)$/);
            if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; if (b > max || b - a > 999) return { vals, err: `rentang "${t}" tidak valid` }; for (let i = a; i <= b; i++)vals.push(pad(i, len)); continue }
            return { vals, err: `"${t}" tidak dikenali (pakai angka, koma, atau rentang seperti 2-6)` };
        }
        return { vals: [...new Set(vals)], err: "" };
    }

    const selK = $("a-kec"), selD = $("a-desa");
    selK.innerHTML = DATA.kec.map(k => `<option value="${k[0]}">[${k[0]}] ${esc(k[1])}</option>`).join("");
    const cur = () => ({ kec: selK.value, desa: selD.value });
    const slsOf = (kec, desa) => SLS["6204" + kec + desa] || null;
    function fillDesa() {
        selD.innerHTML = DATA.desa.filter(d => d[0] === selK.value).map(d => `<option value="${d[1]}">[${d[1]}] ${esc(d[2])}${slsOf(d[0], d[1]) ? "" : " (tanpa data SLS)"}</option>`).join("");
        selected = new Map(); $("a-qmsg").textContent = ""; renderGrid();
    }
    function manualMode() { return $("a-manual-cb").checked || !slsOf(cur().kec, cur().desa) }
    function renderGrid() {
        const { kec, desa } = cur(), data = slsOf(kec, desa), man = manualMode();
        $("a-manual").classList.toggle("hide", !man);
        $("a-gridwrap").classList.toggle("hide", man);
        $("a-nodata").classList.toggle("hide", !!data);
        if (man || !data) { $("a-grid").innerHTML = ""; return }
        const showSp = $("a-special").checked, taken = {};
        rows.filter(r => r.kec === kec && r.desa === desa).forEach(r => { (taken[r.sls] = taken[r.sls] || new Set()).add(r.cnc) });
        const all = Object.keys(data).sort(), sp = all.filter(s => s[0] !== "0").length;
        const keys = all.filter(s => showSp || s[0] === "0" || selected.has(s));
        $("a-grid").innerHTML = keys.map(s => {
            const t = taken[s], subs = data[s], on = selected.has(s), ss = selected.get(s) || new Set();
            return `<div class="gi${t ? " taken" : ""}${subs.length > 1 ? " multi" : ""}" title="${t ? esc("Sudah diassign: " + [...t].join(", ")) : ""}"><label><input type="checkbox" data-main value="${s}"${on ? " checked" : ""}><span>${s}</span></label>${subs.length > 1 ? `<div class="subs">sub: ${subs.map(b => `<label><input type="checkbox" data-s="${s}" value="${b}"${on && ss.has(b) ? " checked" : ""}${on ? "" : " disabled"}>${b}</label>`).join("")}</div>` : ""}</div>`
        }).join("") || '<div class="empty">Tidak ada SLS.</div>';
        $("a-count").textContent = `${all.length - sp} SLS reguler${sp ? `, ${sp} khusus` : ""}, ${selected.size} dipilih`;
    }
    function quick() {
        const { kec, desa } = cur(), data = slsOf(kec, desa), r = parseList($("a-quick").value, 4, 9999);
        if (r.err) { say("a-qmsg", r.err, "warn"); return }
        if (!data) return;
        const miss = [];
        r.vals.forEach(s => { if (data[s]) { selected.set(s, new Set(data[s])); if (s[0] !== "0") $("a-special").checked = true } else miss.push(s) });
        say("a-qmsg", miss.length ? `Tidak ada di daftar desa ini: ${miss.join(", ")}` : `${r.vals.length} SLS dipilih`, miss.length ? "warn" : "ok");
        renderGrid();
    }
    function add() {
        const sup = $("a-sup").value.trim(), cnc = $("a-cnc").value.trim();
        if (!EMAIL.test(sup) || !EMAIL.test(cnc)) { say("a-msg", "Isi email pengawas dan pencacah dengan format yang benar.", "warn"); return }
        const { kec, desa } = cur(), data = slsOf(kec, desa), pairs = []; let note = "";
        if (manualMode()) {
            const r = parseList($("a-rt").value, 4, 9999), s = parseList($("a-subin").value || "0", 2, 99);
            if (r.err || s.err) { say("a-msg", r.err || s.err, "warn"); return }
            if (!r.vals.length) { say("a-msg", "Isi RT dulu.", "warn"); return }
            if (data) { const n = r.vals.filter(x => !data[x]); if (n.length) note = ` Perhatian: tidak ada di daftar desa: ${n.join(", ")}.` }
            r.vals.forEach(a => s.vals.forEach(b => pairs.push([a, b])));
        } else {
            if (!selected.size) { say("a-msg", "Centang SLS dulu.", "warn"); return }
            [...selected.keys()].sort().forEach(s => [...selected.get(s)].sort().forEach(b => pairs.push([s, b])));
            if (!pairs.length) { say("a-msg", "Centang minimal satu SubSLS.", "warn"); return }
        }
        const byKey = {}; rows.forEach(r => { (byKey[keyOf(r)] = byKey[keyOf(r)] || new Set()).add(r.cnc) });
        let added = 0, skipped = 0, clash = 0;
        pairs.forEach(([s, b]) => {
            const k = kec + desa + s + b, ex = byKey[k];
            if (ex && ex.has(cnc)) { skipped++; return }
            if (ex && ex.size) clash++;
            rows.push({ kec, desa, sls: s, sub: b, sup, cnc }); (byKey[k] = byKey[k] || new Set()).add(cnc); added++
        });
        if (!mails.includes(cnc)) mails.push(cnc);
        store.set("patok.sup", sup); save();
        selected = new Map(); $("a-quick").value = ""; $("a-qmsg").textContent = "";
        say("a-msg", `Ditambahkan ${added} baris${skipped ? `, ${skipped} dilewati (sudah ada)` : ""}${clash ? `, ${clash} bentrok dengan pencacah lain (ditandai merah)` : ""}.${note}`, clash || note ? "warn" : "ok");
        renderAll();
    }
    function renderTable() {
        const byKey = {}; rows.forEach(r => { (byKey[keyOf(r)] = byKey[keyOf(r)] || new Set()).add(r.cnc) });
        $("a-body").innerHTML = rows.map((r, i) => `<tr class="${byKey[keyOf(r)].size > 1 ? "bad" : ""}"><td>62</td><td>04</td><td>${r.kec}</td><td title="${esc(DNAME[r.kec + r.desa] || "")}">${r.desa}</td><td>${r.sls}</td><td>${r.sub}</td><td>${esc(r.sup)}</td><td>${esc(r.cnc)}</td><td><button type="button" class="x" data-i="${i}" aria-label="Hapus baris">×</button></td></tr>`).join("") || '<tr><td colspan="9" class="empty">Belum ada baris.</td></tr>';
        const cnt = {}; rows.forEach(r => { cnt[r.cnc] = (cnt[r.cnc] || 0) + 1 });
        const clash = Object.values(byKey).filter(s => s.size > 1).length;
        $("a-sum").innerHTML = rows.length ? `<span><b>${rows.length}</b> baris</span>` + Object.keys(cnt).map(k => `<span>${esc(k)}: ${cnt[k]}</span>`).join("") + (clash ? `<span class="warn">${clash} bentrok</span>` : "") : "";
    }
    function renderCov() {
        const g = {}; rows.forEach(r => { (g[r.kec + r.desa] = g[r.kec + r.desa] || new Set()).add(r.sls) });
        const out = Object.keys(g).sort().map(k => {
            const data = slsOf(k.slice(0, 3), k.slice(3)), nm = DNAME[k] || k;
            if (!data) return `<li><b>${esc(nm)}</b>: tanpa data SLS</li>`;
            const all = Object.keys(data).filter(s => s[0] === "0").sort(), miss = all.filter(s => !g[k].has(s));
            return `<li><b>${esc(nm)}</b> (${esc(KNAME[k.slice(0, 3)])}): ${all.length - miss.length} dari ${all.length} SLS reguler sudah diassign${miss.length ? `; belum: ${miss.slice(0, 30).join(", ")}${miss.length > 30 ? ` +${miss.length - 30}` : ""}` : " (lengkap)"}</li>`
        });
        $("a-cov").innerHTML = out.length ? `<ul>${out.join("")}</ul>` : '<div class="empty">Belum ada baris.</div>';
        $("a-covsum").textContent = `Cek cakupan (${out.length} desa)`;
    }
    function renderAll() {
        renderGrid(); renderTable(); renderCov();
    }
    const aoa = () => [["PROVINSI", "KABUPATEN/KOTA", "KECAMATAN", "DESA", "SLS", "SUBSLS", "Email Pengawas", "Email Pencacah"], ...rows.map(r => [62, "04", r.kec, r.desa, r.sls, r.sub, r.sup, r.cnc])];
    window.PATOK_ASSIGN = { aoa, get rows() { return rows } };

    selK.addEventListener("change", fillDesa);
    selD.addEventListener("change", () => { selected = new Map(); $("a-qmsg").textContent = ""; renderGrid() });
    $("a-special").addEventListener("change", renderGrid);
    $("a-manual-cb").addEventListener("change", renderGrid);
    $("a-grid").addEventListener("change", e => {
        const c = e.target; if (c.type !== "checkbox") return;
        if (c.dataset.s) { const set = selected.get(c.dataset.s); if (set) { c.checked ? set.add(c.value) : set.delete(c.value) } renderGrid(); return }
        if (c.checked) { const d = slsOf(cur().kec, cur().desa); selected.set(c.value, new Set(d[c.value])) } else selected.delete(c.value);
        renderGrid()
    });
    $("a-all").addEventListener("click", () => { const d = slsOf(cur().kec, cur().desa); $("a-grid").querySelectorAll("input[data-main]").forEach(i => selected.set(i.value, new Set(d[i.value]))); renderGrid() });
    $("a-none").addEventListener("click", () => { selected = new Map(); renderGrid() });
    $("a-qgo").addEventListener("click", quick);
    $("a-quick").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); quick() } });
    $("a-add").addEventListener("click", add);
    $("a-sup").addEventListener("change", () => store.set("patok.sup", $("a-sup").value.trim()));
    $("a-body").addEventListener("click", e => { const b = e.target.closest(".x"); if (!b) return; rows.splice(+b.dataset.i, 1); save(); renderAll() });
    let armed = 0;
    $("a-clear").addEventListener("click", function () {
        if (!rows.length) return;
        if (!armed) { armed = 1; this.textContent = "Yakin? Klik lagi"; setTimeout(() => { armed = 0; this.textContent = "Hapus semua" }, 3000); return }
        armed = 0; this.textContent = "Hapus semua"; rows = []; save(); renderAll(); say("a-msg2", "Semua baris dihapus.", "ok");
    });
    $("a-copy").addEventListener("click", () => {
        if (!rows.length) { say("a-msg2", "Tabel masih kosong.", "warn"); return }
        const t = aoa().map(r => r.join("\t")).join("\n");
        const ok = () => say("a-msg2", "Tersalin. Tempel ke Excel; kolom kode sebaiknya diformat Text lebih dulu agar nol di depan tidak hilang.", "ok");
        try { navigator.clipboard.writeText(t).then(ok, () => say("a-msg2", "Gagal menyalin.", "warn")) } catch (e) { say("a-msg2", "Gagal menyalin.", "warn") }
    });
    $("a-xlsx").addEventListener("click", () => {
        if (!rows.length) { say("a-msg2", "Tabel masih kosong.", "warn"); return }
        if (!window.XLSX) { say("a-msg2", "Library Excel belum termuat (cek koneksi internet). Pakai tombol Salin.", "warn"); return }
        const ws = XLSX.utils.aoa_to_sheet(aoa());
        ws["!cols"] = [{ wch: 10 }, { wch: 15 }, { wch: 11 }, { wch: 7 }, { wch: 7 }, { wch: 8 }, { wch: 32 }, { wch: 32 }];
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Sheet0");
        XLSX.writeFile(wb, "assign_patok.xlsx"); say("a-msg2", "File assign_patok.xlsx diunduh.", "ok");
    });
    $("a-file").addEventListener("change", e => {
        const f = e.target.files[0]; if (!f) return;
        if (!window.XLSX) { say("a-msg2", "Library Excel belum termuat (cek koneksi internet).", "warn"); return }
        const fr = new FileReader();
        fr.onload = () => {
            try {
                const wb = XLSX.read(fr.result, { type: "array" }), a = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
                const norm = s => String(s).toUpperCase().replace(/[^A-Z]/g, ""), h = a[0].map(norm), ix = n => h.indexOf(n);
                const c = { prov: ix("PROVINSI"), kab: ix("KABUPATENKOTA"), kec: ix("KECAMATAN"), desa: ix("DESA"), sls: ix("SLS"), sub: ix("SUBSLS"), sup: ix("EMAILPENGAWAS"), cnc: ix("EMAILPENCACAH") };
                if ([c.kec, c.desa, c.sls, c.sub, c.sup, c.cnc].some(v => v < 0)) { say("a-msg2", "Header tidak sesuai. Butuh kolom KECAMATAN, DESA, SLS, SUBSLS, Email Pengawas, Email Pencacah.", "warn"); return }
                const byKey = {}; rows.forEach(r => { (byKey[keyOf(r)] = byKey[keyOf(r)] || new Set()).add(r.cnc) });
                let added = 0, skipped = 0, other = 0, bad = 0;
                a.slice(1).forEach(r => {
                    if (r.every(v => String(v).trim() === "")) return;
                    if ((c.prov >= 0 && String(r[c.prov]).trim() !== "" && String(r[c.prov]).trim() !== "62") || (c.kab >= 0 && String(r[c.kab]).trim() !== "" && pad(String(r[c.kab]).trim(), 2) !== "04")) { other++; return }
                    const kec = pad(String(r[c.kec]).trim(), 3), desa = pad(String(r[c.desa]).trim(), 3), sls = pad(String(r[c.sls]).trim(), 4), sub = pad(String(r[c.sub]).trim(), 2);
                    const sup = String(r[c.sup]).trim(), cnc = String(r[c.cnc]).trim();
                    if (!/^\d{3}$/.test(kec) || !/^\d{3}$/.test(desa) || !/^\d{4}$/.test(sls) || !/^\d{2}$/.test(sub) || !EMAIL.test(sup) || !EMAIL.test(cnc)) { bad++; return }
                    const k = kec + desa + sls + sub;
                    if (byKey[k] && byKey[k].has(cnc)) { skipped++; return }
                    rows.push({ kec, desa, sls, sub, sup, cnc }); (byKey[k] = byKey[k] || new Set()).add(cnc); if (!mails.includes(cnc)) mails.push(cnc); added++;
                });
                if (rows.length && !$("a-sup").value) $("a-sup").value = rows[rows.length - 1].sup;
                save(); renderAll();
                say("a-msg2", `Impor: ${added} baris masuk${skipped ? `, ${skipped} sudah ada` : ""}${bad ? `, ${bad} dilewati (format tidak valid)` : ""}${other ? `, ${other} bukan Barito Selatan` : ""}.`, bad ? "warn" : "ok");
            } catch (err) { say("a-msg2", "File tidak bisa dibaca.", "warn") }
            e.target.value = "";
        };
        fr.readAsArrayBuffer(f);
    });
    fillDesa(); renderAll();
})();