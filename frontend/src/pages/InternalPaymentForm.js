import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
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
  const [approvalUsers, setApprovalUsers] = useState([]);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [lastRequestNumber, setLastRequestNumber] = useState('');
  
  // Form state
  const [formData, setFormData] = useState({
    tipe_request: '',
    company_id: '',
    amount: '',
    penerima_user_id: ''
  });
  
  // Search states
  const [tipeSearch, setTipeSearch] = useState('');
  const [showTipeDropdown, setShowTipeDropdown] = useState(false);
  
  // Selected penerima data
  const [selectedPenerima, setSelectedPenerima] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [typesRes, companiesRes, usersRes] = await Promise.all([
        axios.get(`${API_URL}/internal/request-types`),
        axios.get(`${API_URL}/companies`),
        axios.get(`${API_URL}/internal/approval-users`)
      ]);
      setRequestTypes(typesRes.data);
      setCompanies(companiesRes.data);
      setApprovalUsers(usersRes.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Gagal memuat data. Silakan refresh halaman.');
    } finally {
      setLoading(false);
    }
  };

  // Filter tipe request based on search
  const filteredTypes = useMemo(() => {
    if (!tipeSearch) return requestTypes;
    const searchLower = tipeSearch.toLowerCase();
    return requestTypes.filter(type => 
      type.toLowerCase().includes(searchLower)
    );
  }, [tipeSearch, requestTypes]);

  const handleTipeSelect = (type) => {
    setFormData({ ...formData, tipe_request: type });
    setTipeSearch(type);
    setShowTipeDropdown(false);
  };

  const handlePenerimaSelect = (e) => {
    const userId = e.target.value;
    const penerima = approvalUsers.find(u => u.id === userId);
    setFormData({ ...formData, penerima_user_id: userId });
    setSelectedPenerima(penerima);
  };

  const formatCurrency = (value) => {
    // Remove non-digits
    const numericValue = value.replace(/\D/g, '');
    // Format with thousand separators
    return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const handleAmountChange = (e) => {
    const formatted = formatCurrency(e.target.value);
    setFormData({ ...formData, amount: formatted });
  };

  const parseAmount = (formatted) => {
    return parseFloat(formatted.replace(/\./g, '')) || 0;
  };

  const resetForm = () => {
    setFormData({
      tipe_request: '',
      company_id: '',
      amount: '',
      penerima_user_id: ''
    });
    setTipeSearch('');
    setSelectedPenerima(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.tipe_request) {
      toast.error('Tipe Request wajib dipilih');
      return;
    }
    if (!formData.company_id) {
      toast.error('Perusahaan wajib dipilih');
      return;
    }
    if (!formData.amount || parseAmount(formData.amount) <= 0) {
      toast.error('Amount wajib diisi');
      return;
    }
    if (!formData.penerima_user_id) {
      toast.error('Nama Penerima wajib dipilih');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API_URL}/internal/payment-requests`, {
        tipe_request: formData.tipe_request,
        company_id: formData.company_id,
        amount: parseAmount(formData.amount),
        penerima_user_id: formData.penerima_user_id
      });
      
      setLastRequestNumber(response.data.request_number);
      setShowSuccessDialog(true);
      toast.success('Payment request berhasil diajukan!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal mengajukan payment request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddAnother = () => {
    setShowSuccessDialog(false);
    resetForm();
  };

  const handleLogout = () => {
    setShowSuccessDialog(false);
    logout();
    window.location.href = '/login';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-4 md:p-8">
      {/* Header */}
      <div className="max-w-2xl mx-auto mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-purple-900" style={{ fontFamily: 'Manrope, sans-serif' }}>
              PayFlow
            </h1>
            <p className="text-purple-600 text-sm">Internal Payment Request</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
            <p className="text-xs text-purple-600">Internal User</p>
          </div>
        </div>
      </div>

      {/* Form Card */}
      <Card className="max-w-2xl mx-auto shadow-xl border-purple-200" data-testid="internal-payment-form">
        <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-t-lg">
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Form Pengajuan Payment Request
          </CardTitle>
          <p className="text-purple-100 text-sm">Isi form di bawah untuk mengajukan pembayaran</p>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Tipe Request - Searchable Dropdown */}
            <div className="space-y-2">
              <Label htmlFor="tipe_request" className="font-semibold">
                Tipe Request <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="tipe_request"
                    data-testid="tipe-request-input"
                    type="text"
                    placeholder="Cari atau pilih tipe request..."
                    value={tipeSearch}
                    onChange={(e) => {
                      setTipeSearch(e.target.value);
                      setFormData({ ...formData, tipe_request: '' });
                      setShowTipeDropdown(true);
                    }}
                    onFocus={() => setShowTipeDropdown(true)}
                    className="pl-10"
                  />
                </div>
                {showTipeDropdown && (
                  <div 
                    className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto"
                    data-testid="tipe-request-dropdown"
                  >
                    {filteredTypes.length > 0 ? (
                      filteredTypes.map((type, index) => (
                        <button
                          key={index}
                          type="button"
                          className="w-full text-left px-4 py-2.5 hover:bg-purple-50 text-sm transition-colors border-b border-slate-100 last:border-b-0"
                          onClick={() => handleTipeSelect(type)}
                          data-testid={`tipe-option-${index}`}
                        >
                          {type}
                        </button>
                      ))
                    ) : (
                      <p className="px-4 py-3 text-sm text-slate-500">Tidak ada hasil</p>
                    )}
                  </div>
                )}
              </div>
              {formData.tipe_request && (
                <p className="text-xs text-emerald-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> {formData.tipe_request}
                </p>
              )}
            </div>

            {/* Companies Dropdown */}
            <div className="space-y-2">
              <Label htmlFor="company_id" className="font-semibold">
                Perusahaan <span className="text-red-500">*</span>
              </Label>
              <select
                id="company_id"
                data-testid="company-select"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
                value={formData.company_id}
                onChange={(e) => setFormData({ ...formData, company_id: e.target.value })}
              >
                <option value="">-- Pilih Perusahaan --</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.nama_perusahaan}
                  </option>
                ))}
              </select>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="amount" className="font-semibold">
                Amount (Rp) <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500 font-semibold">Rp</span>
                <Input
                  id="amount"
                  data-testid="amount-input"
                  type="text"
                  placeholder="0"
                  value={formData.amount}
                  onChange={handleAmountChange}
                  className="pl-10 font-mono text-right"
                />
              </div>
            </div>

            {/* Data Penerima Section */}
            <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
              <h3 className="font-semibold text-slate-800 border-b pb-2">Data Penerima</h3>
              
              {/* Nama Penerima Dropdown */}
              <div className="space-y-2">
                <Label htmlFor="penerima" className="font-semibold">
                  Nama Penerima <span className="text-red-500">*</span>
                </Label>
                <select
                  id="penerima"
                  data-testid="penerima-select"
                  className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
                  value={formData.penerima_user_id}
                  onChange={handlePenerimaSelect}
                >
                  <option value="">-- Pilih Penerima --</option>
                  {approvalUsers.map((approvalUser) => (
                    <option key={approvalUser.id} value={approvalUser.id}>
                      {approvalUser.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Auto-filled recipient data */}
              {selectedPenerima && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">No. Rekening</Label>
                    <Input
                      data-testid="penerima-rekening"
                      value={selectedPenerima.nomor_rekening || '-'}
                      disabled
                      className="bg-white font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Nama Bank</Label>
                    <Input
                      data-testid="penerima-bank"
                      value={selectedPenerima.nama_bank || '-'}
                      disabled
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">No. WA</Label>
                    <Input
                      data-testid="penerima-wa"
                      value={selectedPenerima.nomor_wa || '-'}
                      disabled
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Alamat Email</Label>
                    <Input
                      data-testid="penerima-email"
                      value={selectedPenerima.email || '-'}
                      disabled
                      className="bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white py-6 text-lg font-semibold"
              data-testid="submit-payment-button"
            >
              {submitting ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Mengajukan...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-5 w-5" />
                  Ajukan Payment
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="max-w-md" data-testid="success-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <CheckCircle className="h-6 w-6" />
              Payment Request Berhasil!
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-200 text-center">
              <p className="text-sm text-emerald-600 mb-1">Nomor Request</p>
              <p className="font-mono font-bold text-xl text-emerald-700">{lastRequestNumber}</p>
            </div>
            
            <p className="text-center text-slate-600">
              Data telah dikirim ke user Approval dengan status <strong>"Proses Bayar"</strong>.
            </p>
            
            <p className="text-center text-slate-700 font-medium">
              Apakah Anda ingin menambah pengajuan lagi?
            </p>

            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={handleAddAnother}
                className="bg-purple-600 hover:bg-purple-700"
                data-testid="add-another-button"
              >
                <Plus className="mr-2 h-4 w-4" />
                Ya, Tambah Lagi
              </Button>
              <Button
                onClick={handleLogout}
                variant="outline"
                className="border-slate-300"
                data-testid="logout-button"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Tidak, Logout
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Click outside to close dropdown */}
      {showTipeDropdown && (
        <div 
          className="fixed inset-0 z-0" 
          onClick={() => setShowTipeDropdown(false)}
        />
      )}
    </div>
  );
}
