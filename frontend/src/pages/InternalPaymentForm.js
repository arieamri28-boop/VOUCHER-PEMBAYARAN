import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import axios from 'axios';
import { Send, LogOut, CheckCircle, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function InternalPaymentForm() {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestTypes, setRequestTypes] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [lastRequestNumber, setLastRequestNumber] = useState('');

  const [formData, setFormData] = useState({
    tipe_request: '',
    company_id: '',
    amount: '',
    penerima_user_id: ''
  });

  const [tipeSearch, setTipeSearch] = useState('');
  const [showTipeDropdown, setShowTipeDropdown] = useState(false);
  const [selectedPenerima, setSelectedPenerima] = useState(null);

  const isInternalOnly = user?.role === 'internal';

  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    // Fetch each independently - if one fails, others still load
    try { const r = await axios.get(`${API_URL}/internal/request-types`); setRequestTypes(r.data); } catch (e) { console.error('Failed to fetch request types:', e); }
    try { const r = await axios.get(`${API_URL}/companies`); setCompanies(r.data); } catch (e) { console.error('Failed to fetch companies:', e); }
    try { const r = await axios.get(`${API_URL}/internal/approval-users`); setRecipients(r.data); } catch (e) { console.error('Failed to fetch recipients:', e); }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const filteredTypes = useMemo(() => {
    if (!tipeSearch) return requestTypes;
    return requestTypes.filter(t => t.toLowerCase().includes(tipeSearch.toLowerCase()));
  }, [tipeSearch, requestTypes]);

  const handleTipeSelect = (type) => {
    setFormData(prev => ({ ...prev, tipe_request: type }));
    setTipeSearch(type);
    setShowTipeDropdown(false);
  };

  const handlePenerimaSelect = (e) => {
    const id = e.target.value;
    const penerima = recipients.find(u => u.id === id);
    setFormData(prev => ({ ...prev, penerima_user_id: id }));
    setSelectedPenerima(penerima || null);
  };

  const formatCurrency = (value) => {
    const numericValue = value.replace(/\D/g, '');
    return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const handleAmountChange = (e) => {
    setFormData(prev => ({ ...prev, amount: formatCurrency(e.target.value) }));
  };

  const parseAmount = (formatted) => parseFloat(formatted.replace(/\./g, '')) || 0;

  const resetForm = () => {
    setFormData({ tipe_request: '', company_id: '', amount: '', penerima_user_id: '' });
    setTipeSearch('');
    setSelectedPenerima(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.tipe_request) return toast.error('Tipe Request wajib dipilih');
    if (!formData.company_id) return toast.error('Perusahaan wajib dipilih');
    if (!formData.amount || parseAmount(formData.amount) <= 0) return toast.error('Amount wajib diisi');
    if (!formData.penerima_user_id) return toast.error('Nama Penerima wajib dipilih');

    setSubmitting(true);
    try {
      const res = await axios.post(`${API_URL}/internal/payment-requests`, {
        tipe_request: formData.tipe_request,
        company_id: formData.company_id,
        amount: parseAmount(formData.amount),
        penerima_user_id: formData.penerima_user_id
      });
      setLastRequestNumber(res.data.request_number);
      setShowSuccessDialog(true);
      toast.success('Payment request berhasil diajukan!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal mengajukan payment request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  if (loading) {
    return isInternalOnly ? (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    ) : (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
        </div>
      </Layout>
    );
  }

  const formContent = (
    <>
      <Card className="max-w-2xl mx-auto shadow-xl border-red-200" data-testid="internal-payment-form">
        <CardHeader className="bg-gradient-to-r from-red-600 to-red-700 text-white rounded-t-lg">
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Form Pengajuan Payment Request
          </CardTitle>
          <p className="text-red-100 text-sm">Isi form di bawah untuk mengajukan pembayaran</p>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Tipe Request */}
            <div className="space-y-2">
              <Label className="font-semibold">Tipe Request <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  data-testid="tipe-request-input"
                  placeholder="Cari atau pilih tipe request..."
                  value={tipeSearch}
                  onChange={(e) => { setTipeSearch(e.target.value); setFormData(prev => ({ ...prev, tipe_request: '' })); setShowTipeDropdown(true); }}
                  onFocus={() => setShowTipeDropdown(true)}
                  className="pl-10"
                />
                {showTipeDropdown && (
                  <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto" data-testid="tipe-request-dropdown">
                    {filteredTypes.length > 0 ? filteredTypes.map((type, i) => (
                      <button key={type} type="button" className="w-full text-left px-4 py-2.5 hover:bg-red-50 text-sm border-b border-slate-100 last:border-0" onClick={() => handleTipeSelect(type)} data-testid={`tipe-option-${i}`}>
                        {type}
                      </button>
                    )) : <p className="px-4 py-3 text-sm text-slate-500">Tidak ada hasil</p>}
                  </div>
                )}
              </div>
              {formData.tipe_request && <p className="text-xs text-emerald-600 flex items-center gap-1"><CheckCircle className="h-3 w-3" /> {formData.tipe_request}</p>}
            </div>

            {/* Company */}
            <div className="space-y-2">
              <Label className="font-semibold">Perusahaan <span className="text-red-500">*</span></Label>
              <select data-testid="company-select" className="flex h-10 w-full rounded-md border px-3 py-2 text-sm focus:ring-2 focus:ring-red-500" value={formData.company_id} onChange={(e) => setFormData(prev => ({ ...prev, company_id: e.target.value }))}>
                <option value="">-- Pilih Perusahaan --</option>
                {companies.map(c => <option key={c.id} value={c.id}>{c.nama_perusahaan}</option>)}
              </select>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label className="font-semibold">Amount (Rp) <span className="text-red-500">*</span></Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-semibold">Rp</span>
                <Input data-testid="amount-input" placeholder="0" value={formData.amount} onChange={handleAmountChange} className="pl-10 font-mono text-right" />
              </div>
            </div>

            {/* Penerima */}
            <div className="space-y-4 p-4 bg-slate-50 rounded-lg border">
              <h3 className="font-semibold text-slate-800 border-b pb-2">Data Penerima</h3>
              <div className="space-y-2">
                <Label className="font-semibold">Nama Penerima <span className="text-red-500">*</span></Label>
                <select data-testid="penerima-select" className="flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-red-500" value={formData.penerima_user_id} onChange={handlePenerimaSelect}>
                  <option value="">-- Pilih Penerima --</option>
                  {recipients.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.name}{r.nomor_rekening ? ` (${r.nama_bank || ''} - ${r.nomor_rekening})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {selectedPenerima && (
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">No. Rekening</Label>
                    <Input data-testid="penerima-rekening" value={selectedPenerima.nomor_rekening || '-'} disabled className="bg-white font-mono" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Nama Bank</Label>
                    <Input data-testid="penerima-bank" value={selectedPenerima.nama_bank || '-'} disabled className="bg-white" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">No. WA</Label>
                    <Input data-testid="penerima-wa" value={selectedPenerima.nomor_wa || '-'} disabled className="bg-white" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Email</Label>
                    <Input data-testid="penerima-email" value={selectedPenerima.email || '-'} disabled className="bg-white" />
                  </div>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <Button type="submit" disabled={submitting} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-6 text-lg font-semibold" data-testid="submit-payment-button">
                {submitting ? 'Mengajukan...' : <><Send className="mr-2 h-5 w-5" /> Ajukan Payment</>}
              </Button>
              {isInternalOnly && (
                <Button type="button" variant="outline" onClick={handleLogout} className="border-slate-300 py-6" data-testid="form-logout-button">
                  <LogOut className="h-5 w-5" />
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="max-w-md" data-testid="success-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <CheckCircle className="h-6 w-6" /> Payment Request Berhasil!
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-200 text-center">
              <p className="text-sm text-emerald-600 mb-1">Nomor Request</p>
              <p className="font-mono font-bold text-xl text-emerald-700">{lastRequestNumber}</p>
            </div>
            <p className="text-center text-slate-600">Data dikirim ke Approval dengan status <strong>"Proses Bayar"</strong>.</p>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => { setShowSuccessDialog(false); resetForm(); }} className="bg-red-600 hover:bg-red-700" data-testid="add-another-button">
                <Plus className="mr-2 h-4 w-4" /> Tambah Lagi
              </Button>
              {isInternalOnly ? (
                <Button onClick={handleLogout} variant="outline" data-testid="logout-button">
                  <LogOut className="mr-2 h-4 w-4" /> Logout
                </Button>
              ) : (
                <Button onClick={() => setShowSuccessDialog(false)} variant="outline" data-testid="close-dialog-button">
                  Tutup
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {showTipeDropdown && <div className="fixed inset-0 z-0" onClick={() => setShowTipeDropdown(false)} />}
    </>
  );

  // Internal users get standalone layout, Approval/Admin get sidebar layout
  if (isInternalOnly) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 p-4 md:p-8">
        <div className="max-w-2xl mx-auto mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-red-700" style={{ fontFamily: 'Manrope, sans-serif' }}>HISA</h1>
              <p className="text-red-500 text-sm">Internal Payment Request</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold">{user?.name}</p>
                <p className="text-xs text-red-600">Internal User</p>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout} className="border-red-300 text-red-600 hover:bg-red-50" data-testid="header-logout-button">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        {formContent}
      </div>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Buat Internal Payment Request</h1>
        {formContent}
      </div>
    </Layout>
  );
}
