// Sell's catalog: Apple. A product: { id, name, brand, cat (a kind in categories.js), aliases, ask (the question that
// narrows it down), variants }. A variant: { id, name (full), short (its chip), year, specs (filled in for you), opts
// (the choices it comes in: storage, color, size…), hl (what to say about it), tell (how to tell it apart) }.
// Specs are as Apple sells them; anything can still be changed in the listing.

export const slug = (s) => String(s).toLowerCase().replace(/\+/g, ' plus').replace(/\(product\)red/g, 'red').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const P = (id, name, brand, cat, aliases, variants, extra = {}) => ({ id, name, brand, cat, aliases, variants: variants.map((v) => ({ ...v, id: v.id ?? slug(v.short ?? v.name) })), ...extra });
export const V = (name, short, year, specs = {}, x = {}) => ({ name, short, year, specs, ...x });
const GB = (...n) => n.map((x) => (x >= 1000 ? `${x / 1000} TB` : `${x} GB`));

// ---- iPhone ----
const iphone = (name, short, year, storage, color, x = {}) => V(name, short, year, { Model: name, Connector: year >= 2023 ? 'USB-C' : 'Lightning', ...(x.specs ?? {}) }, { opts: { storage: GB(...storage), color }, group: x.group, hl: x.hl, tell: x.tell });
const IPHONES = [
  iphone('iPhone 17 Pro Max', '17 Pro Max', 2025, [256, 512, 1000, 2000], ['Cosmic Orange', 'Deep Blue', 'Silver'], { group: 'iPhone 17', hl: ['6.9-inch Super Retina XDR display with ProMotion', 'A19 Pro chip', 'Pro camera system with 48MP Telephoto'] }),
  iphone('iPhone 17 Pro', '17 Pro', 2025, [256, 512, 1000], ['Cosmic Orange', 'Deep Blue', 'Silver'], { group: 'iPhone 17', hl: ['6.3-inch Super Retina XDR display with ProMotion', 'A19 Pro chip', 'Pro camera system'] }),
  iphone('iPhone Air', 'Air', 2025, [256, 512, 1000], ['Space Black', 'Cloud White', 'Light Gold', 'Sky Blue'], { group: 'iPhone 17', hl: ['The thinnest iPhone', '6.5-inch display with ProMotion', 'A19 Pro chip'] }),
  iphone('iPhone 17', '17', 2025, [256, 512], ['Black', 'White', 'Mist Blue', 'Sage', 'Lavender'], { group: 'iPhone 17', hl: ['6.3-inch display with ProMotion', 'A19 chip', '48MP Dual Fusion camera'] }),
  iphone('iPhone 16e', '16e', 2025, [128, 256, 512], ['Black', 'White'], { group: 'iPhone 16', hl: ['6.1-inch Super Retina XDR display', 'A18 chip', 'Face ID'] }),
  iphone('iPhone 16 Pro Max', '16 Pro Max', 2024, [256, 512, 1000], ['Black Titanium', 'White Titanium', 'Natural Titanium', 'Desert Titanium'], { group: 'iPhone 16', hl: ['6.9-inch Super Retina XDR display with ProMotion', 'A18 Pro chip', 'Camera Control', '5x Telephoto camera'] }),
  iphone('iPhone 16 Pro', '16 Pro', 2024, [128, 256, 512, 1000], ['Black Titanium', 'White Titanium', 'Natural Titanium', 'Desert Titanium'], { group: 'iPhone 16', hl: ['6.3-inch Super Retina XDR display with ProMotion', 'A18 Pro chip', 'Camera Control', '5x Telephoto camera'] }),
  iphone('iPhone 16 Plus', '16 Plus', 2024, [128, 256, 512], ['Black', 'White', 'Pink', 'Teal', 'Ultramarine'], { group: 'iPhone 16', hl: ['6.7-inch Super Retina XDR display', 'A18 chip', 'Camera Control', 'Action button'] }),
  iphone('iPhone 16', '16', 2024, [128, 256, 512], ['Black', 'White', 'Pink', 'Teal', 'Ultramarine'], { group: 'iPhone 16', hl: ['6.1-inch Super Retina XDR display', 'A18 chip', 'Camera Control', 'Action button'] }),
  iphone('iPhone 15 Pro Max', '15 Pro Max', 2023, [256, 512, 1000], ['Black Titanium', 'White Titanium', 'Blue Titanium', 'Natural Titanium'], { group: 'iPhone 15', hl: ['6.7-inch Super Retina XDR display with ProMotion', 'A17 Pro chip', 'Titanium design', '5x Telephoto camera', 'Action button'] }),
  iphone('iPhone 15 Pro', '15 Pro', 2023, [128, 256, 512, 1000], ['Black Titanium', 'White Titanium', 'Blue Titanium', 'Natural Titanium'], { group: 'iPhone 15', hl: ['6.1-inch Super Retina XDR display with ProMotion', 'A17 Pro chip', 'Titanium design', 'Action button'] }),
  iphone('iPhone 15 Plus', '15 Plus', 2023, [128, 256, 512], ['Black', 'Blue', 'Green', 'Yellow', 'Pink'], { group: 'iPhone 15', hl: ['6.7-inch Super Retina XDR display', 'Dynamic Island', '48MP Main camera', 'USB-C'] }),
  iphone('iPhone 15', '15', 2023, [128, 256, 512], ['Black', 'Blue', 'Green', 'Yellow', 'Pink'], { group: 'iPhone 15', hl: ['6.1-inch Super Retina XDR display', 'Dynamic Island', '48MP Main camera', 'USB-C'] }),
  iphone('iPhone 14 Pro Max', '14 Pro Max', 2022, [128, 256, 512, 1000], ['Deep Purple', 'Space Black', 'Silver', 'Gold'], { group: 'iPhone 14', hl: ['6.7-inch display with ProMotion and Always-On', 'A16 Bionic chip', 'Dynamic Island', '48MP Main camera'] }),
  iphone('iPhone 14 Pro', '14 Pro', 2022, [128, 256, 512, 1000], ['Deep Purple', 'Space Black', 'Silver', 'Gold'], { group: 'iPhone 14', hl: ['6.1-inch display with ProMotion and Always-On', 'A16 Bionic chip', 'Dynamic Island', '48MP Main camera'] }),
  iphone('iPhone 14 Plus', '14 Plus', 2022, [128, 256, 512], ['Midnight', 'Starlight', 'Blue', 'Purple', '(PRODUCT)RED', 'Yellow'], { group: 'iPhone 14', hl: ['6.7-inch Super Retina XDR display', 'A15 Bionic chip', 'Crash Detection'] }),
  iphone('iPhone 14', '14', 2022, [128, 256, 512], ['Midnight', 'Starlight', 'Blue', 'Purple', '(PRODUCT)RED', 'Yellow'], { group: 'iPhone 14', hl: ['6.1-inch Super Retina XDR display', 'A15 Bionic chip', 'Crash Detection'] }),
  iphone('iPhone 13 Pro Max', '13 Pro Max', 2021, [128, 256, 512, 1000], ['Sierra Blue', 'Graphite', 'Gold', 'Silver', 'Alpine Green'], { group: 'iPhone 13', hl: ['6.7-inch display with ProMotion', 'A15 Bionic chip', 'Pro camera system'] }),
  iphone('iPhone 13 Pro', '13 Pro', 2021, [128, 256, 512, 1000], ['Sierra Blue', 'Graphite', 'Gold', 'Silver', 'Alpine Green'], { group: 'iPhone 13', hl: ['6.1-inch display with ProMotion', 'A15 Bionic chip', 'Pro camera system'] }),
  iphone('iPhone 13', '13', 2021, [128, 256, 512], ['Midnight', 'Starlight', 'Blue', 'Pink', '(PRODUCT)RED', 'Green'], { group: 'iPhone 13', hl: ['6.1-inch Super Retina XDR display', 'A15 Bionic chip', 'Dual camera system'] }),
  iphone('iPhone 13 mini', '13 mini', 2021, [128, 256, 512], ['Midnight', 'Starlight', 'Blue', 'Pink', '(PRODUCT)RED', 'Green'], { group: 'iPhone 13', hl: ['5.4-inch Super Retina XDR display', 'A15 Bionic chip'] }),
  iphone('iPhone SE (3rd generation)', 'SE (2022)', 2022, [64, 128, 256], ['Midnight', 'Starlight', '(PRODUCT)RED'], { group: 'iPhone SE', hl: ['4.7-inch Retina HD display', 'A15 Bionic chip', 'Touch ID', '5G'], tell: 'Home button with Touch ID; 5G in Settings → Cellular' }),
  iphone('iPhone SE (2nd generation)', 'SE (2020)', 2020, [64, 128, 256], ['Black', 'White', '(PRODUCT)RED'], { group: 'iPhone SE', hl: ['4.7-inch Retina HD display', 'A13 Bionic chip', 'Touch ID'], tell: 'Home button; black front on every colour; no 5G' }),
  iphone('iPhone 12 Pro Max', '12 Pro Max', 2020, [128, 256, 512], ['Pacific Blue', 'Graphite', 'Silver', 'Gold'], { group: 'iPhone 12', hl: ['6.7-inch Super Retina XDR display', 'A14 Bionic chip', 'LiDAR scanner', '5G'] }),
  iphone('iPhone 12 Pro', '12 Pro', 2020, [128, 256, 512], ['Pacific Blue', 'Graphite', 'Silver', 'Gold'], { group: 'iPhone 12', hl: ['6.1-inch Super Retina XDR display', 'A14 Bionic chip', 'LiDAR scanner', '5G'] }),
  iphone('iPhone 12', '12', 2020, [64, 128, 256], ['Black', 'White', '(PRODUCT)RED', 'Green', 'Blue', 'Purple'], { group: 'iPhone 12', hl: ['6.1-inch Super Retina XDR display', 'A14 Bionic chip', '5G', 'MagSafe'] }),
  iphone('iPhone 12 mini', '12 mini', 2020, [64, 128, 256], ['Black', 'White', '(PRODUCT)RED', 'Green', 'Blue', 'Purple'], { group: 'iPhone 12', hl: ['5.4-inch Super Retina XDR display', 'A14 Bionic chip', '5G', 'MagSafe'] }),
  iphone('iPhone 11 Pro Max', '11 Pro Max', 2019, [64, 256, 512], ['Midnight Green', 'Space Gray', 'Silver', 'Gold'], { group: 'iPhone 11', hl: ['6.5-inch Super Retina XDR display', 'A13 Bionic chip', 'Triple camera'] }),
  iphone('iPhone 11 Pro', '11 Pro', 2019, [64, 256, 512], ['Midnight Green', 'Space Gray', 'Silver', 'Gold'], { group: 'iPhone 11', hl: ['5.8-inch Super Retina XDR display', 'A13 Bionic chip', 'Triple camera'] }),
  iphone('iPhone 11', '11', 2019, [64, 128, 256], ['Black', 'Green', 'Yellow', 'Purple', '(PRODUCT)RED', 'White'], { group: 'iPhone 11', hl: ['6.1-inch Liquid Retina display', 'A13 Bionic chip', 'Dual camera'] }),
];

// ---- AirPods ----
const AIRPODS = [
  V('AirPods Pro 3', 'Pro 3', 2025, { Model: 'AirPods Pro 3', 'Noise cancellation': 'Active Noise Cancellation', Connector: 'USB-C' }, { hl: ['Active Noise Cancellation', 'Heart-rate sensing', 'USB-C MagSafe charging case'], tell: 'Newest Pro; heart-rate sensing in the earbuds' }),
  V('AirPods Pro (2nd generation) with MagSafe Case (USB-C)', 'Pro 2 (USB-C)', 2023, { Model: 'AirPods Pro (2nd generation)', 'Noise cancellation': 'Active Noise Cancellation', Connector: 'USB-C' }, { hl: ['Active Noise Cancellation and Adaptive Audio', 'Transparency mode', 'MagSafe Charging Case (USB-C) with speaker and lanyard loop'], tell: 'USB-C port on the case; speaker holes on the bottom; lanyard loop on the side' }),
  V('AirPods Pro (2nd generation) with MagSafe Case (Lightning)', 'Pro 2 (Lightning)', 2022, { Model: 'AirPods Pro (2nd generation)', 'Noise cancellation': 'Active Noise Cancellation', Connector: 'Lightning' }, { hl: ['Active Noise Cancellation', 'Adaptive Transparency', 'MagSafe Charging Case with speaker and lanyard loop'], tell: 'Lightning port, but the case has speaker holes and a lanyard loop' }),
  V('AirPods Pro (1st generation)', 'Pro 1', 2019, { Model: 'AirPods Pro (1st generation)', 'Noise cancellation': 'Active Noise Cancellation', Connector: 'Lightning' }, { hl: ['Active Noise Cancellation', 'Transparency mode', 'Wireless Charging Case'], tell: 'Lightning port; no speaker holes or lanyard loop on the case' }),
  V('AirPods 4 with Active Noise Cancellation', '4 ANC', 2024, { Model: 'AirPods 4', 'Noise cancellation': 'Active Noise Cancellation', Connector: 'USB-C' }, { hl: ['Active Noise Cancellation', 'Open-ear design', 'USB-C case with wireless charging and Find My speaker'], tell: 'No ear tips; the case has a speaker and wireless charging' }),
  V('AirPods 4', '4', 2024, { Model: 'AirPods 4', 'Noise cancellation': 'None', Connector: 'USB-C' }, { hl: ['Open-ear design', 'Personalized Spatial Audio', 'USB-C charging case'], tell: 'No ear tips; USB-C; no speaker on the case' }),
  V('AirPods (3rd generation)', '3rd gen', 2021, { Model: 'AirPods (3rd generation)', Connector: 'Lightning' }, { hl: ['Spatial Audio', 'Sweat and water resistant', 'Lightning or MagSafe charging case'], tell: 'Short stems with force sensors; Lightning' }),
  V('AirPods (2nd generation)', '2nd gen', 2019, { Model: 'AirPods (2nd generation)', Connector: 'Lightning' }, { hl: ['"Hey Siri"', 'Lightning charging case'], tell: 'Long stems; tap to control' }),
  V('AirPods (1st generation)', '1st gen', 2016, { Model: 'AirPods (1st generation)', Connector: 'Lightning' }, { hl: ['Lightning charging case'], tell: 'Long stems; the first model' }),
  V('AirPods Max (USB-C)', 'Max (USB-C)', 2024, { Model: 'AirPods Max', Connector: 'USB-C' }, { cat: 'headphones', opts: { color: ['Midnight', 'Starlight', 'Blue', 'Purple', 'Orange'] }, hl: ['Active Noise Cancellation', 'Computational audio', 'Smart Case'] }),
  V('AirPods Max (Lightning)', 'Max (Lightning)', 2020, { Model: 'AirPods Max', Connector: 'Lightning' }, { cat: 'headphones', opts: { color: ['Space Gray', 'Silver', 'Sky Blue', 'Green', 'Pink'] }, hl: ['Active Noise Cancellation', 'Computational audio', 'Smart Case'] }),
];

// ---- Apple Watch ----
const watch = (name, short, year, sizes, x = {}) => V(name, short, year, { Model: name }, { opts: { size: sizes.map((n) => `${n} mm`), ...(x.opts ?? {}) }, hl: x.hl, group: x.group, tell: x.tell });
const WATCHES = [
  watch('Apple Watch Ultra 3', 'Ultra 3', 2025, [49], { group: 'Ultra', opts: { material: ['Titanium'], color: ['Natural', 'Black'] }, hl: ['49mm titanium case', 'Always-On display', 'Satellite SOS'] }),
  watch('Apple Watch Ultra 2', 'Ultra 2', 2023, [49], { group: 'Ultra', opts: { material: ['Titanium'], color: ['Natural', 'Black'] }, hl: ['49mm titanium case', 'Precision dual-frequency GPS', 'Up to 36 hours of battery'] }),
  watch('Apple Watch Ultra', 'Ultra', 2022, [49], { group: 'Ultra', opts: { material: ['Titanium'] }, hl: ['49mm titanium case', 'Action button', 'Dive-ready'] }),
  watch('Apple Watch Series 11', 'Series 11', 2025, [42, 46], { group: 'Series', hl: ['Thinnest Apple Watch design', 'Always-On display'] }),
  watch('Apple Watch Series 10', 'Series 10', 2024, [42, 46], { group: 'Series', hl: ['Thinnest Apple Watch design', 'Wide-angle OLED display', 'Fast charging'] }),
  watch('Apple Watch Series 9', 'Series 9', 2023, [41, 45], { group: 'Series', hl: ['S9 chip', 'Double tap gesture', 'Always-On Retina display'] }),
  watch('Apple Watch Series 8', 'Series 8', 2022, [41, 45], { group: 'Series', hl: ['Temperature sensing', 'Crash Detection', 'Always-On Retina display'] }),
  watch('Apple Watch Series 7', 'Series 7', 2021, [41, 45], { group: 'Series', hl: ['Larger Always-On Retina display', 'Fast charging'] }),
  watch('Apple Watch Series 6', 'Series 6', 2020, [40, 44], { group: 'Series', hl: ['Blood Oxygen app', 'Always-On Retina display'] }),
  watch('Apple Watch Series 5', 'Series 5', 2019, [40, 44], { group: 'Series', hl: ['Always-On Retina display', 'Compass'] }),
  watch('Apple Watch Series 4', 'Series 4', 2018, [40, 44], { group: 'Series', hl: ['ECG app', 'Fall Detection'] }),
  watch('Apple Watch Series 3', 'Series 3', 2017, [38, 42], { group: 'Series', hl: ['GPS', 'Water resistant'] }),
  watch('Apple Watch SE (3rd generation)', 'SE 3', 2025, [40, 44], { group: 'SE', hl: ['Always-On display', 'Crash Detection'] }),
  watch('Apple Watch SE (2nd generation)', 'SE 2', 2022, [40, 44], { group: 'SE', hl: ['Crash Detection', 'Retina display'] }),
  watch('Apple Watch SE (1st generation)', 'SE 1', 2020, [40, 44], { group: 'SE', hl: ['Retina display', 'Fall Detection'] }),
];

// ---- iPad ----
const ipad = (name, short, year, storage, x = {}) => V(name, short, year, { Model: name, ...(x.specs ?? {}) }, { opts: { storage: GB(...storage), color: x.color }, group: x.group, hl: x.hl, tell: x.tell });
const IPADS = [
  ipad('iPad Pro 13-inch (M5)', 'Pro 13" M5', 2025, [256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Black', 'Silver'], hl: ['M5 chip', 'Ultra Retina XDR (OLED) display', 'Apple Pencil Pro support'] }),
  ipad('iPad Pro 11-inch (M5)', 'Pro 11" M5', 2025, [256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Black', 'Silver'], hl: ['M5 chip', 'Ultra Retina XDR (OLED) display', 'Apple Pencil Pro support'] }),
  ipad('iPad Pro 13-inch (M4)', 'Pro 13" M4', 2024, [256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Black', 'Silver'], hl: ['M4 chip', 'Ultra Retina XDR (OLED) display', 'Apple Pencil Pro support'] }),
  ipad('iPad Pro 11-inch (M4)', 'Pro 11" M4', 2024, [256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Black', 'Silver'], hl: ['M4 chip', 'Ultra Retina XDR (OLED) display', 'Apple Pencil Pro support'] }),
  ipad('iPad Pro 12.9-inch (6th generation)', 'Pro 12.9" M2', 2022, [128, 256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Gray', 'Silver'], hl: ['M2 chip', 'Liquid Retina XDR display', 'Apple Pencil hover'] }),
  ipad('iPad Pro 11-inch (4th generation)', 'Pro 11" M2', 2022, [128, 256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Gray', 'Silver'], hl: ['M2 chip', 'ProMotion Liquid Retina display'] }),
  ipad('iPad Pro 12.9-inch (5th generation)', 'Pro 12.9" M1', 2021, [128, 256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Gray', 'Silver'], hl: ['M1 chip', 'Liquid Retina XDR display'] }),
  ipad('iPad Pro 11-inch (3rd generation)', 'Pro 11" M1', 2021, [128, 256, 512, 1000, 2000], { group: 'iPad Pro', color: ['Space Gray', 'Silver'], hl: ['M1 chip', 'ProMotion Liquid Retina display'] }),
  ipad('iPad Air 13-inch (M3)', 'Air 13" M3', 2025, [128, 256, 512, 1000], { group: 'iPad Air', color: ['Space Gray', 'Blue', 'Purple', 'Starlight'], hl: ['M3 chip', 'Liquid Retina display', 'Apple Pencil Pro support'] }),
  ipad('iPad Air 11-inch (M3)', 'Air 11" M3', 2025, [128, 256, 512, 1000], { group: 'iPad Air', color: ['Space Gray', 'Blue', 'Purple', 'Starlight'], hl: ['M3 chip', 'Liquid Retina display', 'Apple Pencil Pro support'] }),
  ipad('iPad Air 13-inch (M2)', 'Air 13" M2', 2024, [128, 256, 512, 1000], { group: 'iPad Air', color: ['Space Gray', 'Blue', 'Purple', 'Starlight'], hl: ['M2 chip', 'Liquid Retina display', 'Landscape front camera'] }),
  ipad('iPad Air 11-inch (M2)', 'Air 11" M2', 2024, [128, 256, 512, 1000], { group: 'iPad Air', color: ['Space Gray', 'Blue', 'Purple', 'Starlight'], hl: ['M2 chip', 'Liquid Retina display', 'Landscape front camera'] }),
  ipad('iPad Air (5th generation)', 'Air 5 (M1)', 2022, [64, 256], { group: 'iPad Air', color: ['Space Gray', 'Starlight', 'Pink', 'Purple', 'Blue'], hl: ['M1 chip', '10.9-inch Liquid Retina display', 'USB-C'] }),
  ipad('iPad Air (4th generation)', 'Air 4', 2020, [64, 256], { group: 'iPad Air', color: ['Space Gray', 'Silver', 'Rose Gold', 'Green', 'Sky Blue'], hl: ['A14 Bionic chip', '10.9-inch Liquid Retina display', 'Touch ID in the top button'] }),
  ipad('iPad mini (A17 Pro)', 'mini (A17 Pro)', 2024, [128, 256, 512], { group: 'iPad mini', color: ['Space Gray', 'Blue', 'Purple', 'Starlight'], hl: ['A17 Pro chip', '8.3-inch Liquid Retina display', 'Apple Pencil Pro support'] }),
  ipad('iPad mini (6th generation)', 'mini 6', 2021, [64, 256], { group: 'iPad mini', color: ['Space Gray', 'Pink', 'Purple', 'Starlight'], hl: ['A15 Bionic chip', '8.3-inch Liquid Retina display', 'USB-C'] }),
  ipad('iPad mini (5th generation)', 'mini 5', 2019, [64, 256], { group: 'iPad mini', color: ['Space Gray', 'Silver', 'Gold'], hl: ['A12 Bionic chip', '7.9-inch Retina display', 'Home button'] }),
  ipad('iPad (A16)', 'iPad (A16)', 2025, [128, 256, 512], { group: 'iPad', color: ['Silver', 'Blue', 'Pink', 'Yellow'], hl: ['A16 chip', '11-inch Liquid Retina display', 'USB-C'] }),
  ipad('iPad (10th generation)', 'iPad 10', 2022, [64, 256], { group: 'iPad', color: ['Silver', 'Blue', 'Pink', 'Yellow'], hl: ['A14 Bionic chip', '10.9-inch Liquid Retina display', 'USB-C'] }),
  ipad('iPad (9th generation)', 'iPad 9', 2021, [64, 256], { group: 'iPad', color: ['Space Gray', 'Silver'], hl: ['A13 Bionic chip', '10.2-inch Retina display', 'Home button with Touch ID'] }),
];

// ---- Mac ----
const mac = (name, short, year, x = {}) => V(name, short, year, { Model: name, Processor: x.chip ?? '', 'Screen Size': x.screen ?? '' }, { opts: { color: x.color ?? ['Space Gray', 'Silver'] }, group: x.group, hl: x.hl, tell: x.tell });
const MACS = [
  mac('MacBook Air 15-inch (M4, 2025)', 'Air 15" M4', 2025, { chip: 'Apple M4', screen: '15.3 in', group: 'MacBook Air', color: ['Sky Blue', 'Silver', 'Starlight', 'Midnight'], hl: ['Apple M4 chip', '15.3-inch Liquid Retina display', 'Up to 18 hours of battery'] }),
  mac('MacBook Air 13-inch (M4, 2025)', 'Air 13" M4', 2025, { chip: 'Apple M4', screen: '13.6 in', group: 'MacBook Air', color: ['Sky Blue', 'Silver', 'Starlight', 'Midnight'], hl: ['Apple M4 chip', '13.6-inch Liquid Retina display', 'Up to 18 hours of battery'] }),
  mac('MacBook Air 15-inch (M3, 2024)', 'Air 15" M3', 2024, { chip: 'Apple M3', screen: '15.3 in', group: 'MacBook Air', color: ['Midnight', 'Starlight', 'Space Gray', 'Silver'], hl: ['Apple M3 chip', '15.3-inch Liquid Retina display', 'MagSafe charging'] }),
  mac('MacBook Air 13-inch (M3, 2024)', 'Air 13" M3', 2024, { chip: 'Apple M3', screen: '13.6 in', group: 'MacBook Air', color: ['Midnight', 'Starlight', 'Space Gray', 'Silver'], hl: ['Apple M3 chip', '13.6-inch Liquid Retina display', 'MagSafe charging'] }),
  mac('MacBook Air 15-inch (M2, 2023)', 'Air 15" M2', 2023, { chip: 'Apple M2', screen: '15.3 in', group: 'MacBook Air', color: ['Midnight', 'Starlight', 'Space Gray', 'Silver'], hl: ['Apple M2 chip', '15.3-inch Liquid Retina display'] }),
  mac('MacBook Air 13-inch (M2, 2022)', 'Air 13" M2', 2022, { chip: 'Apple M2', screen: '13.6 in', group: 'MacBook Air', color: ['Midnight', 'Starlight', 'Space Gray', 'Silver'], hl: ['Apple M2 chip', '13.6-inch Liquid Retina display', 'MagSafe charging'] }),
  mac('MacBook Air (M1, 2020)', 'Air M1', 2020, { chip: 'Apple M1', screen: '13.3 in', group: 'MacBook Air', color: ['Space Gray', 'Silver', 'Gold'], hl: ['Apple M1 chip', '13.3-inch Retina display', 'Fanless, silent design'], tell: 'Wedge shape; no MagSafe; two USB-C ports' }),
  mac('MacBook Pro 14-inch (M4 / M4 Pro / M4 Max, 2024)', 'Pro 14" M4', 2024, { chip: 'Apple M4 family', screen: '14.2 in', group: 'MacBook Pro', color: ['Space Black', 'Silver'], hl: ['Apple M4-family chip', 'Liquid Retina XDR display', 'Thunderbolt ports, HDMI, SD card slot'] }),
  mac('MacBook Pro 16-inch (M4 Pro / M4 Max, 2024)', 'Pro 16" M4', 2024, { chip: 'Apple M4 Pro / Max', screen: '16.2 in', group: 'MacBook Pro', color: ['Space Black', 'Silver'], hl: ['Apple M4 Pro or M4 Max chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 14-inch (M3 / M3 Pro / M3 Max, 2023)', 'Pro 14" M3', 2023, { chip: 'Apple M3 family', screen: '14.2 in', group: 'MacBook Pro', color: ['Space Black', 'Space Gray', 'Silver'], hl: ['Apple M3-family chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 16-inch (M3 Pro / M3 Max, 2023)', 'Pro 16" M3', 2023, { chip: 'Apple M3 Pro / Max', screen: '16.2 in', group: 'MacBook Pro', color: ['Space Black', 'Silver'], hl: ['Apple M3 Pro or M3 Max chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 14-inch (M2 Pro / M2 Max, 2023)', 'Pro 14" M2', 2023, { chip: 'Apple M2 Pro / Max', screen: '14.2 in', group: 'MacBook Pro', hl: ['Apple M2 Pro or M2 Max chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 16-inch (M2 Pro / M2 Max, 2023)', 'Pro 16" M2', 2023, { chip: 'Apple M2 Pro / Max', screen: '16.2 in', group: 'MacBook Pro', hl: ['Apple M2 Pro or M2 Max chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 14-inch (M1 Pro / M1 Max, 2021)', 'Pro 14" M1', 2021, { chip: 'Apple M1 Pro / Max', screen: '14.2 in', group: 'MacBook Pro', hl: ['Apple M1 Pro or M1 Max chip', 'Liquid Retina XDR display', 'MagSafe 3, HDMI, SD card slot'] }),
  mac('MacBook Pro 16-inch (M1 Pro / M1 Max, 2021)', 'Pro 16" M1', 2021, { chip: 'Apple M1 Pro / Max', screen: '16.2 in', group: 'MacBook Pro', hl: ['Apple M1 Pro or M1 Max chip', 'Liquid Retina XDR display'] }),
  mac('MacBook Pro 13-inch (M2, 2022)', 'Pro 13" M2', 2022, { chip: 'Apple M2', screen: '13.3 in', group: 'MacBook Pro', hl: ['Apple M2 chip', 'Touch Bar', 'Up to 20 hours of battery'] }),
  mac('MacBook Pro 13-inch (M1, 2020)', 'Pro 13" M1', 2020, { chip: 'Apple M1', screen: '13.3 in', group: 'MacBook Pro', hl: ['Apple M1 chip', 'Touch Bar', 'Up to 20 hours of battery'] }),
  mac('Mac mini (M4, 2024)', 'Mac mini M4', 2024, { chip: 'Apple M4 / M4 Pro', group: 'Desktop', color: ['Silver'], hl: ['Apple M4 or M4 Pro chip', 'Compact 5-inch design', 'Front USB-C ports'] }),
  mac('Mac mini (M2, 2023)', 'Mac mini M2', 2023, { chip: 'Apple M2 / M2 Pro', group: 'Desktop', color: ['Silver'], hl: ['Apple M2 or M2 Pro chip'] }),
  mac('iMac 24-inch (M4, 2024)', 'iMac M4', 2024, { chip: 'Apple M4', screen: '24 in', group: 'Desktop', color: ['Blue', 'Purple', 'Pink', 'Orange', 'Yellow', 'Green', 'Silver'], hl: ['Apple M4 chip', '4.5K Retina display', '12MP Center Stage camera'] }),
  mac('iMac 24-inch (M3, 2023)', 'iMac M3', 2023, { chip: 'Apple M3', screen: '24 in', group: 'Desktop', color: ['Blue', 'Purple', 'Pink', 'Orange', 'Yellow', 'Green', 'Silver'], hl: ['Apple M3 chip', '4.5K Retina display'] }),
  mac('iMac 24-inch (M1, 2021)', 'iMac M1', 2021, { chip: 'Apple M1', screen: '24 in', group: 'Desktop', color: ['Blue', 'Purple', 'Pink', 'Orange', 'Yellow', 'Green', 'Silver'], hl: ['Apple M1 chip', '4.5K Retina display'] }),
];

const OTHER_APPLE = [
  P('apple-pencil', 'Apple Pencil', 'Apple', 'tablet', ['pencil', 'ipad pencil', 'stylus'], [
    V('Apple Pencil Pro', 'Pencil Pro', 2024, { Model: 'Apple Pencil Pro' }, { hl: ['Squeeze and barrel roll', 'Pairs and charges magnetically'], tell: 'Matte, flat side; works with M4 iPad Pro, M2/M3 iPad Air, iPad mini (A17 Pro)' }),
    V('Apple Pencil (USB-C)', 'Pencil (USB-C)', 2023, { Model: 'Apple Pencil (USB-C)' }, { hl: ['Charges by USB-C', 'Attaches magnetically'], tell: 'Sliding cap hides a USB-C port' }),
    V('Apple Pencil (2nd generation)', 'Pencil 2', 2018, { Model: 'Apple Pencil (2nd generation)' }, { hl: ['Pairs and charges magnetically', 'Double-tap to switch tools'], tell: 'Matte, one flat side; no cap' }),
    V('Apple Pencil (1st generation)', 'Pencil 1', 2015, { Model: 'Apple Pencil (1st generation)' }, { hl: ['Lightning connector under the cap'], tell: 'Glossy, fully round; a cap over a Lightning plug' }),
  ], { ask: 'Which Apple Pencil?' }),
  P('apple-tv', 'Apple TV 4K', 'Apple', 'smarthome', ['apple tv', 'appletv'], [
    V('Apple TV 4K (3rd generation)', '3rd gen (2022)', 2022, { Model: 'Apple TV 4K (3rd generation)' }, { opts: { storage: GB(64, 128) }, hl: ['A15 Bionic chip', 'Siri Remote with USB-C', 'HDR10+ and Dolby Vision'] }),
    V('Apple TV 4K (2nd generation)', '2nd gen (2021)', 2021, { Model: 'Apple TV 4K (2nd generation)' }, { hl: ['A12 Bionic chip', 'Siri Remote', 'Dolby Vision'] }),
  ]),
  P('homepod', 'HomePod', 'Apple', 'speaker', ['home pod', 'homepod mini'], [
    V('HomePod (2nd generation)', 'HomePod 2', 2023, { Model: 'HomePod (2nd generation)' }, { opts: { color: ['Midnight', 'White'] }, hl: ['Room-filling sound', 'Temperature and humidity sensors'] }),
    V('HomePod mini', 'mini', 2020, { Model: 'HomePod mini' }, { opts: { color: ['Space Gray', 'White', 'Blue', 'Yellow', 'Orange', 'Midnight'] }, hl: ['360° audio', 'Smart home hub'] }),
  ]),
  P('airtag', 'AirTag', 'Apple', 'smarthome', ['air tag', 'airtags'], [V('AirTag', 'AirTag', 2021, { Model: 'AirTag' }, { hl: ['Precision Finding with Find My', 'Replaceable battery'] })]),
];

export const APPLE = [
  P('iphone', 'iPhone', 'Apple', 'phone', ['iphone', 'apple phone', 'i phone'], IPHONES, { ask: 'Which iPhone?' }),
  P('airpods', 'AirPods', 'Apple', 'earbuds', ['airpods', 'air pods', 'airpod', 'apple earbuds', 'airpods pro', 'airpods max'], AIRPODS, { ask: 'Which AirPods?', tell: 'Settings → Bluetooth → ⓘ next to them shows the exact model' }),
  P('apple-watch', 'Apple Watch', 'Apple', 'smartwatch', ['apple watch', 'iwatch', 'i watch', 'watch ultra'], WATCHES, { ask: 'Which Apple Watch?', tell: 'Watch app on the iPhone → General → About shows the model' }),
  P('ipad', 'iPad', 'Apple', 'tablet', ['ipad', 'i pad', 'ipad pro', 'ipad air', 'ipad mini'], IPADS, { ask: 'Which iPad?', tell: 'Settings → General → About → Model Name' }),
  P('mac', 'Mac', 'Apple', 'laptop', ['macbook', 'mac book', 'macbook air', 'macbook pro', 'imac', 'mac mini', 'mac'], MACS, { ask: 'Which Mac?', tell: ' → About This Mac shows the model and chip' }),
  ...OTHER_APPLE,
];
