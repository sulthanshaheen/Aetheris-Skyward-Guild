# Aetheris: Skyward Guild

> **by SulthanShaheen** · Live Demo: [https://aetheris-skyward-guild.fly.dev/](https://aetheris-skyward-guild.fly.dev/)

Game Web 3D petualangan **Obby / Parkour, Pertarungan Monster, & Misi Langit** berbasis **Three.js** dan **Socket.IO** dengan dukungan **Multiplayer Online Realtime**, **Kustomisasi Karakter 3D Modular**, **Toko Guild**, **Riwayat Progres Tersimpan di Server**, serta **PWA Mode Lanskap untuk Ponsel**.

---

## Fitur Utama

### 1. Splashscreen, Akun Server, & Riwayat Petualangan
- **Splashscreen Berlogo:** Animasi pembuka berlogo crest **AETHERIS · Skyward Guild · by SulthanShaheen** lengkap dengan loading bar progresif.
- **Halaman Masuk & Daftar Terpisah:** Pemain masuk atau mendaftar akun (*username* & kata sandi terenkripsi `scrypt`) sebelum menuju Lobi Karakter.
- **Penyimpanan Permanen di Server:** Level, XP, koin, desain karakter 3D, item Toko Guild, serta catatan riwayat penyelesaian misi (*waktu tempuh terbaik, koin, XP, tanggal*) tersimpan di server dan otomatis termuat saat kembali bermain.

### 2. Lobi Kustomisasi Karakter 3D Modular
- Pengaturan karakter dilakukan khusus di **Lobi Awal** dengan tampilan live 3D dan tombol panah **`‹` / `›`** serta pratinjau kamera (**Penuh**, **Wajah**, **Punggung**) dan uji animasi.
- Menggunakan aset 3D modular **Blender/GLB** dan sistem animasi skeletal penuh (**Universal Animation Library**) dengan perbedaan pose & proporsi antara karakter **Pria** dan **Wanita** (`Kurus`, `Sedang`, `Gemuk`), pilihan rambut terpisah per gender, atasan, bawahan (celana/rok/zirah), jubah, serta senjata punggung.

### 3. Dunia 3D Kepulauan Langit & Rotasi Misi Per Menit
- **Skyward Guild Hub:** Alun-alun batu Kompas Emas Aether, tangga batu padat menuju 3 Gerbang Portal Misi, Kolam Mata Air & Air Terjun tebing beranimasi, Rumah Kincir Angin berputar, Gazebo Observatorium Astral, lentera & panji berkibar, pohon Zamrud/Sakura/Emas, serta padang rumput `InstancedMesh` yang bergoyang mengikuti angin.
- **12 Misi Parkour & Rotasi Otomatis Tiap 1 Menit:** Server merotasi 3 misi aktif secara otomatis setiap **1 menit** dan langsung menyinkronkan 3 Gerbang Portal di Hub secara realtime ke seluruh pemain.
- **HUD Minimalis & Interaksi Diegetik:** Akses misi langsung melalui Gerbang Portal atau **Master Eldrin** (`F`); akses Toko, Riwayat Petualangan, dan Papan Kehormatan melalui **Kapten Velia** (`F`) atau Lobi.

### 4. Senjata Tempur Aktif, Monster 3D, & Power-Up
- **Pertarungan Real-Time:** Senjata benar-benar digunakan untuk menyerang (*tebasan energi melee* maupun *proyektil jarak jauh* seperti Busur Angin & ledakan area Tongkat Astral).
- **3 Jenis Monster 3D:** *Slime Aether Korup*, *Wraith Bayangan Langit*, dan *Golem Batu Kuno* — lengkap dengan AI patroli/kejar, HP bar mengambang, knockback, angka damage, serta hadiah koin & XP tersimpan ke server.
- **3 Item Power-Up 3D:**
  - **Kristal Amarah:** `2×` Damage serangan selama 15 detik (+ aura emas).
  - **Perisai Aether:** Kebal serangan & memantulkan damage selama 12 detik (+ kubah pelindung).
  - **Eliksir Angin:** Memulihkan `+40 HP` & meningkatkan kecepatan gerak/serang `+35%` selama 15 detik.

### 5. Toko Skyward Guild
Tukarkan koin hasil misi & mengalahkan monster di **Toko Guild** (tersedia di Lobi & lewat Kapten Velia):
- **Seragam Baru:** *Seragam Penjaga Langit*, *Zirah Ksatria Surya*, *Jubah Cendekiawan Astral*, *Seragam Pelopor Senja* (bonus Max HP & Damage).
- **Aksesoris 3D:** *Kacamata Pilot Awan*, *Mahkota Emas Aether*, *Halo Bintang Kuno*, dan *Sayap Kristal Langit* yang terpasang langsung di model 3D karakter.
- **Senjata Tempur:** *Pedang Langit*, *Busur Angin*, *Pedang Suci Paladin*, *Tongkat Astral*, dan *Pedang Kembar Aether*.

### 6. Kamera Auto-Follow, Multiplayer Realtime, & Mode Lanskap Ponsel
- **Smart Auto-Follow Camera:** Kamera otomatis berputar mulus mengikuti arah gerak karakter, dan memberi jeda otomatis saat pemain menggeser kamera secara manual.
- **Multiplayer Socket.IO:** Sinkronisasi karakter, animasi, emote, chat ruangan, dan mekanik jembatan cahaya co-op.
- **PWA & Ponsel Lanskap:** Mendukung *Install to Home Screen*, kunci orientasi lanskap otomatis (`manifest.webmanifest` + Screen Orientation API), layar panduan putar ponsel saat potret, serta kontrol sentuh **Virtual Joystick** + tombol **Serang / Lari / Lompat**.

---

## Kontrol

| Input | Fungsi |
|---|---|
| **`W A S D`** / **Panah** / **Joystick** | Gerak karakter |
| **`Space`** / **Lompat** | Lompat & *Double Jump* |
| **`Shift`** / **Lari** | *Sprint* |
| **`J`** / **Klik Cepat** / **Serang** | Menyerang monster dengan senjata aktif |
| **`F`** | Bicara dengan NPC (*Master Eldrin* & *Kapten Velia*) |
| **`1` – `4`** | Emote (*Lambai, Sorak, Tari, Hormat*) |
| **Drag Layar** / **`Q` & `E`** / **Scroll** | Putar & zoom kamera manual |

---

## Menjalankan Secara Lokal

```bash
npm install
npm start
```

Buka browser ke `http://localhost:3000`. Buka beberapa tab untuk menguji multiplayer realtime.

### Panel Game Master
Akun Game Master dapat masuk langsung melalui **halaman Login utama** (tidak ada tombol GM di HUD pemain biasa). Kredensial dapat dikonfigurasi melalui *environment variable*:

```bash
GM_USER=gamemaster GM_SECRET=kata-sandi-rahasia npm start
```

Di dalam **Panel Game Master**, admin dapat:
- Mengatur jumlah slot misi aktif, interval rotasi otomatis, dan memutar rotasi instan.
- Membuat atau mengedit peta misi secara visual (**Editor Map Visual**).
- Menyiarkan pengumuman global, mengaktifkan event pengganda koin/XP (`1.5x`–`3x`), mengirim hadiah koin, atau memanggil pemain ke Hub.

---

## Struktur Proyek

```text
├── server/
│   ├── index.js              # Express REST API, Auth/GM, Shop, & Socket.IO Multiplayer
│   ├── store.js              # Database JSON persisten, akun, riwayat, toko, & rotasi misi
│   └── data/seedMissions.js  # Definisi Skyward Guild Hub & 12 misi parkour
├── public/
│   ├── index.html            # Splashscreen, halaman Login, Lobi 3D, HUD, & Modal
│   ├── css/style.css         # Styling game UI & layout responsif ponsel lanskap
│   ├── manifest.webmanifest  # Konfigurasi PWA (orientation: landscape)
│   ├── sw.js                 # Service Worker PWA
│   ├── models/               # Model 3D karakter modular (.glb), senjata, & animasi UAL
│   └── js/
│       ├── main.js           # Alur layar, integrasi API/Socket, & game loop utama
│       ├── humanCharacter.js # Karakter 3D modular, retarget animasi, & aksesoris toko
│       ├── worldBuilder.js   # Builder pulau 3D, landmark Hub, collider, & rumput angin
│       ├── skyEnvironment.js # Shader langit dinamis, awan, kepulauan jauh, & burung
│       ├── combatManager.js  # Sistem monster 3D, senjata melee/ranged, & Power-Up
│       ├── playerController.js # Kontroler gerak, tangga step-up, & kamera auto-follow
│       ├── npcManager.js     # NPC Hub (Master Eldrin & Kapten Velia)
│       ├── audioManager.js   # Mesin musik latar & efek suara prosedural Web Audio
│       ├── mobileControls.js # Virtual joystick, tombol sentuh, & kunci mode lanskap
│       └── gmMapEditor.js    # Editor map visual untuk Game Master
├── Dockerfile
└── fly.toml                  # Konfigurasi Fly.io + Persistent Volume (/data)
```

---

## Deploy ke Fly.io

Proyek ini menggunakan `Dockerfile` dan `fly.toml` dengan **Persistent Volume** (`DATA_DIR=/data`) agar data akun, riwayat misi, dan pengaturan GM tetap tersimpan permanen.

```bash
# 1. Buat volume persisten (sesuaikan region mesin aplikasi)
fly volumes create aetheris_data --region sin --size 1

# 2. (Opsional) Atur kredensial Game Master produksi
fly secrets set GM_USER=gamemaster GM_SECRET=kata-sandi-rahasiamu

# 3. Deploy ke Fly.io
fly deploy --remote-only
```

---

## Teknologi & Kredit Aset
- **3D & Audio:** [Three.js](https://threejs.org/) & Web Audio API (prosedural).
- **Backend & Realtime:** Node.js, Express, Socket.IO.
- **Model Karakter & Animasi:** Aset 3D modular & Universal Animation Library berlisensi **CC0 (Public Domain)** dari [Quaternius](https://quaternius.com/).
