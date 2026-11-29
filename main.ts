// main.ts — entrypoint: baca /input/<id>/cube.txt, tulis
// /output/<id>/solution.txt untuk tiap kubus.
//
// Orkestrasi per kubus (semua anggaran berupa node count, deterministik):
//   - Enam pencarian two-phase: tiga orientasi sumbu (UD, RL, FB) masing-
//     masing pada kubus asli dan pada kubus inversnya (solusi invers
//     dibalik untuk dipakai pada kubus asli). Kubus invers menjelajahi
//     ruang pencarian yang berbeda dan terukur menemukan solusi yang
//     lebih pendek pada sebagian kubus.
//   - Fase A: solusi pertama (<=22 gerakan) di tiap pencarian, simpan
//     yang terpendek sebagai fallback — selalu ada.
//   - Fase B: perbaiki dengan sisa node budget di tiap pencarian,
//     memakai solusi terbaik sejauh ini sebagai seed.
// Setiap solusi di-replay ke solved sebelum ditulis; bila verifikasi
// gagal, solusi itu dibuang dan fallback dipertahankan.

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fromFacelets, cloneState, applyMoves, isSolved, inverseState, invertMoves,
  relabelState, invertPi, unmapMove, ORIENTATIONS, movesToString,
} from './cube.ts';
import { initTables, initialCoords } from './tables.ts';
import { solveTwoPhase } from './twophase.ts';

// Anggaran node per kubus per pencarian (disetel dari pengukuran lokal;
// total run ditargetkan <= ~15 detik di VM ini, jauh di bawah wall 60 dtk).
const PHASE_A_BUDGET = 1000000;
const PHASE_B_BUDGET = 3000000;
// Bila sudah mencapai panjang ini, fase B dilewati (sudah sangat baik).
const STOP_LEN = 16;

function mapIntoFrame(moves, pi) {
  return moves.map((m) => pi[(m / 3) | 0] * 3 + (m % 3));
}

function mapOutOfFrame(moves, invPi) {
  return moves.map((m) => unmapMove(m, invPi));
}

function verifies(state, moves) {
  const test = cloneState(state);
  applyMoves(test, moves);
  return isSolved(test);
}

// Satu pencarian two-phase pada `src` (kubus asli atau inversnya) dalam
// frame orientasi `pi`; solusi dipetakan kembali ke frame `target`
// (kubus yang diverifikasi). Mengembalikan solusi terverifikasi atau null.
function searchOnce(T, src, target, pi, budget, first, seedBest) {
  const invPi = invertPi(pi);
  const rel = relabelState(src, pi);
  const res = solveTwoPhase(T, initialCoords(rel), {
    maxLength: 22, budget, firstOnly: first, seedBest, orderMoves: false,
  });
  if (res.moves === null) return null;
  const mapped = mapOutOfFrame(res.moves, invPi);
  return verifies(target, mapped) ? mapped : null;
}

function solveCube(T, state) {
  const inv = inverseState(state);
  // Enam pekerjaan: 3 orientasi x {asli, invers}.
  const jobs = [];
  for (const o of ORIENTATIONS) {
    jobs.push({ src: state, target: state, pi: o.pi, invert: false });
    jobs.push({ src: inv, target: inv, pi: o.pi, invert: true });
  }
  let best = null;
  let bestLen = 23;
  const consider = (cand) => {
    if (cand !== null && cand.length < bestLen) { best = cand; bestLen = cand.length; }
  };

  // Fase A — solusi pertama di tiap pekerjaan.
  for (const j of jobs) {
    const found = searchOnce(T, j.src, j.target, j.pi, PHASE_A_BUDGET, true, null);
    if (found !== null) consider(j.invert ? invertMoves(found) : found);
  }

  // Fase B — perbaikan dengan seed solusi terbaik.
  if (best !== null && bestLen > STOP_LEN) {
    for (const j of jobs) {
      if (bestLen <= STOP_LEN) break;
      const seedOrig = j.invert ? invertMoves(best) : best;
      const seed = mapIntoFrame(seedOrig, j.pi);
      const found = searchOnce(T, j.src, j.target, j.pi, PHASE_B_BUDGET, false, seed);
      if (found !== null) consider(j.invert ? invertMoves(found) : found);
    }
  }

  return best === null ? [] : best;
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const T = initTables();
for (const id of readdirSync(I).sort()) {
  // Hanya direktori instance (i001..i010) yang dijawab; file lain di
  // /input (bila ada) dilewati agar tidak menggagalkan satu run.
  if (!statSync(join(I, id)).isDirectory()) continue;
  const text = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const state = fromFacelets(text);
  let moves = [];
  if (state !== null) moves = solveCube(T, state);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.length === 0 ? '\n' : movesToString(moves) + '\n');
}
