import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { ordersApi } from "../utils/api";
import { Spinner, Badge, ErrorMsg, PageHeader, formatDate, formatCurrency } from "../components/ui";
import { Package, ArrowLeft, Plus } from "lucide-react";

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    ordersApi.get(id)
      .then((r) => setOrder(r.data))
      .catch(() => setError("Order not found or access denied."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;
  if (error) return <div className="max-w-lg mx-auto mt-10"><ErrorMsg message={error} /></div>;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <Link to="/orders" className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Order #{order.id}</h1>
            <p className="text-gray-500 text-sm mt-1">{order.description}</p>
          </div>
          <Badge value={order.status} />
        </div>
      </div>

      <div className="card mb-4">
        <h2 className="font-semibold text-gray-900 mb-4">Order Details</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-gray-500">Category</dt>
            <dd className="font-medium mt-0.5">{order.category}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Order Date</dt>
            <dd className="font-medium mt-0.5">{formatDate(order.created_at)}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Delivery Date</dt>
            <dd className="font-medium mt-0.5">{order.delivery_date ? formatDate(order.delivery_date) : "Pending"}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Total Amount</dt>
            <dd className="font-bold text-lg mt-0.5">{formatCurrency(order.total_amount)}</dd>
          </div>
        </dl>
      </div>

      {order.items?.length > 0 && (
        <div className="card mb-4">
          <h2 className="font-semibold text-gray-900 mb-4">Items</h2>
          <div className="divide-y divide-gray-100">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-gray-900">{item.name}</p>
                  <p className="text-gray-500">Qty: {item.quantity}</p>
                </div>
                <p className="font-semibold">{formatCurrency(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-200 pt-3 mt-1 flex justify-between font-semibold">
            <span>Total</span>
            <span>{formatCurrency(order.total_amount)}</span>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-semibold text-gray-900 mb-3">Need Help?</h2>
        <p className="text-sm text-gray-500 mb-4">
          Having an issue with this order? Our AI support agent can help with refunds, delivery queries, and more.
        </p>
        <Link
          to={`/tickets/new?order_id=${order.id}`}
          className="btn-primary inline-flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Create Support Ticket
        </Link>
      </div>
    </div>
  );
}
