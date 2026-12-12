/**
 * Creates the LLMProvider rows the prompt optimizer saves against.
 *
 * POST /api/promptoptimizer looks the provider up by name and answers 404
 * "llm_provider_not_found" when it is missing — which is every save on a fresh
 * database, because nothing else creates these rows. The names must match
 * providerLabel() in frontend/src/components/PromptInput.tsx exactly.
 *
 * Safe to re-run: existing names are left alone. The server also does this on
 * every boot (services/referenceData.service.js); this is for doing it by hand.
 *
 *   node scripts/seed-llm-providers.js           # do it
 *   node scripts/seed-llm-providers.js --dry-run # just report
 */
require("dotenv").config();
const mongoose = require("mongoose");
const LLMProvider = require("../models/LLMProvider");
const { LLM_PROVIDER_NAMES: NAMES } = require("../constants/llmProviders");
const DRY_RUN = process.argv.includes("--dry-run");

(async () => {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI, {
    ssl: true,
    serverSelectionTimeoutMS: 20000,
  });

  const existing = new Set((await LLMProvider.find({ name: { $in: NAMES } }).lean()).map((p) => p.name));
  const missing = NAMES.filter((n) => !existing.has(n));

  console.log(`present: ${[...existing].join(", ") || "none"}`);
  console.log(`missing: ${missing.join(", ") || "none"}`);

  if (!DRY_RUN && missing.length) {
    await LLMProvider.insertMany(missing.map((name) => ({ name })));
    console.log(`created ${missing.length}`);
  }

  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
