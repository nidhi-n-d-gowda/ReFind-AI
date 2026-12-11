import { Link } from "react-router-dom";
import { Calendar, MapPin, Package, Sparkles, Tag } from "lucide-react";
import { StatusBadge, TypeBadge } from "./StatusBadge";
import { formatDate } from "../utils/constants";

export const ItemCard = ({ item }) => {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link
        to={`/items/${item._id}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100"
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
            <Package className="h-10 w-10 stroke-[1.5]" />
            <span className="mt-1 text-xs font-medium">No photo uploaded</span>
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <TypeBadge type={item.type} />
          <StatusBadge status={item.status} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <Link
          to={`/items/${item._id}`}
          className="line-clamp-1 text-base font-semibold text-slate-900 transition group-hover:text-indigo-600"
        >
          {item.title}
        </Link>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {item.description}
        </p>

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-slate-400" />
            <span className="capitalize">{item.category}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            <span className="line-clamp-1">{item.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatDate(item.date)}</span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            to={`/items/${item._id}`}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            View Details
          </Link>
          <Link
            to={`/matches?itemId=${item._id}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Match
          </Link>
        </div>
      </div>
    </article>
  );
};
