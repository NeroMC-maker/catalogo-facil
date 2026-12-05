/**
 * Columnas de la plantilla. Una sola definición la usan la plantilla, el
 * importador (para reconocer los encabezados) y la exportación del Excel
 * completado por la IA.
 */

import { TEXTOS_PT } from "./columnas-pt.js";

export type ClaveColumna =
  | "id"
  | "nombre"
  | "descripcion"
  | "marca"
  | "categoria"
  | "etiquetas"
  | "opcion1Nombre"
  | "opcion1Valor"
  | "opcion2Nombre"
  | "opcion2Valor"
  | "opcion3Nombre"
  | "opcion3Valor"
  | "precio"
  | "precioAntes"
  | "costo"
  | "sku"
  | "codigoBarras"
  | "stock"
  | "pesoKg"
  | "imagenes"
  | "imagenVariante"
  | "estado"
  | "fisico"
  | "notasIa"
  | "tituloSeo"
  | "descripcionSeo"
  | "preguntasIa";

export interface Columna {
  clave: ClaveColumna;
  titulo: string;
  /** Otros nombres que aceptamos al importar (en minúsculas y sin tildes). */
  alias?: string[];
  obligatoria?: boolean;
  /** Se repite en cada fila (variante) o solo en la primera fila del producto. */
  nivel: "producto" | "variante";
  ancho: number;
  ayuda: string;
  ejemplo?: string;
  lista?: string[];
  /** Columnas que puede rellenar la IA si quedan vacías. */
  ia?: boolean;
}

export const COLUMNAS: Columna[] = [
  {
    clave: "id",
    titulo: "ID producto",
    alias: ["id", "codigo producto", "handle", "url"],
    obligatoria: true,
    nivel: "producto",
    ancho: 18,
    ayuda:
      "Código corto que identifica el producto. Repite el mismo ID en cada fila de sus variantes (tallas, colores). Sin espacios: usa guiones.",
    ejemplo: "polera-basica",
  },
  {
    clave: "nombre",
    titulo: "Nombre",
    alias: ["titulo", "nombre producto", "producto"],
    obligatoria: true,
    nivel: "producto",
    ancho: 28,
    ayuda: "Nombre del producto, tal como lo verá el cliente.",
    ejemplo: "Polera básica de algodón",
  },
  {
    clave: "descripcion",
    titulo: "Descripción",
    nivel: "producto",
    ancho: 40,
    ayuda: "Puedes dejarla vacía: la IA la escribe con lo que pongas en «Notas para la IA».",
    ia: true,
  },
  { clave: "marca", titulo: "Marca", alias: ["vendor", "proveedor"], nivel: "producto", ancho: 14, ayuda: "Opcional." },
  {
    clave: "categoria",
    titulo: "Categoría",
    alias: ["categorias"],
    nivel: "producto",
    ancho: 22,
    ayuda: "Usa «>» para subcategorías. Ejemplo: Ropa > Poleras. Si la dejas vacía, la IA sugiere una.",
    ejemplo: "Ropa > Poleras",
    ia: true,
  },
  {
    clave: "etiquetas",
    titulo: "Etiquetas",
    alias: ["tags"],
    nivel: "producto",
    ancho: 22,
    ayuda: "Separadas por coma. Si la dejas vacía, la IA sugiere algunas.",
    ejemplo: "algodón, verano, unisex",
    ia: true,
  },
  {
    clave: "opcion1Nombre",
    titulo: "Opción 1 nombre",
    nivel: "producto",
    ancho: 14,
    ayuda: "Si el producto tiene variantes: qué cambia. Ejemplo: Talla.",
    ejemplo: "Talla",
  },
  { clave: "opcion1Valor", titulo: "Opción 1 valor", nivel: "variante", ancho: 14, ayuda: "Ejemplo: M.", ejemplo: "M" },
  { clave: "opcion2Nombre", titulo: "Opción 2 nombre", nivel: "producto", ancho: 14, ayuda: "Ejemplo: Color.", ejemplo: "Color" },
  { clave: "opcion2Valor", titulo: "Opción 2 valor", nivel: "variante", ancho: 14, ayuda: "Ejemplo: Negro.", ejemplo: "Negro" },
  { clave: "opcion3Nombre", titulo: "Opción 3 nombre", nivel: "producto", ancho: 14, ayuda: "Opcional." },
  { clave: "opcion3Valor", titulo: "Opción 3 valor", nivel: "variante", ancho: 14, ayuda: "Opcional." },
  {
    clave: "precio",
    titulo: "Precio",
    alias: ["precio venta", "price"],
    obligatoria: true,
    nivel: "variante",
    ancho: 12,
    ayuda: "Solo el número, sin símbolo de moneda ni puntos de miles. Ejemplo: 45000 o 19.90.",
    ejemplo: "45000",
  },
  {
    clave: "precioAntes",
    titulo: "Precio antes",
    alias: ["precio tachado", "precio comparacion", "precio anterior"],
    nivel: "variante",
    ancho: 12,
    ayuda: "Opcional. Precio tachado para mostrar una oferta. Debe ser mayor que el precio.",
  },
  { clave: "costo", titulo: "Costo", nivel: "variante", ancho: 10, ayuda: "Opcional. No lo ve el cliente; sirve para calcular tu margen." },
  { clave: "sku", titulo: "SKU", nivel: "variante", ancho: 14, ayuda: "Código interno de inventario. Si lo usas, no puede repetirse." },
  {
    clave: "codigoBarras",
    titulo: "Código de barras",
    alias: ["ean", "gtin", "upc", "barcode"],
    nivel: "variante",
    ancho: 16,
    ayuda: "Opcional. EAN o GTIN. Ayuda a aparecer en Google Shopping.",
  },
  { clave: "stock", titulo: "Stock", alias: ["inventario", "cantidad"], nivel: "variante", ancho: 8, ayuda: "Unidades disponibles. Vacío = no controlar stock." },
  { clave: "pesoKg", titulo: "Peso (kg)", alias: ["peso"], nivel: "variante", ancho: 10, ayuda: "En kilos. Ejemplo: 0.25. Lo usan las plataformas para calcular el envío." },
  {
    clave: "imagenes",
    titulo: "Imágenes",
    alias: ["imagenes urls", "fotos", "images"],
    nivel: "producto",
    ancho: 40,
    ayuda: "Enlaces públicos (https://...) separados por coma. La primera es la foto principal.",
  },
  {
    clave: "imagenVariante",
    titulo: "Imagen de la variante",
    nivel: "variante",
    ancho: 30,
    ayuda: "Opcional. Enlace a la foto de esta variante (por ejemplo, del color).",
  },
  {
    clave: "estado",
    titulo: "Estado",
    nivel: "producto",
    ancho: 12,
    ayuda: "Publicado o Borrador. Vacío = Borrador, para que lo revises antes de mostrarlo.",
    lista: ["Publicado", "Borrador"],
  },
  {
    clave: "fisico",
    titulo: "¿Producto físico?",
    alias: ["fisico", "producto fisico"],
    nivel: "producto",
    ancho: 12,
    ayuda: "Sí si se envía por correo o courier. No si es digital o un servicio. Vacío = Sí.",
    lista: ["Sí", "No"],
  },
  {
    clave: "notasIa",
    titulo: "Notas para la IA",
    alias: ["notas", "datos para la ia", "informacion para la ia"],
    nivel: "producto",
    ancho: 40,
    ayuda:
      "Todo lo que sabes del producto: material, medidas, para quién es, beneficios, cuidados. La IA solo usa estos datos; no inventa.",
    ejemplo: "100% algodón peinado, 180 g. Corte recto unisex. Lavar en frío. Hecha en Perú.",
  },
  {
    clave: "tituloSeo",
    titulo: "Título SEO",
    nivel: "producto",
    ancho: 28,
    ayuda: "Título que aparece en Google (máx. 60 caracteres). Si lo dejas vacío, lo escribe la IA.",
    ia: true,
  },
  {
    clave: "descripcionSeo",
    titulo: "Descripción SEO",
    nivel: "producto",
    ancho: 40,
    ayuda: "Texto bajo el título en Google (máx. 155 caracteres). Si lo dejas vacío, lo escribe la IA.",
    ia: true,
  },
  {
    clave: "preguntasIa",
    titulo: "Preguntas de la IA",
    nivel: "producto",
    ancho: 40,
    ayuda:
      "La IA escribe aquí lo que necesita saber. Responde agregando el dato en «Notas para la IA» y vuelve a pasar el archivo.",
  },
];

/** Normaliza un encabezado para compararlo: sin tildes, asteriscos ni mayúsculas. */
export function normalizarEncabezado(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[*¿?]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Idiomas de la plantilla: español (por defecto) y portugués de Brasil. */
export type IdiomaPlantilla = "es" | "pt";

/** Las columnas con los títulos, ayudas y listas en el idioma pedido. */
export function columnasEn(idioma: IdiomaPlantilla = "es"): Columna[] {
  if (idioma === "es") return COLUMNAS;
  return COLUMNAS.map((c) => ({ ...c, ...TEXTOS_PT[c.clave] }));
}

const indice = new Map<string, ClaveColumna>();
for (const c of COLUMNAS) {
  indice.set(normalizarEncabezado(c.titulo), c.clave);
  // También reconocemos los títulos de la plantilla en portugués.
  indice.set(normalizarEncabezado(TEXTOS_PT[c.clave].titulo), c.clave);
  for (const a of c.alias ?? []) indice.set(normalizarEncabezado(a), c.clave);
}

export function claveDeEncabezado(texto: string): ClaveColumna | undefined {
  return indice.get(normalizarEncabezado(texto));
}

export const NOMBRE_HOJA_PRODUCTOS = "Productos";
export const NOMBRES_HOJA_PRODUCTOS: Record<IdiomaPlantilla, string> = { es: NOMBRE_HOJA_PRODUCTOS, pt: "Produtos" };
