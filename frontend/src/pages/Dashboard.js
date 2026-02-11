import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import axios from 'axios';
import { 
  FileText, Clock, CheckCircle, XCircle, TrendingUp, Package, Building2, Users, 
  PackageCheck, PackageX, PackageMinus, Receipt, CreditCard, AlertTriangle,
  ArrowUpRight, ArrowDownRight
} from 'lucide-react';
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
const Bar = ({ label, value, maxValue, color, suffix = '' }) => {
  const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium text-slate-700 truncate max-w-[150px]" title={label}>{label}</span>
        <span className="font-mono text-slate-600">{value}{suffix}</span>
      </div>
      <div className="h-5 bg-slate-100 rounded-full overflow-hidden">
        <div 
          className={`h-full ${color} rounded-full transition-all duration-500`}
          style={{ width: `${Math.max(percentage, 2)}%` }}
        />
      </div>
    </div>
  );
};

// Line chart component
const LineChart = ({ data, height = 200 }) => {
  if (!data || data.length === 0) return <p className="text-slate-500 text-center py-8">Belum ada data</p>;
  
  const maxValue = Math.max(...data.map(d => d.count), 1);
  const minValue = 0;
  
  return (
    <div className="relative" style={{ height }}>
      {/* Grid lines */}
      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="border-b border-slate-100 w-full" />
        ))}
      </div>
      
      {/* Chart */}
      <svg className="w-full h-full" viewBox={`0 0 ${data.length * 60} ${height}`} preserveAspectRatio="none">
        {/* Line */}
        <polyline
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2"
          points={data.map((d, i) => {
            const x = i * 60 + 30;
            const y = height - 30 - ((d.count - minValue) / (maxValue - minValue || 1)) * (height - 60);
            return `${x},${y}`;
          }).join(' ')}
        />
        
        {/* Area fill */}
        <polygon
          fill="url(#gradient)"
          opacity="0.2"
          points={`30,${height - 30} ${data.map((d, i) => {
            const x = i * 60 + 30;
            const y = height - 30 - ((d.count - minValue) / (maxValue - minValue || 1)) * (height - 60);
            return `${x},${y}`;
          }).join(' ')} ${(data.length - 1) * 60 + 30},${height - 30}`}
        />
        
        {/* Gradient definition */}
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        
        {/* Data points */}
        {data.map((d, i) => {
          const x = i * 60 + 30;
          const y = height - 30 - ((d.count - minValue) / (maxValue - minValue || 1)) * (height - 60);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="4" fill="#3b82f6" />
              <text x={x} y={height - 10} textAnchor="middle" className="text-xs fill-slate-500">{d.month.slice(0, 3)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [enhancedStats, setEnhancedStats] = useState(null);
  const [showSelisihDetail, setShowSelisihDetail] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEnhancedDashboard();
  }, []);

  const fetchEnhancedDashboard = async () => {
    try {
      const response = await axios.get(`${API_URL}/dashboard/enhanced`);
      setEnhancedStats(response.data);
    } catch (error) {
      console.error('Failed to fetch enhanced dashboard:', error);
      toast.error('Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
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

  const stats = enhancedStats?.status_counts || {};
  const apStats = enhancedStats?.ap_stats || {};
  const selisih = enhancedStats?.selisih || { total: 0, details: [] };
  const monthlyData = enhancedStats?.monthly_data || [];
  const poBySupplier = enhancedStats?.po_by_supplier || [];
  const poByCompany = enhancedStats?.po_by_company || [];

  const maxSupplierCount = Math.max(...poBySupplier.map(s => s.count), 1);
  const maxCompanyAmount = Math.max(...poByCompany.map(c => c.amount), 1);

  const isPurchasing = user?.role === 'purchasing';
  const isGudang = user?.role === 'gudang';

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

        {/* PO Status Cards Row 1 */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card 
            className="border-l-4 border-l-blue-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Total PO</CardTitle>
              <FileText className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.total || 0}
              </div>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-slate-400 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=draft')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Draft</CardTitle>
              <Clock className="h-4 w-4 text-slate-500" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold text-slate-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.draft || 0}
              </div>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-green-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=diterima')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Diterima</CardTitle>
              <PackageCheck className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold text-green-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.diterima || 0}
              </div>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-yellow-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=diterima_adj')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Diterima Adj</CardTitle>
              <Package className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold text-yellow-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.diterima_adj || 0}
              </div>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-orange-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=diterima_partial')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Partial</CardTitle>
              <PackageMinus className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold text-orange-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.diterima_partial || 0}
              </div>
            </CardContent>
          </Card>

          <Card 
            className="border-l-4 border-l-red-500 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/purchase-orders?status=reject')}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-slate-600">Reject</CardTitle>
              <PackageX className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent className="pb-3 px-3">
              <div className="text-xl font-bold text-red-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats.reject || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* AP Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Submit ke AP</CardTitle>
              <Receipt className="h-5 w-5 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {apStats.submitted_to_ap || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Invoice menunggu diproses</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-indigo-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Diproses</CardTitle>
              <Clock className="h-5 w-5 text-indigo-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-indigo-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {apStats.processed || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Sedang diproses AP</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-emerald-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Dibayarkan</CardTitle>
              <CreditCard className="h-5 w-5 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {apStats.paid || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Pembayaran selesai</p>
            </CardContent>
          </Card>
        </div>

        {/* Total Amount & Selisih Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-gradient-to-br from-slate-50 to-blue-50 border-0 shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                Total Nilai PO
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                Rp {(enhancedStats?.total_amount || 0).toLocaleString('id-ID')}
              </div>
            </CardContent>
          </Card>

          {isPurchasing && (
            <Card 
              className={`border-0 shadow-md cursor-pointer transition-all ${selisih.total > 0 ? 'bg-gradient-to-br from-red-50 to-orange-50' : 'bg-gradient-to-br from-green-50 to-emerald-50'}`}
              onClick={() => setShowSelisihDetail(!showSelisihDetail)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertTriangle className={`h-5 w-5 ${selisih.total > 0 ? 'text-red-600' : 'text-green-600'}`} />
                  Selisih PO (Adj & Reject)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-bold ${selisih.total > 0 ? 'text-red-600' : 'text-green-600'}`} style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                  {selisih.total > 0 ? '-' : ''}Rp {Math.abs(selisih.total).toLocaleString('id-ID')}
                </div>
                <p className="text-xs text-slate-500 mt-1">Klik untuk lihat detail per PO</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Selisih Detail Modal/Dropdown */}
        {showSelisihDetail && selisih.details && selisih.details.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Detail Selisih PO</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="text-left p-2">No. PO</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-right p-2">Nilai Awal</th>
                      <th className="text-right p-2">Nilai Diterima</th>
                      <th className="text-right p-2">Selisih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selisih.details.map((item, idx) => (
                      <tr key={idx} className="border-b">
                        <td className="p-2 font-mono">{item.po_number}</td>
                        <td className="p-2">
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            item.status === 'reject' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {item.status === 'reject' ? 'Reject' : 'Adj'}
                          </span>
                        </td>
                        <td className="p-2 text-right font-mono">Rp {item.original_total.toLocaleString('id-ID')}</td>
                        <td className="p-2 text-right font-mono">Rp {item.received_total.toLocaleString('id-ID')}</td>
                        <td className="p-2 text-right font-mono text-red-600">
                          -Rp {item.selisih.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Line Chart - Only for Purchasing */}
        {isPurchasing && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                Trend PO per Bulan (12 Bulan Terakhir)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LineChart data={monthlyData} height={200} />
            </CardContent>
          </Card>
        )}

        {/* Charts Section - Top 10 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* PO by Supplier Chart (Top 10) */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Package className="h-5 w-5 text-blue-600" />
                PO per Supplier (Top 10)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {poBySupplier.length > 0 ? (
                <div className="space-y-3">
                  {poBySupplier.map((supplier, index) => (
                    <Bar 
                      key={supplier.name}
                      label={supplier.name}
                      value={supplier.count}
                      maxValue={maxSupplierCount}
                      color={`bg-blue-${Math.max(500 - index * 50, 100)}`}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">Belum ada data</p>
              )}
            </CardContent>
          </Card>

          {/* PO by Company Chart (Top 10) */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="h-5 w-5 text-emerald-600" />
                Nilai PO per Perusahaan (Top 10)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {poByCompany.length > 0 ? (
                <div className="space-y-3">
                  {poByCompany.map((company, index) => (
                    <div key={company.name} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-700 truncate max-w-[120px]" title={company.name}>{company.name}</span>
                        <span className="font-mono text-slate-600 text-xs">Rp {(company.amount / 1000000).toFixed(1)}M</span>
                      </div>
                      <div className="h-5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full bg-emerald-${Math.max(500 - index * 50, 100)} rounded-full transition-all duration-500`}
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

        {/* Quick Links */}
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={() => navigate('/purchase-orders')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <FileText className="h-4 w-4" />
            Lihat Semua PO
          </button>
          <button 
            onClick={() => navigate('/invoices')}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors flex items-center gap-2"
          >
            <Receipt className="h-4 w-4" />
            Lihat Invoice
          </button>
          <button 
            onClick={() => navigate('/suppliers')}
            className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors flex items-center gap-2"
          >
            <Users className="h-4 w-4" />
            Kelola Supplier
          </button>
        </div>
      </div>
    </Layout>
  );
}
