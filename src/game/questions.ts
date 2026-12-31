export interface Question {
  text: string;
  /** The first one is right; the screen shuffles them */
  options: [string, string, string, string];
  why: string;
}

export const QUESTIONS: Question[] = [
  { text: 'Layanan apa yang menjalankan container tanpa Anda mengelola server?', options: ['AWS Fargate', 'Amazon EC2', 'Amazon S3', 'AWS Snowball'], why: 'Fargate menyediakan CPU dan memori per task; tidak ada server yang perlu di-patch.' },
  { text: 'Di mana image container disimpan sebelum dijalankan ECS?', options: ['Amazon ECR', 'Amazon EBS', 'AWS CodeCommit', 'Amazon RDS'], why: 'ECR adalah registry container; ECS menarik image dari sana saat task dimulai.' },
  { text: 'Pada deployment blue/green, versi baru dijalankan di mana?', options: ['Di environment baru di samping yang lama', 'Langsung menimpa versi lama', 'Hanya di laptop developer', 'Di bucket S3'], why: 'Versi lama tetap hidup, jadi rollback cukup dengan mengembalikan trafik.' },
  { text: 'Apa arti deployment canary 10%?', options: ['10% trafik diarahkan dulu ke versi baru', '10% kode dihapus', 'Deploy hanya 10 menit', 'Diskon biaya 10%'], why: 'Sebagian kecil trafik menguji versi baru sebelum semuanya pindah.' },
  { text: 'Berkas apa yang memberi tahu CodeBuild langkah yang harus dijalankan?', options: ['buildspec.yml', 'appspec.yaml', 'Dockerfile', 'taskdef.json'], why: 'buildspec berisi fase build; appspec dipakai CodeDeploy.' },
  { text: 'Apa tugas Trivy di pipeline ini?', options: ['Mencari celah keamanan di image', 'Mengompilasi TypeScript', 'Membagi trafik', 'Menyimpan artifact'], why: 'Trivy membandingkan isi image dengan database celah yang sudah dikenal.' },
  { text: 'Apa yang memicu rollback otomatis CodeDeploy di demo ini?', options: ['Alarm CloudWatch saat muncul error 5xx', 'Tagihan bulanan naik', 'Jam kantor berakhir', 'Peserta menutup browser'], why: 'Deployment group memantau alarm; begitu alarm menyala, trafik dikembalikan.' },
  { text: 'Kenapa image di-deploy memakai digest (sha256), bukan tag latest?', options: ['Digest selalu menunjuk image yang persis sama', 'Digest lebih pendek', 'Tag tidak didukung ECS', 'Digest membuat image lebih kecil'], why: 'Tag bisa dipindah ke image lain; digest tidak, jadi yang dipindai sama dengan yang dijalankan.' },
  { text: 'Peran target group pada Application Load Balancer adalah...', options: ['Daftar tujuan trafik beserta health check-nya', 'Menyimpan log aplikasi', 'Membuat sertifikat', 'Menjalankan unit test'], why: 'Blue dan green punya target group sendiri; load balancer memilih ke mana trafik dikirim.' },
  { text: 'Apa beda task role dan task execution role?', options: ['Task role untuk aplikasi, execution role untuk ECS menarik image dan menulis log', 'Keduanya sama', 'Task role untuk admin AWS', 'Execution role untuk pengunjung web'], why: 'Pisahkan keduanya supaya aplikasi hanya punya izin yang ia perlukan.' },
  { text: 'Kapan unit test sebaiknya dijalankan di pipeline?', options: ['Sebelum image dibuat dan di-deploy', 'Setelah semua pengguna mengeluh', 'Hanya sekali setahun', 'Setelah tagihan keluar'], why: 'Kesalahan yang ditemukan lebih awal lebih murah diperbaiki.' },
  { text: 'Apa yang dilakukan ECS Service Auto Scaling?', options: ['Menambah atau mengurangi jumlah task sesuai beban', 'Memperbesar disk laptop', 'Mengganti bahasa pemrograman', 'Menghapus image lama'], why: 'Target tracking menjaga metrik, misalnya CPU 50%, dengan mengubah jumlah task.' },
];
