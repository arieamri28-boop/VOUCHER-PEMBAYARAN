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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import axios from 'axios';
import { Plus, Eye, Send, Trash2, Calendar, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function PurchaseOrders() {
  const { user } = useAuth();
  const [pos, setPos] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedPO, setSelectedPO] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  
  const today = new Date().toISOString().split('T')[0];
  
  const [formData, setFormData] = useState({
    supplier_id: '',
    company_id: '',
    alamat_pengiriman: [''],
    termin_pembayaran: 7,
    jenis_pengiriman: 'full',
    items: [{ name: '', quantity: 1, unit_price: 0, delivery_date: '' }],
    has_ppn: false,
    ppn_percentage: 11,
    notes: ''
  });

  useEffect(() => {
    fetchPOs();
    fetchSuppliers();
    fetchCompanies();
  }, []);

  const fetchPOs = async () => {
    try {
      const response = await axios.get(`${API_URL}/purchase-orders`);
      setPos(response.data);
    } catch (error) {
      console.error('Failed to fetch POs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await axios.get(`${API_URL}/suppliers`);
      setSuppliers(response.data);
    } catch (error) {
      console.error('Failed to fetch suppliers:', error);
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await axios.get(`${API_URL}/companies`);
      setCompanies(response.data);
    } catch (error) {
      console.error('Failed to fetch companies:', error);
    }
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { name: '', quantity: 1, unit_price: 0, delivery_date: '' }]
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    if (field === 'name' || field === 'delivery_date') {
      newItems[index][field] = value;
    } else {
      newItems[index][field] = parseFloat(value) || 0;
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
    newAddresses[index] = value;
    setFormData({ ...formData, alamat_pengiriman: newAddresses });
  };

  const resetForm = () => {
    setFormData({
      supplier_id: '',
      company_id: '',
      alamat_pengiriman: [''],
      termin_pembayaran: 7,
      jenis_pengiriman: 'full',
      items: [{ name: '', quantity: 1, unit_price: 0, delivery_date: '' }],
      has_ppn: false,
      ppn_percentage: 11,
      notes: ''
    });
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
        alamat_pengiriman: validAddresses
      };
      await axios.post(`${API_URL}/purchase-orders`, submitData);
      toast.success('Purchase order berhasil dibuat!');
      setShowCreate(false);
      resetForm();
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

  // Calculations
  const subtotal = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  const ppnAmount = formData.has_ppn ? subtotal * (formData.ppn_percentage / 100) : 0;
  const totalAmount = subtotal + ppnAmount;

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
                  <form onSubmit={handleCreate} className="space-y-4">
                    {/* PO Date - Auto-filled */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Tanggal PO</Label>
                        <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-slate-50">
                          <Calendar className="h-4 w-4 text-slate-500" />
                          <span className="text-sm">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                        </div>
                        <p className="text-xs text-slate-500">Otomatis terisi tanggal hari ini</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Nomor PO</Label>
                        <div className="flex items-center gap-2 px-3 py-2 border rounded-md bg-slate-50">
                          <span className="text-sm font-mono">Auto-generated</span>
                        </div>
                        <p className="text-xs text-slate-500">Nomor PO akan di-generate otomatis</p>
                      </div>
                    </div>

                    {/* Supplier Selection */}
                    <div className="space-y-2">
                      <Label>Supplier *</Label>
                      <Select 
                        value={formData.supplier_id} 
                        onValueChange={(value) => setFormData({ ...formData, supplier_id: value })}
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
                            className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={address}
                            onChange={(e) => handleAddressChange(index, e.target.value)}
                            placeholder={`Alamat pengiriman ${index + 1}`}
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
                          <div key={index} className="grid grid-cols-12 gap-2 items-end pb-3 border-b last:border-b-0 last:pb-0">
                            <div className={formData.jenis_pengiriman === 'partial' ? 'col-span-4' : 'col-span-5'}>
                              <Label className="text-xs">Nama Item</Label>
                              <Input
                                value={item.name}
                                onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                                placeholder="Nama item"
                                required
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs">Qty</Label>
                              <Input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                min="1"
                                required
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs">Harga Satuan (Rp)</Label>
                              <Input
                                type="number"
                                value={item.unit_price}
                                onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                                min="0"
                                required
                              />
                            </div>
                            {formData.jenis_pengiriman === 'partial' && (
                              <div className="col-span-2">
                                <Label className="text-xs">Tgl Kirim</Label>
                                <Input
                                  type="date"
                                  value={item.delivery_date}
                                  onChange={(e) => handleItemChange(index, 'delivery_date', e.target.value)}
                                  min={today}
                                />
                              </div>
                            )}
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
                            <div className="col-span-12 text-right text-sm text-slate-600">
                              Subtotal: Rp {(item.quantity * item.unit_price).toLocaleString('id-ID')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* PPn Option */}
                    <div className="space-y-3 border rounded-lg p-4 bg-slate-50">
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="has_ppn" 
                          checked={formData.has_ppn}
                          onCheckedChange={(checked) => setFormData({ ...formData, has_ppn: checked })}
                          data-testid="ppn-checkbox"
                        />
                        <Label htmlFor="has_ppn" className="cursor-pointer">Tambahkan PPn (Pajak Pertambahan Nilai)</Label>
                      </div>
                      {formData.has_ppn && (
                        <div className="space-y-2 pl-6">
                          <Label htmlFor="ppn_percentage">Persentase PPn (%)</Label>
                          <Input
                            id="ppn_percentage"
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
                      <Label htmlFor="notes">Catatan (Optional)</Label>
                      <textarea
                        id="notes"
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Tambahkan catatan jika diperlukan..."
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
                      <th className="px-4 py-3 text-sm font-semibold">Tanggal</th>
                      <th className="px-4 py-3 text-sm font-semibold">Supplier</th>
                      <th className="px-4 py-3 text-sm font-semibold">Perusahaan</th>
                      <th className="px-4 py-3 text-sm font-semibold">Total</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pos.map((po) => (
                      <tr key={po.id} className="border-b hover:bg-slate-50" data-testid={`po-row-${po.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{po.po_number}</td>
                        <td className="px-4 py-3 text-sm">{new Date(po.po_date).toLocaleDateString('id-ID')}</td>
                        <td className="px-4 py-3">{po.supplier_name}</td>
                        <td className="px-4 py-3">{po.company_name || '-'}</td>
                        <td className="px-4 py-3 font-mono">Rp {po.total_amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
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
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detail Purchase Order</DialogTitle>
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
                    <p className="text-sm text-slate-600">Tanggal PO</p>
                    <p className="font-semibold">{new Date(selectedPO.po_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Supplier</p>
                    <p className="font-semibold">{selectedPO.supplier_name}</p>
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
                    <p className="font-semibold capitalize">{selectedPO.jenis_pengiriman || '-'}</p>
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
                            {item.quantity} x Rp {item.unit_price?.toLocaleString('id-ID')}
                            {item.delivery_date && ` • Kirim: ${new Date(item.delivery_date).toLocaleDateString('id-ID')}`}
                          </p>
                        </div>
                        <p className="font-mono font-semibold">Rp {(item.quantity * item.unit_price).toLocaleString('id-ID')}</p>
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
                      <span className="font-mono">Rp {selectedPO.ppn_amount?.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-lg border-t pt-2">
                    <span>Total PO</span>
                    <span className="font-mono text-blue-600">Rp {selectedPO.total_amount.toLocaleString('id-ID')}</span>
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
      </div>
    </Layout>
  );
}
