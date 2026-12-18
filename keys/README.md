# Deneme imza anahtarı

`deneme-anahtari.p12` (şifre: `kuran-deneme`, takma ad: `kuran`) Kur'an Alışkanlığı'nın APK'larını imzalar. Gizli değildir.
Her sürüm aynı anahtarla imzalandığı için yeni sürüm eskisinin üstüne kurulur, okuma kayıtları silinmez.
Bu dosya silinir ya da değiştirilirse yeni APK eskisinin üstüne kurulamaz; bu yüzden depoda saklanır.

Sertifikanın SHA-256 parmak izi:
`23:C2:9C:9B:8D:4E:AC:BD:3C:23:66:F8:A3:28:0C:A3:B6:2F:17:C0:1B:9B:B7:0F:A9:08:5D:0F:55:AF:52:B4`

Aynı parmak izi `parmak-izi.txt` dosyasında da durur; GitHub'daki derleme her APK'nın bu anahtarla imzalandığını
`apksigner` ile denetler, tutmazsa derleme durur.

Google Play'e yüklenecek paket bu anahtarla değil, ayrı tutulan gizli bir yükleme anahtarıyla imzalanacak. O anahtar bu depoya konmaz.
