import type { ClaveColumna } from "./columnas.js";

/**
 * Textos de la plantilla en portugués de Brasil (Nuvemshop). Las claves y el
 * resto de la definición de cada columna están en `columnas.ts`.
 */
export const TEXTOS_PT: Record<ClaveColumna, { titulo: string; ayuda: string; ejemplo?: string; lista?: string[] }> = {
  id: {
    titulo: "ID do produto",
    ayuda:
      "Código curto que identifica o produto. Repita o mesmo ID em cada linha das variações (tamanhos, cores). Sem espaços: use hífens.",
    ejemplo: "camiseta-basica",
  },
  nombre: { titulo: "Nome", ayuda: "Nome do produto, do jeito que o cliente vai ver.", ejemplo: "Camiseta básica de algodão" },
  descripcion: {
    titulo: "Descrição",
    ayuda: "Pode deixar em branco: a IA escreve com o que você colocar em «Notas para a IA».",
  },
  marca: { titulo: "Marca", ayuda: "Opcional." },
  categoria: {
    titulo: "Categoria",
    ayuda: "Use «>» para subcategorias. Exemplo: Roupas > Camisetas. Se deixar em branco, a IA sugere uma.",
    ejemplo: "Roupas > Camisetas",
  },
  etiquetas: {
    titulo: "Tags",
    ayuda: "Separadas por vírgula. Se deixar em branco, a IA sugere algumas.",
    ejemplo: "algodão, verão, unissex",
  },
  opcion1Nombre: {
    titulo: "Opção 1 nome",
    ayuda: "Se o produto tem variações: o que muda. Exemplo: Tamanho.",
    ejemplo: "Tamanho",
  },
  opcion1Valor: { titulo: "Opção 1 valor", ayuda: "Exemplo: M.", ejemplo: "M" },
  opcion2Nombre: { titulo: "Opção 2 nome", ayuda: "Exemplo: Cor.", ejemplo: "Cor" },
  opcion2Valor: { titulo: "Opção 2 valor", ayuda: "Exemplo: Preto.", ejemplo: "Preto" },
  opcion3Nombre: { titulo: "Opção 3 nome", ayuda: "Opcional." },
  opcion3Valor: { titulo: "Opção 3 valor", ayuda: "Opcional." },
  precio: {
    titulo: "Preço",
    ayuda: "Só o número, sem símbolo de moeda nem ponto de milhar. Exemplo: 49,90 ou 120.",
    ejemplo: "49,90",
  },
  precioAntes: {
    titulo: "Preço antes",
    ayuda: "Opcional. Preço riscado para mostrar uma promoção. Tem que ser maior que o preço.",
  },
  costo: { titulo: "Custo", ayuda: "Opcional. O cliente não vê; serve para calcular a sua margem." },
  sku: { titulo: "SKU", ayuda: "Código interno de estoque. Se você usar, não pode se repetir." },
  codigoBarras: {
    titulo: "Código de barras",
    ayuda: "Opcional. EAN ou GTIN. Ajuda a aparecer no Google Shopping.",
  },
  stock: { titulo: "Estoque", ayuda: "Unidades disponíveis. Em branco = não controlar o estoque." },
  pesoKg: { titulo: "Peso (kg)", ayuda: "Em quilos. Exemplo: 0,25. As plataformas usam para calcular o frete." },
  imagenes: {
    titulo: "Imagens",
    ayuda: "Links públicos (https://...) separados por vírgula. A primeira é a foto principal.",
  },
  imagenVariante: {
    titulo: "Imagem da variação",
    ayuda: "Opcional. Link da foto desta variação (por exemplo, da cor).",
  },
  estado: {
    titulo: "Status",
    ayuda: "Publicado ou Rascunho. Em branco = Rascunho, para você revisar antes de mostrar.",
    lista: ["Publicado", "Rascunho"],
  },
  fisico: {
    titulo: "Produto físico?",
    ayuda: "Sim se é enviado pelo correio ou transportadora. Não se é digital ou um serviço. Em branco = Sim.",
    lista: ["Sim", "Não"],
  },
  notasIa: {
    titulo: "Notas para a IA",
    ayuda:
      "Tudo o que você sabe do produto: material, medidas, para quem é, benefícios, cuidados. A IA só usa esses dados; ela não inventa.",
    ejemplo: "100% algodão penteado, 180 g. Corte reto unissex. Lavar com água fria. Feita no Brasil.",
  },
  tituloSeo: {
    titulo: "Título SEO",
    ayuda: "Título que aparece no Google (máx. 60 caracteres). Se deixar em branco, a IA escreve.",
  },
  descripcionSeo: {
    titulo: "Descrição SEO",
    ayuda: "Texto embaixo do título no Google (máx. 155 caracteres). Se deixar em branco, a IA escreve.",
  },
  preguntasIa: {
    titulo: "Perguntas da IA",
    ayuda:
      "A IA escreve aqui o que precisa saber. Responda colocando a informação em «Notas para a IA» e envie o arquivo de novo.",
  },
};
