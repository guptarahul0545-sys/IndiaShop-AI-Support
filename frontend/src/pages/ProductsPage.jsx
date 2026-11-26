
import { useEffect, useState } from "react";
import { Package, RefreshCw, ShoppingCart } from "lucide-react";
import { productsApi } from "../utils/api";
import { useCart } from "../context/CartContext";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { addToCart, cartItems } = useCart();

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await productsApi.list();
      setProducts(data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(price));

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <RefreshCw className="h-7 w-7 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-600">
          Loading products...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 mb-4">{error}</p>

        <button
          onClick={fetchProducts}
          className="btn-primary"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide">
          IndiaShop Store
        </p>

        <h1 className="text-3xl font-bold text-gray-900 mt-2">
          Explore Products
        </h1>

        <p className="text-gray-500 mt-2">
          Browse our products and find something you need.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="card text-center py-16">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-3" />

          <h2 className="font-semibold text-gray-800">
            No products available
          </h2>

          <p className="text-gray-500 text-sm mt-2">
            Please check again later.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-5">
            {products.length} products available
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {products.map((product) => {
              const cartItem = cartItems.find(
                (item) => item.product_id === product.id
              );

              const quantityInCart = cartItem?.quantity || 0;

              const isOutOfStock =
                product.stock <= 0 ||
                quantityInCart >= product.stock;

              return (
                <div
                  key={product.id}
                  className="
                    h-[520px]
                    min-w-0
                    bg-white
                    rounded-xl
                    border border-gray-200
                    shadow-sm
                    overflow-hidden
                    hover:shadow-md
                    transition-shadow
                    flex flex-col
                  "
                >
                  <div className="h-[220px] w-full shrink-0 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-contain p-2"
                      />
                    ) : (
                      <Package className="h-16 w-16 text-gray-300" />
                    )}
                  </div>

                  <div className="p-5 flex flex-col flex-1 min-h-0">

                    <div className="h-6 shrink-0">
                      <span className="inline-block text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                        {product.category}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-gray-900 mt-3 h-7 shrink-0 line-clamp-1">
                      {product.name}
                    </h2>

                    <p className="text-sm text-gray-500 mt-2 h-10 shrink-0 line-clamp-2">
                      {product.description ||
                        "No description available."}
                    </p>

                    <div className="mt-auto">

                      <div className="flex justify-between items-center gap-2 h-8 mb-4">
                        <span className="text-xl font-bold text-gray-900">
                          {formatPrice(product.price)}
                        </span>

                        <span
                          className={`text-xs font-medium whitespace-nowrap ${
                            product.stock > 0
                              ? "text-green-700"
                              : "text-red-600"
                          }`}
                        >
                          {product.stock > 0
                            ? `${product.stock} in stock`
                            : "Out of stock"}
                        </span>
                      </div>

                      <button
                        onClick={() => addToCart(product)}
                        disabled={isOutOfStock}
                        className="
                          w-full
                          h-11
                          shrink-0
                          flex
                          items-center
                          justify-center
                          gap-2
                          bg-blue-600
                          text-white
                          rounded-lg
                          font-medium
                          hover:bg-blue-700
                          disabled:bg-gray-300
                          disabled:cursor-not-allowed
                          transition-colors
                        "
                      >
                        <ShoppingCart className="h-4 w-4" />

                        {product.stock <= 0
                          ? "Out of Stock"
                          : isOutOfStock
                            ? "Stock Limit Reached"
                            : "Add to Cart"}
                      </button>

                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
