// Writes the D1 migration that loads Level B, Unit 2 "My Family and Me" (Weeks 5-7).
//   node scripts/seed-level-b-unit-2.mjs migrations/0009_level_b_unit_2.sql
// Same shape as Unit 1 (scripts/seed-level-b-unit-1.mjs): three periods a week, the middle one a
// lab day with Tara. Ids start after Unit 1's so the two never clash: weeks 5-7, periods 13-21,
// activities from 201. Edit here, regenerate, then add the change as a new migration.
import { writeFileSync } from "node:fs";

const out = process.argv[2] ?? "migrations/0009_level_b_unit_2.sql";
const q = (v) => (typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => q(JSON.stringify(v));
const FIRST_ACTIVITY_ID = 201;

const unit = {
  id: 2,
  level: "B",
  unit_no: 2,
  title: "My Family and Me",
  emoji: "👨‍👩‍👧",
  summary: "Talk about the people in your family, the ways you help at home and how you feel, then present your family to your class.",
  covers: "Weeks 5-7",
  materials: ["Speakbook", "Systems", "Headphones"],
  total_periods: 9,
};

const weeks = [
  { id: 5, week_no: 5, title: "My Family", goal: "Name the people in your family and say “This is my …”." },
  { id: 6, week_no: 6, title: "Helping at Home", goal: "Name jobs at home and say “At home, I …” and “I help my …”." },
  { id: 7, week_no: 7, title: "How I Feel", goal: "Name feelings, say “I feel … when …”, and present your family." },
];

const FAMILY_WORDS = ["mother", "father", "sister", "brother", "grandmother", "grandfather", "baby", "family"];
const HOME_WORDS = ["cook", "clean", "sweep", "wash", "water", "fold", "feed", "help"];
const FEEL_WORDS = ["happy", "sad", "angry", "scared", "tired", "excited", "hungry", "proud"];
const KIND = "😊 Kind";
const UNKIND = "😟 Not kind";

// The lesson plan for a "learn" period (new words, song, speak, present), built from its week.
const learnPlan = ({ topic, wordsPage, song, frame, present, example }) => [
  { heading: "Warm-Up", points: [`Welcome students and tell them that this week they will talk about ${topic}.`, "Ask two or three students to share one thing they already know about it."] },
  { heading: "New Words", points: [`Introduce the new words (${wordsPage}).`, "Read each word aloud and have students repeat.", "Show the picture or act it out, and ask students to point or act along."] },
  { heading: "Listen and Repeat", points: [`Read the ${song} aloud line by line.`, "Pause for students to listen and repeat.", "Ask students to find the new words in the lines."] },
  { heading: "Speak", points: ["Guide students through the Speak activity.", `Ask them to look at each picture and complete the sentence: "${frame}"`] },
  { heading: "Present to Your Class", points: [present, `Invite volunteers to speak in complete sentences (e.g., ${example}).`] },
  { heading: "Home Practice", points: ["Practise the new words on the Student App with a family member."] },
];
const partnerPlan = ({ revise, check, task }) => [
  { heading: "Revise Listen and Repeat", points: [`Welcome students and revise the ${revise}.`, "Read aloud and have students repeat, with actions."] },
  { heading: "Practice Zone Check", points: [check, "Ask students to say the answers aloud together."] },
  { heading: "Present to Your Partner", points: ["Put students in pairs and assign Partner A and Partner B.", task, "Swap parts and repeat. Invite one or two pairs to perform for the class."] },
];
const LAB_NOTE = "Today is a Lab Day. Ensure the systems and headphones are ready before class. While one student works with Tara, guide the other student to complete the Practice Zone on the app.";

const periods = [
  {
    no: 13, week: 5,
    covered: "Let’s Get Started, Listen & Repeat, Speak, Present to your class",
    resources: ["Family photo (optional)"],
    plan: learnPlan({ topic: "their family", wordsPage: "mother, father, sister, brother, grandmother, grandfather, baby", song: "Family Song", frame: "This is my ____.", present: "Ask students to introduce three people in their family.", example: "This is my mother. This is my brother. I love my family." }),
    homework: ["Draw your family and say “This is my …” for each person.", "Practise the Family Song on the Student App."],
  },
  { no: 14, week: 5, covered: "Present to Ms. Curie, Practice Zone", resources: ["System", "Headphones"], note: LAB_NOTE, lab: 1 },
  {
    no: 15, week: 5,
    covered: "Present to your partner",
    plan: partnerPlan({ revise: "Family Song", check: "Discuss the Practice Zone answers about family words.", task: "Partners ask “Who is this?” about a family drawing and answer “This is my …”." }),
    homework: ["Ask a family member their favourite food and tell your class tomorrow."],
  },
  {
    no: 16, week: 6,
    covered: "Listen & Repeat, Speak, Present to your class",
    plan: learnPlan({ topic: "the ways they help at home", wordsPage: "cook, clean, sweep, wash, water, fold, feed, help", song: "Helping Hands rhyme", frame: "At home, I ____.", present: "Ask students to say three ways they help at home.", example: "At home, I water the plants. I fold my clothes. I help my mother." }),
    homework: ["Help at home today and tell your family what you did in English."],
  },
  { no: 17, week: 6, covered: "Present to Ms. Curie, Practice Zone", resources: ["System", "Headphones"], note: LAB_NOTE, lab: 1 },
  {
    no: 18, week: 6,
    covered: "Present to your partner",
    plan: partnerPlan({ revise: "Helping Hands rhyme", check: "Discuss the Practice Zone answers: which home job fits each picture?", task: "Partners ask “How do you help at home?” and answer “I help my … to …”." }),
    homework: ["Make a list of three jobs you can do at home."],
  },
  {
    no: 19, week: 7,
    covered: "Listen & Repeat, Speak, Present to your class",
    plan: learnPlan({ topic: "feelings", wordsPage: "happy, sad, angry, scared, tired, excited, hungry, proud", song: "Feelings Chant", frame: "I feel ____.", present: "Ask students to say how they feel and when.", example: "I feel happy when I play. I feel tired after school." }),
    homework: ["Tell a family member how you feel today and why."],
  },
  { no: 20, week: 7, covered: "Final Presentation to Ms. Curie, Practice Zone", resources: ["System", "Headphones"], note: LAB_NOTE, lab: 1 },
  {
    no: 21, week: 7,
    covered: "Skills I BUILT & Let’s Go Further",
    sections: ["Skills I BUILT", "Let’s Go Further"],
    plan: [
      { heading: "Skills I BUILT", points: ["Read each skill aloud and ask students to show thumbs up if they can do it.", "Note students who need more practice."] },
      { heading: "Present to the Class: My Family", points: ["Ask each student to present their family: who is in it, how they help, and how they feel.", "Praise full sentences and new words."] },
      { heading: "Let’s Go Further", points: ["Ask students to say one kind thing about a family member.", "(Expected Student Response: My grandmother tells me stories. I feel happy with her.)"] },
    ],
    homework: ["Say one kind thing to each person in your family today."],
  },
];

// "Listen & Repeat, Speak" -> ["Listen and Repeat", "Speak"]; keeps "Ms. Curie" whole.
const split = (s) => s.replace(/&/g, "and").split(/,\s*|(?<!Ms)\.\s+/).map((x) => x.trim()).filter(Boolean);

// Student activities per period: [kind, title, instructions, data].
const activities = {
  13: [
    ["quiz", "Let's Get Started", "Look at the picture and pick the best answer.", {
      questions: [
        { emoji: "🏠", prompt: "Where does your family live?", options: ["At home", "In a school bag", "On a bus stop"], answer: 0 },
        { emoji: "👵", prompt: "Who is your father's mother?", options: ["My grandmother", "My sister", "My teacher"], answer: 0 },
        { emoji: "👶", prompt: "Who is the smallest in a family?", options: ["The baby", "The grandfather", "The father"], answer: 0 },
        { emoji: "🍽️", prompt: "What do families often do together?", options: ["Eat dinner", "Fly a plane", "Swim in the sea every day"], answer: 0 },
      ],
    }],
    ["words", "New Words: My Family", "Tap a card to hear the word, then say it into the mic.", {
      words: [
        { word: "mother", emoji: "👩", sentence: "This is my mother." },
        { word: "father", emoji: "👨", sentence: "This is my father." },
        { word: "sister", emoji: "👧", sentence: "This is my sister." },
        { word: "brother", emoji: "👦", sentence: "This is my brother." },
        { word: "grandmother", emoji: "👵", sentence: "My grandmother tells me stories." },
        { word: "grandfather", emoji: "👴", sentence: "My grandfather reads the paper." },
        { word: "baby", emoji: "👶", sentence: "The baby is sleeping." },
        { word: "family", emoji: "👨‍👩‍👧", sentence: "I love my family." },
      ],
    }],
    ["repeat", "Listen and Repeat: The Family Song", "Listen to each line, then say it back.", {
      lines: [
        { text: "This is my mother, this is my father." },
        { text: "This is my sister, this is my brother." },
        { text: "Grandma and Grandpa, the baby too." },
        { text: "I love my family, and they love me too!" },
      ],
    }],
    ["speak", "Speak: This is my …", "Look at the picture and finish the sentence out loud.", {
      frame: "This is my ___.",
      prompts: [
        { emoji: "👩", answer: "mother", sentence: "This is my mother." },
        { emoji: "👨", answer: "father", sentence: "This is my father." },
        { emoji: "👧", answer: "sister", sentence: "This is my sister." },
        { emoji: "👦", answer: "brother", sentence: "This is my brother." },
        { emoji: "👵", answer: "grandmother", sentence: "This is my grandmother." },
        { emoji: "👶", answer: "baby", sentence: "This is my baby brother." },
      ],
    }],
    ["present", "Present to Your Class: Meet My Family", "Introduce three people in your family.", {
      prompt: "Introduce three people in your family. Say “This is my …”.",
      example: "This is my mother. This is my father. This is my little sister.",
      hints: ["Start each sentence with “This is my …”.", "Say three different family words."],
      targets: FAMILY_WORDS, min: 3, tutor: false,
    }],
  ],
  14: [
    ["present", "Talk with Tutor Tara: My Family", "Lab time! Put on your headphones and tell Tara about your family.", {
      prompt: "Tell Tara about three people in your family, and one thing about each.",
      example: "This is my mother. She cooks good food. This is my brother. He plays cricket. This is my grandmother. She tells me stories.",
      hints: ["Say who they are, then one thing they do.", "Speak slowly and clearly."],
      targets: FAMILY_WORDS, min: 3, tutor: true,
    }],
    ["quiz", "Practice Zone: Family Words", "Pick the family word that fits.", {
      questions: [
        { emoji: "👴", prompt: "My mother's father is my ___.", options: ["grandfather", "brother", "baby"], answer: 0 },
        { emoji: "👧", prompt: "A girl in my family, like me, is my ___.", options: ["sister", "father", "grandfather"], answer: 0 },
        { emoji: "👦", prompt: "A boy in my family, like me, is my ___.", options: ["brother", "mother", "grandmother"], answer: 0 },
        { emoji: "👶", prompt: "The ___ drinks milk and sleeps a lot.", options: ["baby", "grandfather", "teacher"], answer: 0 },
        { emoji: "👩", prompt: "“This is my ___. She cooks dinner.”", options: ["mother", "father", "brother"], answer: 0 },
        { emoji: "👨‍👩‍👧", prompt: "Mother, father, sister and me make a ___.", options: ["family", "school", "garden"], answer: 0 },
      ],
    }],
  ],
  15: [
    ["roleplay", "Present to Your Partner: Who Is This?", "Pick a part. Look at a family photo with your partner, or with Tara.", {
      roles: { A: "Partner A", B: "Partner B" },
      lines: [
        { speaker: "A", text: "Hello! Is this your family?" },
        { speaker: "B", text: "Yes, it is. This is my mother." },
        { speaker: "A", text: "Who is this?" },
        { speaker: "B", text: "This is my brother. His name is Ravi." },
        { speaker: "A", text: "And who is the baby?" },
        { speaker: "B", text: "That is my baby sister. I love my family!" },
      ],
    }],
    ["listen", "Listen and Choose: Family", "Tap play, listen carefully, then pick who you heard about.", {
      questions: [
        { say: "This is my grandfather.", options: ["👴 grandfather", "👶 baby", "👧 sister"], answer: 0 },
        { say: "My sister likes to dance.", options: ["👧 sister", "👨 father", "👵 grandmother"], answer: 0 },
        { say: "The baby is sleeping.", options: ["👶 baby", "👦 brother", "👩 mother"], answer: 0 },
        { say: "My father drives a car.", options: ["👨 father", "👵 grandmother", "👧 sister"], answer: 0 },
        { say: "My grandmother tells me stories.", options: ["👵 grandmother", "👦 brother", "👶 baby"], answer: 0 },
      ],
    }],
  ],
  16: [
    ["words", "New Words: Helping at Home", "Tap a card to hear it. Do the action, then say it.", {
      words: [
        { word: "cook", emoji: "🍳", sentence: "My father cooks rice." },
        { word: "clean", emoji: "🧽", sentence: "I clean my table." },
        { word: "sweep", emoji: "🧹", sentence: "I sweep the floor." },
        { word: "wash", emoji: "🍽️", sentence: "I wash my plate." },
        { word: "water", emoji: "🪴", sentence: "I water the plants." },
        { word: "fold", emoji: "👕", sentence: "I fold my clothes." },
        { word: "feed", emoji: "🐈", sentence: "I feed the cat." },
        { word: "help", emoji: "🤝", sentence: "I help my mother." },
      ],
    }],
    ["repeat", "Listen and Repeat: The Helping Hands Rhyme", "Listen, do the actions, and say each line back.", {
      lines: [
        { text: "Helping hands, helping hands, what can you do?" },
        { text: "I sweep the floor and I wash my plate too." },
        { text: "I water the plants and I fold my clothes." },
        { text: "I help at home, everybody knows!" },
      ],
    }],
    ["speak", "Speak: At home, I …", "Look at the picture and say how you help.", {
      frame: "At home, I ___.",
      prompts: [
        { emoji: "🧹", answer: "sweep", sentence: "At home, I sweep the floor." },
        { emoji: "🪴", answer: "water", sentence: "At home, I water the plants." },
        { emoji: "👕", answer: "fold", sentence: "At home, I fold my clothes." },
        { emoji: "🍽️", answer: "wash", sentence: "At home, I wash my plate." },
        { emoji: "🐈", answer: "feed", sentence: "At home, I feed the cat." },
        { emoji: "🧽", answer: "clean", sentence: "At home, I clean my table." },
      ],
    }],
    ["present", "Present to Your Class: How I Help", "Tell your class three ways you help at home.", {
      prompt: "Tell your class three ways you help at home.",
      example: "At home, I water the plants. I fold my clothes. I help my mother to cook.",
      hints: ["Start with “At home, I …”.", "Use three different helping words."],
      targets: HOME_WORDS, min: 3, tutor: false,
    }],
  ],
  17: [
    ["present", "Talk with Tutor Tara: Helping Hands", "Lab time! Tell Tara how you and your family help at home.", {
      prompt: "Tell Tara three ways you help at home, and who you help.",
      example: "I help my mother. I wash my plate after lunch. I water the plants every morning.",
      hints: ["Use “I help my …” and “At home, I …”.", "Say three sentences."],
      targets: HOME_WORDS, min: 3, tutor: true,
    }],
    ["quiz", "Practice Zone: Which Job?", "Pick the helping word that fits.", {
      questions: [
        { emoji: "🪴", prompt: "The plants are dry. I ___ them.", options: ["water", "fold", "sweep"], answer: 0 },
        { emoji: "🧹", prompt: "The floor is dusty. I ___ it.", options: ["sweep", "feed", "cook"], answer: 0 },
        { emoji: "🐈", prompt: "The cat is hungry. I ___ it.", options: ["feed", "wash", "fold"], answer: 0 },
        { emoji: "👕", prompt: "My clothes are on the bed. I ___ them.", options: ["fold", "water", "feed"], answer: 0 },
        { emoji: "🍽️", prompt: "My plate is dirty. I ___ it.", options: ["wash", "sweep", "water"], answer: 0 },
        { emoji: "🍳", prompt: "Mother makes dinner. She ___ dinner.", options: ["cooks", "folds", "sweeps"], answer: 0 },
      ],
    }],
  ],
  18: [
    ["roleplay", "Present to Your Partner: How Do You Help?", "Pick a part and talk with your partner, or with Tara.", {
      roles: { A: "Partner A", B: "Partner B" },
      lines: [
        { speaker: "A", text: "How do you help at home?" },
        { speaker: "B", text: "I water the plants. How do you help?" },
        { speaker: "A", text: "I fold my clothes and I wash my plate." },
        { speaker: "B", text: "Do you help your grandmother?" },
        { speaker: "A", text: "Yes! I help her to cook." },
        { speaker: "B", text: "We are good helpers!" },
      ],
    }],
    ["listen", "Listen and Choose: Who Helps?", "Listen to Tara and pick the job you hear.", {
      questions: [
        { say: "I sweep the floor every day.", options: ["🧹 sweep", "🪴 water", "🐈 feed"], answer: 0 },
        { say: "My brother feeds the dog.", options: ["🐈 feed", "👕 fold", "🍳 cook"], answer: 0 },
        { say: "We wash the plates after dinner.", options: ["🍽️ wash", "🧹 sweep", "👕 fold"], answer: 0 },
        { say: "Grandfather waters the plants.", options: ["🪴 water", "🍳 cook", "🧽 clean"], answer: 0 },
        { say: "I fold my clothes on Sunday.", options: ["👕 fold", "🍽️ wash", "🐈 feed"], answer: 0 },
      ],
    }],
  ],
  19: [
    ["words", "New Words: Feelings", "Tap a card to hear it. Make the face, then say it.", {
      words: [
        { word: "happy", emoji: "😀", sentence: "I feel happy when I play." },
        { word: "sad", emoji: "😢", sentence: "I feel sad when my toy breaks." },
        { word: "angry", emoji: "😠", sentence: "I feel angry when someone pushes me." },
        { word: "scared", emoji: "😨", sentence: "I feel scared in the dark." },
        { word: "tired", emoji: "🥱", sentence: "I feel tired at night." },
        { word: "excited", emoji: "🤩", sentence: "I feel excited on my birthday." },
        { word: "hungry", emoji: "😋", sentence: "I feel hungry at lunch time." },
        { word: "proud", emoji: "😊", sentence: "I feel proud when I help." },
      ],
    }],
    ["repeat", "Listen and Repeat: The Feelings Chant", "Listen, make the faces, and say each line back.", {
      lines: [
        { text: "When I'm happy, I smile, smile, smile!" },
        { text: "When I'm sad, I cry for a while." },
        { text: "When I'm tired, I yawn and go to bed." },
        { text: "When I'm proud, I hold up my head!" },
      ],
    }],
    ["speak", "Speak: I feel …", "Look at the face and say how you feel.", {
      frame: "I feel ___.",
      prompts: [
        { emoji: "😀", answer: "happy", sentence: "I feel happy." },
        { emoji: "😢", answer: "sad", sentence: "I feel sad." },
        { emoji: "🥱", answer: "tired", sentence: "I feel tired." },
        { emoji: "🤩", answer: "excited", sentence: "I feel excited." },
        { emoji: "😨", answer: "scared", sentence: "I feel scared." },
        { emoji: "😋", answer: "hungry", sentence: "I feel hungry." },
      ],
    }],
    ["present", "Present to Your Class: How I Feel", "Tell your class how you feel, and when.", {
      prompt: "Say three feelings and when you feel them. Use “I feel … when …”.",
      example: "I feel happy when I play with my brother. I feel tired after school. I feel excited on my birthday.",
      hints: ["Use “I feel … when …”.", "Use three different feeling words."],
      targets: FEEL_WORDS, min: 3, tutor: false,
    }],
  ],
  20: [
    ["present", "Final Presentation to Tutor Tara: My Family and Me", "Your big moment! Lab time with Tara.", {
      prompt: "Tell Tara about your family, how you help at home, and how you feel, in four sentences or more.",
      example: "Hello Tara! This is my family: my mother, my father and my little brother. At home, I water the plants and fold my clothes. I feel happy when we eat dinner together. I feel proud when I help.",
      hints: ["Say hello first.", "Talk about who is in your family, how you help, and how you feel."],
      targets: [...FAMILY_WORDS.slice(0, 6), "help", "water", "fold", "wash", "happy", "proud", "feel"], min: 4, tutor: true,
    }],
    ["quiz", "Practice Zone: How Do They Feel?", "Read about each child and pick the feeling.", {
      questions: [
        { emoji: "🎂", prompt: "It is Anu's birthday today! She feels ___.", options: ["excited", "sad", "tired"], answer: 0 },
        { emoji: "🌙", prompt: "Kabir played all day. Now it is night. He feels ___.", options: ["tired", "angry", "hungry"], answer: 0 },
        { emoji: "🧸", prompt: "Meena's teddy is lost. She feels ___.", options: ["sad", "proud", "excited"], answer: 0 },
        { emoji: "🏅", prompt: "Dev won a prize for helping. He feels ___.", options: ["proud", "scared", "sad"], answer: 0 },
        { emoji: "⛈️", prompt: "There is a big storm with loud thunder. Sara feels ___.", options: ["scared", "hungry", "proud"], answer: 0 },
        { emoji: "🍛", prompt: "It is lunch time and Ravi has not eaten. He feels ___.", options: ["hungry", "tired", "excited"], answer: 0 },
      ],
    }],
  ],
  21: [
    ["checklist", "Skills I BUILT", "Tap each skill you can do now. Be honest!", {
      items: [
        { emoji: "👨‍👩‍👧", text: "I can name the people in my family." },
        { emoji: "🗣️", text: "I can say “This is my …”." },
        { emoji: "🧹", text: "I can name ways I help at home." },
        { emoji: "🤝", text: "I can say “At home, I …” and “I help my …”." },
        { emoji: "😀", text: "I can name feelings and say “I feel … when …”." },
        { emoji: "🎤", text: "I can present my family to my class." },
      ],
    }],
    ["quiz", "Kind or Not Kind?", "Read about each child. Are they being kind to their family?", {
      shuffle: false,
      questions: [
        { emoji: "👧", prompt: "Riya helps her grandmother to carry the bag.", options: [KIND, UNKIND], answer: 0 },
        { emoji: "👦", prompt: "Arjun shouts at his little sister.", options: [KIND, UNKIND], answer: 1 },
        { emoji: "👧", prompt: "Meena says “Thank you” for her lunch.", options: [KIND, UNKIND], answer: 0 },
        { emoji: "👦", prompt: "Kabir leaves his toys all over the floor.", options: [KIND, UNKIND], answer: 1 },
        { emoji: "👧", prompt: "Sara shares her mango with her brother.", options: [KIND, UNKIND], answer: 0 },
      ],
    }],
    ["present", "Let's Go Further: Someone I Love", "Talk about one person in your family you love.", {
      prompt: "Tell us about one person in your family: who they are, what you do together, and how you feel.",
      example: "This is my grandmother. She tells me stories at night. We water the plants together. I feel happy with her.",
      hints: ["Who is it? What do you do together? How do you feel?", "Say three sentences or more."],
      targets: [...FAMILY_WORDS, "happy", "help", "love", "together"], min: 3, tutor: false,
    }],
  ],
};

const sql = [
  "-- Level B, Unit 2 \"My Family and Me\" (Weeks 5-7, 9 periods). Generated by scripts/seed-level-b-unit-2.mjs.",
  "",
  `INSERT INTO lesson_units (id, level, unit_no, title, emoji, summary, covers, materials, total_periods) VALUES (${[unit.id, q(unit.level), unit.unit_no, q(unit.title), q(unit.emoji), q(unit.summary), q(unit.covers), j(unit.materials), unit.total_periods].join(", ")});`,
  "",
];
for (const w of weeks)
  sql.push(`INSERT INTO lesson_weeks (id, unit_id, week_no, title, goal) VALUES (${w.id}, ${unit.id}, ${w.week_no}, ${q(w.title)}, ${q(w.goal)});`);
sql.push("");
for (const p of periods) {
  sql.push(
    `INSERT INTO lesson_periods (id, week_id, period_no, sections_covered, pages, sections, resources, plan, note, homework, lab) VALUES (${[
      p.no, p.week, p.no, q(p.covered), q(p.pages ?? ""), j(p.sections ?? split(p.covered)), j(p.resources ?? []), j(p.plan ?? []), q(p.note ?? ""), j(p.homework ?? []), p.lab ?? 0,
    ].join(", ")});`,
  );
}
sql.push("");
let id = FIRST_ACTIVITY_ID - 1;
for (const [period, list] of Object.entries(activities)) {
  list.forEach(([kind, title, instructions, data], i) => {
    sql.push(
      `INSERT INTO learning_activities (id, period_id, position, kind, title, instructions, data) VALUES (${[++id, Number(period), i + 1, q(kind), q(title), q(instructions), j(data)].join(", ")});`,
    );
  });
}
writeFileSync(out, sql.join("\n") + "\n");
console.log(`wrote ${out}: ${periods.length} periods, ${id - FIRST_ACTIVITY_ID + 1} activities`);
