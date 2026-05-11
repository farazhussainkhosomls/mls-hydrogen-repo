import { useState, useMemo } from "react";
import type { LoaderFunctionArgs, MetaFunction } from "@shopify/remix-oxygen";
import { useLoaderData, Link } from "react-router";
import { CartForm } from "@shopify/hydrogen";
import { Heart, SlidersHorizontal, X, ChevronDown } from "lucide-react";
import { OriginBadge } from "~/components/product/OriginBadge";
import { StockBadge } from "~/components/product/StockBadge";
import { formatPrice, getOriginFromTags, shopifyImageUrl } from "~/lib/shopify";
import mlsLogo from "~/assets/mls-logo.png";

const COLLECTION_QUERY = `#graphql
  query Collection($handle: String!, $first: Int!, $sortKey: ProductCollectionSortKeys, $reverse: Boolean) {
    collection(handle: $handle) {
      id title handle description
      products(first: $first, sortKey: $sortKey, reverse: $reverse) {
        nodes {
          id title handle tags
          featuredImage { url altText }
          images(first: 2) { nodes { url altText } }
          options { name values }
          priceRange {
            minVariantPrice { amount currencyCode }
            maxVariantPrice { amount currencyCode }
          }
          variants(first: 10) {
            nodes {
              id title availableForSale quantityAvailable
              price { amount currencyCode }
              compareAtPrice { amount currencyCode }
              selectedOptions { name value }
            }
          }
        }
      }
    }
  }
` as const;

const SORT_OPTIONS = [
  { label: "Featured", key: "COLLECTION_DEFAULT", reverse: false },
  { label: "Price: Low to High", key: "PRICE", reverse: false },
  { label: "Price: High to Low", key: "PRICE", reverse: true },
  { label: "Newest", key: "CREATED", reverse: true },
  { label: "Best Selling", key: "BEST_SELLING", reverse: false },
];

const ORIGINS = ["AUS", "NZ", "JP", "ZA", "USA", "PAK", "ARG", "BRZ", "NL"];

export async function loader({ params, request, context }: LoaderFunctionArgs) {
  const { handle } = params;
  if (!handle) throw new Response("Missing handle", { status: 400 });

  const url = new URL(request.url);
  const sortParam = url.searchParams.get("sort") ?? "0";
  const sortIdx = Math.min(parseInt(sortParam), SORT_OPTIONS.length - 1);
  const { key: sortKey, reverse } = SORT_OPTIONS[sortIdx];

  const data = await context.storefront.query(COLLECTION_QUERY, {
    variables: { handle, first: 60, sortKey, reverse },
  });
  if (!data.collection) throw new Response("Not found", { status: 404 });
  return { collection: data.collection, sortIdx };
}

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: `${data?.collection?.title ?? "Collection"} — MLS UAE` },
  { name: "description", content: data?.collection?.description ?? "" },
];

export default function Collection() {
  const { collection, sortIdx } = useLoaderData<typeof loader>();
  const products = collection.products.nodes;

  const [selectedOrigins, setSelectedOrigins] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [grassFedOnly, setGrassFedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const allPrices = products.map((p: any) =>
    parseFloat(p.priceRange.minVariantPrice.amount)
  );
  const globalMax = Math.ceil(Math.max(...allPrices, 0));
  const priceMax = maxPrice ?? globalMax;

  const filtered = useMemo(() => {
    return products.filter((p: any) => {
      const price = parseFloat(p.priceRange.minVariantPrice.amount);
      if (price > priceMax) return false;
      const origin = getOriginFromTags(p.tags);
      if (selectedOrigins.length > 0 && (!origin || !selectedOrigins.includes(origin))) return false;
      if (grassFedOnly && !p.tags.some((t: string) => t.toLowerCase().includes("grass"))) return false;
      return true;
    });
  }, [products, priceMax, selectedOrigins, grassFedOnly]);

  const toggleOrigin = (o: string) =>
    setSelectedOrigins((prev) =>
      prev.includes(o) ? prev.filter((x) => x !== o) : [...prev, o]
    );

  const hasActiveFilters = selectedOrigins.length > 0 || grassFedOnly || maxPrice !== null;

  return (
    <div className="bg-background min-h-screen">
      {/* Header */}
      <div className="border-b border-border bg-card px-4 py-8">
        <div className="container mx-auto">
          <h1 className="font-display text-3xl font-extrabold">{collection.title}</h1>
          {collection.description && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{collection.description}</p>
          )}
        </div>
      </div>

      <div className="container mx-auto flex gap-6 px-4 py-6">
        {/* Sidebar — desktop */}
        <aside className="hidden w-64 flex-shrink-0 lg:block">
          <FilterPanel
            globalMax={globalMax}
            priceMax={priceMax}
            setMaxPrice={setMaxPrice}
            selectedOrigins={selectedOrigins}
            toggleOrigin={toggleOrigin}
            grassFedOnly={grassFedOnly}
            setGrassFedOnly={setGrassFedOnly}
          />
        </aside>

        {/* Main */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Mobile filter toggle */}
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {hasActiveFilters && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-crimson text-[10px] text-white">
                    {selectedOrigins.length + (grassFedOnly ? 1 : 0) + (maxPrice !== null ? 1 : 0)}
                  </span>
                )}
              </button>
              <span className="text-sm text-muted-foreground">
                {filtered.length} of {products.length} products
              </span>
            </div>

            {/* Sort */}
            <div className="relative">
              <select
                value={sortIdx}
                onChange={(e) => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("sort", e.target.value);
                  window.location.href = url.toString();
                }}
                className="appearance-none rounded-lg border border-border bg-card py-2 pl-3 pr-8 text-sm font-medium"
              >
                {SORT_OPTIONS.map((o, i) => (
                  <option key={i} value={i}>{o.label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* Mobile filter drawer */}
          {filtersOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div className="absolute inset-0 bg-black/40" onClick={() => setFiltersOpen(false)} />
              <div className="relative ml-auto h-full w-72 overflow-y-auto bg-card p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-semibold">Filters</span>
                  <button type="button" onClick={() => setFiltersOpen(false)}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <FilterPanel
                  globalMax={globalMax}
                  priceMax={priceMax}
                  setMaxPrice={setMaxPrice}
                  selectedOrigins={selectedOrigins}
                  toggleOrigin={toggleOrigin}
                  grassFedOnly={grassFedOnly}
                  setGrassFedOnly={setGrassFedOnly}
                />
              </div>
            </div>
          )}

          {/* Grid */}
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
              <p className="text-lg font-medium">No products match your filters</p>
              <button
                type="button"
                onClick={() => { setSelectedOrigins([]); setMaxPrice(null); setGrassFedOnly(false); }}
                className="mt-3 text-sm text-crimson underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p: any) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Filter Panel ─────────────────────────────────────────────────────────── */
function FilterPanel({
  globalMax, priceMax, setMaxPrice,
  selectedOrigins, toggleOrigin,
  grassFedOnly, setGrassFedOnly,
}: any) {
  return (
    <div className="flex flex-col gap-6">
      {/* Price */}
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Price (AED)</p>
        <input
          type="range"
          min={0}
          max={globalMax}
          value={priceMax}
          onChange={(e) => setMaxPrice(parseInt(e.target.value))}
          className="w-full accent-crimson"
        />
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>AED 0</span>
          <span>AED {priceMax}</span>
        </div>
      </div>

      {/* Origin */}
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Origin</p>
        <div className="flex flex-col gap-2">
          {ORIGINS.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selectedOrigins.includes(o)}
                onChange={() => toggleOrigin(o)}
                className="h-4 w-4 accent-crimson"
              />
              {o}
            </label>
          ))}
        </div>
      </div>

      {/* Quality */}
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Quality</p>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={grassFedOnly}
            onChange={(e) => setGrassFedOnly(e.target.checked)}
            className="h-4 w-4 accent-crimson"
          />
          Grass-fed only
        </label>
      </div>
    </div>
  );
}

/* ─── Product Card ─────────────────────────────────────────────────────────── */
function ProductCard({ product: p }: { product: any }) {
  const variants = p.variants.nodes;
  const firstAvailable = variants.find((v: any) => v.availableForSale) ?? variants[0];
  const origin = getOriginFromTags(p.tags);
  const currency = p.priceRange.minVariantPrice.currencyCode;
  const minPrice = p.priceRange.minVariantPrice.amount;
  const maxPrice = p.priceRange.maxVariantPrice.amount;
  const showFrom = minPrice !== maxPrice;
  const onSale = variants.some((v: any) => v.compareAtPrice);
  const images = p.images.nodes;
  const img1 = images[0];
  const img2 = images[1] ?? img1;

  const hasOptions =
    p.options.length > 1 ||
    p.options.some((o: any) => o.values.length > 1 && o.values[0] !== "Default Title");

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
      {/* Image */}
      <Link to={`/products/${p.handle}`} className="relative block aspect-square overflow-hidden bg-muted">
        {img1 && (
          <img
            src={shopifyImageUrl(img1.url, 600)}
            alt={img1.altText ?? p.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 group-hover:opacity-0"
          />
        )}
        {img2 && (
          <img
            src={shopifyImageUrl(img2.url, 600)}
            alt={img2.altText ?? p.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}
        {/* Watermark */}
        <img src={mlsLogo} alt="" aria-hidden className="absolute right-2 top-2 h-7 w-auto opacity-50" />
        {/* Badges */}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <OriginBadge origin={origin} />
          {onSale && (
            <span className="inline-flex rounded-sm bg-crimson px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Sale
            </span>
          )}
        </div>
        {/* Wishlist */}
        <button
          type="button"
          aria-label="Add to wishlist"
          className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-crimson"
          onClick={(e) => e.preventDefault()}
        >
          <Heart className="h-4 w-4" />
        </button>
      </Link>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <StockBadge available={!!firstAvailable?.availableForSale} qty={firstAvailable?.quantityAvailable ?? null} />

        <Link
          to={`/products/${p.handle}`}
          className="min-h-[2.4rem] text-sm font-medium leading-snug hover:text-crimson"
        >
          {p.title}
        </Link>

        <div className="mt-auto flex flex-col gap-2 pt-1">
          <div className="flex flex-wrap items-baseline gap-x-1.5 leading-tight">
            {showFrom && (
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">From</span>
            )}
            <span className="font-display text-base font-bold text-crimson">
              {formatPrice(minPrice, currency)}
            </span>
            {firstAvailable?.compareAtPrice && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(firstAvailable.compareAtPrice.amount, currency)}
              </span>
            )}
          </div>

          {hasOptions ? (
            <Link
              to={`/products/${p.handle}`}
              className="flex items-center justify-center rounded-lg bg-crimson px-3 py-2 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-rich-red"
            >
              Quick Buy
            </Link>
          ) : (
            <CartForm
              route="/cart"
              inputs={{ lines: [{ merchandiseId: firstAvailable?.id ?? "", quantity: 1 }] }}
              action={CartForm.ACTIONS.LinesAdd}
            >
              <button
                type="submit"
                disabled={!firstAvailable?.availableForSale}
                className="w-full rounded-lg bg-crimson px-3 py-2 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-rich-red disabled:opacity-50"
              >
                Add to Cart
              </button>
            </CartForm>
          )}
        </div>
      </div>
    </div>
  );
}
