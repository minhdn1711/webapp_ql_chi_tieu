import { useState } from 'react';
import { useCategories } from '../context/CategoryContext';
import { useToast } from '../context/ToastContext';
import { Plus, Trash2, Pencil } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Modal from '../components/Modal';
import { IconPicker, ColorPicker } from '../components/Pickers';
import { LoadingState } from '../components/PageState';
import './CategoryManagement.css';

const EMPTY_FORM = { label: '', color: '#10B981', type: 'expense', icon: '📦' };

const CategoryManagement = () => {
  const { categories, loading, addCategory, updateCategory, deleteCategory } = useCategories();
  const { addToast } = useToast();
  
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  
  // Form states
  const [formData, setFormData] = useState(EMPTY_FORM);

  const iconPresets = [
    '🍔', '🍕', '🍜', '☕', '🥦', '🍦', // Ăn uống
    '🏠', '⚡', '💧', '📶', '🧺', '🧹', // Nhà cửa
    '🚗', '🛵', '🚲', '✈️', '⛽', '🎫', // Di chuyển
    '🛍️', '👗', '💇', '💄', '💍', '👟', // Mua sắm
    '🏥', '💊', '🏋️', '🧘', '🦷', '🕶️', // Sức khỏe
    '🎮', '🎬', '🎧', '🎤', '🎨', '📸', // Giải trí
    '💰', '💵', '🧧', '🎁', '📈', '🐖', // Tiền bạc
    '🐶', '🐱', '🌵', '🎓', '🛠️', '📦'  // Khác
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.label) return;

    try {
      let res;
      if (editingId) {
        res = await updateCategory(editingId, formData);
        if (res.ok) addToast('Đã cập nhật danh mục', 'success');
      } else {
        res = await addCategory(formData);
        if (res.ok) addToast('Đã thêm danh mục mới', 'success');
      }

      if (res.ok) {
        setShowAddModal(false);
        setEditingId(null);
        setFormData(EMPTY_FORM);
      } else {
        const data = await res.json();
        addToast(data.error || 'Lỗi khi lưu danh mục', 'error');
      }
    } catch {
      addToast('Lỗi kết nối', 'error');
    }
  };

  const handleEdit = (cat) => {
    setEditingId(cat.id);
    setFormData({ label: cat.label, color: cat.color, type: cat.type, icon: cat.icon || '📦' });
    setShowAddModal(true);
  };

  const handleDelete = (id) => {
    setConfirmDelete({ isOpen: true, id });
  };

  const confirmDeleteAction = async () => {
    const id = confirmDelete.id;
    try {
      const res = await deleteCategory(id);
      if (res.ok) {
        addToast('Đã xóa danh mục', 'info');
      } else {
        const data = await res.json();
        addToast(data.error || 'Không thể xóa', 'error');
      }
    } catch {
      addToast('Lỗi kết nối', 'error');
    }
    setConfirmDelete({ isOpen: false, id: null });
  };

  const handleAdd = (type) => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM, type });
    setShowAddModal(true);
  };

  if (loading) return <div className="screen"><LoadingState blocks={[240, 160]} /></div>;

  return (
    <div className="screen category-sections">
      {[['expense', 'Danh mục chi'], ['income', 'Danh mục thu']].map(([type, heading]) => {
        const items = categories.filter(c => c.type === type);
        return (
          <section key={type} className="card">
            <div className="card-head">
              <h2>{heading}</h2>
              <button type="button" className="btn btn-secondary" onClick={() => handleAdd(type)} aria-label={`Thêm ${heading.toLowerCase()}`}><Plus size={18} /> Thêm</button>
            </div>
            {items.length === 0 && <p className="text-muted">Chưa có danh mục nào.</p>}
            <ul className="category-list">
              {items.map(cat => (
                <li key={cat.id}>
                  <span className="emoji-tile" style={{ '--tile': cat.color }} aria-hidden="true">{cat.icon || '📦'}</span>
                  <span className="category-label">{cat.label}</span>
                  <button type="button" className="icon-btn" onClick={() => handleEdit(cat)} aria-label={`Sửa danh mục ${cat.label}`} title="Sửa"><Pencil size={18} /></button>
                  <button type="button" className="icon-btn danger" onClick={() => handleDelete(cat.id)} aria-label={`Xóa danh mục ${cat.label}`} title="Xóa"><Trash2 size={18} /></button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {showAddModal && (
        <Modal title={editingId ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => setShowAddModal(false)}>
          <form onSubmit={handleSubmit}>
            <div className="segmented field" role="group" aria-label="Loại danh mục">
              <button type="button" aria-pressed={formData.type === 'expense'} onClick={() => setFormData({ ...formData, type: 'expense' })}>Chi</button>
              <button type="button" aria-pressed={formData.type === 'income'} onClick={() => setFormData({ ...formData, type: 'income' })}>Thu</button>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="category-label">Tên danh mục</label>
              <input id="category-label" type="text" className="input" value={formData.label} onChange={e => setFormData({ ...formData, label: e.target.value })} placeholder="Ví dụ: Nuôi mèo" required autoFocus />
            </div>
            <IconPicker icons={iconPresets} value={formData.icon} onChange={icon => setFormData({ ...formData, icon })} />
            <ColorPicker value={formData.color} onChange={color => setFormData({ ...formData, color })} />
            <button type="submit" className="btn btn-primary btn-lg btn-block">{editingId ? 'Lưu thay đổi' : 'Thêm danh mục'}</button>
          </form>
        </Modal>
      )}

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        title="Xóa danh mục?"
        message="Chỉ xóa được danh mục chưa có giao dịch nào."
        confirmText="Xóa danh mục"
        onConfirm={confirmDeleteAction}
        onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
      />
    </div>
  );
};

export default CategoryManagement;
