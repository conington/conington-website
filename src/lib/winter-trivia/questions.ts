/**
 * Answer key for the live game. Import this only from server code
 * (game logic, views, API routes). Client components must render the
 * question text the API chooses to send, which hides the correct index
 * and the fun fact until the host reveals.
 */

export type TriviaQuestion = {
  category: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  funFact: string;
  wager: boolean;
};

export const QUESTIONS: readonly TriviaQuestion[] = [
  {
    category: "Winter science",
    prompt: "How many arms does a snowflake usually have?",
    options: ["4", "6", "8", "12"],
    correctIndex: 1,
    funFact: "Snow crystals grow six arms because of the way water freezes.",
    wager: false,
  },
  {
    category: "Holiday songs",
    prompt: "In the song, what is the gift on the first day of Christmas?",
    options: ["A partridge in a pear tree", "Two turtle doves", "Three French hens", "A drummer drumming"],
    correctIndex: 0,
    funFact: "Add up every gift in the whole song and you get 364.",
    wager: false,
  },
  {
    category: "Reindeer",
    prompt: "Which name is NOT one of the reindeer in the classic poem?",
    options: ["Dasher", "Comet", "Blitzen", "Rudolph"],
    correctIndex: 3,
    funFact: "Rudolph came later. He first showed up in a store's free booklet in 1939.",
    wager: false,
  },
  {
    category: "Holiday treats",
    prompt: "Which fairy tale helped make gingerbread houses popular?",
    options: ["Hansel and Gretel", "Cinderella", "Snow White", "Rapunzel"],
    correctIndex: 0,
    funFact: "The story was printed in Germany in 1812, and bakers there loved the idea.",
    wager: false,
  },
  {
    category: "Around the world",
    prompt: "In Serbia, many families celebrate Christmas on which date?",
    options: ["December 24", "December 25", "January 7", "January 1"],
    correctIndex: 2,
    funFact: "The Serbian Orthodox Church uses the older Julian calendar, so Christmas falls on January 7.",
    wager: false,
  },
  {
    category: "Winter animals",
    prompt: "Which animal has black skin under its fur?",
    options: ["Polar bear", "Arctic fox", "Snowy owl", "Snowshoe hare"],
    correctIndex: 0,
    funFact: "Polar bear hair is not really white. Each hair is clear and hollow.",
    wager: false,
  },
  {
    category: "Holiday movies",
    prompt: "In Home Alone, where is the family flying when they leave Kevin behind?",
    options: ["London", "Paris", "Rome", "New York"],
    correctIndex: 1,
    funFact: "In the second movie, Kevin ends up in New York.",
    wager: false,
  },
  {
    category: "Holiday history",
    prompt: "Which country started the custom of a Christmas tree in the home?",
    options: ["Germany", "England", "Sweden", "Canada"],
    correctIndex: 0,
    funFact: "A picture of a royal family around a tree in 1848 made the idea popular in England.",
    wager: false,
  },
  {
    category: "Winter words",
    prompt: "What do you call a big sled pulled by horses or reindeer?",
    options: ["Sleigh", "Toboggan", "Kayak", "Gondola"],
    correctIndex: 0,
    funFact: "A toboggan has no runners. It slides flat on the snow.",
    wager: false,
  },
  {
    category: "Holiday lights",
    prompt: "Which city has the famous big tree at Rockefeller Center?",
    options: ["New York", "Chicago", "Boston", "Toronto"],
    correctIndex: 0,
    funFact: "The tree is usually a Norway spruce, and it can be over 20 meters tall.",
    wager: true,
  },
];
