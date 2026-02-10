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
  const [suppliers, setSuppliers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedPO, setSelectedPO] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [formData, setFormData] = useState({
    supplier_id: '',
    company_id: '',
    alamat_pengiriman: [''],
    termin_pembayaran: 30,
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
      toast.error('Gagal memuat purchase orders');
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await axios.get(`${API_URL}/suppliers`);
      setSuppliers(response.data);
    } catch (error) {
      console.error('Failed to fetch suppliers');
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await axios.get(`${API_URL}/companies`);
      setCompanies(response.data);
    } catch (error) {
      console.error('Failed to fetch companies');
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
    newItems[index][field] = field === 'name' || field === 'delivery_date' ? value : parseFloat(value) || 0;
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

  const subtotal = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  const ppnAmount = formData.has_ppn ? subtotal * (formData.ppn_percentage / 100) : 0;
  const totalAmount = subtotal + ppnAmount;

  const handleCreate = async (e) => {
    e.preventDefault();
    
    if (!formData.supplier_id || !formData.company_id) {
      toast.error('Pilih supplier dan perusahaan tujuan');
      return;
    }

    try {
      await axios.post(`${API_URL}/purchase-orders`, formData);
      toast.success('Purchase order berhasil dibuat!');
      setShowCreate(false);
      setFormData({
        supplier_id: '',
        company_id: '',
        alamat_pengiriman: [''],
        termin_pembayaran: 30,
        jenis_pengiriman: 'full',
        items: [{ name: '', quantity: 1, unit_price: 0, delivery_date: '' }],
        has_ppn: false,
        ppn_percentage: 11,
        notes: ''
      });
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

  if (loading) {
    return (
      <Layout>
        <div className=\"flex items-center justify-center h-96\">
          <div className=\"animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600\"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className=\"space-y-6\" data-testid=\"purchase-orders-page\">
        <div className=\"flex items-center justify-between\">
          <h1 className=\"text-3xl font-bold\" style={{ fontFamily: 'Manrope, sans-serif' }}>Purchase Orders</h1>
          {user?.role === 'purchasing' && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button data-testid=\"create-po-button\" className=\"bg-blue-600 hover:bg-blue-700\">
                  <Plus className=\"mr-2 h-4 w-4\" /> Buat PO Baru
                </Button>
              </DialogTrigger>
              <DialogContent className=\"max-w-4xl max-h-[90vh] overflow-y-auto\">
                <DialogHeader>
                  <DialogTitle>Buat Purchase Order Baru</DialogTitle>
                  <p className=\"text-sm text-slate-600\">Isi form lengkap untuk membuat PO</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className=\"space-y-4\">
                  {/* Supplier & Company */}
                  <div className=\"grid grid-cols-2 gap-4\">
                    <div className=\"space-y-2\">
                      <Label htmlFor=\"supplier\">Supplier *</Label>
                      <select
                        id=\"supplier\"
                        data-testid=\"po-supplier-select\"
                        className=\"flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm\"
                        value={formData.supplier_id}
                        onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                        required
                      >
                        <option value=\"\">-- Pilih Supplier --</option>
                        {suppliers.map(s => (
                          <option key={s.id} value={s.id}>{s.nama_supplier}</option>
                        ))}
                      </select>
                    </div>

                    <div className=\"space-y-2\">
                      <Label htmlFor=\"company\">Ditujukan Untuk *</Label>
                      <select
                        id=\"company\"
                        data-testid=\"po-company-select\"
                        className=\"flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm\"
                        value={formData.company_id}
                        onChange={(e) => setFormData({ ...formData, company_id: e.target.value })}
                        required
                      >
                        <option value=\"\">-- Pilih Perusahaan --</option>
                        {companies.map(c => (
                          <option key={c.id} value={c.id}>{c.nama_perusahaan}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Alamat Pengiriman */}
                  <div className=\"space-y-3\">
                    <div className=\"flex items-center justify-between\">
                      <Label>Alamat Pengiriman *</Label>
                      <Button type=\"button\" size=\"sm\" onClick={handleAddAddress}>
                        <Plus className=\"h-4 w-4\" />
                      </Button>
                    </div>
                    {formData.alamat_pengiriman.map((address, index) => (
                      <div key={index} className=\"flex gap-2\">
                        <Input
                          value={address}
                          onChange={(e) => handleAddressChange(index, e.target.value)}
                          placeholder=\"Alamat lengkap\"
                          required
                        />
                        {formData.alamat_pengiriman.length > 1 && (
                          <Button type=\"button\" variant=\"destructive\" size=\"sm\" onClick={() => handleRemoveAddress(index)}>
                            <Trash2 className=\"h-4 w-4\" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Termin & Jenis Pengiriman */}
                  <div className=\"grid grid-cols-2 gap-4\">
                    <div className=\"space-y-2\">
                      <Label htmlFor=\"termin\">Termin Pembayaran *</Label>
                      <select
                        id=\"termin\"
                        className=\"flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm\"
                        value={formData.termin_pembayaran}
                        onChange={(e) => setFormData({ ...formData, termin_pembayaran: parseInt(e.target.value) })}
                      >
                        <option value={7}>7 Hari</option>
                        <option value={14}>14 Hari</option>
                        <option value={20}>20 Hari</option>
                        <option value={30}>30 Hari</option>
                      </select>
                    </div>

                    <div className=\"space-y-2\">
                      <Label htmlFor=\"jenis\">Jenis Pengiriman *</Label>
                      <select
                        id=\"jenis\"
                        className=\"flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm\"
                        value={formData.jenis_pengiriman}
                        onChange={(e) => setFormData({ ...formData, jenis_pengiriman: e.target.value })}
                      >
                        <option value=\"full\">Full</option>
                        <option value=\"partial\">Partial</option>
                      </select>
                    </div>
                  </div>

                  {/* Items */}
                  <div className=\"space-y-3\">
                    <div className=\"flex items-center justify-between\">
                      <Label>Items *</Label>
                      <Button type=\"button\" size=\"sm\" onClick={handleAddItem} data-testid=\"add-item-button\">
                        <Plus className=\"h-4 w-4\" />
                      </Button>
                    </div>
                    {formData.items.map((item, index) => (
                      <div key={index} className=\"grid grid-cols-12 gap-2 items-end\">
                        <div className={formData.jenis_pengiriman === 'partial' ? 'col-span-4' : 'col-span-5'}>
                          <Label className=\"text-xs\">Nama Item</Label>
                          <Input
                            value={item.name}
                            onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                            placeholder=\"Nama item\"
                            required
                          />
                        </div>
                        <div className=\"col-span-2\">
                          <Label className=\"text-xs\">Qty</Label>
                          <Input
                            type=\"number\"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                            min=\"1\"
                            required
                          />
                        </div>
                        <div className=\"col-span-3\">
                          <Label className=\"text-xs\">Harga Satuan</Label>
                          <Input
                            type=\"number\"
                            value={item.unit_price}
                            onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                            min=\"0\"
                            required
                          />
                        </div>
                        {formData.jenis_pengiriman === 'partial' && (
                          <div className=\"col-span-2\">
                            <Label className=\"text-xs\">Tgl Kirim</Label>
                            <Input
                              type=\"date\"
                              value={item.delivery_date}
                              onChange={(e) => handleItemChange(index, 'delivery_date', e.target.value)}
                            />
                          </div>
                        )}
                        {formData.items.length > 1 && (
                          <div className=\"col-span-1\">
                            <Button type=\"button\" variant=\"destructive\" size=\"sm\" onClick={() => handleRemoveItem(index)}>
                              <Trash2 className=\"h-4 w-4\" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Calculation */}
                  <div className=\"bg-slate-100 p-4 rounded-lg space-y-2\">
                    <div className=\"flex justify-between\">
                      <span className=\"font-semibold\">Subtotal:</span>
                      <span className=\"font-mono\">Rp {subtotal.toLocaleString('id-ID')}</span>
                    </div>
                    
                    <div className=\"flex items-center gap-4\">
                      <input
                        type=\"checkbox\"
                        id=\"has_ppn\"
                        checked={formData.has_ppn}
                        onChange={(e) => setFormData({ ...formData, has_ppn: e.target.checked })}
                      />
                      <Label htmlFor=\"has_ppn\">Termasuk PPN</Label>
                      
                      {formData.has_ppn && (
                        <div className=\"flex items-center gap-2\">
                          <Input
                            type=\"number\"
                            value={formData.ppn_percentage}
                            onChange={(e) => setFormData({ ...formData, ppn_percentage: parseFloat(e.target.value) || 0 })}
                            className=\"w-20\"
                            min=\"0\"
                            max=\"100\"
                          />
                          <span>%</span>
                        </div>
                      )}
                    </div>

                    {formData.has_ppn && (
                      <div className=\"flex justify-between\">
                        <span className=\"font-semibold\">PPN ({formData.ppn_percentage}%):</span>
                        <span className=\"font-mono\">Rp {ppnAmount.toLocaleString('id-ID')}</span>
                      </div>
                    )}

                    <div className=\"flex justify-between text-lg border-t pt-2\">
                      <span className=\"font-bold\">Total PO:</span>
                      <span className=\"font-mono font-bold text-blue-600\">Rp {totalAmount.toLocaleString('id-ID')}</span>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className=\"space-y-2\">
                    <Label htmlFor=\"notes\">Catatan (Optional)</Label>
                    <textarea
                      id=\"notes\"
                      className=\"flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm\"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>

                  <Button type=\"submit\" className=\"w-full\" data-testid=\"submit-po-button\">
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
              <div className=\"overflow-x-auto\">
                <table className=\"w-full\">
                  <thead>
                    <tr className=\"bg-slate-50 text-left\">
                      <th className=\"px-4 py-3 text-sm font-semibold\">PO Number</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Tanggal</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Supplier</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Company</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Total</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Status</th>
                      <th className=\"px-4 py-3 text-sm font-semibold\">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pos.map((po) => (
                      <tr key={po.id} className=\"border-b hover:bg-slate-50\" data-testid={`po-row-${po.id}`}>
                        <td className=\"px-4 py-3 font-mono text-sm font-semibold\">{po.po_number}</td>
                        <td className=\"px-4 py-3 text-sm\">{new Date(po.po_date).toLocaleDateString('id-ID')}</td>
                        <td className=\"px-4 py-3\">{po.supplier_name}</td>
                        <td className=\"px-4 py-3\">{po.company_name}</td>
                        <td className=\"px-4 py-3 font-mono\">Rp {po.total_amount.toLocaleString('id-ID')}</td>
                        <td className=\"px-4 py-3\"><StatusBadge status={po.status} /></td>
                        <td className=\"px-4 py-3\">
                          <div className=\"flex gap-2\">
                            <Button
                              size=\"sm\"
                              variant=\"outline\"
                              onClick={() => { setSelectedPO(po); setShowDetail(true); }}
                              data-testid={`view-po-${po.id}`}
                            >
                              <Eye className=\"h-4 w-4\" />
                            </Button>
                            {po.status === 'draft' && po.created_by === user?.id && (
                              <Button
                                size=\"sm\"
                                onClick={() => handleSubmit(po.id)}
                                data-testid={`submit-po-${po.id}`}
                              >
                                <Send className=\"h-4 w-4\" />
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
              <p className=\"text-slate-500 text-center py-8\">Belum ada purchase order</p>
            )}
          </CardContent>
        </Card>

        {/* Detail Dialog */}
        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className=\"max-w-4xl max-h-[90vh] overflow-y-auto\">
            <DialogHeader>
              <DialogTitle>Detail Purchase Order</DialogTitle>
              <p className=\"text-sm text-slate-600\">Informasi lengkap PO</p>
            </DialogHeader>
            {selectedPO && (
              <div className=\"space-y-4\">
                <WorkflowStepper currentStatus={selectedPO.status} />
                
                <div className=\"grid grid-cols-3 gap-4\">
                  <div>
                    <p className=\"text-sm text-slate-600\">PO Number</p>
                    <p className=\"font-mono font-semibold\">{selectedPO.po_number}</p>
                  </div>
                  <div>
                    <p className=\"text-sm text-slate-600\">Tanggal PO</p>
                    <p className=\"font-semibold\">{new Date(selectedPO.po_date).toLocaleDateString('id-ID')}</p>
                  </div>
                  <div>
                    <p className=\"text-sm text-slate-600\">Status</p>
                    <StatusBadge status={selectedPO.status} />
                  </div>
                </div>

                <div className=\"grid grid-cols-2 gap-4\">
                  <div>
                    <p className=\"text-sm text-slate-600\">Supplier</p>
                    <p className=\"font-semibold\">{selectedPO.supplier_name}</p>
                  </div>
                  <div>
                    <p className=\"text-sm text-slate-600\">Ditujukan Untuk</p>
                    <p className=\"font-semibold\">{selectedPO.company_name}</p>
                  </div>
                </div>

                <div className=\"grid grid-cols-2 gap-4\">
                  <div>
                    <p className=\"text-sm text-slate-600\">Termin Pembayaran</p>
                    <p className=\"font-semibold\">{selectedPO.termin_pembayaran} Hari</p>
                  </div>
                  <div>
                    <p className=\"text-sm text-slate-600\">Jenis Pengiriman</p>
                    <p className=\"font-semibold capitalize\">{selectedPO.jenis_pengiriman}</p>
                  </div>
                </div>

                <div>
                  <p className=\"text-sm text-slate-600 mb-2\">Alamat Pengiriman</p>
                  <div className=\"bg-slate-50 rounded-lg p-3 space-y-1\">
                    {selectedPO.alamat_pengiriman.map((addr, idx) => (
                      <p key={idx} className=\"text-sm\">{idx + 1}. {addr}</p>
                    ))}
                  </div>
                </div>

                <div>
                  <p className=\"text-sm text-slate-600 mb-2\">Items</p>
                  <div className=\"bg-slate-50 rounded-lg p-4 space-y-2\">
                    {selectedPO.items.map((item, index) => (
                      <div key={index} className=\"flex justify-between items-center\">
                        <div>
                          <p className=\"font-semibold\">{item.name}</p>
                          <p className=\"text-sm text-slate-600\">
                            {item.quantity} x Rp {item.unit_price.toLocaleString('id-ID')}
                            {item.delivery_date && ` | Kirim: ${new Date(item.delivery_date).toLocaleDateString('id-ID')}`}
                          </p>
                        </div>
                        <p className=\"font-mono font-semibold\">Rp {(item.quantity * item.unit_price).toLocaleString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className=\"bg-blue-50 p-4 rounded-lg space-y-2\">
                  <div className=\"flex justify-between\">
                    <span className=\"font-semibold\">Subtotal:</span>
                    <span className=\"font-mono\">Rp {selectedPO.subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  {selectedPO.has_ppn && (
                    <div className=\"flex justify-between\">
                      <span className=\"font-semibold\">PPN ({selectedPO.ppn_percentage}%):</span>
                      <span className=\"font-mono\">Rp {selectedPO.ppn_amount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className=\"flex justify-between text-lg border-t pt-2\">
                    <span className=\"font-bold\">Total:</span>
                    <span className=\"font-mono font-bold text-blue-600\">Rp {selectedPO.total_amount.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {selectedPO.notes && (
                  <div>
                    <p className=\"text-sm text-slate-600\">Catatan</p>
                    <p className=\"text-sm\">{selectedPO.notes}</p>
                  </div>
                )}

                <div>
                  <p className=\"text-sm text-slate-600\">Created By</p>
                  <p className=\"font-semibold\">{selectedPO.created_by_name}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
