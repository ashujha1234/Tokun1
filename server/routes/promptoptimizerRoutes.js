// const express = require("express");
// const router = express.Router();
// const PromptOptimizer = require("../models/PromptOptimizer");
// const LLMProvider = require("../models/LLMProvider");
// const { requireAuth } = require("../utils/auth");
// const { PLANS } = require("../config/plans");
// const User = require("../models/User");

// const { ensureMonthlyQuota, spendMonthlyTokens , spendTokensForOrgOwner} = require("../utils/quota");

// const {
//   spendTokensForIndividual,
//   spendTokensForTeamMember,
// } = require("../service/spend");


// async function enforcePromptOptimizerHistoryLimit(user) {
  
//   const planKey = String(user?.plan || "free").toLowerCase();
//   const plan = PLANS[planKey];

//   // if plan doesn't exist or history is unlimited, skip
//   if (!plan || !plan.historyEntries || plan.historyEntries === "unlimited") return;

//   const cap = plan.historyEntries;
//   const filter = { userId: user._id, orgId: user.orgId || null };
//   const existingCount = await PromptOptimizer.countDocuments(filter);

//   if (existingCount >= cap) {
//     const toDeleteCount = existingCount - cap + 1;
//     const oldest = await PromptOptimizer.find(filter)
//       .sort({ createdAt: 1 })
//       .limit(toDeleteCount)
//       .select({ _id: 1 })
//       .lean();

//     const ids = oldest.map(d => d._id);
//     if (ids.length) {
//       await PromptOptimizer.deleteMany({ _id: { $in: ids } });
//     }
//   }
// }



// // Create a new optimized prompt
// // POST /api/prompt-optimizer
// router.post("/", requireAuth, async (req, res) => {
//   try {
//     // const { llmProviderName, inputPrompt, outputPrompt, tokensUsed } = req.body;
//       const {
//   llmProviderName,
//   inputPrompt,
//   outputPrompt,
//   tokensUsed,
//   originalTokens,
//   optimizedTokens,
// } = req.body;
//     // if (!llmProviderName|| !inputPrompt || !outputPrompt || tokensUsed === undefined) {
//     //   return res.status(400).json({ success: false, error: "all_fields_required" });
//     // }

//     if (
//   !llmProviderName ||
//   !inputPrompt ||
//   !outputPrompt ||
//   tokensUsed === undefined ||
//   originalTokens === undefined ||
//   optimizedTokens === undefined
// ) {
//   return res.status(400).json({ success: false, error: "all_fields_required" });
// }

//    // Use findOne instead of findByName
//     const provider = await LLMProvider.findOne({ name: llmProviderName });
//     if (!provider) return res.status(404).json({ success: false, error: "llm_provider_not_found" });

//     const amount = Number(tokensUsed);
//     if (tokensUsed && (!Number.isFinite(amount) || amount <= 0)) {
//       return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
//     }
 
//     /*
//     // If tokens were updated, we need to spend them and check daily quota
//     if (tokensUsed) {
//       await ensureMonthlyQuota(req.user);  // Ensure the daily quota is not exceeded
//       await spendMonthlyTokens(req.user, amount);  // Spend the tokens for this Smartgen
//     }
//       */

//  let resuser=null;
//      // 🔹 Spend tokens based on user type (IND vs TM vs ORG owner)
//     if (req.user.userType === "IND") {
//         await enforcePromptOptimizerHistoryLimit(req.user);

//        resuser=  await spendTokensForIndividual(req.user._id, amount, "prompt-optimizer");
//     } else if (req.user.userType === "TM") {
//         resuser=await spendTokensForTeamMember(req.user._id, amount, "prompt-optimizer");
//     } else if (req.user.userType === "ORG" && req.user.role === "Owner") {
//       // Count owner’s own usage like an individual quota
//     resuser=await spendTokensForOrgOwner(req.user._id, amount, "prompt-optimizer");
//     } else {
//       return res.status(403).json({ success: false, error: "invalid_user_type" });
//     }

//     // const optimizedPrompt = await PromptOptimizer.create({
//     //   llmProvider: provider._id,
//     //   inputPrompt,
//     //   outputPrompt,
//     //   tokensUsed: amount,
//     //   createdBy: req.user._id,
//     // });

//     // res.json({ success: true, optimizedPrompt ,user:resuser.user});


//     const optimizedPrompt = await PromptOptimizer.create({
//   llmProvider: provider._id,
//   inputPrompt,
//   outputPrompt,
//   tokensUsed: amount,
//   createdBy: req.user._id,
// });

// const original = Number(originalTokens);
// const optimized = Number(optimizedTokens);
// const savedTokens = Math.max(0, original - optimized);

// const updatedUser = await User.findByIdAndUpdate(
//   req.user._id,
//   { $inc: { lifetimeTokunSaved: savedTokens } },
//   { new: true }
// ).select("_id name email lifetimeTokunSaved plan userType role");

// res.json({
//   success: true,
//   optimizedPrompt,
//   user: updatedUser || resuser.user,
//   savedTokens,
// });
//   } catch (err) {

//      if (
//       err?.message === "token_quota_exceeded" ||
//       err?.message === "member_cap_exceeded" ||
//       err?.message === "org_pool_exhausted"
//     ) {
//       return res.status(402).json({ success: false, error: "insufficient_quota" });
//     }
//     console.error("Create PromptOptimizer error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });

// // Get all optimized prompts
// // GET /api/prompt-optimizer
// // router.get("/", requireAuth, async (req, res) => {
// //   try {
// //     const promptsoptimizer = await PromptOptimizer.find()
// //       .populate("llmProvider", "name")
// //       .populate("createdBy", "name email")
// //       .sort({ createdAt: -1 });

// //     res.json({ success: true, promptsoptimizer });
// //   } catch (err) {
// //     console.error("Get PromptOptimizer error:", err);
// //     res.status(500).json({ success: false, error: "server_error" });
// //   }
// // });


// router.get("/", requireAuth, async (req, res) => {
//   try {
//     const user = req.user; // authenticated user from requireAuth middleware
 
//     // ✅ Filter by this user's ID only
//     const filter = { createdBy: user._id };
 
//     // If you also support org/team mode, you can expand it like this:
//     // if (user.userType === "TM" && user.orgId) {
//     //   filter.orgId = user.orgId;
//     // } else {
//     //   filter.createdBy = user._id;
//     // }
 
//     const promptsoptimizer = await PromptOptimizer.find(filter)
//       .populate("llmProvider", "name")
//       .populate("createdBy", "name email")
//       .sort({ createdAt: -1 });
 
//     res.json({ success: true, promptsoptimizer });
//   } catch (err) {
//     console.error("Get PromptOptimizer error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });

//  // DELETE /api/promptoptimizer/:id
// router.delete("/:id", requireAuth, async (req, res) => {
//   try {
//     const { id } = req.params;
//     const deleted = await PromptOptimizer.findByIdAndDelete(id);
//     if (!deleted) return res.status(404).json({ success: false, error: "prompt_not_found" });

//     res.json({ success: true, deleted });
//   } catch (err) {
//     console.error("Delete PromptOptimizer error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });

   


// router.delete("/user/all", requireAuth, async (req, res) => {
//   try {
//        const result = await PromptOptimizer.deleteMany({ createdBy: req.user._id });
//     res.json({
//       success: true,
//       message: `Deleted ${result.deletedCount} Prompt optimizer records`,
//     });
//   } catch (err) {
//     console.error("Delete All prompt Optimizer error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });

// module.exports = router;


const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const PromptOptimizer = require("../models/PromptOptimizer");
const LLMProvider = require("../models/LLMProvider");
const tokenizer = require("../utils/tokenizer");
const { requireAuth } = require("../utils/auth");
const { PLANS } = require("../config/plans");


const { ensureMonthlyQuota, spendMonthlyTokens } = require("../utils/quota");

const {
  spendTokensForIndividual,
  spendTokensForTeamMember,
  spendTokensForOrgOwner,
  assertCanSpend,
  SPEND_ERRORS,
} = require("../service/spend");

// Turns a spend error into the response the client can act on. Anything not in
// the table is a genuine bug, so it stays a 500 rather than being dressed up as
// a billing problem the user could "fix" by paying.
function spendErrorResponse(res, err) {
  const known = SPEND_ERRORS[err?.message];
  if (!known) return null;
  return res.status(known.status).json({
    success: false,
    error: err.message,
    message: known.message,
  });
}


async function enforcePromptOptimizerHistoryLimit(user) {
  
  const planKey = String(user?.plan || "free").toLowerCase();
  const plan = PLANS[planKey];

  // if plan doesn't exist or history is unlimited, skip
  if (!plan || !plan.historyEntries || plan.historyEntries === "unlimited") return;

  const cap = plan.historyEntries;
  /* createdBy is the owner field PromptOptimizer actually has. This filtered
     on userId/orgId, which the schema doesn't define, so the count was always
     0 and free accounts kept unlimited history. */
  const filter = { createdBy: user._id };
  const existingCount = await PromptOptimizer.countDocuments(filter);

  if (existingCount >= cap) {
    const toDeleteCount = existingCount - cap + 1;
    const oldest = await PromptOptimizer.find(filter)
      .sort({ createdAt: 1 })
      .limit(toDeleteCount)
      .select({ _id: 1 })
      .lean();

    const ids = oldest.map(d => d._id);
    if (ids.length) {
      await PromptOptimizer.deleteMany({ _id: { $in: ids } });
    }
  }
}



// Can this user spend tokens right now?
// GET /api/promptoptimizer/eligibility
//
// The client calls this before sending anything to the LLM. Without it the only
// quota gate was inside POST / — which runs *after* the model has already
// answered and the optimised prompt is on screen, so a user with no plan saw a
// finished optimisation next to an error and nothing saved. Answering the
// question up front means the run never starts.
router.get("/eligibility", requireAuth, async (req, res) => {
  try {
    await assertCanSpend(req.user._id);
    return res.json({ success: true, allowed: true });
  } catch (err) {
    const known = SPEND_ERRORS[err?.message];
    if (known) {
      // 200 with allowed:false — "you have no plan" is a successful answer to
      // the question being asked, and keeps this off the client's error path.
      return res.json({
        success: true,
        allowed: false,
        error: err.message,
        message: known.message,
      });
    }
    console.error("PromptOptimizer eligibility error:", err);
    // Fail open: a broken pre-check must not lock out a paying user, and POST /
    // still enforces the real gate before anything is written.
    return res.json({ success: true, allowed: true });
  }
});

// Create a new optimized prompt
// POST /api/prompt-optimizer
router.post("/", requireAuth, async (req, res) => {
  try {
    const { llmProviderName, inputPrompt, outputPrompt, tokensUsed } = req.body;

    if (!llmProviderName|| !inputPrompt || !outputPrompt || tokensUsed === undefined) {
      return res.status(400).json({ success: false, error: "all_fields_required" });
    }

   // Use findOne instead of findByName
    const provider = await LLMProvider.findOne({ name: llmProviderName });
    if (!provider) return res.status(404).json({ success: false, error: "llm_provider_not_found" });

    const claimed = Number(tokensUsed);
    if (!Number.isFinite(claimed) || claimed < 0) {
      return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
    }
    /* The client reports what it spent, but never less than the text itself
       costs. `tokensUsed: 0` used to save with nothing deducted, and any number
       sent was taken as the charge. */
    const model = process.env.OPENAI_STREAM_MODEL || "gpt-4o-mini";
    const floor =
      tokenizer.countTokens(String(inputPrompt), model).tokens +
      tokenizer.countTokens(String(outputPrompt), model).tokens;
    const amount = Math.max(Math.ceil(claimed), floor, 1);
 
    /*
    // If tokens were updated, we need to spend them and check daily quota
    if (tokensUsed) {
      await ensureMonthlyQuota(req.user);  // Ensure the daily quota is not exceeded
      await spendMonthlyTokens(req.user, amount);  // Spend the tokens for this Smartgen
    }
      */

 let resuser=null;
     // 🔹 Spend tokens based on user type (IND vs TM vs ORG owner)
    if (req.user.userType === "IND") {
        await enforcePromptOptimizerHistoryLimit(req.user);

       resuser=  await spendTokensForIndividual(req.user._id, amount, "prompt-optimizer");
    } else if (req.user.userType === "TM") {
        resuser=await spendTokensForTeamMember(req.user._id, amount, "prompt-optimizer");
    } else if (req.user.userType === "ORG" && req.user.role === "Owner") {
      // Count owner’s own usage like an individual quota
    resuser=await spendTokensForOrgOwner(req.user._id, amount, "prompt-optimizer");
    } else {
      return res.status(403).json({
        success: false,
        error: "invalid_user_type",
        message: "This account type can't use the optimiser.",
      });
    }

    const optimizedPrompt = await PromptOptimizer.create({
      llmProvider: provider._id,
      inputPrompt,
      outputPrompt,
      tokensUsed: amount,
      createdBy: req.user._id,
    });

    res.json({ success: true, optimizedPrompt ,user:resuser.user});
  } catch (err) {

    // Quota, subscription and account-type failures are all expected outcomes
    // with their own message — only unrecognised errors fall through to a 500.
    if (spendErrorResponse(res, err)) return;

    console.error("Create PromptOptimizer error:", err);
    res.status(500).json({ success: false, error: "server_error", message: "Something went wrong on our end. Please try again." });
  }
});

// Get all optimized prompts
// GET /api/prompt-optimizer
// router.get("/", requireAuth, async (req, res) => {
//   try {
//     const promptsoptimizer = await PromptOptimizer.find()
//       .populate("llmProvider", "name")
//       .populate("createdBy", "name email")
//       .sort({ createdAt: -1 });

//     res.json({ success: true, promptsoptimizer });
//   } catch (err) {
//     console.error("Get PromptOptimizer error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });


router.get("/", requireAuth, async (req, res) => {
  try {
    const user = req.user; // authenticated user from requireAuth middleware
 
    // ✅ Filter by this user's ID only
    const filter = { createdBy: user._id };
 
    // If you also support org/team mode, you can expand it like this:
    // if (user.userType === "TM" && user.orgId) {
    //   filter.orgId = user.orgId;
    // } else {
    //   filter.createdBy = user._id;
    // }
 
    const promptsoptimizer = await PromptOptimizer.find(filter)
      .populate("llmProvider", "name")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });
 
    res.json({ success: true, promptsoptimizer });
  } catch (err) {
    console.error("Get PromptOptimizer error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

 // DELETE /api/promptoptimizer/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // A malformed id is a 404, not the 500 a CastError out of the driver would
    // otherwise produce.
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: "prompt_not_found" });
    }

    /* Scoped to the caller's own rows. findByIdAndDelete on a bare id let any
       signed-in user delete any other user's optimisation by guessing or
       reading an id — the GET above is already filtered by createdBy, so this
       was the one hole in an otherwise per-user collection. A row belonging to
       someone else now answers 404, the same as one that doesn't exist: an
       attacker learns nothing either way. */
    const deleted = await PromptOptimizer.findOneAndDelete({
      _id: id,
      createdBy: req.user._id,
    });
    if (!deleted) return res.status(404).json({ success: false, error: "prompt_not_found" });

    res.json({ success: true, deleted });
  } catch (err) {
    console.error("Delete PromptOptimizer error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

   


router.delete("/user/all", requireAuth, async (req, res) => {
  try {
       const result = await PromptOptimizer.deleteMany({ createdBy: req.user._id });
    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} Product optimizer records`,
    });
  } catch (err) {
    console.error("Delete All prompt Optimizer error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports = router;