import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import axios from 'axios';
import { FileText, Clock, CheckCircle, XCircle, TrendingUp } from 'lucide-react';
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

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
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

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div data-testid="dashboard" className="space-y-8">
        {/* Welcome Banner */}
        <div className={`bg-gradient-to-r ${roleColors[user?.role]} text-white rounded-lg p-8 shadow-lg`}>
          <h2 className="text-3xl font-bold mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Selamat Datang, {user?.name}!
          </h2>
          <p className="text-blue-50 text-lg" style={{ fontFamily: 'DM Sans, sans-serif' }}>
            {roleMessages[user?.role]}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Dokumen</CardTitle>
              <FileText className="h-4 w-4 text-slate-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.total_documents || 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-amber-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.pending_count || 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-emerald-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.approved_count || 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-rose-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-rose-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-rose-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                {stats?.rejected_count || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Total Amount Card */}
        <Card className="bg-gradient-to-br from-slate-50 to-blue-50 border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Total Amount
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-blue-600" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
              Rp {stats?.total_amount?.toLocaleString('id-ID') || 0}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activities */}
        <Card>
          <CardHeader>
            <CardTitle>Aktivitas Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recent_activities && stats.recent_activities.length > 0 ? (
              <div className="space-y-3">
                {stats.recent_activities.map((activity, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{activity.type} - {activity.number}</p>
                      {activity.from && <p className="text-sm text-slate-600">From: {activity.from}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-slate-900">
                        Rp {activity.amount?.toLocaleString('id-ID')}
                      </p>
                      <p className="text-sm text-slate-600 capitalize">{activity.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada aktivitas</p>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}