import ExcelJS from "exceljs";
import type { Producto } from "../modelo.js";
import { columnasEn, NOMBRES_HOJA_PRODUCTOS, type ClaveColumna, type IdiomaPlantilla } from "./columnas.js";
import { EJEMPLOS, EJEMPLOS_PT } from "./ejemplos.js";

const COLOR_OBLIGATORIA = "FFF4B183";
const COLOR_IA = "FFC6E0B4";
const COLOR_NORMAL = "FFD9E1F2";

type Fila = Partial<Record<ClaveColumna, string | number>>;

/** Textos fijos de la plantilla en cada idioma. */
const TEXTOS = {
  es: {
    publicado: "Publicado",
    borrador: "Borrador",
    si: "Sí",
    no: "No",
    hojaInstrucciones: "Instrucciones",
    hojaEjemplos: "Ejemplos",
    elegirDeLista: (opciones: string[]) => `Elige una opción de la lista: ${opciones.join(" o ")}.`,
    soloNumero: "Escribe solo un número, sin símbolo de moneda ni puntos de miles.",
    entero: "Escribe un número entero (0 o más).",
    titulo: "Catálogo Fácil: cómo llenar esta plantilla",
    pasos: [
      ["1. Una fila por variante", "Si tu polera viene en S, M y L, son 3 filas con el mismo «ID producto». Si el producto no tiene variantes, es 1 sola fila."],
      ["2. Datos del producto", "Nombre, descripción, categoría, imágenes y notas van solo en la PRIMERA fila de cada producto. En las filas siguientes basta con el ID y los datos de la variante."],
      ["3. Lo obligatorio", "Columnas naranjas: ID producto, Nombre y Precio. Con eso ya se puede subir."],
      ["4. Lo que hace la IA", "Columnas verdes: si las dejas vacías, la IA las completa (descripción, categoría, etiquetas y SEO). Lo que tú escribas no se toca."],
      ["5. Notas para la IA", "Escribe todo lo que sepas: material, medidas, para quién es, beneficios. La IA NO inventa: si le falta un dato, te lo pregunta en «Preguntas de la IA»."],
      ["6. Precios", "Solo números, sin $ ni puntos de miles: 45000, no $45.000. Para decimales usa punto: 19.90."],
      ["7. Imágenes", "Enlaces públicos que empiecen con https://. Puedes subirlas a tu tienda, Google Drive (público) o cualquier hosting. Varias se separan con coma."],
      ["8. Estado", "Vacío = Borrador. Así revisas todo en tu tienda antes de mostrarlo."],
      ["9. Revisa la hoja «Ejemplos»", "Tiene 3 productos de muestra: uno con tallas, uno simple y uno digital."],
      ["10. Sube el archivo", "Ábrelo en Catálogo Fácil. Te mostrará los errores por fila, completará lo que falte con IA y te dará los archivos para Shopify, Tiendanube y WooCommerce."],
    ] as [string, string][],
    colores: "Colores de las columnas",
    leyenda: [
      ["Naranja", "Obligatoria"],
      ["Verde", "La IA la completa si la dejas vacía"],
      ["Azul", "Opcional"],
    ] as [string, string][],
    detalle: "Qué va en cada columna",
  },
  pt: {
    publicado: "Publicado",
    borrador: "Rascunho",
    si: "Sim",
    no: "Não",
    hojaInstrucciones: "Instruções",
    hojaEjemplos: "Exemplos",
    elegirDeLista: (opciones: string[]) => `Escolha uma opção da lista: ${opciones.join(" ou ")}.`,
    soloNumero: "Escreva só um número, sem símbolo de moeda nem ponto de milhar.",
    entero: "Escreva um número inteiro (0 ou mais).",
    titulo: "Catálogo Fácil: como preencher esta planilha",
    pasos: [
      ["1. Uma linha por variação", "Se a sua camiseta vem em P, M e G, são 3 linhas com o mesmo «ID do produto». Se o produto não tem variações, é 1 linha só."],
      ["2. Dados do produto", "Nome, descrição, categoria, imagens e notas vão só na PRIMEIRA linha de cada produto. Nas linhas seguintes basta o ID e os dados da variação."],
      ["3. O obrigatório", "Colunas laranja: ID do produto, Nome e Preço. Com isso já dá para subir."],
      ["4. O que a IA faz", "Colunas verdes: se você deixar em branco, a IA preenche (descrição, categoria, tags e SEO). O que você escrever não é alterado."],
      ["5. Notas para a IA", "Escreva tudo o que você sabe: material, medidas, para quem é, benefícios. A IA NÃO inventa: se faltar uma informação, ela pergunta em «Perguntas da IA»."],
      ["6. Preços", "Só números, sem R$ nem ponto de milhar: 1499,90, não R$ 1.499,90."],
      ["7. Imagens", "Links públicos que comecem com https://. Você pode subir as fotos na sua loja, no Google Drive (público) ou em qualquer hospedagem. Separe várias com vírgula."],
      ["8. Status", "Em branco = Rascunho. Assim você revisa tudo na loja antes de mostrar."],
      ["9. Veja a aba «Exemplos»", "Ela tem 3 produtos de exemplo: um com tamanhos, um simples e um digital."],
      ["10. Envie o arquivo", "Abra no Catálogo Fácil. Ele mostra os erros por linha, completa o que faltar com IA e gera os arquivos para Shopify, Nuvemshop e WooCommerce."],
    ] as [string, string][],
    colores: "Cores das colunas",
    leyenda: [
      ["Laranja", "Obrigatória"],
      ["Verde", "A IA preenche se você deixar em branco"],
      ["Azul", "Opcional"],
    ] as [string, string][],
    detalle: "O que vai em cada coluna",
  },
} satisfies Record<IdiomaPlantilla, unknown>;

/** Convierte un producto en filas de la plantilla: la primera lleva los datos del producto. */
export function filasDeProducto(p: Producto, idioma: IdiomaPlantilla = "es"): Fila[] {
  const t = TEXTOS[idioma];
  return p.variantes.map((v, i) => {
    const fila: Fila = {
      id: p.id,
      opcion1Valor: v.valores[0],
      opcion2Valor: v.valores[1],
      opcion3Valor: v.valores[2],
      precio: v.precio,
      precioAntes: v.precioAntes,
      costo: v.costo,
      sku: v.sku,
      codigoBarras: v.codigoBarras,
      stock: v.stock,
      pesoKg: v.pesoKg,
      imagenVariante: v.imagen,
    };
    if (i === 0) {
      Object.assign(fila, {
        nombre: p.nombre,
        descripcion: p.descripcion,
        marca: p.marca,
        categoria: p.categoria,
        etiquetas: p.etiquetas.join(", "),
        opcion1Nombre: p.opciones[0],
        opcion2Nombre: p.opciones[1],
        opcion3Nombre: p.opciones[2],
        imagenes: p.imagenes.join(", "),
        estado: p.estado === "publicado" ? t.publicado : t.borrador,
        fisico: p.fisico ? t.si : t.no,
        notasIa: p.notasIa,
        tituloSeo: p.tituloSeo,
        descripcionSeo: p.descripcionSeo,
        preguntasIa: p.preguntasIa.map((q) => `• ${q.pregunta}`).join("\n"),
      } satisfies Fila);
    }
    return fila;
  });
}

function agregarHojaProductos(
  libro: ExcelJS.Workbook,
  nombre: string,
  productos: Producto[],
  filasVacias: number,
  idioma: IdiomaPlantilla,
) {
  const t = TEXTOS[idioma];
  const columnas = columnasEn(idioma);
  const hoja = libro.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
  hoja.columns = columnas.map((c) => ({
    header: c.obligatoria ? `${c.titulo} *` : c.titulo,
    key: c.clave,
    width: c.ancho,
  }));

  const encabezado = hoja.getRow(1);
  encabezado.height = 32;
  columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.font = { bold: true };
    celda.alignment = { vertical: "middle", wrapText: true };
    celda.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: c.obligatoria ? COLOR_OBLIGATORIA : c.ia ? COLOR_IA : COLOR_NORMAL },
    };
    celda.note = c.ayuda;
  });

  for (const p of productos) for (const fila of filasDeProducto(p, idioma)) hoja.addRow(fila);

  const ultima = Math.max(hoja.rowCount, 1) + filasVacias;
  columnas.forEach((c, i) => {
    const columna = hoja.getColumn(i + 1);
    for (let f = 2; f <= ultima; f++) {
      const celda = hoja.getCell(f, i + 1);
      celda.alignment = { vertical: "top", wrapText: c.ancho >= 28 };
      if (c.lista) {
        celda.dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [`"${c.lista.join(",")}"`],
          showErrorMessage: true,
          errorTitle: c.titulo,
          error: t.elegirDeLista(c.lista),
        };
      } else if (["precio", "precioAntes", "costo", "pesoKg"].includes(c.clave)) {
        celda.dataValidation = {
          type: "decimal",
          operator: "greaterThanOrEqual",
          allowBlank: true,
          formulae: [0],
          showErrorMessage: true,
          errorTitle: c.titulo,
          error: t.soloNumero,
        };
      } else if (c.clave === "stock") {
        celda.dataValidation = {
          type: "whole",
          operator: "greaterThanOrEqual",
          allowBlank: true,
          formulae: [0],
          showErrorMessage: true,
          errorTitle: c.titulo,
          error: t.entero,
        };
      }
    }
    void columna;
  });
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };
  return hoja;
}

function agregarInstrucciones(libro: ExcelJS.Workbook, idioma: IdiomaPlantilla) {
  const t = TEXTOS[idioma];
  const hoja = libro.addWorksheet(t.hojaInstrucciones, { properties: { tabColor: { argb: "FF2F75B5" } } });
  hoja.getColumn(1).width = 26;
  hoja.getColumn(2).width = 100;

  const titulo = hoja.addRow([t.titulo]);
  titulo.font = { bold: true, size: 16 };
  hoja.addRow([]);

  for (const [a, b] of t.pasos) {
    const fila = hoja.addRow([a, b]);
    fila.getCell(1).font = { bold: true };
    fila.getCell(2).alignment = { wrapText: true, vertical: "top" };
    fila.height = 34;
  }

  hoja.addRow([]);
  const leyenda = hoja.addRow([t.colores]);
  leyenda.font = { bold: true, size: 13 };
  const colores = [COLOR_OBLIGATORIA, COLOR_IA, COLOR_NORMAL];
  t.leyenda.forEach(([nombre, desc], i) => {
    const fila = hoja.addRow([nombre, desc]);
    fila.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: colores[i] } };
  });

  hoja.addRow([]);
  const detalle = hoja.addRow([t.detalle]);
  detalle.font = { bold: true, size: 13 };
  for (const c of columnasEn(idioma)) {
    const fila = hoja.addRow([c.obligatoria ? `${c.titulo} *` : c.titulo, c.ayuda]);
    fila.getCell(2).alignment = { wrapText: true, vertical: "top" };
  }
}

/** Crea la plantilla vacía con instrucciones y ejemplos, en español (por defecto) o en portugués. */
export async function crearPlantilla(idioma: IdiomaPlantilla = "es"): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = "Catálogo Fácil";
  agregarInstrucciones(libro, idioma);
  agregarHojaProductos(libro, NOMBRES_HOJA_PRODUCTOS[idioma], [], 300, idioma);
  agregarHojaProductos(libro, TEXTOS[idioma].hojaEjemplos, idioma === "pt" ? EJEMPLOS_PT : EJEMPLOS, 0, idioma);
  libro.views = [{ activeTab: 0, x: 0, y: 0, width: 10000, height: 20000, firstSheet: 0, visibility: "visible" }];
  return Buffer.from(await libro.xlsx.writeBuffer());
}

/** Escribe un catálogo (por ejemplo, ya completado por la IA) con el mismo formato de la plantilla. */
export async function escribirCatalogo(productos: Producto[], idioma: IdiomaPlantilla = "es"): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = "Catálogo Fácil";
  agregarInstrucciones(libro, idioma);
  agregarHojaProductos(libro, NOMBRES_HOJA_PRODUCTOS[idioma], productos, 50, idioma);
  libro.views = [{ activeTab: 1, x: 0, y: 0, width: 10000, height: 20000, firstSheet: 0, visibility: "visible" }];
  return Buffer.from(await libro.xlsx.writeBuffer());
}
