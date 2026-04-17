import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import axios from 'axios';
import { Users as UsersIcon, Plus } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const roleNames = {
  purchasing: 'Purchasing',
  gudang: 'Gudang',
  account_payable: 'Account Payable',
  internal: 'Internal',
  approval: 'Approval',
  admin: 'Admin'
};

const roleColors = {
  purchasing: 'bg-blue-100 text-blue-700',
  gudang: 'bg-orange-100 text-orange-700',
  account_payable: 'bg-emerald-100 text-emerald-700',
  internal: 'bg-purple-100 text-purple-700',
  approval: 'bg-indigo-100 text-indigo-700',
  admin: 'bg-slate-100 text-slate-700'
};

export default function Users() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddUser, setShowAddUser] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'purchasing', nomor_rekening: '', nama_bank: '', nomor_wa: '' });

  useEffect(() => {
    if (user?.role !== 'admin') {
      toast.error('Access denied');
      return;
    }
    fetchUsers();
  }, [user]);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/users`);
      setUsers(response.data);
    } catch (error) {
      toast.error('Gagal memuat users');
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setAddLoading(true);
    try {
      await axios.post(`${API_URL}/auth/register`, newUser);
      toast.success('User berhasil ditambahkan');
      setShowAddUser(false);
      setNewUser({ name: '', email: '', password: '', role: 'purchasing', nomor_rekening: '', nama_bank: '', nomor_wa: '' });
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menambahkan user');
    } finally {
      setAddLoading(false);
    }
  };

  if (user?.role !== 'admin') {
    return (
      <Layout>
        <div className="text-center py-16">
          <p className="text-slate-600">Access denied. Admin only.</p>
        </div>
      </Layout>
    );
  }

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
      <div className="space-y-6" data-testid="users-page">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UsersIcon className="h-8 w-8 text-red-600" />
            <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>User Management</h1>
          </div>
          <Button className="bg-red-600 hover:bg-red-700" onClick={() => setShowAddUser(true)} data-testid="add-user-btn">
            <Plus className="h-4 w-4 mr-2" /> Tambah User
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Pengguna</CardTitle>
          </CardHeader>
          <CardContent>
            {users.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Name</th>
                      <th className="px-4 py-3 text-sm font-semibold">Email</th>
                      <th className="px-4 py-3 text-sm font-semibold">Role</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b hover:bg-slate-50" data-testid={`user-row-${u.id}`}>
                        <td className="px-4 py-3 font-semibold">{u.name}</td>
                        <td className="px-4 py-3">{u.email}</td>
                        <td className="px-4 py-3">
                          <span className={`px-3 py-1 rounded-md text-xs font-medium ${roleColors[u.role]}`}>
                            {roleNames[u.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-3 py-1 rounded-md text-xs font-medium ${
                            u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          {new Date(u.created_at).toLocaleDateString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500 text-center py-8">Belum ada user</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-red-50 border-red-200">
          <CardHeader>
            <CardTitle className="text-red-900">Role Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {Object.entries(roleNames).map(([key, name]) => {
                const count = users.filter(u => u.role === key).length;
                return (
                  <div key={key} className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-sm text-slate-600">{name}</p>
                    <p className="text-2xl font-bold text-slate-900">{count}</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Add User Dialog */}
        <Dialog open={showAddUser} onOpenChange={setShowAddUser}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Tambah User Baru</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddUser} className="space-y-3">
              <div className="space-y-1">
                <Label>Nama Lengkap</Label>
                <Input value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} required data-testid="new-user-name" />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input type="email" value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} required data-testid="new-user-email" />
              </div>
              <div className="space-y-1">
                <Label>Password</Label>
                <Input type="password" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} required data-testid="new-user-password" />
              </div>
              <div className="space-y-1">
                <Label>Role</Label>
                <select className="flex h-10 w-full rounded-md border px-3 py-2 text-sm" value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})} data-testid="new-user-role">
                  <option value="purchasing">Purchasing</option>
                  <option value="gudang">Gudang</option>
                  <option value="account_payable">Account Payable</option>
                  <option value="internal">Internal</option>
                  <option value="approval">Approval</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>No. Rekening</Label>
                  <Input value={newUser.nomor_rekening} onChange={(e) => setNewUser({...newUser, nomor_rekening: e.target.value})} placeholder="Opsional" />
                </div>
                <div className="space-y-1">
                  <Label>Nama Bank</Label>
                  <Input value={newUser.nama_bank} onChange={(e) => setNewUser({...newUser, nama_bank: e.target.value})} placeholder="Opsional" />
                </div>
              </div>
              <div className="space-y-1">
                <Label>No. WA</Label>
                <Input value={newUser.nomor_wa} onChange={(e) => setNewUser({...newUser, nomor_wa: e.target.value})} placeholder="Opsional" />
              </div>
              <Button type="submit" className="w-full bg-red-600 hover:bg-red-700" disabled={addLoading} data-testid="submit-new-user">
                {addLoading ? 'Menyimpan...' : 'Tambah User'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}