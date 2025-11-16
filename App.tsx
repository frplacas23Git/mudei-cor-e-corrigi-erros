import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { User, AppData, Product, Sale, CapitalAdjustment } from './types';
import { todayStr, buildMovimentacoes, getEstoquePorProduto, formatMoney, parseNumber, exportCSV } from './lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { DashboardIcon, ProductsIcon, SalesIcon, ConfigIcon, ReportsIcon } from './components/Icons';

// LocalStorage Hooks
const useLocalStorage = <T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue: React.Dispatch<React.SetStateAction<T>> = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error(error);
    }
  };

  return [storedValue, setValue];
};

const defaultAppData: AppData = {
  configFinanceira: { capitalInicial: 0, dataInicio: todayStr(), observacoes: "" },
  produtos: [],
  vendas: [],
  ajustesCapital: [],
};

// --- UI Components ---

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 shadow-lg ${className}`}>
    {children}
  </div>
);

const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger', size?: 'sm' | 'md' }> = ({ children, className = "", variant = 'primary', size = 'md', ...props }) => {
  const baseClasses = "font-bold rounded-full transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed";
  const sizeClasses = size === 'sm' ? "py-1 px-3 text-xs" : "py-2 px-5 text-sm";
  const variantClasses = {
    primary: "bg-gold-500 hover:bg-gold-400 text-slate-900 focus:ring-gold-500",
    secondary: "bg-slate-600 hover:bg-slate-500 text-white focus:ring-slate-500",
    danger: "bg-red-600 hover:bg-red-500 text-white focus:ring-red-500",
  };
  return <button className={`${baseClasses} ${sizeClasses} ${variantClasses[variant]} ${className}`} {...props}>{children}</button>;
};

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input {...props} className={`w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gold-500 focus:border-gold-500 ${props.className}`} />
);
const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = (props) => (
    <select {...props} className={`w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gold-500 focus:border-gold-500 ${props.className}`} />
);
// FIX: Corrected React.TextHTMLAttributes to React.TextareaHTMLAttributes for the textarea element.
const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = (props) => (
    <textarea {...props} className={`w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gold-500 focus:border-gold-500 min-h-[80px] resize-y ${props.className}`} />
);

const FormGroup: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block text-xs font-medium text-gray-400 mb-1">{label}</label>
    {children}
  </div>
);

// --- App Structure ---
type View = 'dashboard' | 'produtos' | 'vendas' | 'config' | 'relatorios';

const App: React.FC = () => {
  const [users, setUsers] = useLocalStorage<User[]>('cf_users', []);
  const [session, setSession] = useLocalStorage<{ userId: string | null }>('cf_session', { userId: null });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [appData, setAppData] = useLocalStorage<AppData | null>(null, null);
  const [activeView, setActiveView] = useState<View>('dashboard');

  useEffect(() => {
    if (session.userId) {
      const user = users.find(u => u.id === session.userId);
      if (user) {
        setCurrentUser(user);
        const userDataKey = `cf_data_${user.id}`;
        const storedData = localStorage.getItem(userDataKey);
        setAppData(storedData ? JSON.parse(storedData) : defaultAppData);
      } else {
        setSession({ userId: null }); // Invalid session
      }
    } else {
        setCurrentUser(null);
        setAppData(null);
    }
  }, [session.userId, users]);

  const handleLogin = (user: User) => {
    setSession({ userId: user.id });
  };
  
  const handleRegister = (newUser: User) => {
    const userDataKey = `cf_data_${newUser.id}`;
    localStorage.setItem(userDataKey, JSON.stringify(defaultAppData));
    setUsers(prev => [...prev, newUser]);
    setSession({ userId: newUser.id });
  };

  const handleLogout = () => {
    setSession({ userId: null });
  };
  
  const updateAppData = (newData: AppData) => {
    if (currentUser) {
        const userDataKey = `cf_data_${currentUser.id}`;
        localStorage.setItem(userDataKey, JSON.stringify(newData));
        setAppData(newData);
    }
  };


  if (!currentUser || !appData) {
    return <AuthView users={users} onLogin={handleLogin} onRegister={handleRegister} />;
  }
  
  const NavItem: React.FC<{view: View, label: string, icon: React.ReactNode}> = ({view, label, icon}) => (
    <button onClick={() => setActiveView(view)} className={`flex-1 flex flex-col items-center justify-center p-2 text-xs transition-colors duration-200 ${activeView === view ? 'text-gold-400' : 'text-gray-400 hover:text-gold-400'}`}>
        {icon}
        <span className="mt-1">{label}</span>
    </button>
  );

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView data={appData} />;
      case 'produtos': return <ProductsView data={appData} setData={updateAppData} />;
      case 'vendas': return <SalesView data={appData} setData={updateAppData} />;
      case 'config': return <ConfigView data={appData} setData={updateAppData} />;
      case 'relatorios': return <ReportsView data={appData} />;
      default: return <DashboardView data={appData} />;
    }
  };

  return (
    <div className="min-h-screen text-gray-200">
        <header className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 border-b border-slate-700 px-4 py-3 md:px-6">
            <div className="max-w-7xl mx-auto flex justify-between items-center">
                <div>
                    <h1 className="text-sm md:text-lg font-bold text-gold-400">Invest & Lucro</h1>
                    <span className="text-xs text-gray-400 hidden sm:block">{currentUser.nome} - {currentUser.email}</span>
                </div>
                <Button onClick={handleLogout} variant="secondary" size="sm">Sair</Button>
            </div>
        </header>

        <main className="p-4 md:p-6 pb-24 max-w-7xl mx-auto">
            {renderView()}
        </main>
        
        <nav className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 flex justify-around md:hidden">
            <NavItem view="dashboard" label="Dashboard" icon={<DashboardIcon className="h-5 w-5"/>} />
            <NavItem view="produtos" label="Produtos" icon={<ProductsIcon className="h-5 w-5"/>} />
            <NavItem view="vendas" label="Vendas" icon={<SalesIcon className="h-5 w-5"/>} />
            <NavItem view="config" label="Config." icon={<ConfigIcon className="h-5 w-5"/>} />
            <NavItem view="relatorios" label="Relatórios" icon={<ReportsIcon className="h-5 w-5"/>} />
        </nav>

        <nav className="hidden md:block fixed left-0 top-0 h-full bg-slate-800 border-r border-slate-700 w-20 lg:w-56 pt-24">
            <NavItemLarge view="dashboard" label="Dashboard" icon={<DashboardIcon className="h-6 w-6"/>} activeView={activeView} setActiveView={setActiveView} />
            <NavItemLarge view="produtos" label="Produtos" icon={<ProductsIcon className="h-6 w-6"/>} activeView={activeView} setActiveView={setActiveView}/>
            <NavItemLarge view="vendas" label="Vendas" icon={<SalesIcon className="h-6 w-6"/>} activeView={activeView} setActiveView={setActiveView}/>
            <NavItemLarge view="config" label="Configuração" icon={<ConfigIcon className="h-6 w-6"/>} activeView={activeView} setActiveView={setActiveView}/>
            <NavItemLarge view="relatorios" label="Relatórios" icon={<ReportsIcon className="h-6 w-6"/>} activeView={activeView} setActiveView={setActiveView}/>
        </nav>
        <div className="hidden md:block md:pl-20 lg:pl-56">
             <main className="p-4 md:p-6 pb-24 max-w-7xl mx-auto">
                {renderView()}
            </main>
        </div>
    </div>
  );
};
const NavItemLarge: React.FC<{view: View, label: string, icon: React.ReactNode, activeView: View, setActiveView: (v: View) => void}> = ({view, label, icon, activeView, setActiveView}) => (
    <button onClick={() => setActiveView(view)} className={`w-full flex items-center p-4 text-sm font-semibold transition-colors duration-200 ${activeView === view ? 'bg-slate-700 text-gold-400' : 'text-gray-300 hover:bg-slate-700/50 hover:text-gold-400'}`}>
        {icon}
        <span className="hidden lg:block ml-4">{label}</span>
    </button>
);
// --- Auth Component ---
const AuthView: React.FC<{ users: User[]; onLogin: (user: User) => void; onRegister: (user: User) => void; }> = ({ users, onLogin, onRegister }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [nome, setNome] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email || !senha) return setError('Preencha e-mail e senha.');
        if (senha.length < 6) return setError('A senha deve ter pelo menos 6 caracteres.');
        
        if (isRegister) {
            if (!nome) return setError('Informe seu nome para criar a conta.');
            if (users.some(u => u.email === email)) return setError('Já existe uma conta com esse e-mail.');
            
            const newUser: User = { id: `u_${Date.now()}`, nome, email, senha };
            onRegister(newUser);
        } else {
            const user = users.find(u => u.email === email && u.senha === senha);
            if (user) {
                onLogin(user);
            } else {
                setError('E-mail ou senha inválidos.');
            }
        }
    };
    
    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <Card className="w-full max-w-md">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gold-400">{isRegister ? 'Criar Conta' : 'Entrar'}</h2>
                    <p className="text-sm text-gray-400 mt-1">{isRegister ? 'Cadastre-se para começar.' : 'Acesse seu painel.'}</p>
                </div>
                
                {error && <div className="bg-red-900/50 border border-red-700 text-red-300 text-xs rounded-lg p-3 my-4 text-center">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                    {isRegister && (
                        <FormGroup label="Nome">
                            <Input type="text" value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome completo" required />
                        </FormGroup>
                    )}
                    <FormGroup label="E-mail">
                        <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" required />
                    </FormGroup>
                    <FormGroup label="Senha">
                        <Input type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Mínimo 6 caracteres" required />
                    </FormGroup>
                    <Button type="submit" className="w-full">{isRegister ? 'Criar conta' : 'Entrar'}</Button>
                </form>

                <div className="text-center text-sm text-gray-400 mt-6">
                    {isRegister ? 'Já tem conta?' : 'Ainda não tem conta?'}
                    <button onClick={() => { setIsRegister(!isRegister); setError(''); }} className="font-semibold text-gold-400 hover:text-gold-300 ml-1">
                        {isRegister ? 'Entrar' : 'Criar conta'}
                    </button>
                </div>
            </Card>
        </div>
    );
};

// --- View Components ---

const Kpi: React.FC<{label: string; value: string; sub?: string}> = ({label, value, sub}) => (
    <div className="bg-slate-900/50 p-3 rounded-lg">
        <div className="text-xs text-gray-400">{label}</div>
        <div className="text-lg font-bold text-gold-400">{value}</div>
        {sub && <div className="text-xs text-gray-500">{sub}</div>}
    </div>
);

const DashboardView: React.FC<{data: AppData}> = ({ data }) => {
    const stats = useMemo(() => {
        const movs = buildMovimentacoes(data);
        const capitalInicial = data.configFinanceira.capitalInicial;
        
        let capitalAtual = capitalInicial;
        let totalCompras = 0;
        let totalVendas = 0;

        movs.forEach(m => {
            if (m.tipo === "COMPRA") totalCompras += -m.valor;
            if (m.tipo === "VENDA") totalVendas += m.valor;
            capitalAtual += m.valor;
        });

        const lucro = capitalAtual - capitalInicial;
        const variacaoPct = capitalInicial > 0 ? (lucro / capitalInicial) * 100 : 0;
        
        const estoqueFinanceiro = data.produtos.reduce((acc, p) => {
            const estoque = getEstoquePorProduto(p.id, data);
            return acc + (estoque * p.valorCompraUnitario);
        }, 0);
        
        const curveData = [{ date: data.configFinanceira.dataInicio, capital: capitalInicial }];
        let runningCapital = capitalInicial;
        movs.forEach(m => {
            runningCapital += m.valor;
            curveData.push({ date: m.data, capital: runningCapital });
        });

        return {
            capitalInicial,
            capitalAtual,
            lucro,
            variacaoPct,
            totalCompras,
            totalVendas,
            estoqueFinanceiro,
            curveData
        };
    }, [data]);

    return (
        <div className="space-y-6">
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Visão Geral</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Kpi label="Capital Inicial" value={formatMoney(stats.capitalInicial)} sub={data.configFinanceira.dataInicio ? `Desde ${new Date(data.configFinanceira.dataInicio+'T00:00:00').toLocaleDateString('pt-BR')}`: ''} />
                    <Kpi label="Capital Atual" value={formatMoney(stats.capitalAtual)} sub={`Variação: ${stats.variacaoPct.toFixed(2)}%`} />
                    <Kpi label="Lucro Acumulado" value={formatMoney(stats.lucro)} />
                    <Kpi label="Dinheiro em Estoque" value={formatMoney(stats.estoqueFinanceiro)} />
                </div>
            </Card>
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Curva de Crescimento do Capital</h2>
                <div className="h-64 md:h-80 -mx-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.curveData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                            <XAxis dataKey="date" stroke="#9ca3af" tick={{ fontSize: 12 }} />
                            <YAxis stroke="#9ca3af" tick={{ fontSize: 12 }} tickFormatter={(value) => formatMoney(value as number)} />
                            <Tooltip
                                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }}
                                labelStyle={{ color: '#d1d5db' }}
                                itemStyle={{ color: '#fbbf24' }}
                                formatter={(value) => formatMoney(value as number)}
                            />
                            <Legend wrapperStyle={{fontSize: "12px"}}/>
                            <Line type="monotone" dataKey="capital" stroke="#D4AF37" strokeWidth={2} dot={{ r: 2 }} activeDot={{ r: 6 }} name="Capital" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </Card>
        </div>
    );
};
const ProductsView: React.FC<{data: AppData, setData: (d: AppData) => void}> = ({data, setData}) => {
    const [form, setForm] = useState({nome: '', categoria: '', dataCompra: todayStr(), valorCompraUnitario: '', quantidadeComprada: '', fornecedor: '', observacoes: ''});

    const handleSave = () => {
        if (!form.nome || parseNumber(form.quantidadeComprada) <= 0 || parseNumber(form.valorCompraUnitario) <= 0) {
            alert("Preencha nome, quantidade e valor de compra.");
            return;
        }
        const newProduct: Product = {
            id: `p_${Date.now()}`,
            nome: form.nome,
            categoria: form.categoria,
            dataCompra: form.dataCompra,
            valorCompraUnitario: parseNumber(form.valorCompraUnitario),
            quantidadeComprada: parseInt(form.quantidadeComprada, 10),
            fornecedor: form.fornecedor,
            observacoes: form.observacoes
        };
        setData({...data, produtos: [...data.produtos, newProduct]});
        setForm({nome: '', categoria: '', dataCompra: todayStr(), valorCompraUnitario: '', quantidadeComprada: '', fornecedor: '', observacoes: ''});
    };
    
    return (
        <div className="space-y-6">
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Registrar Compra de Ferramenta</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormGroup label="Nome do produto"><Input value={form.nome} onChange={e => setForm({...form, nome: e.target.value})} /></FormGroup>
                    <FormGroup label="Categoria"><Input value={form.categoria} onChange={e => setForm({...form, categoria: e.target.value})} /></FormGroup>
                    <FormGroup label="Data da compra"><Input type="date" value={form.dataCompra} onChange={e => setForm({...form, dataCompra: e.target.value})} /></FormGroup>
                    <FormGroup label="Valor de compra unitário (R$)"><Input type="number" value={form.valorCompraUnitario} onChange={e => setForm({...form, valorCompraUnitario: e.target.value})} /></FormGroup>
                    <FormGroup label="Quantidade comprada"><Input type="number" value={form.quantidadeComprada} onChange={e => setForm({...form, quantidadeComprada: e.target.value})} /></FormGroup>
                    <FormGroup label="Fornecedor (opcional)"><Input value={form.fornecedor} onChange={e => setForm({...form, fornecedor: e.target.value})} /></FormGroup>
                    <FormGroup label="Observações (opcional)"><Input value={form.observacoes} onChange={e => setForm({...form, observacoes: e.target.value})} /></FormGroup>
                </div>
                <div className="flex justify-end mt-4"><Button onClick={handleSave}>Salvar Compra</Button></div>
            </Card>
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Estoque de Ferramentas</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-700/50 text-xs text-gray-300 uppercase">
                            <tr>
                                <th className="p-3">Produto</th>
                                <th className="p-3">Estoque</th>
                                <th className="p-3">Custo Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.produtos.map(p => {
                                const estoque = getEstoquePorProduto(p.id, data);
                                return (
                                <tr key={p.id} className="border-b border-slate-700">
                                    <td className="p-3">{p.nome}</td>
                                    <td className="p-3">{estoque} / {p.quantidadeComprada}</td>
                                    <td className="p-3">{formatMoney(p.valorCompraUnitario * p.quantidadeComprada)}</td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};
const SalesView: React.FC<{data: AppData, setData: (d: AppData) => void}> = ({data, setData}) => {
    const [form, setForm] = useState({produtoId: '', dataVenda: todayStr(), quantidadeVendida: '', valorVendaUnitario: '', cliente: '', observacoes: ''});
    
    const produtosEmEstoque = useMemo(() => data.produtos.filter(p => getEstoquePorProduto(p.id, data) > 0), [data]);
    
    const handleSave = () => {
        const estoque = getEstoquePorProduto(form.produtoId, data);
        if(!form.produtoId || parseNumber(form.quantidadeVendida) <= 0 || parseNumber(form.valorVendaUnitario) <= 0 || parseNumber(form.quantidadeVendida) > estoque) {
            alert("Verifique os campos. Quantidade não pode exceder o estoque.");
            return;
        }
        const newSale: Sale = {
            id: `v_${Date.now()}`,
            produtoId: form.produtoId,
            dataVenda: form.dataVenda,
            quantidadeVendida: parseInt(form.quantidadeVendida, 10),
            valorVendaUnitario: parseNumber(form.valorVendaUnitario),
            cliente: form.cliente,
            observacoes: form.observacoes
        };
        setData({...data, vendas: [...data.vendas, newSale]});
        setForm({produtoId: '', dataVenda: todayStr(), quantidadeVendida: '', valorVendaUnitario: '', cliente: '', observacoes: ''});
    };

    return (
         <div className="space-y-6">
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Registrar Venda</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormGroup label="Produto">
                        <Select value={form.produtoId} onChange={e => setForm({...form, produtoId: e.target.value})}>
                            <option value="">Selecione...</option>
                            {produtosEmEstoque.map(p => <option key={p.id} value={p.id}>{p.nome} (estoque: {getEstoquePorProduto(p.id, data)})</option>)}
                        </Select>
                    </FormGroup>
                    <FormGroup label="Data da venda"><Input type="date" value={form.dataVenda} onChange={e => setForm({...form, dataVenda: e.target.value})} /></FormGroup>
                    <FormGroup label="Quantidade vendida"><Input type="number" value={form.quantidadeVendida} onChange={e => setForm({...form, quantidadeVendida: e.target.value})} /></FormGroup>
                    <FormGroup label="Valor de venda unitário (R$)"><Input type="number" value={form.valorVendaUnitario} onChange={e => setForm({...form, valorVendaUnitario: e.target.value})} /></FormGroup>
                    <FormGroup label="Cliente (opcional)"><Input value={form.cliente} onChange={e => setForm({...form, cliente: e.target.value})} /></FormGroup>
                    <FormGroup label="Observações (opcional)"><Input value={form.observacoes} onChange={e => setForm({...form, observacoes: e.target.value})} /></FormGroup>
                </div>
                <div className="flex justify-end mt-4"><Button onClick={handleSave}>Salvar Venda</Button></div>
            </Card>
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Histórico de Vendas</h2>
                <div className="overflow-x-auto">
                     <table className="w-full text-sm text-left">
                        <thead className="bg-slate-700/50 text-xs text-gray-300 uppercase">
                            <tr>
                                <th className="p-3">Data</th>
                                <th className="p-3">Produto</th>
                                <th className="p-3">Qtd.</th>
                                <th className="p-3">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.vendas.slice().reverse().map(v => {
                                const produto = data.produtos.find(p => p.id === v.produtoId);
                                return (
                                <tr key={v.id} className="border-b border-slate-700">
                                    <td className="p-3">{new Date(v.dataVenda+'T00:00:00').toLocaleDateString('pt-BR')}</td>
                                    <td className="p-3">{produto?.nome || 'N/A'}</td>
                                    <td className="p-3">{v.quantidadeVendida}</td>
                                    <td className="p-3">{formatMoney(v.valorVendaUnitario * v.quantidadeVendida)}</td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};
const ConfigView: React.FC<{data: AppData, setData: (d: AppData) => void}> = ({data, setData}) => {
    const [config, setConfig] = useState(data.configFinanceira);
    const [adjustment, setAdjustment] = useState({data: todayStr(), valor: '', descricao: ''});
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleSaveConfig = () => {
        setData({...data, configFinanceira: {...config, capitalInicial: parseNumber(String(config.capitalInicial))}});
        alert("Configuração salva!");
    };
    
    const handleSaveAdjustment = () => {
        const newAdjustment: CapitalAdjustment = {id: `a_${Date.now()}`, data: adjustment.data, valor: parseNumber(adjustment.valor), descricao: adjustment.descricao};
        setData({...data, ajustesCapital: [...data.ajustesCapital, newAdjustment]});
        setAdjustment({data: todayStr(), valor: '', descricao: ''});
    };

    const handleExport = () => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cf_backup_${todayStr()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleImportClick = () => fileInputRef.current?.click();

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedData = JSON.parse(event.target?.result as string);
                // Simple validation
                if (importedData.configFinanceira && importedData.produtos) {
                    setData(importedData);
                    alert("Dados importados com sucesso!");
                } else {
                    throw new Error("Formato de arquivo inválido.");
                }
            } catch (err) {
                alert("Erro ao importar arquivo.");
            }
        };
        reader.readAsText(file);
    };

    return (
        <div className="space-y-6">
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Capital Inicial e Ajustes</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormGroup label="Capital inicial (R$)"><Input type="number" value={config.capitalInicial} onChange={e => setConfig({...config, capitalInicial: parseFloat(e.target.value)})} /></FormGroup>
                    <FormGroup label="Data de início"><Input type="date" value={config.dataInicio} onChange={e => setConfig({...config, dataInicio: e.target.value})} /></FormGroup>
                </div>
                <div className="mt-4"><FormGroup label="Observações"><Textarea value={config.observacoes} onChange={e => setConfig({...config, observacoes: e.target.value})} /></FormGroup></div>
                <div className="flex justify-end mt-4"><Button onClick={handleSaveConfig}>Salvar Configuração</Button></div>
            </Card>
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Ajuste de Capital</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormGroup label="Data"><Input type="date" value={adjustment.data} onChange={e => setAdjustment({...adjustment, data: e.target.value})} /></FormGroup>
                    <FormGroup label="Valor (R$)"><Input type="number" placeholder="Positivo para entrada, negativo para saída" value={adjustment.valor} onChange={e => setAdjustment({...adjustment, valor: e.target.value})} /></FormGroup>
                    <FormGroup label="Descrição"><Input value={adjustment.descricao} onChange={e => setAdjustment({...adjustment, descricao: e.target.value})} /></FormGroup>
                </div>
                <div className="flex justify-end mt-4"><Button onClick={handleSaveAdjustment}>Salvar Ajuste</Button></div>
            </Card>
            <Card>
                <h2 className="text-lg font-bold text-gold-400 mb-4">Backup e Restauração</h2>
                 <div className="flex items-center gap-4">
                    <Button onClick={handleExport} variant="secondary">Exportar Dados (JSON)</Button>
                    <Button onClick={handleImportClick}>Importar Dados (JSON)</Button>
                    <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileChange} />
                </div>
            </Card>
        </div>
    );
};
const ReportsView: React.FC<{data: AppData}> = ({data}) => {
    const productReports = useMemo(() => {
        return data.produtos.map(p => {
            const custoTotal = p.valorCompraUnitario * p.quantidadeComprada;
            const vendasProduto = data.vendas.filter(v => v.produtoId === p.id);
            const totalVendas = vendasProduto.reduce((sum, v) => sum + (v.valorVendaUnitario * v.quantidadeVendida), 0);
            const lucro = totalVendas - custoTotal;
            const margem = totalVendas > 0 ? (lucro / totalVendas) * 100 : 0;
            const roi = custoTotal > 0 ? (lucro / custoTotal) * 100 : 0;
            return { ...p, custoTotal, totalVendas, lucro, margem, roi };
        });
    }, [data]);

    const financialReport = useMemo(() => buildMovimentacoes(data), [data]);

    const handleExportProdutos = () => {
        const headers = ["Produto", "Custo Total", "Vendas", "Lucro", "Margem (%)", "ROI (%)"];
        const rows = productReports.map(r => [r.nome, r.custoTotal, r.totalVendas, r.lucro, r.margem.toFixed(2), r.roi.toFixed(2)]);
        exportCSV(`relatorio_produtos_${todayStr()}.csv`, headers, rows);
    }
    const handleExportMov = () => {
        const headers = ["Data", "Tipo", "Descrição", "Valor"];
        const rows = financialReport.map(r => [r.data, r.tipo, r.descricao, r.valor]);
        exportCSV(`relatorio_financeiro_${todayStr()}.csv`, headers, rows);
    }

    return (
        <div className="space-y-6">
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold text-gold-400">Relatório de Produtos</h2>
                    <Button onClick={handleExportProdutos} variant="secondary" size="sm">Exportar CSV</Button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-700/50 text-xs text-gray-300 uppercase">
                            <tr>
                                <th className="p-3">Produto</th><th className="p-3">Custo Total</th><th className="p-3">Total Vendas</th><th className="p-3">Lucro</th><th className="p-3">ROI</th>
                            </tr>
                        </thead>
                        <tbody>
                            {productReports.map(r => (
                                <tr key={r.id} className="border-b border-slate-700">
                                    <td className="p-3">{r.nome}</td><td className="p-3">{formatMoney(r.custoTotal)}</td><td className="p-3">{formatMoney(r.totalVendas)}</td><td className="p-3">{formatMoney(r.lucro)}</td><td className="p-3">{r.roi.toFixed(1)}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold text-gold-400">Relatório Financeiro</h2>
                    <Button onClick={handleExportMov} variant="secondary" size="sm">Exportar CSV</Button>
                </div>
                <div className="overflow-x-auto">
                     <table className="w-full text-sm text-left">
                        <thead className="bg-slate-700/50 text-xs text-gray-300 uppercase">
                           <tr><th className="p-3">Data</th><th className="p-3">Tipo</th><th className="p-3">Descrição</th><th className="p-3">Valor</th></tr>
                        </thead>
                        <tbody>
                           {financialReport.map((r, i) => (
                                <tr key={i} className="border-b border-slate-700">
                                    <td className="p-3">{new Date(r.data+'T00:00:00').toLocaleDateString('pt-BR')}</td>
                                    <td className="p-3">{r.tipo}</td>
                                    <td className="p-3">{r.descricao}</td>
                                    <td className={`p-3 font-semibold ${r.valor > 0 ? 'text-green-400' : 'text-red-400'}`}>{formatMoney(r.valor)}</td>
                                </tr>
                           ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default App;
