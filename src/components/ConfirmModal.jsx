import { useState } from 'react';
import Modal from './Modal';

const ConfirmDialog = ({ title, message, onConfirm, onCancel, confirmText = 'Xóa', cancelText = 'Hủy', requireText }) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const blocked = Boolean(requireText) && typed.trim().toUpperCase() !== requireText;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onCancel} role="alertdialog" closeOnOverlay>
      <p>{message}</p>
      {requireText && (
        <div className="field" style={{ margin: '20px 0 0' }}>
          <label className="field-label" htmlFor="confirm-text">Gõ {requireText} để xác nhận</label>
          <input id="confirm-text" className="input" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{cancelText}</button>
        <button type="button" className="btn btn-danger" onClick={handleConfirm} disabled={blocked || busy}>{confirmText}</button>
      </div>
    </Modal>
  );
};

const ConfirmModal = ({ isOpen, ...props }) => (isOpen ? <ConfirmDialog {...props} /> : null);

export default ConfirmModal;
