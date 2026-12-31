# Narin İçin Özel 2027 Yılbaşı Oyun Sitesi

Mavi, lacivert, beyaz ve hafif altın tonlarda; **Lilium çiçekleri**, yılbaşı müziği, voleybol ve sürprizlerle tasarlanmış tamamen statik, 7 mini oyunlu 2027 yılbaşı kutlama sitesi.

## Özellikler

1. **Gizli Lilium Çiçekleri**: Alacakaranlık bahçesinde daha yoğun dekorasyon ve yaprakların arkasına gizlenmiş **12 Lilium çiçeği**.
2. **Yılbaşı Ritim Oyunu**: Public-domain **Jingle Bells** melodisiyle tam senkronize akan notalar, prova bölümü, hızlı nakarat, duraklatma ve canlı ses seviyesi ayarı (**hedef: 2.000 puan**).
3. **Gizemli Kutular**: Her biri farklı tasarıma ve açılma animasyonuna sahip **9 sürpriz kutu** (**7 açılış gerekli**, sadece 2 nadir ödül).
4. **Balon Patlatma**: 50 saniyelik refleks oyunu; **7 farklı balon ve bonus hedef** (yıldız, altın, voleybol topu dahil, **hedef: 400 puan**).
5. **Doğru Kapıyı Bul**: Daha düşündürücü ipuçları ve yanlış seçimde ek yönlendirmelerle ilerleyen **5 aşamalı gizemli oda bulmacası**.
6. **Hafıza Kartları**: 10 özgün temalı **20 kartlık** (mobil `4×5`, masaüstü `5×4`) 3D eşleştirme oyunu ve final öncesi hatırlatma ipucu.
7. **Gizli Final Şifresi**: İlk dört görevden toplanan rakamlarla (`Şifre Koleksiyonu`) açılan süslü çift kanatlı final kapısı ve ardından havai fişekli yılbaşı kutlaması.

- **Şifre Koleksiyonu & Kalıcılık**: İlk 4 görevin her biri tamamlandığında gizli rakam özel bir ödül ekranıyla koleksiyona tekil olarak eklenir ve `localStorage` ile korunur (tekrar oynandığında çift eklenmez).
- **Sesler**: Harici ses dosyası gerektirmez; tarayıcı içi Web Audio API ile üretilen özgün zil, kızak zili ve efekt sesleri.
- **Uyumluluk**: Bilgisayarda fare/klavye, telefonda dokunmatik kontrollerle sorunsuz çalışır. Backend veya API anahtarı gerektirmez.

## Yerel Olarak Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` (veya Vite tarafından belirtilen adres) açılır.

## GitHub Pages Üzerinde Yayınlama

Proje `vite.config.ts` içinde `base: './'` ayarı ile yapılandırıldığı için göreceli dosya yolları kullanır ve GitHub Pages üzerinde alt klasör dahil sorunsuz çalışır.

1. Üretim paketini oluştur:
   ```bash
   npm run build
   ```
2. Oluşan **`dist/`** klasörünün içeriğini GitHub deposuna yükle (veya GitHub Actions ile `dist/` klasörünü Pages'e yayınla).
3. GitHub deponda **Settings → Pages** bölümüne git.
4. **Source** olarak yayınladığın branch / klasörü (veya **GitHub Actions**) seç ve **Save** de.
5. Birkaç dakika içinde siten `https://<kullanici-adi>.github.io/<depo-adi>/` adresinde yayına girer.

## Not

İlerlemeyi sıfırlamak için uygulama içindeki **Ayarlar → Tüm İlerlemeyi Sıfırla** seçeneğini kullanabilirsin.
