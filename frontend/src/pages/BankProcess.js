import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { AdminBulkActions } from '../components/AdminBulkActions';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import axios from 'axios';
import { Download, RefreshCw, Building2, Calculator, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function BankProcess() {
  const { user } = useAuth();
  const [bsiData, setBsiData] = useState({ selected: { items: [] }, exported: { items: [] }, uploaded: { items: [] } });
  const [briData, setBriData] = useState({ selected: { items: [] }, exported: { items: [] }, uploaded: { items: [] } });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState('BSI');
  // Delete state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bsiRes, briRes] = await Promise.all([
        axios.get(`${API_URL}/bank-process/summary/BSI`),
        axios.get(`${API_URL}/bank-process/summary/BRI`)
      ]);
      setBsiData(bsiRes.data);
      setBriData(briRes.data);
    } catch (error) {
      toast.error('Gagal memuat data proses bank');
    } finally {
      setLoading(false);
    }
  };

  // Admin delete functions
  const openDeleteDialog = (item) => {
    setItemToDelete(item);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async (reason) => {
    if (!itemToDelete) return;
    
    setDeleteLoading(true);
    try {
      await axios.delete(`${API_URL}/admin/transactions/bank_process/${itemToDelete.id}`, {
        data: { reason }
      });
      toast.success(`${itemToDelete.request_number} berhasil dihapus`);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menghapus data');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleUpdateItem = async (itemId, field, value) => {
    try {
      const updateData = { [field]: parseFloat(value) || 0 };
      await axios.put(`${API_URL}/bank-process/${itemId}`, updateData);
      toast.success('Data berhasil diupdate');
      fetchData();
    } catch (error) {
      toast.error('Gagal mengupdate data');
    }
  };

  const handleExport = async (bankType, includeExported = false) => {
    setExporting(true);
    try {
      const response = await axios.post(
        `${API_URL}/bank-process/export/${bankType}?include_exported=${includeExported}`,
        {},
        { responseType: 'blob' }
      );
      
      const contentDisposition = response.headers['content-disposition'];
      let filename = `${bankType}_Payment_${new Date().toISOString().split('T')[0]}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (match) filename = match[1].replace(/['"]/g, '');
      }
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success(`Export ${bankType} berhasil!${includeExported ? ' (Termasuk data yang sudah di-export)' : ' Data dipindahkan ke Upload Bukti.'}`);
      fetchData();
    } catch (error) {
      if (error.response?.status === 404) {
        toast.error('Tidak ada data untuk di-export');
      } else {
        toast.error('Gagal export data');
      }
    } finally {
      setExporting(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('id-ID').format(value || 0);
  };

  const renderItemsTable = (items, isEditable = true) => {
    if (!items || items.length === 0) {
      return <p className="text-slate-500 text-center py-8">Tidak ada data</p>;
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left">
              <th className="px-3 py-2 font-semibold">No. Request</th>
              <th className="px-3 py-2 font-semibold">Tipe</th>
              <th className="px-3 py-2 font-semibold">Perusahaan</th>
              <th className="px-3 py-2 font-semibold">Penerima</th>
              <th className="px-3 py-2 font-semibold">Rekening</th>
              <th className="px-3 py-2 font-semibold">Bank</th>
              <th className="px-3 py-2 font-semibold text-right">Nilai Pengajuan</th>
              <th className="px-3 py-2 font-semibold text-right">Sebelum PPN</th>
              <th className="px-3 py-2 font-semibold">Admin Bank</th>
              <th className="px-3 py-2 font-semibold">PPh (%)</th>
              <th className="px-3 py-2 font-semibold text-right">PPh Amount</th>
              <th className="px-3 py-2 font-semibold text-right">Nominal Transaksi</th>
              {user?.role === 'admin' && <th className="px-3 py-2 font-semibold">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b hover:bg-slate-50" data-testid={`bank-item-${item.id}`}>
                <td className="px-3 py-2 font-mono font-semibold">{item.request_number}</td>
                <td className="px-3 py-2">{item.tipe_request}</td>
                <td className="px-3 py-2 text-sm">{item.company_name || '-'}</td>
                <td className="px-3 py-2">{item.penerima_nama}</td>
                <td className="px-3 py-2 font-mono text-xs">{item.penerima_rekening}</td>
                <td className="px-3 py-2 text-sm">{item.penerima_bank || '-'}</td>
                <td className="px-3 py-2 text-right font-mono">Rp {formatCurrency(item.nilai_pengajuan)}</td>
                <td className="px-3 py-2 text-right font-mono">Rp {formatCurrency(item.nilai_sebelum_ppn)}</td>
                <td className="px-3 py-2">
                  {isEditable ? (
                    <Input
                      type="number"
                      className="w-28 h-8 text-sm font-mono"
                      defaultValue={item.admin_bank || 0}
                      onBlur={(e) => handleUpdateItem(item.id, 'admin_bank', e.target.value)}
                      data-testid={`admin-bank-${item.id}`}
                    />
                  ) : (
                    <span className="font-mono">Rp {formatCurrency(item.admin_bank)}</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {isEditable ? (
                    <div className="flex items-center gap-1">
                      <select
                        className="h-8 px-2 text-xs border rounded"
                        defaultValue={item.pph_type || ''}
                        onChange={(e) => handleUpdateItem(item.id, 'pph_type', e.target.value)}
                        data-testid={`pph-type-${item.id}`}
                      >
                        <option value="">-</option>
                        <option value="PPh21">PPh 21</option>
                        <option value="PPh23">PPh 23</option>
                        <option value="PPh4(2)">PPh 4(2)</option>
                      </select>
                      <Input
                        type="number"
                        step="0.01"
                        className="w-16 h-8 text-sm font-mono"
                        defaultValue={item.pph_percentage || 0}
                        onBlur={(e) => handleUpdateItem(item.id, 'pph_percentage', e.target.value)}
                        data-testid={`pph-pct-${item.id}`}
                      />
                      <span className="text-xs">%</span>
                    </div>
                  ) : (
                    <span className="text-sm">{item.pph_type} {item.pph_percentage}%</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right font-mono text-rose-600">
                  Rp {formatCurrency(item.pph_amount)}
                </td>
                <td className="px-3 py-2 text-right font-mono font-bold text-emerald-600">
                  Rp {formatCurrency(item.nominal_transaksi)}
                </td>
                {user?.role === 'admin' && (
                  <td className="px-3 py-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => openDeleteDialog(item)}
                      data-testid={`delete-bank-item-${item.id}`}
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-semibold">
              <td colSpan="6" className="px-3 py-2">TOTAL</td>
              <td className="px-3 py-2 text-right font-mono">
                Rp {formatCurrency(items.reduce((sum, i) => sum + (i.nilai_pengajuan || 0), 0))}
              </td>
              <td className="px-3 py-2 text-right font-mono">
                Rp {formatCurrency(items.reduce((sum, i) => sum + (i.nilai_sebelum_ppn || 0), 0))}
              </td>
              <td className="px-3 py-2 font-mono">
                Rp {formatCurrency(items.reduce((sum, i) => sum + (i.admin_bank || 0), 0))}
              </td>
              <td className="px-3 py-2"></td>
              <td className="px-3 py-2 text-right font-mono text-rose-600">
                Rp {formatCurrency(items.reduce((sum, i) => sum + (i.pph_amount || 0), 0))}
              </td>
              <td className="px-3 py-2 text-right font-mono text-emerald-600">
                Rp {formatCurrency(items.reduce((sum, i) => sum + (i.nominal_transaksi || 0), 0))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  const renderBankTab = (bankType, data) => (
    <div className="space-y-6">
      {/* Selected - Ready to Export */}
      <Card className="border-l-4 border-l-amber-500">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calculator className="h-5 w-5 text-amber-600" />
                Siap Proses - {bankType}
              </CardTitle>
              <p className="text-sm text-slate-500">
                {data.selected?.count || 0} transaksi | Total: Rp {formatCurrency(data.selected?.total_amount)}
              </p>
            </div>
            {data.selected?.items?.length > 0 && (
              <Button
                onClick={() => handleExport(bankType)}
                disabled={exporting}
                className={bankType === 'BSI' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'}
                data-testid={`export-${bankType.toLowerCase()}`}
              >
                {exporting ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                Export {bankType === 'BSI' ? 'TXT' : 'Excel'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {renderItemsTable(data.selected?.items || [], true)}
        </CardContent>
      </Card>

      {/* Exported - Moved to Upload */}
      {(data.exported?.items?.length > 0 || data.uploaded?.items?.length > 0) && (
        <Card className="border-l-4 border-l-emerald-500">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">
                  Sudah Di-export ({(data.exported?.count || 0) + (data.uploaded?.count || 0)} transaksi)
                </CardTitle>
                <p className="text-sm text-slate-500">
                  Data ini sudah dipindahkan ke menu Upload Bukti Transaksi
                </p>
              </div>
              {data.exported?.items?.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => handleExport(bankType, true)}
                  disabled={exporting}
                  className="border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                  data-testid={`re-export-${bankType.toLowerCase()}`}
                >
                  {exporting ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  Re-Export {bankType === 'BSI' ? 'TXT' : 'Excel'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left">
                    <th className="px-3 py-2 font-semibold">No. Request</th>
                    <th className="px-3 py-2 font-semibold">Tipe</th>
                    <th className="px-3 py-2 font-semibold">Perusahaan</th>
                    <th className="px-3 py-2 font-semibold">Penerima</th>
                    <th className="px-3 py-2 font-semibold">No. Rekening</th>
                    <th className="px-3 py-2 font-semibold">Bank</th>
                    <th className="px-3 py-2 font-semibold text-right">Nominal Transaksi</th>
                    <th className="px-3 py-2 font-semibold">Export Terakhir</th>
                    <th className="px-3 py-2 font-semibold text-center">Jumlah Export</th>
                    {user?.role === 'admin' && <th className="px-3 py-2 font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...(data.exported?.items || []), ...(data.uploaded?.items || [])].map((item) => (
                    <tr key={item.id} className="border-b hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono text-sm font-semibold">{item.request_number}</td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-1 bg-slate-100 rounded text-xs font-semibold">{item.tipe_request}</span>
                      </td>
                      <td className="px-3 py-2 text-sm">{item.company_name || '-'}</td>
                      <td className="px-3 py-2">{item.penerima_nama}</td>
                      <td className="px-3 py-2 font-mono text-xs">{item.penerima_rekening || '-'}</td>
                      <td className="px-3 py-2 text-sm">{item.penerima_bank || '-'}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-emerald-600">
                        Rp {formatCurrency(item.nominal_transaksi)}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {item.exported_at && new Date(item.exported_at).toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                          {item.export_count || 1}x
                        </span>
                      </td>
                      {user?.role === 'admin' && (
                        <td className="px-3 py-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => openDeleteDialog(item)}
                            data-testid={`delete-exported-${item.id}`}
                            title="Hapus"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <Layout>
      <div className="space-y-6" data-testid="bank-process-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Proses Bank</h1>
            <p className="text-slate-500 mt-1">Ringkasan pembayaran BSI dan BRI dengan kalkulasi PPh & Admin Bank</p>
          </div>
          <Button variant="outline" onClick={fetchData} data-testid="refresh-bank-process">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          {user?.role === 'admin' && (
            <AdminBulkActions collectionType="bank_process" collectionLabel="Bank Process" onRefresh={fetchData} />
          )}
        </div>

        {/* Info Card */}
        <Card className="bg-gradient-to-r from-slate-50 to-slate-100 border-slate-200">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <Calculator className="h-5 w-5 text-slate-600 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-slate-700">Formula Perhitungan:</p>
                <p className="text-slate-600">
                  <strong>PPh Amount</strong> = PPh% × Nilai Sebelum PPN<br/>
                  <strong>Nominal Transaksi</strong> = Nilai Pengajuan - PPh Amount - Admin Bank
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="BSI" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
                <Building2 className="h-4 w-4 mr-2" />
                BSI ({bsiData.selected?.count || 0})
              </TabsTrigger>
              <TabsTrigger value="BRI" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                <Building2 className="h-4 w-4 mr-2" />
                BRI ({briData.selected?.count || 0})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="BSI" className="mt-6">
              {renderBankTab('BSI', bsiData)}
            </TabsContent>
            <TabsContent value="BRI" className="mt-6">
              {renderBankTab('BRI', briData)}
            </TabsContent>
          </Tabs>
        )}

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={handleDelete}
          title="Hapus Data Bank Process"
          description="Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan dan akan dicatat dalam log penghapusan."
          itemName={itemToDelete ? `${itemToDelete.request_number} - ${itemToDelete.penerima_nama} - Rp ${formatCurrency(itemToDelete.nilai_pengajuan)}` : ''}
          loading={deleteLoading}
        />
      </div>
    </Layout>
  );
}
