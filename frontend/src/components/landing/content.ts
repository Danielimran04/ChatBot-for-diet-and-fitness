// Every word and photo on the GoFit homepage lives in this one file.
// To change the homepage text or pictures, edit here, you do not need to touch the layout code.

export type Shot = {
  /** Any image URL. Unsplash URLs get a responsive srcset automatically. */
  src: string;
  alt?: string;
  /** Colour shown while the photo loads. */
  tone?: string;
  /** CSS object-position, e.g. "50% 40%". */
  focus?: string;
};
export type Dish = {
  id: string; name: string; image: Shot; time: number; kcal: number; protein: number; carbs: number; fat: number;
  course?: string; tags?: string[];
};
export type NavLink = { label: string; href: string };
export type PlanTab = { tab: string; eyebrow: string; title: string; text: string; points: string[] };

const U = 'https://images.unsplash.com/photo-';
const shot = (id: string, alt: string, tone: string, focus?: string): Shot => ({ src: U + id, alt, tone, focus });

export const BRAND = 'GoFit';
export const TAGLINE = 'Your 24/7 Gym Bro.';

export const NAV: NavLink[] = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how' },
  { label: 'Meals', href: '#meals' },
  { label: 'About us', href: '#about' }
];

export const HERO = {
  eyebrow: 'AI-powered coaching',
  title: 'Your 24/7\nGym Bro.',
  text: "Enough scrolling TikTok 24/7, sipping matcha and feasting on nasi kandar. Now is the time. You show up, I guide you. Let's get started!",
  cta: { label: 'Start Chatting Now', href: '/signup' },
  image: shot('1517963879433-6ad2b056d712', 'A lifter gripping a loaded barbell on a gym floor', '#3a3a36', '50% 60%'),
  chat: [
    { from: 'bot', text: "Bro, what's your session today? 🏋️‍♂️" },
    { from: 'me', text: "Today I'd like to do a chest workout" }
  ] as { from: 'bot' | 'me'; text: string }[]
};

export const FEATURES = {
  pill: 'Why choose us?',
  title: 'Smart Features',
  text: "Your AI fitness chatbot isn't just a robot; it's a partner. Get form cues, meal ideas that fit your goals, and daily motivation to keep you consistent.",
  items: [
    { title: 'Custom Split Routines', text: 'Push, pull, legs or full body. Ask for a split that fits your week, with sets, reps and rest for every session.' },
    { title: 'Calorie & Macro Guidance', text: 'Meal ideas with calorie and macro estimates, using realistic Malaysian foods and portions that fit your budget.' },
    { title: '24/7 Motivation Support', text: 'Low on motivation at 3 a.m.? Gym Bro is awake, never judges, and helps you show up again tomorrow.' }
  ],
  /** Floating tags on the second illustration. */
  tags: ['Protein', 'Omega-3']
};

export const PLANNER: PlanTab[] = [
  {
    tab: 'Chat with Gym Bro', eyebrow: 'AI coaching', title: 'Ask anything,\nget a plan',
    text: 'Workouts, nutrition and recovery in plain words. Gym Bro answers in your language, English or Bahasa Melayu, and keeps every chat so you can pick it up later.',
    points: ['Replies in English or Bahasa Melayu', 'Chat history saved to your account']
  },
  {
    tab: 'Plan your gym week', eyebrow: 'Weekly plan', title: 'A plan for\nevery day',
    text: 'Give each day a session name and a time, or mark it Rest. Going on holiday? Take a break, and the plan restarts on your first day back.',
    points: ['Seven days, your names and times', 'Pause the whole plan with one break']
  },
  {
    tab: 'Get email reminders', eyebrow: 'Gym reminders', title: 'Never skip on\na busy day',
    text: 'Choose how early to be nudged, from 30 minutes to 12 hours before. GoFit emails you before every session, in Malaysia time.',
    points: ['30 minutes to 12 hours before', 'Verified email, easy to change']
  }
];

/** The chat shown on the first phone screen. Tapping a question swaps the reply. */
export const PHONE_CHAT = [
  {
    ask: 'Chest workout',
    question: "Today I'd like to do a chest workout",
    title: 'Chest day',
    lines: ['Bench press 4 × 8, rest 90 s', 'Incline dumbbell press 3 × 10', 'Cable fly 3 × 12', 'Warm up first. Keep your shoulders back.']
  },
  {
    ask: 'Budget protein',
    question: 'High-protein Malaysian food on a budget?',
    title: 'Budget protein',
    lines: ['Eggs and tempeh with rice', 'Grilled chicken breast, ayam bakar style', 'Ikan bilis and tauhu bakar', 'Estimates only: portions change the numbers.']
  },
  {
    ask: 'Leg day recovery',
    question: 'How do I recover after leg day?',
    title: 'Recover smarter',
    lines: ['Walk 10–15 minutes, then stretch', 'Protein and carbs within a few hours', 'Drink water, sleep 7–9 hours']
  }
];

export const PHONE_WEEK = [
  { day: 'Mon', name: 'Push day', time: '18:00', gym: true },
  { day: 'Tue', name: 'Rest', time: '18:00', gym: false },
  { day: 'Wed', name: 'Pull day', time: '18:00', gym: true },
  { day: 'Thu', name: 'Rest', time: '18:00', gym: false },
  { day: 'Fri', name: 'Leg day', time: '18:00', gym: true },
  { day: 'Sat', name: 'Cardio', time: '09:00', gym: false },
  { day: 'Sun', name: 'Rest', time: '18:00', gym: false }
];

export const LEADS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 720, label: '12 hours' }
];

export const SHOWCASE = {
  title: 'Meal ideas that\nfuel your lifts.',
  text: 'Ask Gym Bro for high-protein meals with realistic portions. These are examples of the kind of ideas you can get. Calories and macros are estimates.'
};

export const DISHES: Dish[] = [
  { id: 'shawarma', name: 'Chicken Shawarma Wrap', image: shot('1626700051175-6818013e1d4f', 'Two halves of a chicken shawarma wrap with red cabbage', '#c9b48f'), time: 30, kcal: 480, protein: 38, carbs: 44, fat: 16, course: 'Lunch', tags: ['high-protein', 'dairy-free'] },
  { id: 'salmon', name: 'Seared Salmon Plate', image: shot('1467003909585-2f8a72700288', 'Seared salmon on greens with diced vegetables', '#6b5a3e'), time: 25, kcal: 540, protein: 41, carbs: 22, fat: 30, course: 'Dinner', tags: ['high-protein', 'gluten-free', 'dairy-free'] },
  { id: 'farfalle', name: 'Pesto Farfalle Salad', image: shot('1473093295043-cdd812d0e601', 'Farfalle with pesto, rocket and cherry tomatoes', '#c7cc9a'), time: 20, kcal: 610, protein: 19, carbs: 82, fat: 22, course: 'Lunch', tags: ['vegetarian'] },
  { id: 'power', name: 'Green Power Bowl', image: shot('1512621776951-a57141f2eefd', 'A bowl of avocado, chickpeas, tomatoes and greens', '#7c8a4a'), time: 15, kcal: 520, protein: 21, carbs: 58, fat: 24, course: 'Lunch', tags: ['vegan', 'vegetarian', 'gluten-free', 'dairy-free'] },
  { id: 'steak', name: 'Flank Steak & Herb Fries', image: shot('1600891964092-4316c288032e', 'Sliced flank steak with herb fries', '#5b4030'), time: 35, kcal: 720, protein: 52, carbs: 54, fat: 31, course: 'Dinner', tags: ['high-protein', 'gluten-free', 'dairy-free'] },
  { id: 'toast', name: 'Berry French Toast', image: shot('1484723091739-30a097e8f929', 'French toast stacked with banana and blueberries', '#4a3a2c'), time: 15, kcal: 460, protein: 17, carbs: 68, fat: 13, course: 'Breakfast', tags: ['vegetarian'] },
  { id: 'linguine', name: 'Garlic Shrimp Linguine', image: shot('1563379926898-05f4575a45d8', 'Shrimp linguine with tomatoes and basil in a pan', '#5a3a28'), time: 25, kcal: 650, protein: 36, carbs: 78, fat: 18, course: 'Dinner', tags: ['high-protein', 'dairy-free'] },
  { id: 'meatball', name: 'Turkey Meatball Salad', image: shot('1529042410759-befb1204b468', 'Turkey meatballs over a green salad', '#5a4a36'), time: 30, kcal: 430, protein: 39, carbs: 16, fat: 22, course: 'Dinner', tags: ['high-protein', 'gluten-free', 'dairy-free'] },
  { id: 'chicken', name: 'Lemon Herb Chicken', image: shot('1532550907401-a500c9a57435', 'Grilled chicken breast with lemon and peppers', '#9a6a3a'), time: 40, kcal: 410, protein: 47, carbs: 9, fat: 19, course: 'Dinner', tags: ['high-protein', 'gluten-free', 'dairy-free'] },
  { id: 'curry', name: 'Coconut Salmon Curry', image: shot('1574484284002-952d92456975', 'Salmon in an orange coconut curry with lemon', '#b0581f'), time: 35, kcal: 590, protein: 37, carbs: 18, fat: 40, course: 'Dinner', tags: ['high-protein', 'gluten-free', 'dairy-free'] },
  { id: 'eggtoast', name: 'Avocado Egg Toast', image: shot('1525351484163-7529414344d8', 'A fried egg on avocado toast', '#cfc6b8'), time: 10, kcal: 390, protein: 18, carbs: 32, fat: 21, course: 'Breakfast', tags: ['vegetarian', 'dairy-free'] },
  { id: 'parfait', name: 'Strawberry Yogurt Pots', image: shot('1488477181946-6428a0291777', 'Yogurt pots topped with strawberries', '#e9dcd6'), time: 5, kcal: 240, protein: 16, carbs: 30, fat: 6, course: 'Snack', tags: ['vegetarian', 'gluten-free'] }
];

export const BENTO = {
  title: 'Everything you need\nto stay consistent.',
  text: 'Ask questions, plan your week and get nudged by email. One place for your gym life.'
};

export const FILTER_CHIPS: [string, string][] = [
  ['protein', 'High protein'], ['quick', 'Under 20 min'], ['lowcarb', 'Low carb'], ['plant', 'Vegetarian']
];

export const NUTRIENTS = ['Protein', 'Iron', 'Omega-3', 'Magnesium', 'Vitamin B12', 'Vitamin C', 'Zinc', 'Fiber', 'Calcium', 'Potassium', 'Vitamin D', 'Folate', 'Sodium', 'Carbs', 'Healthy fats', 'Vitamin A', 'Selenium', 'Choline', 'Vitamin B6', 'Phosphorus'];

export const DIET_CARDS = [
  { tag: 'vegan', label: 'Vegan', image: shot('1543362906-acfc16c67564', '', '#cfe0c3') },
  { tag: 'vegetarian', label: 'Vegetarian', image: shot('1505576399279-565b52d4ac71', '', '#b7a37a') },
  { tag: 'gluten-free', label: 'Gluten-Free', image: shot('1547496502-affa22d38842', '', '#28302a') },
  { tag: 'dairy-free', label: 'Dairy-Free', image: shot('1490474418585-ba9bad8fd0ea', '', '#3c5267') }
];

export const ASK = {
  title: 'Try asking Gym Bro',
  questions: [
    'Can you suggest a beginner workout for 3 days a week?',
    'Suggest high-protein Malaysian food on a budget.',
    'How do I recover after leg day?'
  ]
};

export const ABOUT = {
  pill: 'Our origin story',
  title: "More than just a chatbot.\nIt's a movement.",
  paragraphs: [
    'Remember that feeling? Standing in the gym, overwhelmed, not knowing what to do. That was us. Frustrated with generic plans and unhelpful advice, we built **Gym Bro VAMOS**.',
    "We believe fitness isn't just about lifting heavy; it's about lifting your spirits. It's about showing up, day after day, and celebrating every small victory."
  ],
  closing: "Join the VAMOS family. Let's make every rep count. Let's grow, together.",
  signature: '— The Gym Bro VAMOS Crew',
  image: shot('1574680178050-55c6a6a96e0a', 'A person working out intensely', '#3a3a36', '50% 30%')
};

export const CTA = {
  title: "Show up.\nI'll guide you.",
  text: 'Create an account and start chatting with Gym Bro in under a minute.',
  button: { label: 'Start Chatting Now', href: '/signup' }
};

export const FOOTER = {
  columns: [
    { title: 'Explore', links: [{ label: 'Features', href: '#features' }, { label: 'How it works', href: '#how' }, { label: 'Meals', href: '#meals' }, { label: 'About us', href: '#about' }] },
    { title: 'Account', links: [{ label: 'Log in', href: '/login' }, { label: 'Sign up', href: '/signup' }, { label: 'Open chat', href: '/chat' }] }
  ],
  note: 'AI guidance can be inaccurate. Listen to your body.'
};
