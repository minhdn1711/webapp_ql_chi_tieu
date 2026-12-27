import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ChevronRight, Lock } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { formatInput, getRawAmount } from '../utils/format';
import Modal from './Modal';
import ConfirmModal from './ConfirmModal';
import './SettingsModal.css';

const PRESET_AVATARS = ['Felix', 'Aneka', 'Jude', 'Jack', 'Leah', 'Loki', 'Coco', 'Buster']
  .map(seed => `https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}`);

const sendJson = async (url, method, body) => {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || 'Lưu không thành công');
};

const SettingsModal = ({ onClose, currentProfile, onProfileUpdate, onAssetsUpdate, onLockApp }) => {
  const { addToast } = useToast();
  const [username, setUsername] = useState(currentProfile.username || 'Gia Đình Nhỏ');
  const [avatar, setAvatar] = useState(currentProfile.avatar || PRESET_AVATARS[0]);
  // null cho đến khi tải xong, để không ghi đè tài sản bằng giá trị trống
  const [assets, setAssets] = useState(null);
  const [assetsChanged, setAssetsChanged] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetch('/api/settings')
      .then(res => {
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .then(data => setAssets({
        initial_balance: formatInput(data.initial_balance),
        gold_amount: data.gold_amount || ''
      }))
      .catch(err => {
        console.error('Lỗi tải tài sản:', err);
        setError('Không tải được phần tài sản. Đóng rồi mở lại cài đặt để thử lại.');
      });
  }, []);

  const updateAssets = (changes) => {
    setAssets({ ...assets, ...changes });
    setAssetsChanged(true);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      addToast('Ảnh vượt quá dung lượng 8MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatar(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim()) {
      setError('Nhập tên hiển thị.');
      return;
    }
    // Bàn phím màn hình khóa chỉ nhập được số, tối đa 6 chữ số
    if (showPassword && !/^\d{4,6}$/.test(newPassword)) {
      setError('Mã mới phải gồm 4 đến 6 chữ số.');
      return;
    }
    if (showPassword && newPassword !== confirmPassword) {
      setError('Hai lần nhập mã mới không khớp.');
      return;
    }

    setSaving(true);
    try {
      if (showPassword) {
        await sendJson('/api/settings/password', 'PUT', { currentPassword, newPassword });
        setShowPassword(false);
      }
      await sendJson('/api/settings/profile', 'PUT', { username, avatar });
      onProfileUpdate({ username, avatar });
      if (assets && assetsChanged) {
        await sendJson('/api/settings', 'POST', {
          initial_balance: getRawAmount(assets.initial_balance).toString(),
          gold_amount: assets.gold_amount
        });
        onAssetsUpdate();
      }
      addToast('Đã lưu cài đặt', 'success');
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof TypeError ? 'Không kết nối được máy chủ.' : err.message);
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      const res = await fetch('/api/system/reset', { method: 'POST' });
      if (!res.ok) throw new Error(res.status);
      window.location.reload();
    } catch (err) {
      console.error('Lỗi xóa dữ liệu:', err);
      addToast('Chưa xóa được dữ liệu', 'error');
      setConfirmReset(false);
    }
  };

  if (confirmReset) {
    return (
      <ConfirmModal
        isOpen
        title="Xóa toàn bộ dữ liệu?"
        message="Mọi giao dịch, khoản nợ và quỹ tiết kiệm sẽ bị xóa vĩnh viễn. Danh mục và cài đặt được giữ lại."
        requireText="XOA"
        confirmText="Xóa dữ liệu"
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      />
    );
  }

  return (
    <Modal title="Cài đặt" onClose={onClose}>
      <form onSubmit={handleSave}>
        <section className="settings-section">
          <h3>Hồ sơ</h3>
          <div className="settings-profile">
            <button type="button" className="avatar-upload" onClick={() => fileInputRef.current.click()} aria-label="Tải ảnh đại diện lên">
              <img src={avatar} alt="" />
              <span><Camera size={14} /></span>
            </button>
            <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleFileUpload} />
            <div className="settings-name">
              <label className="field-label" htmlFor="username">Tên hiển thị</label>
              <input id="username" type="text" className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
          </div>
          <div className="avatar-presets" role="group" aria-label="Ảnh đại diện có sẵn">
            {PRESET_AVATARS.map((url, i) => (
              <button key={url} type="button" aria-pressed={avatar === url} aria-label={`Ảnh mẫu ${i + 1}`} onClick={() => setAvatar(url)}><img src={url} alt="" /></button>
            ))}
          </div>
          <Link to="/categories" className="settings-row" onClick={onClose}>Quản lý danh mục <ChevronRight size={18} /></Link>
        </section>

        <section className="settings-section">
          <h3>Tài sản</h3>
          <div className="field">
            <label className="field-label" htmlFor="initial-balance">Tiền ban đầu (đ)</label>
            <input id="initial-balance" type="text" inputMode="numeric" className="input" disabled={!assets} value={assets?.initial_balance ?? ''} onChange={e => updateAssets({ initial_balance: formatInput(e.target.value) })} />
            <p className="field-hint">Số tiền có sẵn trước khi bắt đầu ghi chép, dùng để tính số dư.</p>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="gold">Vàng đang có</label>
            <input id="gold" type="text" className="input" placeholder="Ví dụ: 5 chỉ" disabled={!assets} value={assets?.gold_amount ?? ''} onChange={e => updateAssets({ gold_amount: e.target.value })} />
          </div>
        </section>

        <section className="settings-section">
          <h3>Bảo mật</h3>
          <button type="button" className="settings-row" onClick={onLockApp}>Khóa ứng dụng ngay <Lock size={18} /></button>
          <button type="button" className="settings-row" aria-expanded={showPassword} onClick={() => setShowPassword(!showPassword)}>
            Đổi mã khóa <ChevronRight size={18} className={showPassword ? 'is-open' : ''} />
          </button>
          {showPassword && (
            <div className="password-fields">
              {[
                ['current-pin', 'Mã hiện tại', currentPassword, setCurrentPassword, 'current-password'],
                ['new-pin', 'Mã mới (4 đến 6 chữ số)', newPassword, setNewPassword, 'new-password'],
                ['confirm-pin', 'Nhập lại mã mới', confirmPassword, setConfirmPassword, 'new-password']
              ].map(([id, label, value, setValue, autoComplete]) => (
                <div className="field" key={id}>
                  <label className="field-label" htmlFor={id}>{label}</label>
                  <input id={id} type="password" inputMode="numeric" autoComplete={autoComplete} className="input" value={value} onChange={(e) => setValue(e.target.value)} required />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="settings-section">
          <h3>Dữ liệu</h3>
          <button type="button" className="btn btn-danger-outline btn-block" onClick={() => setConfirmReset(true)}>Xóa toàn bộ dữ liệu</button>
        </section>

        <div className="settings-footer">
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Hủy</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default SettingsModal;
