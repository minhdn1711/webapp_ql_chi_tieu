import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, List, PiggyBank, Plus, Tags, Wallet } from 'lucide-react';
import Dashboard from './screens/Dashboard';
import AddTransaction from './screens/AddTransaction';
import Transactions from './screens/Transactions';
import SavingGoals from './screens/SavingGoals';
import Debts from './screens/Debts';
import CategoryManagement from './screens/CategoryManagement';
import LockScreen from './screens/LockScreen';
import SettingsModal from './components/SettingsModal';
import { ToastProvider } from './context/ToastContext';
import { CategoryProvider } from './context/CategoryContext';
import './App.css';

const DEFAULT_AVATAR = 'https://api.dicebear.com/7.x/adventurer/svg?seed=Felix';

const Avatar = ({ src }) => (
  <img
    src={src || DEFAULT_AVATAR}
    alt=""
    onError={(e) => {
      if (e.target.src !== DEFAULT_AVATAR) e.target.src = DEFAULT_AVATAR;
    }}
  />
);

const navClass = ({ isActive }) => `nav-item ${isActive ? 'active' : ''}`;
const wideNavClass = (state) => `${navClass(state)} nav-wide`;

// Thanh dưới ở điện thoại, menu bên trái ở máy tính (xem App.css)
const AppNav = ({ profile, onOpenSettings }) => {
  const { pathname } = useLocation();
  const isForm = pathname === '/add' || pathname.startsWith('/edit/');

  return (
    <nav className={`app-nav ${isForm ? 'is-hidden' : ''}`} aria-label="Điều hướng chính">
      <span className="nav-brand">Chi tiêu gia đình</span>
      <NavLink to="/" className={navClass} end><Home size={22} /><span>Tổng quan</span></NavLink>
      <NavLink to="/transactions" className={navClass}><List size={22} /><span>Giao dịch</span></NavLink>
      <Link to="/add" className="nav-add" aria-label="Thêm giao dịch">
        <Plus size={26} /><span className="nav-add-label">Thêm giao dịch</span>
      </Link>
      <NavLink to="/goals" className={navClass}><PiggyBank size={22} /><span>Tiết kiệm</span></NavLink>
      <NavLink to="/debts" className={navClass}><Wallet size={22} /><span>Nợ cần thu</span></NavLink>
      <NavLink to="/categories" className={wideNavClass}><Tags size={22} /><span>Danh mục</span></NavLink>
      <button type="button" className="sidebar-profile" onClick={onOpenSettings}>
        <Avatar src={profile.avatar} />
        <span><strong>{profile.username}</strong><small>Cài đặt</small></span>
      </button>
    </nav>
  );
};

const TITLES = {
  '/': 'Tổng quan',
  '/add': 'Thêm giao dịch',
  '/transactions': 'Giao dịch',
  '/goals': 'Tiết kiệm',
  '/debts': 'Nợ cần thu',
  '/categories': 'Danh mục'
};

const Header = ({ profile, onOpenSettings }) => {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const isEdit = pathname.startsWith('/edit/');
  const canGoBack = isEdit || pathname === '/add' || pathname === '/categories';

  const goBack = () => {
    // key 'default' nghĩa là trang được mở trực tiếp, chưa có trang trước đó
    if (key !== 'default') navigate(-1);
    else navigate(isEdit ? '/transactions' : '/');
  };

  return (
    <header className="app-header">
      {canGoBack && (
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Quay lại"><ArrowLeft size={22} /></button>
      )}
      <h1>{isEdit ? 'Sửa giao dịch' : TITLES[pathname] || 'Chi tiêu gia đình'}</h1>
      <button type="button" className="avatar-btn" onClick={onOpenSettings} aria-label="Cài đặt và hồ sơ">
        <Avatar src={profile.avatar} />
      </button>
    </header>
  );
};

function App() {
  const [isUnlocked, setIsUnlocked] = useState(() => sessionStorage.getItem('isUnlocked') === 'true');
  const [profile, setProfile] = useState({ username: 'Gia Đình Nhỏ', avatar: DEFAULT_AVATAR });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  // Tăng lên khi lưu tài sản để Tổng quan tải lại số dư
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    if (isUnlocked) {
      fetch('/api/settings/profile')
        .then(res => res.json())
        .then(data => {
          if (data && data.username) {
            setProfile(data);
          }
        })
        .catch(err => console.error('Lỗi tải profile trong App:', err));
    }
  }, [isUnlocked]);

  const handleLockApp = () => {
    sessionStorage.removeItem('isUnlocked');
    setIsSettingsOpen(false);
    setIsUnlocked(false);
  };

  if (!isUnlocked) {
    return <LockScreen onUnlock={() => setIsUnlocked(true)} />;
  }

  const openSettings = () => setIsSettingsOpen(true);

  return (
    <CategoryProvider>
      <ToastProvider>
        <Router>
          <AppNav profile={profile} onOpenSettings={openSettings} />
          <main className="app-main">
            <Header profile={profile} onOpenSettings={openSettings} />
            <Routes>
              <Route path="/" element={<Dashboard key={settingsVersion} />} />
              <Route path="/add" element={<AddTransaction key="add" />} />
              <Route path="/edit/:id" element={<AddTransaction key="edit" isEdit={true} />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/goals" element={<SavingGoals />} />
              <Route path="/debts" element={<Debts />} />
              <Route path="/categories" element={<CategoryManagement />} />
            </Routes>
          </main>

          {isSettingsOpen && (
            <SettingsModal
              onClose={() => setIsSettingsOpen(false)}
              currentProfile={profile}
              onProfileUpdate={setProfile}
              onAssetsUpdate={() => setSettingsVersion(v => v + 1)}
              onLockApp={handleLockApp}
            />
          )}
        </Router>
      </ToastProvider>
    </CategoryProvider>
  );
}

export default App;
