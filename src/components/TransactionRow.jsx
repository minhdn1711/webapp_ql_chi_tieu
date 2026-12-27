import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../utils/format';
import './TransactionRow.css';

const TransactionRow = ({ transaction: t, meta, action }) => (
  <li className="tx-row">
    <Link to={`/edit/${t.id}`} className="tx-link" title="Sửa giao dịch">
      <span className={`tx-icon ${t.type === 'income' ? 'is-income' : ''}`} aria-hidden="true">
        {t.type === 'income' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
      </span>
      <span className="tx-text">
        <span className="tx-title">{t.title}</span>
        {meta && <span className="tx-meta">{meta}</span>}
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
