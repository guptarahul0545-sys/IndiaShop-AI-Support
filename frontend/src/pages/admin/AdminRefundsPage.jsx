import { useState, useEffect } from "react";
import { refundsApi } from "../../utils/api";
import { Spinner, Badge, ErrorMsg, Modal, EmptyState, PageHeader, formatDate, formatCurrency } from "../../components/ui";
import { RefreshCw, CheckCircle, XCircle } from "lucide-react";

export default function AdminRefundsPage() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // { refund, action }
  const [rejectionReason, setRejectionReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const load = () => {
    setLoading(true);
    refundsApi.list().then((r) => setRefunds(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openModal = (refund, action) => {
    setModal({ refund, action });
    setRejectionReason("");
    setError("");
  };

  const submit = async () => {
    if (modal.action === "rejected" && !rejectionReason.trim()) {
      setError("Please provide a rejection reason.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await refundsApi.review(modal.refund.id, {
        decision: modal.action,
        rejection_reason: modal.action === "rejected" ? rejectionReason : undefined,
      });
      setModal(null);
      setSuccessMsg(`Refund #${modal.refund.id} ${modal.action}.`);
      load();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Action failed.");
    } finally {
      setSaving(false);
    }
  };

  const pending = refunds.filter((r) => ["pending", "escalated"].includes(r.status));
  const decided = refunds.filter((r) => !["pending", "escalated"].includes(r.status));

  return (
    <div>
      <PageHeader title="Refund Requests" subtitle={`${refunds.length} total · ${pending.length} pending`} />

      {successMsg && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm mb-4">
          ✓ {successMsg}
        </div>
      )}

      {pending.length > 0 && (
        <div className="mb-6">
          <h2 className="font-semibold text-gray-900 mb-3">Awaiting Review ({pending.length})</h2>
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["ID", "Order", "Amount", "Reason", "Status", "Requested", "Actions"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pending.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">#{r.id}</td>
                    <td className="px-4 py-3">Order #{r.order_id}</td>
                    <td className="px-4 py-3 font-bold text-gray-900">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-3 max-w-[180px]">
                      <p className="truncate text-gray-600">{r.reason}</p>
                    </td>
                    <td className="px-4 py-3"><Badge value={r.status} /></td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(r.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openModal(r, "approved")}
                          className="flex items-center gap-1 text-xs btn-success py-1 px-2"
                        >
                          <CheckCircle className="h-3 w-3" /> Approve
                        </button>
                        <button
                          onClick={() => openModal(r, "rejected")}
                          className="flex items-center gap-1 text-xs btn-danger py-1 px-2"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {decided.length > 0 && (
        <div>
          <h2 className="font-semibold text-gray-900 mb-3">Decided ({decided.length})</h2>
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["ID", "Order", "Amount", "Status", "Reviewed", "Reason"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {decided.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">#{r.id}</td>
                    <td className="px-4 py-3">Order #{r.order_id}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-3"><Badge value={r.status} /></td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(r.reviewed_at)}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate">{r.rejection_reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && refunds.length === 0 && (
        <div className="card">
          <EmptyState icon={RefreshCw} title="No refund requests" description="Refund requests will appear here." />
        </div>
      )}

      {loading && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>}

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.action === "approved" ? "Approve Refund" : "Reject Refund"}
      >
        {modal && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 text-sm">
              <div className="flex justify-between mb-1">
                <span className="text-gray-500">Refund #</span>
                <span className="font-mono">{modal.refund.id}</span>
              </div>
              <div className="flex justify-between mb-1">
                <span className="text-gray-500">Amount</span>
                <span className="font-bold">{formatCurrency(modal.refund.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Order</span>
                <span>#{modal.refund.order_id}</span>
              </div>
            </div>

            {modal.action === "rejected" && (
              <div>
                <label className="label">Rejection Reason *</label>
                <textarea
                  className="input resize-none"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this refund is being rejected…"
                />
              </div>
            )}

            <ErrorMsg message={error} />

            <div className="flex gap-3">
              <button
                onClick={submit}
                disabled={saving}
                className={modal.action === "approved" ? "btn-success flex-1" : "btn-danger flex-1"}
              >
                {saving ? <Spinner className="h-4 w-4 mx-auto" /> : (
                  modal.action === "approved" ? "Confirm Approve" : "Confirm Reject"
                )}
              </button>
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
