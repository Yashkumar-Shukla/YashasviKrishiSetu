// In-app notifications: users/{uid}/notifications/{id}. Written only by Cloud Functions (see firestore.rules).
// Each message is stored in English and Hindi; the website/app shows the user's language.
const MESSAGES = {
  poolInvite: (p) => ({
    title: 'Pool invitation', body: `You are invited to pool ${p.crop} (grade ${p.grade}) in lot ${p.lotId}. Please agree or decline.`,
    titleHi: 'पूल का निमंत्रण', bodyHi: `लॉट ${p.lotId} में ${p.crop} (ग्रेड ${p.grade}) पूल करने का निमंत्रण। कृपया हाँ या ना करें।`,
  }),
  lotOpen: (p) => ({
    title: 'Pool is open for bids', body: `All farmers agreed. Lot ${p.lotId} is now open to buyers.`,
    titleHi: 'पूल बोली के लिए खुला', bodyHi: `सभी किसान सहमत हैं। लॉट ${p.lotId} अब खरीदारों के लिए खुला है।`,
  }),
  newBid: (p) => ({
    title: 'New bid received', body: `₹${p.price}/qtl for ${p.qty} qtl on lot ${p.lotId}.`,
    titleHi: 'नई बोली मिली', bodyHi: `लॉट ${p.lotId} पर ${p.qty} क्विंटल के लिए ₹${p.price}/क्विंटल।`,
  }),
  dealFarmer: (p) => ({
    title: 'Deal confirmed', body: `Lot ${p.lotId} sold at ₹${p.price}/qtl. See your settlement.`,
    titleHi: 'सौदा पक्का', bodyHi: `लॉट ${p.lotId} ₹${p.price}/क्विंटल पर बिका। अपना हिसाब देखें।`,
  }),
  dealBuyer: (p) => ({
    title: 'Your bid was accepted', body: `Lot ${p.lotId}: ₹${p.price}/qtl for ${p.qty} qtl. Farmer details are now visible.`,
    titleHi: 'आपकी बोली स्वीकार हुई', bodyHi: `लॉट ${p.lotId}: ${p.qty} क्विंटल ₹${p.price}/क्विंटल पर। किसानों की जानकारी अब दिखेगी।`,
  }),
  lotStatus: (p) => ({
    title: 'Deal update', body: `Lot ${p.lotId} is now: ${p.status}.`,
    titleHi: 'सौदे की जानकारी', bodyHi: `लॉट ${p.lotId} की स्थिति: ${p.status}।`,
  }),
  paid: (p) => ({
    title: 'Payment marked as paid', body: `₹${p.amount} for lot ${p.lotId} has been marked paid.`,
    titleHi: 'भुगतान हो गया', bodyHi: `लॉट ${p.lotId} के ₹${p.amount} का भुगतान दर्ज हुआ।`,
  }),
  verified: (p) => ({
    title: p.verified ? 'Produce lab verified' : 'Lab verification removed', body: `${p.crop} (${p.qty} qtl): ${p.note || ''}`.trim(),
    titleHi: p.verified ? 'फसल लैब से प्रमाणित' : 'लैब प्रमाण हटाया गया', bodyHi: `${p.crop} (${p.qty} क्विंटल): ${p.note || ''}`.trim(),
  }),
};

/** Adds a notification to each uid (skips seeded sample farmers without accounts). Never throws. */
async function notify(db, FieldValue, uids, type, params, link) {
  const make = MESSAGES[type];
  if (!make) return;
  const msg = make(params);
  const list = [...new Set((uids || []).filter((u) => typeof u === 'string' && u))];
  try {
    const batch = db.batch();
    for (const uid of list) {
      batch.set(db.collection('users').doc(uid).collection('notifications').doc(), {
        ...msg, type, link: link || null, read: false, createdAt: FieldValue.serverTimestamp(),
      });
    }
    if (list.length) await batch.commit();
  } catch (e) {
    console.warn('notify failed', type, e.message);
  }
}

module.exports = { notify, MESSAGES };
