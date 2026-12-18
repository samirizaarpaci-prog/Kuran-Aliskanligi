"""Kur'an Alışkanlığı uygulama sayfasının uçtan uca denemesi.

Kullanım: python3 test/ekran_test.py [ekran_goruntusu_klasoru]
Sayfayı telefon boyutunda açar, sahte bir telefon köprüsü (KuranAndroid) takar, saati elle ilerletir,
planı kurar, okumaları işaretler (tam, eksik, okunmadı, dün), planı değiştirir, hatmi bitirir, ayarları değiştirir
ve her adımda ekran görüntüsü alır.
"""
import datetime
import functools
import http.server
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'src', 'main', 'assets')
CIKTI = sys.argv[1] if len(sys.argv) > 1 else '/tmp/kuran-ekran'
os.makedirs(CIKTI, exist_ok=True)
PORT = 8873
TR = datetime.timezone(datetime.timedelta(hours=3))

SAHTE_KOPRU = """
window.__kopru = [];
window.__izin = sessionStorage.getItem('izin') || 'kapali';  // yeniden yüklemede izin hatırlanır
window.__sistemGece = false;
window.__kesin = true;
window.KuranAndroid = {
  hatirlatma(j) { window.__kopru.push(['hatirlatma', JSON.parse(j)]); },
  sonrakiHatirlatma() { return ''; },
  bildirimIzni() { return window.__izin; },
  bildirimIzniIste() { window.__kopru.push(['bildirimIzniIste']); setTimeout(() => { window.__izin = 'acik'; sessionStorage.setItem('izin', 'acik'); window.kuranIzin(true); }, 30); },
  bildirimAyarlari() { window.__kopru.push(['bildirimAyarlari']); },
  hatirlatmayiDene() { window.__kopru.push(['hatirlatmayiDene']); },
  kesinHatirlatma() { return window.__kesin; },
  kesinHatirlatmaAyari() { window.__kopru.push(['kesinHatirlatmaAyari']); window.__kesin = true; },
  tema(t) { window.__kopru.push(['tema', t]); },
  sistemGece() { return window.__sistemGece; },
  surum() { return '1.0.0'; },
};
"""


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def sunucu():
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Sessiz, directory=KOK))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def zaman(y, a, g, s=0, d=0):
    return datetime.datetime(y, a, g, s, d, tzinfo=TR)


def main():
    srv = sunucu()
    hatalar = []
    adim = [0]

    with sync_playwright() as pw:
        tarayici = pw.chromium.launch()
        ctx = tarayici.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                   locale='tr-TR', timezone_id='Europe/Istanbul', has_touch=False)
        sayfa = ctx.new_page()
        sayfa.add_init_script(SAHTE_KOPRU)
        sayfa.on('pageerror', lambda e: hatalar.append('pageerror: ' + str(e)))
        sayfa.on('console', lambda m: hatalar.append('console: ' + m.text) if m.type == 'error' else None)
        sayfa.clock.install(time=zaman(2026, 12, 18, 10, 0))
        sayfa.goto(f'http://127.0.0.1:{PORT}/index.html')

        def resim(ad, tam=True):
            sayfa.wait_for_timeout(450)  # açılış ve renk geçişleri (gerçek zamanla) bitsin
            adim[0] += 1
            sayfa.screenshot(path=os.path.join(CIKTI, f'{adim[0]:02d}-{ad}.png'), full_page=tam)

        def metin(sec):
            return sayfa.locator(sec).inner_text()

        def kopru(ad):
            return [x for x in sayfa.evaluate('window.__kopru') if x[0] == ad]

        def son_hatirlatma():
            h = kopru('hatirlatma')
            assert h, 'telefona hatırlatma gitmedi'
            return h[-1][1]

        def durum():
            return sayfa.evaluate("JSON.parse(localStorage.getItem('kuran.durum.v1'))")

        def bekle(ms=200):
            sayfa.clock.run_for(ms)

        def gun_gec(y, a, g, s=10):
            sayfa.clock.set_system_time(zaman(y, a, g, s, 0))
            sayfa.evaluate('window.kuranOnPlan()')
            bekle(50)

        def tost():
            return metin('#tost')

        # ── 1. İlk açılış: kurulum açık, varsayılanlar ──
        assert sayfa.locator('#kurulum').is_visible(), 'ilk açılışta kurulum açılmalı'
        assert metin('#kurulum-baslik') == 'Okuma planını kur'
        assert sayfa.locator('#diyalog-zemin').is_hidden(), 'yeni kurulumda Yenilikler açılmaz'
        assert sayfa.input_value('#k-bas') == '1'
        assert sayfa.input_value('#k-hedef') == '20'
        assert sayfa.input_value('#k-sayfa') == '1'
        assert sayfa.is_checked('input[name="k-gun"][value="bugun"]')
        assert sayfa.is_checked('#k-hatirlat')
        assert sayfa.input_value('#k-saat') == '20:00'
        assert '39. günde 20 sayfa' in metin('#k-onizleme'), metin('#k-onizleme')
        assert sayfa.get_attribute('[data-hedef-cip="40"]', 'aria-pressed') == 'true'
        resim('kurulum', tam=False)

        # − ile en az yarım sayfa; + ile 1,5 sayfa (kullanıcının örneği): 38. günde 20 sayfa
        bas_kutu = sayfa.locator('#kurulum .adimci').first
        bas_kutu.locator('[data-adim="-1"]').click()
        assert sayfa.input_value('#k-bas') == '0,5'
        assert bas_kutu.locator('[data-adim="-1"]').is_disabled(), 'en az yarım sayfa'
        bas_kutu.locator('[data-adim="1"]').click()
        bas_kutu.locator('[data-adim="1"]').click()
        assert sayfa.input_value('#k-bas') == '1,5'
        o = metin('#k-onizleme')
        assert '38. günde 20 sayfa' in o and '24 Ocak' in o, o
        assert 'İlk gün 1. sayfadan 2. sayfanın ortasına kadar okursun.' in o, o
        assert 'yaklaşık 31 günde biter' in o, o

        # Yazarak: en yakın yarıma yuvarlanır; 86 sayfayı geçemez; başlangıç hedeften büyük olamaz
        sayfa.fill('#k-bas', '1.3')
        sayfa.dispatch_event('#k-bas', 'change')
        assert sayfa.input_value('#k-bas') == '1,5'
        sayfa.fill('#k-hedef', '100')
        sayfa.dispatch_event('#k-hedef', 'change')
        assert sayfa.input_value('#k-hedef') == '86'
        assert sayfa.get_attribute('[data-hedef-cip="172"]', 'aria-pressed') == 'true'
        assert sayfa.locator('#kurulum .adimci').nth(1).locator('[data-adim="1"]').is_disabled(), '86 sayfada + kapalı'
        sayfa.fill('#k-hedef', '1')
        sayfa.dispatch_event('#k-hedef', 'change')
        assert 'Başlangıç miktarı hedeften büyük olamaz.' in metin('#k-onizleme')
        sayfa.click('#k-kaydet')
        assert sayfa.locator('#kurulum').is_visible(), 'hatalı planla kaydedilmez'
        sayfa.fill('#k-sayfa', '605')
        sayfa.dispatch_event('#k-sayfa', 'input')
        sayfa.click('[data-hedef-cip="40"]')
        assert sayfa.input_value('#k-hedef') == '20'
        assert '1 ile 604 arasında' in metin('#k-onizleme')
        sayfa.fill('#k-sayfa', '1')
        sayfa.dispatch_event('#k-sayfa', 'input')
        assert '38. günde 20 sayfa' in metin('#k-onizleme')

        # Basılı tutunca hızlı artar
        arti = sayfa.locator('#kurulum .adimci').nth(1).locator('[data-adim="1"]')
        arti.dispatch_event('pointerdown')
        bekle(420 + 70 * 4 + 10)
        sayfa.dispatch_event('body', 'pointerup')
        assert sayfa.input_value('#k-hedef') == '22,5', sayfa.input_value('#k-hedef')
        sayfa.click('[data-hedef-cip="40"]')
        resim('kurulum-dolu')

        # ── 2. Plan kuruldu: bugün 1,5 sayfa ──
        sayfa.click('#k-kaydet')
        bekle(100)
        assert sayfa.locator('#kurulum').is_hidden()
        k = metin('#kapak')
        assert 'Bugünkü okuman' in k and '1,5' in k, k
        assert '1. sayfa' in k and 'başından' in k and '2. sayfa' in k and 'ortasına kadar' in k, k
        assert 'Gün 1' in k and '1. cüz' in k and 'Hedefe 37 gün' in k, k
        assert 'Plan kuruldu.' in tost()
        assert kopru('bildirimIzniIste'), 'hatırlatma açıkken izin sorulmalı'
        h = son_hatirlatma()
        assert h['acik'] and h['saat'] == '20:00' and h['ilkGun'] == '2026-12-18', h
        assert h['ilkMetin'] == 'Bugün 1,5 sayfa: 1. sayfadan 2. sayfanın ortasına kadar.', h
        assert 'Hatırlatma her gün 20:00' in metin('#sayfa-bugun')
        assert 'Sıradaki: Bugün 20:00' in metin('#sayfa-bugun')
        d = durum()
        assert d['plan'] == {'bas': 3, 'hedef': 40, 'konum': 0, 'gun': '2026-12-18', 'hatimOnce': 0, 'artis': 1}, d['plan']
        assert 'Hedef 20 sayfa' in metin('#ust-yazi')
        assert metin('#hatim-kart').split()[0] == '%0', metin('#hatim-kart')
        resim('bugun')

        # ── 3. Okudum → tamam, yarın 2 sayfa; geri al ──
        sayfa.click('[data-eylem="okudum"]')
        k = metin('#kapak')
        assert 'Bugünkü okuma tamam' in k and '1,5 sayfa okudun' in k, k
        assert '2 sayfa' in k and '2. sayfanın ortasından 4. sayfanın ortasına kadar' in k, k
        assert 'Yarın 2 sayfa' in tost()
        h = son_hatirlatma()
        assert h['ilkGun'] == '2026-12-19', h
        assert h['ilkMetin'] == 'Bugün 2 sayfa: 2. sayfanın ortasından 4. sayfanın ortasına kadar.', h
        assert durum()['kayit'] == {'2026-12-18': 3}
        assert 'Arka arkaya 1 gün' in metin('#seri-kart')
        assert '%0,2' in metin('#hatim-kart'), metin('#hatim-kart')
        resim('bugun-tamam')
        sayfa.click('[data-eylem="geri-al"]')
        assert 'Bugünkü okuman' in metin('#kapak')
        assert durum()['kayit'] == {}
        sayfa.click('[data-eylem="okudum"]')
        assert durum()['kayit'] == {'2026-12-18': 3}

        # ── 4. Ertesi gün: 2 sayfa, kaldığın yerden ──
        gun_gec(2026, 12, 19)
        k = metin('#kapak')
        assert 'Gün 2' in k and '2. sayfa' in k and 'ortasından' in k and '4. sayfa' in k, k
        assert sayfa.locator('#dun-seridi').count() == 0, 'dün işaretliydi'

        # ── 5. 19 Aralık okunmadı; 20 Aralık'ta "dün işaretlenmedi" ──
        gun_gec(2026, 12, 20)
        assert sayfa.locator('#dun-seridi').is_visible()
        assert 'Dün okudum (2 sayfa)' in metin('#dun-seridi')
        assert sayfa.evaluate("document.querySelector('#dun-seridi').nextElementSibling.id") == 'kapak', 'dün sorusu en üstte'
        resim('dun-seridi', tam=False)
        sayfa.click('[data-eylem="dun-okumadim"]')
        assert sayfa.locator('#dun-seridi').count() == 0
        assert durum()['kayit']['2026-12-19'] == 0
        k = metin('#kapak')
        assert 'Gün 3' in k and '2' in k and '2. sayfa' in k, 'okunmayan günün ertesinde miktar artmaz: ' + k
        assert 'Hedefe 36 gün' in k, k

        # ── 6. Eksik okuma: 1 sayfa / 2 ──
        sayfa.click('[data-eylem="miktar"]')
        assert sayfa.locator('#diyalog-zemin').is_visible()
        assert sayfa.input_value('#d-miktar') == '2'
        eksi = sayfa.locator('#diyalog [data-adim="-1"]')
        eksi.click()
        eksi.click()
        assert sayfa.input_value('#d-miktar') == '1'
        assert 'kalan 1 sayfa' in metin('#d-not'), metin('#d-not')
        resim('miktar-diyalogu', tam=False)
        sayfa.click('[data-eylem="miktar-kaydet"]')
        k = metin('#kapak')
        assert 'Bugün 1 / 2 sayfa okudun' in k, k
        assert '3. sayfa' in k and 'ortasından' in k and '4. sayfa' in k and 'ortasına kadar' in k, k
        assert 'Kalanı da okudum' in metin('#sayfa-bugun')
        h = son_hatirlatma()
        assert h['ilkGun'] == '2026-12-20', h
        assert h['ilkMetin'] == 'Bugün kalan 1 sayfa: 3. sayfanın ortasından 4. sayfanın ortasına kadar.', h
        assert h['sonraMetin'] == 'Bugün 2 sayfa: 3. sayfanın ortasından 5. sayfanın ortasına kadar.', h
        resim('bugun-eksik')
        sayfa.click('[data-eylem="okudum"]')
        k = metin('#kapak')
        assert 'Bugünkü okuma tamam' in k and 'YARIN' in k and '2,5 sayfa' in k, k
        assert durum()['kayit']['2026-12-20'] == 4

        # ── 7. Plan sekmesi ──
        sayfa.click('.menu [data-sekme="plan"]')
        p = metin('#sayfa-plan')
        assert 'Okuduğun her günün ertesi günü miktar yarım sayfa artar' in p
        assert '25 Ocak' in p and '(39. gün)' in p, 'bir gün okunmadı: hedef bir gün kaydı\n' + p
        satirlar = sayfa.locator('#plan-tablo tbody tr')
        assert satirlar.nth(0).locator('.durum.tam').count() == 1
        assert satirlar.nth(1).locator('.durum.yok').count() == 1
        assert 'simdi' in (satirlar.nth(2).get_attribute('class') or '')
        assert '2½–4½' in satirlar.nth(2).inner_text(), satirlar.nth(2).inner_text()
        assert sayfa.locator('#plan-tablo .rozet').inner_text() == 'Hedef'
        hedef_satiri = sayfa.locator('#plan-tablo tr', has=sayfa.locator('.rozet'))
        assert '25 Oca' in hedef_satiri.inner_text() and '20' in hedef_satiri.inner_text(), hedef_satiri.inner_text()
        assert 'Sonrası: her gün 20 sayfa.' in p
        assert 'Lally' in p and '66 gün' in p
        resim('plan')

        # ── 8. Ayarlar: hatırlatma, saat, görünüm ──
        sayfa.click('.menu [data-sekme="ayarlar"]')
        a = metin('#sayfa-ayarlar')
        assert "Kur'an Alışkanlığı 1.0.0" in a and 'SRA Atölye' in a and 'Diyanet mushafına göredir (604 sayfa)' in a, a
        sayfa.click('[data-ayar="hatirlat.acik"]')
        assert son_hatirlatma() == {'acik': False}
        assert sayfa.locator('[data-ayar="hatirlat.saat"]').is_disabled()
        sayfa.click('[data-ayar="hatirlat.acik"]')
        sayfa.fill('[data-ayar="hatirlat.saat"]', '21:30')
        sayfa.dispatch_event('[data-ayar="hatirlat.saat"]', 'change')
        h = son_hatirlatma()
        assert h['acik'] and h['saat'] == '21:30', h
        sayfa.click('[data-eylem="hatirlatma-dene"]')
        assert kopru('hatirlatmayiDene')
        # "Alarmlar ve hatırlatıcılar" izni kapalıysa uyarı ve ayar düğmesi
        assert sayfa.locator('#kesin-sira').count() == 0
        sayfa.evaluate('window.__kesin = false')
        sayfa.click('.menu [data-sekme="bugun"]')
        assert '· gecikebilir' in metin('#sayfa-bugun')
        sayfa.click('.menu [data-sekme="ayarlar"]')
        assert 'bir saate kadar geciktirebilir' in metin('#kesin-sira')
        sayfa.click('[data-eylem="kesin-ayar"]')
        assert kopru('kesinHatirlatmaAyari')
        sayfa.evaluate('window.kuranOnPlan()')
        assert sayfa.locator('#kesin-sira').count() == 0, 'izin verilince uyarı kalkar'
        sayfa.click('[data-eylem="tema"][data-tema="gece"]')
        assert sayfa.evaluate('document.body.dataset.tema') == 'gece'
        assert kopru('tema')[-1][1] == 'gece'
        resim('ayarlar-gece')
        sayfa.click('.menu [data-sekme="bugun"]')
        assert 'Hatırlatma her gün 21:30' in metin('#sayfa-bugun')
        resim('bugun-gece')
        sayfa.click('.menu [data-sekme="plan"]')
        resim('plan-gece')
        sayfa.click('.menu [data-sekme="ayarlar"]')
        sayfa.click('[data-eylem="tema"][data-tema="sistem"]')
        assert sayfa.evaluate('document.body.dataset.tema') == 'gunduz'
        sayfa.click('[data-eylem="yenilikler"]')
        assert 'Sürüm 1.0.0' in metin('#diyalog')
        sayfa.click('#diyalog [data-eylem="diyalog-kapat"]')

        # ── 9. Planı değiştir: 600. sayfadan, günde 86 sayfa (en çok); yarın başlar ──
        sayfa.click('#sayfa-ayarlar [data-eylem="kurulum"]')
        assert metin('#kurulum-baslik') == 'Planı değiştir'
        assert sayfa.input_value('#k-bas') == '2,5', 'bugün tamam: yarının miktarı'
        assert sayfa.input_value('#k-sayfa') == '4' and sayfa.is_checked('#k-orta'), 'kalınan yer: 4. sayfanın ortası'
        assert 'yeni plan yarın başlar' in metin('#kurulum-form')
        assert sayfa.locator('input[name="k-gun"]').count() == 0
        sayfa.fill('#k-sayfa', '600')
        sayfa.dispatch_event('#k-sayfa', 'input')
        sayfa.click('#k-orta')
        sayfa.click('[data-hedef-cip="172"]')
        sayfa.fill('#k-bas', '86')
        sayfa.dispatch_event('#k-bas', 'change')
        o = metin('#k-onizleme')
        assert 'Her gün 86 sayfa' in o and '21 Aralık' in o, o
        assert 'yaklaşık 8 günde biter' in o, o
        sayfa.click('#k-kaydet')
        bekle(50)
        k = metin('#kapak')
        assert 'Yarın başlıyor' in k and '86' in k and '600. sayfa' in k and '81. sayfa' in k and 'sonuna kadar' in k, k
        assert 'Bu okumayla hatim tamamlanıyor' in k, k
        assert sayfa.locator('[data-eylem="bugun-basla"]').count() == 0, 'bugün işaretli: bugün başlatılamaz'
        assert durum()['kayit']['2026-12-20'] == 4, 'kayıtlar korunur'
        assert durum()['plan']['gun'] == '2026-12-21'
        h = son_hatirlatma()
        assert h['ilkGun'] == '2026-12-21', h
        resim('plan-degisti')

        # ── 10. Ertesi gün okununca hatim tamamlanır ──
        gun_gec(2026, 12, 21)
        assert 'Hedefte' in metin('#kapak') and '600. sayfa' in metin('#kapak'), metin('#kapak')
        sayfa.click('[data-eylem="okudum"]')
        assert sayfa.locator('#diyalog-zemin').is_visible()
        dy = metin('#diyalog')
        assert 'Hatim tamamlandı' in dy and 'Tamamlanan hatim: 1' in dy, dy
        assert '82. sayfadan 167. sayfanın sonuna kadar' in dy, dy
        resim('hatim', tam=False)
        sayfa.click('#diyalog [data-eylem="diyalog-kapat"]')
        assert 'Hatim tamamlandı. Allah kabul etsin.' in metin('#kapak')
        assert 'Tamamlanan hatim: 1' in metin('#sayfa-bugun')
        assert 'Arka arkaya 2 gün' in metin('#seri-kart'), metin('#seri-kart')
        resim('bugun-hatim')

        # ── 11. Geri tuşu ──
        sayfa.click('.menu [data-sekme="plan"]')
        assert sayfa.evaluate('window.kuranGeri()') is True
        assert sayfa.locator('#sayfa-bugun').is_visible()
        sayfa.click('[data-eylem="miktar"]')
        assert sayfa.evaluate('window.kuranGeri()') is True
        assert sayfa.locator('#diyalog-zemin').is_hidden()
        assert sayfa.evaluate('window.kuranGeri()') is False

        # ── 12. Yeniden açılış: kayıtlar durur; güncellemeden sonra Yenilikler bir kez ──
        sayfa.evaluate("localStorage.setItem('kuran.yenilik', '0.9.0')")
        sayfa.reload()
        bekle(100)
        assert sayfa.locator('#diyalog-zemin').is_visible()
        assert "Kur'an Alışkanlığı güncellendi" in metin('#diyalog')
        sayfa.click('#diyalog [data-eylem="diyalog-kapat"]')
        assert 'Bugünkü okuma tamam' in metin('#kapak')
        sayfa.reload()
        bekle(100)
        assert sayfa.locator('#diyalog-zemin').is_hidden(), 'Yenilikler yalnızca bir kez'

        # ── 13. Planı sil ──
        sayfa.click('.menu [data-sekme="ayarlar"]')
        sayfa.click('[data-eylem="plan-sil"]')
        sayfa.click('[data-eylem="plan-sil-onay"]')
        assert 'Her gün biraz daha' in metin('#sayfa-bugun')
        d = durum()
        assert d['plan'] is None and d['kayit'] == {}
        assert son_hatirlatma() == {'acik': False}
        resim('bos')

        # ── 14. Örnek veri (emülatör denemesinin kullandığı) ──
        sayfa.evaluate("window.kuranDeneme('ornek')")
        k = metin('#kapak')
        assert 'Gün 10' in k and '5' in k and '25. sayfa' in k and '29. sayfa' in k, k
        assert 'Arka arkaya 4 gün' in metin('#seri-kart'), metin('#seri-kart')
        resim('ornek')

        assert not hatalar, 'Sayfa hataları:\n' + '\n'.join(hatalar)
        tarayici.close()
    srv.shutdown()
    print('Ekran denemesi geçti; görüntüler: ' + CIKTI)


if __name__ == '__main__':
    main()
