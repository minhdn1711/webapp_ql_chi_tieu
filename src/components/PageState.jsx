import { AlertCircle } from 'lucide-react';

export const LoadingState = ({ blocks = [160, 96, 96] }) => (
  <div role="status">
    <span className="sr-only">Đang tải dữ liệu</span>
    {blocks.map((height, i) => <div key={i} className="skeleton" style={{ height }} />)}
  </div>
);

export const ErrorState = ({ onRetry }) => (
  <div className="state" role="alert">
    <AlertCircle size={32} />
    <h2>Không tải được dữ liệu</h2>
    <p>Kiểm tra kết nối tới máy chủ rồi thử lại.</p>
    <button type="button" className="btn btn-secondary" onClick={onRetry}>Thử lại</button>
  </div>
);

export const EmptyState = ({ icon: Icon, title, children, action }) => (
  <div className="state">
    {Icon && <Icon size={32} />}
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action}
  </div>
);
