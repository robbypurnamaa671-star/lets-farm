/*
 * Inspiration content. Stories are FICTIONAL and labelled as such in the UI.
 * No real people, statistics or testimonials are presented.
 */

export const DAILY_INSPIRATION: string[] = [
  'Every big harvest started with one small seed.',
  'You do not need a big farm. One pot is a real beginning.',
  'Plants grow a little every day, and so do you.',
  'A gardener learns more from one failed crop than from ten books. Keep going.',
  'Water, light, patience. The rest is learning.',
  'The best time to plant was yesterday. The next best time is today.',
  'Healthy soil, healthy plants, healthy people.',
  'Your notes today are tomorrow\'s farming wisdom.',
  'Growing food is one of the most useful skills you can learn.',
  'Small, steady care beats big, rare effort.',
  'Look closely at your plants today. They are telling you something.',
  'Farming is science, business and art in one.',
  'Missed a day? Plants are forgiving. Just pick up where you left off.',
  'Celebrate every sprout. Each one is proof that you can grow things.',
  'Young farmers are the future of food.',
  'Curiosity is a farmer\'s best tool.',
  'Compost today, harvest tomorrow.',
  'Start small, learn fast, grow steadily.',
  'Good records turn a hobby into a farm.',
  'Every leaf you grow is a little bit of sunshine you can eat.',
];

export interface InspirationItem {
  id: string;
  kind: 'story' | 'business' | 'urban' | 'sustainable' | 'creative';
  title: string;
  summary: string;
  body: string[];
  fictional?: boolean;
  takeaways: string[];
}

export const INSPIRATION_KINDS: Record<InspirationItem['kind'], string> = {
  story: 'Young Farmer Stories',
  business: 'Business Ideas',
  urban: 'Urban Farming',
  sustainable: 'Sustainable Practices',
  creative: 'Creative Projects',
};

export const INSPIRATION: InspirationItem[] = [
  {
    id: 'story-rooftop-chili',
    kind: 'story',
    fictional: true,
    title: 'Rina\'s Rooftop Chili',
    summary: 'A student turns a bare rooftop into a small chili garden.',
    body: [
      'Rina, a 17-year-old student in a busy city, noticed her family bought chili almost every day. She started with five polybags of cabai rawit on the rooftop of her house.',
      'Her first batch struggled: she overwatered and two plants rotted. She started a journal, checked the soil before watering, and added a stake to each plant.',
      'By her second season she had twenty plants and was giving chili to neighbours. She began tracking every expense to see whether selling a little would be worth it.',
    ],
    takeaways: ['Start with a crop you use every day.', 'Mistakes are data: write them down.', 'Track costs before you try to sell.'],
  },
  {
    id: 'story-hydroponic-club',
    kind: 'story',
    fictional: true,
    title: 'The School Hydroponic Club',
    summary: 'Friends build a wick system from recycled bottles.',
    body: [
      'Four friends at a vocational school wanted a project for their science fair. With recycled bottles, flannel wicks and a bag of nutrient mix, they built a simple wick hydroponic system for pak choy.',
      'They measured growth every three days and compared two nutrient strengths. Their results were not perfect, but they learned how to read a TDS meter and keep the water clean.',
      'The canteen later asked them for fresh greens once a week, and the club grew to fifteen members.',
    ],
    takeaways: ['Recycled materials can be enough to start.', 'Measure and compare: farming is experimentation.', 'Teams make projects more fun and sustainable.'],
  },
  {
    id: 'story-family-field',
    kind: 'story',
    fictional: true,
    title: 'Back to the Family Field',
    summary: 'A graduate brings record-keeping to the family farm.',
    body: [
      'Dimas grew up helping on his parents\' corn field but moved to the city after graduating. When he returned, he noticed that nobody knew exactly how much each season cost or earned.',
      'He started recording every expense and harvest. After two seasons, the family could see which inputs paid off and which did not. They tried a small plot of sweet corn to sell fresh at the local market.',
      'Dimas realised that modern farming is not only about new machines; it starts with good information.',
    ],
    takeaways: ['Good records lead to better decisions.', 'Respect traditional knowledge and add new tools.', 'Test new ideas on a small plot first.'],
  },
  {
    id: 'biz-microgreens',
    kind: 'business',
    title: 'Microgreens for Cafés',
    summary: 'Small space, fast cycles, premium customers.',
    body: [
      'Microgreens are harvested in about one to two weeks and can be grown on shelves indoors. Cafés and home cooks sometimes buy them for garnish and salads.',
      'Before investing, grow a few trays to learn, test your consistency, and ask potential customers what they need and how often.',
    ],
    takeaways: ['Low space requirement.', 'Fast learning cycles.', 'Needs consistent quality and reliable delivery.'],
  },
  {
    id: 'biz-seedlings',
    kind: 'business',
    title: 'Selling Seedlings',
    summary: 'Help other beginners start their gardens.',
    body: [
      'Many people want to garden but find seed starting difficult. Healthy seedlings of chili, tomato, eggplant or herbs in small pots can be sold to neighbours or at weekend markets.',
      'Track your costs per seedling (seeds, media, pots, time) using the Farming Cost Calculator to set a fair price.',
    ],
    takeaways: ['Uses skills you already practise.', 'Low starting cost.', 'Quality and healthy plants build your reputation.'],
  },
  {
    id: 'biz-herbal',
    kind: 'business',
    title: 'Herbal Drinks From Your Garden',
    summary: 'Butterfly pea, lemongrass, ginger and turmeric.',
    body: [
      'Indonesia has a rich tradition of herbal drinks. Growing ingredients like butterfly pea flowers, lemongrass, ginger and turmeric is easy, and dried products last longer than fresh vegetables.',
      'If you plan to sell food or drink products, learn about food safety and the local permits required for home-made food products (for example PIRT in Indonesia).',
    ],
    takeaways: ['Hardy, low-maintenance crops.', 'Drying adds value and shelf life.', 'Food products need hygiene and proper permits.'],
  },
  {
    id: 'biz-mushroom',
    kind: 'business',
    title: 'Oyster Mushroom Starter',
    summary: 'A shady room can become a small farm.',
    body: [
      'Oyster mushrooms can be grown from ready-made baglogs in a shaded, humid space. Many beginners start with a small batch to learn humidity control and hygiene.',
      'Expect some losses from contamination at first. Calculate costs per baglog and record each harvest to understand your real yield.',
    ],
    takeaways: ['No farmland needed.', 'Requires cleanliness and humidity control.', 'Start small, then scale based on your records.'],
  },
  {
    id: 'urban-balcony',
    kind: 'urban',
    title: 'The 1 m² Balcony Garden',
    summary: 'What fits in one square metre?',
    body: [
      'With a small stepped rack, one square metre of balcony can hold several pots: a chili plant, a tomato, kemangi, green onions and a trough of kangkung or bayam.',
      'Rotate leafy greens every few weeks to keep something always ready for the kitchen.',
    ],
    takeaways: ['Think vertically.', 'Combine long-term and fast crops.', 'Sun hours decide what works.'],
  },
  {
    id: 'urban-budikdamber',
    kind: 'urban',
    title: 'Fish and Kangkung in a Bucket',
    summary: 'The budikdamber idea for small spaces.',
    body: [
      'Budikdamber combines a bucket of catfish (lele) with kangkung grown in small cups on the bucket\'s rim. The fish waste helps feed the plants.',
      'It is a popular way to learn the basics of aquaponics. Research fish care first, keep the water quality good and do not overstock.',
    ],
    takeaways: ['Two harvests from one system.', 'A great family or school project.', 'Animal welfare matters.'],
  },
  {
    id: 'sustain-compost',
    kind: 'sustainable',
    title: 'Turn Kitchen Scraps Into Gold',
    summary: 'Composting closes the loop.',
    body: [
      'Vegetable peels, coffee grounds and dry leaves can become compost that feeds your plants. A simple bin with holes, or a Takakura basket, is enough for a household.',
      'Avoid meat, oily food and pet waste in small home compost systems.',
    ],
    takeaways: ['Less waste, better soil.', 'Saves money on fertilizer.', 'Takes patience: weeks to months.'],
  },
  {
    id: 'sustain-rainwater',
    kind: 'sustainable',
    title: 'Harvest the Rain',
    summary: 'Collect rainwater for your garden.',
    body: [
      'A covered barrel under a gutter can collect a lot of water during the rainy season. Use it for watering plants and save tap water.',
      'Cover containers to prevent mosquitoes from breeding.',
    ],
    takeaways: ['Free water for plants.', 'Always cover stored water.'],
  },
  {
    id: 'creative-school',
    kind: 'creative',
    title: 'Grow-a-Meal Challenge',
    summary: 'Plan a dish and grow every green ingredient.',
    body: [
      'Pick a simple dish, such as tumis kangkung with chili and garlic, or a salad. List the ingredients you could grow yourself, then plan planting dates so they are ready around the same time.',
      'Use the Harvest Date Estimator to work backwards from your target date.',
    ],
    takeaways: ['Makes planning concrete.', 'Great to do with friends or family.'],
  },
  {
    id: 'creative-seed-library',
    kind: 'creative',
    title: 'Start a Seed Swap',
    summary: 'Share saved seeds with your community.',
    body: [
      'Save seeds from open-pollinated plants like kemangi, marigold or long beans, label them clearly, and swap with friends. It spreads local varieties and builds a community of growers.',
    ],
    takeaways: ['Free seeds for everyone.', 'Label with crop, variety and date.'],
  },
];
