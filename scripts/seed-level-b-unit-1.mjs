// Writes the D1 migration that loads Level B, Unit 1 "A Day at School".
//   node scripts/seed-level-b-unit-1.mjs migrations/0002_level_b_unit_1.sql
// The teacher plans for periods 1-3 are from the "Level B Week 1" lesson plan; the student
// activities are written for this app. Edit here, regenerate, then add the change as a new
// migration (D1 never re-runs an applied one).
import { writeFileSync } from "node:fs";

const out = process.argv[2] ?? "migrations/0002_level_b_unit_1.sql";
const q = (v) => (typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => q(JSON.stringify(v));

const unit = {
  id: 1,
  level: "B",
  unit_no: 1,
  title: "A Day at School",
  emoji: "🏫",
  summary: "Talk about the things you do at school, use action words, listen well and present to your class.",
  covers: "Weeks 1-4",
  materials: ["Speakbook", "Systems", "Headphones"],
  total_periods: 12,
};

const weeks = [
  { id: 1, week_no: 1, title: "Things We Do at School", goal: "Name school actions and say “At school, I …”." },
  { id: 2, week_no: 2, title: "Using Actions", goal: "Follow and give action instructions, and say “I can …”." },
  { id: 3, week_no: 3, title: "Being a Good Listener", goal: "Show how a good listener looks, waits and takes turns." },
  { id: 4, week_no: 4, title: "Final Challenge", goal: "Put it all together and present your day at school." },
];

// "Listen & Repeat, Speak" -> ["Listen and Repeat", "Speak"]; keeps "Ms. Curie" whole.
const split = (s) => s.replace(/&/g, "and").split(/,\s*|(?<!Ms)\.\s+/).map((x) => x.trim()).filter(Boolean);

const periods = [
  {
    no: 1, week: 1,
    covered: "Let’s Get Started, Listen & Repeat, Speak, Present to your class",
    pages: "1-6",
    sections: ["Let's Get Started", "Listen and Repeat", "Speak", "Present to your class"],
    resources: ["Listen and Repeat Video"],
    plan: [
      { heading: "Warm-Up", points: ["Welcome students and introduce the unit.", "Tell them they will learn to talk about the things they do at school.", "Guide students to complete the Warm-Up activity on Pg. 2."] },
      { heading: "New Words", points: ["Introduce the new words on Pg. 3.", "Read each word aloud and have students repeat.", "Ask students to act out each action word."] },
      { heading: "Listen and Repeat", points: ["Read the song and dialogues aloud on Pg. 4 and 5.", "Pause for students to listen and repeat.", "Ask students to identify the action words.", "Play the video on Pg. 4, if needed, to reinforce pronunciation."] },
      { heading: "Speak", points: ["Guide students to complete the Speak activity on Pg. 6 and 7", "Ask them to look at each picture and complete the sentence: \"At school, I ____.\""] },
      { heading: "Present to Your Class", points: ["Guide students to complete the Present activity on Pg. 7", "Invite volunteers to speak in complete sentences (e.g., I read. I write. I play.)."] },
      { heading: "Home Practice", points: ["Scan the QR code on Page 4 and listen to Listen and Repeat video to practise the lines."] },
    ],
    homework: ["Scan the QR code on Page 4 and listen to Listen and Repeat video to practise the lines."],
  },
  {
    no: 2, week: 1,
    covered: "Present to Ms. Curie, Practice Zone",
    pages: "7-8",
    sections: ["Present to Ms. Curie", "Practice Zone"],
    resources: ["System", "Headphones"],
    note: "Today is a Lab Day. Ensure the systems and headphones are ready before class. While one student works with Ms. Curie, guide the other student to complete the Practice Zone on Pg. 8",
    lab: 1,
  },
  {
    no: 3, week: 1,
    covered: "Present to a Group",
    pages: "9",
    sections: ["Present to a Group"],
    resources: ["Listen and Repeat Video"],
    plan: [
      { heading: "Revise Listen and Repeat", points: ["Welcome students and revise the song and dialogues on Pg.4 and Pg.5.", "Read aloud, have students repeat, and play [CRL-2]."] },
      { heading: "Practice Zone Check", points: ["Discuss the answers to the practice zone on Pg.8.", "Ask students to say the action words aloud together."] },
      { heading: "Present to a Group", points: ["Read the Say More box and guide students to complete the activity on Pg.9", "Invite a few students to share one sentence with the class.", "(Expected Student Response: play, read, write, eat, sing, draw, learn)"] },
    ],
    homework: ["Practise with Ms. Curie on the Student App.", "Tell a family member three things you do at school."],
  },
  { no: 4, week: 2, covered: "Listen & Repeat, Speak, Present to your class" },
  { no: 5, week: 2, covered: "Present to Ms. Curie, Practice Zone", lab: 1 },
  { no: 6, week: 2, covered: "Present to your partner" },
  { no: 7, week: 3, covered: "Listen & Repeat, Speak, Present to your class" },
  { no: 8, week: 3, covered: "Present to Ms. Curie, Practice Zone", lab: 1 },
  { no: 9, week: 3, covered: "Present to your partner" },
  { no: 10, week: 4, covered: "Warm-Up. Present to the class" },
  { no: 11, week: 4, covered: "Final Presentation to Ms. Curie", lab: 1 },
  { no: 12, week: 4, covered: "Skills I BUILT & Let’s Go Further", sections: ["Skills I BUILT", "Let’s Go Further"] },
];

const SCHOOL_WORDS = ["read", "write", "play", "eat", "sing", "draw", "learn", "listen"];
const ACTION_WORDS = ["clap", "jump", "wave", "point", "raise", "walk", "stand", "sit"];
const LISTEN_WORDS = ["listen", "look", "wait", "quiet", "nod", "share", "help", "turn"];
const GOOD = "👍 Good listener";
const NOT = "👎 Not a good listener";

// Student activities per period: [kind, title, instructions, data].
const activities = {
  1: [
    ["quiz", "Let's Get Started", "Look at the picture and pick the best answer.", {
      questions: [
        { emoji: "📚", prompt: "Where do you read books with your class?", options: ["At school", "In the sea", "On the moon"], answer: 0 },
        { emoji: "🎒", prompt: "What do you carry to school?", options: ["A school bag", "A bed", "A bathtub"], answer: 0 },
        { emoji: "👩‍🏫", prompt: "Who helps you learn at school?", options: ["A teacher", "A pilot", "A lion"], answer: 0 },
        { emoji: "🔔", prompt: "What tells us that class is starting?", options: ["The school bell", "A rooster", "A car horn"], answer: 0 },
      ],
    }],
    ["words", "New Words", "Tap a card to hear the word. Act it out, then say it into the mic.", {
      words: [
        { word: "read", emoji: "📖", sentence: "I read a book." },
        { word: "write", emoji: "✏️", sentence: "I write my name." },
        { word: "play", emoji: "⚽", sentence: "I play with my friends." },
        { word: "eat", emoji: "🍎", sentence: "I eat my lunch." },
        { word: "sing", emoji: "🎵", sentence: "I sing a song." },
        { word: "draw", emoji: "🖍️", sentence: "I draw a picture." },
        { word: "learn", emoji: "🧠", sentence: "I learn new things." },
        { word: "listen", emoji: "👂", sentence: "I listen to my teacher." },
      ],
    }],
    ["repeat", "Listen and Repeat: The School Song", "Listen to each line, then say it back.", {
      lines: [
        { text: "At school, at school, what do we do?" },
        { text: "We read and we write, and we learn something new." },
        { text: "At school, at school, what do we do?" },
        { text: "We sing and we draw, and we play with you!" },
      ],
    }],
    ["speak", "Speak: At school, I …", "Look at the picture and finish the sentence out loud.", {
      frame: "At school, I ___.",
      prompts: [
        { emoji: "📖", answer: "read", sentence: "At school, I read." },
        { emoji: "✏️", answer: "write", sentence: "At school, I write." },
        { emoji: "⚽", answer: "play", sentence: "At school, I play." },
        { emoji: "🎵", answer: "sing", sentence: "At school, I sing." },
        { emoji: "🖍️", answer: "draw", sentence: "At school, I draw." },
        { emoji: "🍎", answer: "eat", sentence: "At school, I eat." },
      ],
    }],
    ["present", "Present to Your Class", "Tell your class three things you do at school.", {
      prompt: "Tell your class three things you do at school.",
      example: "I read. I write. I play.",
      hints: ["Start with “At school, I …”", "Use three different action words."],
      targets: SCHOOL_WORDS, min: 3, tutor: false,
    }],
  ],
  2: [
    ["present", "Talk with Tutor Tara", "Lab time! Put on your headphones and tell Tara about your school day.", {
      prompt: "Tell Tara three things you do at school. Use “At school, I …”.",
      example: "At school, I read. At school, I write. At school, I play with my friends.",
      hints: ["Speak slowly and clearly.", "Say three sentences."],
      targets: SCHOOL_WORDS, min: 3, tutor: true,
    }],
    ["quiz", "Practice Zone", "Pick the action word that fits.", {
      questions: [
        { emoji: "✏️", prompt: "I ___ my name.", options: ["write", "eat", "sing"], answer: 0 },
        { emoji: "🍎", prompt: "I ___ my lunch.", options: ["eat", "draw", "read"], answer: 0 },
        { emoji: "🎵", prompt: "We ___ a song.", options: ["sing", "write", "eat"], answer: 0 },
        { emoji: "🖍️", prompt: "I ___ a picture.", options: ["draw", "eat", "listen"], answer: 0 },
        { emoji: "📖", prompt: "I ___ a book.", options: ["read", "sing", "play"], answer: 0 },
        { emoji: "⚽", prompt: "We ___ in the playground.", options: ["play", "write", "read"], answer: 0 },
      ],
    }],
  ],
  3: [
    ["roleplay", "Revise: Good Morning, Class!", "Pick a part. Tara says the other lines, you say yours.", {
      roles: { A: "Teacher", B: "Student" },
      lines: [
        { speaker: "A", text: "Good morning, class!" },
        { speaker: "B", text: "Good morning, teacher!" },
        { speaker: "A", text: "What do you do at school?" },
        { speaker: "B", text: "I read and I write." },
        { speaker: "A", text: "What else do you do?" },
        { speaker: "B", text: "I sing and I draw." },
        { speaker: "A", text: "Wonderful! We learn every day." },
      ],
    }],
    ["listen", "Listen and Choose", "Tap play, listen carefully, then pick what you heard.", {
      questions: [
        { say: "I draw a picture.", options: ["🖍️ draw", "🍎 eat", "📖 read"], answer: 0 },
        { say: "We sing a song.", options: ["🎵 sing", "✏️ write", "⚽ play"], answer: 0 },
        { say: "I eat my lunch.", options: ["🍎 eat", "🎵 sing", "🧠 learn"], answer: 0 },
        { say: "I write my name.", options: ["✏️ write", "🖍️ draw", "👂 listen"], answer: 0 },
        { say: "We play with a ball.", options: ["⚽ play", "📖 read", "🍎 eat"], answer: 0 },
      ],
    }],
    ["present", "Present to a Group: Say More", "Say more! Add a word after each action.", {
      prompt: "Tell your group what you do at school, and say more about each one.",
      example: "At school, I read books. I write my name. I play with my friends.",
      hints: ["Add a word after the action: read books, sing songs.", "Say three sentences."],
      targets: ["play", "read", "write", "eat", "sing", "draw", "learn"], min: 3, tutor: false,
    }],
  ],
  4: [
    ["words", "Action Words", "Tap a card to hear it. Do the action, then say it.", {
      words: [
        { word: "stand up", emoji: "🧍", sentence: "Please stand up." },
        { word: "sit down", emoji: "🪑", sentence: "Please sit down." },
        { word: "clap", emoji: "👏", sentence: "Clap your hands." },
        { word: "wave", emoji: "👋", sentence: "Wave to your friend." },
        { word: "jump", emoji: "🦘", sentence: "Jump up high!" },
        { word: "point", emoji: "☝️", sentence: "Point to the board." },
        { word: "raise", emoji: "🙋", sentence: "Raise your hand." },
        { word: "walk", emoji: "🚶", sentence: "Walk to the door." },
      ],
    }],
    ["repeat", "Listen and Repeat: The Action Rhyme", "Listen, do the actions, and say each line back.", {
      lines: [
        { text: "Stand up, sit down, clap, clap, clap!" },
        { text: "Wave to a friend and tap, tap, tap!" },
        { text: "Jump up high and touch the sky!" },
        { text: "Raise your hand and say hi, hi, hi!" },
      ],
    }],
    ["speak", "Speak: I can …", "Look at the picture and say what you can do.", {
      frame: "I can ___.",
      prompts: [
        { emoji: "👏", answer: "clap", sentence: "I can clap." },
        { emoji: "🦘", answer: "jump", sentence: "I can jump." },
        { emoji: "👋", answer: "wave", sentence: "I can wave." },
        { emoji: "🙋", answer: "raise my hand", sentence: "I can raise my hand." },
        { emoji: "🚶", answer: "walk", sentence: "I can walk." },
        { emoji: "☝️", answer: "point", sentence: "I can point." },
      ],
    }],
    ["present", "Present to Your Class", "Show three actions and say them.", {
      prompt: "Do three actions for your class and say them: “I can …”.",
      example: "I can jump. I can clap. I can wave.",
      hints: ["Do the action while you say it.", "Use three different actions."],
      targets: ACTION_WORDS, min: 3, tutor: false,
    }],
  ],
  5: [
    ["present", "Talk with Tutor Tara", "Lab time! Tell Tara what you can do.", {
      prompt: "Tell Tara three things you can do. Say “I can …”.",
      example: "I can clap my hands. I can jump high. I can raise my hand.",
      hints: ["Say a whole sentence each time.", "Try three different actions."],
      targets: ACTION_WORDS, min: 3, tutor: true,
    }],
    ["quiz", "Practice Zone: Follow the Teacher", "What should you do? Pick the best answer.", {
      questions: [
        { emoji: "🙋", prompt: "You want to answer a question. What do you do?", options: ["Raise my hand", "Jump on the desk", "Shout loudly"], answer: 0 },
        { emoji: "🪑", prompt: "The teacher says “Sit down.” What do you do?", options: ["Sit on my chair", "Run outside", "Clap my hands"], answer: 0 },
        { emoji: "👋", prompt: "Your friend comes to class. What do you do?", options: ["Wave hello", "Close my eyes", "Hide my bag"], answer: 0 },
        { emoji: "☝️", prompt: "“Point to the board.” Which word is the action?", options: ["Point", "Board", "The"], answer: 0 },
        { emoji: "👏", prompt: "Which one is an action word?", options: ["Clap", "Chair", "Blue"], answer: 0 },
      ],
    }],
  ],
  6: [
    ["roleplay", "Present to Your Partner: What Can You Do?", "Pick a part and talk with your partner, or with Tara.", {
      roles: { A: "Partner A", B: "Partner B" },
      lines: [
        { speaker: "A", text: "Hello! What can you do?" },
        { speaker: "B", text: "I can jump. What can you do?" },
        { speaker: "A", text: "I can clap. Can you wave?" },
        { speaker: "B", text: "Yes, I can wave!" },
        { speaker: "A", text: "Let's do it together!" },
        { speaker: "B", text: "One, two, three, go!" },
      ],
    }],
    ["listen", "Tara Says", "Listen to Tara and pick the action she asks for.", {
      questions: [
        { say: "Clap your hands.", options: ["👏 clap", "🦘 jump", "👋 wave"], answer: 0 },
        { say: "Jump up high.", options: ["🦘 jump", "🪑 sit down", "☝️ point"], answer: 0 },
        { say: "Wave to your friend.", options: ["👋 wave", "👏 clap", "🚶 walk"], answer: 0 },
        { say: "Raise your hand.", options: ["🙋 raise your hand", "🧍 stand up", "🦘 jump"], answer: 0 },
        { say: "Sit down, please.", options: ["🪑 sit down", "🧍 stand up", "🚶 walk"], answer: 0 },
      ],
    }],
  ],
  7: [
    ["words", "Good Listener Words", "Tap a card to hear it, then say it.", {
      words: [
        { word: "listen", emoji: "👂", sentence: "I listen to my teacher." },
        { word: "look", emoji: "👀", sentence: "I look at the speaker." },
        { word: "wait", emoji: "⏳", sentence: "I wait for my turn." },
        { word: "quiet", emoji: "🤫", sentence: "I am quiet when others talk." },
        { word: "nod", emoji: "🙂", sentence: "I nod to show I understand." },
        { word: "share", emoji: "🤝", sentence: "I share with my friends." },
        { word: "help", emoji: "🫶", sentence: "I help my friends." },
        { word: "turn", emoji: "🔄", sentence: "It is my turn to speak." },
      ],
    }],
    ["repeat", "Listen and Repeat: The Good Listener Chant", "Listen to each line, then say it back.", {
      lines: [
        { text: "Eyes are looking, ears are listening." },
        { text: "Lips are quiet, hands are still." },
        { text: "I wait my turn, and then I speak." },
        { text: "I am a good listener, yes I am!" },
      ],
    }],
    ["speak", "Speak: A good listener …", "Look at the picture and finish the sentence.", {
      frame: "A good listener ___.",
      prompts: [
        { emoji: "👀", answer: "looks", sentence: "A good listener looks at the speaker." },
        { emoji: "👂", answer: "listens", sentence: "A good listener listens with care." },
        { emoji: "⏳", answer: "waits", sentence: "A good listener waits for a turn." },
        { emoji: "🤫", answer: "quiet", sentence: "A good listener is quiet." },
        { emoji: "🙂", answer: "nods", sentence: "A good listener nods and smiles." },
      ],
    }],
    ["present", "Present to Your Class", "Tell your class how you are a good listener.", {
      prompt: "Tell your class three things you do to be a good listener.",
      example: "I look at the speaker. I listen with my ears. I wait for my turn.",
      hints: ["Think: eyes, ears, lips, hands.", "Say three sentences."],
      targets: LISTEN_WORDS, min: 3, tutor: false,
    }],
  ],
  8: [
    ["present", "Talk with Tutor Tara", "Lab time! Tell Tara how you listen well.", {
      prompt: "Tell Tara three things a good listener does.",
      example: "A good listener looks at the speaker. A good listener is quiet. A good listener waits for a turn.",
      hints: ["Use “A good listener …” or “I …”.", "Say three sentences."],
      targets: LISTEN_WORDS, min: 3, tutor: true,
    }],
    ["quiz", "Practice Zone: Good Listener or Not?", "Read about each child. Are they being a good listener?", {
      shuffle: false,
      questions: [
        { emoji: "👧", prompt: "Riya looks at her teacher when she talks.", options: [GOOD, NOT], answer: 0 },
        { emoji: "👦", prompt: "Arjun talks while his friend is speaking.", options: [GOOD, NOT], answer: 1 },
        { emoji: "👧", prompt: "Meena waits for her turn to speak.", options: [GOOD, NOT], answer: 0 },
        { emoji: "👦", prompt: "Kabir plays with his pencil during the story.", options: [GOOD, NOT], answer: 1 },
        { emoji: "👧", prompt: "Sara nods to show she understands.", options: [GOOD, NOT], answer: 0 },
        { emoji: "👦", prompt: "Dev shouts the answer without raising his hand.", options: [GOOD, NOT], answer: 1 },
      ],
    }],
  ],
  9: [
    ["roleplay", "Present to Your Partner: Listen and Answer", "Pick a part. Listen to your partner, then answer.", {
      roles: { A: "Partner A", B: "Partner B" },
      lines: [
        { speaker: "A", text: "Hi! What do you do at school?" },
        { speaker: "B", text: "I read and I draw. What about you?" },
        { speaker: "A", text: "I sing and I play." },
        { speaker: "B", text: "So you sing and you play!" },
        { speaker: "A", text: "Yes! You are a good listener." },
        { speaker: "B", text: "Thank you! I looked and I listened." },
      ],
    }],
    ["listen", "Listening Game: What Did Tara Say?", "Listen carefully. Pick the sentence you heard.", {
      questions: [
        { say: "Please open your book.", options: ["Please open your book.", "Please close the door.", "Please eat your lunch."], answer: 0 },
        { say: "Wait for your turn.", options: ["Wait for your turn.", "Walk to the door.", "Wave to your friend."], answer: 0 },
        { say: "Look at the board.", options: ["Look at the board.", "Draw on the board.", "Point to the bag."], answer: 0 },
        { say: "We share our crayons.", options: ["We share our crayons.", "We sing our song.", "We eat our lunch."], answer: 0 },
        { say: "Listen to the story.", options: ["Listen to the story.", "Write the story.", "Read the story."], answer: 0 },
      ],
    }],
  ],
  10: [
    ["quiz", "Warm-Up: Unit Review", "Remember the whole unit? Pick the right word.", {
      questions: [
        { emoji: "📖", prompt: "At school, I ___ books.", options: ["read", "jump", "wave"], answer: 0 },
        { emoji: "🙋", prompt: "I ___ my hand to answer.", options: ["raise", "eat", "sing"], answer: 0 },
        { emoji: "👀", prompt: "A good listener ___ at the speaker.", options: ["looks", "shouts", "runs"], answer: 0 },
        { emoji: "⏳", prompt: "I ___ for my turn.", options: ["wait", "draw", "clap"], answer: 0 },
        { emoji: "🎵", prompt: "We ___ a song together.", options: ["sing", "write", "sit"], answer: 0 },
        { emoji: "🦘", prompt: "Which one is an action word?", options: ["jump", "school", "happy"], answer: 0 },
      ],
    }],
    ["present", "Present to the Class: My School Day", "Tell the class about your whole school day.", {
      prompt: "Tell the class what you do at school, an action you can do, and how you listen.",
      example: "At school, I read and I write. I can clap and jump. I look at my teacher and I wait for my turn.",
      hints: ["What do you do? What can you do? How do you listen?", "Say four sentences or more."],
      targets: [...SCHOOL_WORDS, "clap", "jump", "wave", "look", "wait"], min: 4, tutor: false,
    }],
  ],
  11: [
    ["present", "Final Presentation to Tutor Tara", "Your big moment! Lab time with Tara.", {
      prompt: "Tell Tara all about your day at school in four sentences or more.",
      example: "Good morning, Tara! At school, I read books and I write my name. I can raise my hand and wave to my friends. I am a good listener: I look and I wait for my turn.",
      hints: ["Say hello first.", "Talk about what you do, what you can do, and how you listen."],
      targets: [...SCHOOL_WORDS, "clap", "jump", "wave", "raise", "look", "wait"], min: 4, tutor: true,
    }],
  ],
  12: [
    ["checklist", "Skills I BUILT", "Tap each skill you can do now. Be honest!", {
      items: [
        { emoji: "📖", text: "I can name things I do at school." },
        { emoji: "🗣️", text: "I can say “At school, I …”." },
        { emoji: "👏", text: "I can follow and say action words." },
        { emoji: "🙋", text: "I can say “I can …”." },
        { emoji: "👂", text: "I can show how I listen well." },
        { emoji: "🎤", text: "I can present to my class." },
      ],
    }],
    ["present", "Let's Go Further: School and Home", "Now talk about home too!", {
      prompt: "Say what you do at school and what you do at home.",
      example: "At school, I read books. At home, I help my mother. At home, I play with my brother.",
      hints: ["Use “At school, I …” and “At home, I …”.", "Say three sentences or more."],
      targets: [...SCHOOL_WORDS, "help"], min: 3, tutor: false,
    }],
  ],
};

const sql = [
  "-- Level B, Unit 1 \"A Day at School\" (Weeks 1-4, 12 periods). Generated by scripts/seed-level-b-unit-1.mjs.",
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
let id = 0;
for (const [period, list] of Object.entries(activities)) {
  list.forEach(([kind, title, instructions, data], i) => {
    sql.push(
      `INSERT INTO learning_activities (id, period_id, position, kind, title, instructions, data) VALUES (${[++id, Number(period), i + 1, q(kind), q(title), q(instructions), j(data)].join(", ")});`,
    );
  });
}
writeFileSync(out, sql.join("\n") + "\n");
console.log(`wrote ${out}: ${periods.length} periods, ${id} activities`);
