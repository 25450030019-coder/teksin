# Teksin Nasıl Giderim — prototip

## Bilgisayarında dene (Mac)
```
cd teksin-prototip
python3 -m http.server 8000
```
Tarayıcıda http://localhost:8000 aç. (Dosyaya çift tıklama çalışmaz, veri yüklenemez.)
Yapay zeka kapalıyken yerel kurallarla çalışır. Koordinat bulmak için: http://localhost:8000/?debug

## İnternete koy + yapay zekayı aç (Vercel)
1. Klasörü GitHub'a yükle (`.env` yüklenmez, `.gitignore`'da).
2. vercel.com'da hesap aç → Add New Project → o depoyu seç → Deploy.
3. Project → Settings → Environment Variables → `ANTHROPIC_API_KEY` = Console'dan aldığın anahtar. Sonra Redeploy.
4. Siteyi aç: "mersin üni" ya da "taşucundan şehir hastanesine gitmek istiyorum" yaz.

Model varsayılanı `claude-haiku-5-5`; `CLAUDE_MODEL` değişkeniyle değişir. Güncel adı ve fiyatı docs.claude.com'dan kontrol et.

## Veriyi değiştirme
Tüm durak, hat ve yerler `data.json`. Koordinatlar yaklaşık örnektir, gerçeğiyle değiştir.

## Notlar
- Harita karoları OpenStreetMap'ten gelir (ücretsiz, kullanım politikası var). Yoğun kullanımda kendi karo sağlayıcını kullan.
- Konum ve sesli komut yalnızca https veya localhost'ta çalışır. Ses için tarayıcı Chrome/Safari olmalı.
