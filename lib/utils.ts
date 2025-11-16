
import { AppData, Movimentacao, Product, Sale, CapitalAdjustment } from '../types';

export const formatMoney = (value: number | string | null | undefined): string => {
  const n = Number(value) || 0;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

export const parseNumber = (value: string): number => {
  if (value === "" || value === null || value === undefined) return 0;
  return Number(value.replace(",", ".")) || 0;
};

export const todayStr = (): string => {
  return new Date().toISOString().slice(0, 10);
};

export const buildMovimentacoes = (data: AppData): Movimentacao[] => {
  const movs: Movimentacao[] = [];

  data.produtos.forEach((p: Product) => {
    const total = p.quantidadeComprada * p.valorCompraUnitario;
    if (total > 0) {
      movs.push({
        tipo: "COMPRA",
        data: p.dataCompra,
        valor: -total,
        descricao: `Compra de ${p.nome} (${p.quantidadeComprada} x ${formatMoney(p.valorCompraUnitario)})`,
      });
    }
  });

  data.vendas.forEach((v: Sale) => {
    const produto = data.produtos.find(p => p.id === v.produtoId);
    const nome = produto ? produto.nome : "Produto";
    const total = v.quantidadeVendida * v.valorVendaUnitario;
    if (total !== 0) {
      movs.push({
        tipo: "VENDA",
        data: v.dataVenda,
        valor: total,
        descricao: `Venda de ${nome} (${v.quantidadeVendida} x ${formatMoney(v.valorVendaUnitario)})`,
      });
    }
  });

  data.ajustesCapital.forEach((a: CapitalAdjustment) => {
    movs.push({
      tipo: "AJUSTE",
      data: a.data,
      valor: a.valor,
      descricao: a.descricao || "Ajuste de capital",
    });
  });

  movs.sort((a, b) => (a.data < b.data ? -1 : 1));
  return movs;
};

export const getEstoquePorProduto = (produtoId: string, data: AppData): number => {
  const produto = data.produtos.find(p => p.id === produtoId);
  if (!produto) return 0;

  const qtdVendida = data.vendas
    .filter(v => v.produtoId === produtoId)
    .reduce((acc, v) => acc + v.quantidadeVendida, 0);
  
  return produto.quantidadeComprada - qtdVendida;
};

export const exportCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const csvRows = [headers.join(";")];
  rows.forEach(row => {
    const line = row.map(val => {
        const v = (val ?? "").toString().replace(/"/g, '""');
        return v.includes(";") || v.includes('"') || v.includes("\n") ? `"${v}"` : v;
      }).join(";");
    csvRows.push(line);
  });

  const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
