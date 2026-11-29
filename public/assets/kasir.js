/* =====================================================
   KASIR
   ===================================================== */

(() => {

    const { $, $$, isTouchDevice, icon, escapeHtml, rupiah, parseNumber, numberFmt, api, toast } = App;



    /* =================================================
       STATE
       ================================================= */

    /*
     * Keranjang: key -> baris.
     *
     * Baris menyimpan SALINAN nama & harga saat dipilih,
     * bukan index ke array menu. Jadi kalau admin mengubah
     * atau menghapus menu saat keranjang terisi, pesanan
     * yang sedang berjalan tidak ikut bergeser.
     *
     * key = id produk, atau "id:harga" untuk harga custom
     * (satu produk bisa punya beberapa harga dalam satu
     * pesanan, mis. isi box beda-beda).
     */
    const cart = new Map();

    /* null = belum dipilih kasir: otomatis Best Seller kalau ada. */
    let category = null;
    let query = "";
    let payment = "cash";

    /*
     * Bagi 2 metode: satu nota dibayar penuh dengan dua metode
     * (mis. Rp30.000 QRIS + Rp20.000 Cash). Bukan utang, bukan Grab.
     * Kasir mengisi salah satu jumlah; yang lain = sisa dari total.
     */
    let split = false;
    let splitPair = ["qris", "cash"];
    let splitAnchor = 0;
    let splitValue = 0;

    let processing = false;

    /*
     * Transaksi yang SUDAH tercatat tapi gagal dicetak.
     * Cetak ulang memakai objek yang sama, supaya tidak
     * ada baris kedua di Google Sheets.
     */
    let awaitingReprint = null;

    /*
     * Nomor nota: DDMMYY + urutan 3 digit, mulai dari 001 tiap hari (WITA).
     * Contoh 9 Oktober 2026, nota pertama: 091026001.
     */
    let notaSeq = parseInt(localStorage.getItem("nota"), 10) || 1;
    let notaDay = localStorage.getItem("notaDay") || "";

    function nextNota(now){
        const [y, m, d] = App.shopTime(now).iso.split("-");
        const day = d + m + y.slice(2);
        return day + String(day === notaDay ? notaSeq : 1).padStart(3, "0");
    }


    /* =================================================
       ANTREAN TRANSAKSI OFFLINE
       Kunci localStorage sama dengan versi lama, supaya
       transaksi yang masih tertunda tidak hilang.
       ================================================= */

    let pending = [];

    try{
        const saved = JSON.parse(localStorage.getItem("pendingTransactions"));
        pending = Array.isArray(saved) ? saved : [];
    }catch(e){}

    const savePending = () =>
        localStorage.setItem("pendingTransactions", JSON.stringify(pending));

    let syncing = false;
    let sessionExpiredNotified = false;


    async function syncPending(){

        renderStatus();

        if(syncing || !navigator.onLine || pending.length === 0){
            return;
        }

        syncing = true;

        try{

            /* Ambil yang pertama, hapus HANYA setelah berhasil terkirim. */
            while(navigator.onLine && pending.length > 0){

                const response = await fetch("/api/submit", {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify(pending[0]),
                    /* Koneksi menggantung jangan menahan antrean selamanya; longgar karena Apps Script bisa lambat. */
                    signal: AbortSignal.timeout(60000)
                });

                if(response.status === 401){

                    if(!sessionExpiredNotified){
                        sessionExpiredNotified = true;
                        toast(CONST_ERROR.kasir.sessionExpiredQueued(pending.length), "error");
                    }

                    break;

                }

                if(!response.ok){
                    throw new Error(CONST_ERROR.kasir.uploadFailed(response.status));
                }

                const sent = pending.shift();
                savePending();
                renderStatus();

                if(sent.pembayaran === "Utang"){
                    App.emit("debts-changed");
                }

            }

        }catch(error){

            console.error("Sync gagal:", error);

        }finally{

            syncing = false;
            renderStatus();

        }

    }

    /*
     * Pesanan hanya ada di memori halaman. Reload / tutup tab yang
     * tidak sengaja akan menghapusnya, jadi minta konfirmasi.
     */
    window.addEventListener("beforeunload", e => {
        if(!App.leaving && (cart.size > 0 || awaitingReprint)){
            e.preventDefault();
            e.returnValue = "";
        }
    });

    /* =================================================
       DRAFT PESANAN
       Pesanan yang belum dibayar disimpan di SERVER (semua
       perangkat melihatnya), tanpa nomor nota dan tanpa cetak.
       Kode draft (DRAFT-DDMMYYYY-NNN) dibuat server. Nomor nota
       baru dibuat saat draft dibayar; penjualannya membawa
       draftId, dan server menghapus draft saat menerimanya.
       Salinan daftar disimpan di tablet supaya draft tetap bisa
       dibuka & dibayar saat offline (menyimpan butuh internet).
       ================================================= */

    const DRAFT_CACHE = "draftCache";

    let drafts = [];

    try{
        const saved = JSON.parse(localStorage.getItem(DRAFT_CACHE));
        drafts = Array.isArray(saved) ? saved.filter(d => d && d.id && Array.isArray(d.lines)) : [];
    }catch(e){}

    /* Draft yang sedang dibuka di pesanan: { id, kode, updatedAt } (null = pesanan baru). */
    let openDraftInfo = null;

    let savingDraft = false;

    function setDrafts(list){
        drafts = list;
        try{ localStorage.setItem(DRAFT_CACHE, JSON.stringify(drafts)); }catch(e){}
        renderDraftButton();
    }

    /* Ambil daftar terbaru dari server. Offline: tetap pakai salinan terakhir. */
    async function loadDrafts(){
        try{
            const result = await api("/api/drafts", { keepOn401: true });
            setDrafts(Array.isArray(result.drafts) ? result.drafts : []);
            return true;
        }catch(error){
            return false;
        }
    }

    window.addEventListener("online", syncPending);
    window.addEventListener("offline", renderStatus);

    /*
     * Wi-Fi tersambung tapi internet mati: browser tetap "online",
     * jadi event "online" tidak muncul saat internet kembali.
     * Coba kirim ulang berkala & saat tablet dibuka lagi.
     */
    setInterval(() => {
        if(pending.length > 0){
            syncPending();
        }
    }, 30000);

    document.addEventListener("visibilitychange", () => {
        if(document.visibilityState === "visible"){
            syncPending();
        }
    });


    function renderStatus(){

        const net = $("#netStatus");

        net.className = "status " + (navigator.onLine ? "status-ok" : "status-off");
        net.innerHTML = icon(navigator.onLine ? "wifi" : "wifi-off", "i-sm") +
            `<span class="hide-sm">${navigator.onLine ? "Online" : "Offline"}</span>`;

        const btn = $("#pendingStatus");

        btn.hidden = pending.length === 0;
        btn.innerHTML = icon("upload", "i-sm") +
            `<span>${pending.length}<span class="hide-sm"> belum terkirim</span></span>`;
        btn.title = "Coba kirim ulang sekarang";

    }


    /* =================================================
       KATALOG
       ================================================= */

    /* Produk yang disembunyikan admin tidak tampil di kasir sama sekali (juga di pencarian). */
    const shownMenus = () => App.menus.filter(m => !m.tersembunyi);


    function visibleMenus(active){

        const q = query.trim().toLowerCase();

        if(q){
            return shownMenus().filter(m => m.nama.toLowerCase().includes(q));
        }

        if(active === "__unggulan"){
            return App.featuredMenus().filter(m => !m.tersembunyi);
        }

        return shownMenus().filter(m => active === "__semua" || m.kategori === active);

    }


    function renderCategories(){

        const shown = shownMenus();
        const hasFeatured = shown.some(m => m.unggulan);
        const cats = App.categories().filter(c => shown.some(m => (m.kategori || "Lainnya") === c));

        const valid =
            category === "__semua" ||
            (category === "__unggulan" && hasFeatured) ||
            cats.includes(category);

        const active = valid ? category : (hasFeatured ? "__unggulan" : "__semua");

        const chips = [
            hasFeatured && ["__unggulan", icon("star", "i-sm i-fill") + "Best Seller"],
            ...cats.map(c => [c, escapeHtml(c)]),
            ["__semua", "Semua"]
        ].filter(Boolean);

        $("#categoryChips").innerHTML = chips.map(([value, label]) =>
            `<button type="button" class="chip" data-category="${escapeHtml(value)}"
                aria-pressed="${!query && value === active}">${label}</button>`
        ).join("");

        return active;

    }


    function productImage(m){

        return m.gambar
            ? `<img src="${escapeHtml(m.gambar)}" alt="" loading="lazy" decoding="async" data-fallback="cookie">`
            : icon("cookie");

    }


    function renderCatalog(){

        const active = renderCategories();

        catalogGrab = isGrab();

        /* Belum ada salinan menu sama sekali (login pertama di perangkat ini). */
        if(App.menus.length === 0 && App.menuStatus !== "ready"){

            $("#productGrid").innerHTML = App.menuStatus === "error"
                ? `<div class="empty" style="grid-column:1/-1">${icon("wifi-off")}
                        ${CONST_ERROR.kasir.menuLoadFailed}
                        <button type="button" class="btn btn-sm" data-retry-menu>${icon("refresh", "i-sm")}Coba lagi</button></div>`
                : `<div class="loading-row" style="grid-column:1/-1"><span class="spinner" aria-hidden="true"></span>${CONST_INFO.kasir.menuLoading}</div>` +
                  Array.from({ length: 8 }, () => `<div class="skeleton" style="height:210px"></div>`).join("");

            return;

        }

        const list = visibleMenus(active);

        if(list.length === 0){

            $("#productGrid").innerHTML =
                `<div class="empty" style="grid-column:1/-1">${icon(query ? "search" : "inbox")}
                    ${query ? CONST_INFO.kasir.noProductSearch(escapeHtml(query)) : CONST_INFO.kasir.noProductCategory}</div>`;

            return;

        }

        $("#productGrid").innerHTML = list.map(m => `
            <button type="button" class="product" data-id="${escapeHtml(m.id)}">
                <div class="product-img">${productImage(m)}</div>
                ${m.unggulan ? `<span class="product-star" title="Best seller">${icon("star", "i-sm i-fill")}</span>` : ""}
                <span class="product-qty num" hidden></span>
                <span class="product-minus" role="button" aria-label="Kurangi" hidden>${icon("minus", "i-sm")}</span>
                <div class="product-info">
                    <span class="product-name">${escapeHtml(m.nama)}</span>
                    <span class="product-price num">${priceLabel(m)}</span>
                </div>
            </button>
        `).join("");

        renderCardBadges();

    }


    /* Cuma angka di kartu yang diperbarui; grid tidak dirender ulang. */
    function renderCardBadges(){

        const qtyById = new Map();

        cart.forEach(line =>
            qtyById.set(line.menuId, (qtyById.get(line.menuId) || 0) + line.qty));

        $$("#productGrid .product").forEach(card => {

            const qty = qtyById.get(card.dataset.id) || 0;
            const menu = findMenu(card.dataset.id);

            card.classList.toggle("in-cart", qty > 0);

            const badge = $(".product-qty", card);
            badge.hidden = qty === 0;
            badge.textContent = qty;

            /* Kurangi langsung dari kartu hanya untuk harga tetap. */
            $(".product-minus", card).hidden = qty === 0 || !!menu?.hargaKustom || usesVariants(menu);

        });

    }


    const findMenu = id => App.menus.find(m => m.id === id);

    let catalogGrab = false;

    /* Produk bervarian: ketuk membuka pilihan varian, harga ada di tiap varian. */
    const usesVariants = m => !!m && !!m.adaVarian && Array.isArray(m.varian) && m.varian.length > 0;

    const cheapest = m => Math.min(...m.varian.map(v => v.harga));

    /*
     * GRAB: tiap produk / varian punya harga Grab sendiri (diisi admin / owner).
     * Saat metode Grab dipilih, harga di layar & nota = harga Grab;
     * yang tercatat sebagai penjualan = harga Grab dikurangi potongan Grab.
     */
    const isGrab = () => payment === "grab";
    const grabRate = () => 1 - (Number(App.settings.grabCommission) || 0) / 100;
    const grabNet = price => Math.round(price * grabRate());

    const linePrice = line => isGrab() ? (line.hargaGrab || 0) : line.harga;
    const missingGrab = () => [...cart.values()].filter(l => !l.hargaGrab);

    const cheapestGrab = m => {
        const prices = m.varian.map(v => v.hargaGrab).filter(Boolean);
        return prices.length ? Math.min(...prices) : null;
    };

    function priceLabel(m){

        if(isGrab()){
            const grab = usesVariants(m) ? cheapestGrab(m) : m.hargaGrab;
            return grab
                ? (usesVariants(m) ? icon("layers", "i-sm") + "Mulai " : "") + rupiah(grab)
                : `<span class="no-grab">${CONST_INFO.kasir.noGrabPrice}</span>`;
        }

        return usesVariants(m)
            ? icon("layers", "i-sm") + "Mulai " + rupiah(cheapest(m))
            : m.hargaKustom ? icon("tag", "i-sm") + "Harga custom" : rupiah(m.harga);

    }


    /* =================================================
       KERANJANG
       ================================================= */

    /*
     * Pesanan dikunci saat sedang diproses, atau saat
     * transaksi sudah tercatat tapi belum dicetak —
     * yang di Google Sheets tidak akan ikut berubah.
     */
    function cartLocked(){

        if(processing){
            return true;
        }

        if(awaitingReprint){
            toast(CONST_ERROR.kasir.awaitingReprint(awaitingReprint.nota), "error");
            return true;
        }

        return false;

    }


    function addLine(menu, harga, qty, custom, variant, note = ""){

        /*
         * Varian disalin ke baris (nama & harga saat dipilih),
         * jadi pesanan berjalan tidak berubah kalau admin
         * mengedit atau menghapus varian di tengah transaksi.
         */
        const key =
            variant ? `${menu.id}:v:${variant.id}`
            : custom ? `${menu.id}:${harga}${note ? ":" + note : ""}`
            : menu.id;

        const line = cart.get(key);

        if(line){
            line.qty += qty;
        }else{
            cart.set(key, {
                key, menuId: menu.id, nama: menu.nama, harga, qty, custom,
                minuman: Boolean(menu.minuman),
                keterangan: note,
                varian: variant ? variant.nama : null,
                hargaGrab: (variant ? variant.hargaGrab : menu.hargaGrab) || null
            });
        }

        cartChanged();

    }


    function setQty(key, qty){

        if(cartLocked()){
            return cartChanged();
        }

        const line = cart.get(key);

        if(!line){
            return;
        }

        if(!(qty > 0)){
            cart.delete(key);
        }else{
            line.qty = qty;
        }

        cartChanged();

    }


    function onProductTap(id){

        if(cartLocked()){
            return;
        }

        const menu = findMenu(id);

        if(!menu){
            return;
        }

        if(usesVariants(menu)){
            return openVariants(menu);
        }

        if(menu.hargaKustom){
            return openCustomPrice(menu);
        }

        addLine(menu, menu.harga, 1, false);

    }


    const getTotal = () => {
        let total = 0;
        cart.forEach(l => total += linePrice(l) * l.qty);
        return total;
    };

    const getCount = () => {
        let count = 0;
        cart.forEach(l => count += l.qty);
        return count;
    };


    function cartChanged(){

        /* Semua item dihapus: pesanan tidak lagi terhubung ke draft (draftnya tetap tersimpan di server). */
        if(cart.size === 0){
            openDraftInfo = null;
        }

        renderVariantRows();
        renderLines();
        renderCardBadges();
        renderPayment();

    }


    function renderLines(){

        const count = getCount();

        $("#orderCount").textContent = count + " item";

        if(cart.size === 0){

            $("#orderLines").innerHTML =
                `<div class="empty">${icon("cart")}Ketuk produk untuk menambah pesanan</div>`;

            return;

        }

        /* Pesanan dari draft: kodenya di atas daftar (kepala pesanan terlalu sempit di HP). */
        $("#orderLines").innerHTML = (openDraftInfo
            ? `<div class="draft-banner">${icon("inbox", "i-sm")}<span class="num">${escapeHtml(openDraftInfo.kode)}</span><span class="muted small">${CONST_INFO.kasir.draftUnpaid}</span></div>`
            : "") + [...cart.values()].map(line => `
            <div class="line" data-key="${escapeHtml(line.key)}">
                <span class="line-name">${escapeHtml(line.nama)}${line.varian ? ` <span class="badge">${escapeHtml(line.varian)}</span>` : ""}</span>
                <span class="line-sub num">${isGrab() && !line.hargaGrab ? "–" : rupiah(linePrice(line) * line.qty)}</span>
                <span class="line-meta num">
                    ${isGrab() && !line.hargaGrab ? `<span class="no-grab">${CONST_INFO.kasir.noGrabPrice}</span>` : rupiah(linePrice(line))}
                    ${isGrab() && line.hargaGrab ? `<span class="badge">Grab</span>` : ""}
                    ${line.custom ? `<span class="badge badge-accent">${icon("tag", "i-sm")}custom</span>` : ""}
                </span>
                <div class="stepper">
                    <button type="button" data-step="-1" aria-label="Kurangi">${icon(line.qty === 1 ? "trash" : "minus", "i-sm")}</button>
                    <input type="number" class="num" min="0" inputmode="numeric" value="${line.qty}" aria-label="Jumlah">
                    <button type="button" data-step="1" aria-label="Tambah">${icon("plus", "i-sm")}</button>
                </div>
            </div>
        `).join("");

    }


    /* =================================================
       VARIAN
       Satu dialog untuk memilih beberapa varian sekaligus:
       tiap varian punya tombol +/- sendiri, dialog tetap
       terbuka sampai kasir menekan Selesai.
       ================================================= */

    let variantMenu = null;

    const variantKey = (menu, variant) => `${menu.id}:v:${variant.id}`;


    function openVariants(menu){

        variantMenu = menu;

        $("#variantDialog h2").textContent = menu.nama;

        $("#variantDialog").showModal();

        renderVariantRows();

    }


    function renderVariantRows(){

        const dlg = $("#variantDialog");

        if(!variantMenu || !dlg.open){
            return;
        }

        let picked = 0;

        $("#variantRows").innerHTML = variantMenu.varian.map(v => {

            const line = cart.get(variantKey(variantMenu, v));
            const qty = line?.qty || 0;

            picked += qty;

            return `
                <div class="variant-row ${qty ? "picked" : ""}" data-vid="${escapeHtml(v.id)}">
                    <div class="variant-info">
                        <span class="variant-name">${escapeHtml(v.nama)}</span>
                        <span class="variant-price num">${isGrab() ? (v.hargaGrab ? rupiah(v.hargaGrab) + " · Grab" : CONST_INFO.kasir.noGrabPrice) : rupiah(v.harga)}</span>
                    </div>
                    <div class="stepper">
                        <button type="button" data-vstep="-1" aria-label="Kurangi ${escapeHtml(v.nama)}" ${qty ? "" : "disabled"}>${icon(qty === 1 ? "trash" : "minus", "i-sm")}</button>
                        <span class="variant-qty num">${qty}</span>
                        <button type="button" data-vstep="1" aria-label="Tambah ${escapeHtml(v.nama)}">${icon("plus", "i-sm")}</button>
                    </div>
                    ${qty ? `<input type="text" class="input variant-note" maxlength="80" value="${escapeHtml(line.keterangan || "")}" placeholder="Keterangan: Less ice, Less sugar" aria-label="Keterangan ${escapeHtml(v.nama)}">` : ""}
                </div>`;

        }).join("");

        $("#variantSummary").textContent = picked ? picked + " dipilih" : "";

    }


    function stepVariant(variantId, delta){

        if(!variantMenu || cartLocked()){
            return;
        }

        const variant = variantMenu.varian.find(v => v.id === variantId);

        if(!variant){
            return;
        }

        if(delta > 0){
            return addLine(variantMenu, variant.harga, 1, false, variant);
        }

        const line = cart.get(variantKey(variantMenu, variant));

        if(line){
            setQty(line.key, line.qty - 1);
        }

    }


    /* =================================================
       HARGA CUSTOM
       ================================================= */

    let customMenu = null;

    function openCustomPrice(menu){

        customMenu = menu;

        const dlg = $("#customDialog");

        $("h2", dlg).textContent = menu.nama;
        $("#customPrice").value = menu.harga > 0 ? numberFmt.format(menu.harga) : "";
        $("#customQty").value = 1;
        $("#customNote").value = "";

        dlg.showModal();
        $("#customPrice").select();

    }


    function submitCustomPrice(event){

        event.preventDefault();

        const harga = parseNumber($("#customPrice").value);
        const qty = parseInt($("#customQty").value, 10);
        const note = $("#customNote").value.trim().slice(0, 80);

        if(harga <= 0){
            return toast(CONST_ERROR.kasir.customPriceZero, "error");
        }

        if(!(qty > 0)){
            return toast(CONST_ERROR.kasir.qtyMin, "error");
        }

        $("#customDialog").close();

        addLine(customMenu, harga, qty, true, undefined, note);

    }


    /* =================================================
       PEMBAYARAN
       ================================================= */

    const cashReceived = () => parseNumber($("#cashInput").value);

    const METHOD_NAME = { cash: "Cash", qris: "QRIS", transfer: "Transfer BCA", debit: "Debit", grab: "Grab", utang: "Utang" };
    const METHOD_ICON = { cash: "cash", qris: "qr", transfer: "bank", debit: "card" };
    const SPLIT_METHODS = ["cash", "qris", "transfer", "debit"];

    /* Jumlah per metode saat dibagi: [metode pertama, metode kedua]. */
    function splitAmounts(){
        const other = getTotal() - splitValue;
        return splitAnchor === 0 ? [splitValue, other] : [other, splitValue];
    }

    const splitValid = () => {
        const [a, b] = splitAmounts();
        return a > 0 && b > 0;
    };

    const usesMethod = m => split ? splitPair.includes(m) : payment === m;

    /* Yang harus dibayar tunai: seluruh total, atau bagian Cash saat dibagi. */
    const cashDue = () => split ? splitAmounts()[splitPair.indexOf("cash")] : getTotal();

    function clearSplitAmounts(){
        splitAnchor = 0;
        splitValue = 0;
        $("#split0").value = "";
        $("#split1").value = "";
    }

    function setSplit(on){

        split = on;
        clearSplitAmounts();

        if(on){
            /* Metode yang sedang dipilih jadi yang pertama; yang kedua Cash (atau QRIS). */
            const first = SPLIT_METHODS.includes(payment) ? payment : "cash";
            splitPair = [first, first === "cash" ? "qris" : "cash"];
        }else{
            payment = splitPair[0];
        }

        $("#cashInput").value = "";

        renderPayment();

        if(on && !isTouchDevice()){
            $("#split0").focus();
        }

    }

    /* Metode yang sama dipilih di dua baris: baris lainnya bertukar. */
    function setSplitMethod(i, m){
        const other = 1 - i;
        if(splitPair[other] === m){
            splitPair[other] = splitPair[i];
        }
        splitPair[i] = m;
        if(!splitPair.includes("cash")){
            $("#cashInput").value = "";
        }
        renderPayment();
    }


    function renderSplit(){

        $("#splitSection").hidden = !split;

        if(!split){
            return;
        }

        const total = getTotal();
        const amounts = splitAmounts();

        splitPair.forEach((m, i) => {
            const select = $("#splitMethod" + i);
            if(!select.options.length){
                select.innerHTML = SPLIT_METHODS.map(k => `<option value="${k}">${METHOD_NAME[k]}</option>`).join("");
            }
            select.value = m;
            /* Kolom yang sedang diketik tidak ditimpa; kolom lainnya ikut sisa. */
            if(i !== splitAnchor){
                $("#split" + i).value = amounts[i] > 0 ? numberFmt.format(amounts[i]) : "";
            }
        });

        const status = $("#splitStatus");

        status.className = "split-status";

        if(splitValue > total){
            status.classList.add("bad");
            status.textContent = CONST_ERROR.kasir.splitOver(rupiah(total));
        }else if(!splitValid()){
            status.textContent = "";
        }else{
            status.textContent = "";
        }

    }


    /* Uang pas + pecahan yang paling mungkin diterima. */
    function quickAmounts(total){

        if(total <= 0){
            return [];
        }

        const amounts = new Set([total]);

        [10000, 50000, 100000].forEach(step =>
            amounts.add(Math.ceil(total / step) * step));

        amounts.add(Math.ceil(total / 100000) * 100000 + 100000);

        return [...amounts].sort((a, b) => a - b).slice(0, 4);

    }


    function renderPayment(){

        const total = getTotal();
        const empty = cart.size === 0;

        $("#grandTotal").textContent = rupiah(total);
        $("#cartBarTotal").textContent = rupiah(total);
        $("#cartBarCount").textContent = getCount() + " item";

        /* Pesanan dikosongkan: tidak ada lagi yang dibagi. */
        if(split && empty){
            split = false;
            payment = splitPair[0];
            clearSplitAmounts();
        }

        $$("#paymentToggle button").forEach(b =>
            b.setAttribute("aria-pressed", usesMethod(b.dataset.payment)));
        $("#paymentSelect").value = payment;

        /* Saat dibagi, kartu bagi menggantikan pilihan metode. Grab & Utang tidak bisa dibagi. */
        $("#paymentToggle").hidden = split;
        $("#splitOpen").hidden = split || !!awaitingReprint || !SPLIT_METHODS.includes(payment);
        $("#splitOpen").disabled = empty || processing;
        renderSplit();

        $("#cashSection").hidden = !usesMethod("cash");
        $("#cashLabel").textContent = split ? "Uang tunai diterima" : "Uang diterima";
        $("#qrisSection").hidden = !usesMethod("qris");
        $("#transferSection").hidden = !usesMethod("transfer");
        $("#debitSection").hidden = !usesMethod("debit");
        $("#grabSection").hidden = !isGrab();

        if(isGrab()){

            const missing = missingGrab();

            $("#grabSection").className = "notice " + (missing.length ? "notice-warn" : "notice-info");
            $("#grabText").innerHTML = missing.length
                ? CONST_ERROR.kasir.grabPriceMissingFor(missing.map(l => escapeHtml(l.nama + (l.varian ? " (" + l.varian + ")" : ""))).join(", "))
                : CONST_INFO.kasir.grabNotice(rupiah([...cart.values()].reduce((sum, l) => sum + grabNet(l.hargaGrab) * l.qty, 0)), App.settings.grabCommission);

        }

        /* Ganti ke/dari Grab: harga di kartu produk & baris pesanan ikut berganti. */
        if(catalogGrab !== isGrab()){
            renderCatalog();
            renderVariantRows();
            renderLines();
        }
        $("#utangSection").hidden = payment !== "utang";

        const due = usesMethod("cash") ? cashDue() : total;

        $("#quickCash").innerHTML = quickAmounts(due).map((amount, i) =>
            `<button type="button" class="num" data-amount="${amount}">${i === 0 ? "Uang pas" : numberFmt.format(amount / 1000) + "rb"}</button>`
        ).join("");

        const received = cashReceived();
        const change = received - due;
        const row = $("#changeRow");

        row.classList.toggle("short", received > 0 && change < 0);
        row.classList.toggle("enough", received > 0 && change >= 0 && !empty);

        $("#changeLabel").textContent = received > 0 && change < 0 ? "Kurang" : "Kembalian";
        $("#changeValue").textContent = rupiah(received > 0 ? Math.abs(change) : 0);
        const button = $("#payButton");

        if(awaitingReprint){
            button.innerHTML = icon("printer") + `Cetak ulang nota ${awaitingReprint.nota}`;
            button.disabled = processing;
        }else{
            button.innerHTML = payment === "utang"
                ? icon("book") + (empty ? "Catat utang" : `Catat utang <span class="pay-amt">${rupiah(total)}</span>`)
                : icon("receipt") + (empty ? "Bayar" : `Bayar <span class="pay-amt">${rupiah(total)}</span>`);
            button.disabled = processing || empty
                || (split && !splitValid())
                || (usesMethod("cash") && received < due)
                || (isGrab() && missingGrab().length > 0);
        }

        $("#reprintNotice").hidden = !awaitingReprint;

        $("#draftSave").hidden = !!awaitingReprint;
        $("#draftSave").disabled = empty || processing || savingDraft;
        renderDraftButton();

        $("#clearCart").disabled = empty || processing;
        $("#previewReceipt").disabled = empty;
        $("#skipPrint").hidden = !awaitingReprint;

    }


    /* =================================================
       TRANSAKSI
       Bentuk objek sama persis dengan versi lama —
       Apps Script membaca field-field ini.
       ================================================= */

    function buildTransaction(utang){

        const total = getTotal();
        const cash = usesMethod("cash") ? cashReceived() : 0;
        const now = new Date();

        const parts = split
            ? splitPair.map((m, i) => ({ metode: METHOD_NAME[m], jumlah: splitAmounts()[i] }))
            : null;

        return {
            transactionId: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
            /* WITA, bukan jam tablet: tablet dengan zona waktu salah tidak menggeser jam nota. */
            tanggal: App.shopTime(now).tanggal,
            jam: App.shopTime(now).jam,
            nota: nextNota(now),
            /* Dibagi: "Cash 25000 + QRIS 25000" — terbaca di sheet dan dipecah lagi oleh laporan. */
            pembayaran: parts ? parts.map(p => `${p.metode} ${p.jumlah}`).join(" + ") : METHOD_NAME[payment],
            ...(parts ? { pembayaranBagi: parts } : {}),
            cashReceived: cash,
            change: usesMethod("cash") ? cash - cashDue() : 0,
            /* Grab: total yang tercatat = jumlah harga bersih (harga Grab − potongan). */
            total: isGrab() ? [...cart.values()].reduce((sum, l) => sum + grabNet(l.hargaGrab) * l.qty, 0) : total,
            /* Grab: yang tercatat = harga Grab − potongan, per item. */
            items: [...cart.values()].map(l => {
                const harga = isGrab() ? grabNet(l.hargaGrab) : l.harga;
                return {
                    nama: l.varian ? `${l.nama} (${l.varian})` : l.nama,
                    qty: l.qty,
                    harga,
                    subtotal: harga * l.qty,
                    ...(l.minuman ? { minuman: true } : {}),
                    ...(l.keterangan ? { keterangan: l.keterangan } : {})
                };
            }),
            /* Grab: harga Grab asli untuk dicetak di nota. */
            ...(isGrab() ? {
                grabPotongan: Number(App.settings.grabCommission) || 0,
                grabTotal: total,
                grabItems: [...cart.values()].map(l => ({
                    nama: l.varian ? `${l.nama} (${l.varian})` : l.nama,
                    qty: l.qty,
                    harga: l.hargaGrab,
                    subtotal: l.hargaGrab * l.qty,
                    ...(l.keterangan ? { keterangan: l.keterangan } : {})
                }))
            } : {}),
            kasir: App.session?.username,
            setoran: App.shiftId || null,
            /* Dari draft: server menghapus draft ini saat penjualan diterima. */
            ...(openDraftInfo ? { draftId: openDraftInfo.id } : {}),
            /* Hanya untuk utang: dicatat server sebagai utang pelanggan. */
            ...(utang || {})
        };

    }


    async function pay(utang){

        if(processing){
            return;
        }

        if(awaitingReprint){
            return printAndFinish(awaitingReprint);
        }

        const total = getTotal();

        if(total <= 0){
            return toast(CONST_ERROR.kasir.noProduct, "error");
        }

        if(split && !splitValid()){
            return toast(CONST_ERROR.kasir.splitMismatch, "error");
        }

        if(usesMethod("cash") && cashReceived() < cashDue()){
            $("#cashInput").focus();
            return toast(split ? CONST_ERROR.kasir.splitCashShort : CONST_ERROR.kasir.cashShort, "error");
        }

        if(isGrab() && missingGrab().length){
            return toast(CONST_ERROR.kasir.grabPriceMissing, "error");
        }

        /* Utang: minta data pelanggan dulu; dialog memanggil pay() lagi dengan datanya. */
        if(payment === "utang" && !utang){
            return openUtangDialog(total);
        }

        const transaction = buildTransaction(payment === "utang" ? utang : null);

        /* 1. Simpan ke antrean lokal DULU, baru kirim di belakang. */
        if(!pending.some(t => t.transactionId === transaction.transactionId)){
            pending.push(transaction);
            savePending();
        }

        syncPending();

        /*
         * Nomor nota langsung maju: transaksi ini sudah
         * tercatat, apa pun hasil cetaknya.
         */
        notaDay = transaction.nota.slice(0, 6);
        notaSeq = Number(transaction.nota.slice(6)) + 1;
        localStorage.setItem("nota", notaSeq);
        localStorage.setItem("notaDay", notaDay);

        /* Pesanan dari draft sudah jadi penjualan: hilang dari daftar di tablet ini (server menghapusnya saat penjualan terkirim). */
        if(openDraftInfo){
            setDrafts(drafts.filter(d => d.id !== openDraftInfo.id));
            openDraftInfo = null;
        }

        /* Masuk ke total setoran kasir. */
        App.emit("sale-recorded", transaction);

        /* 2. Cetak. */
        await printAndFinish(transaction);

    }


    /* Slip yang sudah tercetak untuk transaksi ini, supaya cetak ulang tidak mengulang nota pelanggan. */
    const printedSlips = new Set();


    async function printAndFinish(transaction){

        processing = true;

        const button = $("#payButton");
        button.disabled = true;
        button.innerHTML = icon("printer") + "Mencetak nota...";

        /* Nota pelanggan dulu, lalu slip minuman (kalau ada) untuk bar. */
        for(const slip of Printer.saleSlips(transaction)){

            const id = transaction.transactionId + ":" + slip.key;

            if(printedSlips.has(id)){
                continue;
            }

            /* Jeda supaya nota pertama selesai tercetak dan bisa disobek sebelum yang kedua. */
            if(slip.delay){
                await new Promise(resolve => setTimeout(resolve, slip.delay));
            }

            const result = await Printer.send(slip.content);

            if(!result.ok){

                processing = false;
                awaitingReprint = transaction;
                $("#reprintMessage").textContent =
                    (slip.key === "minuman" ? CONST_ERROR.kasir.drinkSlipNotPrinted : "") + result.message;
                renderPayment();
                return;

            }

            printedSlips.add(id);

        }

        processing = false;
        finish(transaction);

    }


    /* Pesanan kembali kosong, metode kembali ke Cash. */
    function resetOrder(){

        cart.clear();
        openDraftInfo = null;
        payment = "cash";
        split = false;
        clearSplitAmounts();
        $("#cashInput").value = "";

        cartChanged();
        closeOrderSheet();

    }


    function finish(transaction){

        awaitingReprint = null;
        resetOrder();

        /* Kembalian ditampilkan lebih lama: kasir butuh angkanya setelah nota keluar. */
        if(transaction.pembayaran === "Utang"){
            toast(CONST_SUCCESS.kasir.debtRecorded(transaction.nota, transaction.pelanggan), "ok", 5000);
        }else if(transaction.change > 0){
            toast(CONST_SUCCESS.kasir.saleDoneWithChange(transaction.nota, rupiah(transaction.change)), "ok", 7000);
        }else{
            toast(CONST_SUCCESS.kasir.saleDone(transaction.nota));
        }

    }


    async function skipPrint(){

        if(!awaitingReprint){
            return;
        }

        const ok = await App.confirmDialog({
            title: CONST_CONFIRM.kasir.skipPrint.title,
            message: CONST_CONFIRM.kasir.skipPrint.message(awaitingReprint.nota),
            confirmText: CONST_CONFIRM.kasir.skipPrint.confirmText
        });

        if(ok){
            finish(awaitingReprint);
        }

    }


    /* =================================================
       DRAFT: SIMPAN, BUKA, HAPUS
       ================================================= */

    const draftTotal = d => d.lines.reduce((sum, l) => sum + l.harga * l.qty, 0);
    const draftCount = d => d.lines.reduce((sum, l) => sum + l.qty, 0);


    function renderDraftButton(){

        $("#draftCount").hidden = drafts.length === 0;
        $("#draftCount").textContent = drafts.length;

    }


    /*
     * Simpan pesanan sekarang ke server: draft yang sedang dibuka
     * diperbarui, selain itu draft baru (server memberi kodenya).
     * Gagal (offline, draft diubah / dibayar di perangkat lain):
     * pesanan tetap di layar.
     */
    async function saveDraft(){

        if(cart.size === 0 || savingDraft || cartLocked()){
            return;
        }

        const lines = [...cart.values()].map(l => ({ ...l }));
        const count = getCount();

        savingDraft = true;
        $("#draftSave").textContent = "Menyimpan…";
        renderPayment();

        try{

            const draft = openDraftInfo
                ? await api(`/api/drafts/${encodeURIComponent(openDraftInfo.id)}`, {
                    method: "PUT",
                    body: { lines, updatedAt: openDraftInfo.updatedAt }
                })
                : await api("/api/drafts", { method: "POST", body: { lines } });

            setDrafts([draft, ...drafts.filter(d => d.id !== draft.id)]);
            resetOrder();

            toast(CONST_SUCCESS.kasir.draftSaved(draft.kode, count));

            loadDrafts();

        }catch(error){

            /* Draft sudah tidak ada di server: simpan berikutnya jadi draft baru. */
            if(error.status === 404 && openDraftInfo){
                setDrafts(drafts.filter(d => d.id !== openDraftInfo.id));
                openDraftInfo = null;
                renderLines();
                toast(CONST_ERROR.kasir.draftGone(error.message), "error", 8000);
            }else if(error.network){
                toast(CONST_ERROR.kasir.draftSaveOffline, "error", 10000);
            }else{
                toast(CONST_ERROR.kasir.draftSaveFailed(error.message), "error", 8000);
            }

        }finally{

            savingDraft = false;
            $("#draftSave").textContent = "Simpan Draft";
            renderPayment();

        }

    }


    /*
     * Harga mengikuti menu saat ini (kecuali harga custom). Produk /
     * varian yang sudah dihapus tetap memakai harga saat disimpan.
     */
    function repriceLines(lines){

        const changed = [];
        const missing = [];

        const result = lines.map(saved => {

            const l = { ...saved };
            const label = l.nama + (l.varian ? ` (${l.varian})` : "");

            if(l.custom){
                return l;
            }

            const menu = findMenu(l.menuId);
            const variantId = l.key.includes(":v:") ? l.key.split(":v:")[1] : null;
            const variant = menu && variantId ? (menu.varian || []).find(v => v.id === variantId) : null;

            if(!menu || (variantId ? !variant : usesVariants(menu))){
                missing.push(label);
                return l;
            }

            const harga = variant ? variant.harga : menu.harga;

            if(harga !== l.harga){
                changed.push(`${label} ${rupiah(l.harga)} → ${rupiah(harga)}`);
            }

            l.nama = menu.nama;
            l.varian = variant ? variant.nama : null;
            l.harga = harga;
            l.hargaGrab = (variant ? variant.hargaGrab : menu.hargaGrab) || null;
            l.minuman = Boolean(menu.minuman);

            return l;

        });

        return { lines: result, changed, missing };

    }


    function draftTime(iso){
        const t = App.shopTime(iso);
        return t.iso === App.shopTime().iso ? t.jam : `${t.tanggal} ${t.jam}`;
    }


    function renderDraftList(){

        if(drafts.length === 0){
            $("#draftList").innerHTML = `<div class="empty">${icon("inbox")}${CONST_INFO.kasir.noDrafts}</div>`;
            return;
        }

        /* Terbaru di atas. */
        $("#draftList").innerHTML = [...drafts]
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map(d => `
                <div class="draft-row${d.id === openDraftInfo?.id ? " current" : ""}" data-id="${escapeHtml(d.id)}">
                    <span class="draft-title"><span class="num">${escapeHtml(d.kode)}</span> · ${draftCount(d)} item · <span class="num">${rupiah(draftTotal(d))}</span></span>
                    <span class="draft-items">${draftTime(d.updatedAt)}${d.kasir ? " · " + escapeHtml(d.kasir) : ""} · ${escapeHtml(d.lines.map(l => `${l.qty}× ${l.nama}${l.varian ? " (" + l.varian + ")" : ""}`).join(", "))}</span>
                    <span class="draft-actions">
                        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-draft-delete aria-label="Hapus draft" title="Hapus draft">${icon("trash", "i-sm")}</button>
                        <button type="button" class="btn btn-primary btn-sm" data-draft-open>Buka</button>
                    </span>
                </div>`)
            .join("");

    }


    async function openDraftList(){

        renderDraftList();
        $("#draftDialog").showModal();

        /* Tampilkan salinan dulu, lalu daftar terbaru dari server. */
        $("#draftStatus").textContent = CONST_INFO.kasir.draftsLoading;
        const ok = await loadDrafts();
        $("#draftStatus").textContent = ok ? "" : CONST_INFO.kasir.draftsOffline;
        renderDraftList();

    }


    /* Buka draft ke pesanan: item bisa ditambah / dikurangi, lalu Bayar atau Simpan Draft lagi. */
    async function openDraft(id){

        const draft = drafts.find(d => d.id === id);

        if(!draft || cartLocked()){
            return;
        }

        if(draft.id === openDraftInfo?.id){
            $("#draftDialog").close();
            return openOrderSheet();
        }

        if(cart.size > 0){

            const ok = await App.confirmDialog({
                title: CONST_CONFIRM.kasir.replaceOrder.title,
                message: openDraftInfo
                    ? CONST_CONFIRM.kasir.replaceOrder.messageDraft(openDraftInfo.kode)
                    : CONST_CONFIRM.kasir.replaceOrder.messageNew,
                confirmText: CONST_CONFIRM.kasir.replaceOrder.confirmText
            });

            if(!ok){
                return;
            }

        }

        resetOrder();

        const { lines, changed, missing } = repriceLines(draft.lines);

        lines.forEach(l => cart.set(l.key, l));
        openDraftInfo = { id: draft.id, kode: draft.kode, updatedAt: draft.updatedAt };

        cartChanged();

        $("#draftDialog").close();
        openOrderSheet();

        if(missing.length){
            toast(CONST_ERROR.kasir.draftMissingProducts(draft.kode, missing.join(", ")), "error", 9000);
        }else if(changed.length){
            toast(CONST_SUCCESS.kasir.draftRepriced(draft.kode, changed.join(", ")), "ok", 9000);
        }else{
            toast(CONST_SUCCESS.kasir.draftOpened(draft.kode));
        }

    }


    async function deleteDraft(id){

        const draft = drafts.find(d => d.id === id);

        if(!draft){
            return;
        }

        const ok = await App.confirmDialog({
            title: CONST_CONFIRM.kasir.deleteDraft.title(draft.kode),
            message: CONST_CONFIRM.kasir.deleteDraft.message(draftCount(draft), rupiah(draftTotal(draft))) +
                (id === openDraftInfo?.id ? CONST_CONFIRM.kasir.deleteDraft.messageOpen : ""),
            confirmText: CONST_CONFIRM.kasir.deleteDraft.confirmText,
            danger: true
        });

        if(!ok){
            return;
        }

        try{
            await api(`/api/drafts/${encodeURIComponent(id)}`, { method: "DELETE" });
        }catch(error){
            return toast(error.network
                ? CONST_ERROR.kasir.draftDeleteOffline
                : CONST_ERROR.kasir.draftDeleteFailed(error.message), "error", 10000);
        }

        setDrafts(drafts.filter(d => d.id !== id));

        if(id === openDraftInfo?.id){
            openDraftInfo = null;
            renderLines();
        }

        renderDraftList();
        toast(CONST_SUCCESS.kasir.draftDeleted(draft.kode));

    }


    /* =================================================
       UTANG: DATA PELANGGAN
       ================================================= */

    /* Nama & no. HP pelanggan yang pernah berutang, untuk saran isian. */
    let knownDebtors = new Map();

    async function loadDebtorSuggestions(){

        try{

            const { debts } = await api("/api/debts");

            knownDebtors = new Map();

            debts.forEach(d => knownDebtors.set(d.pelanggan.toLowerCase(), { nama: d.pelanggan, telepon: d.telepon }));

            $("#debtorNames").innerHTML = [...knownDebtors.values()]
                .map(d => `<option value="${escapeHtml(d.nama)}">`).join("");

        }catch(error){
            /* Offline: tanpa saran, tetap bisa diketik manual. */
        }

    }


    function openUtangDialog(total){

        const form = $("#utangForm");

        form.reset();
        $("#utangTotal").textContent = rupiah(total);

        /* Jatuh tempo tidak boleh di masa lalu. */
        const now = new Date();
        form.jatuhTempo.min = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

        $("#utangDialog").showModal();
        form.pelanggan.focus();

        loadDebtorSuggestions();

    }


    function submitUtang(event){

        event.preventDefault();

        const form = event.target;
        const pelanggan = form.pelanggan.value.trim();

        if(!pelanggan){
            form.pelanggan.focus();
            return toast(CONST_ERROR.kasir.customerRequired, "error");
        }

        $("#utangDialog").close();

        pay({
            pelanggan,
            telepon: form.telepon.value.trim(),
            jatuhTempo: form.jatuhTempo.value || null,
            catatan: form.catatan.value.trim()
        });

    }


    /* =================================================
       PRATINJAU NOTA
       Nota dibangun dengan kode cetak yang sama, jadi yang
       tampil = yang akan keluar dari printer.
       ================================================= */

    function previewReceipt(){

        if(cart.size === 0){
            return;
        }

        const t = buildTransaction(payment === "utang" ? { pelanggan: "(nama pelanggan)" } : null);

        $("#receiptSlip").innerHTML = Printer.toHtml(Printer.saleReceipt(t));

        const missing = isGrab() ? missingGrab() : [];

        $("#receiptNote").textContent =
            missing.length
                ? CONST_INFO.kasir.previewGrabMissing(missing.map(l => l.nama + (l.varian ? " (" + l.varian + ")" : "")).join(", "))
            : split && !splitValid()
                ? CONST_INFO.kasir.previewSplitMismatch
            : usesMethod("cash") && t.change < 0
                ? CONST_INFO.kasir.previewCashEmpty
                : CONST_INFO.kasir.previewNote;

        $("#receiptDialog").showModal();

    }


    /* =================================================
       LEMBAR PESANAN (HP)
       ================================================= */

    function openOrderSheet(){
        $("#order").classList.add("open");
    }

    function closeOrderSheet(){
        $("#order").classList.remove("open");
    }


    /* =================================================
       EVENT
       ================================================= */

    function bind(){

        $("#productGrid").addEventListener("click", e => {

            const card = e.target.closest(".product");

            if(!card){
                return;
            }

            if(e.target.closest(".product-minus")){
                const line = cart.get(card.dataset.id);
                if(line){
                    setQty(line.key, line.qty - 1);
                }
                return;
            }

            onProductTap(card.dataset.id);

        });

        $("#categoryChips").addEventListener("click", e => {

            const chip = e.target.closest(".chip");

            if(chip){
                category = chip.dataset.category;
                query = "";
                $("#productSearch").value = "";
                renderCatalog();
            }

        });

        $("#productSearch").addEventListener("input", e => {
            query = e.target.value;
            renderCatalog();
        });

        $("#orderLines").addEventListener("click", e => {

            const step = e.target.closest("[data-step]");

            if(step){
                const line = cart.get(step.closest(".line").dataset.key);
                setQty(line.key, line.qty + Number(step.dataset.step));
            }

        });

        $("#orderLines").addEventListener("change", e => {

            if(e.target.matches(".stepper input")){
                setQty(e.target.closest(".line").dataset.key, parseInt(e.target.value, 10));
            }

        });

        $("#clearCart").addEventListener("click", async () => {

            if(cart.size === 0 || cartLocked()){
                return;
            }

            const ok = await App.confirmDialog({
                title: CONST_CONFIRM.kasir.clearCart.title,
                message: CONST_CONFIRM.kasir.clearCart.message + (openDraftInfo ? CONST_CONFIRM.kasir.clearCart.messageDraftKept(openDraftInfo.kode) : ""),
                confirmText: CONST_CONFIRM.kasir.clearCart.confirmText,
                danger: true
            });

            if(ok){
                cart.clear();
                cartChanged();
            }

        });

        $("#paymentToggle").addEventListener("click", e => {

            const btn = e.target.closest("[data-payment]");

            if(btn && !cartLocked()){
                payment = btn.dataset.payment;
                renderPayment();
                /* Tablet: keyboard layar akan menutupi tombol uang cepat, jadi tidak otomatis. */
                if(payment === "cash" && !isTouchDevice()){
                    $("#cashInput").focus();
                }
            }

        });

        /* Pilihan metode berbentuk dropdown (tablet): sama dengan menekan tombol metode. */
        $("#paymentSelect").addEventListener("change", e => {

            if(cartLocked()){
                e.target.value = payment;
                return;
            }

            payment = e.target.value;
            renderPayment();

        });

        $("#splitOpen").addEventListener("click", () => {
            if(!cartLocked()){
                setSplit(true);
            }
        });

        $("#splitCancel").addEventListener("click", () => {
            if(!cartLocked()){
                setSplit(false);
            }
        });

        [0, 1].forEach(i => {

            $("#splitMethod" + i).addEventListener("change", e => {
                if(cartLocked()){
                    e.target.value = splitPair[i];
                    return;
                }
                setSplitMethod(i, e.target.value);
            });

            $("#split" + i).addEventListener("input", e => {
                const n = parseNumber(e.target.value);
                e.target.value = n ? numberFmt.format(n) : "";
                splitAnchor = i;
                splitValue = n;
                renderPayment();
            });

        });

        $("#cashInput").addEventListener("input", e => {
            const n = parseNumber(e.target.value);
            e.target.value = n ? numberFmt.format(n) : "";
            renderPayment();
        });

        $("#cashInput").addEventListener("keydown", e => {
            if(e.key === "Enter"){
                e.preventDefault();
                pay();
            }
        });

        $("#quickCash").addEventListener("click", e => {

            const btn = e.target.closest("[data-amount]");

            if(btn){
                $("#cashInput").value = numberFmt.format(Number(btn.dataset.amount));
                renderPayment();
            }

        });

        $("#payButton").addEventListener("click", () => pay());
        $("#draftSave").addEventListener("click", saveDraft);
        $("#draftOpen").addEventListener("click", openDraftList);

        $("#draftList").addEventListener("click", e => {

            const row = e.target.closest(".draft-row");

            if(!row){
                return;
            }

            if(e.target.closest("[data-draft-open]")){
                openDraft(row.dataset.id);
            }else if(e.target.closest("[data-draft-delete]")){
                deleteDraft(row.dataset.id);
            }

        });
        $("#previewReceipt").addEventListener("click", previewReceipt);

        $("#utangForm").addEventListener("submit", submitUtang);

        /* Pelanggan lama dipilih dari saran: isi no. HP-nya otomatis kalau masih kosong. */
        $("#utangForm").pelanggan.addEventListener("change", e => {
            const known = knownDebtors.get(e.target.value.trim().toLowerCase());
            const phone = $("#utangForm").telepon;
            if(known?.telepon && !phone.value){
                phone.value = known.telepon;
            }
        });
        $("#skipPrint").addEventListener("click", skipPrint);
        $("#pendingStatus").addEventListener("click", syncPending);

        $("#cartBar").addEventListener("click", openOrderSheet);
        $("#closeOrder").addEventListener("click", closeOrderSheet);

        $("#variantRows").addEventListener("click", e => {

            const btn = e.target.closest("[data-vstep]");

            if(btn && !btn.disabled){
                stepVariant(btn.closest(".variant-row").dataset.vid, Number(btn.dataset.vstep));
            }

        });

        $("#variantDialog").addEventListener("close", () => { variantMenu = null; });

        /* Keterangan per varian: langsung disimpan ke baris pesanan varian itu. */
        $("#variantRows").addEventListener("input", e => {

            if(!e.target.matches(".variant-note") || !variantMenu){
                return;
            }

            const line = cart.get(`${variantMenu.id}:v:${e.target.closest(".variant-row").dataset.vid}`);

            if(line){
                line.keterangan = e.target.value.trim().slice(0, 80);
            }

        });

        $("#customForm").addEventListener("submit", submitCustomPrice);

        $("#customPrice").addEventListener("input", e => {
            const n = parseNumber(e.target.value);
            e.target.value = n ? numberFmt.format(n) : "";
        });

    }


    /* =================================================
       MULAI
       ================================================= */

    App.registerView("kasir", {});

    App.on("menus", renderCatalog);

    App.on("logout-request", async () => {

        /* Akun kasir & admin keluar lewat Tutup kasir (setoran.js). */
        if(App.session?.role !== "owner"){
            return;
        }

        if(pending.length > 0){

            const ok = await App.confirmDialog({
                title: CONST_CONFIRM.kasir.logoutPending.title,
                message: CONST_CONFIRM.kasir.logoutPending.message(pending.length),
                confirmText: CONST_CONFIRM.kasir.logoutPending.confirmText
            });

            if(!ok){
                return;
            }

        }

        App.logout();

    });

    App.on("ready", () => {

        bind();
        renderCatalog();
        cartChanged();
        syncPending();

        /* Draft bisa dibuat / dibayar di perangkat lain: jumlahnya diperbarui berkala. */
        loadDrafts();
        setInterval(loadDrafts, 60000);
        document.addEventListener("visibilitychange", () => {
            if(document.visibilityState === "visible"){
                loadDrafts();
            }
        });

    });

})();
