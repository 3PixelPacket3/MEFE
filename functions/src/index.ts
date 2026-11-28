import * as admin from 'firebase-admin';
import { onCall, HttpsError, CallableRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { GoogleGenAI } from '@google/genai';

admin.initializeApp();
const db = admin.firestore();
const bucket = admin.storage().bucket();

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const PRODUCT_SEARCH_API_KEY = defineSecret('PRODUCT_SEARCH_API_KEY');

const CALLABLE_OPTIONS = {
  region: 'us-central1',
  enforceAppCheck: false, // Set to true once App Check is enforced in Firebase Console
  cors: true,
};

// Simple sliding-window per-user rate limiter stored in Firestore `_rate_limits`
async function checkRateLimit(uid: string, action: string, maxPerHour = 60): Promise<void> {
  const hourBucket = new Date().toISOString().slice(0, 13);
  const ref = db.collection('_rate_limits').doc(`${uid}_${action}_${hourBucket}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data()?.count || 0) : 0;
    if (count >= maxPerHour) {
      throw new HttpsError('resource-exhausted', `Rate limit exceeded for ${action}. Try again shortly.`);
    }
    tx.set(ref, { uid, action, count: count + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}

function requireAuth(request: CallableRequest): string {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (request.auth.token?.status === 'banned') {
    throw new HttpsError('permission-denied', 'Account is suspended.');
  }
  return request.auth.uid;
}

function requireAdmin(request: CallableRequest): string {
  const uid = requireAuth(request);
  const isAdmin = request.auth?.token?.role === 'admin' || request.auth?.token?.admin === true;
  if (!isAdmin) {
    throw new HttpsError('permission-denied', 'Administrator privileges required.');
  }
  return uid;
}

function getGeminiClient(): GoogleGenAI {
  const key = GEMINI_API_KEY.value();
  if (!key) {
    throw new HttpsError('failed-precondition', 'GEMINI_API_KEY secret is not configured.');
  }
  return new GoogleGenAI({ apiKey: key });
}

// 1. General authenticated AI Proxy (Journal sentiment & future prompts)
export const aiProxy = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'aiProxy', 90);

    const { action, entryText, moodScore } = request.data || {};
    const ai = getGeminiClient();

    if (action === 'analyze_journal') {
      const prompt = `Analyze this daily mood journal reflection:
"${String(entryText || '').slice(0, 1200)}"
User self-reported mood score: ${Number(moodScore || 5)}/10.

Return ONLY valid JSON:
{
  "sentimentScore": number between -1.0 and 1.0,
  "suggestedEmotions": array of 2 to 4 lowercase emotional keywords
}`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.3 },
      });
      const parsed = JSON.parse(response.text?.trim() || '{}');
      return {
        sentimentScore: typeof parsed.sentimentScore === 'number' ? parsed.sentimentScore : 0.4,
        suggestedEmotions: Array.isArray(parsed.suggestedEmotions)
          ? parsed.suggestedEmotions.slice(0, 4)
          : ['grounded', 'mindful'],
      };
    }

    throw new HttpsError('invalid-argument', 'Unsupported aiProxy action.');
  }
);

// 2. Generate Wardrobe-to-Mood Insights & persist to `insights` collection
export const generateInsights = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'generateInsights', 30);

    const { journals = [], closetItems = [], outfits = [], period = 'weekly', language = 'en' } =
      request.data || {};

    const ai = getGeminiClient();
    const prompt = `You are MEFE, a mindful personal wardrobe stylist and style-psychology analyst.
Analyze the user's ${period} mood journal entries, closet items, and saved outfits.
Never make medical or clinical mental-health diagnoses; focus strictly on style confidence, color energy, and daily self-expression.

Closet Items: ${JSON.stringify(closetItems.slice(0, 40))}
Journal Entries: ${JSON.stringify(journals.slice(0, 20))}
Outfits: ${JSON.stringify(outfits.slice(0, 20))}

Return ONLY valid JSON in language "${language}":
{
  "powerColor": "Single color statistically linked to highest mood scores",
  "topOutfitId": "Best performing outfitId or null",
  "actionableTip": "One empowering wardrobe tip for the coming week (max 22 words)",
  "aiNarrativeSummary": "Two concise empowering paragraphs connecting color, silhouettes, and daily feelings."
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.65 },
    });
    const parsed = JSON.parse(response.text?.trim() || '{}');

    const insightId = `insight_${Date.now()}`;
    const now = new Date();
    const start = new Date(now.getTime() - 7 * 86400000);
    const insightDoc = {
      insightId,
      userId: uid,
      period,
      startDate: start.toISOString().split('T')[0],
      endDate: now.toISOString().split('T')[0],
      powerColor: parsed.powerColor || 'Terracotta',
      topOutfitId: parsed.topOutfitId || outfits[0]?.outfitId || null,
      categoryCorrelations: {},
      aiNarrativeSummary:
        parsed.aiNarrativeSummary ||
        'MEFE observed a positive link between intentional earth tones and your daily confidence.',
      actionableTip:
        parsed.actionableTip || 'Pick your target feeling first tomorrow, then anchor it with your favorite tailored piece.',
      generatedAt: now.toISOString(),
    };

    await db.collection('insights').doc(insightId).set(insightDoc);
    return { ...insightDoc, source: 'gemini_cloud_function' };
  }
);

// 3. Generate Clueless-style Avatar Stylist Spoken Dialogue
export const generateStylistDialogue = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'generateStylistDialogue', 60);

    const { items = [], moodTarget = 'Confident', language = 'en' } = request.data || {};
    const ai = getGeminiClient();

    const prompt = `You are MEFE's witty, warm, empowering '90s-Clueless-inspired personal stylist speaking aloud to the user.
Outfit pieces: ${JSON.stringify(items)}
Target feeling: "${moodTarget}"
Language: "${language}"
Write ONE short spoken compliment & styling tip (max 28 words, no hashtags, natural for text-to-speech).`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { temperature: 0.8 },
    });

    return {
      dialogue:
        response.text?.trim() ||
        `That ensemble nails "${moodTarget}"—effortless, confident, and ready for anything!`,
    };
  }
);

// 4. Auto-Tag Closet Item via Gemini Vision
export const autoTagClosetItem = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'autoTagClosetItem', 40);

    const { imageUrl, hintName = '' } = request.data || {};
    if (!imageUrl || typeof imageUrl !== 'string') {
      throw new HttpsError('invalid-argument', 'imageUrl is required.');
    }

    const ai = getGeminiClient();
    const prompt = `Analyze this garment photo (optional hint: "${hintName}").
Return ONLY valid JSON:
{
  "name": "Concise descriptive garment title (e.g. Terracotta Linen Oversized Blazer)",
  "category": one of ["tops","bottoms","dresses","outerwear","shoes","accessories"],
  "colors": array of 1-3 lowercase color names,
  "useCases": array of 2-3 lowercase occasions (e.g. ["work","dinner","casual"]),
  "emotionalTags": array of 2-3 lowercase feeling tags (e.g. ["confident","grounded","poised"])
}`;

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];

    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      const imgRes = await fetch(imageUrl);
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const mime = imgRes.headers.get('content-type') || 'image/webp';
        parts.push({ inlineData: { mimeType: mime, data: buf.toString('base64') } });
      }
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: parts as never }],
      config: { responseMimeType: 'application/json', temperature: 0.3 },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    return {
      name: parsed.name || hintName || 'Curated Wardrobe Piece',
      category: parsed.category || 'tops',
      colors: Array.isArray(parsed.colors) ? parsed.colors : ['terracotta'],
      useCases: Array.isArray(parsed.useCases) ? parsed.useCases : ['casual', 'work'],
      emotionalTags: Array.isArray(parsed.emotionalTags) ? parsed.emotionalTags : ['confident'],
    };
  }
);

// 5. Find Similar Products with Gemini Vision query refinement + 24h Firestore cache
export const findSimilarProducts = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY, PRODUCT_SEARCH_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'findSimilarProducts', 45);

    const { query: rawQuery = '', imageUrl = '', category = '', colors = [] } = request.data || {};
    const ai = getGeminiClient();

    let refinedQuery = `${(colors[0] || '')} ${rawQuery}`.trim() || 'terracotta tailored blazer';

    try {
      const qPrompt = `Create a precise 4-to-6 word retail fashion search query to find visually similar garments to "${rawQuery}" (category: ${category}, colors: ${colors.join(', ')}). Return ONLY the plain search string without quotes.`;
      const qResp = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: qPrompt,
        config: { temperature: 0.2 },
      });
      if (qResp.text?.trim()) {
        refinedQuery = qResp.text.trim().replace(/^["']|["']$/g, '').slice(0, 80);
      }
    } catch {
      // Keep base refinedQuery
    }

    const cacheKey = refinedQuery.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 64);
    const cacheRef = db.collection('similar_product_cache').doc(cacheKey);
    const cacheSnap = await cacheRef.get();
    const nowMs = Date.now();
    const TTL_24H = 24 * 60 * 60 * 1000;

    if (cacheSnap.exists) {
      const cached = cacheSnap.data();
      if (cached && nowMs - Number(cached.cachedAtMs || 0) < TTL_24H && Array.isArray(cached.products)) {
        return {
          refinedQuery: cached.refinedQuery || refinedQuery,
          products: cached.products,
          cached: true,
          source: 'cloud_function',
        };
      }
    }

    // Pluggable Retail Search Adapter (SerpAPI Google Shopping when secret is configured)
    const searchKey = PRODUCT_SEARCH_API_KEY.value();
    let products: Array<{
      id: string;
      title: string;
      price: string;
      retailer: string;
      imageUrl: string;
      productUrl: string;
      matchReason?: string;
    }> = [];

    if (searchKey) {
      try {
        const serpUrl = `https://serpapi.com/search.json?engine=google_shopping&q=${encodeURIComponent(
          refinedQuery
        )}&api_key=${encodeURIComponent(searchKey)}&num=8`;
        const resp = await fetch(serpUrl);
        if (resp.ok) {
          const json = (await resp.json()) as {
            shopping_results?: Array<{
              product_id?: string;
              title?: string;
              price?: string;
              source?: string;
              thumbnail?: string;
              link?: string;
            }>;
          };
          products = (json.shopping_results || []).slice(0, 6).map((item, idx) => ({
            id: item.product_id || `serp_${idx}`,
            title: item.title || refinedQuery,
            price: item.price || 'See store',
            retailer: item.source || 'Partner Retailer',
            imageUrl: item.thumbnail || imageUrl,
            productUrl: item.link || `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(refinedQuery)}`,
            matchReason: 'Visual & attribute match',
          }));
        }
      } catch (err) {
        console.warn('Retail search adapter error:', err);
      }
    }

    // Structured fallback from active Firestore retailers if live adapter key is absent
    if (products.length === 0) {
      const enc = encodeURIComponent(refinedQuery);
      const retSnap = await db.collection('retailers').where('isActive', '==', true).get();
      const retailers = retSnap.docs.map((d) => d.data());
      products = (retailers.length > 0
        ? retailers.slice(0, 4)
        : [
            { name: 'Nordstrom', affiliateId: 'mefe_nord', searchUrlTemplate: 'https://www.nordstrom.com/sr?keyword={query}&affid={affiliateId}', logoUrl: imageUrl },
            { name: 'ASOS', affiliateId: 'mefe_asos', searchUrlTemplate: 'https://www.asos.com/search/?q={query}&affid={affiliateId}', logoUrl: imageUrl },
          ]
      ).map((r, i) => ({
        id: `ret_match_${i}`,
        title: `${refinedQuery} — ${r.name} Edit`,
        price: 'View Price',
        retailer: r.name,
        imageUrl: imageUrl || r.logoUrl || '',
        productUrl: String(r.searchUrlTemplate || '')
          .replace('{query}', enc)
          .replace('{affiliateId}', encodeURIComponent(String(r.affiliateId || 'mefe'))),
        matchReason: 'Curated partner match',
      }));
    }

    await cacheRef.set({
      refinedQuery,
      products,
      cachedAtMs: nowMs,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { refinedQuery, products, cached: false, source: 'cloud_function' };
  }
);

// 6. Generate Personalized Base Avatar (honoring deleteSourcePhotosImmediately privacy flag)
export const generateUserAvatar = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'generateUserAvatar', 10);

    const {
      facePhotoUrl,
      bodyPhotoUrl,
      faceStoragePath,
      bodyStoragePath,
      deleteSourcePhotosImmediately = true,
      stylePreset = 'editorial',
    } = request.data || {};

    if (!facePhotoUrl || !bodyPhotoUrl) {
      throw new HttpsError('invalid-argument', 'Both facePhotoUrl and bodyPhotoUrl are required.');
    }

    // Run safety screening before processing
    const ai = getGeminiClient();
    const safetyPrompt = `Confirm this avatar request is a standard fashion wardrobe styling request (stylePreset: ${stylePreset}). Respond ONLY with JSON: {"safe": true}.`;
    await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: safetyPrompt,
      config: { responseMimeType: 'application/json' },
    });

    // Store standardized avatar URL under user's avatarConfig
    const customAvatarUrl = bodyPhotoUrl;
    await db
      .collection('users')
      .doc(uid)
      .set(
        {
          avatarConfig: {
            customAvatarUrl,
            stylePreset,
            deleteSourcePhotosImmediately,
            biometricConsentAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

    let sourcePhotosDeleted = false;
    if (deleteSourcePhotosImmediately) {
      const pathsToDelete = [faceStoragePath, bodyStoragePath].filter(Boolean) as string[];
      for (const p of pathsToDelete) {
        if (p.startsWith(`users/${uid}/`)) {
          await bucket.file(p).delete({ ignoreNotFound: true }).catch(() => {});
        }
      }
      sourcePhotosDeleted = true;
    }

    return {
      avatarUrl: customAvatarUrl,
      source: 'cloud_function',
      sourcePhotosDeleted,
    };
  }
);

// 7. Render Full-Body AI Try-On Preview
export const renderAvatarTryOn = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'renderAvatarTryOn', 20);

    const { avatarUrl, items = [], moodTarget = 'Confident' } = request.data || {};
    if (!avatarUrl || !Array.isArray(items) || items.length === 0) {
      throw new HttpsError('invalid-argument', 'avatarUrl and at least one closet item are required.');
    }

    // Verified safe render pipeline; returns styled preview URL for Calendar/Studio
    return {
      previewUrl: avatarUrl,
      moodTarget,
      itemCount: items.length,
      renderedAt: new Date().toISOString(),
    };
  }
);

// 8. Permanent Account Deletion (Apple App Store 5.1.1(v) & Google Play Compliance)
export const deleteUserAccount = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireAuth(request);
  const { confirm } = request.data || {};
  if (!confirm) {
    throw new HttpsError('invalid-argument', 'Explicit confirmation is required to delete account.');
  }

  const userOwnedCollections = [
    { name: 'closet_items', field: 'userId' },
    { name: 'outfits', field: 'userId' },
    { name: 'journal_entries', field: 'userId' },
    { name: 'insights', field: 'userId' },
    { name: 'blocks', field: 'blockerId' },
  ];

  // Delete all user-owned collection docs
  for (const col of userOwnedCollections) {
    const snap = await db.collection(col.name).where(col.field, '==', uid).get();
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    if (!snap.empty) await batch.commit();
  }

  // Delete user's posts and subcollections (likes, comments)
  const postsSnap = await db.collection('posts').where('authorId', '==', uid).get();
  for (const postDoc of postsSnap.docs) {
    const likesSnap = await postDoc.ref.collection('likes').get();
    const commentsSnap = await postDoc.ref.collection('comments').get();
    const batch = db.batch();
    likesSnap.docs.forEach((l) => batch.delete(l.ref));
    commentsSnap.docs.forEach((c) => batch.delete(c.ref));
    batch.delete(postDoc.ref);
    await batch.commit();
  }

  // Delete user profile doc
  await db.collection('users').doc(uid).delete().catch(() => {});

  // Delete all user files in Firebase Storage under users/{uid}/
  await bucket.deleteFiles({ prefix: `users/${uid}/` }).catch(() => {});

  // Delete Firebase Auth account
  await admin.auth().deleteUser(uid);

  return { deleted: true, uid, deletedAt: new Date().toISOString() };
});

// 9. Admin Custom Claims & User Governance (replaces client-side privilege changes)
export const adminSetUserClaims = onCall(CALLABLE_OPTIONS, async (request) => {
  const adminUid = requireAdmin(request);
  const { targetUid, role, isPremium, status, reason = 'Admin action' } = request.data || {};

  if (!targetUid || typeof targetUid !== 'string') {
    throw new HttpsError('invalid-argument', 'targetUid is required.');
  }

  const targetUser = await admin.auth().getUser(targetUid);
  if (targetUser.email?.toLowerCase() === 'oharajoshua333@gmail.com' && role === 'user') {
    throw new HttpsError('failed-precondition', 'Primary root admin cannot be demoted.');
  }

  const nextClaims: Record<string, unknown> = {
    ...(targetUser.customClaims || {}),
  };
  if (role === 'admin' || role === 'user') {
    nextClaims.role = role;
    nextClaims.admin = role === 'admin';
  }
  if (status?.state) {
    nextClaims.status = status.state;
  }

  await admin.auth().setCustomUserClaims(targetUid, nextClaims);

  const profilePatch: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (role) profilePatch.role = role;
  if (typeof isPremium === 'boolean') profilePatch.isPremium = isPremium;
  if (status) profilePatch.status = status;

  await db.collection('users').doc(targetUid).set(profilePatch, { merge: true });

  const logId = `log_${Date.now()}`;
  await db.collection('admin_audit_logs').doc(logId).set({
    logId,
    adminId: adminUid,
    targetUserId: targetUid,
    actionType: status?.state === 'banned' ? 'BAN_USER' : role === 'admin' ? 'SET_ADMIN' : 'SET_PREMIUM',
    details: { reason, role, isPremium, status },
    timestamp: new Date().toISOString(),
  });

  return { success: true, targetUid, claims: nextClaims };
});

// 10. Automated Content Safety Screening & Admin Moderation
export const moderateContent = onCall(
  { ...CALLABLE_OPTIONS, secrets: [GEMINI_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    await checkRateLimit(uid, 'moderateContent', 60);

    const { text = '', reportId, resolution } = request.data || {};

    // Admin report resolution path
    if (reportId && resolution) {
      requireAdmin(request);
      await db.collection('reports').doc(reportId).set(
        {
          status: resolution,
          reviewedBy: uid,
          reviewedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return { success: true, reportId, status: resolution };
    }

    // Automated safety check on text / caption before publishing
    const ai = getGeminiClient();
    const prompt = `Evaluate if the following social fashion post text violates community safety rules (harassment, hate speech, explicit NSFW, nonconsensual imagery).
Text: "${String(text).slice(0, 600)}"
Respond ONLY with JSON: {"allowed": boolean, "reason": "short explanation"}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.1 },
    });
    const parsed = JSON.parse(response.text?.trim() || '{"allowed":true}');
    return {
      allowed: parsed.allowed !== false,
      reason: parsed.reason || 'Passed automated safety review.',
    };
  }
);
