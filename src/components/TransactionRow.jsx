import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/format';
import './TransactionRow.css';

const TransactionRow = ({ transaction: t, category, meta, action }) => (
  <li className="tx-row">
    <Link to={`/edit/${t.id}`} className="tx-link" title="Sửa giao dịch">
      <span className="emoji-tile" style={{ '--tile': category.color }} aria-hidden="true">{category.icon || '📦'}</span>
      <span className="tx-text">
        <span className="tx-title">{t.title}</span>
        <span className="tx-meta">{[category.label, meta].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="tx-amount">
        <span className={`money ${t.type === 'income' ? 'text-income' : ''}`}>
          {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)} đ
        </span>
      </span>
    </Link>
    {action}
  </li>
);

export default TransactionRow;
