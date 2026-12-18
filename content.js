// All medical and exercise wording lives here. Code renders it and never rewrites it.
// src: ids into SOURCES. own: true = our adaptation or judgment, shown as such in the app.

export const SOURCES = {
  hss: { name: 'Hospital for Special Surgery', what: 'Biceps tendonitis guideline without surgery (2024). The four phases come from here.', url: 'https://www.hss.edu/files/HSSRehabilitationClinicalGuidelines-Shoulder-BicepsTendonitis-Non-operative.pdf' },
  pure: { name: 'Pure Physiotherapy', what: 'Early biceps tendinopathy program. The gentle holds, the assisted raise and the 4 out of 10 pain limit.', url: 'https://purephysiotherapy.co.uk/wp-content/uploads/2024/09/Biceps-Tendinopahty-Early-Pure.pdf' },
  aaos: { name: 'American Academy of Orthopaedic Surgeons', what: 'Shoulder conditioning program. Most strength moves, sets, reps and weight limits.', url: 'https://www.orthoinfo.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/' },
  aaosBt: { name: 'AAOS: biceps tendinitis', what: 'What irritates the tendon, icing, and signs of a tear.', url: 'https://www.orthoinfo.org/en/diseases--conditions/biceps-tendinitis/' },
  alberta: { name: 'MyHealth Alberta', what: 'Biceps tendinitis exercises. The 2 seconds up, 5 seconds down tempo.', url: 'https://myhealth.alberta.ca/health/AfterCareInformation/pages/conditions.aspx?hwid=zp4494' },
  borms: { name: 'Borms et al., 2017', what: 'Measured how hard the biceps works in 11 exercises. Why palm-up pull-ups and incline curls are left out.', url: 'https://doi.org/10.1177/0363546516674190' },
};

export const SOURCE_NOTE = 'No study has settled the perfect sets and reps for this injury. These doses come from the programs above, changed where needed to use dumbbells, a bench and a bar instead of bands. The rules for moving up a phase and for lighter days are our own cautious version of the hospital guideline. This app does not replace a physical therapist.';

// kind: 'hold' = timed holds, 'reps' = paced reps, 'stretch' = long holds
// tempo in seconds: [out, hold, back]. weight: null or { start, max, note } in lb.
// biceps: true = loads the sore tendon directly, dropped on light days.
export const EX = {
  pendulum: {
    name: 'Pendulum', kind: 'reps', tempo: [1.5, 0, 1.5], weight: null, biceps: false,
    gear: 'Counter or bench', line: 'Let the arm hang and swing',
    steps: ['Lean forward and rest your right hand on a counter or bench.', 'Let your left arm hang loose, like a rope.', 'Rock your body so the arm swings forward and back.'],
    feel: 'Loose and heavy. The shoulder does no work.', avoid: 'Rounding your back or locking your knees.', src: ['aaos'],
  },
  assistedRaise: {
    name: 'Assisted raise', kind: 'reps', tempo: [3, 1, 3], weight: null, biceps: false,
    gear: 'None', line: 'Your right arm does the lifting',
    steps: ['Stand or sit and clasp your hands, arms straight.', 'Use your right arm to lift the left one up in front of you.', 'Stop where it gets tight, then lower slowly.'],
    feel: 'A gentle stretch at the top.', avoid: 'Pushing through a pinch to get higher.', src: ['pure'],
  },
  isoAbduction: {
    name: 'Wall press, side', kind: 'hold', tempo: [1, 5, 1], weight: null, biceps: false,
    gear: 'Wall', line: 'Press out, nothing moves',
    steps: ['Stand with your left side next to a wall, elbow bent.', 'Rest the back of your hand against the wall.', 'Press out with medium effort for 5 seconds, then relax.'],
    feel: 'Steady work at the side of the shoulder.', avoid: 'Shrugging or leaning your body into the wall.', src: ['pure'],
  },
  isoRotation: {
    name: 'Wall press, rotate', kind: 'hold', tempo: [1, 5, 1], weight: null, biceps: false,
    gear: 'Wall', line: 'Turn out against the wall',
    steps: ['Stand with your left side next to a wall, elbow bent to 90 degrees.', 'Put the back of your hand on the wall, forearm level.', 'Try to rotate your hand out into the wall for 5 seconds, then relax.'],
    feel: 'Work at the back of the shoulder.', avoid: 'Letting your elbow drift off your side.', src: ['pure'],
  },
  bladeSet: {
    name: 'Shoulder blade squeeze', kind: 'hold', tempo: [1, 10, 2], weight: null, biceps: false,
    gear: 'Bed or bench', line: 'Blades down and together',
    steps: ['Lie face down with your arms by your sides.', 'Draw your shoulder blades together and down your back.', 'Hold 10 seconds while you breathe, then let go.'],
    feel: 'Work between your shoulder blades.', avoid: 'Tensing your neck.', src: ['aaos'],
  },
  crossStretch: {
    name: 'Cross-body stretch', kind: 'stretch', tempo: [2, 30, 2], weight: null, biceps: false,
    gear: 'None', line: 'Ease the arm across',
    steps: ['Bring your left arm across your chest.', 'Hold it above the elbow with your right hand.', 'Pull gently and hold 30 seconds.'],
    feel: 'A stretch at the back of the shoulder.', avoid: 'Pulling on the elbow joint, or any pinch in front.', src: ['aaos', 'hss'],
  },
  row: {
    name: 'One-arm row', kind: 'reps', tempo: [2, 1, 3], weight: { start: 5, max: null, note: 'Start around 5 lb' }, biceps: false,
    gear: 'Dumbbell and bench', line: 'Elbow back, squeeze the blade',
    steps: ['Put your right hand and right knee on the bench, back flat.', 'Hold the dumbbell in your left hand, arm hanging.', 'Pull your elbow straight back until it reaches your ribs, then lower slowly.'],
    feel: 'Your back and shoulder blade pulling, not your arm.', avoid: 'Pulling the elbow high past your body.', src: ['aaos'], own: 'The original uses a band.',
  },
  sideRotation: {
    name: 'Side-lying rotation', kind: 'reps', tempo: [2, 1, 3], weight: { start: 2, max: 10, note: 'Start with 2 lb, or a small water bottle' }, biceps: false,
    gear: 'Light dumbbell', line: 'Elbow pinned, rotate up',
    steps: ['Lie on your right side, left elbow on your ribs, bent to 90 degrees.', 'Let the weight rest in front of your belly.', 'Rotate your forearm up toward the ceiling, then lower slowly.'],
    feel: 'Work deep at the back of the shoulder.', avoid: 'Rolling your body back to help.', src: ['aaos'],
  },
  slowCurl: {
    name: 'Slow curl', kind: 'reps', tempo: [2, 0, 5], weight: { start: 2, max: 15, note: 'Start with 2 to 3 lb, even if it feels too easy' }, biceps: true,
    gear: 'Light dumbbell', line: 'Two up, five down',
    steps: ['Stand with the dumbbell in your left hand, palm forward, elbow by your side.', 'Curl up over 2 seconds.', 'Lower over 5 seconds. The slow way down is the point.'],
    feel: 'Work in the belly of the biceps.', avoid: 'Swinging, or letting the elbow travel behind you.', src: ['aaos', 'alberta', 'hss'],
  },
  proneT: {
    name: 'Bench T raise', kind: 'reps', tempo: [2, 1, 3], weight: { start: 1, max: 5, note: 'Start with no weight or 1 lb' }, biceps: false,
    gear: 'Bench', line: 'Straight arm, out to the side',
    steps: ['Lie face down on the bench, left arm hanging to the floor.', 'Lift your straight arm out to the side, up to eye level.', 'Lower it slowly, under control.'],
    feel: 'The back of the shoulder and the mid back.', avoid: 'Dropping the weight on the way down.', src: ['aaos'],
  },
  scaption: {
    name: 'Thumb-up raise', kind: 'reps', tempo: [2, 1, 3], weight: { start: 1, max: 5, note: 'Start with no weight or 1 lb' }, biceps: false,
    gear: 'Light dumbbell', line: 'Up to shoulder height',
    steps: ['Stand with your arm by your side, thumb pointing forward.', 'Raise it slightly in front of your side, thumb up.', 'Stop at shoulder height and lower slowly.'],
    feel: 'Smooth work on top of the shoulder.', avoid: 'Shrugging toward your ear.', src: ['hss'], own: 'A standard therapy move. Dose and weight limit are our judgment.',
  },
  wallPushup: {
    name: 'Wall push-up', kind: 'reps', tempo: [3, 0, 2], weight: null, biceps: false,
    gear: 'Wall', line: 'Slow in, push the wall away',
    steps: ['Stand an arm’s length from a wall, hands at chest height.', 'Bend your elbows and bring your chest toward the wall.', 'Push back and keep reaching at the end, so your shoulder blades spread.'],
    feel: 'Even effort in both arms.', avoid: 'Flaring your elbows straight out.', src: ['hss'], own: 'A standard therapy move. Dose is our judgment.',
  },
  palmTurn: {
    name: 'Palm turn', kind: 'reps', tempo: [2, 0, 5], weight: { start: 2, max: 5, note: 'Hold a light dumbbell by one end' }, biceps: true,
    gear: 'Light dumbbell', line: 'Roll the palm up, slow back',
    steps: ['Sit and rest your left forearm on your thigh, hand past your knee.', 'Start palm down, holding the dumbbell by one end.', 'Roll your palm up over 2 seconds, then back over 5.'],
    feel: 'The forearm and lower biceps.', avoid: 'Lifting your forearm off your leg.', src: ['alberta'], own: 'The original uses a band. Weight limit is our judgment.',
  },
  benchPushup: {
    name: 'Bench push-up', kind: 'reps', tempo: [3, 0, 2], weight: null, biceps: false,
    gear: 'Bench', line: 'Body straight, slow down',
    steps: ['Put both hands on the bench, body in a straight line.', 'Lower your chest over 3 seconds.', 'Push up and reach through your shoulders at the top.'],
    feel: 'Chest and arms, with the front of the shoulder quiet.', avoid: 'Sinking so deep that the front of the shoulder stretches.', src: ['hss'], own: 'A standard therapy move. Dose is our judgment.',
  },
  press: {
    name: 'Light overhead press', kind: 'reps', tempo: [2, 1, 3], weight: { start: 3, max: 10, note: 'Start with 3 to 5 lb' }, biceps: false,
    gear: 'Light dumbbell', line: 'Up without arching',
    steps: ['Sit tall with the dumbbell at your left shoulder, palm facing in.', 'Press straight up over 2 seconds.', 'Lower over 3 seconds.'],
    feel: 'Smooth all the way up.', avoid: 'Arching your back to finish the rep.', src: ['hss'], own: 'The guideline brings back loaded overhead work late. Dose and weight limit are our judgment.',
  },
  assistedPullup: {
    name: 'Assisted pull-up', kind: 'reps', tempo: [2, 1, 4], weight: null, biceps: true,
    gear: 'Bar and bench', line: 'Legs help, slow way down',
    steps: ['Stand on the bench under the bar and take a shoulder-width grip, palms facing away.', 'Keep your feet on the bench and let your legs do half the work.', 'Pull up over 2 seconds, then lower over 4. Never drop into a dead hang.'],
    feel: 'Your back doing most of the pulling.', avoid: 'Palm-up grip for now. It loads the biceps much harder.', src: ['hss', 'borms'], own: 'Chosen for the bar you have. Dose is our judgment.',
  },
};

// [exercise, sets, reps]
export const PHASES = [
  { n: 1, name: 'Calm', goal: 'Settle the tendon and keep the shoulder moving', weekly: 5,
    strength: [['pendulum', 2, 10], ['assistedRaise', 2, 10], ['isoAbduction', 2, 10], ['isoRotation', 2, 10], ['bladeSet', 1, 8]] },
  { n: 2, name: 'Rebuild', goal: 'Wake up the muscles that protect the tendon', weekly: 5,
    strength: [['pendulum', 1, 10], ['row', 3, 8], ['sideRotation', 2, 10], ['bladeSet', 1, 10], ['slowCurl', 2, 8]] },
  { n: 3, name: 'Load', goal: 'Make the tendon stronger, slowly', weekly: 5,
    strength: [['pendulum', 1, 10], ['row', 3, 10], ['sideRotation', 3, 10], ['scaption', 2, 10], ['wallPushup', 2, 10], ['palmTurn', 2, 10], ['slowCurl', 3, 8]] },
  { n: 4, name: 'Return', goal: 'Get ready for normal training again', weekly: 4,
    strength: [['assistedRaise', 1, 10], ['row', 3, 12], ['proneT', 3, 8], ['press', 2, 8], ['benchPushup', 3, 8], ['slowCurl', 3, 12], ['assistedPullup', 2, 6]] },
];
// Between strength days in phases 2 to 4, and on sore days.
export const MOBILITY = [['pendulum', 2, 10], ['assistedRaise', 2, 10], ['bladeSet', 1, 8], ['crossStretch', 3, 1]];
export const EASE = [['pendulum', 2, 10], ['bladeSet', 1, 6]];

export const DAY = {
  full: { title: null, why: 'Your shoulder is settled enough for the full session.' },
  light: { title: 'Lighter day', why: 'It is a bit irritated, so today has fewer sets and no direct biceps work.' },
  ease: { title: 'Easy day', why: 'It is sore today. Gentle movement only, and that still counts.' },
  mobility: { title: 'Mobility day', why: 'Tendons adapt on the days between. Today is about moving freely.' },
};

export const FLAGS = {
  title: 'First, rule these out',
  intro: 'Has any of this happened with your left arm?',
  items: ['A sudden pop or snap in the shoulder', 'A new bulge in the upper arm, like a Popeye muscle', 'Bruising from the upper arm toward the elbow', 'Numbness, tingling or a weak grip', 'You can’t lift the arm by yourself', 'Fever, or the joint is hot and swollen'],
  none: 'None of these',
  stopTitle: 'Get this looked at before you train',
  stop: 'One of these can mean a torn tendon, a nerve problem or an infection. See a doctor before doing any exercise here. If you also have chest pain, trouble breathing, or pain spreading to your jaw, call 911.',
  cleared: 'A doctor has checked it',
  own: 'The pop, bulge, bruising and weakness come from the AAOS. The others are general safety signs we added.',
};

export const PAIN_RULE = 'Pain up to 4 out of 10 is fine while you exercise. It should settle by the next morning. If it doesn’t, the next session gets lighter.';

export const CARE = [
  { id: 'sleep', title: 'Sleep', lead: 'Keep your weight off the left side.', points: ['Lie on your back or your right side.', 'On your right side, hug a pillow so the left arm rests on it and doesn’t drop across you.', 'On your back, put a small pillow under your left elbow so it doesn’t fall behind you.'], own: 'Pillow placement is common therapy advice, not from a trial.' },
  { id: 'avoid', title: 'Go easy on these', lead: 'They pull on the tendon while it’s sore.', points: ['Lifting or working overhead.', 'Reaching behind you for a seatbelt or a jacket sleeve. Put the left arm in first.', 'Heavy curls, palm-up pull-ups and incline curls.', 'Dips, upright rows and deep bench press.', 'Carrying heavy bags in your left hand.'], own: 'The first two come from the AAOS. The gym lifts are our judgment.' },
  { id: 'ice', title: 'Ice for sore days', lead: '20 minutes, a few times a day.', points: ['Wrap it in a towel, never straight on skin.', 'It helps with pain. It doesn’t heal the tendon faster, so skip it if it does nothing for you.'], own: 'The 20 minutes comes from the AAOS. Skipping it if it doesn’t help is our judgment.' },
  { id: 'gym', title: 'Still going to the gym?', lead: 'Train everything that doesn’t bother the shoulder.', points: ['Legs and core are fine, as long as the arm isn’t loaded.', 'Use a machine or a belt if holding dumbbells hurts.', 'Bring pressing and pulling back in the Return phase, starting light.'], own: 'Training legs and core comes from the hospital guideline. The rest is our judgment.' },
  { id: 'doctor', title: 'When to see someone', lead: 'Don’t wait it out if:', points: ['You felt a pop, or a new bulge or bruise showed up.', 'You have numbness, or you can’t lift the arm.', 'Night pain isn’t easing after a couple of weeks.', 'It gets better, then keeps coming back.'], own: 'The two-week mark is our judgment.' },
];
