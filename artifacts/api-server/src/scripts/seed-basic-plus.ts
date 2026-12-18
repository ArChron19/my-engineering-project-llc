// Creates the selectNsolve Basic Plus product ($1.99/month) in Stripe.
// Run against Stripe test mode first.
import { getUncachableStripeClient } from "./stripeClient.js";

async function seedBasicPlus() {
  const stripe = await getUncachableStripeClient();
  const existing = await stripe.products.search({
    query: "name:'selectNsolve Basic Plus' AND active:'true'",
  });
  if (existing.data.length > 0) {
    console.log("selectNsolve Basic Plus already exists:", existing.data[0].id);
    return;
  }
  const product = await stripe.products.create({
    name: "selectNsolve Basic Plus",
    description: "Import Math (screenshots, web pages, word problems) on top of free Basic.",
    metadata: { tier: "basic_plus", slug: "selectnsolve-basic-plus" },
  });
  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: 199,
    currency: "usd",
    recurring: { interval: "month" },
    nickname: "Basic Plus Monthly",
  });
  console.log("Created Basic Plus:", product.id, "price:", price.id);
}

seedBasicPlus().catch((err) => { console.error(err); process.exit(1); });
