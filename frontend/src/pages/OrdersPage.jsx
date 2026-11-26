import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ordersApi } from "../utils/api";
import { Spinner, Badge, EmptyState, PageHeader, formatDate, formatCurrency } from "../components/ui";
import { Package, ArrowRight } from "lucide-react";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ordersApi.list().then((r) => setOrders(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;

  return (
    <div>
      <PageHeader title="My Orders" subtitle={`${orders.length} order${orders.length !== 1 ? "s" : ""} total`} />

      {orders.length === 0 ? (
        <div className="card">
          <EmptyState icon={Package} title="No orders yet" description="Your orders will appear here once you place them." />
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link key={o.id} to={`/orders/${o.id}`} className="card flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="bg-blue-100 p-3 rounded-xl">
                  <Package className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Order #{o.id}</p>
                  <p className="text-sm text-gray-500">{o.description}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {o.delivery_date ? `Delivered ${formatDate(o.delivery_date)}` : `Ordered ${formatDate(o.created_at)}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-bold text-gray-900">{formatCurrency(o.total_amount)}</p>
                  <Badge value={o.status} />
                </div>
                <ArrowRight className="h-4 w-4 text-gray-400" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
