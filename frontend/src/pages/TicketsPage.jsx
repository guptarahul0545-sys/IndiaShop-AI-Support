import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ticketsApi } from "../utils/api";
import { Spinner, Badge, EmptyState, PageHeader, formatDate } from "../components/ui";
import { Ticket, Plus, ArrowRight } from "lucide-react";

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ticketsApi.list().then((r) => setTickets(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;

  return (
    <div>
      <PageHeader
        title="My Support Tickets"
        subtitle={`${tickets.length} ticket${tickets.length !== 1 ? "s" : ""}`}
        action={
          <Link to="/tickets/new" className="btn-primary flex items-center gap-2">
            <Plus className="h-4 w-4" /> New Ticket
          </Link>
        }
      />

      {tickets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Ticket}
            title="No tickets yet"
            description="Create a support ticket if you need help with an order."
            action={
              <Link to="/tickets/new" className="btn-primary inline-flex items-center gap-2">
                <Plus className="h-4 w-4" /> Create Ticket
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <Link
              key={t.id}
              to={`/tickets/${t.id}`}
              className="card flex items-center justify-between hover:shadow-md transition-shadow"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-gray-400 font-mono">#{t.id}</span>
                  <Badge value={t.priority} />
                </div>
                <p className="font-semibold text-gray-900 truncate">{t.subject}</p>
                <p className="text-sm text-gray-500 mt-0.5">
                  {t.category} · {formatDate(t.created_at)}
                  {t.order_id && ` · Order #${t.order_id}`}
                </p>
              </div>
              <div className="flex items-center gap-3 ml-4 shrink-0">
                <Badge value={t.status} />
                <ArrowRight className="h-4 w-4 text-gray-400" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
