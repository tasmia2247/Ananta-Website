// Business units, Dec 2026: the six companies the client listed, with texts from ananta.com.bd/sbus.php.
// - splits "Ananta Garments Limited and Ananta Sportswear Limited" into two units
// - archives Ananta Leather Collections (reversible: set status back to published)
// - overview HTML: <p> paragraphs, then <h3>Group</h3><ul><li>…</li></ul> lists the explorer turns into chips / bars
// Safe to re-run.
import { q, one, pool } from '../src/db.ts';

const ul = (title, items) => `<h3>${title}</h3><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;

const UNITS = [
  {
    slug: 'agl', sort: 10, name: 'Ananta Garments Ltd.', legal: 'Ananta Garments Limited', short: 'AGL', type: 'rmg',
    tagline: 'Nine production floors on eight acres at Ashulia.', address: 'Ashulia, Savar, Dhaka', country: 'Bangladesh',
    overview: '<p>Ananta Garments Ltd. shares a state-of-the-art building in Ashulia with its sister company, Ananta Sportswear Ltd. The building has nine production floors of 42,000 sq ft each, on an eight-acre site planned for current needs and future growth.</p>'
      + '<p>Its structural compliance has been certified by a number of foreign and local organisations, including ACCORD and ALLIANCE.</p>'
      + ul('Lines', ['42 sewing lines', '18 finishing lines']),
    workforce: 8000, lines: 42, floor: '3,60,000 sft', capacity: '1 million pcs monthly', machines: 2900,
    period: 'Shared with Ananta Sportswear',
  },
  {
    slug: 'asl', sort: 20, name: 'Ananta Sportswear Ltd.', legal: 'Ananta Sportswear Limited', short: 'ASL', type: 'rmg',
    tagline: 'Woven apparel from the shared Ashulia complex.', address: 'Ashulia, Savar, Dhaka', country: 'Bangladesh',
    overview: '<p>Ananta Sportswear Ltd. works alongside Ananta Garments in the same state-of-the-art Ashulia building: nine production floors of 42,000 sq ft each, on an eight-acre site built to accommodate current needs and future growth.</p>'
      + '<p>The building’s structural compliance has been certified by foreign and local organisations, including ACCORD and ALLIANCE.</p>',
    workforce: null, lines: null, floor: null, capacity: null, machines: null, period: null,
  },
  {
    slug: 'ajl', sort: 30, name: 'Ananta Jeanswear Ltd.', legal: 'Ananta Jeanswear Limited', short: 'AJL', type: 'rmg',
    tagline: 'The group’s rising denim and woven plant at Tongi.', address: 'Tongi, Gazipur', country: 'Bangladesh',
    overview: '<p>Ananta Jeanswear Ltd. is the group’s rising project at Tongi, with 20 sewing lines already in operation.</p>'
      + '<p>In keeping with Ananta’s tradition, the factory was built under the close supervision of in-house engineers working with external experts, with the company Chairman as chief architect of the complex: another compliant, purpose-built home for the people who work there.</p>',
    workforce: 3200, lines: 23, floor: '2,00,000 sft', capacity: '0.4 million pcs monthly', machines: 1964, period: null,
  },
  {
    slug: 'abm', sort: 40, name: 'ABM Fashions Ltd.', legal: 'ABM Fashions Limited', short: 'ABM', type: 'rmg',
    tagline: 'Woven apparel from Konabari, Gazipur.', address: 'Konabari, Gazipur', country: 'Bangladesh',
    overview: '<p>ABM Fashions Ltd. is the group’s woven apparel plant at Konabari, Gazipur, with 21 lines and close to 1,700 machines on a compact 31,800 sq ft floor.</p>',
    workforce: 500, lines: 21, floor: '31,800 sft', capacity: '5,50,000 pcs monthly', machines: 1698, period: null,
  },
  {
    slug: 'pwpl', sort: 50, name: 'Paradise Washing Plant Ltd.', legal: 'Paradise Washing Plant Limited', short: 'PWPL', type: 'washing',
    tagline: 'A pioneer wash plant, with its own effluent treatment.', address: 'Tongi, Gazipur', country: 'Bangladesh',
    overview: '<p>Paradise Washing Plant Ltd. began in 2001 and joined Ananta in 2009. Since then the plant has been rapidly expanded and upgraded, and its experts handle the most demanding washes the industry asks for, making PWPL a recognised pioneer among wash plants.</p>'
      + '<p>Every garment is checked before any dry or wet process, again after dry processing so no reject enters the wet zone, and once more after washing.</p>'
      + '<p>A custom-designed chemical-mechanical Effluent Treatment Plant treats 1,00,000 litres of effluent an hour, so every drop of waste water is made safe before it is discharged.</p>'
      + ul('Daily capacity', ['Washing: 60,000 pcs', 'Hand sanding: 27,500 pcs', 'PP spray: 20,000 pcs', 'Whiskers: 15,000 pcs', 'Tagging: 15,000 pcs', '3D wrinkle: 14,000 pcs', 'Grinding and destroy: 13,000 pcs'])
      + ul('Washes', ['Enzyme wash', 'Enzyme stone wash', 'Bleach wash', 'Tie wash', 'Towel bleach', 'Over dye', 'Rubber ball wash', 'Tie dye', 'Deep dye', 'Resin dip'])
      + ul('Machinery', ['16 Yilmak front-loading washers', '19 Yilmak front-loading dryers', '8 hydro machines', '10 sample washers', '13 belly washers, 14 belly dryers', '15 resin whisker dryers', '6 3D whisker machines', '4 crinkle machines', '10 horizontal abrasive machines', '6 tagging machines', '6 grinding machines', '1 ozone machine', '1 conveyor curing oven'])
      + ul('Utilities', ['Effluent Treatment Plant', 'Boiler room', 'Chemical storage', 'Lab facility', 'Compressor room', 'Gas connection', 'Substation']),
    workforce: 700, lines: null, floor: '46,000 sft', capacity: '60,000 pcs per day', machines: 143, period: null,
  },
  {
    slug: 'ananta-overseas', sort: 60, name: 'Ananta Overseas (Bimpex Limited Inc.)', legal: 'Bimpex Limited Inc.', short: 'BIMPEX', type: 'overseas',
    tagline: 'The group’s marketing arm for customers in the United States.', address: 'Richardson, Texas, USA', country: 'USA',
    overview: '<p>Bimpex Limited Inc., Ananta’s joint-venture company in the Dallas area of Texas, serves as the marketing arm for customers in the United States.</p>'
      + '<p>It provides scheduling, quality control and product development, and with shipping and import logistics added, offers complete Landed Duty Paid (LDP) and embellished package programmes.</p>'
      + ul('Services', ['Scheduling', 'Quality control', 'Product development', 'Shipping and import logistics', 'Landed Duty Paid (LDP)', 'Embellished package programmes']),
    workforce: 10, lines: null, floor: null, capacity: null, machines: null, period: null,
  },
];

for (const u of UNITS) {
  const vals = [u.name, u.legal, u.short, u.type, u.tagline, u.address, u.country, u.overview, u.workforce, u.lines, u.floor, u.capacity, u.machines, u.period, u.sort];
  const cur = await one('SELECT id FROM business_units WHERE slug = $1', [u.slug]);
  if (cur) {
    await q(`UPDATE business_units SET name=$1, legal_name=$2, short_name=$3, unit_type=$4, tagline=$5, address=$6, country=$7, overview=$8, workforce=$9,
      production_lines=$10, floor_area=$11, capacity=$12, machines=$13, figures_period=$14, sort_order=$15, status='published', updated_at=now() WHERE id=$16`, [...vals, cur.id]);
    console.log('updated', u.slug, cur.id);
  } else {
    const r = await one(`INSERT INTO business_units (name, legal_name, short_name, unit_type, tagline, address, country, overview, workforce, production_lines, floor_area, capacity, machines, figures_period, sort_order, slug, status, featured, gallery, published_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'published',true,'{}',now()) RETURNING id`, [...vals, u.slug]);
    console.log('created', u.slug, r.id);
  }
}

// Leather Collections is no longer listed as a business unit: archive (keeps its record and links for admin).
const lc = await one(`UPDATE business_units SET status='archived', updated_at=now() WHERE slug='alcl' RETURNING id`);
console.log('archived alcl', lc?.id);

// Products made in the shared Ashulia building belong to both Garments and Sportswear.
const asl = await one(`SELECT id FROM business_units WHERE slug='asl'`);
const agl = await one(`SELECT id FROM business_units WHERE slug='agl'`);
const p = await q(`UPDATE products SET business_unit_ids = array_append(business_unit_ids, $1) WHERE $2 = ANY(business_unit_ids) AND NOT ($1 = ANY(business_unit_ids))`, [asl.id, agl.id]);
console.log('products linked to ASL', p.rowCount);

await q(`UPDATE site_settings SET value = to_jsonb($1::text), updated_at = now() WHERE key = 'home.units_body'`,
  ['Four cut-to-pack woven apparel plants, a dedicated garment washing plant and a marketing office in Texas. Choose a company to see how it works.']);
await pool.end();
