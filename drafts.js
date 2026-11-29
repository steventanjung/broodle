/*
 * Draft pesanan (data/drafts.json).
 *
 * Pesanan yang belum dibayar disimpan di server, supaya tidak
 * hilang kalau tablet rusak dan bisa dibuka dari perangkat lain.
 * Draft belum punya nomor nota; kodenya DRAFT-DDMMYYYY-NNN
 * (urutan per hari toko / WITA, tidak dipakai ulang walau draft
 * dihapus). Draft dihapus saat dibayar (penjualan membawa draftId)
 * atau dihapus kasir.
 */

const fs     = require("node:fs");
const path   = require("node:path");
const crypto = require("node:crypto");

const auth = require("./auth.js");
const CONST_ERROR = require("./const/const_error.js");


const DRAFT_FILE = path.join(auth.DATA_DIR, "drafts.json");

const ID_PATTERN = /^d[\w-]{6,80}$/;
const MAX_DRAFTS = 500;
const MAX_LINES = 200;
const MAX_PRICE = 1_000_000_000;
const MAX_QTY = 9999;


let cache = null;
let cacheMtime = 0;

const fileMtime = () => {
    try{ return fs.statSync(DRAFT_FILE).mtimeMs; }catch(e){ return 0; }
};


function load(){

    if(cache && fileMtime() === cacheMtime){
        return cache;
    }

    try{

        const parsed = JSON.parse(fs.readFileSync(DRAFT_FILE, "utf8"));

        cache = {
            drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
            seq: parsed.seq && typeof parsed.seq === "object" ? parsed.seq : {}
        };

    }catch(error){

        if(error.code !== "ENOENT"){
            throw new Error(CONST_ERROR.drafts.fileUnreadable(error.message));
        }

        cache = { drafts: [], seq: {} };

    }

    cacheMtime = fileMtime();

    return cache;

}


function persist(){

    const tmp = DRAFT_FILE + ".tmp";

    fs.writeFileSync(tmp, JSON.stringify(cache, null, 2) + "\n", { mode: 0o600 });
    fs.renameSync(tmp, DRAFT_FILE);

    cacheMtime = fileMtime();

}


/* Tanggal toko (WITA) sebagai DDMMYYYY. */
function shopDay(date = new Date()){

    const [y, m, d] = date.toLocaleDateString("sv-SE", { timeZone: "Asia/Makassar" }).split("-");

    return d + m + y;

}


const text = (value, max) => String(value ?? "").trim().slice(0, max);

const isPrice = n => Number.isInteger(n) && n >= 0 && n <= MAX_PRICE;


/* Baris pesanan dari tablet: hanya field yang dipakai kasir, dengan batas. */
function cleanLines(input){

    if(!Array.isArray(input) || input.length === 0 || input.length > MAX_LINES){
        return { error: CONST_ERROR.drafts.invalid };
    }

    const lines = [];

    for(const l of input){

        const harga = Number(l?.harga);
        const qty = Number(l?.qty);
        const hargaGrab = l?.hargaGrab == null ? null : Number(l.hargaGrab);
        const key = text(l?.key, 200);
        const nama = text(l?.nama, 120);

        if(!key || !nama || !isPrice(harga) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY
            || (hargaGrab !== null && !isPrice(hargaGrab))){
            return { error: CONST_ERROR.drafts.invalid };
        }

        lines.push({
            key,
            menuId: text(l.menuId, 80),
            nama,
            harga,
            qty,
            custom: Boolean(l.custom),
            minuman: Boolean(l.minuman),
            keterangan: text(l.keterangan, 80),
            varian: l.varian ? text(l.varian, 120) : null,
            hargaGrab
        });

    }

    return { lines };

}


/* Terbaru diubah di atas. */
function list(){

    return [...load().drafts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

}


function create(input, username){

    const clean = cleanLines(input?.lines);

    if(clean.error){
        return { ok: false, status: 400, error: clean.error };
    }

    const data = load();

    if(data.drafts.length >= MAX_DRAFTS){
        return { ok: false, status: 400, error: CONST_ERROR.drafts.tooMany };
    }

    const day = shopDay();
    const seq = (Number(data.seq[day]) || 0) + 1;

    /* Hanya urutan hari ini yang perlu diingat. */
    data.seq = { [day]: seq };

    const now = new Date().toISOString();

    const draft = {
        id: "d" + crypto.randomUUID(),
        kode: `DRAFT-${day}-${String(seq).padStart(3, "0")}`,
        kasir: username,
        createdAt: now,
        updatedAt: now,
        updatedBy: username,
        lines: clean.lines
    };

    data.drafts.push(draft);
    persist();

    return { ok: true, draft };

}


/*
 * Perbarui isi draft. updatedAt dari tablet harus sama dengan yang
 * tersimpan: kalau draft sudah diubah di perangkat lain, ditolak
 * supaya perubahan orang lain tidak tertimpa diam-diam.
 */
function update(id, input, username){

    const clean = cleanLines(input?.lines);

    if(clean.error){
        return { ok: false, status: 400, error: clean.error };
    }

    const data = load();
    const draft = ID_PATTERN.test(id) && data.drafts.find(d => d.id === id);

    if(!draft){
        return { ok: false, status: 404, error: CONST_ERROR.drafts.gone };
    }

    if(input.updatedAt && input.updatedAt !== draft.updatedAt){
        return { ok: false, status: 409, error: CONST_ERROR.drafts.changedElsewhere(draft.kode) };
    }

    draft.lines = clean.lines;
    draft.updatedAt = new Date().toISOString();
    draft.updatedBy = username;

    persist();

    return { ok: true, draft };

}


/* Hapus draft. Sudah tidak ada = dianggap berhasil (kiriman ulang aman). */
function remove(id){

    const data = load();
    const index = ID_PATTERN.test(String(id)) ? data.drafts.findIndex(d => d.id === id) : -1;

    if(index === -1){
        return { ok: true, removed: null };
    }

    const [removed] = data.drafts.splice(index, 1);
    persist();

    return { ok: true, removed };

}


module.exports = { list, create, update, remove };
