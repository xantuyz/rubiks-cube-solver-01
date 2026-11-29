# Rubik's Cube Solver — make.fun rubiks-cube-solver-01-run-20261129

Solver two-phase Kociemba (implementasi original, ditulis dari nol)
dengan diversifikasi kubus invers. Satu run menjawab 10 kubus.

## Cara kerja

- `cube.ts` — model cubie (cp/co/ep/eo), parse facelet Kociemba,
  relabel rotasi kubus utuh, inversi state/gerakan.
- `tables.ts` — koordinat (twist, flip, slice, FRtoBR, URFtoDLF,
  URtoUL, UBtoDF, URtoDF, paritas) + semua tabel gerakan dan tabel
  pruning, semuanya dibangun saat runtime dengan BFS/enumerasi.
  Tidak ada file data tabel.
- `twophase.ts` — pencarian dua fase: fase 1 ke subgroup
  `<U,D,R2,F2,L2,B2>`, fase 2 di dalam subgroup. Anggaran berupa
  node count (deterministik, tanpa jam dinding).
- `main.ts` — orkestrasi: 6 pencarian per kubus (3 orientasi sumbu x
  {kubus asli, kubus invers}), fase A solusi pertama <=22 sebagai
  fallback, fase B perbaikan dengan seed solusi terbaik. Setiap
  solusi di-replay ke solved sebelum ditulis.

## Hasil (practice set, grade-local)

- Skor **711.317** (baseline house 564.967), passed=1, 10/10 terjawab.
- Panjang solusi: 16, 19, 18, 20, 17, 20, 20, 19, 20, 17.
- Set acak tambahan: 743.562 / 705.386 / 703.714.
- Waktu run ~14 dtk lokal, RSS ~125 MB, ukuran repo ~36 KB.
- Deterministik: dua run menghasilkan byte yang identik.

## Grade lokal

```
node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process
```

## Tier 2 (IDA*) — tidak dikirim

Prototipe IDA* dengan PDB 4-edge + 4-corner runtime gagal kriteria
lanjut study §7: heuristik maks 8/7 (h awal 4–6), cutoff 14/15/16
semua mentok cap 2 juta node di 3/3 kubus practice, dan build PDB
saja 9,2 dtk. Tier 2 dihentikan; entri ini Tier 1 saja.
Detail di STATUS.md.
