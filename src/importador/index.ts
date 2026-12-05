import ExcelJS from "exceljs";
import { aSlug, type Catalogo, type Problema, type Producto } from "../modelo.js";
import { COLUMNAS, NOMBRE_HOJA_PRODUCTOS, claveDeEncabezado, type ClaveColumna } from "../plantilla/columnas.js";
import { booleano, codigoBarrasValido, enlaces, esEnlaceValido, lista, numero, texto, type ValorCelda } from "./valores.js";

type FilaCruda = { numero: number; celdas: Partial<Record<ClaveColumna, ValorCelda>> };

/** Lee un .xlsx o .csv y devuelve los productos junto con los errores y avisos por fila. */
export async function importarArchivo(datos: Buffer, nombreArchivo: string): Promise<Catalogo> {
  const tabla = nombreArchivo.toLowerCase().endsWith(".csv") ? leerCsv(datos.toString("utf8")) : await leerXlsx(datos);
  return importarTabla(tabla);
}

/** Tabla genérica: la primera fila son los encabezados. */
export function importarTabla(tabla: ValorCelda[][]): Catalogo {
  const problemas: Problema[] = [];
  const [encabezados = [], ...resto] = tabla;

  const mapa = new Map<number, ClaveColumna>();
  const desconocidas: string[] = [];
  encabezados.forEach((h, i) => {
    const t = texto(h);
    if (!t) return;
    const clave = claveDeEncabezado(t);
    if (clave) mapa.set(i, clave);
    else desconocidas.push(t);
  });
  if (desconocidas.length) {
    problemas.push({ nivel: "aviso", fila: 1, mensaje: `Estas columnas no se reconocen y se van a ignorar: ${desconocidas.join(", ")}.` });
  }
  const presentes = new Set(mapa.values());
  const faltantes = COLUMNAS.filter((c) => c.obligatoria && !presentes.has(c.clave) && c.clave !== "id");
  if (faltantes.length) {
    problemas.push({
      nivel: "error",
      fila: 1,
      mensaje: `Faltan columnas obligatorias: ${faltantes.map((c) => c.titulo).join(", ")}. Usa la plantilla de Catálogo Fácil o renombra tus columnas.`,
    });
    return { productos: [], problemas };
  }

  const filas: FilaCruda[] = [];
  resto.forEach((valores, i) => {
    const celdas: FilaCruda["celdas"] = {};
    let vacia = true;
    mapa.forEach((clave, col) => {
      const v = valores[col];
      if (texto(v) !== "") vacia = false;
      celdas[clave] = v;
    });
    if (!vacia) filas.push({ numero: i + 2, celdas });
  });

  const productos = agrupar(filas, problemas);
  validarCatalogo(productos, problemas);
  problemas.sort((a, b) => (a.fila ?? 0) - (b.fila ?? 0));
  return { productos, problemas };
}

function agrupar(filas: FilaCruda[], problemas: Problema[]): Producto[] {
  const porId = new Map<string, Producto>();
  let anterior: Producto | undefined;

  for (const { numero: n, celdas } of filas) {
    const v = (c: ClaveColumna) => celdas[c];
    let id = aSlug(texto(v("id")));
    const nombre = texto(v("nombre"));

    if (!id && nombre) {
      id = aSlug(nombre);
      problemas.push({ nivel: "aviso", fila: n, mensaje: `Sin «ID producto»: se usará «${id}», sacado del nombre.` });
    } else if (!id && anterior) {
      id = anterior.id;
      problemas.push({ nivel: "aviso", fila: n, mensaje: `Sin «ID producto» ni nombre: se toma como otra variante de «${anterior.nombre}».` });
    } else if (!id) {
      problemas.push({ nivel: "error", fila: n, mensaje: "La fila no tiene «ID producto» ni «Nombre»." });
      continue;
    }

    let p = porId.get(id);
    if (!p) {
      const estado = booleano(v("estado"));
      p = {
        id,
        nombre,
        descripcion: texto(v("descripcion")) || undefined,
        marca: texto(v("marca")) || undefined,
        categoria: normalizarCategoria(texto(v("categoria"))) || undefined,
        etiquetas: lista(v("etiquetas")),
        opciones: [v("opcion1Nombre"), v("opcion2Nombre"), v("opcion3Nombre")].map(texto),
        variantes: [],
        imagenes: [],
        estado: estado ? "publicado" : "borrador",
        fisico: booleano(v("fisico")) ?? true,
        tituloSeo: texto(v("tituloSeo")) || undefined,
        descripcionSeo: texto(v("descripcionSeo")) || undefined,
        notasIa: texto(v("notasIa")) || undefined,
        preguntasIa: [],
        fila: n,
      };
      if (texto(v("estado")) && estado === undefined) {
        problemas.push({ nivel: "aviso", fila: n, producto: id, mensaje: `Estado «${texto(v("estado"))}» no reconocido: queda como Borrador.` });
      }
      if (!nombre) problemas.push({ nivel: "error", fila: n, producto: id, mensaje: "Falta el «Nombre» en la primera fila del producto." });

      for (const url of enlaces(v("imagenes"))) {
        if (esEnlaceValido(url)) p.imagenes.push(url);
        else problemas.push({ nivel: "error", fila: n, producto: id, mensaje: `La imagen «${url}» no es un enlace válido. Debe empezar con https://.` });
      }
      porId.set(id, p);
    } else if (nombre && nombre !== p.nombre && p.nombre) {
      problemas.push({ nivel: "aviso", fila: n, producto: id, mensaje: `Otro nombre para el mismo ID: se usa el de la fila ${p.fila} («${p.nombre}»).` });
    }
    anterior = p;

    // Nombres de opciones escritos solo en filas posteriores.
    [v("opcion1Nombre"), v("opcion2Nombre"), v("opcion3Nombre")].forEach((o, i) => {
      if (!p!.opciones[i] && texto(o)) p!.opciones[i] = texto(o);
    });

    const valores = [v("opcion1Valor"), v("opcion2Valor"), v("opcion3Valor")].map(texto);
    const precio = numero(v("precio"));
    if (precio === undefined) {
      problemas.push({ nivel: "error", fila: n, producto: id, mensaje: "Falta el precio." });
    } else if (Number.isNaN(precio) || precio < 0) {
      problemas.push({ nivel: "error", fila: n, producto: id, mensaje: `El precio «${texto(v("precio"))}» no es un número válido.` });
    }

    let precioAntes = numero(v("precioAntes"));
    if (precioAntes !== undefined && (Number.isNaN(precioAntes) || (precio !== undefined && precioAntes <= precio))) {
      problemas.push({
        nivel: "aviso",
        fila: n,
        producto: id,
        mensaje: "«Precio antes» debe ser un número mayor que el precio; se ignora.",
      });
      precioAntes = undefined;
    }

    const stock = numero(v("stock"));
    if (stock !== undefined && (Number.isNaN(stock) || !Number.isInteger(stock) || stock < 0)) {
      problemas.push({ nivel: "error", fila: n, producto: id, mensaje: `El stock «${texto(v("stock"))}» debe ser un número entero (0 o más).` });
    }
    const pesoKg = numero(v("pesoKg"));
    if (pesoKg !== undefined && (Number.isNaN(pesoKg) || pesoKg < 0)) {
      problemas.push({ nivel: "error", fila: n, producto: id, mensaje: `El peso «${texto(v("pesoKg"))}» no es válido. Escríbelo en kilos, por ejemplo 0.25.` });
    } else if (pesoKg !== undefined && pesoKg > 100) {
      problemas.push({ nivel: "aviso", fila: n, producto: id, mensaje: `Peso de ${pesoKg} kg: revisa que esté en kilos y no en gramos.` });
    }
    const costo = numero(v("costo"));
    const imagen = texto(v("imagenVariante")) || undefined;
    if (imagen && !esEnlaceValido(imagen)) {
      problemas.push({ nivel: "error", fila: n, producto: id, mensaje: `La imagen de la variante «${imagen}» no es un enlace válido.` });
    }

    p.variantes.push({
      valores,
      precio: precio !== undefined && !Number.isNaN(precio) ? precio : 0,
      precioAntes,
      costo: costo !== undefined && !Number.isNaN(costo) ? costo : undefined,
      sku: texto(v("sku")) || undefined,
      codigoBarras: texto(v("codigoBarras")) || undefined,
      stock: stock !== undefined && Number.isInteger(stock) && stock >= 0 ? stock : undefined,
      pesoKg: pesoKg !== undefined && !Number.isNaN(pesoKg) && pesoKg >= 0 ? pesoKg : undefined,
      imagen: imagen && esEnlaceValido(imagen) ? imagen : undefined,
      fila: n,
    });
  }

  // Recorta las opciones a las que realmente se usan y valida su consistencia.
  for (const p of porId.values()) {
    const usadas = p.opciones.map((nombre, i) => Boolean(nombre) || p.variantes.some((v) => v.valores[i]));
    for (let i = 0; i < 3; i++) {
      if (usadas[i] && !p.opciones[i]) {
        problemas.push({
          nivel: "error",
          fila: p.fila,
          producto: p.id,
          mensaje: `Hay valores en «Opción ${i + 1} valor» pero falta «Opción ${i + 1} nombre» (por ejemplo: Talla o Color).`,
        });
      }
    }
    const cantidad = usadas.lastIndexOf(true) + 1;
    p.opciones = p.opciones.slice(0, cantidad).map((o, i) => o || `Opción ${i + 1}`);
    for (const v of p.variantes) v.valores = v.valores.slice(0, cantidad);

    if (cantidad > 0) {
      for (const v of p.variantes) {
        const faltan = p.opciones.filter((_, i) => !v.valores[i]);
        if (faltan.length) {
          problemas.push({ nivel: "error", fila: v.fila, producto: p.id, mensaje: `A esta variante le falta el valor de: ${faltan.join(", ")}.` });
        }
      }
    }
  }
  return [...porId.values()];
}

function validarCatalogo(productos: Producto[], problemas: Problema[]) {
  const skus = new Map<string, number | undefined>();
  for (const p of productos) {
    if (p.opciones.length === 0 && p.variantes.length > 1) {
      problemas.push({
        nivel: "error",
        fila: p.variantes[1].fila,
        producto: p.id,
        mensaje: `El ID «${p.id}» aparece en ${p.variantes.length} filas pero no tiene opciones. Si son variantes, completa «Opción 1 nombre» y «Opción 1 valor»; si son productos distintos, usa IDs distintos.`,
      });
    }
    const combinaciones = new Map<string, number | undefined>();
    for (const v of p.variantes) {
      if (p.opciones.length) {
        const clave = v.valores.join(" / ").toLowerCase();
        if (combinaciones.has(clave)) {
          problemas.push({
            nivel: "error",
            fila: v.fila,
            producto: p.id,
            mensaje: `La variante «${v.valores.join(" / ")}» está repetida (también en la fila ${combinaciones.get(clave)}).`,
          });
        } else combinaciones.set(clave, v.fila);
      }
      if (v.sku) {
        if (skus.has(v.sku)) {
          problemas.push({ nivel: "error", fila: v.fila, producto: p.id, mensaje: `El SKU «${v.sku}» está repetido (también en la fila ${skus.get(v.sku)}).` });
        } else skus.set(v.sku, v.fila);
      }
      if (v.codigoBarras && !codigoBarrasValido(v.codigoBarras)) {
        problemas.push({
          nivel: "aviso",
          fila: v.fila,
          producto: p.id,
          mensaje: `El código de barras «${v.codigoBarras}» no tiene un dígito verificador EAN-13/UPC válido. Revísalo; Google Shopping puede rechazarlo.`,
        });
      }
    }
    if (p.tituloSeo && p.tituloSeo.length > 70) {
      problemas.push({ nivel: "aviso", fila: p.fila, producto: p.id, mensaje: `El título SEO tiene ${p.tituloSeo.length} caracteres; Google muestra unos 60.` });
    }
    if (p.descripcionSeo && p.descripcionSeo.length > 160) {
      problemas.push({ nivel: "aviso", fila: p.fila, producto: p.id, mensaje: `La descripción SEO tiene ${p.descripcionSeo.length} caracteres; Google muestra unos 155.` });
    }
    if (p.imagenes.length === 0 && !p.variantes.some((v) => v.imagen)) {
      problemas.push({ nivel: "aviso", fila: p.fila, producto: p.id, mensaje: "El producto no tiene imágenes. Se puede subir, pero vende mucho menos." });
    }
  }
}

function normalizarCategoria(c: string): string {
  return c
    .split(/\s*[>/|]\s*/)
    .map((x) => x.trim())
    .filter(Boolean)
    .join(" > ");
}

async function leerXlsx(datos: Buffer): Promise<ValorCelda[][]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(datos as unknown as ArrayBuffer);
  const hoja =
    libro.getWorksheet(NOMBRE_HOJA_PRODUCTOS) ??
    libro.worksheets.find((h) => {
      const fila = h.getRow(1).values as unknown[];
      return fila.some((c) => typeof c === "string" && claveDeEncabezado(c) === "nombre");
    }) ??
    libro.worksheets[0];
  if (!hoja) return [];

  const tabla: ValorCelda[][] = [];
  hoja.eachRow({ includeEmpty: true }, (fila, n) => {
    const valores: ValorCelda[] = [];
    fila.eachCell({ includeEmpty: true }, (celda, col) => {
      valores[col - 1] = valorDeCelda(celda.value);
    });
    tabla[n - 1] = valores;
  });
  return Array.from(tabla, (f) => f ?? []);
}

function valorDeCelda(v: ExcelJS.CellValue): ValorCelda {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean" || v instanceof Date) return v;
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("hyperlink" in v) return typeof v.text === "string" ? v.text : v.hyperlink;
    if ("result" in v) return valorDeCelda(v.result as ExcelJS.CellValue);
    if ("error" in v) return undefined;
  }
  return String(v);
}

/** Lector de CSV con comillas; detecta si el separador es coma o punto y coma. */
export function leerCsv(contenido: string): ValorCelda[][] {
  const limpio = contenido.replace(/^﻿/, "");
  const primera = limpio.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpio[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
}
