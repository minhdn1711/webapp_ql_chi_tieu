import { useState, useEffect, useMemo } from 'react';
import { ChevronDown, ChevronRight, HandCoins } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../components/PageState';
import { formatCurrency, formatDate, formatInput, getRawAmount } from '../utils/format';
import './Debts.css';

const percentOf = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const Debts = () => {
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [activeTab, setActiveTab] = useState('unpaid');
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payError, setPayError] = useState('');
  const [expandedPerson, setExpandedPerson] = useState(null);
  const [depositingId, setDepositingId] = useState(null);
  const { addToast } = useToast();

  const fetchDebts = async () => {
    try {
      const res = await fetch('/api/debts');
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      setDebts(data);
      setLoadError(false);
      setLoading(false);
    } catch (err) {
      console.error('Lỗi lấy dữ liệu nợ:', err);
      setLoadError(true);
    }
  };

  useEffect(() => {
    fetchDebts();
  }, []);

  const handlePayment = async (e) => {
    e.preventDefault();
    const amount = getRawAmount(payAmount);
    if (!selectedDebt) return;
    if (amount <= 0 || amount > selectedDebt.amount - selectedDebt.paid_amount) {
      setPayError('Nhập số tiền lớn hơn 0 và không vượt quá số còn nợ.');
      return;
    }

    try {
      const res = await fetch(`/api/splits/${selectedDebt.id}/pay`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount })
      });
      if (!res.ok) throw new Error(res.status);
      addToast(`Đã nhận ${formatCurrency(amount)} đ từ ${selectedDebt.person_name}, chưa nạp vào quỹ`);
      setShowPayModal(false);
      setPayAmount('');
      fetchDebts();
    } catch (err) {
      console.error('Lỗi thanh toán:', err);
      setPayError('Chưa lưu được. Kiểm tra kết nối rồi thử lại.');
    }
  };

  const handleDeposit = async (debt) => {
    setDepositingId(debt.id);
    try {
      const res = await fetch(`/api/splits/${debt.id}/deposit`, { method: 'POST' });
      if (!res.ok) throw new Error(res.status);
      const { amount } = await res.json();
      addToast(`Đã nạp ${formatCurrency(amount)} đ vào quỹ`);
    } catch (err) {
      console.error('Lỗi nạp vào quỹ:', err);
      addToast('Chưa nạp được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
    await fetchDebts();
    setDepositingId(null);
  };

  const openPayModal = (debt) => {
    setSelectedDebt(debt);
    setPayAmount(formatInput(debt.amount - debt.paid_amount));
    setPayError('');
    setShowPayModal(true);
  };

  // Group debts by person
  const groupedDebts = useMemo(() => {
    const filtered = debts.filter(d => activeTab === 'unpaid' ? d.is_paid === 0 : d.is_paid === 1);

    const groups = filtered.reduce((acc, curr) => {
      const name = curr.person_name;
      if (!acc[name]) {
        acc[name] = {
          name,
          totalAmount: 0,
          totalPaid: 0,
          items: []
        };
      }
      acc[name].totalAmount += curr.amount;
      acc[name].totalPaid += curr.paid_amount;
      acc[name].items.push(curr);
      
      // Calculate group percentage
      acc[name].percent = percentOf(acc[name].totalPaid, acc[name].totalAmount);
      
      return acc;
    }, {});

    return Object.values(groups).sort((a, b) => (b.totalAmount - b.totalPaid) - (a.totalAmount - a.totalPaid));
  }, [debts, activeTab]);

  if (loadError && loading) return <div className="screen"><ErrorState onRetry={fetchDebts} /></div>;
  if (loading) return <div className="screen"><LoadingState blocks={[60, 52, 80, 80]} /></div>;

  const unpaid = debts.filter(d => d.is_paid === 0);
  const pending = debts.filter(d => d.paid_amount > d.deposited_amount);
  const totalUnpaid = unpaid.reduce((sum, d) => sum + (d.amount - d.paid_amount), 0);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setExpandedPerson(null);
  };

  return (
    <div className="screen debts">
      <div>
        <p className="text-muted">Tổng còn phải thu</p>
        <p className="page-total money">{formatCurrency(totalUnpaid)} đ</p>
      </div>

      {pending.length > 0 && (
        <section className="card" aria-labelledby="pending-title">
          <h2 id="pending-title">Đã nhận, chưa nạp vào quỹ</h2>
          <p className="field-hint">Bấm nạp thì tiền mới được cộng vào số dư.</p>
          <ul className="pending-list">
            {pending.map(d => (
              <li key={d.id}>
                <span className="pending-text">
                  <strong className="money">{formatCurrency(d.paid_amount - d.deposited_amount)} đ</strong>
                  <small>{d.person_name} · {d.transaction_title}</small>
                </span>
                <button type="button" className="btn btn-primary" disabled={depositingId !== null} onClick={() => handleDeposit(d)} aria-label={`Nạp vào quỹ tiền của ${d.person_name}, ${d.transaction_title}`}>
                  {depositingId === d.id ? 'Đang nạp...' : 'Nạp vào quỹ'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="segmented" role="group" aria-label="Trạng thái nợ">
        <button type="button" aria-pressed={activeTab === 'unpaid'} onClick={() => switchTab('unpaid')}>Đang nợ ({unpaid.length})</button>
        <button type="button" aria-pressed={activeTab === 'paid'} onClick={() => switchTab('paid')}>Đã trả xong ({debts.filter(d => d.is_paid === 1).length})</button>
      </div>

      {groupedDebts.length === 0 && (
        <EmptyState icon={HandCoins} title={activeTab === 'unpaid' ? 'Không ai đang nợ bạn' : 'Chưa có khoản nào trả xong'}>
          {activeTab === 'unpaid' && 'Khi thêm khoản chi, bật "Chia tiền hoặc cho vay" để theo dõi ở đây.'}
        </EmptyState>
      )}

      {groupedDebts.map(group => {
        const isExpanded = expandedPerson === group.name;

        return (
          <section key={group.name} className="card debt-group">
            <button type="button" className="debt-head" aria-expanded={isExpanded} onClick={() => setExpandedPerson(isExpanded ? null : group.name)}>
              <span className="debt-initial" aria-hidden="true">{group.name.trim().charAt(0).toUpperCase()}</span>
              <span className="debt-person"><strong>{group.name}</strong><small>{group.items.length} khoản, đã trả {group.percent}%</small></span>
              <span className="debt-amount money">{formatCurrency(activeTab === 'unpaid' ? group.totalAmount - group.totalPaid : group.totalPaid)} đ</span>
              {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
            </button>

            {isExpanded && (
              <ul className="debt-items">
                {group.items.map(debt => {
                  const progress = percentOf(debt.paid_amount, debt.amount);
                  return (
                    <li key={debt.id}>
                      <div className="debt-item-head">
                        <span><strong>{debt.transaction_title}</strong><small>{formatDate(debt.date)}</small></span>
                        {debt.is_paid === 0 && (
                          <button type="button" className="btn btn-secondary" onClick={() => openPayModal(debt)}>Nhận tiền</button>
                        )}
                      </div>
                      <div className="progress"><span style={{ width: `${Math.min(progress, 100)}%` }} /></div>
                      <p className="text-muted">Đã trả <span className="money">{formatCurrency(debt.paid_amount)} / {formatCurrency(debt.amount)} đ</span></p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {showPayModal && (
        <Modal title={`Nhận tiền từ ${selectedDebt.person_name}`} onClose={() => setShowPayModal(false)}>
          <form onSubmit={handlePayment}>
            {payError && <div className="form-error" role="alert">{payError}</div>}
            <div className="field">
              <label className="field-label" htmlFor="pay-amount">Số tiền nhận được (đ)</label>
              <input id="pay-amount" type="text" inputMode="numeric" className="input" value={payAmount} onChange={e => setPayAmount(formatInput(e.target.value))} required autoFocus />
              <p className="field-hint">Còn nợ {formatCurrency(selectedDebt.amount - selectedDebt.paid_amount)} đ. Số dư chỉ tăng khi bạn bấm "Nạp vào quỹ" sau đó.</p>
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-block">Xác nhận đã nhận</button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Debts;
