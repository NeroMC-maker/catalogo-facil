import { describe, expect, it } from "vitest";
import { aplicarResultado, completarCatalogo, type ProveedorIa } from "../src/ia/index.js";
import { importarArchivo, importarTabla, leerCsv } from "../src/importador/index.js";
import { codigoBarrasValido, numero } from "../src/importador/valores.js";
import { shopify, tiendanube, woocommerce } from "../src/exportadores/index.js";
import { EJEMPLOS } from "../src/plantilla/ejemplos.js";
import { crearPlantilla, escribirCatalogo } from "../src/plantilla/excel.js";

const encabezados = ["ID producto", "Nombre *", "Opción 1 nombre", "Opción 1 valor", "Precio *", "Precio antes", "SKU", "Stock", "Imágenes"];
const copia = () => structuredClone(EJEMPLOS);

describe("números escritos a mano", () => {
  it.each([
    ["45000", 45000],
    ["45.000", 45000],
    ["$ 45.000", 45000],
    ["1.200.000", 1200000],
    ["19.90", 19.9],
    ["19,9", 19.9],
    ["1.234,50", 1234.5],
    ["1,234.50", 1234.5],
  ])("%s → %d", (entrada, esperado) => expect(numero(entrada)).toBe(esperado));

  it("vacío y basura", () => {
    expect(numero("")).toBeUndefined();
    expect(numero("gratis")).toBeNaN();
  });
});

describe("códigos de barras EAN-13 / UPC", () => {
  it.each([
    ["5901234123457", true],
    ["036000291452", true],
    ["5901234123458", false],
    ["036000291453", false],
    ["12345678901", false],
    ["590123412345A", false],
    ["", false],
  ])("valida %s", (codigo, esperado) => {
    expect(codigoBarrasValido(codigo)).toBe(esperado);
  });

  it("avisa por fila cuando el código de barras es inválido", () => {
    const c = importarTabla([
      ["ID producto", "Nombre *", "Precio *", "Código de barras"],
      ["valido", "Producto válido", "100", "5901234123457"],
      ["invalido", "Producto inválido", "100", "5901234123458"],
    ]);

    expect(c.problemas.filter((x) => x.nivel === "error")).toEqual([]);
    expect(c.problemas).toContainEqual(
      expect.objectContaining({
        nivel: "aviso",
        fila: 3,
        producto: "invalido",
        mensaje: expect.stringContaining("dígito verificador"),
      }),
    );
    expect(c.problemas.some((x) => x.fila === 2 && x.mensaje.includes("código de barras"))).toBe(false);
  });
});

describe("importador", () => {
  it("lee la plantilla con los ejemplos sin errores", async () => {
    const c = await importarArchivo(await escribirCatalogo(copia()), "x.xlsx");
    expect(c.problemas.filter((x) => x.nivel === "error")).toEqual([]);
    expect(c.productos.map((p) => p.id)).toEqual(["polera-basica", "taza-ceramica-350", "guia-recetas-veganas"]);
    const polera = c.productos[0];
    expect(polera.opciones).toEqual(["Talla", "Color"]);
    expect(polera.variantes).toHaveLength(4);
    expect(polera.variantes[0]).toMatchObject({ valores: ["S", "Negro"], precio: 45000, precioAntes: 55000, sku: "POL-S-NEG", stock: 10 });
    expect(c.productos[2].fisico).toBe(false);
  });

  it("la plantilla vacía no da errores", async () => {
    const c = await importarArchivo(await crearPlantilla(), "plantilla.xlsx");
    expect(c.productos).toEqual([]);
    expect(c.problemas.filter((x) => x.nivel === "error")).toEqual([]);
  });

  it("reporta los errores por fila", () => {
    const c = importarTabla([
      encabezados,
      ["polera", "Polera", "Talla", "S", "abc", "", "A1", "", ""],
      ["polera", "", "Talla", "S", "100", "", "A1", "2.5", ""],
      ["taza", "Taza", "", "", "100", "90", "", "", "no-es-url"],
      ["", "", "", "", "", "", "", "", ""],
    ]);
    const msj = c.problemas.map((x) => `${x.nivel}@${x.fila}: ${x.mensaje}`);
    expect(msj.some((m) => m.startsWith("error@2") && m.includes("no es un número"))).toBe(true);
    expect(msj.some((m) => m.startsWith("error@3") && m.includes("SKU «A1» está repetido"))).toBe(true);
    expect(msj.some((m) => m.startsWith("error@3") && m.includes("«S» está repetida"))).toBe(true);
    expect(msj.some((m) => m.startsWith("error@3") && m.includes("stock"))).toBe(true);
    expect(msj.some((m) => m.startsWith("aviso@4") && m.includes("Precio antes"))).toBe(true);
    expect(msj.some((m) => m.startsWith("error@4") && m.includes("no-es-url"))).toBe(true);
  });

  it("pide opciones si un ID se repite sin variantes", () => {
    const c = importarTabla([encabezados, ["a", "A", "", "", "1"], ["a", "", "", "", "2"]]);
    expect(c.problemas.some((x) => x.nivel === "error" && x.mensaje.includes("no tiene opciones"))).toBe(true);
  });

  it("falta una columna obligatoria", () => {
    const c = importarTabla([["ID producto", "Nombre"], ["a", "A"]]);
    expect(c.problemas[0]).toMatchObject({ nivel: "error" });
    expect(c.problemas[0].mensaje).toContain("Precio");
  });

  it("lee CSV con punto y coma y comillas", () => {
    const t = leerCsv('﻿Nombre;Precio\n"Polera; negra";"45.000"\n');
    expect(t).toEqual([["Nombre", "Precio"], ["Polera; negra", "45.000"]]);
    const c = importarTabla(t);
    expect(c.productos[0]).toMatchObject({ id: "polera-negra", nombre: "Polera; negra" });
    expect(c.productos[0].variantes[0].precio).toBe(45000);
  });
});

describe("exportadores", () => {
  const lineas = (csv: string) => csv.replace(/^﻿/, "").trim().split("\n");

  it("Shopify: una fila por variante más las imágenes extra", () => {
    const csv = shopify.exportar(copia()).contenido;
    const filas = lineas(csv);
    expect(filas[0].startsWith("Handle,Title,Body (HTML)")).toBe(true);
    // polera: 4 variantes + 1 imagen extra; taza: 1; guía: 1
    expect(filas).toHaveLength(1 + 5 + 1 + 1);
    expect(csv).toContain("taza-ceramica-350,Taza de cerámica 350 ml");
    expect(csv).toContain("Default Title");
    expect(csv).not.toMatch(/^﻿/);
  });

  it("Tiendanube: precio normal y promocional, SI/NO y sin imágenes", () => {
    const r = tiendanube.exportar(copia());
    const filas = lineas(r.contenido);
    expect(r.contenido.startsWith("﻿")).toBe(true);
    expect(filas[0].split(",").slice(0, 3)).toEqual(["Identificador de URL", "Nombre", "Categorías"]);
    // Primera variante de la polera: precio normal 55000, promocional 45000.
    expect(filas[1]).toContain(",55000,45000,");
    expect(filas[1]).toContain("Ropa > Poleras");
    expect(r.avisos.join(" ")).toContain("imágenes");
  });

  it("WooCommerce: producto variable con variantes que apuntan al padre", () => {
    const filas = lineas(woocommerce.exportar(copia()).contenido);
    expect(filas[1]).toContain(",variable,polera-basica,");
    expect(filas.filter((f) => f.includes(",variation,"))).toHaveLength(4);
    expect(filas.filter((f) => f.includes(",variation,")).every((f) => f.includes(",polera-basica,"))).toBe(true);
    expect(filas.some((f) => f.includes('"simple, virtual"'))).toBe(true);
  });

  it("escapa comas en categorías", () => {
    const p = copia()[1];
    p.categoria = "Ropa > Pantalones, Bermudas";
    expect(tiendanube.exportar([p]).contenido).toContain('"Ropa > Pantalones\\, Bermudas"');
  });
});

describe("IA", () => {
  const resultado = {
    descripcionHtml: "<p>Texto</p>",
    descripcionCorta: "Corta",
    categoria: "Hogar > Cocina",
    etiquetas: ["Taza", "taza", "cerámica"],
    tituloSeo: "Taza de cerámica hecha a mano",
    descripcionSeo: "Descripción",
    preguntas: [{ campo: "medidas", pregunta: "¿Cuánto mide de alto?" }],
  };

  it("no pisa lo que escribió el emprendedor", () => {
    const p = copia()[0];
    aplicarResultado(p, resultado);
    expect(p.categoria).toBe("Ropa > Poleras");
    expect(p.etiquetas).toEqual(["algodón", "unisex"]);
    expect(p.descripcion).toBe("<p>Texto</p>");
    expect(p.preguntasIa).toHaveLength(1);
  });

  it("completa todos los productos a los que les falta algo", async () => {
    let llamadas = 0;
    const falso: ProveedorIa = {
      nombre: "falso",
      async completar() {
        llamadas++;
        return { ...resultado, etiquetas: ["Taza", "taza", "cerámica"] };
      },
    };
    const productos = copia();
    const r = await completarCatalogo(productos, falso);
    expect(r.completados).toBe(3);
    expect(llamadas).toBe(3);
    expect(productos[1].etiquetas).toEqual(["taza", "cerámica"]);
  });
});

describe("IA sin credenciales", () => {
  it("se detiene al primer error que afecta a todos y lo informa una sola vez", async () => {
    const { ErrorIa } = await import("../src/ia/index.js");
    let llamadas = 0;
    const sinKey: ProveedorIa = {
      nombre: "sin key",
      async completar() {
        llamadas++;
        throw new ErrorIa("Falta la API key", false, true);
      },
    };
    const productos = [...copia(), ...copia().map((p) => ({ ...p, id: `${p.id}-2` }))];
    const r = await completarCatalogo(productos, sinKey, { simultaneos: 1 });
    expect(llamadas).toBe(1);
    expect(r.errores).toHaveLength(1);
  });
});
