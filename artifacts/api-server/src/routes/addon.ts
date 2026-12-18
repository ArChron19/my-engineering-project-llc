import { Router, type IRouter } from "express";
import { storage } from "../storage.js";
import { verifiedEmailFrom } from "../googleIdToken.js";

const router: IRouter = Router();

// POST /api/addon/entitlement  (Authorization: Bearer <Google ID token>)
// Answers only { plan }. No subscription details leave the server.
router.post("/addon/entitlement", async (req, res) => {
  const email = await verifiedEmailFrom(req);
  if (!email) return res.status(401).json({ error: "Sign-in could not be verified" });
  try {
    const customer = await storage.getCustomerByEmail(email);
    if (!customer) return res.json({ plan: "basic" });
    const subscription = await storage.getActiveSubscriptionForCustomer(customer.id as string);
    if (!subscription) return res.json({ plan: "basic" });
    const plan = await storage.getTierForSubscription(subscription.id as string);
    return res.json({ plan: plan ?? "basic" });
  } catch (err) {
    console.error("POST /addon/entitlement error:", err);
    return res.status(500).json({ error: "Entitlement check failed" });
  }
});

export default router;
