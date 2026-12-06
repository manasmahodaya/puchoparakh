import approvedProducts from '../data/products.json';
import sampleProducts from '../data/sample-products.json';

export const SITE_URL = 'https://smartshoppingindia.netlify.app';

export type Product = {
  id: string;
  name: string;
  category: string;
  summary: string;
  audience?: string;
  specs?: string;
  link?: string;
  brand?: string;
  lastVerified?: string;
};

// Approved products come from the Google Sheets export (npm run sync-products).
// Until at least one product is approved, the site shows clearly labelled sample concepts.
export const isLive = (approvedProducts as Product[]).length > 0;
export const products: Product[] = isLive ? (approvedProducts as Product[]) : (sampleProducts as Product[]);

export type CategoryIcon = 'laptop' | 'home' | 'briefcase';

export type Category = {
  slug: string;
  name: string;
  icon: CategoryIcon;
  tagline: string;
  intro: string;
  checks: string[];
};

export const categories: Category[] = [
  {
    slug: 'tech-gadgets',
    name: 'Tech & Gadgets',
    icon: 'laptop',
    tagline: 'Accessories that make your laptop, phone and desk work better.',
    intro:
      'Hubs, chargers, keyboards, headphones and other everyday tech. We focus on compatibility and practical use, so you buy something that actually works with the devices you already own.',
    checks: [
      'Compatibility with your exact device model and ports',
      'Power rating (watts) for chargers and anything that passes power through',
      'Warranty length and whether service is available in India',
      'Cable length, connector type and what is included in the box',
    ],
  },
  {
    slug: 'home-kitchen',
    name: 'Home & Kitchen',
    icon: 'home',
    tagline: 'Storage, organisers and tools that make daily chores easier.',
    intro:
      'Kitchen storage, cleaning tools and home organisers. We look at material, size and how well something fits typical Indian kitchens and homes before anything else.',
    checks: [
      'Exact dimensions against the space you have (measure first)',
      'Material, and whether it is food-grade where it touches food',
      'Microwave, dishwasher and freezer suitability if you need them',
      'How easy it is to clean, and whether spare parts or lids are available',
    ],
  },
  {
    slug: 'work-from-home',
    name: 'Work From Home',
    icon: 'briefcase',
    tagline: 'A desk setup that is comfortable for a full working day.',
    intro:
      'Lighting, desk accessories, ergonomics and organisation for people who work or study from home. Comfort over a full day matters more than how a setup looks in a photo.',
    checks: [
      'Adjustability (height, angle) so it suits your body and desk',
      'Size against your actual desk depth and width',
      'Light brightness and colour temperature options for desk lamps',
      'Build quality of moving parts such as hinges, clamps and wheels',
    ],
  },
];

export const categoryByName = (name: string) => categories.find(c => c.name === name);
export const categoryBySlug = (slug: string) => categories.find(c => c.slug === slug);

export type GuideSection = { heading: string; paragraphs?: string[]; bullets?: string[] };

export type Guide = {
  slug: string;
  title: string;
  category: string; // category slug
  summary: string;
  hinglishTip: string;
  sections: GuideSection[];
};

export const guides: Guide[] = [
  {
    slug: 'how-to-choose-a-usb-c-hub',
    title: 'How to choose a USB-C hub for your laptop',
    category: 'tech-gadgets',
    summary:
      'Not every USB-C port can run a monitor or charge through a hub. Check these points before you buy, so the hub works with your laptop on day one.',
    hinglishTip: 'Pehle laptop ka USB-C port check karo: har port HDMI (video) support nahi karta.',
    sections: [
      {
        heading: '1. Check what your laptop port supports',
        paragraphs: [
          "USB-C is only the shape of the connector. Whether a hub can send video to a monitor depends on your laptop's port supporting video output (often labelled DisplayPort Alt Mode, or Thunderbolt). Look for a small display or lightning-bolt icon next to the port, or check your laptop's spec sheet.",
          'If the port only carries data, an HDMI port on the hub will not work, however good the hub is.',
        ],
      },
      {
        heading: '2. Match power delivery to your charger',
        paragraphs: [
          'Many hubs let you charge the laptop through them (power pass-through). The hub keeps a little of that power for itself, so the laptop receives slightly less than the charger supplies.',
          "Check the hub's maximum pass-through rating and compare it with your laptop charger's wattage. If the hub is rated lower than your charger, the laptop may charge slowly under heavy use.",
        ],
      },
      {
        heading: '3. Count the ports you will really use',
        bullets: [
          'HDMI: check the resolution and refresh rate (for example 4K at 30Hz versus 4K at 60Hz). 30Hz can feel laggy for everyday work.',
          'USB-A: for older pen drives, mice and keyboards.',
          'Ethernet: useful if your Wi-Fi is unreliable or you join video calls on a wired connection.',
          'SD / microSD reader: useful for photographers and content creators.',
        ],
      },
      {
        heading: '4. Practical checks before ordering',
        bullets: [
          'Cable length: a very short cable can make the hub hang awkwardly off the laptop.',
          'Heat: compact hubs running video and charging together can get warm. Check what buyers say about this.',
          'Warranty: prefer brands that offer service in India.',
        ],
      },
    ],
  },
  {
    slug: 'work-from-home-desk-setup',
    title: 'Setting up a comfortable work-from-home desk',
    category: 'work-from-home',
    summary:
      'A few low-cost adjustments to screen height, seating, lighting and cables make long working days noticeably more comfortable.',
    hinglishTip: 'Screen ka top eye level par ya thoda neeche rakho, gardan jhuka ke kaam mat karo.',
    sections: [
      {
        heading: '1. Screen position',
        paragraphs: [
          'Place the top of the screen at or slightly below eye level, about an arm\'s length away. If you work on a laptop all day, a laptop stand with a separate keyboard and mouse stops you looking down for hours.',
        ],
      },
      {
        heading: '2. Chair and posture',
        bullets: [
          'Feet flat on the floor (use a footrest or a sturdy box if they do not reach).',
          'Elbows roughly at a right angle, with the keyboard at about elbow height.',
          'Lower back supported. A small cushion can help on chairs without lumbar support.',
        ],
      },
      {
        heading: '3. Lighting',
        paragraphs: [
          'Put your main light source to the side of the screen rather than behind it or directly in front of you, to reduce glare. A desk lamp with adjustable brightness and colour temperature helps in the evening.',
        ],
      },
      {
        heading: '4. Cables and clutter',
        paragraphs: [
          'Route cables along the back of the desk with clips or a tray, and keep a power strip within reach. A tidy desk is faster to clean and easier to work at.',
        ],
      },
      {
        heading: '5. Breaks',
        paragraphs: [
          'Stand up and move for a few minutes every hour, and rest your eyes by looking at something far away now and then. No product replaces regular breaks.',
        ],
      },
    ],
  },
  {
    slug: 'choosing-kitchen-storage-containers',
    title: 'Choosing kitchen storage containers',
    category: 'home-kitchen',
    summary:
      'The right containers keep atta, dal and spices fresh and make shelves easier to use. Material, seal and size matter more than how many pieces are in the set.',
    hinglishTip: 'Kharidne se pehle shelf ki height aur depth naap lo, phir container ka size choose karo.',
    sections: [
      {
        heading: '1. Pick the material for the job',
        bullets: [
          'Glass: does not hold smells or stains and is good for leftovers; heavier and can break.',
          'Food-grade plastic: light and affordable. Look for "food grade" or "BPA-free" on the label.',
          'Stainless steel: durable and common for dry goods, but you cannot see what is inside.',
        ],
      },
      {
        heading: '2. Airtight seals for dry goods',
        paragraphs: [
          'Atta, dal, rice, sugar and spices stay fresh longer, and away from insects and moisture, in containers with a proper airtight seal (usually a silicone gasket under the lid). Check that the seal can be removed for cleaning.',
        ],
      },
      {
        heading: '3. Measure before you buy',
        paragraphs: [
          'Measure your shelf height and depth. Square or rectangular containers use shelf space better than round ones, and stackable sets help in small kitchens.',
        ],
      },
      {
        heading: '4. Check the care labels',
        bullets: [
          'Microwave-safe, if you will reheat food in it.',
          'Dishwasher-safe, if you use one.',
          'Freezer-safe, for storing batters or cooked food.',
        ],
      },
    ],
  },
];

export const guideBySlug = (slug: string) => guides.find(g => g.slug === slug);
