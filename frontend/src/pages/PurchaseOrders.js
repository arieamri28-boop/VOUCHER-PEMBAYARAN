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

export default function PurchaseOrders() {
  const { user } = useAuth();
  const [pos, setPos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedPO, setSelectedPO] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [formData, setFormData] = useState({
    supplier_name: '',
    items: [{ name: '', quantity: 1, unit_price: 0 }],
    notes: ''
  });

  useEffect(() => {
    fetchPOs();
  }, []);

  const fetchPOs = async () => {
    try {
      const response = await axios.get(`${API_URL}/purchase-orders`);
      setPos(response.data);
    } catch (error) {
      toast.error('Gagal memuat purchase orders');
    } finally {
      setLoading(false);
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

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/purchase-orders`, formData);
      toast.success('Purchase order berhasil dibuat!');
      setShowCreate(false);
      setFormData({ supplier_name: '', items: [{ name: '', quantity: 1, unit_price: 0 }], notes: '' });
      fetchPOs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat purchase order');
    }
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
      <div className="space-y-6" data-testid="purchase-orders-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Purchase Orders</h1>
          {user?.role === 'purchasing' && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button data-testid="create-po-button" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="mr-2 h-4 w-4" /> Buat PO Baru
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Buat Purchase Order Baru</DialogTitle>
                  <p className="text-sm text-slate-600">Isi form untuk membuat PO baru</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="supplier">Nama Supplier</Label>
                    <Input
                      id="supplier"
                      data-testid="po-supplier-input"
                      value={formData.supplier_name}
                      onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Items</Label>
                      <Button type="button" size="sm" onClick={handleAddItem} data-testid="add-item-button">
                        <Plus className="h-4 w-4" />
                      </Button>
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
                          />
                        </div>
                        {formData.items.length > 1 && (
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

                  <Button type="submit" className="w-full" data-testid="submit-po-button">
                    Buat Purchase Order
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Purchase Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {pos.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">PO Number</th>
                      <th className="px-4 py-3 text-sm font-semibold">Supplier</th>
                      <th className="px-4 py-3 text-sm font-semibold">Total Amount</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Created By</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pos.map((po) => (
                      <tr key={po.id} className="border-b hover:bg-slate-50" data-testid={`po-row-${po.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{po.po_number}</td>
                        <td className="px-4 py-3">{po.supplier_name}</td>
                        <td className="px-4 py-3 font-mono">Rp {po.total_amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
                        <td className="px-4 py-3 text-sm">{po.created_by_name}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedPO(po); setShowDetail(true); }}
                              data-testid={`view-po-${po.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {po.status === 'draft' && po.created_by === user?.id && (
                              <Button
                                size="sm"
                                onClick={() => handleSubmit(po.id)}
                                data-testid={`submit-po-${po.id}`}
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
              <p className="text-slate-500 text-center py-8">Belum ada purchase order</p>
            )}
          </CardContent>
        </Card>

        {/* Detail Dialog */}
        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Purchase Order</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap PO</p>
            </DialogHeader>
            {selectedPO && (
              <div className="space-y-4">
                <WorkflowStepper currentStatus={selectedPO.status} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">PO Number</p>
                    <p className="font-mono font-semibold">{selectedPO.po_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Supplier</p>
                    <p className="font-semibold">{selectedPO.supplier_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedPO.status} />
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Total Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedPO.total_amount.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-600 mb-2">Items</p>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    {selectedPO.items.map((item, index) => (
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

                {selectedPO.notes && (
                  <div>
                    <p className="text-sm text-slate-600">Catatan</p>
                    <p className="text-sm">{selectedPO.notes}</p>
                  </div>
                )}

                <div>
                  <p className="text-sm text-slate-600">Created By</p>
                  <p className="font-semibold">{selectedPO.created_by_name}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}