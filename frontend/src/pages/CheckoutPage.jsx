
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShoppingBag, Loader2 } from "lucide-react";

import { useCart } from "../context/CartContext";
import { ordersApi } from "../utils/api";

export default function CheckoutPage() {
  const {
    cartItems,
    cartTotal,
    clearCart,
  } = useCart();

  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(price));

  const placeOrder = async () => {
    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const orderData = {
        items: cartItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
      };

      const response = await ordersApi.create(orderData);

      clearCart();

      navigate(`/orders/${response.data.id}`, {
        state: { orderPlaced: true },
      });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to place your order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="text-center py-20">
        <ShoppingBag className="h-14 w-14 text-gray-300 mx-auto mb-4" />

        <h1 className="text-2xl font-bold text-gray-900">
          No items to checkout
        </h1>

        <p className="text-gray-500 mt-2">
          Add some products to your cart first.
        </p>

        <Link
          to="/products"
          className="inline-block mt-6 bg-blue-600 text-white px-5 py-3 rounded-lg hover:bg-blue-700"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Checkout
        </h1>
        <p className="text-gray-500 mt-2">
          Review your order before placing it.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-5">
              Order Items
            </h2>

            <div className="space-y-5">
              {cartItems.map((item) => (
                <div
                  key={item.product_id}
                  className="flex justify-between items-center gap-4 border-b border-gray-100 pb-4 last:border-0 last:pb-0"
                >
                  <div>
                    <h3 className="font-medium text-gray-900">
                      {item.name}
                    </h3>

                    <p className="text-sm text-gray-500 mt-1">
                      Quantity: {item.quantity}
                    </p>
                  </div>

                  <p className="font-semibold text-gray-900 whitespace-nowrap">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/cart"
            className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 mt-5"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Cart
          </Link>
        </div>

        <div>
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-gray-900">
              Order Summary
            </h2>

            <div className="flex justify-between text-sm text-gray-600 mt-6">
              <span>Total Items</span>
              <span>
                {cartItems.reduce(
                  (total, item) => total + item.quantity,
                  0
                )}
              </span>
            </div>

            <div className="flex justify-between text-sm text-gray-600 mt-4">
              <span>Shipping</span>
              <span className="text-green-600">Free</span>
            </div>

            <div className="border-t border-gray-200 mt-5 pt-5 flex justify-between items-center">
              <span className="font-semibold text-gray-900">
                Total Amount
              </span>

              <span className="text-xl font-bold text-gray-900">
                {formatPrice(cartTotal)}
              </span>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg mt-5">
                {error}
              </p>
            )}

            <button
              onClick={placeOrder}
              disabled={loading || cartItems.length === 0}
              className="w-full mt-6 flex justify-center items-center gap-2 bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Placing Order...
                </>
              ) : (
                "Place Order"
              )}
            </button>

            <p className="text-xs text-gray-500 text-center mt-4">
              This demo uses simulated order processing.
              No real payment will be collected.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
