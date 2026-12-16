


// import { toast as sonnerToast } from "sonner";

// import { useLocation, useNavigate } from "react-router-dom";
// import { useState, useEffect, useRef } from "react";
// import { Textarea } from "@/components/ui/textarea";
// import { Button } from "@/components/ui/button";
// import { useToast } from "@/hooks/use-toast";
// import { useAuth } from "@/contexts/AuthContext";
// import { usePrompt } from "@/contexts/PromptContext";
// import { llmService } from "@/services/llmService";
// import LLMSelector from "./LLMSelector";
// import { Sparkles, Check, X, Loader2, Lightbulb, Copy, History } from "lucide-react";
// import ModalComponent from "@/components/ModalComponent";
// import { saveItem } from "@/lib/savedCollections";
// import type { OptimizeUsage } from "@/services/llmService";
//   import { socket } from "@/lib/socket";
// interface OptimizationOption {
//   text: string;
//   tokens: number;
//   words: number;
//   description: string;
// }

// interface PromptInputProps {
//   onTokensChange: (tokens: number, words: number) => void;
//   onOptimize: (
//     text: string,
//     tokens: number,
//     words: number,
//     suggestions: string[],
//     usage?: OptimizeUsage
//   ) => void;
//   initialText?: string;
// }

// const LLM_WEBSITES = {
//   openai: { name: "ChatGPT", url: "https://chat.openai.com", bgColor: "bg-blue-500 hover:bg-blue-600", textColor: "text-white" },
//   perplexity: { name: "Perplexity", url: "https://perplexity.ai", bgColor: "bg-blue-500 hover:bg-blue-600", textColor: "text-white" },
//   anthropic: { name: "Claude", url: "https://claude.ai", bgColor: "bg-orange-500 hover:bg-orange-600", textColor: "text-white" },
//   google: { name: "Gemini", url: "https://gemini.google.com", bgColor: "bg-purple-500 hover:bg-purple-600", textColor: "text-white" },
// };

// const PANEL_CLS = "rounded-2xl bg-[#121213] p-4 sm:p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02)_inset]";
// const BOX_CLS = "rounded-xl border border-white/10 bg-[#151516] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]";
// const BOX_PAD = "p-3 sm:p-4";
// const SUBTLE_TEXT = "text-xs text-white/60";
// const GRADIENT_BG = "linear-gradient(270deg, #1A73E8 0%, #FF14EF 100%)";
// const GRADIENT_TEXT = { backgroundImage: "linear-gradient(90deg, #FF14EF 0%, #1A73E8 100%)" };
// const BTN_TEXT_CLS = "font-inter not-italic font-normal text-[14px] leading-[1] tracking-[0]";

// /** API base: use .env VITE_API_URL (e.g. http://localhost:5000) or relative if proxied */
// const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
// /** You mounted: app.use("/api/promptoptimizer", promptoptimizerRoutes) */
// const PROMPT_OPTIMIZER_URL = API_BASE ? `${API_BASE}/api/promptoptimizer` : `/api/promptoptimizer`;
// /** You mounted: app.use("/api/saved-collections", savedCollectionRoutes) */
// const SAVED_COLLECTIONS_URL = API_BASE ? `${API_BASE}/api/saved-collections` : `/api/saved-collections`;

// /** Map internal provider keys → DB provider names */
// /** Map internal provider keys → EXACT backend names */
// const providerLabel = (key: string): string => {
//   const k = (key || "").toLowerCase();
//   switch (k) {
//     case "openai":      return "OpenAI (ChatGPT)";
//     case "anthropic":   return "Anthropic Claude";
//     case "google":      return "Google Gemini";
//     case "perplexity":  return "Perplexity AI";
//     case "other":       return "Other";
//     default:            return "Other"; // safe fallback to a valid backend provider
//   }
// };

// /** Where your JWT lives (adjust if your app uses a different key) */
// const getAuthToken = () =>
//   localStorage.getItem("auth_token") ||
//   sessionStorage.getItem("auth_token") ||
//   localStorage.getItem("token") ||
//   sessionStorage.getItem("token") ||
//   "";

// /* ===== Helper: build the preview card text from the optimized text (FIXED VERSION) ===== */
// const generateOptimizedVersion = (originalText: string, optimizedText: string) => {
//   // ✅ FIX: Use the FULL optimized text, don't truncate it
//   // Only clean up formatting but preserve all content
//   const cleanOptimizedText = optimizedText
//     .replace(/\n\s*\n/g, '\n') // Reduce multiple newlines to single
//     .replace(/\s+/g, ' ')      // Normalize spaces
//     .trim();

//   const originalWords = originalText.split(/\s+/).filter(Boolean);
//   const optimizedWords = cleanOptimizedText.split(/\s+/).filter(Boolean);
  
//   // Calculate realistic token counts based on actual content
//   const originalTokens = Math.ceil(originalText.length / 4);
//   const optimizedTokens = Math.ceil(cleanOptimizedText.length / 4);

//   return {
//     text: cleanOptimizedText, // ✅ Use the full optimized text
//     tokens: optimizedTokens,
//     words: optimizedWords.length,
//     description: "Optimized for clarity and conciseness",
//   };
// };

// /* ===== Original helper (kept to satisfy "do not remove anything") — not used for panel now ===== */
// const generateOptimizationSuggestions = (originalText: string) => {
//   const suggestions: string[] = [];
//   if (originalText.includes("please") || originalText.includes("kindly")) {
//     suggestions.push("Remove unnecessary politeness words like 'please' and 'kindly'");
//   }
//   if (originalText.includes("I want you to") || originalText.includes("I would like you to")) {
//     suggestions.push("Replace 'I want you to' with direct commands for brevity");
//   }
//   if (originalText.match(/\b(very|really|quite|extremely|absolutely)\b/gi)) {
//     suggestions.push("Remove unnecessary intensifiers like 'very', 'really', 'quite'");
//   }
//   if (originalText.includes("in order to")) {
//     suggestions.push("Replace 'in order to' with simple 'to'");
//   }
//   if (originalText.match(/\b(that is|which is|who is)\b/gi)) {
//     suggestions.push("Remove unnecessary relative clauses to reduce word count");
//   }
//   if (originalText.split(/\s+/).length > 50) {
//     suggestions.push("Break down complex sentences into shorter, clearer statements");
//   }
//   if (originalText.match(/\b(actually|basically|essentially|fundamentally)\b/gi)) {
//     suggestions.push("Remove filler words like 'actually', 'basically', 'essentially'");
//   }
//   if (originalText.includes("make sure") || originalText.includes("ensure that")) {
//     suggestions.push("Use 'ensure' instead of 'make sure that' for conciseness");
//   }
//   suggestions.push("Use active voice instead of passive voice when possible");
//   suggestions.push("Combine related sentences to reduce repetition");
//   suggestions.push("Focus on essential information and remove background context");
//   return suggestions.slice(0, 6);
// };

// /* ===== Sanitize model-provided suggestions: remove meta/weak verbs; ensure concise, sentence form ===== */
// const sanitizeFromModel = (s: string) => {
//   if (!s) return "";
//   let t = s.replace(/\s+/g, " ").trim();

//   // Strip meta openers
//   t = t.replace(/^(here(?:'|')s|this is|try|suggestion|alternative|version|option)[:\- ]+/i, "");
//   // Strip polite prefaces
//   t = t.replace(/^(please|kindly|can you|could you|would you|i want you to)[:\- ]+/i, "");
//   // Replace verbose connector
//   t = t.replace(/\bin order to\b/gi, "to");
//   // Remove weak verbs at the start
//   t = t.replace(/^(refine|rewrite|improve|optimi[sz]e|streamline|revise|enhance)\b[:\- ]*/i, "");
//   // Clean trailing separators
//   t = t.replace(/[:;]\s*$/g, "");
//   // Ensure terminal punctuation
//   if (!/[.!?]$/.test(t)) t += ".";
//   // Capitalize first letter
//   t = t.charAt(0).toUpperCase() + t.slice(1);
//   return t;
// };

// // ✅ Extension-safe storage helper (fix for setStorage error)
// const isExtensionContext =
//   typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

// const setStorage = (key: string, value: any): void => {
//   try {
//     if (isExtensionContext) {
//       chrome.storage.local.set({ [key]: value });
//     } else {
//       localStorage.setItem(key, JSON.stringify(value));
//     }
//   } catch (err) {
//     console.warn("Storage set failed:", err);
//   }
// };

// const PromptInput = ({ onTokensChange, onOptimize, initialText = "" }: PromptInputProps) => {
//      const location = useLocation();   // <-- MUST COME FIRST
//   const navigate = useNavigate();
//   const { user } = useAuth();

//   // ❗ Use sessionId from URL: /prompt-optimizer?sessionId=abc123
//   const searchParams = new URLSearchParams(location.search);
//   // const collabSessionId = searchParams.get("sessionId") || "default-session";
//    const collabSessionId = searchParams.get("sessionId");
//   // realtime sync helpers
//   const textRef = useRef<string>("");
//   const isRemoteUpdateRef = useRef<boolean>(false);

//   //inivite
//   // const [inviteModal, setInviteModal] = useState(false);
// const [inviteEmail, setInviteEmail] = useState("");

//   const [isCollabActive, setIsCollabActive] = useState<boolean>(false);
//   const [showEndConfirm, setShowEndConfirm] = useState(false);

//   const [isProcessing, setIsProcessing] = useState(false);
//   const [optimizationOption, setOptimizationOption] = useState<OptimizationOption | null>(null);
//   const [lastUsage, setLastUsage] = useState<OptimizeUsage | undefined>(undefined);
//   const [hasCleared, setHasCleared] = useState(false);
//   const { refreshQuota } = useAuth();
//   const { toast } = useToast();

//   const navInitialText: string = (location.state as any)?.initialText || "";
//   const navPreCount = (location.state as any)?.preCount || null;

//   // initialize from prop OR navigation state
//   const { optimizerInput, setOptimizerInput, clearOptimizer } = usePrompt();
//   const [text, setText] = useState<string>(optimizerInput || initialText || navInitialText);

//   // make countTokens always call onTokensChange, with a fallback
//   const countTokens = async (newText: string) => {
//     try {
//       const { tokens, words } = await llmService.countTokens(newText);
//       onTokensChange(tokens, words);
//     } catch {
//       // fallback: works offline / without API keys
//       const words = newText.trim() ? newText.trim().split(/\s+/).length : 0;
//       const tokens = Math.ceil(newText.length / 4);
//       onTokensChange(tokens, words);
//     }
//   };

//   // hydrate on mount/when nav state changes; prefer preCount if provided
//   useEffect(() => {
//     // ⛔ Skip restoring if user cleared the input
//     if (hasCleared) return;

//     const candidate = (initialText && initialText.trim()) || navInitialText;
//     if (!candidate) return;

//     if (candidate !== text) setText(candidate);

//     if (navPreCount && Number.isFinite(navPreCount.tokens)) {
//       onTokensChange(navPreCount.tokens, navPreCount.words ?? 0);
//     } else {
//       countTokens(candidate);
//     }
//   }, [initialText, navInitialText, hasCleared]);

//   // also re-count whenever text changes programmatically (safety net)
//   useEffect(() => {
//     if (text?.trim()) countTokens(text);
//     // NOTE: handleTextChange already counts on user input;
//     // this covers programmatic updates only.
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [text]);

//   useEffect(() => {
//   textRef.current = text;
// }, [text]);

// // ===== REAL-TIME COLLABORATION =====
// // useEffect(() => {
// //   if (!collabSessionId) return;
// //   setIsCollabActive(true); // 👈 collaboration started
// //   // join room
// //   socket.emit("join-session", {
// //     sessionId: collabSessionId,
// //     userId: user?.id || null,
// //   });

// //   // initial content from DB
// //   const handleInitial = (payload: { sessionId: string; text: string }) => {
// //     if (payload.sessionId !== collabSessionId) return;

// //     // only update if local is empty or different
// //     if (!textRef.current.trim() || textRef.current === optimizerInput) {
// //       isRemoteUpdateRef.current = true;
// //       setText(payload.text || "");
// //       isRemoteUpdateRef.current = false;
// //     }
// //   };


// // const handleSessionEnded = ({ sessionId }: { sessionId: string }) => {
// //   if (sessionId !== collabSessionId) return;

// //   sonnerToast.info("Collaboration ended", {
// //     description: "The collaboration session has been closed.",
// //   });

// //   setIsCollabActive(false);
// //   setText("");

// //   // ✅ REMOVE sessionId from URL without navigation
// //   const url = new URL(window.location.href);
// //   url.searchParams.delete("sessionId");
// //   window.history.replaceState({}, "", url.pathname);
// // };


// // socket.on("session-ended", handleSessionEnded);

// // return () => {
// //   socket.off("session-ended", handleSessionEnded);
// // };







// //   // remote edits from others
// //   const handleRemoteChange = (payload: { sessionId: string; text: string }) => {
// //     if (payload.sessionId !== collabSessionId) return;

// //     if (payload.text !== textRef.current) {
// //       isRemoteUpdateRef.current = true;
// //       setText(payload.text);
// //       isRemoteUpdateRef.current = false;
// //     }
// //   };

// //   socket.on("prompt-initial", handleInitial);
// //   socket.on("prompt-change", handleRemoteChange);

// //   return () => {
// //     socket.emit("leave-session", {
// //       sessionId: collabSessionId,
// //       userId: user?.id || null,
// //     });

// //     socket.off("prompt-initial", handleInitial);
// //     socket.off("prompt-change", handleRemoteChange);
// //   };
// // }, [collabSessionId, user?.id]);


// useEffect(() => {
//   if (!collabSessionId) {
//     // ❌ NOT in collaboration
//     setIsCollabActive(false);
//     return;
//   }

//   // ✅ IN collaboration
//   setIsCollabActive(true);

//   socket.emit("join-session", {
//     sessionId: collabSessionId,
//     userId: user?.id || null,
//   });

//   const handleInitial = (payload: { sessionId: string; text: string }) => {
//     if (payload.sessionId !== collabSessionId) return;

//     isRemoteUpdateRef.current = true;
//     setText(payload.text || "");
//     textRef.current = payload.text || "";
//     isRemoteUpdateRef.current = false;
//   };

//   const handleRemoteChange = (payload: { sessionId: string; text: string }) => {
//     if (payload.sessionId !== collabSessionId) return;

//     if (payload.text !== textRef.current) {
//       isRemoteUpdateRef.current = true;
//       setText(payload.text);
//       textRef.current = payload.text;
//       isRemoteUpdateRef.current = false;
//     }
//   };

//   const handleSessionEnded = ({ sessionId }: { sessionId: string }) => {
//     if (sessionId !== collabSessionId) return;

//     sonnerToast.info("Collaboration ended", {
//       description: "The collaboration session has been closed.",
//     });

//     setIsCollabActive(false);
//     setText("");
//     textRef.current = "";

//     const url = new URL(window.location.href);
//     url.searchParams.delete("sessionId");
//     window.history.replaceState({}, "", url.pathname);
//   };

//   socket.on("prompt-initial", handleInitial);
//   socket.on("prompt-change", handleRemoteChange);
//   socket.on("session-ended", handleSessionEnded);

//   return () => {
//     socket.emit("leave-session", {
//       sessionId: collabSessionId,
//       userId: user?.id || null,
//     });

//     socket.off("prompt-initial", handleInitial);
//     socket.off("prompt-change", handleRemoteChange);
//     socket.off("session-ended", handleSessionEnded);
//   };
// }, [collabSessionId, user?.id]);

//   const [isSaveOpen, setIsSaveOpen] = useState(false);
//   const saveAnchorRef = useRef<HTMLButtonElement | null>(null);

//   /** Keep track of the _id returned by /api/promptoptimizer so we can save to collections */
//   const [optimizerDocId, setOptimizerDocId] = useState<string | null>(null);

//   const [centerToast, setCenterToast] = useState<{ title: string; desc?: string } | null>(null);
//    const [inviteModal, setInviteModal] = useState(false);
// const [inviteName, setInviteName] = useState("");
// // const [inviteEmail, setInviteEmail] = useState("");
// const [inviteMessage, setInviteMessage] = useState("");

//   const showCenterToast = (title: string, desc?: string, ms = 5000) => {
//     setCenterToast({ title, desc });
//     window.clearTimeout((showCenterToast as any)._t);
//     (showCenterToast as any)._t = window.setTimeout(() => setCenterToast(null), ms);
//   };

// // const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
// //   const newText = e.target.value;
// //   setText(newText);
// //   setOptimizerInput(newText); // persist in sessionStorage (per user)
// //   countTokens(newText);
// //   setOptimizationOption(null);
// //   setOptimizerDocId(null);
// //   setLastUsage(undefined);
// // };


// const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
//   const newText = e.target.value;

//   // update UI
//   setText(newText);
//   textRef.current = newText;

//   // local logic
//   setOptimizerInput(newText);
//   countTokens(newText);
//   setOptimizationOption(null);
//   setOptimizerDocId(null);
//   setLastUsage(undefined);

//   // ❗ Avoid echo-loop if update is from server
//   if (isRemoteUpdateRef.current) return;

//   // ===== SEND TO OTHER USERS =====
//   socket.emit("prompt-change", {
//     sessionId: collabSessionId,
//     text: newText,
//     userId: user?.id || null,
//   });
// };

// const handleConfirmEndSession = () => {
//   socket.emit("end-session", {
//     sessionId: collabSessionId,
//     userId: user?.id,
//   });

//   setShowEndConfirm(false);
// };


//   const handleOptimize = async () => {
//     if (!text.trim()) {
//       toast({ title: "Empty prompt", description: "Please enter text to optimize" });
//       return;
//     }

//     const config = llmService.getConfig();
//     if (!config.apiKey) {
//       toast({
//         title: "API key missing",
//         description: `Please set your ${config.provider.toUpperCase()} API key in the settings`,
//         //       });
//       return;
//     }

//     setIsProcessing(true);
//     try {
//       console.log("%c[OPTIMIZE] LLM provider:", "color:#7c3aed;font-weight:bold;", config.provider);

//       // 1) Call optimizer
//       const { optimizedText, suggestions, usage } = await llmService.optimizePrompt(text);
//       setLastUsage(usage);

//       // 2) Build preview text then get REAL counts for that preview
//       // const option = generateOptimizedVersion(text, optimizedText);
//       // // ✅ FIX: Use the actual optimized text for token counting, not the truncated version
//       // const { tokens, words } = await llmService.countTokens(optimizedText);

//       // // 3) Update preview card
//       // setOptimizationOption({ ...option, tokens, words });
//       // setOptimizerDocId(null);
       


//       // 2) Build preview text then get REAL counts for both original + optimized text
// const option = generateOptimizedVersion(text, optimizedText);

// const originalCount = await llmService.countTokens(text);
// const optimizedCount = await llmService.countTokens(optimizedText);

// const originalTokens = Number(originalCount?.tokens || 0);
// const tokens = Number(optimizedCount?.tokens || 0);
// const words = Number(optimizedCount?.words || 0);

// // 3) Update preview card
// setOptimizationOption({ ...option, tokens, words });
// setOptimizerDocId(null);







//       // 4) Clean suggestions (max 3)
//       const cleaned = (suggestions || []).map(sanitizeFromModel).filter(Boolean);
//       const uniq: string[] = [];
//       const seen = new Set<string>();
//       for (const s of cleaned) {
//         const k = s.toLowerCase();
//         if (!seen.has(k)) { seen.add(k); uniq.push(s); }
//         if (uniq.length === 3) break;
//       }
//       while (uniq.length < 3) {
//         const fallback = sanitizeFromModel(optimizedText);
//         if (!seen.has(fallback.toLowerCase())) { seen.add(fallback.toLowerCase()); uniq.push(fallback); }
//         else break;
//       }

//       // 5) Tell parent about counts (NO usage → only original vs optimized rings)
//       onOptimize(option.text, tokens, words, uniq.slice(0, 3), undefined);

//       // 6) SAVE to /api/promptoptimizer HERE (on Optimize button)
//       console.log(
//         "%c[OPTIMIZE] Saving to /api/promptoptimizer…",
//         "color:#2563eb;font-weight:bold;"
//       );
//       // const saved = await saveOptimization(option.text, tokens);
//       const saved = await saveOptimization(option.text, tokens, originalTokens);

//       if (saved?.data?.user?.lifetimeTokunSaved !== undefined) {
//   localStorage.setItem(
//     "tokun_lifetime_saved_tokens",
//     String(saved.data.user.lifetimeTokunSaved)
//   );
//   window.dispatchEvent(new Event("tokun:lifetime-saved-updated"));
// }
//       console.log("%c[OPTIMIZE] Saved response:", "color:#2563eb;", {
//         provider: config.provider,
//         requestTokensEstimated: tokens,
//         serverResponse: saved,
//       });
//       if (saved?.id) setOptimizerDocId(saved.id);

//       // 🚨 ADD THIS: Refresh token counts after optimization
//       try {
//         await refreshQuota();
//         console.log("PromptInput: Token count refreshed after optimization");
//       } catch (error) {
//         console.error("PromptInput: Token refresh failed", error);
//       }

//     } catch (error) {
//       console.error("Error optimizing prompt:", error);
//       toast({
//         title: "Optimization failed",
//         description:
//           error instanceof Error ? error.message : "Unknown error occurred",
//         //       });
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const goToOptimizerHistory = () => {
//     navigate("/history?tab=optimizer", { replace: false });
//   };

//   /** POST to /api/promptoptimizer with Authorization: Bearer <token> */
// const saveOptimization = async (
//   outputText: string,
//   optimizedTokens: number,
//   originalTokens: number
// ) => {
//     const cfg = llmService.getConfig();
//     const llmProviderName = providerLabel(cfg.provider);

//   const tokensUsed =
//   typeof lastUsage?.total === "number" && lastUsage.total > 0
//     ? lastUsage.total
//     : Math.max(1, Number.isFinite(optimizedTokens) ? optimizedTokens : 1);

//     // const payload = {
//     //   llmProviderName,
//     //   inputPrompt: text,
//     //   outputPrompt: outputText,
//     //   tokensUsed,
//     // };

//     const payload = {
//   llmProviderName,
//   inputPrompt: text,
//   outputPrompt: outputText,
//   tokensUsed,
//   originalTokens,
//   optimizedTokens,
// };

//     console.log("%c[SAVE] Payload → /api/promptoptimizer", "color:#9333ea;font-weight:bold;", payload);

//     const token = getAuthToken();
//     const headers: Record<string, string> = { "Content-Type": "application/json" };
//     if (token) headers.Authorization = `Bearer ${token}`;

//     const res = await fetch(PROMPT_OPTIMIZER_URL, {
//       method: "POST",
//       headers,
//       body: JSON.stringify(payload),
//       credentials: "include",
//     });

//     const raw = await res.text();
//     let data: any = {};
//     try { data = JSON.parse(raw); } catch {}

//     if (!res.ok) {
//       throw new Error(data?.error || `http_${res.status}`);
//     }

//     // Expect your API to return { optimizedPrompt: { _id, inputPrompt, outputPrompt, tokensUsed, ... }, dailyTokensRemaining? }
//     const id = data?.optimizedPrompt?._id || data?.optimizedPrompt?.id || data?._id || null;
//     if (id) setOptimizerDocId(id);

//     return { id, data };
//   };

//   /** POST to /api/saved-collections for section promptOptimizer */
//   const saveToSavedCollections = async (refId: string, collectionTitle?: string, name?: string) => {
//     const token = getAuthToken();
//     const headers: Record<string, string> = { "Content-Type": "application/json" };
//     if (token) headers.Authorization = `Bearer ${token}`;

//     const body = {
//       section: "promptOptimizer",
//       refId,
//       collectionTitle: collectionTitle || undefined,
//       name: name || undefined,
//     };

//     const res = await fetch(SAVED_COLLECTIONS_URL, {
//       method: "POST",
//       headers,
//       body: JSON.stringify(body),
//       credentials: "include",
//     });

//     const raw = await res.text();
//     let data: any = {};
//     try { data = JSON.parse(raw); } catch {}

//     if (!res.ok) {
//       throw new Error(data?.error || `http_${res.status}`);
//     }

//     return data;
//   };

//   const selectOption = async (option: OptimizationOption) => {
//     try {
//       await navigator.clipboard.writeText(option.text);
//       showCenterToast("Optimized prompt copied", "It's on your clipboard and ready to use.");

//       // reset parent & UI
//       onOptimize("", 0, 0, [], undefined);
//       setOptimizationOption(null);
//       setText("");
//       setOptimizerDocId(null);
//       setLastUsage(undefined);
//       await countTokens("");
//     } catch (err: any) {
//       toast({ title: "Copy failed", description: err?.message || "Could not copy the prompt." });
//     }
//   };

//   const openLLMWebsite = (provider: keyof typeof LLM_WEBSITES, promptText?: string) => {
//     const llm = LLM_WEBSITES[provider];
//     const text = (promptText || "").trim();
//     const encoded = encodeURIComponent(text);

//     let url = llm.url;
//     switch (provider) {
//       case "perplexity": url = `${llm.url}/?q=${encoded}`; break;
//       case "google":     url = `${llm.url}/app?q=${encoded}`; break;
//       case "openai":     url = `${llm.url}/?prompt=${encoded}`; break;
//       default:           url = llm.url;
//     }

//     if (text) navigator.clipboard.writeText(text).catch(() => {});
//     window.open(url, "_blank", "noopener,noreferrer");

//     // Centered message only
//     showCenterToast(`Optimized prompt copied`, `Paste in ${llm.name} with ⌘V / Ctrl+V.`);
//   };

//   /**
//    * Save button (cop.png) → modal opens → onSave from modal
//    * - If no optimizerDocId yet, save prompt to /api/promptoptimizer first (using current optimized text or raw text)
//    * - Then save to /api/saved-collections with section="promptOptimizer"
//    */
//   const handleSaveFromDropdown = async (payload?: { title?: string; category?: string; quick?: boolean }) => {
//     const textToSave = optimizationOption?.text || text;
//     if (!textToSave.trim()) {
//       toast({ title: "Nothing to save", description: "Generate or enter a prompt first." });
//       return;
//     }

//     const isQuick = !!payload?.quick || !payload?.title?.trim();
//     const collectionTitle = isQuick ? undefined : payload?.title?.trim();
//     const friendlyName = undefined; // you can map title→name if you prefer

//     try {
//       // Ensure the optimized prompt exists in /api/promptoptimizer and we have its id
//       let id = optimizerDocId;
//       if (!id) {
//     const { tokens } = await llmService.countTokens(textToSave);
// const saved = await saveOptimization(textToSave, tokens, tokens);
//         id = saved.id || null;
//         setOptimizerDocId(id);
//       }

//       if (!id) {
//         throw new Error("Could not determine optimizer document ID.");
//       }

//       // Save reference into Saved Collections (promptOptimizer section)
//       await saveToSavedCollections(id, collectionTitle, friendlyName);

//       // Optional: also mirror to local quick "All Saved" (purely UI convenience)
//       if (isQuick) {
//         saveItem({ title: "", prompt: textToSave, type: "prompt-optimization", category: "All Saved" });
//       } else {
//         saveItem({ title: collectionTitle || "", prompt: textToSave, type: "prompt-optimization", category: "Prompt Optimiser" });
//       }

//       setIsSaveOpen(false);
//       toast({
//         title: "Saved",
//         description: isQuick ? "Saved to All Saved." : `Saved to collection "${collectionTitle}".`,
//       });
//     } catch (err: any) {
//       console.error("Save to saved-collections error:", err);
//       toast({
//         title: "Save failed",
//         description: err?.message || "Could not save to saved collections.",
//         //       });
//     }
//   };


//  const sendInvite = async (payload: { email: string; name?: string; message?: string }) => {
//   if (!collabSessionId) {
//     sonnerToast.error("No collaboration session", {
//       description: "Start a collaboration before inviting someone.",
//     });
//     return false;
//   }

//   try {
//     const res = await fetch(`${API_BASE}/api/prompt-collab/sendCollabInvite`, {
//       method: "POST",
//       headers: {
//         "Content-Type": "application/json",
//         Authorization: `Bearer ${getAuthToken()}`,
//       },
//       body: JSON.stringify({
//         sessionId: collabSessionId, // ✅ REQUIRED
//         email: payload.email,
//         name: payload.name,
//         message: payload.message,
//       }),
//     });

//     const data = await res.json();

//     if (res.ok && data.success) {
//       sonnerToast.success("Invitation Sent", {
//         description: `Invitation sent to ${payload.email}`,
//       });
//       return true;
//     } else {
//       sonnerToast.error("Failed", {
//         description: data.message || "Could not send invite",
//       });
//       return false;
//     }
//   } catch (err) {
//     console.error("sendInvite error:", err);
//     sonnerToast.error("Network Error", {
//       description: "Could not send invite",
//     });
//     return false;
//   }
// };


// const startCollaboration = async (): Promise<string | null> => {
//   try {
//     const res = await fetch(`${API_BASE}/api/prompt-collab/start`, {
//       method: "POST",
//       headers: {
//         Authorization: `Bearer ${getAuthToken()}`,
//       },
//     });

//     const data = await res.json();

//     if (!res.ok || !data.sessionId) {
//       toast({
//         title: "Failed to start collaboration",
//         description: data.message,
//         //       });
//       return null;
//     }

//     navigate(`/prompt-optimization?sessionId=${data.sessionId}`, {
//   replace: true,
// });

//     return data.sessionId;
//   } catch (err) {
//     console.error(err);
//     toast({
//       title: "Network error",
//       //     });
//     return null;
//   }
// };







//   return (
//    <div className="w-full space-y-4">
//       <div className="mb-3 flex justify-center sm:justify-start">
//   <LLMSelector />
// </div>

//       <div className={PANEL_CLS}>
//         <div className={`${BOX_CLS} ${BOX_PAD} relative`}>
//         <Textarea
//     placeholder="Enter your prompt here..."
//     className="min-h-[180px] bg-transparent resize-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 pr-10"
//     value={text}
//     onChange={handleTextChange}
//   />

//  {/* ✅ Large, visible Clear button */}
//   {text.trim() && (
//     <button
//       type="button"
//       onClick={() => {
//         setText("");
//         setOptimizerInput("");
//         localStorage.removeItem("optimizerInput");
//       }}
//       className="absolute top-0 right-0 flex items-center justify-center w-6 h-6 rounded-full bg-[#2a2a2a] text-white/70 hover:text-white hover:bg-[#3a3a3a] transition-all duration-200 shadow-sm"
//       title="Clear input"
//       aria-label="Clear input"
//     >
//       ✕
//     </button>
//   )}
// </div>

//        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
//           <div className="flex items-center gap-2">
//             <Lightbulb className="h-4 w-4 text-amber-400" />
//             <span className={SUBTLE_TEXT}>
//               Optimizing your prompt can significantly reduce token usage.
//             </span>
//           </div>

//           <div className="flex flex-wrap sm:flex-nowrap justify-center sm:justify-end gap-3 w-full">
//   <Button
//     variant="outline"
//     className="rounded-2xl w-[140px] h-[40px] bg-#252525/40 border-white/10 text-white"
//     onClick={goToOptimizerHistory}
//     title="View your saved optimizations"
//   >
//     <History className="h-4 w-4 mr-2" />
//     History
//   </Button>

//   {optimizationOption && (
//     <Button
//       onClick={() => {
//         clearOptimizer();
//         setText("");
//         setOptimizationOption(null);
//         setOptimizerDocId(null);
//         setHasCleared(true);
//         setLastUsage(undefined);
//         onOptimize("", 0, 0, [], undefined);
//         localStorage.removeItem("optimizerInput");
//         countTokens("");
//       }}
//       className="rounded-2xl w-[140px] h-[40px] text-white border-0 transition-all duration-300"
//       style={{ background: "#252525" }}
//       onMouseEnter={(e) =>
//         (e.currentTarget.style.backgroundImage = GRADIENT_BG)
//       }
//       onMouseLeave={(e) => {
//         e.currentTarget.style.backgroundImage = "";
//         e.currentTarget.style.background = "#252525";
//       }}
//     >
//       <span className={BTN_TEXT_CLS}>Clear</span>
//     </Button>
//   )}

//   <Button
//     onClick={handleOptimize}
//     disabled={isProcessing || !text}
//     className="rounded-2xl w-[140px] h-[40px] text-white border-0 transition-all duration-300"
//     style={{ background: "#252525" }}
//     onMouseEnter={(e) =>
//       (e.currentTarget.style.backgroundImage = GRADIENT_BG)
//     }
//     onMouseLeave={(e) => {
//       e.currentTarget.style.backgroundImage = "";
//       e.currentTarget.style.background = "#252525";
//     }}
//   >
//     {isProcessing ? (
//       <>
//         <Loader2 className="h-4 w-4 mr-2 animate-spin" />
//         <span className={BTN_TEXT_CLS}>Optimizing...</span>
//       </>
//     ) : (
//       <>
//         <Sparkles className="h-4 w-4 mr-2" />
//         <span className={BTN_TEXT_CLS}>Optimize</span>
//       </>
//     )}
//   </Button>

//   {!isCollabActive ? (
//     <Button
//       onClick={async () => {
//         let sessionId = collabSessionId;
//         if (!sessionId) {
//           sessionId = await startCollaboration();
//           if (!sessionId) return;
//         }
//         setInviteModal(true);
//       }}
//       className="rounded-2xl w-[140px] h-[40px] text-white border-0 transition-all duration-300"
//       style={{ backgroundImage: GRADIENT_BG }}
//     >
//       Invite Collaborator
//     </Button>
//   ) : (
//     <Button
//       onClick={() => setShowEndConfirm(true)}
//       className="rounded-2xl w-[140px] h-[40px] px-4 text-sm text-white border-0 bg-red-600 hover:bg-red-700"
//     >
//       End Session
//     </Button>
//   )}
// </div>
//         </div>

//         {optimizationOption && (
//           <div className="mt-5">
//             <div className={`${BOX_CLS} ${BOX_PAD} relative`}>
//               <Textarea
//                 readOnly
//                 value={optimizationOption.text}
//                 className="min-h-[160px] bg-transparent resize-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 cursor-text"
//               />
//               <div className="mt-3 flex justify-end">
//                 <div className="flex gap-2">
//                   <span className="px-3 py-1 rounded-full border text-xs" style={{ borderColor: "#333335" }}>
//                     <span className="bg-clip-text text-transparent" style={GRADIENT_TEXT}>
//                       {optimizationOption.tokens} tokens
//                     </span>
//                   </span>
//                   <span className="px-3 py-1 rounded-full border text-xs" style={{ borderColor: "#333335" }}>
//                     <span className="bg-clip-text text-transparent" style={GRADIENT_TEXT}>
//                       {optimizationOption.words} words
//                     </span>
//                   </span>
//                 </div>
//               </div>
//             </div>

//             <div className="mt-4 flex items-center justify-between gap-3">
//               <div className="flex flex-wrap gap-3">
//                 <button
//                   className="flex items-center justify-center bg-white min-w-[100px] h-[40px] rounded-[200px] hover:opacity-90 transition"
//                   onClick={() => openLLMWebsite("openai", optimizationOption.text)}
//                   title="Open ChatGPT"
//                 >
//                   <img src="/icons/chatgpt.png" alt="ChatGPT" className="w-[60px] h-[22px] object-contain" />
//                 </button>
//                 <button
//                   className="flex items-center justify-center bg-white min-w-[100px] h-[40px] rounded-[200px] hover:opacity-90 transition"
//                   onClick={() => openLLMWebsite("anthropic", optimizationOption.text)}
//                   title="Open Claude"
//                 >
//                   <img src="/icons/claude.png" alt="Claude" className="w-[60px] h-[22px] object-contain" />
//                 </button>
//                 <button
//                   className="flex items-center justify-center bg-white min-w-[100px] h-[40px] rounded-[200px] hover:opacity-90 transition"
//                   onClick={() => openLLMWebsite("google", optimizationOption.text)}
//                   title="Open Gemini"
//                 >
//                   <img src="/icons/Gemini.png" alt="Gemini" className="w-[60px] h-[22px] object-contain" />
//                 </button>
//                 <button
//                   className="flex items-center justify-center bg-white min-w-[100px] h-[40px] rounded-[200px] hover:opacity-90 transition"
//                   onClick={() => openLLMWebsite("perplexity", optimizationOption.text)}
//                   title="Open Perplexity"
//                 >
//                   <img src="/icons/perplexity.png" alt="Perplexity" className="w-[60px] h-[22px] object-contain" />
//                 </button>
//               </div>

//               <div className="flex items-center gap-2">
//                 <button
//                   ref={saveAnchorRef}
//                   className="w-10 h-10 rounded-full flex items-center justify-center hover:opacity-90 border border-[#333335]"
//                   style={{ background: isSaveOpen ? GRADIENT_BG : "#252525" }}
//                   onClick={() => setIsSaveOpen(v => !v)}
//                   title="Save / Quick save"
//                   aria-label="Save menu"
//                 >
//                   <img src="/icons/cop.png" alt="Save" className="w-5 h-5 object-contain" />
//                 </button>
//                 <button
//                   className="w-10 h-10 rounded-full bg-[#252525] flex items-center justify-center hover:opacity-90 border border-[#333335]"
//                   onClick={() =>
//                     navigator.clipboard.writeText(optimizationOption.text).then(() =>
//                       toast({ title: "Copied", description: "Optimized prompt copied to clipboard" })
//                     )
//                   }
//                   title="Copy"
//                   aria-label="Copy"
//                 >
//                   <Copy className="w-5 h-5 text-white" />
//                 </button>
//               </div>
//             </div>

//             <div className="mt-4 flex items-center justify-between gap-3">
//               <div className="flex items-center gap-2">
//                 <Lightbulb className="h-4 w-4 text-amber-400" />
//                 <span className={SUBTLE_TEXT}>Optimizing your prompt can significantly reduce token usage.</span>
//               </div>
//               <Button
//                 onClick={() => selectOption(optimizationOption)}
//                 className="rounded-2xl w-full sm:w-auto sm:min-w-[170px] text-white border-0"
//                 size="sm"
//                 style={{ backgroundImage: GRADIENT_BG }}
//               >
//                 <Check className="h-4 w-4 mr-2" />
//                 <span className={BTN_TEXT_CLS}>Use this version</span>
//               </Button>
//             </div>
//           </div>
//         )}
//       </div>

//       <ModalComponent
//         isOpen={isSaveOpen}
//         onClose={() => setIsSaveOpen(false)}
//         onSave={handleSaveFromDropdown}
//         anchorRef={saveAnchorRef}
//       />
      
//       {centerToast && (
//         <div className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-none">
//           <div
//             className="
//               pointer-events-auto w-[min(92vw,420px)] rounded-xl
//               border border-white/10 bg-black
//               shadow-[0_14px_50px_rgba(0,0,0,.7)]
//               animate-in fade-in-0 zoom-in-95 slide-in-from-top-4 duration-200
//             "
//             role="status"
//             aria-live="polite"
//           >
//             <div className="p-5 sm:p-6 flex items-start gap-3.5">
//               <div
//                 className="h-10 w-10 rounded-lg grid place-items-center shrink-0"
//                 style={{ backgroundImage: GRADIENT_BG }}
//               >
//                 <Sparkles className="h-5 w-5 text-white" />
//               </div>

//               <div className="flex-1 min-w-0">
//                 <div className="text-white font-semibold text-[15px] leading-tight">
//                   {centerToast.title}
//                 </div>
//                 {centerToast.desc && (
//                   <div className="text-white/80 text-[13px] mt-1 leading-snug">
//                     {centerToast.desc}
//                   </div>
//                 )}
//               </div>
//             </div>

//             {/* Progress bar */}
//             <div className="h-[3px] w-full overflow-hidden rounded-b-[10px] bg-white/10">
//               <div
//                 className="h-full w-0"
//                 style={{
//                   backgroundImage: GRADIENT_BG,
//                   animation: "toastProgress 5s linear forwards",
//                 }}
//               />
//             </div>
//           </div>
//         </div>
//       )}


//  {inviteModal && (
//   <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
//     <div className="w-full max-w-[540px] rounded-2xl bg-[#0F0F10] border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,.65)]">
      
//       {/* Header */}
//       <div className="flex items-center justify-between px-6 pt-6">
//         <h2 className="text-xl font-semibold text-white">Invite Collaborator</h2>
//         <button
//           onClick={() => setInviteModal(false)}
//           className="rounded-md p-1 text-white/40 hover:text-white/80 hover:bg-white/5 transition"
//           aria-label="Close"
//           title="Close"
//         >
//           <X className="h-5 w-5" />
//         </button>
//       </div>

//       {/* Body */}
//       <div className="px-6 pb-6 pt-5 space-y-5">
        
//         {/* Name */}
//         <div className="space-y-2">
//           <label className="text-sm text-white/80">Name</label>
//           <input
//             type="text"
//             placeholder="Enter full name"
//             value={inviteName}
//             onChange={(e) => setInviteName(e.target.value)}
//             className="
//               w-full h-11 rounded-lg px-3
//               bg-transparent border border-white/10
//               text-white placeholder:text-white/30
//               focus:outline-none focus:ring-1 focus:ring-white/20
//             "
//           />
//         </div>

//         {/* Email */}
//         <div className="space-y-2">
//           <label className="text-sm text-white/80">Email</label>
//           <input
//             type="email"
//             placeholder="Enter email"
//             value={inviteEmail}
//             onChange={(e) => setInviteEmail(e.target.value)}
//             className="
//               w-full h-11 rounded-lg px-3
//               bg-transparent border border-white/10
//               text-white placeholder:text-white/30
//               focus:outline-none focus:ring-1 focus:ring-white/20
//             "
//           />
//         </div>

//         {/* Message */}
//         <div className="space-y-2">
//           <label className="text-sm text-white/80">Your message here</label>
//           <textarea
//             placeholder="Describe your experience..."
//             value={inviteMessage}
//             onChange={(e) => setInviteMessage(e.target.value)}
//             className="
//               w-full min-h-[110px] rounded-lg p-3
//               bg-transparent border border-white/10
//               text-white placeholder:text-white/30
//               resize-none
//               focus:outline-none focus:ring-1 focus:ring-white/20
//             "
//           />
//         </div>

//         {/* Footer buttons */}
//         <div className="flex items-center justify-end gap-4 pt-2">
//           <button
//             onClick={() => {
//               setInviteModal(false);
//               setInviteName("");
//               setInviteEmail("");
//               setInviteMessage("");
//             }}
//             className="text-white/80 hover:text-white transition"
//           >
//             Cancel
//           </button>

//           <button
//             onClick={async () => {
//               if (!inviteEmail.trim()) {
//                 toast({
//                   title: "Email required",
//                   description: "Please enter an email to send the invite.",
//                   //                 });
//                 return;
//               }

//               // If your backend only accepts email, call: await sendInvite(inviteEmail);
//               await sendInvite({
//                 email: inviteEmail.trim(),
//                 name: inviteName.trim() || undefined,
//                 message: inviteMessage.trim() || undefined,
//               });

//               setInviteModal(false);
//               setInviteName("");
//               setInviteEmail("");
//               setInviteMessage("");
//             }}
//             className="
//               h-11 px-7 rounded-lg text-white font-medium
//               shadow-[0_6px_20px_rgba(0,0,0,.35)]
//               hover:opacity-95 transition
//             "
//             style={{ backgroundImage: GRADIENT_BG }}
//           >
//             Send
//           </button>
//         </div>
//       </div>
//     </div>
//   </div>
// )}

// {showEndConfirm && (
//   <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
//     <div className="w-full max-w-[420px] rounded-2xl bg-[#0F0F10] border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,.65)]">
      
//       {/* Close */}
//       <div className="flex justify-end p-4">
//         <button
//           onClick={() => setShowEndConfirm(false)}
//           className="text-white/40 hover:text-white transition"
//         >
//           ✕
//         </button>
//       </div>

//       {/* Icon */}
//       <div className="flex justify-center">
//         <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center">
//           <span className="text-red-500 text-2xl">⛔</span>
//         </div>
//       </div>

//       {/* Text */}
//       <div className="px-6 pt-4 pb-6 text-center space-y-2">
//         <h2 className="text-xl font-semibold text-white">
//           End Session
//         </h2>
//         <p className="text-white/70 text-sm">
//           Are you sure you want to end this Collaboration?
//         </p>
//       </div>

//       {/* Actions */}
//       <div className="flex gap-4 px-6 pb-6">
//         <button
//           onClick={handleConfirmEndSession}
//           className="flex-1 h-11 rounded-lg border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition"
//         >
//           Yes
//         </button>

//         <button
//           onClick={() => setShowEndConfirm(false)}
//           className="flex-1 h-11 rounded-lg bg-[#2A2A2A] text-white hover:bg-[#3A3A3A] transition"
//         >
//           Cancel
//         </button>
//       </div>
//     </div>
//   </div>
// )}


//     </div>
//   );
// };

// export default PromptInput;








import { toast as sonnerToast } from "sonner";

import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { usePrompt } from "@/contexts/PromptContext";
import { llmService } from "@/services/llmService";
import LLMSelector, { LLM_OPTIONS } from "./LLMSelector";
import { Sparkles, Check, X, Loader2, Lightbulb, Copy, History, UserPlus } from "lucide-react";
import ModalComponent from "@/components/ModalComponent";
import { saveItem } from "@/lib/savedCollections";
import { isOutOfTokens, TOKEN_LIMIT_TOAST } from "@/lib/tokenGate";
import { pushGtmEvent } from "@/lib/gtm";
import type { OptimizeUsage } from "@/services/llmService";
  import { socket } from "@/lib/socket";
interface OptimizationOption {
  text: string;
  tokens: number;
  words: number;
  description: string;
}

interface PromptInputProps {
  onTokensChange: (tokens: number, words: number) => void;
  onOptimize: (
    text: string,
    tokens: number,
    words: number,
    suggestions: string[],
    usage?: OptimizeUsage
  ) => void;
  initialText?: string;
}

const LLM_WEBSITES = {
  openai: { name: "ChatGPT", url: "https://chat.openai.com", bgColor: "bg-blue-500 hover:bg-blue-600", textColor: "text-white" },
  perplexity: { name: "Perplexity", url: "https://perplexity.ai", bgColor: "bg-blue-500 hover:bg-blue-600", textColor: "text-white" },
  anthropic: { name: "Claude", url: "https://claude.ai", bgColor: "bg-orange-500 hover:bg-orange-600", textColor: "text-white" },
  google: { name: "Gemini", url: "https://gemini.google.com", bgColor: "bg-purple-500 hover:bg-purple-600", textColor: "text-white" },
};

const PANEL_CLS = "rounded-2xl bg-[#121213] p-4 sm:p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02)_inset]";
const BOX_CLS = "rounded-xl border border-white/10 bg-[#151516] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]";
const BOX_PAD = "p-3 sm:p-4";
const SUBTLE_TEXT = "text-xs text-white/60";
const GRADIENT_BG = "linear-gradient(270deg, #1A73E8 0%, #FF14EF 100%)";
const GRADIENT_TEXT = { backgroundImage: "linear-gradient(90deg, #FF14EF 0%, #1A73E8 100%)" };
const BTN_TEXT_CLS = "font-inter not-italic font-normal text-[14px] leading-[1] tracking-[0]";

/** API base: use .env VITE_API_URL (e.g. http://localhost:5000) or relative if proxied */
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
/** You mounted: app.use("/api/promptoptimizer", promptoptimizerRoutes) */
const PROMPT_OPTIMIZER_URL = API_BASE ? `${API_BASE}/api/promptoptimizer` : `/api/promptoptimizer`;
/** You mounted: app.use("/api/saved-collections", savedCollectionRoutes) */
const SAVED_COLLECTIONS_URL = API_BASE ? `${API_BASE}/api/saved-collections` : `/api/saved-collections`;

/** Map internal provider keys → DB provider names */
/** Map internal provider keys → EXACT backend names */
const providerLabel = (key: string): string => {
  const k = (key || "").toLowerCase();
  switch (k) {
    case "openai":      return "OpenAI (ChatGPT)";
    case "anthropic":   return "Anthropic Claude";
    case "google":      return "Google Gemini";
    case "perplexity":  return "Perplexity AI";
    case "other":       return "Other";
    default:            return "Other"; // safe fallback to a valid backend provider
  }
};

/** Where your JWT lives (adjust if your app uses a different key) */
const getAuthToken = () =>
  localStorage.getItem("auth_token") ||
  sessionStorage.getItem("auth_token") ||
  localStorage.getItem("token") ||
  sessionStorage.getItem("token") ||
  "";

/* ===== Helper: build the preview card text from the optimized text =====
   The tidy-up used to end with `.replace(/\s+/g, ' ')`, and \s matches \n — so
   every line break in the model's answer became a space. A prompt that came
   back as phases with numbered steps was shown, saved and copied as one
   unbroken paragraph, which is not what the optimiser produced and not usable
   as a prompt. Whitespace is now normalised WITHIN each line, and the line
   structure is left exactly as the model wrote it. */
const generateOptimizedVersion = (originalText: string, optimizedText: string) => {
  const cleanOptimizedText = optimizedText
    // Runs of blank lines collapse to one — a paragraph break, not a gap.
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    // Horizontal whitespace only: [^\S\n] is "space-like but not a newline".
    .map((line) => line.replace(/[^\S\n]+/g, " ").trimEnd())
    .join("\n")
    .trim();

  const optimizedWords = cleanOptimizedText.split(/\s+/).filter(Boolean);

  /* No token count here, deliberately.
     There were two `Math.ceil(length / 4)` estimates on this spot — one of them
     computed from the ORIGINAL text and never read at all, the other returned
     as `tokens` and then thrown away by the only caller, which overrides it
     with a real count from llmService.countTokens. So the number this function
     produced was either unused or wrong, and it read like the authority on the
     figure the whole panel is about.
     `originalText` stays a parameter because the caller passes it and the
     signature is used elsewhere in this file's history; it is only the
     estimate that has gone. */
  return {
    text: cleanOptimizedText, // ✅ Use the full optimized text
    words: optimizedWords.length,
    description: "Optimized for clarity and conciseness",
  };
};

/* ===== Original helper (kept to satisfy "do not remove anything") — not used for panel now ===== */
const generateOptimizationSuggestions = (originalText: string) => {
  const suggestions: string[] = [];
  if (originalText.includes("please") || originalText.includes("kindly")) {
    suggestions.push("Remove unnecessary politeness words like 'please' and 'kindly'");
  }
  if (originalText.includes("I want you to") || originalText.includes("I would like you to")) {
    suggestions.push("Replace 'I want you to' with direct commands for brevity");
  }
  if (originalText.match(/\b(very|really|quite|extremely|absolutely)\b/gi)) {
    suggestions.push("Remove unnecessary intensifiers like 'very', 'really', 'quite'");
  }
  if (originalText.includes("in order to")) {
    suggestions.push("Replace 'in order to' with simple 'to'");
  }
  if (originalText.match(/\b(that is|which is|who is)\b/gi)) {
    suggestions.push("Remove unnecessary relative clauses to reduce word count");
  }
  if (originalText.split(/\s+/).length > 50) {
    suggestions.push("Break down complex sentences into shorter, clearer statements");
  }
  if (originalText.match(/\b(actually|basically|essentially|fundamentally)\b/gi)) {
    suggestions.push("Remove filler words like 'actually', 'basically', 'essentially'");
  }
  if (originalText.includes("make sure") || originalText.includes("ensure that")) {
    suggestions.push("Use 'ensure' instead of 'make sure that' for conciseness");
  }
  suggestions.push("Use active voice instead of passive voice when possible");
  suggestions.push("Combine related sentences to reduce repetition");
  suggestions.push("Focus on essential information and remove background context");
  return suggestions.slice(0, 6);
};

/* ===== Sanitize model-provided suggestions: remove meta/weak verbs; ensure concise, sentence form ===== */
const sanitizeFromModel = (s: string) => {
  if (!s) return "";
  let t = s.replace(/\s+/g, " ").trim();

  // Strip meta openers
  t = t.replace(/^(here(?:'|')s|this is|try|suggestion|alternative|version|option)[:\- ]+/i, "");
  // Strip polite prefaces
  t = t.replace(/^(please|kindly|can you|could you|would you|i want you to)[:\- ]+/i, "");
  // Replace verbose connector
  t = t.replace(/\bin order to\b/gi, "to");
  // Remove weak verbs at the start
  t = t.replace(/^(refine|rewrite|improve|optimi[sz]e|streamline|revise|enhance)\b[:\- ]*/i, "");
  // Clean trailing separators
  t = t.replace(/[:;]\s*$/g, "");
  // Ensure terminal punctuation
  if (!/[.!?]$/.test(t)) t += ".";
  // Capitalize first letter
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t;
};

// ✅ Extension-safe storage helper (fix for setStorage error)
const isExtensionContext =
  typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

const setStorage = (key: string, value: any): void => {
  try {
    if (isExtensionContext) {
      chrome.storage.local.set({ [key]: value });
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch (err) {
    console.warn("Storage set failed:", err);
  }
};

/** One person in a live collab session, as the server reports them. */
type CollabPeer = { userId: string | null; name: string };

const PromptInput = ({ onTokensChange, onOptimize, initialText = "" }: PromptInputProps) => {
     const location = useLocation();   // <-- MUST COME FIRST
  const navigate = useNavigate();
  const { user, isReady: authReady } = useAuth();

  /* WHO WE ARE, for the collab sockets.
     `_id` first, because that is what the auth user actually carries — see
     AuthContext, which reads `parsed?._id || parsed?.id` everywhere. Every
     collab emit below sent `user?.id`, which is undefined on that object, so the
     server received `userId: null`, skipped the name lookup entirely, and every
     participant came back as the fallback "Someone" — hence the participant
     strip reading "Someone, Someone". */
  const currentUserId = (user as any)?._id || (user as any)?.id || null;

  // ❗ Use sessionId from URL: /prompt-optimizer?sessionId=abc123
  const searchParams = new URLSearchParams(location.search);
  // const collabSessionId = searchParams.get("sessionId") || "default-session";
   const collabSessionId = searchParams.get("sessionId");
  // realtime sync helpers
  const textRef = useRef<string>("");

  /* The last text this client and the server agreed on — whatever we last SENT
     or last RECEIVED. The debounced emit below fires only when the box differs
     from it.

     This replaces an `isRemoteUpdateRef` boolean, and that boolean is what made
     typing spring back. It was set true, setText was called, and it was set
     false again on the very next line — but setText is asynchronous, so by the
     time the 400ms debounce actually ran the flag had long since gone back to
     false. The receiver therefore echoed the text it had just been given
     straight back to the sender, and if the sender had typed anything in that
     window, the echo landed on top of it and the new characters vanished.

     A value comparison can't have that problem: text applied from a peer is by
     definition equal to what we just recorded, so there is nothing to echo. */
  const lastSyncedTextRef = useRef<string>("");

  /* The editor itself, and when it was last typed into.

     A remote update replaces the WHOLE value of the textarea, and a textarea
     whose value is reassigned puts the caret at the end. So an edit arriving
     while you were mid-sentence threw your cursor to the bottom of the box —
     the next character you typed landed in the wrong place, and it read as the
     text jumping backwards and eating your spaces.

     These two let the remote apply be careful about it: hold the update while
     the person is actually typing, and put the caret back where it was when it
     does land. */
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const lastLocalEditRef = useRef<number>(0);
  const pendingRemoteRef = useRef<string | null>(null);
  /** Drains pendingRemoteRef once the typing grace expires. */
  const pendingTimerRef = useRef<number | null>(null);

  /* The newest edit we've seen, in the server's numbering.
     Anything older than this is a message that overtook a newer one on the way
     here, and applying it would drag the editor backwards. See the rev note in
     the server's prompt-change handler. */
  const lastRevRef = useRef<number>(-1);

  /** Milliseconds after a keystroke during which a remote update waits its turn. */
  const TYPING_GRACE_MS = 900;

  /**
   * Put a collaborator's text into the editor without moving the caret.
   *
   * React reassigns the textarea's whole `value`, and the browser answers that
   * by dropping the caret at the end. Restoring the offset is not quite enough
   * on its own — if the edit landed BEFORE the caret the text after it has
   * shifted, so the offset is nudged by the change in length. That keeps the
   * cursor on the same character rather than at the same index.
   */
  const applyRemoteText = (incoming: string) => {
    const el = editorRef.current;
    const hadFocus = el && document.activeElement === el;
    const before = textRef.current;
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? 0;

    setText(incoming);
    textRef.current = incoming;
    // Recorded as agreed, so the debounced emit doesn't send this straight back.
    lastSyncedTextRef.current = incoming;

    if (!hadFocus || !el) return;

    /* Where the two versions first differ decides whether the caret moves.

       An edit BELOW the caret changes nothing above it, so the offset still
       points at the same character and is left alone. An edit ABOVE it pushes
       everything down by the change in length, so the offset has to move with
       it — otherwise the cursor slides backwards through the text by however
       many characters the collaborator added. */
    let firstDiff = 0;
    const shortest = Math.min(before.length, incoming.length);
    while (firstDiff < shortest && before[firstDiff] === incoming[firstDiff]) firstDiff++;

    const delta = incoming.length - before.length;
    const shift = firstDiff < start ? delta : 0;

    requestAnimationFrame(() => {
      const node = editorRef.current;
      if (!node) return;
      const max = node.value.length;
      node.setSelectionRange(
        Math.max(0, Math.min(max, start + shift)),
        Math.max(0, Math.min(max, end + shift)),
      );
    });
  };

  //inivite
  // const [inviteModal, setInviteModal] = useState(false);
const [inviteEmail, setInviteEmail] = useState("");

  const [isCollabActive, setIsCollabActive] = useState<boolean>(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  /* Everyone currently in the session, by name.
     There was no way to see this: the server only ever sent a participant COUNT,
     so the screen could say a session was live but never who you were in it
     with — you had invited someone by email and then had to take it on trust
     that the person typing was them. */
  const [collabPeers, setCollabPeers] = useState<CollabPeer[]>([]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [optimizationOption, setOptimizationOption] = useState<OptimizationOption | null>(null);
  const [lastUsage, setLastUsage] = useState<OptimizeUsage | undefined>(undefined);
  const [hasCleared, setHasCleared] = useState(false);
  const { refreshQuota } = useAuth();
  const { toast } = useToast();

  const navInitialText: string = (location.state as any)?.initialText || "";
  const navPreCount = (location.state as any)?.preCount || null;

  // initialize from prop OR navigation state
  const { optimizerInput, setOptimizerInput, clearOptimizer } = usePrompt();
  const [text, setText] = useState<string>(optimizerInput || initialText || navInitialText);

  // make countTokens always call onTokensChange, with a fallback
  const countTokens = async (newText: string) => {
    try {
      const { tokens, words } = await llmService.countTokens(newText);
      onTokensChange(tokens, words);
    } catch {
      /* Offline only. llmService.countTokens already falls back internally, so
         reaching here means fetch itself threw — no network at all. A rough
         number beside the box beats an empty one; the figure that matters, the
         before/after on the result panel, is measured server-side during the
         optimise call and never comes from this line. */
      const words = newText.trim() ? newText.trim().split(/\s+/).length : 0;
      const tokens = Math.ceil(newText.length / 4);
      onTokensChange(tokens, words);
    }
  };

  /* SEEDS THE BOX ONCE. It never re-applies a value afterwards.
     ═══════════════════════════════════════════════════════════════════════════
     THIS IS THE ONE THAT WAS EATING YOUR SPACES, and it had nothing to do with
     collaboration — which is why it happened with no session open too.

     There is a feedback loop between this component and the optimiser page:

       you type                          → `text` changes
       400ms later the debounce runs     → setOptimizerInput(text)   (context)
       the page re-renders               → <PromptInput initialText={optimizerInput} />
       `initialText` has changed         → THIS EFFECT RUNS AGAIN

     …and it then did `setText((initialText && initialText.trim()) || …)`.

     The `.trim()` is the whole bug. The component's own text came back in as its
     input, got trimmed, and was written back over the live box — so roughly
     400ms after you stopped typing, a TRAILING SPACE was silently deleted. Type
     "I am Ashutosh", press space, wait a beat: the space is gone. Press space
     again and macOS turns the two into a full stop, which is where the stray "."
     came from. Only the trailing space, because trim only touches the ends.

     Two changes. It seeds ONCE — this exists to fill an empty box from
     navigation state, not to keep re-asserting a value the component itself
     produced — and the candidate is no longer trimmed, so what gets seeded is
     what was actually passed. The trim is kept only as the "is this blank?"
     test it was really being used for. */
  const seededRef = useRef(false);

  useEffect(() => {
    // ⛔ Skip restoring if user cleared the input
    if (hasCleared) return;
    if (seededRef.current) return;

    // Blank-check with trim, but seed the ORIGINAL — trimming here is what
    // silently removed characters the user had typed.
    const candidate = initialText?.trim() ? initialText : navInitialText;
    if (!candidate) return;

    seededRef.current = true;

    if (candidate !== textRef.current) {
      setText(candidate);
      textRef.current = candidate;
    }

    if (navPreCount && Number.isFinite(navPreCount.tokens)) {
      onTokensChange(navPreCount.tokens, navPreCount.words ?? 0);
    } else {
      countTokens(candidate);
    }
  }, [initialText, navInitialText, hasCleared]);

 
  useEffect(() => {
  textRef.current = text;
}, [text]);

// ===== REAL-TIME COLLABORATION =====
// useEffect(() => {
//   if (!collabSessionId) return;
//   setIsCollabActive(true); // 👈 collaboration started
//   // join room
//   socket.emit("join-session", {
//     sessionId: collabSessionId,
//     userId: user?.id || null,
//   });

//   // initial content from DB
//   const handleInitial = (payload: { sessionId: string; text: string }) => {
//     if (payload.sessionId !== collabSessionId) return;

//     // only update if local is empty or different
//     if (!textRef.current.trim() || textRef.current === optimizerInput) {
//       isRemoteUpdateRef.current = true;
//       setText(payload.text || "");
//       isRemoteUpdateRef.current = false;
//     }
//   };


// const handleSessionEnded = ({ sessionId }: { sessionId: string }) => {
//   if (sessionId !== collabSessionId) return;

//   sonnerToast.info("Collaboration ended", {
//     description: "The collaboration session has been closed.",
//   });

//   setIsCollabActive(false);
//   setText("");

//   // ✅ REMOVE sessionId from URL without navigation
//   const url = new URL(window.location.href);
//   url.searchParams.delete("sessionId");
//   window.history.replaceState({}, "", url.pathname);
// };


// socket.on("session-ended", handleSessionEnded);

// return () => {
//   socket.off("session-ended", handleSessionEnded);
// };







//   // remote edits from others
//   const handleRemoteChange = (payload: { sessionId: string; text: string }) => {
//     if (payload.sessionId !== collabSessionId) return;

//     if (payload.text !== textRef.current) {
//       isRemoteUpdateRef.current = true;
//       setText(payload.text);
//       isRemoteUpdateRef.current = false;
//     }
//   };

//   socket.on("prompt-initial", handleInitial);
//   socket.on("prompt-change", handleRemoteChange);

//   return () => {
//     socket.emit("leave-session", {
//       sessionId: collabSessionId,
//       userId: user?.id || null,
//     });

//     socket.off("prompt-initial", handleInitial);
//     socket.off("prompt-change", handleRemoteChange);
//   };
// }, [collabSessionId, user?.id]);


useEffect(() => {
  if (!collabSessionId) {
    // ❌ NOT in collaboration
    setIsCollabActive(false);
    return;
  }

  /* Wait for auth before joining at all.

     currentUserId is null until AuthContext has finished loading, and it is a
     dependency of this effect — so without this guard the page joined once as
     nobody, then auth resolved, the effect tore that down (telling every peer we
     had LEFT) and joined again as ourselves. Peers saw us flicker out of the
     participant list, and the server named the first join "Someone".

     One join, once we know who we are. */
  if (!authReady) return;

  // We joined the session room, but DON'T mark it "active" yet — stay in a
  // "waiting for collaborator" state until a second participant actually joins
  // (driven by the session-peers / user-joined events below).
  setIsCollabActive(false);

  socket.emit("join-session", {
    sessionId: collabSessionId,
    userId: currentUserId,
  });

  /* prompt-initial SEEDS AN EMPTY EDITOR. It never overwrites one.

     THIS is what was pulling your typing backwards.

     The server sends it in reply to every `join-session`, carrying the text as
     stored in the database. It used to `setText` unconditionally — so any time
     that event arrived while you were mid-sentence, whatever you had typed was
     replaced by the last value the server happened to have saved. The saved
     value lags by up to the 400ms debounce, so the replacement was usually a
     slightly OLDER version of your own sentence: type "i am ashutosh", press
     space, and the box snaps back a character or two. Press space again and
     macOS turns the double space into a full stop, which is where the stray "."
     came from.

     And join-session fires more often than "once, at the start": this effect
     re-runs whenever collabSessionId or currentUserId changes — currentUserId
     goes null → real id as soon as auth resolves — and again on every hot
     reload in development. Every one of those was a chance to be pushed back.

     So: if there is already text in the box, it is the newer thing and it wins.
     The debounce is what pushes it to the server; nothing here needs to pull.
     An empty box has nothing to lose and gets seeded, which is the case this
     event actually exists for — opening someone's invite link and finding the
     prompt they have already written. */
  const handleInitial = (payload: { sessionId: string; text: string; rev?: number }) => {
    if (payload.sessionId !== collabSessionId) return;

    const incoming = payload.text || "";
    // Where the session is up to, so a broadcast already in flight can be
    // recognised as older than what we were just handed.
    lastRevRef.current = Math.max(lastRevRef.current, payload.rev ?? 0);

    if (textRef.current.trim()) {
      // Keep what's here, and treat the server's copy as the baseline only if
      // it already matches — otherwise the debounce will send ours next tick.
      if (incoming === textRef.current) lastSyncedTextRef.current = incoming;
      return;
    }

    setText(incoming);
    textRef.current = incoming;
    // Recorded as agreed, so the debounced effect below doesn't turn the text we
    // were just handed into an outgoing edit.
    lastSyncedTextRef.current = incoming;
  };

  const handleRemoteChange = (payload: { sessionId: string; text: string; rev?: number }) => {
    if (payload.sessionId !== collabSessionId) return;

    /* Out-of-order or already-seen edits are dropped rather than applied.
       Sockets do not guarantee that a message sent later arrives later, and an
       older text landing on top of a newer one is precisely how a sentence
       jumps backwards under you. */
    const rev = payload.rev ?? Number.MAX_SAFE_INTEGER;
    if (rev <= lastRevRef.current) return;
    lastRevRef.current = rev;

    if (payload.text === textRef.current) {
      /* The newest edit in the session is what we're already showing — normally
         our own, coming back as its own acknowledgement.

         Anything we were holding is by definition older than this, so it has to
         be thrown away rather than allowed to land. Without this, two people
         typing at once simply SWAPPED sentences: each held the other's earlier
         edit, learned a moment later that its own was the newer one, and then
         let the stale held copy overwrite it anyway. */
      if (pendingTimerRef.current) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
      pendingRemoteRef.current = null;
      return;
    }

    /* Mid-sentence? Wait. Replacing the box's value under someone's fingers
       throws their caret to the end and swallows whatever they type next — the
       edit is applied the moment they pause (see the debounce effect), so
       nothing is lost, it just doesn't happen ON them. */
    if (Date.now() - lastLocalEditRef.current < TYPING_GRACE_MS) {
      pendingRemoteRef.current = payload.text;

      /* And a timer to actually land it.

         Holding it was only half the job: the debounce that used to drain this
         runs on local text CHANGES, and by definition the person has stopped
         typing — so if they never touch the keyboard again, nothing ever came
         along to apply the edit and their collaborator's change was silently
         dropped. This is the alarm clock for it. */
      if (pendingTimerRef.current) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(() => {
        const held = pendingRemoteRef.current;
        pendingRemoteRef.current = null;
        if (held !== null && held !== textRef.current) applyRemoteText(held);
      }, TYPING_GRACE_MS);

      return;
    }

    applyRemoteText(payload.text);
  };

  const handleSessionEnded = ({ sessionId }: { sessionId: string }) => {
    if (sessionId !== collabSessionId) return;

    sonnerToast.info("Collaboration ended", {
      description: "The collaboration session has been closed.",
    });

    setIsCollabActive(false);
    setCollabPeers([]);
    setText("");
    textRef.current = "";
    lastSyncedTextRef.current = "";

    /* navigate(), NOT window.history.replaceState().

       THIS is why End Session left you looking at "Waiting to join…".
       collabSessionId is read from useLocation().search, and replaceState
       changes the address bar WITHOUT telling React Router — so useLocation
       never updated, collabSessionId stayed set, and with isCollabActive now
       false the button row fell into its middle branch: the session is over, and
       the screen says it is waiting for someone to arrive.

       navigate goes through the router, so the param actually disappears from
       the component's view and the row goes back to "Invite Collaborator". */
    navigate(location.pathname, { replace: true });
  };

  /* Who is in the session. The server sends the list, not just a number — see
     the note on collabRooms in server/index.js.
     The session is "active" once there are at least two PEOPLE in it (the count
     is deduped per person server-side, so a second tab no longer counts as a
     collaborator arriving). */
  const handlePeers = (payload: {
    sessionId: string;
    count: number;
    participants?: CollabPeer[];
  }) => {
    if (payload.sessionId !== collabSessionId) return;
    setCollabPeers(payload.participants || []);
    setIsCollabActive((payload.count || 0) >= 2);
  };

  // A collaborator joined our room → collaboration is now live. The peers event
  // above carries the full list right behind this; this just flips the state
  // immediately rather than waiting for it.
  const handleUserJoined = ({ name }: { name?: string }) => {
    setIsCollabActive(true);
    sonnerToast.success(`${name || "A collaborator"} joined`, {
      description: "You're both editing the same prompt now.",
    });
  };

  /* An optimised result from the other side.
     Applied, not recomputed — the peer already paid the tokens for this run, and
     recomputing would both charge twice and risk the two of us ending up with
     different text on a screen whose whole point is that we see the same thing. */
  const handleRemoteOptimized = (payload: {
    sessionId: string;
    name?: string;
    result: { text: string; tokens: number; words: number; description?: string; suggestions?: string[] };
  }) => {
    if (payload.sessionId !== collabSessionId) return;
    const r = payload.result;
    if (!r?.text) return;

    setOptimizationOption({
      text: r.text,
      tokens: r.tokens,
      words: r.words,
      description: r.description || "Optimized for clarity and conciseness",
    } as OptimizationOption);
    onOptimize(r.text, r.tokens, r.words, r.suggestions || [], undefined);

    sonnerToast.info(`${payload.name || "Your collaborator"} optimised this prompt`);
  };

  socket.on("prompt-initial", handleInitial);
  socket.on("prompt-change", handleRemoteChange);
  socket.on("session-ended", handleSessionEnded);
  socket.on("session-peers", handlePeers);
  socket.on("user-joined", handleUserJoined);
  socket.on("prompt-optimized", handleRemoteOptimized);

  return () => {
    // A held edit belongs to the session we're leaving; firing it into the next
    // one would drop a stranger's text into the box.
    if (pendingTimerRef.current) window.clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = null;
    pendingRemoteRef.current = null;

    socket.emit("leave-session", {
      sessionId: collabSessionId,
      userId: currentUserId,
    });

    socket.off("prompt-initial", handleInitial);
    socket.off("prompt-change", handleRemoteChange);
    socket.off("session-ended", handleSessionEnded);
    socket.off("session-peers", handlePeers);
    socket.off("user-joined", handleUserJoined);
    socket.off("prompt-optimized", handleRemoteOptimized);
  };
}, [collabSessionId, currentUserId, authReady]);

  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const saveAnchorRef = useRef<HTMLButtonElement | null>(null);

  /** Keep track of the _id returned by /api/promptoptimizer so we can save to collections */
  const [optimizerDocId, setOptimizerDocId] = useState<string | null>(null);

  const [centerToast, setCenterToast] = useState<{ title: string; desc?: string } | null>(null);
   const [inviteModal, setInviteModal] = useState(false);
const [inviteName, setInviteName] = useState("");
// const [inviteEmail, setInviteEmail] = useState("");
const [inviteMessage, setInviteMessage] = useState("");

  const showCenterToast = (title: string, desc?: string, ms = 5000) => {
    setCenterToast({ title, desc });
    window.clearTimeout((showCenterToast as any)._t);
    (showCenterToast as any)._t = window.setTimeout(() => setCenterToast(null), ms);
  };

// const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
//   const newText = e.target.value;
//   setText(newText);
//   setOptimizerInput(newText); // persist in sessionStorage (per user)
//   countTokens(newText);
//   setOptimizationOption(null);
//   setOptimizerDocId(null);
//   setLastUsage(undefined);
// };


const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
  const newText = e.target.value;

  // When the last keystroke was. A remote update arriving inside the grace
  // window after this waits rather than yanking the caret away — see
  // handleRemoteChange.
  lastLocalEditRef.current = Date.now();

  // ✅ SEEDHA setState — koi bhi heavy kaam nahi
  setText(newText);
  textRef.current = newText;
  setOptimizationOption(null);
  setOptimizerDocId(null);
  setLastUsage(undefined);
};


// Debounced side-effects — token count + storage + socket
useEffect(() => {
  if (!text.trim()) {
    onTokensChange(0, 0);
    setOptimizerInput("");
    return;
  }

  const timer = setTimeout(() => {
    setOptimizerInput(text);
    countTokens(text); // yeh onTokensChange call karta hai

    /* Send only what the other side hasn't got. The old guard asked "was the
       last update remote?", which was already stale by the time this ran — see
       lastSyncedTextRef. This asks "is this different from what we agreed on?",
       which is still true 400ms later. */
    if (collabSessionId && text !== lastSyncedTextRef.current) {
      lastSyncedTextRef.current = text;
      socket.emit("prompt-change", {
        sessionId: collabSessionId,
        text,
        userId: currentUserId,
      });
      // We just typed, so anything held back is older than what we're sending.
      pendingRemoteRef.current = null;
    } else if (pendingRemoteRef.current !== null) {
      /* Typing has stopped and there was nothing of ours to send — so the
         collaborator's edit that was held during the grace window lands now,
         which is the whole reason holding it was safe. */
      const held = pendingRemoteRef.current;
      pendingRemoteRef.current = null;
      if (held !== textRef.current) applyRemoteText(held);
    }
  }, 400);

  return () => clearTimeout(timer);
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [text]);

const handleConfirmEndSession = () => {
  socket.emit("end-session", {
    sessionId: collabSessionId,
    userId: currentUserId,
  });

  setShowEndConfirm(false);
};


  const handleOptimize = async () => {
    if (!text.trim()) {
      toast({ title: "Empty prompt", description: "Please enter some text to optimize." });
      return;
    }

    // Token limit reached → block optimising and prompt to subscribe.
    if (isOutOfTokens(user)) {
      toast(TOKEN_LIMIT_TOAST);
      return;
    }

    // Server-side gate, asked BEFORE the model runs. isOutOfTokens above only
    // reads the cached user, so it can't see things like an organisation that
    // never bought a plan — that used to surface only when saving, long after
    // the optimised prompt had already been generated and shown.
    const gate = await checkOptimizeAllowed();
    if (!gate.allowed) {
      toast({
        title: "Can't optimize",
        description: gate.message,
      });
      return;
    }

    const config = llmService.getConfig();

    setIsProcessing(true);
    try {
      console.log("%c[OPTIMIZE] LLM provider:", "color:#7c3aed;font-weight:bold;", config.provider);

      // 1) Call optimizer
      const { optimizedText, suggestions, usage } = await llmService.optimizePrompt(text);
      setLastUsage(usage);

      // 2) Build preview text then get REAL counts for that preview
      const option = generateOptimizedVersion(text, optimizedText);
      // ✅ FIX: Use the actual optimized text for token counting, not the truncated version
      const { tokens, words } = await llmService.countTokens(optimizedText);

      // 3) Clean suggestions (max 3)
      const cleaned = (suggestions || []).map(sanitizeFromModel).filter(Boolean);
      const uniq: string[] = [];
      const seen = new Set<string>();
      for (const s of cleaned) {
        const k = s.toLowerCase();
        if (!seen.has(k)) { seen.add(k); uniq.push(s); }
        if (uniq.length === 3) break;
      }
      while (uniq.length < 3) {
        const fallback = sanitizeFromModel(optimizedText);
        if (!seen.has(fallback.toLowerCase())) { seen.add(fallback.toLowerCase()); uniq.push(fallback); }
        else break;
      }

      // 4) SAVE to /api/promptoptimizer BEFORE showing anything. This is the
      // call that charges tokens, and it is the only place the server can
      // refuse. Displaying the result first meant a refusal left the optimised
      // prompt on screen — visible, unsaved, and never paid for.
      console.log(
        "%c[OPTIMIZE] Saving to /api/promptoptimizer…",
        "color:#2563eb;font-weight:bold;"
      );
      const saved = await saveOptimization(option.text, tokens);
      console.log("%c[OPTIMIZE] Saved response:", "color:#2563eb;", {
        provider: config.provider,
        requestTokensEstimated: tokens,
        serverResponse: saved,
      });

      // 5) Charged and recorded — now it's safe to show.
      setOptimizationOption({ ...option, tokens, words });
      setOptimizerDocId(saved?.id ?? null);
      onOptimize(option.text, tokens, words, uniq.slice(0, 3), undefined);
      // GTM: a completed, charged optimisation — not a button press.
      pushGtmEvent("use_ai_tool", { tool_name: "prompt_optimizer", tool_category: "productivity" });

      /* 6) And to whoever we're collaborating with.

         Optimising was entirely local: the person who pressed the button saw a
         result and the person sharing the session with them saw nothing at all
         — on a screen whose only purpose is that the two of them are working on
         the same prompt. Sent AFTER the save, so nothing is shared that the
         server refused to charge for.

         The result travels rather than the instruction to recompute: the peer
         must not be billed a second time for a run they didn't ask for, and two
         separate model calls would leave the two of them looking at different
         text. */
      if (collabSessionId) {
        socket.emit("prompt-optimized", {
          sessionId: collabSessionId,
          userId: currentUserId,
          name: user?.name || null,
          result: {
            text: option.text,
            tokens,
            words,
            description: option.description,
            suggestions: uniq.slice(0, 3),
          },
        });
      }

      // 🚨 ADD THIS: Refresh token counts after optimization
      try {
        await refreshQuota();
        console.log("PromptInput: Token count refreshed after optimization");
      } catch (error) {
        console.error("PromptInput: Token refresh failed", error);
      }

    } catch (error) {
      console.error("Error optimizing product:", error);
      toast({
        title: "Optimization failed",
        description:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const goToOptimizerHistory = () => {
    navigate("/history?tab=optimizer", { replace: false });
  };

  /**
   * GET /api/promptoptimizer/eligibility — asks the server whether this user can
   * spend tokens at all before we pay for an LLM call. Fails open on a network
   * error: the save step still enforces the real gate, so a flaky pre-check
   * shouldn't stop someone who is entitled to optimise.
   */
  const checkOptimizeAllowed = async (): Promise<{ allowed: boolean; message: string }> => {
    const token = getAuthToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(`${PROMPT_OPTIMIZER_URL}/eligibility`, {
        headers,
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { allowed: true, message: "" };

      return {
        allowed: data?.allowed !== false,
        message: data?.message || "You can't optimise prompts right now.",
      };
    } catch {
      return { allowed: true, message: "" };
    }
  };

  /** POST to /api/promptoptimizer with Authorization: Bearer <token> */
  const saveOptimization = async (outputText: string, fallbackTokens: number) => {
    /* The engine that actually ran, not the one picked in the selector.
       llmService.optimizePrompt() sends every optimisation to Tokun's own
       /api/optimize, which is OpenAI — the Perplexity/Anthropic/Google paths in
       that service are unreachable from here. Labelling the history row with
       the selected provider meant a user who had picked Claude got a row
       reading "Anthropic Claude" over text GPT wrote, which is the one thing
       history exists to get right. The selector still drives which model site
       the "open in" buttons hand the prompt to. */
    const llmProviderName = providerLabel("openai");

    const tokensUsed =
      typeof lastUsage?.total === "number" && lastUsage.total > 0
        ? lastUsage.total
        : Math.max(1, Number.isFinite(fallbackTokens) ? fallbackTokens : 1);

    const payload = {
      llmProviderName,
      inputPrompt: text,
      outputPrompt: outputText,
      tokensUsed,
    };

    console.log("%c[SAVE] Payload → /api/promptoptimizer", "color:#9333ea;font-weight:bold;", payload);

    const token = getAuthToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(PROMPT_OPTIMIZER_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      credentials: "include",
    });

    const raw = await res.text();
    let data: any = {};
    try { data = JSON.parse(raw); } catch {}

    if (!res.ok) {
      // Prefer the server's sentence — the bare `error` code is what used to
      // reach the toast, which is why a missing org plan read as "server_error".
      throw new Error(data?.message || data?.error || `http_${res.status}`);
    }

    // Expect your API to return { optimizedPrompt: { _id, inputPrompt, outputPrompt, tokensUsed, ... }, dailyTokensRemaining? }
    const id = data?.optimizedPrompt?._id || data?.optimizedPrompt?.id || data?._id || null;
    if (id) setOptimizerDocId(id);

    return { id, data };
  };

  /** POST to /api/saved-collections for section promptOptimizer */
  const saveToSavedCollections = async (refId: string, collectionTitle?: string, name?: string) => {
    const token = getAuthToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const body = {
      section: "promptOptimizer",
      refId,
      collectionTitle: collectionTitle || undefined,
      name: name || undefined,
    };

    const res = await fetch(SAVED_COLLECTIONS_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      credentials: "include",
    });

    const raw = await res.text();
    let data: any = {};
    try { data = JSON.parse(raw); } catch {}

    if (!res.ok) {
      throw new Error(data?.error || `http_${res.status}`);
    }

    return data;
  };

  const selectOption = async (option: OptimizationOption) => {
    try {
      await navigator.clipboard.writeText(option.text);
      showCenterToast("Optimized prompt copied", "It's on your clipboard and ready to use.");

      // reset parent & UI
      onOptimize("", 0, 0, [], undefined);
      setOptimizationOption(null);
      setText("");
      setOptimizerDocId(null);
      setLastUsage(undefined);
      await countTokens("");
    } catch (err: any) {
      toast({ title: "Copy failed", description: err?.message || "Could not copy the prompt." });
    }
  };

  const openLLMWebsite = (provider: keyof typeof LLM_WEBSITES, promptText?: string) => {
    const llm = LLM_WEBSITES[provider];
    const text = (promptText || "").trim();
    const encoded = encodeURIComponent(text);

    let url = llm.url;
    switch (provider) {
      case "perplexity": url = `${llm.url}/?q=${encoded}`; break;
      case "google":     url = `${llm.url}/app?q=${encoded}`; break;
      case "openai":     url = `${llm.url}/?prompt=${encoded}`; break;
      default:           url = llm.url;
    }

    if (text) navigator.clipboard.writeText(text).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");

    // Centered message only
    showCenterToast(`Optimized prompt copied`, `Paste in ${llm.name} with ⌘V / Ctrl+V.`);
  };

  /**
   * Save button (cop.png) → modal opens → onSave from modal
   * - If no optimizerDocId yet, save prompt to /api/promptoptimizer first (using current optimized text or raw text)
   * - Then save to /api/saved-collections with section="promptOptimizer"
   */
  const handleSaveFromDropdown = async (payload?: { title?: string; category?: string; quick?: boolean }) => {
    const textToSave = optimizationOption?.text || text;
    if (!textToSave.trim()) {
      toast({ title: "Nothing to save", description: "Generate or enter a prompt first." });
      return;
    }

    const isQuick = !!payload?.quick || !payload?.title?.trim();
    const collectionTitle = isQuick ? undefined : payload?.title?.trim();
    const friendlyName = undefined; // you can map title→name if you prefer

    try {
      // Ensure the optimized prompt exists in /api/promptoptimizer and we have its id
      let id = optimizerDocId;
      if (!id) {
        const { tokens } = await llmService.countTokens(textToSave);
        const saved = await saveOptimization(textToSave, tokens);
        id = saved.id || null;
        setOptimizerDocId(id);
      }

      if (!id) {
        throw new Error("Could not determine optimizer document ID.");
      }

      // Save reference into Saved Collections (promptOptimizer section)
      await saveToSavedCollections(id, collectionTitle, friendlyName);

      // Optional: also mirror to local quick "All Saved" (purely UI convenience)
      if (isQuick) {
        saveItem({ title: "", prompt: textToSave, type: "prompt-optimization", category: "All Saved" });
      } else {
        saveItem({ title: collectionTitle || "", prompt: textToSave, type: "prompt-optimization", category: "Prompt Optimiser" });
      }

      setIsSaveOpen(false);
      toast({
        title: "Saved",
        description: isQuick ? "Saved to All Saved." : `Saved to collection "${collectionTitle}".`,
      });
    } catch (err: any) {
      console.error("Save to saved-collections error:", err);
      toast({
        title: "Save failed",
        description: err?.message || "Could not save to saved collections.",
      });
    }
  };


 const sendInvite = async (payload: { email: string; name?: string; message?: string }) => {
  if (!collabSessionId) {
    sonnerToast.error("No collaboration session", {
      description: "Start a collaboration before inviting someone.",
    });
    return false;
  }

  try {
    const res = await fetch(`${API_BASE}/api/prompt-collab/sendCollabInvite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getAuthToken()}`,
      },
      body: JSON.stringify({
        sessionId: collabSessionId, // ✅ REQUIRED
        email: payload.email,
        name: payload.name,
        message: payload.message,
      }),
    });

    const data = await res.json();

    // Backend returns 201 with { message, notification, receiver } and no
    // `success` flag — so rely on res.ok, not data.success (that check made
    // every successful invite show a false "Failed" toast).
    if (res.ok) {
      sonnerToast.success("Invitation Sent", {
        description: `Invitation sent to ${payload.email}`,
      });
      return true;
    } else {
      sonnerToast.error("Failed", {
        description: data.message || data.error || "Could not send invite",
      });
      return false;
    }
  } catch (err) {
    console.error("sendInvite error:", err);
    sonnerToast.error("Network Error", {
      description: "Could not send invite",
    });
    return false;
  }
};


const startCollaboration = async (): Promise<string | null> => {
  try {
    const res = await fetch(`${API_BASE}/api/prompt-collab/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getAuthToken()}`,
      },
    });

    const data = await res.json();

    if (!res.ok || !data.sessionId) {
      toast({
        title: "Failed to start collaboration",
        description: data.message,
      });
      return null;
    }

    navigate(`/prompt-optimization?sessionId=${data.sessionId}`, {
  replace: true,
});

    return data.sessionId;
  } catch (err) {
    console.error(err);
    toast({
      title: "Network error",
    });
    return null;
  }
};







  return (
   /* ONE card, holding the provider choice, the box you type in and the actions.

      Three separate surfaces used to sit here: the provider chips floated bare
      on the page ABOVE the card, the card itself, and then a second bordered box
      nested inside it around the textarea. So the left column started higher
      than the right one and never lined up with it, and what should read as one
      panel read as boxes inside boxes at three different sizes.

      Now the provider row is a titled section at the top of this card, divided
      from the input, and the textarea sits directly on the card — the same
      surface the summary panel on the right uses, at the same top line. */
   <div className="w-full">
      <div className={`${PANEL_CLS} h-full flex flex-col`}>

        {/* Provider — a section of this card, not a floating row above it. */}
        <div className="pb-4 mb-4 border-b border-white/[0.07]">
          <LLMSelector />
        </div>

        <div className="relative flex-1">
        {/* NOTHING REWRITES WHAT IS TYPED HERE.

            The app never did any auto-correcting of its own — the one thing that
            silently changed your text was a `.trim()` in the seeding effect, and
            that is gone (see the note there). What is left is the BROWSER'S own
            correcting, which is on by default in a textarea and is the wrong
            behaviour for this box in particular:

              autoCorrect    — swaps words it thinks are misspelt, and a prompt is
                               full of model names, API terms and deliberate
                               spellings that no dictionary knows.
              autoCapitalize — capitalises the first letter of every sentence, so
                               a lowercase instruction quietly stops being one.
              spellCheck     — the red underlines, which on a 2,000-character
                               prompt is a wall of them.
              data-gramm     — Grammarly and friends inject into textareas and
                               rewrite them; this tells them to leave it alone.

            macOS adds its own on top (double-space → full stop, smart quotes),
            which is a system setting we cannot switch off from here — but the
            three attributes below are what stops the browser doing it. */}
        <textarea
  ref={editorRef}
  placeholder="Enter your prompt here..."
  autoCorrect="off"
  autoCapitalize="off"
  autoComplete="off"
  spellCheck={false}
  data-gramm="false"
  data-gramm_editor="false"
  data-enable-grammarly="false"
  className="min-h-[180px] h-full w-full bg-transparent resize-none border-0 outline-none focus:ring-0 pr-10 text-white placeholder:text-white/40 text-sm p-0"
  value={text}
  onChange={handleTextChange}
/>

 {/* ✅ Large, visible Clear button */}
  {text.trim() && (
    <button
      type="button"
      onClick={() => {
        setText("");
        setOptimizerInput("");
        localStorage.removeItem("optimizerInput");
      }}
      className="absolute top-2.5 right-3 flex items-center justify-center w-6 h-6 rounded-full bg-[#2a2a2a] text-white/70 hover:text-white hover:bg-[#3a3a3a] transition-all duration-200 shadow-sm"
      title="Clear input"
      aria-label="Clear input"
    >
      ✕
    </button>
  )}
</div>

       <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            <span className={SUBTLE_TEXT}>
              Optimizing your product can significantly reduce token usage.
            </span>
          </div>

          {/* WRAPS AT EVERY SIZE. It was `sm:flex-nowrap`, and every button in
              here carries a hard width (140px, 180px). Below `sm` that was fine
              because the row wrapped; from `sm` up the row was forbidden to
              wrap, so the moment a fourth button appeared the fixed widths added
              up to more than the container and the last one — Optimize — was
              pushed straight out the side.

              A fourth button is not an edge case: it is exactly what happens the
              instant you optimise anything (Clear appears beside History), and
              again when a collaborator joins and the participants strip takes a
              slot. So the row wraps now, and a second line is what a row that
              doesn't fit is supposed to do. */}
          <div className="flex flex-wrap justify-center sm:justify-end gap-3 w-full">
  <Button
    variant="outline"
    className="rounded-2xl w-[140px] h-[40px] bg-#252525/40 border-white/10 text-white"
    onClick={goToOptimizerHistory}
    title="View your saved optimizations"
  >
    <History className="h-4 w-4 mr-2" />
    History
  </Button>

  {optimizationOption && (
    <Button
      onClick={() => {
        clearOptimizer();
        setText("");
        setOptimizationOption(null);
        setOptimizerDocId(null);
        setHasCleared(true);
        setLastUsage(undefined);
        onOptimize("", 0, 0, [], undefined);
        localStorage.removeItem("optimizerInput");
        countTokens("");
      }}
      className="rounded-2xl w-[140px] h-[40px] text-white border-0 transition-all duration-300"
      style={{ background: "#252525" }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.backgroundImage = GRADIENT_BG)
      }
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundImage = "";
        e.currentTarget.style.background = "#252525";
      }}
    >
      <span className={BTN_TEXT_CLS}>Clear</span>
    </Button>
  )}

  {/* Middle: Invite Collaborator (no session) / Waiting (invited, not joined) / End Session (peer joined) */}
  {!collabSessionId ? (
    <Button
      onClick={async () => {
        const sessionId = await startCollaboration();
        if (!sessionId) return;
        setInviteModal(true);
      }}
      /* Secondary, deliberately. Collaboration is a good feature and not the
         reason anyone opened this page, but it held the gradient that belongs to
         Optimize. Same grey as History now, so the row reads as one set of
         options with a single primary at the end of it. */
      className="rounded-2xl w-[180px] h-[40px] text-white border border-white/10 bg-[#252525] hover:bg-[#2f2f30] transition-all duration-300 inline-flex items-center justify-center gap-2"
      title="Invite someone to collaborate on this product in real time"
    >
      <UserPlus className="h-4 w-4" />
      <span className={BTN_TEXT_CLS}>Invite Collaborator</span>
    </Button>
  ) : !isCollabActive ? (
    <>
      {/* You ARE in — you're the only one in.

          This said "Waiting to join…", which reads as though YOU are still
          waiting to get in. You're not: you joined, and what the session is
          short of is a second person. Someone who had just opened an invite
          link saw it and reasonably concluded the join had failed.

          The strip beside it says so plainly by naming who is here, which is
          the same strip the live session shows — it used to appear only once a
          second person arrived, so in exactly the state that needed explaining
          there was nothing on screen to explain it. */}
      {collabPeers.length > 0 && (
        <div
          className="flex items-center gap-2 h-[40px] px-3 rounded-2xl border border-white/10 bg-[#252525]"
          title={`In this session: ${collabPeers.map((p) => p.name).join(", ")}`}
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
          </span>
          <span className="text-xs text-white/75 max-w-[190px] truncate">
            {collabPeers.length === 1
              ? "Just you so far"
              : collabPeers.map((p) => p.name).join(", ")}
          </span>
        </div>
      )}

      <Button
        onClick={() => setInviteModal(true)}
        className="rounded-2xl w-[200px] h-[40px] text-white border border-white/15 bg-[#252525] inline-flex items-center justify-center gap-2"
        title="Nobody else has opened the invite yet — click to send it again"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className={BTN_TEXT_CLS}>Waiting for others…</span>
      </Button>
      <Button
        onClick={() => setShowEndConfirm(true)}
        className="rounded-2xl w-[120px] h-[40px] px-4 text-sm text-white border-0 bg-red-600 hover:bg-red-700 inline-flex items-center justify-center gap-2"
      >
        <X className="h-4 w-4" />
        Cancel
      </Button>
    </>
  ) : (
    <>
      {/* WHO you're in here with. The row could say a session was live but never
          name anyone in it — you invited someone by email and then had to take
          it on trust that the person typing was them. The server sends the list
          (see collabRooms in server/index.js); this is it. */}
      {collabPeers.length > 0 && (
        <div
          className="flex items-center gap-2 h-[40px] px-3 rounded-2xl border border-white/10 bg-[#252525]"
          title={`In this session: ${collabPeers.map((p) => p.name).join(", ")}`}
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
          </span>
          <span className="text-xs text-white/75 max-w-[190px] truncate">
            {/* Names, not "2 people" — the count was the thing that was already
                there and wasn't enough. */}
            {collabPeers.map((p) => p.name).join(", ")}
          </span>
        </div>
      )}

      <Button
        onClick={() => setShowEndConfirm(true)}
        className="rounded-2xl w-[180px] h-[40px] px-4 text-sm text-white border-0 bg-red-600 hover:bg-red-700 inline-flex items-center justify-center gap-2"
      >
        <X className="h-4 w-4" />
        End Session
      </Button>
    </>
  )}

  {/* Right: Optimize */}
  {/* THE action on this page, and now the only thing on the row that looks like
      it. It used to be flat #252525 — the same grey as History and Clear — and
      only showed the house gradient on hover, while "Invite Collaborator" wore
      that gradient permanently. So the loudest button was a side feature, and the
      page's whole purpose read as disabled even when it wasn't.
      Now: gradient when it can run, muted when it can't (no text = nothing to
      optimise), which doubles as the first honest signal that the box is empty. */}
  <Button
    onClick={handleOptimize}
    disabled={isProcessing || !text}
    className="rounded-2xl w-[140px] h-[40px] text-white border-0 transition-all duration-300 disabled:opacity-100"
    style={
      isProcessing || !text
        ? { background: "#252525", color: "rgba(255,255,255,0.45)" }
        : { backgroundImage: GRADIENT_BG, boxShadow: "0 8px 24px -8px rgba(168,85,247,0.55)" }
    }
  >
    {isProcessing ? (
      <>
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        <span className={BTN_TEXT_CLS}>Optimizing...</span>
      </>
    ) : (
      <>
        <Sparkles className="h-4 w-4 mr-2" />
        <span className={BTN_TEXT_CLS}>Optimize</span>
      </>
    )}
  </Button>
</div>
        </div>

        {optimizationOption && (
          <div className="mt-5">
            <div className={`${BOX_CLS} ${BOX_PAD} relative`}>
              {/* text-white, explicitly.

                  The shared <Textarea> sets no colour of its own — its base
                  classes stop at `text-sm` — and a form control does not inherit
                  `color` from the page the way a <div> does, so it fell back to
                  the browser's default black. On this box, which is
                  `bg-transparent` over a #151516 panel, that is black on
                  near-black: the optimised output was there and unreadable.

                  The input above never had the bug because it is a raw
                  <textarea> that sets text-white itself. leading-relaxed too —
                  this is a block of generated prose someone actually reads,
                  not a one-line field. */}
              <Textarea
                readOnly
                value={optimizationOption.text}
                className="min-h-[160px] bg-transparent resize-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 cursor-text text-white text-sm leading-relaxed"
              />
              <div className="mt-3 flex justify-end">
                <div className="flex gap-2">
                  <span className="px-3 py-1 rounded-full border text-xs" style={{ borderColor: "#333335" }}>
                    <span className="bg-clip-text text-transparent" style={GRADIENT_TEXT}>
                      {optimizationOption.tokens} tokens
                    </span>
                  </span>
                  <span className="px-3 py-1 rounded-full border text-xs" style={{ borderColor: "#333335" }}>
                    <span className="bg-clip-text text-transparent" style={GRADIENT_TEXT}>
                      {optimizationOption.words} words
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              {/* Same models, same logos, same order as the selector at the top
                  of this page — driven by the one exported list, so the two
                  rows can't drift apart again. These were PNG logos on white
                  pills in a different order, which read as a second, unrelated
                  set of buttons. */}
              <div className="flex flex-wrap gap-3">
                {LLM_OPTIONS.map(({ key, Icon, color, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => openLLMWebsite(key, optimizationOption.text)}
                    title={`Open ${label}`}
                    className="flex items-center gap-2.5 w-[140px] h-[42px] rounded-[10px] px-3 border border-white/10 bg-[#1a1a1b] hover:border-white/25 hover:bg-[#222224] transition-all select-none"
                  >
                    <Icon size={18} color={color} className="flex-shrink-0" />
                    <span className="text-sm text-white/90 truncate">{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  ref={saveAnchorRef}
                  className="w-10 h-10 rounded-full flex items-center justify-center hover:opacity-90 border border-[#333335]"
                  style={{ background: isSaveOpen ? GRADIENT_BG : "#252525" }}
                  onClick={() => setIsSaveOpen(v => !v)}
                  title="Save / Quick save"
                  aria-label="Save menu"
                >
                  <img loading="lazy" decoding="async" src="/icons/cop.png" alt="Save" className="w-5 h-5 object-contain" />
                </button>
                <button
                  className="w-10 h-10 rounded-full bg-[#252525] flex items-center justify-center hover:opacity-90 border border-[#333335]"
                  onClick={() =>
                    navigator.clipboard.writeText(optimizationOption.text).then(() =>
                      toast({ title: "Copied", description: "Optimized prompt copied to your clipboard." })
                    )
                  }
                  title="Copy"
                  aria-label="Copy"
                >
                  <Copy className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-400" />
                <span className={SUBTLE_TEXT}>Optimizing your product can significantly reduce token usage.</span>
              </div>
              <Button
                onClick={() => selectOption(optimizationOption)}
                className="rounded-2xl w-full sm:w-auto sm:min-w-[170px] text-white border-0"
                size="sm"
                style={{ backgroundImage: GRADIENT_BG }}
              >
                <Check className="h-4 w-4 mr-2" />
                <span className={BTN_TEXT_CLS}>Use this version</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <ModalComponent
        isOpen={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        onSave={handleSaveFromDropdown}
        anchorRef={saveAnchorRef}
      />
      
      {centerToast && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-none">
          <div
            className="
              pointer-events-auto w-[min(92vw,420px)] rounded-xl
              border border-white/10 bg-black
              shadow-[0_14px_50px_rgba(0,0,0,.7)]
              animate-in fade-in-0 zoom-in-95 slide-in-from-top-4 duration-200
            "
            role="status"
            aria-live="polite"
          >
            <div className="p-5 sm:p-6 flex items-start gap-3.5">
              <div
                className="h-10 w-10 rounded-lg grid place-items-center shrink-0"
                style={{ backgroundImage: GRADIENT_BG }}
              >
                <Sparkles className="h-5 w-5 text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-white font-semibold text-[15px] leading-tight">
                  {centerToast.title}
                </div>
                {centerToast.desc && (
                  <div className="text-white/80 text-[13px] mt-1 leading-snug">
                    {centerToast.desc}
                  </div>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="h-[3px] w-full overflow-hidden rounded-b-[10px] bg-white/10">
              <div
                className="h-full w-0"
                style={{
                  backgroundImage: GRADIENT_BG,
                  animation: "toastProgress 5s linear forwards",
                }}
              />
            </div>
          </div>
        </div>
      )}


 {inviteModal && (
  <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
    <div className="w-full max-w-[540px] rounded-2xl bg-[#0F0F10] border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,.65)]">
      
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-6">
        <h2 className="text-xl font-semibold text-white">Invite Collaborator</h2>
        <button
          onClick={() => setInviteModal(false)}
          className="rounded-md p-1 text-white/40 hover:text-white/80 hover:bg-white/5 transition"
          aria-label="Close"
          title="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Body */}
      <div className="px-6 pb-6 pt-5 space-y-5">
        
        {/* Name */}
        <div className="space-y-2">
          <label className="text-sm text-white/80">Name</label>
          <input
            type="text"
            placeholder="Enter full name"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            className="
              w-full h-11 rounded-lg px-3
              bg-transparent border border-white/10
              text-white placeholder:text-white/30
              focus:outline-none focus:ring-1 focus:ring-white/20
            "
          />
        </div>

        {/* Email */}
        <div className="space-y-2">
          <label className="text-sm text-white/80">Email</label>
          <input
            type="email"
            placeholder="Enter email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            className="
              w-full h-11 rounded-lg px-3
              bg-transparent border border-white/10
              text-white placeholder:text-white/30
              focus:outline-none focus:ring-1 focus:ring-white/20
            "
          />
        </div>

        {/* Message */}
        <div className="space-y-2">
          <label className="text-sm text-white/80">Your message here</label>
          <textarea
            placeholder="Describe your experience..."
            value={inviteMessage}
            onChange={(e) => setInviteMessage(e.target.value)}
            className="
              w-full min-h-[110px] rounded-lg p-3
              bg-transparent border border-white/10
              text-white placeholder:text-white/30
              resize-none
              focus:outline-none focus:ring-1 focus:ring-white/20
            "
          />
        </div>

        {/* Footer buttons */}
        <div className="flex items-center justify-end gap-4 pt-2">
          <button
            onClick={() => {
              setInviteModal(false);
              setInviteName("");
              setInviteEmail("");
              setInviteMessage("");
            }}
            className="text-white/80 hover:text-white transition"
          >
            Cancel
          </button>

          <button
            onClick={async () => {
              if (!inviteEmail.trim()) {
                toast({
                  title: "Email required",
                  description: "Please enter an email to send the invite.",
                });
                return;
              }

              // If your backend only accepts email, call: await sendInvite(inviteEmail);
              await sendInvite({
                email: inviteEmail.trim(),
                name: inviteName.trim() || undefined,
                message: inviteMessage.trim() || undefined,
              });

              setInviteModal(false);
              setInviteName("");
              setInviteEmail("");
              setInviteMessage("");
            }}
            className="
              h-11 px-7 rounded-lg text-white font-medium
              shadow-[0_6px_20px_rgba(0,0,0,.35)]
              hover:opacity-95 transition
            "
            style={{ backgroundImage: GRADIENT_BG }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  </div>
)}

{showEndConfirm && (
  <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
    <div className="w-full max-w-[420px] rounded-2xl bg-[#0F0F10] border border-white/10 shadow-[0_20px_80px_rgba(0,0,0,.65)]">
      
      {/* Close */}
      <div className="flex justify-end p-4">
        <button
          onClick={() => setShowEndConfirm(false)}
          className="text-white/40 hover:text-white transition"
        >
          ✕
        </button>
      </div>

      {/* Icon */}
      <div className="flex justify-center">
        <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center">
          <span className="text-red-500 text-2xl">⛔</span>
        </div>
      </div>

      {/* Text */}
      <div className="px-6 pt-4 pb-6 text-center space-y-2">
        <h2 className="text-xl font-semibold text-white">
          End Session
        </h2>
        <p className="text-white/70 text-sm">
          Are you sure you want to end this Collaboration?
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-4 px-6 pb-6">
        <button
          onClick={handleConfirmEndSession}
          className="flex-1 h-11 rounded-lg border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition"
        >
          Yes
        </button>

        <button
          onClick={() => setShowEndConfirm(false)}
          className="flex-1 h-11 rounded-lg bg-[#2A2A2A] text-white hover:bg-[#3A3A3A] transition"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
)}


    </div>
  );
};

export default PromptInput;
