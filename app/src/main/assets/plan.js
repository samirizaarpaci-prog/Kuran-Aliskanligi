/* Kur'an Alışkanlığı — okuma planı hesabı ve Türkçe yazım yardımcıları.
   Sayfada window.KuranPlan olarak, denemelerde (Node) require ile kullanılır.

   Miktarlar ve mushaftaki yer "yarım sayfa" birimiyle tutulur: 3 = 1,5 sayfa.
   Esas alınan mushaf Diyanet'in 604 sayfalık mushafıdır (1208 yarım sayfa).
   "Mutlak konum": planın başladığı yerden itibaren okunan bütün yarım sayfalar eklenerek bulunur;
   1208'i geçince mushafın başına dönülür ve bir hatim sayılır.
   Gün numarası: 1970-01-01 = 0 (telefonun yerel takvim günü).

   Kural: Okunacak miktar, hedef miktarın tamamının okunduğu her günün ertesi günü yarım sayfa artar
   ve hedefe varınca orada durur. Okunmayan ya da eksik okunan günün ertesinde miktar artmaz. */
(function (kok) {
  'use strict';

  const SAYFA = 604;
  const TOPLAM = SAYFA * 2;   // 1208 yarım sayfa
  const EN_FAZLA = 86 * 2;    // günde en fazla 86 sayfa
  const ARTIS = 1;            // her gün yarım sayfa
  const iki = n => String(n).padStart(2, '0');
  const mod = (a, b) => ((a % b) + b) % b;

  /* ───────── Gün ve tarih ───────── */

  /** "YYYY-AA-GG" → gün numarası (1970-01-01 = 0). Yaz saati etkilemez. */
  function gunNo(s) {
    const p = String(s).split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5);
  }

  /** Gün numarası → "YYYY-AA-GG". */
  function gunYazi(n) {
    const d = new Date(n * 864e5);
    return d.getUTCFullYear() + '-' + iki(d.getUTCMonth() + 1) + '-' + iki(d.getUTCDate());
  }

  /** Telefonun yerel saatine göre bugünün gün numarası. */
  function bugunNo(t) {
    const d = t instanceof Date ? t : new Date(t === undefined ? Date.now() : t);
    return gunNo(d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()));
  }

  /** "SS:DD" → dakika (0–1439); bozuksa null. */
  function dk(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim());
    if (!m) return null;
    const h = +m[1], d = +m[2];
    if (h > 23 || d > 59) return null;
    return h * 60 + d;
  }

  /** Dakika → "SS:DD". */
  function ss(m) {
    m = mod(Math.round(m), 1440);
    return iki(Math.floor(m / 60)) + ':' + iki(m % 60);
  }

  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  function tarihParca(n) {
    const d = new Date(n * 864e5);
    return { y: d.getUTCFullYear(), a: d.getUTCMonth(), g: d.getUTCDate(), hg: d.getUTCDay() };
  }
  /** 18 Aralık */
  function tarih(n) { const t = tarihParca(n); return t.g + ' ' + AYLAR[t.a]; }
  /** 18 Aralık Cuma */
  function tarihUzun(n) { const t = tarihParca(n); return t.g + ' ' + AYLAR[t.a] + ' ' + GUNLER[t.hg]; }
  /** 18 Ara */
  function tarihKisa(n) { const t = tarihParca(n); return t.g + ' ' + AY_KISA[t.a]; }

  /* ───────── Türkçe ekler ───────── */

  const KALIN = 'aıou', INCE = 'eiöü', SERT = 'çfhkpsşt';

  /** Kelimeye ek: tur 'de' (-da/-de/-ta/-te), 'e' (-a/-e/-ya/-ye), 'den' (-dan/-den/-tan/-ten). */
  function kelimeEki(w, tur) {
    const k = w.toLocaleLowerCase('tr');
    let sesli = 'e';
    for (let i = k.length - 1; i >= 0; i--) {
      if (KALIN.includes(k[i])) { sesli = 'a'; break; }
      if (INCE.includes(k[i])) { sesli = 'e'; break; }
    }
    const son = k[k.length - 1];
    if (tur === 'e') return ((KALIN + INCE).includes(son) ? 'y' : '') + sesli;
    return (SERT.includes(son) ? 't' : 'd') + sesli + (tur === 'den' ? 'n' : '');
  }

  /** "18 Aralık'ta", "1 Ocak'a", "3 Şubat'tan". */
  function tarihEk(n, tur) { const t = tarihParca(n); return t.g + ' ' + AYLAR[t.a] + "'" + kelimeEki(AYLAR[t.a], tur); }

  /** Bugüne göre gün adı: "Bugün", "Yarın", "Dün", yoksa "18 Aralık". */
  function gunAdi(n, bugun) {
    if (n === bugun) return 'Bugün';
    if (n === bugun + 1) return 'Yarın';
    if (n === bugun - 1) return 'Dün';
    return tarih(n);
  }

  /* ───────── Sayfa ve miktar ───────── */

  /** Yarım sayfa → "1,5", "20", "0,5". */
  function sayi(y) {
    y = Math.round(y);
    return y % 2 ? Math.floor(y / 2) + ',5' : String(y / 2);
  }

  /** "1,5", "1.5", "2" → yarım sayfa (en yakın yarıma yuvarlanır); bozuksa null. */
  function sayiOku(s) {
    const t = String(s === null || s === undefined ? '' : s).trim().replace(',', '.');
    if (!/^\d{1,4}(\.\d+)?$/.test(t)) return null;
    return Math.round(parseFloat(t) * 2);
  }

  /** Sayfanın cüzü (Diyanet mushafı: her cüz 20 sayfa; son cüz 581–604). */
  function cuz(sayfa) { return sayfa > 580 ? 30 : Math.max(1, Math.ceil(sayfa / 20)); }

  /** Mutlak konumdaki yarım sayfa: { sayfa: 1–604, orta: sayfanın ikinci yarısı mı }. */
  function yer(a) {
    const r = mod(a, TOPLAM);
    return { sayfa: Math.floor(r / 2) + 1, orta: r % 2 === 1 };
  }

  /** "Sayfa ve yarı" → mutlak konum (0–1207). */
  function konumOf(sayfa, orta) { return (sayfa - 1) * 2 + (orta ? 1 : 0); }

  /** a konumundan başlayan m yarım sayfalık okuma; mushafın sonunu geçiyorsa iki parça: [[x, y), ...]. */
  function parcalar(a, m) {
    if (m <= 0) return [];
    const sinir = (Math.floor(a / TOPLAM) + 1) * TOPLAM;
    if (a + m <= sinir) return [[a, a + m]];
    return [[a, sinir], [sinir, a + m]];
  }

  /** [x, y) parçasının başı ve sonu. son.orta: okuma o sayfanın ortasında biter. */
  function uclar(x, y) {
    const b = yer(x), s = yer(y - 1);
    return { bas: b, son: { sayfa: s.sayfa, orta: !s.orta } };
  }

  function parcaYazi(x, y) {
    const u = uclar(x, y);
    if (u.bas.sayfa === u.son.sayfa) {
      if (!u.bas.orta && u.son.orta) return u.bas.sayfa + '. sayfanın ilk yarısı';
      if (u.bas.orta && !u.son.orta) return u.bas.sayfa + '. sayfanın ikinci yarısı';
      return u.bas.sayfa + '. sayfa';
    }
    return u.bas.sayfa + (u.bas.orta ? '. sayfanın ortasından ' : '. sayfadan ') +
      u.son.sayfa + (u.son.orta ? '. sayfanın ortasına kadar' : '. sayfanın sonuna kadar');
  }

  /** "12. sayfanın ortasından 15. sayfanın sonuna kadar" (mushafın sonunu geçerse iki parça). */
  function aralikYazi(a, m) {
    return parcalar(a, m).map(p => parcaYazi(p[0], p[1])).join(', ardından ');
  }

  function parcaKisa(x, y) {
    const u = uclar(x, y);
    if (u.bas.sayfa === u.son.sayfa) {
      if (!u.bas.orta && u.son.orta) return u.bas.sayfa + ' (ilk yarı)';
      if (u.bas.orta && !u.son.orta) return u.bas.sayfa + ' (ikinci yarı)';
      return String(u.bas.sayfa);
    }
    return u.bas.sayfa + (u.bas.orta ? '½' : '') + '–' + u.son.sayfa + (u.son.orta ? '½' : '');
  }

  /** Tablo için kısa yazı: "12½–15" (½: sayfanın ortası), "601–604, 1–6". */
  function aralikKisa(a, m) {
    return parcalar(a, m).map(p => parcaKisa(p[0], p[1])).join(', ');
  }

  /** Bu okuma mushafın sonunu geçip bir hatmi bitiriyor mu? */
  function hatimBitirir(a, m) { return m > 0 && Math.floor((a + m) / TOPLAM) > Math.floor(a / TOPLAM); }

  /* ───────── Plan ───────── */

  /** Planın girdilerini denetler; sorun varsa açıklaması, yoksa ''. */
  function denetle(p) {
    if (!p || typeof p !== 'object') return 'Plan eksik.';
    if (!Number.isInteger(p.bas) || p.bas < 1) return 'Bir oturuşta okuduğun miktarı yaz (en az yarım sayfa).';
    if (!Number.isInteger(p.hedef) || p.hedef < 1) return 'Günlük hedefini yaz (en az yarım sayfa).';
    if (p.bas > EN_FAZLA || p.hedef > EN_FAZLA) return 'Günde en fazla 86 sayfa okunabilir.';
    if (p.bas > p.hedef) return 'Başlangıç miktarı hedeften büyük olamaz.';
    if (!Number.isInteger(p.konum) || p.konum < 0 || p.konum >= TOPLAM) return 'Başlayacağın sayfa 1 ile 604 arasında olmalı.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.gun || ''))) return 'Başlangıç günü eksik.';
    return '';
  }

  /** O gün kaç yarım sayfa okunduğu (kayıt yoksa 0). */
  function okunanOf(kayit, d) {
    const v = kayit ? kayit[gunYazi(d)] : undefined;
    if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(EN_FAZLA, Math.round(v)));
  }
  function isaretli(kayit, d) { return !!kayit && Object.prototype.hasOwnProperty.call(kayit, gunYazi(d)); }
  const durumOf = (o, m) => (o >= m ? 'tam' : o > 0 ? 'kismi' : 'yok');

  /**
   * Planın bugünkü hâli.
   * p: { bas, hedef, konum, gun: 'YYYY-AA-GG', hatimOnce, artis }  kayit: { 'YYYY-AA-GG': okunan yarım sayfa }
   * Dönen: gecmis (bugünden önceki plan günleri), bugun, yarin, siradaki (yapılacak ilk okuma), konum, hatim…
   */
  function hesapla(p, kayit, bugun) {
    const artis = p.artis || ARTIS;
    const ilk = gunNo(p.gun);
    const miktarOf = t => Math.min(p.hedef, p.bas + artis * t);
    let tamam = 0, a = p.konum;
    const gecmis = [];
    for (let d = ilk; d < bugun; d++) {
      const m = miktarOf(tamam), o = okunanOf(kayit, d);
      gecmis.push({ gun: d, no: d - ilk + 1, miktar: m, okunan: o, konum: a, durum: durumOf(o, m), isaretli: isaretli(kayit, d) });
      if (o >= m) tamam++;
      a += o;
    }
    const H = { p, ilk, artis, gecmis, tamam, basladi: bugun >= ilk, hatimOnce: p.hatimOnce | 0, miktarOf };
    if (!H.basladi) {
      H.bugun = null;
      H.yarin = null;
      H.konum = p.konum;
      H.siradaki = { gun: ilk, miktar: miktarOf(0), konum: p.konum, kalan: false };
      H.bugunHatim = false;
    } else {
      const m = miktarOf(tamam), o = okunanOf(kayit, bugun), durum = durumOf(o, m);
      H.bugun = { gun: bugun, no: bugun - ilk + 1, miktar: m, okunan: o, konum: a, durum, isaretli: isaretli(kayit, bugun) };
      H.konum = a + o;
      H.yarin = { gun: bugun + 1, miktar: durum === 'tam' ? miktarOf(tamam + 1) : m, konum: a + o };
      H.siradaki = durum === 'tam' ? Object.assign({ kalan: false }, H.yarin)
        : { gun: bugun, miktar: m - o, konum: a + o, kalan: durum === 'kismi' };
      H.bugunHatim = hatimBitirir(a, o);
    }
    H.hatim = H.hatimOnce + Math.floor(H.konum / TOPLAM); // tamamlanan hatim sayısı
    H.hatimdeki = mod(H.konum, TOPLAM);                   // bu hatimde okunan yarım sayfa
    H.hedefte = (H.basladi ? H.bugun.miktar : miktarOf(0)) >= p.hedef;
    return H;
  }

  /** Bundan sonra her gün tam okunursa gün gün miktar ve konum (en çok n gün). Bugün tamamlanmadıysa bugünden başlar. */
  function ileri(H, n) {
    let g, t, a;
    if (!H.basladi) { g = H.ilk; t = 0; a = H.p.konum; }
    else if (H.bugun.durum === 'tam') { g = H.bugun.gun + 1; t = H.tamam + 1; a = H.konum; }
    else { g = H.bugun.gun; t = H.tamam; a = H.bugun.konum; }
    const satirlar = [];
    for (let i = 0; i < n; i++) {
      const m = H.miktarOf(t + i);
      satirlar.push({ gun: g + i, no: g + i - H.ilk + 1, miktar: m, konum: a });
      a += m;
    }
    return satirlar;
  }

  /** Her gün tam okunursa hedef miktara ulaşılan ilk gün. */
  function hedefGunu(H) {
    let g, t;
    if (!H.basladi) { g = H.ilk; t = 0; }
    else if (H.bugun.durum === 'tam') { g = H.bugun.gun + 1; t = H.tamam + 1; }
    else { g = H.bugun.gun; t = H.tamam; }
    const kalan = Math.max(0, Math.ceil((H.p.hedef - H.p.bas - H.artis * t) / H.artis));
    return g + kalan;
  }

  /** Her gün tam okunursa sıradaki hatmin biteceği gün. */
  function hatimGunu(H) {
    const sinir = (Math.floor(H.konum / TOPLAM) + 1) * TOPLAM;
    const satirlar = ileri(H, TOPLAM * 2 + 2);
    for (const s of satirlar) if (s.konum + s.miktar >= sinir) return s.gun;
    return null;
  }

  /** Hedef miktarla bir hatim kaç günde biter. */
  function hatimSuresi(hedef) { return Math.ceil(TOPLAM / Math.max(1, hedef)); }

  /** Bugünden geriye, arka arkaya okunan gün sayısı (bugün henüz okunmadıysa dünden sayılır). */
  function seri(kayit, bugun) {
    let d = bugun, n = 0;
    if (!(okunanOf(kayit, d) > 0)) d--;
    while (okunanOf(kayit, d) > 0) { n++; d--; }
    return n;
  }

  /** Bütün kayıtlarda okunan toplam (yarım sayfa). */
  function toplamOkunan(kayit) {
    let t = 0;
    for (const k of Object.keys(kayit || {})) {
      const v = kayit[k];
      if (typeof v === 'number' && Number.isFinite(v)) t += Math.max(0, Math.min(EN_FAZLA, Math.round(v)));
    }
    return t;
  }

  /** Son n günün durumu (eskiden yeniye): 'tam', 'kismi', 'yok', 'bekliyor' (bugün henüz okunmadı). */
  function sonGunler(H, kayit, bugun, n) {
    const plandaki = {};
    if (H) {
      for (const g of H.gecmis) plandaki[g.gun] = g;
      if (H.bugun) plandaki[bugun] = H.bugun;
    }
    const liste = [];
    for (let d = bugun - n + 1; d <= bugun; d++) {
      let durum;
      if (plandaki[d]) durum = plandaki[d].durum;
      else durum = okunanOf(kayit, d) > 0 ? 'tam' : 'yok';
      if (d === bugun && durum === 'yok') durum = 'bekliyor';
      liste.push({ gun: d, durum });
    }
    return liste;
  }

  /** "Bugün 2,5 sayfa: 4. sayfanın ortasından 6. sayfanın sonuna kadar." */
  function okumaCumlesi(m, a, kalan) {
    return (kalan ? 'Bugün kalan ' : 'Bugün ') + sayi(m) + ' sayfa: ' + aralikYazi(a, m) + '.';
  }

  /**
   * Telefona giden hatırlatma: ilkGun'den başlayarak her gün aynı saatte bildirim.
   * ilkMetin ilk günde, sonraMetin sonraki günlerde gösterilir (arada yeni okuma işaretlenmezse doğru olan yazı).
   */
  function hatirlatma(durum, bugun) {
    const h = durum.hatirlat || {};
    if (!durum.plan || !h.acik || dk(h.saat) === null || denetle(durum.plan)) return { acik: false };
    const H = hesapla(durum.plan, durum.kayit || {}, bugun);
    const s = H.siradaki;
    const ilkMetin = okumaCumlesi(s.miktar, s.konum, s.kalan);
    // İlk günden sonra yeni bir okuma işaretlenmezse: miktar artmaz, kalınan yerden aynı miktar okunur.
    const tamMiktar = s.kalan ? H.bugun.miktar : s.miktar;
    const sonraMetin = okumaCumlesi(tamMiktar, s.konum, false);
    return {
      acik: true, saat: ss(dk(h.saat)), baslik: "Kur'an okuma vakti",
      ilkGun: gunYazi(s.gun), ilkMetin, sonraMetin,
    };
  }

  const KuranPlan = {
    SAYFA, TOPLAM, EN_FAZLA, ARTIS,
    gunNo, gunYazi, bugunNo, dk, ss, tarihParca, tarih, tarihUzun, tarihKisa, tarihEk, gunAdi, kelimeEki,
    sayi, sayiOku, cuz, yer, konumOf, parcalar, uclar, aralikYazi, aralikKisa, hatimBitirir,
    denetle, okunanOf, isaretli, hesapla, ileri, hedefGunu, hatimGunu, hatimSuresi, seri, toplamOkunan, sonGunler,
    okumaCumlesi, hatirlatma,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = KuranPlan;
  else kok.KuranPlan = KuranPlan;
})(typeof window !== 'undefined' ? window : this);
