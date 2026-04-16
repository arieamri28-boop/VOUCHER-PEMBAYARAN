import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Checkbox } from '../components/ui/checkbox';
import axios from 'axios';
import { Plus, Eye, CheckCircle, XCircle, RefreshCw, CreditCard, FileText, Building2, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function PaymentRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [internalRequests, setInternalRequests] = useState([]);
  const [invoicesProsesBayar, setInvoicesProsesBayar] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [selectedInternalRequest, setSelectedInternalRequest] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showInternalDetail, setShowInternalDetail] = useState(false);
  const [showInvoiceDetail, setShowInvoiceDetail] = useState(false);
  const [showApproval, setShowApproval] = useState(false);
  const [showInternalApproval, setShowInternalApproval] = useState(false);
  const [approvalAction, setApprovalAction] = useState('approve');
  const [rejectionReason, setRejectionReason] = useState('');
  // Bank selection state
  const [bankSelections, setBankSelections] = useState({}); // { requestId: 'BSI' | 'BRI' }
  const [processingBank, setProcessingBank] = useState(false);
  // Delete state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteType, setDeleteType] = useState(''); // internal_payment_request, invoice_full
  const [formData, setFormData] = useState({
    request_type: 'invoice',
    invoice_id: '',
    description: '',
    amount: 0
  });

  useEffect(() => {
    fetchData();
  }, [user?.role]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch payment requests
      const requestsRes = await axios.get(`${API_URL}/payment-requests`);
      setRequests(requestsRes.data);
      
      // For AP, approval, and admin users, fetch invoices with proses_bayar status
      if (user?.role === 'account_payable' || user?.role === 'approval' || user?.role === 'admin') {
        const invoicesRes = await axios.get(`${API_URL}/invoices-full/proses-bayar`);
        setInvoicesProsesBayar(invoicesRes.data);
      }
      
      // For approval and admin users, fetch internal payment requests
      if (user?.role === 'approval' || user?.role === 'admin') {
        const internalRes = await axios.get(`${API_URL}/internal/payment-requests`);
        setInternalRequests(internalRes.data);
      }
      
      // Fetch submitted invoices for creating payment requests (for internal users)
      if (user?.role === 'internal') {
        const submittedInvoicesRes = await axios.get(`${API_URL}/invoices`);
        setInvoices(submittedInvoicesRes.data.filter(inv => inv.status === 'submitted'));
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const handleInvoiceSelect = (e) => {
    const invoiceId = e.target.value;
    if (invoiceId) {
      const selectedInvoice = invoices.find(inv => inv.id === invoiceId);
      if (selectedInvoice) {
        setFormData({
          ...formData,
          invoice_id: invoiceId,
          description: `Payment for Invoice ${selectedInvoice.invoice_number}`,
          amount: selectedInvoice.total_amount
        });
      }
    } else {
      setFormData({
        ...formData,
        invoice_id: '',
        description: '',
        amount: 0
      });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/payment-requests`, formData);
      toast.success('Payment request berhasil dibuat!');
      setShowCreate(false);
      setFormData({ request_type: 'invoice', invoice_id: '', description: '', amount: 0 });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat payment request');
    }
  };

  const handleApproval = async (requestId) => {
    try {
      await axios.patch(`${API_URL}/payment-requests/${requestId}/approve`, {
        action: approvalAction,
        rejection_reason: approvalAction === 'reject' ? rejectionReason : null
      });
      toast.success(`Payment request ${approvalAction === 'approve' ? 'disetujui' : 'ditolak'}!`);
      setShowApproval(false);
      setRejectionReason('');
      fetchData();
    } catch (error) {
      toast.error('Gagal memproses approval');
    }
  };

  const handleInternalApproval = async (requestId) => {
    try {
      await axios.patch(`${API_URL}/internal/payment-requests/${requestId}/approve`, {
        action: approvalAction,
        rejection_reason: approvalAction === 'reject' ? rejectionReason : null
      });
      toast.success(`Payment request ${approvalAction === 'approve' ? 'disetujui' : 'ditolak'}!`);
      setShowInternalApproval(false);
      setRejectionReason('');
      fetchData();
    } catch (error) {
      toast.error('Gagal memproses approval');
    }
  };

  // Bank selection handlers
  const handleBankSelect = (requestId, requestType, bankType) => {
    const key = `${requestType}_${requestId}`;
    setBankSelections(prev => {
      const newSelections = { ...prev };
      if (newSelections[key] === bankType) {
        delete newSelections[key]; // Unselect if same bank clicked
      } else {
        newSelections[key] = bankType;
      }
      return newSelections;
    });
  };

  const getSelectedForBank = (bankType) => {
    return Object.entries(bankSelections)
      .filter(([key, bank]) => bank === bankType)
      .map(([key]) => {
        const [type, id] = key.split('_');
        return { request_id: id, request_type: type, bank_type: bankType };
      });
  };

  const handleProcessToBank = async (bankType = null) => {
    // If bankType is provided, use the old format (for internal requests)
    // If not, process all selected invoices (new format)
    if (bankType) {
      const selections = getSelectedForBank(bankType);
      if (selections.length === 0) {
        toast.error(`Pilih transaksi untuk ${bankType} terlebih dahulu`);
        return;
      }

      setProcessingBank(true);
      try {
        await axios.post(`${API_URL}/bank-process/select`, selections);
        toast.success(`${selections.length} transaksi berhasil dikirim ke Proses Bank ${bankType}`);
        // Clear selections for this bank
        setBankSelections(prev => {
          const newSelections = { ...prev };
          Object.keys(newSelections).forEach(key => {
            if (newSelections[key] === bankType) delete newSelections[key];
          });
          return newSelections;
        });
        fetchData();
      } catch (error) {
        toast.error('Gagal memproses ke bank');
      } finally {
        setProcessingBank(false);
      }
    } else {
      // New format: process all selected invoices to bank
      const selectedInvoices = Object.entries(bankSelections)
        .filter(([id, bank]) => bank && !id.includes('_')) // invoiceId -> bank
        .map(([invoiceId, bank]) => ({
          invoice_id: invoiceId,
          bank_type: bank
        }));

      if (selectedInvoices.length === 0) {
        toast.error('Pilih invoice dan bank terlebih dahulu');
        return;
      }

      setProcessingBank(true);
      try {
        await axios.post(`${API_URL}/payment-requests/process-to-bank`, { invoices: selectedInvoices });
        toast.success(`${selectedInvoices.length} invoice berhasil dikirim ke Proses Bank`);
        setBankSelections({});
        fetchData();
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Gagal memproses ke bank');
      } finally {
        setProcessingBank(false);
      }
    }
  };

  // Admin delete functions
  const openDeleteDialog = (item, type) => {
    setItemToDelete(item);
    setDeleteType(type);
    setDeleteDialogOpen(true);
  };

  // Print Voucher Pembayaran function
  const printVoucherPembayaran = (invoice) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print.');
      return;
    }
    
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    const subtotal = invoice.subtotal || invoice.total_amount || 0;
    const ppnAmount = invoice.ppn_amount || 0;
    const pphAmount = invoice.pph_amount || 0;
    const adminBank = invoice.admin_bank || 0;
    const totalInvoice = invoice.total_amount || 0;
    const nilaiDibayarkan = totalInvoice - pphAmount - adminBank;
    
    // Terbilang function
    const terbilang = (angka) => {
      const huruf = ['', 'SATU', 'DUA', 'TIGA', 'EMPAT', 'LIMA', 'ENAM', 'TUJUH', 'DELAPAN', 'SEMBILAN', 'SEPULUH', 'SEBELAS'];
      if (angka < 12) return huruf[angka];
      if (angka < 20) return huruf[angka - 10] + ' BELAS';
      if (angka < 100) return huruf[Math.floor(angka / 10)] + ' PULUH ' + huruf[angka % 10];
      if (angka < 200) return 'SERATUS ' + terbilang(angka - 100);
      if (angka < 1000) return huruf[Math.floor(angka / 100)] + ' RATUS ' + terbilang(angka % 100);
      if (angka < 2000) return 'SERIBU ' + terbilang(angka - 1000);
      if (angka < 1000000) return terbilang(Math.floor(angka / 1000)) + ' RIBU ' + terbilang(angka % 1000);
      if (angka < 1000000000) return terbilang(Math.floor(angka / 1000000)) + ' JUTA ' + terbilang(angka % 1000000);
      if (angka < 1000000000000) return terbilang(Math.floor(angka / 1000000000)) + ' MILIAR ' + terbilang(angka % 1000000000);
      return terbilang(Math.floor(angka / 1000000000000)) + ' TRILIUN ' + terbilang(angka % 1000000000000);
    };
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Voucher Pembayaran - ${invoice.invoice_number}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; font-size: 10pt; }
          .header { text-align: center; margin-bottom: 20px; }
          .header h1 { margin: 0; font-size: 14pt; font-weight: bold; text-decoration: underline; }
          .company-name { font-size: 12pt; font-weight: bold; margin-bottom: 5px; }
          .voucher-info { display: flex; justify-content: space-between; margin-bottom: 15px; }
          .voucher-info div { }
          .info-row { margin-bottom: 5px; }
          .info-label { display: inline-block; width: 120px; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          th, td { border: 1px solid #000; padding: 6px 8px; text-align: left; }
          th { background: #f0f0f0; font-weight: bold; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-section { margin-top: 10px; }
          .total-row { display: flex; justify-content: space-between; padding: 3px 0; }
          .total-row.bold { font-weight: bold; }
          .terbilang { font-style: italic; margin: 10px 0; padding: 8px; border: 1px solid #ccc; background: #f9f9f9; }
          .signatures { display: flex; justify-content: space-between; margin-top: 30px; }
          .signature-box { width: 22%; text-align: center; }
          .signature-box p { margin: 5px 0; }
          .signature-line { border-top: 1px solid #000; margin-top: 50px; padding-top: 5px; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company-name">${invoice.company_name || 'PT. SAESAMI BAROKAH ABADI'}</div>
          <h1>VOUCHER PEMBAYARAN</h1>
        </div>
        
        <div class="voucher-info">
          <div>
            <div class="info-row"><span class="info-label">NO VOUCHER</span>: VP-${invoice.invoice_number}</div>
            <div class="info-row"><span class="info-label">NAMA SUPPLIER</span>: ${invoice.supplier_name}</div>
            <div class="info-row"><span class="info-label">ALAMAT</span>: ${invoice.supplier_data?.alamat_lengkap || '-'}</div>
          </div>
          <div>
            <div class="info-row"><span class="info-label">TGL. VOUCHER</span>: ${today.toUpperCase()}</div>
            <div class="info-row"><span class="info-label">TGL. INVOICE</span>: ${new Date(invoice.invoice_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
            <div class="info-row"><span class="info-label">NO. INVOICE</span>: ${invoice.invoice_number}</div>
          </div>
        </div>
        
        <table>
          <thead>
            <tr>
              <th style="width: 40px">NO</th>
              <th>URAIAN</th>
              <th style="width: 80px" class="text-center">QTY</th>
              <th style="width: 100px" class="text-right">HARGA</th>
              <th style="width: 120px" class="text-right">JUMLAH</th>
            </tr>
          </thead>
          <tbody>
            ${invoice.items?.map((item, idx) => `
              <tr>
                <td class="text-center">${idx + 1}</td>
                <td>${item.name}</td>
                <td class="text-center">${item.quantity?.toLocaleString('id-ID')} ${item.satuan || 'PCS'}</td>
                <td class="text-right">Rp ${item.unit_price?.toLocaleString('id-ID')}</td>
                <td class="text-right">Rp ${((item.quantity || 0) * (item.unit_price || 0)).toLocaleString('id-ID')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="total-section">
          <div class="total-row"><span>SUBTOTAL</span><span>Rp ${subtotal.toLocaleString('id-ID')}</span></div>
          ${ppnAmount > 0 ? `<div class="total-row"><span>PPN ${invoice.ppn_percentage || 11}%</span><span>Rp ${ppnAmount.toLocaleString('id-ID')}</span></div>` : ''}
          <div class="total-row bold"><span>TOTAL INVOICE</span><span>Rp ${totalInvoice.toLocaleString('id-ID')}</span></div>
          ${pphAmount > 0 ? `<div class="total-row"><span>${invoice.pph_type || 'PPH'} ${invoice.pph_percentage || 0}%</span><span>(Rp ${pphAmount.toLocaleString('id-ID')})</span></div>` : ''}
          ${adminBank > 0 ? `<div class="total-row"><span>ADMIN BANK</span><span>(Rp ${adminBank.toLocaleString('id-ID')})</span></div>` : ''}
          <div class="total-row bold" style="border-top: 2px solid #000; padding-top: 5px;"><span>NILAI DIBAYARKAN</span><span>Rp ${nilaiDibayarkan.toLocaleString('id-ID')}</span></div>
        </div>
        
        <div class="terbilang">
          <strong>TERBILANG:</strong> ${terbilang(Math.round(nilaiDibayarkan)).trim()} RUPIAH
        </div>
        
        <div class="info-row" style="margin-top: 10px;">
          <span class="info-label">BANK TRANSFER</span>: ${invoice.supplier_data?.nama_bank || '-'}
        </div>
        <div class="info-row">
          <span class="info-label">NO. REKENING</span>: ${invoice.supplier_data?.nomor_rekening || '-'}
        </div>
        <div class="info-row">
          <span class="info-label">A/N</span>: ${invoice.supplier_data?.nama_pemilik_rekening || invoice.supplier_name}
        </div>
        
        <div class="signatures">
          <div class="signature-box">
            <p>DIBUAT OLEH</p>
            <div class="signature-line">AP</div>
          </div>
          <div class="signature-box">
            <p>DIPERIKSA</p>
            <div class="signature-line">APPROVAL</div>
          </div>
          <div class="signature-box">
            <p>DISETUJUI</p>
            <div class="signature-line">DIREKTUR</div>
          </div>
          <div class="signature-box">
            <p>PENERIMA</p>
            <div class="signature-line">SUPPLIER</div>
          </div>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handleDelete = async (reason) => {
    if (!itemToDelete || !deleteType) return;
    
    setDeleteLoading(true);
    try {
      await axios.delete(`${API_URL}/admin/transactions/${deleteType}/${itemToDelete.id}`, {
        data: { reason }
      });
      const itemNumber = itemToDelete.request_number || itemToDelete.invoice_number;
      toast.success(`${itemNumber} berhasil dihapus`);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
      setDeleteType('');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menghapus data');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Calculate invoice age (umur hutang) in days
  const getUmurHutang = (invoiceDate) => {
    if (!invoiceDate) return 0;
    const invDate = new Date(invoiceDate);
    const now = new Date();
    const diffTime = now - invDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Get umur hutang badge color
  const getUmurBadge = (days) => {
    if (days <= 7) {
      return { label: `${days} hari`, color: 'bg-green-100 text-green-700', status: 'DALAM BATAS' };
    } else if (days <= 14) {
      return { label: `${days} hari`, color: 'bg-amber-100 text-amber-700', status: 'PEMANTAUAN' };
    } else {
      return { label: `${days} hari`, color: 'bg-red-100 text-red-700 font-bold', status: 'LEWAT BATAS' };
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
      <div className="space-y-6" data-testid="payment-requests-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Payment Requests</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchData} data-testid="refresh-button">
              <RefreshCw className="h-4 w-4 mr-2" /> Refresh
            </Button>
            {/* Only internal users can create manual payment requests */}
            {user?.role === 'internal' && (
              <Dialog open={showCreate} onOpenChange={setShowCreate}>
                <DialogTrigger asChild>
                  <Button
                    data-testid="create-payment-request-button"
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    <Plus className="mr-2 h-4 w-4" /> Buat Payment Request
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Buat Payment Request Baru</DialogTitle>
                    <p className="text-sm text-slate-600">Ajukan pembayaran baru</p>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="type">Tipe Request</Label>
                      <select
                        id="type"
                        data-testid="request-type-select"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.request_type}
                        onChange={(e) => setFormData({ ...formData, request_type: e.target.value, invoice_id: '', description: '', amount: 0 })}
                      >
                        <option value="internal">Internal (Non-Invoice)</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Deskripsi</Label>
                      <textarea
                        id="description"
                        data-testid="request-description-input"
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="amount">Amount (Rp)</Label>
                      <Input
                        id="amount"
                        data-testid="request-amount-input"
                        type="number"
                        min="0"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                        required
                      />
                    </div>

                    <Button type="submit" className="w-full" data-testid="submit-payment-request-button">
                      Ajukan Payment Request
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Invoices Proses Bayar Section - For AP, Approval, and Admin users */}
        {(user?.role === 'account_payable' || user?.role === 'approval' || user?.role === 'admin') && (
          <Card className="border-l-4 border-l-indigo-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-indigo-600" />
                Invoice Proses Bayar
              </CardTitle>
              <p className="text-sm text-slate-500">Invoice yang sudah siap diproses pembayarannya</p>
            </CardHeader>
            <CardContent>
              {invoicesProsesBayar.length > 0 ? (
                <>
                  {/* Bank selection buttons for approval users */}
                  {(user?.role === 'approval' || user?.role === 'admin') && (
                    <div className="mb-4 p-4 bg-indigo-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex gap-4">
                          <span className="text-sm font-medium text-indigo-700">Pilih Bank untuk Proses:</span>
                          {Object.keys(bankSelections).filter(k => bankSelections[k]).length > 0 && (
                            <span className="text-sm text-indigo-600">
                              ({Object.keys(bankSelections).filter(k => bankSelections[k]).length} dipilih)
                            </span>
                          )}
                        </div>
                        <Button
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-700"
                          onClick={() => handleProcessToBank()}
                          disabled={processingBank || Object.keys(bankSelections).filter(k => bankSelections[k]).length === 0}
                          data-testid="process-to-bank-btn"
                        >
                          {processingBank ? 'Memproses...' : 'Proses ke Bank'}
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50 text-left">
                        {(user?.role === 'approval' || user?.role === 'admin') && (
                          <th className="px-4 py-3 text-sm font-semibold">Bank</th>
                        )}
                        <th className="px-4 py-3 text-sm font-semibold">Invoice Number</th>
                        <th className="px-4 py-3 text-sm font-semibold">Tanggal Invoice</th>
                        <th className="px-4 py-3 text-sm font-semibold">Supplier</th>
                        <th className="px-4 py-3 text-sm font-semibold">Perusahaan</th>
                        <th className="px-4 py-3 text-sm font-semibold">Total</th>
                        <th className="px-4 py-3 text-sm font-semibold">Status</th>
                        <th className="px-4 py-3 text-sm font-semibold">Umur Hutang</th>
                        <th className="px-4 py-3 text-sm font-semibold">Siap Proses</th>
                        <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoicesProsesBayar.map((invoice) => {
                        const umurHari = getUmurHutang(invoice.invoice_date);
                        const umurBadge = getUmurBadge(umurHari);
                        return (
                          <tr key={invoice.id} className="border-b hover:bg-slate-50" data-testid={`proses-bayar-row-${invoice.id}`}>
                            {(user?.role === 'approval' || user?.role === 'admin') && (
                              <td className="px-4 py-3">
                                <div className="flex gap-2">
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`bank-${invoice.id}`}
                                      checked={bankSelections[invoice.id] === 'BSI'}
                                      onChange={() => setBankSelections({ ...bankSelections, [invoice.id]: 'BSI' })}
                                      className="w-4 h-4 text-emerald-600"
                                    />
                                    <span className="text-xs font-semibold text-emerald-700">BSI</span>
                                  </label>
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`bank-${invoice.id}`}
                                      checked={bankSelections[invoice.id] === 'BRI'}
                                      onChange={() => setBankSelections({ ...bankSelections, [invoice.id]: 'BRI' })}
                                      className="w-4 h-4 text-blue-600"
                                    />
                                    <span className="text-xs font-semibold text-blue-700">BRI</span>
                                  </label>
                                </div>
                              </td>
                            )}
                            <td className="px-4 py-3 font-mono text-sm font-semibold">{invoice.invoice_number}</td>
                            <td className="px-4 py-3 text-sm">{new Date(invoice.invoice_date).toLocaleDateString('id-ID')}</td>
                            <td className="px-4 py-3">{invoice.supplier_name}</td>
                            <td className="px-4 py-3">{invoice.company_name || '-'}</td>
                            <td className="px-4 py-3 font-mono">Rp {invoice.total_amount?.toLocaleString('id-ID')}</td>
                            <td className="px-4 py-3"><StatusBadge status={invoice.status} /></td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-1 rounded text-xs ${umurBadge.color}`} title={umurBadge.status}>
                                {umurBadge.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {invoice.submitted_to_payment_at ? (
                                <div className="space-y-0.5">
                                  <div className="font-mono">{new Date(invoice.submitted_to_payment_at).toLocaleDateString('id-ID')}</div>
                                  <div className="text-slate-500">{new Date(invoice.submitted_to_payment_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
                                  <div className="text-slate-400 truncate max-w-[100px]" title={invoice.submitted_to_payment_by_name}>{invoice.submitted_to_payment_by_name}</div>
                                </div>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => { setSelectedInvoice(invoice); setShowInvoiceDetail(true); }}
                                  data-testid={`view-proses-bayar-${invoice.id}`}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {/* Print Voucher Pembayaran */}
                                {['account_payable', 'approval', 'admin'].includes(user?.role) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-purple-400 text-purple-700 hover:bg-purple-50"
                                    onClick={() => printVoucherPembayaran(invoice)}
                                    data-testid={`print-voucher-proses-bayar-${invoice.id}`}
                                    title="Print Voucher Pembayaran"
                                  >
                                    <FileText className="h-4 w-4" />
                                  </Button>
                                )}
                                {/* Admin Delete Button */}
                                {user?.role === 'admin' && (
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => openDeleteDialog(invoice, 'invoice_full')}
                                    data-testid={`delete-proses-bayar-${invoice.id}`}
                                    title="Hapus Invoice"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              ) : (
                <p className="text-slate-500 text-center py-8">Belum ada invoice yang siap diproses</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Payment Requests from Internal users */}
        <Card>
          <CardHeader>
            <CardTitle>Daftar Payment Requests (Legacy)</CardTitle>
            <p className="text-sm text-slate-500">Payment request lama</p>
          </CardHeader>
          <CardContent>
            {requests.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Request Number</th>
                      <th className="px-4 py-3 text-sm font-semibold">Type</th>
                      <th className="px-4 py-3 text-sm font-semibold">Invoice</th>
                      <th className="px-4 py-3 text-sm font-semibold">Amount</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Requested By</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id} className="border-b hover:bg-slate-50" data-testid={`request-row-${request.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{request.request_number}</td>
                        <td className="px-4 py-3 capitalize">{request.request_type}</td>
                        <td className="px-4 py-3 font-mono text-sm">{request.invoice_number || '-'}</td>
                        <td className="px-4 py-3 font-mono">Rp {request.amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={request.status} /></td>
                        <td className="px-4 py-3 text-sm">{request.created_by_name}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedRequest(request); setShowDetail(true); }}
                              data-testid={`view-request-${request.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {user?.role === 'approval' && request.status === 'submitted' && (
                              <>
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700"
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setApprovalAction('approve');
                                    setShowApproval(true);
                                  }}
                                  data-testid={`approve-request-${request.id}`}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setApprovalAction('reject');
                                    setShowApproval(true);
                                  }}
                                  data-testid={`reject-request-${request.id}`}
                                >
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {/* Admin Delete Button for Legacy Requests */}
                            {user?.role === 'admin' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => openDeleteDialog(request, 'payment_request')}
                                data-testid={`delete-legacy-request-${request.id}`}
                                title="Hapus Request"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada payment request</p>
            )}
          </CardContent>
        </Card>

        {/* Internal Payment Requests - For approval and admin users */}
        {(user?.role === 'approval' || user?.role === 'admin') && (
          <Card className="border-l-4 border-l-purple-500">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-purple-600" />
                    Internal Payment Requests
                  </CardTitle>
                  <p className="text-sm text-slate-500">Payment request dari user Internal (Proses Bayar)</p>
                </div>
                {/* Bank Process Buttons */}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => handleProcessToBank('BSI')}
                    disabled={processingBank || getSelectedForBank('BSI').length === 0}
                    data-testid="process-bsi-btn"
                  >
                    <Building2 className="h-4 w-4 mr-1" />
                    Proses BSI ({getSelectedForBank('BSI').length})
                  </Button>
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleProcessToBank('BRI')}
                    disabled={processingBank || getSelectedForBank('BRI').length === 0}
                    data-testid="process-bri-btn"
                  >
                    <Building2 className="h-4 w-4 mr-1" />
                    Proses BRI ({getSelectedForBank('BRI').length})
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {internalRequests.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50 text-left">
                        <th className="px-3 py-3 text-sm font-semibold text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-emerald-600">BSI</span>
                            <span className="text-blue-600">BRI</span>
                          </div>
                        </th>
                        <th className="px-3 py-3 text-sm font-semibold">Request Number</th>
                        <th className="px-3 py-3 text-sm font-semibold">Tipe Request</th>
                        <th className="px-3 py-3 text-sm font-semibold">Perusahaan</th>
                        <th className="px-3 py-3 text-sm font-semibold">Amount</th>
                        <th className="px-3 py-3 text-sm font-semibold">Penerima</th>
                        <th className="px-3 py-3 text-sm font-semibold">Status</th>
                        <th className="px-3 py-3 text-sm font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {internalRequests.map((request) => {
                        const selectionKey = `internal_${request.id}`;
                        const selectedBank = bankSelections[selectionKey];
                        const isAlreadyProcessed = request.bank_selected;
                        
                        return (
                          <tr key={request.id} className={`border-b hover:bg-slate-50 ${isAlreadyProcessed ? 'bg-slate-100 opacity-60' : ''}`} data-testid={`internal-request-row-${request.id}`}>
                            <td className="px-3 py-3">
                              {!isAlreadyProcessed && request.status === 'proses_bayar' ? (
                                <div className="flex flex-col items-center gap-2">
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`bank-${request.id}`}
                                      checked={selectedBank === 'BSI'}
                                      onChange={() => handleBankSelect(request.id, 'internal', 'BSI')}
                                      className="w-4 h-4 text-emerald-600"
                                      data-testid={`bsi-radio-${request.id}`}
                                    />
                                    <span className="text-xs text-emerald-600 font-semibold">BSI</span>
                                  </label>
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`bank-${request.id}`}
                                      checked={selectedBank === 'BRI'}
                                      onChange={() => handleBankSelect(request.id, 'internal', 'BRI')}
                                      className="w-4 h-4 text-blue-600"
                                      data-testid={`bri-radio-${request.id}`}
                                    />
                                    <span className="text-xs text-blue-600 font-semibold">BRI</span>
                                  </label>
                                </div>
                              ) : (
                                <span className={`text-xs font-semibold px-2 py-1 rounded ${
                                  isAlreadyProcessed === 'BSI' ? 'bg-emerald-100 text-emerald-700' : 
                                  isAlreadyProcessed === 'BRI' ? 'bg-blue-100 text-blue-700' : 'text-slate-400'
                                }`}>
                                  {isAlreadyProcessed || '-'}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 font-mono text-sm font-semibold">{request.request_number}</td>
                            <td className="px-3 py-3 text-sm">{request.tipe_request}</td>
                            <td className="px-3 py-3 text-sm">{request.company_name}</td>
                            <td className="px-3 py-3 font-mono">Rp {request.amount?.toLocaleString('id-ID')}</td>
                            <td className="px-3 py-3 text-sm">{request.penerima_nama}</td>
                            <td className="px-3 py-3"><StatusBadge status={request.status} /></td>
                            <td className="px-3 py-3">
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => { setSelectedInternalRequest(request); setShowInternalDetail(true); }}
                                  data-testid={`view-internal-request-${request.id}`}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {user?.role === 'approval' && request.status === 'proses_bayar' && !isAlreadyProcessed && (
                                  <>
                                    <Button
                                      size="sm"
                                      className="bg-emerald-600 hover:bg-emerald-700"
                                      onClick={() => {
                                        setSelectedInternalRequest(request);
                                        setApprovalAction('approve');
                                        setShowInternalApproval(true);
                                      }}
                                      data-testid={`approve-internal-${request.id}`}
                                    >
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => {
                                        setSelectedInternalRequest(request);
                                        setApprovalAction('reject');
                                        setShowInternalApproval(true);
                                      }}
                                      data-testid={`reject-internal-${request.id}`}
                                    >
                                    <XCircle className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              {/* Admin Delete Button */}
                              {user?.role === 'admin' && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => openDeleteDialog(request, 'internal_payment_request')}
                                  data-testid={`delete-internal-request-${request.id}`}
                                  title="Hapus Request"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">Belum ada internal payment request</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Invoice Detail Dialog */}
        <Dialog open={showInvoiceDetail} onOpenChange={setShowInvoiceDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Invoice Proses Bayar</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap invoice</p>
            </DialogHeader>
            {selectedInvoice && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Invoice Number</p>
                    <p className="font-mono font-semibold">{selectedInvoice.invoice_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Tanggal Invoice</p>
                    <p className="font-semibold">{new Date(selectedInvoice.invoice_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Supplier</p>
                    <p className="font-semibold">{selectedInvoice.supplier_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Perusahaan</p>
                    <p className="font-semibold">{selectedInvoice.company_name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedInvoice.status} />
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Total Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedInvoice.total_amount?.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                {/* PPh & Admin Bank Info */}
                {(selectedInvoice.pph_amount > 0 || selectedInvoice.admin_bank > 0) && (
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm font-semibold text-rose-700 mb-2">Potongan Pembayaran</p>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {selectedInvoice.pph_type && (
                        <>
                          <div>
                            <p className="text-slate-500">Jenis PPh</p>
                            <p className="font-semibold">{selectedInvoice.pph_type} ({selectedInvoice.pph_percentage}%)</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Nominal PPh</p>
                            <p className="font-mono font-semibold text-rose-600">Rp {(selectedInvoice.pph_amount || 0).toLocaleString('id-ID')}</p>
                          </div>
                        </>
                      )}
                      {selectedInvoice.admin_bank > 0 && (
                        <div>
                          <p className="text-slate-500">Admin Bank</p>
                          <p className="font-mono font-semibold text-blue-600">Rp {(selectedInvoice.admin_bank || 0).toLocaleString('id-ID')}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-slate-500">Nilai Dibayarkan</p>
                        <p className="font-mono font-semibold text-emerald-600">Rp {((selectedInvoice.total_amount || 0) - (selectedInvoice.pph_amount || 0) - (selectedInvoice.admin_bank || 0)).toLocaleString('id-ID')}</p>
                      </div>
                    </div>
                  </div>
                )}

                {selectedInvoice.po_number && (
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <p className="text-sm font-semibold text-blue-700">Dari PO</p>
                    <p className="font-mono">{selectedInvoice.po_number}</p>
                  </div>
                )}

                {selectedInvoice.submitted_to_payment_at && (
                  <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
                    <p className="text-sm font-semibold text-indigo-700">Siap Proses</p>
                    <p className="text-sm">
                      {new Date(selectedInvoice.submitted_to_payment_at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} - {new Date(selectedInvoice.submitted_to_payment_at).toLocaleTimeString('id-ID')}
                    </p>
                    <p className="text-sm text-slate-600">oleh {selectedInvoice.submitted_to_payment_by_name}</p>
                  </div>
                )}

                {/* Items Table */}
                {selectedInvoice.items && selectedInvoice.items.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-2">Items</p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="px-3 py-2 text-left">Item</th>
                            <th className="px-3 py-2 text-right">Qty</th>
                            <th className="px-3 py-2 text-right">Harga</th>
                            <th className="px-3 py-2 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedInvoice.items.map((item, idx) => (
                            <tr key={idx} className="border-b">
                              <td className="px-3 py-2">{item.name}</td>
                              <td className="px-3 py-2 text-right">{item.quantity} {item.satuan}</td>
                              <td className="px-3 py-2 text-right font-mono">Rp {item.unit_price?.toLocaleString('id-ID')}</td>
                              <td className="px-3 py-2 text-right font-mono">Rp {(item.quantity * item.unit_price)?.toLocaleString('id-ID')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Payment Request</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap payment request</p>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <WorkflowStepper currentStatus={selectedRequest.status} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Request Number</p>
                    <p className="font-mono font-semibold">{selectedRequest.request_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Type</p>
                    <p className="font-semibold capitalize">{selectedRequest.request_type}</p>
                  </div>
                  {selectedRequest.invoice_number && (
                    <div>
                      <p className="text-sm text-slate-600">Invoice Number</p>
                      <p className="font-mono font-semibold">{selectedRequest.invoice_number}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedRequest.status} />
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedRequest.amount.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-600">Deskripsi</p>
                  <p className="text-sm">{selectedRequest.description}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-600">Requested By</p>
                  <p className="font-semibold">{selectedRequest.created_by_name}</p>
                </div>

                {selectedRequest.approved_by_name && (
                  <div>
                    <p className="text-sm text-slate-600">Approved/Rejected By</p>
                    <p className="font-semibold">{selectedRequest.approved_by_name}</p>
                  </div>
                )}

                {selectedRequest.rejection_reason && (
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm font-semibold text-rose-700">Alasan Penolakan</p>
                    <p className="text-sm text-rose-900">{selectedRequest.rejection_reason}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showApproval} onOpenChange={setShowApproval}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {approvalAction === 'approve' ? 'Setujui' : 'Tolak'} Payment Request
              </DialogTitle>
              <p className="text-sm text-slate-600">Konfirmasi aksi Anda</p>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-lg">
                  <p className="text-sm text-slate-600">Request Number</p>
                  <p className="font-mono font-semibold">{selectedRequest.request_number}</p>
                  <p className="text-sm text-slate-600 mt-2">Amount</p>
                  <p className="font-mono font-semibold text-lg">Rp {selectedRequest.amount.toLocaleString('id-ID')}</p>
                </div>

                {approvalAction === 'reject' && (
                  <div className="space-y-2">
                    <Label htmlFor="rejection-reason">Alasan Penolakan</Label>
                    <textarea
                      id="rejection-reason"
                      data-testid="rejection-reason-input"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      required
                      placeholder="Masukkan alasan penolakan..."
                    />
                  </div>
                )}

                <Button
                  onClick={() => handleApproval(selectedRequest.id)}
                  className={`w-full ${approvalAction === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                  data-testid="confirm-approval-button"
                  disabled={approvalAction === 'reject' && !rejectionReason}
                >
                  {approvalAction === 'approve' ? 'Konfirmasi Approval' : 'Konfirmasi Penolakan'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Internal Payment Request Detail Dialog */}
        <Dialog open={showInternalDetail} onOpenChange={setShowInternalDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Internal Payment Request</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap payment request dari user Internal</p>
            </DialogHeader>
            {selectedInternalRequest && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Request Number</p>
                    <p className="font-mono font-semibold">{selectedInternalRequest.request_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Tipe Request</p>
                    <p className="font-semibold">{selectedInternalRequest.tipe_request}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Perusahaan</p>
                    <p className="font-semibold">{selectedInternalRequest.company_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedInternalRequest.status} />
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedInternalRequest.amount?.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                {/* Data Penerima */}
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                  <p className="text-sm font-semibold text-purple-700 mb-3">Data Penerima</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-slate-500">Nama</p>
                      <p className="font-semibold">{selectedInternalRequest.penerima_nama}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Email</p>
                      <p className="font-semibold">{selectedInternalRequest.penerima_email || '-'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">No. Rekening</p>
                      <p className="font-mono font-semibold">{selectedInternalRequest.penerima_rekening || '-'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Nama Bank</p>
                      <p className="font-semibold">{selectedInternalRequest.penerima_bank || '-'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">No. WA</p>
                      <p className="font-semibold">{selectedInternalRequest.penerima_wa || '-'}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-600">Requested By</p>
                  <p className="font-semibold">{selectedInternalRequest.created_by_name}</p>
                  <p className="text-xs text-slate-500">
                    {selectedInternalRequest.created_at && new Date(selectedInternalRequest.created_at).toLocaleString('id-ID')}
                  </p>
                </div>

                {selectedInternalRequest.approved_by_name && (
                  <div>
                    <p className="text-sm text-slate-600">Approved/Rejected By</p>
                    <p className="font-semibold">{selectedInternalRequest.approved_by_name}</p>
                  </div>
                )}

                {selectedInternalRequest.rejection_reason && (
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm font-semibold text-rose-700">Alasan Penolakan</p>
                    <p className="text-sm text-rose-900">{selectedInternalRequest.rejection_reason}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Internal Payment Request Approval Dialog */}
        <Dialog open={showInternalApproval} onOpenChange={setShowInternalApproval}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {approvalAction === 'approve' ? 'Setujui' : 'Tolak'} Internal Payment Request
              </DialogTitle>
              <p className="text-sm text-slate-600">Konfirmasi aksi Anda</p>
            </DialogHeader>
            {selectedInternalRequest && (
              <div className="space-y-4">
                <div className="bg-purple-50 p-4 rounded-lg">
                  <p className="text-sm text-slate-600">Request Number</p>
                  <p className="font-mono font-semibold">{selectedInternalRequest.request_number}</p>
                  <p className="text-sm text-slate-600 mt-2">Tipe Request</p>
                  <p className="font-semibold">{selectedInternalRequest.tipe_request}</p>
                  <p className="text-sm text-slate-600 mt-2">Amount</p>
                  <p className="font-mono font-semibold text-lg">Rp {selectedInternalRequest.amount?.toLocaleString('id-ID')}</p>
                  <p className="text-sm text-slate-600 mt-2">Penerima</p>
                  <p className="font-semibold">{selectedInternalRequest.penerima_nama}</p>
                </div>

                {approvalAction === 'reject' && (
                  <div className="space-y-2">
                    <Label htmlFor="internal-rejection-reason">Alasan Penolakan</Label>
                    <textarea
                      id="internal-rejection-reason"
                      data-testid="internal-rejection-reason-input"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      required
                      placeholder="Masukkan alasan penolakan..."
                    />
                  </div>
                )}

                <Button
                  onClick={() => handleInternalApproval(selectedInternalRequest.id)}
                  className={`w-full ${approvalAction === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                  data-testid="confirm-internal-approval-button"
                  disabled={approvalAction === 'reject' && !rejectionReason}
                >
                  {approvalAction === 'approve' ? 'Konfirmasi Approval' : 'Konfirmasi Penolakan'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={handleDelete}
          title="Hapus Transaksi"
          description="Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan dan akan dicatat dalam log penghapusan."
          itemName={itemToDelete ? `${itemToDelete.request_number || itemToDelete.invoice_number} - Rp ${(itemToDelete.nilai_pengajuan || itemToDelete.total_amount || 0).toLocaleString('id-ID')}` : ''}
          loading={deleteLoading}
        />
      </div>
    </Layout>
  );
}