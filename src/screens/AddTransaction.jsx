import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTransactions } from '../hooks/useTransactions';
import { AlertCircle, Check, X } from 'lucide-react';
import { formatInput, getRawAmount, getToday } from '../utils/format';
import { useToast } from '../context/ToastContext';
import { useCategories } from '../context/CategoryContext';
import { LoadingState } from '../components/PageState';
import './AddTransaction.css';

const PAYERS = [['me', 'Tôi'], ['partner', 'Vợ/Chồng'], ['shared', 'Quỹ chung']];

const AddTransaction = ({ isEdit = false }) => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { addTransaction, updateTransaction } = useTransactions();
  const { addToast } = useToast();
  const { categories } = useCategories();
  
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paidBy, setPaidBy] = useState('shared');
  const [date, setDate] = useState(getToday());
  const [title, setTitle] = useState('');

  // Keyword to category mapping
  const keywordMap = {
    'ăn': '1', 'uống': '1', 'phở': '1', 'cơm': '1', 'cafe': '1', 'coffee': '1', 'bún': '1',
    'nhà': '2', 'trọ': '2', 'điện': '3', 'nước': '3', 'internet': '3', 'wifi': '3', 'rác': '3',
    'xăng': '4', 'grab': '4', 'be': '4', 'taxi': '4', 'xe': '4',
    'vay': '5', 'mượn': '5', 'nợ': '5',
    'áo': '6', 'quần': '6', 'giày': '6', 'shopee': '6', 'lazada': '6', 'tiki': '6'
  };
  
  // Split bill states
  const [isSplit, setIsSplit] = useState(false);
  const [splitPeople, setSplitPeople] = useState([]);
  const [newPersonName, setNewPersonName] = useState('');
  
  // Participants to include in equal split
  const [includeMe, setIncludeMe] = useState(true);
  const [includeWife, setIncludeWife] = useState(false);
  const [includeHusband, setIncludeHusband] = useState(false);
  
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  // Fetch data if in edit mode
  useEffect(() => {
    if (isEdit && id) {
      fetch(`/api/transactions/${id}`)
        .then(res => {
          if (!res.ok) throw new Error('Không tìm thấy giao dịch');
          return res.json();
        })
        .then(data => {
          setType(data.type);
          setAmount(formatInput(data.amount));
          setCategoryId(data.categoryId);
          setPaidBy(data.by);
          setDate(data.date);
          setTitle(data.title);
          if (data.splits && data.splits.length > 0) {
            setIsSplit(true);
            setSplitPeople(data.splits.map(p => ({ 
              id: p.id,
              name: p.name, 
              amount: formatInput(p.amount) 
            })));
          }
          setIsLoading(false);
        })
        .catch(() => {
          addToast('Không thể tải thông tin giao dịch', 'error');
          navigate('/transactions');
        });
    }
  }, [isEdit, id, navigate, addToast]);

  // Handle category change with auto-detection for loans
  const handleCategoryChange = (val) => {
    if (val === null || val === undefined) return;
    setCategoryId(val);
    setError('');
    const selectedCat = (categories || []).find(c => c.id && c.id.toString() === val.toString());
    if (selectedCat && selectedCat.label === 'Cho vay') {
      setIsSplit(true);
      setIncludeMe(false);
      setIncludeWife(false);
      setIncludeHusband(false);
    }
  };

  const addPerson = () => {
    if (newPersonName.trim()) {
      setSplitPeople([...splitPeople, { name: newPersonName.trim(), amount: '' }]);
      setNewPersonName('');
    }
  };

  const removePerson = (index) => {
    setSplitPeople(splitPeople.filter((_, i) => i !== index));
  };

  const updateSplitAmount = (index, val) => {
    const newPeople = [...splitPeople];
    newPeople[index].amount = formatInput(val);
    setSplitPeople(newPeople);
  };

  const autoSplit = () => {
    const rawAmt = getRawAmount(amount);
    if (!rawAmt) return;
    
    const participantsCount = (includeMe ? 1 : 0) + (includeWife ? 1 : 0) + (includeHusband ? 1 : 0) + splitPeople.length;
    if (participantsCount === 0) return;

    const splitAmount = Math.floor(rawAmt / participantsCount);
    const newPeople = splitPeople.map(p => ({ ...p, amount: formatInput(splitAmount) }));
    setSplitPeople(newPeople);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Validation
    const rawAmount = getRawAmount(amount);
    if (!rawAmount || isNaN(rawAmount) || rawAmount <= 0) {
      setError('Vui lòng nhập số tiền hợp lệ lớn hơn 0.');
      return;
    }

    if (isSplit) {
      const totalSplit = splitPeople.reduce((sum, p) => sum + getRawAmount(p.amount), 0);
      if (totalSplit > rawAmount) {
        setError('Tổng số tiền chia sẻ cho người khác không được lớn hơn tổng số tiền chi.');
        return;
      }
    }

    if (!categoryId) {
      setError('Vui lòng chọn danh mục.');
      return;
    }

    // Default title if not provided
    let finalTitle = title.trim();
    if (!finalTitle) {
      const catIdStr = categoryId !== null && categoryId !== undefined ? categoryId.toString() : '';
      const selectedCat = (categories || []).find(c => c.id && c.id.toString() === catIdStr);
      finalTitle = selectedCat ? selectedCat.label : 'Giao dịch';
    }

    const newTransaction = {
      date,
      title: finalTitle,
      amount: rawAmount,
      type,
      categoryId,
      by: paidBy,
      splits: isSplit ? splitPeople.map(p => ({ 
        id: p.id,
        name: p.name, 
        amount: getRawAmount(p.amount) 
      })) : null
    };

    const handleSave = async () => {
      setSaving(true);
      let res;
      try {
        res = isEdit ? await updateTransaction(id, newTransaction) : await addTransaction(newTransaction);
      } catch {
        res = null;
      }

      if (!res?.ok) {
        // 400 kèm lý do cụ thể mà người dùng tự sửa được
        const reason = res?.status === 400 ? (await res.json().catch(() => null))?.error : null;
        setError(reason || 'Chưa lưu được giao dịch. Kiểm tra kết nối rồi thử lại.');
        setSaving(false);
        return;
      }
      addToast(isEdit ? 'Đã cập nhật giao dịch' : 'Đã thêm giao dịch', 'success');
      navigate(isEdit ? '/transactions' : '/');
    };

    handleSave();
  };

  const handleTypeChange = (newType) => {
    setType(newType);
    setCategoryId(''); // Reset category when type changes
  };

  const handleTitleChange = (val) => {
    setTitle(val);
    // Đoán danh mục chi từ ghi chú khi chưa chọn
    if (categoryId || type !== 'expense') return;
    const word = val.toLowerCase().split(' ').find(w => keywordMap[w]);
    const match = word && categories.find(c => String(c.id) === keywordMap[word] && c.type === type);
    if (match) handleCategoryChange(String(match.id));
  };

  if (isLoading) return <div className="screen"><LoadingState blocks={[52, 120, 260]} /></div>;

  return (
    <div className="screen no-nav">
      <form onSubmit={handleSubmit} className="tx-form">
        <div className="segmented" role="group" aria-label="Loại giao dịch">
          <button type="button" aria-pressed={type === 'expense'} onClick={() => handleTypeChange('expense')}>Khoản chi</button>
          <button type="button" aria-pressed={type === 'income'} onClick={() => handleTypeChange('income')}>Khoản thu</button>
        </div>

        <div className="amount-field">
          <label htmlFor="amount">Số tiền</label>
          <div className="amount-row">
            <input
              id="amount" type="text" inputMode="numeric" autoComplete="off" placeholder="0" autoFocus
              value={amount} onChange={(e) => {
                setAmount(formatInput(e.target.value));
                setError('');
              }}
            />
            <span aria-hidden="true">đ</span>
          </div>
        </div>

        <fieldset className="field">
          <legend className="sr-only">Danh mục</legend>
          <div className="category-head">
            <span className="field-label" aria-hidden="true">Danh mục</span>
            <Link to="/categories" className="text-link">Quản lý</Link>
          </div>
          <div className="category-choices">
            {categories.filter(c => c.type === type).map(cat => {
              const selected = String(cat.id) === String(categoryId);
              return (
                <button key={cat.id} type="button" className="category-choice" aria-pressed={selected} onClick={() => handleCategoryChange(String(cat.id))}>
                  <span className="emoji-tile" style={{ '--tile': cat.color }} aria-hidden="true">{cat.icon || '📦'}</span>
                  <span className="category-name">{cat.label}</span>
                  {selected && <Check size={14} className="choice-check" />}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="field">
          <label className="field-label" htmlFor="note">Ghi chú (không bắt buộc)</label>
          <input id="note" type="text" className="input" placeholder="Ví dụ: ăn trưa, tiền điện" value={title} onChange={(e) => handleTitleChange(e.target.value)} />
        </div>

        <div className="form-pair">
          <fieldset className="field">
            <legend className="field-label">{type === 'expense' ? 'Người chi' : 'Người thu'}</legend>
            <div className="segmented">
              {PAYERS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={paidBy === value} onClick={() => setPaidBy(value)}>{label}</button>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label className="field-label" htmlFor="date">Ngày</label>
            <input id="date" type="date" className="input" value={date} required onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {type === 'expense' && (
          <section className="split-section">
            <button type="button" role="switch" aria-checked={isSplit} className="switch-row" onClick={() => setIsSplit(!isSplit)}>
              <span><strong>Chia tiền hoặc cho vay</strong><small>Ghi lại phần người khác nợ bạn</small></span>
              <span className="switch" aria-hidden="true" />
            </button>

            {isSplit && (
              <div className="split-details">
                <label className="field-label" htmlFor="person">Người nợ</label>
                <div className="add-person">
                  <input
                    id="person" type="text" className="input" placeholder="Nhập tên"
                    value={newPersonName} onChange={(e) => setNewPersonName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPerson();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addPerson}>Thêm</button>
                </div>

                {splitPeople.length > 0 && (
                  <>
                    <ul className="split-list">
                      {splitPeople.map((person, index) => (
                        <li key={index}>
                          <span>{person.name}</span>
                          <input
                            type="text" inputMode="numeric" className="input" placeholder="Số tiền" aria-label={`Số tiền ${person.name} nợ`}
                            value={person.amount} onChange={(e) => updateSplitAmount(index, e.target.value)}
                          />
                          <button type="button" className="icon-btn danger" onClick={() => removePerson(index)} aria-label={`Bỏ ${person.name}`}><X size={18} /></button>
                        </li>
                      ))}
                    </ul>

                    <p className="field-label">Chia đều, tính thêm phần của</p>
                    <div className="chips">
                      {[['Tôi', includeMe, setIncludeMe], ['Vợ', includeWife, setIncludeWife], ['Chồng', includeHusband, setIncludeHusband]].map(([label, on, set]) => (
                        <button key={label} type="button" className="chip" aria-pressed={on} onClick={() => set(!on)}>
                          {on && <Check size={14} />}{label}
                        </button>
                      ))}
                      <button type="button" className="btn btn-secondary" onClick={autoSplit} disabled={!getRawAmount(amount)}>Chia đều</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        )}

        <div className="form-footer">
          {error && <div className="form-error" role="alert"><AlertCircle size={18} />{error}</div>}
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={saving}>
            {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Lưu giao dịch'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddTransaction;
