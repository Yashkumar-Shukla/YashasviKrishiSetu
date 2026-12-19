import { useI18n } from '../../i18n/I18nProvider';

// Template legal pages (English, the legally binding version). Must be reviewed by a lawyer before launch (DPDP Act 2023).
export function Privacy() {
  const { t } = useI18n();
  return (
    <div className="container section prose">
      <h1>{t('nav.privacy')}</h1>
      <p className="muted small">{t('legal.review')}</p>
      <h2>What we collect</h2>
      <ul>
        <li>Mobile number (for OTP login), name, role, village/district/state, land size, crops, organisation name (buyers).</li>
        <li>Location you choose to share (GPS) — used to find nearby farmers, centres, logistics and to compute net mandi prices.</li>
        <li>Produce listings, pools, bids, deals and settlement records.</li>
        <li>Contact-form messages.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To run the marketplace: pooling, bidding, deals, settlements and notifications.</li>
        <li>Other farmers see only your first name, approximate location (~1 km) and produce summary — only if you allow pooling.</li>
        <li>Buyers never see farmer names or numbers until a deal is confirmed with them.</li>
        <li>We do not sell personal data.</li>
      </ul>
      <h2>Storage and security</h2>
      <p>Data is stored on Google Cloud (Firebase, Mumbai region asia-south1) with access rules enforced on the server. Login uses one-time passwords; we never store passwords.</p>
      <h2>Your rights (Digital Personal Data Protection Act, 2023)</h2>
      <p>You can access and correct your profile any time in the app, withdraw consent for pooling visibility, and ask us to delete your account by writing through the Contact page. Records of completed deals may be kept as required by law.</p>
      <h2>Contact / Grievance officer</h2>
      <p>Use the Contact page. We respond within 7 days.</p>
    </div>
  );
}

export function Terms() {
  const { t } = useI18n();
  return (
    <div className="container section prose">
      <h1>{t('nav.terms')}</h1>
      <p className="muted small">{t('legal.review')}</p>
      <h2>The service</h2>
      <p>YashasviKrishiSetu is a marketplace that helps farmers pool produce and sell to buyers and exporters. We are not a party to the sale contract between farmers and buyers unless stated in a deal.</p>
      <h2>Accounts</h2>
      <ul><li>One account per mobile number. Information you give must be true.</li><li>Role (farmer/buyer/exporter) is chosen once; contact us to change it.</li></ul>
      <h2>Listings, pools and bids</h2>
      <ul>
        <li>Grades are self-declared until lab-verified. Buyers should rely on lab reports where available.</li>
        <li>A bid is an offer valid until its expiry. When a pool member accepts a bid, a deal is confirmed and a settlement statement is created.</li>
        <li>Charges (platform fee, logistics, transport rates) are shown in the app before you act and may change; the charges at the time of the deal apply.</li>
      </ul>
      <h2>Prices and data</h2>
      <p>Mandi prices come from Agmarknet (data.gov.in) and are for information only. Export prices are indicative. We do not guarantee any price.</p>
      <h2>Prohibited use</h2>
      <p>No fake listings, bid manipulation, scraping, or attempts to bypass security. We may suspend accounts that break these terms.</p>
      <h2>Liability and disputes</h2>
      <p>To the extent permitted by law our liability is limited to the platform fee for the affected deal. Disputes are subject to the courts of the company's registered office.</p>
    </div>
  );
}
