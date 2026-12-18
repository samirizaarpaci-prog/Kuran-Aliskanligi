# Kur'an Alışkanlığı

Her gün biraz daha okuyarak Kur'an okuma alışkanlığı kazandıran Android uygulaması. SRA Atölye.

Bir oturuşta rahatça okuyabildiğin miktarla başlarsın (ör. 1,5 sayfa). Okumanı tamamladığın her günün ertesi günü
miktar **yarım sayfa** artar; belirlediğin hedefe (ör. 20 sayfa) varınca orada durur. Sayfalar Diyanet mushafına
(604 sayfa) göredir: uygulama her gün nereden başlayıp nerede bitireceğini söyler.

- **Kurulum:** bir oturuşta kaç sayfa okuduğun, günlük hedefin, mushafta hangi sayfadan (istersen sayfanın ortasından)
  başladığın, bugün mü yarın mı başladığın ve hatırlatma saati. Miktarlar yarım sayfa adımlarıyla girilir
  (− / + düğmeleri basılı tutulunca hızlı değişir; yazılan sayı en yakın yarım sayfaya yuvarlanır).
  Önizleme kaçıncı günde hedefe varılacağını, ilk günün sayfalarını ve hatim süresini gösterir.
  Örnek: 1,5 sayfadan başlayıp 20 sayfaya: 38. günde hedefte; 20 sayfayla bir hatim yaklaşık 31 günde biter.
- **Günde en fazla 86 sayfa** okunabilir: hedef ve günlük miktar 86 sayfayı geçemez.
- **Bugün:** bugünkü miktar ve okunacak yer (ör. *12. sayfanın ortasından 15. sayfanın sonuna kadar*), cüz,
  hedefe kalan gün. **Okudum** tam okumayı işaretler; **Başka miktar okudum** o gün okunan toplam miktarı yazar.
  Eksik okunduysa kalan kısım ve yeri gösterilir. Okuma işaretlenince yarının miktarı ve yeri görünür; **Geri al** ile kaldırılır.
- **Okunmayan gün:** miktar artmaz, kaldığın yerden aynı miktarla devam edilir. Dünkü okuma işaretlenmediyse
  Bugün sekmesinin en üstünde sorulur (**Dün okudum** / **Okumadım**).
- **Hatim:** 604. sayfadan sonra 1. sayfaya dönülür ve hatim sayılır. Hatim ilerlemesi (yüzde, sayfa, cüz),
  her gün okunursa tahmini bitiş günü ve tamamlanan hatim sayısı. Hatim biten gün tebrik penceresi açılır.
- **Okuma serisi:** arka arkaya okunan günler, son 14 gün ve toplam okunan sayfa.
- **Plan:** başlangıç, bugün ve hedef; geçmiş günler (okundu / eksik / okunmadı) ve hedefe kadar gün gün miktar ve sayfalar;
  nasıl çalıştığı ve alışkanlık oluşumu üzerine bir çalışma (Lally ve ark., 2010).
- **Hatırlatma:** her gün seçilen saatte okunacak sayfaları söyleyen bildirim. O günün okuması bittiyse gelmez,
  gelmiş bildirim de kalkar. Ayarlar'da açılıp kapatılır, saati değiştirilir ve denenir.
- **Planı değiştir:** günlük miktar, hedef ya da sayfa değiştirilir; okuma kayıtları ve hatimler korunur.
- **Görünüm:** Telefona göre, Gündüz ya da Gece.
- Plan ve kayıtlar yalnızca telefonda tutulur. Uygulamanın internet izni yoktur.
- **Yenilikler:** güncellemeden sonra bir kez gösterilir; Ayarlar → Hakkında → **Yenilikler** ile yeniden açılır.

## Nasıl çalışır

- Miktarlar ve mushaftaki yer "yarım sayfa" birimiyle tutulur (3 = 1,5 sayfa; mushaf 1208 yarım sayfa).
  Plan: başlangıç miktarı, hedef, başlanan yer ve gün. Kayıt: her gün okunan miktar.
  Bugünkü miktar ve yer kayıtlardan her seferinde yeniden hesaplanır: hedef miktarın tamamının okunduğu her günün
  ertesi günü yarım sayfa artar, okunan miktar kadar ilerlenir.
- Uygulamanın ekranları tek bir sayfadır: `app/src/main/assets/index.html`. Plan hesabı, sayfa aralığı yazıları
  ve Türkçe ekler `app/src/main/assets/plan.js` içindedir.
- Sayfa telefona hatırlatmayı gönderir: saat, ilk gün, o günün yazısı ve sonraki günlerin yazısı (arada okuma
  işaretlenmezse miktar ve yer değişmediği için doğru olan yazı). `Hatirlatici.java` sıradaki günü kurar, vakti gelince
  bildirimi gösterir ve bir sonraki günü kurar; `HatirlatmaAlici.java` telefon açılınca, güncellemede ve saat değişince yeniden kurar.
- `MainActivity.java`: sayfayı tam ekran açar (`https://appassets.androidplatform.net/`, dosyalar telefonun içinden gelir),
  geri tuşunu sayfaya iletir, bildirim iznini sorar.

## Telefona kurmak

1. Deponun **Releases** sayfasını aç.
2. En üstteki **Kuran-Aliskanligi-1.0.N.apk** dosyasını indirip aç.
3. "Bilinmeyen uygulamalar" uyarısı çıkarsa bu kaynağa izin ver ve **Yükle**'ye bas.
4. Planı kurunca bildirim izni sorulur: hatırlatma için **İzin ver**.

Yeni sürüm eskisinin üstüne kurulur; planın ve okuma kayıtların silinmez.

## Derleme ve denemeler

`main` dalına her yüklemede GitHub plan denemelerini çalıştırır, APK'yı derler, imzasını `apksigner` ile doğrular
(sertifika `keys/parmak-izi.txt` ile aynı olmalı), Android emülatöründe dener ve geçerse **Releases** sayfasına koyar
(Actions → Android APK). Emülatörün ekran görüntüleri ve özeti çalışmanın `emulator-ekran` paketindedir.
Derleme ya da deneme hata verirse kaydı Issues'a yazılır. Paketler `keys/` klasöründeki anahtarla imzalanır (bkz. `keys/README.md`).
Son paketin bir kopyası `apk` dalında, son emülatör denemesinin görüntüleri `deneme-ekran` dalında durur
(bu iki dal her derlemede baştan yazılır; geçmiş tutmaz).

Sürüm adı `app/build.gradle` içindeki `surumAdi` ile elle artırılır; aynı sürüm `index.html` içindeki `YENILIKLER` listesinin
başına ve aşağıdaki Yenilikler'e yazılır. Sürüm kodu derleme sırasından gelir, böylece her paket bir öncekinin üstüne kurulur.

- `node test/plan_test.js` — miktar artışı, okunmayan ve eksik günler, 86 sayfa sınırı, 604. sayfadan başa dönüş ve hatim,
  sayfa aralığı yazıları, cüz, hatırlatma yazıları ve sürüm adlarının uyumu.
- `python3 test/ekran_test.py /tmp/kuran-ekran` — Playwright ile sayfayı telefon boyutunda açar, sahte bir telefon köprüsü takar,
  saati ilerleterek planı kurar; tam, eksik, okunmayan ve dünkü okumaları işaretler; planı değiştirir, hatmi bitirir,
  ayarları değiştirir ve ekran görüntüleri alır.
- `test/emulator.sh` — iş akışında emülatörde çalışır: örnek planla sekmelerin görüntüsünü alır; hatırlatmanın kurulduğunu,
  deneme bildirimini, hatırlatma vaktinde okunacak sayfaların yazdığını, okuma işaretlenince bildirimin kalktığını
  ve çökme olmadığını denetler.

## Yenilikler

- **1.0.0** — İlk sürüm: bir oturuşta okunan miktardan başlayıp her gün yarım sayfa artarak hedefe varan okuma planı;
  Diyanet mushafının 604 sayfası üzerinden her günün okunacak yeri; okunmayan ve eksik günlerde miktarın artmaması;
  günde en fazla 86 sayfa; hatim ilerlemesi ve tahmini; okuma serisi; plan tablosu; günlük hatırlatma; Gündüz ve Gece görünümü.
