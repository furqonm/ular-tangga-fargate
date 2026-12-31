# Ular Tangga di Fargate: demo CI/CD

Game 3D (three.js) di ECS Fargate, dengan pipeline untuk kelas AWS DevOps Engineering. Berdiri sendiri: tanpa database, tanpa login.
Three.js berjalan di browser; Fargate menjalankan server yang mengirim game dan menjawab `/api/info`. Kotak **Dijawab oleh versi** di layar
menunjukkan container mana yang menjawab: saat deployment, warnanya berpindah dari versi lama ke versi baru.

## Pipeline

| Stage | Layanan | Isi | Berkas |
|---|---|---|---|
| Source | CodeConnections | push ke `main` | |
| Quality | CodeBuild x2, bersamaan | lint + tipe; unit test dengan laporan | `pipeline/lint.yml`, `pipeline/test.yml` |
| Build | CodeBuild | buat container, coba jalankan, kirim ke ECR | `pipeline/build.yml`, `Dockerfile` |
| Security | CodeBuild | Trivy: celah HIGH/CRITICAL yang sudah ada perbaikannya menghentikan pipeline | `pipeline/scan.yml`, `.trivyignore` |
| Approval | CodePipeline | trainer menyetujui | |
| Deploy | CodeDeploy | blue/green: 10% selama 5 menit, lalu 100%; rollback otomatis saat error 5xx | `deploy/` |

Image yang dipindai dan yang di-deploy pasti sama: keduanya memakai digest `sha256` dari stage Build.

## Di laptop

```powershell
npm ci
npm run lint
npm test
npm run build
npm start          # http://localhost:8080
npm run dev        # http://localhost:5173, untuk mengubah layar (npm start tetap jalan)
```

## Kelas

```powershell
.\scripts\class-on.ps1 -Repository pemilik/nama-repo     # sebelum kelas
.\scripts\class-off.ps1                                  # sesudah kelas
```

Skrip memakai profil AWS `default` (perlu hak admin karena membuat IAM role); profil lain: `-AwsProfile nama`.

Biaya sekitar 1,2 USD per hari selama menyala (load balancer, satu task, IP publik), ditambah sedikit untuk CodeBuild.
Alamatnya HTTP dan terbuka untuk umum. Sebelum pipeline selesai pertama kali, alamat itu menampilkan "Menunggu deployment pertama".

**Jangan jalankan `class-on.ps1` lagi setelah ada deployment kalau bagian ECS di `infra/stack.yaml` berubah**: sejak itu CodeDeploy yang mengatur
service. Tutup dulu dengan `class-off.ps1`, lalu buka lagi.

## Skenario demo

Dari push sampai Approval sekitar 5 menit. Deploy sekitar 13 menit: 2 menit menyiapkan task, 5 menit canary, lalu 5 menit versi lama
masih disimpan untuk rollback. Mulai rilis pertama sebelum peserta datang.

1. **Rilis normal.** Ubah `version` dan `color` di `release.json`, push. Setelah disetujui, versi baru dapat dilihat di port 8080,
   lalu 10% pengunjung mendapatkannya, dan 5 menit kemudian semuanya.
2. **Unit test gagal.** Di `src/game/data/board.ts`, ubah tangga `3: 14` menjadi `3: 2`. Pipeline berhenti di Quality.
3. **Celah keamanan.** Di `Dockerfile`, ganti kedua `node:24-alpine` dengan `node:22.12.0-alpine3.20` dan hapus `apk upgrade --no-cache &&`.
   Pipeline berhenti di Security.
4. **Rollback.** Isi `"broken": true` di `release.json`. Tes dan `/health` tetap lulus, tetapi `/api/info` menjawab error. Buka game di
   beberapa browser (peserta di kelas cukup): sekitar 4 menit setelah error pertama alarm menyala dan CodeDeploy kembali ke versi lama. Sendirian, buka sedikitnya tiga tab yang terlihat.
5. **Auto scaling.** Klik **Beri beban 10 menit**. Setelah sekitar 6 menit ECS menambah task, sampai 4; kotak **Task** mulai berganti.
   Jangan lakukan saat deployment berjalan: CodeDeploy dapat gagal kalau jumlah task berubah di tengahnya.
