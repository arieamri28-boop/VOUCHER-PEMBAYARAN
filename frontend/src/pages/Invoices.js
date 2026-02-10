import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import axios from 'axios';
import { Plus, Eye, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function Invoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [pos, setPos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [formData, setFormData] = useState({
    po_id: '',
    supplier_name: '',
    items: [{ name: '', quantity: 1, unit_price: 0 }],
    notes: ''
  });

  useEffect(() => {
    fetchInvoices();
    if (user?.role === 'gudang') {
      fetchPOs();
    }
  }, []);

  const fetchInvoices = async () => {
    try {
      const response = await axios.get(`${API_URL}/invoices`);
      setInvoices(response.data);
    } catch (error) {
      toast.error('Gagal memuat invoices');
    } finally {
      setLoading(false);
    }
  };

  const fetchPOs = async () => {
    try {
      const response = await axios.get(`${API_URL}/purchase-orders`);
      setPos(response.data.filter(po => po.status === 'approved'));
    } catch (error) {
      console.error('Failed to fetch POs');
    }
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { name: '', quantity: 1, unit_price: 0 }]
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = field === 'name' ? value : parseFloat(value) || 0;
    setFormData({ ...formData, items: newItems });
  };

  const handlePOSelect = (e) => {
    const poId = e.target.value;
    if (poId) {
      const selectedPO = pos.find(po => po.id === poId);
      if (selectedPO) {
        setFormData({
          ...formData,
          po_id: poId,
          supplier_name: selectedPO.supplier_name,
          items: selectedPO.items
        });
      }
    } else {
      setFormData({
        ...formData,
        po_id: '',
        supplier_name: '',
        items: [{ name: '', quantity: 1, unit_price: 0 }]
      });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/invoices`, formData);
      toast.success('Invoice berhasil dibuat!');
      setShowCreate(false);
      setFormData({ po_id: '', supplier_name: '', items: [{ name: '', quantity: 1, unit_price: 0 }], notes: '' });
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat invoice');
    }
  };

  const handleSubmit = async (invoiceId) => {
    try {
      await axios.patch(`${API_URL}/invoices/${invoiceId}/submit`);
      toast.success('Invoice berhasil disubmit!');
      fetchInvoices();
    } catch (error) {
      toast.error('Gagal submit invoice');
    }
  };

  const totalAmount = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);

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
      <div className="space-y-6" data-testid="invoices-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Invoices</h1>
          {user?.role === 'gudang' && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button data-testid="create-invoice-button" className="bg-orange-600 hover:bg-orange-700">
                  <Plus className="mr-2 h-4 w-4" /> Buat Invoice Baru
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Buat Invoice Baru</DialogTitle>
                  <p className="text-sm text-slate-600">Isi form untuk membuat invoice</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="po">Purchase Order (Optional)</Label>
                    <select
                      id="po"
                      data-testid="invoice-po-select"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.po_id}
                      onChange={handlePOSelect}
                    >
                      <option value="">-- Tanpa PO / Invoice Langsung --</option>
                      {pos.map(po => (
                        <option key={po.id} value={po.id}>{po.po_number} - {po.supplier_name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="supplier">Nama Supplier</Label>
                    <Input
                      id="supplier"
                      data-testid="invoice-supplier-input"
                      value={formData.supplier_name}
                      onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                      required
                      disabled={!!formData.po_id}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Items</Label>
                      {!formData.po_id && (
                        <Button type="button" size="sm" onClick={handleAddItem}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {formData.items.map((item, index) => (
                      <div key={index} className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-5">
                          <Label className="text-xs">Nama Item</Label>
                          <Input
                            value={item.name}
                            onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                            placeholder="Nama item"
                            required
                            disabled={!!formData.po_id}
                          />
                        </div>
                        <div className="col-span-3">
                          <Label className="text-xs">Quantity</Label>
                          <Input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                            min="1"
                            required
                            disabled={!!formData.po_id}
                          />
                        </div>
                        <div className="col-span-3">
                          <Label className="text-xs">Harga Satuan</Label>
                          <Input
                            type="number"
                            value={item.unit_price}
                            onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                            min="0"
                            required
                            disabled={!!formData.po_id}
                          />
                        </div>
                        {!formData.po_id && formData.items.length > 1 && (
                          <div className="col-span-1">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => handleRemoveItem(index)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="bg-slate-100 p-3 rounded-md">
                    <p className="text-sm font-semibold">Total: Rp {totalAmount.toLocaleString('id-ID')}</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Catatan (Optional)</Label>
                    <textarea
                      id="notes"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>

                  <Button type="submit" className="w-full" data-testid="submit-invoice-button">
                    Buat Invoice
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Invoice Number</th>
                      <th className="px-4 py-3 text-sm font-semibold">PO Number</th>
                      <th className="px-4 py-3 text-sm font-semibold">Supplier</th>
                      <th className="px-4 py-3 text-sm font-semibold">Total Amount</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Created By</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => (
                      <tr key={invoice.id} className="border-b hover:bg-slate-50" data-testid={`invoice-row-${invoice.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{invoice.invoice_number}</td>
                        <td className="px-4 py-3 font-mono text-sm">{invoice.po_number || '-'}</td>
                        <td className="px-4 py-3">{invoice.supplier_name}</td>
                        <td className="px-4 py-3 font-mono">Rp {invoice.total_amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={invoice.status} /></td>
                        <td className="px-4 py-3 text-sm">{invoice.created_by_name}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedInvoice(invoice); setShowDetail(true); }}
                              data-testid={`view-invoice-${invoice.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {invoice.status === 'draft' && invoice.created_by === user?.id && (
                              <Button
                                size="sm"
                                onClick={() => handleSubmit(invoice.id)}
                                data-testid={`submit-invoice-${invoice.id}`}
                              >
                                <Send className="h-4 w-4" />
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
              <p className="text-slate-500 text-center py-8">Belum ada invoice</p>
            )}
          </CardContent>
        </Card>

        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Invoice</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap invoice</p>
            </DialogHeader>
            {selectedInvoice && (
              <div className="space-y-4">
                <WorkflowStepper currentStatus={selectedInvoice.status} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Invoice Number</p>
                    <p className="font-mono font-semibold">{selectedInvoice.invoice_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">PO Number</p>
                    <p className="font-mono font-semibold">{selectedInvoice.po_number || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Supplier</p>
                    <p className="font-semibold">{selectedInvoice.supplier_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedInvoice.status} />
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Total Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedInvoice.total_amount.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-600 mb-2">Items</p>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    {selectedInvoice.items.map((item, index) => (
                      <div key={index} className="flex justify-between items-center">
                        <div>
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-sm text-slate-600">{item.quantity} x Rp {item.unit_price.toLocaleString('id-ID')}</p>
                        </div>
                        <p className="font-mono font-semibold">Rp {(item.quantity * item.unit_price).toLocaleString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedInvoice.notes && (
                  <div>
                    <p className="text-sm text-slate-600">Catatan</p>
                    <p className="text-sm">{selectedInvoice.notes}</p>
                  </div>
                )}

                <div>
                  <p className="text-sm text-slate-600">Created By</p>
                  <p className="font-semibold">{selectedInvoice.created_by_name}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}