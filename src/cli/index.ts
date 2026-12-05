#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { EXPORTADORES, productosExportables } from "../exportadores/index.js";
import { crearProveedor } from "../ia/configurar.js";
import { completarCatalogo, responderPregunta, type Idioma } from "../ia/index.js";
import { importarArchivo } from "../importador/index.js";
import type { Catalogo } from "../modelo.js";
import { crearPlantilla, escribirCatalogo } from "../plantilla/excel.js";
import { iniciarServidor } from "../web/servidor.js";

const AYUDA = `
Catálogo Fácil: de un Excel a tu tienda online.

Uso:
  catalogo-facil plantilla [archivo.xlsx]      Crea la plantilla con instrucciones y ejemplos.
                                               Con --idioma pt, la crea en portugués (Brasil).
  catalogo-facil revisar <archivo>             Revisa el Excel y muestra los errores por fila.
  catalogo-facil ia <archivo>                  Completa descripciones, categorías, etiquetas y SEO con IA.
  catalogo-facil exportar <archivo>            Crea los CSV para Shopify, Tiendanube y WooCommerce.
  catalogo-facil web                           Abre la versión visual en el navegador.

Opciones de «ia»:
  --proveedor claude|openai|ollama   Servicio de IA (por defecto: claude).
  --modelo <nombre>                  Modelo a usar.
  --url <dirección>                  Para openai/ollama: dirección del servicio.
  --tono "<texto>"                   Tono de tu marca. Ej.: "cercano y divertido".
  --idioma es|pt|en                  Idioma de los textos (por defecto: es).
  --mercado "<país>"                 Para usar las palabras locales. Ej.: "Colombia".
  --sobrescribir                     También reemplaza lo que ya escribiste.
  --sin-preguntas                    No preguntar en la terminal; deja las preguntas en el Excel.
  --salida <archivo.xlsx>            Dónde guardar el Excel completado.

Opciones de «exportar»:
  --a shopify,tiendanube,woocommerce Plataformas (por defecto: todas).
  --carpeta <carpeta>                Dónde guardar los CSV (por defecto: salida).

Opciones de «web»:
  --puerto <número>                  Por defecto: 4321.

La API key de Claude se toma de ANTHROPIC_API_KEY (o de «ant auth login»).
`;

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    proveedor: { type: "string" },
    modelo: { type: "string" },
    url: { type: "string" },
    tono: { type: "string" },
    idioma: { type: "string" },
    mercado: { type: "string" },
    sobrescribir: { type: "boolean" },
    "sin-preguntas": { type: "boolean" },
    salida: { type: "string" },
    a: { type: "string" },
    carpeta: { type: "string" },
    puerto: { type: "string" },
    ayuda: { type: "boolean", short: "h" },
  },
});

const [comando, archivo] = positionals;

function mostrarProblemas(c: Catalogo) {
  const errores = c.problemas.filter((x) => x.nivel === "error");
  const avisos = c.problemas.filter((x) => x.nivel === "aviso");
  console.log(`\n${c.productos.length} producto(s), ${c.productos.reduce((n, p) => n + p.variantes.length, 0)} variante(s).`);
  for (const x of c.problemas) {
    const donde = x.fila ? `Fila ${x.fila}` : "General";
    console.log(`  ${x.nivel === "error" ? "✗ ERROR" : "! aviso"}  ${donde}: ${x.mensaje}`);
  }
  if (!errores.length && !avisos.length) console.log("  ✓ Todo en orden.");
  else console.log(`\n${errores.length} error(es) y ${avisos.length} aviso(s).`);
  return errores.length;
}

async function cargar(ruta: string | undefined): Promise<Catalogo> {
  if (!ruta) throw new Error("Falta el archivo. Ejemplo: catalogo-facil revisar productos.xlsx");
  return importarArchivo(await readFile(ruta), ruta);
}

async function main() {
  if (!comando || op.ayuda || comando === "ayuda") {
    console.log(AYUDA);
    return;
  }

  switch (comando) {
    case "plantilla": {
      const idioma = op.idioma === "pt" ? "pt" : "es";
      const destino = archivo ?? (idioma === "pt" ? "planilha-catalogo.xlsx" : "plantilla-catalogo.xlsx");
      await writeFile(destino, await crearPlantilla(idioma));
      console.log(`✓ Plantilla creada: ${destino}\n  Ábrela, lee la hoja «Instrucciones» y llena la hoja «Productos».`);
      break;
    }

    case "revisar": {
      const errores = mostrarProblemas(await cargar(archivo));
      process.exitCode = errores ? 1 : 0;
      break;
    }

    case "ia": {
      const catalogo = await cargar(archivo);
      mostrarProblemas(catalogo);
      const proveedor = crearProveedor({ proveedor: op.proveedor, modelo: op.modelo, url: op.url });
      const opciones = {
        tono: op.tono,
        idioma: (op.idioma as Idioma | undefined) ?? "es",
        mercado: op.mercado,
        sobrescribir: op.sobrescribir,
      };
      console.log(`\nCompletando con ${proveedor.nombre}...`);
      const resumen = await completarCatalogo(catalogo.productos, proveedor, {
        ...opciones,
        alAvanzar: ({ producto, hechos, total, error }) =>
          console.log(`  [${hechos}/${total}] ${producto.nombre}${error ? `  ✗ ${error}` : producto.preguntasIa.length ? "  ? tiene preguntas" : "  ✓"}`),
      });

      // Preguntas en la terminal: la respuesta se suma a las notas y el producto se vuelve a generar.
      const conPreguntas = catalogo.productos.filter((p) => p.preguntasIa.length);
      if (conPreguntas.length && !op["sin-preguntas"] && process.stdin.isTTY) {
        console.log("\nLa IA necesita algunos datos. Responde o deja vacío para saltar.");
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        const respondidos: string[] = [];
        for (const p of conPreguntas) {
          console.log(`\n${p.nombre}`);
          for (const q of [...p.preguntasIa]) {
            const r = await rl.question(`  ${q.pregunta} `);
            if (r.trim()) {
              responderPregunta(p, q.pregunta, r);
              if (!respondidos.includes(p.id)) respondidos.push(p.id);
            }
          }
        }
        rl.close();
        if (respondidos.length) {
          console.log(`\nActualizando ${respondidos.length} producto(s) con tus respuestas...`);
          await completarCatalogo(catalogo.productos, proveedor, { ...opciones, sobrescribir: true, soloIds: respondidos });
        }
      }

      const destino = op.salida ?? archivo!.replace(/(\.xlsx|\.csv)?$/i, "-completado.xlsx");
      await writeFile(destino, await escribirCatalogo(catalogo.productos, op.idioma === "pt" ? "pt" : "es"));
      const pendientes = catalogo.productos.filter((p) => p.preguntasIa.length).length;
      console.log(`\n✓ ${resumen.completados} producto(s) completados. Excel guardado en: ${destino}`);
      if (pendientes) console.log(`  ${pendientes} producto(s) tienen preguntas en la columna «Preguntas de la IA».`);
      if (resumen.errores.length) console.log(`  ✗ ${resumen.errores.length} producto(s) no se pudieron completar.`);
      console.log(`  Revísalo y luego: catalogo-facil exportar "${destino}"`);
      break;
    }

    case "exportar": {
      const catalogo = await cargar(archivo);
      mostrarProblemas(catalogo);
      const { listos, omitidos } = productosExportables(catalogo);
      if (omitidos.length) console.log(`\n✗ Se omiten ${omitidos.length} producto(s) con errores: ${omitidos.map((p) => p.id).join(", ")}`);
      if (!listos.length) {
        console.log("No hay productos listos para exportar.");
        process.exitCode = 1;
        return;
      }
      const plataformas = (op.a ?? Object.keys(EXPORTADORES).join(",")).split(",").map((x) => x.trim().toLowerCase());
      const carpeta = op.carpeta ?? "salida";
      await mkdir(carpeta, { recursive: true });
      for (const id of plataformas) {
        const exp = EXPORTADORES[id];
        if (!exp) {
          console.log(`\n✗ Plataforma desconocida: ${id}. Opciones: ${Object.keys(EXPORTADORES).join(", ")}`);
          continue;
        }
        const r = exp.exportar(listos);
        const ruta = path.join(carpeta, r.nombreArchivo);
        await writeFile(ruta, r.contenido, "utf8");
        console.log(`\n✓ ${exp.nombre}: ${ruta}`);
        r.instrucciones.forEach((paso, i) => console.log(`   ${i + 1}. ${paso}`));
        r.avisos.forEach((a) => console.log(`   ! ${a}`));
      }
      break;
    }

    case "web": {
      const puerto = Number(op.puerto ?? 4321);
      await iniciarServidor(puerto);
      console.log(`Catálogo Fácil está abierto en http://localhost:${puerto}  (Ctrl+C para cerrar)`);
      break;
    }

    default:
      console.log(`Comando desconocido: ${comando}`);
      console.log(AYUDA);
      process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
