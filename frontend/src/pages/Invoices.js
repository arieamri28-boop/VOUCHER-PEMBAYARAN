import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { AdminBulkActions } from '../components/AdminBulkActions';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import axios from 'axios';
import { escapeHtml, formatRupiah } from '../utils/printHelper';
import { Plus, Eye, Send, Trash2, Calendar as CalendarIcon, RefreshCw, Pencil, Printer, ArrowUpDown, ArrowUp, ArrowDown, CheckCircle, FileText, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

// Helper function to format number with thousand separator
const formatNumber = (value) => {
  if (!value && value !== 0) return '';
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

// Helper function to parse formatted number back to integer
const parseFormattedNumber = (value) => {
  if (!value) return 0;
  const cleaned = value.toString().replace(/\./g, '');
  const num = parseInt(cleaned, 10);
  return isNaN(num) ? 0 : Math.max(0, num);
};

export default function Invoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [invoiceDate, setInvoiceDate] = useState(null); // Manual invoice date
  const [sortField, setSortField] = useState('invoice_date'); // Default sort by date
  const [sortDirection, setSortDirection] = useState('desc'); // desc = newest first
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  // Tukar Faktur state
  const [showTukarFaktur, setShowTukarFaktur] = useState(false);
  const [tukarFakturInvoice, setTukarFakturInvoice] = useState(null);
  const [tanggalTukar, setTanggalTukar] = useState(null);
  const [catatanTukar, setCatatanTukar] = useState('');
  const [tukarLoading, setTukarLoading] = useState(false);
  // Bukti Tukar state
  const [showBuktiTukar, setShowBuktiTukar] = useState(false);
  const [buktiTukarData, setBuktiTukarData] = useState(null);
  // Siap Proses state (AP input PPh & Admin Bank)
  const [showSiapProses, setShowSiapProses] = useState(false);
  const [siapProsesInvoice, setSiapProsesInvoice] = useState(null);
  const [siapProsesPphType, setSiapProsesPphType] = useState('');
  const [siapProsesPphPercentage, setSiapProsesPphPercentage] = useState(0);
  const [siapProsesAdminBank, setSiapProsesAdminBank] = useState(0);
  const [siapProsesLoading, setSiapProsesLoading] = useState(false);
  
  const today = new Date().toISOString().split('T')[0];
  
  const initialFormState = {
    invoice_number: '',
    supplier_id: '',
    company_id: '',
    email_supplier: '',
    nomor_wa_supplier: '',
    alamat_pengiriman: [''],
    termin_pembayaran: 7,
    jenis_pengiriman: 'full',
    items: [{ name: '', satuan: 'pcs', quantity: 1, quantity_display: '1', unit_price: 0, unit_price_display: '', delivery_date: '' }],
    has_ppn: false,
    ppn_percentage: 11,
    pph_type: '',
    pph_percentage: 0,
    admin_bank: 0,
    notes: ''
  };
  
  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    fetchInvoices();
    fetchSuppliers();
    fetchCompanies();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchInvoices = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/invoices-full`);
      setInvoices(response.data);
    } catch (error) {
      console.error('Failed to fetch invoices:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSuppliers = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/suppliers`);
      setSuppliers(response.data);
    } catch (error) {
      console.error('Failed to fetch suppliers:', error);
    }
  }, []);

  const fetchCompanies = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/companies`);
      setCompanies(response.data);
    } catch (error) {
      console.error('Failed to fetch companies:', error);
    }
  }, []);

  // Sorting function
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Get sorted invoices
  const getSortedInvoices = () => {
    return [...invoices].sort((a, b) => {
      let aVal, bVal;
      switch (sortField) {
        case 'invoice_date':
          aVal = new Date(a.invoice_date);
          bVal = new Date(b.invoice_date);
          break;
        case 'supplier_name':
          aVal = (a.supplier_name || '').toLowerCase();
          bVal = (b.supplier_name || '').toLowerCase();
          break;
        case 'company_name':
          aVal = (a.company_name || '').toLowerCase();
          bVal = (b.company_name || '').toLowerCase();
          break;
        case 'status':
          aVal = a.status || '';
          bVal = b.status || '';
          break;
        default:
          aVal = a[sortField];
          bVal = b[sortField];
      }
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  };

  // Sort icon component
  const SortIcon = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="h-4 w-4 text-slate-400" />;
    return sortDirection === 'asc' ? 
      <ArrowUp className="h-4 w-4 text-orange-600" /> : 
      <ArrowDown className="h-4 w-4 text-orange-600" />;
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

  // Revert invoice to previous status
  const handleRevertInvoice = async (invoiceId) => {
    try {
      const res = await axios.patch(`${API_URL}/invoices-full/${invoiceId}/revert`, { reason: '' });
      toast.success(res.data.message);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal mengembalikan invoice');
    }
  };

  // Submit to payment request (Siap Proses) - now opens dialog
  const openSiapProses = (invoice) => {
    setSiapProsesInvoice(invoice);
    // Pre-fill with existing values if any
    setSiapProsesPphType(invoice.pph_type || '');
    setSiapProsesPphPercentage(invoice.pph_percentage || 0);
    setSiapProsesAdminBank(invoice.admin_bank || 0);
    setShowSiapProses(true);
  };

  const handleSubmitToPayment = async () => {
    if (!siapProsesInvoice) return;
    setSiapProsesLoading(true);
    try {
      await axios.patch(`${API_URL}/invoices-full/${siapProsesInvoice.id}/submit-to-payment`, {
        pph_type: siapProsesPphType || null,
        pph_percentage: siapProsesPphPercentage || 0,
        admin_bank: siapProsesAdminBank || 0
      });
      toast.success('Invoice berhasil dipindahkan ke Payment Request');
      setShowSiapProses(false);
      setSiapProsesInvoice(null);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal memproses invoice');
    } finally {
      setSiapProsesLoading(false);
    }
  };

  // Admin delete function
  const openDeleteDialog = (invoice) => {
    setItemToDelete(invoice);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async (reason) => {
    if (!itemToDelete) return;
    
    setDeleteLoading(true);
    try {
      await axios.delete(`${API_URL}/admin/transactions/invoice_full/${itemToDelete.id}`, {
        data: { reason }
      });
      toast.success(`Invoice ${itemToDelete.invoice_number} berhasil dihapus`);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menghapus invoice');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Tukar Faktur functions
  const openTukarFaktur = (invoice) => {
    setTukarFakturInvoice(invoice);
    setTanggalTukar(new Date());
    setCatatanTukar('');
    setShowTukarFaktur(true);
  };

  const handleTukarFaktur = async () => {
    if (!tukarFakturInvoice || !tanggalTukar) {
      toast.error('Pilih tanggal tukar faktur');
      return;
    }

    setTukarLoading(true);
    try {
      const response = await axios.patch(`${API_URL}/invoices-full/${tukarFakturInvoice.id}/tukar-faktur`, {
        tanggal_tukar: format(tanggalTukar, 'yyyy-MM-dd'),
        catatan: catatanTukar
      });
      toast.success(`Tukar Faktur berhasil! No. Bukti: ${response.data.bukti_tukar_number}`);
      setShowTukarFaktur(false);
      setTukarFakturInvoice(null);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal tukar faktur');
    } finally {
      setTukarLoading(false);
    }
  };

  const handlePrintBuktiTukar = async (invoiceId) => {
    try {
      const response = await axios.get(`${API_URL}/invoices-full/${invoiceId}/bukti-tukar`);
      setBuktiTukarData(response.data);
      setShowBuktiTukar(true);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal mengambil data bukti tukar');
    }
  };

  const printBuktiTukarFaktur = () => {
    if (!buktiTukarData) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print.');
      return;
    }
    
    const subtotal = buktiTukarData.subtotal || buktiTukarData.total_amount || 0;
    const ppnAmount = buktiTukarData.ppn_amount || 0;
    const pphAmount = buktiTukarData.pph_amount || 0;
    const adminBank = buktiTukarData.admin_bank || 0;
    const totalAmount = buktiTukarData.total_amount || 0;
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Bukti Tukar Faktur - ${buktiTukarData.bukti_tukar_number}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 30px; text-transform: uppercase; font-size: 11pt; }
          .header { text-align: center; margin-bottom: 30px; border-bottom: 3px solid #16a34a; padding-bottom: 20px; }
          .header h1 { margin: 0; color: #16a34a; font-size: 18pt; font-weight: bold; }
          .header h2 { margin: 10px 0 0 0; color: #334155; font-size: 14pt; }
          .info-section { margin-bottom: 20px; }
          .info-row { display: flex; margin-bottom: 8px; }
          .info-label { width: 220px; font-weight: bold; }
          .info-value { flex: 1; }
          .total-section { margin: 25px 0; padding: 15px; border: 2px solid #16a34a; border-radius: 6px; background: #f0fdf4; }
          .total-row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 11pt; }
          .total-row.final { font-size: 14pt; font-weight: bold; color: #16a34a; border-top: 2px solid #16a34a; padding-top: 10px; margin-top: 10px; }
          .footer { margin-top: 50px; display: flex; justify-content: space-between; }
          .signature { width: 200px; text-align: center; }
          .signature p { margin-bottom: 60px; font-weight: bold; }
          .signature-line { border-top: 1px solid #000; padding-top: 5px; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>BUKTI TANDA TERIMA TUKAR FAKTUR</h1>
          <h2>${buktiTukarData.bukti_tukar_number}</h2>
        </div>
        
        <div class="info-section">
          <div class="info-row">
            <div class="info-label">NO. INVOICE:</div>
            <div class="info-value">${buktiTukarData.invoice_number}</div>
          </div>
          <div class="info-row">
            <div class="info-label">TANGGAL INVOICE:</div>
            <div class="info-value">${new Date(buktiTukarData.invoice_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
          </div>
          <div class="info-row">
            <div class="info-label">TANGGAL TUKAR FAKTUR:</div>
            <div class="info-value">${new Date(buktiTukarData.tanggal_tukar).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
          </div>
          <div class="info-row">
            <div class="info-label">SUPPLIER:</div>
            <div class="info-value">${buktiTukarData.supplier_name}</div>
          </div>
          <div class="info-row">
            <div class="info-label">PERUSAHAAN:</div>
            <div class="info-value">${buktiTukarData.company_name}</div>
          </div>
          ${buktiTukarData.po_number ? `
          <div class="info-row">
            <div class="info-label">NO. PO:</div>
            <div class="info-value">${buktiTukarData.po_number}</div>
          </div>
          ` : ''}
        </div>
        
        <div class="total-section">
          <div class="total-row"><span>SUBTOTAL</span><span>Rp ${subtotal.toLocaleString('id-ID')}</span></div>
          ${ppnAmount > 0 ? `<div class="total-row"><span>PPN ${buktiTukarData.ppn_percentage || 11}%</span><span>Rp ${ppnAmount.toLocaleString('id-ID')}</span></div>` : ''}
          ${pphAmount > 0 ? `<div class="total-row"><span>${buktiTukarData.pph_type || 'PPH'} ${buktiTukarData.pph_percentage || 0}%</span><span>(Rp ${pphAmount.toLocaleString('id-ID')})</span></div>` : ''}
          ${adminBank > 0 ? `<div class="total-row"><span>ADMIN BANK</span><span>(Rp ${adminBank.toLocaleString('id-ID')})</span></div>` : ''}
          <div class="total-row final"><span>TOTAL INVOICE</span><span>Rp ${totalAmount.toLocaleString('id-ID')}</span></div>
        </div>
        
        ${buktiTukarData.catatan ? `
        <div class="info-section">
          <div class="info-row">
            <div class="info-label">CATATAN:</div>
            <div class="info-value">${buktiTukarData.catatan}</div>
          </div>
        </div>
        ` : ''}
        
        <div class="footer">
          <div class="signature">
            <p>DISERAHKAN</p>
            <div class="signature-line">(${buktiTukarData.supplier_name})</div>
          </div>
          <div class="signature">
            <p>DITERIMA</p>
            <div class="signature-line">(${buktiTukarData.processed_by || '...........................'})</div>
          </div>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  // Print Voucher Pembayaran function - sesuai template
  const printVoucherPembayaran = (invoice) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print.');
      return;
    }
    
    const now = new Date();
    const tanggalStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timestampStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + now.toLocaleTimeString('id-ID');
    const subtotal = invoice.subtotal || invoice.total_amount || 0;
    const ppnAmount = invoice.ppn_amount || 0;
    const pphAmount = invoice.pph_amount || 0;
    const adminBank = invoice.admin_bank || 0;
    const totalInvoice = invoice.total_amount || 0;
    const nilaiDibayarkan = totalInvoice - pphAmount - adminBank;
    const hasPpn = invoice.has_ppn || ppnAmount > 0;
    const pphLabel = invoice.pph_type ? `${invoice.pph_type} (${invoice.pph_percentage || 0}%)` : '0';
    const bankInfo = invoice.supplier_data ? `${invoice.supplier_data.nama_bank || '-'} - ${invoice.supplier_data.nomor_rekening || '-'}` : '-';
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Voucher Pembayaran - ${invoice.invoice_number}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 25px 30px; font-size: 9pt; color: #000; }
          h1 { text-align: center; font-size: 14pt; font-weight: bold; text-decoration: underline; margin: 0 0 20px 0; }
          .top-info { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 9pt; }
          .top-info span.label { font-weight: bold; }
          .separator { border-top: 3px solid #000; margin: 10px 0; }
          .mid-info { margin-bottom: 15px; font-size: 9pt; }
          .mid-info-row { display: flex; justify-content: space-between; margin-bottom: 3px; }
          .mid-info-row span.label { font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 9pt; }
          th, td { border: 1px solid #000; padding: 6px 8px; vertical-align: top; text-align: left; }
          th { font-weight: bold; text-align: left; }
          .col-keterangan { width: 65%; }
          .col-realisasi { width: 35%; }
          .sig-container { display: flex; justify-content: space-between; margin-top: 25px; }
          .sig-box { width: 18%; border: 1px solid #000; padding: 8px; text-align: center; min-height: 80px; display: flex; flex-direction: column; justify-content: space-between; }
          .sig-box .sig-title { font-weight: bold; font-style: italic; font-size: 8pt; }
          .sig-box .sig-name { font-style: italic; font-size: 8pt; border-top: 1px solid #000; padding-top: 3px; margin-top: auto; }
          .footer-info { margin-top: 15px; font-size: 7pt; color: #555; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <h1>VOUCHER PEMBAYARAN</h1>
        
        <div class="top-info">
          <div>
            <span class="label">Jenis Voucher:</span> &nbsp; PEMBAYARAN SUPPLIER
          </div>
          <div>
            <span class="label">No. Voucher:</span> &nbsp; -<br>
            <span class="label">Tanggal:</span> &nbsp; ${tanggalStr}
          </div>
        </div>
        
        <div class="separator"></div>
        
        <div class="mid-info">
          <div class="mid-info-row">
            <div><span class="label">Pembebanan Kepada:</span> ${invoice.company_name || '-'}</div>
            <div><span class="label">Bank-No.Rek:</span> &nbsp; ${bankInfo}</div>
          </div>
          <div><strong>Dibayar Kepada:</strong> ${invoice.supplier_name || '-'}</div>
        </div>
        
        <table>
          <thead>
            <tr>
              <th class="col-keterangan">Keterangan</th>
              <th class="col-realisasi">Realisasi (Rp)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Deskripsi Pembayaran:</strong><br>
                Invoice ${invoice.invoice_number}${invoice.po_number ? ' (PO: ' + invoice.po_number + ')' : ''}<br><br>
                <strong>Tujuan Transaksi:</strong><br>
                Pembayaran supplier ${invoice.supplier_name || ''}
              </td>
              <td>Rp ${subtotal.toLocaleString('id-ID')}</td>
            </tr>
            <tr>
              <td><strong>PPn Masukan:</strong> &nbsp; ${hasPpn ? '[v] Ada PPn (' + (invoice.ppn_percentage || 11) + '%)' : '[ ] Ada PPn'}</td>
              <td>Rp ${ppnAmount.toLocaleString('id-ID')}</td>
            </tr>
            <tr>
              <td><strong>Potongan PPh 21/23/4(2):</strong> &nbsp; ${pphLabel}</td>
              <td>Rp ${pphAmount.toLocaleString('id-ID')}</td>
            </tr>
            ${adminBank > 0 ? `
            <tr>
              <td><strong>Admin Bank</strong></td>
              <td>Rp ${adminBank.toLocaleString('id-ID')}</td>
            </tr>
            ` : ''}
            <tr>
              <td><strong>Selisih Pembelanjaan</strong></td>
              <td></td>
            </tr>
            <tr>
              <td><strong>Total Tagihan</strong></td>
              <td><strong>Rp ${nilaiDibayarkan.toLocaleString('id-ID')}</strong></td>
            </tr>
          </tbody>
        </table>
        
        <div class="sig-container">
          <div class="sig-box">
            <div class="sig-title">Dibukukan Oleh</div>
            <div class="sig-name">______________</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Dibayar Oleh</div>
            <div class="sig-name">${invoice.submitted_to_payment_by_name || '______________'}</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Diperiksa Oleh</div>
            <div class="sig-name">Manager/Spv Dept</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Diserahkan Oleh</div>
            <div class="sig-name">______________</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Diterima Oleh</div>
            <div class="sig-name">______________</div>
          </div>
        </div>
        
        <div class="footer-info">
          ${timestampStr}<br>
          Dokumen ini dibentuk secara otomatis
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { name: '', satuan: 'pcs', quantity: 1, quantity_display: '1', unit_price: 0, unit_price_display: '', delivery_date: '' }]
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    if (field === 'name') {
      newItems[index][field] = value.toUpperCase();
    } else if (field === 'delivery_date' || field === 'satuan') {
      newItems[index][field] = value;
    } else if (field === 'quantity') {
      const numValue = parseFormattedNumber(value);
      newItems[index].quantity = Math.max(1, numValue);
      newItems[index].quantity_display = formatNumber(Math.max(1, numValue));
    } else if (field === 'unit_price') {
      const numValue = parseFormattedNumber(value);
      newItems[index].unit_price = numValue;
      newItems[index].unit_price_display = formatNumber(numValue);
    }
    setFormData({ ...formData, items: newItems });
  };

  const handleAddAddress = () => {
    setFormData({
      ...formData,
      alamat_pengiriman: [...formData.alamat_pengiriman, '']
    });
  };

  const handleRemoveAddress = (index) => {
    const newAddresses = formData.alamat_pengiriman.filter((_, i) => i !== index);
    setFormData({ ...formData, alamat_pengiriman: newAddresses });
  };

  const handleAddressChange = (index, value) => {
    const newAddresses = [...formData.alamat_pengiriman];
    newAddresses[index] = value.toUpperCase();
    setFormData({ ...formData, alamat_pengiriman: newAddresses });
  };

  const handleSupplierChange = (supplierId) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    setFormData({ 
      ...formData, 
      supplier_id: supplierId,
      email_supplier: supplier?.email?.toLowerCase() || '',
      nomor_wa_supplier: supplier?.nomor_wa || ''
    });
  };

  const resetForm = () => {
    setFormData(initialFormState);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    
    if (!formData.invoice_number.trim()) {
      toast.error('Masukkan nomor invoice');
      return;
    }
    if (!formData.supplier_id) {
      toast.error('Pilih supplier terlebih dahulu');
      return;
    }
    if (!formData.company_id) {
      toast.error('Pilih perusahaan tujuan terlebih dahulu');
      return;
    }
    if (!invoiceDate) {
      toast.error('Pilih tanggal invoice');
      return;
    }
    
    const validAddresses = formData.alamat_pengiriman.filter(addr => addr.trim() !== '');
    if (validAddresses.length === 0) {
      toast.error('Masukkan minimal satu alamat pengiriman');
      return;
    }

    try {
      const submitData = {
        ...formData,
        invoice_number: formData.invoice_number.trim().toUpperCase(),
        invoice_date: format(invoiceDate, 'yyyy-MM-dd'),
        alamat_pengiriman: validAddresses,
        items: formData.items.map(item => ({
          name: item.name,
          satuan: item.satuan,
          quantity: item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }))
      };
      delete submitData.unit_price_display;
      await axios.post(`${API_URL}/invoices-full`, submitData);
      toast.success('Invoice berhasil dibuat!');
      setShowCreate(false);
      resetForm();
      setInvoiceDate(null);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat invoice');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    
    if (!selectedInvoice) return;
    
    const validAddresses = formData.alamat_pengiriman.filter(addr => addr.trim() !== '');
    if (validAddresses.length === 0) {
      toast.error('Masukkan minimal satu alamat pengiriman');
      return;
    }

    try {
      const submitData = {
        ...formData,
        alamat_pengiriman: validAddresses,
        items: formData.items.map(item => ({
          name: item.name,
          satuan: item.satuan,
          quantity: item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }))
      };
      delete submitData.unit_price_display;
      await axios.put(`${API_URL}/invoices-full/${selectedInvoice.id}`, submitData);
      toast.success('Invoice berhasil diupdate!');
      setShowEdit(false);
      resetForm();
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal update invoice');
    }
  };

  const openEdit = (invoice) => {
    setSelectedInvoice(invoice);
    setFormData({
      supplier_id: invoice.supplier_id || '',
      company_id: invoice.company_id || '',
      email_supplier: invoice.email_supplier || invoice.supplier_data?.email || '',
      nomor_wa_supplier: invoice.nomor_wa_supplier || invoice.supplier_data?.nomor_wa || '',
      alamat_pengiriman: invoice.alamat_pengiriman || [''],
      termin_pembayaran: invoice.termin_pembayaran || 7,
      jenis_pengiriman: invoice.jenis_pengiriman || 'full',
      items: (invoice.items || []).map(item => ({
        name: item.name || '',
        satuan: item.satuan || 'pcs',
        quantity: item.quantity || 1,
        quantity_display: formatNumber(item.quantity || 1),
        unit_price: item.unit_price || 0,
        unit_price_display: formatNumber(item.unit_price || 0),
        delivery_date: item.delivery_date || ''
      })),
      has_ppn: invoice.has_ppn || false,
      ppn_percentage: invoice.ppn_percentage || 11,
      pph_type: invoice.pph_type || '',
      pph_percentage: invoice.pph_percentage || 0,
      admin_bank: invoice.admin_bank || 0,
      notes: invoice.notes || ''
    });
    setShowEdit(true);
  };

  const handleSubmit = async (invoiceId) => {
    try {
      await axios.patch(`${API_URL}/invoices-full/${invoiceId}/submit`);
      toast.success('Invoice berhasil disubmit!');
      fetchInvoices();
    } catch (error) {
      toast.error('Gagal submit invoice');
    }
  };

  const handlePrint = (invoice) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print PDF.');
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${invoice.invoice_number}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Calibri:wght@400;700&display=swap');
          body { font-family: Calibri, 'Segoe UI', Tahoma, sans-serif; padding: 20px; text-transform: uppercase; font-size: 10pt; }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #ea580c; padding-bottom: 15px; }
          .header h1 { margin: 0; color: #ea580c; font-size: 16pt; font-weight: bold; }
          .header h2 { margin: 8px 0 0 0; color: #334155; font-size: 14pt; font-weight: bold; }
          .inv-info { display: flex; justify-content: space-between; margin-bottom: 15px; }
          .inv-info div { width: 48%; }
          .inv-info p { margin: 4px 0; font-size: 10pt; }
          .inv-info strong { font-size: 11pt; }
          .section { margin-bottom: 15px; }
          .section-title { font-weight: bold; background: #fff7ed; padding: 6px 8px; margin-bottom: 8px; font-size: 11pt; color: #ea580c; }
          .section p { font-size: 10pt; margin: 3px 0; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
          th { border: 1px solid #fed7aa; padding: 6px 8px; text-align: left; background: #fff7ed; font-size: 11pt; font-weight: bold; }
          td { border: 1px solid #fed7aa; padding: 6px 8px; text-align: left; font-size: 10pt; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-section { background: #fff7ed; padding: 12px; border-radius: 6px; border: 1px solid #fed7aa; }
          .total-row { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 10pt; }
          .total-row strong { font-size: 11pt; }
          .total-final { font-size: 12pt; font-weight: bold; color: #ea580c; border-top: 2px solid #ea580c; padding-top: 8px; margin-top: 8px; }
          .footer { margin-top: 40px; display: flex; justify-content: space-around; }
          .signature { width: 160px; text-align: center; }
          .signature p { margin-bottom: 50px; font-weight: bold; font-size: 11pt; }
          .signature-line { border-top: 1px solid #000; padding-top: 4px; font-size: 10pt; }
          .lowercase { text-transform: lowercase; }
          .normal-case { text-transform: none; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>INVOICE</h1>
          <h2>${(invoice.company_name || '-').toUpperCase()}</h2>
        </div>
        
        <div class="inv-info">
          <div>
            <p><strong>NO. INVOICE:</strong> ${invoice.invoice_number}</p>
            <p><strong>TANGGAL:</strong> ${new Date(invoice.invoice_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</p>
            <p><strong>TERMIN:</strong> ${invoice.termin_pembayaran || '-'} HARI</p>
            <p><strong>JENIS PENGIRIMAN:</strong> ${invoice.jenis_pengiriman === 'full' ? 'FULL (SEKALIGUS)' : 'PARTIAL (BERTAHAP)'}</p>
          </div>
          <div>
            <p><strong>SUPPLIER:</strong> ${(invoice.supplier_name || '').toUpperCase()}</p>
            <p><strong>EMAIL:</strong> <span class="lowercase">${invoice.email_supplier || invoice.supplier_data?.email || '-'}</span></p>
            <p><strong>NO. WA:</strong> ${invoice.nomor_wa_supplier || invoice.supplier_data?.nomor_wa || '-'}</p>
          </div>
        </div>
        
        <div class="section">
          <div class="section-title">ALAMAT PENGIRIMAN</div>
          ${(invoice.alamat_pengiriman || []).map((addr, i) => `<p>${i + 1}. ${addr.toUpperCase()}</p>`).join('')}
        </div>
        
        <div class="section">
          <div class="section-title">DAFTAR ITEMS</div>
          <table>
            <thead>
              <tr>
                <th class="text-center" style="width: 40px;">NO</th>
                <th>NAMA ITEM</th>
                <th class="text-center" style="width: 70px;">SATUAN</th>
                <th class="text-center" style="width: 80px;">QTY</th>
                <th class="text-right" style="width: 120px;">HARGA SATUAN</th>
                <th class="text-right" style="width: 120px;">JUMLAH</th>
                ${invoice.jenis_pengiriman === 'partial' ? '<th style="width: 100px;">TGL KIRIM</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${(invoice.items || []).map((item, i) => `
                <tr>
                  <td class="text-center">${i + 1}</td>
                  <td>${(item.name || '').toUpperCase()}</td>
                  <td class="text-center">${(item.satuan || 'PCS').toUpperCase()}</td>
                  <td class="text-center normal-case">${(item.quantity || 0).toLocaleString('id-ID')}</td>
                  <td class="text-right normal-case">Rp ${(item.unit_price || 0).toLocaleString('id-ID')}</td>
                  <td class="text-right normal-case">Rp ${((item.quantity || 0) * (item.unit_price || 0)).toLocaleString('id-ID')}</td>
                  ${invoice.jenis_pengiriman === 'partial' ? `<td class="text-center">${item.delivery_date ? new Date(item.delivery_date).toLocaleDateString('id-ID') : '-'}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="total-section">
          <div class="total-row">
            <strong>SUBTOTAL</strong>
            <span class="normal-case">Rp ${(invoice.subtotal || invoice.total_amount).toLocaleString('id-ID')}</span>
          </div>
          ${invoice.has_ppn ? `
            <div class="total-row">
              <strong>PPN (${invoice.ppn_percentage}%)</strong>
              <span class="normal-case">Rp ${(invoice.ppn_amount || 0).toLocaleString('id-ID')}</span>
            </div>
          ` : ''}
          <div class="total-row total-final">
            <span>TOTAL INVOICE</span>
            <span class="normal-case">Rp ${(invoice.total_amount || 0).toLocaleString('id-ID')}</span>
          </div>
        </div>
        
        ${invoice.notes ? `
          <div class="section">
            <div class="section-title">CATATAN</div>
            <p>${invoice.notes.toUpperCase()}</p>
          </div>
        ` : ''}
        
        <div class="footer">
          <div class="signature">
            <p>DIBUAT OLEH:</p>
            <div class="signature-line">${(invoice.created_by_name || '').toUpperCase()}</div>
          </div>
          <div class="signature">
            <p>DIKETAHUI OLEH:</p>
            <div class="signature-line">________________</div>
          </div>
          <div class="signature">
            <p>DISETUJUI OLEH:</p>
            <div class="signature-line">________________</div>
          </div>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  // Calculations
  const subtotal = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  const ppnAmount = formData.has_ppn ? subtotal * (formData.ppn_percentage / 100) : 0;
  const pphAmount = (formData.pph_type && formData.pph_percentage > 0) ? subtotal * (formData.pph_percentage / 100) : 0;
  const totalAmount = subtotal + ppnAmount;
  const adminBank = parseFloat(formData.admin_bank) || 0;
  const nilaiDibayarkan = totalAmount - pphAmount - adminBank;

  // Form component (reusable for create and edit)
  const renderForm = (isEdit = false) => (
    <form onSubmit={isEdit ? handleEdit : handleCreate} className="space-y-4">
      {/* Invoice Number & Date */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Nomor Invoice *</Label>
          {isEdit ? (
            <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-slate-50">
              <span className="text-sm font-mono">{selectedInvoice?.invoice_number}</span>
            </div>
          ) : (
            <Input
              value={formData.invoice_number}
              onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value.toUpperCase() })}
              placeholder="MASUKKAN NOMOR INVOICE"
              style={{ textTransform: 'uppercase' }}
              className="font-mono"
              required
            />
          )}
          <p className="text-xs text-slate-500">{isEdit ? 'Nomor Invoice tidak dapat diubah' : 'Masukkan nomor invoice secara manual'}</p>
        </div>
        <div className="space-y-2">
          <Label>Tanggal Invoice *</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-start text-left font-normal"
                data-testid="invoice-date-picker"
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {invoiceDate ? format(invoiceDate, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal invoice'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={invoiceDate}
                onSelect={setInvoiceDate}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <p className="text-xs text-slate-500">Pilih tanggal invoice secara manual</p>
        </div>
      </div>

      {/* Supplier Selection */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Supplier *</Label>
          <Select 
            value={formData.supplier_id} 
            onValueChange={handleSupplierChange}
          >
            <SelectTrigger data-testid="supplier-select">
              <SelectValue placeholder="Pilih Supplier" />
            </SelectTrigger>
            <SelectContent>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.nama_supplier}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Email Supplier</Label>
          <Input
            type="email"
            value={formData.email_supplier}
            onChange={(e) => setFormData({ ...formData, email_supplier: e.target.value.toLowerCase() })}
            placeholder="email@supplier.com"
            style={{ textTransform: 'lowercase' }}
          />
        </div>
      </div>

      {/* WhatsApp Number */}
      <div className="space-y-2">
        <Label>Nomor WhatsApp Supplier</Label>
        <Input
          type="tel"
          value={formData.nomor_wa_supplier}
          onChange={(e) => setFormData({ ...formData, nomor_wa_supplier: e.target.value.replace(/[^0-9]/g, '') })}
          placeholder="6281234567890"
        />
      </div>

      {/* Company Selection */}
      <div className="space-y-2">
        <Label>Ditujukan untuk (Perusahaan) *</Label>
        <Select 
          value={formData.company_id} 
          onValueChange={(value) => setFormData({ ...formData, company_id: value })}
        >
          <SelectTrigger data-testid="company-select">
            <SelectValue placeholder="Pilih Perusahaan Tujuan" />
          </SelectTrigger>
          <SelectContent>
            {companies.map((company) => (
              <SelectItem key={company.id} value={company.id}>
                {company.nama_perusahaan}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Alamat Pengiriman */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Alamat Pengiriman *</Label>
          <Button type="button" size="sm" variant="outline" onClick={handleAddAddress}>
            <Plus className="h-4 w-4 mr-1" /> Tambah Alamat
          </Button>
        </div>
        {formData.alamat_pengiriman.map((address, index) => (
          <div key={index} className="flex gap-2">
            <textarea
              className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase"
              value={address}
              onChange={(e) => handleAddressChange(index, e.target.value)}
              placeholder={`ALAMAT PENGIRIMAN ${index + 1}`}
              required={index === 0}
            />
            {formData.alamat_pengiriman.length > 1 && (
              <Button type="button" variant="destructive" size="sm" onClick={() => handleRemoveAddress(index)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
      </div>

      {/* Termin & Jenis Pengiriman */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Termin Pembayaran *</Label>
          <Select 
            value={formData.termin_pembayaran.toString()} 
            onValueChange={(value) => setFormData({ ...formData, termin_pembayaran: parseInt(value) })}
          >
            <SelectTrigger data-testid="termin-select">
              <SelectValue placeholder="Pilih Termin" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 Hari</SelectItem>
              <SelectItem value="14">14 Hari</SelectItem>
              <SelectItem value="20">20 Hari</SelectItem>
              <SelectItem value="30">30 Hari</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Jenis Pengiriman *</Label>
          <Select 
            value={formData.jenis_pengiriman} 
            onValueChange={(value) => setFormData({ ...formData, jenis_pengiriman: value })}
          >
            <SelectTrigger data-testid="delivery-type-select">
              <SelectValue placeholder="Pilih Jenis Pengiriman" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full">Full (Sekaligus)</SelectItem>
              <SelectItem value="partial">Partial (Bertahap)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Items *</Label>
          <Button type="button" size="sm" onClick={handleAddItem} data-testid="add-item-button">
            <Plus className="h-4 w-4 mr-1" /> Tambah Item
          </Button>
        </div>
        <div className="border rounded-lg p-3 space-y-3">
          {formData.items.map((item, index) => (
            <div key={index} className="space-y-2 pb-3 border-b last:border-b-0 last:pb-0">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5">
                  <Label className="text-xs">Nama Item</Label>
                  <Input
                    value={item.name}
                    onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                    placeholder="NAMA ITEM"
                    style={{ textTransform: 'uppercase' }}
                    required
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Satuan</Label>
                  <Select 
                    value={item.satuan || 'pcs'} 
                    onValueChange={(value) => handleItemChange(index, 'satuan', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Satuan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pcs">Pcs</SelectItem>
                      <SelectItem value="unit">Unit</SelectItem>
                      <SelectItem value="box">Box</SelectItem>
                      <SelectItem value="pack">Pack</SelectItem>
                      <SelectItem value="set">Set</SelectItem>
                      <SelectItem value="lusin">Lusin</SelectItem>
                      <SelectItem value="kg">Kg</SelectItem>
                      <SelectItem value="gram">Gram</SelectItem>
                      <SelectItem value="liter">Liter</SelectItem>
                      <SelectItem value="meter">Meter</SelectItem>
                      <SelectItem value="roll">Roll</SelectItem>
                      <SelectItem value="rim">Rim</SelectItem>
                      <SelectItem value="lembar">Lembar</SelectItem>
                      <SelectItem value="karton">Karton</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Qty</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={item.quantity_display || formatNumber(item.quantity)}
                    onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                    required
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Harga (Rp)</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={item.unit_price_display || formatNumber(item.unit_price)}
                    onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                    placeholder="0"
                    required
                  />
                </div>
                <div className="col-span-1">
                  {formData.items.length > 1 && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => handleRemoveItem(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              {formData.jenis_pengiriman === 'partial' && (
                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Tanggal Kirim:</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-[200px] justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {item.delivery_date ? format(new Date(item.delivery_date), 'dd MMM yyyy', { locale: id }) : 'Pilih tanggal'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={item.delivery_date ? new Date(item.delivery_date) : undefined}
                        onSelect={(date) => handleItemChange(index, 'delivery_date', date ? format(date, 'yyyy-MM-dd') : '')}
                        disabled={(date) => date < new Date()}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* PPn Option */}
      <div className="space-y-3 border rounded-lg p-4 bg-slate-50">
        <div className="flex items-center space-x-2">
          <Checkbox 
            id={isEdit ? "edit_has_ppn" : "has_ppn"}
            checked={formData.has_ppn}
            onCheckedChange={(checked) => setFormData({ ...formData, has_ppn: checked })}
            data-testid="ppn-checkbox"
          />
          <Label htmlFor={isEdit ? "edit_has_ppn" : "has_ppn"} className="cursor-pointer">Tambahkan PPn (Pajak Pertambahan Nilai)</Label>
        </div>
        {formData.has_ppn && (
          <div className="space-y-2 pl-6">
            <Label htmlFor={isEdit ? "edit_ppn_percentage" : "ppn_percentage"}>Persentase PPn (%)</Label>
            <Input
              id={isEdit ? "edit_ppn_percentage" : "ppn_percentage"}
              type="number"
              value={formData.ppn_percentage}
              onChange={(e) => setFormData({ ...formData, ppn_percentage: parseFloat(e.target.value) || 0 })}
              min="0"
              max="100"
              step="0.1"
              className="w-32"
              data-testid="ppn-percentage-input"
            />
          </div>
        )}
      </div>

      {/* PPh Section */}
      <div className="space-y-2 border rounded-lg p-4 bg-rose-50">
        <div className="flex items-center gap-2">
          <Checkbox
            id={isEdit ? "edit_has_pph" : "has_pph"}
            checked={formData.pph_type !== '' && formData.pph_type !== null}
            onCheckedChange={(checked) => setFormData({ ...formData, pph_type: checked ? 'PPh23' : '', pph_percentage: checked ? 2 : 0 })}
          />
          <Label htmlFor={isEdit ? "edit_has_pph" : "has_pph"} className="cursor-pointer text-rose-700 font-medium">Potongan PPh (Pajak Penghasilan)</Label>
        </div>
        {formData.pph_type && (
          <div className="space-y-3 pl-6">
            <div className="space-y-2">
              <Label htmlFor={isEdit ? "edit_pph_type" : "pph_type"}>Jenis PPh</Label>
              <Select
                value={formData.pph_type}
                onValueChange={(value) => {
                  let defaultPercentage = 0;
                  if (value === 'PPh21') defaultPercentage = 5;
                  else if (value === 'PPh23') defaultPercentage = 2;
                  else if (value === 'PPh4(2)') defaultPercentage = 10;
                  setFormData({ ...formData, pph_type: value, pph_percentage: defaultPercentage });
                }}
              >
                <SelectTrigger className="w-48" data-testid="pph-type-select">
                  <SelectValue placeholder="Pilih jenis PPh" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PPh21">PPh 21 (Tenaga Kerja)</SelectItem>
                  <SelectItem value="PPh23">PPh 23 (Jasa/Sewa)</SelectItem>
                  <SelectItem value="PPh4(2)">PPh 4 ayat 2 (Final)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={isEdit ? "edit_pph_percentage" : "pph_percentage"}>Persentase PPh (%)</Label>
              <Input
                id={isEdit ? "edit_pph_percentage" : "pph_percentage"}
                type="number"
                value={formData.pph_percentage}
                onChange={(e) => setFormData({ ...formData, pph_percentage: parseFloat(e.target.value) || 0 })}
                min="0"
                max="100"
                step="0.1"
                className="w-32"
                data-testid="pph-percentage-input"
              />
              <p className="text-xs text-rose-600">* PPh dihitung dari nilai sebelum PPN (Subtotal)</p>
            </div>
          </div>
        )}
      </div>

      {/* Admin Bank Section */}
      <div className="space-y-2 border rounded-lg p-4 bg-blue-50">
        <Label htmlFor={isEdit ? "edit_admin_bank" : "admin_bank"} className="text-blue-700 font-medium">Admin Bank (Rp)</Label>
        <Input
          id={isEdit ? "edit_admin_bank" : "admin_bank"}
          type="number"
          value={formData.admin_bank}
          onChange={(e) => setFormData({ ...formData, admin_bank: parseFloat(e.target.value) || 0 })}
          min="0"
          step="1000"
          className="w-48"
          placeholder="0"
          data-testid="admin-bank-input"
        />
        <p className="text-xs text-blue-600">* Biaya admin bank yang dipotong dari pembayaran</p>
      </div>

      {/* Calculation Summary */}
      <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg space-y-2">
        <div className="flex justify-between text-sm">
          <span>Subtotal</span>
          <span className="font-mono">Rp {subtotal.toLocaleString('id-ID')}</span>
        </div>
        {formData.has_ppn && (
          <div className="flex justify-between text-sm">
            <span>PPn ({formData.ppn_percentage}%)</span>
            <span className="font-mono">Rp {ppnAmount.toLocaleString('id-ID')}</span>
          </div>
        )}
        {formData.pph_type && pphAmount > 0 && (
          <div className="flex justify-between text-sm text-rose-600">
            <span>{formData.pph_type} ({formData.pph_percentage}%) - dari Subtotal</span>
            <span className="font-mono">- Rp {pphAmount.toLocaleString('id-ID')}</span>
          </div>
        )}
        {adminBank > 0 && (
          <div className="flex justify-between text-sm text-blue-600">
            <span>Admin Bank</span>
            <span className="font-mono">- Rp {adminBank.toLocaleString('id-ID')}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-lg border-t pt-2">
          <span>Total Invoice</span>
          <span className="font-mono text-orange-600">Rp {totalAmount.toLocaleString('id-ID')}</span>
        </div>
        {(pphAmount > 0 || adminBank > 0) && (
          <div className="flex justify-between text-sm text-emerald-600 border-t pt-2">
            <span>Nilai Dibayarkan (setelah potongan)</span>
            <span className="font-mono font-bold">Rp {nilaiDibayarkan.toLocaleString('id-ID')}</span>
          </div>
        )}
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor={isEdit ? "edit_notes" : "notes"}>Catatan (Optional)</Label>
        <textarea
          id={isEdit ? "edit_notes" : "notes"}
          className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value.toUpperCase() })}
          placeholder="TAMBAHKAN CATATAN JIKA DIPERLUKAN..."
        />
      </div>

      <Button type="submit" className="w-full bg-orange-600 hover:bg-orange-700" data-testid={isEdit ? "update-invoice-button" : "submit-invoice-button"}>
        {isEdit ? 'Update Invoice' : 'Buat Invoice'}
      </Button>
    </form>
  );

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6" data-testid="invoices-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Invoices</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchInvoices} data-testid="refresh-invoice-button">
              <RefreshCw className="mr-2 h-4 w-4" /> Refresh
            </Button>
            {['purchasing', 'gudang', 'admin'].includes(user?.role) && (
              <Dialog open={showCreate} onOpenChange={(open) => { setShowCreate(open); if (!open) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button data-testid="create-invoice-button" className="bg-orange-600 hover:bg-orange-700">
                    <Plus className="mr-2 h-4 w-4" /> Buat Invoice Baru
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Buat Invoice Baru</DialogTitle>
                    <p className="text-sm text-slate-600">Isi form untuk membuat Invoice baru</p>
                  </DialogHeader>
                  {renderForm(false)}
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Daftar Invoices</CardTitle>
            {user?.role === 'admin' && (
              <AdminBulkActions collectionType="invoices_full" collectionLabel="Invoice" onRefresh={fetchInvoices} />
            )}
          </CardHeader>
          <CardContent>
            {invoices.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Invoice Number</th>
                      <th 
                        className="px-4 py-3 text-sm font-semibold cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort('invoice_date')}
                      >
                        <div className="flex items-center gap-1">
                          Tanggal <SortIcon field="invoice_date" />
                        </div>
                      </th>
                      <th 
                        className="px-4 py-3 text-sm font-semibold cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort('supplier_name')}
                      >
                        <div className="flex items-center gap-1">
                          Supplier <SortIcon field="supplier_name" />
                        </div>
                      </th>
                      <th 
                        className="px-4 py-3 text-sm font-semibold cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort('company_name')}
                      >
                        <div className="flex items-center gap-1">
                          Perusahaan <SortIcon field="company_name" />
                        </div>
                      </th>
                      <th className="px-4 py-3 text-sm font-semibold">Total</th>
                      <th 
                        className="px-4 py-3 text-sm font-semibold cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort('status')}
                      >
                        <div className="flex items-center gap-1">
                          Status <SortIcon field="status" />
                        </div>
                      </th>
                      <th className="px-4 py-3 text-sm font-semibold">Umur Hutang</th>
                      <th className="px-4 py-3 text-sm font-semibold">Submit dari PO</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getSortedInvoices().map((invoice) => {
                      const umurHari = getUmurHutang(invoice.invoice_date);
                      const umurBadge = getUmurBadge(umurHari);
                      return (
                      <tr key={invoice.id} className="border-b hover:bg-slate-50" data-testid={`invoice-row-${invoice.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{invoice.invoice_number}</td>
                        <td className="px-4 py-3 text-sm">{new Date(invoice.invoice_date).toLocaleDateString('id-ID')}</td>
                        <td className="px-4 py-3">{invoice.supplier_name}</td>
                        <td className="px-4 py-3">{invoice.company_name || '-'}</td>
                        <td className="px-4 py-3 font-mono">Rp {invoice.total_amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={invoice.status} /></td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs ${umurBadge.color}`} title={umurBadge.status}>
                            {umurBadge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {invoice.submitted_from_po_at ? (
                            <div className="space-y-0.5">
                              <div className="font-mono">{new Date(invoice.submitted_from_po_at).toLocaleDateString('id-ID')}</div>
                              <div className="text-slate-500">{new Date(invoice.submitted_from_po_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
                              <div className="text-slate-400 truncate max-w-[100px]" title={invoice.submitted_from_po_by_name}>{invoice.submitted_from_po_by_name}</div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedInvoice(invoice); setShowDetail(true); }}
                              data-testid={`view-invoice-${invoice.id}`}
                              title="Lihat Detail"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handlePrint(invoice)}
                              data-testid={`print-invoice-${invoice.id}`}
                              title="Print PDF"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                            {/* Print Voucher Pembayaran for AP and Approval */}
                            {['account_payable', 'approval', 'admin'].includes(user?.role) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-purple-400 text-purple-700 hover:bg-purple-50"
                                onClick={() => printVoucherPembayaran(invoice)}
                                data-testid={`print-voucher-${invoice.id}`}
                                title="Print Voucher Pembayaran"
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                            )}
                            {invoice.status === 'draft' && ['purchasing', 'gudang', 'admin'].includes(user?.role) && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openEdit(invoice)}
                                  data-testid={`edit-invoice-${invoice.id}`}
                                  title="Edit Invoice"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-indigo-600 hover:bg-indigo-700"
                                  onClick={() => handleSubmit(invoice.id)}
                                  data-testid={`submit-invoice-${invoice.id}`}
                                  title="Submit ke AP"
                                >
                                  <Send className="h-4 w-4 mr-1" />
                                  <span className="text-xs">Submit AP</span>
                                </Button>
                              </>
                            )}
                            {/* Siap Proses button for AP users */}
                            {invoice.status === 'submitted' && ['account_payable', 'admin'].includes(user?.role) && (
                              <>
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                  onClick={() => openSiapProses(invoice)}
                                  data-testid={`siap-proses-${invoice.id}`}
                                  title="Siap Proses - Input PPh & Admin Bank"
                                >
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  <span className="text-xs">Siap Proses</span>
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-amber-600 hover:bg-amber-700 text-white"
                                  onClick={() => openTukarFaktur(invoice)}
                                  data-testid={`tukar-faktur-${invoice.id}`}
                                  title="Tukar Faktur"
                                >
                                  <span className="text-xs">Tukar Faktur</span>
                                </Button>
                              </>
                            )}
                            {/* Print Bukti Tukar for exchanged invoices */}
                            {invoice.tukar_faktur && (
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700 text-white"
                                onClick={() => handlePrintBuktiTukar(invoice.id)}
                                data-testid={`print-bukti-tukar-${invoice.id}`}
                                title="Print Bukti Tukar Faktur"
                              >
                                <Printer className="h-4 w-4 mr-1" />
                                <span className="text-xs">Bukti Tukar</span>
                              </Button>
                            )}
                            {/* Revert button for proses_bayar invoices */}
                            {['account_payable', 'approval', 'admin'].includes(user?.role) && ['proses_bayar'].includes(invoice.status) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-amber-400 text-amber-700 hover:bg-amber-50"
                                onClick={() => handleRevertInvoice(invoice.id)}
                                data-testid={`revert-invoice-${invoice.id}`}
                                title="Kembalikan ke Submitted"
                              >
                                <Undo2 className="h-4 w-4" />
                              </Button>
                            )}
                            {/* Admin Delete Button */}
                            {user?.role === 'admin' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => openDeleteDialog(invoice)}
                                data-testid={`delete-invoice-${invoice.id}`}
                                title="Hapus Invoice"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada invoice</p>
            )}
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={handleDelete}
          title="Hapus Invoice"
          description="Apakah Anda yakin ingin menghapus invoice ini? Tindakan ini tidak dapat dibatalkan dan akan dicatat dalam log penghapusan."
          itemName={itemToDelete ? `${itemToDelete.invoice_number} - ${itemToDelete.supplier_name} - Rp ${itemToDelete.total_amount?.toLocaleString('id-ID')}` : ''}
          loading={deleteLoading}
        />

        {/* Edit Dialog */}
        <Dialog open={showEdit} onOpenChange={(open) => { setShowEdit(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Invoice</DialogTitle>
              <p className="text-sm text-slate-600">Update data Invoice {selectedInvoice?.invoice_number}</p>
            </DialogHeader>
            {renderForm(true)}
          </DialogContent>
        </Dialog>

        {/* Detail Dialog */}
        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>Detail Invoice</span>
                {selectedInvoice && (
                  <Button size="sm" variant="outline" onClick={() => handlePrint(selectedInvoice)}>
                    <Printer className="h-4 w-4 mr-2" /> Print PDF
                  </Button>
                )}
              </DialogTitle>
            </DialogHeader>
            {selectedInvoice && (
              <div className="space-y-4" id="print-content">
                <WorkflowStepper currentStatus={selectedInvoice.status} />
                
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
                    <p className="text-sm text-slate-600">Email Supplier</p>
                    <p className="font-semibold">{selectedInvoice.email_supplier || selectedInvoice.supplier_data?.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Ditujukan untuk</p>
                    <p className="font-semibold">{selectedInvoice.company_name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Termin Pembayaran</p>
                    <p className="font-semibold">{selectedInvoice.termin_pembayaran ? `${selectedInvoice.termin_pembayaran} Hari` : '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Jenis Pengiriman</p>
                    <p className="font-semibold capitalize">{selectedInvoice.jenis_pengiriman === 'full' ? 'Full (Sekaligus)' : 'Partial (Bertahap)'}</p>
                  </div>
                </div>

                {selectedInvoice.alamat_pengiriman && selectedInvoice.alamat_pengiriman.length > 0 && (
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Alamat Pengiriman</p>
                    {selectedInvoice.alamat_pengiriman.map((addr, idx) => (
                      <p key={idx} className="text-sm bg-slate-50 p-2 rounded mb-1">{addr}</p>
                    ))}
                  </div>
                )}

                <div>
                  <p className="text-sm text-slate-600 mb-2">Items</p>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    {selectedInvoice.items.map((item, index) => (
                      <div key={index} className="flex justify-between items-center border-b pb-2 last:border-b-0">
                        <div>
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-sm text-slate-600">
                            {item.quantity} x Rp {(item.unit_price || 0).toLocaleString('id-ID')}
                            {item.delivery_date && ` | Kirim: ${new Date(item.delivery_date).toLocaleDateString('id-ID')}`}
                          </p>
                        </div>
                        <p className="font-mono font-semibold">Rp {((item.quantity || 0) * (item.unit_price || 0)).toLocaleString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Subtotal</span>
                    <span className="font-mono">Rp {(selectedInvoice.subtotal || selectedInvoice.total_amount).toLocaleString('id-ID')}</span>
                  </div>
                  {selectedInvoice.has_ppn && (
                    <div className="flex justify-between text-sm">
                      <span>PPn ({selectedInvoice.ppn_percentage}%)</span>
                      <span className="font-mono">Rp {(selectedInvoice.ppn_amount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-lg border-t pt-2">
                    <span>Total Invoice</span>
                    <span className="font-mono text-orange-600">Rp {(selectedInvoice.total_amount || 0).toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {selectedInvoice.notes && (
                  <div>
                    <p className="text-sm text-slate-600">Catatan</p>
                    <p className="text-sm bg-slate-50 p-2 rounded">{selectedInvoice.notes}</p>
                  </div>
                )}

                <div className="flex justify-between text-sm text-slate-600 pt-2 border-t">
                  <span>Dibuat oleh: {selectedInvoice.created_by_name}</span>
                  <span>Status: <StatusBadge status={selectedInvoice.status} /></span>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Tukar Faktur Dialog */}
        <Dialog open={showTukarFaktur} onOpenChange={setShowTukarFaktur}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-amber-600">Tukar Faktur</DialogTitle>
              <p className="text-sm text-slate-600">Invoice akan dipindahkan ke Payment Request setelah tukar faktur</p>
            </DialogHeader>
            {tukarFakturInvoice && (
              <div className="space-y-4">
                <div className="bg-amber-50 p-3 rounded-lg border border-amber-200">
                  <p className="font-semibold">{tukarFakturInvoice.invoice_number}</p>
                  <p className="text-sm text-slate-600">{tukarFakturInvoice.supplier_name}</p>
                  <p className="text-sm font-mono">Rp {tukarFakturInvoice.total_amount?.toLocaleString('id-ID')}</p>
                </div>
                
                <div className="space-y-2">
                  <Label>Tanggal Tukar Faktur</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {tanggalTukar ? format(tanggalTukar, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={tanggalTukar}
                        onSelect={setTanggalTukar}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                
                <div className="space-y-2">
                  <Label>Catatan (Opsional)</Label>
                  <Input
                    value={catatanTukar}
                    onChange={(e) => setCatatanTukar(e.target.value.toUpperCase())}
                    placeholder="Masukkan catatan..."
                    data-testid="tukar-faktur-catatan"
                  />
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setShowTukarFaktur(false)}>
                    Batal
                  </Button>
                  <Button 
                    className="bg-amber-600 hover:bg-amber-700"
                    onClick={handleTukarFaktur}
                    disabled={tukarLoading}
                    data-testid="confirm-tukar-faktur"
                  >
                    {tukarLoading ? 'Memproses...' : 'Tukar Faktur'}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Bukti Tukar Faktur Dialog */}
        <Dialog open={showBuktiTukar} onOpenChange={setShowBuktiTukar}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span className="text-green-600">Bukti Tanda Terima Tukar Faktur</span>
                <Button size="sm" onClick={printBuktiTukarFaktur} data-testid="print-bukti-tukar-confirm">
                  <Printer className="h-4 w-4 mr-2" /> Print
                </Button>
              </DialogTitle>
            </DialogHeader>
            {buktiTukarData && (
              <div className="space-y-4">
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="font-bold text-lg text-green-700">{buktiTukarData.bukti_tukar_number}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500">No. Invoice</p>
                    <p className="font-semibold">{buktiTukarData.invoice_number}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Tanggal Tukar</p>
                    <p className="font-semibold">{new Date(buktiTukarData.tanggal_tukar).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Supplier</p>
                    <p className="font-semibold">{buktiTukarData.supplier_name}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Perusahaan</p>
                    <p className="font-semibold">{buktiTukarData.company_name}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Amount</p>
                    <p className="font-semibold font-mono">Rp {buktiTukarData.total_amount?.toLocaleString('id-ID')}</p>
                  </div>
                  {buktiTukarData.po_number && (
                    <div>
                      <p className="text-slate-500">No. PO</p>
                      <p className="font-semibold">{buktiTukarData.po_number}</p>
                    </div>
                  )}
                </div>
                
                {buktiTukarData.catatan && (
                  <div className="bg-slate-50 p-3 rounded">
                    <p className="text-sm text-slate-500">Catatan:</p>
                    <p className="text-sm">{buktiTukarData.catatan}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Siap Proses Dialog - AP input PPh & Admin Bank */}
        <Dialog open={showSiapProses} onOpenChange={setShowSiapProses}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Siap Proses - Input Potongan</DialogTitle>
              <p className="text-sm text-slate-600">Masukkan PPh dan Admin Bank sebelum memproses ke Payment Request</p>
            </DialogHeader>
            {siapProsesInvoice && (
              <div className="space-y-4">
                <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-200">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-slate-500">No. Invoice</p>
                      <p className="font-mono font-semibold">{siapProsesInvoice.invoice_number}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Supplier</p>
                      <p className="font-semibold">{siapProsesInvoice.supplier_name}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Total Invoice</p>
                      <p className="font-mono font-semibold text-lg">Rp {siapProsesInvoice.total_amount?.toLocaleString('id-ID')}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Subtotal (sebelum PPN)</p>
                      <p className="font-mono font-semibold">Rp {(siapProsesInvoice.subtotal || siapProsesInvoice.total_amount)?.toLocaleString('id-ID')}</p>
                    </div>
                  </div>
                </div>

                {/* PPh Section */}
                <div className="space-y-2 border rounded-lg p-4 bg-rose-50">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="siap-proses-has-pph"
                      checked={siapProsesPphType !== '' && siapProsesPphType !== null}
                      onCheckedChange={(checked) => {
                        setSiapProsesPphType(checked ? 'PPh23' : '');
                        setSiapProsesPphPercentage(checked ? 2 : 0);
                      }}
                    />
                    <Label htmlFor="siap-proses-has-pph" className="cursor-pointer text-rose-700 font-medium">Potongan PPh</Label>
                  </div>
                  {siapProsesPphType && (
                    <div className="space-y-3 pl-6">
                      <div className="space-y-2">
                        <Label>Jenis PPh</Label>
                        <Select
                          value={siapProsesPphType}
                          onValueChange={(value) => {
                            let defaultPct = 0;
                            if (value === 'PPh21') defaultPct = 5;
                            else if (value === 'PPh23') defaultPct = 2;
                            else if (value === 'PPh4(2)') defaultPct = 10;
                            setSiapProsesPphType(value);
                            setSiapProsesPphPercentage(defaultPct);
                          }}
                        >
                          <SelectTrigger className="w-48" data-testid="siap-proses-pph-type">
                            <SelectValue placeholder="Pilih jenis PPh" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PPh21">PPh 21</SelectItem>
                            <SelectItem value="PPh23">PPh 23</SelectItem>
                            <SelectItem value="PPh4(2)">PPh 4 ayat 2</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Persentase PPh (%)</Label>
                        <Input
                          type="number"
                          value={siapProsesPphPercentage}
                          onChange={(e) => setSiapProsesPphPercentage(parseFloat(e.target.value) || 0)}
                          min="0" max="100" step="0.1"
                          className="w-32"
                          data-testid="siap-proses-pph-pct"
                        />
                        <p className="text-xs text-rose-600">PPh = {siapProsesPphPercentage}% x Rp {(siapProsesInvoice.subtotal || siapProsesInvoice.total_amount)?.toLocaleString('id-ID')} = <strong>Rp {(((siapProsesInvoice.subtotal || siapProsesInvoice.total_amount) * siapProsesPphPercentage / 100) || 0).toLocaleString('id-ID')}</strong></p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Admin Bank Section */}
                <div className="space-y-2 border rounded-lg p-4 bg-blue-50">
                  <Label className="text-blue-700 font-medium">Admin Bank (Rp)</Label>
                  <Input
                    type="number"
                    value={siapProsesAdminBank}
                    onChange={(e) => setSiapProsesAdminBank(parseFloat(e.target.value) || 0)}
                    min="0" step="1000"
                    className="w-48"
                    placeholder="0"
                    data-testid="siap-proses-admin-bank"
                  />
                  <p className="text-xs text-blue-600">Biaya admin bank yang dipotong dari pembayaran</p>
                </div>

                {/* Summary */}
                {(siapProsesPphType || siapProsesAdminBank > 0) && (
                  <div className="bg-slate-50 border p-3 rounded-lg space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Total Invoice</span>
                      <span className="font-mono">Rp {siapProsesInvoice.total_amount?.toLocaleString('id-ID')}</span>
                    </div>
                    {siapProsesPphType && siapProsesPphPercentage > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>{siapProsesPphType} ({siapProsesPphPercentage}%)</span>
                        <span className="font-mono">- Rp {(((siapProsesInvoice.subtotal || siapProsesInvoice.total_amount) * siapProsesPphPercentage / 100) || 0).toLocaleString('id-ID')}</span>
                      </div>
                    )}
                    {siapProsesAdminBank > 0 && (
                      <div className="flex justify-between text-blue-600">
                        <span>Admin Bank</span>
                        <span className="font-mono">- Rp {siapProsesAdminBank.toLocaleString('id-ID')}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold border-t pt-1">
                      <span>Nilai Dibayarkan</span>
                      <span className="font-mono text-emerald-600">Rp {(siapProsesInvoice.total_amount - (((siapProsesInvoice.subtotal || siapProsesInvoice.total_amount) * (siapProsesPphPercentage || 0) / 100) || 0) - (siapProsesAdminBank || 0)).toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                )}

                <Button
                  onClick={handleSubmitToPayment}
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  disabled={siapProsesLoading}
                  data-testid="confirm-siap-proses-btn"
                >
                  {siapProsesLoading ? 'Memproses...' : 'Proses ke Payment Request'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
