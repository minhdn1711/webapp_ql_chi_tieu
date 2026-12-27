import { useState, useMemo } from 'react';
import { ReceiptText, Search, SearchX, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDayHeading, getCurrentMonth } from '../utils/format';
import { buildCategoryMap, findCategory } from '../utils/categories';
import { useTransactions } from '../hooks/useTransactions';
import { useCategories } from '../context/CategoryContext';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import TransactionRow from '../components/TransactionRow';
import { LoadingState, ErrorState, EmptyState } from '../components/PageState';
import './Transactions.css';

const TYPES = [['all', 'Tất cả'], ['expense', 'Khoản chi'], ['income', 'Khoản thu']];

const sumType = (items, type) => items
  .filter(t => t.type === type)
  .reduce((sum, t) => sum + Number(t.amount || 0), 0);

const signed = (amount) => `${amount > 0 ? '+' : ''}${formatCurrency(amount)} đ`;

const Transactions = () => {
  const { transactions, loading, error, reload, deleteTransaction } = useTransactions();
  const { categories } = useCategories();
  const { addToast } = useToast();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const categoriesMap = useMemo(() => buildCategoryMap(categories), [categories]);

  const monthOptions = useMemo(() => {
    const months = new Set([getCurrentMonth()]);
    transactions.forEach(t => {
      if (t?.date?.length >= 7) months.add(t.date.substring(0, 7));
    });
    return [...months].sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => transactions.filter(t => {
    // Khoảng ngày được ưu tiên hơn bộ lọc tháng
    if (!startDate && !endDate && selectedMonth !== 'all' && !t.date.startsWith(selectedMonth)) return false;
    if (startDate && t.date < startDate) return false;
    if (endDate && t.date > endDate) return false;
    if (selectedCategory !== 'all' && String(t.categoryId) !== selectedCategory) return false;
    if (selectedType !== 'all' && t.type !== selectedType) return false;
    if (searchQuery && !t.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date)),
  [selectedMonth, selectedCategory, selectedType, searchQuery, startDate, endDate, transactions]);

  const days = useMemo(() => {
    const groups = new Map();
    filtered.forEach(t => {
      if (!groups.has(t.date)) groups.set(t.date, []);
      groups.get(t.date).push(t);
    });
    return [...groups];
  }, [filtered]);

  const totalIncome = sumType(filtered, 'income');
  const totalExpense = sumType(filtered, 'expense');
  const activeFilters = [selectedCategory !== 'all', Boolean(startDate), Boolean(endDate)].filter(Boolean).length;
  const isNarrowed = activeFilters > 0 || selectedType !== 'all' || searchQuery !== '';

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedType('all');
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
  };

  const handleDelete = async () => {
    try {
      const res = await deleteTransaction(deleteId);
      if (res.ok) addToast('Đã xóa giao dịch', 'info');
      else addToast('Không xóa được giao dịch', 'error');
    } catch {
      addToast('Không kết nối được máy chủ', 'error');
    }
    setDeleteId(null);
  };

  if (error) return <div className="screen"><ErrorState onRetry={reload} /></div>;
  if (loading) return <div className="screen"><LoadingState blocks={[48, 80, 180, 180]} /></div>;

  return (
    <div className="screen transactions">
      <div className="tx-toolbar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="text" className="input" placeholder="Tìm theo ghi chú" aria-label="Tìm giao dịch"
            value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" className="icon-btn" onClick={() => setSearchQuery('')} aria-label="Xóa nội dung tìm"><X size={18} /></button>
          )}
        </div>
        <select
          className="input month-select" aria-label="Chọn tháng"
          value={startDate || endDate ? 'range' : selectedMonth}
          onChange={(e) => {
            setSelectedMonth(e.target.value);
            setStartDate('');
            setEndDate('');
          }}
        >
          {(startDate || endDate) && <option value="range" disabled>Theo khoảng ngày</option>}
          <option value="all">Tất cả thời gian</option>
          {monthOptions.map(m => {
            const [y, mo] = m.split('-');
            return <option key={m} value={m}>Tháng {parseInt(mo, 10)}, {y}</option>;
          })}
        </select>
        <button
          type="button" className={`btn btn-secondary filter-btn ${activeFilters ? 'has-filters' : ''}`}
          aria-expanded={showFilters} aria-controls="tx-filters" onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={18} /> Lọc{activeFilters > 0 && ` (${activeFilters})`}
        </button>
      </div>

      <div className="segmented" role="group" aria-label="Loại giao dịch">
        {TYPES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={selectedType === value} onClick={() => setSelectedType(value)}>{label}</button>
        ))}
      </div>

      {showFilters && (
        <div className="card filter-panel" id="tx-filters">
          <div>
            <label className="field-label" htmlFor="filter-category">Danh mục</label>
            <select id="filter-category" className="input" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="all">Tất cả danh mục</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.label} ({cat.type === 'income' ? 'thu' : 'chi'})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="filter-start">Từ ngày</label>
            <input id="filter-start" type="date" className="input" value={startDate} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="filter-end">Đến ngày</label>
            <input id="filter-end" type="date" className="input" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
      )}

      <dl className="tx-summary">
        <div><dt>Tổng thu</dt><dd className="money text-income">{signed(totalIncome)}</dd></div>
        <div><dt>Tổng chi</dt><dd className="money text-expense">{signed(-totalExpense)}</dd></div>
      </dl>

      {days.length === 0 && (isNarrowed ? (
        <EmptyState icon={SearchX} title="Không có giao dịch phù hợp" action={<button type="button" className="btn btn-secondary" onClick={clearFilters}>Bỏ bộ lọc</button>}>
          Thử đổi từ khóa hoặc bỏ bớt điều kiện lọc.
        </EmptyState>
      ) : (
        <EmptyState icon={ReceiptText} title="Chưa có giao dịch" action={<Link to="/add" className="btn btn-primary">Thêm giao dịch</Link>}>
          Khoảng thời gian này chưa ghi khoản thu chi nào.
        </EmptyState>
      ))}

      {days.map(([date, items]) => (
        <section key={date} className="tx-day">
          <div className="tx-day-head">
            <h2>{formatDayHeading(date)}</h2>
            <span className="money">{signed(sumType(items, 'income') - sumType(items, 'expense'))}</span>
          </div>
          <ul className="card tx-list">
            {items.map(t => (
              <TransactionRow
                key={t.id} transaction={t} category={findCategory(categoriesMap, t.categoryId)}
                meta={t.splits?.length > 0 ? 'Chia tiền' : null}
                action={(
                  <button type="button" className="icon-btn danger" onClick={() => setDeleteId(t.id)} aria-label={`Xóa giao dịch ${t.title}`} title="Xóa">
                    <Trash2 size={18} />
                  </button>
                )}
              />
            ))}
          </ul>
        </section>
      ))}

      <ConfirmModal
        isOpen={deleteId !== null}
        title="Xóa giao dịch?"
        message="Giao dịch sẽ bị xóa vĩnh viễn, kể cả phần chia tiền đi kèm."
        confirmText="Xóa giao dịch"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};

export default Transactions;
