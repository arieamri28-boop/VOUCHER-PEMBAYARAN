import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import axios from 'axios';
import { Plus, Edit2, Trash2, Search, UserCircle } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function Recipients() {
  const { user } = useAuth();
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRecipient, setEditingRecipient] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    nama: '',
    nomor_rekening: '',
    nama_bank: '',
    kode_bank: '',
    nomor_wa: '',
    email: '',
    alamat: '',
    kota: ''
  });

  useEffect(() => {
    fetchRecipients();
  }, []);

  const fetchRecipients = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/recipients`);
      setRecipients(res.data);
    } catch (error) {
      toast.error('Gagal memuat data penerima');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      nama: '',
      nomor_rekening: '',
      nama_bank: '',
      kode_bank: '',
      nomor_wa: '',
      email: '',
      alamat: '',
      kota: ''
    });
    setEditingRecipient(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingRecipient) {
        await axios.put(`${API_URL}/recipients/${editingRecipient.id}`, formData);
        toast.success('Data penerima berhasil diupdate');
      } else {
        await axios.post(`${API_URL}/recipients`, formData);
        toast.success('Data penerima berhasil ditambahkan');
      }
      setShowForm(false);
      resetForm();
      fetchRecipients();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menyimpan data');
    }
  };

  const handleEdit = (recipient) => {
    setEditingRecipient(recipient);
    setFormData({
      nama: recipient.nama || '',
      nomor_rekening: recipient.nomor_rekening || '',
      nama_bank: recipient.nama_bank || '',
      kode_bank: recipient.kode_bank || '',
      nomor_wa: recipient.nomor_wa || '',
      email: recipient.email || '',
      alamat: recipient.alamat || '',
      kota: recipient.kota || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus data penerima ini?')) return;
    try {
      await axios.delete(`${API_URL}/recipients/${id}`);
      toast.success('Data penerima berhasil dihapus');
      fetchRecipients();
    } catch (error) {
      toast.error('Gagal menghapus data');
    }
  };

  const filteredRecipients = recipients.filter(r =>
    r.nama?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.nama_bank?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.nomor_rekening?.includes(searchTerm)
  );

  const canManage = user?.role === 'admin' || user?.role === 'approval';

  return (
    <Layout>
      <div className="space-y-6" data-testid="recipients-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Data Penerima</h1>
            <p className="text-slate-500 mt-1">Kelola data penerima untuk payment request</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama/bank/rekening..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-64"
                data-testid="search-recipient"
              />
            </div>
            {canManage && (
              <Button
                onClick={() => { resetForm(); setShowForm(true); }}
                className="bg-purple-600 hover:bg-purple-700"
                data-testid="add-recipient-btn"
              >
                <Plus className="h-4 w-4 mr-2" /> Tambah Penerima
              </Button>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-5 w-5 text-purple-600" />
              Daftar Penerima
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              </div>
            ) : filteredRecipients.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Nama</th>
                      <th className="px-4 py-3 text-sm font-semibold">No. Rekening</th>
                      <th className="px-4 py-3 text-sm font-semibold">Nama Bank</th>
                      <th className="px-4 py-3 text-sm font-semibold">Kode Bank</th>
                      <th className="px-4 py-3 text-sm font-semibold">No. WA</th>
                      <th className="px-4 py-3 text-sm font-semibold">Email</th>
                      <th className="px-4 py-3 text-sm font-semibold">Kota</th>
                      {canManage && <th className="px-4 py-3 text-sm font-semibold">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecipients.map((recipient) => (
                      <tr key={recipient.id} className="border-b hover:bg-slate-50" data-testid={`recipient-row-${recipient.id}`}>
                        <td className="px-4 py-3 font-semibold">{recipient.nama}</td>
                        <td className="px-4 py-3 font-mono text-sm">{recipient.nomor_rekening}</td>
                        <td className="px-4 py-3">{recipient.nama_bank}</td>
                        <td className="px-4 py-3 font-mono text-sm">{recipient.kode_bank || '-'}</td>
                        <td className="px-4 py-3">{recipient.nomor_wa || '-'}</td>
                        <td className="px-4 py-3 text-sm">{recipient.email || '-'}</td>
                        <td className="px-4 py-3">{recipient.kota || '-'}</td>
                        {canManage && (
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleEdit(recipient)}
                                data-testid={`edit-recipient-${recipient.id}`}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDelete(recipient.id)}
                                data-testid={`delete-recipient-${recipient.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada data penerima</p>
            )}
          </CardContent>
        </Card>

        {/* Form Dialog */}
        <Dialog open={showForm} onOpenChange={setShowForm}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {editingRecipient ? 'Edit Data Penerima' : 'Tambah Data Penerima'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="nama">Nama Penerima *</Label>
                  <Input
                    id="nama"
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value.toUpperCase() })}
                    required
                    data-testid="input-nama"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="nomor_rekening">No. Rekening *</Label>
                  <Input
                    id="nomor_rekening"
                    value={formData.nomor_rekening}
                    onChange={(e) => setFormData({ ...formData, nomor_rekening: e.target.value.toUpperCase() })}
                    required
                    data-testid="input-rekening"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="nama_bank">Nama Bank *</Label>
                  <Input
                    id="nama_bank"
                    value={formData.nama_bank}
                    onChange={(e) => setFormData({ ...formData, nama_bank: e.target.value.toUpperCase() })}
                    required
                    placeholder="Contoh: BANK BSI, PT. BANK CENTRAL ASIA Tbk."
                    data-testid="input-bank"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="kode_bank">Kode Bank</Label>
                  <Input
                    id="kode_bank"
                    value={formData.kode_bank}
                    onChange={(e) => setFormData({ ...formData, kode_bank: e.target.value.toUpperCase() })}
                    placeholder="Contoh: 451, CENAIDJA"
                    data-testid="input-kode-bank"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="nomor_wa">No. WhatsApp</Label>
                  <Input
                    id="nomor_wa"
                    value={formData.nomor_wa}
                    onChange={(e) => setFormData({ ...formData, nomor_wa: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    data-testid="input-wa"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value.toLowerCase() })}
                    data-testid="input-email"
                    className="lowercase"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="alamat">Alamat</Label>
                  <Input
                    id="alamat"
                    value={formData.alamat}
                    onChange={(e) => setFormData({ ...formData, alamat: e.target.value.toUpperCase() })}
                    data-testid="input-alamat"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="kota">Kota</Label>
                  <Input
                    id="kota"
                    value={formData.kota}
                    onChange={(e) => setFormData({ ...formData, kota: e.target.value.toUpperCase() })}
                    placeholder="Contoh: MAKASSAR"
                    data-testid="input-kota"
                    className="uppercase"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Batal
                </Button>
                <Button type="submit" className="bg-purple-600 hover:bg-purple-700" data-testid="submit-recipient">
                  {editingRecipient ? 'Update' : 'Simpan'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
