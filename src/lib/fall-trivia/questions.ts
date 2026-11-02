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
    category: "Movies",
    prompt: "Which 1978 John Carpenter film introduced Michael Myers?",
    options: ["Halloween", "The Fog", "Christine", "Friday the 13th"],
    correctIndex: 0,
    funFact:
      "Michael's mask was a cheap Captain Kirk mask from a costume shop, painted white.",
    wager: false,
  },
  {
    category: "Movies",
    prompt: "In Hocus Pocus, what's the name of the boy turned into a black cat?",
    options: ["Max Dennison", "Thackery Binx", "Billy Butcherson", 'Ernie "Ice"'],
    correctIndex: 1,
    funFact: "Binx the cat was voiced by Jason Marsden.",
    wager: false,
  },
  {
    category: "Candy",
    prompt: "Candy corn's original nickname was:",
    options: ["Chicken Feed", "Harvest Kernels", "Witch's Teeth", "Sugar Cobs"],
    correctIndex: 0,
    funFact:
      "Much of America was farmland then, and the colors look like corn kernels.",
    wager: false,
  },
  {
    category: "Candy",
    prompt: "Which candy bar is named after the Mars family's favorite horse?",
    options: ["Milky Way", "Snickers", "Baby Ruth", "3 Musketeers"],
    correctIndex: 1,
    funFact: "Snickers came out in 1930.",
    wager: false,
  },
  {
    category: "Fall foods",
    prompt: "Botanically speaking, a pumpkin is a:",
    options: ["Vegetable", "Fruit", "Root", "Legume"],
    correctIndex: 1,
    funFact:
      "Pumpkins are a type of berry called a pepo, in the same family as cucumbers and watermelon.",
    wager: false,
  },
  {
    category: "Fall foods",
    prompt: "Which spice is NOT usually in pumpkin pie spice?",
    options: ["Cinnamon", "Nutmeg", "Ginger", "Cumin"],
    correctIndex: 3,
    funFact: "Starbucks launched the Pumpkin Spice Latte in 2003.",
    wager: false,
  },
  {
    category: "Monsters",
    prompt: "In Mary Shelley's 1818 novel, who is named Frankenstein?",
    options: [
      "The monster",
      "The scientist who creates the monster",
      "The village",
      "The castle",
    ],
    correctIndex: 1,
    funFact:
      "Shelley started the story at 18, during a ghost-story contest with Lord Byron.",
    wager: false,
  },
  {
    category: "Monsters",
    prompt: "In Bram Stoker's Dracula, the Count's castle is in:",
    options: ["Bavaria", "Transylvania", "Tuscany", "Normandy"],
    correctIndex: 1,
    funFact: "Dracula came out in 1897, and Stoker never visited Transylvania.",
    wager: false,
  },
  {
    category: "Halloween history",
    prompt: "Halloween traces back to which ancient Celtic festival?",
    options: ["Samhain", "Beltane", "Imbolc", "Lughnasadh"],
    correctIndex: 0,
    funFact: 'It\'s pronounced "SOW-in," and it marked the end of the harvest.',
    wager: false,
  },
  {
    category: "Halloween history",
    prompt:
      "Before pumpkins, what did people in Ireland and Scotland carve into jack-o'-lanterns?",
    options: ["turnips", "Apples", "Cabbages", "Onions"],
    correctIndex: 0,
    funFact:
      "Irish immigrants brought the custom to America and switched to pumpkins, which are much easier to carve.",
    wager: true,
  },
];
