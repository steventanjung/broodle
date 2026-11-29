/*
 * PESAN BERHASIL
 * -----------------------------------------------------
 * Pesan singkat (toast) setelah sesuatu berhasil:
 * tersimpan, dicetak, dihapus, dll. Dikelompokkan per
 * modul. Pesan dengan isian berbentuk fungsi.
 *
 * Dipakai browser (global CONST_SUCCESS); juga bisa di-require server.
 */

(function(messages){

    if(typeof module !== "undefined" && module.exports){
        module.exports = messages;
    }else{
        globalThis.CONST_SUCCESS = messages;
    }

})({

    /* kasir.js: jualan & draft */
    kasir: {
        debtRecorded: (nota, pelanggan) => `Utang nota ${nota} atas nama ${pelanggan} dicatat`,
        saleDoneWithChange: (nota, change) => `Nota ${nota} selesai. Kembalian ${change}`,
        saleDone: nota => `Nota ${nota} selesai`,
        draftSaved: (kode, count) => `${kode} disimpan (${count} item)`,
        draftRepriced: (kode, changes) => `${kode}: harga mengikuti menu sekarang. ${changes}`,
        draftOpened: kode => `${kode} dibuka`,
        draftDeleted: kode => `${kode} dihapus`
    },

    /* setoran.js: buka / tutup kasir */
    setoran: {
        opened: modal => `Setoran dimulai dengan modal ${modal}`,
        previousClosed: "Setoran sebelumnya ditutup"
    },

    /* admin.js: menu, kategori, pengaturan, cadangan, akun */
    admin: {
        featuredOn: nama => `${nama} jadi Best Seller`,
        featuredOff: nama => `${nama} bukan Best Seller lagi`,
        hidden: nama => `${nama} disembunyikan dari kasir`,
        shown: nama => `${nama} tampil lagi di kasir`,
        productUpdated: "Perubahan disimpan",
        productAdded: nama => `${nama} ditambahkan`,
        productDeleted: nama => `${nama} dihapus`,
        categoriesSaved: "Kategori disimpan",
        settingsSaved: "Pengaturan disimpan",
        koreksiSaved: "Password koreksi disimpan",
        koreksiDisabled: "Password koreksi dinonaktifkan",
        backupDownloaded: "Cadangan diunduh",
        accountCreated: (role, username) => `Akun ${role} ${username} dibuat`,
        passwordReset: username => `Password ${username} diganti`,
        accountDeleted: username => `Akun ${username} dihapus`,
        ownPasswordChanged: "Password berhasil diganti"
    },

    /* utang.js */
    utang: {
        paid: (pelanggan, jumlah, metode) => `${pelanggan} lunas. Pembayaran ${jumlah} (${metode}) dicatat`,
        printed: label => label + " dicetak",
        voided: (pelanggan, nota) => `Utang ${pelanggan} (nota ${nota}) dibatalkan`
    },

    /* riwayat.js */
    riwayat: {
        cancelled: nota => `Nota ${nota} dibatalkan`,
        edited: nota => `Nota ${nota} diubah`,
        printed: "Nota dicetak"
    }

});
