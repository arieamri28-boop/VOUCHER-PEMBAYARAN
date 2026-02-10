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
import { Plus, Eye, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export default function PaymentRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showApproval, setShowApproval] = useState(false);
  const [approvalAction, setApprovalAction] = useState('approve');
  const [rejectionReason, setRejectionReason] = useState('');
  const [formData, setFormData] = useState({
    request_type: 'invoice',
    invoice_id: '',
    description: '',
    amount: 0
  });

  useEffect(() => {
    fetchRequests();
    if (user?.role === 'account_payable') {
      fetchInvoices();
    }
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get(`${API_URL}/payment-requests`);
      setRequests(response.data);
    } catch (error) {
      toast.error('Gagal memuat payment requests');
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      const response = await axios.get(`${API_URL}/invoices`);
      setInvoices(response.data.filter(inv => inv.status === 'submitted'));
    } catch (error) {
      console.error('Failed to fetch invoices');
    }
  };

  const handleInvoiceSelect = (e) => {
    const invoiceId = e.target.value;
    if (invoiceId) {
      const selectedInvoice = invoices.find(inv => inv.id === invoiceId);
      if (selectedInvoice) {
        setFormData({
          ...formData,
          invoice_id: invoiceId,
          description: `Payment for Invoice ${selectedInvoice.invoice_number}`,
          amount: selectedInvoice.total_amount
        });
      }
    } else {
      setFormData({
        ...formData,
        invoice_id: '',
        description: '',
        amount: 0
      });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/payment-requests`, formData);
      toast.success('Payment request berhasil dibuat!');
      setShowCreate(false);
      setFormData({ request_type: 'invoice', invoice_id: '', description: '', amount: 0 });
      fetchRequests();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal membuat payment request');
    }
  };

  const handleApproval = async (requestId) => {
    try {
      await axios.patch(`${API_URL}/payment-requests/${requestId}/approve`, {
        action: approvalAction,
        rejection_reason: approvalAction === 'reject' ? rejectionReason : null
      });
      toast.success(`Payment request ${approvalAction === 'approve' ? 'disetujui' : 'ditolak'}!`);
      setShowApproval(false);
      setRejectionReason('');
      fetchRequests();
    } catch (error) {
      toast.error('Gagal memproses approval');
    }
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
      <div className="space-y-6" data-testid="payment-requests-page">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>Payment Requests</h1>
          {['account_payable', 'internal'].includes(user?.role) && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button
                  data-testid="create-payment-request-button"
                  className={user?.role === 'account_payable' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-purple-600 hover:bg-purple-700'}
                >
                  <Plus className="mr-2 h-4 w-4" /> Buat Payment Request
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Buat Payment Request Baru</DialogTitle>
                  <p className="text-sm text-slate-600">Ajukan pembayaran baru</p>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Tipe Request</Label>
                    <select
                      id="type"
                      data-testid="request-type-select"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.request_type}
                      onChange={(e) => setFormData({ ...formData, request_type: e.target.value, invoice_id: '', description: '', amount: 0 })}
                    >
                      <option value="invoice">Dari Invoice</option>
                      <option value="internal">Internal (Non-Invoice)</option>
                    </select>
                  </div>

                  {formData.request_type === 'invoice' && user?.role === 'account_payable' && (
                    <div className="space-y-2">
                      <Label htmlFor="invoice">Pilih Invoice</Label>
                      <select
                        id="invoice"
                        data-testid="invoice-select"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={formData.invoice_id}
                        onChange={handleInvoiceSelect}
                        required
                      >
                        <option value="">-- Pilih Invoice --</option>
                        {invoices.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            {inv.invoice_number} - Rp {inv.total_amount.toLocaleString('id-ID')}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="description">Deskripsi</Label>
                    <textarea
                      id="description"
                      data-testid="request-description-input"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      required
                      disabled={formData.request_type === 'invoice' && !!formData.invoice_id}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount (Rp)</Label>
                    <Input
                      id="amount"
                      data-testid="request-amount-input"
                      type="number"
                      min="0"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                      required
                      disabled={formData.request_type === 'invoice' && !!formData.invoice_id}
                    />
                  </div>

                  <Button type="submit" className="w-full" data-testid="submit-payment-request-button">
                    Ajukan Payment Request
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftar Payment Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {requests.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 text-sm font-semibold">Request Number</th>
                      <th className="px-4 py-3 text-sm font-semibold">Type</th>
                      <th className="px-4 py-3 text-sm font-semibold">Invoice</th>
                      <th className="px-4 py-3 text-sm font-semibold">Amount</th>
                      <th className="px-4 py-3 text-sm font-semibold">Status</th>
                      <th className="px-4 py-3 text-sm font-semibold">Requested By</th>
                      <th className="px-4 py-3 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id} className="border-b hover:bg-slate-50" data-testid={`request-row-${request.id}`}>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">{request.request_number}</td>
                        <td className="px-4 py-3 capitalize">{request.request_type}</td>
                        <td className="px-4 py-3 font-mono text-sm">{request.invoice_number || '-'}</td>
                        <td className="px-4 py-3 font-mono">Rp {request.amount.toLocaleString('id-ID')}</td>
                        <td className="px-4 py-3"><StatusBadge status={request.status} /></td>
                        <td className="px-4 py-3 text-sm">{request.created_by_name}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedRequest(request); setShowDetail(true); }}
                              data-testid={`view-request-${request.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {user?.role === 'approval' && request.status === 'submitted' && (
                              <>
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700"
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setApprovalAction('approve');
                                    setShowApproval(true);
                                  }}
                                  data-testid={`approve-request-${request.id}`}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setApprovalAction('reject');
                                    setShowApproval(true);
                                  }}
                                  data-testid={`reject-request-${request.id}`}
                                >
                                  <XCircle className="h-4 w-4" />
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
              <p className="text-slate-500 text-center py-8">Belum ada payment request</p>
            )}
          </CardContent>
        </Card>

        <Dialog open={showDetail} onOpenChange={setShowDetail}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Detail Payment Request</DialogTitle>
              <p className="text-sm text-slate-600">Informasi lengkap payment request</p>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <WorkflowStepper currentStatus={selectedRequest.status} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Request Number</p>
                    <p className="font-mono font-semibold">{selectedRequest.request_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Type</p>
                    <p className="font-semibold capitalize">{selectedRequest.request_type}</p>
                  </div>
                  {selectedRequest.invoice_number && (
                    <div>
                      <p className="text-sm text-slate-600">Invoice Number</p>
                      <p className="font-mono font-semibold">{selectedRequest.invoice_number}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <StatusBadge status={selectedRequest.status} />
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Amount</p>
                    <p className="font-mono font-semibold text-lg">Rp {selectedRequest.amount.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-slate-600">Deskripsi</p>
                  <p className="text-sm">{selectedRequest.description}</p>
                </div>

                <div>
                  <p className="text-sm text-slate-600">Requested By</p>
                  <p className="font-semibold">{selectedRequest.created_by_name}</p>
                </div>

                {selectedRequest.approved_by_name && (
                  <div>
                    <p className="text-sm text-slate-600">Approved/Rejected By</p>
                    <p className="font-semibold">{selectedRequest.approved_by_name}</p>
                  </div>
                )}

                {selectedRequest.rejection_reason && (
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm font-semibold text-rose-700">Alasan Penolakan</p>
                    <p className="text-sm text-rose-900">{selectedRequest.rejection_reason}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showApproval} onOpenChange={setShowApproval}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {approvalAction === 'approve' ? 'Setujui' : 'Tolak'} Payment Request
              </DialogTitle>
              <p className="text-sm text-slate-600">Konfirmasi aksi Anda</p>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-lg">
                  <p className="text-sm text-slate-600">Request Number</p>
                  <p className="font-mono font-semibold">{selectedRequest.request_number}</p>
                  <p className="text-sm text-slate-600 mt-2">Amount</p>
                  <p className="font-mono font-semibold text-lg">Rp {selectedRequest.amount.toLocaleString('id-ID')}</p>
                </div>

                {approvalAction === 'reject' && (
                  <div className="space-y-2">
                    <Label htmlFor="rejection-reason">Alasan Penolakan</Label>
                    <textarea
                      id="rejection-reason"
                      data-testid="rejection-reason-input"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      required
                      placeholder="Masukkan alasan penolakan..."
                    />
                  </div>
                )}

                <Button
                  onClick={() => handleApproval(selectedRequest.id)}
                  className={`w-full ${approvalAction === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                  data-testid="confirm-approval-button"
                  disabled={approvalAction === 'reject' && !rejectionReason}
                >
                  {approvalAction === 'approve' ? 'Konfirmasi Approval' : 'Konfirmasi Penolakan'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}