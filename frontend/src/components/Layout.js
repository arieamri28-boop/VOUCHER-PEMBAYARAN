import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { Menu, X, LogOut, Home, FileText, Receipt, DollarSign, Users, UserCircle, Building2, Upload, Send } from 'lucide-react';

const roleColors = {
  purchasing: 'text-blue-600',
  gudang: 'text-orange-600',
  account_payable: 'text-emerald-600',
  internal: 'text-purple-600',
  approval: 'text-indigo-600',
  admin: 'text-slate-600'
};

const roleNames = {
  purchasing: 'Purchasing',
  gudang: 'Gudang',
  account_payable: 'Account Payable',
  internal: 'Internal',
  approval: 'Approval',
  admin: 'Admin'
};

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: Home, roles: ['purchasing', 'gudang', 'account_payable', 'approval', 'admin'] },
    { name: 'Suppliers', path: '/suppliers', icon: Users, roles: ['purchasing', 'gudang', 'admin'] },
    { name: 'Companies', path: '/companies', icon: Users, roles: ['purchasing', 'gudang', 'admin'] },
    { name: 'Purchase Orders', path: '/purchase-orders', icon: FileText, roles: ['purchasing', 'gudang', 'account_payable', 'admin'] },
    { name: 'Kode Bank', path: '/bank-codes', icon: Building2, roles: ['purchasing', 'admin'] },
    { name: 'Invoices', path: '/invoices', icon: Receipt, roles: ['gudang', 'account_payable', 'admin'] },
    { name: 'Payment Requests', path: '/payment-requests', icon: DollarSign, roles: ['account_payable', 'approval', 'admin'] },
    { name: 'Internal Payment', path: '/internal-payment', icon: Send, roles: ['approval', 'admin'] },
    { name: 'Data Penerima', path: '/recipients', icon: UserCircle, roles: ['approval', 'admin'] },
    { name: 'Proses Bank', path: '/bank-process', icon: Building2, roles: ['approval', 'admin'] },
    { name: 'Upload Bukti', path: '/upload-bukti', icon: Upload, roles: ['approval', 'admin'] },
    { name: 'Users', path: '/users', icon: Users, roles: ['admin'] }
  ];

  const filteredMenuItems = menuItems.filter(item => item.roles.includes(user?.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-md hover:bg-slate-100"
            >
              {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <h1 className="text-2xl font-bold text-red-600" style={{ fontFamily: 'Manrope, sans-serif' }}>HISA</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
              <p className={`text-xs ${roleColors[user?.role]}`}>{roleNames[user?.role]}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              data-testid="logout-button"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`
          fixed lg:static inset-y-0 left-0 z-30
          w-64 bg-white border-r border-slate-200
          transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          mt-[57px] lg:mt-0
        `}>
          <nav className="p-4 space-y-2">
            {filteredMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  data-testid={`nav-${item.name.toLowerCase().replace(' ', '-')}`}
                  onClick={() => {
                    navigate(item.path);
                    setSidebarOpen(false);
                  }}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-md text-left
                    transition-colors duration-150
                    ${isActive 
                      ? 'bg-red-50 text-red-700 font-semibold' 
                      : 'text-slate-700 hover:bg-slate-100'
                    }
                  `}
                >
                  <Icon size={20} />
                  <span style={{ fontFamily: 'DM Sans, sans-serif' }}>{item.name}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-8">
          {children}
        </main>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}