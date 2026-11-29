/*
 * PESAN KONFIRMASI
 * -----------------------------------------------------
 * Judul, isi, dan tombol dialog "Yakin?" sebelum tindakan
 * penting (hapus, ganti, keluar, pulihkan, dll.).
 * Tiap dialog: { title, message, confirmText }. Bagian
 * dengan isian berbentuk fungsi.
 *
 * Dipakai browser (global CONST_CONFIRM); juga bisa di-require server.
 */

(function(messages){

    if(typeof module !== "undefined" && module.exports){
        module.exports = messages;
    }else{
        globalThis.CONST_CONFIRM = messages;
    }

})({

    /* app.js: keluar otomatis owner */
    app: {
        idle: {
            title: "Masih di sini?",
            message: minutes => `Demi keamanan, akun owner keluar otomatis setelah ${minutes} menit tidak aktif.`,
            confirmText: "Tetap masuk"
        }
    },

    /* kasir.js */
    kasir: {
        skipPrint: {
            title: "Lanjut tanpa nota?",
            message: nota => `Transaksi nota ${nota} sudah tercatat. Pesanan akan ditutup tanpa mencetak nota.`,
            confirmText: "Lanjut tanpa nota"
        },
        replaceOrder: {
            title: "Ganti pesanan sekarang?",
            messageDraft: kode => `Perubahan pada ${kode} belum disimpan dan akan hilang.`,
            messageNew: "Pesanan yang sedang diisi akan dihapus. Simpan dulu sebagai draft kalau masih dipakai.",
            confirmText: "Ganti"
        },
        deleteDraft: {
            title: kode => `Hapus ${kode}?`,
            message: (count, total) => `Draft ${count} item (${total}) akan dihapus dari semua perangkat.`,
            messageOpen: " Pesanan yang sedang terbuka tetap ada, tapi tidak lagi tersimpan sebagai draft.",
            confirmText: "Hapus"
        },
        clearCart: {
            title: "Kosongkan pesanan?",
            message: "Semua produk di pesanan ini akan dihapus.",
            messageDraftKept: kode => ` ${kode} tetap tersimpan.`,
            confirmText: "Kosongkan"
        },
        logoutPending: {
            title: "Masih ada transaksi tertunda",
            message: count => `${count} transaksi belum terkirim. Data tetap tersimpan di perangkat ini dan terkirim otomatis setelah login lagi.`,
            confirmText: "Tetap keluar"
        }
    },

    /* setoran.js: dialog tutup kasir */
    setoran: {
        close: {
            title: "Tutup kasir",
            message: "Cocokkan dengan uang di laci, mutasi QRIS / BCA, dan struk EDC sebelum keluar.",
            confirmText: "Tutup kasir & keluar"
        },
        leftover: {
            title: "Setoran sebelumnya belum ditutup",
            message: (who, since) => `Setoran ${who} sejak ${since} belum ditutup. Cocokkan totalnya, lalu tutup sebelum mulai setoran baru.`,
            whoSelf: "Anda",
            confirmText: "Tutup setoran ini"
        }
    },

    /* admin.js */
    admin: {
        deleteProduct: {
            title: nama => `Hapus ${nama}?`,
            message: "Produk hilang dari semua perangkat kasir. Riwayat penjualan di laporan tidak terpengaruh.",
            confirmText: "Hapus produk"
        },
        restore: {
            title: "Pulihkan cadangan?",
            message: (date, size, contents) => `Cadangan ${date} (${size}): ${contents}. ` +
                `Semua data sekarang akan diganti isi cadangan ini.`,
            confirmText: "Pulihkan"
        },
        deleteAccount: {
            title: username => `Hapus akun ${username}?`,
            message: "Akun ini tidak bisa login lagi. Tindakan ini tidak bisa dibatalkan.",
            confirmText: "Hapus akun"
        }
    },

    /* utang.js */
    utang: {
        void: {
            title: pelanggan => `Batalkan utang ${pelanggan}?`
        }
    },

    /* riwayat.js */
    riwayat: {
        printEdited: {
            title: "Cetak nota yang sudah diubah?",
            message: (nota, total) => `Nota ${nota} sekarang ${total}. Cetak ulang supaya nota pelanggan sama dengan catatan.`,
            confirmText: "Cetak"
        }
    }

});
