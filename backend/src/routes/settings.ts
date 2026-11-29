import { Router } from "express";
import { getBankTransferDetails, getSiteSettings } from "@/lib/site-settings";

// Public, read-only settings the site needs before sign-in.
const router = Router();

// The account students pay tuition into by bank transfer, or null while an
// admin hasn't set one (the page then hides the bank-transfer option).
router.get("/bank-transfer", async (_req, res) => {
  return res.json({ bankTransfer: await getBankTransferDetails() });
});

// The school's public contact details from Admin → General Settings. Empty
// strings when not set: the site hides that line rather than guessing one.
router.get("/contact", async (_req, res) => {
  const s = await getSiteSettings();
  return res.json({ contact: { email: s.supportEmail || s.siteEmail || "", phone: s.contactPhone || "", address: s.contactAddress || "" } });
});

export default router;
