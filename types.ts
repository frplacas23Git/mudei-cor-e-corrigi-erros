
export interface User {
  id: string;
  nome: string;
  email: string;
  senha: string;
}

export interface FinancialConfig {
  capitalInicial: number;
  dataInicio: string; // YYYY-MM-DD
  observacoes: string;
}

export interface Product {
  id: string;
  nome: string;
  categoria: string;
  dataCompra: string; // YYYY-MM-DD
  valorCompraUnitario: number;
  quantidadeComprada: number;
  fornecedor: string;
  observacoes: string;
}

export interface Sale {
  id: string;
  produtoId: string;
  dataVenda: string; // YYYY-MM-DD
  quantidadeVendida: number;
  valorVendaUnitario: number;
  cliente: string;
  observacoes: string;
}

export interface CapitalAdjustment {
  id: string;
  data: string; // YYYY-MM-DD
  valor: number;
  descricao: string;
}

export interface AppData {
  configFinanceira: FinancialConfig;
  produtos: Product[];
  vendas: Sale[];
  ajustesCapital: CapitalAdjustment[];
}

export interface Movimentacao {
  tipo: 'COMPRA' | 'VENDA' | 'AJUSTE';
  data: string;
  valor: number;
  descricao: string;
}

export interface CurveDataPoint {
  date: string;
  capital: number;
}
