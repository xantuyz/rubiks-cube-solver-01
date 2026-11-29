# STATUS — rubiks-cube-solver-01-run-20261129

Entri: Tier 1 two-phase Kociemba original + diversifikasi kubus invers.
**Keputusan kirim: Tier 1 saja. Tier 2 (IDA*) dihentikan** — gagal kriteria
lanjut study §7 (lihat bawah).

## Skor practice set (grade-local, --driver process)

- **Skor: 711.317** (baseline house two-phase 1.0.0: **564.967**) → +146.350
- passed=1, answered=10/10, deterministik (L1 regrade reproduced byte for byte)
- Per instance (poin x1000): i001 812.500, i002 698.615, i003 683.951,
  i004 592.000, i005 908.651, i006 592.000, i007 592.000, i008 698.615,
  i009 712.000, i010 822.837
- Panjang solusi: i001 16, i002 19, i003 18, i004 20, i005 17, i006 20,
  i007 20, i008 19, i009 20, i010 17
- Ukuran repo (grade-local): 42.943 byte / 6 file (4 file kode + README.md
  + STATUS.md; LICENSE starter dihitung 0) — jauh di bawah 1 MiB, target <100 KB
- Waktu run: ~14,2 dtk lokal per run (grade-local 2 run: ~34 dtk);
  RSS ~125 MB (batas 512 MB)

## Set acak tambahan (generator kit, 10 kubus/set, skor dari par)

- setA (seed rubiks-random-setA-20261129): lens 18,17,14,20,20,18,20,20,20,18
  → **743.562**
- setB: lens 18,18,19,20,20,19,17,19,20,20 → **705.386**
- setC: lens 19,19,20,18,18,20,20,20,19,20 → **703.714**
- Semua 10/10 terselesaikan di tiap set; tidak ada overfit ke practice
  (rata-rata 4 set: ~716 ribu).

## Riwayat tuning (practice, Tier 1)

| Konfigurasi | Skor | Waktu/run |
|---|---:|---:|
| 3 orientasi, orderMoves, B3M | 684.838 | 12,7 dtk |
| 3 orientasi, tanpa ordering, B3M | 684.838 | 5,7 dtk |
| 3 orientasi, tanpa ordering, B6M | 684.838 | 10,7 dtk |
| + kubus invers (6 job), B3M | 711.317 | 12,1 dtk |
| + label rotasi r90 (6 job) | 684.838 | 12,0 dtk |
| + invers + label r90 (12 job), B3M | 715.552 | 23,8 dtk |
| + invers (6 job), B6M | 715.552 | 20,8 dtk |
| + invers (6 job), B1.5M | 706.455 | 5,9 dtk |

Dipilih: **6 job (3 orientasi x {asli, invers}), PHASE_A 1M node,
PHASE_B 3M node, tanpa move-ordering**. Alasan: 12-job/B6M hanya +4.235
poin tapi waktu ~21–24 dtk lokal (sandbox 1 CPU bisa 45–70 dtk,
berisiko melewati wall 60 dtk → skor 0). B3M memberi margin aman.

## Validasi §10

1. grade-local: 711.317 vs baseline 564.967 — LOLOS.
2. Determinisme: 2 run langsung, `diff -r` identik — LOLOS.
3. Set acak: 3 set di atas — LOLOS.
4. Wall & memori: ~14 dtk lokal, RSS ~125 MB — LOLOS.
5. Fallback (fase B dimatikan, hanya solusi pertama): lens
   19,21,21,22,18,21,22,20,21,21 → **615.622**, tetap di atas baseline
   564.967 — LOLOS.
6. Format: tiap solution.txt 44–55 byte (< 1.024), token valid,
   semua solusi di-replay ke solved (checker grade-local passed=1) — LOLOS.
7. Ukuran repo: ~43 KB < 1 MiB — LOLOS.
8. Edge: kubus solved → solusi kosong ("\n"), exit 0, tidak crash;
   whitespace di cube.txt di-trim — LOLOS.

## Tier 2 (IDA*) — prototipe, GAGAL kriteria lanjut, TIDAK dikirim

- PDB runtime: 4-edge (190.080 state, build 5,4 dtk) + 4-corner
  (136.080 state, build 3,8 dtk); jarak maks PDB 8 / 7.
- Heuristik h di kubus awal practice: i001 5, i002 4, i003 6.
- IDA* cutoff 14, 15, 16: **NODE CAP 2.000.000 node di semua 3 kubus**,
  tanpa solusi (masing-masing ~3,7 dtk).
- Kesimpulan (§7): PDB terlalu lemah untuk kedalaman 16 (efektif
  ~11 langkah tersisa setelah heuristik → ledakan eksponensial) dan
  build PDB 9,2 dtk terlalu mahal. Tier 2 dihentikan; entri ini
  Tier 1 saja. Prototipe: dev/idastar-proto.mjs (bukan bagian entri).

## Bug yang ditemukan & diperbaiki selama build

1. Penamaan `ubtodef`/`ubtodef` (dengan/tanpa 'e') tidak konsisten antar
   modul → field `undefined` → fase 2 menerima solusi palsu.
   Diperbaiki dengan menyeragamkan nama menjadi `ubdf` di semua modul.
2. Scratch array kandidat di `twophase.ts` dipakai bersama semua level
   rekursi → panggilan dalam menimpa daftar kandidat induk → jalur
   fase-1 melanggar aturan gerakan (mis. D2 lalu D'). Diperbaiki
   menjadi scratch per-kedalaman (64 baris x 18).
3. Move-ordering (urutkan kandidat by jarak fase-1) tidak menambah skor
   tapi memperlambat 2,2x → dimatikan (orderMoves=false).
4. `main.ts` crash bila /input berisi file non-direktori (ENOTDIR) —
   ditemukan saat uji set acak (pars.json di input). Diperbaiki:
   lewati entri non-direktori.

## File entri (build dir)

- `main.ts`, `cube.ts`, `tables.ts`, `twophase.ts`, `README.md`, `LICENSE`
- Catatan: direktori `.makefun/` kosong yang ada di build dir sejak awal
  sesi (12:06 UTC, sebelum build) sudah dihapus — kosong, bukan bagian entri.
- File dev (sweep, generator set acak, prototipe IDA*) ada di
  `~/workspace/makefun/rubiks-cube-solver-01-run-20261129-dev/`, BUKAN
  bagian entri.

## Siap submit?

Ya — Tier 1, skor practice 711.317, semua validasi §10 lolos.
Koordinator: buat repo GitHub baru (public, setelah 19:00 WIB),
push file entri + LICENSE + .makefun/owner.json, bundle transcripts
dengan --muse-usage, jalankan makefun check. **Jangan submit sendiri
dari builder; parent yang submit.**
