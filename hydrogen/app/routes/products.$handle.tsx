import type { LoaderFunctionArgs, MetaFunction } from "@shopify/remix-oxygen";
import { useLoaderData } from "react-router";
import { CartForm } from "@shopify/hydrogen";

const PRODUCT_QUERY = `#graphql
  query Product($handle: String!) {
    product(handle: $handle) {
      id title handle descriptionHtml
      featuredImage { url altText }
      images(first: 6) { nodes { url altText } }
      variants(first: 50) {
        nodes {
          id title availableForSale
          price { amount currencyCode }
          selectedOptions { name value }
        }
      }
    }
  }
` as const;

export async function loader({ params, context }: LoaderFunctionArgs) {
  const { handle } = params;
  if (!handle) throw new Response("Missing handle", { status: 400 });
  const data = await context.storefront.query(PRODUCT_QUERY, { variables: { handle } });
  if (!data.product) throw new Response("Not found", { status: 404 });
  return { product: data.product };
}

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: data?.product?.title ?? "Product" },
];

export default function Product() {
  const { product } = useLoaderData<typeof loader>();
  const variant = product.variants.nodes[0];
  return (
    <main className="container mx-auto grid gap-8 px-4 py-8 md:grid-cols-2">
      {product.featuredImage && (
        <img src={product.featuredImage.url} alt={product.featuredImage.altText ?? product.title} className="aspect-square w-full object-cover" />
      )}
      <div>
        <h1 className="font-display text-3xl font-extrabold">{product.title}</h1>
        <div className="mt-2 text-lg">
          {variant.price.amount} {variant.price.currencyCode}
        </div>
        <div className="prose mt-4" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
        <CartForm
          route="/cart"
          inputs={{ lines: [{ merchandiseId: variant.id, quantity: 1 }] }}
          action={CartForm.ACTIONS.LinesAdd}
        >
          <button type="submit" className="mt-6 rounded bg-black px-6 py-3 text-white">
            Add to cart
          </button>
        </CartForm>
      </div>
    </main>
  );
}
