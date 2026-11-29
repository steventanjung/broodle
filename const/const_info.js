/*
 * PESAN INFO
 * -----------------------------------------------------
 * Pesan keterangan yang bukan error / berhasil / konfirmasi:
 * status memuat, daftar kosong, pemberitahuan, petunjuk.
 * Dikelompokkan per modul. Pesan dengan isian berbentuk
 * fungsi. Beberapa pesan berisi HTML kecil (<b>), sudah
 * aman karena isiannya di-escape oleh pemanggil.
 *
 * Dipakai browser (global CONST_INFO); juga bisa di-require server.
 */

(function(messages){

    if(typeof module !== "undefined" && module.exports){
        module.exports = messages;
    }else{
        globalThis.CONST_INFO = messages;
    }

})({

    /* login.html */
    login: {
        sessionIdleExpired: "Sesi berakhir karena tidak aktif. Silakan masuk lagi."
    },

    /* kasir.js */
    kasir: {
        menuLoading: "Memuat menu…",
        noProductSearch: query => `Tidak ada produk "${query}"`,
        noProductCategory: "Belum ada produk di kategori ini",
        noGrabPrice: "Belum ada harga Grab",
        grabNotice: (amount, percent) => `Nota memakai harga Grab. Tercatat sebagai penjualan <b class="num">${amount}</b> (harga Grab − ${percent}%).`,
        previewGrabMissing: names => `Harga Grab belum diisi untuk: ${names}. Nota belum bisa dicetak.`,
        previewSplitMismatch: "Jumlah kedua metode belum pas dengan total.",
        previewCashEmpty: "Uang diterima belum diisi. Nomor nota dan jam mengikuti saat Bayar.",
        previewNote: "Nomor nota dan jam mengikuti saat Bayar ditekan.",
        noDrafts: "Belum ada draft.",
        draftsLoading: "Memuat…",
        draftsOffline: "Offline: daftar mungkin belum terbaru.",
        draftUnpaid: "belum dibayar"
    },

    /* setoran.js: tab Totalan */
    setoran: {
        noShift: "Belum ada setoran yang dibuka.",
        meta: (time, count) => `Dibuka ${time} · ${count} transaksi`,
        metaDebt: amount => ` · utang diberikan ${amount}`,
        unsentWarning: count => `${count} penjualan belum terkirim. Pastikan internet tersambung sebelum keluar.`
    },

    /* admin.js */
    admin: {
        menuLoadError: "Menu belum bisa dimuat",
        menuLoading: "Memuat menu…",
        menuSummary: (products, categories) => `Total terdapat ${products} produk & ${categories} kategori`,
        menuSummaryHidden: count => ` · ${count} disembunyikan dari kasir`,
        noMatch: "Tidak ada produk yang cocok.",
        noProducts: "Belum ada produk. Tambah produk pertama.",
        grabMissingVariants: count => `Harga Grab belum diisi untuk ${count} varian`,
        noGrabPrice: "Belum ada harga Grab",
        noCategory: `Belum ada kategori, buat dulu lewat "Atur kategori"`,
        grabSuggestion: price => `Saran +25%: Rp${price}.`,
        grabHint: "Harga yang tampil di aplikasi Grab. Kosongkan kalau tidak dijual di Grab.",
        grabCommissionHelp: example => `Penjualan Grab tercatat sebesar harga Grab dikurangi potongan ini. Contoh: harga Grab Rp50.000 → tercatat ${example}.`,
        koreksiSet: "Sudah diatur. Kasir bisa mengoreksi nota dengan password ini.",
        koreksiUnset: "Belum diatur. Selama kosong, kasir tidak bisa mengubah atau membatalkan nota.",
        backupLast: date => `Terakhir diunduh di perangkat ini: ${date}`,
        restoreUploadStart: "Mengunggah file…",
        restoreUploading: percent => `Mengunggah… ${percent}%`,
        restoreUploadDetail: (sent, total) => `${sent} dari ${total}`,
        restoreWorking: "Memulihkan data di server…",
        restoreDontClose: "Jangan tutup halaman ini.",
        restoreDone: "Data dipulihkan. Memuat ulang…"
    },

    /* utang.js */
    utang: {
        updated: time => "Diperbarui " + time,
        noMatch: query => `Tidak ada utang yang cocok dengan "${query}".`,
        noUnpaid: "Tidak ada utang yang belum lunas.",
        noPaid: "Belum ada utang yang lunas.",
        noVoided: "Tidak ada utang yang dibatalkan.",
        none: "Belum ada utang.",
        meta: (nota, tanggal, jam, by) => `Nota ${nota} · ${tanggal} ${jam} · oleh ${by}`,
        overdue: "Lewat jatuh tempo",
        due: "Jatuh tempo"
    },

    /* riwayat.js */
    riwayat: {
        noMatch: query => `Tidak ada nota yang cocok dengan "${query}".`,
        noStatus: "Tidak ada nota dengan status ini.",
        noneInShift: "Belum ada nota di setoran ini.",
        noneOnDate: "Tidak ada nota pada tanggal ini.",
        debtSaleNote: "Nota utang: lunasi atau batalkan lewat tab Utang.",
        legacySaleNote: "Nota lama: ubah langsung di Google Sheets."
    },

    /* report.js: laporan */
    report: {
        updated: time => "Diperbarui " + time,
        noData: "Tidak ada data.",
        noShifts: "Tidak ada setoran pada rentang ini."
    }

});
