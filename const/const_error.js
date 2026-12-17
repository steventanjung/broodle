/*
 * PESAN ERROR
 * -----------------------------------------------------
 * Semua pesan gagal / salah yang tampil ke pengguna:
 * error dari server (API) dan error di aplikasi kasir.
 * Dikelompokkan per modul. Pesan dengan isian (nama,
 * jumlah, dll.) berbentuk fungsi.
 *
 * Dipakai server (require) dan browser (global CONST_ERROR).
 * Ubah kalimatnya di sini saja; kodenya tidak perlu diubah.
 */

(function(messages){

    if(typeof module !== "undefined" && module.exports){
        module.exports = messages;
    }else{
        globalThis.CONST_ERROR = messages;
    }

})({

    /* ========== SERVER ========== */

    /* server.js: permintaan HTTP & akses */
    http: {
        bodyTooLarge: "Body terlalu besar",
        badRequest: "Permintaan tidak valid.",
        badUrl: "URL tidak valid.",
        notFound: "Not found",
        methodNotAllowed: "Method not allowed",
        sessionExpired: "Sesi habis. Masuk ulang.",
        forbidden: "Akses ditolak.",
        serverError: "Server error",
        tooManyAttempts: "Terlalu banyak percobaan. Coba lagi 10 menit.",
        sheetsFetchFailed: "Gagal mengambil data dari Google Sheets.",
        upstreamStatus: status => "HTTP " + status
    },

    /* auth.js + login */
    auth: {
        wrongLogin: "Username atau password salah.",
        usernameFormat: "Username 3-32 karakter, huruf/angka/titik/strip/underscore saja.",
        passwordTooShort: min => `Password minimal ${min} karakter.`,
        roleInvalid: roles => "Role harus salah satu: " + roles.join(", "),
        userNotFound: username => `Akun "${username}" tidak ditemukan.`,
        userExists: username => `Akun "${username}" sudah ada.`,
        lastOwner: "Tidak boleh menghapus owner terakhir.",
        deleteSelf: "Tidak bisa menghapus akun sendiri yang sedang login.",
        currentPasswordWrong: "Password saat ini salah.",
        samePassword: "Password baru harus berbeda dari yang lama."
    },

    /* menu.js + foto produk */
    menu: {
        productNotFound: "Produk tidak ditemukan.",
        imageNotJpeg: "Format harus JPEG.",
        imageInvalid: "Isi file bukan JPEG yang valid.",
        grabPriceNotInteger: label => `Harga Grab ${label} harus angka bulat.`,
        tooManyVariants: max => `Maksimal ${max} varian per produk.`,
        variantNameRequired: "Nama varian wajib diisi.",
        variantPriceInvalid: nama => `Harga varian "${nama}" harus angka bulat lebih dari 0.`,
        variantNameDuplicate: nama => `Nama varian "${nama}" dobel.`,
        productNameRequired: "Nama produk wajib diisi.",
        variantRequired: "Tambahkan minimal 1 varian, atau matikan varian.",
        priceInvalid: "Harga harus angka bulat 0 atau lebih.",
        priceRequired: "Isi harga, atau aktifkan harga custom atau varian.",
        categoryListInvalid: "Daftar kategori tidak valid.",
        categoryNotFound: from => `Kategori "${from}" tidak ditemukan. Muat ulang halaman.`,
        categoryNameEmpty: "Nama kategori tidak boleh kosong.",
        categoryInUse: (name, count) => `Kategori "${name}" masih dipakai ${count} produk. Pindahkan atau gabungkan dulu.`,
        categoryMinOne: "Minimal harus ada satu kategori.",
        orderListInvalid: "Daftar urutan tidak valid.",
        orderOutdated: "Ada produk yang sudah berubah. Muat ulang halaman."
    },

    /* debts.js: utang */
    debts: {
        fileUnreadable: detail => "debts.json tidak bisa dibaca: " + detail,
        transactionInvalid: "Transaksi tidak valid.",
        customerRequired: "Nama pelanggan wajib diisi untuk utang.",
        orderInvalid: "Isi pesanan tidak valid.",
        itemInvalid: "Item pesanan tidak valid.",
        totalZero: "Total utang harus lebih dari 0.",
        notFound: "Utang tidak ditemukan.",
        badRequest: "Permintaan tidak valid.",
        alreadyVoided: "Utang ini sudah dibatalkan.",
        alreadyPaid: "Utang ini sudah lunas.",
        amountInvalid: "Jumlah pembayaran harus angka lebih dari 0.",
        mustPayInFull: sisa => `Utang harus dibayar lunas sekaligus: Rp${sisa.toLocaleString("id-ID")}.`,
        methodInvalid: "Pilih metode pembayaran: Cash, QRIS, Transfer BCA, atau Debit.",
        reasonRequired: "Tulis alasan pembatalan.",
        cannotVoidPaid: "Utang yang sudah lunas tidak bisa dibatalkan."
    },

    /* sales.js: koreksi nota (Riwayat) */
    sales: {
        fileUnreadable: detail => "sales.json tidak bisa dibaca: " + detail,
        koreksiTooShort: min => `Password koreksi minimal ${min} karakter.`,
        koreksiTooLong: "Password koreksi terlalu panjang.",
        koreksiNotSet: "Password koreksi belum diatur. Minta owner mengaturnya di Pengaturan.",
        koreksiLocked: minutes => `Terlalu banyak salah password. Coba lagi ${minutes} menit lagi.`,
        koreksiWrong: "Password koreksi salah.",
        notFound: "Nota tidak ditemukan.",
        alreadyCancelled: "Nota ini sudah dibatalkan.",
        debtSale: "Nota utang diubah atau dibatalkan lewat tab Utang.",
        legacySale: "Nota lama ini tidak bisa dikoreksi dari aplikasi. Ubah langsung di Google Sheets.",
        cancelReasonRequired: "Isi alasan pembatalan.",
        notEditable: "Nota Grab atau bayar 2 metode tidak bisa diubah. Batalkan lalu catat ulang.",
        editReasonRequired: "Isi alasan perubahan.",
        itemsMismatch: "Data item tidak cocok dengan nota.",
        qtyInvalid: "Jumlah item tidak valid.",
        minOneItem: "Nota harus punya minimal satu item. Untuk menghapus semuanya, batalkan nota.",
        methodInvalid: "Metode pembayaran tidak valid.",
        totalTooLarge: "Total terlalu besar.",
        cashShort: "Uang diterima kurang dari total.",
        transactionInvalid: "Transaksi tidak valid."
    },

    /* shifts.js: setoran kasir */
    shifts: {
        fileUnreadable: detail => "shifts.json tidak bisa dibaca: " + detail,
        invalid: "Setoran tidak valid.",
        modalInvalid: "Uang modal tidak valid.",
        openedAtInvalid: "Waktu buka tidak valid.",
        totalsInvalid: "Total setoran tidak valid."
    },

    /* settings.js: pengaturan toko */
    settings: {
        unknownKey: key => `Pengaturan "${key}" tidak dikenal.`,
        outOfRange: (label, min, max) => `${label} harus angka ${min} sampai ${max}.`
    },

    /* backup.js: cadangan & pulihkan */
    backup: {
        notBackup: "File ini bukan cadangan Broodle.",
        tooLarge: "File cadangan terlalu besar.",
        newerVersion: "Cadangan ini dibuat versi aplikasi yang lebih baru. Perbarui aplikasi dulu.",
        corrupt: "Isi cadangan rusak.",
        noOwner: "Cadangan tidak berisi akun owner, tidak bisa dipulihkan.",
        photoCorrupt: "Foto di cadangan rusak."
    },

    /* drafts.js: draft pesanan */
    drafts: {
        fileUnreadable: detail => "drafts.json tidak bisa dibaca: " + detail,
        invalid: "Isi draft tidak valid.",
        tooMany: "Draft terlalu banyak. Hapus draft lama dulu.",
        gone: "Draft sudah dibayar atau dihapus di perangkat lain.",
        changedElsewhere: kode => `${kode} sudah diubah di perangkat lain. Buka lagi dari daftar Draft.`
    },


    /* ========== APLIKASI (BROWSER) ========== */

    /* app.js: koneksi ke server */
    app: {
        offline: "Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.",
        serverOutdated: "Fitur ini belum ada di server yang sedang berjalan. Restart server (npm start) atau deploy ulang, lalu coba lagi.",
        requestFailed: status => "Permintaan gagal (" + status + ")."
    },

    /* login.html */
    login: {
        failed: "Gagal masuk.",
        cannotReachServer: "Tidak bisa menghubungi server."
    },

    /* kasir.js: jualan & draft */
    kasir: {
        sessionExpiredQueued: count => `Sesi habis. ${count} transaksi tersimpan dan terkirim setelah login lagi.`,
        uploadFailed: status => "Upload ke Google Sheets gagal (" + status + ")",
        awaitingReprint: nota => `Nota ${nota} sudah tercatat. Cetak ulang atau lanjut tanpa nota dulu.`,
        menuLoadFailed: "Menu belum bisa dimuat. Periksa koneksi internet.",
        customPriceZero: "Isi harga lebih dari 0.",
        qtyMin: "Jumlah minimal 1.",
        splitOver: total => `Melebihi total ${total}`,
        noProduct: "Belum ada produk dipilih.",
        splitMismatch: "Jumlah kedua metode harus pas dengan total.",
        splitCashShort: "Uang tunai diterima kurang dari bagian Cash.",
        cashShort: "Uang diterima kurang dari total.",
        grabPriceMissing: "Harga Grab belum diisi untuk sebagian produk.",
        grabPriceMissingFor: names => `Harga Grab belum diisi untuk: <b>${names}</b>.`,
        drinkSlipNotPrinted: "Nota pelanggan sudah tercetak, slip minuman belum. ",
        customerRequired: "Isi nama pelanggan.",
        draftGone: message => message + " Tekan Simpan Draft lagi untuk menyimpan sebagai draft baru.",
        draftSaveOffline: "Draft belum tersimpan karena tidak ada internet. Sambungkan device ke internet, lalu tekan Simpan Draft lagi. Pesanan tetap ada di layar.",
        draftSaveFailed: message => "Draft belum tersimpan. " + message,
        draftMissingProducts: (kode, names) => `${kode}: ${names} sudah tidak ada di menu, harga lama dipakai. Hapus dari pesanan kalau tidak dijual lagi.`,
        draftDeleteOffline: "Draft belum terhapus karena tidak ada internet. Sambungkan device ke internet, lalu coba hapus lagi.",
        draftDeleteFailed: message => "Draft belum terhapus. " + message
    },

    /* printer.js: Cleanter / printer Bluetooth */
    printer: {
        cleanterStatus: status => "Cleanter error " + status,
        rejected: reason => "Printer menolak: " + reason + ".",
        unknownReason: "tidak diketahui",
        notConnected: "Printer tidak terhubung. Pastikan RPP02N sudah paired lewat Bluetooth, Cleanter berjalan, dan RPP02N dipilih di Cleanter."
    },

    /* admin.js: menu, kategori, pengaturan, cadangan, akun */
    admin: {
        priceRequired: "Isi harga produk, atau aktifkan varian / harga custom.",
        variantServerOutdated: "Varian tidak tersimpan: server masih versi lama. Hentikan server (Ctrl+C) lalu jalankan npm start lagi.",
        photoUploadFailed: message => "Produk tersimpan, tapi foto gagal diupload: " + message,
        imageCompressFailed: "Gagal mengompres gambar.",
        imageInvalid: "File bukan gambar yang valid.",
        categoryNameEmpty: "Nama kategori tidak boleh kosong.",
        nothingToSort: "Belum ada produk untuk diurutkan.",
        settingRange: "Isi angka 0 sampai 99.",
        settingRangeFor: label => `${label}: isi angka 0 sampai 99.`,
        koreksiTooShort: "Password koreksi minimal 6 karakter.",
        backupFailed: "Cadangan gagal dibuat.",
        uploadDisconnected: "Koneksi ke server terputus saat mengunggah. Periksa internet lalu coba lagi.",
        restoreTooLargeForServer: size => `File cadangan ini ${size}, lebih besar dari batas unggah di server. ` +
            `Jika server memakai Nginx, naikkan client_max_body_size untuk /api/backup/restore (lihat README, bagian Nginx), lalu coba lagi.`,
        restoreSessionExpired: "Sesi sudah berakhir. Masuk lagi sebagai owner, lalu coba lagi.",
        restoreNoResponse: "Server tidak menjawab. Muat ulang halaman untuk melihat apakah data sudah terpulihkan; jika belum, coba lagi.",
        restoreFailed: status => `Pulihkan gagal (${status}).`,
        backupFileTooLarge: (size, maxMb) => `File cadangan ini ${size}, lebih dari batas ${maxMb} MB.`,
        passwordMismatch: "Konfirmasi password tidak sama.",
        newPasswordMismatch: "Konfirmasi password baru tidak sama."
    },

    /* utang.js */
    utang: {
        receiptNotPrinted: message => "Pembayaran tersimpan, bukti belum tercetak. Cetak dari riwayat pembayaran. " + message,
        reasonRequired: "Tulis alasan pembatalan."
    },

    /* riwayat.js */
    riwayat: {
        sheetsUnavailable: "Google Sheets tidak bisa diambil. Nota lama mungkin belum tampil.",
        cashShort: "Uang diterima kurang dari total.",
        reasonRequired: "Isi alasannya.",
        minOneItem: "Nota harus punya minimal satu item. Untuk menghapus semuanya, batalkan nota.",
        koreksiRequired: "Isi password koreksi."
    },

    /* report.js: laporan */
    report: {
        fetchFailed: "Gagal mengambil data.",
        badFormat: "Format data dari Google Sheets tidak valid."
    }

});
