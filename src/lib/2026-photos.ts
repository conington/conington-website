/**
 * File listing for the CONington 2026 in Review page.
 *
 * `GALLERY_PHOTOS` is every candid/event photo in `public/2026-photos/`.
 * `QUOTE_CARDS` is the set of pre-made quote-card graphics (`5.png`
 * through `23.png`) used in the testimonials section instead.
 *
 * A handful of exact duplicates (same shot, `(0)`/`(1)` suffix from a
 * re-download) are left out of the gallery on purpose -- the folder itself
 * is untouched, this list just doesn't point at the extra copy.
 *
 * Every photo filename carries a `-v2` suffix -- deliberate, so the URL
 * changes whenever the underlying file is reprocessed. Without it, CDN/
 * browser image caches can keep serving an old (e.g. wrongly rotated)
 * version indefinitely, since the URL never changes even though the file
 * on disk does. Bump to `-v3` etc. if photos are ever reprocessed again.
 */

const PHOTO_DIR = "/2026-photos";

// Exact duplicates of a file already included below -- skipped so the same
// shot doesn't appear twice in the grid.
const DUPLICATE_FILENAMES = new Set<string>([
  "20260425_133606(0)-v2.jpg",
  "20260425_133610(0)-v2.jpg",
  "682128216_27021323857464998_117265584792624259_n (1)-v2.jpg",
  "PXL_20260424_190714967 - James Scott (1)-v2.jpg",
]);

// Pre-made quote-card graphics (black background, pink quotation marks,
// CONington logo baked in) -- these belong in the testimonials section,
// not the candid photo gallery.
export const QUOTE_CARDS: string[] = Array.from(
  { length: 19 },
  (_, i) => `${PHOTO_DIR}/${i + 5}.png`,
);

const QUOTE_CARD_FILENAMES = new Set(
  QUOTE_CARDS.map((path) => path.slice(PHOTO_DIR.length + 1)),
);

// Every other file in public/2026-photos/ -- real candid and professional
// event photos, verified by visual inspection (a few, like "Untitled
// design (10-15)" and the "Screenshot ...", look like graphics or
// screenshots from their filenames alone but are genuine event photos).
// All resized/compressed for the web -- full-resolution originals are kept
// outside public/ in photo-originals-backup/.
const ALL_PHOTO_FILENAMES = [
  "_GAP7582-v2.jpg",
  "_GAP7591-v2.jpg",
  "_GAP7616-v2.jpg",
  "_GAP7660-v2.jpg",
  "_GAP7979-v2.jpg",
  "20260424_183207 - matthew mccloud-v2.jpg",
  "20260425_133603-v2.jpg",
  "20260425_133604-v2.jpg",
  "20260425_133606-v2.jpg",
  "20260425_133606(0)-v2.jpg",
  "20260425_133610-v2.jpg",
  "20260425_133610(0)-v2.jpg",
  "20260425_195806-v2.jpg",
  "678393063_10240910152439390_9055207767857130881_n-v2.jpg",
  "679425082_122168257034703417_8893339651829106644_n-v2.jpg",
  "680068206_27021323307465053_3031452122678425805_n-v2.jpg",
  "681092255_27021324137464970_4890535568532392308_n-v2.jpg",
  "682062676_27021323627465021_1577896305709578444_n-v2.jpg",
  "682128216_27021323857464998_117265584792624259_n (1)-v2.jpg",
  "682128216_27021323857464998_117265584792624259_n-v2.jpg",
  "682141820_27021323340798383_3975530443181176704_n-v2.jpg",
  "682147020_27021323644131686_2449542651150502281_n-v2.jpg",
  "682301189_10240943003900656_7507019098895332939_n-v2.jpg",
  "684257506_27021322974131753_356714480184766381_n-v2.jpg",
  "DSC04164-v2.jpg",
  "DSC04165-v2.jpg",
  "DSC04166-v2.jpg",
  "DSC04167-v2.jpg",
  "DSC04174-v2.jpg",
  "Glenn Poller – Photographer (1)-v2.jpg",
  "Glenn Poller – Photographer (10)-v2.jpg",
  "Glenn Poller – Photographer (11)-v2.jpg",
  "Glenn Poller – Photographer (12)-v2.jpg",
  "Glenn Poller – Photographer (13)-v2.jpg",
  "Glenn Poller – Photographer (14)-v2.jpg",
  "Glenn Poller – Photographer (15)-v2.jpg",
  "Glenn Poller – Photographer (16)-v2.jpg",
  "Glenn Poller – Photographer (17)-v2.jpg",
  "Glenn Poller – Photographer (18)-v2.jpg",
  "Glenn Poller – Photographer (19)-v2.jpg",
  "Glenn Poller – Photographer (2)-v2.jpg",
  "Glenn Poller – Photographer (20)-v2.jpg",
  "Glenn Poller – Photographer (21)-v2.jpg",
  "Glenn Poller – Photographer (3)-v2.jpg",
  "Glenn Poller – Photographer (4)-v2.jpg",
  "Glenn Poller – Photographer (5)-v2.jpg",
  "Glenn Poller – Photographer (6)-v2.jpg",
  "Glenn Poller – Photographer (7)-v2.jpg",
  "Glenn Poller – Photographer (8)-v2.jpg",
  "Glenn Poller – Photographer (9)-v2.jpg",
  "Glenn Poller – Photographer-v2.jpg",
  "image0 (1)-v2.jpg",
  "image1 (1)-v2.jpg",
  "image12-v2.jpg",
  "image13-v2.jpg",
  "image16-v2.jpg",
  "image17-v2.jpg",
  "image2 (1)-v2.jpg",
  "image3 (1)-v2.jpg",
  "image4 (1)-v2.jpg",
  "image6 (1)-v2.jpg",
  "image7-v2.jpg",
  "image9-v2.jpg",
  "IMG_0863 - James Mounce-v2.jpg",
  "IMG_20260428_103957-v2.jpg",
  "IMG_20260428_103959-v2.jpg",
  "IMG_20260428_104003-v2.jpg",
  "IMG_20260428_104006-v2.jpg",
  "IMG_20260428_104007-v2.jpg",
  "IMG_2157 - Lyn Redder-v2.jpg",
  "PXL_20260424_151602735~2 - J Stanberry (96proof)-v2.jpg",
  "PXL_20260424_184241986 - James Scott-v2.jpg",
  "PXL_20260424_184513172.MP - James Scott-v2.jpg",
  "PXL_20260424_184521134.MP - James Scott-v2.jpg",
  "PXL_20260424_190602248 - James Scott-v2.jpg",
  "PXL_20260424_190714967 - James Scott (1)-v2.jpg",
  "PXL_20260424_190714967 - James Scott-v2.jpg",
  "PXL_20260424_192027089.MP - James Scott-v2.jpg",
  "PXL_20260424_194507675.MP - James Scott-v2.jpg",
  "PXL_20260424_194822466 - James Scott-v2.jpg",
  "PXL_20260425_143746390.MP - James Scott-v2.jpg",
  "PXL_20260425_180751182 - James Scott-v2.jpg",
  "Screenshot 2026-05-02 113429-v2.jpg",
  "unnamed (2)-v2.jpg",
  "Untitled design (10)-v2.jpg",
  "Untitled design (11)-v2.jpg",
  "Untitled design (12)-v2.jpg",
  "Untitled design (13)-v2.jpg",
  "Untitled design (14)-v2.jpg",
  "Untitled design (15)-v2.jpg",
];

export type GalleryPhoto = {
  src: string;
  alt: string;
};

export const GALLERY_PHOTOS: GalleryPhoto[] = ALL_PHOTO_FILENAMES.filter(
  (filename) =>
    !DUPLICATE_FILENAMES.has(filename) && !QUOTE_CARD_FILENAMES.has(filename),
).map((filename, i) => ({
  src: `${PHOTO_DIR}/${filename}`,
  alt: `CONington 2026 -- moment ${i + 1} from the weekend`,
}));

export type GalleryItem =
  | { type: "photo"; src: string; alt: string }
  | { type: "quote"; src: string };

// A single mixed gallery -- quote cards spaced evenly through the photos
// (roughly one quote per 4-5 photos) instead of two separate sections, so
// the wall reads like a real corkboard: candid shots and testimonials
// pinned up together.
export const GALLERY_ITEMS: GalleryItem[] = (() => {
  const items: GalleryItem[] = [];
  const spacing = GALLERY_PHOTOS.length / QUOTE_CARDS.length;
  let nextQuoteAt = spacing;
  let quoteIndex = 0;

  GALLERY_PHOTOS.forEach((photo, i) => {
    items.push({ type: "photo", src: photo.src, alt: photo.alt });
    if (i + 1 >= nextQuoteAt && quoteIndex < QUOTE_CARDS.length) {
      items.push({ type: "quote", src: QUOTE_CARDS[quoteIndex] });
      quoteIndex += 1;
      nextQuoteAt += spacing;
    }
  });

  while (quoteIndex < QUOTE_CARDS.length) {
    items.push({ type: "quote", src: QUOTE_CARDS[quoteIndex] });
    quoteIndex += 1;
  }

  return items;
})();
