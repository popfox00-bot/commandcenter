// Sell's catalog: phones and tablets beyond Apple, audio, cameras, gaming, smart home. (See catalog-apple.js for the shape.)
import { P, V } from './catalog-apple.js';

const GB = (...n) => n.map((x) => (x >= 1000 ? `${x / 1000} TB` : `${x} GB`));
const m = (name, short, year, x = {}) => V(name, short, year, { Model: name, ...(x.specs ?? {}) }, { opts: x.opts, hl: x.hl, group: x.group, tell: x.tell, cat: x.cat });

export const TECH = [
  // ---- Samsung ----
  P('galaxy-s', 'Samsung Galaxy S', 'Samsung', 'phone', ['galaxy', 'samsung', 'galaxy s', 's25', 's24', 's23', 's22', 's21', 'samsung phone'], [
    m('Samsung Galaxy S25 Ultra', 'S25 Ultra', 2025, { group: 'S25', opts: { storage: GB(256, 512, 1000) }, hl: ['6.9-inch QHD+ display', 'Built-in S Pen', '200MP camera'] }),
    m('Samsung Galaxy S25+', 'S25+', 2025, { group: 'S25', opts: { storage: GB(256, 512) }, hl: ['6.7-inch QHD+ display', 'Galaxy AI'] }),
    m('Samsung Galaxy S25', 'S25', 2025, { group: 'S25', opts: { storage: GB(128, 256) }, hl: ['6.2-inch display', 'Galaxy AI'] }),
    m('Samsung Galaxy S24 Ultra', 'S24 Ultra', 2024, { group: 'S24', opts: { storage: GB(256, 512, 1000) }, hl: ['Titanium frame', 'Built-in S Pen', '200MP camera'] }),
    m('Samsung Galaxy S24+', 'S24+', 2024, { group: 'S24', opts: { storage: GB(256, 512) }, hl: ['6.7-inch QHD+ display', 'Galaxy AI'] }),
    m('Samsung Galaxy S24', 'S24', 2024, { group: 'S24', opts: { storage: GB(128, 256, 512) }, hl: ['6.2-inch display', 'Galaxy AI'] }),
    m('Samsung Galaxy S24 FE', 'S24 FE', 2024, { group: 'S24', opts: { storage: GB(128, 256) } }),
    m('Samsung Galaxy S23 Ultra', 'S23 Ultra', 2023, { group: 'S23', opts: { storage: GB(256, 512, 1000) }, hl: ['Built-in S Pen', '200MP camera'] }),
    m('Samsung Galaxy S23+', 'S23+', 2023, { group: 'S23', opts: { storage: GB(256, 512) } }),
    m('Samsung Galaxy S23', 'S23', 2023, { group: 'S23', opts: { storage: GB(128, 256, 512) } }),
    m('Samsung Galaxy S22 Ultra', 'S22 Ultra', 2022, { group: 'S22', opts: { storage: GB(128, 256, 512, 1000) }, hl: ['Built-in S Pen'] }),
    m('Samsung Galaxy S22', 'S22', 2022, { group: 'S22', opts: { storage: GB(128, 256) } }),
    m('Samsung Galaxy S21 Ultra 5G', 'S21 Ultra', 2021, { group: 'S21', opts: { storage: GB(128, 256, 512) } }),
    m('Samsung Galaxy S21 5G', 'S21', 2021, { group: 'S21', opts: { storage: GB(128, 256) } }),
  ], { ask: 'Which Galaxy S?', tell: 'Settings → About phone shows the model name' }),
  P('galaxy-z', 'Samsung Galaxy Z Fold / Flip', 'Samsung', 'phone', ['fold', 'flip', 'z fold', 'z flip', 'galaxy fold', 'galaxy flip'], [
    m('Samsung Galaxy Z Fold7', 'Z Fold7', 2025, { group: 'Fold', opts: { storage: GB(256, 512, 1000) } }), m('Samsung Galaxy Z Fold6', 'Z Fold6', 2024, { group: 'Fold', opts: { storage: GB(256, 512, 1000) } }),
    m('Samsung Galaxy Z Fold5', 'Z Fold5', 2023, { group: 'Fold', opts: { storage: GB(256, 512, 1000) } }), m('Samsung Galaxy Z Fold4', 'Z Fold4', 2022, { group: 'Fold', opts: { storage: GB(256, 512, 1000) } }),
    m('Samsung Galaxy Z Flip7', 'Z Flip7', 2025, { group: 'Flip', opts: { storage: GB(256, 512) } }), m('Samsung Galaxy Z Flip6', 'Z Flip6', 2024, { group: 'Flip', opts: { storage: GB(256, 512) } }),
    m('Samsung Galaxy Z Flip5', 'Z Flip5', 2023, { group: 'Flip', opts: { storage: GB(256, 512) } }), m('Samsung Galaxy Z Flip4', 'Z Flip4', 2022, { group: 'Flip', opts: { storage: GB(128, 256, 512) } }),
  ], { ask: 'Which one?' }),
  P('galaxy-buds', 'Samsung Galaxy Buds', 'Samsung', 'earbuds', ['galaxy buds', 'samsung earbuds', 'buds'], [
    m('Samsung Galaxy Buds3 Pro', 'Buds3 Pro', 2024, { hl: ['Active Noise Cancellation', 'Blade lights'] }), m('Samsung Galaxy Buds3', 'Buds3', 2024),
    m('Samsung Galaxy Buds FE', 'Buds FE', 2023, { hl: ['Active Noise Cancellation'] }), m('Samsung Galaxy Buds2 Pro', 'Buds2 Pro', 2022, { hl: ['Active Noise Cancellation', '24-bit Hi-Fi audio'] }),
    m('Samsung Galaxy Buds2', 'Buds2', 2021, { hl: ['Active Noise Cancellation'] }), m('Samsung Galaxy Buds Live', 'Buds Live', 2020, { hl: ['Bean-shaped open design'] }),
  ], { ask: 'Which Galaxy Buds?' }),
  P('galaxy-watch', 'Samsung Galaxy Watch', 'Samsung', 'smartwatch', ['galaxy watch', 'samsung watch'], [
    m('Samsung Galaxy Watch Ultra', 'Watch Ultra', 2024, { opts: { size: ['47 mm'] } }), m('Samsung Galaxy Watch8', 'Watch8', 2025, { opts: { size: ['40 mm', '44 mm'] } }),
    m('Samsung Galaxy Watch7', 'Watch7', 2024, { opts: { size: ['40 mm', '44 mm'] } }), m('Samsung Galaxy Watch6', 'Watch6', 2023, { opts: { size: ['40 mm', '44 mm'] } }),
    m('Samsung Galaxy Watch6 Classic', 'Watch6 Classic', 2023, { opts: { size: ['43 mm', '47 mm'] }, hl: ['Rotating bezel'] }), m('Samsung Galaxy Watch5', 'Watch5', 2022, { opts: { size: ['40 mm', '44 mm'] } }),
    m('Samsung Galaxy Watch5 Pro', 'Watch5 Pro', 2022, { opts: { size: ['45 mm'] } }), m('Samsung Galaxy Watch4', 'Watch4', 2021, { opts: { size: ['40 mm', '44 mm'] } }),
  ], { ask: 'Which Galaxy Watch?' }),
  P('galaxy-tab', 'Samsung Galaxy Tab', 'Samsung', 'tablet', ['galaxy tab', 'samsung tablet', 'tab s9', 'tab s8'], [
    m('Samsung Galaxy Tab S10 Ultra', 'Tab S10 Ultra', 2024), m('Samsung Galaxy Tab S10+', 'Tab S10+', 2024), m('Samsung Galaxy Tab S9 Ultra', 'Tab S9 Ultra', 2023), m('Samsung Galaxy Tab S9+', 'Tab S9+', 2023),
    m('Samsung Galaxy Tab S9', 'Tab S9', 2023), m('Samsung Galaxy Tab S9 FE', 'Tab S9 FE', 2023), m('Samsung Galaxy Tab S8', 'Tab S8', 2022), m('Samsung Galaxy Tab A9+', 'Tab A9+', 2023),
  ], { ask: 'Which Galaxy Tab?' }),
  // ---- Google ----
  P('pixel', 'Google Pixel', 'Google', 'phone', ['pixel', 'google phone', 'pixel 9', 'pixel 8', 'pixel 7'], [
    m('Google Pixel 10 Pro XL', 'Pixel 10 Pro XL', 2025, { group: 'Pixel 10', opts: { storage: GB(256, 512, 1000) } }), m('Google Pixel 10 Pro', 'Pixel 10 Pro', 2025, { group: 'Pixel 10', opts: { storage: GB(128, 256, 512, 1000) } }), m('Google Pixel 10', 'Pixel 10', 2025, { group: 'Pixel 10', opts: { storage: GB(128, 256) } }),
    m('Google Pixel 9 Pro XL', 'Pixel 9 Pro XL', 2024, { group: 'Pixel 9', opts: { storage: GB(128, 256, 512, 1000) } }), m('Google Pixel 9 Pro', 'Pixel 9 Pro', 2024, { group: 'Pixel 9', opts: { storage: GB(128, 256, 512, 1000) } }),
    m('Google Pixel 9 Pro Fold', 'Pixel 9 Pro Fold', 2024, { group: 'Pixel 9', opts: { storage: GB(256, 512) } }), m('Google Pixel 9', 'Pixel 9', 2024, { group: 'Pixel 9', opts: { storage: GB(128, 256) } }), m('Google Pixel 9a', 'Pixel 9a', 2025, { group: 'Pixel 9', opts: { storage: GB(128, 256) } }),
    m('Google Pixel 8 Pro', 'Pixel 8 Pro', 2023, { group: 'Pixel 8', opts: { storage: GB(128, 256, 512, 1000) } }), m('Google Pixel 8', 'Pixel 8', 2023, { group: 'Pixel 8', opts: { storage: GB(128, 256) } }), m('Google Pixel 8a', 'Pixel 8a', 2024, { group: 'Pixel 8', opts: { storage: GB(128, 256) } }),
    m('Google Pixel 7 Pro', 'Pixel 7 Pro', 2022, { group: 'Pixel 7', opts: { storage: GB(128, 256, 512) } }), m('Google Pixel 7', 'Pixel 7', 2022, { group: 'Pixel 7', opts: { storage: GB(128, 256) } }), m('Google Pixel 7a', 'Pixel 7a', 2023, { group: 'Pixel 7', opts: { storage: GB(128) } }),
    m('Google Pixel 6 Pro', 'Pixel 6 Pro', 2021, { group: 'Pixel 6', opts: { storage: GB(128, 256, 512) } }), m('Google Pixel 6', 'Pixel 6', 2021, { group: 'Pixel 6', opts: { storage: GB(128, 256) } }),
  ], { ask: 'Which Pixel?', tell: 'Settings → About phone → Model' }),
  P('pixel-buds', 'Google Pixel Buds', 'Google', 'earbuds', ['pixel buds'], [m('Google Pixel Buds Pro 2', 'Buds Pro 2', 2024), m('Google Pixel Buds Pro', 'Buds Pro', 2022), m('Google Pixel Buds A-Series', 'Buds A-Series', 2021)], { ask: 'Which Pixel Buds?' }),
  P('pixel-watch', 'Google Pixel Watch', 'Google', 'smartwatch', ['pixel watch'], [m('Google Pixel Watch 3', 'Watch 3', 2024, { opts: { size: ['41 mm', '45 mm'] } }), m('Google Pixel Watch 2', 'Watch 2', 2023, { opts: { size: ['41 mm'] } }), m('Google Pixel Watch', 'Watch (1st gen)', 2022, { opts: { size: ['41 mm'] } })], { ask: 'Which Pixel Watch?' }),
  P('nest', 'Google Nest', 'Google', 'smarthome', ['nest', 'nest thermostat', 'nest hub', 'nest doorbell', 'nest cam'], [
    m('Google Nest Learning Thermostat (4th gen)', 'Learning Thermostat 4', 2024), m('Google Nest Learning Thermostat (3rd gen)', 'Learning Thermostat 3', 2015), m('Google Nest Thermostat', 'Nest Thermostat', 2020),
    m('Google Nest Hub (2nd gen)', 'Nest Hub 2', 2021), m('Google Nest Hub Max', 'Nest Hub Max', 2019), m('Google Nest Doorbell (battery)', 'Doorbell (battery)', 2021), m('Google Nest Cam (battery)', 'Cam (battery)', 2021),
  ], { ask: 'Which Nest?' }),
  // ---- Amazon ----
  P('kindle', 'Kindle', 'Amazon', 'tablet', ['kindle', 'e reader', 'ereader', 'paperwhite'], [
    m('Kindle Paperwhite (12th generation)', 'Paperwhite 12', 2024, { hl: ['7-inch glare-free display', 'Waterproof'] }), m('Kindle Paperwhite (11th generation)', 'Paperwhite 11', 2021, { hl: ['6.8-inch display', 'Warm light', 'USB-C'] }),
    m('Kindle Paperwhite (10th generation)', 'Paperwhite 10', 2018), m('Kindle Scribe', 'Scribe', 2022, { hl: ['10.2-inch display for reading and writing', 'Pen included'] }), m('Kindle Oasis (10th generation)', 'Oasis', 2019),
    m('Kindle Colorsoft', 'Colorsoft', 2024), m('Kindle (11th generation)', 'Kindle 11', 2022),
  ], { ask: 'Which Kindle?', tell: 'Settings → Device Info' }),
  P('echo', 'Amazon Echo', 'Amazon', 'smarthome', ['echo', 'alexa', 'echo dot', 'echo show'], [m('Echo Dot (5th Gen)', 'Echo Dot 5', 2022), m('Echo Dot (4th Gen)', 'Echo Dot 4', 2020), m('Echo (4th Gen)', 'Echo 4', 2020), m('Echo Show 8 (3rd Gen)', 'Echo Show 8', 2023), m('Echo Show 5 (3rd Gen)', 'Echo Show 5', 2023), m('Echo Pop', 'Echo Pop', 2023)], { ask: 'Which Echo?' }),
  P('ring', 'Ring', 'Ring', 'smarthome', ['ring', 'ring doorbell', 'video doorbell'], [m('Ring Battery Doorbell Plus', 'Battery Doorbell Plus', 2024), m('Ring Video Doorbell (2nd Gen)', 'Video Doorbell 2nd gen', 2020), m('Ring Video Doorbell 4', 'Doorbell 4', 2021), m('Ring Video Doorbell Pro 2', 'Doorbell Pro 2', 2021), m('Ring Stick Up Cam', 'Stick Up Cam', 2019), m('Ring Alarm kit', 'Alarm kit', 2020)], { ask: 'Which Ring?' }),
  // ---- headphones ----
  P('sony-wh', 'Sony WH-1000X', 'Sony', 'headphones', ['sony headphones', 'wh-1000xm5', 'xm5', 'xm4', 'xm3', 'wh1000xm4', 'sony xm'], [
    m('Sony WH-1000XM6', 'WH-1000XM6', 2025, { hl: ['Industry-leading noise cancelling', 'Folding design'] }), m('Sony WH-1000XM5', 'WH-1000XM5', 2022, { hl: ['Industry-leading noise cancelling', '30-hour battery'] }),
    m('Sony WH-1000XM4', 'WH-1000XM4', 2020, { hl: ['Noise cancelling', 'Speak-to-chat', '30-hour battery'] }), m('Sony WH-1000XM3', 'WH-1000XM3', 2018, { hl: ['Noise cancelling', '30-hour battery'] }),
  ], { ask: 'Which one?', tell: 'Printed inside the headband' }),
  P('sony-wf', 'Sony WF-1000X earbuds', 'Sony', 'earbuds', ['sony earbuds', 'wf-1000xm5', 'wf-1000xm4', 'wf1000xm5'], [m('Sony WF-1000XM5', 'WF-1000XM5', 2023), m('Sony WF-1000XM4', 'WF-1000XM4', 2021), m('Sony WF-1000XM3', 'WF-1000XM3', 2019)], { ask: 'Which one?' }),
  P('bose-qc', 'Bose QuietComfort', 'Bose', 'headphones', ['bose', 'quietcomfort', 'qc45', 'qc35', 'qc ultra', 'bose 700', 'bose headphones', 'bose earbuds'], [
    m('Bose QuietComfort Ultra Headphones (2nd gen)', 'QC Ultra Headphones 2', 2025), m('Bose QuietComfort Ultra Headphones', 'QC Ultra Headphones', 2023, { hl: ['World-class noise cancellation', 'Immersive Audio'] }),
    m('Bose QuietComfort Headphones', 'QC Headphones', 2023), m('Bose QuietComfort 45', 'QC45', 2021, { hl: ['Noise cancelling', '24-hour battery'] }), m('Bose QuietComfort 35 II', 'QC35 II', 2017),
    m('Bose Noise Cancelling Headphones 700', '700', 2019), m('Bose QuietComfort Ultra Earbuds', 'QC Ultra Earbuds', 2023, { cat: 'earbuds' }), m('Bose QuietComfort Earbuds II', 'QC Earbuds II', 2022, { cat: 'earbuds' }),
  ], { ask: 'Which Bose?' }),
  P('beats', 'Beats', 'Beats', 'headphones', ['beats', 'beats studio', 'powerbeats', 'beats solo', 'studio buds', 'beats fit pro'], [
    m('Beats Studio Pro', 'Studio Pro', 2023, { hl: ['Active Noise Cancelling', 'USB-C audio'] }), m('Beats Studio3 Wireless', 'Studio3', 2017), m('Beats Solo 4', 'Solo 4', 2024), m('Beats Solo3 Wireless', 'Solo3', 2016),
    m('Powerbeats Pro 2', 'Powerbeats Pro 2', 2025, { cat: 'earbuds' }), m('Powerbeats Pro', 'Powerbeats Pro', 2019, { cat: 'earbuds' }), m('Beats Fit Pro', 'Fit Pro', 2021, { cat: 'earbuds' }),
    m('Beats Studio Buds +', 'Studio Buds +', 2023, { cat: 'earbuds' }), m('Beats Studio Buds', 'Studio Buds', 2021, { cat: 'earbuds' }),
  ], { ask: 'Which Beats?' }),
  // ---- speakers ----
  P('sonos', 'Sonos', 'Sonos', 'speaker', ['sonos', 'sonos one', 'sonos era', 'sonos arc', 'sonos beam', 'sonos move', 'sonos roam'], [
    m('Sonos Era 100', 'Era 100', 2023), m('Sonos Era 300', 'Era 300', 2023), m('Sonos One (Gen 2)', 'One', 2019), m('Sonos Arc Ultra', 'Arc Ultra', 2024), m('Sonos Arc', 'Arc', 2020),
    m('Sonos Beam (Gen 2)', 'Beam 2', 2021), m('Sonos Ray', 'Ray', 2022), m('Sonos Sub (Gen 3)', 'Sub 3', 2020), m('Sonos Move 2', 'Move 2', 2023), m('Sonos Roam 2', 'Roam 2', 2024), m('Sonos Ace', 'Ace headphones', 2024, { cat: 'headphones' }),
  ], { ask: 'Which Sonos?' }),
  P('jbl', 'JBL speakers', 'JBL', 'speaker', ['jbl', 'jbl flip', 'jbl charge', 'boombox', 'jbl go'], [m('JBL Flip 6', 'Flip 6', 2022), m('JBL Flip 5', 'Flip 5', 2019), m('JBL Charge 5', 'Charge 5', 2021), m('JBL Boombox 3', 'Boombox 3', 2022), m('JBL Go 4', 'Go 4', 2024), m('JBL PartyBox 110', 'PartyBox 110', 2021)], { ask: 'Which JBL?' }),
  // ---- cameras & drones ----
  P('gopro', 'GoPro', 'GoPro', 'camera', ['gopro', 'go pro', 'hero 12', 'hero 11', 'hero 13'], [m('GoPro HERO13 Black', 'HERO13', 2024), m('GoPro HERO12 Black', 'HERO12', 2023), m('GoPro HERO11 Black', 'HERO11', 2022), m('GoPro HERO10 Black', 'HERO10', 2021), m('GoPro HERO9 Black', 'HERO9', 2020), m('GoPro MAX', 'MAX (360)', 2019)], { ask: 'Which GoPro?' }),
  P('canon', 'Canon camera', 'Canon', 'camera', ['canon', 'eos', 'rebel', 'canon r6', 'canon r5', 'canon r50'], [
    m('Canon EOS R5', 'EOS R5', 2020, { group: 'Mirrorless' }), m('Canon EOS R6 Mark II', 'EOS R6 II', 2022, { group: 'Mirrorless' }), m('Canon EOS R6', 'EOS R6', 2020, { group: 'Mirrorless' }), m('Canon EOS R8', 'EOS R8', 2023, { group: 'Mirrorless' }),
    m('Canon EOS R10', 'EOS R10', 2022, { group: 'Mirrorless' }), m('Canon EOS R50', 'EOS R50', 2023, { group: 'Mirrorless' }), m('Canon EOS RP', 'EOS RP', 2019, { group: 'Mirrorless' }),
    m('Canon EOS 5D Mark IV', '5D Mark IV', 2016, { group: 'DSLR' }), m('Canon EOS 90D', '90D', 2019, { group: 'DSLR' }), m('Canon EOS Rebel T7', 'Rebel T7', 2018, { group: 'DSLR' }), m('Canon EOS Rebel T8i', 'Rebel T8i', 2020, { group: 'DSLR' }),
    m('Canon PowerShot G7 X Mark III', 'G7 X III', 2019, { group: 'Compact' }),
  ], { ask: 'Which Canon?' }),
  P('sony-alpha', 'Sony Alpha camera', 'Sony', 'camera', ['sony camera', 'sony alpha', 'a7', 'a7iii', 'a7iv', 'a6400', 'zv-e10', 'a7c'], [
    m('Sony Alpha 7 IV', 'a7 IV', 2021), m('Sony Alpha 7 III', 'a7 III', 2018), m('Sony Alpha 7C II', 'a7C II', 2023), m('Sony Alpha 7C', 'a7C', 2020), m('Sony Alpha 7R V', 'a7R V', 2022),
    m('Sony Alpha 6700', 'a6700', 2023), m('Sony Alpha 6400', 'a6400', 2019), m('Sony ZV-E10', 'ZV-E10', 2021), m('Sony ZV-1', 'ZV-1', 2020),
  ], { ask: 'Which Sony?' }),
  P('nikon', 'Nikon camera', 'Nikon', 'camera', ['nikon', 'nikon z', 'z6', 'z5', 'd750', 'd3500'], [m('Nikon Z6 III', 'Z6 III', 2024), m('Nikon Z6 II', 'Z6 II', 2020), m('Nikon Z5', 'Z5', 2020), m('Nikon Zf', 'Zf', 2023), m('Nikon Z50', 'Z50', 2019), m('Nikon D750', 'D750', 2014), m('Nikon D3500', 'D3500', 2018)], { ask: 'Which Nikon?' }),
  P('fujifilm', 'Fujifilm camera', 'Fujifilm', 'camera', ['fujifilm', 'fuji', 'x100v', 'x100vi', 'xt5', 'x-t5', 'instax'], [m('Fujifilm X100VI', 'X100VI', 2024), m('Fujifilm X100V', 'X100V', 2020), m('Fujifilm X-T5', 'X-T5', 2022), m('Fujifilm X-T4', 'X-T4', 2020), m('Fujifilm X-S20', 'X-S20', 2023), m('Fujifilm Instax Mini 12', 'Instax Mini 12', 2023)], { ask: 'Which Fujifilm?' }),
  P('dji', 'DJI drone / gimbal', 'DJI', 'camera', ['dji', 'drone', 'mavic', 'dji mini', 'osmo', 'osmo pocket'], [m('DJI Mini 4 Pro', 'Mini 4 Pro', 2023, { group: 'Drones' }), m('DJI Mini 3 Pro', 'Mini 3 Pro', 2022, { group: 'Drones' }), m('DJI Mini 3', 'Mini 3', 2022, { group: 'Drones' }), m('DJI Air 3', 'Air 3', 2023, { group: 'Drones' }), m('DJI Mavic 3', 'Mavic 3', 2021, { group: 'Drones' }), m('DJI Osmo Pocket 3', 'Osmo Pocket 3', 2023, { group: 'Handheld' }), m('DJI Osmo Action 4', 'Osmo Action 4', 2023, { group: 'Handheld' })], { ask: 'Which DJI?' }),
  // ---- gaming ----
  P('playstation', 'PlayStation', 'Sony', 'console', ['ps5', 'ps4', 'playstation', 'play station', 'ps5 pro', 'ps5 slim'], [
    m('PlayStation 5 Pro', 'PS5 Pro', 2024, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5' }, opts: { storage: ['2 TB'] }, hl: ['Digital (disc drive sold separately)', '2TB SSD'] }),
    m('PlayStation 5 Slim (Disc Edition)', 'PS5 Slim Disc', 2023, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5', Edition: 'Disc' }, opts: { storage: ['1 TB'] }, tell: 'Smaller, two-tone top panels; 1TB' }),
    m('PlayStation 5 Slim (Digital Edition)', 'PS5 Slim Digital', 2023, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5', Edition: 'Digital' }, opts: { storage: ['1 TB'] } }),
    m('PlayStation 5 (Disc Edition)', 'PS5 Disc (original)', 2020, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5', Edition: 'Disc' }, opts: { storage: ['825 GB'] }, tell: 'Larger original model; 825GB' }),
    m('PlayStation 5 (Digital Edition)', 'PS5 Digital (original)', 2020, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5', Edition: 'Digital' }, opts: { storage: ['825 GB'] } }),
    m('PlayStation Portal', 'PS Portal', 2023, { group: 'PS5', specs: { Platform: 'Sony PlayStation 5' }, hl: ['Remote Player for PS5', '8-inch LCD screen'] }),
    m('PlayStation 4 Pro', 'PS4 Pro', 2016, { group: 'PS4', specs: { Platform: 'Sony PlayStation 4' }, opts: { storage: ['1 TB'] } }),
    m('PlayStation 4 Slim', 'PS4 Slim', 2016, { group: 'PS4', specs: { Platform: 'Sony PlayStation 4' }, opts: { storage: ['500 GB', '1 TB'] } }),
    m('PlayStation 4 (original)', 'PS4 (original)', 2013, { group: 'PS4', specs: { Platform: 'Sony PlayStation 4' }, opts: { storage: ['500 GB', '1 TB'] } }),
  ], { ask: 'Which PlayStation?' }),
  P('xbox', 'Xbox', 'Microsoft', 'console', ['xbox', 'series x', 'series s', 'xbox one'], [
    m('Xbox Series X', 'Series X', 2020, { group: 'Series', specs: { Platform: 'Microsoft Xbox Series X' }, opts: { storage: ['1 TB', '2 TB'] }, hl: ['4K gaming up to 120 FPS', '1TB SSD', '4K UHD Blu-ray drive'] }),
    m('Xbox Series X (Digital Edition)', 'Series X Digital', 2024, { group: 'Series', specs: { Platform: 'Microsoft Xbox Series X' }, opts: { storage: ['1 TB'] } }),
    m('Xbox Series S', 'Series S', 2020, { group: 'Series', specs: { Platform: 'Microsoft Xbox Series S' }, opts: { storage: ['512 GB', '1 TB'], color: ['Robot White', 'Carbon Black'] }, hl: ['All-digital', 'Up to 120 FPS'] }),
    m('Xbox One X', 'One X', 2017, { group: 'One', specs: { Platform: 'Microsoft Xbox One' }, opts: { storage: ['1 TB'] } }), m('Xbox One S', 'One S', 2016, { group: 'One', specs: { Platform: 'Microsoft Xbox One' }, opts: { storage: ['500 GB', '1 TB', '2 TB'] } }),
  ], { ask: 'Which Xbox?' }),
  P('switch', 'Nintendo Switch', 'Nintendo', 'console', ['switch', 'nintendo switch', 'switch oled', 'switch lite', 'switch 2'], [
    m('Nintendo Switch 2', 'Switch 2', 2025, { specs: { Platform: 'Nintendo Switch 2' }, opts: { storage: ['256 GB'] }, hl: ['7.9-inch 1080p screen', 'Magnetic Joy-Con 2', '4K in TV mode'] }),
    m('Nintendo Switch – OLED Model', 'Switch OLED', 2021, { specs: { Platform: 'Nintendo Switch' }, opts: { storage: ['64 GB'], color: ['White', 'Neon Red / Neon Blue'] }, hl: ['7-inch OLED screen', 'Dock with LAN port'], tell: 'Model HEG-001 on the back' }),
    m('Nintendo Switch (improved battery)', 'Switch V2 (2019)', 2019, { specs: { Platform: 'Nintendo Switch' }, opts: { storage: ['32 GB'] }, tell: 'Model HAC-001(-01) on the back; red box' }),
    m('Nintendo Switch (original)', 'Switch V1 (2017)', 2017, { specs: { Platform: 'Nintendo Switch' }, opts: { storage: ['32 GB'] }, tell: 'Model HAC-001 on the back' }),
    m('Nintendo Switch Lite', 'Switch Lite', 2019, { specs: { Platform: 'Nintendo Switch' }, opts: { storage: ['32 GB'], color: ['Gray', 'Turquoise', 'Coral', 'Yellow', 'Blue'] }, hl: ['Handheld only', 'Built-in controls'] }),
  ], { ask: 'Which Switch?', tell: 'The model number is on the back of the console' }),
  P('steam-deck', 'Steam Deck', 'Valve', 'console', ['steam deck', 'steamdeck', 'valve'], [m('Steam Deck OLED 1TB', 'OLED 1TB', 2023, { opts: { storage: ['1 TB'] } }), m('Steam Deck OLED 512GB', 'OLED 512GB', 2023, { opts: { storage: ['512 GB'] } }), m('Steam Deck LCD 256GB', 'LCD 256GB', 2022, { opts: { storage: ['256 GB'] } }), m('Steam Deck LCD 512GB', 'LCD 512GB', 2022, { opts: { storage: ['512 GB'] } }), m('Steam Deck LCD 64GB', 'LCD 64GB', 2022, { opts: { storage: ['64 GB'] } })], { ask: 'Which Steam Deck?' }),
  P('rog-ally', 'ASUS ROG Ally', 'ASUS', 'console', ['rog ally', 'ally', 'legion go'], [m('ASUS ROG Ally X', 'ROG Ally X', 2024), m('ASUS ROG Ally (Z1 Extreme)', 'ROG Ally Z1 Extreme', 2023), m('Lenovo Legion Go', 'Legion Go', 2023)], { ask: 'Which one?' }),
  P('quest', 'Meta Quest', 'Meta', 'gaming_acc', ['quest', 'oculus', 'meta quest', 'vr headset', 'quest 3', 'quest 2'], [m('Meta Quest 3', 'Quest 3', 2023, { opts: { storage: ['128 GB', '512 GB'] } }), m('Meta Quest 3S', 'Quest 3S', 2024, { opts: { storage: ['128 GB', '256 GB'] } }), m('Meta Quest 2', 'Quest 2', 2020, { opts: { storage: ['64 GB', '128 GB', '256 GB'] } }), m('Meta Quest Pro', 'Quest Pro', 2022)], { ask: 'Which Quest?' }),
  P('controller', 'Game controller', '', 'gaming_acc', ['controller', 'dualsense', 'xbox controller', 'pro controller', 'joy-con', 'joycon'], [
    m('Sony DualSense Wireless Controller', 'DualSense', 2020, { specs: { Brand: 'Sony' } }), m('Sony DualSense Edge', 'DualSense Edge', 2023, { specs: { Brand: 'Sony' } }), m('Sony DualShock 4', 'DualShock 4', 2016, { specs: { Brand: 'Sony' } }),
    m('Xbox Wireless Controller', 'Xbox Wireless', 2020, { specs: { Brand: 'Microsoft' } }), m('Xbox Elite Wireless Controller Series 2', 'Xbox Elite 2', 2019, { specs: { Brand: 'Microsoft' } }),
    m('Nintendo Switch Pro Controller', 'Switch Pro Controller', 2017, { specs: { Brand: 'Nintendo' } }), m('Nintendo Joy-Con (L/R)', 'Joy-Con pair', 2017, { specs: { Brand: 'Nintendo' } }),
  ], { ask: 'Which controller?' }),
  P('videogame', 'A video game', '', 'videogame', ['game', 'video game', 'videogame', 'disc', 'cartridge'], [m('Video game', 'Video game', 0)], { generic: true }),
];
