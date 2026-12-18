#!/usr/bin/env bash
# Kur'an Alışkanlığı'nı Android emülatöründe dener (GitHub'daki "Android APK" iş akışının "dene" adımı çalıştırır):
# deneme paketini kurar, ilk açılışı (kurulum) görüntüler, örnek planla sekmeleri açar, günlük hatırlatmanın
# kurulduğunu, deneme bildirimini, hatırlatma vaktinde okunacak sayfaların yazdığını ve okuma işaretlenince
# bildirimin kalktığını denetler.
# Sonuçlar ekran/ klasörüne yazılır; ekran/ozet.txt kısa özettir. Bir şey yanlışsa çıkış kodu 1 olur.
set -u
P=com.sraatolye.kuranaliskanligi
mkdir -p ekran
OZET=ekran/ozet.txt
: > "$OZET"
hata=0
yaz() { echo "$*" | tee -a "$OZET"; }
resim() { adb exec-out screencap -p > "ekran/$1.png"; }
ac() { adb shell am start -W -n "$P/.MainActivity" --es deneme "$1" > /dev/null 2>&1; sleep "${2:-3}"; }
# Uygulamanın gösterdiği bildirimler (yazılarıyla birlikte).
bildirimler() { adb shell dumpsys notification --noredact | tr -d '\r' | grep -A60 "pkg=$P" > ekran/bildirimler.txt; cat ekran/bildirimler.txt; }
bildirim_var() { bildirimler | grep -q "okuma_hatirlatmasi"; }
# Telefona kurulan hatırlatma alarmı sayısı.
hatirlatma_alarmi() { adb shell dumpsys alarm | tr -d '\r' | grep -c "$P.HATIRLAT"; }

APK=$(ls out/Kuran-Aliskanligi-*-deneme.apk 2>/dev/null | head -1)
if [ -z "$APK" ]; then yaz "Deneme APK'sı bulunamadı"; exit 1; fi
yaz "APK: $APK"
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard > /dev/null 2>&1
adb shell svc power stayon true
adb shell settings put system screen_off_timeout 600000
if ! adb install -r -g "$APK" >> "$OZET" 2>&1; then yaz "KURULAMADI"; exit 1; fi
yaz "Bildirim izni: $(adb shell dumpsys package $P | tr -d '\r' | grep -m1 'POST_NOTIFICATIONS' | sed 's/^ *//')"
adb logcat -c

# 1) İlk açılış: kurulum ekranı açılmalı
adb shell am start -W -n "$P/.MainActivity" > /dev/null 2>&1
sleep 12
resim 01-kurulum

# 2) Örnek planla sekmeler (10. gün: 5 sayfa, 25. sayfadan 29. sayfanın sonuna kadar)
ac ornek 6
resim 02-bugun
ac sekme:plan; resim 03-plan
ac sekme:ayarlar; resim 04-ayarlar
ac gece 2; ac sekme:bugun 3; resim 05-bugun-gece
ac sistem 2

# 3) Günlük hatırlatma telefona kuruldu mu?
sleep 2
adb shell dumpsys alarm | tr -d '\r' | grep -B3 -A14 "$P.HATIRLAT" > ekran/alarm.txt
N=$(hatirlatma_alarmi)
if [ "$N" -ge 1 ]; then yaz "Hatırlatma kuruldu: evet"; else yaz "Hatırlatma kuruldu: HAYIR"; hata=1; fi
yaz "Tam vakit izni: $(adb shell appops get $P SCHEDULE_EXACT_ALARM 2>&1 | tr -d '\r')"

# 3b) "Alarmlar ve hatırlatıcılar" izni verilince hatırlatma tam vaktinde kurulmalı
adb shell appops set $P SCHEDULE_EXACT_ALARM allow
ac sistem 3
adb shell dumpsys alarm | tr -d '\r' | grep -B3 -A14 "$P.HATIRLAT" > ekran/alarm-tam.txt
# Hatırlatma alarmının hemen altındaki satır: "type=RTC_WAKEUP origWhen=… window=0 exactAllowReason=permission"
if grep -A1 "$P.HATIRLAT" ekran/alarm-tam.txt | grep -Eq "window=0 |exactAllowReason=permission"; then yaz "İzinle tam vaktinde kuruldu: evet"; else yaz "İzinle tam vaktinde kuruldu: HAYIR"; hata=1; fi
resim 04b-bugun-tam-vakit

# 4) Deneme bildirimi (3 saniye sonra)
ac hatirlat 8
if bildirim_var; then yaz "Deneme bildirimi: evet"; else yaz "Deneme bildirimi: HAYIR"; hata=1; fi
adb shell cmd statusbar expand-notifications > /dev/null 2>&1
sleep 2
resim 06-bildirim
adb shell cmd statusbar collapse > /dev/null 2>&1
sleep 1

# 5) Hatırlatma vakti: bugünün okunacak sayfaları yazmalı, sıradaki gün kurulmalı
ac vakit 3
if bildirimler | grep -q "25. sayfadan 29"; then yaz "Hatırlatma yazısı (okunacak sayfalar): doğru"; else yaz "Hatırlatma yazısı: YANLIŞ"; hata=1; fi
if bildirimler | grep -q "(deneme)"; then yaz "Hatırlatma vakti bildirimi: HAYIR (deneme bildirimi duruyor)"; hata=1; else yaz "Hatırlatma vakti bildirimi: evet"; fi
N=$(hatirlatma_alarmi)
if [ "$N" -ge 1 ]; then yaz "Sıradaki gün kuruldu: evet"; else yaz "Sıradaki gün kuruldu: HAYIR"; hata=1; fi

# 6) Okuma işaretlenince bildirim kalkmalı
ac okudum 4
resim 07-bugun-okundu
if bildirim_var; then yaz "Okununca bildirim kalktı: HAYIR"; hata=1; else yaz "Okununca bildirim kalktı: evet"; fi
N=$(hatirlatma_alarmi)
if [ "$N" -ge 1 ]; then yaz "Yarının hatırlatması kurulu: evet"; else yaz "Yarının hatırlatması kurulu: HAYIR"; hata=1; fi

# 7) Çökme ve sayfa hataları (yalnızca bu uygulamanınkiler)
adb logcat -d -b crash > ekran/cokme-hepsi.txt
grep -E -A30 "Process: com\.sraatolye\.kuranaliskanligi|>>> com\.sraatolye\.kuranaliskanligi|Cmdline: com\.sraatolye\.kuranaliskanligi" ekran/cokme-hepsi.txt > ekran/cokme.txt
if [ -s ekran/cokme.txt ]; then yaz "ÇÖKME VAR"; hata=1; else yaz "Çökme: yok"; fi
adb logcat -d -s KuranSayfa:V KuranHatirlatma:V > ekran/uygulama-sayfa-log.txt
if grep -q "ERROR:" ekran/uygulama-sayfa-log.txt; then yaz "Sayfa hatası: VAR"; hata=1; else yaz "Sayfa hatası: yok"; fi
PID=$(adb shell pidof $P | tr -d '\r')
if [ -n "$PID" ]; then
  adb logcat -d --pid="$PID" > ekran/uygulama-log.txt
  grep -E "net::ERR|Uncaught" ekran/uygulama-log.txt > ekran/web-hata.txt
  if [ -s ekran/web-hata.txt ]; then yaz "Web hatası: VAR"; hata=1; else yaz "Web hatası: yok"; fi
fi

yaz "Sonuç: $([ $hata -eq 0 ] && echo GEÇTİ || echo BAŞARISIZ)"
exit $hata
