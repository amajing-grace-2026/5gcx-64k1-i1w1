// Semua angka tuning Ojek Hujan. Buka game dengan ?tune untuk menggeser nilainya langsung.
// Satuan jarak: piksel dunia (±4 px = 1 meter). Waktu: detik.
window.CONFIG = {
  // --- shift & hujan ---
  shiftDetik: 180,            // panjang satu shift [60, 600]
  tingkatHujanTiap: 45,       // detik per kenaikan tingkat hujan (0 gerimis .. 3 badai) [15, 120]
  gelapAwal: 0.12,            // kegelapan di awal shift [0, 0.6]
  gelapMaks: 0.8,             // kegelapan di akhir shift [0.3, 0.95]
  lampuJangkau: 260,          // radius terang di sekitar motor [120, 500]

  // --- motor ---
  motorGas: 430,              // percepatan saat gas (px/s^2) [150, 900]
  motorRem: 760,              // perlambatan saat rem [200, 1500]
  motorMaks: 330,             // kecepatan maksimum maju [150, 600]
  motorMundurMaks: 90,        // kecepatan maksimum mundur [30, 200]
  motorHambat: 0.7,           // hambatan saat tidak gas (makin besar makin cepat berhenti) [0.1, 3]
  motorBelok: 3.0,            // kecepatan belok (radian/detik) [1, 6]
  gripKering: 11,             // cengkeraman ban di jalan biasa (makin besar makin tidak ngepot) [2, 25]
  gripGenangan: 0.9,          // cengkeraman di genangan [0.1, 5]
  licinSetelahGenangan: 0.8,  // detik ban masih licin setelah keluar genangan [0, 2]
  gripTurunPerTingkat: 0.13,  // jalan biasa makin licin per tingkat hujan (pecahan) [0, 0.25]
  ngepotAmbang: 70,           // kecepatan samping yang dihitung "ngepot" [20, 200]

  // --- tabrakan & jatuh ---
  jatuhKecepatan: 175,        // benturan di atas kecepatan ini = jatuh [80, 400]
  jatuhDetik: 2,              // lama jatuh (tidak bisa jalan) [0.5, 5]
  kebalSetelahJatuh: 1.2,     // detik kebal setelah bangun [0, 3]
  pantulan: 0.35,             // sisa kecepatan saat memantul dari gedung [0, 0.9]

  // --- kota ---
  kotaPetak: 8,               // jumlah blok per sisi [4, 14]
  blokUkuran: 240,            // sisi blok gedung [120, 400]
  jalanLebar: 100,            // lebar jalan [60, 180]
  genanganAwal: 6,            // genangan saat gerimis [0, 30]
  genanganTambahPerTingkat: 8,// genangan baru tiap tingkat hujan naik [0, 30]
  genanganRadiusMin: 24,      // [10, 60]
  genanganRadiusMaks: 50,     // [20, 90]
  mobilAwal: 4,               // mobil lalu lintas di awal [0, 20]
  mobilTambahPerTingkat: 3,   // mobil baru tiap tingkat hujan naik [0, 10]
  mobilKecepatan: 115,        // [40, 300]

  // --- order ---
  jemputRadius: 46,           // jarak ke penanda agar penumpang naik/turun [20, 90]
  jemputKecepatanMaks: 135,   // harus pelan di bawah ini saat lewat penanda [50, 400]
  jarakOrderMin: 520,         // jarak minimum titik order berikutnya [200, 1500]
  tarifDasar: 8000,           // rupiah per antaran [1000, 30000]
  bonusCepatMaks: 8000,       // bonus bila langsung sampai [0, 30000]
  bonusHilangPerDetik: 280,   // bonus berkurang tiap detik di jalan [0, 2000]
  potongBonusJatuh: 0.5,      // pengali bonus setiap jatuh membawa penumpang [0, 1]

  // --- kamera ---
  zoomLebar: 500             // lebar dunia yang terlihat di sisi layar terpendek [350, 1200]
};
