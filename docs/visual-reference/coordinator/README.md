# Skala pemain dan pelanggan

**Lulus dengan catatan visual.** Pemain setinggi 1.4458 m. Beza maksimum dengan pelanggan yang berdiri ialah 3.14%. Perbandingan menggunakan pelanggan paling rendah, `customer_man_b` bagi urutan tiket 15.

![Gambar asal di kiri dan hasil akhir di kanan](comparison.webp)

- [Asal pada master ec461bb](before.webp) — kedua-dua rujukan Git tempatan menggunakan salinan yang sama. Skala pemain 1.00, halo 0.41 dan fail besar. Beza dengan pelanggan paling rendah ialah 15.53%.
- [Cabang tempatan sebelum kerja ini, 14891a4](local-before.webp) — skala pemain 0.95, halo 0.30 dan fail kecil sudah tersedia. Beza dengan pelanggan paling rendah masih 9.76%.
- [Hasil akhir](after.webp) — skala pemain kekal 0.95. Skala empat model pelanggan diselaraskan dan variasi mengikut tiket dikekalkan pada ±2%. Beza dengan pelanggan paling rendah ialah 2.49%.

## Kaedah ukuran

Dalam paparan Three.js, klip `Idle` dinilai pada saat 0. Selepas matriks dunia dan rangka dikemas kini, setiap bucu mesh dibaca melalui `getVertexPosition` dan ditukar ke koordinat dunia. Tinggi ialah Y maksimum ditolak Y minimum. Ukuran merangkumi rambut, pakaian dan kasut. Fail, halo, label dan bayang dikecualikan. Lajur GLB menggunakan skala 1. Lajur permainan mengambil kira `container.scale`, termasuk pengganda staf dan semua 20 kombinasi model pelanggan dengan urutan tiket.

| Watak | GLB (m) | Asal (m) | Akhir (m) |
| --- | ---: | ---: | ---: |
| `staff_diana` | 1.6234 | 1.6234 | 1.6234 |
| `staff_adrian` | 1.4892 | 1.4892 | 1.4892 |
| `staff_farhan` | 1.3656 | 1.3587 | 1.3587 |
| `staff_johan` | 1.4281 | 1.4281 | 1.4281 |
| `staff_rizal` | 1.3748 | 1.3610 | 1.3610 |
| `staff_daniel` | 1.5053 | 1.5053 | 1.5053 |
| `staff_melissa` | 1.5733 | 1.5733 | 1.5733 |
| `staff_nadia` | 1.4522 | 1.4522 | 1.4522 |
| `staff_amira` | 1.4891 | 1.4891 | 1.4891 |
| `staff_farah` | 1.5613 | 1.5613 | 1.5613 |
| `staff_azlan` | 1.3755 | 1.3755 | 1.3755 |
| `staff_natasha` | 1.4986 | 1.4986 | 1.4986 |
| `staff_alicia` | 1.4181 | 1.4181 | 1.4181 |
| `staff_hakim` | 1.3449 | 1.3449 | 1.3449 |
| `staff_linda` | 1.5793 | 1.5793 | 1.5793 |
| `staff_marina` | 1.5669 | 1.5669 | 1.5669 |
| `staff_rahman` | 1.4320 | 1.4320 | 1.4320 |
| `customer_woman_a` | 1.5086 | 1.4634–1.5358 | 1.4341–1.4926 |
| `customer_man_a` | 1.4445 | 1.4011–1.4705 | 1.4156–1.4734 |
| `customer_woman_b` | 1.5621 | 1.5153–1.5902 | 1.4314–1.4898 |
| `customer_man_b` | 1.3580 | 1.3173–1.3825 | 1.4107–1.4683 |
| `player_coordinator` | 1.5219 | 1.5219 | 1.4458 |

Peratus beza dikira dengan `100 × |tinggi pemain / tinggi pelanggan − 1|`. Perbandingan berasingan pada 64 titik masa bagi setiap klip `Idle`, `Walk` dan `Talk` memberikan beza maksimum 7.05% antara pose paling rendah dan paling tinggi, termasuk semua pengganda tiket. Pose duduk dinilai berasingan.

## Kamera dan semakan visual

Tangkapan WebGL menggunakan Chromium, SwiftShader dan tetapan HIGH. Kedua-dua watak berada pada Z 4.48, pemain pada X −0.86 dan pelanggan pada X 0. Kamera berada di (−0.43, 1.53, 2.08) menghadap (−0.43, 0.80, 4.48) dengan FOV menegak 46°. Paparan 1200 × 900 dirakam pada nisbah piksel 1.5. Antara muka dan watak latar yang berjalan disembunyikan untuk perbandingan.

- [Fail semasa berjalan](walk.webp) menggunakan penutup 0.02 × 0.22 × 0.30 m dan kertas 0.012 × 0.23 × 0.27 m dalam koordinat setempat. Fail mengikut tulang `hand_r` dan halo bertukar daripada firus kepada emas apabila fail dipegang.
- [Empat pelanggan duduk](seated.webp) menunjukkan kasut pada aras lantai. Sebelum pelarasan, bahagian bawah kasut berada 0.104–0.158 m di bawah lantai pada skala 1. Selepas pelarasan, jarak daripada lantai kurang daripada 2 mm bagi sampel duduk. Ofset kembali ke sifar apabila pelanggan bangun. Pada jarak dekat, sedikit pertindihan antara pakaian dan kulit masih kelihatan pada model asal.
- Bayang sentuh pemain mempunyai jejari 0.418 m dan kekal di lantai. Kesemua 17 label staf dipaparkan tanpa pertindihan dalam ujian desktop.
- Semakan cahaya meliputi [pintu masuk HIGH](entrance-high.webp), [kaunter HIGH](counters-high.webp), [pandangan atas HIGH](top-high.webp) dan [pintu masuk LOW](entrance-low.webp). Cahaya lebih neutral di lobi mengekalkan warna biru tua pada kerusi dan tona hangat pada kaunter kayu.

Ujian automatik dalam `app/tests/characterFit.test.ts` menggunakan aset GLB permainan. Jalankan `npm test` dari direktori `app`.
