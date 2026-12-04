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
    prompt: "At what temperature do the Celsius and Fahrenheit scales meet?",
    options: ["-40 degrees", "0 degrees", "32 degrees", "-32 degrees"],
    correctIndex: 0,
    funFact: "Plug -40 into the conversion formula and both scales give the same reading.",
    wager: false,
  },
  {
    category: "Holiday songs",
    prompt: "If you add every gift in The Twelve Days of Christmas, how many are given?",
    options: ["78", "12", "364", "144"],
    correctIndex: 2,
    funFact: "The song is cumulative, so the total is the 12th tetrahedral number: 364.",
    wager: false,
  },
  {
    category: "Holiday books",
    prompt: "Counting Marley, how many ghosts visit Scrooge in Dickens' A Christmas Carol?",
    options: ["3", "4", "2", "5"],
    correctIndex: 1,
    funFact: "Marley comes first, then the Spirits of Christmas Past, Present, and Yet to Come.",
    wager: false,
  },
  {
    category: "Holiday poems",
    prompt: "How many reindeer are named in the 1823 poem A Visit from St. Nicholas?",
    options: ["8", "9", "6", "12"],
    correctIndex: 0,
    funFact: "The poem names eight reindeer. Rudolph was added in a 1939 storybook.",
    wager: false,
  },
  {
    category: "Holiday history",
    prompt: "In which year did World War I soldiers hold the famous Christmas truce?",
    options: ["1914", "1915", "1916", "1918"],
    correctIndex: 0,
    funFact: "On parts of the Western Front, soldiers left the trenches on Christmas 1914.",
    wager: false,
  },
  {
    category: "Holiday history",
    prompt: "St. Nicholas was a bishop in Myra, in what is now which country?",
    options: ["Turkey", "Greece", "Italy", "Germany"],
    correctIndex: 0,
    funFact: "Myra is near present-day Demre, in Antalya Province, Turkey.",
    wager: false,
  },
  {
    category: "Holiday television",
    prompt: "In what year was A Charlie Brown Christmas first shown on television?",
    options: ["1965", "1958", "1970", "1975"],
    correctIndex: 0,
    funFact: "CBS first broadcast it on December 9, 1965.",
    wager: false,
  },
  {
    category: "Holiday lights",
    prompt: "Who first decorated a Christmas tree with electric lights?",
    options: ["Edward H. Johnson", "Thomas Edison", "Nikola Tesla", "Benjamin Franklin"],
    correctIndex: 0,
    funFact: "In 1882, Edison's colleague Edward H. Johnson wired 80 bulbs on a tree in New York.",
    wager: false,
  },
  {
    category: "Around the world",
    prompt: "The Serbian Orthodox Church celebrates Christmas on which date?",
    options: ["December 24", "December 25", "January 7", "January 1"],
    correctIndex: 2,
    funFact: "That church still uses the Julian calendar, so December 25 falls on January 7.",
    wager: false,
  },
  {
    category: "Holiday movies",
    prompt: "Irving Berlin's \"White Christmas\" was introduced in which film?",
    options: ["Holiday Inn", "White Christmas", "It's a Wonderful Life", "Miracle on 34th Street"],
    correctIndex: 0,
    funFact: "Bing Crosby sang it in the 1942 film Holiday Inn. The film titled White Christmas came out in 1954.",
    wager: true,
  },
];
