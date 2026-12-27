import { Check } from 'lucide-react';

const COLORS = [
  ['#10B981', 'Xanh lá'], ['#EF4444', 'Đỏ'], ['#3B82F6', 'Xanh dương'], ['#F59E0B', 'Cam'],
  ['#8B5CF6', 'Tím'], ['#EC4899', 'Hồng'], ['#6B7280', 'Xám'], ['#06B6D4', 'Xanh ngọc']
];

export const IconPicker = ({ icons, value, onChange }) => (
  <fieldset className="field">
    <legend className="field-label">Biểu tượng</legend>
    <div className="icon-picker">
      {icons.map(icon => (
        <button key={icon} type="button" aria-pressed={value === icon} onClick={() => onChange(icon)}>{icon}</button>
      ))}
    </div>
  </fieldset>
);

export const ColorPicker = ({ value, onChange }) => (
  <fieldset className="field">
    <legend className="field-label">Màu sắc</legend>
    <div className="color-picker">
      {COLORS.map(([color, name]) => (
        <button
          key={color} type="button" aria-label={name} title={name}
          aria-pressed={value === color} style={{ backgroundColor: color }} onClick={() => onChange(color)}
        >
          {value === color && <Check size={16} />}
        </button>
      ))}
      <input
        type="color" aria-label="Chọn màu khác" title="Chọn màu khác"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#306b58'} onChange={e => onChange(e.target.value)}
      />
    </div>
  </fieldset>
);
