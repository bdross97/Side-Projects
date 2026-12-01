// Themed UI copy in one place. Short, blunt, no em dashes. Functional controls
// ("Save", "Log set", "Skip") stay plain and live in the components.

export const COPY = {
  today: { title: "Today", sub: "No days off. Just rest days." },
  plan: { title: "The Plan", sub: "Every rep, every plate. Written down." },
  progress: { title: "Evidence", sub: "The scale lies daily. The trend doesn't." },
  milestones: { title: "The Path", sub: "Thirteen weeks. Mark every one." },
  checkin: { title: "The Reckoning", sub: "Tape, photos, truth." },
  settings: { title: "Settings", sub: "Fix the numbers. Not the excuses." },
  login: { sub: "Enter your passcode." },

  weighIn: "Weigh in",
  workoutStart: "Begin the set",
  workoutFinish: "Session buried",
  prToast: "New PR. Blood on the bar.",
  missedSession: "Missed it. It's back in the queue.",
  restDay: "No lifting. Recover like it's your job.",
  lightsOut: (time: string) => `Lights out ${time}. Recovery is training.`,
  noDb: "No database connected. Showing the plan with default settings.",
  dbError: "Couldn't reach the database. Showing the plan with default settings.",
};
