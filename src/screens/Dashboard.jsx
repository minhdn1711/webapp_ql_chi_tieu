import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Minus, Plus, ReceiptText } from 'lucide-react';
import { formatCurrency, formatDate, getRawAmount, getCurrentMonth } from '../utils/format';
import { buildCategoryMap, findCategory } from '../utils/categories';
import { useTransactions } from '../hooks/useTransactions';
import { useCategories } from '../context/CategoryContext';
import TransactionRow from '../components/TransactionRow';
import { LoadingState, ErrorState, EmptyState } from '../components/PageState';
import './Dashboard.css';

const fetchJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

const sumBy = (items, getValue) => items.reduce((sum, item) => sum + (Number(getValue(item)) || 0), 0);
const percentOf = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const Dashboard = ({ onEditInitialBalance }) => {
  const { transactions, loading: transactionsLoading, error: transactionsError } = useTransactions();
  const { categories } = useCategories();
  const [data, setData] = useState(null);
  const [dataError, setDataError] = useState(false);

  const categoriesMap = useMemo(() => buildCategoryMap(categories), [categories]);

  useEffect(() => {
    // Chờ đủ mọi nguồn rồi mới hiện số dư; thiếu một nguồn thì số dư sẽ sai
    Promise.all([fetchJson('/api/goals'), fetchJson('/api/debts'), fetchJson('/api/settings')])
      .then(([goals, debts, settings]) => setData({ goals, debts, settings }))
      .catch(err => {
        console.error('Lỗi tải tổng quan:', err);
        setDataError(true);
      });
  }, []);

  const month = getCurrentMonth();
  const monthTransactions = useMemo(
    () => transactions.filter(t => t?.date?.startsWith(month)),
    [transactions, month]
  );
  const monthExpenses = useMemo(() => monthTransactions.filter(t => t.type === 'expense'), [monthTransactions]);

  const categorySpending = useMemo(() => {
    // Gộp theo tên để mã danh mục cũ ('food') và mới ('1') không tách thành hai dòng
    const grouped = {};
    monthExpenses.forEach(t => {
      const category = findCategory(categoriesMap, t.categoryId || t.category);
      grouped[category.label] ??= { id: category.label, amount: 0, category };
      grouped[category.label].amount += t.amount || 0;
    });
    const sorted = Object.values(grouped).sort((a, b) => b.amount - a.amount);

    if (sorted.length <= 7) return sorted;
    return [
      ...sorted.slice(0, 6),
      { id: 'rest', amount: sumBy(sorted.slice(6), c => c.amount), category: { label: 'Còn lại', color: 'var(--text-muted)', icon: '📦' } }
    ];
  }, [monthExpenses, categoriesMap]);

  if (transactionsError || dataError) {
    return <div className="screen"><ErrorState onRetry={() => window.location.reload()} /></div>;
  }
  if (transactionsLoading || !data) {
    return <div className="screen"><LoadingState blocks={[210, 260, 220]} /></div>;
  }

  const { goals, debts, settings } = data;
  const totalIncome = sumBy(monthTransactions.filter(t => t.type === 'income'), t => t.amount);
  const totalExpense = sumBy(monthExpenses, t => t.amount);

  const historyIncome = sumBy(transactions.filter(t => t.type === 'income'), t => t.amount);
  const historyExpense = sumBy(transactions.filter(t => t.type !== 'income'), t => t.amount);
  const totalSaved = sumBy(goals, g => g.current);
  const initialBalance = getRawAmount(settings.initial_balance);
  // totalSaved chỉ còn ở dữ liệu cũ (quỹ tiết kiệm đã bỏ khỏi giao diện), vẫn trừ để số dư không đổi
  const actualBalance = initialBalance + historyIncome - historyExpense - totalSaved;

  const totalDebt = sumBy(debts.filter(d => d.is_paid === 0), d => (d.amount || 0) - (d.paid_amount || 0));

  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const monthNumber = Number(month.slice(5));

  return (
    <div className="screen dashboard">
      <div className="dash-main">
        <section className="card balance-card" aria-labelledby="balance-title">
          <h2 id="balance-title">Số dư hiện tại</h2>
          <p className="balance-amount money">{formatCurrency(actualBalance)} đ</p>

          <dl className="month-flow">
            <div>
              <dt>Thu tháng {monthNumber}</dt>
              <dd className="money text-income">{totalIncome > 0 ? '+' : ''}{formatCurrency(totalIncome)} đ</dd>
            </div>
            <div>
              <dt>Chi tháng {monthNumber}</dt>
              <dd className="money text-expense">{totalExpense > 0 ? '-' : ''}{formatCurrency(totalExpense)} đ</dd>
            </div>
          </dl>
          <button type="button" className="initial-balance" onClick={onEditInitialBalance}>
            <span>Tiền ban đầu</span>
            <span className="money">{formatCurrency(initialBalance)} đ</span>
            <span className="initial-balance-edit">Sửa</span>
          </button>
          {totalSaved !== 0 && (
            <p className="text-muted">Số dư đã trừ <span className="money">{formatCurrency(totalSaved)} đ</span> trong quỹ tiết kiệm đã ghi trước đây.</p>
          )}
        </section>

        <div className="quick-add">
          <Link to="/add" className="btn btn-primary btn-lg"><Minus size={18} /> Ghi khoản chi</Link>
          <Link to="/add?type=income" className="btn btn-secondary btn-lg"><Plus size={18} /> Ghi khoản thu</Link>
        </div>

        {totalDebt > 0 && (
          <Link to="/debts" className="card debt-link">
            <span>
              <span className="debt-link-label">Mọi người còn nợ bạn</span>
              <span className="debt-link-amount money">{formatCurrency(totalDebt)} đ</span>
            </span>
            <ChevronRight size={20} />
          </Link>
        )}

        <section className="card" aria-labelledby="recent-title">
          <div className="card-head">
            <h2 id="recent-title">Giao dịch gần đây</h2>
            <Link to="/transactions" className="text-link">Xem tất cả <ChevronRight size={16} /></Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon={ReceiptText} title="Chưa có giao dịch" action={<Link to="/add" className="btn btn-primary">Thêm giao dịch</Link>}>
              Ghi khoản thu hoặc chi đầu tiên để bắt đầu theo dõi.
            </EmptyState>
          ) : (
            <ul className="tx-list">
              {recent.map(t => (
                <TransactionRow key={t.id} transaction={t} category={findCategory(categoriesMap, t.categoryId)} meta={formatDate(t.date).slice(0, 5)} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="dash-side">
        <section className="card" aria-labelledby="category-title">
          <div className="card-head"><h2 id="category-title">Chi theo danh mục, tháng {monthNumber}</h2></div>
          {categorySpending.length === 0 ? (
            <p className="text-muted">Chưa có khoản chi nào trong tháng này.</p>
          ) : (
            <ul className="spend-list">
              {categorySpending.map(({ id, amount, category }) => (
                <li key={id}>
                  <span className="emoji-tile" style={{ '--tile': category.color }} aria-hidden="true">{category.icon || '📦'}</span>
                  <div className="spend-body">
                    <div className="spend-line">
                      <span className="spend-label">{category.label}</span>
                      <span className="money">{formatCurrency(amount)} đ</span>
                      <span className="spend-percent money">{percentOf(amount, totalExpense)}%</span>
                    </div>
                    <div className="progress"><span style={{ width: `${(amount / totalExpense) * 100}%`, background: category.color }} /></div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
