import type { MealOption, MealSlot, PortionLevelDef } from "./types";

// Portion-based plan. Calories are never logged. No sour cream, cottage
// cheese, or yogurt anywhere in here.

const eggsOnDaves: MealOption = {
  key: "eggs_on_daves",
  name: "Eggs on Dave's",
  portions: [
    "2 slices Dave's Killer Bread (thin-sliced)",
    "2 whole eggs + 3/4 cup liquid egg whites, scrambled",
    "1 Wholly Guacamole mini cup or 2 tbsp avocado spread",
    "Hot sauce",
    "1 cup fruit",
  ],
  proteinG: 45,
  note: "Default breakfast. Fast, filling, big protein.",
};

const proteinCereal: MealOption = {
  key: "protein_cereal",
  name: "Protein cereal bowl",
  portions: [
    "1.5 cups Life cereal (measure it)",
    "1 Fairlife protein shake poured on as the milk",
    "1 LEVEL tbsp chunky peanut butter (measured, not heaping)",
    "1 cup berries",
  ],
  proteinG: 40,
  note: "Measure the cereal and the PB. That's where this one leaks.",
};

export const mealSlots: MealSlot[] = [
  {
    key: "morning",
    defaultTime: "05:30",
    name: "Morning",
    time: "5:30 to 7:00 a.m.",
    options: [
      {
        key: "coffee_ghost",
        name: "Coffee and/or Ghost",
        portions: ["Black moka coffee and/or 1 Ghost", "Creatine 5 g (any time today)"],
        proteinG: 0,
        note: "Caffeine cutoff 1:00 p.m.",
      },
    ],
  },
  {
    key: "meal1",
    defaultTime: "09:00",
    name: "Meal 1",
    time: "9:00 a.m.",
    options: [eggsOnDaves, proteinCereal],
  },
  {
    key: "meal2",
    defaultTime: "12:30",
    name: "Meal 2 (pre-workout)",
    time: "12:30 p.m.",
    optionsNote: "Or whichever Meal 1 option you didn't have at breakfast.",
    options: [
      {
        key: "prep_bowl",
        name: "Prep bowl",
        portions: [
          "6 oz cooked chicken (or 93/7 ground beef)",
          "3/4 cup cooked rice OR 1 medium potato",
          "1 to 2 cups vegetables",
          "Salsa or hot sauce",
        ],
        proteinG: 50,
        note: "Straight from Sunday prep.",
      },
      {
        key: "chicken_wrap",
        name: "Chicken wrap",
        portions: [
          "1 high-protein tortilla (Mission Carb Balance or similar)",
          "6 oz chicken",
          "Lettuce, salsa",
          "Side of fruit",
        ],
        proteinG: 50,
        note: "Good when you're eating at your desk.",
      },
      { ...eggsOnDaves, note: "If you had cereal for Meal 1." },
      { ...proteinCereal, note: "If you had eggs for Meal 1." },
    ],
  },
  {
    key: "post_workout",
    defaultTime: "16:15",
    name: "Post-workout",
    time: "4:15 p.m.",
    options: [
      {
        key: "shake_fruit",
        name: "Shake + fruit",
        portions: ["1 Fairlife protein shake", "1 banana or 2 cups fruit"],
        proteinG: 30,
        liquid: true,
        note: "Keep one in the car or gym bag.",
      },
    ],
  },
  {
    key: "dinner",
    defaultTime: "19:00",
    name: "Dinner",
    time: "7:00 p.m.",
    options: [
      {
        key: "protein_veg_starch",
        name: "Protein + veg + one starch",
        portions: [
          "7 oz cooked chicken breast, or 6 oz cooked 93/7 beef, or 6 oz salmon",
          "2 to 3 cups vegetables (as much as you want)",
        ],
        starchChoices: [
          "1 medium potato",
          "3/4 cup rice",
          "1 oz jalapeño chips (about 15, weigh once so you know the look)",
        ],
        proteinG: [50, 55],
        note: "Pick ONE starch.",
      },
    ],
  },
  {
    key: "evening_snack",
    defaultTime: "21:00",
    name: "Evening snack",
    time: "9:00 p.m.",
    options: [
      {
        key: "apple_pb",
        name: "Apple + PB",
        portions: ["1 apple", "1 level tbsp peanut butter"],
        proteinG: 4,
        note: "First thing to go if the scale stalls.",
      },
      {
        key: "milk_fruit",
        name: "Fairlife + fruit",
        portions: ["1 cup Fairlife milk", "1 cup fruit"],
        proteinG: 13,
        liquid: true,
        note: "Easy protein bump.",
      },
      {
        key: "popcorn_milk",
        name: "Popcorn + Fairlife",
        portions: ["3 cups air-popped popcorn", "1 cup Fairlife milk"],
        proteinG: 16,
        note: "Most volume for the least damage.",
      },
    ],
  },
];

export const unlimitedFoods = [
  "Non-starchy vegetables",
  "Berries",
  "Watermelon",
  "Pickles",
  "Salsa",
  "Hot sauce",
  "Sugar-free drinks",
  "Popcorn up to 3 cups",
];

export const portionLevels: PortionLevelDef[] = [
  { level: 1, name: "Level +1", summary: "Add 1 banana and 1 level tbsp peanut butter (about +200)." },
  { level: 0, name: "Level 0", summary: "Base plan." },
  { level: -1, name: "Level -1", summary: "Evening snack removed." },
  { level: -2, name: "Level -2", summary: "Evening snack removed, dinner starch halved." },
  {
    level: -3,
    name: "Level -3",
    summary: "Evening snack removed, dinner starch halved, +10 min on every Stairmaster session.",
  },
];

export const levelPlusOneAddOn = {
  portions: ["1 banana", "1 level tbsp peanut butter"],
  note: "Level +1 add-on. Have it with Meal 1 or post-workout.",
};

export const water = {
  stanleyOz: 44,
  stanleysBefore6pm: 2,
  dailyOzTarget: 100,
  text: "2 full Stanleys before 6:00 p.m., plus water with dinner.",
};

export const supplements = [
  { key: "creatine", name: "Creatine 5 g" },
  { key: "vitamin_d3", name: "Vitamin D3" },
  { key: "fish_oil", name: "Fish oil" },
  { key: "b12", name: "B12" },
];

export const weekendRules = {
  restaurant: {
    day: "sat" as const,
    title: "Saturday restaurant meal",
    rule: "Protein-forward entrée + vegetables. Then pick ONE extra: appetizer, dessert, bread basket, or a drink beyond the 2 beers.",
    logAs: "Restaurant, rate it 1 to 5 on plan.",
  },
  djNight: {
    title: "DJ night",
    rule: "Up to 2 Pacificos is fine.",
  },
  postGig: {
    title: "Post-gig (after midnight)",
    firstChoice: "Gig box from the fridge: Fairlife shake + chicken wrap.",
    damageControl: [
      { place: "Taco Bell", order: "2 chicken soft tacos, water" },
      { place: "McDonald's", order: "1 McDouble + apple slices, no fries, diet soda" },
    ],
    logAs: "Post-gig, with what you ate.",
  },
  holiday: {
    title: "Holidays",
    rule: "Log the day as Holiday. That day plus the next 2 are left out of weight-trend decisions.",
  },
};

export const sundayPrep = {
  minutes: [60, 90] as [number, number],
  items: [
    { key: "salsa_chicken", text: "Instant Pot salsa chicken: 4 lb chicken breast + 1 jar salsa, 12 min high pressure, shred." },
    { key: "taco_beef", text: "Air fryer or pan: 2 lb 93/7 ground beef with taco seasoning." },
    { key: "rice", text: "6 cups cooked rice, portioned into 3/4 cup containers." },
    { key: "veg", text: "Air fryer: 2 trays roasted vegetables (broccoli, peppers, zucchini, onion)." },
    { key: "eggs", text: "Hard boil 8 eggs." },
    { key: "gig_boxes", text: "Build 2 gig boxes for the weekend." },
  ],
};
