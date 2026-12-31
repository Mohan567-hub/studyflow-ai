import type {
  AppState,
  Exam,
  FocusSession,
  Profile,
  Question,
  QuizAttempt,
  RevisionItem,
  Session,
  Subject,
  Topic,
} from '../types';
import {
  addDays,
  defaultAvailability,
  nowMinutes,
  parseDate,
  roundUpToStep,
  timeToMinutes,
  todayStr,
  uid,
} from '../lib/date';
import { buildRevisionItems, generateSchedule, refreshMissed } from '../lib/scheduler';

type QuestionRow = [text: string, correct: string, wrong: [string, string, string], explanation: string];

function makeQuestions(topicId: string, offset: number, rows: QuestionRow[]): Question[] {
  return rows.map(([text, correct, wrong, explanation], index) => {
    const options = [...wrong];
    const correctIndex = (index + offset) % 4;
    options.splice(correctIndex, 0, correct);
    return {
      id: `${topicId}q${index + 1}`,
      text,
      options,
      correct: correctIndex,
      explanation,
    };
  });
}

function makeTopic(
  id: string,
  title: string,
  difficulty: Topic['difficulty'],
  status: Topic['status'],
  weak: boolean,
  offset: number,
  rows: QuestionRow[],
  completedAt?: string,
): Topic {
  return {
    id,
    title,
    difficulty,
    status,
    weak,
    questions: makeQuestions(id, offset, rows),
    ...(completedAt ? { completedAt } : {}),
  };
}

export const SUBJECT_COLORS = [
  '#7c5cff',
  '#3b82f6',
  '#ec4899',
  '#10b981',
  '#f59e0b',
  '#06b6d4',
  '#f97316',
  '#8b5cf6',
];

export function createDemoState(): AppState {
  const now = new Date();
  const today = todayStr();

  const mathsId = 'sub_maths';
  const physicsId = 'sub_physics';
  const chemistryId = 'sub_chemistry';
  const biologyId = 'sub_biology';
  const englishId = 'sub_english';

  const completedM2 = addDays(today, -10);
  const completedC1 = addDays(today, -12);
  const completedB2 = addDays(today, -2);

  const subjects: Subject[] = [
    {
      id: mathsId,
      name: 'Mathematics',
      color: '#7c5cff',
      topics: [
        makeTopic('m1', 'Trigonometry', 'Hard', 'In Progress', true, 0, [
          ['What is the value of sin 30°?', '1/2', ['√3/2', '1', '1/√2'], 'sin 30° = 1/2. It is a standard trigonometric value you should recall instantly.'],
          ['What is tan 45°?', '1', ['0', '√3', '1/√3'], 'tan θ = sin θ / cos θ. So tan 45° = (1/√2) / (1/√2) = 1.'],
          ['Which identity is always true for any angle θ?', 'sin²θ + cos²θ = 1', ['sinθ + cosθ = 1', 'tan²θ + 1 = sin²θ', 'sin²θ − cos²θ = 1'], 'This is the Pythagorean identity. It comes from the unit circle and is the base of many proofs.'],
          ['What is cos 60°?', '1/2', ['√3/2', '1/√2', '0'], 'cos 60° = 1/2. Remember: sin 30° = cos 60° = 1/2.'],
          ['In a right triangle, tan θ equals:', 'opposite / adjacent', ['adjacent / opposite', 'opposite / hypotenuse', 'adjacent / hypotenuse'], 'tan θ is the ratio of the side opposite θ to the side next to θ. SOH-CAH-TOA: TOA gives tan = opposite / adjacent.'],
        ]),
        makeTopic('m2', 'Quadratic Equations', 'Medium', 'Completed', false, 1, [
          ['Which is the standard form of a quadratic equation?', 'ax² + bx + c = 0, a ≠ 0', ['ax + b = 0, a ≠ 0', 'ax³ + bx² + c = 0', 'a/x² + b = 0'], 'A quadratic has degree 2, so the highest power of x is 2 and the coefficient a cannot be zero.'],
          ['The discriminant of ax² + bx + c = 0 is:', 'b² − 4ac', ['b² + 4ac', '4ac − b²', '−b / 2a'], 'The discriminant D = b² − 4ac tells you how many real roots the equation has.'],
          ['What are the roots of x² − 5x + 6 = 0?', '2 and 3', ['−2 and −3', '1 and 6', '−1 and 6'], 'Factorise: x² − 5x + 6 = (x − 2)(x − 3). So x = 2 or x = 3.'],
          ['If the discriminant is greater than zero, the equation has:', 'Two distinct real roots', ['No real roots', 'One repeated real root', 'Exactly one real root'], 'D > 0 gives two different real roots. D = 0 gives one repeated root. D < 0 gives no real roots.'],
          ['For ax² + bx + c = 0, the sum of the roots is:', '−b/a', ['b/a', 'c/a', '−c/a'], 'If the roots are α and β, then α + β = −b/a and αβ = c/a.'],
        ], completedM2),
        makeTopic('m3', 'Coordinate Geometry', 'Medium', 'Pending', false, 2, [
          ['The distance between (x₁, y₁) and (x₂, y₂) is:', '√((x₂−x₁)² + (y₂−y₁)²)', ['(x₂−x₁) + (y₂−y₁)', '√((x₂+x₁)² + (y₂+y₁)²)', '|x₂−x₁| × |y₂−y₁|'], 'The distance formula comes from the Pythagorean theorem: the horizontal and vertical changes are the two legs.'],
          ['The midpoint of (2, 4) and (6, 8) is:', '(4, 6)', ['(8, 12)', '(3, 5)', '(2, 2)'], 'Midpoint = ((x₁+x₂)/2, (y₁+y₂)/2) = ((2+6)/2, (4+8)/2) = (4, 6).'],
          ['A point on the x-axis has:', 'y-coordinate 0', ['x-coordinate 0', 'both coordinates 0', 'equal coordinates'], 'Every point on the x-axis is of the form (x, 0), so its y-coordinate is 0.'],
          ['The distance of point (3, 4) from the origin is:', '5 units', ['7 units', '1 unit', '25 units'], 'Distance = √(3² + 4²) = √(9 + 16) = √25 = 5 units.'],
          ['The centroid of a triangle divides each median in the ratio:', '2 : 1 from the vertex', ['1 : 2 from the vertex', '1 : 1', '3 : 1 from the vertex'], 'The centroid is two-thirds of the way from a vertex to the midpoint of the opposite side, so the ratio is 2 : 1.'],
        ]),
        makeTopic('m4', 'Probability', 'Easy', 'Pending', false, 3, [
          ['The probability of any event lies between:', '0 and 1', ['−1 and 1', '0 and 100', '1 and 2'], 'Probability is always from 0 (impossible) to 1 (certain).'],
          ['A fair die is rolled once. What is P(even number)?', '1/2', ['1/3', '1/6', '2/3'], 'The even outcomes are 2, 4 and 6: 3 outcomes out of 6. So P = 3/6 = 1/2.'],
          ['A fair coin is tossed once. What is P(heads)?', '1/2', ['1/4', '1', '0'], 'There are 2 equally likely outcomes, heads and tails. One of them is heads, so P = 1/2.'],
          ['The sum of probabilities of all elementary outcomes of an experiment is:', '1', ['0', '1/2', '100'], 'The probabilities of all outcomes must add up to 1.'],
          ['One card is drawn from a well-shuffled deck of 52 cards. What is P(an ace)?', '1/13', ['1/4', '1/52', '4/13'], 'There are 4 aces in 52 cards. P = 4/52 = 1/13.'],
        ]),
      ],
    },
    {
      id: physicsId,
      name: 'Physics',
      color: '#3b82f6',
      topics: [
        makeTopic('p1', "Newton's Laws of Motion", 'Hard', 'In Progress', false, 1, [
          ["Newton's second law of motion is expressed as:", 'F = ma', ['F = mv', 'F = m/a', 'F = v/t'], 'Net force equals mass times acceleration. Doubling the force doubles the acceleration for the same mass.'],
          ['Which law explains why a passenger moves forward when a bus stops suddenly?', 'First law (inertia)', ['Second law', 'Third law', 'Law of gravitation'], 'The passenger keeps moving forward because of inertia. The first law says an object stays in motion unless an external force acts on it.'],
          ["Action and reaction forces are equal and opposite. This is Newton's:", 'Third law', ['First law', 'Second law', 'Law of cooling'], 'The third law says that for every action there is an equal and opposite reaction, acting on a different body.'],
          ['What is the SI unit of force?', 'Newton', ['Joule', 'Watt', 'Pascal'], 'Force is measured in newtons (N). 1 N is the force that gives a 1 kg mass an acceleration of 1 m/s².'],
          ['A 10 kg box accelerates at 2 m/s². What is the net force?', '20 N', ['5 N', '12 N', '0.2 N'], 'Use F = ma = 10 kg × 2 m/s² = 20 N.'],
        ]),
        makeTopic('p2', 'Light – Reflection & Refraction', 'Hard', 'Pending', false, 2, [
          ['The angle of incidence is always equal to:', 'The angle of reflection', ['The angle of refraction', '90°', 'Twice the angle of reflection'], 'The second law of reflection says the angle of incidence equals the angle of reflection, measured from the normal.'],
          ['When light enters a denser medium, it:', 'Bends towards the normal', ['Bends away from the normal', 'Travels in a straight line without bending', 'Stops completely'], 'Light slows down in a denser medium, so it bends towards the normal. This is refraction.'],
          ['Which is the lens formula?', '1/v − 1/u = 1/f', ['1/v + 1/u = 1/f', 'v − u = f', '1/f = v + u'], 'The lens formula is 1/v − 1/u = 1/f, where v is image distance, u is object distance and f is focal length.'],
          ['The SI unit of power of a lens is:', 'Dioptre', ['Newton', 'Candela', 'Lux'], 'Lens power is measured in dioptres (D). P = 1/f, with f in metres.'],
          ['For a spherical mirror, the focal length is:', 'Half of the radius of curvature', ['Twice the radius of curvature', 'Equal to the radius of curvature', 'One-fourth of the radius of curvature'], 'The focus lies halfway between the pole and the centre of curvature, so f = R/2.'],
        ]),
        makeTopic('p3', 'Electricity', 'Medium', 'Pending', false, 3, [
          ["Ohm's law states that:", 'V = IR', ['V = I/R', 'I = VR', 'R = VI'], 'At constant temperature, potential difference is directly proportional to current: V = IR.'],
          ['The SI unit of electric resistance is:', 'Ohm', ['Ampere', 'Volt', 'Coulomb'], 'Resistance is measured in ohms (Ω). 1 Ω = 1 volt per ampere.'],
          ['Two resistors of 3 Ω and 4 Ω are connected in series. The total resistance is:', '7 Ω', ['1.7 Ω', '12 Ω', '0.75 Ω'], 'In series, resistances add: R = 3 Ω + 4 Ω = 7 Ω.'],
          ['Electric power is given by:', 'P = VI', ['P = V/I', 'P = I/V', 'P = V + I'], 'Power is the product of potential difference and current. It can also be written as I²R or V²/R.'],
          ['Electric current is measured in:', 'Amperes', ['Volts', 'Ohms', 'Watts'], 'Current is the rate of flow of charge and is measured in amperes (A). 1 A = 1 C/s.'],
        ]),
      ],
    },
    {
      id: chemistryId,
      name: 'Chemistry',
      color: '#ec4899',
      topics: [
        makeTopic('c1', 'Chemical Reactions & Equations', 'Medium', 'Completed', false, 2, [
          ['What is a combination reaction?', 'Two or more reactants form one product', ['One reactant breaks into two or more products', 'A more reactive element displaces a less reactive one', 'An acid reacts with a base to form salt and water'], 'In a combination reaction, two or more substances join to form a single product, for example CaO + H₂O → Ca(OH)₂.'],
          ['Which reaction is a displacement reaction?', 'Fe + CuSO₄ → FeSO₄ + Cu', ['CaCO₃ → CaO + CO₂', 'H₂ + Cl₂ → 2HCl', 'NaOH + HCl → NaCl + H₂O'], 'Iron is more reactive than copper, so it displaces copper from copper sulphate solution.'],
          ['Oxidation is the:', 'Loss of electrons', ['Gain of electrons', 'Loss of oxygen', 'Gain of hydrogen'], 'In terms of electrons, oxidation is loss of electrons and reduction is gain of electrons. Remember OIL RIG.'],
          ['On heating, calcium carbonate decomposes as:', 'CaCO₃ → CaO + CO₂', ['CaCO₃ → Ca + CO₃', 'CaCO₃ + O₂ → CaO', 'CaCO₃ → Ca(OH)₂ + CO₂'], 'Calcium carbonate breaks into calcium oxide and carbon dioxide. This is a thermal decomposition reaction.'],
          ['A reaction in which heat is released is called:', 'Exothermic', ['Endothermic', 'Displacement', 'Redox'], 'Exothermic reactions release heat to the surroundings. Respiration and burning are examples.'],
        ], completedC1),
        makeTopic('c2', 'Acids, Bases & Salts', 'Medium', 'In Progress', true, 3, [
          ['A solution with pH less than 7 is:', 'Acidic', ['Basic', 'Neutral', 'Saline'], 'pH below 7 means more hydrogen ions, so the solution is acidic. pH 7 is neutral and above 7 is basic.'],
          ['Blue litmus paper turns red in:', 'An acid', ['A base', 'Neutral water', 'A salt solution of pH 7'], 'Acids turn blue litmus red. Bases turn red litmus blue.'],
          ['Acid + Base → ?', 'Salt + Water', ['Salt + Hydrogen', 'Base + Water', 'Acid + Oxygen'], 'This is neutralisation: an acid reacts with a base to form salt and water.'],
          ['The chemical formula of baking soda is:', 'NaHCO₃', ['Na₂CO₃', 'NaOH', 'NaCl'], 'Baking soda is sodium hydrogen carbonate, NaHCO₃. Washing soda is Na₂CO₃·10H₂O.'],
          ['Which of these is a strong acid?', 'Hydrochloric acid (HCl)', ['Acetic acid (CH₃COOH)', 'Citric acid', 'Carbonic acid'], 'HCl ionises completely in water, so it is a strong acid. The others are weak acids and ionise only partly.'],
        ]),
        makeTopic('c3', 'Periodic Classification of Elements', 'Easy', 'Pending', false, 0, [
          ['The modern periodic law states that properties of elements are periodic functions of their:', 'Atomic numbers', ['Atomic masses', 'Densities', 'Valencies only'], 'Mendeleev used atomic masses. The modern periodic law is based on atomic number.'],
          ['Elements in the same group have the same number of:', 'Valence electrons', ['Shells', 'Neutrons', 'Protons'], 'Elements in a group have the same number of valence electrons, which gives them similar chemical properties.'],
          ['Noble gases are placed in which group of the modern periodic table?', 'Group 18', ['Group 1', 'Group 2', 'Group 17'], 'Group 18 contains the noble gases: helium, neon, argon, krypton, xenon and radon.'],
          ['A horizontal row in the periodic table is called a:', 'Period', ['Group', 'Family', 'Series'], 'Horizontal rows are periods. Vertical columns are groups.'],
          ['Which property increases across a period from left to right?', 'Electronegativity', ['Atomic size', 'Metallic character', 'Number of shells'], 'Across a period, nuclear charge increases and size decreases, so the pull on electrons increases. Electronegativity therefore increases.'],
        ]),
      ],
    },
    {
      id: biologyId,
      name: 'Biology',
      color: '#10b981',
      topics: [
        makeTopic('b1', 'Life Processes', 'Hard', 'Pending', false, 1, [
          ['In which cell organelle does photosynthesis take place?', 'Chloroplast', ['Mitochondria', 'Ribosome', 'Nucleus'], 'Chloroplasts contain chlorophyll, which captures light energy for photosynthesis.'],
          ['Which pigment carries oxygen in human blood?', 'Haemoglobin', ['Chlorophyll', 'Insulin', 'Pepsin'], 'Haemoglobin is the iron-containing pigment in red blood cells. It binds oxygen and carries it around the body.'],
          ['The basic structural and functional unit of the kidney is the:', 'Nephron', ['Neuron', 'Alveolus', 'Villus'], 'Each kidney has about a million nephrons. Each nephron filters blood and forms urine.'],
          ['Which tissue transports water in a plant?', 'Xylem', ['Phloem', 'Cambium', 'Epidermis'], 'Xylem carries water and minerals upward from roots. Phloem carries food made in leaves.'],
          ['The energy currency of the cell produced during respiration is:', 'ATP', ['DNA', 'Glucose', 'Haemoglobin'], 'Respiration releases energy stored in glucose and packs it into ATP molecules.'],
        ]),
        makeTopic('b2', 'Control & Coordination', 'Medium', 'Completed', false, 2, [
          ['A reflex action is controlled by the:', 'Spinal cord', ['Cerebrum', 'Cerebellum', 'Medulla only'], 'Reflex arcs pass through the spinal cord. This gives a fast response without waiting for the brain to think.'],
          ['Which hormone lowers blood sugar level?', 'Insulin', ['Glucagon', 'Adrenaline', 'Thyroxine'], 'Insulin, made by the pancreas, helps cells take in glucose and lowers blood sugar.'],
          ['The structural and functional unit of the nervous system is the:', 'Neuron', ['Nephron', 'Axon only', 'Synapse only'], 'A neuron, or nerve cell, receives and carries impulses. Dendrites receive, the axon carries, and synapses connect.'],
          ['Which gland is called the master gland?', 'Pituitary gland', ['Thyroid gland', 'Adrenal gland', 'Pancreas'], 'The pituitary gland controls the activity of other endocrine glands, so it is called the master gland.'],
          ['Bending of a plant shoot towards light is an example of:', 'Phototropism', ['Geotropism', 'Hydrotropism', 'Thigmotropism'], 'Photo means light and tropism means directional growth. Shoots grow towards light, which is positive phototropism.'],
        ], completedB2),
        makeTopic('b3', 'Heredity & Evolution', 'Medium', 'Pending', false, 3, [
          ['Mendel carried out his experiments on:', 'Pea plants', ['Fruit flies', 'Garden snails', 'Maize only'], 'Gregor Mendel used garden pea plants, Pisum sativum, because they are easy to grow and show clear contrasting traits.'],
          ['The unit of heredity is the:', 'Gene', ['Cell', 'Tissue', 'Enzyme'], 'A gene is a segment of DNA that carries the instructions for a trait and passes from parents to offspring.'],
          ['Which molecule stores hereditary information?', 'DNA', ['ATP', 'Glucose', 'Haemoglobin'], 'DNA (deoxyribonucleic acid) stores the genetic code in the sequence of its bases.'],
          ['An allele that expresses itself in a heterozygous pair is called:', 'Dominant', ['Recessive', 'Mutant', 'Linked'], 'A dominant allele shows its effect even when only one copy is present. A recessive allele needs two copies.'],
          ['In humans, the sex chromosomes of a female are:', 'XX', ['XY', 'YY', 'XO'], 'Females have two X chromosomes (XX). Males have one X and one Y (XY).'],
        ]),
      ],
    },
    {
      id: englishId,
      name: 'English',
      color: '#f59e0b',
      topics: [
        makeTopic('e1', 'Grammar & Tenses', 'Easy', 'In Progress', false, 0, [
          ['Which sentence is in the simple present tense?', 'She plays tennis every Sunday.', ['She is playing tennis now.', 'She played tennis yesterday.', 'She has played tennis.'], 'The simple present describes habits and regular actions. "Every Sunday" is a clue for a habit.'],
          ["What is the past tense of 'go'?", 'Went', ['Goed', 'Gone', 'Going'], 'Go is an irregular verb: go → went → gone.'],
          ['Which sentence is in the present perfect tense?', 'I have finished my homework.', ['I finished my homework.', 'I am finishing my homework.', 'I will finish my homework.'], 'Present perfect = have/has + past participle. It connects a past action to the present.'],
          ["Choose the correct passive voice: 'The teacher praised Riya.'", 'Riya was praised by the teacher.', ['Riya is praised by the teacher.', 'Riya has praised the teacher.', 'The teacher was praised by Riya.'], 'The simple past active "praised" becomes "was praised" in the passive. The object, Riya, becomes the subject.'],
          ["Choose the correct article: 'She bought ___ orange.'", 'an', ['a', 'the', 'no article'], "Use 'an' before a vowel sound. Orange starts with the vowel sound /ɒ/, so it takes 'an'."],
        ]),
        makeTopic('e2', 'Literature: First Flight', 'Medium', 'Pending', false, 1, [
          ["Who wrote 'A Letter to God'?", 'G. L. Fuentes', ['Robert Frost', 'Nelson Mandela', 'John Berryman'], "'A Letter to God' is a short story by the Mexican writer G. L. Fuentes."],
          ["In 'A Letter to God', who is the main character?", 'Lencho', ['The postmaster', 'The narrator', "A farmer's son"], 'Lencho is a hard-working farmer whose crop is destroyed by hail. He writes a letter to God asking for money.'],
          ["Who is the author of 'Nelson Mandela: Long Walk to Freedom'?", 'Nelson Mandela', ['W. E. B. Du Bois', 'Mahatma Gandhi', 'Ruskin Bond'], 'This chapter is an excerpt from Nelson Mandela’s autobiography of the same name.'],
          ["Who wrote the poem 'Dust of Snow'?", 'Robert Frost', ['Walt Whitman', 'Leslie Norris', 'John Berryman'], "'Dust of Snow' is a short poem by Robert Frost. A crow shaking snow from a hemlock tree changes the poet's mood."],
          ["Who wrote the poem 'The Ball Poem'?", 'John Berryman', ['Robert Frost', 'Carolyn Wells', 'G. L. Fuentes'], "'The Ball Poem' by John Berryman is about a boy who loses his ball and learns about loss and responsibility."],
        ]),
      ],
    },
  ];

  const exams: Exam[] = [
    { id: 'exam_maths', subjectId: mathsId, title: 'Mathematics — Unit Test 3', date: addDays(today, 5), startTime: '09:00', room: 'Hall A' },
    { id: 'exam_physics', subjectId: physicsId, title: 'Physics — Unit Test 3', date: addDays(today, 8), startTime: '09:00', room: 'Hall A' },
    { id: 'exam_chem', subjectId: chemistryId, title: 'Chemistry — Half Yearly', date: addDays(today, 11), startTime: '11:00', room: 'Lab Block' },
    { id: 'exam_bio', subjectId: biologyId, title: 'Biology — Unit Test 3', date: addDays(today, 14), startTime: '09:00', room: 'Hall B' },
    { id: 'exam_eng', subjectId: englishId, title: 'English — Unit Test 2', date: addDays(today, 18), startTime: '11:00', room: 'Hall B' },
  ];

  const profile: Profile = {
    name: 'Aarav Sharma',
    grade: 'Class 10',
    school: 'Sunrise Public School',
    dailyGoalMinutes: 90,
    sessionLength: 45,
    breakLength: 15,
    energy: 'Medium',
    preferredPeriod: 'Evening',
    availability: [
      { day: 0, enabled: false, start: '10:00', hours: 0 },
      { day: 1, enabled: true, start: '16:00', hours: 3 },
      { day: 2, enabled: true, start: '16:00', hours: 3 },
      { day: 3, enabled: true, start: '16:00', hours: 3 },
      { day: 4, enabled: true, start: '16:00', hours: 3 },
      { day: 5, enabled: true, start: '16:00', hours: 3 },
      { day: 6, enabled: true, start: '10:00', hours: 4 },
    ],
  };

  // ---------- Revisions for the three completed demo topics ----------
  const revisions: RevisionItem[] = [];
  for (const topic of subjects.flatMap((s) => s.topics)) {
    if (topic.status !== 'Completed' || !topic.completedAt) continue;
    const items = buildRevisionItems(
      subjects.find((s) => s.topics.some((t) => t.id === topic.id))!.id,
      topic.id,
      topic.completedAt,
    );
    for (const item of items) {
      if (topic.id === 'm2') {
        item.completed = true;
        item.completedAt = item.dueDate;
      } else if (topic.id === 'c1' && item.day !== 7) {
        item.completed = true;
        item.completedAt = item.dueDate;
      } else if (topic.id === 'b2' && item.day === 1) {
        item.completed = true;
        item.completedAt = item.dueDate;
      }
      revisions.push(item);
    }
  }

  // ---------- Past two weeks of completed study sessions ----------
  const sessions: Session[] = [];
  const pastRotation: Array<{ subjectId: string; topicId: string }> = [
    { subjectId: mathsId, topicId: 'm1' },
    { subjectId: physicsId, topicId: 'p1' },
    { subjectId: chemistryId, topicId: 'c2' },
    { subjectId: biologyId, topicId: 'b1' },
    { subjectId: englishId, topicId: 'e1' },
    { subjectId: mathsId, topicId: 'm3' },
    { subjectId: chemistryId, topicId: 'c3' },
    { subjectId: biologyId, topicId: 'b3' },
  ];

  for (let daysAgo = 14; daysAgo >= 1; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    const day = parseDate(date).getDay();
    // Demo history includes short Sunday sessions so the 14-day streak is visible.
    const avail = profile.availability.find((a) => a.day === day) ?? { start: '10:00', hours: 2 };
    const start = timeToMinutes(avail.start);
    const first = pastRotation[(14 - daysAgo) % pastRotation.length];
    const second = pastRotation[(15 - daysAgo) % pastRotation.length];

    sessions.push({
      id: uid('ses'),
      date,
      start: `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`,
      end: `${String(Math.floor((start + 45) / 60)).padStart(2, '0')}:${String((start + 45) % 60).padStart(2, '0')}`,
      subjectId: first.subjectId,
      topicId: first.topicId,
      type: 'study',
      completed: true,
      source: 'generated',
      revisionId: null,
    });
    sessions.push({
      id: uid('brk'),
      date,
      start: `${String(Math.floor((start + 45) / 60)).padStart(2, '0')}:${String((start + 45) % 60).padStart(2, '0')}`,
      end: `${String(Math.floor((start + 60) / 60)).padStart(2, '0')}:${String((start + 60) % 60).padStart(2, '0')}`,
      subjectId: null,
      topicId: null,
      type: 'break',
      completed: true,
      source: 'generated',
      revisionId: null,
    });
    sessions.push({
      id: uid('ses'),
      date,
      start: `${String(Math.floor((start + 60) / 60)).padStart(2, '0')}:${String((start + 60) % 60).padStart(2, '0')}`,
      end: `${String(Math.floor((start + 105) / 60)).padStart(2, '0')}:${String((start + 105) % 60).padStart(2, '0')}`,
      subjectId: second.subjectId,
      topicId: second.topicId,
      type: 'study',
      completed: daysAgo !== 1,
      source: 'generated',
      revisionId: null,
      ...(daysAgo === 1 ? { missed: true } : {}),
    });
  }

  // ---------- Today's sessions (always visible at any time of the day) ----------
  const todayDay = now.getDay();
  const todayAvail = profile.availability.find((a) => a.day === todayDay) ?? profile.availability[1];
  const todayBase = timeToMinutes(todayAvail.start);
  const todayEnd = Math.min(23 * 60 + 55, todayBase + Math.round(todayAvail.hours * 60));
  const currentMin = nowMinutes();
  let todayFirst = Math.max(todayBase, roundUpToStep(currentMin + 10, 15));
  let todayDone = false;
  if (todayFirst + 105 > todayEnd) {
    todayFirst = Math.min(todayBase, 23 * 60 + 55 - 105);
    todayDone = true;
  }
  const iso = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  sessions.push(
    {
      id: uid('ses'),
      date: today,
      start: iso(todayFirst),
      end: iso(todayFirst + 45),
      subjectId: mathsId,
      topicId: 'm1',
      type: 'study',
      completed: todayDone,
      source: 'generated',
      revisionId: null,
    },
    {
      id: uid('brk'),
      date: today,
      start: iso(todayFirst + 45),
      end: iso(todayFirst + 60),
      subjectId: null,
      topicId: null,
      type: 'break',
      completed: true,
      source: 'generated',
      revisionId: null,
    },
    {
      id: uid('ses'),
      date: today,
      start: iso(todayFirst + 60),
      end: iso(todayFirst + 105),
      subjectId: physicsId,
      topicId: 'p1',
      type: 'study',
      completed: todayDone,
      source: 'generated',
      revisionId: null,
    },
  );

  // ---------- Focus sessions ----------
  const focusPlan: Array<{ daysAgo: number; subjectId: string; topicId: string; minutes: number }> = [
    { daysAgo: 13, subjectId: mathsId, topicId: 'm1', minutes: 25 },
    { daysAgo: 12, subjectId: physicsId, topicId: 'p1', minutes: 25 },
    { daysAgo: 11, subjectId: chemistryId, topicId: 'c2', minutes: 25 },
    { daysAgo: 9, subjectId: biologyId, topicId: 'b1', minutes: 25 },
    { daysAgo: 8, subjectId: englishId, topicId: 'e1', minutes: 25 },
    { daysAgo: 6, subjectId: mathsId, topicId: 'm3', minutes: 25 },
    { daysAgo: 5, subjectId: physicsId, topicId: 'p2', minutes: 25 },
    { daysAgo: 3, subjectId: chemistryId, topicId: 'c3', minutes: 25 },
  ];
  const focusSessions: FocusSession[] = focusPlan.map((f) => ({
    id: uid('foc'),
    date: addDays(today, -f.daysAgo),
    minutes: f.minutes,
    subjectId: f.subjectId,
    topicId: f.topicId,
    completedAt: new Date(parseDate(addDays(today, -f.daysAgo)).getTime() + 17 * 3600000).toISOString(),
    mode: 'pomodoro',
  }));

  // ---------- Quiz attempts ----------
  const attempt = (
    subjectId: string,
    topicId: string,
    score: number,
    daysAgo: number,
  ): QuizAttempt => {
    const topic = subjects.find((s) => s.id === subjectId)!.topics.find((t) => t.id === topicId)!;
    const answers = topic.questions.map((question, index) => {
      const correct = index < score;
      const selected = correct ? question.correct : (question.correct + 1) % question.options.length;
      return { questionId: question.id, selected, correct };
    });
    return {
      id: uid('att'),
      topicId,
      subjectId,
      score,
      total: topic.questions.length,
      date: addDays(today, -daysAgo),
      answers,
    };
  };

  const quizAttempts: QuizAttempt[] = [
    attempt(mathsId, 'm1', 2, 2),
    attempt(physicsId, 'p1', 3, 4),
    attempt(chemistryId, 'c2', 3, 5),
    attempt(biologyId, 'b2', 4, 6),
    attempt(englishId, 'e1', 5, 7),
  ];

  const seeded: AppState = {
    profile,
    subjects,
    exams,
    sessions,
    revisions,
    focusSessions,
    quizAttempts,
    achievements: {},
    theme: 'light',
    version: 1,
  };

  const planned = generateSchedule(seeded, {
    fromDate: addDays(today, 1),
    days: 10,
    replaceGenerated: false,
    now,
  });

  return refreshMissed(planned.state, now);
}

export function createEmptyState(theme: AppState['theme'] = 'light'): AppState {
  const availability = defaultAvailability('16:00', 2).map((a) =>
    a.day === 0 ? { ...a, enabled: true, start: '10:00', hours: 2 } : a,
  );
  return {
    profile: {
      name: '',
      grade: '',
      school: '',
      dailyGoalMinutes: 60,
      sessionLength: 45,
      breakLength: 15,
      energy: 'Medium',
      preferredPeriod: 'Evening',
      availability,
    },
    subjects: [],
    exams: [],
    sessions: [],
    revisions: [],
    focusSessions: [],
    quizAttempts: [],
    achievements: {},
    theme,
    version: 1,
  };
}
