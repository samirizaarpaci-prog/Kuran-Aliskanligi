package com.sraatolye.kuranaliskanligi;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Günlük okuma hatırlatması.
 *
 * Sayfa (index.html) her değişiklikte şunu gönderir:
 * { acik, saat: "SS:DD", baslik, ilkGun: "YYYY-AA-GG", ilkMetin, sonraMetin }.
 * Hatırlatma ilkGun'den başlayarak her gün aynı saatte gelir. İlk gün ilkMetin, sonraki günler sonraMetin gösterilir:
 * arada yeni bir okuma işaretlenmezse doğru olan yazı budur (okunmayan günün ertesinde miktar artmaz, yer değişmez).
 * Okuma işaretlenince sayfa yenisini gönderir. O günün okuması bitince ilkGun yarına geçer: o gün hatırlatma gelmez,
 * gösterilmiş bildirim de kalkar. Bir gün gösterilince sıradaki gün kurulur.
 * Telefon açılınca, uygulama güncellenince, saat ya da saat dilimi değişince HatirlatmaAlici yeniden kurar.
 */
final class Hatirlatici {
    static final String EYLEM = "com.sraatolye.kuranaliskanligi.HATIRLAT";
    static final String KANAL = "okuma_hatirlatmasi";
    static final int NO = 1;

    private static final int KOD = 11;
    private static final int KOD_AC = 21;
    private static final String ETIKET = "KuranHatirlatma";
    private static final String VARSAYILAN_BASLIK = "Kur'an okuma vakti";
    private static final int VURGU = 0xFF1D6A4E;
    private static final DateTimeFormatter GUN = DateTimeFormatter.ISO_LOCAL_DATE; // YYYY-AA-GG

    private Hatirlatici() {
    }

    static SharedPreferences depo(Context c) {
        return c.getSharedPreferences("hatirlatma", Context.MODE_PRIVATE);
    }

    /** Sayfadan gelen hatırlatmayı saklar ve kurar. */
    static synchronized void kaydet(Context c, String json) {
        JSONObject z;
        try {
            z = new JSONObject(json);
        } catch (JSONException e) {
            Log.w(ETIKET, "Bozuk hatırlatma geldi", e);
            return;
        }
        boolean acik = z.optBoolean("acik", false);
        depo(c).edit()
                .putBoolean("acik", acik)
                .putString("saat", z.optString("saat", ""))
                .putString("baslik", z.optString("baslik", VARSAYILAN_BASLIK))
                .putString("ilkGun", z.optString("ilkGun", ""))
                .putString("ilkMetin", z.optString("ilkMetin", ""))
                .putString("sonraMetin", z.optString("sonraMetin", ""))
                .apply();
        // Hatırlatma kapandıysa ya da bugünkü okuma bittiyse (ilk gün yarın ya da sonra) gösterilen bildirim kalkar.
        LocalDate ilk = gunOku(z.optString("ilkGun", ""));
        if (!acik || (ilk != null && ilk.isAfter(LocalDate.now()))) bildirimiKaldir(c);
        planla(c);
    }

    /** Sıradaki hatırlatmayı kurar; kapalıysa kurulu olanı kaldırır. */
    static synchronized void planla(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        SharedPreferences d = depo(c);
        PendingIntent eski = niyet(c, null, PendingIntent.FLAG_NO_CREATE);
        if (eski != null) {
            am.cancel(eski);
            eski.cancel();
        }
        SharedPreferences.Editor e = d.edit().remove("sonraki");
        LocalTime saat = saatOku(d.getString("saat", ""));
        if (!d.getBoolean("acik", false) || saat == null) {
            e.apply();
            return;
        }
        ZoneId bolge = ZoneId.systemDefault();
        ZonedDateTime simdi = ZonedDateTime.now(bolge);
        LocalDate gun = simdi.toLocalDate();
        LocalDate ilk = gunOku(d.getString("ilkGun", ""));
        if (ilk != null && ilk.isAfter(gun)) gun = ilk;
        // Bir günün hatırlatması bir kez gelir (saat sonradan değişse de).
        LocalDate gosterilen = gunOku(d.getString("gosterilen", ""));
        if (gosterilen != null && !gosterilen.isBefore(gun)) gun = gosterilen.plusDays(1);
        ZonedDateTime t = gun.atTime(saat).atZone(bolge);
        if (!t.isAfter(simdi)) {
            gun = gun.plusDays(1);
            t = gun.atTime(saat).atZone(bolge);
        }
        PendingIntent pi = niyet(c, gun.format(GUN), PendingIntent.FLAG_UPDATE_CURRENT);
        long ms = t.toInstant().toEpochMilli();
        try {
            if (kesinVar(c)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
            } else {
                // İzin yoksa telefon hatırlatmayı bir saate kadar geciktirebilir.
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
            }
            e.putString("sonraki", gun.format(GUN) + " " + saatYaz(saat));
        } catch (SecurityException ex) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
            e.putString("sonraki", gun.format(GUN) + " " + saatYaz(saat));
        } catch (RuntimeException ex) {
            Log.w(ETIKET, "Hatırlatma kurulamadı", ex);
        }
        e.apply();
    }

    /** Hatırlatma tam vaktinde kurulabilir mi? ("Alarmlar ve hatırlatıcılar" izni; Android 12 öncesinde hep evet.) */
    static boolean kesinVar(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    /** Hatırlatma vakti geldi: o günün yazısını gösterir, sıradaki günü kurar. */
    static synchronized void caldi(Context c, Intent i) {
        SharedPreferences d = depo(c);
        if (!d.getBoolean("acik", false)) return;
        LocalDate g = gunOku(i == null ? null : i.getStringExtra("gun"));
        if (g == null) g = LocalDate.now();
        LocalDate ilk = gunOku(d.getString("ilkGun", ""));
        if (ilk != null && g.isBefore(ilk)) { // o günün okuması bu arada bitmiş
            planla(c);
            return;
        }
        d.edit().putString("gosterilen", g.format(GUN)).apply();
        String metin = metinOf(d, g);
        if (!metin.isEmpty()) goster(c, d.getString("baslik", VARSAYILAN_BASLIK), metin);
        planla(c);
    }

    /** Yalnızca deneme paketinde: bugünün hatırlatma vakti gelmiş gibi davranır (emülatör denemesi). */
    static void vaktiGeldi(Context c) {
        caldi(c, new Intent(c, HatirlatmaAlici.class).setAction(EYLEM).putExtra("gun", LocalDate.now().format(GUN)));
    }

    /** Birkaç saniye sonra deneme bildirimi (uygulama açıkken denenir; alarm gerekmez). */
    static void deneme(Context c, int saniye) {
        final Context ac = c.getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            SharedPreferences d = depo(ac);
            String metin = metinOf(d, LocalDate.now());
            if (metin.isEmpty()) metin = "Hatırlatma her gün bu saatte böyle gelecek.";
            goster(ac, d.getString("baslik", VARSAYILAN_BASLIK) + " (deneme)", metin);
        }, Math.max(1, saniye) * 1000L);
    }

    /** O günün yazısı: ilk gün ilkMetin, sonrakiler sonraMetin. */
    private static String metinOf(SharedPreferences d, LocalDate g) {
        LocalDate ilk = gunOku(d.getString("ilkGun", ""));
        if (ilk == null || !g.isAfter(ilk)) return d.getString("ilkMetin", "");
        return d.getString("sonraMetin", "");
    }

    private static void goster(Context c, String baslik, String metin) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !bildirimVar(c)) return;
        kanalKur(c);
        Intent ac = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent dokun = PendingIntent.getActivity(c, KOD_AC, ac, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, KANAL)
                .setSmallIcon(R.drawable.ic_bildirim)
                .setColor(VURGU)
                .setContentTitle(baslik)
                .setContentText(metin)
                .setStyle(new Notification.BigTextStyle().bigText(metin))
                .setContentIntent(dokun)
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setShowWhen(true)
                .build();
        try {
            nm.notify(NO, n);
        } catch (SecurityException e) {
            Log.w(ETIKET, "Bildirim izni yok", e);
        }
    }

    static void bildirimiKaldir(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NO);
    }

    static void kanalKur(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel k = new NotificationChannel(KANAL, "Okuma hatırlatması", NotificationManager.IMPORTANCE_HIGH);
        k.setDescription("Her gün seçtiğin saatte okuyacağın sayfaları söyler.");
        nm.createNotificationChannel(k);
    }

    static boolean bildirimVar(Context c) {
        if (Build.VERSION.SDK_INT >= 33
                && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm == null || nm.areNotificationsEnabled();
    }

    private static PendingIntent niyet(Context c, String gun, int bayrak) {
        Intent i = new Intent(c, HatirlatmaAlici.class).setAction(EYLEM);
        if (gun != null) i.putExtra("gun", gun);
        return PendingIntent.getBroadcast(c, KOD, i, bayrak | PendingIntent.FLAG_IMMUTABLE);
    }

    // ───────────── Gün ve saat yazıları ─────────────

    /** "YYYY-AA-GG" → gün; bozuksa null. */
    static LocalDate gunOku(String s) {
        if (s == null || s.length() != 10) return null;
        try {
            return LocalDate.parse(s, GUN);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** "SS:DD" → saat; bozuksa null. */
    static LocalTime saatOku(String s) {
        if (s == null) return null;
        String[] p = s.trim().split(":");
        if (p.length != 2) return null;
        try {
            int h = Integer.parseInt(p[0]);
            int m = Integer.parseInt(p[1]);
            if (h < 0 || h > 23 || m < 0 || m > 59) return null;
            return LocalTime.of(h, m);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static String saatYaz(LocalTime t) {
        return String.format(Locale.ROOT, "%02d:%02d", t.getHour(), t.getMinute());
    }
}
