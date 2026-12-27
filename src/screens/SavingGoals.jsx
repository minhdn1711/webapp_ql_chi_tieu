import { useState, useEffect } from 'react';
import { Plus, PiggyBank, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { formatCurrency, formatDate, formatInput, getRawAmount, getToday } from '../utils/format';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import Modal from '../components/Modal';
import { IconPicker, ColorPicker } from '../components/Pickers';
import { LoadingState, ErrorState, EmptyState } from '../components/PageState';
import './SavingGoals.css';

const SavingGoals = () => {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [expandedGoals, setExpandedGoals] = useState({});
  const [goalNotes, setGoalNotes] = useState({});
  const { addToast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  const [confirmDeleteNote, setConfirmDeleteNote] = useState({ isOpen: false, goalId: null, noteId: null });
  const [loadError, setLoadError] = useState(false);

  const iconPresets = [
    '💰', '💵', '🧧', '🎁', '📈', '🐖',
    '🏠', '🚗', '🛵', '✈️', '💍', '🎓',
    '🍔', '☕', '🎮', '🎬', '🎧', '🎸',
    '🏥', '💊', '🏋️', '🧘', '🚲', '👟',
    '🐶', '🐱', '🌵', '🛠️', '📦', '📱'
  ];

  const [newGoal, setNewGoal] = useState({ title: '', target: '', icon: '💰', color: '#10B981' });
  const [topUpAmount, setTopUpAmount] = useState('');
  const [newNote, setNewNote] = useState({ title: '', amount: '', date: getToday() });

  const fetchGoals = async () => {
    try {
      const res = await fetch('/api/goals');
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      setGoals(data);
      setLoadError(false);
      setLoading(false);
    } catch (err) {
      console.error('Lỗi lấy dữ liệu quỹ:', err);
      setLoadError(true);
    }
  };

  const fetchNotes = async (goalId) => {
    try {
      const res = await fetch(`/api/goals/${goalId}/notes`);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      setGoalNotes(prev => ({ ...prev, [goalId]: data }));
    } catch (err) {
      console.error('Lỗi lấy hạng mục:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const toggleExpand = (goalId) => {
    const isExpanding = !expandedGoals[goalId];
    setExpandedGoals(prev => ({ ...prev, [goalId]: isExpanding }));
    if (isExpanding && !goalNotes[goalId]) {
      fetchNotes(goalId);
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newGoal, target: getRawAmount(newGoal.target) })
      });
      if (!res.ok) throw new Error(res.status);
      setShowAddModal(false);
      setNewGoal({ title: '', target: '', icon: '💰', color: '#10B981' });
      addToast('Đã tạo quỹ tiết kiệm mới!', 'success');
      fetchGoals();
    } catch (err) {
      console.error('Lỗi thêm quỹ:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
  };

  const handleTopUp = async (e) => {
    e.preventDefault();
    if (getRawAmount(topUpAmount) <= 0) {
      addToast('Số tiền phải lớn hơn 0', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/goals/${selectedGoal.id}/add-money`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: getRawAmount(topUpAmount) })
      });
      if (!res.ok) throw new Error(res.status);
      setShowTopUpModal(false);
      setTopUpAmount('');
      addToast('Nạp tiền vào quỹ thành công!', 'success');
      fetchGoals();
    } catch (err) {
      console.error('Lỗi nạp tiền:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    const amount = getRawAmount(newNote.amount);
    if (amount <= 0) {
      addToast('Số tiền phải lớn hơn 0', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/goals/${selectedGoal.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newNote.title, amount, date: newNote.date })
      });
      if (!res.ok) throw new Error(res.status);
      setShowNoteModal(false);
      setNewNote({ title: '', amount: '', date: getToday() });
      addToast('Đã ghi hạng mục!', 'success');
      fetchGoals();
      fetchNotes(selectedGoal.id);
    } catch (err) {
      console.error('Lỗi thêm hạng mục:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
  };

  const handleDeleteGoal = (id) => {
    setConfirmDelete({ isOpen: true, id });
  };

  const confirmDeleteAction = async () => {
    const id = confirmDelete.id;
    try {
      const res = await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.status);
      addToast('Đã xóa quỹ tiết kiệm', 'info');
      fetchGoals();
    } catch (err) {
      console.error('Lỗi xóa quỹ:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
    setConfirmDelete({ isOpen: false, id: null });
  };

  const handleDeleteNote = (goalId, noteId) => {
    setConfirmDeleteNote({ isOpen: true, goalId, noteId });
  };

  const confirmDeleteNoteAction = async () => {
    const { goalId, noteId } = confirmDeleteNote;
    try {
      const res = await fetch(`/api/goals/${goalId}/notes/${noteId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.status);
      addToast('Đã xóa hạng mục, tiền hoàn lại vào quỹ', 'info');
      fetchGoals();
      fetchNotes(goalId);
    } catch (err) {
      console.error('Lỗi xóa hạng mục:', err);
      addToast('Chưa thực hiện được. Kiểm tra kết nối rồi thử lại.', 'error');
    }
    setConfirmDeleteNote({ isOpen: false, goalId: null, noteId: null });
  };

  const closeNoteModal = () => {
    setShowNoteModal(false);
    setNewNote({ title: '', amount: '', date: getToday() });
  };

  if (loadError && loading) return <div className="screen"><ErrorState onRetry={fetchGoals} /></div>;
  if (loading) return <div className="screen"><LoadingState blocks={[60, 220, 220]} /></div>;

  const totalSaved = goals.reduce((sum, g) => sum + Number(g.current || 0), 0);
  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setShowAddModal(true)}><Plus size={18} /> Thêm quỹ</button>
  );

  return (
    <div className="screen">
      {goals.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Chưa có quỹ tiết kiệm" action={addButton}>
          Đặt mục tiêu như du lịch hay quỹ dự phòng rồi góp dần vào đó.
        </EmptyState>
      ) : (
        <>
          <div className="page-summary">
            <div>
              <p className="text-muted">Tổng đang có trong quỹ</p>
              <p className="page-total money">{formatCurrency(totalSaved)} đ</p>
            </div>
            {addButton}
          </div>

          <div className="goals-list">
            {goals.map(goal => {
              const percent = goal.target ? Math.max(0, Math.min(Math.round(((goal.current || 0) / goal.target) * 100), 100)) : 0;
              const isExpanded = expandedGoals[goal.id];
              const notes = goalNotes[goal.id];
              const totalSpent = (notes || []).reduce((sum, n) => sum + n.amount, 0);

              return (
                <article key={goal.id} className="card">
                  <div className="goal-head">
                    <span className="emoji-tile" style={{ '--tile': goal.color || undefined }} aria-hidden="true">{goal.icon || '💰'}</span>
                    <h2>{goal.title}</h2>
                    <button type="button" className="icon-btn danger" onClick={() => handleDeleteGoal(goal.id)} aria-label={`Xóa quỹ ${goal.title}`} title="Xóa quỹ"><Trash2 size={18} /></button>
                  </div>

                  <div className="goal-line">
                    <span className="goal-current money">{formatCurrency(goal.current)} đ</span>
                    <span className="money">{percent}%</span>
                  </div>
                  <div className="progress"><span style={{ width: `${percent}%`, background: goal.color || undefined }} /></div>
                  <p className="text-muted goal-target">Mục tiêu <span className="money">{formatCurrency(goal.target)} đ</span></p>

                  <div className="goal-actions">
                    <button type="button" className="btn btn-primary" onClick={() => { setSelectedGoal(goal); setShowTopUpModal(true); }}>Nạp tiền</button>
                    <button type="button" className="btn btn-secondary" onClick={() => { setSelectedGoal(goal); setShowNoteModal(true); }}>Chi từ quỹ</button>
                  </div>

                  <button type="button" className="text-link notes-toggle" aria-expanded={Boolean(isExpanded)} onClick={() => toggleExpand(goal.id)}>
                    {isExpanded ? 'Ẩn các khoản đã chi' : 'Xem các khoản đã chi'}
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>

                  {isExpanded && (
                    <div className="notes">
                      {!notes && <p className="text-muted">Đang tải...</p>}
                      {notes?.length === 0 && <p className="text-muted">Chưa chi khoản nào từ quỹ này.</p>}
                      {notes?.length > 0 && (
                        <>
                          <ul>
                            {notes.map(note => (
                              <li key={note.id}>
                                <span className="note-text"><span>{note.title}</span><small>{formatDate(note.date)}</small></span>
                                <span className="money">-{formatCurrency(note.amount)} đ</span>
                                <button type="button" className="icon-btn danger" onClick={() => handleDeleteNote(goal.id, note.id)} aria-label={`Xóa khoản ${note.title}`} title="Xóa"><Trash2 size={16} /></button>
                              </li>
                            ))}
                          </ul>
                          <p className="notes-total"><span>Tổng đã chi</span><span className="money">-{formatCurrency(totalSpent)} đ</span></p>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {showAddModal && (
        <Modal title="Thêm quỹ" onClose={() => setShowAddModal(false)}>
          <form onSubmit={handleAddGoal}>
            <div className="field">
              <label className="field-label" htmlFor="goal-title">Tên quỹ</label>
              <input id="goal-title" type="text" className="input" value={newGoal.title} onChange={e => setNewGoal({ ...newGoal, title: e.target.value })} placeholder="Ví dụ: Du lịch hè" required autoFocus />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="goal-target">Số tiền mục tiêu (đ)</label>
              <input id="goal-target" type="text" inputMode="numeric" className="input" value={newGoal.target} onChange={e => setNewGoal({ ...newGoal, target: formatInput(e.target.value) })} placeholder="0" required />
            </div>
            <IconPicker icons={iconPresets} value={newGoal.icon} onChange={icon => setNewGoal({ ...newGoal, icon })} />
            <ColorPicker value={newGoal.color} onChange={color => setNewGoal({ ...newGoal, color })} />
            <button type="submit" className="btn btn-primary btn-lg btn-block">Tạo quỹ</button>
          </form>
        </Modal>
      )}

      {showTopUpModal && (
        <Modal title={`Nạp tiền: ${selectedGoal.title}`} onClose={() => setShowTopUpModal(false)}>
          <form onSubmit={handleTopUp}>
            <div className="field">
              <label className="field-label" htmlFor="topup">Số tiền nạp (đ)</label>
              <input id="topup" type="text" inputMode="numeric" className="input" value={topUpAmount} onChange={e => setTopUpAmount(formatInput(e.target.value))} placeholder="0" required autoFocus />
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-block">Nạp tiền</button>
          </form>
        </Modal>
      )}

      {showNoteModal && (
        <Modal title={`Chi từ quỹ: ${selectedGoal.title}`} onClose={closeNoteModal}>
          <form onSubmit={handleAddNote}>
            <div className="field">
              <label className="field-label" htmlFor="note-title">Chi cho việc gì</label>
              <input id="note-title" type="text" className="input" value={newNote.title} onChange={e => setNewNote({ ...newNote, title: e.target.value })} placeholder="Ví dụ: Vé máy bay" required autoFocus />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="note-amount">Số tiền (đ)</label>
              <input id="note-amount" type="text" inputMode="numeric" className="input" value={newNote.amount} onChange={e => setNewNote({ ...newNote, amount: formatInput(e.target.value) })} placeholder="0" required />
              <p className="field-hint">Số tiền này được trừ thẳng vào quỹ.</p>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="note-date">Ngày</label>
              <input id="note-date" type="date" className="input" value={newNote.date} onChange={e => setNewNote({ ...newNote, date: e.target.value })} required />
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-block">Lưu khoản chi</button>
          </form>
        </Modal>
      )}

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        title="Xóa quỹ tiết kiệm?"
        message="Quỹ sẽ bị xóa vĩnh viễn, không khôi phục được."
        confirmText="Xóa quỹ"
        onConfirm={confirmDeleteAction}
        onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
      />
      <ConfirmModal
        isOpen={confirmDeleteNote.isOpen}
        title="Xóa khoản chi?"
        message="Số tiền của khoản này sẽ được hoàn lại vào quỹ."
        confirmText="Xóa khoản chi"
        onConfirm={confirmDeleteNoteAction}
        onCancel={() => setConfirmDeleteNote({ isOpen: false, goalId: null, noteId: null })}
      />
    </div>
  );
};

export default SavingGoals;
