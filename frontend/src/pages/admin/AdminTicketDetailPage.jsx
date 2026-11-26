import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { ticketsApi, messagesApi, ordersApi, escalationsApi } from "../../utils/api";
import { Spinner, Badge, ErrorMsg, Modal, formatDate, formatDateTime, formatCurrency } from "../../components/ui";
import { ArrowLeft, Bot, User, Send, Package, AlertTriangle } from "lucide-react";

const STATUSES = ["open", "in_progress", "resolved", "closed", "escalated"];
const PRIORITIES = ["low", "medium", "high", "urgent"];

export default function AdminTicketDetailPage() {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [order, setOrder] = useState(null);
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updateForm, setUpdateForm] = useState({ status: "", priority: "" });
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const bottomRef = useRef(null);

  const reload = () => {
    return Promise.all([
      ticketsApi.get(id),
      messagesApi.list(id),
      escalationsApi.list(),
    ]).then(([t, m, e]) => {
      setTicket(t.data);
      setUpdateForm({ status: t.data.status, priority: t.data.priority });
      setMessages(m.data);
      setEscalations(e.data.filter((esc) => esc.ticket_id === t.data.id));
      if (t.data.order_id) {
        ordersApi.get(t.data.order_id).then((o) => setOrder(o.data)).catch(() => {});
      }
    }).catch(() => setError("Ticket not found."));
  };

  useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const saveUpdate = async () => {
    setSaving(true);
    setSaveMsg("");
    try {
      await ticketsApi.update(id, { status: updateForm.status, priority: updateForm.priority });
      setSaveMsg("Ticket updated.");
      await reload();
    } catch (e) {
      setError(e.response?.data?.detail || "Update failed.");
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(""), 3000);
    }
  };

  const sendNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSaving(true);
    try {
      await internalNotesApi.create(id, noteInput.trim());
      setNoteInput("");
      const { data } = await internalNotesApi.list(id);
      setInternalNotes(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to send note.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;
  if (error && !ticket) return <div className="max-w-2xl mx-auto mt-10"><ErrorMsg message={error} /></div>;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-4">
        <Link to="/admin/tickets" className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-3">
          <ArrowLeft className="h-4 w-4" /> Back to Tickets
        </Link>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs text-gray-400 font-mono">#{ticket.id}</span>
              <Badge value={ticket.status} />
              <Badge value={ticket.priority} />
              <Badge value={ticket.category} />
            </div>
            <h1 className="text-xl font-bold text-gray-900">{ticket.subject}</h1>
            <p className="text-sm text-gray-500">Customer #{ticket.customer_id} · {formatDate(ticket.created_at)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-0 overflow-hidden flex flex-col" style={{ height: "65vh" }}>
          <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
            <p className="font-medium text-sm text-gray-700">Conversation</p>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm">
              <p className="font-medium text-blue-800 mb-1">Initial Description</p>
              <p className="text-gray-700">{ticket.description}</p>
            </div>

            {messages.map((msg) => {
              const isCustomer = msg.sender_type === "customer";
              const isAgent = msg.sender_type === "agent";
              return (
                <div key={msg.id} className={`flex gap-3 ${isCustomer ? "flex-row-reverse" : ""}`}>
                  <div className={`rounded-full p-2 h-8 w-8 flex items-center justify-center shrink-0 ${
                    isAgent ? "bg-blue-600" : "bg-gray-200"
                  }`}>
                    {isAgent ? <Bot className="h-4 w-4 text-white" /> : <User className="h-4 w-4 text-gray-600" />}
                  </div>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                    isCustomer ? "bg-blue-600 text-white rounded-tr-sm" : "bg-gray-100 text-gray-800 rounded-tl-sm"
                  }`}>
                    <p className="text-xs font-medium mb-1 opacity-70">
                      {isCustomer ? "Customer" : "AI Agent"}
                    </p>
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    <p className={`text-xs mt-1 ${isCustomer ? "text-blue-200" : "text-gray-400"}`}>
                      {formatDateTime(msg.created_at)}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={sendNote} className="border-t border-gray-200 p-4 flex gap-2">
            <input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="input flex-1 text-sm"
              placeholder="Add an internal note or reply…"
              disabled={saving}
            />
            <button type="submit" disabled={saving || !noteInput.trim()} className="btn-primary px-3">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">Update Ticket</h3>
            <div className="space-y-3">
              <div>
                <label className="label text-xs">Status</label>
                <select
                  className="input text-sm"
                  value={updateForm.status}
                  onChange={(e) => setUpdateForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                </select>
              </div>
              <div>
                <label className="label text-xs">Priority</label>
                <select
                  className="input text-sm"
                  value={updateForm.priority}
                  onChange={(e) => setUpdateForm((f) => ({ ...f, priority: e.target.value }))}
                >
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              {saveMsg && <p className="text-green-600 text-xs">{saveMsg}</p>}
              {error && <ErrorMsg message={error} />}
              <button onClick={saveUpdate} disabled={saving} className="btn-primary w-full text-sm">
                {saving ? <Spinner className="h-4 w-4 mx-auto" /> : "Save Changes"}
              </button>
            </div>
          </div>

          {order && (
            <div className="card">
              <div className="flex items-center gap-2 mb-3">
                <Package className="h-4 w-4 text-blue-600" />
                <h3 className="font-semibold text-gray-900">Linked Order</h3>
              </div>
              <dl className="text-sm space-y-2">
                <div className="flex justify-between">
                  <dt className="text-gray-500">Order ID</dt>
                  <dd className="font-mono font-medium">#{order.id}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Status</dt>
                  <dd><Badge value={order.status} /></dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Amount</dt>
                  <dd className="font-semibold">{formatCurrency(order.total_amount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Delivered</dt>
                  <dd>{formatDate(order.delivery_date)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Category</dt>
                  <dd>{order.category}</dd>
                </div>
              </dl>
            </div>
          )}

          {escalations.length > 0 && (
            <div className="card border-orange-200 bg-orange-50">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-orange-500" />
                <h3 className="font-semibold text-orange-800">Escalations</h3>
              </div>
              {escalations.map((e) => (
                <div key={e.id} className="text-sm space-y-1">
                  <p className="text-gray-700">{e.summary}</p>
                  <div className="flex gap-2">
                    <Badge value={e.priority} />
                    <Badge value={e.decision} />
                  </div>
                  {e.internal_note && (
                    <p className="text-xs text-gray-500 italic">Note: {e.internal_note}</p>
                  )}
                  {e.decision === "pending" && (
                    <Link to="/admin/escalations" className="text-blue-600 text-xs hover:underline block mt-2">
                      → Review escalation
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
