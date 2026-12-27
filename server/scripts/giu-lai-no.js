// Bỏ mọi giao dịch thu chi, chỉ giữ các khoản nợ chưa thu. Chạy trên VPS:
//   docker exec -i couple-expense-backend node - < giu-lai-no.js            (chỉ xem, không sửa)
//   docker exec -i couple-expense-backend node - --apply < giu-lai-no.js    (sao lưu rồi sửa)
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

const apply = process.argv.includes('--apply');
const dbPath = process.env.DB_FILE
  || (process.env.NODE_ENV === 'production' ? '/app/data/database.sqlite' : path.resolve('database.sqlite'));

const UNPAID = 'COALESCE(is_paid, 0) = 0';
const vnd = (n) => `${Number(n).toLocaleString('vi-VN')} đ`;

const db = new sqlite3.Database(dbPath, apply ? sqlite3.OPEN_READWRITE : sqlite3.OPEN_READONLY);
const call = (method, sql, params = []) => new Promise((resolve, reject) => {
  db[method](sql, params, (err, result) => (err ? reject(err) : resolve(result)));
});

const summary = async () => {
  const one = async (sql) => (await call('get', sql)).v;
  const setting = await call('get', "SELECT value AS v FROM settings WHERE key = 'initial_balance'");
  const s = {
    initial: Number(String(setting?.v ?? '0').replace(/\D/g, '')) || 0, // giống getRawAmount ở giao diện
    income: await one("SELECT COALESCE(SUM(amount), 0) AS v FROM transactions WHERE type = 'income'"),
    expense: await one("SELECT COALESCE(SUM(amount), 0) AS v FROM transactions WHERE type <> 'income'"),
    saved: await one('SELECT COALESCE(SUM(current), 0) AS v FROM goals'),
    count: await one('SELECT COUNT(*) AS v FROM transactions'),
    debt: await one(`SELECT COALESCE(SUM(s.amount - COALESCE(s.paid_amount, 0)), 0) AS v
      FROM splits s JOIN transactions t ON t.id = s.transaction_id WHERE ${UNPAID}`),
  };
  s.balance = s.initial + s.income - s.expense - s.saved;
  return s;
};

const print = (label, s) => console.log(`
${label}
  Tiền ban đầu       ${vnd(s.initial)}
  + Tổng thu         ${vnd(s.income)}
  - Tổng chi         ${vnd(s.expense)}
  - Quỹ tiết kiệm cũ ${vnd(s.saved)}
  = Số dư            ${vnd(s.balance)}
  Nợ còn phải thu    ${vnd(s.debt)}
  Số giao dịch       ${s.count}`);

const main = async () => {
  console.log(`Database: ${dbPath}`);
  const before = await summary();
  print('HIỆN TẠI', before);

  const debts = await call('all', `SELECT s.person_name, s.amount - COALESCE(s.paid_amount, 0) AS remaining, t.title, t.date
    FROM splits s JOIN transactions t ON t.id = s.transaction_id WHERE ${UNPAID} ORDER BY t.date`);
  console.log('\nCác khoản nợ sẽ giữ:');
  debts.forEach(d => console.log(`  ${d.date}  ${d.person_name}: ${vnd(d.remaining)} (${d.title})`));

  if (!apply) {
    console.log(`\nChưa sửa gì. Nếu chạy với --apply, số dư sẽ là ${vnd(before.initial)}.`);
    return;
  }

  const backup = path.join(path.dirname(dbPath), `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
  await call('run', 'VACUUM INTO ?', [backup]);
  if (!fs.existsSync(backup)) throw new Error('Không tạo được bản sao lưu');
  console.log(`\nĐã sao lưu: ${backup}`);

  await call('run', 'BEGIN IMMEDIATE');
  try {
    // Khoản nợ cần giao dịch gốc để hiện trong app, nên giữ giao dịch đó với số tiền 0
    await call('run', `DELETE FROM splits WHERE NOT (${UNPAID})`);
    await call('run', 'DELETE FROM transactions WHERE id NOT IN (SELECT transaction_id FROM splits WHERE transaction_id IS NOT NULL)');
    await call('run', 'UPDATE transactions SET amount = 0');
    // Quỹ tiết kiệm đã bỏ khỏi giao diện nhưng vẫn bị trừ vào số dư
    await call('run', 'UPDATE goals SET current = 0');

    const after = await summary();
    if (after.balance !== before.initial || after.debt !== before.debt) {
      throw new Error('Số dư hoặc tổng nợ không khớp sau khi sửa');
    }
    await call('run', 'COMMIT');
    print('SAU KHI SỬA', after);
  } catch (err) {
    await call('run', 'ROLLBACK').catch(() => {});
    throw err;
  }
};

main().catch(err => {
  console.error('LỖI, dữ liệu không bị sửa:', err.message);
  process.exitCode = 1;
}).finally(() => db.close());
