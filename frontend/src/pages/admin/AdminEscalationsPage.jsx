import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { escalationsApi } from "../../utils/api";
import { Spinner, Badge, ErrorMsg, Modal, EmptyState, PageHeader, formatDate, formatDateTime } from "../../components/ui";
import { AlertTriangle, CheckCircle, XCircle, MessageSquare } from "lucide-react";

export default function AdminEscalationsPage() {
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // { esc, decision }
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const load = () => {
    setLoading(true);
    escalationsApi.list().then((r) => setEscalations(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openModal = (esc, decision) => {
    setModal({ esc, decision });
    setNote("");
    setError("");
  };

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      await escalationsApi.decide(modal.esc.id, { decision: modal.decision, internal_note: note || null });
      setModal(null);
      setSuccessMsg(`Escalation #${modal.esc.id}: ${modal.decision}.`);
      load();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Action failed.");
    } finally {
      setSaving(false);
    }
  };

  const pending = escalations.filter((e) => e.decision === "pending");
  const decided = escalations.filter((e) => e.decision !== "pending");

  const decisionLabel = {
    approved: { label: "Approve", cls: "btn-success", icon: CheckCircle },
    rejected: { label: "Reject", cls: "btn-danger", icon: XCircle },
    need_info: { label: "Need Info", cls: "btn-secondary", icon: MessageSquare },
  };

  return (
    <div>
      <PageHeader title="Escalations" subtitle={`${escalations.length} total · ${pending.length} pending`} />

      {successMsg && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm mb-4">
          ✓ {successMsg}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : escalations.length === 0 ? (
        <div className="card">
          <EmptyState icon={AlertTriangle} title="No escalations" description="Escalated tickets will appear here for review." />
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <div className="mb-6">
              <h2 className="font-semibold text-gray-900 mb-3">Pending Review ({pending.length})</h2>
              <div className="space-y-4">
                {pending.map((e) => (
                  <div key={e.id} className="card border-orange-200 bg-orange-50">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />
                          <span className="font-mono text-xs text-gray-500">Escalation #{e.id}</span>
                          <Badge value={e.priority} />
                          <Link to={`/admin/tickets/${e.ticket_id}`} className="text-blue-600 text-xs hover:underline">
                            Ticket #{e.ticket_id}
                          </Link>
                        </div>
                        <p className="text-sm text-gray-800 mb-2">{e.summary}</p>
                        <p className="text-xs text-gray-500">Raised {formatDateTime(e.created_at)}</p>
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        {Object.entries(decisionLabel).map(([key, { label, cls, icon: Icon }]) => (
                          <button
                            key={key}
                            onClick={() => openModal(e, key)}
                            className={`${cls} flex items-center gap-1 text-xs py-1.5 px-3`}
                          >
                            <Icon className="h-3 w-3" /> {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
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
                      {["ID", "Ticket", "Priority", "Summary", "Decision", "Note", "Decided"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {decided.map((e) => (
                      <tr key={e.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-gray-400">#{e.id}</td>
                        <td className="px-4 py-3">
                          <Link to={`/admin/tickets/${e.ticket_id}`} className="text-blue-600 hover:underline">
                            #{e.ticket_id}
                          </Link>
                        </td>
                        <td className="px-4 py-3"><Badge value={e.priority} /></td>
                        <td className="px-4 py-3 max-w-[200px]">
                          <p className="text-xs text-gray-600 truncate">{e.summary}</p>
                        </td>
                        <td className="px-4 py-3"><Badge value={e.decision} /></td>
                        <td className="px-4 py-3 text-xs text-gray-500 max-w-[150px] truncate">{e.internal_note || "—"}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{formatDate(e.decided_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal ? `${decisionLabel[modal.decision]?.label} Escalation #${modal.esc.id}` : ""}
      >
        {modal && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700">
              {modal.esc.summary}
            </div>

            <div>
              <label className="label">Internal Note {modal.decision !== "need_info" ? "(optional)" : "*"}</label>
              <textarea
                className="input resize-none"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  modal.decision === "approved"
                    ? "Reason for approval (optional)…"
                    : modal.decision === "rejected"
                    ? "Reason for rejection…"
                    : "What additional information is needed?…"
                }
              />
            </div>

            <ErrorMsg message={error} />

            <div className="flex gap-3">
              <button
                onClick={submit}
                disabled={saving || (modal.decision === "need_info" && !note.trim())}
                className={`${decisionLabel[modal.decision].cls} flex-1`}
              >
                {saving ? <Spinner className="h-4 w-4 mx-auto" /> : `Confirm ${decisionLabel[modal.decision].label}`}
              </button>
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
