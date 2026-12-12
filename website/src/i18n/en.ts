// English strings. Keys are grouped by screen. Hindi is in hi.ts (same keys; a test checks both are complete).
export const en: Record<string, string> = {
  'a11y.skip': 'Skip to main content',

  // navigation
  'nav.about': 'About', 'nav.account': 'Account', 'nav.admin': 'Admin', 'nav.agent': 'Quality agent', 'nav.app': 'App navigation',
  'nav.contact': 'Contact', 'nav.dashboard': 'My dashboard', 'nav.deals': 'My deals', 'nav.export': 'Export vs mandi', 'nav.farming': 'Farming',
  'nav.home': 'Home', 'nav.how': 'How it works', 'nav.login': 'Login / Register', 'nav.logout': 'Logout', 'nav.main': 'Main', 'nav.mandi': 'Mandi Bhav',
  'nav.marketplace': 'Marketplace', 'nav.menu': 'Menu', 'nav.myPools': 'My pools', 'nav.nearby': 'Nearby', 'nav.notifications': 'Notifications',
  'nav.partners': 'Testing & logistics', 'nav.platform': 'Platform', 'nav.privacy': 'Privacy policy', 'nav.produce': 'My produce', 'nav.profile': 'Profile',
  'nav.requirements': 'Buyer requirements', 'nav.settlements': 'Settlements', 'nav.terms': 'Terms of use', 'nav.trading': 'Trading',

  'footer.company': 'Company', 'footer.legal': 'Legal', 'footer.platform': 'Platform',
  'footer.tagline': 'A bridge between India’s farmers and the buyers and exporters who need their produce. Fair prices, pooled strength, transparent deals.',
  'footer.data': 'Mandi prices: Agmarknet / data.gov.in (Government of India).',

  'role.farmer': 'Farmer', 'role.buyer': 'Buyer', 'role.exporter': 'Exporter', 'role.agent': 'Quality agent', 'role.admin': 'Admin',

  // common
  'common.actions': 'Actions', 'common.all': 'All', 'common.back': 'Back', 'common.cancel': 'Cancel', 'common.demoData': 'Demo data', 'common.edit': 'Edit',
  'common.loading': 'Loading…', 'common.open': 'Open', 'common.optional': 'optional', 'common.remove': 'Remove', 'common.retry': 'Try again',
  'common.sample': 'Sample', 'common.save': 'Save', 'common.viewAll': 'View all',
  'common.notConfigured': 'The website is not connected to the database yet (Firebase settings missing). Ask the administrator to add them.',

  // errors
  'err.title': 'Something went wrong', 'err.generic': 'Something went wrong. Please try again.', 'err.agree': 'Please accept the terms to continue.',
  'err.captcha': 'Security check failed. Please reload the page and try again.', 'err.crops': 'Choose at least one crop.', 'err.email': 'Enter a valid email address.',
  'err.latlng': 'Enter a valid location inside India.', 'err.login': 'Please log in again.', 'err.mobile': 'Enter a valid 10-digit Indian mobile number.',
  'err.name': 'Enter a name (2–80 letters).', 'err.network': 'No internet connection. Check your network and try again.', 'err.number': 'Enter a number.',
  'err.otp': 'Enter the 6-digit OTP.', 'err.otpExpired': 'The OTP has expired. Please request a new one.', 'err.otpWrong': 'Wrong OTP. Please check and try again.',
  'err.permission': 'You don’t have permission to do this.', 'err.range': 'This value is out of the allowed range.', 'err.required': 'This field is required.',
  'err.shortMessage': 'Please write at least 10 characters.', 'err.tooLong': 'Too long.', 'err.tooMany': 'Too many attempts. Please wait a few minutes and try again.',

  'guard.title': 'Not available for your account', 'guard.body': 'This page is for a different type of user.',

  // SEO
  'seo.home.title': 'YashasviKrishiSetu — Farm pooling, live mandi bhav & direct buyers',
  'seo.home.desc': 'YashasviKrishiSetu connects farmers directly to buyers and exporters: pool produce with nearby farmers, compare live mandi prices with net price after transport, and find testing centres, collection centres and logistics near you.',
  'seo.mandi.title': 'Live Mandi Bhav — net price after transport', 'seo.mandi.desc': 'Today’s mandi prices for wheat, paddy, mustard, gram, maize, soybean and more across India, with net price after transport from your location, 30-day trend and mandi-to-mandi correlation.',
  'seo.how.title': 'How YashasviKrishiSetu works', 'seo.how.desc': 'Step by step: how farmers pool produce, how buyers and exporters bid, and how deals and settlements work.',
  'seo.about.title': 'About us', 'seo.about.desc': 'Our mission: fair prices for Indian farmers through pooling, transparency and direct market access.',
  'seo.contact.title': 'Contact us', 'seo.contact.desc': 'Talk to YashasviKrishiSetu — farmers, buyers, exporters, testing labs, logistics partners and investors.',
  'seo.app': 'YashasviKrishiSetu',

  // home
  'home.eyebrow': 'Farm to buyer · Farm to export', 'home.title': 'Together, farmers get a better price.',
  'home.lead': 'Pool your harvest with nearby farmers, sell directly to verified buyers and exporters, and see what every mandi pays after transport — in Hindi or English.',
  'home.ctaFarmer': 'I am a farmer', 'home.ctaBuyer': 'I am a buyer / exporter',
  'home.trust1': 'Transparent 1.5% platform fee', 'home.trust2': 'Farmer details private until the deal', 'home.trust3': 'Government mandi data',
  'home.logoAlt': 'YashasviKrishiSetu seal — farmer in a field with a bridge at sunrise',
  'home.problemEyebrow': 'Why YashasviKrishiSetu', 'home.problemTitle': 'Small farms, big market power',
  'home.problemBody': 'One small farmer has too little to interest a big buyer, pays heavy commissions and rarely knows which mandi really pays best. We fix that.',
  'home.f.pool.t': 'Pool with nearby farmers', 'home.f.pool.d': 'Your GPS location finds farmers near you growing the same crop and grade. Together you form a lot big enough for mills and exporters.',
  'home.f.mandi.t': 'Live mandi bhav', 'home.f.mandi.d': 'Prices from mandis across India, updated several times a day, ranked by what you actually get after transport.',
  'home.f.nearby.t': 'Testing, collection & trucks near you', 'home.f.nearby.d': 'Find quality labs, collection centres and logistics providers with distance, phone and directions.',
  'home.f.quality.t': 'Quality you can prove', 'home.f.quality.d': 'Grades are checked by testing centres and marked lab-verified, so buyers bid with confidence.',
  'home.f.fair.t': 'Fair, open bidding', 'home.f.fair.d': 'Buyers compete on your pooled lot. You see every bid and decide. Settlement shows every rupee.',
  'home.f.export.t': 'Export opportunities', 'home.f.export.d': 'Exporters compare export prices with local mandis and source directly from farmer pools.',
  'home.liveEyebrow': 'Live from Agmarknet', 'home.liveTitle': 'Today’s mandi snapshot', 'home.liveBody': 'Average price across reporting mandis and the highest-paying mandi for key crops.',
  'home.allPrices': 'See all crops and mandis',
  'home.whoEyebrow': 'Who it is for', 'home.whoTitle': 'One platform, three ways to grow',
  'home.who.farmer.t': 'Farmers', 'home.who.farmer.1': 'List produce in two minutes', 'home.who.farmer.2': 'Pool with nearby farmers and get bulk prices', 'home.who.farmer.3': 'Know the best mandi after transport',
  'home.who.buyer.t': 'Buyers & processors', 'home.who.buyer.1': 'Source graded lots directly from farmer pools', 'home.who.buyer.2': 'Post your requirements', 'home.who.buyer.3': 'Transparent settlement and logistics',
  'home.who.exporter.t': 'Exporters', 'home.who.exporter.1': 'Consistent quality in export volumes', 'home.who.exporter.2': 'Export price vs mandi comparison', 'home.who.exporter.3': 'Traceable, lab-verified produce',
  'home.getStarted': 'Get started',
  'home.howEyebrow': 'Simple steps', 'home.howTitle': 'From your field to the best buyer',
  'home.step1.t': 'Register with your mobile', 'home.step1.d': 'OTP login. No passwords. Hindi or English.',
  'home.step2.t': 'List your produce', 'home.step2.d': 'Crop, quantity, grade and your location.',
  'home.step3.t': 'Pool with nearby farmers', 'home.step3.d': 'Invite farmers with the same crop and grade. Everyone agrees before the lot opens.',
  'home.step4.t': 'Accept the best bid', 'home.step4.d': 'Buyers and exporters bid. You accept, and the settlement shows each farmer’s share.',
  'home.learnMore': 'Learn more',
  'home.feesTitle': 'Simple, transparent charges', 'home.feesBody': 'These charges are shown before every deal. No hidden deductions.',
  'home.feesNote': 'Current values set by YashasviKrishiSetu. Transport is an estimate used for net mandi prices.',
  'home.ctaTitle': 'Ready to sell smarter?', 'home.ctaBody': 'Join as a farmer, buyer or exporter — it takes two minutes.', 'home.ctaJoin': 'Join now', 'home.ctaPartner': 'Partner with us',

  'fees.platform': 'Platform fee', 'fees.logistics': 'Logistics (loading, weighing, local transport)', 'fees.transport': 'Transport estimate',

  // how it works
  'how.title': 'How YashasviKrishiSetu works', 'how.lead': 'Clear steps for farmers, buyers and exporters. Every important action is checked on our server, and farmers always give consent.',
  'how.farmer.title': 'For farmers',
  'how.farmer.1.t': 'Login with OTP and register', 'how.farmer.1.d': 'Choose “Farmer”, add your village, land and crops. You get a farmer ID like YKS-F-123456.',
  'how.farmer.2.t': 'Share your location', 'how.farmer.2.d': 'Allow GPS once. We use it to find nearby farmers, centres and mandis. Others only see an approximate location (~1 km).',
  'how.farmer.3.t': 'List your produce', 'how.farmer.3.d': 'Crop, variety, quantity, moisture and grade (A/B/C). A testing centre can verify the grade.',
  'how.farmer.4.t': 'Create or join a pool', 'how.farmer.4.d': 'Select nearby farmers with the same crop and grade. Each invited farmer must agree; then the lot opens to buyers for 3 days.',
  'how.farmer.5.t': 'Review bids and accept', 'how.farmer.5.d': 'See every bid. Any pool member can accept a valid bid after seeing the settlement preview.',
  'how.farmer.6.t': 'Delivery and payment', 'how.farmer.6.d': 'Produce goes to the collection centre, then to the buyer. Your share is calculated by quantity and its payment status is tracked.',
  'how.buyer.title': 'For buyers and processors',
  'how.buyer.1.t': 'Register your business', 'how.buyer.1.d': 'Login with OTP, choose “Buyer” and add your organisation.',
  'how.buyer.2.t': 'Browse open lots', 'how.buyer.2.d': 'Filter by crop, grade and region. Farmer identities stay private until a deal.',
  'how.buyer.3.t': 'Place a bid', 'how.buyer.3.d': 'Price per quintal, quantity (up to the lot size) and validity of 1–15 days. Bids are validated on the server.',
  'how.buyer.4.t': 'Deal confirmed', 'how.buyer.4.d': 'When farmers accept, you see the farmer list and the settlement statement.',
  'how.buyer.5.t': 'Post requirements', 'how.buyer.5.d': 'Tell farmers what you need — crop, grade, quantity, delivery location, target price.',
  'how.exporter.title': 'For exporters',
  'how.exporter.1.t': 'Everything buyers can do', 'how.exporter.1.d': 'Bid on pooled lots and post requirements.',
  'how.exporter.2.t': 'Export vs mandi comparison', 'how.exporter.2.d': 'Compare FOB export prices with the best nearby mandi net price.',
  'how.exporter.3.t': 'Lab-verified quality', 'how.exporter.3.d': 'Prefer lots whose produce has been verified by a testing centre.',
  'how.exporter.4.t': 'Consistent volumes', 'how.exporter.4.d': 'Pools aggregate many small farms into export-sized lots.',
  'how.trustTitle': 'Trust and safety',
  'how.trust.1': 'Login with one-time passwords; we never store passwords.', 'how.trust.2': 'Pool creation, bidding and deals run on the server with strict checks.',
  'how.trust.3': 'Buyers never see farmer names or phone numbers before a deal.', 'how.trust.4': 'Charges are shown before every action and are the same for everyone.',

  // about
  'about.title': 'A bridge for India’s farmers', 'about.lead': '“Krishi Setu” means a bridge for agriculture. We connect small farmers to the markets that pay fairly.',
  'about.missionTitle': 'Our mission', 'about.mission': 'Help small and marginal farmers earn more by pooling their produce, knowing true market prices and selling directly to buyers and exporters — with full transparency.',
  'about.logoTitle': 'Our seal', 'about.logo': 'Our seal shows a farmer standing in golden fields, a bridge at sunrise and wheat on both sides — prosperity (यशस्वी) through connection (सेतु).',
  'about.valuesTitle': 'What we stand for',
  'about.value.1': 'Farmers first: farmers decide, farmers consent.', 'about.value.2': 'Transparency: every charge and every bid visible.',
  'about.value.3': 'Privacy: personal data protected and never sold.', 'about.value.4': 'Simplicity: works in Hindi and English, on any phone.',

  // contact
  'contact.title': 'Talk to us', 'contact.lead': 'Farmer, buyer, exporter, testing lab, transporter or investor — we would love to hear from you.',
  'contact.why.1': 'Become a collection-centre or testing-lab partner', 'contact.why.2': 'Bulk sourcing for mills and exporters', 'contact.why.3': 'Investment and partnership enquiries',
  'contact.iam': 'I am a', 'contact.message': 'Your message', 'contact.send': 'Send message',
  'contact.privacy': 'We use these details only to reply to you.', 'contact.thanks': 'Thank you! Your message has been received.', 'contact.thanksBody': 'Our team will call or write to you within 2 working days.',
  'contact.role.farmer': 'Farmer', 'contact.role.buyer': 'Buyer / processor', 'contact.role.exporter': 'Exporter', 'contact.role.partner': 'Lab / centre / logistics partner', 'contact.role.investor': 'Investor', 'contact.role.other': 'Other',

  'legal.review': 'Template — to be reviewed by a lawyer before public launch. Last updated December 2026.',
  'nf.title': 'Page not found', 'nf.body': 'The page you are looking for doesn’t exist or has moved.', 'nf.home': 'Go to home page',

  // forms
  'form.crop': 'Crop', 'form.crops': 'Crops you grow', 'form.district': 'District', 'form.email': 'Email', 'form.expectedPrice': 'Expected price (₹/qtl)',
  'form.fullName': 'Full name', 'form.grade': 'Grade', 'form.harvestYear': 'Harvest year', 'form.land': 'Land (acres)', 'form.mobile': 'Mobile number',
  'form.moisture': 'Moisture %', 'form.moistureShort': 'moisture', 'form.name': 'Name', 'form.orgName': 'Organisation / firm name', 'form.quantity': 'Quantity',
  'form.quantityQtl': 'Quantity (quintal)', 'form.select': 'Select…', 'form.state': 'State', 'form.variety': 'Variety', 'form.village': 'Village / town',

  // location
  'loc.default': 'Default location (Karnal) — share yours for accurate results', 'loc.denied': 'Location permission was denied. Allow location for this site in your browser settings.',
  'loc.gps': 'Your current location', 'loc.locating': 'Finding your location…', 'loc.outside': 'Your location seems to be outside India. Using the default location.',
  'loc.profile': 'Your saved location', 'loc.saved': 'Location saved', 'loc.unavailable': 'Could not get your location. Try again outdoors or check GPS.',
  'loc.update': 'Update location', 'loc.useMy': 'Use my location',

  // login
  'login.title': 'Login or register', 'login.sub': 'Enter your mobile number. We’ll send a one-time password (OTP).',
  'login.hint': 'New users are registered automatically after OTP.', 'login.send': 'Send OTP', 'login.otp': '6-digit OTP', 'login.verify': 'Verify & continue',
  'login.otpSent': 'OTP sent to {mobile}', 'login.change': 'Change number', 'login.resend': 'Resend OTP', 'login.resendIn': 'Resend in {s}s',
  'login.agree': 'By continuing you agree to our', 'login.emulator': 'Test mode: connected to local emulators. Use a test number; the OTP is shown in the emulator log.',

  // onboarding
  'onb.title': 'Complete your registration', 'onb.sub': 'This takes about a minute. You can edit it later.', 'onb.iam': 'I am a',
  'onb.roleHint.farmer': 'Sell produce, pool with neighbours', 'onb.roleHint.buyer': 'Mill, trader or processor', 'onb.roleHint.exporter': 'Export house sourcing produce',
  'onb.roleOnce': 'Your role can’t be changed later by yourself. Contact us if you chose wrongly.',
  'onb.location': 'Your farm / business location', 'onb.locationHelp': 'Used to find nearby farmers, centres and mandis. Others see only ~1 km approximate location.',
  'onb.consentPooling': 'Show my first name, approximate location and produce summary to nearby farmers so they can invite me to pools.',
  'onb.agree': 'I agree to the', 'onb.submit': 'Create my account',

  // dashboard
  'dash.morning': 'Good morning', 'dash.afternoon': 'Good afternoon', 'dash.evening': 'Good evening',
  'dash.sub.farmer': 'Here is your farm business at a glance.', 'dash.sub.buyer': 'Fresh pooled lots from farmers are waiting for your bids.', 'dash.sub.exporter': 'Source export-quality lots directly from farmer pools.', 'dash.sub.agent': 'Verify produce quality for farmers.',
  'dash.noLocation': 'Share your location so we can show nearby farmers, centres and net mandi prices.',
  'dash.listed': 'Produce listed', 'dash.listings': '{n} listings', 'dash.activePools': 'Active pools', 'dash.awaiting': 'Needs your action', 'dash.awaitingHint': 'Consents and bids to review',
  'dash.earned': 'Paid to you', 'dash.earnedHint': '{due} still due from confirmed deals',
  'dash.addProduce': 'Add produce', 'dash.addProduceHint': 'List a new harvest', 'dash.findNearby': 'Find nearby', 'dash.findNearbyHint': 'Farmers, labs, centres, trucks',
  'dash.createPool': 'Create pool', 'dash.createPoolHint': 'Combine with neighbours', 'dash.checkPrices': 'Check mandi bhav', 'dash.checkPricesHint': 'Best net price today',
  'dash.actionNeeded': 'Needs your action', 'dash.allClear': 'All caught up', 'dash.allClearBody': 'No pool invitations or bids waiting for you right now.',
  'dash.consentNeeded': 'Your consent needed', 'dash.reviewBids': 'Bids to review',
  'dash.openLots': 'Open lots', 'dash.myBids': 'My active bids', 'dash.leading': '{n} leading', 'dash.dealsWon': 'Deals won', 'dash.myRequirements': 'My requirements',
  'dash.latestLots': 'Latest open lots', 'dash.recentDeals': 'Recent deals',
  'agent.verifyHint': 'Check grade and moisture, then mark produce lab-verified.',

  // produce
  'produce.sub': 'Your harvest listings. Listed produce can be pooled with nearby farmers.', 'produce.empty': 'No produce listed yet', 'produce.emptyBody': 'Add your harvest to start pooling and receiving bids.',
  'produce.status': 'Status', 'produce.added': 'Added', 'produce.added_ok': 'Produce added', 'produce.removed': 'Produce removed', 'produce.confirmRemove': 'Remove this listing?',
  'produce.labVerified': 'Lab verified', 'produce.selfDeclared': 'Self-declared', 'produce.gradeHint': 'A = best quality. A testing centre can verify it.',
  'produce.locWarn': 'Your location is not set — the produce will be placed at the default location. Tap “Use my location” first for accurate pooling.',
  'produce.visibility': 'Nearby farmers will see your first name, approximate location and this produce so they can invite you to a pool.',
  'produce.st.listed': 'Listed', 'produce.st.pooled': 'In a pool', 'produce.st.sold': 'Sold',

  // nearby
  'nearby.title': 'Nearby', 'nearby.sub': 'Farmers for pooling, testing centres, collection centres and logistics providers around you.',
  'nearby.radius': 'Within', 'nearby.found': '{n} found', 'nearby.none': 'Nothing found in this area', 'nearby.noneFarmer': 'No farmers with this crop/grade nearby yet. Try a bigger radius or another grade.',
  'nearby.nonePartner': 'No registered partners in this radius yet. Try a bigger radius or search Google Maps.', 'nearby.google': 'Also search Google Maps',
  'nearby.googleOff': 'Google Maps search is not enabled yet (the administrator needs to add a Maps API key).', 'nearby.googleNone': 'Google Maps found nothing more in this area.',
  'nearby.map': 'Map of nearby places', 'nearby.call': 'Call', 'nearby.directions': 'Directions', 'nearby.capacity': 'Capacity', 'nearby.estTransport': 'Est. transport to you',
  'nearby.select': 'Select {name} for pool', 'nearby.selected': '{n} farmers selected', 'nearby.sameCropGrade': 'pick one crop and grade',
  'nearby.defaultLoc': 'Showing results around Karnal. Tap “Use my location” to see what is near you.',
  'place.farmer': 'Farmers', 'place.testingCenter': 'Testing centres', 'place.collectionCenter': 'Collection centres', 'place.logistics': 'Logistics',

  // pools
  'pool.title': 'Create a pool', 'pool.sub': 'Combine your produce with nearby farmers growing the same crop and grade.',
  'pool.step1': 'Choose your produce', 'pool.yourProduce': 'Your listed produce', 'pool.noProduce': 'You have no listed produce',
  'pool.step2': 'Select nearby farmers ({crop}, grade {grade})', 'pool.noMatch': 'No matching farmers nearby', 'pool.noMatchBody': 'Try a bigger radius. Farmers appear here when they list the same crop and grade.',
  'pool.step3': 'Collection and region', 'pool.collection': 'Collection centre', 'pool.collectionHint': 'Where the pooled produce will be gathered', 'pool.decideLater': 'Decide later',
  'pool.region': 'Region shown to buyers', 'pool.regionHint': 'Buyers see only this, not farmer names', 'pool.summary': '{n} farmers · {qty}',
  'pool.consentNote': 'Invited farmers with accounts must agree before the lot opens for bids.', 'pool.create': 'Create pool',
  'pool.created': 'Pool {id} created', 'pool.needOwn': 'Choose your produce first.', 'pool.needOthers': 'Select at least one other farmer.',

  // lots
  'lots.poolsSub': 'Pools you created or joined.', 'lots.active': 'Active', 'lots.completed': 'Completed', 'lots.noPools': 'No pools yet',
  'lots.noPoolsBody': 'Find farmers near you with the same crop and create your first pool.', 'lots.marketSub': 'Pooled, graded lots directly from farmers. Farmer identities stay private until a deal.',
  'lots.openLots': 'Open lots', 'lots.myBids': 'My bids', 'lots.won': 'Won', 'lots.emptyOpen': 'No open lots right now', 'lots.emptyOpenBody': 'New lots appear as farmers pool their produce. Post a requirement so farmers know what you need.',
  'lots.sort.new': 'Newest', 'lots.sort.qty': 'Largest quantity', 'lots.sort.closing': 'Closing soon',
  'lot.status.forming': 'Waiting for consent', 'lot.status.open': 'Open for bids', 'lot.status.dealConfirmed': 'Deal confirmed', 'lot.status.inTransit': 'In transit', 'lot.status.settled': 'Settled', 'lot.status.cancelled': 'Cancelled',
  'lot.yourBids': 'Your bids', 'lot.noOwnBids': 'You have not bid on this pool yet.',
  'lot.othersPrivate': 'Other buyers’ bids are private. You can see the best price and the number of bids.',
  'settle.statementNote': 'This is a settlement statement: it shows who is owed what. It is not a payment. YashasviKrishiSetu does not move money; a share shows “Paid” only after the payment was made and recorded with a reference.',
  'settle.ref': 'Ref',
  'admin.settleNeedsPaid': 'Record every farmer payment first', 'admin.refRequired': 'Enter the payment reference (UTR / transaction id).',
  'admin.recordPayment': 'Record a payment', 'admin.recordPaymentBody': 'Only record this after {amount} for {lot} has actually reached the farmer.',
  'admin.payMethod': 'Paid by', 'admin.payRef': 'UTR / transaction reference', 'admin.confirmPaid': 'Record as paid',
  'admin.pay.bank': 'Bank transfer', 'admin.pay.upi': 'UPI', 'admin.pay.cheque': 'Cheque', 'admin.pay.cash': 'Cash', 'admin.pay.other': 'Other',
  'lot.total': 'Total', 'lot.farmers': 'Farmers', 'lot.bestBid': 'Best bid', 'lot.closesIn': 'closes in {h} h', 'lot.closed': 'bidding time over', 'lot.bids': '{n} bids',
  'lot.notFound': 'Lot not found', 'lot.progress': 'Lot progress', 'lot.consented': '{n} agreed', 'lot.closes': 'Bidding closes',
  'lot.formingInfo': 'This pool is waiting for all farmers to agree. It opens for bids after that.',
  'lot.quality': 'Quality', 'lot.members': 'Farmers in this pool', 'lot.namesHidden': 'Farmer names are shown to the winning buyer after the deal.',
  'lot.farmer': 'Farmer', 'lot.you': 'You', 'lot.consent': 'Agreed', 'lot.declined': 'Declined', 'lot.pending': 'Pending',
  'lot.bidsTitle': 'Bids', 'lot.noBids': 'No bids yet', 'lot.noBidsBody': 'Buyers have been able to see this lot since it opened.',
  'lot.buyer': 'Buyer', 'lot.price': 'Price / qtl', 'lot.validTill': 'Valid till', 'lot.expired': 'Expired', 'lot.accepted': 'Accepted', 'lot.otherBuyer': 'Another buyer',
  'lot.inviteTitle': 'You are invited to a pool', 'lot.inviteBody': '{crop}, grade {grade} — total {qty}. Agree to add your produce, or decline to leave.',
  'lot.agree': 'Agree and join', 'lot.decline': 'Decline', 'lot.consentGiven': 'Thank you — you agreed to join.', 'lot.consentDeclined': 'You left this pool.',

  // bids
  'bid.title': 'Place your bid', 'bid.price': 'Your price (₹ per quintal)', 'bid.quantity': 'Quantity (quintal)', 'bid.validity': 'Bid valid for',
  'bid.currentBest': 'Current best: {p}', 'bid.max': 'Maximum {q}', 'bid.days': '{n} days', 'bid.value': 'Total value', 'bid.submit': 'Submit bid', 'bid.placed': 'Bid placed',
  'bid.accept': 'Accept', 'bid.confirmTitle': 'Accept this bid?', 'bid.confirmBody': '{buyer} offers {price}/qtl for {qty}. Here is the settlement preview:',
  'bid.confirmNote': 'Once accepted, the deal is confirmed for all farmers in the pool and other bids close.', 'bid.confirm': 'Yes, accept bid', 'bid.acceptedToast': 'Deal confirmed!',

  // settlements
  'settle.title': 'Settlement statement', 'settle.sale': 'Sale value', 'settle.net': 'Net to farmers', 'settle.amount': 'Amount', 'settle.payment': 'Payment',
  'settle.paid': 'Paid', 'settle.pending': 'Pending', 'settle.subFarmer': 'Your share of every completed deal.', 'settle.subBuyer': 'Lots you have bought.',
  'settle.count': 'Deals', 'settle.purchased': 'Total purchases', 'settle.pendingPay': 'Payments pending', 'settle.empty': 'No deals yet',
  'settle.emptyBody': 'When a bid on your pool is accepted, the settlement appears here.', 'settle.lot': 'Lot', 'settle.yourShare': 'Your share', 'settle.date': 'Date',

  // requirements
  'req.subTrader': 'Tell farmers what you want to buy.', 'req.subFarmer': 'What buyers and exporters are looking for right now.', 'req.post': 'Post requirement',
  'req.empty': 'No requirements posted', 'req.emptyTrader': 'Post what you need so farmers can pool for you.', 'req.emptyFarmer': 'Check back soon — buyers post their needs here.',
  'req.target': 'Target price', 'req.negotiable': 'Negotiable', 'req.delivery': 'Delivery location', 'req.posted': 'Requirement posted', 'req.deleted': 'Requirement removed',
  'req.confirmDelete': 'Remove this requirement?', 'req.yours': 'Yours',

  // export
  'export.title': 'Export vs mandi', 'export.sub': 'Compare what export buyers pay (FOB) with the best nearby mandi, after costs.',
  'export.processing': 'Processing ₹/qtl', 'export.port': 'Port & handling ₹/qtl', 'export.margin': 'Exporter margin %', 'export.fxFallback': 'fallback rate',
  'export.domestic': 'Best nearby mandi', 'export.bestNet': 'Best net mandi price', 'export.exportSide': 'Export route', 'export.noPrices': 'No export prices for this crop yet',
  'export.noPricesBody': 'The administrator adds export FOB prices from APEDA, DGCIS or exporter quotes.', 'export.fobQtl': 'FOB in ₹ per quintal',
  'export.farmGate': 'Possible farm-gate value', 'export.moreThan': 'more than the best mandi', 'export.lessThan': 'less than the best mandi',
  'export.disclaimer': 'Indicative only. Check DGFT export policy, minimum export price and duties before committing. Export prices are entered by the administrator.',

  // mandi
  'mandi.title': 'Mandi Bhav', 'mandi.lead': 'Prices from mandis across India (Agmarknet), with the net price you get after transport from your location.',
  'mandi.within': 'Mandis within', 'mandi.allIndia': 'All India', 'mandi.sortBy': 'Sort by', 'mandi.sort.net': 'Best net price', 'mandi.sort.modal': 'Highest price',
  'mandi.sort.distance': 'Nearest', 'mandi.sort.name': 'Name', 'mandi.search': 'Search', 'mandi.transportAt': 'transport ₹{rate}/qtl/km',
  'mandi.noDataTitle': 'No price data yet', 'mandi.noDataBody': 'Prices are imported automatically from data.gov.in several times a day. If this stays empty, the administrator needs to finish the mandi price setup.',
  'mandi.noDataYet': 'Live prices will appear here once the daily import has run.', 'mandi.unavailable': 'Live prices are not available right now.',
  'mandi.source': 'Source: Agmarknet', 'mandi.asOf': 'as of {date}', 'mandi.daysOfData': '{n} days of data', 'mandi.bestNet': 'Best net price for you',
  'mandi.nearest': 'Nearest mandi', 'mandi.nationalAvg': 'National average', 'mandi.avgOf': 'average of {n} mandis', 'mandi.highest': 'Highest',
  'mandi.views': 'Views', 'mandi.tab.prices': 'Prices', 'mandi.tab.trend': '30-day trend', 'mandi.tab.correlation': 'Correlation',
  'mandi.col.mandi': 'Mandi', 'mandi.col.date': 'Date', 'mandi.col.modal': 'Modal price', 'mandi.col.range': 'Min–max', 'mandi.col.distance': 'Distance',
  'mandi.col.transport': 'Transport', 'mandi.col.net': 'Net to you', 'mandi.col.change': 'Change', 'mandi.col.corr': 'Correlation', 'mandi.col.strength': 'Strength',
  'mandi.col.spread': 'Avg. difference', 'mandi.col.days': 'Days',
  'mandi.noMatch': 'No mandis match', 'mandi.noMatchBody': 'Try “All India” or clear the search.',
  'mandi.netNote': 'Net price = modal price − transport (road distance ≈ 1.3 × straight distance × ₹{rate}/qtl/km). Prices are ₹ per quintal.',
  'mandi.trendTitle': '{crop}: average price across mandis', 'mandi.needMoreDays': 'Needs at least 4 days of data. History builds up automatically every day.',
  'mandi.corrTitle': 'Which mandis move together?', 'mandi.corrHelp': 'Correlation of daily price changes with the base mandi. Close to 1 = prices rise and fall together.',
  'mandi.baseMandi': 'Base mandi', 'mandi.heatTitle': 'Correlation between the most active mandis',
  'mandi.heat.together': 'move together', 'mandi.heat.none': 'unrelated', 'mandi.heat.opposite': 'move opposite',
  'corr.strong': 'Strong', 'corr.moderate': 'Moderate', 'corr.weak': 'Weak', 'corr.none': 'None', 'corr.na': 'Not enough data',

  // notifications
  'notif.empty': 'No notifications', 'notif.emptyBody': 'Pool invitations, bids and deal updates will appear here.', 'notif.markAll': 'Mark all as read', 'notif.markRead': 'Mark read',

  // profile
  'profile.id': 'ID', 'profile.role': 'Role', 'profile.language': 'Language', 'profile.saved': 'Profile saved', 'profile.noLoc': 'Not shared yet',
  'profile.deleteInfo': 'To download or delete your data, contact us:',

  // admin
  'admin.overview': 'Overview', 'admin.overviewSub': 'Platform activity at a glance.', 'admin.deals': 'Pools & deals', 'admin.produce': 'Quality verification',
  'admin.partners': 'Partners', 'admin.users': 'Users', 'admin.fees': 'Charges', 'admin.exportPrices': 'Export prices', 'admin.mandi': 'Mandi import', 'admin.enquiries': 'Enquiries',
  'admin.farmers': 'Farmers', 'admin.listedProduce': 'Produce listed', 'admin.unverified': '{n} not lab-verified', 'admin.liveLots': 'Live pools', 'admin.dealsCount': '{n} deals',
  'admin.gmv': 'Deal value (GMV)', 'admin.feeIncome': 'Platform fees ≈ {v}', 'admin.newEnquiries': '{n} new', 'admin.neverRun': 'Not run yet',
  'admin.dealsSub': 'Move deals through transit and settlement, and record payments.', 'admin.tabDeals': 'Deals in progress', 'admin.tabLive': 'Live pools',
  'admin.noLots': 'Nothing here', 'admin.markTransit': 'Mark in transit', 'admin.markSettled': 'Mark settled', 'admin.cancelLot': 'Cancel',
  'admin.confirmCancel': 'Cancel this pool? Farmers’ produce goes back to listed.', 'admin.lotUpdated': 'Lot updated', 'admin.markPaid': 'Mark paid', 'admin.paymentMarked': 'Payment recorded',
  'admin.produceSub': 'Mark produce as lab-verified after a testing centre checks it.', 'admin.pendingVerify': 'Pending', 'admin.nothingHere': 'Nothing here',
  'admin.verify': 'Verify', 'admin.unverify': 'Remove verification', 'admin.verifyNote': 'Note for the farmer (e.g. lab name, report number):', 'admin.verified': 'Saved',
  'admin.partnersSub': 'Testing centres, collection centres and logistics providers shown to users.', 'admin.addPartner': 'Add partner', 'admin.noPartners': 'No partners yet',
  'admin.noPartnersBody': 'Add your first partner, or load the sample set with the deploy workflow.', 'admin.address': 'Address', 'admin.phone': 'Phone', 'admin.services': 'Services',
  'admin.servicesHint': 'Comma separated, e.g. Moisture, Protein, Aflatoxin', 'admin.status': 'Status', 'admin.active': 'Active', 'admin.inactive': 'Hidden',
  'admin.confirmDelete': 'Delete “{name}”?', 'admin.deleted': 'Deleted', 'admin.saved': 'Saved', 'admin.useHere': 'Use my current location',
  'admin.usersCount': '{n} users', 'admin.place': 'Place', 'admin.joined': 'Joined', 'admin.confirmRole': 'Change {name}’s role to {role}?', 'admin.roleChanged': 'Role changed',
  'admin.feesSub': 'These charges apply to all new deals immediately.', 'admin.feesDefault': 'Using default charges. Saving here stores them in the database.',
  'admin.platformPct': 'Platform fee (%)', 'admin.platformHint': 'Arhtiya ~2.5%; agri B2B platforms 1–2%.', 'admin.logisticsQtl': 'Logistics (₹ per quintal)',
  'admin.logisticsHint': 'Loading, cleaning, weighing, short local transport.', 'admin.transportKm': 'Transport (₹ per quintal per km)', 'admin.transportHint': '≈ ₹2.5–5 per tonne-km truck freight.',
  'admin.feesSaved': 'Charges saved', 'admin.feesPreview': 'Example', 'admin.feesPreviewBody': '100 quintal sold at ₹2,500/qtl:',
  'admin.fx': 'US dollar rate (₹ per US$)', 'admin.fxHint': 'Updated daily automatically; saving here overrides it.', 'admin.fxSource': 'Source', 'admin.fxSaved': 'Rate saved',
  'admin.exportSub': 'FOB export prices used in the export vs mandi comparison.', 'admin.addPrice': 'Add price',
  'admin.exportInfo': 'There is no free official live API for export prices. Enter them from APEDA, DGCIS, trade publications or exporter quotes.',
  'admin.product': 'Product', 'admin.destination': 'Destination', 'admin.source': 'Source', 'admin.note': 'Note',
  'admin.mandiSub': 'Agmarknet prices are imported automatically 5 times a day (10 AM, 1, 4, 7, 10 PM IST).', 'admin.runNow': 'Run import now',
  'admin.lastRun': 'Last run', 'admin.rows': 'Rows', 'admin.error': 'Error', 'admin.importDone': 'Import finished',
  'admin.mandiInfo': 'Needs the DATA_GOV_IN_API_KEY secret in Firebase. See DEPLOYMENT.md.', 'admin.noEnquiries': 'No enquiries yet',
  'enq.new': 'New', 'enq.contacted': 'Contacted', 'enq.closed': 'Closed',
};
