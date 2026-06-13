import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import axios from 'axios';
import { Plus, Trash2, FileText } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function RequestTypes() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  const fetchTypes = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/internal/request-types/all`);
      setTypes(res.data);
    } catch (error) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTypes(); }, [fetchTypes]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return toast.error('Nama wajib diisi');
    setAddLoading(true);
    try {
      await axios.post(`${API_URL}/internal/request-types`, { name: newName });
      toast.success('Tipe request berhasil ditambahkan');
      setShowAdd(false);
      setNewName('');
      fetchTypes();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menambahkan');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Hapus tipe "${name}"?`)) return;
    try {
      await axios.delete(`${API_URL}/internal/request-types/${id}`);
      toast.success('Tipe request dihapus');
      fetchTypes();
    } catch (error) {
      toast.error('Gagal menghapus');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6" data-testid="request-types-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Tipe Request</h1>
            <p className="text-slate-500 mt-1">Kelola daftar tipe request untuk Internal Payment</p>
          </div>
          <Button className="bg-red-600 hover:bg-red-700" onClick={() => setShowAdd(true)} data-testid="add-request-type">
            <Plus className="h-4 w-4 mr-2" /> Tambah Tipe
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Tipe Request ({types.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {types.map((t, idx) => (
                <div key={t.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border hover:bg-slate-100" data-testid={`request-type-${t.id}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-slate-400 w-8">{idx + 1}.</span>
                    <FileText className="h-4 w-4 text-red-500" />
                    <span className="font-medium">{t.name}</span>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => handleDelete(t.id, t.name)} data-testid={`delete-type-${t.id}`}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
              {types.length === 0 && (
                <p className="text-center py-8 text-slate-500">Belum ada tipe request</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Tambah Tipe Request</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama tipe request (contoh: PERJALANAN DINAS)"
                className="uppercase"
                required
                data-testid="new-type-name"
              />
              <Button type="submit" className="w-full bg-red-600 hover:bg-red-700" disabled={addLoading} data-testid="submit-type">
                {addLoading ? 'Menyimpan...' : 'Tambah'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
