// Sell: the places to sell, each with its own look (an accent colour, not its logo), its limits, how it names
// condition, and a step-by-step guide. Limits are the sites' own as of this writing; the guide says to check.

/** Condition (categories.js CONDITIONS) in each site's words. */
const COND = {
  ebay: { new: 'New', openbox: 'Open box', likenew: 'Used', good: 'Used', fair: 'Used', parts: 'For parts or not working' },
  amazon: { new: 'New', openbox: 'Used – Like New', likenew: 'Used – Like New', good: 'Used – Very Good', fair: 'Used – Acceptable', parts: '' },
  facebook: { new: 'New', openbox: 'Used – Like New', likenew: 'Used – Like New', good: 'Used – Good', fair: 'Used – Fair', parts: 'Used – Fair' },
  etsy: { new: 'New / unused', openbox: 'New / unused', likenew: 'Excellent', good: 'Good', fair: 'Fair (visible wear)', parts: 'For parts' },
};

export const MARKETS = {
  ebay: {
    id: 'ebay', name: 'eBay', short: 'eBay', accent: '#0654ba', soft: '#e8f0fc', ink: '#033a85', titleMax: 80, descMax: 0, style: 'full',
    blurb: 'The widest audience for almost anything: auctions or Buy It Now, shipped nationwide.',
    cond: COND.ebay, specifics: true, ship: true,
    steps: [
      ['Start a listing', 'In the eBay app tap Selling → List an item (or eBay.com → Sell). Search for your item and pick the exact match from eBay\'s catalog when it shows: it fills in many details for you.'],
      ['Photos', 'Up to 24 photos. First photo: the item alone on a plain, light background. Then every side, the serial / model label, what\'s included, and close-ups of any flaws.'],
      ['Title', 'Paste the title below (80 characters at most). Buyers search these words, so keep brand, model and key specs in it.'],
      ['Item specifics', 'Fill in every item specific eBay asks for: copy them from the list below. Listings with complete specifics show up in more searches and filters.'],
      ['Condition', 'Choose the condition, then paste the short condition note into "Condition description".'],
      ['Description', 'Paste the description. Keep the disclosures in it: they protect you if a buyer opens a return.'],
      ['Price', 'Check what it actually sold for (Sold prices, below). Buy It Now with Best Offer suits most things; an auction suits rare or in-demand items.'],
      ['Shipping', 'Weigh and measure it boxed and use calculated shipping, or offer free shipping and build it into the price. Lithium batteries ship by ground where required.'],
      ['Returns', 'Choose 30-day returns (buyers trust it) or no returns. eBay\'s Money Back Guarantee still covers items not as described.'],
      ['List it', 'Preview, then List it. Ship within your handling time and upload tracking.'],
    ],
    tips: ['Fees are a percentage of the total sale: check eBay\'s current fees for your category before pricing.', 'Sneakers, handbags, watches, trading cards and jewelry may go through eBay\'s Authenticity Guarantee: that helps you.'],
    soldUrl: (q) => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1`,
  },
  amazon: {
    id: 'amazon', name: 'Amazon', short: 'Amazon', accent: '#ff9900', soft: '#fff4e0', ink: '#232f3e', titleMax: 200, descMax: 1000, style: 'notes',
    blurb: 'Sell into an existing product page: best for new, open-box and like-new items with a barcode. Needs a seller account.',
    cond: COND.amazon, specifics: false, ship: true,
    steps: [
      ['Seller account', 'Sign up at sellercentral.amazon.com (Individual plan: a fee for each item sold; Professional: a monthly fee). Some categories and brands need Amazon\'s approval first.'],
      ['Find the product', 'In Seller Central → Catalog → Add Products, search by the barcode (UPC / EAN / ISBN) or the name below. Choose the exact match, then "Sell this product".'],
      ['Condition', 'Choose the condition (Amazon\'s words below). Used items must meet Amazon\'s condition guidelines, and some categories only take new.'],
      ['Condition note', 'Paste the condition note: what\'s included, the wear, and that it\'s been tested. Amazon shows it next to your offer (keep it short and factual).'],
      ['Price', 'Look at the other offers on the page and at sold prices elsewhere. Amazon picks a "Featured Offer": competitive price and good shipping help.'],
      ['Fulfillment', 'Ship it yourself (you buy the label when it sells), or send it to an Amazon warehouse (FBA) to have Amazon store and ship it.'],
      ['Ship', 'When it sells, confirm shipment with tracking within your handling time.'],
    ],
    tips: ['You can\'t create a new product page as an Individual for most branded products: sell against an existing one.', 'Items for parts or not working aren\'t allowed: list those on eBay instead.'],
    soldUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  },
  facebook: {
    id: 'facebook', name: 'Facebook Marketplace', short: 'Facebook', accent: '#1877f2', soft: '#e7f0fd', ink: '#0b4fb0', titleMax: 100, descMax: 0, style: 'casual',
    blurb: 'Local buyers, no selling fees for pickup: best for furniture, appliances, bikes and anything big.',
    cond: COND.facebook, specifics: false, ship: false,
    steps: [
      ['New listing', 'In Facebook tap Marketplace → Sell → Items. (Choose "Hide from friends" if you\'d rather they didn\'t see it.)'],
      ['Photos', 'Up to 10 photos, the clearest first. Good light, a tidy background, and any flaws shown.'],
      ['Title & price', 'Paste the title below. Price it a little above what you\'ll take: people make offers.'],
      ['Category & condition', 'Pick the category and the condition (Facebook\'s words below).'],
      ['Description', 'Paste the description. Say pickup only or shipping, and when you\'re available.'],
      ['Location & delivery', 'Set your pickup area (not your exact address). Turn on shipping only if it\'s small enough to box.'],
      ['Publish & reply', 'Publish, and reply quickly: the first serious buyer usually gets it.'],
      ['Meet safely', 'Meet in a public place (many police stations have safe-trade spots) or have someone with you. Take cash or a payment you can verify before handing it over.'],
    ],
    tips: ['Never share a verification code a buyer asks for, and don\'t accept overpayment or "my mover will pick it up" offers: those are scams.', 'Shipped sales have a selling fee; local pickup has none.'],
    soldUrl: (q) => `https://www.facebook.com/marketplace/search/?query=${encodeURIComponent(q)}`,
  },
  etsy: {
    id: 'etsy', name: 'Etsy', short: 'Etsy', accent: '#f1641e', soft: '#fdeee6', ink: '#a43c0b', titleMax: 140, descMax: 0, style: 'story',
    blurb: 'For handmade items, vintage pieces (20 years or older) and craft supplies only.',
    cond: COND.etsy, specifics: true, ship: true,
    fits: (cat, v) => cat === 'handmade' || ['bag', 'jewelry', 'clothing', 'toys', 'furniture', 'cards', 'watch', 'instrument'].includes(cat) || v.madeby,
    rule: 'Etsy only allows handmade items, vintage items at least 20 years old, and craft supplies. Mass-produced new things (an iPhone, a new Nike shoe) don\'t belong there.',
    steps: [
      ['Shop', 'Open your shop (Shop Manager → Listings) or set one up: shop name, payment and billing.'],
      ['About this listing', 'Say who made it, what it is and when it was made: "I did" (handmade), "A vintage item" (20+ years old) or "A supply".'],
      ['Photos & video', 'Up to 20 photos and a short video. Natural light, a styled shot first, then details, scale and any wear.'],
      ['Title', 'Paste the title below (140 characters at most): what it is first, then style, era and materials.'],
      ['Category & attributes', 'Pick the closest category and fill in the attributes (colour, material, size): copy them from below.'],
      ['Description', 'Paste the description: its story first, then size, materials, condition and care.'],
      ['Tags', 'Add up to 13 tags (20 characters each): the suggestions below are a start.'],
      ['Price & shipping', 'Etsy charges a small listing fee plus a percentage when it sells. Set a shipping profile (calculated or flat).'],
      ['Publish', 'Preview and publish. Listings run for four months, then renew.'],
    ],
    tips: ['Reselling new, mass-produced products isn\'t allowed on Etsy: those can be removed and the shop suspended.', 'Etsy buyers shop by story: say where it came from or how you made it.'],
    soldUrl: (q) => `https://www.etsy.com/search?q=${encodeURIComponent(q)}`,
  },
};
export const MARKET_IDS = ['ebay', 'amazon', 'facebook', 'etsy'];
