// Sell: the kinds of things, each with the details a listing needs (what you're asked, beyond what the catalog fills
// in) and the disclosures a buyer should be told. A product in the catalog belongs to one of these; anything not in
// the catalog can still be listed by picking its kind. Fields: { k, label, type: 'select' | 'text' | 'number' |
// 'checks' | 'toggle', options, req, unit, help, spec (its name in a listing's item specifics) }.

// ---- the fields most kinds share ----
export const CONDITIONS = [
  ['new', 'New (sealed)'], ['openbox', 'New (open box, unused)'], ['likenew', 'Used – like new'],
  ['good', 'Used – good'], ['fair', 'Used – fair'], ['parts', 'For parts / not working'],
];
const condition = { k: 'condition', label: 'Condition', type: 'select', options: CONDITIONS, req: true };
const flaws = { k: 'flaws', label: 'Flaws or wear to mention', type: 'text', help: 'e.g. a light scratch on the back; small scuff on the corner' };
const tested = { k: 'tested', label: 'Tested and working', type: 'toggle', help: 'Say so only if you\'ve tried it' };
const color = (options = null) => ({ k: 'color', label: 'Colour', type: options ? 'select' : 'text', options, spec: 'Color' });
const included = (options) => ({ k: 'included', label: 'What\'s included', type: 'checks', options });
const smokeFree = { k: 'smokefree', label: 'From a smoke-free home', type: 'toggle' };
const petFree = { k: 'petfree', label: 'From a pet-free home', type: 'toggle' };
const brand = { k: 'brand', label: 'Brand', type: 'text', spec: 'Brand', req: true };
const model = { k: 'model', label: 'Model / name', type: 'text', spec: 'Model', req: true };

const STORAGE = ['32 GB', '64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'];
const has = (v, k) => !!v[k];
const inc = (v, item) => (v.included ?? []).includes(item);

// ---- disclosures (each: (values, product) → a sentence or null) ----
const accountLock = (what) => (v) => (v.signedout === 'yes' ? `Signed out of all accounts and reset to factory settings${what ? ` (${what} off)` : ''}, ready for the next owner.` : v.signedout === 'no' ? `Not yet reset: it will be signed out and reset to factory settings${what ? ` (${what} turned off)` : ''} before it ships.` : null);
const battery = (v) => (v.battery ? `Battery health: ${v.battery}%${Number(v.battery) < 80 ? ' (below 80%: expect shorter battery life)' : ''}.` : null);
const lithium = () => 'Contains a lithium-ion battery: it ships by ground where carriers require it.';
const parts = (v) => (v.condition === 'parts' ? 'Sold for parts or repair, as is: it does not work as it should, and it is not returnable for not working.' : null);
const hygiene = (v) => (v.condition !== 'new' && v.condition !== 'openbox' ? `Worn in the ear before: ${v.cleaned ? 'cleaned and disinfected' : 'please clean before use'}${v.newtips ? ', with new ear tips' : ''}.` : null);
const authenticity = () => '100% authentic. Happy to share more photos of tags, labels and serial or date codes on request.';
const measurementsNote = (v) => (v.measure ? `Measurements (laid flat): ${v.measure}. Please compare with something you own: sizes vary between brands.` : null);
const homeNote = (v) => [v.smokefree ? 'smoke-free' : '', v.petfree ? 'pet-free' : ''].filter(Boolean).length ? `From a ${[v.smokefree ? 'smoke-free' : '', v.petfree ? 'pet-free' : ''].filter(Boolean).join(', ')} home.` : null;
const asPictured = () => 'What you see in the photos is what you get.';

/** The kinds. `group`: where it sits in the list; `markets`: where it sells best (first is the suggestion). */
export const CATEGORIES = [
  { id: 'phone', name: 'Cell phones', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'storage', label: 'Storage', type: 'select', options: STORAGE, req: true, spec: 'Storage Capacity' }, color(),
    { k: 'carrier', label: 'Carrier', type: 'select', options: ['Unlocked', 'AT&T', 'Verizon', 'T-Mobile', 'Other carrier'], req: true, spec: 'Network' },
    { k: 'battery', label: 'Battery health', type: 'number', unit: '%', help: 'Settings → Battery → Battery Health (iPhone); on Android, a battery app' },
    { k: 'screen', label: 'Screen', type: 'select', options: ['No scratches', 'Light scratches', 'Noticeable scratches', 'Cracked'] },
    { k: 'signedout', label: 'Signed out & reset', type: 'select', options: [['yes', 'Yes: signed out, reset (Find My / Google lock off)'], ['no', 'Not yet']], req: true },
    { k: 'imei', label: 'IMEI is clean (not blacklisted, paid off)', type: 'toggle' },
    included(['Original box', 'Charging cable', 'Power adapter', 'Case', 'Screen protector applied', 'SIM tool']), tested, flaws],
    disclose: [parts, accountLock('Activation Lock / Find My'), (v) => (v.imei ? 'IMEI is clean: not blacklisted, lost or stolen, and fully paid off.' : null), (v) => (v.carrier === 'Unlocked' ? 'Unlocked: works with any compatible carrier.' : v.carrier ? `Locked to ${v.carrier}.` : null), battery, lithium] },
  { id: 'tablet', name: 'Tablets & e-readers', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'storage', label: 'Storage', type: 'select', options: STORAGE, req: true, spec: 'Storage Capacity' }, color(),
    { k: 'connect', label: 'Connectivity', type: 'select', options: ['Wi-Fi', 'Wi-Fi + Cellular'], spec: 'Connectivity' },
    { k: 'battery', label: 'Battery health', type: 'number', unit: '%' },
    { k: 'signedout', label: 'Signed out & reset', type: 'select', options: [['yes', 'Yes: signed out and reset'], ['no', 'Not yet']], req: true },
    included(['Original box', 'Charging cable', 'Power adapter', 'Case', 'Stylus / Pencil', 'Keyboard']), tested, flaws],
    disclose: [parts, accountLock('Activation Lock / Find My'), battery, lithium] },
  { id: 'laptop', name: 'Laptops & computers', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'ram', label: 'Memory (RAM)', type: 'select', options: ['4 GB', '8 GB', '16 GB', '18 GB', '24 GB', '32 GB', '36 GB', '48 GB', '64 GB', '96 GB', '128 GB'], spec: 'RAM Size' },
    { k: 'storage', label: 'Storage (SSD)', type: 'select', options: ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB', '4 TB', '8 TB'], req: true, spec: 'SSD Capacity' }, color(),
    { k: 'cycles', label: 'Battery cycle count', type: 'number', help: 'Mac: System Information → Power' },
    { k: 'signedout', label: 'Signed out & erased', type: 'select', options: [['yes', 'Yes: signed out and erased, fresh install'], ['no', 'Not yet']], req: true },
    included(['Original box', 'Charger', 'Charging cable', 'Case / sleeve']), tested, flaws],
    disclose: [parts, accountLock('Activation Lock / Find My'), (v) => (v.cycles ? `Battery cycle count: ${v.cycles}.` : null), lithium] },
  { id: 'smartwatch', name: 'Smartwatches & fitness trackers', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'size', label: 'Case size', type: 'select', options: ['38 mm', '40 mm', '41 mm', '42 mm', '44 mm', '45 mm', '46 mm', '49 mm', 'Other'], spec: 'Case Size' },
    { k: 'connect', label: 'Connectivity', type: 'select', options: ['GPS', 'GPS + Cellular', 'Bluetooth / Wi-Fi'], spec: 'Connectivity' },
    { k: 'material', label: 'Case material', type: 'select', options: ['Aluminum', 'Stainless steel', 'Titanium', 'Ceramic', 'Plastic'], spec: 'Case Material' }, color(),
    { k: 'band', label: 'Band included', type: 'text', help: 'e.g. Sport Band, M/L' }, { k: 'battery', label: 'Battery health', type: 'number', unit: '%' },
    { k: 'signedout', label: 'Unpaired & reset', type: 'select', options: [['yes', 'Yes: unpaired, Activation Lock off'], ['no', 'Not yet']], req: true },
    included(['Original box', 'Charger', 'Extra band']), tested, flaws],
    disclose: [parts, accountLock('Activation Lock'), battery, lithium] },
  { id: 'earbuds', name: 'Earbuds', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, color(), { k: 'cleaned', label: 'Cleaned and disinfected', type: 'toggle' }, { k: 'newtips', label: 'New ear tips', type: 'toggle' },
    { k: 'both', label: 'Which parts', type: 'select', options: ['Both earbuds and case', 'Left earbud only', 'Right earbud only', 'Charging case only'], req: true },
    { k: 'signedout', label: 'Unpaired / removed from your account', type: 'select', options: [['yes', 'Yes: removed from my account (Find My off)'], ['no', 'Not yet']] },
    included(['Original box', 'Charging cable', 'Extra ear tips', 'Case cover']), tested, flaws],
    disclose: [parts, hygiene, (v) => (v.both && v.both !== 'Both earbuds and case' ? `This listing is for the ${v.both.toLowerCase()}: nothing else is included.` : null), accountLock('Find My'), lithium] },
  { id: 'headphones', name: 'Headphones', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, color(), { k: 'cleaned', label: 'Ear cushions cleaned', type: 'toggle' },
    { k: 'pads', label: 'Ear pads', type: 'select', options: ['Like new', 'Light wear', 'Peeling or worn', 'Replaced'] },
    included(['Original box', 'Carrying case', 'Charging cable', 'Audio cable', 'Airplane adapter']), tested, flaws],
    disclose: [parts, (v) => (v.pads === 'Peeling or worn' ? 'The ear pads show wear (peeling): they can be replaced.' : v.pads === 'Replaced' ? 'Fitted with replacement ear pads.' : null), lithium] },
  { id: 'speaker', name: 'Speakers & audio', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, color(), { k: 'signedout', label: 'Removed from your account & reset', type: 'select', options: [['yes', 'Yes: reset'], ['no', 'Not yet']] },
    included(['Original box', 'Power cable', 'Charging cable', 'Remote']), tested, flaws],
    disclose: [parts, accountLock('')] },
  { id: 'camera', name: 'Cameras, drones & lenses', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'shutter', label: 'Shutter count', type: 'number', help: 'From a shutter-count site or app; leave empty if unknown' },
    { k: 'lens', label: 'Lens included', type: 'text', help: 'e.g. RF 24-105mm f/4, or body only' }, color(),
    { k: 'optics', label: 'Sensor / glass', type: 'select', options: ['Clean', 'Light dust', 'Marks or haze'] },
    included(['Original box', 'Battery', 'Charger', 'Strap', 'Body / lens caps', 'Memory card', 'Extra batteries', 'Remote controller']), tested, flaws],
    disclose: [parts, (v) => (v.shutter ? `Shutter count: about ${Number(v.shutter).toLocaleString('en-US')}.` : null), (v) => (v.optics === 'Marks or haze' ? 'There are marks or haze on the sensor or glass: see photos.' : null), lithium] },
  { id: 'console', name: 'Game consoles & handhelds', group: 'Gaming', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'storage', label: 'Storage', type: 'select', options: ['32 GB', '64 GB', '256 GB', '512 GB', '825 GB', '1 TB', '2 TB'], spec: 'Storage Capacity' }, color(),
    { k: 'controllers', label: 'Controllers included', type: 'select', options: ['None', '1', '2', '3', '4'] },
    { k: 'games', label: 'Games included', type: 'text' },
    { k: 'signedout', label: 'Signed out & reset', type: 'select', options: [['yes', 'Yes: signed out, factory reset'], ['no', 'Not yet']], req: true },
    { k: 'drift', label: 'Controller stick drift', type: 'select', options: ['None', 'Slight', 'Noticeable'] },
    included(['Original box', 'Power cable', 'HDMI cable', 'Charging cable', 'Dock / stand', 'Carrying case']), tested, flaws],
    disclose: [parts, accountLock(''), (v) => (v.drift === 'Slight' ? 'A controller has slight stick drift.' : v.drift === 'Noticeable' ? 'A controller has noticeable stick drift.' : null)] },
  { id: 'videogame', name: 'Video games', group: 'Gaming', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'platform', label: 'Platform', type: 'select', options: ['PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One', 'Nintendo Switch 2', 'Nintendo Switch', 'PC', 'Retro / other'], req: true, spec: 'Platform' },
    { k: 'title', label: 'Game title', type: 'text', req: true },
    { k: 'disc', label: 'Disc / cartridge', type: 'select', options: ['Mint', 'Light scratches (plays fine)', 'Heavy scratches', 'Cartridge only'] },
    included(['Case', 'Manual / inserts', 'Unused DLC code']), tested, flaws],
    disclose: [parts, (v) => (inc(v, 'Unused DLC code') ? null : v.condition !== 'new' ? 'Any download codes that came with it are used or not included.' : null)] },
  { id: 'gaming_acc', name: 'Controllers & VR', group: 'Gaming', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, color(), { k: 'drift', label: 'Stick drift', type: 'select', options: ['None', 'Slight', 'Noticeable'] },
    { k: 'signedout', label: 'Reset & removed from your account', type: 'select', options: [['yes', 'Yes'], ['no', 'Not yet']] },
    included(['Original box', 'Charging cable', 'Controllers / straps', 'Face cover / extra parts']), tested, flaws],
    disclose: [parts, accountLock(''), (v) => (v.drift && v.drift !== 'None' ? `Stick drift: ${v.drift.toLowerCase()}.` : null), lithium] },
  { id: 'smarthome', name: 'Smart home & streaming', group: 'Electronics', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, color(), { k: 'signedout', label: 'Deregistered & reset', type: 'select', options: [['yes', 'Yes: removed from my account, factory reset'], ['no', 'Not yet']], req: true },
    included(['Original box', 'Power adapter', 'Mounting hardware', 'Remote']), tested, flaws],
    disclose: [parts, accountLock('')] },
  { id: 'tv', name: 'TVs & monitors', group: 'Electronics', markets: ['facebook', 'ebay', 'amazon'], fields: [
    condition, brand, model, { k: 'size', label: 'Screen size', type: 'text', unit: 'in', spec: 'Screen Size' }, { k: 'res', label: 'Resolution', type: 'select', options: ['1080p', '1440p', '4K', '5K', '8K'], spec: 'Resolution' },
    { k: 'panel', label: 'Screen', type: 'select', options: ['No dead pixels or marks', 'Minor marks', 'Dead pixels', 'Cracked'] },
    { k: 'pickup', label: 'Local pickup only', type: 'toggle' }, included(['Original box', 'Remote', 'Stand / feet', 'Wall mount', 'Power cable']), tested, flaws],
    disclose: [parts, (v) => (v.panel === 'Dead pixels' ? 'There are dead pixels: see photos.' : null), (v) => (v.pickup ? 'Local pickup only.' : null)] },
  { id: 'kitchen', name: 'Kitchen appliances', group: 'Home', markets: ['facebook', 'ebay', 'amazon'], fields: [
    condition, color(), { k: 'attachments', label: 'Attachments / parts included', type: 'text' },
    { k: 'cleaned', label: 'Cleaned', type: 'toggle' }, included(['Original box', 'Manual', 'All original parts']), tested, flaws],
    disclose: [parts, (v) => (v.cleaned ? 'Cleaned and ready to use.' : null)] },
  { id: 'homeappliance', name: 'Vacuums & home appliances', group: 'Home', markets: ['facebook', 'ebay', 'amazon'], fields: [
    condition, color(), { k: 'battery', label: 'Battery runtime now', type: 'text', help: 'e.g. about 30 min on standard' }, { k: 'attachments', label: 'Attachments included', type: 'text' },
    { k: 'cleaned', label: 'Cleaned, filters washed', type: 'toggle' }, included(['Original box', 'Charger / dock', 'Wall mount', 'Spare filter']), tested, flaws],
    disclose: [parts, (v) => (v.battery ? `Battery runtime: ${v.battery}.` : null), lithium] },
  { id: 'tools', name: 'Power tools', group: 'Home', markets: ['facebook', 'ebay', 'amazon'], fields: [
    condition, { k: 'kit', label: 'Tool only or kit', type: 'select', options: ['Tool only (bare)', 'Kit with battery and charger'], req: true },
    { k: 'batteries', label: 'Batteries included', type: 'text', help: 'e.g. 2 × 5.0 Ah' }, included(['Charger', 'Case / bag', 'Bits / blades', 'Side handle', 'Manual']), tested, flaws],
    disclose: [parts, (v) => (v.kit === 'Tool only (bare)' ? 'Tool only: no battery or charger included.' : null), lithium] },
  { id: 'furniture', name: 'Furniture', group: 'Home', markets: ['facebook', 'ebay', 'etsy'], fields: [
    condition, brand, model, { k: 'dims', label: 'Dimensions (W × D × H)', type: 'text', req: true, help: 'e.g. 30 × 20 × 32 in' }, { k: 'material', label: 'Material / colour', type: 'text' },
    { k: 'assembly', label: 'Assembly', type: 'select', options: ['Assembled', 'Disassembled (all hardware included)', 'Needs some assembly'] },
    { k: 'pickup', label: 'Local pickup only', type: 'toggle' }, smokeFree, petFree, flaws],
    disclose: [(v) => (v.pickup ? 'Local pickup only: please bring help to load it.' : null), homeNote] },
  { id: 'bike', name: 'Bikes & fitness', group: 'Sports', markets: ['facebook', 'ebay'], fields: [
    condition, { k: 'size', label: 'Size', type: 'text', help: 'frame size, e.g. 54 cm or M' }, color(), { k: 'serviced', label: 'Last serviced', type: 'text' },
    { k: 'pickup', label: 'Local pickup only', type: 'toggle' }, included(['Accessories', 'Manual', 'Original box']), tested, flaws],
    disclose: [parts, (v) => (v.pickup ? 'Local pickup only.' : null), (v) => (v.subscription ? null : null)] },
  { id: 'sneakers', name: 'Sneakers & shoes', group: 'Fashion', markets: ['ebay', 'facebook', 'etsy'], fields: [
    condition, { k: 'size', label: 'US size', type: 'select', options: ['3.5', '4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12', '12.5', '13', '14', '15'], req: true, spec: 'US Shoe Size' },
    { k: 'dept', label: 'Sizing', type: 'select', options: ['Men\'s', 'Women\'s', 'Grade school (GS)', 'Preschool (PS)', 'Toddler (TD)', 'Unisex'], req: true, spec: 'Department' },
    { k: 'colorway', label: 'Colourway', type: 'text', help: 'the name on the box or tag, e.g. "Chicago"', spec: 'Colorway' },
    { k: 'sku', label: 'Style code', type: 'text', help: 'on the size tag inside, e.g. DZ5485-612', spec: 'Style Code' },
    { k: 'box', label: 'Box', type: 'select', options: ['Original box', 'Original box (damaged / no lid)', 'Replacement box', 'No box'] },
    { k: 'wear', label: 'Wear', type: 'select', options: ['Deadstock (never worn)', 'Worn once / tried on', 'Lightly worn', 'Worn', 'Well worn'] },
    included(['Extra laces', 'Original tissue / paper', 'Receipt']), smokeFree, flaws],
    disclose: [authenticity, (v) => (v.box === 'No box' ? 'No box: shipped in a sturdy shipping box.' : v.box === 'Replacement box' ? 'Ships in a replacement box, not the original.' : null), homeNote] },
  { id: 'clothing', name: 'Clothing', group: 'Fashion', markets: ['ebay', 'etsy', 'facebook'], fields: [
    condition, { k: 'size', label: 'Size (on the tag)', type: 'text', req: true, spec: 'Size' },
    { k: 'dept', label: 'Department', type: 'select', options: ['Women', 'Men', 'Unisex', 'Girls', 'Boys', 'Baby'], spec: 'Department' }, color(),
    { k: 'material', label: 'Material', type: 'text', help: 'from the care tag, e.g. 100% cotton', spec: 'Material' },
    { k: 'measure', label: 'Measurements (laid flat)', type: 'text', help: 'pit to pit, length, waist, inseam' },
    { k: 'tags', label: 'Tags', type: 'select', options: ['New with tags', 'New without tags', 'No tags (worn)'] },
    smokeFree, petFree, flaws],
    disclose: [measurementsNote, homeNote, (v) => (v.flaws ? null : v.condition === 'fair' ? 'Shows wear consistent with use: see photos.' : null)] },
  { id: 'bag', name: 'Handbags & accessories', group: 'Fashion', markets: ['ebay', 'etsy', 'facebook'], fields: [
    condition, color(), { k: 'material', label: 'Material', type: 'text', spec: 'Exterior Material' }, { k: 'dims', label: 'Dimensions', type: 'text' },
    { k: 'datecode', label: 'Date code / serial', type: 'text', help: 'designer bags: the date code or serial inside' },
    { k: 'wear', label: 'Wear', type: 'checks', options: ['Corners', 'Handles', 'Interior', 'Hardware', 'Odor-free'] },
    included(['Dust bag', 'Box', 'Receipt / authenticity card', 'Strap', 'Lock & key']), smokeFree, flaws],
    disclose: [authenticity, (v) => ((v.wear ?? []).filter((w) => w !== 'Odor-free').length ? `Wear on the ${(v.wear ?? []).filter((w) => w !== 'Odor-free').join(', ').toLowerCase()}: see photos.` : null), homeNote] },
  { id: 'watch', name: 'Watches', group: 'Fashion', markets: ['ebay', 'etsy', 'facebook'], fields: [
    condition, { k: 'ref', label: 'Reference number', type: 'text', spec: 'Reference Number' }, { k: 'year', label: 'Year', type: 'text', spec: 'Year Manufactured' },
    { k: 'papers', label: 'Box & papers', type: 'select', options: ['Box and papers', 'Box only', 'Papers only', 'Watch only'] },
    { k: 'serviced', label: 'Last serviced', type: 'text' }, { k: 'fits', label: 'Fits wrist up to', type: 'text', help: 'e.g. 7.25 in' }, tested, flaws],
    disclose: [authenticity, (v) => (v.serviced ? `Last serviced: ${v.serviced}.` : 'Service history unknown.'), parts] },
  { id: 'jewelry', name: 'Jewelry', group: 'Fashion', markets: ['etsy', 'ebay', 'facebook'], fields: [
    condition, { k: 'metal', label: 'Metal', type: 'select', options: ['Sterling silver', '10k gold', '14k gold', '18k gold', 'Platinum', 'Gold-filled', 'Gold-plated', 'Stainless steel', 'Other'], req: true, spec: 'Metal' },
    { k: 'stone', label: 'Stones', type: 'text', spec: 'Main Stone' }, { k: 'weight', label: 'Weight', type: 'text', unit: 'g' }, { k: 'size', label: 'Size / length', type: 'text' },
    { k: 'stamped', label: 'Hallmarked / stamped', type: 'toggle' }, flaws],
    disclose: [(v) => (v.stamped ? `Stamped ${v.metal ?? ''}.`.replace(' .', '.') : 'Not stamped: metal as described to the best of my knowledge.'), (v) => (v.weight ? `Weighs ${v.weight} g.` : null)] },
  { id: 'books', name: 'Books & media', group: 'Hobbies', markets: ['ebay', 'amazon', 'facebook'], fields: [
    condition, { k: 'title', label: 'Title', type: 'text', req: true }, { k: 'author', label: 'Author / artist', type: 'text', spec: 'Author' },
    { k: 'format', label: 'Format', type: 'select', options: ['Hardcover', 'Paperback', 'Mass market', 'Box set', 'Vinyl record', 'CD', 'DVD', 'Blu-ray'], spec: 'Format' },
    { k: 'edition', label: 'Edition / year', type: 'text' }, { k: 'isbn', label: 'ISBN / barcode', type: 'text', spec: 'ISBN' },
    { k: 'marks', label: 'Marks', type: 'checks', options: ['Highlighting', 'Writing', 'Library copy', 'Dust jacket missing', 'Ex-rental'] }, flaws],
    disclose: [(v) => ((v.marks ?? []).length ? `Note: ${(v.marks ?? []).join(', ').toLowerCase()}.` : null)] },
  { id: 'cards', name: 'Trading cards', group: 'Hobbies', markets: ['ebay', 'facebook', 'etsy'], fields: [
    { k: 'game', label: 'Game / sport', type: 'select', options: ['Pokémon', 'Magic: The Gathering', 'Yu-Gi-Oh!', 'One Piece', 'Lorcana', 'Baseball', 'Basketball', 'Football', 'Soccer', 'Other'], req: true, spec: 'Game' },
    { k: 'card', label: 'Card name', type: 'text', req: true, spec: 'Character' }, { k: 'set', label: 'Set', type: 'text', spec: 'Set' }, { k: 'number', label: 'Card number', type: 'text', spec: 'Card Number' },
    { k: 'graded', label: 'Graded', type: 'select', options: ['Raw (ungraded)', 'PSA', 'BGS', 'CGC', 'SGC'], req: true, spec: 'Professional Grader' },
    { k: 'grade', label: 'Grade or condition', type: 'select', options: ['10', '9.5', '9', '8.5', '8', '7', '6 or lower', 'Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged'], req: true, spec: 'Grade' },
    { k: 'cert', label: 'Certification number', type: 'text', spec: 'Certification Number' }, { k: 'foil', label: 'Holo / foil / parallel', type: 'text' }],
    disclose: [(v) => (v.graded && v.graded !== 'Raw (ungraded)' ? `Graded ${v.graded} ${v.grade ?? ''}${v.cert ? `, cert #${v.cert}` : ''}.` : 'Raw (ungraded): the condition is my own judgment; please see the photos of the front, back and corners.'), () => 'Ships in a sleeve and top loader (or slab), in a bubble mailer.'] },
  { id: 'lego', name: 'LEGO & building sets', group: 'Hobbies', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, { k: 'setno', label: 'Set number', type: 'text', req: true, spec: 'Set Number' }, { k: 'complete', label: 'Complete', type: 'select', options: ['Sealed', '100% complete', 'Mostly complete (a few pieces missing)', 'Incomplete'], req: true },
    { k: 'figs', label: 'Minifigures', type: 'select', options: ['All included', 'Some missing', 'None'] },
    { k: 'built', label: 'State', type: 'select', options: ['Sealed', 'Built', 'Disassembled in bags'] }, included(['Box', 'Instructions', 'Stickers unapplied']), smokeFree, petFree, flaws],
    disclose: [(v) => (v.complete === 'Mostly complete (a few pieces missing)' ? 'A few pieces are missing.' : v.complete === 'Incomplete' ? 'Incomplete: sold as is.' : null), (v) => (v.figs === 'Some missing' ? 'Some minifigures are missing.' : null), homeNote] },
  { id: 'toys', name: 'Toys & collectibles', group: 'Hobbies', markets: ['ebay', 'etsy', 'facebook'], fields: [
    condition, brand, model, { k: 'complete', label: 'Complete with all pieces', type: 'toggle' }, { k: 'box', label: 'Box', type: 'select', options: ['In original box', 'Box damaged', 'No box'] }, smokeFree, petFree, flaws],
    disclose: [(v) => (v.complete ? 'Complete with all pieces.' : null), homeNote] },
  { id: 'baby', name: 'Baby & kids gear', group: 'Home', markets: ['facebook', 'ebay'], fields: [
    condition, color(), { k: 'expires', label: 'Expiration / manufacture date', type: 'text', help: 'on the label (car seats expire)' },
    { k: 'accident', label: 'Never in an accident', type: 'toggle', help: 'car seats: say so only if certain' }, { k: 'cleaned', label: 'Cleaned', type: 'toggle' },
    included(['Original box', 'Manual', 'Inserts / accessories']), smokeFree, petFree, flaws],
    disclose: [(v) => (v.expires ? `Manufactured / expires: ${v.expires}.` : null), (v) => (v.accident ? 'Never been in an accident.' : null), () => 'Please check for recalls at cpsc.gov / nhtsa.gov before use.', homeNote] },
  { id: 'instrument', name: 'Musical instruments', group: 'Hobbies', markets: ['ebay', 'facebook', 'etsy'], fields: [
    condition, color(), { k: 'made', label: 'Made in', type: 'text', spec: 'Country of Manufacture' }, { k: 'serial', label: 'Serial number', type: 'text' },
    { k: 'setup', label: 'Setup / playability', type: 'text', help: 'e.g. new strings, low action' }, included(['Hard case', 'Gig bag', 'Strap', 'Cable', 'Stand', 'Manual']), tested, flaws],
    disclose: [parts, (v) => (v.serial ? 'Serial number visible in photos.' : null)] },
  { id: 'handmade', name: 'Handmade & vintage', group: 'Hobbies', markets: ['etsy', 'ebay', 'facebook'], fields: [
    condition, { k: 'what', label: 'What it is', type: 'text', req: true }, { k: 'madeby', label: 'Who made it', type: 'select', options: [['me', 'I made it'], ['vintage', 'Vintage (20+ years old)'], ['supply', 'A craft supply']], req: true },
    { k: 'era', label: 'Era / year made', type: 'text' }, { k: 'material', label: 'Materials', type: 'text', spec: 'Material' }, { k: 'dims', label: 'Dimensions', type: 'text' }, color(), smokeFree, petFree, flaws],
    disclose: [(v) => (v.madeby === 'vintage' ? `Vintage${v.era ? ` (${v.era})` : ''}: shows age-appropriate wear.` : v.madeby === 'me' ? 'Handmade by me: small variations make each one unique.' : null), homeNote] },
  { id: 'other', name: 'Something else', group: 'Other', markets: ['ebay', 'facebook', 'amazon'], fields: [
    condition, brand, model, color(), included(['Original box', 'Manual', 'Accessories']), tested, flaws],
    disclose: [parts] },
];

export const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export { has, inc, asPictured };
