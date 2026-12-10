# Ananta Companies website: exploration notes (2026-12-08)

Goal: rebuild https://www.ananta.com.bd/ (Ananta Companies) so it is more interactive and polished than
https://ananta-bd.com/ (Ananta Group). Reference sites for ideas: 14islands.com and apple.com.

## 1. Current site: ananta.com.bd (Ananta Companies)

**Tech:** PHP pages (`index.php`, `sbus.php`, ...), jQuery 1.10, Bootstrap 3, LayerSlider, FlexSlider and bxSlider.
A "PositiveSSL" trust badge is fixed in the top-left corner. Body font is Helvetica/Arial. There are two 404 errors
in the console. The page is about 4,700px tall on desktop.

**Sitemap:**
- Home
- About Us: Board of Directors, Products, Business Units, Machinery & Equipment, CSR, Activities, News,
  Gallery, Bangladesh at a Glance
- Recognitions
- Clients
- Compliance: Environment, Social, Safety
- Career
- Contacts
- Utility links: Webmail, Login, Facebook, LinkedIn
- Extra pages: BGMEA Election 2021-23 video and poster, Ananta Leather collection
- Company profile PDF, dated 2015

**Content we already have (strong, needs better presentation):**
- Founded in 1992 at Elephant Road, Dhaka. Moved to Ashulia in 2005. "Ananta" means *infinite*.
- 6 companies, 86 sewing lines, 900,000 sq ft of floor space, 15,000 workers (male:female 32:68),
  7,350 machines, 2.5 million pieces per month, USD 150M turnover, 10-16 week lead time.
- Products: woven RMG (trousers, shirts, unlined jackets, overalls, shorts, school-wear) and leather goods.
- Processes: sample development, cutting (CAD: TUKA and Lectra), sewing, washing, finishing, packing, fusing,
  embroidery, lab, pull test and nickel test.
- Clients: Gap, H&M, George, Next, Morrisons, New Look, C&A and others.
- Certifications: GSV, WRAP, SEDEX, BSCI, WCA. Factories are recognised by ACCORD.
- News highlights: LEED certification (Ananta Garments and Ananta Sportswear), Sustainability Leadership Award,
  Sustainable Design & Innovation Award, H&M "selected supplier", Government OHS Good Practice Award,
  G. Güldenpfennig Best Practice Award 2019, and women-empowerment programmes (P.A.C.E., WEI, Swisscontact).
- Offices: Dhaka corporate office (Uttara) and Chittagong C&F office.

**Problems:**
- Dated 2014-era design. The hero is a stock slider with a centred all-caps caption.
- The home page is a long wall of text. Key numbers are buried in a bulleted list.
- Clients and certifications are plain bullet lists, with no logos.
- Content is stale: export figure from 2014-15, the 2015 PDF, the 2021 BGMEA election, and news last updated in 2023.
- Mojibake (garbled characters) in news titles, e.g. `â€˜G. GÃ¼ldenpfennig...`.
- No motion, no storytelling and weak photography. The mobile experience is basic.

## 2. Benchmark: ananta-bd.com (Ananta Group)

**Tech:** WordPress, Elementor and the Phlox/Auxin theme, Slider Revolution, Swiper and a number counter.
Font is Montserrat. Credited "Designed by THIRTEEN". The page is about 7,500px tall.

**Home page flow:**
1. A full-screen hero of black-and-white fashion photos in vertical strips, overlaid with large text:
   "fashionably sustaining apparel industry innovation and design".
2. "30 years of operation" counter on a dark band.
3. A slideshow of facility photos with company-name captions. Seven companies: Ananta Apparels,
   Universal Menswear, Ananta Huaxiang, Z&Z Intimates, Ananta Denim Technology, Ananta Casualwear, DNV Clothing.
4. Sustainability statement on a pale cyan block.
5. Brand partners.
6. Product categories as image cards: Denims, Suits, Sweaters, Intimates, Outerwear, Activewear.
7. Design studio, Ananta Economic Zone (150 acres at Mirsarai), employees, and other businesses
   (real estate, hospitality, finance, B2B).
8. News, then a "Join us as a partner" call to action.

**What works:** confident editorial black-and-white photography, big type, a dark/light rhythm between sections,
and a product-led structure.

**Where we can beat it:**
- Motion is basic. It relies on slider plugins and has no scroll-driven storytelling.
- Heavy on plugins (Elementor and Slider Revolution), so it loads slowly, and the hero shows blank for about 3s.
- Generic Elementor layouts, with long empty white gaps between sections.
- Its own news is stale too, e.g. the Economic Zone text says "In 2021, Ananta will...".

## 3. Reference: 14islands.com

The browser pane could not open the site, so these notes come from a text fetch of its page.
- Built with Next.js and the Sanity CMS.
- Very little copy. The hero is a single positioning line, followed by a large grid of work cards
  (client name and category). The menu sits behind a "Menu" toggle that opens an overlay.
- Known for WebGL, smooth scrolling, hover-reactive imagery and page transitions. We could not check these here,
  so look at the site in a normal browser before deciding which ideas to borrow.

**Ideas to take:** smooth inertial scroll, image distortion or reveal on hover, a full-screen menu overlay,
page transitions, a custom cursor on project and product cards, and editorial restraint (few words, big visuals).

## 4. Reference: apple.com

- One idea per full-viewport section: a short headline, one line of subtext, two pill buttons and one hero visual.
- Alternating light and dark backgrounds, very generous whitespace, and a system sans-serif font with tight tracking.
- A sticky, minimal translucent nav. Autoplay media has a pause control (good accessibility).
- Product pages, rather than the home page, show the signature scroll-driven storytelling:
  pinned sections, image sequences scrubbed by scroll, stats that count up, and text that fades in.

**Ideas to take:** single-message sections, sticky scroll storytelling for "From fibre to finished garment"
(cutting → sewing → washing → finishing), large animated stat numbers, and a frosted sticky nav.

## 5. Proposed direction for the new ananta.com.bd

- **Stack:** Next.js (or Astro), GSAP with ScrollTrigger, Lenis for smooth scroll, optional three.js/R3F
  for one signature WebGL moment, and a headless CMS for news, careers and galleries.
- **Concept: "Ananta = Infinite".** Use an infinity or loop motif across the logo animation, the loader and transitions.
- **Home page story:**
  1. Cinematic video hero of the factory floor.
  2. "Since 1992" timeline that scrolls sideways.
  3. Pinned stats counter: 15,000 people, 7,350 machines, 2.5M pieces/month, USD 150M.
  4. Scroll-scrubbed manufacturing process.
  5. Product categories with hover reveal.
  6. Infinite marquee of client logos.
  7. Certifications and LEED badges.
  8. Sustainability and people, with the women-empowerment stories.
  9. News.
  10. Careers.
  11. "Visit our factory" call to action.
- **Fixes:** current numbers, encoding cleanup, a fresh company profile PDF, logo walls, mobile-first layout,
  fast loading (no slider plugins), and accessibility (reduced-motion support, pause controls).
- **Open questions for the team:** the current figures and company list, whether the group and companies brands
  should share one visual identity, the photo and video assets available, and the hosting and CMS preference.
