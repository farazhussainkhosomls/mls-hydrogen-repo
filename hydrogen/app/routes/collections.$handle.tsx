import type { LoaderFunctionArgs, MetaFunction } from "@shopify/remix-oxygen";
import { useLoaderData, Link } from "react-router";

const COLLECTION_QUERY = `#graphql
  query Collection($handle: String!, $first: Int!) {
    collection(handle: $handle) {
      id title handle description
      products(first: $first) {
        nodes {
          id title handle
          featuredImage { url altText }
          priceRange { minVariantPrice { amount currencyCode } }
        }
      }
    }
  }
` as const;

export async function loader({ params, context }: LoaderFunctionArgs) {
  const { handle } = params;
  if (!handle) throw new Response("Missing handle", { status: 400 });
  const data = await context.storefront.query(COLLECTION_QUERY, {
    variables: { handle, first: 24 },
  });
  if (!data.collection) throw new Response("Not found", { status: 404 });
  return { collection: data.collection };
}

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: data?.collection?.title ?? "Collection" },
  { name: "description", content: data?.collection?.description ?? "" },
];

export default function Collection() {
  const { collection } = useLoaderData<typeof loader>();
  return (
    <main className="container mx-auto px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold">{collection.title}</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {collection.products.nodes.map((p: any) => (
          <Link key={p.id} to={`/products/${p.handle}`} className="block rounded border p-3 hover:shadow">
            {p.featuredImage && (
              <img src={p.featuredImage.url} alt={p.featuredImage.altText ?? p.title} className="aspect-square w-full object-cover" />
            )}
            <div className="mt-2 text-sm font-semibold">{p.title}</div>
            <div className="text-xs text-muted-foreground">
              {p.priceRange.minVariantPrice.amount} {p.priceRange.minVariantPrice.currencyCode}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
