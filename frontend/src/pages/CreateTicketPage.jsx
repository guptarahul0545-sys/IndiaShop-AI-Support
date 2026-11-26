
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { ticketsApi, ordersApi } from "../utils/api";
import { ErrorMsg, Spinner, PageHeader } from "../components/ui";
import { ArrowLeft } from "lucide-react";

const CATEGORIES = ["refund", "delivery", "product", "payment", "other"];
const PRIORITIES = ["low", "medium", "high", "urgent"];

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preOrderId = params.get("order_id");

  const [form, setForm] = useState({
    subject: "",
    description: "",
    category: "other",
    priority: "medium",
    order_id: preOrderId || "",
  });

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ordersApi.list()
      .then((r) => setOrders(r.data))
      .catch(() => setError("Unable to load your orders."));
  }, []);

  const handle = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.subject.trim()) {
      setError("Subject is required.");
      return;
    }

    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }

    if (form.category === "refund" && !form.order_id) {
      setError("Please select an order for your refund request.");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        ...form,
        order_id: form.order_id ? parseInt(form.order_id, 10) : null,
      };

      const { data } = await ticketsApi.create(payload);
      navigate(`/tickets/${data.id}`);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to create ticket."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <Link
          to="/tickets"
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tickets
        </Link>

        <PageHeader
          title="Create Support Ticket"
          subtitle="Describe your issue and our AI agent will help you."
        />
      </div>

      <div className="card">
        <form onSubmit={submit} className="space-y-5">
          <div>
            <label className="label">
              Related Order {form.category === "refund" ? "*" : "(optional)"}
            </label>

            <select
              name="order_id"
              value={form.order_id}
              onChange={handle}
              className="input"
            >
              <option value="">— Select an order —</option>

              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  Order #{o.id} · {o.description} · ₹
                  {Number(o.total_amount).toLocaleString()}
                </option>
              ))}
            </select>

            {form.category === "refund" && (
              <p className="text-xs text-gray-500 mt-1">
                Select the order for which you want to request a refund.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Category</label>
              <select
                name="category"
                value={form.category}
                onChange={handle}
                className="input"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Priority</label>
              <select
                name="priority"
                value={form.priority}
                onChange={handle}
                className="input"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Subject *</label>
            <input
              name="subject"
              value={form.subject}
              onChange={handle}
              className="input"
              placeholder="Brief summary of your issue"
              maxLength={255}
            />
          </div>

          <div>
            <label className="label">Description *</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handle}
              className="input resize-none"
              rows={5}
              placeholder="Describe your issue in detail. Include relevant order information and what outcome you're looking for."
            />
          </div>

          <ErrorMsg message={error} />

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex items-center gap-2"
            >
              {loading && <Spinner className="h-4 w-4" />}
              Create Ticket & Start Chat
            </button>

            <Link to="/tickets" className="btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
