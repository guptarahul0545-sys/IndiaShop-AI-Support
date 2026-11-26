
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  Package,
} from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function CartPage() {
  const {
    cartItems,
    cartTotal,
    updateQuantity,
    removeFromCart,
  } = useCart();

  const { user } = useAuth();
  const navigate = useNavigate();

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(price));

  const handleCheckout = () => {
    if (!user) {
      navigate("/login", {
        state: { from: "/checkout" },
      });
      return;
    }

    navigate("/checkout");
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-5" />

        <h1 className="text-2xl font-bold text-gray-900">
          Your cart is empty
        </h1>

        <p className="text-gray-500 mt-2">
          Explore our products and add something to your cart.
        </p>

        <Link
          to="/products"
          className="inline-flex items-center gap-2 mt-6 bg-blue-600 text-white px-5 py-3 rounded-lg hover:bg-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Shopping Cart
        </h1>
        <p className="text-gray-500 mt-2">
          {cartItems.length} different product(s) in your cart
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cartItems.map((item) => (
            <div
              key={item.product_id}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col sm:flex-row gap-5"
            >
              <div className="h-24 w-24 bg-gray-100 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="h-9 w-9 text-gray-300" />
                )}
              </div>

              <div className="flex-1">
                <h2 className="font-semibold text-gray-900">
                  {item.name}
                </h2>

                <p className="text-blue-600 font-semibold mt-1">
                  {formatPrice(item.price)}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
                  <div className="flex items-center border border-gray-200 rounded-lg">
                    <button
                      onClick={() =>
                        updateQuantity(
                          item.product_id,
                          item.quantity - 1
                        )
                      }
                      disabled={item.quantity <= 1}
                      className="p-2 hover:bg-gray-100 disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <span className="px-4 font-medium">
                      {item.quantity}
                    </span>

                    <button
                      onClick={() =>
                        updateQuantity(
                          item.product_id,
                          item.quantity + 1
                        )
                      }
                      disabled={item.quantity >= item.stock}
                      className="p-2 hover:bg-gray-100 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => removeFromCart(item.product_id)}
                    className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xs text-gray-500">Subtotal</p>
                <p className="font-bold text-gray-900 mt-1">
                  {formatPrice(item.price * item.quantity)}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div>
          <div className="bg-white border border-gray-200 rounded-xl p-6 sticky top-24">
            <h2 className="text-lg font-bold text-gray-900">
              Order Summary
            </h2>

            <div className="flex justify-between mt-6 text-sm text-gray-600">
              <span>Items</span>
              <span>
                {cartItems.reduce(
                  (total, item) => total + item.quantity,
                  0
                )}
              </span>
            </div>

            <div className="flex justify-between mt-4 text-sm text-gray-600">
              <span>Shipping</span>
              <span className="text-green-600">Free</span>
            </div>

            <div className="border-t border-gray-200 mt-5 pt-5 flex justify-between">
              <span className="font-semibold text-gray-900">
                Total
              </span>
              <span className="text-xl font-bold text-gray-900">
                {formatPrice(cartTotal)}
              </span>
            </div>

            <button
              onClick={handleCheckout}
              className="w-full mt-6 bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700"
            >
              Proceed to Checkout
            </button>

            <Link
              to="/products"
              className="flex justify-center items-center gap-2 text-sm text-gray-500 hover:text-blue-600 mt-5"
            >
              <ArrowLeft className="h-4 w-4" />
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
