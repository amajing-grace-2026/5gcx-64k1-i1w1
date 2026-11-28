// Ojek Hujan — Amajing Labs. Kerangka Amajing Game Studio:
// loop dt, layar, input, simpan, suara prosedural, dan window.STUDIO (test hook, JANGAN dihapus).
(function () {
  'use strict';
  var C = window.CONFIG;
  var cv = document.getElementById('layar');
  var ctx = cv.getContext('2d');
  var $ = function (id) { return document.getElementById(id); };
  var KUNCI_SIMPAN = 'amj-ojek-hujan-v1';
  var NAMA_HUJAN = ['Gerimis', 'Hujan', 'Deras', 'Badai'];

  function rupiah(n) { return 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function jarak(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function batas(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- ukuran layar ----------
  var W = 0, H = 0, DPR = 1, ZOOM = 1;
  function ukur() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ZOOM = batas(Math.min(W, H) / C.zoomLebar, 0.5, 1.4);
  }

  // ---------- simpan ----------
  function muat() {
    try { return JSON.parse(localStorage.getItem(KUNCI_SIMPAN)) || {}; } catch (e) { return {}; }
  }
  function simpan(d) { try { localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(d)); } catch (e) { /* incognito/penuh */ } }
  var data = muat();
  data.skorTinggi = +data.skorTinggi || 0;
  data.mute = !!data.mute;

  // ---------- suara prosedural (WebAudio, tanpa file) ----------
  var S = { ok: false };
  function suaraInit() {
    if (S.ok || S.gagal) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      var a = new AC();
      var master = a.createGain(); master.connect(a.destination);
      // derau putih dari LCG lokal (bukan RNG game, supaya run tetap deterministik)
      var buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0), s = 12345;
      for (var i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
      var hujan = a.createBufferSource(); hujan.buffer = buf; hujan.loop = true;
      var fh = a.createBiquadFilter(); fh.type = 'bandpass'; fh.frequency.value = 2600; fh.Q.value = 0.5;
      var gh = a.createGain(); gh.gain.value = 0;
      hujan.connect(fh); fh.connect(gh); gh.connect(master); hujan.start();
      var mesin = a.createOscillator(); mesin.type = 'sawtooth'; mesin.frequency.value = 40;
      var fm = a.createBiquadFilter(); fm.type = 'lowpass'; fm.frequency.value = 500;
      var gm = a.createGain(); gm.gain.value = 0;
      mesin.connect(fm); fm.connect(gm); gm.connect(master); mesin.start();
      S = { ok: true, a: a, master: master, buf: buf, gh: gh, mesin: mesin, gm: gm };
      suaraMute(data.mute);
    } catch (e) { S = { ok: false, gagal: true }; }
  }
  function suaraMute(m) {
    data.mute = m; simpan(data);
    $('btn-suara').classList.toggle('mati', m);
    if (S.ok) S.master.gain.value = m ? 0 : 0.6;
  }
  function suaraLedak(dur, frek, vol, tipe) { // cipratan / benturan
    if (!S.ok || data.mute) return;
    var a = S.a, t = a.currentTime;
    var src = a.createBufferSource(); src.buffer = S.buf;
    var f = a.createBiquadFilter(); f.type = tipe; f.frequency.value = frek;
    var g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(S.master); src.start(t, (t * 7.3) % 1.5); src.stop(t + dur);
  }
  function suaraNada(f1, f2, dur) { // bunyi order
    if (!S.ok || data.mute) return;
    var a = S.a, t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f1, t); o.frequency.linearRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(S.master); o.start(t); o.stop(t + dur);
  }
  function suaraUpdate() {
    if (!S.ok) return;
    var main = g.layar === 'main', m = g.motor;
    S.gh.gain.value = main ? 0.08 + g.tingkat * 0.07 : 0.03;
    var v = main && m ? Math.hypot(m.vx, m.vy) : 0;
    S.mesin.frequency.value = 38 + v * 0.32;
    S.gm.gain.value = main && m && !m.jatuh ? 0.05 + v / C.motorMaks * 0.07 : 0;
  }

  // ---------- kota ----------
  var K = {}; // ukuran kota, dihitung saat mulai
  function diJalan(x, y) {
    if (x < 0 || y < 0 || x > K.L || y > K.L) return false;
    return (x % K.S) < K.J || (y % K.S) < K.J;
  }
  function titikJalan() { // titik acak di tengah salah satu jalur jalan
    var i = RNG.int(0, C.kotaPetak), t = RNG.range(K.J, K.L - K.J), geser = RNG.range(-0.25, 0.25) * K.J;
    var x = i * K.S + K.J / 2 + geser;
    return RNG.next() < 0.5 ? { x: x, y: t } : { x: t, y: x };
  }
  function titikJauh(min, maks) { // titik jalan dengan jarak antara min dan maks dari motor
    maks = maks || Infinity;
    var p, d, coba = 0;
    do { p = titikJalan(); d = jarak(p.x, p.y, g.motor.x, g.motor.y); coba++; } while (coba < 60 && (d < min || d > maks));
    return p;
  }
  function tambahGenangan(n) {
    for (var i = 0; i < n; i++) {
      var p = titikJalan();
      g.genangan.push({ x: p.x, y: p.y, rx: RNG.range(C.genanganRadiusMin, C.genanganRadiusMaks), ry: RNG.range(C.genanganRadiusMin, C.genanganRadiusMaks) * 0.7, fase: RNG.range(0, 6.28) });
    }
  }
  function tambahMobil(n) {
    for (var i = 0; i < n; i++) {
      var jalur = RNG.int(0, C.kotaPetak), arah = RNG.next() < 0.5 ? 1 : -1, tegak = RNG.next() < 0.5;
      var lane = jalur * K.S + K.J * (arah > 0 ? 0.72 : 0.28), pos = RNG.range(0, K.L);
      var v = C.mobilKecepatan * RNG.range(0.8, 1.25);
      g.mobil.push(tegak
        ? { x: lane, y: pos, vx: 0, vy: v * arah, w: 26, h: 46, warna: RNG.int(0, 4) }
        : { x: pos, y: lane, vx: v * arah, vy: 0, w: 46, h: 26, warna: RNG.int(0, 4) });
    }
  }

  // ---------- state ----------
  var g = { layar: 'judul', waktu: 0, frame: 0 };
  function mulai() {
    suaraInit();
    if (S.ok && S.a.state === 'suspended') S.a.resume();
    K.J = C.jalanLebar; K.S = C.blokUkuran + C.jalanLebar; K.L = C.kotaPetak * K.S + K.J;
    var tengah = Math.floor(C.kotaPetak / 2) * K.S + K.J / 2;
    g.layar = 'main'; g.waktu = 0; g.uang = 0; g.antar = 0; g.jatuhKali = 0; g.tingkat = 0;
    g.motor = { x: tengah, y: tengah, vx: 0, vy: 0, a: -Math.PI / 2, jatuh: 0, kebal: 0, ngepot: false, diGenangan: false };
    g.genangan = []; g.mobil = []; g.cipratan = [];
    g.blok = [];
    for (var i = 0; i < C.kotaPetak * C.kotaPetak; i++) g.blok.push({ warna: RNG.int(0, 3), atap: RNG.range(0.55, 0.8), ac: RNG.int(1, 4) });
    tambahGenangan(C.genanganAwal); tambahMobil(C.mobilAwal);
    g.order = { status: 'jemput', t: titikJauh(C.jarakOrderMin * 0.4, C.jarakOrderMin), mulai: 0, faktor: 1 };
    g.rekorBaru = false; toast('Shift dimulai. Jemput penumpang!');
    tampil();
  }

  // ---------- input ----------
  var tombol = {};
  addEventListener('keydown', function (e) {
    tombol[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true;
    if (e.key.indexOf('Arrow') === 0 || e.key === ' ') e.preventDefault();
    if ((e.key === 'Enter' || e.key === ' ') && g.layar !== 'main') aksiUtama();
    if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && (g.layar === 'main' || g.layar === 'jeda')) jedaToggle();
  });
  addEventListener('keyup', function (e) { tombol[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
  addEventListener('blur', function () { tombol = {}; });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && g.layar === 'main') jedaToggle();
    if (S.ok) { if (document.hidden) S.a.suspend(); else S.a.resume(); }
  });
  // tombol sentuh
  Array.prototype.forEach.call(document.querySelectorAll('#sentuh button'), function (b) {
    var k = b.dataset.k;
    function on(e) { e.preventDefault(); tombol[k] = true; b.classList.add('aktif'); }
    function off() { tombol[k] = false; b.classList.remove('aktif'); }
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  var pakaiSentuh = /[?&]sentuh\b/.test(location.search) || (window.matchMedia && matchMedia('(pointer: coarse)').matches);

  function aksiUtama() { if (g.layar === 'judul' || g.layar === 'kalah') mulai(); else if (g.layar === 'jeda') jedaToggle(); }
  function jedaToggle() { g.layar = g.layar === 'jeda' ? 'main' : 'jeda'; tampil(); }
  $('btn-main').onclick = mulai; $('btn-lagi').onclick = mulai;
  $('btn-lanjut').onclick = jedaToggle; $('btn-jeda').onclick = jedaToggle;
  $('btn-suara').onclick = function () { suaraInit(); suaraMute(!data.mute); };

  function input() {
    return {
      gas: !!(tombol.ArrowUp || tombol.w),
      rem: !!(tombol.ArrowDown || tombol.s),
      belok: (tombol.ArrowRight || tombol.d ? 1 : 0) - (tombol.ArrowLeft || tombol.a ? 1 : 0)
    };
  }

  // ---------- toast ----------
  var toastSisa = 0;
  function toast(t) { $('toast').textContent = t; $('toast').hidden = false; toastSisa = 2.2; }

  // ---------- update (dt dalam detik) ----------
  function update(dt) {
    g.frame++;
    if (toastSisa > 0) { toastSisa -= dt; if (toastSisa <= 0) $('toast').hidden = true; }
    if (g.layar !== 'main') return;
    g.waktu += dt;
    if (g.waktu >= C.shiftDetik) { selesai(); return; }

    // tingkat hujan
    var t = Math.min(3, Math.floor(g.waktu / C.tingkatHujanTiap));
    if (t > g.tingkat) {
      g.tingkat = t; tambahGenangan(C.genanganTambahPerTingkat); tambahMobil(C.mobilTambahPerTingkat);
      toast(NAMA_HUJAN[t] + '! Jalan makin licin');
    }

    gerakMotor(dt);
    gerakMobil(dt);
    cekOrder();
    for (var i = g.cipratan.length - 1; i >= 0; i--) { var c = g.cipratan[i]; c.umur -= dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.umur <= 0) g.cipratan.splice(i, 1); }
  }

  function gerakMotor(dt) {
    var m = g.motor, inp = input();
    m.kebal = Math.max(0, m.kebal - dt);
    if (m.jatuh > 0) {
      m.jatuh -= dt; m.vx *= Math.exp(-6 * dt); m.vy *= Math.exp(-6 * dt);
      if (m.jatuh <= 0) { m.jatuh = 0; m.kebal = C.kebalSetelahJatuh; }
      inp = { gas: false, rem: false, belok: 0 };
    }
    // belok dulu: makin pelan makin sulit belok, mundur = setir terbalik.
    // Kecepatan lalu diurai terhadap arah BARU, jadi sisa kecepatan lama jadi "samping" (ngepot) yang diredam grip.
    var maju0 = m.vx * Math.cos(m.a) + m.vy * Math.sin(m.a);
    m.a += inp.belok * C.motorBelok * dt * batas(Math.abs(maju0) / 110, 0, 1) * (maju0 < 0 ? -1 : 1);
    var ca = Math.cos(m.a), sa = Math.sin(m.a);
    var maju = m.vx * ca + m.vy * sa, samping = -m.vx * sa + m.vy * ca;

    if (inp.gas) maju += C.motorGas * dt;
    else if (inp.rem) maju -= (maju > 0 ? C.motorRem : C.motorGas * 0.6) * dt;
    else maju *= Math.exp(-C.motorHambat * dt);
    maju = batas(maju, -C.motorMundurMaks, C.motorMaks);

    // genangan & grip
    var di = null;
    for (var i = 0; i < g.genangan.length; i++) {
      var q = g.genangan[i], dx = (m.x - q.x) / q.rx, dy = (m.y - q.y) / q.ry;
      if (dx * dx + dy * dy < 1) { di = q; break; }
    }
    if (di && !m.diGenangan && Math.abs(maju) > 120) { suaraLedak(0.35, 1800, 0.5, 'highpass'); semprot(m, 10); }
    m.diGenangan = !!di;
    // ban tetap basah sebentar setelah keluar genangan: grip pulih perlahan
    if (di) m.licin = C.licinSetelahGenangan; else m.licin = Math.max(0, (m.licin || 0) - dt);
    var gripKering = C.gripKering * (1 - C.gripTurunPerTingkat * g.tingkat);
    var basah = C.licinSetelahGenangan > 0 ? m.licin / C.licinSetelahGenangan : 0;
    var grip = di ? C.gripGenangan : gripKering + (C.gripGenangan - gripKering) * basah;
    samping *= Math.exp(-grip * dt);
    m.ngepot = Math.abs(samping) > C.ngepotAmbang;
    if (m.ngepot && g.frame % 3 === 0) semprot(m, 1);

    ca = Math.cos(m.a); sa = Math.sin(m.a);
    m.vx = maju * ca - samping * sa; m.vy = maju * sa + samping * ca;

    // gerak per sumbu + tabrakan gedung
    var r = 12, nx = m.x + m.vx * dt, ny = m.y + m.vy * dt, benturan = 0;
    if (!bebas(nx, m.y, r)) { benturan = Math.max(benturan, Math.abs(m.vx)); m.vx *= -C.pantulan; nx = m.x; }
    if (!bebas(nx, ny, r)) { benturan = Math.max(benturan, Math.abs(m.vy)); m.vy *= -C.pantulan; ny = m.y; }
    m.x = nx; m.y = ny;
    if (benturan > 0) {
      if (benturan > C.jatuhKecepatan) jatuh('Jatuh! Nabrak gedung');
      else if (benturan > 60) suaraLedak(0.15, 300, 0.3, 'lowpass');
    }
  }
  function bebas(x, y, r) { return diJalan(x - r, y - r) && diJalan(x + r, y - r) && diJalan(x - r, y + r) && diJalan(x + r, y + r); }
  function jatuh(pesan) {
    var m = g.motor;
    if (m.jatuh > 0 || m.kebal > 0) return;
    m.jatuh = C.jatuhDetik; g.jatuhKali++;
    if (g.order.status === 'antar') { g.order.faktor *= C.potongBonusJatuh; pesan += ' - bonus terpotong'; }
    toast(pesan); suaraLedak(0.5, 220, 0.9, 'lowpass'); semprot(m, 16);
  }
  function semprot(m, n) {
    for (var i = 0; i < n; i++) {
      var s = (g.frame * 7 + i * 13) % 360 * Math.PI / 180;
      g.cipratan.push({ x: m.x, y: m.y, vx: Math.cos(s) * 90 - m.vx * 0.2, vy: Math.sin(s) * 90 - m.vy * 0.2, umur: 0.4 });
    }
  }

  function gerakMobil(dt) {
    var m = g.motor;
    for (var i = 0; i < g.mobil.length; i++) {
      var c = g.mobil[i];
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.x < -60) c.x = K.L + 60; if (c.x > K.L + 60) c.x = -60;
      if (c.y < -60) c.y = K.L + 60; if (c.y > K.L + 60) c.y = -60;
      var px = batas(m.x, c.x - c.w / 2, c.x + c.w / 2), py = batas(m.y, c.y - c.h / 2, c.y + c.h / 2);
      if (jarak(m.x, m.y, px, py) < 10 && m.jatuh === 0 && m.kebal === 0) {
        m.vx = c.vx * 1.2 + (m.x - c.x) * 2; m.vy = c.vy * 1.2 + (m.y - c.y) * 2;
        jatuh('Jatuh! Keserempet mobil');
      }
    }
  }

  function cekOrder() {
    var m = g.motor, o = g.order;
    var v = Math.hypot(m.vx, m.vy);
    if (m.jatuh > 0 || jarak(m.x, m.y, o.t.x, o.t.y) > C.jemputRadius) return;
    if (v > C.jemputKecepatanMaks) { o.kencang = true; return; }
    o.kencang = false;
    if (o.status === 'jemput') {
      o.status = 'antar'; o.mulai = g.waktu; o.faktor = 1;
      o.t = titikJauh(C.jarakOrderMin * 1.2, C.jarakOrderMin * 3);
      toast('Penumpang naik. Antar!'); suaraNada(520, 780, 0.25);
    } else {
      var bonus = Math.max(0, C.bonusCepatMaks - (g.waktu - o.mulai) * C.bonusHilangPerDetik) * o.faktor;
      var dapat = Math.round((C.tarifDasar + bonus) / 500) * 500;
      g.uang += dapat; g.antar++;
      toast('Sampai! +' + rupiah(dapat)); suaraNada(660, 1040, 0.35);
      g.order = { status: 'jemput', t: titikJauh(C.jarakOrderMin * 0.6, C.jarakOrderMin * 2), mulai: 0, faktor: 1 };
    }
  }
  function bonusSekarang() {
    var o = g.order;
    return o.status === 'antar' ? Math.max(0, C.bonusCepatMaks - (g.waktu - o.mulai) * C.bonusHilangPerDetik) * o.faktor : 0;
  }

  function selesai() {
    g.layar = 'kalah';
    if (g.uang > data.skorTinggi) { data.skorTinggi = g.uang; g.rekorBaru = true; simpan(data); }
    tampil();
  }

  // ---------- gambar ----------
  var WARNA_BLOK = ['#3d4357', '#45405a', '#3a4a55', '#4a4650'];
  var WARNA_MOBIL = ['#d9534f', '#f0ad4e', '#5bc0de', '#e8e8e8', '#8e6fd8'];
  function gambar() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#0d1020'; ctx.fillRect(0, 0, W, H);
    if (!g.motor) return;
    var m = g.motor, z = ZOOM;
    var x0 = m.x - W / 2 / z, y0 = m.y - H / 2 / z, x1 = m.x + W / 2 / z, y1 = m.y + H / 2 / z;
    ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - m.x * z), DPR * (H / 2 - m.y * z));

    // aspal + blok
    ctx.fillStyle = '#2b2f3a'; ctx.fillRect(0, 0, K.L, K.L);
    var i0 = Math.max(0, Math.floor(x0 / K.S)), i1 = Math.min(C.kotaPetak - 1, Math.floor(x1 / K.S));
    var j0 = Math.max(0, Math.floor(y0 / K.S)), j1 = Math.min(C.kotaPetak - 1, Math.floor(y1 / K.S));
    var B = C.blokUkuran;
    for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
      var bx = i * K.S + K.J, by = j * K.S + K.J, b = g.blok[i * C.kotaPetak + j];
      ctx.fillStyle = '#596075'; ctx.fillRect(bx - 6, by - 6, B + 12, B + 12); // trotoar
      ctx.fillStyle = WARNA_BLOK[b.warna]; ctx.fillRect(bx, by, B, B);
      var a = B * b.atap, o = (B - a) / 2;
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(bx + o, by + o, a, a);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      for (var k = 0; k < b.ac; k++) ctx.fillRect(bx + o + 14 + k * 26, by + o + 14, 16, 12);
    }
    // marka
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.setLineDash([22, 22]);
    ctx.beginPath();
    for (var n = 0; n <= C.kotaPetak; n++) {
      var c = n * K.S + K.J / 2;
      if (c > x0 - 10 && c < x1 + 10) { ctx.moveTo(c, Math.max(0, y0)); ctx.lineTo(c, Math.min(K.L, y1)); }
      if (c > y0 - 10 && c < y1 + 10) { ctx.moveTo(Math.max(0, x0), c); ctx.lineTo(Math.min(K.L, x1), c); }
    }
    ctx.stroke(); ctx.setLineDash([]);

    // genangan
    var tv = g.frame / 60;
    for (var q = 0; q < g.genangan.length; q++) {
      var p = g.genangan[q];
      if (p.x + p.rx < x0 || p.x - p.rx > x1 || p.y + p.ry < y0 || p.y - p.ry > y1) continue;
      ctx.fillStyle = 'rgba(93,143,214,.55)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(200,225,255,.35)'; ctx.lineWidth = 1.5;
      var rr = ((tv * (0.8 + g.tingkat * 0.4) + p.fase) % 1);
      ctx.beginPath(); ctx.ellipse(p.x + p.rx * 0.2, p.y, p.rx * 0.5 * rr, p.ry * 0.5 * rr, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // penanda order
    var o2 = g.order, puls = 1 + Math.sin(tv * 5) * 0.12;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(o2.t.x, o2.t.y, C.jemputRadius * puls, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,63,.18)'; ctx.fill();
    if (o2.status === 'jemput') { // orang: kepala + badan + payung
      ctx.fillStyle = '#e94f64'; ctx.beginPath(); ctx.arc(o2.t.x, o2.t.y - 4, 16, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f3c89b'; ctx.beginPath(); ctx.arc(o2.t.x, o2.t.y + 4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(o2.t.x - 5, o2.t.y + 10, 10, 10);
    } else { // bendera tujuan
      ctx.fillStyle = '#eef1ff'; ctx.fillRect(o2.t.x - 2, o2.t.y - 22, 4, 30);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(o2.t.x + 2, o2.t.y - 22); ctx.lineTo(o2.t.x + 22, o2.t.y - 15); ctx.lineTo(o2.t.x + 2, o2.t.y - 8); ctx.fill();
    }

    // mobil
    for (var u = 0; u < g.mobil.length; u++) {
      var mb = g.mobil[u];
      if (mb.x < x0 - 60 || mb.x > x1 + 60 || mb.y < y0 - 60 || mb.y > y1 + 60) continue;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(mb.x - mb.w / 2 + 3, mb.y - mb.h / 2 + 4, mb.w, mb.h);
      ctx.fillStyle = WARNA_MOBIL[mb.warna]; ctx.fillRect(mb.x - mb.w / 2, mb.y - mb.h / 2, mb.w, mb.h);
      ctx.fillStyle = 'rgba(20,30,50,.75)';
      if (mb.vy !== 0) ctx.fillRect(mb.x - mb.w / 2 + 4, mb.y - (mb.vy > 0 ? -6 : 14), mb.w - 8, 8);
      else ctx.fillRect(mb.x - (mb.vx > 0 ? -6 : 14), mb.y - mb.h / 2 + 4, 8, mb.h - 8);
    }

    // cipratan
    ctx.fillStyle = 'rgba(200,225,255,.8)';
    for (var s = 0; s < g.cipratan.length; s++) { var cp = g.cipratan[s]; ctx.fillRect(cp.x - 2, cp.y - 2, 4, 4); }

    // motor
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a + (m.jatuh > 0 ? 1.2 : 0)); ctx.scale(1.5, 1.5);
    var kedip = m.kebal > 0 && Math.floor(m.kebal * 10) % 2;
    if (!kedip) {
      if (m.jatuh === 0) { // sorot lampu depan
        var lg = ctx.createLinearGradient(18, 0, 120, 0);
        lg.addColorStop(0, 'rgba(255,240,180,.45)'); lg.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(18, -3); ctx.lineTo(120, -34); ctx.lineTo(120, 34); ctx.lineTo(18, 3); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-15, -4, 34, 13);
      ctx.fillStyle = '#c9ced8'; ctx.fillRect(-17, -4, 34, 8);          // badan motor
      ctx.fillStyle = '#111'; ctx.fillRect(-20, -3, 7, 6); ctx.fillRect(13, -3, 7, 6); // ban
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(17, -2, 3, 4);           // lampu
      ctx.fillStyle = '#3ddc84'; ctx.beginPath(); ctx.arc(-3, 0, 8, 0, Math.PI * 2); ctx.fill(); // jaket
      if (g.order.status === 'antar') { ctx.fillStyle = '#e94f64'; ctx.beginPath(); ctx.arc(-12, 0, 6.5, 0, Math.PI * 2); ctx.fill(); } // penumpang
      ctx.fillStyle = '#f5f5f5'; ctx.beginPath(); ctx.arc(-2, 0, 4.5, 0, Math.PI * 2); ctx.fill(); // helm
    }
    ctx.restore();

    // gelap + lampu motor
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var gelap = C.gelapAwal + (C.gelapMaks - C.gelapAwal) * batas(g.waktu / C.shiftDetik, 0, 1);
    var cx = W / 2 + Math.cos(m.a) * 50 * z, cy = H / 2 + Math.sin(m.a) * 50 * z;
    var gr = ctx.createRadialGradient(cx, cy, 20 * z, cx, cy, C.lampuJangkau * z);
    gr.addColorStop(0, 'rgba(8,10,24,0)'); gr.addColorStop(1, 'rgba(8,10,24,' + gelap.toFixed(3) + ')');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);

    // hujan (layar)
    var nHujan = 50 + g.tingkat * 70, mir = 4 + g.tingkat * 2;
    ctx.strokeStyle = 'rgba(180,205,255,' + (0.25 + g.tingkat * 0.08) + ')'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (var h = 0; h < nHujan; h++) {
      var hx = ((h * 137.13 + tv * 60 * mir * 0.7) % (W + 40)) - 20;
      var hy = ((h * 71.71 * 3.3 + tv * 900) % (H + 40)) - 20;
      ctx.moveTo(hx, hy); ctx.lineTo(hx - mir, hy + 16);
    }
    ctx.stroke();

    gambarPanah(o2, m, z);
    perbaruiHud();
  }

  function gambarPanah(o, m, z) {
    var sx = W / 2 + (o.t.x - m.x) * z, sy = H / 2 + (o.t.y - m.y) * z, tepi = 46;
    var dalam = sx > tepi && sx < W - tepi && sy > tepi + 60 && sy < H - tepi - (pakaiSentuh ? 110 : 0);
    if (dalam) return;
    var sudut = Math.atan2(sy - H / 2, sx - W / 2);
    var rx = (W / 2 - tepi), ry = (H / 2 - tepi - 50), k = Math.min(rx / Math.abs(Math.cos(sudut) || 1e-6), ry / Math.abs(Math.sin(sudut) || 1e-6));
    var px = W / 2 + Math.cos(sudut) * k, py = H / 2 + Math.sin(sudut) * k;
    ctx.save(); ctx.translate(px, py); ctx.rotate(sudut);
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#14182a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-12, -16); ctx.lineTo(-4, 0); ctx.lineTo(-12, 16); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }

  function perbaruiHud() {
    if (g.layar === 'judul') return;
    var sisa = Math.max(0, C.shiftDetik - g.waktu);
    $('hud-uang').textContent = rupiah(g.uang);
    $('hud-waktu').textContent = Math.floor(sisa / 60) + ':' + ('0' + Math.floor(sisa % 60)).slice(-2);
    var o = g.order, meter = Math.round(jarak(g.motor.x, g.motor.y, o.t.x, o.t.y) / 4);
    var teks = o.status === 'jemput' ? 'Jemput penumpang - ' + meter + ' m' : 'Antar - ' + meter + ' m - bonus ' + rupiah(Math.round(bonusSekarang() / 500) * 500);
    if (o.kencang) teks = 'Pelan-pelan di penanda!';
    $('hud-order').textContent = teks;
    $('hud-hujan').textContent = NAMA_HUJAN[g.tingkat];
  }

  function tampil() {
    $('judul').hidden = g.layar !== 'judul';
    $('jeda').hidden = g.layar !== 'jeda';
    $('kalah').hidden = g.layar !== 'kalah';
    $('hud').hidden = g.layar === 'judul';
    $('sentuh').hidden = !(pakaiSentuh && g.layar === 'main');
    $('skor-akhir').textContent = rupiah(g.uang || 0);
    $('ringkasan').textContent = (g.antar || 0) + ' antaran - jatuh ' + (g.jatuhKali || 0) + ' kali - terbaik ' + rupiah(data.skorTinggi);
    $('rekor-baru').hidden = !g.rekorBaru;
    $('skor-tinggi').textContent = rupiah(data.skorTinggi);
    if (g.layar !== 'main') { tombol = {}; }
  }

  // ---------- loop ----------
  var manual = false, akhir = 0;
  function loop(t) {
    var dt = Math.min(0.05, (t - akhir) / 1000 || 0); // dt dibatasi: tab kembali aktif tidak melompat
    akhir = t;
    if (!manual) update(dt);
    gambar(); suaraUpdate();
    requestAnimationFrame(loop);
  }

  // ---------- test hook untuk /uji-main (JANGAN dihapus) ----------
  // seed/step/tekan mengaktifkan mode manual: waktu game hanya maju lewat step(),
  // jadi hasil uji bisa diulang persis. tekan('ArrowUp+ArrowLeft', 1) = tahan dua tombol.
  var LANGKAH = 1 / 60;
  window.STUDIO = {
    state: function () {
      var m = g.motor, o = g.order;
      return {
        layar: g.layar, waktu: +(g.waktu || 0).toFixed(3), frame: g.frame,
        uang: g.uang || 0, antar: g.antar || 0, jatuh: g.jatuhKali || 0, tingkatHujan: g.tingkat || 0,
        skorTinggi: data.skorTinggi, mute: data.mute, suara: !!S.ok,
        motor: m && { x: Math.round(m.x), y: Math.round(m.y), kecepatan: Math.round(Math.hypot(m.vx, m.vy)),
          sudut: +m.a.toFixed(2), jatuh: m.jatuh > 0,
          samping: Math.round(Math.abs(-m.vx * Math.sin(m.a) + m.vy * Math.cos(m.a))), ngepot: m.ngepot, diGenangan: m.diGenangan },
        order: o && { status: o.status, jarak: Math.round(jarak(m.x, m.y, o.t.x, o.t.y)), bonus: Math.round(bonusSekarang()) },
        jumlahGenangan: g.genangan ? g.genangan.length : 0, jumlahMobil: g.mobil ? g.mobil.length : 0,
        sentuh: pakaiSentuh, layarUkuran: [W, H], zoom: +ZOOM.toFixed(2)
      };
    },
    seed: function (n) { manual = true; RNG.seed(n); return this.state(); },
    step: function (detik) { manual = true; var n = Math.round((detik || LANGKAH) / LANGKAH); for (var i = 0; i < n; i++) update(LANGKAH); gambar(); return this.state(); },
    tekan: function (key, detik) {
      manual = true;
      if (key === 'Enter' || key === ' ') { if (g.layar !== 'main') aksiUtama(); return this.step(detik || LANGKAH); }
      var ks = key.split('+');
      ks.forEach(function (k) { tombol[k] = true; });
      this.step(detik || 0.1);
      ks.forEach(function (k) { tombol[k] = false; });
      return this.state();
    },
    mulai: function () { manual = true; mulai(); return this.state(); },
    otomatis: function () { manual = false; },
    // bantu uji: taruh motor diam tepat di penanda order / genangan pertama / pinggir gedung
    keTarget: function (kecepatan) {
      var m = g.motor; m.x = g.order.t.x; m.y = g.order.t.y + 20; m.a = -Math.PI / 2;
      m.vx = 0; m.vy = -(kecepatan || 0); return this.state();
    },
    keGenangan: function (kecepatan) { // genangan pertama yang ada di jalan tegak, motor 30 px di bawahnya
      var m = g.motor, q = null;
      for (var i = 0; i < g.genangan.length && !q; i++) {
        var p = g.genangan[i];
        if (bebas(p.x, p.y + 90, 12) && bebas(p.x, p.y - 90, 12) && (p.x % K.S) < K.J) q = p;
      }
      if (!q) return null;
      m.x = q.x; m.y = q.y + 30; m.a = -Math.PI / 2; m.jatuh = 0; m.kebal = 0;
      m.vx = 0; m.vy = -(kecepatan || 250); return this.state();
    }
  };

  addEventListener('resize', ukur);
  ukur(); tampil(); requestAnimationFrame(loop);
})();
