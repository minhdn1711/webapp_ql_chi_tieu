// Mã danh mục dạng chữ của dữ liệu cũ
const LEGACY = {
  food: { label: 'Ăn uống', color: 'var(--accent-pink)', icon: '🍔' },
  rent: { label: 'Tiền nhà', color: '#6d9177', icon: '🏠' },
  utilities: { label: 'Điện nước', color: '#E0A96D', icon: '⚡' },
  transport: { label: 'Di chuyển', color: '#9B9B9B', icon: '🚗' },
  shopping: { label: 'Mua sắm', color: 'var(--primary-green)', icon: '🛍️' },
  salary: { label: 'Lương', color: 'var(--primary-green)', icon: '💰' },
  bonus: { label: 'Thưởng', color: '#E0A96D', icon: '🎁' }
};

const FALLBACK = { label: 'Khác', color: 'var(--text-muted)', icon: '📦' };

export const buildCategoryMap = (categories) => {
  const map = { ...LEGACY };
  (categories || []).forEach(cat => {
    if (cat?.label) {
      map[cat.label.toLowerCase()] = cat;
      map[cat.label] = cat;
    }
  });
  (categories || []).forEach(cat => {
    if (cat?.id) map[cat.id.toString()] = cat;
  });
  return map;
};

export const findCategory = (map, id) => {
  const key = (id ?? 'other').toString();
  return map[key] || map[key.toLowerCase()] || FALLBACK;
};
