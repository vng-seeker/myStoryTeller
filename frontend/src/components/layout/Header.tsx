import { Link, useLocation } from "react-router-dom";
import { BookOpen, PlusCircle, Settings, Activity } from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Mes Histoires", icon: BookOpen },
  { to: "/create", label: "Nouvelle histoire", icon: PlusCircle },
  { to: "/status", label: "Générations", icon: Activity },
  { to: "/settings", label: "Réglages", icon: Settings },
];

export default function Header() {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-50 border-b border-primary/10 bg-white/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-2xl">📖</span>
          <h1 className="font-display text-xl font-bold text-primary-dark">
            Mes Histoires
          </h1>
        </Link>

        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? "bg-primary text-white shadow-md shadow-primary/25"
                    : "text-primary-dark/70 hover:bg-primary/5 hover:text-primary-dark"
                }`}
              >
                <Icon size={18} />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
