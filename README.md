# Aetheris: Skyward Guild

> **by SulthanShaheen** · Live Game: [https://aetheris-skyward-guild.sulthanshaheen.workers.dev/](https://aetheris-skyward-guild.sulthanshaheen.workers.dev/)

Game Web 3D petualangan **Obby / Parkour, Pertarungan Monster & Raja Monster, Monster Pet, & Misi Langit** berbasis **Three.js** dan **Cloudflare Workers + Durable Objects (SQLite & WebSocket Hibernation)** dengan dukungan **Multiplayer Online Realtime**, **Kustomisasi Karakter 3D Modular**, **Toko Guild**, **Riwayat Progres Tersimpan Permanen**, serta **PWA Mode Lanskap untuk Ponsel**.

---

## Fitur Utama

### 1. Splashscreen, Akun Server, & Riwayat Petualangan
- **Splashscreen Berlogo:** Animasi pembuka berlogo crest **AETHERIS · Skyward Guild · by SulthanShaheen** lengkap dengan loading bar progresif (tidak pernah tertutup prompt rotasi di ponsel).
- **Halaman Masuk & Daftar Terpisah:** Pemain masuk atau mendaftar akun (*username* & kata sandi terenkripsi Web Crypto **PBKDF2-SHA256**) sebelum menuju Lobi Karakter.
- **Penyimpanan Permanen di Cloudflare Durable Object SQLite:** Level, XP, koin, desain karakter 3D, item Toko Guild, serta riwayat penyelesaian misi tersimpan permanen di SQLite Durable Object.

### 2. Lobi Kustomisasi Karakter 3D Modular (Zero AI Slop)
- Pengaturan karakter dilakukan khusus di **Lobi Awal** dengan tampilan live 3D, bilah kontrol kamera minimalis (`Penuh | Wajah | Punggung`), tombol putar & pratinjau pose, serta desain responsif khusus **Mobile Lanskap**.
- Pemain baru memulai dengan tampilan sederhana (**Tunik Petualang** & **Pedang Langit**) lalu membuka variasi zirah, jubah, senjata kuat, dan Monster Pet melalui **Toko Skyward Guild**.

### 3. Dunia 3D Kepulauan Langit & 32 Misi Variatif (Rotasi Tiap 1 Menit)
- **Skyward Guild Hub:** Alun-alun batu Kompas Emas Aether, tangga batu padat menuju 3 Gerbang Portal Misi, Kolam Mata Air & Air Terjun tebing beranimasi, Rumah Kincir Angin, Gazebo Observatorium Astral, dan padang rumput `InstancedMesh` bergoyang angin.
- **32 Misi Parkour & Boss Raid Teraudit:** Mencakup 6 misi Boss Raid, menara spiral 360°, rute cabang kembar, pulau gravitasi bulan, labirin rune ganda, geyser berantai, lintasan batu runtuh, hingga cincin awan — seluruh 32 misi teraudit matematis dapat diselesaikan dengan nyaman tanpa wajib Sprint.
- **Rotasi Otomatis Tiap 1 Menit:** Didorong oleh **Cloudflare Durable Object Alarms** dan langsung menyinkronkan 3 Gerbang Portal di Hub secara realtime ke seluruh pemain.

### 4. Raja Monster, Senjata Tempur Aktif, Power-Up, & Monster Pet 3D
- **2 Raja Monster (Boss Raid):** *Titan Aether Korup* (340 HP, serangan gelombang kejut *Ground Slam*) & *Arch-Wraith Eclipse* (280 HP, tembakan 3 bola bayangan) lengkap dengan **Boss HP Bar**.
- **3 Jenis Monster 3D & 3 Item Power-Up:** *Slime Aether Korup*, *Wraith Bayangan Langit*, *Golem Batu Kuno* serta *Kristal Amarah* (`2×` DMG), *Perisai Aether* (Kebal & Pantul), dan *Eliksir Angin* (`+40 HP` & `+22%` cepat).
- **Toko Skyward Guild:**
  - **Seragam & Zirah (5 variasi):** Membuka model 3D zirah/jubah baru, warna pakaian, serta bonus Max HP & Damage.
  - **Aksesoris 3D (4 variasi):** Kacamata Pilot, Mahkota Emas, Halo Bintang, dan Sayap Kristal Langit.
  - **Senjata Tempur (6 tingkatan, `24`–`95 DMG`):** *Pedang Langit* (pemula), *Busur Angin*, *Pedang Suci Paladin*, *Tongkat Astral* (AoE), *Arsenal Legenda Guild*, dan *Pedang Kembar Aether*.
  - **Monster Pet Pendamping (4 variasi, wajib dibeli di Toko):** *Puff Slime Zamrud* (`90 Koin`), *Rubah Angin Aether*, *Naga Langit Mini*, dan *Burung Hantu Astral* (`+5 HP/5 dtk`) yang otomatis menyerang monster/Boss dan menarik Relik Aether di dekatmu!

### 5. Kontrol Presisi, Kamera Auto-Follow, Multiplayer Realtime, & PWA Mobile
- **Kontrol Nyaman & Presisi:** Kecepatan gerak terkalibrasi (`5.8 m/s` jalan, `8.2 m/s` sprint), pengereman mantap, kurva analog joystick halus, dan kamera auto-follow yang stabil saat melompat.
- **Multiplayer WebSocket Hibernation:** Sinkronisasi karakter, animasi, emote, chat ruangan, dan mekanik jembatan cahaya co-op langsung di edge Cloudflare.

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

## Struktur Proyek

```text
├── worker/
│   ├── index.js              # Cloudflare Worker entrypoint & AetherisGuildDO (WebSocket Hibernation + Alarm)
│   ├── guildState.js         # Store SQLite persisten (akun PBKDF2, riwayat, Toko, rotasi misi, & GM)
│   ├── seedMissions.js       # Definisi Skyward Guild Hub & 32 misi parkour + Boss Raid
│   ├── catalogs.js           # Katalog Avatar, Seragam, Aksesoris 3D, Senjata, & Monster Pet
│   └── modelsManifest.js     # Manifest statis aset model .glb & konsep
├── public/
│   ├── index.html            # Splashscreen, Login, Lobi 3D, HUD, & Modal
│   ├── _headers              # Header cache & MIME Cloudflare Workers Static Assets
│   ├── css/style.css         # Styling game UI & layout responsif ponsel lanskap
│   ├── manifest.webmanifest  # Konfigurasi PWA (orientation: landscape)
│   ├── sw.js                 # Service Worker PWA
│   ├── vendor/three/         # Runtime Three.js & Draco decoder
│   ├── models/               # Model 3D karakter modular (.glb), senjata, & animasi UAL
│   └── js/
│       ├── wsClient.js       # Klien WebSocket native (terhubung ke Durable Object /ws)
│       ├── main.js           # Alur layar, integrasi API/WebSocket, & game loop utama
│       ├── humanCharacter.js # Karakter 3D modular, retarget animasi, & aksesoris toko
│       ├── petCompanion.js   # Pendamping 3D Monster Pet (auto-attack, magnet relik, heal)
│       ├── worldBuilder.js   # Builder pulau 3D, landmark Hub, collider, & rumput angin
│       ├── skyEnvironment.js # Shader langit dinamis, awan, kepulauan jauh, & burung
│       ├── combatManager.js  # Sistem monster 3D, Boss Raid, senjata melee/ranged, & Power-Up
│       ├── playerController.js # Kontroler gerak presisi, tangga step-up, & kamera auto-follow
│       ├── npcManager.js     # NPC Hub (Master Eldrin & Kapten Velia)
│       ├── audioManager.js   # Mesin musik latar & efek suara prosedural Web Audio
│       ├── mobileControls.js # Virtual joystick analog, tombol sentuh, & kunci mode lanskap
│       └── gmMapEditor.js    # Editor map visual untuk Game Master
├── wrangler.jsonc            # Konfigurasi Cloudflare Workers, Static Assets, & SQLite Durable Object
└── package.json
```

---

## Pengembangan Lokal & Deploy ke Cloudflare Workers

Proyek ini berjalan 100% di **Cloudflare Workers Free Plan** (menggunakan **Workers Static Assets** + **SQLite Durable Objects** + **WebSocket Hibernation API**).

```bash
# Membutuhkan Node.js 20+
npm install

# Jalankan secara lokal (Worker + Durable Object SQLite + Static Assets)
npm run dev

# (Opsional) Atur kata sandi Game Master produksi sebagai Wrangler Secret
npx wrangler secret put GM_SECRET

# Deploy ke Cloudflare Workers
npm run deploy
```

Kamu juga dapat menghubungkan repositori GitHub ini ke **Cloudflare Workers Builds** agar setiap `git push` ke `main` otomatis ter-deploy ke Cloudflare.

---

## Teknologi & Kredit Aset
- **3D & Audio:** [Three.js](https://threejs.org/) & Web Audio API (prosedural).
- **Backend, Edge CDN, & Realtime:** Cloudflare Workers, Workers Static Assets, & SQLite Durable Objects (WebSocket Hibernation + Alarms).
- **Model Karakter & Animasi:** Aset 3D modular & Universal Animation Library berlisensi **CC0 (Public Domain)** dari [Quaternius](https://quaternius.com/).
