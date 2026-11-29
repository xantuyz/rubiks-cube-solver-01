// twophase.ts — pencarian dua fase Kociemba.
//
// Fase 1 membawa kubus ke subgroup H = <U,D,R2,F2,L2,B2> (semua corner /
// edge terorientasi benar dan edge slice di tempatnya). Fase 2 menyelesaikan
// dari dalam H hanya dengan gerakan H. Jarak ke subgroup dihitung dari
// tabel pruning (sliceFlip / sliceTwist); jarak di dalam subgroup dari
// tabel (sliceURtoDFParity / sliceURFtoDLFParity). Kedua jarak itu lower
// bound yang admissible untuk fasenya, jadi DFS iterative-deepening
// dengan pruning jarak tidak pernah melewatkan solusi dalam batas yang
// dicari. Semua anggaran berupa NODE COUNT (deterministik, tanpa jam).

import {
  N_SLICE, MOVES2, NEXT1, NEXT2, isPhase2Move, parityAfter,
} from './tables.ts';

// Urutan kandidat gerakan dihitung ulang tiap node (scratch arrays yang
// dipakai ulang, tanpa alokasi di hot path).
const CAND_N = 18;

export function solveTwoPhase(T, c0, opts) {
  const maxLength = opts.maxLength ?? 22;
  const budget = opts.budget ?? 1000000;
  const firstOnly = opts.firstOnly ?? false;
  const orderMoves = opts.orderMoves ?? true;

  const path = new Int8Array(64);
  let best = opts.seedBest ? opts.seedBest.slice() : null;
  let bestLen = best ? best.length : maxLength + 1;
  let spent = 0;
  let stop = false;

  // Scratch kandidat per kedalaman (PENTING: harus per-depth — array
  // bersama akan ditimpa oleh panggilan rekursif yang lebih dalam dan
  // merusak daftar kandidat induknya).
  const candM = new Int8Array(64 * CAND_N);
  const candF = new Int32Array(64 * CAND_N);
  const candT = new Int32Array(64 * CAND_N);
  const candS = new Int32Array(64 * CAND_N);
  const candD = new Int8Array(64 * CAND_N);

  const dist1 = (flip, twist, slice) => {
    const a = T.sliceFlip[flip * N_SLICE + slice];
    const b = T.sliceTwist[twist * N_SLICE + slice];
    return a > b ? a : b;
  };
  const dist2 = (urtodf, urf, within, parity) => {
    const a = T.sliceUrtodfParity[(urtodf * 24 + within) * 2 + parity];
    const b = T.sliceUrfParity[(urf * 24 + within) * 2 + parity];
    return a > b ? a : b;
  };

  // Fase 2: DFS dari state subgroup menuju solved, hanya gerakan H.
  function phase2(depth, togo, urtodf, urf, within, parity, lastFace) {
    if (++spent > budget) { stop = true; return false; }
    if (togo === 0) return dist2(urtodf, urf, within, parity) === 0;
    if (dist2(urtodf, urf, within, parity) > togo) return false;
    const next = NEXT2[lastFace];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1,
        T.urtodf[urtodf * 18 + m], T.urftodlf[urf * 18 + m],
        T.frtobr[within * 18 + m], parityAfter(parity, m), (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  // Dari akhir fase 1 (path[0..d1)), hitung koordinat fase 2 dan cari
  // penyelesaian di dalamnya dengan panjang total < bestLen.
  function startPhase2(d1) {
    let urf = c0.urftodlf;
    let fr = c0.frtobr;
    let parity = c0.parity;
    let urtoul = c0.urtoul;
    let ubdf = c0.ubdf;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urf = T.urftodlf[urf * 18 + m];
      fr = T.frtobr[fr * 18 + m];
      parity = parityAfter(parity, m);
      urtoul = T.urtoul[urtoul * 18 + m];
      ubdf = T.ubdf[ubdf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubdf];
    if (urtodf < 0) return;
    const within = fr % 24;
    const lastFace = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(urtodf, urf, within, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urf, within, parity, lastFace)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (firstOnly) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  // Fase 1: DFS iterative deepening menuju subgroup.
  function phase1(depth, togo, flip, twist, slice, lastFace) {
    if (++spent > budget) { stop = true; return; }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !isPhase2Move(path[depth - 1]))) {
        startPhase2(depth);
      }
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[lastFace];
    if (!orderMoves) {
      for (let k = 0; k < next.length; k++) {
        const m = next[k];
        path[depth] = m;
        phase1(depth + 1, togo - 1,
          T.flip[flip * 18 + m], T.twist[twist * 18 + m],
          T.slice[slice * 18 + m], (m / 3) | 0);
        if (stop) return;
      }
      return;
    }
    // Urutkan kandidat berdasarkan jarak fase-1 sesudah gerakan (yang
    // paling mendekati subgroup dicoba dulu) — insertion sort pada
    // scratch array baris depth ini, tanpa alokasi.
    const base = depth * CAND_N;
    let n = 0;
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      const f2 = T.flip[flip * 18 + m];
      const t2 = T.twist[twist * 18 + m];
      const s2 = T.slice[slice * 18 + m];
      const d = dist1(f2, t2, s2);
      let j = n;
      while (j > 0 && candD[base + j - 1] > d) {
        candM[base + j] = candM[base + j - 1]; candF[base + j] = candF[base + j - 1];
        candT[base + j] = candT[base + j - 1]; candS[base + j] = candS[base + j - 1]; candD[base + j] = candD[base + j - 1];
        j--;
      }
      candM[base + j] = m; candF[base + j] = f2; candT[base + j] = t2; candS[base + j] = s2; candD[base + j] = d;
      n++;
    }
    for (let k = 0; k < n; k++) {
      path[depth] = candM[base + k];
      phase1(depth + 1, togo - 1, candF[base + k], candT[base + k], candS[base + k], (candM[base + k] / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) {
    phase1(0, d1, c0.flip, c0.twist, c0.slice, 6);
  }
  return { moves: best, nodes: spent };
}
