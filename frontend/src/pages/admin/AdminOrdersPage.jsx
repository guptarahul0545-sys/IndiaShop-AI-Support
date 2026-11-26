
import { useState, useEffect } from "react";
import { ordersApi } from "../../utils/api";
import {
  Spinner,
  Badge,
  ErrorMsg,
  PageHeader,
  formatDate,
  formatCurrency,
} from "../../components/ui";
import { Package, RefreshCw } from "lucide-react";

const ORDER_STATUS_OPTIONS = [
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Dispatched" },
  { value: "out_for_delivery", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const fetchOrders = async () => {
    try {
      setError("");
      const response = await ordersApi.list();

      const activeOrders = response.data.filter(
        (order) => order.status !== "delivered"
      );

      setOrders(activeOrders);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not load orders."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateOrderStatus = async (orderId, status) => {
    setError("");
    setSuccess("");
    setUpdatingOrderId(orderId);

    try {
      const response = await ordersApi.updateStatus(orderId, {
        status,
      });

      const updatedOrder = response.data;

      if (updatedOrder.status === "delivered") {
        setOrders((currentOrders) =>
          currentOrders.filter((order) => order.id !== orderId)
        );

        setSuccess(
          `Order #${orderId} has been delivered and removed from active orders.`
        );
      } else {
        setOrders((currentOrders) =>
          currentOrders.map((order) =>
            order.id === orderId ? updatedOrder : order
          )
        );

        const label = ORDER_STATUS_OPTIONS.find(
          (option) => option.value === status
        )?.label;

        setSuccess(
          `Order #${orderId} status updated to ${label}.`
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to update order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Ordered Products"
        subtitle={`${orders.length} active orders awaiting delivery`}
        action={
          <button
            onClick={() => {
              setLoading(true);
              fetchOrders();
            }}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorMsg message={error} />
        </div>
      )}

      {success && (
        <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </p>
      )}

      <section className="card">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-gray-900">
            Active Orders
          </h2>

          <span className="text-sm text-gray-500">
            {orders.length} orders
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-16">
            <Package className="h-12 w-12 mx-auto text-gray-300 mb-4" />

            <h3 className="text-lg font-semibold text-gray-900">
              No active orders
            </h3>

            <p className="text-sm text-gray-500 mt-1">
              New customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">
                    Order #{order.id}
                  </p>

                  <p className="text-sm text-gray-700 mt-1">
                    {order.items?.length
                      ? order.items
                          .map(
                            (item) =>
                              `${item.name} × ${item.quantity}`
                          )
                          .join(", ")
                      : order.description || "Product details unavailable"}
                  </p>

                  <p className="text-xs text-gray-500 mt-2">
                    Customer #{order.customer_id}
                    {" · "}
                    {formatDate(order.created_at)}
                    {" · "}
                    {formatCurrency(order.total_amount)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                  <Badge value={order.status} />

                  <select
                    className="input w-full sm:w-auto"
                    value={order.status}
                    disabled={updatingOrderId !== null}
                    onChange={(event) =>
                      updateOrderStatus(
                        order.id,
                        event.target.value
                      )
                    }
                    aria-label={`Update status for order ${order.id}`}
                  >
                    {ORDER_STATUS_OPTIONS.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>

                  {updatingOrderId === order.id && (
                    <Spinner className="h-5 w-5" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
