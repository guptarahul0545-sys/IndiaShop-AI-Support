import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { ticketsApi } from "../../utils/api";
import { Spinner, Badge, EmptyState, PageHeader, formatDate } from "../../components/ui";
import { Ticket, Search, ArrowRight } from "lucide-react";

const STATUSES = ["", "open", "in_progress", "resolved", "closed", "escalated"];
const PRIORITIES = ["", "low", "medium", "high", "urgent"];
const CATEGORIES = ["", "refund", "delivery", "product", "payment", "other"];

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: "", priority: "", category: "", search: "" });

  const load = useCallback(() => {
    setLoading(true);
    const params = {};
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (filters.category) params.category = filters.category;
    if (filters.search) params.search = filters.search;
    ticketsApi.list(params)
      .then((r) => setTickets(r.data))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (key, val) => setFilters((f) => ({ ...f, [key]: val }));

  return (
    <div>
      <PageHeader title="All Tickets" subtitle={`${tickets.length} ticket${tickets.length !== 1 ? "s" : ""}`} />

      <div className="card mb-6 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              className="input pl-9"
              placeholder="Search subject…"
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
            />
          </div>
          <select className="input" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s || "All Statuses"}</option>)}
          </select>
          <select className="input" value={filters.priority} onChange={(e) => setFilter("priority", e.target.value)}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p || "All Priorities"}</option>)}
          </select>
          <select className="input" value={filters.category} onChange={(e) => setFilter("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c || "All Categories"}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : tickets.length === 0 ? (
        <div className="card">
          <EmptyState icon={Ticket} title="No tickets found" description="Try adjusting your filters." />
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {["ID", "Subject", "Category", "Status", "Priority", "Created", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 text-xs uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tickets.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">#{t.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900 max-w-[200px] truncate">{t.subject}</p>
                    {t.order_id && <p className="text-xs text-gray-400">Order #{t.order_id}</p>}
                  </td>
                  <td className="px-4 py-3"><Badge value={t.category} /></td>
                  <td className="px-4 py-3"><Badge value={t.status} /></td>
                  <td className="px-4 py-3"><Badge value={t.priority} /></td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(t.created_at)}</td>
                  <td className="px-4 py-3">
                    <Link to={`/admin/tickets/${t.id}`} className="flex items-center gap-1 text-blue-600 hover:underline text-xs">
                      View <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
