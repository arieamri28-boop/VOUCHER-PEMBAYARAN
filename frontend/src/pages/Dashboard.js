import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import axios from 'axios';
import { FileText, Clock, CheckCircle, XCircle, TrendingUp, Package, Building2, Users } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const roleMessages = {
  purchasing: 'Kelola Purchase Orders Anda',
  gudang: 'Kelola Penerimaan Barang dan Invoice',
  account_payable: 'Kelola Pengajuan Pembayaran dari Invoice',
  internal: 'Ajukan Pembayaran Internal',
  approval: 'Setujui Pembayaran yang Diajukan',
  admin: 'Kelola Sistem dan Pengguna'
};

const roleColors = {
  purchasing: 'from-blue-500 to-blue-600',
  gudang: 'from-orange-500 to-orange-600',
  account_payable: 'from-emerald-500 to-emerald-600',
  internal: 'from-purple-500 to-purple-600',
  approval: 'from-indigo-500 to-indigo-600',
  admin: 'from-slate-500 to-slate-600'
};

// Simple bar component for chart
const Bar = ({ label, value, maxValue, color }) => {
  const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium text-slate-700 truncate max-w-[150px]" title={label}>{label}</span>
        <span className="font-mono text-slate-600">{value}</span>
      </div>
      <div className="h-6 bg-slate-100 rounded-full overflow-hidden">
        <div 
          className={`h-full ${color} rounded-full transition-all duration-500`}
          style={{ width: `${Math.max(percentage, 2)}%` }}
        />
      </div>
    </div>
  );
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [poBySupplier, setPoBySupplier] = useState([]);
  const [poByCompany, setPoByCompany] = useState([]);
  const [recentPOs, setRecentPOs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
    fetchPOAnalytics();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await axios.get(`${API_URL}/dashboard`);
      setStats(response.data);
    } catch (error) {
      toast.error('Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  };

  const fetchPOAnalytics = async () => {
    try {
      // Fetch all POs for analytics
      const response = await axios.get(`${API_URL}/purchase-orders`);
      const pos = response.data;
      
      // Group by supplier
      const supplierMap = {};
      const companyMap = {};
      
      pos.forEach(po => {
        // By supplier
        const supplierName = po.supplier_name || 'Unknown';
        if (!supplierMap[supplierName]) {
          supplierMap[supplierName] = { count: 0, amount: 0 };
        }
        supplierMap[supplierName].count++;
        supplierMap[supplierName].amount += po.total_amount || 0;
        
        // By company
        const companyName = po.company_name || 'Unknown';
        if (!companyMap[companyName]) {
          companyMap[companyName] = { count: 0, amount: 0 };
        }
        companyMap[companyName].count++;
        companyMap[companyName].amount += po.total_amount || 0;
      });
      
      // Convert to arrays and sort
      const supplierData = Object.entries(supplierMap)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      
      const companyData = Object.entries(companyMap)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);
      
      setPoBySupplier(supplierData);
      setPoByCompany(companyData);
      setRecentPOs(pos.slice(0, 5));
    } catch (error) {
      console.error('Failed to fetch PO analytics:', error);
    }
  };

  const handlePOClick = (poId) => {
    navigate(`/purchase-orders?highlight=${poId}`);
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </Layout>
    );
  }

  const maxSupplierCount = Math.max(...poBySupplier.map(s => s.count), 1);
  const maxCompanyAmount = Math.max(...poByCompany.map(c => c.amount), 1);

  return (
    <Layout>
      <div data-testid="dashboard" className="space-y-6">
        {/* Welcome Banner */}
        <div className={`bg-gradient-to-r ${roleColors[user?.role]} text-white rounded-lg p-6 shadow-lg`}>
          <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Selamat Datang, {user?.name}!
          </h2>
          <p className="text-blue-50" style={{ fontFamily: 'DM Sans, sans-serif' }}>
            {roleMessages[user?.role]}
          </p>
        </div>

        {/* Stats Cards - Clickable */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card 
            className="border-l-4 border-l-blue-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total PO</CardTitle>
              <FileText className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.total_documents || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Klik untuk lihat semua</p>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-amber-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=draft')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Draft</CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.pending_count || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Belum disubmit</p>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-emerald-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=submitted')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Submitted</CardTitle>
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.approved_count || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Sudah disubmit</p>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-purple-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/suppliers')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Supplier</CardTitle>
              <Users className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {poBySupplier.length || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Supplier aktif</p>
            </CardContent>
          </Card>
        </div>

        {/* Total Amount Card */}
        <Card className="bg-gradient-to-br from-slate-50 to-blue-50 border-0 shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Total Nilai PO
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              Rp {stats?.total_amount?.toLocaleString('id-ID') || 0}
            </div>
          </CardContent>
        </Card>

        {/* Charts Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* PO by Supplier Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Package className="h-5 w-5 text-blue-600" />
                PO per Supplier (Top 5)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {poBySupplier.length > 0 ? (
                <div className="space-y-4">
                  {poBySupplier.map((supplier, index) => (
                    <Bar 
                      key={supplier.name}
                      label={supplier.name}
                      value={supplier.count}
                      maxValue={maxSupplierCount}
                      color={['bg-blue-500', 'bg-blue-400', 'bg-blue-300', 'bg-blue-200', 'bg-blue-100'][index]}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">Belum ada data</p>
              )}
            </CardContent>
          </Card>

          {/* PO by Company Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="h-5 w-5 text-emerald-600" />
                Nilai PO per Perusahaan (Top 5)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {poByCompany.length > 0 ? (
                <div className="space-y-4">
                  {poByCompany.map((company, index) => (
                    <div key={company.name} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-700 truncate max-w-[120px]" title={company.name}>{company.name}</span>
                        <span className="font-mono text-slate-600 text-xs">Rp {(company.amount / 1000000).toFixed(1)}M</span>
                      </div>
                      <div className="h-6 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${['bg-emerald-500', 'bg-emerald-400', 'bg-emerald-300', 'bg-emerald-200', 'bg-emerald-100'][index]} rounded-full transition-all duration-500`}
                          style={{ width: `${Math.max((company.amount / maxCompanyAmount) * 100, 2)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">Belum ada data</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent POs - Clickable */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Purchase Orders Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {recentPOs.length > 0 ? (
              <div className="space-y-2">
                {recentPOs.map((po) => (
                  <div
                    key={po.id}
                    onClick={() => handlePOClick(po.id)}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-blue-50 hover:border-blue-200 border border-transparent cursor-pointer transition-all"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-semibold text-slate-900">{po.po_number}</p>
                        <span className={`px-2 py-0.5 text-xs rounded-full ${
                          po.status === 'draft' ? 'bg-amber-100 text-amber-700' :
                          po.status === 'submitted' ? 'bg-emerald-100 text-emerald-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {po.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{po.supplier_name} → {po.company_name || '-'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-slate-900">
                        Rp {po.total_amount?.toLocaleString('id-ID')}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(po.po_date).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada purchase order</p>
            )}
            {recentPOs.length > 0 && (
              <div className="mt-4 text-center">
                <button 
                  onClick={() => navigate('/purchase-orders')}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  Lihat Semua Purchase Orders →
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
