import { useState, useRef } from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Trash2, Upload, AlertTriangle } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export function AdminBulkActions({ collectionType, collectionLabel, onRefresh }) {
  const [showBulkDelete, setShowBulkDelete] = useState(false);
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const fileInputRef = useRef(null);

  const handleBulkDelete = async () => {
    if (confirmText !== 'HAPUS SEMUA') return;
    setBulkDeleteLoading(true);
    try {
      const res = await axios.delete(`${API_URL}/admin/bulk-delete/${collectionType}`, {
        data: { reason: `Hapus semua ${collectionLabel}` }
      });
      toast.success(res.data.message);
      setShowBulkDelete(false);
      setConfirmText('');
      if (onRefresh) onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menghapus data');
    } finally {
      setBulkDeleteLoading(false);
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setImportLoading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await axios.post(`${API_URL}/admin/import/${collectionType}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(res.data.message);
      if (onRefresh) onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal mengimport data');
    } finally {
      setImportLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          className="border-red-300 text-red-600 hover:bg-red-50"
          onClick={() => setShowBulkDelete(true)}
          data-testid={`bulk-delete-${collectionType}`}
        >
          <Trash2 className="h-4 w-4 mr-1" />
          Hapus Semua
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-emerald-300 text-emerald-600 hover:bg-emerald-50"
          onClick={() => fileInputRef.current?.click()}
          disabled={importLoading}
          data-testid={`import-${collectionType}`}
        >
          <Upload className="h-4 w-4 mr-1" />
          {importLoading ? 'Importing...' : 'Import Excel'}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={handleImport}
        />
      </div>

      <Dialog open={showBulkDelete} onOpenChange={setShowBulkDelete}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Hapus Semua {collectionLabel}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Tindakan ini akan menghapus <strong>SEMUA</strong> data {collectionLabel} secara permanen dan dicatat di log penghapusan.
            </p>
            <div className="space-y-2">
              <Label className="text-red-600">Ketik <strong>HAPUS SEMUA</strong> untuk konfirmasi:</Label>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="HAPUS SEMUA"
                data-testid={`bulk-delete-confirm-${collectionType}`}
              />
            </div>
            <Button
              onClick={handleBulkDelete}
              className="w-full bg-red-600 hover:bg-red-700"
              disabled={confirmText !== 'HAPUS SEMUA' || bulkDeleteLoading}
              data-testid={`bulk-delete-submit-${collectionType}`}
            >
              {bulkDeleteLoading ? 'Menghapus...' : 'Hapus Semua Data'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
