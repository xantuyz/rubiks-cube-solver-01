// cube.ts — model cubie kubus 3x3x3.
//
// Representasi: cp[8]/co[8] untuk corner, ep[12]/eo[12] untuk edge.
// Corner 0..7 = URF UFL ULB UBR DFR DLF DBL DRB; edge 0..11 =
// UR UF UL UB DR DF DL DB FR FL BL BR. co[i] = berapa langkah warna U/D
// dari piece di posisi i bergeser dari slot U/D-nya; eo[i] analog untuk edge.
// Gerakan bernomor m = face*3 + power, face 0..5 = U R F D L B,
// power 0 = quarter searah jarum jam, 1 = half, 2 = counter-quarter.
//
// String facelet (cube.txt) mengikuti urutan Kociemba: face U,R,F,D,L,B,
// masing-masing 9 huruf dibaca baris demi baris dari luar. Kubus solved:
// UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB.

export const FACES = 'URFDLB';

// Tabel gerakan dasar: untuk tiap face, permutasi + perubahan orientasi
// bila gerakan itu diterapkan setelah state sekarang (komposisi S o M:
// posisi tujuan t menerima piece dari posisi BASIC.cp[t]).
// Data ini adalah definisi standar gerakan kubus (Kociemba).
export const BASIC = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// Warna tiap piece (urutan kanonik): huruf pertama selalu warna U/D
// untuk corner, dan warna "primer" untuk edge.
export const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Indeks facelet tiap posisi corner/edge. Slot 0 sebuah corner selalu
// facelet U/D-nya; slot 0 sebuah edge selalu facelet warna primernya.
// f(face, n) = 9*indexFace + (n-1).
const _f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
export const CORNER_FACELET = [
  [_f('U', 9), _f('R', 1), _f('F', 3)], [_f('U', 7), _f('F', 1), _f('L', 3)],
  [_f('U', 1), _f('L', 1), _f('B', 3)], [_f('U', 3), _f('B', 1), _f('R', 3)],
  [_f('D', 3), _f('F', 9), _f('R', 7)], [_f('D', 1), _f('L', 9), _f('F', 7)],
  [_f('D', 7), _f('B', 9), _f('L', 7)], [_f('D', 9), _f('R', 9), _f('B', 7)],
];
export const EDGE_FACELET = [
  [_f('U', 6), _f('R', 2)], [_f('U', 8), _f('F', 2)], [_f('U', 4), _f('L', 2)], [_f('U', 2), _f('B', 2)],
  [_f('D', 6), _f('R', 8)], [_f('D', 2), _f('F', 8)], [_f('D', 4), _f('L', 8)], [_f('D', 8), _f('B', 8)],
  [_f('F', 6), _f('R', 4)], [_f('F', 4), _f('L', 6)], [_f('B', 6), _f('L', 4)], [_f('B', 4), _f('R', 6)],
];

export function solvedState() {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneState(s) {
  return { cp: s.cp.slice(), co: s.co.slice(), ep: s.ep.slice(), eo: s.eo.slice() };
}

// Terapkan satu putaran face (quarter turn) ke state, in place.
export function applyBasic(st, face) {
  const b = BASIC[face];
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let t = 0; t < 8; t++) {
    const from = b.cp[t];
    cp[t] = st.cp[from];
    co[t] = (st.co[from] + b.co[t]) % 3;
  }
  for (let t = 0; t < 12; t++) {
    const from = b.ep[t];
    ep[t] = st.ep[from];
    eo[t] = (st.eo[from] + b.eo[t]) % 2;
  }
  st.cp = cp; st.co = co; st.ep = ep; st.eo = eo;
  return st;
}

// Terapkan gerakan bernomor m (0..17), in place.
export function applyMove(st, m) {
  const face = (m / 3) | 0;
  const times = (m % 3) + 1;
  for (let k = 0; k < times; k++) applyBasic(st, face);
  return st;
}

export function applyMoves(st, moves) {
  for (const m of moves) applyMove(st, m);
  return st;
}

export function isSolved(st) {
  for (let i = 0; i < 8; i++) if (st.cp[i] !== i || st.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (st.ep[i] !== i || st.eo[i] !== 0) return false;
  return true;
}

export function toFacelets(st) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + st.co[i]) % 3]] = CORNER_COLOR[st.cp[i]][n];
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + st.eo[i]) % 2]] = EDGE_COLOR[st.ep[i]][n];
  }
  return out.join('');
}

// Parse string facelet 54 huruf menjadi state, atau null bila tidak valid.
export function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const st = solvedState();
  const seenC = new Array(8).fill(false);
  for (let i = 0; i < 8; i++) {
    const a = s[CORNER_FACELET[i][0]], b = s[CORNER_FACELET[i][1]], c = s[CORNER_FACELET[i][2]];
    let piece = -1;
    for (let j = 0; j < 8; j++) {
      const cc = CORNER_COLOR[j];
      if ((cc[0] === a || cc[0] === b || cc[0] === c) &&
          (cc[1] === a || cc[1] === b || cc[1] === c) &&
          (cc[2] === a || cc[2] === b || cc[2] === c)) { piece = j; break; }
    }
    if (piece < 0 || seenC[piece]) return null;
    seenC[piece] = true;
    // Warna U/D piece ini ada di slot mana? co = posisi slot itu.
    const ud = CORNER_COLOR[piece][0];
    const slot = ud === a ? 0 : ud === b ? 1 : 2;
    st.cp[i] = piece;
    st.co[i] = slot;
  }
  const seenE = new Array(12).fill(false);
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let piece = -1;
    for (let j = 0; j < 12; j++) {
      const ec = EDGE_COLOR[j];
      if ((ec[0] === a && ec[1] === b) || (ec[0] === b && ec[1] === a)) { piece = j; break; }
    }
    if (piece < 0 || seenE[piece]) return null;
    seenE[piece] = true;
    st.ep[i] = piece;
    st.eo[i] = EDGE_COLOR[piece][0] === a ? 0 : 1;
  }
  if (toFacelets(st) !== s) return null;
  return st;
}

export function moveName(m) {
  return FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
}

export function movesToString(moves) {
  return moves.map(moveName).join(' ');
}

export function parseMoveToken(tok) {
  const m = /^([URFDLB])([2']?)$/.exec(tok);
  if (m === null) return -1;
  return FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2);
}

// ---------------------------------------------------------------------------
// Rotasi kubus utuh (relabel face) untuk multi-orientasi two-phase.
//
// pi adalah array 6 angka: pi[faceLama] = faceBaru (posisi yang ditempati
// face itu setelah rotasi). Rotasi yang dipakai: identitas, satu rotasi
// yang memetakan sumbu R-L menjadi sumbu U-D, satu lagi untuk sumbu F-B.
// Relabel bekerja lewat string facelet: stiker di (posisi i, slot k)
// pindah ke posisi yang face-set-nya pi dari face-set posisi i, pada slot
// yang facenya pi(face slot k); huruf warnanya ikut pi (warna menempel
// pada center, dan center pindah mengikuti pi).
// ---------------------------------------------------------------------------

// Cari posisi corner yang face-set-nya sama dengan himpunan huruf `set3`.
function findCornerByFaces(set3) {
  for (let j = 0; j < 8; j++) {
    const cc = CORNER_COLOR[j];
    if (set3.includes(cc[0]) && set3.includes(cc[1]) && set3.includes(cc[2])) return j;
  }
  return -1;
}

function findEdgeByFaces(set2) {
  for (let j = 0; j < 12; j++) {
    const ec = EDGE_COLOR[j];
    if (set2.includes(ec[0]) && set2.includes(ec[1])) return j;
  }
  return -1;
}

// Kubus yang sama dilihat dari orientasi lain: face pi[f] menjadi face f
// yang baru. Mengembalikan state baru.
export function relabelState(st, pi) {
  const s = toFacelets(st);
  const out = new Array(54);
  const piLetter = (ch) => FACES[pi[FACES.indexOf(ch)]];
  for (let i = 0; i < 8; i++) {
    const faces = [CORNER_COLOR[i][0], CORNER_COLOR[i][1], CORNER_COLOR[i][2]];
    const dest = findCornerByFaces(faces.map((f) => FACES[pi[FACES.indexOf(f)]]));
    for (let k = 0; k < 3; k++) {
      const newFace = FACES[pi[FACES.indexOf(faces[k])]];
      const slot = CORNER_COLOR[dest].indexOf(newFace);
      out[CORNER_FACELET[dest][slot]] = piLetter(s[CORNER_FACELET[i][k]]);
    }
  }
  for (let i = 0; i < 12; i++) {
    const faces = [EDGE_COLOR[i][0], EDGE_COLOR[i][1]];
    const dest = findEdgeByFaces(faces.map((f) => FACES[pi[FACES.indexOf(f)]]));
    for (let k = 0; k < 2; k++) {
      const newFace = FACES[pi[FACES.indexOf(faces[k])]];
      const slot = EDGE_COLOR[dest].indexOf(newFace);
      out[EDGE_FACELET[dest][slot]] = piLetter(s[EDGE_FACELET[i][k]]);
    }
  }
  // Face tengah ikut pi.
  for (let f = 0; f < 6; f++) out[9 * pi[f] + 4] = FACES[pi[f]];
  const relabeled = fromFacelets(out.join(''));
  if (relabeled === null) throw new Error('relabelState: hasil rotasi bukan kubus valid');
  return relabeled;
}

// Invers dari pi (array 6 angka).
export function invertPi(pi) {
  const inv = new Array(6);
  for (let f = 0; f < 6; f++) inv[pi[f]] = f;
  return inv;
}

// Petakan gerakan di frame terotasi kembali ke frame asli: gerakan pada
// face g di frame terotasi = gerakan pada face invPi[g] di frame asli.
export function unmapMove(m, invPi) {
  const face = (m / 3) | 0;
  return invPi[face] * 3 + (m % 3);
}

// Inversi state cubie: I.cp[t] = posisi piece t di S,
// I.co[t] = -S.co[pos] mod 3 (analog untuk edge, mod 2).
export function inverseState(s) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[s.cp[i]] = i; co[s.cp[i]] = (3 - s.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[s.ep[i]] = i; eo[s.ep[i]] = (2 - s.eo[i]) % 2; }
  return { cp, co, ep, eo };
}

// Balik urutan gerakan: urutan dibalik, tiap gerakan di-invers
// (quarter <-> counter-quarter, half tetap).
export function invertMoves(moves) {
  return moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1));
}

// Tiga orientasi: identitas (sumbu U-D), sumbu R-L jadi U-D, sumbu F-B jadi U-D.
export const ORIENTATIONS = [
  { pi: [0, 1, 2, 3, 4, 5], name: 'UD' },
  // Siklus R->U->L->D->R (rotasi 90 derajat terhadap sumbu F-B).
  { pi: [4, 0, 2, 1, 3, 5], name: 'RL' },
  // Siklus F->U->B->D->F (rotasi 90 derajat terhadap sumbu R-L).
  { pi: [5, 1, 0, 2, 4, 3], name: 'FB' },
];
