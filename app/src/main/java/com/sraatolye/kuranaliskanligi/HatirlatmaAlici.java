package com.sraatolye.kuranaliskanligi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Hatırlatma vakti gelince bildirimi gösterir (Hatirlatici.caldi).
 * Telefon açılınca, uygulama güncellenince, saat ya da saat dilimi değişince hatırlatmayı yeniden kurar.
 */
public class HatirlatmaAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String eylem = i == null ? null : i.getAction();
        if (Hatirlatici.EYLEM.equals(eylem)) {
            Hatirlatici.caldi(c, i);
        } else {
            Hatirlatici.planla(c);
        }
    }
}
