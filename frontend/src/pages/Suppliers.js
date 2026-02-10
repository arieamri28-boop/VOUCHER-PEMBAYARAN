import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import axios from 'axios';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function Suppliers() {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [formData, setFormData] = useState({
    nama_supplier: '',
    alamat_lengkap: '',
    nomor_npwp: '',
    nama_bank: '',
    nomor_rekening: '',
    nama_pemilik_rekening: '',
    email: '',
    nomor_kontak_person: '',
    nama_kontak_person: ''
  });

  useEffect(() => {
    fetchSuppliers();
    fetchBanks();
  }, []);

  const fetchSuppliers = async () => {
    try {
      const response = await axios.get(`${API_URL}/suppliers`);
      setSuppliers(response.data);
    } catch (error) {
      toast.error('Gagal memuat suppliers');
    } finally {
      setLoading(false);
    }
  };

  const fetchBanks = async () => {
    try {
      const response = await axios.get(`${API_URL}/banks`);
      setBanks(response.data);
    } catch (error) {
      console.error('Failed to fetch banks');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/suppliers`, formData);
      toast.success('Supplier berhasil ditambahkan!');
      setShowCreate(false);
      resetForm();
      fetchSuppliers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menambahkan supplier');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${API_URL}/suppliers/${selectedSupplier.id}`, formData);
      toast.success('Supplier berhasil diupdate!');
      setShowEdit(false);
      resetForm();
      fetchSuppliers();
    } catch (error) {
      toast.error('Gagal update supplier');
    }
  };

  const handleDelete = async (supplierId) => {
    if (!window.confirm('Yakin ingin menghapus supplier ini?')) return;
    try {
      await axios.delete(`${API_URL}/suppliers/${supplierId}`);
      toast.success('Supplier berhasil dihapus!');
      fetchSuppliers();
    } catch (error) {
      toast.error('Gagal menghapus supplier');
    }
  };

  const resetForm = () => {
    setFormData({
      nama_supplier: '',
      alamat_lengkap: '',
      nomor_npwp: '',
      nama_bank: '',
      nomor_rekening: '',
      nama_pemilik_rekening: '',
      email: '',
      nomor_kontak_person: '',
      nama_kontak_person: ''
    });
  };

  const openEdit = (supplier) => {
    setSelectedSupplier(supplier);
    setFormData({
      nama_supplier: supplier.nama_supplier,
      alamat_lengkap: supplier.alamat_lengkap,
      nomor_npwp: supplier.nomor_npwp,
      nama_bank: supplier.nama_bank || '',
      nomor_rekening: supplier.nomor_rekening,
      nama_pemilik_rekening: supplier.nama_pemilik_rekening,
      email: supplier.email,
      nomor_kontak_person: supplier.nomor_kontak_person || '',
      nama_kontak_person: supplier.nama_kontak_person || ''
    });
    setShowEdit(true);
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
      <div className="space-y-6" data-testid="suppliers-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Database Supplier</h1>
          {['purchasing', 'admin'].includes(user?.role) && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button data-testid="create-supplier-button" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="mr-2 h-4 w-4" /> Tambah Supplier
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Tambah Supplier Baru</DialogTitle>
                  <p className="text-sm text-slate-600">Semua field wajib diisi</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nama_supplier">Nama Supplier *</Label>
                      <Input
                        id="nama_supplier"
                        value={formData.nama_supplier}
                        onChange={(e) => setFormData({ ...formData, nama_supplier: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="alamat">Alamat Lengkap *</Label>
                    <textarea
                      id="alamat"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.alamat_lengkap}
                      onChange={(e) => setFormData({ ...formData, alamat_lengkap: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="npwp">Nomor NPWP *</Label>
                      <Input
                        id="npwp"
                        value={formData.nomor_npwp}
                        onChange={(e) => setFormData({ ...formData, nomor_npwp: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="bank">Nama Bank *</Label>
                      <select
                        id="bank"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.nama_bank}
                        onChange={(e) => setFormData({ ...formData, nama_bank: e.target.value })}
                        required
                      >
                        <option value="">-- Pilih Bank --</option>
                        {banks.map(bank => (
                          <option key={bank.kode} value={bank.nama_bank}>{bank.nama_bank}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rekening">Nomor Rekening *</Label>
                      <Input
                        id="rekening"
                        value={formData.nomor_rekening}
                        onChange={(e) => setFormData({ ...formData, nomor_rekening: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pemilik">Nama Pemilik Rekening *</Label>
                      <Input
                        id="pemilik"
                        value={formData.nama_pemilik_rekening}
                        onChange={(e) => setFormData({ ...formData, nama_pemilik_rekening: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nomor_kontak">Nomor Kontak Person * (10-13 digit)</Label>
                      <Input
                        id="nomor_kontak"
                        type="tel"
                        pattern="[0-9]{10,13}"
                        maxLength="13"
                        value={formData.nomor_kontak_person}
                        onChange={(e) => setFormData({ ...formData, nomor_kontak_person: e.target.value.replace(/[^0-9]/g, '') })}
                        placeholder="08123456789"
                        required
                      />
                      <p className="text-xs text-slate-500">Min 10 digit, Max 13 digit</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nama_kontak">Nama Kontak Person *</Label>
                      <Input
                        id="nama_kontak"
                        type="text"
                        value={formData.nama_kontak_person}
                        onChange={(e) => setFormData({ ...formData, nama_kontak_person: e.target.value })}
                        placeholder="John Doe"
                        required
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full" data-testid="submit-supplier-button">
                    Simpan Supplier
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Supplier</CardTitle>
          </CardHeader>
          <CardContent>
            {suppliers.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Nama Supplier</th>
                      <th className="px-4 py-3 text-sm font-semibold">Email</th>
                      <th className="px-4 py-3 text-sm font-semibold">Bank</th>
                      <th className="px-4 py-3 text-sm font-semibold">Nama Kontak</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((supplier) => (
                      <tr key={supplier.id} className="border-b hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold">{supplier.nama_supplier}</td>
                        <td className="px-4 py-3">{supplier.email}</td>
                        <td className="px-4 py-3 text-sm">{supplier.nama_bank || '-'}</td>
                        <td className="px-4 py-3">{supplier.nama_kontak_person || '-'}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedSupplier(supplier); setShowDetail(true); }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {['purchasing', 'admin'].includes(user?.role) && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => openEdit(supplier)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => handleDelete(supplier.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada supplier</p>
            )}
          </CardContent>
        </Card>

        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Supplier</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap supplier</p>
            </DialogHeader>
            {selectedSupplier && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Nama Supplier</p>
                    <p className="font-semibold">{selectedSupplier.nama_supplier}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Email</p>
                    <p className="font-semibold">{selectedSupplier.email}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Alamat Lengkap</p>
                    <p className="text-sm">{selectedSupplier.alamat_lengkap}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor NPWP</p>
                    <p className="font-mono">{selectedSupplier.nomor_npwp}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Bank</p>
                    <p className="font-semibold">{selectedSupplier.nama_bank || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor Rekening</p>
                    <p className="font-mono">{selectedSupplier.nomor_rekening}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nama Pemilik Rekening</p>
                    <p>{selectedSupplier.nama_pemilik_rekening}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor Kontak Person</p>
                    <p className="font-mono">{selectedSupplier.nomor_kontak_person || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nama Kontak Person</p>
                    <p>{selectedSupplier.nama_kontak_person || '-'}</p>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showEdit} onOpenChange={setShowEdit}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Supplier</DialogTitle>
              <p className="text-sm text-slate-600">Update data supplier</p>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_nama_supplier">Nama Supplier *</Label>
                  <Input
                    id="edit_nama_supplier"
                    value={formData.nama_supplier}
                    onChange={(e) => setFormData({ ...formData, nama_supplier: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_email">Email *</Label>
                  <Input
                    id="edit_email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_alamat">Alamat Lengkap *</Label>
                <textarea
                  id="edit_alamat"
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.alamat_lengkap}
                  onChange={(e) => setFormData({ ...formData, alamat_lengkap: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_npwp">Nomor NPWP *</Label>
                  <Input
                    id="edit_npwp"
                    value={formData.nomor_npwp}
                    onChange={(e) => setFormData({ ...formData, nomor_npwp: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_bank">Nama Bank *</Label>
                  <select
                    id="edit_bank"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.nama_bank}
                    onChange={(e) => setFormData({ ...formData, nama_bank: e.target.value })}
                    required
                  >
                    <option value="">-- Pilih Bank --</option>
                    {banks.map(bank => (
                      <option key={bank.kode} value={bank.nama_bank}>{bank.nama_bank}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_rekening">Nomor Rekening *</Label>
                  <Input
                    id="edit_rekening"
                    value={formData.nomor_rekening}
                    onChange={(e) => setFormData({ ...formData, nomor_rekening: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_pemilik">Nama Pemilik Rekening *</Label>
                  <Input
                    id="edit_pemilik"
                    value={formData.nama_pemilik_rekening}
                    onChange={(e) => setFormData({ ...formData, nama_pemilik_rekening: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_nomor_kontak">Nomor Kontak Person * (10-13 digit)</Label>
                  <Input
                    id="edit_nomor_kontak"
                    type="tel"
                    pattern="[0-9]{10,13}"
                    maxLength="13"
                    value={formData.nomor_kontak_person}
                    onChange={(e) => setFormData({ ...formData, nomor_kontak_person: e.target.value.replace(/[^0-9]/g, '') })}
                    placeholder="08123456789"
                    required
                  />
                  <p className="text-xs text-slate-500">Min 10 digit, Max 13 digit</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_nama_kontak">Nama Kontak Person *</Label>
                  <Input
                    id="edit_nama_kontak"
                    type="text"
                    value={formData.nama_kontak_person}
                    onChange={(e) => setFormData({ ...formData, nama_kontak_person: e.target.value })}
                    placeholder="John Doe"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full">
                Update Supplier
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

const OldFormFields = ({ idPrefix = '' }) => (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}nama_supplier`}>Nama Supplier *</Label>
          <Input
            id={`${idPrefix}nama_supplier`}
            value={formData.nama_supplier}
            onChange={(e) => setFormData({ ...formData, nama_supplier: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}email`}>Email *</Label>
          <Input
            id={`${idPrefix}email`}
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}alamat`}>Alamat Lengkap *</Label>
        <textarea
          id={`${idPrefix}alamat`}
          className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={formData.alamat_lengkap}
          onChange={(e) => setFormData({ ...formData, alamat_lengkap: e.target.value })}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}npwp`}>Nomor NPWP *</Label>
          <Input
            id={`${idPrefix}npwp`}
            value={formData.nomor_npwp}
            onChange={(e) => setFormData({ ...formData, nomor_npwp: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}bank`}>Nama Bank *</Label>
          <select
            id={`${idPrefix}bank`}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={formData.nama_bank}
            onChange={(e) => setFormData({ ...formData, nama_bank: e.target.value })}
            required
          >
            <option value="">-- Pilih Bank --</option>
            {banks.map(bank => (
              <option key={bank.kode} value={bank.nama_bank}>{bank.nama_bank}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}rekening`}>Nomor Rekening *</Label>
          <Input
            id={`${idPrefix}rekening`}
            value={formData.nomor_rekening}
            onChange={(e) => setFormData({ ...formData, nomor_rekening: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}pemilik`}>Nama Pemilik Rekening *</Label>
          <Input
            id={`${idPrefix}pemilik`}
            value={formData.nama_pemilik_rekening}
            onChange={(e) => setFormData({ ...formData, nama_pemilik_rekening: e.target.value })}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}nomor_kontak`}>Nomor Kontak Person * (10-13 digit)</Label>
          <Input
            id={`${idPrefix}nomor_kontak`}
            type="tel"
            pattern="[0-9]{10,13}"
            maxLength="13"
            value={formData.nomor_kontak_person}
            onChange={(e) => setFormData({ ...formData, nomor_kontak_person: e.target.value.replace(/[^0-9]/g, '') })}
            placeholder="08123456789"
            required
          />
          <p className="text-xs text-slate-500">Min 10 digit, Max 13 digit</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}nama_kontak`}>Nama Kontak Person *</Label>
          <Input
            id={`${idPrefix}nama_kontak`}
            type="text"
            value={formData.nama_kontak_person}
            onChange={(e) => setFormData({ ...formData, nama_kontak_person: e.target.value })}
            placeholder="John Doe"
            required
          />
        </div>
      </div>
    </>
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
      <div className="space-y-6" data-testid="suppliers-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Database Supplier</h1>
          {['purchasing', 'admin'].includes(user?.role) && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button data-testid="create-supplier-button" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="mr-2 h-4 w-4" /> Tambah Supplier
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Tambah Supplier Baru</DialogTitle>
                  <p className="text-sm text-slate-600">Semua field wajib diisi</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <FormFields idPrefix="create_" />
                  <Button type="submit" className="w-full" data-testid="submit-supplier-button">
                    Simpan Supplier
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Supplier</CardTitle>
          </CardHeader>
          <CardContent>
            {suppliers.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Nama Supplier</th>
                      <th className="px-4 py-3 text-sm font-semibold">Email</th>
                      <th className="px-4 py-3 text-sm font-semibold">Bank</th>
                      <th className="px-4 py-3 text-sm font-semibold">Nama Kontak</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((supplier) => (
                      <tr key={supplier.id} className="border-b hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold">{supplier.nama_supplier}</td>
                        <td className="px-4 py-3">{supplier.email}</td>
                        <td className="px-4 py-3 text-sm">{supplier.nama_bank || '-'}</td>
                        <td className="px-4 py-3">{supplier.nama_kontak_person || '-'}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedSupplier(supplier); setShowDetail(true); }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {['purchasing', 'admin'].includes(user?.role) && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => openEdit(supplier)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => handleDelete(supplier.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada supplier</p>
            )}
          </CardContent>
        </Card>

        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Supplier</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap supplier</p>
            </DialogHeader>
            {selectedSupplier && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Nama Supplier</p>
                    <p className="font-semibold">{selectedSupplier.nama_supplier}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Email</p>
                    <p className="font-semibold">{selectedSupplier.email}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Alamat Lengkap</p>
                    <p className="text-sm">{selectedSupplier.alamat_lengkap}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor NPWP</p>
                    <p className="font-mono">{selectedSupplier.nomor_npwp}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Bank</p>
                    <p className="font-semibold">{selectedSupplier.nama_bank || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor Rekening</p>
                    <p className="font-mono">{selectedSupplier.nomor_rekening}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nama Pemilik Rekening</p>
                    <p>{selectedSupplier.nama_pemilik_rekening}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nomor Kontak Person</p>
                    <p className="font-mono">{selectedSupplier.nomor_kontak_person || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Nama Kontak Person</p>
                    <p>{selectedSupplier.nama_kontak_person || '-'}</p>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showEdit} onOpenChange={setShowEdit}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Supplier</DialogTitle>
              <p className="text-sm text-slate-600">Update data supplier</p>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <FormFields idPrefix="edit_" />
              <Button type="submit" className="w-full">
                Update Supplier
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
