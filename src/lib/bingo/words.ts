/**
 * Server-only word list. Player routes must send `word` and never `clue`.
 * Do not import this module from a client component.
 */

export type BingoWord = {
  id: number;
  word: string;
  clue: string;
};

export const WORDS: readonly BingoWord[] = [
  { id: 0, word: "Pumpkin", clue: "Round, orange, and picked from a patch." },
  { id: 1, word: "Candy Corn", clue: "The three-colored treat people either love or hate." },
  { id: 2, word: "Scarecrow", clue: "Stands in a field all day and never gets paid." },
  { id: 3, word: "Haunted House", clue: "A home where the residents never really left." },
  { id: 4, word: "Black Cat", clue: "Supposedly bad luck if it crosses your path." },
  { id: 5, word: "Witch", clue: "Pointy hat, green skin, frequent flyer." },
  { id: 6, word: "Cauldron", clue: '"Double, double, toil and trouble" happens in this pot.' },
  { id: 7, word: "Broomstick", clue: "Sweeps the floor by day, flies by night." },
  { id: 8, word: "Bat", clue: "The only mammal that can truly fly." },
  { id: 9, word: "Spider Web", clue: "Sticky silk decor that shows up every October." },
  { id: 10, word: "Skeleton", clue: "206 bones and no body." },
  { id: 11, word: "Ghost", clue: 'Says "boo" and walks through walls.' },
  { id: 12, word: "Vampire", clue: "Sleeps in a coffin and skips the garlic bread." },
  { id: 13, word: "Werewolf", clue: "Totally normal coworker until the full moon." },
  { id: 14, word: "Mummy", clue: "The best-wrapped gift in the tomb." },
  { id: 15, word: "Zombie", clue: "Shuffles slowly and really wants your brains." },
  { id: 16, word: "Full Moon", clue: "Shines bright and round on Halloween night." },
  { id: 17, word: "Jack-o'-Lantern", clue: "A carved pumpkin with a light inside." },
  { id: 18, word: "Trick or Treat", clue: "Three words you hear at the door on October 31." },
  { id: 19, word: "Costume", clue: "What you wear to be someone else for a night." },
  { id: 20, word: "Apple Cider", clue: "Warm, spiced, and pressed from fall fruit." },
  { id: 21, word: "Corn Maze", clue: "Getting lost in a field on purpose." },
  { id: 22, word: "Pumpkin Spice", clue: "The flavor that takes over every coffee menu." },
  { id: 23, word: "Falling Leaves", clue: "They turn red and gold, then hit the ground." },
  { id: 24, word: "Acorn", clue: "A squirrel's snack that could grow into an oak." },
  { id: 25, word: "Owl", clue: "Hoots at night and can turn its head way around." },
  { id: 26, word: "Tombstone", clue: 'Says "RIP" in the graveyard.' },
  { id: 27, word: "Crystal Ball", clue: "A fortune teller's favorite glassware." },
  { id: 28, word: "Potion", clue: "A witch's brew, bottled to go." },
  { id: 29, word: "Sweater Weather", clue: "Cool enough to finally cozy up in knits." },
  { id: 30, word: "Monster Mash", clue: "It was a graveyard smash." },
  { id: 31, word: "Hocus Pocus", clue: "Magic words, and a 1993 movie about three witch sisters." },
  { id: 32, word: "Raven", clue: 'Poe\'s bird that only says "Nevermore."' },
  { id: 33, word: "Flannel", clue: "The plaid shirt that comes out every fall." },
  { id: 34, word: "Fog", clue: "Rolls in at night and makes everything spookier." },
];

export const WORD_POOL_SIZE = WORDS.length;
