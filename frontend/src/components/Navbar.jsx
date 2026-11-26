
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  ShoppingCart,
  ShoppingBag,
  LogOut,
  LayoutDashboard,
  Ticket,
  Package,
  User,
  Store,
  ClipboardList,
} from "lucide-react";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { cartCount } = useCart();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isAdmin = user?.role === "admin";

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          <Link
            to={user ? (isAdmin ? "/admin" : "/dashboard") : "/products"}
            className="flex items-center gap-2"
          >
            <ShoppingBag className="h-7 w-7 text-blue-600" />

            <span className="font-bold text-lg text-gray-900">
              IndiaShop
            </span>

            {isAdmin && (
              <span className="ml-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                Admin
              </span>
            )}
          </Link>

          <div className="flex items-center gap-1">

            {user && (
              <>
                {isAdmin ? (
                  <>
                    <NavLink to="/admin" icon={LayoutDashboard}>
                      Dashboard
                    </NavLink>
                    <NavLink to="/admin/orders" icon={ClipboardList}>
                      Ordered Products
                    </NavLink>
                    <NavLink to="/admin/tickets" icon={Ticket}>
                      Tickets
                    </NavLink>

                    <NavLink to="/admin/refunds" icon={Package}>
                      Refunds
                    </NavLink>

                    <NavLink to="/admin/escalations" icon={Package}>
                      Escalations
                    </NavLink>
                  </>
                ) : (
                  <>
                    <NavLink to="/dashboard" icon={LayoutDashboard}>
                      Dashboard
                    </NavLink>
                    <NavLink to="/products" icon={Store}>
                      Products
                    </NavLink>
                    <NavLink to="/orders" icon={Package}>
                      Orders
                    </NavLink>

                    <NavLink to="/tickets" icon={Ticket}>
                      Tickets
                    </NavLink>
                  </>
                )}

              {!isAdmin && (
                <Link
                  to="/cart"
                  className="relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-blue-600 hover:bg-blue-50"
                >
                  <ShoppingCart className="h-5 w-5" />
                  <span className="hidden sm:block">Cart</span>

                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 min-w-5 px-1 flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </Link>
              )}

                <div className="ml-3 flex items-center gap-3 pl-3 border-l border-gray-200">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <User className="h-4 w-4" />

                    <span className="hidden sm:block font-medium">
                      {user.name}
                    </span>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-600 transition-colors"
                    title="Logout"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:block">Logout</span>
                  </button>
                </div>
              </>
            )}

            {!user && (
              <div className="flex items-center gap-2 ml-2">
                <Link
                  to="/login"
                  className="text-sm font-medium text-gray-600 hover:text-blue-600 px-3 py-2"
                >
                  Login
                </Link>

                <Link
                  to="/register"
                  className="text-sm font-medium bg-blue-600 text-white rounded-lg px-4 py-2 hover:bg-blue-700"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

function NavLink({ to, icon: Icon, children }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
    >
      <Icon className="h-4 w-4" />
      <span className="hidden sm:block">{children}</span>
    </Link>
  );
}
