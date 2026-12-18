// Kur'an Alışkanlığı plan hesabının denemeleri. Çalıştırmak için: node test/plan_test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const K = require('../app/src/main/assets/plan.js');

const gun = s => K.gunNo(s);
let sayi = 0;
const dene = (ad, f) => {
  try { f(); } catch (e) { console.error('BAŞARISIZ: ' + ad); throw e; }
  sayi++;
};
const plan = fazla => Object.assign({ bas: 3, hedef: 40, konum: 0, gun: '2026-12-18', hatimOnce: 0 }, fazla || {});

dene('sayı ve tarih', () => {
  assert.strictEqual(K.sayi(3), '1,5');
  assert.strictEqual(K.sayi(40), '20');
  assert.strictEqual(K.sayi(1), '0,5');
  assert.strictEqual(K.sayi(172), '86');
  assert.strictEqual(K.sayiOku('1,5'), 3);
  assert.strictEqual(K.sayiOku('1.5'), 3);
  assert.strictEqual(K.sayiOku(' 2 '), 4);
  assert.strictEqual(K.sayiOku('1,3'), 3, 'en yakın yarıma yuvarlanır');
  assert.strictEqual(K.sayiOku('86'), 172);
  assert.strictEqual(K.sayiOku(''), null);
  assert.strictEqual(K.sayiOku('iki'), null);
  assert.strictEqual(K.sayiOku('-1'), null);
  assert.strictEqual(K.gunYazi(gun('2026-12-31') + 1), '2027-01-01');
  assert.strictEqual(K.tarihUzun(gun('2026-12-18')), '18 Aralık Cuma');
  assert.strictEqual(K.tarihKisa(gun('2027-01-01')), '1 Oca');
  assert.strictEqual(K.tarihEk(gun('2026-12-18'), 'de'), "18 Aralık'ta");
  assert.strictEqual(K.tarihEk(gun('2027-01-24'), 'de'), "24 Ocak'ta");
  assert.strictEqual(K.tarihEk(gun('2027-09-03'), 'e'), "3 Eylül'e");
  assert.strictEqual(K.gunAdi(gun('2026-12-19'), gun('2026-12-18')), 'Yarın');
  assert.strictEqual(K.gunAdi(gun('2026-12-17'), gun('2026-12-18')), 'Dün');
  assert.strictEqual(K.dk('20:00'), 1200);
  assert.strictEqual(K.dk('25:00'), null);
  assert.strictEqual(K.ss(1200), '20:00');
  assert.strictEqual(K.bugunNo(new Date(2026, 11, 18, 23, 59)), gun('2026-12-18'));
});

dene('cüz (her cüz 20 sayfa, son cüz 581–604)', () => {
  assert.strictEqual(K.cuz(1), 1);
  assert.strictEqual(K.cuz(20), 1);
  assert.strictEqual(K.cuz(21), 2);
  assert.strictEqual(K.cuz(300), 15);
  assert.strictEqual(K.cuz(580), 29);
  assert.strictEqual(K.cuz(581), 30);
  assert.strictEqual(K.cuz(604), 30);
});

dene('sayfa aralığı yazıları', () => {
  assert.strictEqual(K.aralikYazi(0, 3), '1. sayfadan 2. sayfanın ortasına kadar');
  assert.strictEqual(K.aralikYazi(3, 4), '2. sayfanın ortasından 4. sayfanın ortasına kadar');
  assert.strictEqual(K.aralikYazi(7, 5), '4. sayfanın ortasından 6. sayfanın sonuna kadar');
  assert.strictEqual(K.aralikYazi(0, 1), '1. sayfanın ilk yarısı');
  assert.strictEqual(K.aralikYazi(1, 1), '1. sayfanın ikinci yarısı');
  assert.strictEqual(K.aralikYazi(0, 2), '1. sayfa');
  assert.strictEqual(K.aralikYazi(22, 40), '12. sayfadan 31. sayfanın sonuna kadar');
  // mushafın sonu: 604'ten sonra 1. sayfaya dönülür
  assert.strictEqual(K.aralikYazi(1200, 20), '601. sayfadan 604. sayfanın sonuna kadar, ardından 1. sayfadan 6. sayfanın sonuna kadar');
  assert.strictEqual(K.aralikYazi(1207, 2), '604. sayfanın ikinci yarısı, ardından 1. sayfanın ilk yarısı');
  assert.strictEqual(K.aralikYazi(1206, 2), '604. sayfa');
  assert.strictEqual(K.aralikYazi(1208 + 3, 4), K.aralikYazi(3, 4), 'ikinci hatimde de aynı sayfalar');
  assert.strictEqual(K.aralikKisa(3, 4), '2½–4½');
  assert.strictEqual(K.aralikKisa(0, 40), '1–20');
  assert.strictEqual(K.aralikKisa(0, 1), '1 (ilk yarı)');
  assert.strictEqual(K.aralikKisa(1200, 20), '601–604, 1–6');
  assert.ok(K.hatimBitirir(1200, 20));
  assert.ok(K.hatimBitirir(1206, 2), '604. sayfanın sonuna varmak hatmi bitirir');
  assert.ok(!K.hatimBitirir(1200, 4));
  assert.deepStrictEqual(K.yer(0), { sayfa: 1, orta: false });
  assert.deepStrictEqual(K.yer(1207), { sayfa: 604, orta: true });
  assert.strictEqual(K.konumOf(12, true), 23);
});

dene('örnek: 1,5 sayfadan başla, her gün yarım sayfa artarak 20 sayfaya', () => {
  const p = plan();
  const H = K.hesapla(p, {}, gun('2026-12-18'));
  assert.ok(H.basladi);
  assert.strictEqual(H.bugun.miktar, 3);
  assert.strictEqual(H.bugun.durum, 'yok');
  const r = K.ileri(H, 40);
  assert.deepStrictEqual(r.slice(0, 4).map(x => K.sayi(x.miktar)), ['1,5', '2', '2,5', '3']);
  assert.deepStrictEqual(r.slice(0, 3).map(x => x.konum), [0, 3, 7]);
  assert.strictEqual(r[36].miktar, 39);
  assert.strictEqual(r[37].miktar, 40, '38. gün 20 sayfa');
  assert.strictEqual(r[38].miktar, 40, 'hedefte durur');
  assert.strictEqual(r[37].no, 38);
  assert.strictEqual(K.hedefGunu(H), gun('2026-12-18') + 37);
  assert.strictEqual(K.gunYazi(K.hedefGunu(H)), '2027-01-24');
  assert.ok(!H.hedefte);
});

dene('okunan gün miktarı artırır; okunmayan ve eksik gün artırmaz', () => {
  const p = plan();
  // 1. gün tam (1,5), 2. gün yok, 3. gün eksik (1 sayfa / 2), 4. gün fazla (5 sayfa / 2)
  const kayit = { '2026-12-18': 3, '2026-12-20': 2, '2026-12-21': 10 };
  let H = K.hesapla(p, kayit, gun('2026-12-19'));
  assert.strictEqual(H.bugun.miktar, 4, '1. gün okundu: 2. gün 2 sayfa');
  assert.strictEqual(H.bugun.konum, 3);
  H = K.hesapla(p, kayit, gun('2026-12-20'));
  assert.strictEqual(H.gecmis[1].durum, 'yok');
  assert.strictEqual(H.bugun.miktar, 4, 'okunmayan günün ertesinde artmaz');
  assert.strictEqual(H.bugun.durum, 'kismi');
  assert.strictEqual(H.siradaki.miktar, 2, 'bugün kalan 1 sayfa');
  assert.strictEqual(H.siradaki.konum, 5);
  assert.ok(H.siradaki.kalan);
  assert.strictEqual(H.yarin.miktar, 4, 'eksik okunan günün ertesinde artmaz');
  H = K.hesapla(p, kayit, gun('2026-12-21'));
  assert.strictEqual(H.bugun.miktar, 4);
  assert.strictEqual(H.bugun.durum, 'tam', 'fazla okumak da tam sayılır');
  assert.strictEqual(H.konum, 15);
  assert.strictEqual(H.yarin.miktar, 5, 'fazla okunsa da yalnızca yarım sayfa artar');
  assert.strictEqual(H.siradaki.gun, gun('2026-12-22'));
  H = K.hesapla(p, kayit, gun('2026-12-22'));
  assert.strictEqual(H.bugun.no, 5);
  assert.strictEqual(H.bugun.miktar, 5);
  assert.strictEqual(H.tamam, 2);
  // açıkça "okumadım" (0) işaretli gün
  H = K.hesapla(p, { '2026-12-18': 0 }, gun('2026-12-19'));
  assert.strictEqual(H.gecmis[0].durum, 'yok');
  assert.ok(H.gecmis[0].isaretli);
  assert.strictEqual(H.bugun.miktar, 3);
});

dene('hedefe varınca durur; hedef = başlangıç olabilir', () => {
  const p = plan({ bas: 38, hedef: 40 });
  const r = K.ileri(K.hesapla(p, {}, gun('2026-12-18')), 5);
  assert.deepStrictEqual(r.map(x => x.miktar), [38, 39, 40, 40, 40]);
  const q = plan({ bas: 10, hedef: 10 });
  const H = K.hesapla(q, {}, gun('2026-12-18'));
  assert.ok(H.hedefte);
  assert.strictEqual(K.hedefGunu(H), gun('2026-12-18'));
  // hedefe vardıktan sonra
  const kayit = {};
  for (let d = 0; d < 4; d++) kayit[K.gunYazi(gun('2026-12-18') + d)] = 40;
  const H2 = K.hesapla(p, kayit, gun('2026-12-22'));
  assert.strictEqual(H2.bugun.miktar, 40);
  assert.ok(H2.hedefte);
});

dene('604. sayfadan sonra başa döner, hatim sayılır', () => {
  const p = plan({ bas: 20, hedef: 20, konum: K.konumOf(601, false), hatimOnce: 2 });
  let H = K.hesapla(p, {}, gun('2026-12-18'));
  assert.strictEqual(K.aralikYazi(H.bugun.konum, H.bugun.miktar), '601. sayfadan 604. sayfanın sonuna kadar, ardından 1. sayfadan 6. sayfanın sonuna kadar');
  assert.strictEqual(H.hatim, 2);
  assert.ok(!H.bugunHatim);
  H = K.hesapla(p, { '2026-12-18': 20 }, gun('2026-12-18'));
  assert.ok(H.bugunHatim, 'bugünkü okuma hatmi bitirdi');
  assert.strictEqual(H.hatim, 3);
  assert.strictEqual(H.hatimdeki, 12, 'yeni hatimde 6 sayfa');
  assert.deepStrictEqual(K.yer(H.konum), { sayfa: 7, orta: false });
  H = K.hesapla(p, { '2026-12-18': 20 }, gun('2026-12-19'));
  assert.ok(!H.bugunHatim);
  assert.strictEqual(K.aralikYazi(H.bugun.konum, H.bugun.miktar), '7. sayfadan 16. sayfanın sonuna kadar');
});

dene('hatim tahmini', () => {
  const p = plan({ bas: 40, hedef: 40 });
  const H = K.hesapla(p, {}, gun('2026-12-18'));
  assert.strictEqual(K.hatimGunu(H), gun('2026-12-18') + 30, 'günde 20 sayfayla 31. gün');
  assert.strictEqual(K.hatimSuresi(40), 31);
  assert.strictEqual(K.hatimSuresi(172), 8, '86 sayfayla 8. günde (yaklaşık bir hafta)');
  const H2 = K.hesapla(plan(), {}, gun('2026-12-18'));
  const hg = K.hatimGunu(H2);
  // 1,5 sayfadan artarak: toplam 1208 yarım sayfaya ulaşılan gün
  const r = K.ileri(H2, 200);
  const i = r.findIndex(x => x.konum + x.miktar >= 1208);
  assert.strictEqual(hg, r[i].gun);
  assert.ok(i > 37 && i < 70, 'ilk hatim makul bir günde: ' + i);
});

dene('denetim ve 86 sayfa sınırı', () => {
  assert.strictEqual(K.denetle(plan()), '');
  assert.ok(K.denetle(plan({ bas: 0 })));
  assert.strictEqual(K.denetle(plan({ hedef: 173 })), 'Günde en fazla 86 sayfa okunabilir.');
  assert.strictEqual(K.denetle(plan({ bas: 172, hedef: 172 })), '');
  assert.strictEqual(K.denetle(plan({ bas: 41 })), 'Başlangıç miktarı hedeften büyük olamaz.');
  assert.ok(K.denetle(plan({ konum: 1208 })));
  assert.ok(K.denetle(plan({ konum: -1 })));
  assert.ok(K.denetle(plan({ gun: '' })));
  assert.ok(K.denetle(plan({ bas: 1.5 })), 'yarım sayfa birimi tam sayı olmalı');
  // kayıttaki aşırı değer 86 sayfaya indirilir
  assert.strictEqual(K.okunanOf({ '2026-12-18': 999 }, gun('2026-12-18')), 172);
  assert.strictEqual(K.okunanOf({ '2026-12-18': 'x' }, gun('2026-12-18')), 0);
});

dene('seri, toplam ve son günler', () => {
  const b = gun('2026-12-18');
  const kayit = { '2026-12-15': 4, '2026-12-16': 2, '2026-12-17': 6, '2026-12-13': 3 };
  assert.strictEqual(K.seri(kayit, b), 3, 'bugün okunmadı: dünden geriye 3 gün');
  assert.strictEqual(K.seri(Object.assign({ '2026-12-18': 1 }, kayit), b), 4);
  assert.strictEqual(K.seri({ '2026-12-16': 2 }, b), 0);
  assert.strictEqual(K.toplamOkunan(kayit), 15);
  const p = plan({ gun: '2026-12-16' });
  const H = K.hesapla(p, kayit, b);
  const s = K.sonGunler(H, kayit, b, 6);
  assert.deepStrictEqual(s.map(x => x.durum), ['tam', 'yok', 'tam', 'kismi', 'tam', 'bekliyor']);
  assert.strictEqual(s[5].gun, b);
});

dene('hatırlatma yükü', () => {
  const b = gun('2026-12-18');
  const durum = { plan: plan(), kayit: {}, hatirlat: { acik: true, saat: '20:00' } };
  let h = K.hatirlatma(durum, b);
  assert.strictEqual(h.acik, true);
  assert.strictEqual(h.saat, '20:00');
  assert.strictEqual(h.ilkGun, '2026-12-18');
  assert.strictEqual(h.ilkMetin, 'Bugün 1,5 sayfa: 1. sayfadan 2. sayfanın ortasına kadar.');
  assert.strictEqual(h.sonraMetin, h.ilkMetin, 'okumazsa ertesi gün de aynı miktar ve yer');
  // eksik okundu
  durum.kayit = { '2026-12-18': 1 };
  h = K.hatirlatma(durum, b);
  assert.strictEqual(h.ilkGun, '2026-12-18');
  assert.strictEqual(h.ilkMetin, 'Bugün kalan 1 sayfa: 1. sayfanın ortasından 2. sayfanın ortasına kadar.');
  assert.strictEqual(h.sonraMetin, 'Bugün 1,5 sayfa: 1. sayfanın ortasından 2. sayfanın sonuna kadar.');
  // tam okundu: yarından başlar
  durum.kayit = { '2026-12-18': 3 };
  h = K.hatirlatma(durum, b);
  assert.strictEqual(h.ilkGun, '2026-12-19');
  assert.strictEqual(h.ilkMetin, 'Bugün 2 sayfa: 2. sayfanın ortasından 4. sayfanın ortasına kadar.');
  assert.strictEqual(h.sonraMetin, h.ilkMetin);
  // plan yarın başlıyor
  h = K.hatirlatma({ plan: plan({ gun: '2026-12-19' }), kayit: {}, hatirlat: { acik: true, saat: '7:05' } }, b);
  assert.strictEqual(h.ilkGun, '2026-12-19');
  assert.strictEqual(h.saat, '07:05');
  // kapalı ya da plan yok
  assert.deepStrictEqual(K.hatirlatma({ plan: plan(), kayit: {}, hatirlat: { acik: false, saat: '20:00' } }, b), { acik: false });
  assert.deepStrictEqual(K.hatirlatma({ plan: null, kayit: {}, hatirlat: { acik: true, saat: '20:00' } }, b), { acik: false });
});

dene('sürüm adı her yerde aynı', () => {
  const kok = path.join(__dirname, '..');
  const gradle = fs.readFileSync(path.join(kok, 'app', 'build.gradle'), 'utf8');
  const v = /def surumAdi = '([^']+)'/.exec(gradle)[1];
  const sayfa = fs.readFileSync(path.join(kok, 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
  const ilk = /const YENILIKLER = \[\s*\{ v: '([^']+)'/.exec(sayfa);
  assert.ok(ilk, 'YENILIKLER listesi');
  assert.strictEqual(ilk[1], v, 'Yenilikler sürümü build.gradle ile aynı olmalı');
  const readme = fs.readFileSync(path.join(kok, 'README.md'), 'utf8');
  assert.ok(readme.includes('**' + v + '**'), "README'de bu sürümün yenilikleri olmalı");
});

console.log('Plan denemeleri geçti (' + sayi + ')');
