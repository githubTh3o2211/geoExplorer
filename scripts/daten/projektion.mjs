// Transversale Mercatorabbildung (Krüger-Reihe bis n³, Fehler unter 1 mm) für UTM und Gauß-Krüger, dazu der Übergang von WGS 84 auf Bessel (Potsdam-Datum).
const RAD = Math.PI / 180;
export function transversal({ a, f, lon0, k0, ost, zone = 0 }) {
  const n = f / (2 - f), A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64), e = Math.sqrt(f * (2 - f));
  const al = [n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16, (13 * n ** 2) / 48 - (3 * n ** 3) / 5, (61 * n ** 3) / 240], be = [n / 2 - (2 * n ** 2) / 3 + (37 * n ** 3) / 96, n ** 2 / 48 + n ** 3 / 15, (17 * n ** 3) / 480], de = [2 * n - (2 * n ** 2) / 3 - 2 * n ** 3, (7 * n ** 2) / 3 - (8 * n ** 3) / 5, (56 * n ** 3) / 15];
  return {
    hin(lon, lat) {
      const p = lat * RAD, l = (lon - lon0) * RAD, t = Math.sinh(Math.atanh(Math.sin(p)) - e * Math.atanh(e * Math.sin(p))), xi = Math.atan2(t, Math.cos(l)), et = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t));
      let x = et, y = xi; for (let j = 1; j <= 3; j++) { x += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * et); y += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * et); }
      return [zone + ost + k0 * A * x, k0 * A * y];
    },
    her(x, y) {
      const xi = y / (k0 * A), et = (x - zone - ost) / (k0 * A); let u = xi, v = et;
      for (let j = 1; j <= 3; j++) { u -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * et); v -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * et); }
      const c = Math.asin(Math.sin(u) / Math.cosh(v)); let p = c; for (let j = 1; j <= 3; j++) p += de[j - 1] * Math.sin(2 * j * c);
      return [lon0 + Math.atan2(Math.sinh(v), Math.cos(u)) / RAD, p / RAD];
    },
  };
}
export const utm32 = transversal({ a: 6378137, f: 1 / 298.257222101, lon0: 9, k0: 0.9996, ost: 500000 });
const gk3 = transversal({ a: 6377397.155, f: 1 / 299.1528128, lon0: 9, k0: 1, ost: 500000, zone: 3000000 });
/** Länge und Breite (ETRS 89) nach Gauß-Krüger, Zone 3. Übergang mit den sieben Parametern von EPSG 1777 (auf rund 3 m genau). */
export function nachGk3(lon, lat) {
  const a = 6378137, e2 = (2 - 1 / 298.257222101) / 298.257222101, p = lat * RAD, l = lon * RAD, N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), X = N * Math.cos(p) * Math.cos(l), Y = N * Math.cos(p) * Math.sin(l), Z = N * (1 - e2) * Math.sin(p);
  const [dx, dy, dz, rx, ry, rz] = [598.1, 73.7, 418.2, ...[0.202, 0.045, -2.455].map((s) => (s / 3600) * RAD)], m = 1 + 6.7e-6, x = (X - dx) / m, y = (Y - dy) / m, z = (Z - dz) / m;
  // Umkehrung der Positionsvektor-Drehung für kleine Winkel
  const u = x + rz * y - ry * z, v = -rz * x + y + rx * z, w = ry * x - rx * y + z, ab = 6377397.155, eb = (2 - 1 / 299.1528128) / 299.1528128, r = Math.hypot(u, v);
  let b = Math.atan2(w, r * (1 - eb)); for (let i = 0; i < 5; i++) { const nn = ab / Math.sqrt(1 - eb * Math.sin(b) ** 2); b = Math.atan2(w + eb * nn * Math.sin(b), r); }
  return gk3.hin(Math.atan2(v, u) / RAD, b / RAD);
}
