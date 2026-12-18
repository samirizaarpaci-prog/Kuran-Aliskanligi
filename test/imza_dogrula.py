"""APK imzasını (APK Signature Scheme v2) apksigner olmadan doğrular.

Kullanım: python3 test/imza_dogrula.py PAKET.apk [keys/parmak-izi.txt]
- APK'nın içeriğinin özetini (1 MB'lık parçalar) yeniden hesaplar ve imzalı özetle karşılaştırır,
- imzalı veriyi APK'daki açık anahtarla doğrular,
- imzalayan sertifikanın SHA-256 parmak izini keys/parmak-izi.txt ile karşılaştırır.
Hepsi tutarsa "İMZA TAMAM" yazar ve 0 ile çıkar; tutmazsa hatayı yazar ve 1 ile çıkar.
"""
import hashlib
import os
import struct
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat, load_der_public_key

V2_KIMLIK = 0x7109871A
SIHIR = b'APK Sig Block 42'
PARCA = 1024 * 1024
# İmza türleri: (özet algoritması, imza doğrulayıcı)
TURLER = {
    0x0101: ('sha256', 'pss'), 0x0102: ('sha512', 'pss'),
    0x0103: ('sha256', 'pkcs1'), 0x0104: ('sha512', 'pkcs1'),
    0x0201: ('sha256', 'ecdsa'), 0x0202: ('sha512', 'ecdsa'),
}


def uzunluklu(veri, i):
    n = struct.unpack_from('<I', veri, i)[0]
    return veri[i + 4:i + 4 + n], i + 4 + n


def dizi(veri):
    ogeler, i = [], 0
    while i < len(veri):
        o, i = uzunluklu(veri, i)
        ogeler.append(o)
    return ogeler


def ozet_hesapla(bolumler, algoritma):
    h = getattr(hashlib, algoritma)
    parca_ozetleri = []
    for b in bolumler:
        for k in range(0, len(b), PARCA):
            p = b[k:k + PARCA]
            parca_ozetleri.append(h(b'\xa5' + struct.pack('<I', len(p)) + p).digest())
    return h(b'\x5a' + struct.pack('<I', len(parca_ozetleri)) + b''.join(parca_ozetleri)).digest()


def dogrula(yol, beklenen):
    veri = open(yol, 'rb').read()
    eocd = veri.rfind(b'PK\x05\x06', max(0, len(veri) - 65557))
    if eocd < 0:
        return 'ZIP sonu bulunamadı'
    cd = struct.unpack_from('<I', veri, eocd + 16)[0]
    if veri[cd - 16:cd] != SIHIR:
        return 'APK imza bloğu yok (v2 imzası yok)'
    boyut = struct.unpack_from('<Q', veri, cd - 24)[0]
    blok_bas = cd - (boyut + 8)
    if struct.unpack_from('<Q', veri, blok_bas)[0] != boyut:
        return 'APK imza bloğu bozuk'
    i, son, v2 = blok_bas + 8, cd - 24, None
    while i < son:
        n = struct.unpack_from('<Q', veri, i)[0]
        kimlik = struct.unpack_from('<I', veri, i + 8)[0]
        if kimlik == V2_KIMLIK:
            v2 = veri[i + 12:i + 8 + n]
        i += 8 + n
    if v2 is None:
        return 'v2 imzası yok'
    # Özet hesaplanırken EOCD'deki merkez dizin konumu imza bloğunun başı yazılır.
    eocd_kopya = bytearray(veri[eocd:])
    struct.pack_into('<I', eocd_kopya, 16, blok_bas)
    bolumler = [veri[:blok_bas], veri[cd:eocd], bytes(eocd_kopya)]
    imzacilar, _ = uzunluklu(v2, 0)
    parmak_izleri = []
    for imzaci in dizi(imzacilar):
        imzali, j = uzunluklu(imzaci, 0)
        imzalar, j = uzunluklu(imzaci, j)
        acik_anahtar, _ = uzunluklu(imzaci, j)
        ozetler_ham, k = uzunluklu(imzali, 0)
        sertifikalar_ham, k = uzunluklu(imzali, k)
        ozetler = {}
        for o in dizi(ozetler_ham):
            tur = struct.unpack_from('<I', o, 0)[0]
            ozetler[tur], _ = uzunluklu(o, 4)
        anahtar = load_der_public_key(acik_anahtar)
        dogrulanan = 0
        for s in dizi(imzalar):
            tur = struct.unpack_from('<I', s, 0)[0]
            imza, _ = uzunluklu(s, 4)
            if tur not in TURLER:
                continue
            alg, yontem = TURLER[tur]
            h = hashes.SHA256() if alg == 'sha256' else hashes.SHA512()
            if yontem == 'pkcs1' and isinstance(anahtar, rsa.RSAPublicKey):
                anahtar.verify(imza, imzali, padding.PKCS1v15(), h)
            elif yontem == 'pss' and isinstance(anahtar, rsa.RSAPublicKey):
                anahtar.verify(imza, imzali, padding.PSS(padding.MGF1(h), h.digest_size), h)
            elif yontem == 'ecdsa' and isinstance(anahtar, ec.EllipticCurvePublicKey):
                anahtar.verify(imza, imzali, ec.ECDSA(h))
            else:
                return 'imza türü ile anahtar uyuşmuyor'
            if ozetler.get(tur) != ozet_hesapla(bolumler, alg):
                return 'APK içeriği imzalı özetle tutmuyor'
            dogrulanan += 1
        if not dogrulanan:
            return 'desteklenen imza bulunamadı'
        sertifika_der = dizi(sertifikalar_ham)[0]
        sertifika = x509.load_der_x509_certificate(sertifika_der)
        if sertifika.public_key().public_bytes(Encoding.DER, PublicFormat.SubjectPublicKeyInfo) != acik_anahtar:
            return 'sertifikadaki anahtar imzadaki anahtarla aynı değil'
        parmak_izleri.append(hashlib.sha256(sertifika_der).hexdigest())
    print('İmzalayan sertifika SHA-256: ' + ', '.join(parmak_izleri))
    if beklenen and beklenen not in parmak_izleri:
        return 'imzalayan anahtar beklenen anahtar değil (beklenen ' + beklenen + ')'
    return ''


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    yol = sys.argv[1]
    izi = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'keys', 'parmak-izi.txt')
    beklenen = open(izi).read().strip().replace(':', '').lower() if os.path.exists(izi) else ''
    try:
        hata = dogrula(yol, beklenen)
    except Exception as e:  # imza doğrulanamadı (cryptography InvalidSignature vb.)
        hata = 'doğrulama hatası: ' + (type(e).__name__ + ' ' + str(e)).strip()
    if hata:
        print('İMZA HATALI: ' + hata)
        sys.exit(1)
    print('İMZA TAMAM: ' + os.path.basename(yol))


if __name__ == '__main__':
    main()
