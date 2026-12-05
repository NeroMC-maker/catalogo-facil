/**
 * Conversión tolerante de los valores que escribe la gente en un Excel:
 * precios con símbolo de moneda, "Sí"/"si"/"x", listas separadas por coma, etc.
 */

export type ValorCelda = string | number | boolean | Date | null | undefined;

export function texto(v: ValorCelda): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/**
 * Lee un número escrito a mano. Acepta "45000", "45.000", "$ 45.000", "19,90",
 * "1.234,50" y "1,234.50". Devuelve `undefined` si la celda está vacía y `NaN`
 * si no se entiende.
 */
export function numero(v: ValorCelda): number | undefined {
  if (typeof v === "number") return v;
  let s = texto(v);
  if (!s) return undefined;
  s = s.replace(/[^\d.,-]/g, "");
  if (!s || s === "-") return NaN;

  const ultimoPunto = s.lastIndexOf(".");
  const ultimaComa = s.lastIndexOf(",");
  if (ultimoPunto >= 0 && ultimaComa >= 0) {
    // El separador que aparece al final es el decimal.
    const decimal = ultimoPunto > ultimaComa ? "." : ",";
    const miles = decimal === "." ? "," : ".";
    s = s.split(miles).join("").replace(decimal, ".");
  } else if (ultimoPunto >= 0 || ultimaComa >= 0) {
    const sep = ultimoPunto >= 0 ? "." : ",";
    const partes = s.split(sep);
    // "45.000" o "1.200.000": separador de miles. "19.90" o "19,9": decimal.
    const esMiles = partes.length > 2 || (partes.length === 2 && partes[1].length === 3);
    s = esMiles ? partes.join("") : partes.join(".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

const SI = new Set(["si", "sí", "s", "yes", "y", "true", "verdadero", "x", "1", "publicado", "activo", "visible"]);
const NO = new Set(["no", "n", "false", "falso", "0", "borrador", "oculto", "inactivo"]);

/** Devuelve true/false, o `undefined` si la celda está vacía o no se entiende. */
export function booleano(v: ValorCelda): boolean | undefined {
  if (typeof v === "boolean") return v;
  const s = texto(v).toLowerCase();
  if (!s) return undefined;
  if (SI.has(s)) return true;
  if (NO.has(s)) return false;
  return undefined;
}

/** Separa una lista escrita con comas, punto y coma o saltos de línea. */
export function lista(v: ValorCelda): string[] {
  return texto(v)
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Separa enlaces de imágenes (comas, espacios o saltos de línea). */
export function enlaces(v: ValorCelda): string[] {
  return texto(v)
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function esEnlaceValido(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Comprueba el dígito verificador de un GTIN-12 (UPC) o GTIN-13 (EAN).
 * https://www.gs1.org/services/how-calculate-check-digit-manually
 */
export function codigoBarrasValido(codigo: string): boolean {
  const valor = codigo.trim();
  if (!/^\d{12}$|^\d{13}$/.test(valor)) return false;

  let suma = 0;
  let peso = 3;
  for (let i = valor.length - 2; i >= 0; i--) {
    suma += Number(valor[i]) * peso;
    peso = peso === 3 ? 1 : 3;
  }
  const digitoEsperado = (10 - (suma % 10)) % 10;
  return Number(valor[valor.length - 1]) === digitoEsperado;
}
