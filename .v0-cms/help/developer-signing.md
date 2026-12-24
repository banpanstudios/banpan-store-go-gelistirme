---
title: Geliştirici imza anahtarını oluşturma ve koruma
description: Ed25519 anahtar çiftini kurma, paket imzalama, yedekleme ve anahtar kaybı durumunda güvenli adımlar.
date: '2026-12-24'
status: published
tags: [geliştirici, Ed25519, imza, güvenlik, anahtar]
category: güvenlik-crex
readTime: 6
featured: false
---

## Anahtar ne işe yarar?

Ed25519 imzası, yüklediğin paketin ilgili geliştirici anahtarıyla imzalandığını ve dosyanın imzadan sonra değiştirilmediğini doğrulamaya yardımcı olur. Açık anahtar doğrulama için kullanılır; özel anahtar ise imza üretme yetkisi verir ve gizli tutulmalıdır.

## Kurulum

1. Doğrulanmış hesabınla **Geliştirici ayarları** sayfasını aç.
2. Anahtar oluşturma adımını tamamla ve güçlü, benzersiz bir parola belirle.
3. Şifreli özel anahtar yedeğini güvenli bir parola yöneticisi veya şifreli çevrimdışı yedekte sakla.
4. Dosyanın açılabildiğini ve parolayı hatırladığını kontrol et. Yedeği e-posta, sohbet veya paylaşımlı klasör üzerinden başkalarına gönderme.
5. Paket gönderirken imzalama işlemini tarayıcıda başlat; yalnızca açık anahtar sunucu tarafında kayıtlı kalır.

## Anahtar dosyası ve parola

Yedek dosyası seçme alanı özel anahtar dosyasını tarayıcıda okumak içindir. Parola da anahtarı açıp imzalamak için tarayıcıda kullanılır. Hiçbir destek çalışanı veya Lisa bu parolayı istememelidir. Beklenmedik bir parola isteği görürsen işlemi durdur.

## Hata alırsan

- Parolanın anahtar oluştururken belirlediğin parola olduğunu doğrula.
- Doğru geliştirici hesabına ait yedeği seçtiğinden emin ol.
- Anahtar dosyasının eksiksiz indirildiğini ve değiştirilmediğini kontrol et.
- Paket dosyasını imzaladıktan sonra değiştirirsen yeni dosyayı yeniden imzala.
- Özel anahtar kaybolduysa eski açık anahtarın yerine yenisini kaydetmeden önce geliştirici ayarlarını ve varsa yeniden anahtarlama yönergelerini takip et. Eski anahtara ait parolayı paylaşarak kurtarma talep etme.
