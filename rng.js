// Satu-satunya sumber acak (seeded, mulberry32). Jangan pakai Math.random di game.
// Seed sama = run sama, supaya /uji-main bisa mengulang kejadian persis.
(function () {
  var s = 1;
  window.RNG = {
    seed: function (n) { s = (n >>> 0) || 1; },
    next: function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range: function (a, b) { return a + (b - a) * this.next(); },
    int: function (a, b) { return Math.floor(this.range(a, b + 1)); }
  };
  var q = /[?&]seed=(\d+)/.exec(location.search);
  RNG.seed(q ? +q[1] : (Date.now() % 1000000));
})();
