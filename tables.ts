// tables.ts — koordinat Kociemba + tabel gerakan + tabel pruning.
//
// Semua tabel DIBANGUN saat runtime (BFS / enumerasi), tidak ada file data.
// Koordinat (semua dihitung dari representasi cubie):
//   twist    orientasi corner, 3^7 = 2187
//   flip     orientasi edge, 2^11 = 2048
//   slice    posisi 4 edge slice (FR,FL,BL,BR) di antara 12 posisi: C(12,4)=495
//   frtobr   slice + urutan keempat edge slice itu: 495*24 = 11880
//   urftodlf permutasi 6 corner URF..DLF: C(8,6)*6! = 20160
//   urtoul   permutasi 3 edge UR,UF,UL: C(12,3)*3! = 1320
//   ubdf   permutasi 3 edge UB,DR,DF: 1320
//   urtodf   permutasi 6 edge UR..DF, hanya bermakna di dalam subgroup
//            (keenam edge di 8 posisi non-slice): C(8,6)*6! = 20160
//   parity   paritas permutasi corner: 2
//
// Ranking kombinasi memakai urutan colex: rank himpunan terurut menaik
// x0<...<x(k-1) adalah sum C(x_i, i+1). Ranking permutasi memakai kode
// Lehmer (faktorial). Untuk slice, ranking kombinasi dihitung "dari ujung"
// (posisi p dipetakan ke 11-p) sehingga state subgroup (edge slice tepat
// di posisi slice) mendapat rank 0 — itu yang membuat tabel pruning
// fase-2 bisa memakai indeks dalam-slice 0..23 sebagai indeks frtobr.

import { BASIC } from './cube.ts';

// ---------------------------------------------------------------------------
// Kombinatorik kecil
// ---------------------------------------------------------------------------

const CNK = [];
for (let n = 0; n <= 12; n++) {
  CNK[n] = [];
  for (let k = 0; k <= 12; k++) {
    if (k < 0 || k > n) CNK[n][k] = 0;
    else if (k === 0 || k === n) CNK[n][k] = 1;
    else CNK[n][k] = CNK[n - 1][k - 1] + CNK[n - 1][k];
  }
}
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

// Rank colex dari daftar posisi terurut menaik (panjang k).
export function combRank(pos) {
  let r = 0;
  for (let i = 0; i < pos.length; i++) r += CNK[pos[i]][i + 1];
  return r;
}

// Unranking colex: k posisi terurut menaik dari rank, di antara 0..n-1.
export function combUnrank(rank, n, k) {
  const out = new Array(k);
  let r = rank;
  for (let i = k - 1; i >= 0; i--) {
    let x = i;
    while (x + 1 < n && CNK[x + 1][i + 1] <= r) x++;
    out[i] = x;
    r -= CNK[x][i + 1];
  }
  return out;
}

// Rank Lehmer dari `seq`: permutasi dari item-item terurut `items`
// (seq berisi item-item itu dalam suatu urutan).
export function permRank(seq, items) {
  const k = seq.length;
  const used = new Array(k).fill(false);
  let r = 0;
  for (let i = 0; i < k; i++) {
    let smaller = 0;
    for (let j = 0; j < k; j++) {
      if (items[j] === seq[i]) break;
      if (!used[j]) smaller++;
    }
    r += smaller * FACT[k - 1 - i];
    used[items.indexOf(seq[i])] = true;
  }
  return r;
}

// Unranking Lehmer: urutan item dari rank.
export function permUnrank(rank, items) {
  const k = items.length;
  const rest = items.slice();
  const out = new Array(k);
  let r = rank;
  for (let i = 0; i < k; i++) {
    const f = FACT[k - 1 - i];
    const q = (r / f) | 0;
    r -= q * f;
    out[i] = rest[q];
    rest.splice(q, 1);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Encode / decode koordinat dari array cubie.
// ---------------------------------------------------------------------------

export const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495, N_FRTOBR = 11880;
export const N_URFTODLF = 20160, N_URTOUL = 1320, N_UBTODF = 1320, N_URTODF = 20160;

// Twist: angka basis-3 dari co[0..6].
export function twistEncode(co) {
  let v = 0;
  for (let i = 0; i < 7; i++) v = 3 * v + co[i];
  return v;
}
export function twistDecode(idx, co) {
  let s = 0;
  for (let i = 6; i >= 0; i--) {
    co[i] = idx % 3;
    s += co[i];
    idx = (idx / 3) | 0;
  }
  co[7] = (3 - (s % 3)) % 3;
}

// Flip: angka basis-2 dari eo[0..10].
export function flipEncode(eo) {
  let v = 0;
  for (let i = 0; i < 11; i++) v = 2 * v + eo[i];
  return v;
}
export function flipDecode(idx, eo) {
  let s = 0;
  for (let i = 10; i >= 0; i--) {
    eo[i] = idx % 2;
    s += eo[i];
    idx = (idx / 2) | 0;
  }
  eo[11] = (2 - (s % 2)) % 2;
}

// Posisi (terurut menaik) dari piece-piece `lo..hi` di dalam array `arr`.
function positionsOf(arr, lo, hi) {
  const pos = [];
  for (let p = 0; p < arr.length; p++) if (arr[p] >= lo && arr[p] <= hi) pos.push(p);
  return pos;
}

// FRtoBR: idx = combRankDariUjung(posisi edge 8..11) * 24 + permRank.
export function frtobrEncode(ep) {
  const pos = positionsOf(ep, 8, 11);
  const mirrored = pos.map((p) => 11 - p).sort((a, b) => a - b);
  const comb = combRank(mirrored);
  const pieces = pos.map((p) => ep[p] - 8);
  return comb * 24 + permRank(pieces, [0, 1, 2, 3]);
}
export function frtobrDecode(idx, ep) {
  const comb = (idx / 24) | 0;
  const perm = idx % 24;
  const mirrored = combUnrank(comb, 12, 4);
  const pos = mirrored.map((p) => 11 - p).sort((a, b) => a - b);
  const pieces = permUnrank(perm, [8, 9, 10, 11]);
  for (let i = 0; i < 12; i++) ep[i] = -1;
  for (let i = 0; i < 4; i++) ep[pos[i]] = pieces[i];
}

// URFtoDLF: idx = combRank(posisi corner 0..5) * 720 + permRank.
export function urftodlfEncode(cp) {
  const pos = positionsOf(cp, 0, 5);
  const comb = combRank(pos);
  const pieces = pos.map((p) => cp[p]);
  return comb * 720 + permRank(pieces, [0, 1, 2, 3, 4, 5]);
}
export function urftodlfDecode(idx, cp) {
  const comb = (idx / 720) | 0;
  const perm = idx % 720;
  const pos = combUnrank(comb, 8, 6);
  const pieces = permUnrank(perm, [0, 1, 2, 3, 4, 5]);
  for (let i = 0; i < 8; i++) cp[i] = -1;
  for (let i = 0; i < 6; i++) cp[pos[i]] = pieces[i];
}

// URtoUL: idx = combRank(posisi edge 0..2) * 6 + permRank.
export function urtoulEncode(ep) {
  const pos = positionsOf(ep, 0, 2);
  return combRank(pos) * 6 + permRank(pos.map((p) => ep[p]), [0, 1, 2]);
}
export function urtoulDecode(idx, ep) {
  const comb = (idx / 6) | 0;
  const perm = idx % 6;
  const pos = combUnrank(comb, 12, 3);
  const pieces = permUnrank(perm, [0, 1, 2]);
  for (let i = 0; i < 12; i++) ep[i] = -1;
  for (let i = 0; i < 3; i++) ep[pos[i]] = pieces[i];
}

// UBtoDF: idx = combRank(posisi edge 3..5) * 6 + permRank.
export function ubdfEncode(ep) {
  const pos = positionsOf(ep, 3, 5);
  return combRank(pos) * 6 + permRank(pos.map((p) => ep[p]), [3, 4, 5]);
}
export function ubdfDecode(idx, ep) {
  const comb = (idx / 6) | 0;
  const perm = idx % 6;
  const pos = combUnrank(comb, 12, 3);
  const pieces = permUnrank(perm, [3, 4, 5]);
  for (let i = 0; i < 12; i++) ep[i] = -1;
  for (let i = 0; i < 3; i++) ep[pos[i]] = pieces[i];
}

// URtoDF: hanya valid bila keenam edge 0..5 berada di posisi 0..7
// (di dalam subgroup). idx = combRank(posisi, di antara 8) * 720 + perm.
export function urtodfEncode(ep) {
  const pos = positionsOf(ep, 0, 5);
  for (const p of pos) if (p > 7) return -1;
  return combRank(pos) * 720 + permRank(pos.map((p) => ep[p]), [0, 1, 2, 3, 4, 5]);
}
export function urtodfDecode(idx, ep) {
  const comb = (idx / 720) | 0;
  const perm = idx % 720;
  const pos = combUnrank(comb, 8, 6);
  const pieces = permUnrank(perm, [0, 1, 2, 3, 4, 5]);
  for (let i = 0; i < 12; i++) ep[i] = -1;
  for (let i = 0; i < 6; i++) ep[pos[i]] = pieces[i];
}

// Paritas permutasi corner (jumlah inversi mod 2).
export function cornerParity(cp) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cp[j] > cp[i]) s++;
  return s % 2;
}

// Quarter turn membalik paritas corner; half turn tidak.
export function parityAfter(parity, m) {
  return (m % 3 === 1) ? parity : parity ^ 1;
}

// Gerakan fase 2 saja: U,U2,U',R2,F2,D,D2,D',L2,B2.
export const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;
export function isPhase2Move(m) { return IN_MOVES2[m] === 1; }

// Gerakan yang diizinkan setelah face `last` (6 = tidak ada gerakan
// sebelumnya): tidak ada face yang sama dua kali, dan face berlawanan
// hanya dalam urutan U D, R L, F B.
export const NEXT1 = [];
export const NEXT2 = [];
for (let last = 0; last <= 6; last++) {
  const a = [], b = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) {
      for (let p = 0; p < 3; p++) a.push(face * 3 + p);
    }
  }
  for (const m of MOVES2) {
    const face = (m / 3) | 0;
    if (last === 6 || (face !== last && face !== last - 3)) b.push(m);
  }
  NEXT1.push(Int8Array.from(a));
  NEXT2.push(Int8Array.from(b));
}

// ---------------------------------------------------------------------------
// Pembangunan tabel gerakan.
// ---------------------------------------------------------------------------

// Terapkan gerakan dasar `face` pada array permutasi `arr` (cp atau ep)
// yang mungkin berisi -1 (posisi kosong): newArr[t] = arr[perm[t]].
function permuteArr(arr, perm, out) {
  for (let t = 0; t < arr.length; t++) out[t] = arr[perm[t]];
}

// Tabel gerakan untuk koordinat permutasi: decode -> apply -> encode.
function permMoveTable(decode, encode, size, corners, scratchLen) {
  const table = new Int32Array(size * 18);
  const arr = new Array(scratchLen);
  const out = new Array(scratchLen);
  for (let i = 0; i < size; i++) {
    decode(i, arr);
    for (let face = 0; face < 6; face++) {
      const perm = corners ? BASIC[face].cp : BASIC[face].ep;
      // Tiga power berturut-turut: quarter, half, counter-quarter.
      // Setelah power ke-2 (counter), satu aplikasi lagi mengembalikan.
      for (let p = 0; p < 3; p++) {
        permuteArr(arr, perm, out);
        for (let t = 0; t < scratchLen; t++) arr[t] = out[t];
        table[i * 18 + face * 3 + p] = encode(arr);
      }
      permuteArr(arr, perm, out);
      for (let t = 0; t < scratchLen; t++) arr[t] = out[t];
    }
  }
  return table;
}

function twistMoveTable() {
  const table = new Int32Array(N_TWIST * 18);
  const co = new Array(8);
  const next = new Array(8);
  for (let i = 0; i < N_TWIST; i++) {
    twistDecode(i, co);
    for (let face = 0; face < 6; face++) {
      const b = BASIC[face];
      for (let p = 0; p < 3; p++) {
        for (let t = 0; t < 8; t++) next[t] = (co[b.cp[t]] + b.co[t]) % 3;
        for (let t = 0; t < 8; t++) co[t] = next[t];
        table[i * 18 + face * 3 + p] = twistEncode(co);
      }
      for (let t = 0; t < 8; t++) next[t] = (co[b.cp[t]] + b.co[t]) % 3;
      for (let t = 0; t < 8; t++) co[t] = next[t];
    }
  }
  return table;
}

function flipMoveTable() {
  const table = new Int32Array(N_FLIP * 18);
  const eo = new Array(12);
  const next = new Array(12);
  for (let i = 0; i < N_FLIP; i++) {
    flipDecode(i, eo);
    for (let face = 0; face < 6; face++) {
      const b = BASIC[face];
      for (let p = 0; p < 3; p++) {
        for (let t = 0; t < 12; t++) next[t] = (eo[b.ep[t]] + b.eo[t]) % 2;
        for (let t = 0; t < 12; t++) eo[t] = next[t];
        table[i * 18 + face * 3 + p] = flipEncode(eo);
      }
      for (let t = 0; t < 12; t++) next[t] = (eo[b.ep[t]] + b.eo[t]) % 2;
      for (let t = 0; t < 12; t++) eo[t] = next[t];
    }
  }
  return table;
}

// ---------------------------------------------------------------------------
// BFS tabel pruning (queue-based, tiap state diperluas sekali).
// ---------------------------------------------------------------------------

function bfsPruning(size, moves, step) {
  const dist = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  dist[0] = 0;
  queue[0] = 0;
  let head = 0, tail = 1;
  while (head < tail) {
    const s = queue[head++];
    const d = dist[s] + 1;
    for (let k = 0; k < moves.length; k++) {
      const t = step(s, moves[k]);
      if (t >= 0 && t < size && dist[t] === 255) {
        dist[t] = d;
        queue[tail++] = t;
      }
    }
  }
  return dist;
}

// ---------------------------------------------------------------------------
// initTables: bangun semuanya sekali.
// ---------------------------------------------------------------------------

export function initTables() {
  const T = {};
  T.twist = twistMoveTable();
  T.flip = flipMoveTable();
  T.frtobr = permMoveTable(frtobrDecode, frtobrEncode, N_FRTOBR, false, 12);
  T.urftodlf = permMoveTable(urftodlfDecode, urftodlfEncode, N_URFTODLF, true, 8);
  T.urtodf = permMoveTable(urtodfDecode, urtodfEncode, N_URTODF, false, 12);
  T.urtoul = permMoveTable(urtoulDecode, urtoulEncode, N_URTOUL, false, 12);
  T.ubdf = permMoveTable(ubdfDecode, ubdfEncode, N_UBTODF, false, 12);

  // Tabel gerakan slice saja (495 x 18), diturunkan dari frtobr:
  // transisi slice tidak bergantung pada urutan dalam-slice.
  T.slice = new Int32Array(N_SLICE * 18);
  for (let s = 0; s < N_SLICE; s++) {
    for (let m = 0; m < 18; m++) T.slice[s * 18 + m] = (T.frtobr[s * 24 * 18 + m] / 24) | 0;
  }

  // Tabel gabung: (urtoul, ubdf) -> urtodf, masing-masing < 336
  // (di dalam subgroup, ketiga edge itu berada di 8 posisi non-slice).
  T.merge = new Int32Array(336 * 336);
  const a = new Array(12), b = new Array(12);
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      urtoulDecode(x, a);
      ubdfDecode(y, b);
      let bad = false;
      for (let i = 0; i < 12; i++) {
        if (a[i] !== -1) {
          if (b[i] !== -1) { bad = true; break; }
          b[i] = a[i];
        }
      }
      T.merge[x * 336 + y] = bad ? -1 : urtodfEncode(b);
    }
  }

  // Pruning fase 1: state = twist*495 + slice, dan flip*495 + slice.
  T.sliceTwist = bfsPruning(N_SLICE * N_TWIST, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
    (s, m) => {
      const tw = (s / N_SLICE) | 0, sl = s % N_SLICE;
      return T.twist[tw * 18 + m] * N_SLICE + T.slice[sl * 18 + m];
    });
  T.sliceFlip = bfsPruning(N_SLICE * N_FLIP, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
    (s, m) => {
      const fl = (s / N_SLICE) | 0, sl = s % N_SLICE;
      return T.flip[fl * 18 + m] * N_SLICE + T.slice[sl * 18 + m];
    });

  // Pruning fase 2: state = ((coord*24 + within) * 2 + parity).
  // `within` adalah indeks frtobr dengan comb=0 (edge slice di tempatnya
  // sebagai himpunan), jadi transisinya tinggal membaca tabel frtobr.
  const p2 = (coordTab) => bfsPruning(24 * N_URFTODLF * 2, MOVES2,
    (s, m) => {
      const parity = s % 2;
      const within = ((s / 2) | 0) % 24;
      const coord = (s / 48) | 0;
      return (coordTab[coord * 18 + m] * 24 + T.frtobr[within * 18 + m]) * 2 + parityAfter(parity, m);
    });
  T.sliceUrfParity = p2(T.urftodlf);
  T.sliceUrtodfParity = p2(T.urtodf);
  return T;
}

// Koordinat awal sebuah state cubie (untuk pencarian).
export function initialCoords(st) {
  const fr = frtobrEncode(st.ep);
  return {
    flip: flipEncode(st.eo),
    twist: twistEncode(st.co),
    slice: (fr / 24) | 0,
    frtobr: fr,
    urftodlf: urftodlfEncode(st.cp),
    urtoul: urtoulEncode(st.ep),
    ubdf: ubdfEncode(st.ep),
    parity: cornerParity(st.cp),
  };
}
