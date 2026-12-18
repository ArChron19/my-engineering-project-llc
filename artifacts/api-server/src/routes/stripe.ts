import { Router, type IRouter } from "express";
import { storage } from "../storage.js";
import { stripeService } from "../stripeService.js";
import { verifiedEmailFrom } from "../googleIdToken.js";

// Redirects may only go back to our own site. Override with SITE_ORIGIN for previews.
const SITE_ORIGIN = (process.env.SITE_ORIGIN ?? "https://myengineeringproject.com").replace(/\/$/, "");
const onOwnSite = (url: unknown) =>
  typeof url === "string" && (url === SITE_ORIGIN || url.startsWith(`${SITE_ORIGIN}/`));

const router: IRouter = Router();

// GET /api/stripe/products-with-prices — public
router.get("/stripe/products-with-prices", async (_req, res) => {
  try {
    const rows = await storage.listProductsWithPrices();
    const productsMap = new Map<string, {
      id: string;
      name: string;
      description: string | null;
      active: boolean;
      metadata: Record<string, string> | null;
      prices: Array<{
        id: string;
        unit_amount: number;
        currency: string;
        recurring: { interval: string; interval_count: number } | null;
      }>;
    }>();

    for (const row of rows) {
      if (!productsMap.has(row.product_id as string)) {
        productsMap.set(row.product_id as string, {
          id: row.product_id as string,
          name: row.product_name as string,
          description: row.product_description as string | null,
          active: row.product_active as boolean,
          metadata: row.product_metadata as Record<string, string> | null,
          prices: [],
        });
      }
      if (row.price_id) {
        productsMap.get(row.product_id as string)!.prices.push({
          id: row.price_id as string,
          unit_amount: row.unit_amount as number,
          currency: row.currency as string,
          recurring: row.recurring as { interval: string; interval_count: number } | null,
        });
      }
    }
    res.json({ data: Array.from(productsMap.values()) });
  } catch (err) {
    console.error("GET /stripe/products-with-prices error:", err);
    res.status(500).json({ error: "Failed to load products" });
  }
});

// POST /api/stripe/checkout  (Authorization: Bearer <Google ID token>)
// body: { priceId: string, successUrl: string, cancelUrl: string }
// The customer email comes from the verified Google sign-in, so the
// subscription is tied to the same Google account the add-on checks.
router.post("/stripe/checkout", async (req, res) => {
  try {
    const email = await verifiedEmailFrom(req);
    if (!email) return res.status(401).json({ error: "Please sign in with Google first" });
    const { priceId, successUrl, cancelUrl } = req.body as {
      priceId: string;
      successUrl: string;
      cancelUrl: string;
    };

    if (!priceId || !successUrl || !cancelUrl) {
      return res.status(400).json({ error: "priceId, successUrl and cancelUrl are required" });
    }
    if (!onOwnSite(successUrl) || !onOwnSite(cancelUrl)) {
      return res.status(400).json({ error: "Redirect URLs must be on myengineeringproject.com" });
    }

    const customerId = await stripeService.findOrCreateCustomer(email);
    const session = await stripeService.createCheckoutSession(
      customerId,
      priceId,
      successUrl,
      cancelUrl,
    );

    return res.json({ url: session.url });
  } catch (err) {
    console.error("POST /stripe/checkout error:", err);
    return res.status(500).json({ error: "Failed to create checkout session" });
  }
});

// POST /api/stripe/portal  (Authorization: Bearer <Google ID token>)
// body: { returnUrl: string }
// The email now comes from a verified Google sign-in,
// not from the request body, so nobody can open another customer's portal.
router.post("/stripe/portal", async (req, res) => {
  try {
    const email = await verifiedEmailFrom(req);
    if (!email) return res.status(401).json({ error: "Please sign in with Google first" });
    const { returnUrl } = req.body as { returnUrl: string };
    if (!onOwnSite(returnUrl)) {
      return res.status(400).json({ error: "returnUrl must be on myengineeringproject.com" });
    }
    const customer = await storage.getCustomerByEmail(email);
    if (!customer) return res.status(404).json({ error: "No subscription found for this account" });
    const portalSession = await stripeService.createCustomerPortalSession(
      customer.id as string,
      returnUrl,
    );
    return res.json({ url: portalSession.url });
  } catch (err) {
    console.error("POST /stripe/portal error:", err);
    return res.status(500).json({ error: "Failed to create portal session" });
  }
});

// GET /api/stripe/subscription  (Authorization: Bearer <Google ID token>)
// Signed-in user only, and only status fields.
router.get("/stripe/subscription", async (req, res) => {
  try {
    const email = await verifiedEmailFrom(req);
    if (!email) return res.status(401).json({ error: "Please sign in with Google first" });
    const customer = await storage.getCustomerByEmail(email);
    if (!customer) return res.json({ subscription: null });
    const subscription = await storage.getActiveSubscriptionForCustomer(customer.id as string);
    return res.json({
      subscription: subscription
        ? { status: subscription.status, current_period_end: subscription.current_period_end }
        : null,
    });
  } catch (err) {
    console.error("GET /stripe/subscription error:", err);
    return res.status(500).json({ error: "Failed to fetch subscription" });
  }
});

export default router;
