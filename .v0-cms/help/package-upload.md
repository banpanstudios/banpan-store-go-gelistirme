---
title: Uygulama paketini güvenli biçimde yükleme
description: MSIX veya PWA ZIP paketini hazırlama, tarayıcıda imzalama ve yükleme sırasında karşılaşılan durumlar.
date: '2026-12-24'
status: published
tags: [paket, yükleme, MSIX, PWA, imza]
category: yayınlama
readTime: 7
featured: true
---

## Başlamadan önce

Yayıncı olarak oturum açmış, e-posta adresini doğrulamış ve iki adımlı doğrulamayı etkinleştirmiş olmalısın. Geliştirici ayarlarında Ed25519 anahtar çifti oluştur. Özel anahtar şifreli yedek dosyası olarak kendi cihazında kalır; yükleme sırasında bu dosyayı ve belirlediğin parolayı tarayıcıda kullanırsın. Özel anahtarını Lisa'ya, destek ekibine veya başka bir kişiye gönderme.

## Desteklenen paket türleri

- **MSIX:** Windows uygulama paketinin MSIX biçiminde olması gerekir.
- **PWA ZIP:** Arşivin kökünde `index.html`, web uygulaması manifesti ve service worker bulunmalıdır. Paket doğrulama dosyası da arşivin beklenen kök yolunda yer almalıdır.
- Dosya boyutu en fazla 250 MB olabilir. Dosya uzantısı `.msix` veya `.zip` olmalıdır.
- Paket adı 2–100 karakter arasında olmalı; harf, rakam, nokta, alt çizgi ve tire kullan.
- Sürümü `1.2.3` biçiminde yaz. İsteğe bağlı ön sürüm etiketi ekleyebilirsin.

## Yükleme adımları

1. **Uygulama bilgilerini gir:** Ad, sürüm, kategori ve en az 10 karakterlik açıklamayı tamamla.
2. **Paketi seç:** Yüklediğin dosyanın doğru sürüm ve hedef uygulamaya ait olduğunu kontrol et.
3. **Anahtarla imzala:** Şifreli yedeği seç ve parolayı gir. İmzalama tarayıcıda yapılır; özel anahtar sunucuya gönderilmez.
4. **Yüklemeyi izle:** İlerleme göstergesi aktarımın yüzde durumunu verir. Yükleme bitince sunucu dosya biçimini, dosya bütünlüğünü ve imzayı doğrular.
5. **Taslağı incele:** Uygulaman yayıncı panelindeki uygulamalarına eklenir. Bu, başvurunun henüz gönderildiği anlamına gelmez.
6. **Yayın başvurusunu gönder:** Gizlilik politikası, izinler, destek bilgileri ve diğer açıklamaları tamamlayıp başvuruyu ilet.

## Güvenli kullanım notları

İmzalama parolasını ve özel anahtarı proje açıklamalarına, forma yazılan serbest metne veya destek mesajına ekleme. Yalnızca kendi hesabına ait paketi yükle. Yükleme sırasında sayfayı kapatman aktarımı kesebilir; işlem tamamlanmadan aynı dosyayı tekrar yüklemek yerine önce uygulamalar listendeki güncel durumu kontrol et.
