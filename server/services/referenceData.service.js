// services/referenceData.service.js
//
// Data the app cannot run without, put back on every boot.
//
// Categories and LLM providers live only in the database. When the database
// was replaced, both came up empty: the marketplace and Become-a-Creator had
// no categories, and every Prompt Optimizer save failed with
// llm_provider_not_found. Nothing recreated them because seeding was a manual
// admin call and a script nobody remembered to run.
//
// Both seeds are idempotent and write only what is missing, so running this
// against a complete database costs a few reads. It never deletes or renames
// anything an admin added.

const LLMProvider = require("../models/LLMProvider");
const { seedDefaultCategories } = require("../routes/categoryRoutes");
const { LLM_PROVIDER_NAMES } = require("../constants/llmProviders");

async function seedLlmProviders() {
  const existing = new Set((await LLMProvider.find({ name: { $in: LLM_PROVIDER_NAMES } }).select("name").lean()).map((p) => p.name));
  let created = 0;
  for (const name of LLM_PROVIDER_NAMES) {
    if (existing.has(name)) continue;
    await LLMProvider.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
    created += 1;
  }
  return { created };
}

async function ensureReferenceData() {
  const [categories, providers] = await Promise.all([seedDefaultCategories(), seedLlmProviders()]);
  if (categories.created || categories.backfilledKind || providers.created) {
    console.log(
      `[referenceData] restored ${categories.created} categories, ` +
        `backfilled ${categories.backfilledKind}, ${providers.created} LLM providers`
    );
  }
  return { categories, providers };
}

module.exports = { ensureReferenceData, seedLlmProviders };
