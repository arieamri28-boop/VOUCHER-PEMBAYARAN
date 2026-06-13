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
import { Plus, Eye, Send, Trash2, Calendar as CalendarIcon, RefreshCw, Pencil, Printer, ArrowUpDown, ArrowUp, ArrowDown, Package, FileText, PackageCheck, Undo2 } from 'lucide-react';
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

// Helper function to update text to uppercase (except email)
const toUpperCaseExceptEmail = (field, value) => {
  if (field === 'email' || field === 'email_supplier') {
    return value.toLowerCase();
  }
  if (typeof value === 'string' && !field.includes('nomor') && !field.includes('quantity') && !field.includes('price')) {
    return value.toUpperCase();
  }
  return value;
};

export default function PurchaseOrders() {
  const { user } = useAuth();
  const [pos, setPos] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [selectedPO, setSelectedPO] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmType, setConfirmType] = useState(''); // diterima, diterima_adj, reject
  const [tanggalTerima, setTanggalTerima] = useState(null);
  const [alasanTidakSesuai, setAlasanTidakSesuai] = useState('');
  const [partialItems, setPartialItems] = useState([]); // For partial delivery checkbox
  const [showPartial, setShowPartial] = useState(false); // Partial delivery dialog
  const [showSubmitToAP, setShowSubmitToAP] = useState(false); // Submit to AP dialog
  const [showPrintOptions, setShowPrintOptions] = useState(false); // Print options dialog
  const [printPO, setPrintPO] = useState(null); // PO to print
  const [invoiceNumber, setInvoiceNumber] = useState(''); // Manual invoice number for submit to AP
  const [tanggalInvoice, setTanggalInvoice] = useState(null); // Manual invoice date
  const [alasanReject, setAlasanReject] = useState(''); // Reason for reject
  const [sortField, setSortField] = useState('po_date'); // Default sort by date
  const [sortDirection, setSortDirection] = useState('desc'); // desc = newest first
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const printRef = useRef(null);
  
  const today = new Date().toISOString().split('T')[0];
  
  const initialFormState = {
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
    notes: ''
  };
  
  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    fetchPOs();
    fetchSuppliers();
    fetchCompanies();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPOs = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/purchase-orders`);
      setPos(response.data);
    } catch (error) {
      console.error('Failed to fetch POs:', error);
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

  // Get sorted POs
  const getSortedPOs = () => {
    return [...pos].sort((a, b) => {
      let aVal, bVal;
      switch (sortField) {
        case 'po_date':
          aVal = new Date(a.po_date);
          bVal = new Date(b.po_date);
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
      <ArrowUp className="h-4 w-4 text-blue-600" /> : 
      <ArrowDown className="h-4 w-4 text-blue-600" />;
  };

  // Open partial delivery dialog
  const openPartialDialog = (po) => {
    setSelectedPO(po);
    // Initialize partial items with received status and original prices
    const items = (po.items || []).map((item, idx) => ({
      ...item,
      index: idx,
      original_qty: item.quantity,
      original_price: item.unit_price,
      received: po.received_items?.[idx]?.received || false,
      received_qty: po.received_items?.[idx]?.received_qty || item.quantity,
      received_price: po.received_items?.[idx]?.received_price || item.unit_price
    }));
    setPartialItems(items);
    setTanggalTerima(null);
    setShowPartial(true);
  };

  // Handle partial item checkbox change
  const handlePartialItemChange = (index, field, value) => {
    const newItems = [...partialItems];
    newItems[index][field] = value;
    setPartialItems(newItems);
  };

  // Check if all items are received (for auto-complete)
  const allItemsReceived = () => {
    return partialItems.length > 0 && partialItems.every(item => item.received);
  };

  // Check if any price or qty changed from original
  const hasAdjustments = () => {
    return partialItems.some(item => 
      item.received && (
        item.received_qty !== item.original_qty ||
        item.received_price !== item.original_price
      )
    );
  };

  // Confirm partial delivery
  const handleConfirmPartial = async () => {
    if (!tanggalTerima) {
      toast.error('Pilih tanggal terima barang');
      return;
    }

    const receivedItems = partialItems.filter(item => item.received);
    if (receivedItems.length === 0) {
      toast.error('Pilih minimal satu item yang diterima');
      return;
    }

    try {
      // Determine status: if all items received, mark as complete
      let status = 'diterima_partial';
      if (allItemsReceived()) {
        status = hasAdjustments() ? 'diterima_adj' : 'diterima';
      }

      const response = await axios.patch(`${API_URL}/purchase-orders/${selectedPO.id}/confirm`, {
        status: status,
        tanggal_terima: format(tanggalTerima, 'yyyy-MM-dd'),
        received_items: partialItems.map(item => ({
          ...item,
          unit_price: item.received_price || item.unit_price
        })),
        // For diterima_adj, also send updated items
        items: status === 'diterima_adj' ? receivedItems.map(item => ({
          name: item.name,
          satuan: item.satuan,
          quantity: item.received_qty,
          unit_price: item.received_price || item.unit_price,
          delivery_date: item.delivery_date
        })) : undefined,
        alasan_tidak_sesuai: hasAdjustments() ? 'QTY/HARGA TIDAK SESUAI PO' : undefined
      });
      
      if (status === 'diterima') {
        toast.success('Semua barang diterima sesuai PO');
      } else if (status === 'diterima_adj') {
        toast.success('Semua barang diterima dengan adjustment');
      } else {
        toast.success('Partial delivery berhasil disimpan');
      }
      
      // Print TTB for received items only
      if (receivedItems.length > 0) {
        const ttbData = { 
          ...response.data, 
          items: receivedItems.map(item => ({
            ...item,
            quantity: item.received_qty,
            unit_price: item.received_price || item.unit_price
          }))
        };
        printTandaTerimaPartial(ttbData);
      }
      
      setShowPartial(false);
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menyimpan partial delivery');
    }
  };

  // Submit partial to AP (create invoice)
  const handleSubmitToAP = async () => {
    if (!invoiceNumber.trim()) {
      toast.error('Masukkan nomor invoice');
      return;
    }

    if (!tanggalTerima) {
      toast.error('Pilih tanggal terima barang');
      return;
    }

    if (!tanggalInvoice) {
      toast.error('Pilih tanggal invoice');
      return;
    }

    const itemsToSubmit = partialItems.filter(item => item.received);
    if (itemsToSubmit.length === 0) {
      toast.error('Pilih minimal satu item untuk disubmit ke AP');
      return;
    }

    try {
      const response = await axios.post(`${API_URL}/purchase-orders/${selectedPO.id}/submit-to-ap`, {
        invoice_number: invoiceNumber.trim().toUpperCase(),
        tanggal_terima: format(tanggalTerima, 'yyyy-MM-dd'),
        tanggal_invoice: format(tanggalInvoice, 'yyyy-MM-dd'),
        items_to_submit: itemsToSubmit.map(item => ({
          name: item.name,
          satuan: item.satuan,
          quantity: item.received_qty || item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }))
      });
      
      toast.success(`Invoice ${response.data.invoice_number} berhasil dibuat dan dikirim ke AP`);
      setShowSubmitToAP(false);
      setShowPartial(false);
      setInvoiceNumber('');
      setTanggalInvoice(null);
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal submit ke AP');
    }
  };

  // Print Tanda Terima for partial items
  const printTandaTerimaPartial = (po) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir');
      return;
    }
    
    const pageHeight = 99; // 1/3 A4 in mm ≈ 99mm
    const systemDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Tanda Terima Barang - ${po.po_number}</title>
        <style>
          @page { size: A4; margin: 0; }
          body { font-family: Calibri, 'Segoe UI', sans-serif; padding: 10px; text-transform: uppercase; font-size: 9pt; margin: 0; height: ${pageHeight}mm; box-sizing: border-box; }
          .header { text-align: center; margin-bottom: 8px; border-bottom: 2px solid #16a34a; padding-bottom: 8px; }
          .header h1 { margin: 0; color: #16a34a; font-size: 14pt; }
          .header h2 { margin: 4px 0 0 0; font-size: 11pt; }
          .info { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 9pt; }
          .info p { margin: 2px 0; }
          .badge { display: inline-block; background: #fef3c7; color: #d97706; padding: 2px 8px; border-radius: 4px; font-size: 8pt; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 9pt; }
          th, td { border: 1px solid #d1d5db; padding: 4px 6px; text-align: left; }
          th { background: #f0fdf4; font-size: 9pt; }
          .total { background: #f0fdf4; padding: 6px; margin-bottom: 8px; text-align: right; font-weight: bold; }
          .footer { text-align: right; font-size: 8pt; color: #6b7280; position: absolute; bottom: 10px; right: 10px; }
          .lowercase { text-transform: lowercase; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>TANDA TERIMA BARANG (PARTIAL)</h1>
          <h2>${(po.company_name || '').toUpperCase()}</h2>
        </div>
        <div class="info">
          <div>
            <p><strong>NO. PO:</strong> ${po.po_number}</p>
            <p><strong>SUPPLIER:</strong> ${po.supplier_name}</p>
            <p><strong>TGL TERIMA:</strong> ${po.tanggal_terima ? new Date(po.tanggal_terima).toLocaleDateString('id-ID') : '-'}</p>
          </div>
          <div style="text-align: right;">
            <span class="badge">PARTIAL DELIVERY</span>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 30px;">NO</th>
              <th>NAMA ITEM</th>
              <th style="width: 60px;">SATUAN</th>
              <th style="width: 60px;">QTY TERIMA</th>
              <th style="width: 90px;">HARGA</th>
              <th style="width: 100px;">JUMLAH</th>
            </tr>
          </thead>
          <tbody>
            ${(po.items || []).map((item, i) => `
              <tr>
                <td style="text-align: center;">${i + 1}</td>
                <td>${item.name}</td>
                <td style="text-align: center;">${(item.satuan || 'pcs').toUpperCase()}</td>
                <td style="text-align: center;">${(item.received_qty || item.quantity).toLocaleString('id-ID')}</td>
                <td style="text-align: right;">Rp ${(item.unit_price || 0).toLocaleString('id-ID')}</td>
                <td style="text-align: right;">Rp ${((item.received_qty || item.quantity) * (item.unit_price || 0)).toLocaleString('id-ID')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="total">
          TOTAL: Rp ${(po.items || []).reduce((sum, item) => sum + ((item.received_qty || item.quantity) * (item.unit_price || 0)), 0).toLocaleString('id-ID')}
        </div>
        <div style="display: flex; justify-content: space-around; margin-top: 15px;">
          <div style="text-align: center; width: 120px;">
            <p style="margin-bottom: 40px; font-weight: bold; font-size: 9pt;">DITERIMA OLEH:</p>
            <div style="border-top: 1px solid #000; padding-top: 4px; font-size: 8pt;">________________</div>
          </div>
          <div style="text-align: center; width: 120px;">
            <p style="margin-bottom: 40px; font-weight: bold; font-size: 9pt;">PENGIRIM:</p>
            <div style="border-top: 1px solid #000; padding-top: 4px; font-size: 8pt;">________________</div>
          </div>
        </div>
        <div class="footer">
          Tanggal Cetak: ${systemDate}
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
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
      // Convert name to uppercase
      newItems[index][field] = value.toUpperCase();
    } else if (field === 'delivery_date' || field === 'satuan') {
      newItems[index][field] = value;
    } else if (field === 'quantity') {
      // Handle quantity with thousand separator, no leading zeros or negative
      const numValue = parseFormattedNumber(value);
      newItems[index].quantity = Math.max(1, numValue);
      newItems[index].quantity_display = formatNumber(Math.max(1, numValue));
    } else if (field === 'unit_price') {
      // Handle unit price with thousand separator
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

  // Helper to update form field with uppercase except email
  const updatePOFormField = (field, value) => {
    if (field === 'email_supplier') {
      setFormData({ ...formData, [field]: value.toLowerCase() });
    } else if (field === 'notes') {
      setFormData({ ...formData, [field]: value.toUpperCase() });
    } else {
      setFormData({ ...formData, [field]: value });
    }
  };

  const resetForm = () => {
    setFormData(initialFormState);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    
    if (!formData.supplier_id) {
      toast.error('Pilih supplier terlebih dahulu');
      return;
    }
    if (!formData.company_id) {
      toast.error('Pilih perusahaan tujuan terlebih dahulu');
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
        alamat_pengiriman: validAddresses,
        items: formData.items.map(item => ({
          name: item.name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }))
      };
      delete submitData.unit_price_display;
      await axios.post(`${API_URL}/purchase-orders`, submitData);
      toast.success('Purchase order berhasil dibuat!');
      setShowCreate(false);
      resetForm();
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat purchase order');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    
    if (!selectedPO) return;
    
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
          quantity: item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }))
      };
      delete submitData.unit_price_display;
      await axios.put(`${API_URL}/purchase-orders/${selectedPO.id}`, submitData);
      toast.success('Purchase order berhasil diupdate!');
      setShowEdit(false);
      resetForm();
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal update purchase order');
    }
  };

  const openEdit = (po) => {
    setSelectedPO(po);
    setFormData({
      supplier_id: po.supplier_id || '',
      company_id: po.company_id || '',
      email_supplier: po.email_supplier || po.supplier_data?.email || '',
      nomor_wa_supplier: po.nomor_wa_supplier || po.supplier_data?.nomor_wa || '',
      alamat_pengiriman: po.alamat_pengiriman || [''],
      termin_pembayaran: po.termin_pembayaran || 7,
      jenis_pengiriman: po.jenis_pengiriman || 'full',
      items: (po.items || []).map(item => ({
        name: item.name || '',
        satuan: item.satuan || 'pcs',
        quantity: item.quantity || 1,
        quantity_display: formatNumber(item.quantity || 1),
        unit_price: item.unit_price || 0,
        unit_price_display: formatNumber(item.unit_price || 0),
        delivery_date: item.delivery_date || ''
      })),
      has_ppn: po.has_ppn || false,
      ppn_percentage: po.ppn_percentage || 11,
      notes: po.notes || ''
    });
    setShowEdit(true);
  };

  const handleSubmit = async (poId) => {
    try {
      await axios.patch(`${API_URL}/purchase-orders/${poId}/submit`);
      toast.success('Purchase order berhasil disubmit!');
      fetchPOs();
    } catch (error) {
      toast.error('Gagal submit purchase order');
    }
  };

  // Admin delete function
  const openDeleteDialog = (po) => {
    setItemToDelete(po);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async (reason) => {
    if (!itemToDelete) return;
    
    setDeleteLoading(true);
    try {
      await axios.delete(`${API_URL}/admin/transactions/purchase_order/${itemToDelete.id}`, {
        data: { reason }
      });
      toast.success(`PO ${itemToDelete.po_number} berhasil dihapus`);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menghapus PO');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Gudang confirmation functions
  const openConfirmDialog = (po, type) => {
    setSelectedPO(po);
    setConfirmType(type);
    setTanggalTerima(new Date());
    setAlasanTidakSesuai('');
    if (type === 'diterima_adj') {
      setFormData({
        ...formData,
        items: (po.items || []).map(item => ({
          name: item.name || '',
          satuan: item.satuan || 'pcs',
          quantity: item.quantity || 1,
          quantity_display: formatNumber(item.quantity || 1),
          unit_price: item.unit_price || 0,
          unit_price_display: formatNumber(item.unit_price || 0),
          delivery_date: item.delivery_date || ''
        }))
      });
    }
    setShowConfirm(true);
  };

  const handleConfirmPO = async () => {
    // Only require tanggalTerima for non-reject confirmations
    if (confirmType !== 'reject' && !tanggalTerima) {
      toast.error('Pilih tanggal terima barang');
      return;
    }

    // Require alasan for reject
    if (confirmType === 'reject' && !alasanReject.trim()) {
      toast.error('Masukkan alasan reject');
      return;
    }
    
    try {
      const confirmData = {
        status: confirmType,
        tanggal_terima: confirmType === 'reject' ? new Date().toISOString().split('T')[0] : format(tanggalTerima, 'yyyy-MM-dd')
      };
      
      if (confirmType === 'diterima_adj') {
        if (!alasanTidakSesuai) {
          toast.error('Masukkan alasan tidak sesuai');
          return;
        }
        confirmData.alasan_tidak_sesuai = alasanTidakSesuai;
        confirmData.items = formData.items.map(item => ({
          name: item.name,
          satuan: item.satuan,
          quantity: item.quantity,
          unit_price: item.unit_price,
          delivery_date: item.delivery_date
        }));
      }

      if (confirmType === 'reject') {
        confirmData.alasan_reject = alasanReject.trim().toUpperCase();
      }
      
      const response = await axios.patch(`${API_URL}/purchase-orders/${selectedPO.id}/confirm`, confirmData);
      
      if (confirmType === 'reject') {
        toast.success('PO berhasil di-reject');
        setAlasanReject('');
      } else {
        toast.success('Konfirmasi berhasil! Mencetak Tanda Terima Barang...');
        setTimeout(() => printTandaTerima(response.data), 500);
      }
      
      setShowConfirm(false);
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal konfirmasi PO');
    }
  };

  // Print Tanda Terima Barang (1/3 A4)
  const printTandaTerima = (po) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print PDF.');
      return;
    }
    
    const now = new Date();
    const tanggalSistem = format(now, 'dd MMMM yyyy, HH:mm', { locale: id });
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>TTB-${po.po_number}</title>
        <style>
          @page { size: A4; margin: 5mm; }
          body { 
            font-family: Calibri, 'Segoe UI', Tahoma, sans-serif; 
            padding: 10px; 
            text-transform: uppercase; 
            font-size: 9pt;
            width: 100%;
            max-width: 210mm;
            min-height: 99mm; /* 1/3 of A4 height (297mm / 3) */
            max-height: 99mm;
            box-sizing: border-box;
            overflow: hidden;
          }
          .header { text-align: center; margin-bottom: 10px; border-bottom: 2px solid #1e40af; padding-bottom: 8px; }
          .header h1 { margin: 0; color: #1e40af; font-size: 14pt; font-weight: bold; }
          .header h2 { margin: 5px 0 0 0; color: #334155; font-size: 12pt; font-weight: bold; }
          .info-row { display: flex; justify-content: space-between; margin-bottom: 8px; }
          .info-row div { width: 48%; }
          .info-row p { margin: 2px 0; font-size: 9pt; }
          .info-row strong { font-size: 10pt; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 9pt; }
          th { border: 1px solid #e2e8f0; padding: 4px 6px; text-align: left; background: #f1f5f9; font-size: 9pt; }
          td { border: 1px solid #e2e8f0; padding: 4px 6px; font-size: 9pt; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-section { background: #eff6ff; padding: 8px; border-radius: 4px; margin-bottom: 8px; }
          .total-row { display: flex; justify-content: space-between; font-size: 9pt; }
          .total-final { font-size: 11pt; font-weight: bold; color: #1e40af; }
          .footer { display: flex; justify-content: space-between; margin-top: 10px; }
          .signature { width: 120px; text-align: center; font-size: 9pt; }
          .signature p { margin-bottom: 30px; font-weight: bold; }
          .signature-line { border-top: 1px solid #000; padding-top: 3px; font-size: 8pt; }
          .system-date { text-align: right; font-size: 8pt; color: #64748b; margin-top: 10px; text-transform: none; }
          .lowercase { text-transform: lowercase; }
          .normal-case { text-transform: none; }
          .reason { background: #fef3c7; padding: 6px; border-radius: 4px; margin-bottom: 8px; font-size: 9pt; }
          @media print { 
            body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } 
            @page { size: A4 portrait; margin: 5mm; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>TANDA TERIMA BARANG</h1>
          <h2>${(po.company_name || '-').toUpperCase()}</h2>
        </div>
        
        <div class="info-row">
          <div>
            <p><strong>NO. PO:</strong> ${po.po_number}</p>
            <p><strong>TGL TERIMA:</strong> ${po.tanggal_terima ? new Date(po.tanggal_terima).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase() : '-'}</p>
          </div>
          <div>
            <p><strong>SUPPLIER:</strong> ${(po.supplier_name || '').toUpperCase()}</p>
            <p><strong>STATUS:</strong> ${po.status === 'diterima' ? 'DITERIMA - SESUAI PO' : 'DITERIMA - ADJUSTMENT'}</p>
          </div>
        </div>
        
        ${po.alasan_tidak_sesuai ? `
          <div class="reason">
            <strong>ALASAN TIDAK SESUAI:</strong> ${po.alasan_tidak_sesuai.toUpperCase()}
          </div>
        ` : ''}
        
        <table>
          <thead>
            <tr>
              <th class="text-center" style="width: 30px;">NO</th>
              <th>NAMA ITEM</th>
              <th class="text-center" style="width: 50px;">SATUAN</th>
              <th class="text-center" style="width: 60px;">QTY</th>
              <th class="text-right" style="width: 80px;">HARGA</th>
              <th class="text-right" style="width: 90px;">JUMLAH</th>
            </tr>
          </thead>
          <tbody>
            ${(po.items || []).map((item, i) => `
              <tr>
                <td class="text-center">${i + 1}</td>
                <td>${(item.name || '').toUpperCase()}</td>
                <td class="text-center">${(item.satuan || 'PCS').toUpperCase()}</td>
                <td class="text-center normal-case">${(item.quantity || 0).toLocaleString('id-ID')}</td>
                <td class="text-right normal-case">Rp ${(item.unit_price || 0).toLocaleString('id-ID')}</td>
                <td class="text-right normal-case">Rp ${((item.quantity || 0) * (item.unit_price || 0)).toLocaleString('id-ID')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="total-section">
          <div class="total-row total-final">
            <span>TOTAL</span>
            <span class="normal-case">Rp ${(po.total_amount || 0).toLocaleString('id-ID')}</span>
          </div>
        </div>
        
        <div class="footer">
          <div class="signature">
            <p>DISERAHKAN:</p>
            <div class="signature-line">SUPPLIER</div>
          </div>
          <div class="signature">
            <p>DITERIMA:</p>
            <div class="signature-line">${(po.confirmed_by_name || '').toUpperCase()}</div>
          </div>
          <div class="signature">
            <p>MENGETAHUI:</p>
            <div class="signature-line">________________</div>
          </div>
        </div>
        
        <div class="system-date">
          Dicetak: ${tanggalSistem}
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
  };

  const handlePrint = (po) => {
    // Direct print without checking for print-content element
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup diblokir. Mohon izinkan popup untuk print PDF.');
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${po.po_number}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Calibri:wght@400;700&display=swap');
          body { font-family: Calibri, 'Segoe UI', Tahoma, sans-serif; padding: 20px; text-transform: uppercase; font-size: 10pt; }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #1e40af; padding-bottom: 15px; }
          .header h1 { margin: 0; color: #1e40af; font-size: 16pt; font-weight: bold; }
          .header h2 { margin: 8px 0 0 0; color: #334155; font-size: 14pt; font-weight: bold; }
          .po-info { display: flex; justify-content: space-between; margin-bottom: 15px; }
          .po-info div { width: 48%; }
          .po-info p { margin: 4px 0; font-size: 10pt; }
          .po-info strong { font-size: 11pt; }
          .section { margin-bottom: 15px; }
          .section-title { font-weight: bold; background: #f1f5f9; padding: 6px 8px; margin-bottom: 8px; font-size: 11pt; }
          .section p { font-size: 10pt; margin: 3px 0; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
          th { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; background: #f1f5f9; font-size: 11pt; font-weight: bold; }
          td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; font-size: 10pt; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-section { background: #eff6ff; padding: 12px; border-radius: 6px; }
          .total-row { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 10pt; }
          .total-row strong { font-size: 11pt; }
          .total-final { font-size: 12pt; font-weight: bold; color: #1e40af; border-top: 2px solid #1e40af; padding-top: 8px; margin-top: 8px; }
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
          <h1>PURCHASE ORDER</h1>
          <h2>${(po.company_name || '-').toUpperCase()}</h2>
        </div>
        
        <div class="po-info">
          <div>
            <p><strong>NO. PO:</strong> ${po.po_number}</p>
            <p><strong>TANGGAL:</strong> ${new Date(po.po_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</p>
            <p><strong>TERMIN:</strong> ${po.termin_pembayaran || '-'} HARI</p>
            <p><strong>JENIS PENGIRIMAN:</strong> ${po.jenis_pengiriman === 'full' ? 'FULL (SEKALIGUS)' : 'PARTIAL (BERTAHAP)'}</p>
          </div>
          <div>
            <p><strong>SUPPLIER:</strong> ${(po.supplier_name || '').toUpperCase()}</p>
            <p><strong>EMAIL:</strong> <span class="lowercase">${po.email_supplier || po.supplier_data?.email || '-'}</span></p>
            <p><strong>NO. WA:</strong> ${po.nomor_wa_supplier || po.supplier_data?.nomor_wa || '-'}</p>
          </div>
        </div>
        
        <div class="section">
          <div class="section-title">ALAMAT PENGIRIMAN</div>
          ${(po.alamat_pengiriman || []).map((addr, i) => `<p>${i + 1}. ${addr.toUpperCase()}</p>`).join('')}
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
                ${po.jenis_pengiriman === 'partial' ? '<th style="width: 100px;">TGL KIRIM</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${(po.items || []).map((item, i) => `
                <tr>
                  <td class="text-center">${i + 1}</td>
                  <td>${(item.name || '').toUpperCase()}</td>
                  <td class="text-center">${(item.satuan || 'PCS').toUpperCase()}</td>
                  <td class="text-center normal-case">${(item.quantity || 0).toLocaleString('id-ID')}</td>
                  <td class="text-right normal-case">Rp ${(item.unit_price || 0).toLocaleString('id-ID')}</td>
                  <td class="text-right normal-case">Rp ${((item.quantity || 0) * (item.unit_price || 0)).toLocaleString('id-ID')}</td>
                  ${po.jenis_pengiriman === 'partial' ? `<td class="text-center">${item.delivery_date ? new Date(item.delivery_date).toLocaleDateString('id-ID') : '-'}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="total-section">
          <div class="total-row">
            <strong>SUBTOTAL</strong>
            <span class="normal-case">Rp ${(po.subtotal || po.total_amount).toLocaleString('id-ID')}</span>
          </div>
          ${po.has_ppn ? `
            <div class="total-row">
              <strong>PPN (${po.ppn_percentage}%)</strong>
              <span class="normal-case">Rp ${(po.ppn_amount || 0).toLocaleString('id-ID')}</span>
            </div>
          ` : ''}
          <div class="total-row total-final">
            <span>TOTAL PO</span>
            <span class="normal-case">Rp ${(po.total_amount || 0).toLocaleString('id-ID')}</span>
          </div>
        </div>
        
        ${po.notes ? `
          <div class="section">
            <div class="section-title">CATATAN</div>
            <p>${po.notes.toUpperCase()}</p>
          </div>
        ` : ''}
        
        <div class="footer">
          <div class="signature">
            <p>DIBUAT OLEH:</p>
            <div class="signature-line">${(po.created_by_name || '').toUpperCase()}</div>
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
  const totalAmount = subtotal + ppnAmount;

  // Form component (reusable for create and edit)
  const renderForm = (isEdit = false) => (
    <form onSubmit={isEdit ? handleEdit : handleCreate} className="space-y-4">
      {/* PO Date - Auto-filled */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Tanggal PO</Label>
          <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-slate-50">
            <CalendarIcon className="h-4 w-4 text-slate-500" />
            <span className="text-sm">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
          <p className="text-xs text-slate-500">Otomatis terisi tanggal hari ini</p>
        </div>
        <div className="space-y-2">
          <Label>Nomor PO</Label>
          <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-slate-50">
            <span className="text-sm font-mono">{isEdit && selectedPO ? selectedPO.po_number : 'Auto-generated'}</span>
          </div>
          <p className="text-xs text-slate-500">{isEdit ? 'Nomor PO tidak dapat diubah' : 'Nomor PO akan di-generate otomatis'}</p>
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
          <Label>Email Supplier (untuk kirim PO)</Label>
          <Input
            type="email"
            value={formData.email_supplier}
            onChange={(e) => setFormData({ ...formData, email_supplier: e.target.value.toLowerCase() })}
            placeholder="email@supplier.com"
            style={{ textTransform: 'lowercase' }}
          />
          <p className="text-xs text-slate-500">Email tujuan untuk pengiriman PO otomatis</p>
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
        <p className="text-xs text-slate-500">Format: 62 + nomor (untuk kirim pesan WA nantinya)</p>
      </div>

      {/* Company (Ditujukan untuk) Selection */}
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

      {/* Alamat Pengiriman - Multiple */}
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

      {/* Calculation Summary */}
      <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg space-y-2">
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
        <div className="flex justify-between font-bold text-lg border-t pt-2">
          <span>Total PO</span>
          <span className="font-mono text-blue-600">Rp {totalAmount.toLocaleString('id-ID')}</span>
        </div>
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

      <Button type="submit" className="w-full" data-testid={isEdit ? "update-po-button" : "submit-po-button"}>
        {isEdit ? 'Update Purchase Order' : 'Buat Purchase Order'}
      </Button>
    </form>
  );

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
      <div className="space-y-6" data-testid="purchase-orders-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Purchase Orders</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchPOs} data-testid="refresh-po-button">
              <RefreshCw className="mr-2 h-4 w-4" /> Refresh
            </Button>
            {['purchasing', 'admin'].includes(user?.role) && (
              <Dialog open={showCreate} onOpenChange={(open) => { setShowCreate(open); if (!open) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button data-testid="create-po-button" className="bg-blue-600 hover:bg-blue-700">
                    <Plus className="mr-2 h-4 w-4" /> Buat PO Baru
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Buat Purchase Order Baru</DialogTitle>
                    <p className="text-sm text-slate-600">Isi form untuk membuat PO baru</p>
                  </DialogHeader>
                  {renderForm(false)}
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Daftar Purchase Orders</CardTitle>
            {user?.role === 'admin' && (
              <AdminBulkActions collectionType="purchase_orders" collectionLabel="Purchase Order" onRefresh={fetchPOs} />
            )}
          </CardHeader>
          <CardContent>
            {pos.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">PO Number</th>
                      <th 
                        className="px-4 py-3 text-sm font-semibold cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort('po_date')}
                      >
                        <div className="flex items-center gap-1">
                          Tanggal <SortIcon field="po_date" />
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
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getSortedPOs().map((po) => (
                      <tr key={po.id} className="border-b hover:bg-slate-50" data-testid={`po-row-${po.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{po.po_number}</td>
                        <td className="px-4 py-3 text-sm">{new Date(po.po_date).toLocaleDateString('id-ID')}</td>
                        <td className="px-4 py-3">{po.supplier_name}</td>
                        <td className="px-4 py-3">{po.company_name || '-'}</td>
                        <td className="px-4 py-3 font-mono">Rp {po.total_amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedPO(po); setShowDetail(true); }}
                              data-testid={`view-po-${po.id}`}
                              title="Lihat Detail"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setPrintPO(po); setShowPrintOptions(true); }}
                              data-testid={`print-po-${po.id}`}
                              title="Print"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                            {po.status === 'draft' && ['purchasing', 'admin'].includes(user?.role) && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openEdit(po)}
                                  data-testid={`edit-po-${po.id}`}
                                  title="Edit PO"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleSubmit(po.id)}
                                  data-testid={`submit-po-${po.id}`}
                                  title="Submit PO"
                                >
                                  <Send className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {/* Gudang Actions - For submitted and partial POs only (NOT for diterima/diterima_adj) */}
                            {(po.status === 'submitted' || po.status === 'diterima_partial') && ['gudang', 'admin'].includes(user?.role) && (
                              <div className="flex gap-1 flex-wrap">
                                {/* Partial button - only for partial delivery type */}
                                {po.jenis_pengiriman === 'partial' && (
                                  <Button
                                    size="sm"
                                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs px-2"
                                    onClick={() => openPartialDialog(po)}
                                    data-testid={`confirm-partial-${po.id}`}
                                    title="Partial Delivery"
                                  >
                                    <Package className="h-3 w-3 mr-1" />
                                    Partial
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  className="bg-green-600 hover:bg-green-700 text-white text-xs px-2"
                                  onClick={() => openConfirmDialog(po, 'diterima')}
                                  data-testid={`confirm-sesuai-${po.id}`}
                                  title="Sesuai PO"
                                >
                                  Sesuai
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs px-2"
                                  onClick={() => openConfirmDialog(po, 'diterima_adj')}
                                  data-testid={`confirm-tidak-sesuai-${po.id}`}
                                  title="Tidak Sesuai PO"
                                >
                                  Tidak Sesuai
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="text-xs px-2"
                                  onClick={() => openConfirmDialog(po, 'reject')}
                                  data-testid={`confirm-reject-${po.id}`}
                                  title="Reject PO"
                                >
                                  Reject
                                </Button>
                              </div>
                            )}
                            {/* Submit to AP - For confirmed POs */}
                            {['diterima', 'diterima_adj', 'diterima_partial'].includes(po.status) && ['gudang', 'admin'].includes(user?.role) && !po.submitted_to_invoice && (
                              <Button
                                size="sm"
                                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-2"
                                onClick={async () => {
                                  try {
                                    // Fetch remaining items from API to avoid re-submitting fully invoiced items
                                    const response = await axios.get(`${API_URL}/purchase-orders/${po.id}/remaining-items`);
                                    const remainingData = response.data;
                                    if (remainingData.all_invoiced) {
                                      toast.info('Semua item pada PO ini sudah disubmit ke invoice');
                                      return;
                                    }
                                    setSelectedPO(po);
                                    const items = (remainingData.items || []).map((item, idx) => ({
                                      ...item,
                                      index: idx,
                                      received: true,
                                      received_qty: item.remaining_qty || item.quantity
                                    }));
                                    setPartialItems(items);
                                    setTanggalTerima(po.tanggal_terima ? new Date(po.tanggal_terima) : new Date());
                                    setShowSubmitToAP(true);
                                  } catch (error) {
                                    toast.error('Gagal mengambil data item tersisa');
                                  }
                                }}
                                data-testid={`submit-invoice-${po.id}`}
                                title="Submit Invoice"
                              >
                                Submit Invoice
                              </Button>
                            )}
                            {/* Admin Delete Button */}
                            {user?.role === 'admin' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => openDeleteDialog(po)}
                                data-testid={`delete-po-${po.id}`}
                                title="Hapus PO"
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
              <p className="text-slate-500 text-center py-8">Belum ada purchase order</p>
            )}
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={handleDelete}
          title="Hapus Purchase Order"
          description="Apakah Anda yakin ingin menghapus PO ini? Tindakan ini tidak dapat dibatalkan dan akan dicatat dalam log penghapusan."
          itemName={itemToDelete ? `${itemToDelete.po_number} - ${itemToDelete.supplier_name} - Rp ${itemToDelete.total_amount?.toLocaleString('id-ID')}` : ''}
          loading={deleteLoading}
        />

        {/* Edit Dialog */}
        <Dialog open={showEdit} onOpenChange={(open) => { setShowEdit(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Purchase Order</DialogTitle>
              <p className="text-sm text-slate-600">Update data PO {selectedPO?.po_number}</p>
            </DialogHeader>
            {renderForm(true)}
          </DialogContent>
        </Dialog>

        {/* Detail Dialog */}
        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>Detail Purchase Order</span>
                {selectedPO && (
                  <Button size="sm" variant="outline" onClick={() => handlePrint(selectedPO)}>
                    <Printer className="h-4 w-4 mr-2" /> Print PDF
                  </Button>
                )}
              </DialogTitle>
            </DialogHeader>
            {selectedPO && (
              <div className="space-y-4" id="print-content">
                <WorkflowStepper currentStatus={selectedPO.status} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">PO Number</p>
                    <p className="font-mono font-semibold">{selectedPO.po_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Tanggal PO</p>
                    <p className="font-semibold">{new Date(selectedPO.po_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Supplier</p>
                    <p className="font-semibold">{selectedPO.supplier_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Email Supplier</p>
                    <p className="font-semibold">{selectedPO.email_supplier || selectedPO.supplier_data?.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Ditujukan untuk</p>
                    <p className="font-semibold">{selectedPO.company_name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Termin Pembayaran</p>
                    <p className="font-semibold">{selectedPO.termin_pembayaran ? `${selectedPO.termin_pembayaran} Hari` : '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Jenis Pengiriman</p>
                    <p className="font-semibold capitalize">{selectedPO.jenis_pengiriman === 'full' ? 'Full (Sekaligus)' : 'Partial (Bertahap)'}</p>
                  </div>
                </div>

                {selectedPO.alamat_pengiriman && selectedPO.alamat_pengiriman.length > 0 && (
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Alamat Pengiriman</p>
                    {selectedPO.alamat_pengiriman.map((addr, idx) => (
                      <p key={idx} className="text-sm bg-slate-50 p-2 rounded mb-1">{addr}</p>
                    ))}
                  </div>
                )}

                <div>
                  <p className="text-sm text-slate-600 mb-2">Items</p>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    {selectedPO.items.map((item, index) => (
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

                <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Subtotal</span>
                    <span className="font-mono">Rp {(selectedPO.subtotal || selectedPO.total_amount).toLocaleString('id-ID')}</span>
                  </div>
                  {selectedPO.has_ppn && (
                    <div className="flex justify-between text-sm">
                      <span>PPn ({selectedPO.ppn_percentage}%)</span>
                      <span className="font-mono">Rp {(selectedPO.ppn_amount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-lg border-t pt-2">
                    <span>Total PO</span>
                    <span className="font-mono text-blue-600">Rp {(selectedPO.total_amount || 0).toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {selectedPO.notes && (
                  <div>
                    <p className="text-sm text-slate-600">Catatan</p>
                    <p className="text-sm bg-slate-50 p-2 rounded">{selectedPO.notes}</p>
                  </div>
                )}

                <div className="flex justify-between text-sm text-slate-600 pt-2 border-t">
                  <span>Dibuat oleh: {selectedPO.created_by_name}</span>
                  <span>Status: <StatusBadge status={selectedPO.status} /></span>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Gudang Confirmation Dialog */}
        <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
          <DialogContent className={`${confirmType === 'diterima_adj' ? 'max-w-3xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto`}>
            <DialogHeader>
              <DialogTitle>
                {confirmType === 'diterima' && 'Konfirmasi Penerimaan Barang'}
                {confirmType === 'diterima_adj' && 'Penerimaan Barang - Tidak Sesuai PO'}
                {confirmType === 'reject' && 'Reject Purchase Order'}
              </DialogTitle>
            </DialogHeader>
            
            {selectedPO && (
              <div className="space-y-4">
                {/* PO Info */}
                <div className="bg-slate-50 p-3 rounded-lg">
                  <p className="text-sm"><strong>No. PO:</strong> {selectedPO.po_number}</p>
                  <p className="text-sm"><strong>Supplier:</strong> {selectedPO.supplier_name}</p>
                  <p className="text-sm"><strong>Total:</strong> Rp {selectedPO.total_amount.toLocaleString('id-ID')}</p>
                </div>

                {/* Reject Confirmation */}
                {confirmType === 'reject' && (
                  <div className="space-y-4">
                    <div className="bg-red-50 border border-red-200 p-4 rounded-lg text-center">
                      <p className="text-red-700 font-semibold">Apakah Anda yakin ingin me-reject PO ini?</p>
                      <p className="text-sm text-red-600 mt-1">Tidak ada Tanda Terima Barang yang akan dibuat.</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Alasan Reject *</Label>
                      <textarea
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase"
                        value={alasanReject}
                        onChange={(e) => setAlasanReject(e.target.value.toUpperCase())}
                        placeholder="MASUKKAN ALASAN REJECT..."
                        required
                      />
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => { setShowConfirm(false); setAlasanReject(''); }}>Batal</Button>
                      <Button variant="destructive" onClick={handleConfirmPO} data-testid="confirm-reject-btn" disabled={!alasanReject.trim()}>
                        Ya, Reject PO
                      </Button>
                    </div>
                  </div>
                )}

                {/* Sesuai PO Confirmation */}
                {confirmType === 'diterima' && (
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 p-4 rounded-lg text-center">
                      <p className="text-green-700 font-semibold">Barang diterima sesuai dengan PO</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Tanggal Terima Barang *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {tanggalTerima ? format(tanggalTerima, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={tanggalTerima}
                            onSelect={setTanggalTerima}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => setShowConfirm(false)}>Batal</Button>
                      <Button className="bg-green-600 hover:bg-green-700" onClick={handleConfirmPO} data-testid="confirm-sesuai-btn">
                        Konfirmasi & Cetak TTB
                      </Button>
                    </div>
                  </div>
                )}

                {/* Tidak Sesuai PO Form */}
                {confirmType === 'diterima_adj' && (
                  <div className="space-y-4">
                    <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg text-center">
                      <p className="text-yellow-700 font-semibold">Barang diterima TIDAK SESUAI dengan PO</p>
                      <p className="text-sm text-yellow-600 mt-1">Edit data item sesuai dengan barang yang diterima</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Tanggal Terima Barang *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {tanggalTerima ? format(tanggalTerima, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={tanggalTerima}
                            onSelect={setTanggalTerima}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>Alasan Tidak Sesuai *</Label>
                      <textarea
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase"
                        value={alasanTidakSesuai}
                        onChange={(e) => setAlasanTidakSesuai(e.target.value.toUpperCase())}
                        placeholder="MASUKKAN ALASAN BARANG TIDAK SESUAI..."
                        required
                      />
                    </div>

                    {/* Editable Items */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label>Items (Edit sesuai barang diterima)</Label>
                        <Button type="button" size="sm" onClick={handleAddItem}>
                          <Plus className="h-4 w-4 mr-1" /> Tambah
                        </Button>
                      </div>
                      <div className="border rounded-lg p-3 space-y-3 max-h-[300px] overflow-y-auto">
                        {formData.items.map((item, index) => (
                          <div key={index} className="grid grid-cols-12 gap-2 items-end pb-2 border-b last:border-b-0">
                            <div className="col-span-5">
                              <Label className="text-xs">Nama Item</Label>
                              <Input
                                value={item.name}
                                onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                                placeholder="NAMA ITEM"
                                style={{ textTransform: 'uppercase' }}
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs">Satuan</Label>
                              <Select 
                                value={item.satuan || 'pcs'} 
                                onValueChange={(value) => handleItemChange(index, 'satuan', value)}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pcs">Pcs</SelectItem>
                                  <SelectItem value="unit">Unit</SelectItem>
                                  <SelectItem value="box">Box</SelectItem>
                                  <SelectItem value="pack">Pack</SelectItem>
                                  <SelectItem value="set">Set</SelectItem>
                                  <SelectItem value="kg">Kg</SelectItem>
                                  <SelectItem value="gram">Gram</SelectItem>
                                  <SelectItem value="liter">Liter</SelectItem>
                                  <SelectItem value="meter">Meter</SelectItem>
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
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs">Harga (Rp)</Label>
                              <Input
                                type="text"
                                inputMode="numeric"
                                value={item.unit_price_display || formatNumber(item.unit_price)}
                                onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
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
                        ))}
                      </div>
                    </div>

                    {/* Updated Total */}
                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <div className="flex justify-between font-bold">
                        <span>Total Adjustment</span>
                        <span className="font-mono">
                          Rp {formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => setShowConfirm(false)}>Batal</Button>
                      <Button className="bg-yellow-500 hover:bg-yellow-600" onClick={handleConfirmPO} data-testid="confirm-adj-btn">
                        Simpan & Cetak TTB
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Partial Delivery Dialog */}
        <Dialog open={showPartial} onOpenChange={setShowPartial}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-orange-600" />
                Partial Delivery - Centang Item yang Diterima
              </DialogTitle>
            </DialogHeader>
            
            {selectedPO && (
              <div className="space-y-4">
                <div className="bg-orange-50 p-3 rounded-lg">
                  <p className="text-sm"><strong>No. PO:</strong> {selectedPO.po_number}</p>
                  <p className="text-sm"><strong>Supplier:</strong> {selectedPO.supplier_name}</p>
                  <p className="text-sm"><strong>Jenis Pengiriman:</strong> Partial (Bertahap)</p>
                </div>

                <div className="space-y-2">
                  <Label>Tanggal Terima Barang *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {tanggalTerima ? format(tanggalTerima, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={tanggalTerima}
                        onSelect={setTanggalTerima}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Info: All items checked = complete */}
                {allItemsReceived() && (
                  <div className={`p-3 rounded-lg border ${hasAdjustments() ? 'bg-yellow-50 border-yellow-200' : 'bg-green-50 border-green-200'}`}>
                    <p className={`text-sm font-semibold ${hasAdjustments() ? 'text-yellow-700' : 'text-green-700'}`}>
                      {hasAdjustments() 
                        ? 'Semua item dicentang dengan adjustment → Status akan menjadi "Diterima (Adj)"'
                        : 'Semua item dicentang sesuai PO → Status akan menjadi "Diterima"'}
                    </p>
                  </div>
                )}

                <div className="space-y-3">
                  <Label>Centang item yang diterima (bisa edit qty & harga):</Label>
                  <div className="border rounded-lg divide-y">
                    {partialItems.map((item, index) => (
                      <div key={index} className={`p-3 space-y-2 ${item.received ? 'bg-green-50' : ''}`}>
                        <div className="flex items-center gap-4">
                          <Checkbox
                            checked={item.received}
                            onCheckedChange={(checked) => handlePartialItemChange(index, 'received', checked)}
                            data-testid={`partial-item-${index}`}
                          />
                          <div className="flex-1">
                            <p className="font-semibold">{item.name}</p>
                            <p className="text-sm text-slate-600">
                              PO: {item.original_qty} {item.satuan} x Rp {(item.original_price || 0).toLocaleString('id-ID')}
                            </p>
                          </div>
                          <div className="text-right min-w-[100px]">
                            <p className="font-mono font-semibold">
                              Rp {((item.received ? item.received_qty : 0) * (item.received_price || item.unit_price || 0)).toLocaleString('id-ID')}
                            </p>
                          </div>
                        </div>
                        {item.received && (
                          <div className="flex items-center gap-4 pl-8">
                            <div className="flex items-center gap-2">
                              <Label className="text-xs whitespace-nowrap">Qty Terima:</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.received_qty}
                                onChange={(e) => handlePartialItemChange(index, 'received_qty', parseInt(e.target.value) || 1)}
                                className="w-20"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <Label className="text-xs whitespace-nowrap">Harga (Rp):</Label>
                              <Input
                                type="text"
                                value={formatNumber(item.received_price || item.unit_price)}
                                onChange={(e) => handlePartialItemChange(index, 'received_price', parseFormattedNumber(e.target.value))}
                                className="w-28"
                              />
                            </div>
                            {(item.received_qty !== item.original_qty || (item.received_price || item.unit_price) !== item.original_price) && (
                              <span className="text-xs text-yellow-600 font-semibold">* Diubah</span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                  <div className="flex justify-between font-bold">
                    <span>Total Diterima</span>
                    <span className="font-mono text-orange-600">
                      Rp {partialItems
                        .filter(item => item.received)
                        .reduce((sum, item) => sum + ((item.received_qty || 0) * (item.received_price || item.unit_price || 0)), 0)
                        .toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setShowPartial(false)}>Batal</Button>
                  <Button 
                    className={allItemsReceived() ? (hasAdjustments() ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-green-600 hover:bg-green-700') : 'bg-orange-500 hover:bg-orange-600'}
                    onClick={handleConfirmPartial}
                    disabled={!partialItems.some(item => item.received)}
                  >
                    Simpan & Cetak TTB
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Submit to AP Dialog */}
        <Dialog open={showSubmitToAP} onOpenChange={setShowSubmitToAP}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Submit ke Account Payable - Buat Invoice</DialogTitle>
            </DialogHeader>
            
            {selectedPO && (
              <div className="space-y-4">
                <div className="bg-indigo-50 p-3 rounded-lg">
                  <p className="text-sm"><strong>No. PO:</strong> {selectedPO.po_number}</p>
                  <p className="text-sm"><strong>Supplier:</strong> {selectedPO.supplier_name}</p>
                  <p className="text-sm"><strong>Status PO:</strong> <StatusBadge status={selectedPO.status} /></p>
                </div>

                {/* Manual Invoice Number & Date */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nomor Invoice *</Label>
                    <Input
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value.toUpperCase())}
                      placeholder="MASUKKAN NOMOR INVOICE"
                      style={{ textTransform: 'uppercase' }}
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tanggal Invoice *</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left font-normal">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {tanggalInvoice ? format(tanggalInvoice, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal invoice'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={tanggalInvoice}
                          onSelect={setTanggalInvoice}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Tanggal Terima Barang *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {tanggalTerima ? format(tanggalTerima, 'dd MMMM yyyy', { locale: id }) : 'Pilih tanggal terima'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={tanggalTerima}
                        onSelect={setTanggalTerima}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-3">
                  <Label>Pilih item yang akan disubmit ke AP:</Label>
                  <div className="border rounded-lg divide-y">
                    {partialItems.map((item, index) => (
                      <div key={index} className={`p-3 flex items-center gap-4 ${item.received ? 'bg-green-50' : ''}`}>
                        <Checkbox
                          checked={item.received}
                          onCheckedChange={(checked) => handlePartialItemChange(index, 'received', checked)}
                        />
                        <div className="flex-1">
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-sm text-slate-600">
                            {item.received_qty || item.quantity} {item.satuan} x Rp {(item.unit_price || 0).toLocaleString('id-ID')}
                          </p>
                        </div>
                        <div className="text-right min-w-[100px]">
                          <p className="font-mono font-semibold">
                            Rp {((item.received_qty || item.quantity) * (item.unit_price || 0)).toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-lg">
                  <div className="flex justify-between font-bold">
                    <span>Total Invoice</span>
                    <span className="font-mono text-indigo-600">
                      Rp {partialItems
                        .filter(item => item.received)
                        .reduce((sum, item) => sum + ((item.received_qty || item.quantity) * (item.unit_price || 0)), 0)
                        .toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => { setShowSubmitToAP(false); setInvoiceNumber(''); }}>Batal</Button>
                  <Button 
                    className="bg-indigo-600 hover:bg-indigo-700" 
                    onClick={handleSubmitToAP}
                    disabled={!partialItems.some(item => item.received) || !invoiceNumber.trim()}
                  >
                    Buat Invoice & Submit ke AP
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Print Options Dialog */}
        <Dialog open={showPrintOptions} onOpenChange={setShowPrintOptions}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-blue-600" />
                Pilih Dokumen untuk Dicetak
              </DialogTitle>
            </DialogHeader>
            
            {printPO && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-3 rounded-lg">
                  <p className="text-sm"><strong>No. PO:</strong> {printPO.po_number}</p>
                  <p className="text-sm"><strong>Status:</strong> <StatusBadge status={printPO.status} /></p>
                </div>

                <div className="space-y-2">
                  <Button 
                    className="w-full justify-start bg-blue-600 hover:bg-blue-700" 
                    onClick={() => { handlePrint(printPO); setShowPrintOptions(false); }}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Cetak Purchase Order (PO)
                  </Button>
                  
                  {['diterima', 'diterima_adj', 'diterima_partial'].includes(printPO.status) && (
                    <Button 
                      className="w-full justify-start bg-green-600 hover:bg-green-700" 
                      onClick={() => { printTandaTerima(printPO); setShowPrintOptions(false); }}
                    >
                      <PackageCheck className="h-4 w-4 mr-2" />
                      Cetak Tanda Terima Barang (TTB)
                    </Button>
                  )}
                </div>

                <Button variant="outline" className="w-full" onClick={() => setShowPrintOptions(false)}>
                  Batal
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
